from playwright.sync_api import sync_playwright
import threading,os,json,sys
from start_check import Handler,http,build
build()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
mode=sys.argv[1] if len(sys.argv)>1 else 'cpu'
count=int(sys.argv[2]) if len(sys.argv)>2 else 5
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-webgpu','--use-angle=swiftshader'])
 page=b.new_page();page.on('pageerror',lambda e:print(e,flush=True))
 page.goto(f'http://127.0.0.1:{s.server_port}/studio231.html')
 page.select_option('#mode','cpu',force=True)
 page.click('#twice');page.wait_for_selector('#twice:enabled',timeout=240000)
 r=page.evaluate("async()=>await(await fetch(document.querySelector('#report').href)).json()")
 print(r['reused'],r['samePCM'],[x['requestIndex'] for x in r['runs']],flush=True)
 assert r['reused'] and r['samePCM']
 b.close()
