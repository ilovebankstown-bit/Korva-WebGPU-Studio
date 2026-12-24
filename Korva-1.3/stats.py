import json,statistics as s
a=json.load(open('sweep-cpu.json'))
def times(n,k='synthMs'):return [x[k] for x in a if x['settings']['steps']==n and x['trial']>=0]
for n in (32,10,9,8,7,6):
 b=times(n)
 if b: print(n,len(b),round(s.median(b)),round(s.median(times(32))/s.median(b),3),round(s.median([x/y for x,y in zip(times(32),b)]),3),round(min([x/y for x,y in zip(times(32),b)]),3),round(s.median(times(n,'elapsedMs'))),round(4110.43/s.median(b),2))
