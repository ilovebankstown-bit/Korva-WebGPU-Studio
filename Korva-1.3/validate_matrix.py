import os,json,threading
from start_matrix import Handler,http,build as prepare
from playwright.sync_api import sync_playwright
prepare()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--disable-dev-shm-usage'])
 rows=[]
 for arm in ['point','fast']:
  page=b.new_page()
  page.goto(f'http://127.0.0.1:{s.server_port}/matrix.html')
  assert page.input_value('#graph')=='point'
  page.select_option('#graph',arm)
  page.select_option('#mode','cpu',force=True)
  page.click('#go');page.click('#stop')
  assert 'Cancelled' in page.inner_text('#status')
  for voice,lang,text in [('bao_kim','vi','Xin chào.'),('gia_bao','en','Hello, how are you?'),('khanh_vy','vi','Xin chào.\n\nHẹn gặp lại!')]:
   page.select_option('#voice',voice);page.select_option('#lang',lang)
   page.fill('#text',text);page.click('#go')
   page.wait_for_selector('#go:enabled',timeout=200000)
   assert 'Stopped' not in page.inner_text('#status'),page.inner_text('#status')
   r=json.loads(page.locator('#log').text_content())
   assert len(r['runs'])==1+text.count('\n\n')
   print(arm,voice,r['pcmSHA256'],flush=True)
   rows.append(r)
   if arm=='point' and voice=='bao_kim':
    with page.expect_download() as d:page.click('#wav')
    d.value.save_as('check.wav')
  if arm=="point":
   page.fill("#text","Xin chào.")
   page.click("summary:has-text('Compare Sprint')")
   page.click("#pair");page.wait_for_selector("#raw",timeout=180000)
   print(page.inner_text("#outcome"),flush=True)
  page.close()
 b.close()
 assert all(a['pcmSHA256']==b['pcmSHA256'] for a,b in zip(rows[:3],rows[3:]))
 json.dump(rows,open('matrix-validation.json','w'),indent=2)
