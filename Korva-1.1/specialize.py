import onnx
from onnx import numpy_helper as nh
m=onnx.load('onnx/step.onnx');g=m.graph
init={i.name:i for i in g.initializer}
alias={};false=set();out={x.name for x in g.output}
nodes=[]
for n in g.node:
 for j,v in enumerate(n.input):n.input[j]=alias.get(v,v)
 x=n.output[0]
 if n.op_type=='Equal' and n.input[0] in ('text_mask','latent_mask') and nh.to_array(init[n.input[1]]).item()==0:false.add(x)
 if n.op_type=='Unsqueeze' and n.input[0] in false:false.add(x)
 if x not in out:
  if n.op_type=='Mul' and 'latent_mask' in n.input:
   alias[x]=n.input[1-list(n.input).index('latent_mask')];continue
  if n.op_type=='Where' and n.input[0] in false:
   alias[x]=n.input[2];continue
 nodes.append(n)
used=set(out);live=[]
for n in reversed(nodes):
 if used.intersection(n.output):live.append(n);used.update(n.input)
print(len(alias),len(live))
del g.node[:];g.node.extend(reversed(live))
for x in list(g.initializer):
 if x.name not in used:g.initializer.remove(x)
m.doc_string='Korva Studio single unpadded segment, all-one masks only. See NOTICE.'
onnx.checker.check_model(m)
onnx.save(m,'onnx/unpadded.onnx')
