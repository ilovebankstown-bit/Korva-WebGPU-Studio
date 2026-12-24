from start_batch import Handler,http,prepare as build
import json,os,threading
from playwright.sync_api import sync_playwright
build()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--disable-dev-shm-usage'])
 page=b.new_page()
 page.goto(f'http://127.0.0.1:{s.server_port}/matrix.html')
 rows=page.evaluate("""async ()=>{
 const inputs=[['bao_kim','vi','Xin chào.'],['gia_bao','en','Hello, how are you?'],['khanh_vy','vi','Xin chào.\\n\\nHẹn gặp lại!'],['bao_kim','vi',document.querySelector('textarea').value]];
 const refs=[],rows=[];
 for(const graph of ['fast','fusion17']){
 const w=new Worker('worker17.mjs?g='+graph+'&threads=4&limit=128',{type:'module'});
 let idx=0;
 for(const [voice,lang,text] of inputs){
 await new Promise((resolve,reject)=>{
 w.onerror=e=>reject(Error(e.message));
 w.onmessage=({data:d})=>{
 if(d.error)reject(Error(d.error));
 if(d.pcm){
 let x=d.pcm;
 if(graph==='fast')refs.push(x);
 else{
 const y=refs[idx++];let e=0,peak=0,energy=0;
 if(x.length!==y.length)return reject(Error('Length mismatch'));
 for(let i=0;i<x.length;i++){const a=x[i]-y[i];e+=a*a;peak=Math.max(peak,Math.abs(a));energy+=y[i]*y[i]}
 rows.push({voice,lang,samples:x.length,rms:Math.sqrt(e/x.length),max:peak,snr:e?10*Math.log10(energy/e):'identical'});
 }}
 if(d.done)resolve()
 };
 w.postMessage({voice,lang,text,speed:1.05,seed:198,steps:7,mode:'cpu'})
 })
 }w.terminate()
 }return rows
}""")
 print(rows,flush=True)
 json.dump(rows,open('parity17.json','w'),indent=2)
 b.close()
