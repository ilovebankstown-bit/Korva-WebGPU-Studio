from playwright.sync_api import sync_playwright
import threading,os,json,base64
from start import Handler,http
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-webgpu','--use-angle=swiftshader'])
 page=b.new_page()
 page.goto(f'http://127.0.0.1:{s.server_port}/optimized.html')
 page.on('console',lambda m:print(m.text[:160],flush=True))
 r=page.evaluate("""async ()=>{
 const w=new Worker('fast.mjs?threads=4',{type:'module'});
 let raw;
 return new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>{w.terminate();reject(Error('timeout'))},1100000);
 w.onerror=e=>reject(Error(e.message));
 w.onmessage=({data:d})=>{
 if(d.msg) console.log(d.msg);
 if(d.error)reject(Error(d.error));
 if(d.pcm)raw=Array.from(new Uint8Array(d.pcm.buffer));
 if(d.done){clearTimeout(timer);w.terminate();resolve({stats:d.stats,raw})}
 };
 w.postMessage({mode:'gpu',voice:'bao_kim',lang:'vi',speed:1.05,steps:32,seed:198,text:'Xin chào.'})})}""")
 open('fastgpu.raw','wb').write(bytes(r['raw']))
 json.dump(r['stats'],open('fastgpu.json','w'),indent=2)
 b.close()
