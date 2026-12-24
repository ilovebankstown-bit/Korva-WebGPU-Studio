import json,statistics as st
a=json.load(open('fast-cpu.json'))
for long in [False,True]:
 print('long',long,'hashes',len({r['pcmSHA256'] for r in a if r['long']==long}))
 for field in ['synthMs','elapsedMs']:
  c,b=[[r[field] for r in a if r['trial']>=0 and r['settings']['graph']==arm and r['long']==long] for arm in ['control','fast']]
  if c and b:print(field,len(c),len(b),round(st.median(c)),round(st.median(b)),round(100*(1-st.median(b)/st.median(c)),2),round(st.median(100*(1-y/x) for x,y in zip(c,b)),2))
print('cold',[(r['settings']['graph'],round(r['initMs']),round(r['elapsedMs'])) for r in a if r['trial']==-1])
