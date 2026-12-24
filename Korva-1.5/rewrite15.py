import onnx
m=onnx.load('onnx/unpadded.onnx');g=m.graph
import numpy as np
xs={x.name:onnx.numpy_helper.to_array(x) for x in g.initializer}
g.initializer.append(onnx.numpy_helper.from_array(np.array([32],dtype=np.int64),'half_width'))
a={};nodes=[];count=0;false=set()
for n in g.node:
 for i,t in enumerate(n.input):n.input[i]=a.get(t,t)
 if n.op_type=='Slice' and n.input[3] in xs and xs[n.input[3]].item()==3:
  idx=1 if n.input[1] not in xs else 2
  assert 'Unsqueeze' in n.input[idx]
  n.input[idx]='half_width';count+=1
 if n.op_type=='Equal' and n.input[0]=='latent_mask' and xs[n.input[1]].item()==0:false.add(n.output[0])
 if n.op_type in ['Transpose','Unsqueeze'] and n.input[0] in false:false.add(n.output[0])
 if n.op_type=='Where' and n.input[0] in false:
  a[n.output[0]]=n.input[2];continue
 if n.op_type=='Expand' and n.input[0] in ['u_ref','model.tile']:
  assert n.input[1]=='/Where_1_output_0'
  a[n.output[0]]=n.input[0]
 else:nodes.append(n)
print(count,len(a));assert count==30 and len(a)==18
used={x.name for x in g.output};live=[]
for n in reversed(nodes):
 if used.intersection(n.output):live.append(n);used.update(n.input)
del g.node[:];g.node.extend(reversed(live));del g.value_info[:]
for x in list(g.initializer):
 if x.name not in used:g.initializer.remove(x)
m.doc_string='Korva Studio 1.5 single-segment batch dimension 1 only. Static style constants. See NOTICE.'
onnx.checker.check_model(m);onnx.save(m,'onnx/static15.onnx');print(len(g.node))
