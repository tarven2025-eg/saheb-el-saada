import json,subprocess,sys,os
audio,words,names,prefix,out=sys.argv[1:6]
W=[w for w in json.load(open(words))['words'] if w.get('type','word')=='word']
N=json.load(open(names))
sents=[];cur=None
for w in W:
  if cur is None: cur=[w['start'],w['end']]
  cur[1]=w['end']
  if w['text'].endswith('.'): sents.append(cur);cur=None
assert len(sents)==len(N),(len(sents),len(N))
man=json.load(open(out+'/manifest.json')) if os.path.exists(out+'/manifest.json') else {}
for i,(n,(s,e)) in enumerate(zip(N,sents)):
  nxt=sents[i+1][0] if i+1<len(sents) else e+0.2
  a=max(0,s-0.03); b=min(e+0.06,(e+nxt)/2)
  f=f'{prefix}{i:03d}.mp3'
  subprocess.run(['ffmpeg','-y','-loglevel','error','-ss',f'{a:.3f}','-to',f'{b:.3f}','-i',audio,'-ac','1','-b:a','48k','-af','afade=t=out:st=%.3f:d=0.03'%(b-a-0.03),out+'/'+f],check=True)
  man[n]=f
json.dump(man,open(out+'/manifest.json','w'),ensure_ascii=False,indent=0)
print(len(N),'clips')
