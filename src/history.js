let replayDemo=null;
function exampleLedger(fromLab){
 const own=sample(samples,'Yone','mid','Leblanc'),enemy=sample(samples,'Leblanc','mid','Yone');
 const main=pathsFor(own,3,items)[fromLab?lab.selected:2].ids;
 const other=pathsFor(enemy,3,items)[fromLab?lab.route:0].ids;
 const boots=pathsFor(own,0,items)[fromLab?lab.boot:1].ids;
 const events=[];
 function track(side,key,x,shoes,core){
  const start=fromLab?(side==='blue'?lab.start:lab.enemyStart)||0:0;
  const stages=[[0,pathsFor(x,-1,items)[start].ids],[480,shoes],[840,[core[0]]],[1320,[core[1]]],[1800,[core[2]]]];
  for(const [t,path] of stages)for(const id of path)events.push([t,side,'mid',key,'buy',id,0]);
 }
 track('blue','Yone',own,boots,main);
 track('red','Leblanc',enemy,pathsFor(enemy,0,items)[fromLab?lab.enemyBoot:0].ids,other);
 return {queue:400,champ:'Yone',role:'mid',won:null,seconds:1920,patch:obs.patch,items:[...boots,...main],
  sides:{blue:{mid:'Yone'},red:{mid:'Leblanc'}},events:events.sort((a,b)=>a[0]-b[0])};
}
let poolQueue=400,histories={},histQueue=400,histIndex=0,histLane='all',useHistory=false,historyError='';
const timeLabel=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
function frequent(queue,role){
 const counts={};
 for(const g of histories[queue]||[])if(role==='all'||g.role===role)counts[g.champ]=(counts[g.champ]||0)+1;
 return counts;
}
function currentPool(){
 if(useHistory)return frequent(state.swift?480:poolQueue===480?400:poolQueue,ctx()[1]);
 return manualPool;
}
function renderHistory(){
 pageMode('history');
 const entries=replayDemo?[replayDemo]:histories[histQueue]||[];
 const games=entries.filter(g=>histLane==='all'||g.role===histLane);
 const game=games[histIndex];
 const showItem=k=>items[k]?item(k):'<span>'+(k?'ID '+k:'Нет ID')+'</span>';
 let h='<section class="historyintro"><div><h1>Моя история</h1><p>Сыгранные матчи и покупки по времени. Каждый режим считается отдельно.</p></div><button class="primary" id="import">Открыть JSON</button><input type="file" id="file" accept=".json,application/json" hidden></section>';
 if(replayDemo)h='<section class="historyintro"><div><h1>После игры · пример</h1><p>Учебный журнал по сборкам OP.GG. Время условное, показаны только покупки старта, обуви и основы.</p></div><button class="primary" id="returnhist">Моя история</button></section>';
 if(historyError&&!replayDemo)h+='<section role="alert" class="over">'+historyError+'</section>';
 if(!replayDemo)h+='<div class="queue">'+Object.entries(queues).map(([id,v])=>'<button data-queue="'+id+'" class="'+(histQueue===+id?'on':'')+'">'+v+' · '+(histories[id]?.length||0)+'</button>').join('')+'</div>';
 if(!entries.length){
  h+='<section><h2>Как загрузить свои матчи</h2><p>1. На ПК запусти Import.cmd из архива. Понадобится Python 3.10+.</p><p>2. Для EUW оставь Europe. Выбери режим, введи свой Riot ID и ключ приложения в консоли. Ключ остаётся в памяти на время запроса к Riot.</p><p>3. Здесь открой файл из папки private. До 12 матчей попадут в пул, у трёх последних запрашивается хронология. Данные останутся в этой вкладке до перезагрузки.</p><p class="muted">Не отправляй ключ и файл истории в чат или на GitHub. Для просмотра примера ключ не нужен.</p><button id="demolog">Показать пример журнала</button></section>';
 }else{
  if(replayDemo)h+='<div class="labgrid"><div><section><h2>Два маршрута</h2>'+['blue','red'].map(s=>{
    const k=game.sides[s].mid,gear=game.events.filter(([t,side])=>t>0&&side===s).map(ev=>ev[5]);
    return '<div class="fighter mt">'+face(k)+'<b>'+nm(k)+'</b></div>'+gear.map(i=>'<div class="exampleitem">'+item(i)+'</div>').join('');
   }).join('')+'<p class="muted">Сценарий не попадает в личные матчи и статистику.</p></section></div>';
  else{
  h+='<div class="labgrid"><div><section><div class="row"><h2>По ролям</h2><select id="filterlane" aria-label="Роль в истории">'+Object.entries({all:'Все',...roles}).map(([k,v])=>'<option value="'+k+'" '+(histLane===k?'selected':'')+'>'+v+'</option>').join('')+'</select></div>';
  for(const [k,n] of Object.entries(frequent(histQueue,histLane)).sort((a,b)=>b[1]-a[1])){
   h+='<div class="fighter">'+face(k)+'<span>'+nm(k)+'</span><small>'+games.filter(g=>g.champ===k&&g.won).length+' побед из '+n+'</small></div>';
  }
  h+='<button class="main" id="applypool">Учесть в выборе пика</button><p class="muted">Пул для выбранной роли берётся из этой очереди. Вручную введённые данные сохранятся.</p></section><section><h2>Матчи · '+games.length+'</h2>';
  h+=games.map((g,i)=>'<button class="choice '+(i===histIndex?'on':'')+'" data-game="'+i+'">'+face(g.champ)+'<span>'+nm(g.champ)+' · '+roles[g.role]+'<br><small>'+g.patch+' · '+timeLabel(g.seconds)+'</small></span><small class="'+(g.won?'good':'over')+'">'+(g.won?'Победа':'Поражение')+'</small></button>').join('')+'</section></div>';
  }
  if(game){
   const foe=game.sides.red[game.role];
   h+='<div>'+header(game.champ,game.role,foe,true)+'<section><h2>'+(replayDemo?'Обувь и основа Ёнэ':'Инвентарь в конце игры')+'</h2><div class="items">'+game.items.map(showItem).join('')+'</div>';
   if(game.patch!==obs.patch)h+='<p class="over">Версия игры '+game.patch+' отличается от каталога '+obs.patch+'. Показаны только названия по ID текущего каталога.</p>';
   h+='<h2 class="mt">Журнал покупок</h2>';
   if(game.events.length){
    h+='<label>До <b id="stamp">'+timeLabel(game.seconds)+'</b><input type="range" id="cut" min="0" max="'+game.seconds+'" value="'+game.seconds+'"></label><select id="whose" aria-label="Участники"><option value="pair">Мой матчап</option><option value="me">Только я</option><option value="all">Обе команды</option></select><div id="events"></div>';
   }else h+='<p>Хронология недоступна для этого матча.</p>';
   h+='</section></div>';
  }else h+='<section>Нет игр на этой позиции.</section>';
  h+='</div>';
 }
 $('workspace').innerHTML=h;
 if($('file'))$('file').onchange=async event=>{
  const f=event.target.files[0];if(!f)return;
  try{
   if(f.size>6000000)throw Error('size');
   const loaded=parseHistory(JSON.parse(await f.text()),champs);
   histQueue=loaded[0].queue;histLane='all';histIndex=0;
   histories[histQueue]=loaded;historyError='';useHistory=false;
  }catch{historyError='Не удалось загрузить историю. Выбери JSON из Import.cmd размером до 6 МБ. Предыдущие данные сохранены.'}
  if(!$('workspace').hidden&&$('history').classList.contains('active'))renderHistory();
 };
 if($('filterlane'))$('filterlane').onchange=e=>{histLane=e.target.value;histIndex=0;renderHistory()};
 if($('cut')){
  function events(){
   const filter=$('whose').value,t=+$('cut').value;
   $('stamp').textContent=timeLabel(t);
   $('events').innerHTML=game.events.filter(([at,s,r])=>at<=t&&(filter==='all'||(r===game.role&&(filter==='pair'||s==='blue')))).reverse().map(([at,s,r,k,type,id,after])=>'<div class="txn"><b>'+timeLabel(at)+'</b><span class="'+(s==='blue'?'good':'over')+'">'+nm(k)+'<br><small>'+({buy:'Покупка',sell:'Продажа',undo:'Отмена',remove:'Списание'})[type]+'</small></span>'+showItem(id)+(after?' → '+showItem(after):'')+'</div>').join('')||'<p>Пока нет событий.</p>';
  }
  $('whose').onchange=events;$('cut').oninput=events;events();
 }
}
function historyClick(b){
 const d=b.dataset;
 if(b.id==='history'||b.id==='returnhist'){replayDemo=null;renderHistory();jumpTop()}
 else if(b.id==='after'||b.id==='demolog'){replayDemo=exampleLedger(b.id==='after');histQueue=400;histIndex=0;histLane='all';renderHistory();jumpTop()}
 else if(b.id==='import')$('file').click();
 else if('queue'in d){histQueue=+d.queue;histLane='all';histIndex=0;renderHistory()}
 else if('game'in d){histIndex=+d.game;renderHistory()}
 else if(b.id==='applypool'){
  useHistory=true;poolQueue=histQueue;example=false;state.swift=histQueue===480;
  if(histLane!=='all'){
   if(state.swift)state.slot=state.slots[1][1]===histLane?1:0;
   if(state.swift)state.slots[state.slot][1]=histLane;
   else state.role=histLane;
  }
  render();jumpTop();
 }else if(b.id==='manual'){useHistory=false;example=false;render()}
 else return false;
 return true;
}
