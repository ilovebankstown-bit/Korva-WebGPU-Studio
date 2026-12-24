import http.server
import os
import sys
import threading
import webbrowser
from pathlib import Path

os.chdir(Path(__file__).resolve().parent)

REQUIRED_MODELS = [
    "onnx/condition.onnx.gz",
    "onnx/duration_predictor.onnx.gz",
    "onnx/fusion17.onnx.gz",
    "onnx/text_encoder.onnx.gz",
    "onnx/vocoder.onnx.gz",
    "onnx/tts.json",
    "onnx/unicode_indexer.json",
    "vendor/ort-wasm-simd-threaded.asyncify.wasm.gz",
]

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".mjs": "text/javascript",
        ".wasm": "application/wasm",
    }

    def end_headers(self):
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        super().end_headers()

    def log_message(self, *args):
        pass

def check_models():
    missing = [p for p in REQUIRED_MODELS if not Path(p).is_file()]
    if missing:
        raise FileNotFoundError("Missing required v2.7 model files:\n  " + "\n  ".join(missing))

if __name__ == "__main__":
    check_models()
    port = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 8810
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler) as server:
        url = f"http://127.0.0.1:{port}/"
        print(f"Korva Studio 2.7 running at {url}  (Ctrl+C to stop)", flush=True)
        if "--quiet" not in sys.argv:
            threading.Timer(0.4, lambda: webbrowser.open(url)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
