import json,statistics as s
a=json.load(open('race.json'))
for key in ['fast-4','fast-6','point-6']:
 b=[x for x in a if x['arm']==key and x['trial']>=0]
 print(key,len(b),*[round(s.median(x[f] for x in b),2) for f in ['synthMs','elapsedMs']],*[round(s.median(x['runs'][0][f] for x in b),2) for f in ['frontendMs','flowHostMs','vocoderAndWaitMs']])
print(len(set(x['pcmSHA256'] for x in a)))
