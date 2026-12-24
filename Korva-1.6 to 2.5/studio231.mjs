const $=id=>document.getElementById(id);
for(const [id,label] of Object.entries({bao_kim:'Bảo Kim',khanh_vy:'Khánh Vy',ngoc_huyen:'Ngọc Huyền',phuong_linh:'Phương Linh',quynh_nhu:'Quỳnh Như',gia_bao:'Gia Bảo',hoang_nam:'Hoàng Nam',huu_dat:'Hữu Đạt',quang_huy:'Quang Huy',thanh_phong:'Thanh Phong'}))$('voice').add(new Option(label,id));
$('text').oninput=()=>$('count').textContent=$('text').value.length+' / 5000';
$('text').oninput();
let worker,backend,audioUrl,reportUrl;
const pageId=crypto.randomUUID(),historyLog=[];
function record(event,info={}){
 historyLog.push({event,atMs:Math.round(performance.now()),...info});
 if(historyLog.length>40)historyLog.shift();
}
record('page opened',{navigation:performance.getEntriesByType('navigation')[0]?.type,discarded:document.wasDiscarded??null});
document.addEventListener('visibilitychange',()=>record(document.visibilityState));
function reset(reason){if(worker){record('worker released',{reason});worker.terminate();worker=null}}
let repeat=null;

function busy(on){
 if(!on)repeat=null;
 $('twice').disabled=$('release').disabled=$('listen').disabled=$('demo').disabled=$('trace').disabled=$('pair').disabled=$('go').disabled=on;$('stop').hidden=!on;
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
 const live=opts.live?player:null;const parts=[];let count=0,sr;
 const key=[opts.mode,opts.graph,opts.limit,opts.threads,opts.trace,opts.auto,opts.path].join('/');
 if(worker&&backend!==key)reset('settings changed '+backend+' → '+key);
 if(!worker){worker=spawn(opts.graph,opts.threads,opts.trace,opts.limit,opts.path,opts.trace);backend=key;record('spawn',{key})}else record('reuse',{key})
 const w=worker;
 function fail(reason){
  if(w!==worker)return;
  reset('worker failure '+reason);
  if(opts.mode==='gpu'&&opts.auto&&!count){
   show('Retrying on CPU…');return run({...opts,mode:'cpu',graph:'fusion17',path:'reference'},start,reason)
  }
  stopLive();busy(false);show('Stopped · '+reason);
 }
 w.onerror=e=>fail(e.message||'Worker error. Try CPU mode.');
 w.onmessage=async({data:d})=>{
   if(w!==worker)return;
   if(d.error)return fail(d.error);
   if(d.msg)return show((fallback?'Fallback · ':'')+d.msg);
   if(d.pcm){
    sr=d.sr;
    if(live){try{live.add(d)}catch(e){return fail(e.message)}}
    if(count&&!live)parts.push(new Float32Array(Math.round(sr*.3)));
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
   if(live){
    show('Finishing playback…');await live.finish();if(worker!==w)return;
    report.playback=live.metrics;stopLive();
    $('liveinfo').textContent=live.metrics.clips.length+' clips · '+Math.round(live.metrics.totalGapMs)+' ms scheduled gaps · request '+d.stats.requestIndex;
   }
   if(opts.trace)showKernels(d.stats.trace);
   try{
     report.pcmSHA256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',frameBytes)),x=>x.toString(16).padStart(2,'0')).join('');
   }catch{report.pcmSHA256=null}
   if(worker!==w)return;
   record('completed',{instanceId:report.instanceId,requestIndex:report.requestIndex,initMs:report.initMs});
   report.pageId=pageId;report.events=historyLog.slice();
   let output=report;
   if(repeat){
    repeat.push(report);
    if(repeat.length===1){
     show('Starting second playback…');
     return generate(false,true)
    }
    const [a,b]=repeat;
    const reused=a.instanceId===b.instanceId&&b.requestIndex===a.requestIndex+1&&b.initMs===0;
    output={pageId,reused,samePCM:!!a.pcmSHA256&&a.pcmSHA256===b.pcmSHA256,runs:repeat};
    $('liveinfo').textContent=(reused?'Same worker':'Worker changed')+' · requests '+a.requestIndex+' → '+b.requestIndex+' · second init '+Math.round(b.initMs)+' ms';
    repeat=null
   }
   $('report').download='Korva-Check-'+Date.now()+'.json';
   $('log').textContent=JSON.stringify(output,null,2);
   if(reportUrl)URL.revokeObjectURL(reportUrl);
   $('report').href=reportUrl=URL.createObjectURL(new Blob([$('log').textContent],{type:'application/json'}));
   $('report').hidden=$('diag').hidden=false;
   show((fallback?'Fallback · ':'')+(elapsed/1000).toFixed(2)+' s elapsed · '+report.realTime.toFixed(2)+'× real time (synthesis)');
   busy(false);
 };
 w.postMessage(opts);
}
async function generate(trace=false,live=false){
 if(!live)repeat=null;
 if(location.protocol==='file:')return show('Run start.py and use the localhost page.');
 if(!$('text').value.trim())return show('Enter some text first.');
 for(const id of ['speed','seed'])if(!$(id).value||!$(id).checkValidity())return show('Check '+id+' in settings.');
 const mode=trace?'gpu':$('mode').value;
 $('report').hidden=true;$('diag').hidden=true;$('player').pause();busy(true);show('Preparing engine…');
 const start=performance.now();stopLive();
 if(live){
  try{const q=player=liveQueue(start,+$('depth').value);await q.ctx.resume();if(q!==player)return}
  catch(err){stopLive();busy(false);show(err.message);return}
 }
 run({trace,live,path:mode==='cpu'||(mode==='auto'&&!navigator.gpu)?'reference':$('path').value,limit:+$('limit').value,graph:$('graph').value,threads:+$('threads').value,auto:mode==='auto',text:$('text').value.trim(),lang:$('lang').value,voice:$('voice').value,steps:+$('steps').value,speed:+$('speed').value,seed:+$('seed').value,mode:mode==='auto'?(navigator.gpu?'gpu':'cpu'):mode},start);
};
$('stop').onclick=()=>{repeat=null;stopLive();reset('Stop clicked');busy(false);show('Cancelled · engine released')};


const spawn=(g,t,trace=false,limit=32,path='reference',detail=false)=>new Worker('worker231.mjs?detail='+(detail?1:0)+'&path='+path+'&limit='+limit+'&g='+g+'&threads='+t+'&trace='+(trace?1:0),{type:'module'});
function deviceLabel(s){
 const i=s.adapterInfo;
 $('device').textContent=s.mode==='gpu'?'WebGPU · '+([i?.vendor,i?.architecture,i?.description].filter(Boolean).join(' ')||'adapter identity hidden by browser'):'CPU · '+s.threads+' WASM threads';
}
$('go').onclick=()=>generate();
$('trace').onclick=()=>generate(true);
const base={path:'reference',limit:32,graph:'fusion17',name:'Fusion 32'};
const median=v=>{const x=[...v].sort((a,b)=>a-b);return (x[Math.floor((x.length-1)/2)]+x[Math.floor(x.length/2)])/2};
const pct=x=>(100*x).toFixed(1)+'%';
let abort=null,urls=[],savedUrl;
$('stop').addEventListener('click',()=>abort?.());
function render(r){
 const body=$('results').tBodies[0];body.replaceChildren();
 for(const v of r.scores){
  const row=body.insertRow();
  for(const s of [v.name,Math.round(v.ms)+' ms',Math.round(v.p90)+' ms',v.speed.toFixed(2)+'×',v.hits+'/'+v.count])row.insertCell().textContent=s;
 }
 if(savedUrl)URL.revokeObjectURL(savedUrl);
 $('raw').href=savedUrl=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}));$('raw').hidden=false
}
$('pair').onclick=async()=>{
 const text=$('text').value.trim();
 if(!text||text.length>300||/\n\s*\n/.test(text)||['speed','seed'].some(k=>!$(k).value||!$(k).checkValidity()))return show('Use a short paragraph and valid speed and seed.');
 $('trend').replaceChildren();$('raw').hidden=true;reset('benchmark');$('kernels').replaceChildren();$('player').pause();busy(true);$('meter').hidden=false;$('meter').value=0;
 $('outcome').textContent='Preparing Fusion 32…';urls.forEach(v=>URL.revokeObjectURL(v));urls=[];$('clips').replaceChildren();
 const settings={mode:'gpu',threads:2,steps:+$('steps').value,speed:+$('speed').value,seed:+$('seed').value,voice:$('voice').value,lang:$('lang').value};
 $('raw').download='Korva-Persist-'+Date.now()+'.json';
 const order=[0,2,4,8];
 for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 const r={version:'2.3.1',settings,characters:text.length,order,rows:[],scores:[],selected:base,hidden:document.hidden,finished:false};
 let cancelled=false,rejectRun,ref,device,primary,other,profileWorker;
 const track=()=>{if(document.hidden){r.hidden=true;rejectRun?.(Error('Tab hidden · partial report saved'))}};
 document.addEventListener('visibilitychange',track);
 abort=()=>{cancelled=true;rejectRun?.(Error('Cancelled'))};
 function play(label,pcm,sr,peak){
  const a=document.createElement('audio'),p=document.createElement('p');p.textContent=label;a.controls=true;
  a.src=URL.createObjectURL(wave(pcm,sr,peak>1?.999/peak:1));urls.push(a.src);$('clips').append(p,a)
 }
 const open=(id,threads=2,trace=false)=>{
  const w=spawn(base.graph,threads,trace,32);w.tag=id;w.threads=threads;return w
 };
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
   w.postMessage({...settings,text,threads:w.threads,fence:stage==='profile fence'})
  });
  if(cancelled)throw Error('Cancelled');
  const key=JSON.stringify([stats.mode,stats.adapterInfo,stats.browser]);device??=key;
  if(stats.threads!==w.threads||device!==key||stats.mode!=='gpu'||stats.path!==a.path||stats.limit!==a.limit||!pcm?.length||!(stats.synthMs>0)||Boolean(stats.trace)!==(stage.startsWith('profile')))throw Error('Backend, limit or trace mismatch');
  const responseMs=performance.now()-sent;
  if(!(sr>0)||r.sampleRate&&r.sampleRate!==sr)throw Error('Sample rate mismatch');
  r.sampleRate=sr;
  deviceLabel(stats);ref??=pcm;
  let sum=0,max=0;
  if(ref.length===pcm.length)for(let j=0;j<ref.length;j++){const d=pcm[j]-ref[j];sum+=d*d;max=Math.max(max,Math.abs(d))}
  const rms=Math.sqrt(sum/pcm.length),ok=pcm.length===ref.length&&rms<=.0001&&max<=.001;
  const row={...a,workerId:w.tag,startedMs:sent-r.start,stage,round,opponent,...stats,responseMs,ok,rms,maxAbs:max,samples:pcm.length};
  r.rows.push(row);render(r);$('meter').value=r.rows.length;
  if(r.hidden)throw Error('Tab hidden · rerun in foreground');
  if(a===base&&!ok)throw Error('Reference changed');
  if(stage==='profile'||r.rows.length===1)play(stage==='profile'?'Profile · '+a.name:'Reference · Fusion 32',pcm,sr,stats.runs[0].peak);
  return row
 }
 r.start=performance.now();r.lifecycleOrder=[['reused','fresh'],['fresh','reused']];
 $('meter').max=112;
 function summarize(name,rows){
  const times=rows.map(x=>x.synthMs),ms=median(times),p90=[...times].sort((a,b)=>a-b)[Math.ceil(times.length*.9)-1];
  const durationMs=1000*ref.length/r.sampleRate;
  const v={name,times,ms,p90,count:times.length,durationMs,speed:durationMs/ms,hits:times.filter(x=>x<=durationMs/3).length,flowMs:median(rows.map(x=>x.runs[0].flowHostMs)),max:Math.max(...times)};
  r.scores.push(v);render(r);return v
 }
 async function series(w,label,n,block=null){
  const rows=[];
  for(let i=1;i<=n;i++){
   $('outcome').textContent=label+' · '+i+' / '+n;
   rows.push(await once(w,base,label,i,block))
  }
  return rows
 }
 try{
  render(r);
  $('outcome').textContent='Separate profiling · queue completion';
  profileWorker=open('Diagnostic',2,true);
  await once(profileWorker,base,'profile warmup',0,null);
  r.diagnostics=[];
  for(const stage of ['profile plain','profile fence']){
   const x=await once(profileWorker,base,stage,1,null);
   const totals={};
   for(const [name,phase] of Object.entries(x.trace.phases||{}))if(/^step/.test(name)){
    for(const [key,v] of Object.entries(phase))totals[key]=(totals[key]||0)+v
   }
   const gpu=x.trace.gpuPassTimes;
   const passes=Object.entries(gpu?.ms||{}).filter(([k])=>/^step/.test(k));
   r.diagnostics.push({stage,totals,flowHostMs:x.runs[0].flowHostMs,fenceMs:x.runs[0].fenceMs,
    sampledApiMs:Object.entries(totals).reduce((s,[k,v])=>s+(k.endsWith('SyncMs')?v:0),0),
    gpuMs:passes.length?passes.reduce((s,[,v])=>s+v,0):null,stepsTimed:passes.length})
  }
  profileWorker.terminate();profileWorker=null;
  r.warmups=[];
  for(const n of order){
   primary=open('warm-'+n);
   const start=performance.now();
   await series(primary,'warmup',n,n);
   const spent=performance.now()-start;
   const rows=await series(primary,'after warmup',4,n);
   r.warmups.push({...summarize(n+' warmups',rows),warmupWallMs:spent,firstResponseMs:rows[0].responseMs,firstFromStartMs:rows[0].startedMs+r.start-start+rows[0].responseMs});
   primary.terminate();primary=null
  }
  r.lifecycle=[];
  for(const [block,list] of r.lifecycleOrder.entries())for(const kind of list){
   primary=open(kind+'-'+block);
   await once(primary,base,'warmup',0,block);
   if(kind==='reused'){
    other=open('peer-'+block);await once(other,base,'warmup',0,block);
    for(let i=1;i<=6;i++){
     $('outcome').textContent='Preparing reused worker · pair '+i+'/6';
     await once(primary,base,'alternating',i,block);
     await once(other,base,'alternating',i,block)
    }
    other.terminate();other=null
   }
   const rows=await series(primary,kind,10,block);
   r.lifecycle.push({...summarize(kind+' · '+(block+1),rows),block,kind});
   if(block!==1||kind!=='reused'){primary.terminate();primary=null}
  }
  r.validation={};
  for(const kind of ['fresh','reused']){
   const v=summarize(kind+' · pooled',r.rows.filter(x=>x.stage===kind));
   r.validation[kind]={...v,targetMet:v.hits===20}
  }
  r.idle=[];
  for(const seconds of [5,15,30]){
   $('outcome').textContent='Idle test · waiting '+seconds+' seconds';
   const before=performance.now();
   await new Promise((resolve,reject)=>{const timer=setTimeout(resolve,seconds*1000);rejectRun=e=>{clearTimeout(timer);reject(e)}});
   const actualMs=performance.now()-before;
   const rows=await series(primary,'recovery',3,seconds);
   r.idle.push({...summarize(seconds+' s idle',rows),seconds,actualMs,firstMs:rows[0].synthMs})
  }
  if(r.hidden||cancelled)throw Error('Interrupted');
  worker=primary;primary=null;record('benchmark handoff');
  $('threads').value='2';$('mode').value='gpu';
  backend=['gpu','fusion17',32,2,false,false,'reference'].join('/');
  r.finished=true;
  $('outcome').textContent='3× results · reused '+r.validation.reused.hits+'/20 · fresh '+r.validation.fresh.hits+'/20. GPU worker retained with two threads.';
  show('Benchmark complete')
 }catch(e){r.error=e.message;$('outcome').textContent=e.message;show('Benchmark stopped')}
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

let player=null;
function stopLive(){const p=player;player=null;if(p)p.ctx.close().catch(()=>{})}
function liveQueue(start,depth){
 const ctx=new AudioContext(),pending=[],metrics={depth,clips:[],contextRate:ctx.sampleRate};
 let end=null,last=null,finished=false;
 function schedule(){
  while(pending.length){
   const {buffer,entry}=pending.shift(),source=ctx.createBufferSource();
   source.buffer=buffer;source.connect(ctx.destination);
   const now=ctx.currentTime,when=end===null?now+.025:Math.max(now,end);
   entry.leadMs=end===null?null:(end-now)*1000;
   entry.gapMs=end===null?0:Math.max(0,(when-end)*1000);
   entry.at=when;end=when+buffer.duration;last=source;
   source.onended=()=>{if(source===last){finished=true}};
   finished=false;source.start(when)
  }
 }
 return {ctx,metrics,add(d){
  const buffer=ctx.createBuffer(1,d.pcm.length,d.sr);
  const peak=d.pcm.reduce((p,x)=>Math.max(p,Math.abs(x)),0);
  buffer.copyToChannel(peak>1?d.pcm.map(x=>x*.999/peak):d.pcm,0);
  const entry={index:d.index,readyMs:performance.now()-start,durationMs:buffer.duration*1000};
  pending.push({buffer,entry});metrics.clips.push(entry);
  if(end!==null||pending.length>=depth||d.index+1===d.total)schedule()
 },async finish(){
  schedule();metrics.totalGapMs=metrics.clips.reduce((s,c)=>s+c.gapMs,0);
  if(!finished&&last)await new Promise(done=>{const prior=last.onended;last.onended=()=>{prior();done()}});
  metrics.completed=true
 }}
}
$('twice').onclick=()=>{repeat=[];generate(false,true)};
$('listen').onclick=()=>{repeat=null;generate(false,true)};
$('release').onclick=()=>{stopLive();reset('Release clicked');show('Engine released')};

$('demo').onclick=()=>{
 $('text').value='Xin chào, hôm nay trời đẹp quá.\nChúng ta cùng đi dạo bên hồ nhé!\nMột làn gió nhẹ thổi qua những hàng cây xanh.\nBạn có nghe tiếng chim hót không?';
 $('text').oninput();$('lang').value='vi';show('Test passage loaded · choose Read aloud')
};
