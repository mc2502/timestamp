import test from 'node:test';
import assert from 'node:assert/strict';
import {recentMealDay, mealEntryView, transferView, validateStatus} from '../js/meal-transfer-model.js';
const status = {accountId:'a',day:'2026-11-29',completed:false,conflicts:[],requestId:null,eligible:true,items:['breakfast','lunch','dinner'].map(meal=>({meal,state:'empty'}))};
const args = {day:status.day,today:status.day,ready:true,photos:[{},{},{}],status};
test('seven calendar days including today, across month/year/leap-day boundaries',()=>{
  for(const [today,oldest,expired] of [['2026-11-29','2026-11-23','2026-11-22'],['2027-01-03','2026-12-28','2026-12-27'],['2028-03-02','2028-02-25','2028-02-24']]){
    assert(recentMealDay(today,today));assert(recentMealDay(oldest,today));assert(!recentMealDay(expired,today));
  }
  for(const day of ['2026-11-30','2026-11-31','not-a-day','2026-02-30'])assert(!recentMealDay(day,'2026-11-29'));
});
test('date limit applies even to stale/programmatic send views and incomplete photographs',()=>{
  for(const ready of [false,true])assert(mealEntryView({...args,ready,day:'2026-11-22'}).disabled);
  const expired=transferView({...args,day:'2026-11-22'});assert(expired.disabled);assert.equal(expired.action,'blocked');
  assert(mealEntryView({...args,ready:false}).disabled);assert(mealEntryView({...args,checking:true}).disabled);
});
test('external pictures and completed dates are blocked; uploaded photos lead only to feedback confirmation',()=>{
  for(const extra of [{conflicts:['lunch']},{completed:true},{eligible:false}])assert(mealEntryView({...args,status:{...status,...extra}}).disabled);
  const sent={...status,requestId:'r',items:status.items.map((i,n)=>({...i,state:'registered',photoId:'p'+n,hash:'h',comment:''}))};
  assert.equal(mealEntryView({...args,status:sent}).label,'전송 결과 보기');assert.equal(transferView({...args,status:sent}).action,'confirm');
  assert.notEqual(transferView({...args,status:{...sent,completed:true}}).action,'send');
  const conflict=transferView({...args,status:{...status,conflicts:['lunch']}});assert(conflict.disabled);assert.notEqual(conflict.action,'send');
});
test('unknown results and mismatched account/date are never treated as empty',()=>{
  for(const bad of [{eligible:'false'},{completeUnknown:'true'},{accountId:'b'},{day:'2026-11-28'}])assert.throws(()=>validateStatus({...status,...bad},'a',status.day));
  const pending={...status,requestId:'r',items:status.items.map((i,n)=>({...i,state:'unknown',photoId:'p'+n,hash:'h',comment:''}))};
  assert.equal(transferView({...args,status:pending}).action,'refresh');
});
