import './studio17.mjs';
const el=id=>document.getElementById(id);
const button=el('pair'),run=button.onclick;
button.onclick=async()=>{
 if(document.hidden)return;
 const values={mode:'gpu',threads:'2',graph:'fast',previous:'fast',limit:'64',steps:'7',lang:'vi',voice:'bao_kim',seed:'198',speed:'1.05',text:'Xin chào, hôm nay trời đẹp quá. Chúc bạn một ngày thật vui!'};
 for(const [key,value] of Object.entries(values)){
  el(key).value=value;
  if(el(key).value!==value){el('outcome').textContent='Cannot apply '+key+'. Check the V1.7 installation.';return}
 }
 const date=new Date().toISOString().replace(/[:.]/g,'-');
 const a=el('raw');a.hidden=true;
 await run();
 if(a.hidden)return;
 const r=await (await fetch(a.href)).json();
 const valid=r.finished&&!r.hidden&&!r.error&&r.scores[0].name==='Sprint 64'&&r.scores[1]?.name==='Fusion 64';
 a.download='Korva-64-'+(valid?'':'incomplete-')+date+'.json';
 if(valid){a.textContent='Save completed comparison';a.click()}
 else{a.textContent='Save incomplete report';el('outcome').textContent+=' Repeat with this tab visible.'}
};
if(!document.hidden)button.click();
else document.addEventListener('visibilitychange',()=>button.click(),{once:true});
