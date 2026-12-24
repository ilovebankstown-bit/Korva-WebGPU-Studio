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
 page.goto(f'http://127.0.0.1:{s.server_port}/lab22.html')
 page.click('#run')
 page.wait_for_selector('#run:enabled',timeout=180000)
 print(page.locator('#log').inner_text())
 assert page.locator('#save').is_visible()
 r=page.evaluate("async()=>await(await fetch(document.querySelector('#save').href)).json()")
 json.dump(r,open('lab22.json','w'),indent=2)
 b.close()
