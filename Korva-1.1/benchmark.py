from playwright.sync_api import sync_playwright
import threading,os,json,sys
from start_optimized import Handler,http,prepare
prepare()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
mode=sys.argv[1] if len(sys.argv)>1 else 'cpu'
count=int(sys.argv[2]) if len(sys.argv)>2 else 5
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--disable-dev-shm-usage'])
 tabs={}
 rows=[]
 def run(graph,long,trial):
  if graph not in tabs:
   page=tabs[graph]=b.new_page()
   page.goto(f'http://127.0.0.1:{s.server_port}/optimized.html')
   page.select_option('#graph',graph)
   page.select_option('#mode',mode,force=True)
   page.select_option('#threads','4')
  page=tabs[graph]
  page.bring_to_front()
  page.fill('#text','Xin chào, hôm nay trời đẹp quá. Chúc bạn một ngày thật vui!' if long else 'Xin chào.')
  page.click('#go')
  page.wait_for_selector('#go:enabled',timeout=900000)
  if 'Stopped' in page.inner_text('#status'):raise RuntimeError(page.inner_text('#status'))
  r=json.loads(page.locator('#log').text_content())
  assert r['mode']==mode and r['settings']['graph']==graph and r['pcmSHA256']
  rows.append(dict(r,trial=trial,long=long,browser=b.version))
  json.dump(rows,open('fast-'+mode+'.json','w'),indent=2)
  print(graph,long,trial,round(r['synthMs']),r['pcmSHA256'][:10],flush=True)
 for arm in ['control','fast']:run(arm,False,-1)
 for i in range(count):
  for long in [False,True]:
   for arm in (['control','fast'] if (i+long)%2==0 else ['fast','control']):run(arm,long,i)
 b.close()
