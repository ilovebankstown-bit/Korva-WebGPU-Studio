from playwright.sync_api import sync_playwright
import threading,os,json,sys
from start_fold import Handler,http,build
build()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
mode=sys.argv[1] if len(sys.argv)>1 else 'cpu'
count=int(sys.argv[2]) if len(sys.argv)>2 else 5
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-webgpu','--use-angle=swiftshader'])
 page=b.new_page();page.on('pageerror',lambda e:print(e,flush=True))
 page.goto(f'http://127.0.0.1:{s.server_port}/studio15.html')
 rows=[]
 for g in ['fold','reference']:
  for n in [32]:
   r=page.evaluate("""async ([g,n])=>{
    const w=new Worker('worker21.mjs?trace=1&detail=1&g=fusion17&path='+g+'&threads=2&limit='+n,{type:'module'});
    let audio;
    try{return await new Promise((resolve,reject)=>{
     w.onerror=e=>reject(Error(e.message));w.onmessage=async({data:d})=>{
     if(d.error)reject(Error(d.error));
     if(d.pcm)audio=d.pcm;
     if(d.done){self.pcms??=[];self.pcms.push(audio);resolve({...d.stats,graph:g,samples:audio.length,hash:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',audio.buffer)),x=>x.toString(16).padStart(2,'0')).join('')})}};
     w.postMessage({text:'Xin chào.',mode:'gpu',lang:'vi',voice:'bao_kim',seed:198,speed:1.05,steps:2})
    })}finally{w.terminate()}
   }""",[g,n])
   print(g,n,r['trace']['phases']['step1']['submit'],r['hash'][:8],flush=True)
   assert r['limit']==n and r['mode']=='gpu'
   rows.append(r)
   json.dump(rows,open('detail21.json','w'),indent=2)
 print(page.evaluate('''()=>{const [a,b]=self.pcms;let s=0,m=0;for(let i=0;i<a.length;i++){const d=a[i]-b[i];s+=d*d;m=Math.max(m,Math.abs(d))}return [a.length,b.length,m,Math.sqrt(s/a.length)]}'''))
 b.close()
