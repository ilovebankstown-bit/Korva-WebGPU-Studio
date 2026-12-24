const $=id=>document.getElementById(id);
for(const [id,label] of Object.entries({bao_kim:'Bảo Kim',khanh_vy:'Khánh Vy',ngoc_huyen:'Ngọc Huyền',phuong_linh:'Phương Linh',quynh_nhu:'Quỳnh Như',gia_bao:'Gia Bảo',hoang_nam:'Hoàng Nam',huu_dat:'Hữu Đạt',quang_huy:'Quang Huy',thanh_phong:'Thanh Phong'}))$('voice').add(new Option(label,id));
$('text').oninput=()=>$('count').textContent=$('text').value.length+' / 5000';
$('text').oninput();
let worker,backend,audioUrl,reportUrl;
function reset(){worker?.terminate();worker=null}
function busy(on){
 $('pair').disabled=$('go').disabled=on;$('stop').hidden=!on;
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
 const key=[opts.mode,opts.graph,opts.threads].join('/');
 if(worker&&backend!==key)reset();
 if(!worker){worker=new Worker(opts.graph+'.mjs?threads='+opts.threads,{type:'module'});backend=key}
 const w=worker;
 function fail(reason){
  if(w!==worker)return;
  reset();
  if(opts.mode==='gpu'&&$('mode').value==='auto'){
   show('Retrying on CPU…');return run({...opts,mode:'cpu',graph:'control'},start,reason)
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
   const {text,...settings}=opts;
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
   show((fallback?'GPU unavailable · CPU fallback · ':'')+(elapsed/1000).toFixed(2)+' s elapsed · '+report.realTime.toFixed(2)+'× real time (synthesis)');
   busy(false);
 };
 w.postMessage(opts);
}
$('go').onclick=()=>{
 if(location.protocol==='file:')return show('Run start.py and use the localhost page.');
 if(!$('text').value.trim())return show('Enter some text first.');
 for(const id of ['speed','seed'])if(!$(id).value||!$(id).checkValidity())return show('Check '+id+' in settings.');
 const mode=$('mode').value;
 $('player').pause();busy(true);show('Preparing engine…');
 run({graph:$('graph').value,threads:+$('threads').value,auto:mode==='auto',text:$('text').value.trim(),lang:$('lang').value,voice:$('voice').value,steps:+$('steps').value,speed:+$('speed').value,seed:+$('seed').value,mode:mode==='auto'?(navigator.gpu?'gpu':'cpu'):mode},performance.now());
};
$('stop').onclick=()=>{reset();busy(false);show('Cancelled · engine released')};


if(navigator.hardwareConcurrency>=8)$('threads').value='6';
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
let links=[],abortPair;
$('stop').addEventListener('click',()=>abortPair?.());
$('pair').onclick=async()=>{
 const mode=$('mode').value,steps=+$('steps').value,text=$('text').value.trim();
 if(mode==='auto'||!text||text.length>300||!$('speed').checkValidity()||!$('seed').checkValidity()||!$('speed').value||!$('seed').value){
  $('outcome').textContent='Select CPU or WebGPU and 1–300 characters. Check speed and seed.';return;
 }
 reset();busy(true);$('player').pause();
 links.forEach(x=>URL.revokeObjectURL(x));links=[];
 $('clips').replaceChildren();$('raw').hidden=true;
 $('outcome').textContent='Benchmarking both estimators, one worker at a time…';
 let stopped=false,rejectRun;
 abortPair=()=>{stopped=true;rejectRun?.(Error('Cancelled'))};
 const settings={mode,steps,speed:+$('speed').value,seed:+$('seed').value,voice:$('voice').value,lang:$('lang').value,threads:+$('threads').value};
 let hidden=document.hidden;
 const track=()=>{hidden||=document.hidden};document.addEventListener('visibilitychange',track);
 const rows=[];
 try{
  for(const graph of ['fast','point']){
   const w=worker=new Worker(graph+'.mjs?threads='+settings.threads,{type:'module'});
   for(let i=0;i<4;i++){
    let pcm,sr;
    const stats=await new Promise((resolve,reject)=>{
     rejectRun=reject;
     w.onerror=e=>reject(Error(e.message||'Worker error'));
     w.onmessage=({data:d})=>{
      if(d.msg)show(graph+' · '+(i+1)+'/4 · '+d.msg);
      if(d.error)reject(Error(d.error));
      if(d.pcm){if(pcm)reject(Error('Use a single segment.'));pcm=d.pcm;sr=d.sr}
      if(d.done)resolve(d.stats)
     };
     w.postMessage({...settings,text})
    });
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pcm.buffer)),x=>x.toString(16).padStart(2,'0')).join('');
    if(stopped)throw Error('Cancelled');
    rows.push({graph,warmup:i===0,hash,...stats});
    if(!i){
     const a=document.createElement('audio'),l=document.createElement('p'),peak=stats.runs[0].peak;
     l.textContent=graph==='fast'?'Sprint 1.2':'Matrix 1.3';a.controls=true;
     a.src=URL.createObjectURL(wave(pcm,sr,peak>1?.999/peak:1));links.push(a.src);$('clips').append(l,a)
    }
   }
   reset()
  }
  const ms=g=>median(rows.filter(r=>!r.warmup&&r.graph===g).map(r=>r.synthMs));
  const ratio=ms('fast')/ms('point'),identical=new Set(rows.map(r=>r.hash)).size===1;
  $('outcome').textContent=(hidden?'Tab hidden during test. ':'')+ms('fast').toFixed(0)+' → '+ms('point').toFixed(0)+' ms · '+ratio.toFixed(2)+'× · '+(identical?'Identical PCM':'Waveforms differ');
  $('raw').href=URL.createObjectURL(new Blob([JSON.stringify({settings,characters:text.length,hidden,ratio,identical,rows},null,2)],{type:'application/json'}));
  links.push($('raw').href);$('raw').hidden=false;show('Comparison complete')
 }catch(e){$('outcome').textContent=e.message;show('Comparison stopped')}
 finally{abortPair=null;document.removeEventListener('visibilitychange',track);reset();busy(false)}
};
