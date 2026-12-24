from playwright.sync_api import sync_playwright
import threading,os,json,sys
from start_optimized import Handler,http,prepare
prepare()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
mode=sys.argv[1] if len(sys.argv)>1 else 'cpu'
count=int(sys.argv[2]) if len(sys.argv)>2 else 5
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-webgpu','--use-angle=swiftshader'])
 rows=[];pages={}
 def run(key,i):
  graph,nt=key.split('-')
  if key not in pages:
   page=pages[key]=b.new_page()
   page.goto(f'http://127.0.0.1:{s.server_port}/sprint.html')
   page.eval_on_selector('#threads',"(s,n)=>s.add(new Option(n,n))",nt)
   page.eval_on_selector('#graph',"(s,n)=>s.add(new Option(n,n))",graph)
   for name,v in [('threads',nt),('graph',graph),('mode',mode)]:page.select_option('#'+name,v,force=True)
  page=pages[key];page.bring_to_front()
  page.click('#go')
  page.wait_for_selector('#go:enabled',timeout=800000)
  if 'Stopped' in page.inner_text('#status'):raise RuntimeError(page.inner_text('#status'))
  r=json.loads(page.locator('#log').text_content())
  assert r['mode']==mode and r['threads']==int(nt) and r['settings']['steps']==7
  rows.append(dict(r,trial=i,arm=key,browser=b.version))
  json.dump(rows,open(os.environ.get('OUTPUT','race.json'),'w'),indent=2)
  print(i,key,round(r['synthMs']),r['pcmSHA256'][:9],flush=True)
  if i==0:
   with page.expect_download() as d:page.click('#wav')
   d.value.save_as(f'{mode}-{key}.wav')
 arms=sys.argv[3:] or ['fast-4','fast-6','point-6']
 # first request comparison
 for i in range(count):
  for a in arms if i%2==0 else arms[::-1]:run(a,i)
 b.close()
