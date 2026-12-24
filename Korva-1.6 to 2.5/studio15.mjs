const $=id=>document.getElementById(id);
for(const [id,label] of Object.entries({bao_kim:'Bảo Kim',khanh_vy:'Khánh Vy',ngoc_huyen:'Ngọc Huyền',phuong_linh:'Phương Linh',quynh_nhu:'Quỳnh Như',gia_bao:'Gia Bảo',hoang_nam:'Hoàng Nam',huu_dat:'Hữu Đạt',quang_huy:'Quang Huy',thanh_phong:'Thanh Phong'}))$('voice').add(new Option(label,id));
$('text').oninput=()=>$('count').textContent=$('text').value.length+' / 5000';
$('text').oninput();
let worker,backend,audioUrl,reportUrl;
function reset(){worker?.terminate();worker=null}
function busy(on){
 $('trace').disabled=$('pair').disabled=$('go').disabled=on;$('stop').hidden=!on;
 for(const el of document.querySelectorAll('textarea,input,select'))el.disabled=on;
}
function show(s){$('status').textContent=s}
function wave(pcm,sr,gain){
 const buf=new ArrayBuffer(44+pcm.length*2),v=new DataView(buf);
 for(const [pos,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])
   for(let i=0;i<s.length;i++)v.setUint8(pos+i,s.charCodeAt(i));
 for(const [pos,x] of [[4,buf.byteLength-8],[16,16],[24,sr],[28,2*sr],[40,pcm.length*2]])v.setUint32(pos,x,true);
 for(const [pos,x] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(pos,x,true);
 for(let i=0;i<pcm.length;i++)v.setInt16(44+i*2,Math.round(pcm[i]*gain*32767),true);
 return new Blob([buf],{type:'audio/wav'});
}
function draw(pcm){
 const c=$('scope'),ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);
 ctx.fillStyle='#bceaac';
 for(let x=0;x<c.width;x+=5){
  let max=0;
  for(let i=Math.floor(x*pcm.length/c.width);i<Math.min(pcm.length,(x+5)*pcm.length/c.width);i++)max=Math.max(max,Math.abs(pcm[i]));
  const h=Math.max(1,Math.sqrt(max)*79);ctx.fillRect(x,80-h,3,2*h);
 }
}
function run(opts,start,fallback=''){
 const parts=[];let count=0,sr;
 const key=[opts.mode,opts.graph,opts.threads,opts.trace,opts.auto].join('/');
 if(worker&&backend!==key)reset();
 if(!worker){worker=spawn(opts.graph,opts.threads,opts.trace);backend=key}
 const w=worker;
 function fail(reason){
  if(w!==worker)return;
  reset();
  if(opts.graph==='static15'&&!opts.trace){$('graph').value='fast';return run({...opts,graph:'fast'},start,reason)}
  if(opts.mode==='gpu'&&opts.auto){
   show('Retrying on CPU…');return run({...opts,mode:'cpu',graph:'fast'},start,reason)
  }
  busy(false);show('Stopped · '+reason);
 }
 w.onerror=e=>fail(e.message||'Worker error. Try CPU mode.');
 w.onmessage=async({data:d})=>{
   if(w!==worker)return;
   if(d.error)return fail(d.error);
   if(d.msg)return show((fallback?'CPU fallback · ':'')+d.msg);
   if(d.pcm){
    sr=d.sr;
    if(count)parts.push(new Float32Array(Math.round(sr*.3)));
    parts.push(d.pcm);count++;return;
   }
   if(!d.done)return;
   const pcm=new Float32Array(parts.reduce((a,b)=>a+b.length,0));let i=0;
   for(const part of parts){pcm.set(part,i);i+=part.length}
   const peak=Math.max(...d.stats.runs.map(r=>r.peak)),gain=peak>1?.999/peak:1;
   const blob=wave(pcm,sr,gain),seconds=pcm.length/sr;
   if(audioUrl)URL.revokeObjectURL(audioUrl);
   audioUrl=URL.createObjectURL(blob);
   $('player').src=$('wav').href=audioUrl;$('wav').download='Korva-'+opts.voice+'.wav';
   $('who').textContent=$('voice').selectedOptions[0].text;
   const elapsed=performance.now()-start;
   $('meta').textContent=seconds.toFixed(2)+' s · '+(opts.mode==='gpu'?'WebGPU + WASM':'CPU / WASM')+' · '+opts.steps+' steps · '+opts.graph;
   $('result').hidden=false;draw(pcm);
   deviceLabel(d.stats);const {text,...settings}=opts;
   const frameBytes=pcm.buffer;
   const link=$('report');
   link.hidden=true;
   const report={settings,characters:text.length,elapsedMs:elapsed,audioSeconds:seconds,realTime:1000*seconds/d.stats.synthMs,gain,fallback,...d.stats};
   try{
     report.pcmSHA256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',frameBytes)),x=>x.toString(16).padStart(2,'0')).join('');
   }catch{report.pcmSHA256=null}
   if(worker!==w)return;
   $('log').textContent=JSON.stringify(report,null,2);
   if(reportUrl)URL.revokeObjectURL(reportUrl);
   $('report').href=reportUrl=URL.createObjectURL(new Blob([$('log').textContent],{type:'application/json'}));
   $('report').hidden=$('diag').hidden=false;
   show((fallback?'Fallback · ':'')+(elapsed/1000).toFixed(2)+' s elapsed · '+report.realTime.toFixed(2)+'× real time (synthesis)');
   busy(false);
 };
 w.postMessage(opts);
}
function generate(trace=false){
 if(location.protocol==='file:')return show('Run start.py and use the localhost page.');
 if(!$('text').value.trim())return show('Enter some text first.');
 for(const id of ['speed','seed'])if(!$(id).value||!$(id).checkValidity())return show('Check '+id+' in settings.');
 const mode=trace?'gpu':$('mode').value;
 $('player').pause();busy(true);show('Preparing engine…');
 run({trace,graph:$('graph').value,threads:+$('threads').value,auto:mode==='auto',text:$('text').value.trim(),lang:$('lang').value,voice:$('voice').value,steps:+$('steps').value,speed:+$('speed').value,seed:+$('seed').value,mode:mode==='auto'?(navigator.gpu?'gpu':'cpu'):mode},performance.now());
};
$('stop').onclick=()=>{reset();busy(false);show('Cancelled · engine released')};


const spawn=(g,t,trace=false)=>new Worker('worker15.mjs?g='+g+'&threads='+t+'&trace='+(trace?1:0),{type:'module'});
function deviceLabel(s){
 const i=s.adapterInfo;
 $('device').textContent=s.mode==='gpu'?'WebGPU · '+([i?.vendor,i?.architecture,i?.description].filter(Boolean).join(' ')||'adapter identity hidden by browser'):'CPU · '+s.threads+' WASM threads';
}
$('go').onclick=()=>generate();
$('trace').onclick=()=>generate(true);
const median=a=>a.slice().sort((a,b)=>a-b)[1];
let urls=[],abort=null,tuned=false;
for(const id of ['threads','voice','lang','mode','steps','speed','seed','graph']){
 $(id).addEventListener('change',()=>{if(tuned&&id!=='graph'){$('graph').value='fast';$('outcome').textContent='Settings changed. Sprint restored.'}tuned=false})
}
$('stop').addEventListener('click',()=>abort?.());
$('pair').onclick=async()=>{
 const text=$('text').value.trim(),mode=$('mode').value,threads=+$('threads').value;
 if(!text||text.length>300||/\n\s*\n/.test(text)||['speed','seed'].some(id=>!$(id).value||!$(id).checkValidity()))return show('Check speed and seed and use one paragraph of 1–300 characters.');
 reset();busy(true);$('player').pause();$('graph').value='fast';tuned=false;
 urls.forEach(x=>URL.revokeObjectURL(x));urls=[];$('clips').replaceChildren();$('raw').hidden=true;
 $('outcome').textContent='Warming Sprint, then Batch…';
 const settings={voice:$('voice').value,lang:$('lang').value,steps:+$('steps').value,seed:+$('seed').value,speed:+$('speed').value,threads};
 let stopped=false,rejectRun,hidden=document.hidden,reference,device,backendMode=mode==='auto'?(navigator.gpu?'gpu':'cpu'):mode;
 const pool={},rows=[],track=()=>{hidden||=document.hidden};
 document.addEventListener('visibilitychange',track);
 abort=()=>{stopped=true;rejectRun?.(Error('Cancelled'))};
 function close(){for(const w of Object.values(pool))w.terminate()}
 async function one(g,trial){
  const w=pool[g]??=spawn(g,threads);
  let pcm,sr;
  const stats=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Worker timed out')),240000);
   const fail=e=>{clearTimeout(timer);reject(e)};
   rejectRun=fail;w.onerror=e=>fail(Error(e.message||'Worker error'));
   w.onmessage=({data:d})=>{
    if(d.error)return fail(Error(d.error));
    if(d.pcm){if(pcm)return fail(Error('Use one segment.'));pcm=d.pcm;sr=d.sr}
    if(d.msg)show((g==='fast'?'Sprint':'Batch')+' · '+(trial?'pair '+trial:'warmup')+' · '+d.msg);
    if(d.done){clearTimeout(timer);resolve(d.stats)}
   };
   w.postMessage({...settings,mode:backendMode,auto:mode==='auto',text})
  });
  if(stopped)throw Error('Cancelled');
  deviceLabel(stats);
  const key=JSON.stringify([stats.mode,stats.adapterInfo,stats.threads]);
  device??=key;
  if(device!==key||stats.mode!==backendMode||!pcm?.length||stats.synthMs<=0)throw Error('Inconsistent device or invalid run');
  reference??=pcm;
  if(reference.length!==pcm.length)throw Error('Sample counts differ');
  let peak=0,sum=0;
  for(let i=0;i<pcm.length;i++){const d=pcm[i]-reference[i];peak=Math.max(peak,Math.abs(d));sum+=d*d}
  rows.push({graph:g,trial,warmup:!trial,rms:Math.sqrt(sum/pcm.length),maxAbs:peak,...stats});
  if(!trial){
   const a=document.createElement('audio'),l=document.createElement('p'),p=stats.runs[0].peak;
   l.textContent=g==='fast'?'Sprint':'Batch';a.controls=true;
   a.src=URL.createObjectURL(wave(pcm,sr,p>1?.999/p:1));urls.push(a.src);$('clips').append(l,a)
  }
 }
 let result={settings,characters:text.length,rows,selected:'fast'};
 try{
  try{await one('fast',0)}catch(e){
   if(stopped||mode!=='auto'||backendMode!=='gpu'||rows.length)throw e;
   pool.fast.terminate();delete pool.fast;backendMode='cpu';device=null;result.gpuFailure=e.message;await one('fast',0)
  }
  await one('static15',0);
  for(let i=1;i<=3;i++)for(const g of (i===2?['static15','fast']:['fast','static15']))await one(g,i);
  const times=g=>rows.filter(x=>x.graph===g&&x.trial).map(x=>x.synthMs);
  const a=times('fast'),b=times('static15'),s=median(a),m=median(b),paired=median(a.map((v,i)=>1-b[i]/v));
  const parity=rows.every(r=>r.rms<=.0001&&r.maxAbs<=.001);
  const pick=!hidden&&parity&&m<=s*.95&&paired>=.05;
  result={...result,sprintMs:s,batchMs:m,pairedReduction:paired,parity,selected:pick?'static15':'fast'};
  $('graph').value=result.selected;tuned=true;
  if(result.gpuFailure)$('mode').value='cpu';
  $('outcome').textContent='Sprint '+s.toFixed(0)+' ms · Batch '+m.toFixed(0)+' ms · '+(pick?'Batch':'Sprint')+' selected. '+(hidden?'Tab hidden during test. ':!parity?'Waveform check failed. ':'')+(result.gpuFailure?'GPU failed. Tuned on CPU.':'');
  show('Tuning complete')
 }catch(e){result.error=e.message;$('outcome').textContent=e.message+' · Sprint retained';show('Tuning stopped')}
 finally{
  document.removeEventListener('visibilitychange',track);close();abort=null;busy(false);
  $('raw').href=URL.createObjectURL(new Blob([JSON.stringify({...result,hidden},null,2)],{type:'application/json'}));urls.push($('raw').href);$('raw').hidden=false;
 }
};
