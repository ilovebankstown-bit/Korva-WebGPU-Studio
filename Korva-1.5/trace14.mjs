const params=new URL(location.href).searchParams;
let report,phase='init';
export function identity(adapter){
 if(!adapter)return null;
 const i=adapter.info||{},l=adapter.limits||{};
 return {vendor:i.vendor||null,architecture:i.architecture||null,description:i.description||null,device:i.device||null,isFallbackAdapter:i.isFallbackAdapter??adapter.isFallbackAdapter??null,subgroupMinSize:i.subgroupMinSize,subgroupMaxSize:i.subgroupMaxSize,maxInvocations:l.maxComputeInvocationsPerWorkgroup,timestampsSupported:adapter.features?.has('timestamp-query')};
}
export const profile=()=>report;
export function begin(){if(report){report={...report,phases:{}};phase='frontend'}}
export function stage(p){phase=p}
if(params.get('trace')==='1'){
 report={phases:{},unavailable:[]};
 for(const [type,op] of [['GPUComputePassEncoder','dispatchWorkgroups'],['GPUComputePassEncoder','dispatchWorkgroupsIndirect'],['GPUQueue','submit'],['GPUQueue','writeBuffer'],['GPUQueue','onSubmittedWorkDone'],['GPUCommandEncoder','copyBufferToBuffer'],['GPUBuffer','mapAsync']]){
  try{
   const proto=self[type].prototype,fn=proto[op];if(!fn)throw Error();
   proto[op]=function(...args){
    const obj=report.phases[phase]??={};
    obj[op]=(obj[op]||0)+1;
    const wait=op==='mapAsync'||op==='onSubmittedWorkDone',t=wait?performance.now():0;
    const v=Reflect.apply(fn,this,args);
    if(wait)v.then(()=>{const k=op+'HostMs';obj[k]=(obj[k]||0)+performance.now()-t},()=>{});
    return v
   }
  }catch{report.unavailable.push(type+'.'+op)}
 }
}
