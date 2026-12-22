import { mealBatchIssue } from './meal-order.js?v=189';

export const MEAL_IDS = ['breakfast', 'lunch', 'dinner'];
export const MEAL_NAMES = ['아침', '점심', '저녁'];
// PS.Fit에는 간식을 두 장까지 보낸다: 그날 먼저 남긴 간식 1 · 간식 2 (달력 칸 이름과 같은 순서)
export const SNACK_LIMIT = 2;
export const transferMealName = i => i < 3 ? MEAL_NAMES[i] : `간식 ${i - 2}`;
// Calendar days, independent of daylight-saving offsets; today is supplied by the app.
export function recentMealDay(day, today) {
  const parse = value => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return NaN;
    const stamp = Date.parse(value + 'T00:00:00Z');
    return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10) === value ? stamp : NaN;
  };
  const age = (parse(today) - parse(day)) / 86400000;
  return Number.isInteger(age) && age >= 0 && age < 7;
}
export const omittedSnack = item => item?.state === 'removed' && item.meal === 'snack';
export const allSent = status => status.items.every(i => i.state === 'registered' || omittedSnack(i));
export function canRemove(status, i) {
  const item = status?.items[i];
  return item?.canRemove === true && item.state === 'registered' && status.eligible === true &&
    !status.completed && !status.completeUnknown && !status.conflicts.length && !status.items.some(v => v.state === 'unknown');
}
export function mealEntryView({day, today, ready, status, checking = false, error = false, needsLogin = false, receipt = null}) {
  if (!recentMealDay(day, today)) return {label:'최근 7일 식단만 보낼 수 있어요', disabled:true};
  if (!ready) return {label:'세 끼를 채우면 보낼 수 있어요', disabled:true};
  if (receipt === 'completed') return {label:'등록 완료', disabled:true};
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
  if (!status && !needsLogin) return {label:'등록 여부 확인 중', disabled:true};
  return {label:'식단 보내기', disabled:false};
}
export function selectMeals(records, day, frozenItems = null) {
  const local = records.filter(r => r.day === day);
  // Once sending starts, preserve the exact photo list and order across retries.
  if (frozenItems) return frozenItems.map(i => {
    if (omittedSnack(i)) return null;
    if (i.state === 'removed') {
      const options = local.filter(r => r.meal === i.meal);
      if (options.length > 1) throw new Error('DUPLICATE_LOCAL_MEAL');
      return options[0] || null;
    }
    return local.find(r => r.id === i.photoId && r.meal === i.meal) || null;
  });
  const meals = MEAL_IDS.map(meal => {
    const found = records.filter(r => r.day === day && r.meal === meal);
    if (found.length > 1) throw new Error('DUPLICATE_LOCAL_MEAL');
    return found[0] || null;
  });
  const snacks = local.filter(r => r.meal === 'snack').sort((a,b) => (a.takenAt || 0) - (b.takenAt || 0) || String(a.id).localeCompare(String(b.id)));
  return [...meals, ...snacks.slice(0, SNACK_LIMIT)];
}
export async function photoHash(blob) {
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}
// Only the authenticated relay can assert these outcomes. Missing/unknown fields
// must never be interpreted as an empty day or a successful upload.
export function validateStatus(value, accountId, day) {
  if (!value || value.accountId !== accountId || value.day !== day ||
      typeof value.completed !== 'boolean' ||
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
export function transferView({day, today, photos, status, pending, busy, phase, error, confirming, receipt}) {
  const subject = day === today ? '오늘의 식단을' : '남겨 둔 식단을';
  const base = { title: '식단 보내기', label: '사진 보내기', message: '사진을 보낸 뒤 최종 등록까지 마쳐 주세요', disabled: false, action: 'send' };
  if (!recentMealDay(day, today)) return {...base, label:'최근 7일 식단만 보낼 수 있어요', disabled:true, action:'blocked', message:'오늘을 포함한 최근 7일의 식단만 보낼 수 있어요'};
  if (busy) return confirming
    ? {...base, title: 'PS.Fit에\n등록하고 있어요', disabled: true, label: '등록하고 있어요', message: ''}
    : phase === 'photos'
      ? {...base, title:'사진을 보내고 있어요', disabled:true, label:'사진 보내는 중', message:'창을 닫지 말고 잠시 기다려 주세요'}
      : {...base, disabled: true, label: '등록 여부 확인 중', message:''};
  if (error) return {...base, message: error, label: '다시 확인하기', action: 'refresh'};
  if (!status) return {...base, disabled: true, label: '식단 확인 중'};
  if (status.completed || receipt === 'completed') return {...base, title: '식단 등록 완료', label: '확인', action: 'close', message: '피드백은 PS.Fit에서 확인해 주세요'};
  if (status.completeUnknown) return {...base, title: '등록 결과를\n확인해 주세요', message: '최종 등록이 끝났는지 아직 확인하지 못했어요', label: '결과 확인하기', action: 'refresh'};
  if (status.eligible === false) return {...base, message: 'PS.Fit에 사진을 올릴 수 있는 날짜가 아니에요', label: '확인', action: 'close'};
  if (status.conflicts.length) return {...base, title: '보내기 전에\n확인해 주세요', message: `${status.conflicts.map(m => (m === 'snack' ? '간식' : MEAL_NAMES[MEAL_IDS.indexOf(m)])).join('과 ')}에 이미 등록된 사진이 있어요`, label: '이미 등록된 식단이에요', disabled: true, action: 'blocked'};
  if ((pending && status.requestId !== pending.requestId && status.absentRequestId !== pending.requestId) || status.items.some(i => i.state === 'unknown')) {
    return {...base, message: '전송 결과를 확인하고 있어요\n같은 사진은 다시 보내지 않아요', label: '결과 확인하기', action: 'refresh'};
  }
  if (allSent(status)) {
    const editable = status.items.some((_, i) => canRemove(status, i));
    return {...base, title: confirming ? `${subject}\n등록할까요?` : editable ? '보낸 식단 확인' : '최종 등록만\n남았어요', label: confirming ? '등록 확정하기' : '최종 등록하기', message: confirming ? '확정해야 PS.Fit에 식단 등록이 완료돼요\n확정 후에는 사진을 추가로 보낼 수 없어요' : `사진 ${status.items.filter(i => !omittedSnack(i)).length}장을 확인한 뒤 등록을 확정해 주세요`, action: confirming ? 'complete' : 'confirm'};
  }
  if (receipt === 'registered' && !status.items.some(i => i.state === 'removed')) return {...base, message:'사진 전송 후 최종 등록까지 마쳤는지 확인해 주세요', label:'결과 확인하기', action:'refresh'};
  if (status.requestId && pending?.requestId !== status.requestId) return {...base, message: '다른 기기에서 시작한 전송을 확인해 주세요', label: '결과 확인하기', action: 'refresh'};
  const missing = photos.map((p, i) => !p && status.items[i]?.state !== 'registered' && !omittedSnack(status.items[i]) ? transferMealName(i) : '').filter(Boolean);
  if (missing.length) return {...base, disabled: true, label: '사진을 기다리고 있어요', message: `${missing.join('과 ')} 사진을 남기면 보낼 수 있어요`};
  const orderIssue = mealBatchIssue(photos);
  if (orderIssue) return {...base, disabled:true, action:'blocked', label:'식사 시간을 확인해 주세요', message:`${orderIssue.message}\n${orderIssue.detail}`};
  const remaining = status.items.filter(i => i.state !== 'registered' && !omittedSnack(i));
  if (remaining.some(i => i.state === 'removed')) {
    const name = remaining.length === 1 ? MEAL_NAMES[MEAL_IDS.indexOf(remaining[0].meal)] : '남은';
    return {...base, title:'식단 이어 보내기', label:`${name} 사진${remaining.length === 1 ? '' : ' ' + remaining.length + '장'} 보내기`, message:'사진을 바꾸려면 달력에서 해당 끼니를 눌러 주세요\n이미 보낸 사진은 그대로 유지돼요'};
  }
  if (status.requestId && remaining.length < status.items.length) return {...base, title: '남은 사진도\n마저 보내볼까요?', label: (remaining.some(i => i.meal === 'snack') ? `남은 사진 ${remaining.length}장 보내기` : `${remaining.map(i => MEAL_NAMES[MEAL_IDS.indexOf(i.meal)]).join('과 ')} 사진 보내기`), message: '이미 등록된 사진은 다시 보내지 않아요'};
  return base;
}
