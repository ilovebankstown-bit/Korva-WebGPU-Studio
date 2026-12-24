from playwright.sync_api import sync_playwright
import threading,os,json,sys
from start_schedule import Handler,http,build
build()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
mode=sys.argv[1] if len(sys.argv)>1 else 'cpu'
count=int(sys.argv[2]) if len(sys.argv)>2 else 5
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-webgpu','--use-angle=swiftshader'])
 page=b.new_page();page.on('pageerror',lambda e:print(e,flush=True))
 page.goto(f'http://127.0.0.1:{s.server_port}/studio22.html')
 page.evaluate("""()=>{window.Worker=class{
 constructor(url){const q=new URL(url,location.href).searchParams;this.path=q.get("path");this.limit=+q.get('limit');this.g=q.get('g');this.trace=q.get('trace')==='1'}
 terminate(){this.dead=true}
 postMessage(o){setTimeout(()=>{if(this.dead)return;
 const win=this.g==='fusion17'&&this.tag==="B";
 const send=data=>this.onmessage({data});
 if(window.testCase==='err')return send({error:'Injected failure'});
 send({pcm:new Float32Array([0,win&&window.testCase==='drift'?.8:.2,0]),sr:44100});
 send({done:true,stats:{path:this.path,threads:o.threads,mode:'gpu',adapterInfo:{vendor:'test'},trace:this.trace?{test:true}:null,limit:this.limit,runs:[{peak:.8,frontendMs:0,flowHostMs:0.01,vocoderAndWaitMs:0}],synthMs:window.testCase==='slow'?0.03:win&&window.testCase!=="slow"&&window.testCase!=='tie'?0.01:0.02}})
 },3)}
 }}""")
 for case in ['success','tie','drift','slow','err','cancel']:
  page.evaluate('v=>window.testCase=v',case)
  page.click('#pair')
  if case=='cancel':page.click('#stop')
  page.wait_for_selector('#pair:enabled',timeout=60000)
  r=page.evaluate("async()=>await (await fetch(document.querySelector('#raw').href)).json()")
  print(case,r['selected']['name'],len(r['rows']),r.get('error'),flush=True)
  if case in ('success','tie','slow'):
   assert r['finished'] and len(r['rows'])==104 and len(r['scores'])==10
   assert r['reused']['hits']==(0 if case=='slow' else 20)
   assert r['threadOrder'][0]==r['threadOrder'][1][::-1]
   assert {x['workerId'] for x in r['rows'] if x['stage']=='reused'}=={'A'}
   assert {x['workerId'] for x in r['rows'] if x['stage']=='fresh'}=={'C'}
   assert len(r['diagnostics'])==2
  else:assert r['error']
 b.close()
