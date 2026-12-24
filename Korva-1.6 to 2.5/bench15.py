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
 page.fill('#text','Xin chào.')
 page.select_option('#mode','gpu',force=True)
 page.select_option('#threads','4',force=True)
 rows=[]
 for g in ['fast','static15']:
  page.select_option('#graph',g)
  for trial in range(2):
   page.click('#go');page.wait_for_selector('#go:enabled',timeout=500000)
   assert 'Stopped' not in page.inner_text('#status'),page.inner_text('#status')
   r=json.loads(page.locator('#log').text_content())
   assert r['mode']=='gpu' and r['settings']['graph']==g and not r.get('trace')
   rows.append(r)
   print(g,trial,r['synthMs'],r['pcmSHA256'],flush=True)
   json.dump(rows,open('unprofiled15.json','w'),indent=2)
   if trial:
    with page.expect_download() as d:page.click('#wav')
    d.value.save_as('sw15-'+g+'.wav')
 b.close()
