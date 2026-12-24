"""Run in a clean extracted copy of Korva-WebGPU-Studio v1.4."""
from pathlib import Path
import base64,hashlib,json,zlib,os,threading,webbrowser
from start_sprint import prepare as original
from start import Handler,http
sha=lambda b:hashlib.sha256(b).hexdigest()
def prepare():
 original()
 data=json.loads(zlib.decompress(Path('batch.patch').read_bytes()))
 base=Path('onnx/unpadded.onnx').read_bytes()
 if sha(base)!=data['base']:raise ValueError('Expected Korva Studio v1.1 unpadded estimator')
 for name in ['static15']:
  dest=Path('onnx/'+name+'.onnx')
  digest,pieces=data[name]
  if dest.exists():
   if sha(dest.read_bytes())!=digest:raise ValueError('Unexpected existing file '+str(dest))
   continue
  temp=dest.with_suffix('.part')
  with temp.open('xb') as out:
   for p in pieces:out.write(base64.b64decode(p) if isinstance(p,str) else memoryview(base)[p[0]:p[0]+p[1]])
  if sha(temp.read_bytes())!=digest:raise ValueError('Could not rebuild '+name)
  temp.rename(dest)
if __name__=='__main__':
 prepare()
 with http.server.ThreadingHTTPServer(('127.0.0.1',8797),Handler) as server:
  url='http://127.0.0.1:8797/studio15.html'
  print(url,'Ctrl+C to stop')
  threading.Timer(.5,lambda:webbrowser.open(url)).start()
  try:server.serve_forever()
  except KeyboardInterrupt:pass
