import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { christmasPoses,
  CHARACTERS, CHARACTER_IDS, DEFAULT_CHARACTERS, MAX_CHARACTERS,
  pickCharacters, nextCharacter, charactersNote, josa,
} from '../js/characters.js';
import { assignCompletionStamps, calendarStamp, COMPLETION_STAMPS } from '../js/calendar-stamps.js';

const exists = (src) => existsSync(new URL(`../${src}`, import.meta.url));
const days = Array.from({ length: 90 }, (_, i) => new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10));

test('모든 캐릭터의 그림이 빠짐없이 있다', () => {
  for (const c of CHARACTERS) {
    for (const key of ['face', 'hero', 'empty', 'album', 'send', 'cake']) assert.ok(exists(c[key]), `${c.id} ${key}: ${c[key]}`);
    for (const [meal, src] of Object.entries(c.meal)) assert.ok(exists(src), `${c.id} meal ${meal}`);
    for (const pose of christmasPoses(c.id)) assert.ok(exists(pose), pose);
    for (const face of ['smile', 'wink', 'miss', 'birthday', 'christmas']) assert.ok(exists(c.calendar[face]), `${c.id} calendar ${face}`);
    assert.ok(c.poses.length >= 2 && c.poses.every(exists), `${c.id} poses`);
    assert.equal(new Set(c.foods).size, 13, `${c.id} foods`);
    for (const food of c.foods) assert.ok(exists(`assets/art/fill/${c.id}-${food}-v1.png`), `${c.id} fill ${food}`);
  }
});

test('저장된 선택은 정리된다: 없는 친구는 빼고 목록 순서로, 최대 세 명, 비면 기본값', () => {
  assert.deepEqual(pickCharacters(null), DEFAULT_CHARACTERS);
  assert.deepEqual(pickCharacters([]), DEFAULT_CHARACTERS);
  assert.deepEqual(pickCharacters(['nobody']), DEFAULT_CHARACTERS);
  assert.deepEqual(pickCharacters('odung'), DEFAULT_CHARACTERS);
  assert.deepEqual(pickCharacters(['perpeng']), ['perpeng']);
  assert.deepEqual(pickCharacters(['perpeng', 'odung', 'perpeng']), ['odung', 'perpeng']);
  assert.ok(pickCharacters([...CHARACTER_IDS, ...CHARACTER_IDS]).length <= MAX_CHARACTERS);
});

test('한 명이면 늘 그 친구, 여럿이면 목록 순서대로 돌아가며 나온다', () => {
  for (const id of CHARACTER_IDS) {
    for (const last of [null, 'nobody', ...CHARACTER_IDS]) assert.equal(nextCharacter(last, [id]), id);
  }
  // 예전처럼 오둥이 → 퍼펭이 → 오둥이 …, 처음에는 오둥이
  assert.equal(nextCharacter(null, ['odung', 'perpeng']), 'odung');
  assert.equal(nextCharacter('odung', ['odung', 'perpeng']), 'perpeng');
  assert.equal(nextCharacter('perpeng', ['odung', 'perpeng']), 'odung');
  // 고른 친구 모두가 한 바퀴에 한 번씩
  const all = pickCharacters(CHARACTER_IDS);
  let who = null;
  const seen = [];
  for (let i = 0; i < all.length * 3; i++) { who = nextCharacter(who, all); seen.push(who); }
  for (let i = 0; i < seen.length; i++) assert.equal(seen[i], all[i % all.length]);
});

test('설정 안내 문장은 받침에 맞는 조사를 쓴다', () => {
  assert.equal(charactersNote(['samgun']), '삼군이만 나와요');
  assert.equal(charactersNote(CHARACTER_IDS), '오둥이, 퍼펭이, 삼군이가 번갈아 나와요');
  assert.equal(charactersNote(['perpeng']), '퍼펭이만 나와요');
  assert.equal(charactersNote(['odung', 'perpeng']), '오둥이와 퍼펭이가 번갈아 나와요');
  assert.equal(josa('삼군이', '이', '가'), '삼군이가');
  assert.equal(josa('콩', '과', '와'), '콩과');
  assert.equal(josa('Kong', '이', '가'), 'Kong가');
});

test('기본 선택이면 달력 도장은 예전과 똑같다', () => {
  assert.deepEqual(DEFAULT_CHARACTERS, ['odung', 'perpeng']);
  assert.deepEqual(COMPLETION_STAMPS.map(s => [s.who, s.face]), [
    ['odung', 'smile'], ['perpeng', 'smile'], ['odung', 'wink'], ['perpeng', 'wink'],
    ['samgun', 'smile'], ['samgun', 'wink'],
  ], '기존에 저장된 도장 번호 0~3을 유지하고 새 도장은 뒤에 붙인다');
  const saved = assignCompletionStamps(days);
  assert.deepEqual(assignCompletionStamps(days, {}, DEFAULT_CHARACTERS), saved);
  for (const key of days) {
    assert.deepEqual(calendarStamp(key, true, saved, undefined, DEFAULT_CHARACTERS), calendarStamp(key, true, saved));
    assert.deepEqual(calendarStamp(key, false, {}, undefined, DEFAULT_CHARACTERS), calendarStamp(key, false, {}));
  }
});

test('한 친구만 고르면 달력 도장도 그 친구만, 표정과 저장값은 그대로다', () => {
  const saved = assignCompletionStamps(days);
  for (const only of CHARACTER_IDS) {
    for (const key of days) {
      const mark = calendarStamp(key, true, saved, undefined, [only]);
      assert.equal(mark.who, only);
      assert.equal(mark.face, COMPLETION_STAMPS[saved[key]].face);
      assert.equal(calendarStamp(key, false, {}, undefined, [only]).who, only);
    }
    // 새로 채운 날은 그 친구 도장 중에서 고르고, 웃음과 윙크가 고르게 나온다
    const fresh = assignCompletionStamps(days, {}, [only]);
    const faces = Object.values(fresh).map((i) => COMPLETION_STAMPS[i]);
    assert.ok(faces.every((s) => s.who === only));
    const smile = faces.filter((s) => s.face === 'smile').length;
    assert.ok(Math.abs(smile * 2 - faces.length) <= 1);
    // 이미 받은 날은 다른 친구를 골라도 바뀌지 않는다
    assert.deepEqual(assignCompletionStamps(days, saved, [only]), saved);
  }
});
