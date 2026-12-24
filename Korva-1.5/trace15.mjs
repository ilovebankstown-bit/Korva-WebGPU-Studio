const params=new URL(location.href).searchParams;
let report,phase='init';
export function identity(adapter){
 if(!adapter)return null;
 const i=adapter.info||{},l=adapter.limits||{};
 return {vendor:i.vendor||null,architecture:i.architecture||null,description:i.description||null,device:i.device||null,isFallbackAdapter:i.isFallbackAdapter??adapter.isFallbackAdapter??null,subgroupMinSize:i.subgroupMinSize,subgroupMaxSize:i.subgroupMaxSize,maxInvocations:l.maxComputeInvocationsPerWorkgroup,timestampsSupported:adapter.features?.has('timestamp-query')};
}
export const profile=()=>report;
export function begin(){if(report){active=true;labels=[];skips=0;report={...report,phases:{}};phase='frontend'}}
export function stage(p){phase=p}
if(params.get('trace')==='1'){
 report={phases:{},unavailable:[]};
 for(const [type,op] of [['GPUComputePassEncoder','dispatchWorkgroups'],['GPUComputePassEncoder','dispatchWorkgroupsIndirect'],['GPUQueue','submit'],['GPUQueue','writeBuffer'],['GPUQueue','onSubmittedWorkDone'],['GPUCommandEncoder','copyBufferToBuffer'],['GPUBuffer','mapAsync']]){
  try{
   const proto=self[type].prototype,fn=proto[op];if(!fn)throw Error();
   proto[op]=function(...args){
    if(!active)return Reflect.apply(fn,this,args);
    const obj=report.phases[phase]??={};
    obj[op]=(obj[op]||0)+1;
    if(op==="mapAsync")obj.mapBufferBytes=(obj.mapBufferBytes||0)+this.size;
    const wait=op==='mapAsync'||op==='onSubmittedWorkDone',t=wait?performance.now():0;
    const v=Reflect.apply(fn,this,args);
    if(wait)v.then(()=>{const k=op+'HostMs';obj[k]=(obj[k]||0)+performance.now()-t},()=>{});
    return v
   }
  }catch{report.unavailable.push(type+'.'+op)}
 }
}
let dev,qs=[],labels=[],skips=0,active=false,issue;
if(params.get('trace')==='1'&&self.GPUAdapter){
 const request=GPUAdapter.prototype.requestDevice,pass=GPUCommandEncoder.prototype.beginComputePass;
 GPUAdapter.prototype.requestDevice=async function(opts={}){
  if(!this.features.has('timestamp-query'))return request.call(this,opts);
  const features=new Set(opts.requiredFeatures||[]);features.add('timestamp-query');
  let d;
  try{d=await request.call(this,{...opts,requiredFeatures:[...features]})}
  catch(e){issue=e.message;return request.call(this,opts)}
  if(!dev)dev=d
  return d;
 };
 GPUCommandEncoder.prototype.beginComputePass=function(desc={}){
  if(!active||!dev||desc.timestampWrites||labels.length>=65536){if(active)skips++;return pass.call(this,desc)}
  const bank=Math.floor(labels.length/1024),i=(labels.length%1024)*2;
  qs[bank]??=dev.createQuerySet({type:'timestamp',count:2048});
  labels.push(phase);
  return pass.call(this,{...desc,timestampWrites:{querySet:qs[bank],beginningOfPassWriteIndex:i,endOfPassWriteIndex:i+1}})
 };
}
export async function finish(){
 active=false;
 if(!report)return;
 const times=report.gpuPassTimes={count:labels.length,skipped:skips,ms:{},issue};
 if(!labels.length)return;
 const size=labels.length*16;
 let src,dst;
 try{
  src=dev.createBuffer({size,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC});
  dst=dev.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
  const e=dev.createCommandEncoder();for(let first=0;first<labels.length;first+=1024){
    e.resolveQuerySet(qs[first/1024],0,Math.min(1024,labels.length-first)*2,src,first*16);
  }e.copyBufferToBuffer(src,0,dst,0,size);
  dev.queue.submit([e.finish()]);await dst.mapAsync(GPUMapMode.READ);
  const a=new BigUint64Array(dst.getMappedRange());
  labels.forEach((name,i)=>{const ms=Number(a[2*i+1]-a[2*i])/1e6;if(ms>=0)times.ms[name]=(times.ms[name]||0)+ms});
  dst.unmap()
 }catch(e){times.issue=e.message}finally{src?.destroy();dst?.destroy()}
}
