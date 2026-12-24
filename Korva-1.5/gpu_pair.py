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
 page=b.new_page()
 page.goto(f'http://127.0.0.1:{s.server_port}/optimized.html')
 page.select_option('#mode',mode,force=True)
 page.select_option('#threads','4')
 rows=[]
 page.eval_on_selector('#steps',"""s=>{for(const i of [6,7,9,10])if(!s.querySelector('[value="'+i+'"]'))s.add(new Option(i,i))}""")
 def run(n,i):
  page.select_option('#steps',str(n))
  page.click('#go')
  page.wait_for_selector('#go:enabled',timeout=1400000)
  if 'Stopped' in page.inner_text('#status'):raise RuntimeError(page.inner_text('#status'))
  r=json.loads(page.locator('#log').text_content())
  assert r['mode']==mode and r['settings']['steps']==n and r['settings']['graph']=='fast'
  rows.append(dict(r,trial=i,browser=b.version))
  json.dump(rows,open('sweep-'+mode+'.json','w'),indent=2)
  print(i,n,round(r['synthMs']),r['pcmSHA256'][:9],r['runs'][0]['peak'],flush=True)
  if i==0:
   with page.expect_download() as d:page.click('#wav')
   d.value.save_as(f'Swift-{n}.wav')
 run(6,-1)
 for i in range(2):
  for n in ([32,7] if i==0 else [7,32]):run(n,i)
 b.close()
