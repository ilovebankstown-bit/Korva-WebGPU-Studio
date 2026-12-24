from playwright.sync_api import sync_playwright
import threading,os,json,sys
from start_optimized import Handler,http,prepare
prepare()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
mode=sys.argv[1] if len(sys.argv)>1 else 'cpu'
count=int(sys.argv[2]) if len(sys.argv)>2 else 5
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--disable-dev-shm-usage'])
 page=b.new_page()
 page.goto(f'http://127.0.0.1:{s.server_port}/optimized.html')
 page.select_option('#mode',mode,force=True)
 page.select_option('#threads','4')
 rows=[]
 page.eval_on_selector('#steps',"""s=>{for(const i of [6,7,9,10])if(!s.querySelector('[value="'+i+'"]'))s.add(new Option(i,i))}""")
 def run(n,i):
  page.select_option('#steps',str(n))
  page.click('#go')
  page.wait_for_selector('#go:enabled',timeout=180000)
  if 'Stopped' in page.inner_text('#status'):raise RuntimeError(page.inner_text('#status'))
  r=json.loads(page.locator('#log').text_content())
  assert r['mode']==mode and r['settings']['steps']==n and r['settings']['graph']=='fast'
  rows.append(dict(r,trial=i,browser=b.version))
  json.dump(rows,open('sweep-'+mode+'.json','w'),indent=2)
  print(i,n,round(r['synthMs']),r['pcmSHA256'][:9],r['runs'][0]['peak'],flush=True)
  if i==-1:
   with page.expect_download() as d:page.click('#wav')
   d.value.save_as(f'Korva-{n}.wav')
 order=[32,10,9,8,7,6]
 for n in order:run(n,-1)
 for i in range(count):
  for n in (order if i%2==0 else order[::-1]):run(n,i)
 b.close()
