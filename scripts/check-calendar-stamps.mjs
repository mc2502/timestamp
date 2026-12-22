import test from 'node:test';
import assert from 'node:assert/strict';
import { assignCompletionStamps, calendarStamp, COMPLETION_STAMPS, isBirthday, festivalOf, canSelectCalendarDay } from '../js/calendar-stamps.js';

import { CHARACTER_IDS, DEFAULT_CHARACTERS, characterOf } from '../js/characters.js';

const days = Array.from({length:120}, (_, i) => new Date(Date.UTC(2026, 0, 1 + i * 3)).toISOString().slice(0, 10));

test('완료 날짜가 듬성듬성 있어도 네 도장과 두 표정이 고르게 나온다', () => {
  for (let n = 1; n <= days.length; n++) {
    const chosen = assignCompletionStamps(days.slice(0, n));
    const counts = COMPLETION_STAMPS.flatMap((stamp, i) => DEFAULT_CHARACTERS.includes(stamp.who) ? [Object.values(chosen).filter(v => v === i).length] : []);
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `${n} completed days: ${counts}`);
    if (n % counts.length === 0) assert.ok(counts.every(v => v === n / counts.length));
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
    assert.equal(mark.src,characterOf(mark.who).calendar[mark.face]);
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
  assert.equal(first.src,characterOf(first.who).calendar.miss);
});

test('미래 날짜는 생일과 크리스마스 이브 · 당일만 열리고 매년 같다', () => {
  for (const year of [2026,2027,2028]) {
    const today = `${year}-12-01`;
    assert.ok(isBirthday(`${year}-12-11`));
    assert.ok(canSelectCalendarDay(`${year}-12-11`, today));
    assert.equal(festivalOf(`${year}-12-11`), 'birthday');
    assert.equal(festivalOf(`${year}-12-24`), 'eve');
    assert.ok(canSelectCalendarDay(`${year}-12-24`, today));
    assert.equal(festivalOf(`${year}-12-25`), 'christmas');
    assert.ok(canSelectCalendarDay(`${year}-12-25`, today));
    assert.ok(canSelectCalendarDay(`${year}-11-30`, today));
    assert.ok(canSelectCalendarDay(today, today));
    for (const date of [`${year}-12-10`, `${year}-12-12`, `${year}-12-23`, `${year}-12-26`, `${year+1}-01-01`, '2026-02-31', '12-11']) {
      assert.equal(canSelectCalendarDay(date, today), false);
      assert.equal(isBirthday(date), false);
      assert.equal(festivalOf(date), null);
    }
  }
});

test('생일 도장도 저장된 캐릭터와 완료 여부를 유지하며 다른 날짜에는 적용하지 않는다', () => {
  const key = '2026-12-11';
  for (let i=0;i<COMPLETION_STAMPS.length;i++) {
    const stamp=calendarStamp(key,true,{[key]:i},undefined,CHARACTER_IDS);
    assert.equal(stamp.who,COMPLETION_STAMPS[i].who);
    assert.equal(stamp.festival,'birthday');
    assert.match(stamp.src,new RegExp(`/birthday/${stamp.who}-stamp-v1.png$`));
    assert.equal(calendarStamp('2026-12-10',true,{'2026-12-10':i},undefined,CHARACTER_IDS),COMPLETION_STAMPS[i]);
  }
  const missed=calendarStamp(key,false,{});
  assert.equal(missed.face,'incomplete');
  assert.equal(missed.festival,'birthday');
  assert.deepEqual(calendarStamp(key,false,{}),missed);
  assert.equal(calendarStamp('2026-12-12',false,{}).festival,undefined);
  assert.deepEqual(assignCompletionStamps([],{}),{});
});

test('새로 열 때 생일 도장만 선택한 친구로 바뀌며 저장된 일반 도장은 그대로다', () => {
  const saved={'2026-12-10':0,'2026-12-11':0};
  for(const who of CHARACTER_IDS) {
    assert.equal(calendarStamp('2026-12-11',true,saved,who).who,who);
    assert.equal(calendarStamp('2026-12-11',false,saved,who).who,who);
    assert.equal(calendarStamp('2026-12-10',true,saved,who).who,'odung');
  }
  assert.deepEqual(saved,{'2026-12-10':0,'2026-12-11':0});
});

test('크리스마스 도장은 지금 친구의 산타이고 저장값과 다른 날은 그대로다', () => {
  const saved={'2026-12-24':0,'2026-12-25':0};
  for(const who of CHARACTER_IDS) for(const full of [true,false]) {
    const stamp=calendarStamp('2026-12-25',full,saved,who);
    assert.equal(stamp.who,who);
    assert.equal(stamp.festival,'christmas');
    assert.match(stamp.src,new RegExp(`/christmas/${who}-stamp-v1.png$`));
  }
  assert.equal(calendarStamp('2026-12-24',true,saved,'samgun').festival,'eve');
  assert.equal(calendarStamp('2026-12-23',true,saved,'samgun').festival,undefined);
  assert.deepEqual(saved,{'2026-12-24':0,'2026-12-25':0});
});
