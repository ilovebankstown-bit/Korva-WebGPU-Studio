const $=id=>document.getElementById(id);
const code=(k,n,mode)=>`
const K=${k}u;const N=${n}u;
@group(0) @binding(0) var<storage,read> a:array<f32>;
@group(0) @binding(1) var<storage,read> b:array<f32>;
@group(0) @binding(2) var<storage,read_write> c:array<f32>;
@group(0) @binding(3) var<storage,read> extra:array<f32>;
var<workgroup> lhs:array<f32,256>;
var<workgroup> rhs:array<f32,256>;
@compute @workgroup_size(16,16)
fn main(@builtin(global_invocation_id) g:vec3u,@builtin(local_invocation_id) l:vec3u){
 let x=g.x;let y=g.y;let j=l.y*16u+l.x;var v=0.0;
 ${mode==='post'?'v=a[y*N+x];':mode==='simple'?`
 for(var i=0u;i<K;i++){v+=a[y*K+i]*b[i*N+x];}`:`
 for(var i=0u;i<K;i+=16u){
  lhs[j]=a[y*K+i+l.x];rhs[j]=b[(i+l.y)*N+x];
  workgroupBarrier();
  for(var t=0u;t<16u;t++){v+=lhs[l.y*16u+t]*rhs[t*16u+l.x];}
  workgroupBarrier();
 }`}
 ${['post','fused'].includes(mode)?'let z=x*64u+y;c[z]=(v+extra[x])*extra[N+x]+extra[2u*N+z];':'c[y*N+x]=v;'}
}`;
let url;
$('run').onclick=async()=>{
 $('run').disabled=true;$('save').hidden=true;$('log').textContent='Preparing…\n';
 let d,hidden=document.hidden;const check=()=>hidden||=document.hidden;
 document.addEventListener('visibilitychange',check);
 try{
 const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
 d=await adapter.requestDevice();const info=adapter.info||{};
 const report={browser:navigator.userAgent,vendor:info.vendor,architecture:info.architecture,rows:64,synthetic:true,results:[]};
 let seed=198;
 const data=n=>Float32Array.from({length:n},()=>((seed=Math.imul(1664525,seed)+1013904223|0)/2147483648)*.05);
 for(const [k,n] of [[512,2048],[2048,512]]){
 const last=n===512,buffers=[];
 const make=x=>{const buf=d.createBuffer({size:x.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST});buffers.push(buf);d.queue.writeBuffer(buf,0,x);return buf};
 const a=data(64*k),b=data(k*n),extra=data(66*n),A=make(a),B=make(b),E=make(extra),C=make(new Float32Array(64*n)),T=make(new Float32Array(64*n));
 async function shader(mode){
  const module=d.createShaderModule({code:code(k,n,mode)});
  const pipeline=await d.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}});
  const post=mode==='post',fused=mode==='fused';
  const entries=[post?T:A,post?null:B,last&&!fused&&!post?T:C,post||fused?E:null].map((buffer,binding)=>buffer&&({binding,resource:{buffer}})).filter(Boolean);
  const group=d.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries});
  return p=>{p.setPipeline(pipeline);p.setBindGroup(0,group);p.dispatchWorkgroups(n/16,4)}
 }
 const modes=last?['simple','tiled','fused']:['simple','tiled'],ops={},out={};
 for(const m of modes){ops[m]=await shader(m);out[m]={times:[]}}
 if(last)ops.post=await shader('post');
 const read=d.createBuffer({size:C.size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
 for(let i=-1;i<6;i++)for(const m of (i%2?[...modes].reverse():modes)){
  if(hidden)throw Error('Tab hidden. Please repeat.');
  d.pushErrorScope('validation');
  const enc=d.createCommandEncoder(),p=enc.beginComputePass();ops[m](p);if(last&&m!=='fused')ops.post(p);p.end();
  if(i<0)enc.copyBufferToBuffer(C,0,read,0,C.size);
  const cmd=enc.finish(),start=performance.now();d.queue.submit([cmd]);await d.queue.onSubmittedWorkDone();
  const ms=performance.now()-start,error=await d.popErrorScope();if(error)throw error;
  if(i>=0){out[m].times.push(ms);continue}
  await read.mapAsync(GPUMapMode.READ);const values=new Float32Array(read.getMappedRange());let max=0;
  for(let y=0;y<64;y++)for(let j=0;j<8;j++){
   const x=(y*97+j*269)%n,z=x*64+y;let v=0;
   for(let t=0;t<k;t++)v+=a[y*k+t]*b[t*n+x];
   if(last)v=(v+extra[x])*extra[n+x]+extra[2*n+z];
   max=Math.max(max,Math.abs(v-values[last?z:y*n+x]))
  }
  read.unmap();if(!(max<1e-5))throw Error('Numerical check failed '+max);
  out[m].maxSampleError=max
 }
 for(const m of modes){const t=out[m],v=[...t.times].sort((a,b)=>a-b);t.medianMs=(v[2]+v[3])/2;
 $('log').textContent+=k+' × '+n+' · '+m+' · '+t.medianMs.toFixed(3)+' ms\n'}
 report.results.push({k,n,out});read.destroy();buffers.forEach(b=>b.destroy())
 }
 if(hidden)throw Error('Tab hidden. Please repeat.');
 if(url)URL.revokeObjectURL(url);$('save').href=url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));$('save').hidden=false;
 $('log').textContent+='Complete · submit to queue completion, six runs per variant.'
 }catch(e){$('log').textContent+='Failed · '+e.message}
 finally{d?.destroy();$('run').disabled=false;document.removeEventListener('visibilitychange',check)}
};
