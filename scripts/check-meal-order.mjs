import test from 'node:test';
import assert from 'node:assert/strict';
import {mealOrderIssue, mealBatchIssue} from '../js/meal-order.js';
import {transferView} from '../js/meal-transfer-model.js';
const day = '2026-11-28';
const photo = (meal, clock, extra = {}) => ({id:meal, day, meal, takenAt:Date.parse(`${day}T${clock}+09:00`), ...extra});
const ordered = [photo('breakfast','08:00:00'),photo('lunch','12:00:00'),photo('dinner','18:00:00')];

test('each meal respects both earlier and later meals, including missing middle meals', () => {
  for (const [meal,clock,peer] of [['breakfast','13:00:00','lunch'],['breakfast','19:00:00','dinner'],['lunch','07:00:00','breakfast'],['lunch','19:00:00','dinner'],['dinner','07:00:00','breakfast'],['dinner','11:00:00','lunch']]) {
    assert(mealOrderIssue(photo(meal,clock),ordered.filter(p=>p.meal===peer)),`${meal} vs ${peer}`);
  }
  assert.equal(mealBatchIssue(ordered),null);
  for (const p of ordered) assert.equal(mealOrderIssue(p,[...ordered].reverse()),null);
});
test('equal displayed minutes are allowed; snacks, other days and replaced photos are independent', () => {
  assert.equal(mealOrderIssue(photo('breakfast','12:00:59'),[photo('lunch','12:00:01')]),null);
  assert.equal(mealOrderIssue(photo('breakfast','19:00:00'),[photo('lunch','12:00:00',{day:'2026-11-27'})]),null);
  assert.equal(mealOrderIssue(photo('snack','22:00:00'),ordered),null);
  assert.equal(mealOrderIssue(photo(null,'22:00:00'),ordered),null);
  assert.equal(mealOrderIssue(photo('breakfast','19:00:00'),[photo('snack','12:00:00')]),null);
  assert.equal(mealOrderIssue(photo('breakfast','19:00:00',{id:'new'}),[photo('lunch','12:00:00',{id:'old'})],['old']),null);
});
test('previously saved inverted meals cannot enter a new PS.Fit upload', () => {
  const photos = [photo('breakfast','13:00:00'),ordered[1],ordered[2]];
  const status = {accountId:'test',day,completed:false,conflicts:[],items:ordered.map(p=>({meal:p.meal,state:'empty'}))};
  const view=transferView({day,today:'2026-11-29',photos,status});
  assert(view.disabled);assert.equal(view.action,'blocked');assert.match(view.message,/아침 시간이 점심보다 늦어요/);
  assert.equal(transferView({day,today:'2026-11-29',photos:ordered,status}).action,'send');
});
