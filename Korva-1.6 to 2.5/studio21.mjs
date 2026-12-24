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
 const key=[opts.mode,opts.graph,opts.limit,opts.threads,opts.trace,opts.auto,opts.path].join('/');
 if(worker&&backend!==key)reset();
 if(!worker){worker=spawn(opts.graph,opts.threads,opts.trace,opts.limit,opts.path,opts.trace);backend=key}
 const w=worker;
 function fail(reason){
  if(w!==worker)return;
  reset();
  if(opts.path==='fold'&&!opts.trace){apply(base);return run({...opts,path:'reference'},start,reason)}
  if(opts.mode==='gpu'&&opts.auto){
   show('Retrying on CPU…');return run({...opts,mode:'cpu',graph:'fusion17',path:'reference'},start,reason)
  }
  busy(false);show('Stopped · '+reason);
 }
 w.onerror=e=>fail(e.message||'Worker error. Try CPU mode.');
 w.onmessage=async({data:d})=>{
   if(w!==worker)return;
   if(d.error)return fail(d.error);
   if(d.msg)return show((fallback?'Fallback · ':'')+d.msg);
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
   $('meta').textContent=seconds.toFixed(2)+' s · '+(opts.mode==='gpu'?'WebGPU + WASM':'CPU / WASM')+' · '+opts.steps+' steps · '+(opts.graph==='fast'?'Sprint':opts.graph==='fusion17'?'Fusion':'Batch')+' '+opts.limit+' · '+opts.path;
   $('result').hidden=false;draw(pcm);
   deviceLabel(d.stats);const {text,...settings}=opts;
   const frameBytes=pcm.buffer;
   const link=$('report');
   link.hidden=true;
   const report={settings,characters:text.length,elapsedMs:elapsed,audioSeconds:seconds,realTime:1000*seconds/d.stats.synthMs,gain,fallback,...d.stats};
   if(opts.trace)showKernels(d.stats.trace);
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
 run({trace,path:mode==='cpu'||(mode==='auto'&&!navigator.gpu)?'reference':$('path').value,limit:+$('limit').value,graph:$('graph').value,threads:+$('threads').value,auto:mode==='auto',text:$('text').value.trim(),lang:$('lang').value,voice:$('voice').value,steps:+$('steps').value,speed:+$('speed').value,seed:+$('seed').value,mode:mode==='auto'?(navigator.gpu?'gpu':'cpu'):mode},performance.now());
};
$('stop').onclick=()=>{reset();busy(false);show('Cancelled · engine released')};


const spawn=(g,t,trace=false,limit=32,path='reference',detail=false)=>new Worker('worker21.mjs?detail='+(detail?1:0)+'&path='+path+'&limit='+limit+'&g='+g+'&threads='+t+'&trace='+(trace?1:0),{type:'module'});
function deviceLabel(s){
 const i=s.adapterInfo;
 $('device').textContent=s.mode==='gpu'?'WebGPU · '+([i?.vendor,i?.architecture,i?.description].filter(Boolean).join(' ')||'adapter identity hidden by browser'):'CPU · '+s.threads+' WASM threads';
}
$('go').onclick=()=>generate();
$('trace').onclick=()=>generate(true);
const arms=['reference','fold'].map(path=>({graph:'fusion17',path,limit:32,name:path==='fold'?'Fold 32':'Fusion 32'}));
const base=arms[0],median=v=>{const x=[...v].sort((a,b)=>a-b);return (x[Math.floor((x.length-1)/2)]+x[Math.floor(x.length/2)])/2};
const apply=a=>{$('path').value=a.path;$('graph').value=a.graph;$('limit').value=a.limit};
const pct=x=>(100*x).toFixed(1)+'%';
let abort=null,urls=[],savedUrl,autoPick=false;
$('stop').addEventListener('click',()=>abort?.());
for(const id of ['path','mode','threads','graph','limit','steps','seed','speed','lang','voice'])$(id).addEventListener('change',()=>{
 if(autoPick&&!['path','graph','limit'].includes(id)){apply(base);$('outcome').textContent='Settings changed. Fusion 32 restored.'}
 autoPick=false
});
function render(r){
 const body=$('results').tBodies[0];body.replaceChildren();
 for(const a of arms){
  const row=body.insertRow(),v=r.scores.find(x=>x.name===a.name);
  const active=r.finished&&r.selected.name===a.name;
  if(active)row.className='winner';
  for(const s of [a.name,a.limit,v?.ms?Math.round(v.ms)+' ms':'—',v?.paired!=null?pct(v.paired):'—',active?'Selected':v?.reason||'Pending'])row.insertCell().textContent=s;
 }
 if(savedUrl)URL.revokeObjectURL(savedUrl);
 $('raw').href=savedUrl=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}));$('raw').hidden=false
}
function score(a,control,test,ok){
 const ms=median(test),referenceMs=median(control),gain=1-ms/referenceMs,paired=median(test.map((v,i)=>1-v/control[i]));
 const tailOK=Math.max(...test)<=1.05*Math.max(...control);
 const pass=ok&&gain>=.05&&paired>=.05&&tailOK;
 return {...a,ms,referenceMs,gain,paired,pass,reason:!ok?'Audio mismatch':!tailOK?'Slow outlier':pass?'Qualified':'Below 5%'}
}
$('pair').onclick=async()=>{
 const text=$('text').value.trim();
 if(!text||text.length>300||/\n\s*\n/.test(text)||['speed','seed'].some(k=>!$(k).value||!$(k).checkValidity()))return show('Use a short paragraph and valid speed and seed.');
 $('trend').replaceChildren();$('raw').hidden=true;reset();apply(base);autoPick=false;$('player').pause();busy(true);$('meter').hidden=false;$('meter').value=0;
 $('outcome').textContent='Preparing Fusion 32…';urls.forEach(v=>URL.revokeObjectURL(v));urls=[];$('clips').replaceChildren();
 const settings={mode:'gpu',threads:+$('threads').value,steps:+$('steps').value,speed:+$('speed').value,seed:+$('seed').value,voice:$('voice').value,lang:$('lang').value};
 $('raw').download='Korva-Fold-'+Date.now()+'.json';
 const order=arms.slice(1);
 for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 const r={version:'2.1',settings,characters:text.length,order,rows:[],scores:[{...base,reason:'Reference'}],selected:base,hidden:document.hidden,finished:false};
 let cancelled=false,rejectRun,ref,device,primary,other,profileWorker;
 const track=()=>{r.hidden||=document.hidden};
 document.addEventListener('visibilitychange',track);
 abort=()=>{cancelled=true;rejectRun?.(Error('Cancelled'))};
 function play(label,pcm,sr,peak){
  const a=document.createElement('audio'),p=document.createElement('p');p.textContent=label;a.controls=true;
  a.src=URL.createObjectURL(wave(pcm,sr,peak>1?.999/peak:1));urls.push(a.src);$('clips').append(p,a)
 }
 const open=(a,trace=false)=>spawn(a.graph,settings.threads,trace,a.limit,a.path);
 async function once(w,a,stage,round,opponent){
  if(cancelled)throw Error('Cancelled');
  let pcm,sr;const sent=performance.now();
  const stats=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Timeout')),240000);
   const fail=e=>{clearTimeout(timer);reject(e)};rejectRun=fail;
   w.onerror=e=>fail(Error(e.message||'Worker error'));
   w.onmessage=({data:d})=>{
    if(d.error)return fail(Error(d.error));
    if(d.msg)show(a.name+' · '+stage+' · '+d.msg);
    if(d.pcm){if(pcm)return fail(Error('Use one segment'));pcm=d.pcm;sr=d.sr}
    if(d.done){clearTimeout(timer);resolve(d.stats)}
   };
   w.postMessage({...settings,text})
  });
  if(cancelled)throw Error('Cancelled');
  const key=JSON.stringify([stats.mode,stats.threads,stats.adapterInfo,stats.browser]);device??=key;
  if(device!==key||stats.mode!=='gpu'||stats.path!==a.path||stats.limit!==a.limit||!pcm?.length||!(stats.synthMs>0)||Boolean(stats.trace)!==(stage.startsWith('profile')))throw Error('Backend, limit or trace mismatch');
  const responseMs=performance.now()-sent;
  if(!(sr>0)||r.sampleRate&&r.sampleRate!==sr)throw Error('Sample rate mismatch');
  r.sampleRate=sr;
  deviceLabel(stats);ref??=pcm;
  let sum=0,max=0;
  if(ref.length===pcm.length)for(let j=0;j<ref.length;j++){const d=pcm[j]-ref[j];sum+=d*d;max=Math.max(max,Math.abs(d))}
  const rms=Math.sqrt(sum/pcm.length),ok=pcm.length===ref.length&&rms<=.0001&&max<=.001;
  const row={...a,stage,round,opponent,...stats,responseMs,ok,rms,maxAbs:max,samples:pcm.length};
  r.rows.push(row);
  if(a===base&&!ok)throw Error('Reference changed');
  if(stage==='profile'||r.rows.length===1)play(stage==='profile'?'Profile · '+a.name:'Reference · Fusion 32',pcm,sr,stats.runs[0].peak);
  return row
 }
 async function block(a,index,stage){
  other=open(a);
  try{
   let ok=(await once(other,a,'warmup',0,stage)).ok;
   const c=[],t=[];
   for(let i=0;i<6;i++){
    for(const arm of ((i+index)%2?[a,base]:[base,a])){
     const v=await once(arm===base?primary:other,arm,stage,i+1,a.name);
     ok=ok&&v.ok;(arm===base?c:t).push(v.synthMs)
    }
   }
   return score(a,c,t,ok)
  }finally{other.terminate();other=null}
 }
 try{
  primary=open(base);await once(primary,base,'warmup',0,null);
  for(const [i,a] of order.entries()){
   $('outcome').textContent='Comparison '+(i+1)+' of 1 · '+a.name+' vs Fusion 32';
   let v;
   try{v=await block(a,i,'screen')}catch(err){
    if(cancelled||err.message==='Reference changed')throw err;
    v={...a,pass:false,reason:'Test failed',error:err.message};
   }r.scores.push(v);
   r.scores[0].ms=median(r.rows.filter(x=>x.name===base.name&&x.stage==='screen').map(x=>x.synthMs));
   $('meter').value=i+1;render(r)
  }
  const best=r.scores.filter(x=>x.pass).sort((a,b)=>b.paired-a.paired)[0];
  if(best&&!r.hidden){
   $('outcome').textContent='Confirming '+best.name+' with six new pairs…';
   r.confirmation=await block(best,1+order.findIndex(x=>x.name===best.name),'confirm');
   if(r.confirmation.pass&&!r.hidden)r.selected=best
  }
  primary.terminate();primary=null;
  if(r.hidden)r.selected=base;
  if(r.hidden)throw Error('Tab hidden');
  primary=open(r.selected);
  if(!(await once(primary,r.selected,'validation warmup',0,null)).ok)throw Error('Warmup waveform mismatch');
  const times=[];
  for(let j=1;j<=20;j++){
   $('outcome').textContent=r.selected.name+' · Stability run '+j+' of 20';
   const v=await once(primary,r.selected,'validation',j,null);
   if(!v.ok)throw Error('Validation waveform mismatch');
   times.push(v.synthMs);$('meter').value=1+j/20
  }
  const durationMs=1000*ref.length/r.sampleRate,targetMs=durationMs/3;
  const hits=times.filter(t=>t<=targetMs).length,p90=[...times].sort((a,b)=>a-b)[17];
  if(r.hidden)throw Error('Tab hidden');
  const valid=r.rows.filter(v=>v.stage==='validation');
  const blocks=[0,5,10,15].map(i=>{
    const rows=valid.slice(i,i+5),ms=median(times.slice(i,i+5));
    const phase=k=>median(rows.map(v=>v.runs[0][k]));
    return {first:i+1,last:i+5,ms,speed:durationMs/ms,frontendMs:phase('frontendMs'),flowHostMs:phase('flowHostMs'),vocoderAndWaitMs:phase('vocoderAndWaitMs'),responseMs:median(rows.map(v=>v.responseMs))}
  });
  r.validation={durationMs,targetMs,times,hits,p90,median:median(times),speed:durationMs/median(times),max:Math.max(...times),targetMet:hits===20,blocks};
  const table=document.createElement('table');
  for(const cells of [['Runs','Median','Playback ×','Flow (host)'],...blocks.map(b=>[b.first+'–'+b.last,Math.round(b.ms)+' ms',b.speed.toFixed(2)+'×',Math.round(b.flowHostMs)+' ms'])]){
   const tr=table.insertRow();for(const v of cells)tr.insertCell().textContent=v
  }
  $('trend').append(table);render(r);
  $('outcome').textContent='Pausing for 5 seconds before three recovery runs…';
  const paused=performance.now();
  await new Promise((resolve,reject)=>{const timer=setTimeout(resolve,5000);rejectRun=e=>{clearTimeout(timer);reject(e)}});
  r.recovery={pauseMs:performance.now()-paused,times:[]};
  for(let j=1;j<=3;j++){
   const v=await once(primary,r.selected,'recovery',j,null);
   if(!v.ok)throw Error('Recovery waveform mismatch');
   r.recovery.times.push(v.synthMs)
  }
  if(r.hidden)throw Error('Tab hidden');
  const note=document.createElement('p');note.textContent='After pause · '+r.recovery.times.map(t=>Math.round(t)+' ms').join(' → ');$('trend').append(note);
  r.profiles={};
  for(const a of arms){
   if(r.scores.find(v=>v.path===a.path)?.error)continue;
   $('outcome').textContent='Profiling '+a.name+' separately…';
   profileWorker=open(a,true);
   try{
    const warm=await once(profileWorker,a,'profile warmup',0,null);
    const p=await once(profileWorker,a,'profile',1,null);
    const gpu=p.trace?.gpuPassTimes;
    const passes=Object.entries(gpu?.ms||{}).filter(([k])=>/^step/.test(k));
    const totals={};
    for(const [name,obj] of Object.entries(p.trace?.phases||{}))if(/^step/.test(name)){
     for(const [key,value] of Object.entries(obj))totals[key]=(totals[key]||0)+value
    }
    r.profiles[a.path]={ok:warm.ok&&p.ok,totals,hostFlowMs:p.runs[0].flowHostMs,measuredStepGpuMs:passes.length?passes.reduce((n,[,v])=>n+v,0):null,stepsWithTimestamps:passes.length,skipped:gpu?.skipped,issue:gpu?.issue};
    if(!warm.ok||!p.ok)throw Error('Profile waveform mismatch')
   }catch(e){
    if(cancelled||a.path===r.selected.path||a===base)throw e;
    r.profiles[a.path]={...r.profiles[a.path],error:e.message}
   }finally{profileWorker.terminate();profileWorker=null}
  }
  if(r.hidden)throw Error('Tab hidden');
  $('outcome').textContent='Measuring individual shaders on '+r.selected.name+'…';
  profileWorker=spawn(r.selected.graph,settings.threads,true,32,r.selected.path,true);
  try{
   const detail=await once(profileWorker,r.selected,'profile shaders',1,null);
   if(!detail.ok)throw Error('Shader profile waveform mismatch');
   showKernels(detail.trace)
  }catch(e){
   if(cancelled||e.message==='Reference changed')throw e;
   r.shaderProfileError=e.message;$('kernels').textContent='Shader probe unavailable · '+e.message
  }
  if(r.hidden)throw Error('Tab hidden');
  apply(r.selected);$('mode').value='gpu';autoPick=true;r.finished=true;
  worker=primary;primary=null;backend=['gpu',r.selected.graph,r.selected.limit,settings.threads,false,false,r.selected.path].join('/');
  $('outcome').textContent=r.selected.name+' selected · '+hits+'/20 at 3× or faster · '+r.validation.speed.toFixed(2)+'× median · '+Math.round(median(times))+' ms · p90 '+Math.round(p90)+' ms · worst '+Math.round(Math.max(...times))+' ms';
  show('Benchmark complete')
 }catch(e){r.error=e.message;r.selected=base;apply(base);$('outcome').textContent=e.message+' · Fusion 32 retained.';show('Benchmark stopped')}
 finally{document.removeEventListener('visibilitychange',track);primary?.terminate();other?.terminate();profileWorker?.terminate();abort=null;busy(false);render(r)}
};
function showKernels(trace){
 const kernels=trace?.gpuPassTimes?.kernels||{};
 const rows=Object.entries(kernels).sort((a,b)=>b[1].ms-a[1].ms);
 const total=rows.reduce((s,[,k])=>s+k.ms,0);
 const el=$('kernels');el.replaceChildren();
 if(!rows.length||!total){el.textContent='Individual shader timing unavailable on this adapter.';return}
 const p=document.createElement('p');p.textContent='Step 2 · leading shaders by recorded GPU time. Separate passes affect timing.';el.append(p);
 const table=document.createElement('table');el.append(table);
 for(const fields of [['Shader','Calls','GPU ms','Share'],...rows.slice(0,8).map(([name,k])=>[name,k.count,k.ms.toFixed(2),pct(k.ms/total)])]){
  const row=table.insertRow();for(const f of fields)row.insertCell().textContent=f
 }
}
