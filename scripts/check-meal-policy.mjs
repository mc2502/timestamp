import test from 'node:test';
import assert from 'node:assert/strict';
import {recentMealDay, sendDeadline, daySendMark, mealEntryView, transferView, validateStatus} from '../js/meal-transfer-model.js';
const status = {accountId:'a',day:'2026-11-29',completed:false,conflicts:[],requestId:null,eligible:true,items:['breakfast','lunch','dinner'].map(meal=>({meal,state:'empty'}))};
const args = {day:status.day,today:status.day,ready:true,photos:[{},{},{}],status};
test('fourteen calendar days including today, across month/year/leap-day boundaries',()=>{
  for(const [today,oldest,expired] of [['2026-11-29','2026-11-16','2026-11-15'],['2027-01-03','2026-12-21','2026-12-20'],['2028-03-02','2028-02-18','2028-02-17']]){
    assert(recentMealDay(today,today));assert(recentMealDay(oldest,today));assert(!recentMealDay(expired,today));
  }
  for(const day of ['2026-11-30','2026-11-31','not-a-day','2026-02-30'])assert(!recentMealDay(day,'2026-11-29'));
});
test('date limit applies even to stale/programmatic send views and incomplete photographs',()=>{
  for(const ready of [false,true])assert(mealEntryView({...args,ready,day:'2026-11-15'}).disabled);
  const expired=transferView({...args,day:'2026-11-15'});assert(expired.disabled);assert.equal(expired.action,'blocked');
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

test('up to two snacks join the three main meals in stable time order; frozen jobs keep their exact list',async()=>{
 const {selectMeals}=await import('../js/meal-transfer-model.js');
 const main=['breakfast','lunch','dinner'].map((meal,i)=>({meal,id:'p'+i,day:status.day,takenAt:i}));
 const snacks=[{meal:'snack',id:'s2',day:status.day,takenAt:5},{meal:'snack',id:'s1',day:status.day,takenAt:4}];
 const all=selectMeals([...main,...snacks,{...snacks[0],id:'other-day',day:'2026-11-28'}],status.day);
 assert.deepEqual(all.map(p=>p.id),['p0','p1','p2','s1','s2']);
 assert.equal(selectMeals([...main.slice(0,2),...snacks],status.day)[2],null);
 const items=all.map(p=>({meal:p.meal,photoId:p.id}));
 const next=selectMeals([...main,...snacks.slice(0,1),{...snacks[0],id:'new-snack'}],status.day,items);
 assert.deepEqual(next.map(p=>p?.id),['p0','p1','p2',undefined,'s2']);
 assert.deepEqual(selectMeals([...main,...snacks],status.day,items.slice(0,3)).map(p=>p.id),['p0','p1','p2']);
 // A third snack stays on the device: only the first two by time are sent.
 const third={meal:'snack',id:'s0',day:status.day,takenAt:9};
 assert.deepEqual(selectMeals([...main,third,...snacks],status.day).map(p=>p.id),['p0','p1','p2','s1','s2']);
});
test('variable snack status, dynamic confirmation count and missing frozen snack are handled safely',()=>{
 const items=['breakfast','lunch','dinner','snack','snack'].map((meal,i)=>({meal,state:'registered',photoId:'p'+i,hash:'h',comment:''}));
 const full={...status,requestId:'r',items};assert.equal(validateStatus(full,'a',status.day),full);
 assert.match(transferView({...args,status:full}).message,/5장/);
 const partial={...full,items:items.map((p,i)=>({...p,state:i===4?'failed':p.state}))};
 assert.equal(transferView({...args,photos:[{},{},{},{},{}],status:partial,pending:{requestId:'r'}}).label,'남은 사진 1장 보내기');
 const missing=transferView({...args,photos:[{},{},{},{},null],status:partial,pending:{requestId:'r'}});assert(missing.disabled);assert.match(missing.message,/간식 2/);
 for(const corrupt of [[...items.slice(0,4),items[3]],[...items,{meal:'snack',state:'empty'}],items.slice(0,2)])assert.throws(()=>validateStatus({...full,items:corrupt},'a',status.day));
 assert.match(transferView({...args,status:{...status,conflicts:['snack']}}).message,/간식/);
});

test('past days show how long is left, and an expired day says whether it was finished',()=>{
  const today='2026-11-29',at=(day,extra={})=>mealEntryView({day,today,ready:true,status:null,...extra}).label;
  for(const [day,left] of [['2026-11-29',''],['2026-11-28','12일 남음'],['2026-11-17','1일 남음'],['2026-11-16','오늘까지'],['2026-11-15',''],['2026-11-30','']])assert.equal(sendDeadline(day,today),left);
  assert.equal(at('2026-11-15'),'14일이 지나 보낼 수 없어요');assert.equal(at('2026-11-15',{receipt:'completed'}),'등록 완료');
  assert.equal(at('2026-11-15',{receipt:'registered'}),'최종 등록 없이 14일이 지났어요');assert.equal(at('2026-11-15',{open:true}),'최종 등록 없이 14일이 지났어요');
  assert.equal(at('2026-11-20',{receipt:'completed',ready:false}),'등록 완료','사진을 지웠어도 완료는 완료다');
  assert.equal(at('2026-11-28',{known:true}),'식단 보내기');assert.equal(at('2026-11-28',{known:true,receipt:'editing'}),'식단 이어 보내기');
});
test('calendar marks never claim an unchecked day, and never offer an expired, blocked or finished one',()=>{
  const m=v=>daySendMark({day:'2026-11-28',today:'2026-11-29',receipt:null,checked:true,ready:true,...v});
  assert.equal(m({}),'send');assert.equal(m({checked:false}),null);assert.equal(m({ready:false}),null);assert.equal(m({receipt:'blocked'}),null);
  assert.equal(m({day:'2026-11-15'}),null);assert.equal(m({day:'2026-10-01',receipt:'completed',checked:false}),'done');
});
test('day lists from the relay must be real dates',()=>{
  validateStatus({...status,completedDays:Array(1000).fill('2026-11-01')},'a',status.day);
  assert(validateStatus({...status,completedDays:['2026-11-01'],openDays:[]},'a',status.day));
  for(const bad of [['2026-02-30'],[1],'2026-11-01',null])assert.throws(()=>validateStatus({...status,completedDays:bad},'a',status.day));
});
