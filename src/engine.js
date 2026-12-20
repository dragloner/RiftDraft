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
