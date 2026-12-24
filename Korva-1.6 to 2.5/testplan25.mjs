import {fit,plan,take} from './plan25.mjs';
import {fixtures} from './fixtures25.mjs';
import assert from 'node:assert/strict';
assert.deepEqual(fixtures.map(t=>t.length),[30,60,90,120,160,200,240,300]);
const m=fit(fixtures.map(t=>({characters:t.length,ms:1400+12*t.length})));
assert.deepEqual(m,{fixed:1400,perChar:12});
for(const t of fixtures.slice(0,5))assert.equal(plan(t,'adaptive').length,1);
const text=[fixtures[1],fixtures[2],fixtures[3],fixtures[0],fixtures[4],fixtures[2]].join(' ');
for(const delay of [0,1200,4400,8000]){
 const q=plan(text,'adaptive'),out=[];
 while(q.length)out.push(take(q,out.length,delay,m));
 console.log(delay,out.map(t=>t.length));
 assert.equal(out.join(' '),text);assert.equal(out[0].length,60);
 assert(out.every(v=>v.length<=300));
}
assert(fit([{characters:30,ms:3000},{characters:300,ms:1000}]).perChar>0);
