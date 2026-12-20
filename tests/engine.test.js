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
