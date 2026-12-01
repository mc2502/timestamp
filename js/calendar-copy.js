// 달력 밥상 카드: 기록된 식사와 간식을 함께 보고 짧게 말한다.
// 사진이 없다는 것을 먹지 않았다는 뜻으로 해석하거나, 간식을 필수 끼니로 세지 않는다.
export const CALENDAR_CAPTIONS = {
  todayEmpty: [
    '먹은 걸 한 장씩 남겨요',
    '오늘의 메뉴를 담아 봐요',
    '끼니도 간식도 좋아요',
    '한 장으로 시작해 봐요',
    '작은 간식도 남겨 봐요',
    '오늘의 맛을 모아 봐요',
    '첫 사진을 남겨 볼까요?',
    '식탁의 순간을 담아 봐요',
    '어떤 메뉴를 남겨 볼까요?',
    '먹은 순간을 기억해 둬요',
  ],
  pastEmpty: [
    '끼니와 간식 칸이 비었어요',
    '이날 사진을 골라 보세요',
    '찍어 둔 사진을 더해요',
    '지난 메뉴도 남길 수 있어요',
    '이날의 맛을 담아 볼까요?',
    '이날 기록은 아직 비었어요',
    '사진이 있다면 남겨 봐요',
    '기억할 한 장을 골라 봐요',
    '끼니나 간식을 더해 봐요',
    '이날 먹은 걸 모아 봐요',
  ],
  oneMeal: [
    '{meal}을 기록했어요',
    '{meal} 사진을 남겼어요',
    '{meal} 메뉴를 담았어요',
    '{meal} 한 장이 생겼어요',
    '{meal}을 사진으로 쏙',
    '{meal}의 맛을 남겼어요',
    '{meal} 사진도 차곡차곡',
    '{meal} 메뉴를 기억해 둬요',
    '{meal}은 사진에 담겼어요',
    '{meal} 풍경을 남겼네요',
  ],
  twoMeals: [
    '두 끼를 기록했어요',
    '두 끼의 사진이 모였어요',
    '두 끼 메뉴를 담았어요',
    '두 끼를 사진으로 쏙',
    '식사 사진이 이어졌어요',
    '두 끼의 맛을 남겼어요',
    '기억할 두 끼가 생겼어요',
    '두 끼 기록이 나란히',
    '식사 두 번을 담았네요',
    '두 끼 풍경을 남겼어요',
  ],
  threeMeals: [
    '세 끼를 기록했어요',
    '세 끼 사진이 모였어요',
    '아침부터 저녁까지 쏙',
    '세 끼 메뉴를 담았어요',
    '세 끼의 맛을 남겼어요',
    '식사 기록이 모였네요',
    '세 끼를 사진으로 기억해요',
    '아침부터 저녁까지 담았어요',
    '세 끼 기록이 나란히',
    '세 끼 사진을 잘 남겼네요',
  ],
  snackOnly: [
    '간식 사진을 남겼어요',
    '간식부터 담아 뒀어요',
    '간식의 순간을 기록했어요',
    '간식도 사진으로 쏙',
    '간식 메뉴를 담았어요',
    '간식으로 기록을 열었어요',
    '작은 한 입도 남겼네요',
    '간식의 맛을 기억해 둬요',
    '끼니 사이를 담았어요',
    '간식 기록이 생겼어요',
  ],
  mealsAndSnack: [
    '끼니와 간식을 남겼어요',
    '식사에 간식도 더했어요',
    '끼니 사이까지 담았네요',
    '식사도 간식도 사진으로',
    '간식까지 기록에 쏙',
    '한 끼도 한 입도 남겼어요',
    '끼니와 간식이 모였어요',
    '식탁 밖의 맛도 담았어요',
    '먹은 순간들이 쌓였네요',
    '끼니에 간식 한 장 더',
  ],
  threeMealsAndSnack: [
    '세 끼와 간식을 남겼어요',
    '세 끼에 간식도 더했네요',
    '식사 사이의 맛까지 쏙',
    '세 끼도 간식도 담았어요',
    '세 끼에 간식 기록까지',
    '끼니 사이도 잘 남겼네요',
    '식사와 간식이 모였어요',
    '세 끼와 간식을 한눈에',
    '식사도 간식도 기록했어요',
    '세 끼에 작은 한 입까지',
  ],
};

const labels = {breakfast:'아침', lunch:'점심', dinner:'저녁'};
const choices = new Map();

export function calendarCaption(day, meals, hasSnack, isToday) {
  const got = Object.keys(labels).filter(meal => meals.has(meal));
  const count = got.length;
  const group = hasSnack
    ? (count === 3 ? 'threeMealsAndSnack' : count ? 'mealsAndSnack' : 'snackOnly')
    : (count === 3 ? 'threeMeals' : count === 2 ? 'twoMeals' : count ? 'oneMeal' : isToday ? 'todayEmpty' : 'pastEmpty');
  const key = `${day}:${got.join(',')}:${Boolean(hasSnack)}:${Boolean(isToday)}`;
  if (choices.has(key)) return choices.get(key);
  // 화면을 다시 그려도 유지하고, 재실행하거나 다른 날짜를 볼 때는 직전 후보를 피한다.
  const storageKey = `timestamp:calendar-caption:${group}`;
  let previous;
  try { previous = localStorage.getItem(storageKey); } catch { /* 저장할 수 없는 환경 */ }
  const pool = CALENDAR_CAPTIONS[group].filter(text => text !== previous);
  const selected = pool[Math.floor(Math.random() * pool.length)];
  const text = selected.replace('{meal}', labels[got[0]]);
  if (choices.size >= 512) choices.delete(choices.keys().next().value);
  choices.set(key, text);
  try { localStorage.setItem(storageKey, selected); } catch { /* 중복 방지만 생략 */ }
  return text;
}
