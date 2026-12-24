"""Create two optional FP32 models from the Korva Studio v1.0 estimator."""
import onnx
from pathlib import Path
path=Path('onnx')
m=onnx.shape_inference.infer_shapes(onnx.load(path/'vector_estimator.onnx'))
g=m.graph
dynamic={'noisy_latent','current_step'}
boundary=[]
for n in g.node:
 if dynamic.intersection(n.input):dynamic.update(n.output)
 elif n.op_type=='Add' and '/linear/Add_output_0' in n.output[0]:boundary.append(n.output[0])
assert len(boundary)==12
ex=onnx.utils.Extractor(m)
front=ex.extract_model(['text_emb','style_ttl'],boundary)
back=ex.extract_model([x.name for x in g.input]+boundary,[x.name for x in g.output])
for name,model in [('condition',front),('step',back)]:
 inputs={i for n in model.graph.node for i in n.input}
 for x in list(model.graph.input):
  if x.name not in inputs:model.graph.input.remove(x)
 onnx.checker.check_model(model)
 model.doc_string='KorvaTTS modified for per-segment projection caching. See NOTICE.'
 print(name,len(model.graph.node),[i.name for i in model.graph.input][:6])
 onnx.save(model,path/(name+'.onnx'))
