from playwright.sync_api import sync_playwright
import threading,os,json,sys
from start_batch24 import Handler,http,build
build()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
mode=sys.argv[1] if len(sys.argv)>1 else 'cpu'
count=int(sys.argv[2]) if len(sys.argv)>2 else 5
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-webgpu','--use-angle=swiftshader'])
 page=b.new_page();page.on('pageerror',lambda e:print(e,flush=True))
 page.goto(f'http://127.0.0.1:{s.server_port}/studio24.html')
 page.select_option('#mode','cpu',force=True)
 for mode in ['adaptive','split','whole','adaptive']:
  if mode=='adaptive' and page.locator('#log').text_content().strip():page.click('#demo')
  page.select_option('#batching',mode)
  page.click('#listen');page.wait_for_selector('#listen:enabled',timeout=240000)
  r=page.evaluate("async()=>await(await fetch(document.querySelector('#report').href)).json()")
  print(mode,r['requestIndex'],r['initMs'],[v['characters'] for v in r['runs']],r['playback']['totalGapMs'],r['pcmSHA256'],flush=True)
  assert r['playback']['completed']
  if r['requestIndex']==1:original=r['pcmSHA256']
  if mode=='whole':assert r['pcmSHA256']==original
  if mode=='split':assert len(r['runs'])==2
  if r['requestIndex']==4:assert r['runs'][1]['bufferMs']>0
 b.close()
