"""Build an offline file. Only official Riot static files are downloaded."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import base64, json, urllib.request, sys
ROOT=Path(__file__).resolve().parent.parent
SRC=ROOT/'src'
cache=ROOT/'.cache'
def raw(path):
    p=cache/path
    if not p.exists():
        if '--offline' in sys.argv: raise FileNotFoundError(p)
        p.parent.mkdir(exist_ok=True,parents=True)
        with urllib.request.urlopen('https://ddragon.leagueoflegends.com/cdn/'+path, timeout=35) as r:
            content=r.read()
        p.write_bytes(content)
    return p.read_bytes()
def data(path): return json.loads(raw(ver+'/data/'+path+'.json'))
def asset(path):
    x=raw(path)
    assert x.startswith(b'\x89PNG') or x.startswith(b'\xff\xd8')
    return 'data:image/'+('png' if path.endswith('png') else 'jpeg')+';base64,'+base64.b64encode(x).decode()
obs=json.loads((SRC/'observations.json').read_text(encoding='utf-8'))
ver=obs['patch']+'.1'
ru=data('ru_RU/champion')
en=data('en_US/champion')
it=data('ru_RU/item')
assert ru['version']==en['version']==it['version']==ver
champs={}
sprites=set()
for key,c in ru['data'].items():
    pic=c['image']
    sprites.add(pic['sprite'])
    champs[key]=[c['name'],en['data'][key]['name'],pic['sprite'],pic['x'],pic['y'],c['tags'],int(c['key'])]
runes={r['id']:[r['name'],r['icon'].split('/')[-1],s['name']] for s in data('ru_RU/runesReforged') for slot in s['slots'] for r in slot['runes']}
icons={r['id']:r['icon'] for s in data('ru_RU/runesReforged') for slot in s['slots'] for r in slot['runes']}
items={int(k):[v["name"],v["image"]["sprite"],v["image"]["x"],v["image"]["y"],v.get("tags",[])] for k,v in it['data'].items() if k.isdigit()}
sprites.update(v[1] for v in items.values())
samples=json.loads((SRC/'samples.json').read_text(encoding='utf-8'))
paths=[ver+'/img/sprite/'+s for s in sorted(sprites)]
for champ,row in obs['mid'].items():
    paths+=['img/champion/splash/'+champ+'_0.jpg']
    paths+=['img/'+icons[n] for n in row['runes']]
    match=obs['versus'][champ]
    paths+=[ver+'/img/item/'+str(n)+'.png' for n in row['items']+match['start']+match['core'] if n in items]
paths=sorted(set(paths))
with ThreadPoolExecutor(5) as ex:
    assets={p.split('/')[-1]:a for p,a in zip(paths,ex.map(asset,paths))}
bundle=dict(samples=samples,champs=champs,obs=obs,items=items,runes=runes,assets=assets,ver=ver)
js=json.dumps(bundle,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
html=(SRC/'index.html').read_text(encoding='utf-8').replace('/*CSS*/',(SRC/'style.css').read_text(encoding='utf-8')).replace('/*JS*/','const data='+js+';\n'+(SRC/'engine.js').read_text(encoding='utf-8')+'\n'+(SRC/'app.js').read_text(encoding='utf-8'))
out=ROOT/'dist/RiftDraft.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html,encoding='utf-8')
(out.parent/'catalog.json').write_text(json.dumps(dict(patch=obs['patch'],ids={k:v[6] for k,v in champs.items()})))
print(out, len(champs), 'champions,',len(assets),'assets')
