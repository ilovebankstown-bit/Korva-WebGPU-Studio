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
 page.evaluate("""()=>new MutationObserver(()=>console.log(document.getElementById('outcome').textContent)).observe(document.getElementById('outcome'),{childList:true})""")
 page.on('console',lambda m: print(m.text[:120],flush=True) if m.type=='log' else None)
 page.click('#pair');page.wait_for_selector('#pair:enabled',timeout=900000)
 r=page.evaluate("async()=>await(await fetch(document.querySelector('#raw').href)).json()")
 print(r['scores'],r.get('error'),flush=True)
 assert r['finished'] and len(r['rows'])==32 and all(x['ok'] for x in r['rows'])
 json.dump(r,open('cpu25.json','w'),indent=2)
 page.click('#listen');page.wait_for_selector('#listen:enabled',timeout=120000)
 t=json.loads(page.locator('#log').text_content())
 assert t['instanceId']==r['instanceId'] and t['requestIndex']==33 and t['initMs']==0
 print('Retained',t['requestIndex'],flush=True)
 b.close()
