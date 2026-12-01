// 저장한 번호의 뜻을 유지하려면 기존 순서를 바꾸지 않고 새 도장을 뒤에 추가한다.
export const COMPLETION_STAMPS = ['smile', 'wink'].flatMap(face =>
  ['odung', 'perpeng'].map(who => ({who, face, src:`assets/art/calendar/${who}-complete-${face}-v${who === 'odung' ? 4 : 2}.png`})),
);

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
export const canSelectCalendarDay = (key, today) => isDay(key) && isDay(today) && (key <= today || isBirthday(key));

function birthdayStamp(key, stamp, birthdayFamily) {
  const who = ['odung', 'perpeng'].includes(birthdayFamily) ? birthdayFamily : stamp.who;
  return isBirthday(key)
    ? {...stamp, who, birthday: true, src: `assets/art/birthday/${who}-stamp-v1.png`}
    : stamp;
}

// 실제 완료한 날 사이에서 적게 나온 도장을 먼저 고른다. 날짜를 추가하거나 지워도
// 이미 정한 표정은 유지하고, 지웠다가 다시 채운 날에도 같은 도장을 돌려준다.
export function assignCompletionStamps(days, previous = {}) {
  const assignments = {};
  if (previous && typeof previous === 'object' && !Array.isArray(previous)) {
    for (const [key, i] of Object.entries(previous)) if (isDay(key) && isVariant(i)) assignments[key] = i;
  }
  const completed = [...new Set(days.filter(isDay))].sort();
  const counts = COMPLETION_STAMPS.map(() => 0);
  for (const key of completed) if (isVariant(assignments[key])) counts[assignments[key]]++;
  for (const key of completed) {
    if (isVariant(assignments[key])) continue;
    const min = Math.min(...counts);
    const choices = counts.flatMap((count, i) => count === min ? [i] : []);
    const i = choices[Math.floor(dayHash(key) * choices.length)];
    assignments[key] = i;
    counts[i]++;
  }
  return assignments;
}

export function calendarStamp(key, complete, assignments, birthdayFamily) {
  if (complete) {
    const i = assignments[key];
    return birthdayStamp(key, COMPLETION_STAMPS[isVariant(i) ? i : Math.floor(dayHash(key) * COMPLETION_STAMPS.length)], birthdayFamily);
  }
  const who = dayHash(`${key}:incomplete`) < .5 ? 'odung' : 'perpeng';
  return birthdayStamp(key, {who, face:'incomplete', src:`assets/art/calendar/${who}-incomplete-v${who === 'odung' ? 3 : 1}.png`}, birthdayFamily);
}
