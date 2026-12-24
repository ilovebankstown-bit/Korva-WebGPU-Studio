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
 page.select_option("#graph","static15")
 for action in ["trace"]:
  page.click('#'+action);page.wait_for_selector('#go:enabled',timeout=500000)
  print(page.inner_text('#status'),flush=True)
  assert 'Stopped' not in page.inner_text('#status')
  data=json.loads(page.locator('#log').text_content())
  print(data['mode'],data['adapterInfo'],data['fallback'],flush=True)
  json.dump(data,open(action+'15.json','w'),indent=2)
  if action=='trace':assert data['trace']['phases']['step1']['dispatchWorkgroups']>0
  else:assert data['mode']=='cpu'
 b.close()
