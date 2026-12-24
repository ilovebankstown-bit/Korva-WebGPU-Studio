import {Tensor} from './vendor/ort.webgpu.min.mjs';
export class Bindings{
 constructor(device,feeds,capture){
  this.device=device;this.capture=capture;this.buffers=[];
  this.shape=JSON.stringify(Object.entries(feeds).map(([k,t])=>[k,t.dims]));
  this.inputs={};
  for(const [key,t] of Object.entries(feeds)){
   if(t.type!=='float32')throw Error('Unsupported input '+key);
   if(!capture&&t.location==='gpu-buffer')continue;
   this.inputs[key]=this.alloc(t.dims);
  }
  this.a=this.inputs.noisy_latent;this.b=this.alloc(this.a.dims);
  this.bytes=this.buffers.reduce((s,b)=>s+b.size,0);
 }
 alloc(dims){
  const size=Math.ceil(dims.reduce((a,b)=>a*b,1)/4)*16;
  const b=this.device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC});
  this.buffers.push(b);return Tensor.fromGpuBuffer(b,{dims,type:'float32'});
 }
 copy(encoder,src,dst){encoder.copyBufferToBuffer(src.gpuBuffer,0,dst.gpuBuffer,0,4*dst.size)}
 prepare(feeds){
  const q=this.device.queue;let enc;
  for(const [key,t] of Object.entries(feeds)){
   if(key==='current_step')continue;
   if(t.location==='gpu-buffer'){
    if(this.capture)this.copy(enc??=this.device.createCommandEncoder(),t,this.inputs[key]);
   }else q.writeBuffer(this.inputs[key].gpuBuffer,0,t.data)
  }
  if(enc)q.submit([enc.finish()]);
  this.feed={...feeds,...this.inputs};
 }
 async run(session,i){
  const src=this.capture||i%2===0?this.a:this.b,dst=src===this.a?this.b:this.a;
  const q=this.device.queue;
  if(this.capture&&i){const enc=this.device.createCommandEncoder();this.copy(enc,this.b,this.a);q.submit([enc.finish()])}
  q.writeBuffer(this.inputs.current_step.gpuBuffer,0,Float32Array.of(i));
  this.feed.noisy_latent=src;
  await session.run(this.feed,{denoised_latent:dst});
  return dst
 }
 destroy(){for(const b of this.buffers)b.destroy()}
}
