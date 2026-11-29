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
test('external pictures and completed dates are blocked; uploaded photos require final registration confirmation',()=>{
  for(const extra of [{conflicts:['lunch']},{completed:true},{eligible:false}])assert(mealEntryView({...args,status:{...status,...extra}}).disabled);
  const sent={...status,requestId:'r',items:status.items.map((i,n)=>({...i,state:'registered',photoId:'p'+n,hash:'h',comment:''}))};
  assert.equal(mealEntryView({...args,status:sent}).label,'최종 등록하기');assert.equal(transferView({...args,status:sent}).action,'confirm');
  const prepared=transferView({...args,status:sent});
  assert.equal(prepared.title,'최종 등록만\n남았어요');assert.equal(prepared.label,'최종 등록하기');
  const confirming=transferView({...args,status:sent,confirming:true});assert.equal(confirming.action,'complete');assert.equal(confirming.label,'등록 확정하기');
  const completing=transferView({...args,status:sent,confirming:true,busy:true});assert(completing.disabled);assert.equal(completing.label,'등록하고 있어요');
  const done=transferView({...args,status:{...sent,completed:true}});assert.equal(done.action,'close');assert.equal(done.title,'식단 등록 완료');
  const conflict=transferView({...args,status:{...status,conflicts:['lunch']}});assert(conflict.disabled);assert.notEqual(conflict.action,'send');
});
test('unknown results and mismatched account/date are never treated as empty',()=>{
  for(const bad of [{eligible:'false'},{completeUnknown:'true'},{accountId:'b'},{day:'2026-11-28'}])assert.throws(()=>validateStatus({...status,...bad},'a',status.day));
  const pending={...status,requestId:'r',items:status.items.map((i,n)=>({...i,state:'unknown',photoId:'p'+n,hash:'h',comment:''}))};
  assert.equal(transferView({...args,status:pending}).action,'refresh');
});

test('unknown or failed registration lookup never presents a new send action',()=>{
  assert(mealEntryView({...args,status:null}).disabled);
  assert.equal(mealEntryView({...args,status:null,error:true}).label,'등록 여부 다시 확인');
  for(const options of [{checking:true},{error:true},{}]){
    const completed=mealEntryView({...args,status:null,receipt:'completed',...options});assert(completed.disabled);assert.equal(completed.label,'등록 완료');
    assert.notEqual(mealEntryView({...args,status:null,receipt:'registered',...options}).label,'식단 보내기');
  }
  assert.notEqual(transferView({...args,receipt:'registered'}).action,'send');
  assert.notEqual(transferView({...args,receipt:'completed'}).action,'send');
});
test('incomplete meals explain why sending is unavailable',()=>{
  const view=mealEntryView({...args,ready:false});assert(view.disabled);assert.equal(view.label,'세 끼를 채우면 보낼 수 있어요');
});
test('minimal sent receipts survive reload, remain account/date scoped and cannot regress',async()=>{
  const values=new Map();globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const {transferStore:s}=await import('../js/meal-transfer-store.js?receipt-test-1');
  s.saveReceipt('a','2026-11-28','registered');s.saveReceipt('a','2026-11-28',null);assert.equal(s.receipt('a','2026-11-28'),'registered');
  s.saveReceipt('a','2026-11-28','completed');s.saveReceipt('a','2026-11-28','registered');assert.equal(s.receipt('a','2026-11-28'),'completed');
  const {transferStore:reloaded}=await import('../js/meal-transfer-store.js?receipt-test-2');assert.equal(reloaded.receipt('a','2026-11-28'),'completed');assert.equal(reloaded.receipt('b','2026-11-28'),null);assert.equal(reloaded.receipt('a','2026-11-29'),null);
  assert.deepEqual([...values.values()],['completed']);delete globalThis.localStorage;
});
