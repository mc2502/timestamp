import { CHARACTER_IDS, DEFAULT_CHARACTERS, characterOf, isCharacter } from './characters.js?v=198';

const stampOf = (who, face) => ({who, face, src: characterOf(who).calendar[face]});
// 저장한 번호의 뜻을 유지하려면 기존 순서를 바꾸지 않고 새 도장을 뒤에 추가한다.
// 0~3은 처음 두 친구(웃음 오둥이 · 웃음 퍼펭이 · 윙크 오둥이 · 윙크 퍼펭이), 새 친구는 그 뒤에 웃음 · 윙크로 붙는다.
const FIRST = ['odung', 'perpeng'];
export const COMPLETION_STAMPS = [
  ...['smile', 'wink'].flatMap(face => FIRST.map(who => stampOf(who, face))),
  ...CHARACTER_IDS.filter(who => !FIRST.includes(who)).flatMap(who => ['smile', 'wink'].map(face => stampOf(who, face))),
];
// 설정에서 고른 친구만 도장에 나온다. 값이 없으면 기본 친구들.
const shown = enabled => {
  const list = Array.isArray(enabled) ? CHARACTER_IDS.filter(id => enabled.includes(id)) : [];
  return list.length ? list : DEFAULT_CHARACTERS;
};

function dayHash(key) {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

export const calendarStampAngle = key => Math.round((dayHash(`${key}:ink`) - .5) * 8);

const isDay = key => typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key)
  && Number.isFinite(Date.parse(`${key}T00:00:00Z`))
  && new Date(`${key}T00:00:00Z`).toISOString().slice(0, 10) === key;
const isVariant = i => Number.isInteger(i) && i >= 0 && i < COMPLETION_STAMPS.length;

// 생일은 매년 같은 날짜. 미리 구경해도 실제 식사 완료 기록에는 영향을 주지 않는다.
export const isBirthday = key => isDay(key) && key.slice(5) === '12-11';
export const isChristmas = key => isDay(key) && key.slice(5) === '12-25';
export const isChristmasEve = key => isDay(key) && key.slice(5) === '12-24';
// 기념일: 생일 · 크리스마스 이브 · 크리스마스. 아닌 날은 null
export const festivalOf = key => isBirthday(key) ? 'birthday' : isChristmasEve(key) ? 'eve' : isChristmas(key) ? 'christmas' : null;
export const canSelectCalendarDay = (key, today) => isDay(key) && isDay(today) && (key <= today || festivalOf(key) !== null);

function festivalStamp(key, stamp, family) {
  const festival = festivalOf(key);
  if (!festival) return stamp;
  const who = isCharacter(family) ? family : stamp.who;
  const friend = characterOf(who);
  return {...stamp, who, festival, src: festival === 'birthday' ? friend.calendar.birthday : friend.calendar.christmas};
}

// 실제 완료한 날 사이에서 적게 나온 도장을 먼저 고른다. 날짜를 추가하거나 지워도
// 이미 정한 표정은 유지하고, 지웠다가 다시 채운 날에도 같은 도장을 돌려준다.
// 새로 채운 날은 설정에서 고른 친구(enabled)의 도장 중에서만 고른다.
export function assignCompletionStamps(days, previous = {}, enabled) {
  const assignments = {};
  if (previous && typeof previous === 'object' && !Array.isArray(previous)) {
    for (const [key, i] of Object.entries(previous)) if (isDay(key) && isVariant(i)) assignments[key] = i;
  }
  const completed = [...new Set(days.filter(isDay))].sort();
  const counts = COMPLETION_STAMPS.map(() => 0);
  for (const key of completed) if (isVariant(assignments[key])) counts[assignments[key]]++;
  const who = shown(enabled);
  const allowed = COMPLETION_STAMPS.flatMap((stamp, i) => who.includes(stamp.who) ? [i] : []);
  for (const key of completed) {
    if (isVariant(assignments[key])) continue;
    const min = Math.min(...allowed.map(i => counts[i]));
    const choices = allowed.filter(i => counts[i] === min);
    const i = choices[Math.floor(dayHash(key) * choices.length)];
    assignments[key] = i;
    counts[i]++;
  }
  return assignments;
}

// 예전에 받은 도장의 친구를 지금 고르지 않았으면, 같은 표정의 고른 친구 도장으로 보여 준다(저장값은 그대로).
export function calendarStamp(key, complete, assignments, family, enabled) {
  const who = shown(enabled);
  if (complete) {
    const i = assignments[key];
    const stamp = COMPLETION_STAMPS[isVariant(i) ? i : Math.floor(dayHash(key) * COMPLETION_STAMPS.length)];
    const mine = who.includes(stamp.who) ? stamp : stampOf(who[Math.floor(dayHash(`${key}:who`) * who.length)], stamp.face);
    return festivalStamp(key, mine, family);
  }
  const pick = who[Math.floor(dayHash(`${key}:incomplete`) * who.length)];
  return festivalStamp(key, {who: pick, face:'incomplete', src: characterOf(pick).calendar.miss}, family);
}
