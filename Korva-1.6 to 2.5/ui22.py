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
 page.select_option('#mode','cpu',force=True)
 page.fill('#text','Xin chào.')
 page.click('#go');page.click('#stop')
 for n in [2,1,4]:
  page.select_option('#threads',str(n))
  page.click('#go');page.wait_for_selector('#go:enabled',timeout=120000)
  r=json.loads(page.locator('#log').text_content())
  print(n,r['settings'],r['pcmSHA256'],flush=True)
  assert r['settings']['graph']=='fusion17' and r['threads']==n and r['mode']=='cpu'
  if n==2:expected=r["pcmSHA256"]
  else:assert expected and expected==r["pcmSHA256"]
 b.close()
