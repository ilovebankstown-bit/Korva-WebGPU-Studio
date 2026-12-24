import hashlib,json,onnx,base64,zlib
from pathlib import Path
sha=lambda b:hashlib.sha256(b).hexdigest()
base=Path('onnx/vector_estimator.onnx').read_bytes()
data={'base':sha(base)}
for name in ['condition','unpadded']:
 target=Path('onnx/'+name+'.onnx').read_bytes()
 g=onnx.load_model_from_string(target).graph
 pos=0;pieces=[]
 for t in g.initializer:
  x=t.raw_data
  if len(x)<16384:continue
  a=target.find(x[:128],pos)
  if a<0 or target[a:a+len(x)]!=x:continue
  b=base.find(x[:128],max(0,a-8000000))
  if b<0 or base[b:b+len(x)]!=x:b=base.find(x)
  if b<0:continue
  pieces.extend([base64.b64encode(target[pos:a]).decode(),[b,len(x)]])
  pos=a+len(x)
 pieces.append(base64.b64encode(target[pos:]).decode())
 data[name]=[sha(target),pieces]
Path('fast.patch').write_bytes(zlib.compress(json.dumps(data).encode()))
