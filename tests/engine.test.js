const test=require('node:test'),assert=require('node:assert/strict');
const {norm,shortlist,eligible,sample,conservative}=require('../src/engine.js');
const samples=require('../src/samples.json');
test('RU/EN search',()=>{assert.equal(norm('Ёнэ'),'енэ');assert.equal(norm("Kai’Sa"),'kaisa')});
test('familiarity, sample and locked picks',()=>{
const result=shortlist([[1,100,11],[2,900,450],[3,900,20],[4,90,10]],{B:10},['C'],{1:'A',2:'B',3:'C',4:'D'});
assert.deepEqual(result.map(x=>x.key),['B','A']);
assert.equal(result[0].rate,50)
});
test('missing matchup has no substitute',()=>assert.equal(sample(samples,'Yone','top','Leblanc'),undefined));
test('exclude unknown IDs and tiny samples',()=>assert.deepEqual(eligible([{ids:[7],n:29,w:24},{ids:[8],n:99,w:70}],{7:1},{},'core'),[]));
test('penalize uncertain percentages',()=>assert.ok(conservative({n:30,w:18})<conservative({n:1000,w:540})));
const {pathsFor,equipment,model,simulate,teamPairs,parseHistory}=require('../src/engine.js');
const fs=require('node:fs');
const {champs,items,runes}=JSON.parse(fs.readFileSync('dist/RiftDraft.html','utf8').split('const data=')[1].split(';\n')[0]);
const match=sample(samples,'Yone','mid','Leblanc');
const index=Object.fromEntries(Object.entries(champs).map(([k,v])=>[v[6],k]));
test('known path prefixes, no combining samples',()=>{
 assert.deepEqual([-1,0,1,2,3].map(stage=>pathsFor(match,stage,items).length),[4,2,2,2,4]);
 assert.deepEqual(pathsFor(match,2,items)[0].ids,[6673,3031]);
 assert.equal(pathsFor(match,2,items)[0].n,519);
 assert.equal(equipment([6673,3031,3091],items).cost,9300);
});
test('growth and penetration',()=>{
 const empty=equipment([],items);
 const y=model(champs.Yone[7],1,empty);
 assert.equal(y.mr,32);
 assert.equal(model(champs.Yone[7],18,empty).hp,620+17*105);
 assert.equal(equipment([3020,4645],items).flat,27);
 assert.equal(equipment([3036],items).pen,35);
 assert.equal(simulate({...empty,flat:200},y,true).damage,1000);
});
test('purchase changes only appropriate channels',()=>{
 const at=(hero,list)=>model(champs[hero][7],16,equipment(list,items));
 const enemy=at('Leblanc',[3020,6655,4645,3157]), light=at('Leblanc',[3020,6655,4645,3089]);
 const armor=at('Yone',[3111,6673,3031,6333]), mr=at('Yone',[3111,6673,3031,3091]), pen=at('Yone',[3111,6673,3031,3036]);
 assert.ok(simulate(enemy,mr,true).damage<simulate(enemy,armor,true).damage);
 assert.ok(simulate(enemy,mr,false).damage>simulate(enemy,armor,false).damage);
 assert.equal(simulate(pen,enemy,false).damage,537);
 assert.equal(simulate(pen,light,false).damage,650);
});
test('candidate with 4 real pairs and no invented global odds',()=>{
 const r=teamPairs('Yone','mid',{top:'Malphite',jungle:'Taliyah',adc:'Xayah',support:'Thresh'},{mid:'Leblanc'},match,sample(samples,'Yone','mid',''),index,champs);
 assert.equal(r.rows.length,4);assert.equal(r.vs.n,1049);
 assert.ok(!('probability' in r));
});
const demo={format:'RiftDraft/1',queue:400,games:[{champ:'Yone',role:'mid',patch:'16.24',queue:400,won:true,
 seconds:1800,line:[['blue','mid','Yone']],events:[[480,'blue','mid','Yone','buy',3111,0]],items:[3111]}]};
test('accept strictly scoped history and reject script text, mismatched queues, sides and event time',()=>{
 assert.equal(parseHistory(demo,champs)[0].events[0][0],480);
 for(const bad of [{champ:'<script>'},{role:'toString'},{queue:480},{items:['<img>']},{patch:'<svg>'},
  {line:[['red','mid','Yone']]},{events:[[1809,'blue','mid','Yone','buy',3111,0]]},{events:[['0','blue','mid','Yone','buy',3111,0]]}]){
  assert.throws(()=>parseHistory({...demo,games:[{...demo.games[0],...bad}]},champs));
 }
});
test('all saved sets have known champion, item and rune references',()=>{
 for (const x of samples){
  assert.ok(champs[x.champ]&&(!x.enemy||champs[x.enemy]));
  for(const r of [...x.start,...x.boots,...x.core])assert.ok(r.ids.every(i=>items[i]));
  assert.ok(x.runes.every(r=>r.ids.slice(0,6).every(i=>runes[i])));
  assert.equal(x.patch,'16.24');
 }
});
