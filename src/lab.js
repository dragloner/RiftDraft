// Times and levels are scenario inputs. Only the item paths come from OP.GG.
const phases=[
 ['00:00','Старт',1,500],['08:00','Обувь',7,1250],['14:00','Первый предмет',10,3300],
 ['22:00','Два предмета',13,6500],['30:00','Три предмета',16,9800]
];
let lab=null;
const icon=i=>'<i class="square" title="'+items[i][0]+'" style="background-image:url('+data.assets[items[i][1]]+');background-position:-'+items[i][2]+'px -'+items[i][3]+'px"></i>';
const strip=path=>'<span class="strip">'+path.map(icon).join('')+'</span>';
const metric=(value,title)=>'<div><strong>'+value+'</strong><small>'+title+'</small></div>';
const slotNames={ad:'силы атаки',ap:'силы умений',armor:'брони',mr:'сопр. магии',hp:'здоровья',speed:'% скор. атаки',pen:'% проб. брони',mpen:'% маг. проб.',flat:'маг. пробивания',lethality:'смертоносности'};
function statsLabel(s){
 return Object.keys(slotNames).filter(k=>s[k]).map(k=>'+'+s[k]+(slotNames[k][0]==='%'?'':' ')+slotNames[k]).join(' · ')||'Без постоянных бонусов в модели';
}
function pageMode(tab){
 const prep=['draft','swift'].includes(tab);
 $('workspace').hidden=prep;$('pregame').hidden=!prep;
 if(!prep)$('context').textContent=tab==='lab'?'Учебный сценарий · Без подключения к игре':'Локальный профиль · Завершённые матчи';
 for(const b of document.querySelectorAll('nav button')){
  b.classList.toggle('active',b.id===tab);b.setAttribute('aria-pressed',String(b.id===tab));
 }
 if(prep)$('workspace').replaceChildren();
}
function jumpTop(){window.scrollTo(0,0)}
function labEntry(demo=false){
 const [me,r,opp]=demo?['Yone','mid','Leblanc']:ctx();
 const current=last?.[0];
 const x=current&&current.champ===me&&current.role===r&&current.enemy===opp?current:sample(samples,me,r,opp);
 pageMode('lab');jumpTop();focusTag='';
 if(!x||!me||!opp){
  $('workspace').innerHTML='<section><h2>Нужны два пика на одной линии</h2><p>Выбери обоих в драфте и загрузи статистику пары. В Swiftplay соперник до очереди неизвестен.</p><button class="primary" data-example="lab">Пример · Ёнэ против Ле Блан</button></section>';return;
 }
 const rev=fetched.get([opp,r,me].join('/'))||sample(samples,opp,r,me);
 lab={me,r,opp,x,rev,foe:opp,foeLane:r,team:demo?{[r]:opp}:{...state.red},step:1,boot:0,enemyBoot:0,route:0,manual:null,selected:0,inMagic:champs[opp][5].includes('Mage'),outMagic:champs[me][5].includes('Mage'),archived:x!==current||last[1]};
 changeStep(1);
}
function changeStep(n){
 lab.step=n;lab.selected=n===1?lab.boot:n===0?(lab.start||0):0;lab.route=n===1?lab.enemyBoot:n===0?(lab.enemyStart||0):0;lab.manual=null;lab.budget=phases[n][3];lab.level=phases[n][2];drawLab();
}
function enemyPaths(){
 const {rev,step}=lab;
 if(!rev)return [];
 const paths=pathsFor(rev,step-1,items);
 const boot=step>=2?pathsFor(rev,0,items)[lab.enemyBoot]?.ids||[]:[];
 return paths.map(r=>({...r,ids:[...boot,...r.ids]}));
}
function drawLab(){
 const {me,opp,foe:opponent,r,x,step,budget,level}=lab;
 const [clock,title]=phases[step];
 const variants=pathsFor(x,step-1,items);
 const enemy=enemyPaths();
 const boots=step>=2?pathsFor(x,0,items)[lab.boot]?.ids||[]:[];
 if(lab.route>=enemy.length)lab.route=0;
 const gear=lab.manual??enemy[lab.route]?.ids??[];
 const foe=equipment(gear,items),target=model(champs[opponent][7],level,foe);
 const paths=variants.map(v=>{
  const eq=equipment(v.ids,items),unit=model(champs[me][7],level,equipment([...boots,...v.ids],items));
  return {...v,eq,unit,hit:simulate(unit,target,lab.outMagic),taken:simulate(target,unit,lab.inMagic)};
 });
 const active=paths[lab.selected];
 const toggle=(field,text)=>'<div class="type"><small>'+text+'</small><div>'+['Физ.','Маг.'].map((t,i)=>'<button data-dmg="'+field+'" data-value="'+i+'" class="'+(+lab[field]===i?'on':'')+'">'+t+'</button>').join('')+'</div></div>';
 let h='<section class="scenario" style="background-image:linear-gradient(90deg,#0e1726 20%,#0e1726ad 62%,#0e172615),url('+(assets[me+'_0.jpg']||'')+')">'+
 '<div><small>Разбор матча · '+roles[r]+' · Патч '+obs.patch+'</small><h1>'+nm(me)+' против '+nm(opp)+'</h1><p>Время и уровни условные. Варианты сборок из OP.GG.</p></div><strong>'+clock+'</strong></section>';
 h+='<section class="track">'+phases.map(([time,name],i)=>'<button data-step="'+i+'" class="'+(i===step?'selected':i<step?'past':'')+'"><b>'+time+'</b><small>'+name+'</small></button>').join('')+'</section>';
 h+='<div class="labgrid"><div><section class="opp"><div class="fighter">'+face(opponent)+'<div><small>'+(opponent===opp?'Соперник на линии':'Цель · '+roles[lab.foeLane])+'</small><h2>'+nm(opponent)+'</h2></div></div>';
 if(Object.values(lab.team).filter(Boolean).length>1)h+='<select id="targetchamp" aria-label="Цель сравнения">'+Object.entries(lab.team).filter(([,k])=>k).map(([lane,k])=>'<option value="'+lane+'" '+(k===opponent?'selected':'')+'>'+roles[lane]+' · '+nm(k)+'</option>').join('')+'</select>';
 if(!lab.rev&&online)h+='<button class="primary" id="reverse">Загрузить сборку OP.GG</button>';
 if(lab.failed)h+='<p class="over">Нет ответа для этой пары и патча. Набор можно указать вручную.</p>';
 if(enemy.length>1)h+='<select id="foepath" aria-label="Сборка противника">'+(lab.manual?'<option value="-1">Свой набор</option>':'')+enemy.map((v,i)=>'<option value="'+i+'" '+(!lab.manual&&lab.route===i?'selected':'')+'>'+(i+1)+' · '+items[step===0?v.ids[0]:v.ids.at(-1)][0]+'</option>').join('')+'</select>';
 h+='<div class="foelist">'+gear.map((id,i)=>'<button data-remove="'+i+'" title="Убрать '+items[id][0]+'">'+icon(id)+'<span>'+items[id][0]+'</span><small>×</small></button>').join('')+'</div>';
 h+='<small>'+(lab.manual?'Предметы заданы вручную':enemy.length?'OP.GG · '+(lab.rev.enemy?'пара':'роль')+' · '+num(enemy[lab.route].n)+' игр'+(step>=2?' в основе, обувь отдельно':''):'Нет встречной выборки. В расчёте только базовые характеристики.')+'</small>';
 h+='<div class="tools"><button id="modify" '+(gear.length>=6?'disabled':'')+'>+ Предмет</button><button id="restore">Сбросить</button></div>';
 h+='<div class="explain">'+statsLabel(foe)+'</div></section>';
 h+='<section class="settings"><h3>Условия сравнения</h3><div class="range"><label>Бюджет, золото<input id="budget" type="number" min="0" max="30000" value="'+budget+'"></label><label>Уровень обоих<input id="level" type="number" min="1" max="18" value="'+level+'"></label></div>'+toggle('inMagic','Урон по тебе')+toggle('outMagic','Твой урон')+'</section></div>';
 h+='<div><section class="routes"><div class="stats"><h2>'+title+' · '+nm(me)+'</h2><span class="gold">'+num(budget)+' золота</span></div><p class="muted">Бюджет '+(step===0?'на старт':step===1?'только на обувь':'только на основу. В расчёте урона '+(boots.length?'учтена обувь «'+items[boots[0]][0]+'»':'нет обуви'))+'. '+(lab.archived?'Снимок 21.12.2026':'Запрос OP.GG')+'.</p>';
 h+=paths.map((v,i)=>'<button class="path '+(i===lab.selected?'chosen':'')+'" data-variant="'+i+'" aria-pressed="'+(i===lab.selected)+'">'+strip(v.ids)+'<span class="pathname"><b>'+items[step===0?v.ids[0]:v.ids.at(-1)][0]+'</b><small>'+statsLabel(v.eq)+'</small></span><span class="price">'+num(v.eq.cost)+'<small class="'+(v.eq.cost>budget?'over':'good')+'">'+(v.eq.cost>budget?'Не хватает '+num(v.eq.cost-budget):'Остаток '+num(budget-v.eq.cost))+'</small></span></button>').join('');
 if(!active)h+='<p>Нет подходящей строки от 30 игр. Выбери другой этап.</p>';
 if(active){
  const v=active,ref=paths[0];
  const delta=(a,b)=>a===b?'без изменений':(a>b?'+':'−')+Math.abs(a-b);
  h+='<div class="calcs"><div class="stats"><h3>Что меняет выбор</h3><small>'+(v.partial?'Начало сборки':'Вариант')+' из '+num(v.n)+' игр</small></div>';
  if(v.eq.cost>budget)h+='<p class="over">Вне бюджета. Сравнение показано для полной стоимости.</p>';
  h+='<div class="metrics">'+metric(v.taken.damage,'Получишь из 1 000')+metric(v.hit.damage,'Нанесёшь из 1 000')+metric(num(v.taken.ehp),'Эфф. здоровье')+'</div>';
  const hints=[];
  if(v.eq.mr&&lab.inMagic)hints.push('Сопротивление магии снижает входящий магический урон.');
  if(v.eq.armor&&!lab.inMagic)hints.push('Броня снижает входящий физический урон.');
  if(v.eq.pen&&!lab.outMagic)hints.push('Пробивание действует на '+v.eq.pen+'% брони цели'+(foe.armor?', включая бонус от предметов.':'.'));
  if(v.eq.armor&&lab.inMagic)hints.push('Броня не снижает выбранный магический урон.');
  if(!hints.length&&v.eq.speed)hints.push('Скорость атаки влияет на частоту ударов. В модели сравнивается один удар.');
  if(hints.length)h+='<p class="insight">'+hints.join(' ')+'</p>';
  if(!lab.outMagic){
   const single=u=>Math.round(u.unit.ad*100/(100+Math.max(0,target.armor*(1-u.eq.pen/100)-u.eq.lethality)));
   h+='<p class="muted">Удар в 100% силы атаки с учётом брони · '+single(v)+(lab.selected&&single(ref)!==single(v)?' вместо '+single(ref):'')+'. Без крита и эффектов.</p>';
  }
  if(lab.selected&&(v.taken.damage!==ref.taken.damage||v.hit.damage!==ref.hit.damage))h+='<p class="delta">Удар в 1 000 по сравнению с первым вариантом · входящий '+delta(v.taken.damage,ref.taken.damage)+', исходящий '+delta(v.hit.damage,ref.hit.damage)+'.</p>';
  else if(!lab.selected&&paths.length>1)h+='<p class="muted">Выбери другую строку для сравнения с первой.</p>';
  h+='<p class="muted">'+(lab.inMagic?'Твоё сопротивление магии':'Твоя броня')+' после пробивания ≈ '+v.taken.resistance+'. '+(lab.outMagic?'Сопротивление магии':'Броня')+' цели ≈ '+v.hit.resistance+'.</p></div>';
 }
 if(step===4&&me==='Yone'&&opponent==='Leblanc'&&opp==='Leblanc'&&r==='mid'&&!lab.manual&&lab.archived&&lab.rev===sample(samples,'Leblanc','mid','Yone'))h+='<button class="primary" id="after">После игры · пример журнала покупок →</button>';
 h+='</section><details class="method"><summary>Как читать расчёт и проверить источники</summary><p>Это две отдельные проверки одинакового удара в 1 000 единиц. Выбери тип каждого удара. Учитываются уровень, здоровье, броня, сопротивление и базовые показатели пробивания. Входящий урон меньше — лучше, исходящий больше — лучше.</p><p>Сила атаки, сила умений и скорость показаны отдельно. Они не меняют фиксированный удар. На этапах основы учитывается выбранная на 8-й минуте обувь обоих чемпионов. Стартовые предметы не переносятся. Для сравнения отдельно показан физический удар в размере силы атаки. Модель не воспроизводит комбо, критические удары, эффекты предметов, щиты, пассивки, руны и баффы. Сопротивление после пробивания ограничено снизу нулём.</p><p>Золото — лимит для сравниваемой категории. Общие начала нескольких сборок показаны один раз с выборкой самой частой полной строки. Время и последовательность между этапами иллюстративны. Ручные предметы сбрасываются при смене этапа.</p>'+src(me,r,opp)+'</details></div></div>';
 $('workspace').innerHTML=h;
 if($('targetchamp'))$('targetchamp').onchange=e=>{
  const lane=e.target.value,k=lab.team[lane],vs=lane===lab.r?lab.me:'';
  Object.assign(lab,{foe:k,foeLane:lane,rev:fetched.get([k,lane,vs].join('/'))||sample(samples,k,lane,vs),route:0,enemyBoot:0,enemyStart:0,manual:null,failed:false,inMagic:champs[k][5].includes('Mage')});
  drawLab()
 };
 if($('reverse'))$('reverse').onclick=async e=>{
  const current=lab, k=lab.foe,lane=lab.foeLane;
  e.target.disabled=true;e.target.textContent='Загрузка…';
  let result;
  try{result=await stats(k,lane,lane===lab.r?lab.me:'',false)}catch{}
  if(current!==lab||k!==lab.foe||!$('lab').classList.contains('active'))return;
  lab.rev=result;lab.failed=!result;drawLab()
 };
 if($('foepath'))$('foepath').onchange=e=>{if(+e.target.value<0)return;lab.route=+e.target.value;if(lab.step===1)lab.enemyBoot=lab.route;if(lab.step===0)lab.enemyStart=lab.route;lab.manual=null;drawLab()};
 for(const [id,min,max] of [['level',1,18],['budget',0,30000]]){
  $(id).onchange=e=>{const n=e.target.valueAsNumber;if(isInt(n,min,max))lab[id]=n;drawLab()};
  $(id).onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
 }
 lab.gear=gear;
}
function labClick(b){
 const d=b.dataset;
 if(b.id==='lab'||d.example==='lab'){labEntry(d.example==='lab');return true}
 if(!lab)return false;
 if('step'in d)changeStep(+d.step);
 else if('variant'in d){lab.selected=+d.variant;if(lab.step===1)lab.boot=lab.selected;if(lab.step===0)lab.start=lab.selected;drawLab()}
 else if(d.dmg){lab[d.dmg]=!!+d.value;drawLab()}
 else if(b.id==='restore'){lab.manual=null;lab.route=0;lab.enemyBoot=0;lab.enemyStart=0;drawLab()}
 else if('remove'in d){lab.manual=lab.gear.filter((_,i)=>i!==+d.remove);drawLab()}
 else if(b.id==='modify'){openPicker('item')}
 else if(d.gear){$('finder').close();lab.manual=[...lab.gear,+d.gear];drawLab()}
 else return false;
 return true;
}
function gearSearch(q){
 const keys=Object.keys(items).filter(i=>items[i][5].shop&&items[i][5].cost>0&&Number(i)<10000&&norm(items[i][0]).includes(q)).sort((a,b)=>items[a][0].localeCompare(items[b][0],'ru'));
 $('list').innerHTML=keys.map(i=>'<button class="choice" data-gear="'+i+'">'+icon(i)+items[i][0]+'<small>'+num(items[i][5].cost)+'</small></button>').join('')||'<p>Нет совпадений</p>';
 $('list').scrollTop=0;
}
