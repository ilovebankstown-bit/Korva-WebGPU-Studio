from pathlib import Path
s=Path('probe20.py').read_text().replace("for g in ['bound','reference']","for g in ['bound']").replace("try{return await new Promise","try{const results=[];for(let i=0;i<2;i++)results.push(await new Promise").replace('steps:2','steps:2').replace('})}finally','}));return results}finally')
s=s[:s.index('   print(g')] + """   for x in r:print(x['hash'],x['runs'][0]['reused'],x['synthMs'],flush=True)
   json.dump(r,open('reuse20.json','w'),indent=2)
   assert r[0]['hash']==r[1]['hash'] and r[1]['runs'][0]['reused']
 b.close()
"""
exec(s)
