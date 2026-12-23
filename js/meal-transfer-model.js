import { mealBatchIssue } from './meal-order.js?v=197';

export const MEAL_IDS = ['breakfast', 'lunch', 'dinner'];
export const MEAL_NAMES = ['아침', '점심', '저녁'];
// PS.Fit에는 간식을 두 장까지 보낸다: 그날 먼저 남긴 간식 1 · 간식 2 (달력 칸 이름과 같은 순서)
export const SNACK_LIMIT = 2;
export const transferMealName = i => i < 3 ? MEAL_NAMES[i] : `간식 ${i - 2}`;
// Calendar days, independent of daylight-saving offsets; today is supplied by the app.
export const SEND_DAYS = 14; // 오늘을 포함해 보낼 수 있는 날 수. 연결 서버와 같은 값이다
const dayAge = (day, today) => {
  const parse = value => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return NaN;
    const stamp = Date.parse(value + 'T00:00:00Z');
    return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10) === value ? stamp : NaN;
  };
  return (parse(today) - parse(day)) / 86400000;
};
export function recentMealDay(day, today) {
  const age = dayAge(day, today);
  return Number.isInteger(age) && age >= 0 && age < SEND_DAYS;
}
// 지난날 버튼에 붙는 남은 기간. 오늘은 넉넉하니 붙이지 않는다.
export function sendDeadline(day, today) {
  const age = dayAge(day, today);
  if (!recentMealDay(day, today) || age < 1) return '';
  return age === SEND_DAYS - 1 ? '오늘까지' : `${SEND_DAYS - 1 - age}일 남음`;
}
// 달력 표시: done 최종 등록 완료, send 아직 보낼 수 있는 날. 확인한 적이 없으면 아무 표시도 하지 않는다.
export function daySendMark({day, today, receipt, checked, ready}) {
  if (receipt === 'completed') return 'done';
  return checked && ready && receipt !== 'blocked' && recentMealDay(day, today) ? 'send' : null;
}
// 저녁 6시부터(지난날은 언제든)는 사진이 한 장만 있어도 보낼 수 있다. 빈 끼니는 PS.Fit의 ‘글로만 올리기’로 채운다.
export const FILL_HOUR = 18;
export const canFillMeals = (day, today, now = new Date()) => day < today || (day === today && now.getHours() >= FILL_HOUR);
const NOTE_PREFIX = 'note:'; // 연결 서버와 약속한 이름. 사진 번호와 섞이지 않는다
export const isNoteId = id => typeof id === 'string' && id.startsWith(NOTE_PREFIX);
const noteEntry = (day, meal) => ({id:NOTE_PREFIX + meal, day, meal, note:true});
export const omittedSnack = item => item?.state === 'removed' && item.meal === 'snack';
export const allSent = status => status.items.every(i => i.state === 'registered' || omittedSnack(i));
export function canRemove(status, i) {
  const item = status?.items[i];
  return item?.canRemove === true && item.state === 'registered' && status.eligible === true &&
    !status.completed && !status.completeUnknown && !status.conflicts.length && !status.items.some(v => v.state === 'unknown');
}
export function mealEntryView({day, today, ready, status, checking = false, error = false, needsLogin = false, receipt = null, count = 0, fill = false, known = false, open = false}) {
  if (receipt === 'completed') return {label:'등록 완료', disabled:true};
  if (dayAge(day, today) >= SEND_DAYS) return {label:receipt === 'registered' || open ? `최종 등록 없이 ${SEND_DAYS}일이 지났어요` : `${SEND_DAYS}일이 지나 보낼 수 없어요`, disabled:true};
  if (!recentMealDay(day, today)) return {label:`최근 ${SEND_DAYS}일 식단만 보낼 수 있어요`, disabled:true};
  if (!ready) return {label:fill ? '사진을 한 장 남기면 보낼 수 있어요' : count ? '저녁 6시부터 보낼 수 있어요' : '세 끼를 채우면 보낼 수 있어요', disabled:true};
  if (checking) return receipt === 'blocked' ? {label:'이미 등록된 식단이에요', disabled:true} : {label:'등록 여부 확인 중', disabled:true};
  if (error) return receipt === 'blocked' ? {label:'이미 등록된 식단이에요', disabled:true} : {label:'등록 여부 다시 확인', disabled:false};
  if (status?.completed) return {label:'등록 완료', disabled:true};
  if (status?.conflicts.length) return {label:'이미 등록된 식단이에요', disabled:true};
  if (status?.eligible === false) return {label:'전송할 수 없는 날짜예요', disabled:true};
  if (status?.completeUnknown) return {label:'최종 등록 확인', disabled:false};
  if (status?.items.some(i => i.state === 'unknown')) return {label:'전송 결과 확인', disabled:false};
  if (status && allSent(status)) return {label:status.items.some((_, i) => canRemove(status, i)) ? '보낸 식단 확인' : '최종 등록하기', disabled:false};
  if (status?.items.some(i => i.state === 'removed')) return {label:'식단 이어 보내기', disabled:false};
  if (receipt === 'registered') return {label:'최종 등록하기', disabled:false};
  if (!status && known && receipt === 'editing') return {label:'식단 이어 보내기', disabled:false};
  if (!status && !needsLogin && !known) return {label:'등록 여부 확인 중', disabled:true};
  return {label:'식단 보내기', disabled:false};
}
export function selectMeals(records, day, frozenItems = null, fill = false) {
  const local = records.filter(r => r.day === day);
  // Once sending starts, preserve the exact photo list and order across retries.
  const used = new Set(frozenItems?.map(v => v.photoId));
  if (frozenItems) return frozenItems.map(i => {
    if (omittedSnack(i)) return null;
    if (i.canReplace) { // 아직 PS.Fit에 올라가지 않은 끼니는 사진을 바꾸거나 글로 다시 적을 수 있다
      const kept = local.find(r => r.id === i.photoId && r.meal === i.meal);
      if (kept) return kept;
      const next = local.filter(r => r.meal === i.meal && !used.has(r.id)).sort((a,b) => (a.takenAt || 0) - (b.takenAt || 0))[0];
      if (next) { used.add(next.id); return next; }
      return i.meal !== 'snack' && (fill || isNoteId(i.photoId)) ? noteEntry(day, i.meal) : null;
    }
    if (i.state === 'removed') {
      const options = local.filter(r => r.meal === i.meal);
      if (options.length > 1) throw new Error('DUPLICATE_LOCAL_MEAL');
      return options[0] || (fill ? noteEntry(day, i.meal) : null);
    }
    if (isNoteId(i.photoId)) return noteEntry(day, i.meal);
    return local.find(r => r.id === i.photoId && r.meal === i.meal) || null;
  });
  const meals = MEAL_IDS.map(meal => {
    const found = records.filter(r => r.day === day && r.meal === meal);
    if (found.length > 1) throw new Error('DUPLICATE_LOCAL_MEAL');
    return found[0] || null;
  });
  const snacks = local.filter(r => r.meal === 'snack').sort((a,b) => (a.takenAt || 0) - (b.takenAt || 0) || String(a.id).localeCompare(String(b.id)));
  const photos = [...meals, ...snacks.slice(0, SNACK_LIMIT)];
  // 사진이 한 장도 없는 날은 글만으로 보내지 않는다.
  return fill && photos.some(Boolean) ? photos.map((p, i) => p || noteEntry(day, MEAL_IDS[i])) : photos;
}
// 글은 내용으로 지문을 만든다. 사진과 같은 방식으로 바뀌지 않았는지 확인한다.
export const noteHash = text => photoHash(new Blob([text]));
export async function photoHash(blob) {
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}
// Only the authenticated relay can assert these outcomes. Missing/unknown fields
// must never be interpreted as an empty day or a successful upload.
const dayList = v => v === undefined || (Array.isArray(v) && v.every(d => dayAge(d, d) === 0));
export function validateStatus(value, accountId, day) {
  if (!value || value.accountId !== accountId || value.day !== day ||
      typeof value.completed !== 'boolean' || !dayList(value.completedDays) || !dayList(value.openDays) ||
      (value.eligible !== undefined && typeof value.eligible !== 'boolean') ||
      (value.completeUnknown !== undefined && typeof value.completeUnknown !== 'boolean') || !Array.isArray(value.conflicts) ||
      !value.conflicts.every(m => [...MEAL_IDS,'snack'].includes(m)) || !Array.isArray(value.items) ||
      value.items.length < 3 || value.items.some((v, i) => !v || v.meal !== (i < 3 ? MEAL_IDS[i] : 'snack') || (i >= 3 && v.state === 'empty') ||
        !['empty', 'registered', 'failed', 'unknown', 'removed'].includes(v.state) ||
        (v.canRemove !== undefined && typeof v.canRemove !== 'boolean') ||
        (v.state !== 'empty' && (typeof v.photoId !== 'string' || typeof v.hash !== 'string' || typeof v.comment !== 'string'))) ||
      (new Set(value.items.filter(i => i.state !== 'empty').map(i => i.photoId)).size !== value.items.filter(i => i.state !== 'empty').length) ||
      (value.requestId != null && typeof value.requestId !== 'string') ||
      (value.items.some(i => i.state !== 'empty') && !value.requestId) ||
      (value.absentRequestId != null && typeof value.absentRequestId !== 'string')) throw new Error('INVALID_STATUS');
  return value;
}
const amount = (photos, notes) => [photos ? `사진 ${photos}장` : '', notes ? `글 ${notes}개` : ''].filter(Boolean);
export function transferView({day, today, photos, comments = [], status, pending, busy, phase, error, confirming, receipt}) {
  const notes = photos.some(p => p?.note);
  const subject = day === today ? '오늘의 식단을' : '남겨 둔 식단을';
  const base = { title: '식단 보내기', label: notes ? '식단 보내기' : '사진 보내기', message: `${notes ? '사진과 글을' : '사진을'} 보낸 뒤 최종 등록까지 마쳐 주세요`, disabled: false, action: 'send' };
  if (!recentMealDay(day, today)) return {...base, label:`최근 ${SEND_DAYS}일 식단만 보낼 수 있어요`, disabled:true, action:'blocked', message:`오늘을 포함한 최근 ${SEND_DAYS}일의 식단만 보낼 수 있어요`};
  if (busy) return confirming
    ? {...base, title: 'PS.Fit에\n등록하고 있어요', disabled: true, label: '등록하고 있어요', message: ''}
    : phase === 'photos'
      ? {...base, title:notes ? '식단을 보내고 있어요' : '사진을 보내고 있어요', disabled:true, label:notes ? '식단 보내는 중' : '사진 보내는 중', message:'창을 닫지 말고 잠시 기다려 주세요'}
      : {...base, disabled: true, label: '등록 여부 확인 중', message:''};
  if (error) return {...base, message: error, label: '다시 확인하기', action: 'refresh'};
  if (!status) return {...base, disabled: true, label: '식단 확인 중'};
  if (status.completed || receipt === 'completed') return {...base, title: '식단 등록 완료', label: '확인', action: 'close', message: '피드백은 PS.Fit에서 확인해 주세요'};
  if (status.completeUnknown) return {...base, title: '등록 결과를\n확인해 주세요', message: '최종 등록이 끝났는지 아직 확인하지 못했어요', label: '결과 확인하기', action: 'refresh'};
  if (status.eligible === false) return {...base, message: 'PS.Fit에 사진을 올릴 수 있는 날짜가 아니에요', label: '확인', action: 'close'};
  if (status.conflicts.length) return {...base, title: '보내기 전에\n확인해 주세요', message: `${status.conflicts.map(m => (m === 'snack' ? '간식' : MEAL_NAMES[MEAL_IDS.indexOf(m)])).join('과 ')}에 이미 등록된 식단이 있어요`, label: '이미 등록된 식단이에요', disabled: true, action: 'blocked'};
  if ((pending && status.requestId !== pending.requestId && status.absentRequestId !== pending.requestId) || status.items.some(i => i.state === 'unknown')) {
    return {...base, message: `전송 결과를 확인하고 있어요\n같은 ${notes ? '식단은' : '사진은'} 다시 보내지 않아요`, label: '결과 확인하기', action: 'refresh'};
  }
  if (allSent(status)) {
    const sent = status.items.filter(i => !omittedSnack(i)), written = sent.filter(i => isNoteId(i.photoId)).length;
    const editable = status.items.some((_, i) => canRemove(status, i));
    if (written && written === sent.length) return {...base, title:'보낸 식단 확인', disabled:true, action:'blocked', label:'사진을 기다리고 있어요', message:'사진이 한 장은 있어야 등록할 수 있어요\n글을 하나 지우고 그 끼니 사진을 남겨 주세요'};
    return {...base, title: confirming ? `${subject}\n등록할까요?` : editable ? '보낸 식단 확인' : '최종 등록만\n남았어요', label: confirming ? '등록 확정하기' : '최종 등록하기', message: confirming ? '확정해야 PS.Fit에 식단 등록이 완료돼요\n확정 후에는 사진을 추가로 보낼 수 없어요' : `${amount(sent.length - written, written).join('과 ')}${written ? '를' : '을'} 확인한 뒤 등록을 확정해 주세요`, action: confirming ? 'complete' : 'confirm'};
  }
  if (receipt === 'registered' && !status.items.some(i => i.state === 'removed')) return {...base, message:'사진 전송 후 최종 등록까지 마쳤는지 확인해 주세요', label:'결과 확인하기', action:'refresh'};
  if (status.requestId && pending?.requestId !== status.requestId) return {...base, message: '다른 기기에서 시작한 전송을 확인해 주세요', label: '결과 확인하기', action: 'refresh'};
  const missing = photos.map((p, i) => !p && status.items[i]?.state !== 'registered' && !omittedSnack(status.items[i]) ? transferMealName(i) : '').filter(Boolean);
  if (missing.length) return {...base, disabled: true, label: '사진을 기다리고 있어요', message: `${missing.join('과 ')} 사진을 남기면 보낼 수 있어요`};
  const real = photos.some((p, i) => p && !p.note && !omittedSnack(status.items[i])) || status.items.some(i => i.state === 'registered' && !isNoteId(i.photoId));
  if (!real) return {...base, disabled:true, action:'blocked', label:'사진을 기다리고 있어요', message:status.requestId ? '사진이 한 장은 있어야 보낼 수 있어요\n달력에서 비어 있는 끼니에 사진을 남겨 주세요' : '사진이 한 장은 있어야 보낼 수 있어요'};
  const blank = photos.flatMap((p, i) => p?.note && status.items[i]?.state !== 'registered' && !comments[i] ? [i] : []);
  if (blank.length) return {...base, action:'write', target:blank[0], label:`${transferMealName(blank[0])} 글로 적기`, message:`${blank.map(transferMealName).join(' · ')}은 사진 대신 글로 적어 주세요`};
  const orderIssue = mealBatchIssue(photos);
  if (orderIssue) return {...base, disabled:true, action:'blocked', label:'식사 시간을 확인해 주세요', message:`${orderIssue.message}\n${orderIssue.detail}`};
  const remaining = status.items.filter(i => i.state !== 'registered' && !omittedSnack(i));
  if (status.requestId && photos.some((p, i) => p?.note && remaining.includes(status.items[i]))) {
    return {...base, title:'식단 이어 보내기', label:remaining.length === 1 ? `${MEAL_NAMES[MEAL_IDS.indexOf(remaining[0].meal)]} 보내기` : '남은 식단 보내기', message:'이미 보낸 식단은 다시 보내지 않아요'};
  }
  if (remaining.some(i => i.state === 'removed')) {
    const name = remaining.length === 1 ? MEAL_NAMES[MEAL_IDS.indexOf(remaining[0].meal)] : '남은';
    return {...base, title:'식단 이어 보내기', label:`${name} 사진${remaining.length === 1 ? '' : ' ' + remaining.length + '장'} 보내기`, message:'사진을 바꾸려면 달력에서 해당 끼니를 눌러 주세요\n이미 보낸 사진은 그대로 유지돼요'};
  }
  if (status.requestId && remaining.length < status.items.length) return {...base, title: '남은 사진도\n마저 보내볼까요?', label: (remaining.some(i => i.meal === 'snack') ? `남은 사진 ${remaining.length}장 보내기` : `${remaining.map(i => MEAL_NAMES[MEAL_IDS.indexOf(i.meal)]).join('과 ')} 사진 보내기`), message: '이미 등록된 사진은 다시 보내지 않아요'};
  return base;
}
