// Experimental only. X [T,512], W [512,2048], bias [2048], y [T,2048].
@group(0) @binding(0) var<storage,read> x:array<f32>;
@group(0) @binding(1) var<storage,read> w:array<f32>;
@group(0) @binding(2) var<storage,read> bias:array<f32>;
@group(0) @binding(3) var<storage,read_write> y:array<f32>;
var<workgroup> a:array<f32,256>;
var<workgroup> b:array<f32,256>;
fn erfApprox(v:f32)->f32{
 let t=1.0/(1.0+0.3275911*abs(v));
 let p=(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t;
 return sign(v)*(1.0-p*exp(-v*v));
}
@compute @workgroup_size(16,16)
fn main(@builtin(global_invocation_id) g:vec3u,@builtin(local_invocation_id) l:vec3u){
 let idx=l.y*16u+l.x;
 var sum=0.0;
 for(var k=0u;k<512u;k+=16u){
  let off=g.y*512u+k+l.x;
  a[idx]=0.0;
  if(off<arrayLength(&x)){a[idx]=x[off];}
  b[idx]=w[(k+l.y)*2048u+g.x];
  workgroupBarrier();
  for(var j=0u;j<16u;j++){sum=fma(a[l.y*16u+j],b[j*16u+l.x],sum);}
  workgroupBarrier();
 }
 let out=g.y*2048u+g.x;
 if(out<arrayLength(&y)){
  let v=sum+bias[g.x];
  y[out]=0.5*v*(1.0+erfApprox(v*0.7071067812));
 }
}
