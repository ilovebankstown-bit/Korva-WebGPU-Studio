"""
Compact single-pass CFG-distilled StudentVectorField for KorvaTTS.

Architecture mirrors Supertonic 3 / KorvaTTS vector_field (dilated ConvNeXt +
FiLM time conditioning + RoPE Text Cross-Attention + Style Cross-Attention),
scaled down to ~11.5M parameters (preset='small') with no CFG double-pass.

All ops are standard ONNX opset-17 primitives (Conv1d, Linear, LayerNorm,
GELU, SiLU, MatMul, Softmax) so WebGPU compiles cleanly even on GPUs without
shader-f16 (GTX 1050 Ti / RX 580).
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Tuple

import torch
import torch.nn as nn
import torch.nn.functional as F


@dataclass
class StudentConfig:
    latent_dim: int = 144       # 24 * 6 (matches KorvaTTS)
    text_dim: int = 256         # matches text_encoder.onnx output
    style_dim: int = 256        # matches voice_styles style_ttl
    hidden_dim: int = 256       # teacher: 512
    ffn_dim: int = 768          # teacher: 2048
    time_dim: int = 64
    n_blocks: int = 4           # teacher: 4
    n_heads: int = 4            # teacher: 8
    conv0_dilations: Tuple[int, ...] = (1, 2, 4)   # teacher: (1, 2, 4, 8)
    last_layers: int = 2        # teacher: 4
    kernel_size: int = 5
    rotary_base: float = 10000.0
    rotary_scale: float = 10.0


PRESETS = {
    "tiny": StudentConfig(hidden_dim=192, ffn_dim=512, n_blocks=4, n_heads=4, conv0_dilations=(1, 2, 4), last_layers=2),
    "small": StudentConfig(hidden_dim=256, ffn_dim=768, n_blocks=4, n_heads=4, conv0_dilations=(1, 2, 4), last_layers=2),
    "medium": StudentConfig(hidden_dim=320, ffn_dim=1024, n_blocks=4, n_heads=5, conv0_dilations=(1, 2, 4, 8), last_layers=3),
}


def build_fractional_rope(
    seq_len: int,
    mask: torch.Tensor | None,
    head_dim: int,
    device: torch.device,
    dtype: torch.dtype,
    base: float = 10000.0,
    scale: float = 10.0,
):
    """Exact Supertonic 3 / KorvaTTS fractional RoPE: angle(i, k) = (i / len) * (scale / base^(k/half))."""
    half = head_dim // 2
    theta = scale / (base ** (torch.arange(0, half, device=device, dtype=torch.float32) / half))  # [half]
    pos = torch.arange(seq_len, device=device, dtype=torch.float32)  # [L]
    if mask is not None:
        # mask: [B, 1, L] -> lengths: [B, 1]
        lengths = mask.sum(dim=-1).clamp(min=1.0).float()  # [B, 1]
        frac_pos = pos[None, :] / lengths  # [B, L]
    else:
        frac_pos = (pos / float(max(seq_len, 1)))[None, :]  # [1, L]
    # Pure broadcast multiply (exports as Mul, never Einsum)
    angles = frac_pos[:, None, :, None] * theta[None, None, None, :]  # [B, 1, L, half]
    return torch.cos(angles).to(dtype), torch.sin(angles).to(dtype)


def apply_rope(x: torch.Tensor, cos: torch.Tensor, sin: torch.Tensor) -> torch.Tensor:
    # x: [B, H, L, D]
    half = x.shape[-1] // 2
    x1, x2 = x[..., :half], x[..., half:]
    return torch.cat([x1 * cos - x2 * sin, x1 * sin + x2 * cos], dim=-1)


class SinusoidalTimeEncoder(nn.Module):
    def __init__(self, time_dim: int, hidden_dim: int):
        super().__init__()
        self.time_dim = time_dim
        self.mlp = nn.Sequential(
            nn.Linear(time_dim, hidden_dim),
            nn.SiLU(),
            nn.Linear(hidden_dim, hidden_dim),
            nn.SiLU(),
        )

    def forward(self, t: torch.Tensor) -> torch.Tensor:
        # t: [B] in [0, 1]
        half = self.time_dim // 2
        freqs = torch.exp(
            -math.log(10000.0) * torch.arange(half, device=t.device, dtype=torch.float32) / max(half - 1, 1)
        )
        args = t.float()[:, None] * freqs[None, :] * 1000.0
        emb = torch.cat([torch.sin(args), torch.cos(args)], dim=-1).to(t.dtype)
        return self.mlp(emb)


class ConvNeXtBlock1D(nn.Module):
    def __init__(self, dim: int, ffn_dim: int, kernel_size: int = 5, dilation: int = 1):
        super().__init__()
        pad = (kernel_size - 1) * dilation // 2
        self.dwconv = nn.Conv1d(dim, dim, kernel_size, padding=pad, dilation=dilation, groups=dim)
        self.norm = nn.LayerNorm(dim, eps=1e-5)
        self.pwconv1 = nn.Linear(dim, ffn_dim)
        self.pwconv2 = nn.Linear(ffn_dim, dim)
        self.gamma = nn.Parameter(torch.full((dim,), 0.1))

    def forward(self, x: torch.Tensor, mask: torch.Tensor) -> torch.Tensor:
        # x: [B, C, T], mask: [B, 1, T]
        res = x
        h = self.dwconv(x * mask)
        h = h.transpose(1, 2)  # [B, T, C]
        h = self.norm(h)
        h = self.pwconv2(F.gelu(self.pwconv1(h)))
        h = (h * self.gamma).transpose(1, 2)
        return (res + h) * mask


class CrossAttention1D(nn.Module):
    def __init__(self, dim: int, kv_dim: int, n_heads: int, use_rope: bool = False, rotary_base: float = 10000.0, rotary_scale: float = 10.0):
        super().__init__()
        assert dim % n_heads == 0
        self.n_heads = n_heads
        self.head_dim = dim // n_heads
        self.scale = self.head_dim ** -0.5
        self.use_rope = use_rope
        self.rotary_base = rotary_base
        self.rotary_scale = rotary_scale

        self.norm_q = nn.LayerNorm(dim, eps=1e-5)
        self.norm_kv = nn.LayerNorm(kv_dim, eps=1e-5)
        self.q_proj = nn.Linear(dim, dim)
        self.k_proj = nn.Linear(kv_dim, dim)
        self.v_proj = nn.Linear(kv_dim, dim)
        self.out_proj = nn.Linear(dim, dim)

    def forward(
        self,
        x: torch.Tensor,
        kv: torch.Tensor,
        x_mask: torch.Tensor,
        kv_mask: torch.Tensor | None = None,
    ) -> torch.Tensor:
        # x: [B, C, T_q], kv: [B, T_k, kv_dim], x_mask: [B, 1, T_q], kv_mask: [B, 1, T_k]
        B, C, T_q = x.shape
        T_k = kv.shape[1]

        q_in = self.norm_q(x.transpose(1, 2))
        kv_in = self.norm_kv(kv)

        q = self.q_proj(q_in).view(B, T_q, self.n_heads, self.head_dim).transpose(1, 2)  # [B, H, T_q, D]
        k = self.k_proj(kv_in).view(B, T_k, self.n_heads, self.head_dim).transpose(1, 2)
        v = self.v_proj(kv_in).view(B, T_k, self.n_heads, self.head_dim).transpose(1, 2)

        if self.use_rope:
            cos_q, sin_q = build_fractional_rope(T_q, x_mask, self.head_dim, x.device, q.dtype, self.rotary_base, self.rotary_scale)
            cos_k, sin_k = build_fractional_rope(T_k, kv_mask, self.head_dim, x.device, k.dtype, self.rotary_base, self.rotary_scale)
            q = apply_rope(q, cos_q, sin_q)
            k = apply_rope(k, cos_k, sin_k)

        scores = torch.matmul(q, k.transpose(-2, -1)) * self.scale  # [B, H, T_q, T_k]
        if kv_mask is not None:
            # kv_mask: [B, 1, T_k] -> [B, 1, 1, T_k]
            scores = scores + (1.0 - kv_mask[:, :, None, :]) * (-1e4)

        attn = torch.softmax(scores, dim=-1)
        out = torch.matmul(attn, v).transpose(1, 2).contiguous().view(B, T_q, C)
        out = self.out_proj(out).transpose(1, 2)
        return (x + out) * x_mask


class MainBlock(nn.Module):
    def __init__(self, cfg: StudentConfig):
        super().__init__()
        self.conv0 = nn.ModuleList([
            ConvNeXtBlock1D(cfg.hidden_dim, cfg.ffn_dim, cfg.kernel_size, d)
            for d in cfg.conv0_dilations
        ])
        self.time_film = nn.Linear(cfg.hidden_dim, cfg.hidden_dim * 2)
        self.text_attn = CrossAttention1D(
            cfg.hidden_dim, cfg.text_dim, cfg.n_heads,
            use_rope=True, rotary_base=cfg.rotary_base, rotary_scale=cfg.rotary_scale
        )
        self.conv1 = ConvNeXtBlock1D(cfg.hidden_dim, cfg.ffn_dim, cfg.kernel_size, dilation=1)
        self.style_attn = CrossAttention1D(cfg.hidden_dim, cfg.style_dim, cfg.n_heads, use_rope=False)
        self.conv2 = ConvNeXtBlock1D(cfg.hidden_dim, cfg.ffn_dim, cfg.kernel_size, dilation=1)

    def forward(
        self,
        x: torch.Tensor,
        t_emb: torch.Tensor,
        text_kv: torch.Tensor,
        style_kv: torch.Tensor,
        latent_mask: torch.Tensor,
        text_mask: torch.Tensor,
    ) -> torch.Tensor:
        for layer in self.conv0:
            x = layer(x, latent_mask)

        scale, shift = self.time_film(t_emb).chunk(2, dim=-1)  # [B, C]
        x = (x * (1.0 + scale[:, :, None]) + shift[:, :, None]) * latent_mask

        x = self.text_attn(x, text_kv, latent_mask, text_mask)
        x = self.conv1(x, latent_mask)
        x = self.style_attn(x, style_kv, latent_mask, None)
        x = self.conv2(x, latent_mask)
        return x


class StudentVectorField(nn.Module):
    def __init__(self, cfg: StudentConfig | None = None):
        super().__init__()
        self.cfg = cfg or PRESETS["small"]
        c = self.cfg
        self.proj_in = nn.Conv1d(c.latent_dim, c.hidden_dim, kernel_size=1)
        self.time_enc = SinusoidalTimeEncoder(c.time_dim, c.hidden_dim)
        self.blocks = nn.ModuleList([MainBlock(c) for _ in range(c.n_blocks)])
        self.last_conv = nn.ModuleList([
            ConvNeXtBlock1D(c.hidden_dim, c.ffn_dim, c.kernel_size, dilation=1)
            for _ in range(c.last_layers)
        ])
        self.proj_out = nn.Conv1d(c.hidden_dim, c.latent_dim, kernel_size=1)
        nn.init.zeros_(self.proj_out.weight)
        nn.init.zeros_(self.proj_out.bias)

    def forward(
        self,
        noisy_latent: torch.Tensor,  # [B, 144, T_lat]
        text_emb: torch.Tensor,      # [B, 256, T_text]
        style_ttl: torch.Tensor,     # [B, 50, 256]
        latent_mask: torch.Tensor,   # [B, 1, T_lat]
        text_mask: torch.Tensor,     # [B, 1, T_text]
        t: torch.Tensor,             # [B] in [0, 1]
    ) -> torch.Tensor:
        x = self.proj_in(noisy_latent * latent_mask) * latent_mask
        t_emb = self.time_enc(t)
        text_kv = text_emb.transpose(1, 2)  # [B, T_text, 256]

        for blk in self.blocks:
            x = blk(x, t_emb, text_kv, style_ttl, latent_mask, text_mask)
        for layer in self.last_conv:
            x = layer(x, latent_mask)

        return self.proj_out(x) * latent_mask


class StudentFlowStepWrapper(nn.Module):
    """Wraps StudentVectorField with KorvaTTS's exact Euler step ONNX interface."""

    def __init__(self, model: StudentVectorField):
        super().__init__()
        self.model = model

    def forward(
        self,
        noisy_latent: torch.Tensor,  # [1, 144, T_lat]
        text_emb: torch.Tensor,      # [1, 256, T_text]
        style_ttl: torch.Tensor,     # [1, 50, 256]
        latent_mask: torch.Tensor,   # [1, 1, T_lat]
        text_mask: torch.Tensor,     # [1, 1, T_text]
        current_step: torch.Tensor,  # [1]
        total_step: torch.Tensor,    # [1]
    ) -> torch.Tensor:
        t = current_step / total_step
        v = self.model(noisy_latent, text_emb, style_ttl, latent_mask, text_mask, t)
        dt = 1.0 / total_step
        return (noisy_latent + v * dt[:, None, None]) * latent_mask


def count_parameters(model: nn.Module) -> int:
    return sum(p.numel() for p in model.parameters())


if __name__ == "__main__":
    for name, cfg in PRESETS.items():
        m = StudentVectorField(cfg)
        print(f"preset={name:6s} params={count_parameters(m)/1e6:.2f}M")
