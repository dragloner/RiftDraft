'use strict';
const {champs,items,assets,obs,runes,samples}=data;
const $=id=>document.getElementById(id), all=Object.keys(champs), ids=Object.fromEntries(all.map(k=>[champs[k][6],k]));
const online='LOCAL_API_TOKEN'.length===40&&location.hostname==='127.0.0.1';
const tokenValue='LOCAL_API_TOKEN', storageKey='riftdraft-pool-v1';
const state={role:'mid',blue:{mid:'Yone'},red:{mid:'Leblanc'},swift:false,slots:[['Yone','mid'],['Garen','top']],slot:0};
const fetched=new Map();
let focusTag="",byResult=false,last=null;
let pool={},epoch=0,target={},running=false;
try{const s=JSON.parse(localStorage.getItem(storageKey)||'{}');for(const k of all) if(Number.isInteger(s[k])&&s[k]>0&&s[k]<=99999)pool[k]=s[k]}catch{}
manualPool=pool;
const num=n=>n.toLocaleString('ru-RU');
const nm=k=>champs[k]?.[0]||'Выбрать';
function face(k){const c=champs[k];return c?'<i class="face" style="background-image:url('+assets[c[2]]+');background-position:-'+c[3]+'px -'+c[4]+'px"></i>':'<i class="face">+</i>'}
function item(i){const [name,s,x,y]=items[i];return '<span class="item '+(focusTag&&items[i][4].includes(focusTag)?'good':'')+'"><i style="background-image:url('+assets[s]+');background-position:-'+x+'px -'+y+'px"></i>'+name+'</span>'}
function rune(i){const [name,file]=runes[i];return '<span class="rune">'+(assets[file]?'<img alt="" src="'+assets[file]+'">':'')+name+'</span>'}
const link=(url,title)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+title+'</a>';
const ctx=()=>state.swift?[...state.slots[state.slot],'']:[state.blue[state.role]||'',state.role,state.red[state.role]||''];
const used=()=>[...Object.values(state.blue),...Object.values(state.red)].filter(Boolean);
const src=(me,role,enemy)=>{
 const lane={mid:'middle',adc:'bottom'}[role]||role;
 const slug=k=>k==='MonkeyKing'?'wukong':k.toLowerCase();
 return '<div class="linkrow">'+link('https://op.gg/lol/champions/'+slug(me)+'/build/'+role,'OP.GG')+link('https://lolalytics.com/lol/'+slug(me)+(enemy?'/vs/'+slug(enemy):'')+'/build/?lane='+lane+(enemy?'&vslane='+lane:''),'LoLalytics')+'</div>'
};
function pick(side,role,title){
 let k=state[side][role];return '<button data-pick="'+side+'" data-role="'+role+'"><small>'+title+'</small>'+face(k)+nm(k)+'</button>'
}
function side(s){return '<div class="side">'+Object.entries(roles).map(([r,t])=>'<button data-pick="'+s+'" data-role="'+r+'" title="'+nm(state[s][r])+'" aria-label="'+t+' '+nm(state[s][r])+'">'+face(state[s][r])+'<small>'+t+'</small></button>').join('')+'</div>'}
function profile(){
 if((example&&!state.swift)||useHistory)return '<details id="profile"><summary>'+(example?'Демо-пул':('История · '+queues[state.swift?480:poolQueue===480?400:poolQueue]))+' · '+Object.keys(pool).length+'</summary>'+Object.entries(pool).map(([k,n])=>'<div class="fighter">'+face(k)+nm(k)+'<small>'+n+' игр</small></div>').join('')+'<button id="manual">Вернуть мой пул</button></details>';
 return '<details id="profile"><summary>Мой пул · '+Object.keys(pool).length+'</summary><p class="muted">Введи число игр вручную. Данные остаются в этом браузере.</p>'+Object.keys(pool).sort((a,b)=>pool[b]-pool[a]).map(k=>'<button class="choice" data-edit="'+k+'">'+face(k)+nm(k)+'<small>'+pool[k]+' игр</small></button>').join('')+'<button id="add">Добавить чемпиона</button></details>'
}
function render(){
 pageMode(state.swift?'swift':'draft');pool=demoPool();
 epoch++;running=false;last=null;focusTag="";byResult=false;
 const [me,role,enemy]=ctx();
 $('draft').className=state.swift?'':'active';$('swift').className=state.swift?'active':'';
 $('context').textContent=(online?'OP.GG по запросу':'Сохранённые примеры')+'  ·  Патч '+obs.patch+'  ·  '+all.length+' чемпиона';
 let html='<div class="row"><h2>'+(state.swift?'Пики до очереди':'Выбор чемпионов')+'</h2><button id="reset">Сбросить</button></div>';
 if(state.swift){
  html+='<div class="roles">'+[0,1].map(i=>'<button class="'+(i===state.slot?'active':'')+'" data-slot="'+i+'">Пик '+(i+1)+'</button>').join('')+'</div><div class="row"><button class="choice" data-pick="slots">'+face(me)+nm(me)+'</button><select id="position" aria-label="Позиция">'+Object.entries(roles).map(([r,t])=>'<option value="'+r+'" '+(r===role?'selected':'')+' '+(r===state.slots[1-state.slot][1]?'disabled':'')+'>'+t+'</option>').join('')+'</select></div>';
 }else{
 html+='<div class="roles">'+Object.entries(roles).map(([r,t])=>'<button class="'+(r===role?'active':'')+'" data-lane="'+r+'">'+t+'</button>').join('')+'</div><div class="pair">'+pick('blue',role,'Твой пик')+pick('red',role,'Противник')+'</div><details id="teams"><summary>Обе команды · '+used().length+' из 10</summary><small>Союзники</small>'+side('blue')+'<small>Противники</small>'+side('red')+'</details>';
 }
 if(!state.swift)html+='<button class="example" id="five">'+(example?'Повторить пример 5 на 5':'Пример 5 на 5 · Ёнэ против Ле Блан')+'</button>';
 html+=profile()+'<button class="main" id="load" '+(!me&&!enemy?'disabled':'')+'>'+(online?'Запросить статистику':'Показать данные')+'</button>';
 html+='<details><summary>Примеры без сети · '+samples.filter(x=>x.enemy).length+'</summary>'+samples.filter(x=>x.enemy).map(x=>'<button class="choice" data-demo="'+samples.indexOf(x)+'">'+face(x.champ)+nm(x.champ)+' / '+nm(x.enemy)+'</button>').join('')+'</details>';
 $('pick').innerHTML=html;$('compare').innerHTML='';
 $('out').innerHTML=header(me,role,enemy)+guide()+(me&&!state.swift?src(me,role,enemy):'');
 if($('position'))$('position').onchange=e=>{state.slots[state.slot][1]=e.target.value;render()};
}
function header(me,role,enemy,history=false){
 const art=assets[me+'_0.jpg'];
 return '<section class="hero" '+(art?'style="background-image:url('+art+')"':'')+'><div><small>'+roles[role]+'  /  '+(history?(replayDemo?'Пример':queues[histQueue]):state.swift?'Swiftplay':'Драфт')+'</small><h1>'+(me?nm(me):'Выбор пика')+(enemy?' против '+nm(enemy):'')+'</h1><small>'+(history?'Матч завершён':(example&&!state.swift)?'Учебный пример · условный пул':pool[me]?'Игр в профиле — '+num(pool[me]):'Ручной выбор · вне игры')+'</small></div></section>';
}
function guide(){
 return state.swift?'<section><h2>Подготовка к Swiftplay</h2><p>Сверь две позиции и приоритетную роль в клиенте. Проверь руны и заклинания для обоих пиков до поиска матча.</p><p>Старт с 3-го уровня и 1 400 золота. Вместо предметов Дорана доступны предметы Стража. Для души нужны два дракона.</p><p class="muted">Отдельной выборки Swiftplay у источника нет. Можно посмотреть руны и основу из рейтинговых игр для сравнения. Стартовые покупки из них скрыты.</p>'+link('https://support.riotgames.com/en-us/league-of-legends/gameplay/swiftplay-game-mode','Правила Riot')+'</section>':'<section><h2>Подготовка к драфту</h2><p>Начни с открытого соперника на линии. Добавь союзников по ролям и укажи свой пул. Сравни контрпики, затем выбери чемпиона для просмотра рун и предметов.</p><p class="muted">Если игрок может сменить линию, проверь каждый вероятный матчап отдельно. Источник не выделяет обычный драфт в отдельную выборку.</p></section>';
}
function view(kind,title,list){
 let rows=eligible(list,items,runes,kind);
 if(byResult)rows.sort((a,b)=>conservative(b)-conservative(a));
 if(focusTag&&['boots','core'].includes(kind)){
  rows=rows.filter(row=>row.ids.some(id=>items[id][4].includes(focusTag)));
  if(!rows.length)return '<p class="muted">'+title+' · нет вариантов с этим свойством в выборке.</p>'
 }
 if(!rows.length)return '<div class="sub"><h3>'+title+'</h3><small>Нет варианта с 30 играми и известными ID.</small></div>';
 const block=r=>'<div class="sub"><div class="stats"><strong>'+title+'</strong><small>'+'Игр — '+num(r.n)+' · '+(100*r.w/r.n).toFixed(1)+'% побед</small></div>'+(kind==='runes'?'<div class="runelist">'+[0,4,1,5,2,3].map(i=>rune(r.ids[i])).join('')+'</div><p class="muted">'+r.ids.slice(6).map(i=>shards[i]).join(' · ')+'</p>':'<div class="items">'+r.ids.map(item).join('')+'</div>')+'</div>';
 return block(rows[0])+(rows.length>1?'<details><summary>Другие варианты · '+(rows.length-1)+'</summary>'+rows.slice(1).map(block).join('')+'</details>':'')
}
function report(x,archived){
 let match=x.enemy;
 let h='<section><div class="stats"><h2>'+(match?'Сборки против '+nm(match):'Сборки по роли')+'</h2><small>OP.GG · '+x.patch+'</small></div><p class="muted">'+(archived?'Снимок 21.12.2026. ':'')+(state.swift?'Справочно · Ranked. Выборки Swiftplay у OP.GG нет. ':match?'Статистика пары на линии. ':'Рейтинговые игры. ')+'У каждого варианта своя выборка.</p>';
 const opts={Armor:'Броня',SpellBlock:'Защита от магии',ArmorPenetration:'Пробивание брони',MagicPenetration:'Маг. пробивание',Tenacity:'Стойкость',LifeSteal:'Вампиризм',Health:'Здоровье'};
 h+='<div class="actions"><select id="order" aria-label="Сортировка"><option value="popular">По популярности</option><option value="bound" '+(byResult?'selected':'')+'>По результатам</option></select><select id="focus" aria-label="Свойство предметов"><option value="">Все свойства</option>'+Object.entries(opts).map(([k,v])=>'<option value="'+k+'" '+(focusTag===k?'selected':'')+'>'+v+'</option>').join('')+'</select></div>';
 if(byResult)h+='<p class="muted">Порядок по нижней границе 95% интервала Уилсона. Малая выборка снижает оценку. Победы не доказывают преимущество сборки.</p>';
 if(focusTag)h+='<p class="muted">Фильтр основы и обуви по свойствам Riot. Подходящие предметы выделены цветом.</p>';
 if(!state.swift)h+=view('start','Старт',x.start);
 h+=view('core','Основа',x.core)+view('boots','Обувь',x.boots);
 if(x.other?.length)h+=view('fourth','Четвёртый предмет по роли',x.other);
 h+=view('runes','Руны',x.runes);
 if(x.against)h+='<p class="muted">Винрейт чемпиона в этой паре — '+(x.against[2]*100/x.against[1]).toFixed(1)+'% за '+num(x.against[1])+' игр.</p>';
 return h+src(x.champ,x.role,x.enemy)+'</section>';
}
function second(me,role,enemy){
 if(state.swift||role!=='mid'||enemy!==obs.opponent||!obs.versus[me])return '';
 const v=obs.versus[me],b=obs.mid[me];
 return '<section><h2>Сверка источников</h2><p class="muted">Снимок 21.12.2026 · 16.24 · Emerald+ · весь мир</p><div class="sub"><strong>LoLalytics · против Ле Блан</strong><p class="muted">'+num(v.games)+' матчей, '+v.wr+'% побед. Под каждым предметом своя выборка.</p>'+v.core.map((i,j)=>'<div class="line">'+item(i)+'<small>'+num(v.counts[j])+' игр</small></div>').join('')+'</div><div class="sub"><strong>Mobalytics · все соперники на миде</strong><p class="muted">'+num(b.total)+' матчей на роли. Общая сборка для сравнения.</p><div class="items">'+b.items.map(item).join('')+'</div></div>'+link('https://mobalytics.gg/lol/champions/'+me.toLowerCase()+'/build','Mobalytics')+'</section>'
}
function compare(rival,own){
 let t='';
 if(rival){
 const best=shortlist(rival.counters,pool,used(),ids);
 t+='<h2>Против '+nm(rival.champ)+'</h2><p class="muted">Контрпики OP.GG от 100 игр. Сначала знакомые чемпионы с учётом твоего опыта.</p>';
 for(const v of best)t+='<button class="choice" data-use="'+v.key+'">'+face(v.key)+'<span>'+nm(v.key)+(v.games?'<br><small>У тебя '+v.games+' игр</small>':'')+'</span><small>'+v.rate.toFixed(1)+'% · '+num(v.n)+'</small></button>';
 if(!best.length)t+='<p class="muted">Свободных вариантов с достаточной выборкой нет.</p>';
 }
 if(own){
 let hits=[];
 for(const [r,k] of Object.entries(state.blue)){
  const row=own.synergies[r]?.find(v=>ids[v[0]]===k);
  if(row)hits.push(nm(k)+' · '+(100*row[2]/row[1]).toFixed(1)+'% за '+num(row[1])+' игр')
 }
 t+='<p><b>Связки с союзниками</b></p><p class="muted">'+(hits.join('<br>')||'Для выбранных союзников нет подтверждённой связки в выдаче OP.GG.')+'</p>';
 }
 if(t)t+='<p class="muted">Винрейты относятся к отдельным парам. Общий прогноз для 5 на 5 не рассчитывается.</p>';
 $('compare').innerHTML=t;
}
async function stats(me,r,opp,local){
 if(local)return sample(samples,me,r,opp);
 const res=await fetch('/stats',{method:'POST',headers:{'Content-Type':'application/json','X-Rift':tokenValue},body:JSON.stringify([me,r,opp]),signal:AbortSignal.timeout(45000)});
 const x=await res.json();if(!res.ok||x.patch!==obs.patch||x.champ!==me||x.role!==r||x.enemy!==opp)throw Error('provider');
 fetched.set([me,r,opp].join('/'),x);
 return x;
}
async function comparePool(r,opp,local,id,get){
 const candidates=Object.keys(pool).filter(k=>!used().includes(k)).sort((a,b)=>pool[b]-pool[a]).slice(0,3);
 if(!candidates.length)return;
 const container=document.createElement('div');
 container.innerHTML='<h3 style="margin-top:14px">Твои частые пики</h3><small>До трёх свободных чемпионов. Процент побед в паре по OP.GG.</small>';
 $('compare').appendChild(container);
 for(const k of candidates){
   if(epoch!==id)return;
   const x=await get(k,opp);
   if(epoch!==id)return;
   let a=x?.against;
   const stat=a?(a[2]*100/a[1]).toFixed(1)+'% · '+num(a[1]):'Нет выборки';
   container.insertAdjacentHTML('beforeend','<button class="choice" data-use="'+k+'">'+face(k)+'<span>'+nm(k)+'<br><small>У тебя '+pool[k]+' игр</small></span><small>'+stat+'</small></button>');
 }
}
async function load(local=!online){
 if(running)return;
 let [me,r,opp]=ctx();const id=++epoch;running=true;last=null;
 $('load').disabled=true;$('load').textContent='Проверяю данные…';$('compare').innerHTML='';
 $('out').innerHTML=header(me,r,opp)+'<section>Проверяю источник…</section>';
 const cache=new Map();
 const get=(a,b)=>{
  const key=a+'/'+b;
  if(!cache.has(key))cache.set(key,stats(a,r,b,local).catch(()=>null));
  return cache.get(key)
 };
 let x=me?await get(me,opp):null;
 if(epoch!==id)return;
 const empty='<section><h2>Нет проверенной выборки</h2><p>'+(local?'Этот вариант не сохранён. В версии для ПК доступен запрос OP.GG.':'Нет ответа для этой роли и патча. Проверь подключение и повтори запрос.')+'</p>'+(me?src(me,r,opp):'')+'</section>';
 last=x?[x,local]:null;
 $('out').innerHTML=header(me,r,opp)+(state.swift?guide():'')+(x?quick(x)+report(x,local):me?empty:guide())+second(me,r,opp);
 if(opp){
  await teamView(me,r,opp,local,id,get);if(epoch!==id)return;
  const rival=await get(opp,'');if(epoch!==id)return;
  compare(rival,null);
  if(!rival)$('compare').innerHTML='<p>Статистика контрпиков недоступна.</p>'+src(opp,r,'');
  if(me&&Object.keys(state.blue).some(k=>state.blue[k]&&k!==r)){
    const own=await get(me,'');if(epoch!==id)return;
    if(own)compare(rival,own);
  }
  if(!$('teamrank'))await comparePool(r,opp,local,id,get);
  if(epoch!==id)return;
  const others=Object.entries(roles).filter(([lane])=>lane!==r&&state.red[lane]);
  if(others.length){
   const panel=document.createElement('section');
   panel.innerHTML='<h2>Другие линии противника</h2><p class="muted">Контрпики на каждой позиции отдельно. Выборки от 100 игр. Список исключает занятых чемпионов.</p>';
   $('out').appendChild(panel);
   for(const [lane,title] of others){
    if(epoch!==id)return;
    const k=state.red[lane];let entry;
    try{entry=await stats(k,lane,'',local)}catch{}
    if(epoch!==id)return;
    const picks=shortlist(entry?.counters||[],pool,used(),ids);
    panel.insertAdjacentHTML('beforeend','<div class="sub"><b>'+title+' · '+nm(k)+'</b><p>'+(picks.map(v=>nm(v.key)+' ('+v.rate.toFixed(1)+'% за '+v.n+')').join(' · ')||'Нет подходящей выборки')+'</p></div>');
   }
  }
 if(epoch!==id)return;
 }else if(x&&!state.swift)compare(null,x);
 running=false;$('load').disabled=false;$('load').textContent=online?'Обновить статистику':'Показать данные';
}
function search(){
 const q=norm($('query').value);if(target.side==='item')return gearSearch(q);
 const keys=all.filter(k=>[k,...champs[k].slice(0,2)].some(s=>norm(s).includes(q))).sort((a,b)=>(pool[b]||0)-(pool[a]||0)||nm(a).localeCompare(nm(b),'ru'));
 $('list').innerHTML=(!q&&target.side!=='pool'&&target.side!=='slots'?'<button class="choice" data-key="">Очистить позицию</button>':'')+keys.map(k=>'<button class="choice" data-key="'+k+'" '+(target.side==='pool'?'':target.side==='slots'?(state.slots[1-state.slot][0]===k?'disabled':''):(used().includes(k)&&state[target.side][target.r]!==k?'disabled':''))+'>'+face(k)+nm(k)+'<small>'+champs[k][1]+'</small></button>').join('')+(keys.length?'':'<p>Нет совпадений</p>');
 $('list').scrollTop=0;
}
function openPicker(side,r){target={side,r};$('query').placeholder=side==='item'?'Поиск предмета':'Поиск на русском или английском';$('query').setAttribute('aria-label',side==='item'?'Предмет':'Чемпион');$('heading').textContent=side==='item'?'Предмет соперника':side==='pool'?'Мой пул':'Выбери чемпиона';$('query').value='';search();$('finder').showModal();$('query').focus()}
function edit(k){
 const v=prompt('Сколько игр на '+nm(k)+'? Введи 0, чтобы убрать из пула.',pool[k]||'');
 if(v===null)return;
 if(!/^\d{1,5}$/.test(v)){alert('Допустимо от 0 до 99 999 игр.');return}
 if(Number(v))pool[k]=Number(v);else delete pool[k];
 try{localStorage.setItem(storageKey,JSON.stringify(pool))}catch{alert('Профиль доступен только до закрытия вкладки.')}
 render();$('profile').open=true;
}
document.addEventListener('change',e=>{
 if(!last||!['order','focus'].includes(e.target.id))return;
 byResult=$('order').value==='bound';focusTag=$('focus').value;
 const id=e.target.id;
 $('order').closest('section').outerHTML=report(...last);$(id).focus({preventScroll:true});
});
$('query').oninput=search;
document.onclick=e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const d=b.dataset;
 if(labClick(b)||historyClick(b))return;
 if(d.go==='lab')return labEntry();
 if(b.id==='five')return startExample();
 if(b.id==='close')return $('finder').close();
 if(b.id==='add')return openPicker('pool');
 if(d.edit)return edit(d.edit);
 if(d.pick)return openPicker(d.pick,d.role);
 if('key'in d){
  $('finder').close();
  if(target.side==='pool')return edit(d.key);
  if(target.side==='slots')state.slots[state.slot][0]=d.key;
  else state[target.side][target.r]=d.key;
  render();if(!state.swift&&target.r!==state.role)$('teams').open=true;return;
 }
 if(b.id==='load')return load();
 if(b.id==='reset'){if(!state.swift)example=false;if(state.swift)state.slots=[['','mid'],['','top']];else{state.blue={};state.red={}}}
 else if(d.lane)state.role=d.lane;
 else if(d.slot!==undefined)state.slot=+d.slot;
 else if(d.demo!==undefined){example=false;let x=samples[+d.demo];state.swift=false;state.role=x.role;state.blue={[x.role]:x.champ};state.red={[x.role]:x.enemy};render();return load(true)}
 else if(d.use){state.blue[state.role]=d.use;render();return load(example||!online)}
 else if(['swift','draft'].includes(b.id)){state.swift=b.id==='swift';render();jumpTop();if(!state.swift&&ctx()[0]&&sample(samples,...ctx())){if(example)$('teams').open=true;return load(true)}return}
 else return;
 render()
};
render();load(true);
