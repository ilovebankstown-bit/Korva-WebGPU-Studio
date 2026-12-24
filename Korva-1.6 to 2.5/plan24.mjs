export function plan(text,mode){
 const parts=text.trim().split(/\n+|(?<=[.!?。！？])\s+/u).map(s=>s.trim()).filter(Boolean);
 if(mode==='whole')return [parts.join(' ')];
 if(mode==='adaptive'&&parts.join(' ').length<=80)return [parts.join(' ')];
 const units=[];
 for(const part of parts){
  let line=part;
  while(line.length){
   const cap=mode==='adaptive'?(units.length?220:82):300;
   if(line.length<=cap){units.push(line);break}
   let cut=line.lastIndexOf(' ',cap);
   if(cut<=0)cut=cap;
   if(/[\uD800-\uDBFF]/.test(line[cut-1]))cut--;
   units.push(line.slice(0,cut));line=line.slice(cut).trimStart()
  }
 }
 return units
}
export function take(units,ix,bufferMs,cost){
 let str=units.shift();
 if(!ix)return str;
 const cap=Math.min(260,Math.max(52,Math.floor(.78*bufferMs/Math.max(1,cost))));
 while(units.length&&str.length+units[0].length+1<=cap)str+=' '+units.shift();
 return str
}
