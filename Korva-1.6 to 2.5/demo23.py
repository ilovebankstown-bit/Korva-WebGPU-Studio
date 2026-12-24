from playwright.sync_api import sync_playwright
import threading,os,json,sys
from start_persist import Handler,http,build
build()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
mode=sys.argv[1] if len(sys.argv)>1 else 'cpu'
count=int(sys.argv[2]) if len(sys.argv)>2 else 5
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-webgpu','--use-angle=swiftshader'])
 page=b.new_page();page.on('pageerror',lambda e:print(e,flush=True))
 page.goto(f'http://127.0.0.1:{s.server_port}/studio23.html')
 page.select_option('#mode','cpu',force=True)
 page.fill('#text','Xin chào.')
 page.click('#go');page.wait_for_selector('#go:enabled',timeout=180000)
 first=json.loads(page.locator('#log').text_content())
 assert first['requestIndex']==1
 page.fill('#text','Xin chào.\nTrời đẹp quá!')
 page.click('#listen');page.wait_for_selector('#listen:enabled',timeout=240000)
 print(page.locator('#status').inner_text(),flush=True)
 r=json.loads(page.locator('#log').text_content())
 print(r['requestIndex'],r.get('playback'),flush=True)
 assert r['requestIndex']==2 and r['initMs']==0 and r['playback']['completed'] and len(r['playback']['clips'])==2
 page.click('#demo');page.select_option('#depth','2')
 page.click('#listen');page.wait_for_selector('#listen:enabled',timeout=240000)
 d=json.loads(page.locator('#log').text_content())
 assert d['requestIndex']==3 and d['initMs']==0 and len(d['playback']['clips'])==4 and d['playback']['completed']
 print(d['playback'],flush=True)
 json.dump([r,d],open('demo23.json','w'),indent=2)
 page.click('#release')
 b.close()
