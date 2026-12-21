import json,sys,re,subprocess,os
m={}
for l in open('sessions.txt'):
    e,i,s=l.split(); m[s]=(e,i)
d=json.load(open(sys.argv[1]))
print('completed', d.get('all_completed'), 'fail', d.get('has_failures'))
for g in d.get('generation_links',[]):
    s=re.search(r'content_generation/([^/]+)/',g['download_url']).group(1)
    if s not in m: continue
    e,i=m[s]; os.makedirs(f'../public/{e}',exist_ok=True); out=f'../public/{e}/l{i}.mp3'
    if os.path.exists(out): continue
    r=subprocess.run(['curl','-sSfL','-o',out,g['download_url']])
    print(e,i,'ok' if r.returncode==0 else 'FAIL')
