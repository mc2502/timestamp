// 앨범의 오늘 카드. 끼니별 30문장을 기록 전·후에 맞게 나눠 쓴다.
// 화면을 다시 그릴 때는 유지하고, 앱을 새로 열 때는 직전 문장을 피해 고른다.
export const ALBUM_CAPTIONS = {
  breakfast: {
    pending: [
      '오늘의 첫 끼는 어떤 메뉴인가요?',
      '아침 식탁에 오른 메뉴가 궁금해요',
      '첫 입 전에 아침 풍경 한 장 어때요?',
      '눈뜬 뒤 첫 메뉴, 사진으로 만나 봐요',
      '분주한 아침에도 한 장이면 충분해요',
      '간단한 아침도 오늘의 기록이 돼요',
      '늘 먹는 아침도 남기면 새로워요',
      '아침 메뉴를 기억할 자리를 비워 뒀어요',
      '아침 한 끼로 오늘의 앨범을 열어 봐요',
      '오늘은 어떤 맛으로 시작하나요?',
      '아침 식탁의 작은 순간을 담아 봐요',
      '거창한 메뉴가 아니어도 괜찮아요',
      '아침 사진 한 장, 준비되면 남겨 줘요',
      '첫 끼의 풍경을 함께 모아 볼까요?',
      '사진 한 장으로 아침을 기억해 둬요',
    ],
    saved: [
      '오늘의 첫 메뉴, 잘 담아 뒀어요',
      '아침 풍경이 앨범에 자리 잡았어요',
      '오늘은 이 한 끼로 시작했네요',
      '첫 끼의 기억이 한 장 생겼어요',
      '아침 메뉴는 나중에도 꺼내 볼 수 있어요',
      '오늘 아침은 사진으로 기억할게요',
      '하루의 첫 맛을 놓치지 않았네요',
      '아침 한 장이 오늘의 이야기를 열었어요',
      '아침 식탁을 앨범에 옮겨 뒀어요',
      '메뉴가 떠오르지 않을 땐 이 사진을 봐요',
      '오늘의 시작에 작은 기록이 생겼어요',
      '바쁜 날에도 돌아볼 아침이 생겼네요',
      '이 아침도 나만의 식단 모음에 쏙',
      '첫 끼 한 장, 나중에 보면 반가울 거예요',
      '오늘 아침 메뉴는 잊지 않겠네요',
    ],
  },
  lunch: {
    pending: [
      '오늘 점심 메뉴는 무엇인가요?',
      '하루 중간, 점심 풍경도 담아 볼까요?',
      '점심 한 끼를 기억할 준비가 됐어요',
      '오늘 고른 점심 메뉴가 궁금해요',
      '점심시간의 한 장을 기다리고 있어요',
      '먹기 전 잠깐, 점심 사진 한 장 어때요?',
      '익숙한 점심도 좋은 기록이 돼요',
      '집밥이든 외식이든 편하게 담아 봐요',
      '오늘 점심도 나만의 메뉴 모음에 쏙',
      '점심 식탁의 풍경을 남겨 볼까요?',
      '잠깐의 점심시간, 사진으로 기억해 둬요',
      '어떤 메뉴로 오후를 시작하나요?',
      '오늘의 점심을 한 장으로 소개해 줘요',
      '점심 메뉴를 다시 볼 자리를 마련했어요',
      '가볍게 한 장, 점심 기록을 이어 가요',
    ],
    saved: [
      '오늘 점심 메뉴, 잘 담아 뒀어요',
      '하루 중간의 한 끼가 앨범에 들어왔어요',
      '점심시간의 풍경이 한 장 생겼어요',
      '오늘은 이런 점심을 골랐군요',
      '점심 메뉴는 사진이 기억하고 있어요',
      '오후가 지나도 이 점심은 남아 있어요',
      '점심 한 끼가 나만의 메뉴 모음에 쏙',
      '오늘의 점심 식탁을 담아 뒀어요',
      '이날 점심이 궁금하면 여기서 꺼내 봐요',
      '메뉴 고민하는 날 다시 보면 좋겠어요',
      '점심시간의 작은 기록이 쌓였어요',
      '오늘 고른 메뉴를 잊지 않겠네요',
      '이 점심도 다음에 돌아볼 한 장이에요',
      '점심 사진 덕분에 오늘이 더 선명해요',
      '하루 한가운데, 한 끼의 기억을 남겼네요',
    ],
  },
  dinner: {
    pending: [
      '오늘 저녁 식탁은 어떤 모습인가요?',
      '저녁 메뉴도 한 장 담아 볼까요?',
      '하루 끝의 한 끼를 기억해 둬요',
      '오늘 고른 저녁 메뉴가 궁금해요',
      '저녁 한 끼를 담을 자리를 비워 뒀어요',
      '먹기 전 잠깐, 저녁 풍경 한 장 어때요?',
      '소박한 저녁도 좋은 기록이 돼요',
      '오늘의 저녁을 사진으로 만나 봐요',
      '익숙한 저녁 메뉴도 편하게 남겨요',
      '어떤 한 끼로 저녁을 보내고 있나요?',
      '저녁 식탁의 작은 순간을 담아 봐요',
      '오늘 저녁도 나만의 메뉴 모음에 쏙',
      '저녁 사진 한 장으로 기억을 더해 봐요',
      '하루가 가기 전에 저녁 메뉴도 남겨요',
      '저녁 한 끼의 풍경을 함께 모아 볼까요?',
    ],
    saved: [
      '오늘 저녁 메뉴, 잘 담아 뒀어요',
      '저녁 풍경이 앨범에 자리 잡았어요',
      '하루 끝의 한 끼를 기억할 수 있겠네요',
      '오늘 저녁은 이런 메뉴였군요',
      '저녁 식탁을 사진 한 장에 담았어요',
      '이 저녁도 나중에 꺼내 볼 수 있어요',
      '오늘의 저녁 메뉴는 잊지 않겠네요',
      '저녁 한 장이 오늘의 기억에 더해졌어요',
      '내일 봐도 반가울 저녁 기록이에요',
      '오늘 저녁의 작은 순간을 남겼네요',
      '저녁 메뉴도 나만의 식단 모음에 쏙',
      '하루가 지나도 이 한 끼는 남아 있어요',
      '오늘 저녁은 사진이 기억하고 있어요',
      '메뉴를 떠올리고 싶은 날 다시 꺼내 봐요',
      '저녁 식탁의 기억을 잘 챙겨 뒀어요',
    ],
  },
  // 기존 시간대 규칙의 간식 시간에도 장수 안내로 되돌아가지 않는다.
  snack: {
    pending: [
      '끼니 사이의 맛있는 순간도 남겨 봐요',
      '작은 간식도 오늘의 기억이 돼요',
      '잠깐의 간식시간, 한 장 담아 볼까요?',
      '오늘 고른 간식이 궁금해요',
      '한 입의 즐거움도 사진으로 기억해 둬요',
      '간식 사진도 편하게 모아 봐요',
    ],
    saved: [
      '끼니 사이의 작은 즐거움을 담았네요',
      '간식 메뉴도 앨범에 잘 담아 뒀어요',
      '잠깐의 간식시간이 한 장 남았어요',
      '오늘의 간식도 사진이 기억할게요',
      '작은 간식 하나, 기억 하나가 늘었네요',
      '이 간식도 나중에 꺼내 볼 수 있어요',
    ],
  },
};

const choices = new Map();
let choiceDay = '';

export function albumCaption(meal, done, day) {
  if (choiceDay !== day) {
    choices.clear();
    choiceDay = day;
  }
  const group = ALBUM_CAPTIONS[meal] || ALBUM_CAPTIONS.snack;
  const status = done ? 'saved' : 'pending';
  const key = `${meal}:${status}`;
  if (choices.has(key)) return choices.get(key);
  const storageKey = `timestamp:album-caption:${key}`;
  let previous = '';
  try { previous = localStorage.getItem(storageKey) || ''; } catch { /* 비공개 모드도 표시 */ }
  const pool = group[status].filter((text) => text !== previous);
  const text = pool[Math.floor(Math.random() * pool.length)];
  choices.set(key, text);
  try { localStorage.setItem(storageKey, text); } catch { /* 다음 실행의 중복 방지만 생략 */ }
  return text;
}

// 계절 문구는 달마다 유지한다. 음식 그림은 앱을 열 때 섞고, 그동안은
// 사진 수나 필터를 바꿔도 같은 자리의 그림이 유지되도록 한 벌을 사용한다.
export const SEASON_CAPTIONS = {
  spring: ['봄 햇살 아래 한 끼', '봄바람 곁의 도시락', '봄나물이 반가운 달', '딸기가 맛있는 계절', '따뜻한 봄날의 밥상', '꽃 피는 날의 식탁', '새 계절에 담은 한 끼', '봄볕처럼 따뜻하게', '산뜻하게 차린 식탁', '봄의 맛을 담은 기록'],
  summer: ['시원한 한 그릇의 계절', '수박이 맛있는 계절', '여름 입맛을 담은 기록', '햇살 긴 날의 식탁', '더운 날에도 든든하게', '제철 과일이 반가운 달', '여름밤에 남긴 한 끼', '시원한 메뉴가 생각날 때', '여름 식탁의 작은 기록', '한여름에 챙긴 한 끼'],
  autumn: ['선선한 날의 따뜻한 한 끼', '고구마가 맛있는 계절', '햅쌀이 반가운 식탁', '가을볕 아래 한 끼', '알록달록 제철의 맛', '따뜻한 밥이 반가운 달', '가을 식탁의 작은 기록', '천천히 깊어지는 가을맛', '선선해진 계절의 밥상', '가을 입맛을 담은 기록'],
  winter: ['따뜻한 한 끼가 반가운 달', '따끈한 국물이 생각날 때', '귤이 맛있는 계절', '겨울 식탁의 작은 기록', '추운 날에도 든든하게', '호호 불어 먹는 한 끼', '포근한 겨울의 밥상', '군고구마가 생각나는 달', '긴 겨울밤의 따뜻한 한 끼', '한겨울에 챙긴 따뜻함'],
};
export const ALBUM_FILL_FOODS = {
  odung: ['onigiri', 'bread', 'strawberry', 'pancake', 'croissant', 'peach', 'grapes', 'steamed-bun', 'omurice', 'sushi', 'avocado-toast', 'watermelon', 'corn'],
  perpeng: ['noodle', 'egg', 'icecream', 'dumpling', 'sweet-potato', 'bagel', 'cherries', 'pizza', 'pumpkin-soup', 'orange', 'macaron', 'sandwich', 'cookie'],
};
export function createAlbumDecor(family, random = Math.random) {
  const deck = [...ALBUM_FILL_FOODS[family]];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return (year, month, photoCount) => {
    const index = year * 12 + month - 1;
    const season = month >= 3 && month <= 5 ? 'spring' : month >= 6 && month <= 8 ? 'summer' : month >= 9 && month <= 11 ? 'autumn' : 'winter';
    const pool = SEASON_CAPTIONS[season];
    const caption = pool[(index + (season === 'autumn' ? 8 : 7)) % pool.length];
    const count = photoCount > 0 ? (3 - photoCount % 3) % 3 : 0;
    // 달마다 두 자리씩 배정해 가까운 달에서 같은 음식이 반복되지 않게 한다.
    const fills = Array.from({length: count}, (_, i) => `assets/art/fill/${family}-${deck[(index * 2 + i) % deck.length]}-v1.png`);
    return {caption, fills};
  };
}
