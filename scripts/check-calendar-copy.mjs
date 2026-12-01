import test from 'node:test';
import assert from 'node:assert/strict';
import {CALENDAR_CAPTIONS, calendarCaption} from '../js/calendar-copy.js';

test('식사와 간식 조합에 맞는 문구만 나오며, 누락된 식사를 먹지 않았다고 단정하지 않는다', () => {
  const main = ['breakfast','lunch','dinner'];
  const labels = {breakfast:'아침',lunch:'점심',dinner:'저녁'};
  for (let mask = 0; mask < 8; mask++) {
    const got = new Set(main.filter((_, i) => mask & 1 << i));
    for (const snack of [false, true]) for (const today of [false, true]) {
      const count = got.size;
      const group = snack ? count === 3 ? 'threeMealsAndSnack' : count ? 'mealsAndSnack' : 'snackOnly'
        : count === 3 ? 'threeMeals' : count === 2 ? 'twoMeals' : count ? 'oneMeal' : today ? 'todayEmpty' : 'pastEmpty';
      const pool = CALENDAR_CAPTIONS[group].map(s => s.replace('{meal}',labels[[...got][0]]));
      for (let i = 1; i <= 20; i++) {
        const actual = calendarCaption(`2026-11-${String(i).padStart(2,'0')}`,got,snack,today);
        assert.ok(pool.includes(actual), `${mask}/${snack}/${today}: ${actual}`);
        assert.doesNotMatch(actual, /남았어요|안 먹|못 먹|굶|\{meal\}/);
      }
    }
  }
});

test('같은 날 같은 상태는 다시 그리거나 다른 날짜를 다녀와도 문구가 유지된다', () => {
  const got = new Set(['breakfast','lunch']);
  const before = calendarCaption('2026-12-01',got,true,true);
  for(let i=0;i<30;i++)assert.equal(calendarCaption('2026-12-01',new Set(['lunch','breakfast']),true,true),before);
  calendarCaption('2026-11-30',new Set(),false,false);
  assert.equal(calendarCaption('2026-12-01',got,true,true),before);
});

test('각 상태에는 서로 다른 문구가 충분하고 재실행 시 직전 후보를 피한다', async () => {
  const store = new Map();
  globalThis.localStorage = {getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
  try {
    for(const pool of Object.values(CALENDAR_CAPTIONS))assert.equal(new Set(pool).size,10);
    const first = await import('../js/calendar-copy.js?test=first');
    const second = await import('../js/calendar-copy.js?test=second');
    const a = first.calendarCaption('2026-12-01',new Set(),true,true);
    const b = second.calendarCaption('2026-12-01',new Set(),true,true);
    assert.notEqual(a,b);
  } finally { delete globalThis.localStorage; }
});
