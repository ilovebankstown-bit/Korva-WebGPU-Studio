from playwright.sync_api import sync_playwright
import threading,os,json,sys
from start_optimized import Handler,http,prepare
prepare()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=s.serve_forever,daemon=True).start()
mode=sys.argv[1] if len(sys.argv)>1 else 'cpu'
count=int(sys.argv[2]) if len(sys.argv)>2 else 5
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-webgpu','--use-angle=swiftshader'])
 page=b.new_page();page.on('pageerror',lambda e:print(e,flush=True))
 page.goto(f'http://127.0.0.1:{s.server_port}/studio14.html')
 vals=page.evaluate("""async ()=>{
 const d=await (await navigator.gpu.requestAdapter()).requestDevice();
 const code=await (await fetch('projection14.wgsl')).text();
 const m=d.createShaderModule({code});
 const p=await d.createComputePipelineAsync({layout:'auto',compute:{module:m,entryPoint:'main'}});
 const buf=(len,mod)=>{const b=d.createBuffer({size:len*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC,mappedAtCreation:true});
 new Float32Array(b.getMappedRange()).set(Float32Array.from({length:len},(_,i)=>(i%mod-Math.floor(mod/2))/128));b.unmap();return b};
 const buffers=[buf(17*512,43),buf(512*2048,61),buf(2048,37),buf(17*2048,1)];
 const r=d.createBuffer({size:17*2048*4,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
 const e=d.createCommandEncoder(),pass=e.beginComputePass();pass.setPipeline(p);
 pass.setBindGroup(0,d.createBindGroup({layout:p.getBindGroupLayout(0),entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))}));
 pass.dispatchWorkgroups(128,2);pass.end();e.copyBufferToBuffer(buffers[3],0,r,0,r.size);d.queue.submit([e.finish()]);
 await r.mapAsync(GPUMapMode.READ);return Array.from(new Float32Array(r.getMappedRange()))
 }""")
 b.close()
import numpy as np,math
def vec(n,m):return (np.arange(n)%m-m//2)/128
v=vec(17*512,43).reshape(17,512)@vec(512*2048,61).reshape(512,2048)+vec(2048,37)
err=np.abs(np.array(vals).reshape(v.shape)-v*.5*(1+np.vectorize(math.erf)(v/np.sqrt(2))))
print(len(vals),err.max(),np.sqrt((err**2).mean()))
assert err.max()<1e-5
