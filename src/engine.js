const roles={top:'Топ',jungle:'Лес',mid:'Мид',adc:'Бот',support:'Саппорт'};
const shards={5001:'Здоровье за уровень',5005:'Скорость атаки',5008:'Адаптивная сила',5010:'Скорость передвижения',5011:'Здоровье',5013:'Стойкость',5007:'Ускорение умений'};
function norm(x){return x.toLowerCase().replaceAll('ё','е').replace(/[^a-zа-я0-9]/g,'')}
function shortlist(counters,pool,banned,lookup){
 return counters.map(([id,n,w])=>({key:lookup[id],n,rate:100*(n-w)/n,games:pool[lookup[id]]||0}))
 .filter(x=>x.key&&x.n>=100&&!banned.includes(x.key))
 .sort((a,b)=>Number(b.games>0)-Number(a.games>0)||b.games-a.games||b.rate-a.rate);
}
function eligible(records,items,runes,kind){
 return (records||[]).filter(r=>r.n>=30&&r.w>=0&&r.w<=r.n&&r.ids.length&&r.ids.every((id,i)=>
 kind==='runes'?(i<6?runes[id]:shards[id]):items[id]));
}
function sample(rows,key,role,opp){return rows.find(x=>x.champ===key&&x.role===role&&x.enemy===opp)}
if(typeof module!=='undefined')module.exports={norm,shortlist,eligible,sample};

// Wilson lower bound at 95%. A display order, never a causal prediction.
function conservative({w,n}){
 const p=w/n,z=1.96;
 return (p+z*z/(2*n)-z*Math.sqrt((p*(1-p)+z*z/(4*n))/n))/(1+z*z/n)
}
if(typeof module!=='undefined')module.exports.conservative=conservative;

// Compare prefixes of observed paths. Do not add the games of overlapping prefixes.
function pathsFor(record, stage, catalog) {
 const kind=stage<0?'start':stage===0?'boots':'core';
 const seen=new Set(), result=[];
 for(const r of eligible(record?.[kind],catalog,{},kind)){
  if(stage>0 && r.ids.length<stage)continue;
  const path=stage>0?r.ids.slice(0,stage):r.ids;
  const key=path.join(',');
  if(seen.has(key))continue;
  seen.add(key);
  result.push({...r,ids:path,partial:r.ids.length>path.length});
 }
 return result;
}
function equipment(path, catalog){
 const stats={cost:0,ad:0,ap:0,armor:0,mr:0,hp:0,speed:0,pen:0,mpen:0,flat:0,lethality:0};
 for(const k of path){
  const row=catalog[k][5];
  for(const name in stats)stats[name]+=row[name]||0;
 }
 return stats;
}
function model(champion,level,gear){
 const step=(level-1)*(.7025+.0175*(level-1));
 const grow=k=>champion[k]+champion[k+'perlevel']*step;
 return {...gear,armor:grow('armor')+gear.armor,mr:grow('spellblock')+gear.mr,
  hp:grow('hp')+gear.hp,ad:grow('attackdamage')+gear.ad};
}
function simulate(attacker, defender, magic){
 const flat=magic?attacker.flat:attacker.lethality;
 const percent=magic?attacker.mpen:attacker.pen;
 const defense=magic?defender.mr:defender.armor;
 const effective=Math.max(0,defense*(1-percent/100)-flat);
 const ratio=100/(100+effective);
 return {damage:Math.round(1000*ratio),ehp:Math.round(defender.hp/ratio),resistance:Math.round(effective)};
}
function teamPairs(key, role, allied, enemy, matchup, overview, lookup, roster){
 const rows=[];
 for(const lane in roles){
  if(lane===role)continue;
  const row=overview?.synergies?.[lane]?.find(pair=>lookup[pair[0]]===allied[lane]);
  if(row&&row[1]>=100)rows.push({champ:allied[lane],n:row[1],w:row[2]});
 }
 const lane=matchup?.against;
 const vs=lane&&lane[1]>=100&&lookup[lane[0]]===enemy[role]?{n:lane[1],w:lane[2]}:null;
 function classes(line){
  return new Set(Object.values(line).flatMap(k=>roster[k]?.[5]||[]));
 }
 const friends=classes({...allied,[role]:''}), foes=classes(enemy);
 const extra=roster[key][5].filter(tag=>!friends.has(tag));
 return {key,vs,rows,extra,foes:[...foes]};
}
const queues={400:'Драфт',480:'Swiftplay',420:'Solo/Duo',440:'Flex'};
const isInt=(v,low,high)=>Number.isInteger(v)&&v>=low&&v<=high;
function parseHistory(payload,roster){
 const {format,queue,games}=payload;
 const known=k=>typeof k==='string'&&Object.hasOwn(roster,k);
 const lane=r=>typeof r==='string'&&Object.hasOwn(roles,r);
 const validId=k=>isInt(k,0,9999999);
 if(format!=='RiftDraft/1'||!Number.isInteger(queue)||!queues[queue]||
    !Array.isArray(games)||!games.length||games.length>20)throw Error('format');
 return games.map(g=>{
  if(g.queue!==queue||!known(g.champ)||!lane(g.role)||typeof g.won!=='boolean'||
     typeof g.patch!=='string'||!/^\d{1,2}\.\d{1,2}$/.test(g.patch)||!isInt(g.seconds,300,20000)||
     !Array.isArray(g.items)||g.items.length>6||!g.items.every(validId)||
     !Array.isArray(g.line)||g.line.length>10||!Array.isArray(g.events)||g.events.length>4000)throw Error('game');
  const sides={blue:{},red:{}};
  for(const [s,r,k] of g.line){
   if(!['blue','red'].includes(s)||!lane(r)||!known(k)||sides[s][r])throw Error('team');
   sides[s][r]=k;
  }
  if(sides.blue[g.role]!==g.champ)throw Error('focus');
  const events=g.events.map(ev=>{
   if(!Array.isArray(ev)||ev.length!==7)throw Error('event');
   const [t,s,r,k,type,id,after]=ev;
   if(!isInt(t,0,g.seconds+5)||!['blue','red'].includes(s)||!lane(r)||!known(k)||sides[s][r]!==k||
    !['buy','sell','undo','remove'].includes(type)||!validId(id)||!validId(after))throw Error('event');
   return ev;
  });
  return {queue,champ:g.champ,role:g.role,won:g.won,seconds:g.seconds,patch:g.patch,items:g.items,sides,events};
 });
}
if(typeof module!=='undefined')Object.assign(module.exports,{pathsFor,equipment,model,simulate,teamPairs,parseHistory});
