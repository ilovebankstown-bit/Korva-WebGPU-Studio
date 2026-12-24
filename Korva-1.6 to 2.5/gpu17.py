from playwright.sync_api import sync_playwright
import threading,os,json,sys
from start_batch import Handler,http,prepare
prepare()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
mode=sys.argv[1] if len(sys.argv)>1 else 'cpu'
count=int(sys.argv[2]) if len(sys.argv)>2 else 5
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-webgpu','--use-angle=swiftshader'])
 page=b.new_page();page.on('pageerror',lambda e:print(e,flush=True))
 page.goto(f'http://127.0.0.1:{s.server_port}/studio15.html')
 rows=[]
 for g in ['fusion17','static15']:
  for n in [128]:
   r=page.evaluate("""async ([g,n])=>{
    const w=new Worker('worker17.mjs?trace=0&g='+g+'&threads=4&limit='+n,{type:'module'});
    let audio;
    try{return await new Promise((resolve,reject)=>{
     w.onerror=e=>reject(Error(e.message));w.onmessage=async({data:d})=>{
     if(d.error)reject(Error(d.error));
     if(d.pcm)audio=d.pcm;
     if(d.done){window.pcm=Array.from(new Uint8Array(audio.buffer));resolve({...d.stats,graph:g,samples:audio.length,hash:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',audio.buffer)),x=>x.toString(16).padStart(2,'0')).join('')})}};
     w.postMessage({text:'Xin chào.',mode:'gpu',lang:'vi',voice:'bao_kim',seed:198,speed:1.05,steps:7})
    })}finally{w.terminate()}
   }""",[g,n])
   open(g+'.f32','wb').write(bytes(page.evaluate('window.pcm')))
   print(g,n,r['synthMs'],r['hash'][:8],flush=True)
   assert r['limit']==n and r['mode']=='gpu'
   rows.append(r)
   json.dump(rows,open('gpu17.json','w'),indent=2)
 b.close()
