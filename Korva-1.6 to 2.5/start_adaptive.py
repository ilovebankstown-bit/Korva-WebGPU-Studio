from start_sprint import prepare,Handler,http,threading,webbrowser
import zlib,hashlib,json,tempfile,base64
from pathlib import Path
def sha(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  for chunk in iter(lambda:f.read(1048576),b''):h.update(chunk)
 return h.hexdigest()
def build():
 prepare()
 src=Path('onnx/unpadded.onnx')
 dst=Path('onnx/point.onnx')
 a,b,parts=json.loads(zlib.decompress(Path('point.patch').read_bytes()))
 if dst.exists():
  if sha(dst)!=b:raise ValueError('Unexpected point.onnx. Install in a clean Sprint 1.2 folder.')
  return
 if sha(src)!=a:raise ValueError('Expected Sprint 1.2 model')
 with tempfile.NamedTemporaryFile(dir='onnx',delete=False) as f,src.open('rb') as inp:
  tmp=Path(f.name)
  for p in parts:
   if isinstance(p,str):f.write(base64.b64decode(p));continue
   offset,size,rows=p;inp.seek(offset);v=inp.read(size)
   if rows:
    cols=size//(4*rows);out=bytearray(size)
    for row in range(rows):
     for j in range(4):out[4*row+j::4*rows]=v[4*row*cols+j:4*(row+1)*cols:4]
    v=out
   f.write(v)
 if sha(tmp)!=b:
  tmp.unlink()
  raise ValueError('Matrix conversion failed')
 tmp.rename(dst)
if __name__=='__main__':
 build()
 with http.server.ThreadingHTTPServer(('127.0.0.1',8796),Handler) as server:
  url='http://127.0.0.1:8796/studio14.html'
  print(url,'Ctrl+C to stop')
  threading.Timer(.5,lambda:webbrowser.open(url)).start()
  try:server.serve_forever()
  except KeyboardInterrupt:pass
