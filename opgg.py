"""Read-only public statistical queries. No player, client, device or account data."""
import ast
import json
import re
import threading
import time
import urllib.request
from functools import lru_cache

URL='https://mcp-api.op.gg/mcp'
ROLES=('top','jungle','mid','adc','support')
APP='RiftDraft/0.1.0'
FIELDS=['champion','data.summary.id','data.summary.positions[].name',
        'data.summary.positions[].stats.play','data.trends.win.version',
        'data.weak_counters','data.strong_counters','data.synergies',
        'data.core_items','data.starter_items','data.boots','data.runes','data.fourth_items']

def unpack(text):
    """Parse the provider's compact field format as data, never execute it."""
    if len(text)>400000: raise ValueError('size')
    if text.lstrip().startswith('{'): return json.loads(text)
    header,body=text.strip().split('\n\n',1)
    schemas={}
    for line in header.splitlines():
        k,v=line.removeprefix('class ').split(': ',1)
        if not re.fullmatch(r'\w+(?:,\w+)*',v): raise ValueError('schema')
        schemas[k]=v.split(',')
    def read(n):
        if isinstance(n,ast.Constant) and type(n.value) in (str,int,float,bool,type(None)): return n.value
        if isinstance(n,ast.Name): return {'true':True,'false':False,'null':None}[n.id]
        if isinstance(n,ast.UnaryOp) and isinstance(n.op,ast.USub) and isinstance(n.operand,ast.Constant) and type(n.operand.value) in (int,float): return -n.operand.value
        if isinstance(n,ast.List): return [read(x) for x in n.elts]
        if isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and not n.keywords:
            return dict(zip(schemas[n.func.id],map(read,n.args),strict=True))
        raise ValueError('format')
    return read(ast.parse(body,mode='eval').body)

class Direct(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): raise ValueError('redirect')

class Session:
    def __init__(self):
        self.headers={'Content-Type':'application/json','Accept':'application/json, text/event-stream','User-Agent':APP}
        self.opener=urllib.request.build_opener(Direct)
        self.rpc('initialize',dict(protocolVersion='2025-06-18',capabilities={},clientInfo=dict(name='RiftDraft',version='0.1.0')))
        self.rpc('notifications/initialized',{},notice=True)

    def rpc(self,method,params,notice=False):
        m=dict(jsonrpc='2.0',method=method,params=params)
        if not notice: m['id']=1
        req=urllib.request.Request(URL,json.dumps(m).encode(),headers=self.headers)
        with self.opener.open(req,timeout=14) as res:
            if res.headers.get('mcp-session-id'): self.headers['mcp-session-id']=res.headers['mcp-session-id']
            if notice: return
            b=res.read(600001)
        if len(b)>600000: raise ValueError('size')
        return json.loads(b)['result']

    def call(self,name,**args):
        result=self.rpc('tools/call',dict(name=name,arguments=dict(client_app=APP,**args)))
        if result.get('isError'): raise ValueError('provider')
        return unpack(result['content'][0]['text'])

def rows(entries,runes=False):
    if isinstance(entries,dict): entries=[entries]
    out=[]
    for row in entries or []:
        n,w=row['play'],row['win']
        if type(n)!=int or type(w)!=int or not 0<=w<=n or n<1: continue
        ids=(row['primary_rune_ids']+row['secondary_rune_ids']+row['stat_mod_ids']) if runes else row['ids']
        if not 1<=len(ids)<=9 or (runes and len(ids)!=9) or not all(type(i)==int and i>0 for i in ids): continue
        out.append(dict(ids=ids,n=n,w=w))
    return sorted(out,key=lambda x:-x['n'])[:4]

def pair(rows,key='champion_id'):
    return [[r[key],r['play'],r['win']] for r in rows or [] if all(type(r[k])==int for k in [key,'play','win']) and 0<=r['win']<=r['play'] and r['play']>=100]

def normalize(reply,me,role,enemy,ids,patch):
    d=reply['data']
    if d['summary']['id']!=ids[me]: raise ValueError('champion')
    if enemy:
        if reply['position'].lower()!=role or re.sub('[^A-Z0-9]','',reply['opponent_champion'].upper()) not in aliases(enemy): raise ValueError('opponent')
    elif not any(p['name'].lower()==role for p in d['summary']['positions']): raise ValueError('role')
    trend=d['trends']['win']
    ver=(trend[0] if isinstance(trend,list) else trend)['version']
    if ver!=patch: raise ValueError('version')
    counter=pair(d.get('counters')) if enemy else pair(d.get('weak_counters'))
    syn={k:pair(v,'synergy_champion_id') for k,v in (d.get('synergies') or {}).items() if k in ROLES}
    return dict(patch=ver,champ=me,role=role,enemy=enemy,core=rows(d.get('core_items')),boots=rows(d.get('boots')),
                start=rows(d.get('starter_items')),runes=rows(d.get('runes'),True),counters=counter,
                synergies=syn,other=rows(d.get('fourth_items')),against=next((x for x in counter if x[0]==ids.get(enemy)),None))

def aliases(name):
    return {name.upper(),{'MonkeyKing':'WUKONG','Renata':'RENATAGLASC','Nunu':'NUNUWILLUMP'}.get(name,name.upper())}

def token(k):
    return {'LeeSin':'LEE_SIN','DrMundo':'DR_MUNDO','AurelionSol':'AURELION_SOL',
            'JarvanIV':'JARVAN_IV','MasterYi':'MASTER_YI','MissFortune':'MISS_FORTUNE',
            'TahmKench':'TAHM_KENCH','TwistedFate':'TWISTED_FATE','XinZhao':'XIN_ZHAO',
            'MonkeyKing':'WUKONG','Renata':'RENATA_GLASC'}.get(k,k.upper())

class Provider:
    def __init__(self,ids,patch):
        self.ids,self.patch=ids,patch
        self.session=None
        self.lock=threading.Lock()
        self.last=0
    def fetch(self,me,role,enemy=''):
        if me not in self.ids or role not in ROLES or (enemy and enemy not in self.ids) or enemy==me:
            raise ValueError('argument')
        with self.lock:
            return self._get(me,role,enemy,int(time.time()//1800))

    @lru_cache(maxsize=96)
    def _get(self,me,role,enemy,bucket):
        time.sleep(max(0,0.45-(time.monotonic()-self.last)))
        if self.session is None: self.session=Session()
        try:
            if enemy:
                obj=self.session.call('lol_get_lane_matchup_guide',my_champion=token(me),opponent_champion=token(enemy),position=role)
            else:
                obj=self.session.call('lol_get_champion_analysis',champion=token(me),position=role,game_mode='ranked',desired_output_fields=FIELDS)
            return normalize(obj,me,role,enemy,self.ids,self.patch)
        except Exception:
            self.session=None
            raise
        finally: self.last=time.monotonic()
