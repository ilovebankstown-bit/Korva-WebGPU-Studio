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
 const key=[opts.mode,opts.graph,opts.limit,opts.threads,opts.trace,opts.auto].join('/');
 if(worker&&backend!==key)reset();
 if(!worker){worker=spawn(opts.graph,opts.threads,opts.trace,opts.limit);backend=key}
 const w=worker;
 function fail(reason){
  if(w!==worker)return;
  reset();
  if((opts.graph!=='fast'||opts.limit!==16)&&!opts.trace){apply({graph:'fast',limit:16});return run({...opts,graph:'fast',limit:16},start,reason)}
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
   $('meta').textContent=seconds.toFixed(2)+' s · '+(opts.mode==='gpu'?'WebGPU + WASM':'CPU / WASM')+' · '+opts.steps+' steps · '+(label(opts.graph))+' '+opts.limit;
   $('result').hidden=false;draw(pcm);
   deviceLabel(d.stats);const {text,...settings}=opts;
   const frameBytes=pcm.buffer;
   const link=$('report');
   link.hidden=true;
   const report={uiVersion:'1.7',settings,characters:text.length,elapsedMs:elapsed,audioSeconds:seconds,realTime:1000*seconds/d.stats.synthMs,gain,fallback,...d.stats};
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
 run({trace,limit:+$('limit').value,graph:$('graph').value,threads:+$('threads').value,auto:mode==='auto',text:$('text').value.trim(),lang:$('lang').value,voice:$('voice').value,steps:+$('steps').value,speed:+$('speed').value,seed:+$('seed').value,mode:mode==='auto'?(navigator.gpu?'gpu':'cpu'):mode},performance.now());
};
$('stop').onclick=()=>{reset();busy(false);show('Cancelled · engine released')};


const spawn=(g,t,trace=false,limit=16)=>new Worker((g==='fusion17'?'worker17.mjs':'worker16.mjs')+'?limit='+limit+'&g='+g+'&threads='+t+'&trace='+(trace?1:0),{type:'module'});
function deviceLabel(s){
 const i=s.adapterInfo;
 $('device').textContent=s.mode==='gpu'?'WebGPU · '+([i?.vendor,i?.architecture,i?.description].filter(Boolean).join(' ')||'adapter identity hidden by browser'):'CPU · '+s.threads+' WASM threads';
}
$('go').onclick=()=>generate();
$('trace').onclick=()=>generate(true);

const label=g=>({fast:'Sprint',static15:'Batch',fusion17:'Fusion'})[g];
const arm=(graph,limit)=>({graph,limit,name:label(graph)+' '+limit});
let base=arm('fast',16),arms=[base,arm('fusion17',16)];
$('importer').onchange=async()=>{
 const f=$('importer').files[0];if(!f)return;
 $('pair').disabled=true;
 try{
  if(f.size>8000000)throw Error('File too large');
  const x=JSON.parse(await f.text()),a=x.selected;
  if(x.version!=='1.6'||x.finished!==true||x.error||x.hidden||!['fast','static15'].includes(a?.graph)||![16,32,64,128].includes(a.limit))throw Error('Use a completed foreground V1.6 comparison report.');
  for(const id of ['voice','lang','threads','steps','speed','seed']){
   const v=x.settings?.[id],el=$(id).cloneNode(true);
   el.value=String(v);if(!el.value||!el.checkValidity())throw Error('Invalid '+id)
  }
  for(const id of ['voice','lang','threads','steps','speed','seed'])$(id).value=x.settings[id];
  $('mode').value='gpu';$('previous').value=a.graph;apply(a);autoPick=false;
  $('imported').textContent='Loaded '+label(a.graph)+' '+a.limit+'. Confirm the text above. The report contains only its length ('+x.characters+' characters).';
 }catch(e){$('imported').textContent='Import failed. '+e.message}
 finally{$('pair').disabled=false}
};
const median=v=>v.slice().sort((a,b)=>a-b)[1];
const apply=a=>{$('graph').value=a.graph;$('limit').value=a.limit};
const pct=x=>(100*x).toFixed(1)+'%';
let abort=null,urls=[],savedUrl,autoPick=false;
$('stop').addEventListener('click',()=>abort?.());
for(const id of ['mode','threads','graph','limit','steps','seed','speed','lang','voice','previous'])$(id).addEventListener('change',()=>{
 if(autoPick&&!['graph','limit'].includes(id)){$('graph').value=$('previous').value;$('outcome').textContent='Settings changed. Reference restored.'}
 autoPick=false
});
function render(r){
 const body=$('results').tBodies[0];body.replaceChildren();
 for(const a of arms){
  const row=body.insertRow(),v=r.scores.find(x=>x.name===a.name);
  const active=r.finished&&r.selected.name===a.name;
  if(active)row.className='winner';
  for(const s of [label(a.graph),a.limit,v?.ms?Math.round(v.ms)+' ms':'—',v?.paired!=null?pct(v.paired):'—',active?'Selected':v?.reason||'Pending'])row.insertCell().textContent=s;
 }
 if(savedUrl)URL.revokeObjectURL(savedUrl);
 $('raw').href=savedUrl=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}));$('raw').hidden=false
}
function score(a,control,test,ok){
 const ms=median(test),referenceMs=median(control),gain=1-ms/referenceMs,paired=median(test.map((v,i)=>1-v/control[i]));
 const pass=ok&&gain>=.05&&paired>=.05;
 return {...a,ms,referenceMs,gain,paired,pass,reason:!ok?'Audio mismatch':pass?'Qualified':'Below 5%'}
}
$('pair').onclick=async()=>{
 const text=$('text').value.trim();
 if(!text||text.length>300||/\n\s*\n/.test(text)||['speed','seed'].some(k=>!$(k).value||!$(k).checkValidity()))return show('Use a short paragraph and valid speed and seed.');
 base=arm($('previous').value,+$('limit').value);arms=[base,arm('fusion17',base.limit)];
 reset();apply(base);autoPick=false;$('player').pause();busy(true);$('meter').hidden=false;$('meter').value=0;
 $('outcome').textContent='Preparing '+base.name+'…';urls.forEach(v=>URL.revokeObjectURL(v));urls=[];$('clips').replaceChildren();
 const settings={mode:$('mode').value==='cpu'?'cpu':'gpu',threads:+$('threads').value,steps:+$('steps').value,speed:+$('speed').value,seed:+$('seed').value,voice:$('voice').value,lang:$('lang').value};
 const order=arms.slice(1);
 for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 const r={version:'1.7',settings,characters:text.length,order,rows:[],scores:[{...base,reason:'Reference'}],selected:base,hidden:document.hidden,finished:false};
 let cancelled=false,rejectRun,ref,device,primary,other,profileWorker;
 const track=()=>{r.hidden||=document.hidden};
 document.addEventListener('visibilitychange',track);
 abort=()=>{cancelled=true;rejectRun?.(Error('Cancelled'))};
 function play(label,pcm,sr,peak){
  const a=document.createElement('audio'),p=document.createElement('p');p.textContent=label;a.controls=true;
  a.src=URL.createObjectURL(wave(pcm,sr,peak>1?.999/peak:1));urls.push(a.src);$('clips').append(p,a)
 }
 const open=(a,trace=false)=>spawn(a.graph,settings.threads,trace,a.limit);
 async function once(w,a,stage,round,opponent){
  if(cancelled)throw Error('Cancelled');
  let pcm,sr;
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
  if(device!==key||stats.mode!==settings.mode||stats.limit!==a.limit||!pcm?.length||!(stats.synthMs>0)||Boolean(stats.trace)!==stage.startsWith('profile'))throw Error('Backend, limit or trace mismatch');
  deviceLabel(stats);ref??=pcm;
  let sum=0,max=0;
  if(ref.length===pcm.length)for(let j=0;j<ref.length;j++){const d=pcm[j]-ref[j];sum+=d*d;max=Math.max(max,Math.abs(d))}
  const rms=Math.sqrt(sum/pcm.length),ok=pcm.length===ref.length&&rms<=.0001&&max<=.001;
  const row={...a,stage,round,opponent,...stats,ok,rms,maxAbs:max,samples:pcm.length};
  r.rows.push(row);
  if(a===base&&!ok)throw Error('Reference changed');
  if(stage==='warmup'&&r.rows.length<2+1)play(a.name,pcm,sr,stats.runs[0].peak);
  return row
 }
 async function block(a,index,stage){
  other=open(a);
  try{
   let ok=(await once(other,a,'warmup',0,stage)).ok;
   const c=[],t=[];
   for(let i=0;i<3;i++){
    if(stage==='screen')$('meter').value=i+1;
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
   $('outcome').textContent=a.name+' vs '+base.name;
   const v=await block(a,i,'screen');r.scores.push(v);
   r.scores[0].ms=median(r.rows.filter(x=>x.name===base.name&&x.stage==='screen').map(x=>x.synthMs));
   render(r)
  }
  const best=r.scores.filter(x=>x.pass).sort((a,b)=>b.paired-a.paired)[0];
  if(best&&!r.hidden){
   $('outcome').textContent='Confirming '+best.name+' with three new pairs…';
   r.confirmation=await block(best,1+order.findIndex(x=>x.name===best.name),'confirm');
   if(r.confirmation.pass&&!r.hidden)r.selected=best
  }
  primary.terminate();primary=null;
  if(r.hidden)r.selected=base;
  if(settings.mode==='gpu'){
  $('outcome').textContent='Profiling '+r.selected.name+' separately…';
  profileWorker=open(r.selected,true);
  await once(profileWorker,r.selected,'profile warmup',0,null);
  const p=await once(profileWorker,r.selected,'profile',1,null);
  if(!p.ok)throw Error('Profile waveform mismatch');
  if(r.hidden)r.selected=base;
  }
  apply(r.selected);$('mode').value=settings.mode;autoPick=true;r.finished=true;
  $('outcome').textContent=r.hidden?'Tab hidden. Reference retained.':r.selected.name+' selected · '+(r.selected===base?'No confirmed improvement above threshold.':pct(r.confirmation.gain)+' lower median time in confirmation.');
  show('Benchmark complete')
 }catch(e){r.error=e.message;r.selected=base;apply(base);$('outcome').textContent=e.message+' · Reference retained.';show('Benchmark stopped')}
 finally{document.removeEventListener('visibilitychange',track);primary?.terminate();other?.terminate();profileWorker?.terminate();abort=null;busy(false);render(r)}
};
