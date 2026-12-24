from playwright.sync_api import sync_playwright
import threading,os,json,sys
from start_fusion import Handler,http,build as prepare
prepare()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
mode=sys.argv[1] if len(sys.argv)>1 else 'cpu'
count=int(sys.argv[2]) if len(sys.argv)>2 else 5
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-webgpu','--use-angle=swiftshader'])
 page=b.new_page();page.on('pageerror',lambda e:print(e,flush=True))
 page.goto(f'http://127.0.0.1:{s.server_port}/studio17.html')
 report=dict(version='1.6',finished=True,hidden=False,selected=dict(graph='static15',limit=128),characters=59,settings=dict(voice='bao_kim',lang='vi',seed=198,speed=1.05,steps=7,threads=4))
 page.set_input_files('#importer',dict(name='example.json',mimeType='application/json',buffer=json.dumps(report).encode()))
 page.wait_for_function("document.querySelector('#previous').value==='static15'")
 assert page.input_value('#limit')=='128'
 page.select_option('#mode','cpu',force=True)
 page.click('#pair');page.click('#stop');page.wait_for_selector('#pair:enabled')
 for g in ['static15','fast']:
  page.select_option('#previous',g)
  page.click('#pair')
  page.wait_for_selector('#pair:enabled',timeout=300000)
  print(page.inner_text('#outcome'),flush=True)
  r=page.evaluate("async()=>await(await fetch(document.querySelector('#raw').href)).json()")
  assert r['finished'] and r['scores'][0]['graph']==g and len(r['rows']) in [8,15]
  assert page.locator('#clips audio').count()==2
  json.dump(r,open('cpu17-'+g+'.json','w'),indent=2)
 b.close()
