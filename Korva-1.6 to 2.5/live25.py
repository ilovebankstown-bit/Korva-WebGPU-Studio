from playwright.sync_api import sync_playwright
import threading,os,json,sys
from start_batch25 import Handler,http,build
build()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
mode=sys.argv[1] if len(sys.argv)>1 else 'cpu'
count=int(sys.argv[2]) if len(sys.argv)>2 else 5
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-webgpu','--use-angle=swiftshader'])
 page=b.new_page();page.on('pageerror',lambda e:print(e,flush=True))
 page.goto(f'http://127.0.0.1:{s.server_port}/studio25.html')
 page.select_option('#mode','cpu',force=True)
 page.click('#demo')
 page.click('#listen');page.wait_for_selector('#listen:enabled',timeout=360000)
 r=page.evaluate("async()=>await(await fetch(document.querySelector('#report').href)).json()")
 print(r['requestIndex'],[v['characters'] for v in r['runs']],r['playback']['totalGapMs'],flush=True)
 assert r['playback']['completed'] and len(r['runs'])>=3 and r['runs'][0]['characters']==60
 json.dump(r,open('live25.json','w'),indent=2)
 b.close()
