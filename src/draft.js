let example=false,manualPool={};
const traits={Tank:'Танк',Fighter:'Боец',Assassin:'Убийца',Mage:'Маг',Support:'Поддержка',Marksman:'Стрелок'};
function startExample(){
 example=true;useHistory=false;
 Object.assign(state,{swift:false,role:'mid',blue:{top:'Malphite',jungle:'Taliyah',mid:'Yone',adc:'Xayah',support:'Thresh'},red:{top:'Darius',jungle:'Vi',mid:'Leblanc',adc:'Jinx',support:'Lulu'}});
 render();$('teams').open=true;load(true);jumpTop()
}
function demoPool(){
 return example&&!state.swift?{Yone:68,Akali:52,Galio:14}:currentPool();
}
function roleNeeds(){
 const mine=Object.entries(state.blue).filter(([r,k])=>k&&r!==state.role).map(([,k])=>k);
 const theirs=Object.values(state.red).filter(Boolean);
 const count=(list,k)=>list.filter(c=>champs[c][5].includes(k)).length;
 const own=Object.keys(traits).filter(k=>count(mine,k)>0),enemy=Object.keys(traits).filter(k=>count(theirs,k)>0);
 if(!mine.length&&!theirs.length)return '';
 return '<div class="classes"><small>Союзники без тебя</small><span>'+ (own.map(k=>traits[k]+' × '+count(mine,k)).join(' · ')||'Нет пиков')+'</span><small>Противники</small><span>'+(enemy.map(k=>traits[k]+' × '+count(theirs,k)).join(' · ')||'Нет пиков')+'</span></div>';
}
function drawPicks(options){
 const panel=$('teamrank');if(!panel)return;
 // Sort on observable evidence. Never multiply pair win rates to predict the game.
 const ordered=options.slice().sort((a,b)=>(b.vs?1:0)-(a.vs?1:0)||b.rows.length-a.rows.length||(pool[b.key]||0)-(pool[a.key]||0));
 const groups=ordered.map(v=>{
  const matches=v.rows.map(w=>nm(w.champ)+' '+(w.w*100/w.n).toFixed(1)+'% · '+num(w.n));
  return '<button class="candidate" data-use="'+v.key+'">'+face(v.key)+'<span><b>'+nm(v.key)+'</b><small>'+(pool[v.key]?pool[v.key]+' игр в пуле · ':'')+(v.extra.length?'Новые классы · '+v.extra.map(k=>traits[k]).join(', '):'Классы уже есть')+'</small></span><span>'+(v.vs?(v.vs.w*100/v.vs.n).toFixed(1)+'%<small>'+num(v.vs.n)+' игр</small>':'Нет пары')+'</span></button><div class="friends">'+(matches.length?'Связки · '+matches.join(' / '):'Связки с этими пиками в выборке не найдены.')+'</div>';
 }).join('');
 panel.innerHTML='<div class="stats"><h2>Кого взять на '+roles[state.role].toLowerCase()+'</h2><small>Против '+nm(state.red[state.role])+'</small></div>'+roleNeeds()+groups+'<details><summary>Как сравниваются команды</summary><p>Справа показаны доли выигранных матчей по OP.GG против указанного чемпиона. Сначала варианты с выборкой на линии, затем число известных связок и опыт. Отсутствие связки в выдаче не означает плохую совместимость. Классы из Data Dragon могут пересекаться. Соперники с других линий учтены в описании состава и в отдельных контрпиках. Общего прогноза победы нет.</p></details>';
}
async function teamView(me,r,opp,local,id,get){
 if(used().length<=2||!opp)return;
 const candidates=[...new Set([me,...Object.keys(pool).sort((a,b)=>pool[b]-pool[a])])].filter(k=>k&&(k===me||!used().includes(k))).slice(0,3);
 if(!candidates.length)return;
 const panel=document.createElement('section');panel.id='teamrank';
 panel.innerHTML='<h2>Сравниваю составы…</h2>';
 $('out').querySelector('.hero').after(panel);
 const picks=[];
 for(const k of candidates){
  if(id!==epoch)return;
  const match=await get(k,opp);if(id!==epoch)return;
  const overview=await get(k,'');if(id!==epoch)return;
  picks.push(teamPairs(k,r,state.blue,state.red,match,overview,ids,champs));drawPicks(picks);
 }
}
function quick(x){
 if(!x.enemy||state.swift)return '';
 const page=eligible(x.runes,items,runes,'runes')[0];
 if(!page)return '';
 return '<section class="quick"><div class="stats"><h2>Руны на линию</h2><small>OP.GG · '+num(page.n)+' игр</small></div><div class="runelist">'+[0,4,1,5,2,3].map(i=>rune(page.ids[i])).join('')+'</div><p class="muted">'+page.ids.slice(6).map(i=>shards[i]).join(' · ')+'</p><button class="primary" data-go="lab">Разобрать покупки по минутам →</button></section>';
}
