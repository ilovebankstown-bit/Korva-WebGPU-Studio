import onnx as o
from onnx import helper as h,numpy_helper as nh
m=o.load('onnx/static15.onnx')
g=m.graph
weights={x.name:x for x in g.initializer}
out=[];done=set();i=0;cnt=0
while i<len(g.node):
 t=g.node[i]
 if t.op_type=='Transpose' and i+7<len(g.node) and 'pwconv1' in g.node[i+1].name:
  c,d,e,a,v,w,q=g.node[i+1:i+8]
  assert q.op_type=='Conv' and 'pwconv2' in q.name
  assert list(t.attribute[0].ints)==[0,2,1]
  for n,x,y in [(c,t.input[0],c.output[0]),(q,q.input[0],q.output[0]+'_t')]:
   key=n.input[1]
   if key not in done:
    arr=nh.to_array(weights[key]);assert arr.shape[-1]==1
    weights[key].CopyFrom(nh.from_array(arr[:,:,0].T.copy(),key));done.add(key)
   out.extend([h.make_node('MatMul',[x,key],[y+'_mm']),h.make_node('Add',[y+'_mm',n.input[2]],[y])])
   if n==c:
    assert [x.op_type for x in [d,e,a,v,w]]==['Div','Erf','Add','Mul','Mul']
    out.append(h.make_node('Gelu',[c.output[0]],[w.output[0]],domain='com.microsoft'))
  out.append(h.make_node('Transpose',[q.output[0]+'_t'],[q.output[0]],perm=[0,2,1]))
  i+=8;cnt+=1
 else:out.append(t);i+=1
print(cnt,len(done));assert cnt==51
del g.value_info[:];del g.node[:];g.node.extend(out)
o.checker.check_model(m);o.save(m,'onnx/fusion17.onnx')
