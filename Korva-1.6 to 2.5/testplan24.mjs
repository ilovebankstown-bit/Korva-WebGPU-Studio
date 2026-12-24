import {plan,take} from './plan24.mjs';
import assert from 'node:assert/strict';
const demo='Xin chào, hôm nay trời đẹp quá. Chúc bạn một ngày thật vui!';
assert.equal(plan(demo,'adaptive').length,1);
assert.equal(plan(demo,'split').length,2);
const units=['a'.repeat(40),'b'.repeat(40),'c'.repeat(40),'d'.repeat(40)];
assert.equal(take([...units],0,6000,20).length,40);
assert.equal(take([...units],1,400,20).length,40);
assert.equal(take([...units],1,6000,20).length,163);
for(const count of [1,2,12,55]){
 const input=('Hôm nay trời rất đẹp. Một ngày mới bắt đầu! ').repeat(count).trim();
 for(const ms of [0,200,3000,20000]){
  const queue=plan(input,'adaptive'),out=[];
  while(queue.length)out.push(take(queue,out.length,ms,36));
  assert.equal(out.join(' '),input);assert(out.every(s=>s.length<=260))
 }
}
