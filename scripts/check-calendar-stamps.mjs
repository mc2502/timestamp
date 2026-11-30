import test from 'node:test';
import assert from 'node:assert/strict';
import { assignCompletionStamps, calendarStamp, COMPLETION_STAMPS } from '../js/calendar-stamps.js';

const days = Array.from({length:120}, (_, i) => new Date(Date.UTC(2026, 0, 1 + i * 3)).toISOString().slice(0, 10));

test('완료 날짜가 듬성듬성 있어도 네 도장과 두 표정이 고르게 나온다', () => {
  for (let n = 1; n <= days.length; n++) {
    const chosen = assignCompletionStamps(days.slice(0, n));
    const counts = COMPLETION_STAMPS.map((_, i) => Object.values(chosen).filter(v => v === i).length);
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `${n} completed days: ${counts}`);
    if (n % 4 === 0) assert.ok(counts.every(v => v === n / 4));
  }
});

test('다시 열기·예전 날짜 추가·삭제·다시 완료해도 이미 받은 표정은 유지한다', () => {
  const original = assignCompletionStamps(days.slice(20, 40));
  const reloaded = assignCompletionStamps(days.slice(20, 40).reverse(), JSON.parse(JSON.stringify(original)));
  assert.deepEqual(reloaded, original);
  const withEarlier = assignCompletionStamps(days.slice(0, 40), reloaded);
  for (const key of Object.keys(original)) assert.equal(withEarlier[key], original[key]);
  const removed = assignCompletionStamps(days.slice(0, 39), withEarlier);
  const restored = assignCompletionStamps(days.slice(0, 40), removed);
  assert.deepEqual(restored, withEarlier);
  for (const key of days.slice(0,40)) {
    const mark=calendarStamp(key,true,restored);
    assert.match(mark.src,new RegExp(`${mark.who}-complete-${mark.face}-v${mark.who === 'odung' ? 4 : 2}\\.png$`));
  }
});

test('저장값이 없거나 손상돼도 복구하고 미완성 표정은 날짜별로 유지한다', () => {
  const valid=assignCompletionStamps(days.slice(0,4));
  for (const old of [null,[],true,{}, {'2026-02-31':0,[days[0]]:50}]) {
    assert.deepEqual(assignCompletionStamps(days.slice(0,4),old),valid);
  }
  assert.deepEqual(assignCompletionStamps([...days.slice(0,4),days[0],'bad-date']),valid);
  const first=calendarStamp(days[0],false,valid);
  assert.deepEqual(calendarStamp(days[0],false,{}),first);
  assert.equal(first.face,'incomplete');
  assert.match(first.src,new RegExp(`-incomplete-v${first.who === 'odung' ? 3 : 1}\\.png$`));
});
