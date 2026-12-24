import onnx as o
from onnx import helper as h
m=o.load('onnx/fusion17.onnx');g=m.graph
out=[];i=0;count=0;seen=set()
while i<len(g.node):
 n=g.node[i]
 if n.op_type=='MatMul' and 'pwconv2' in n.input[1]:
  b,t,u=g.node[i+1:i+4]
  assert [x.op_type for x in (b,t,u)]==['Add','Transpose','Mul'] and u.input[1]==t.output[0] and b.input[0]==n.output[0]
  gamma=u.input[0]
  if gamma not in seen:out.append(h.make_node('Flatten',[gamma],[gamma+'_flat'],axis=1))
  for op in (n,b):
   key=op.input[1];op.input[1]=key+'_scaled'
   if gamma not in seen:out.append(h.make_node('Mul',[key,gamma+'_flat'],[op.input[1]]))
  seen.add(gamma)
  t.output[0]=u.output[0]
  out.extend([n,b,t]);i+=4;count+=1
 else:out.append(n);i+=1
assert count==51
del g.node[:];g.node.extend(out)
o.checker.check_model(m);o.save(m,'onnx/fold21.onnx')
