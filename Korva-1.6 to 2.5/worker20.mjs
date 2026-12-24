import {Bindings} from './bind20.mjs';
const path=new URL(location.href).searchParams.get('path')||'reference';
let pool;
const requested=Number(new URL(location.href).searchParams.get('limit'));const limit=[8,12,16,24,32,48,64].includes(requested)?requested:16;
import {identity,profile,begin,stage,finish} from './trace15.mjs';
const model=new URL(location.href).searchParams.get('g')==='fusion17'?'fusion17':new URL(location.href).searchParams.get('g')==='static15'?'static15':'unpadded';
// Adapted from dogenthq/KorvaTTS 0.1.3, Apache-2.0. See NOTICE.
import * as ort from './vendor/ort.webgpu.min.mjs';
ort.env.wasm.numThreads=Number(new URL(location.href).searchParams.get("threads"))||(self.crossOriginIsolated?Math.max(1,Math.min(4,Math.floor((navigator.hardwareConcurrency||2)/2))):1);
ort.env.wasm.wasmPaths=new URL('./vendor/',import.meta.url).href;
const now=()=>performance.now(), F=(data,dims)=>new ort.Tensor('float32',data,dims);
const mask=n=>F(new Float32Array(n).fill(1),[1,1,n]);
const scalar=n=>F(Float32Array.of(n),[1]);
const get=async p=>{const r=await fetch(p);if(!r.ok)throw Error(p+' '+r.status);return r.json()};
const session={},styles=new Map();
let cfg,table,gpu,adapter,initMs;
const status=msg=>postMessage({msg});
async function init(mode,auto){
 const start=now();
 gpu=mode==='gpu';
 if(gpu){
   adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});
   if(!adapter)throw Error('No WebGPU adapter');
   if(auto&&(adapter.info?.isFallbackAdapter||adapter.info?.architecture==='swiftshader'))throw Error('Software GPU detected');
   ort.env.webgpu.adapter=adapter;
 }
 [cfg,table]=await Promise.all(['tts','unicode_indexer'].map(n=>get('onnx/'+n+'.json')));
 // No simultaneous GPU and standalone WASM session creation.
 for(const name of ['condition',model,'vocoder','duration_predictor','text_encoder']){
   status('Opening '+name.replaceAll('_',' ')+'…');
   const resident=gpu&&(name==='condition'||name===model);
   const accelerated=resident||(gpu&&name==='vocoder');
   session[name]=await ort.InferenceSession.create('./onnx/'+name+'.onnx',{
     enableGraphCapture:gpu&&name===model&&path==="capture",executionProviders:accelerated?['webgpu','wasm']:['wasm'],
     ...(resident?{preferredOutputLocation:'gpu-buffer'}:{}),...(accelerated?{extra:{ep:{webgpuexecutionprovider:{maxNumPendingDispatches:String(limit)}}}}:{}),graphOptimizationLevel:'all',logSeverityLevel:3
   });
 }
 initMs=now()-start;
}
function normalized(s,l){
 s=s.normalize('NFKD').replace(/[\u{1f600}-\u{1f64f}\u{1f300}-\u{1f5ff}\u{1f680}-\u{1f6ff}\u{1f700}-\u{1faff}☀-⛿✀-➿\u{1f1e6}-\u{1f1ff}]/gu,'')
 .replace(/[–‑—]/g,'-').replace(/[“”]/g,'"').replace(/[‘’´\x60]/g,"'").replace(/[_\[\]|\/#→←]/g,' ').replace(/[♥☆♡©\\]/g,'')
 .replaceAll('@',' at ').replaceAll('e.g.,','for example, ').replaceAll('i.e.,','that is, ').replace(/ ([,.!?;:'])/g,'$1')
 .replace(/(["'])\1+/g,'$1').replace(/\s+/g,' ').trim();
 if(!s)throw Error('Please enter readable text.');
 if(!/[.!?;:,'"\)\]}…。」』】〉》›»]$/.test(s))s+='.';
 return '<'+l+'>'+s+'</'+l+'>';
}
function split(text){
 const out=[];
 for(const p of text.trim().split(/\n\s*\n+/)){
   let buf='';
   const add=t=>{if(buf&&buf.length+t.length+1>300){out.push(buf);buf=''}buf+=(buf?' ':'')+t};
   for(let s of p.trim().split(/(?<!\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|Ph\.D|etc|e\.g|i\.e|vs|Inc|Ltd|Co|Corp|St|Ave|Blvd|[A-Z])\.)(?<=[.!?])\s+/)){
    if(s.length<=300)add(s);else for(let w of s.split(/\s+/))for(let k=0;k<w.length;k+=300)add(w.slice(k,k+300));
   }
   if(buf)out.push(buf);
 }
 return out;
}
function tail(a,sr){
 let gap=-1,run=0,best=-1;
 for(let i=Math.max(0,a.length-Math.floor(.6*sr)),f=Math.floor(.02*sr);i<a.length-f;i+=f){
   let sum=0;for(let j=i;j<i+f;j++)sum+=a[j]*a[j];
   if(sum/f<.0001){if(!run)gap=i;run+=f}
   else {if(run>=.05*sr)best=gap;run=0}
 }
 if(run>=.05*sr)best=gap;
 if(best>=0){
   let j=best+Math.floor(.05*sr),peak=0;
   for(let k=j;k<a.length;k++)peak=Math.max(peak,Math.abs(a[k]));
   if(peak<.05||(a.length-j<=Math.floor(.35*sr)&&peak>=.4))a=a.slice(0,j);
 }
 const n=Math.min(a.length,Math.floor(.03*sr));
 for(let i=0;i<n;i++)a[a.length-n+i]*=n===1?1:(n-1-i)/(n-1);
 return a;
}
function gaussian(seed){
 const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return (seed+.5)/4294967296};
 return ()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
}
async function synth(o){
 const cold=!cfg;if(cold)await init(o.mode,o.auto);
 begin();const start=now(),sr=cfg.ae.sample_rate,seq=split(o.text),noise=gaussian(o.seed),runs=[];
 if(!styles.has(o.voice)){
  const data=await get('voice_styles/'+o.voice+'.json'),st={};
  for(const n of ['style_ttl','style_dp'])st[n]=F(Float32Array.from(data[n].data.flat(Infinity)),data[n].dims);
  styles.set(o.voice,st);
 }
 const {style_ttl,style_dp}=styles.get(o.voice);
 for(const [ix,str] of seq.entries()){
   stage('frontend');const t=now(),ids=Array.from(normalized(str,o.lang),c=>table[c.codePointAt(0)]).filter(i=>i>=0);
   const base={text_ids:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),text_mask:mask(ids.length)};
   const {duration}=await session.duration_predictor.run({...base,style_dp});
   const sec=Math.fround(duration.data[0]/o.speed);
   if(!(sec>0&&sec<100))throw Error('Unexpected duration. Split the text into shorter paragraphs.');
   const {text_emb}=await session.text_encoder.run({...base,style_ttl});
   const k=cfg.ttl.chunk_compress_factor,d=cfg.ttl.latent_dim*k,n=Math.ceil(Math.floor(Math.fround(sec*sr))/(cfg.ae.base_chunk_size*k));
   const a=Float32Array.from({length:d*n},noise);
   let z=F(a,[1,d,n]);
   stage('condition');const projected=await session.condition.run({text_emb,style_ttl});
   if(Object.keys(projected).length!==12||gpu&&Object.values(projected).some(t=>t.location!=='gpu-buffer'))throw Error('Projection cache binding failed');
   const feed={...projected,text_emb,style_ttl,text_mask:base.text_mask,latent_mask:mask(n),total_step:scalar(o.steps)};
   const e=now(),bound=gpu&&path!=='reference',passMs=[];
   let reused=false;
   if(bound){
    const feeds={...feed,noisy_latent:z,current_step:scalar(0)};
    const shape=JSON.stringify(Object.entries(feeds).map(([k,t])=>[k,t.dims]));
    if(pool&&pool.shape!==shape){
     if(path==='capture')throw Error('Capture shape changed');
     pool.destroy();pool=null;
    }
    reused=!!pool;
    pool??=new Bindings(ort.env.webgpu.device,feeds,path==='capture');
    pool.prepare(feeds);
   }
   const ready=now();
   for(let i=0;i<o.steps;i++){
    status('Pass '+(i+1)+' / '+o.steps+' · segment '+(ix+1)+' / '+seq.length);
    stage('step'+(i+1));const tick=now();
    if(bound){z=await pool.run(session[model],i);passMs.push(now()-tick);continue}
    const old=z;
    z=(await session[model].run({...feed,noisy_latent:z,current_step:scalar(i)})).denoised_latent;
    if(gpu&&z.location!=='gpu-buffer')throw Error('GPU output binding unavailable');
    old.dispose();passMs.push(now()-tick);
   }
   for(const t of Object.values(projected))t.dispose();
   stage('vocoder');const v=now();status('Rendering waveform…');
   const wav=(await session.vocoder.run({latent:z})).wav_tts;if(!bound)z.dispose();
   const pcm=tail(wav.data.slice(0,Math.floor(sec*sr)),sr);wav.dispose();
   let peak=0;for(const f of pcm)peak=Math.max(peak,Math.abs(f));
   if(!Number.isFinite(peak)||peak<1e-6)throw Error('Invalid waveform');
   runs.push({passMs,prepareMs:ready-e,reused,poolBytes:pool?.bytes||0,sec,peak,samples:pcm.length,frontendMs:e-t,flowHostMs:v-e,vocoderAndWaitMs:now()-v});
   postMessage({pcm,sr},[pcm.buffer]);
 }
 const synthMs=now()-start;await finish();
 postMessage({done:true,stats:{version:"2.0",path,limit,adapterInfo:identity(adapter),browser:navigator.userAgent,trace:profile(),mode:o.mode,adapter:adapter?.info?.architecture,threads:ort.env.wasm.numThreads,initMs:cold?initMs:0,synthMs,runs}});
}
self.onmessage=({data})=>synth(data).catch(e=>postMessage({error:String(e?.message||e)}));
