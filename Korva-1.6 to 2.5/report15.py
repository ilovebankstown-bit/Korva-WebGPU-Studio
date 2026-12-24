import json
a=json.load(open('trace15.json'));print(a['trace']['gpuPassTimes'])
for k,v in a['trace']['phases'].items():print(k,v.get('submit'),v.get('dispatchWorkgroups'),v.get('mapAsync'))
