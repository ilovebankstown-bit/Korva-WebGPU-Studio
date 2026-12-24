import hashlib,json,zlib,base64
from pathlib import Path
import onnx
from onnx import numpy_helper as nh
sha=lambda b:hashlib.sha256(b).hexdigest()
src=Path('onnx/static15.onnx').read_bytes()
dst=Path('onnx/fusion17.onnx').read_bytes()
pos=0;parts=[]
for t in onnx.load_model_from_string(dst).graph.initializer:
 if len(t.raw_data)<16384:continue
 a=dst.find(t.raw_data[:128],pos)
 if a<0 or dst[a:a+len(t.raw_data)]!=t.raw_data:continue
 trans='pwconv' in t.name and t.name.endswith('weight')
 raw=nh.to_array(t).T.copy().tobytes() if trans else t.raw_data
 b=src.find(raw[:128],max(0,a-2000000))
 if b<0 or src[b:b+len(raw)]!=raw:b=src.find(raw)
 assert b>=0
 parts.extend([base64.b64encode(dst[pos:a]).decode(),[b,len(raw),t.dims[1] if trans else 0]])
 pos=a+len(raw)
parts.append(base64.b64encode(dst[pos:]).decode())
Path('fusion17.patch').write_bytes(zlib.compress(json.dumps([sha(src),sha(dst),parts]).encode()))
