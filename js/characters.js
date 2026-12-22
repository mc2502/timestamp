// 캐릭터(테마) 목록. 앱 곳곳에 나오는 캐릭터 그림은 모두 여기서 가져온다.
// 목록 순서 = 설정 화면 순서 = 번갈아 나오는 순서.
//
// 새 친구(예: 삼군이)를 더할 때
//  1. 그림이 다 모이면 아래 CHARACTERS 끝에 한 덩어리를 더한다 (오둥이 항목과 같은 칸을 모두 채운다).
//  2. styles.css: 알림 도장 색 · 얼굴 모양(.toast[data-family]), 당기기 색(.pull-refresh[data-family]),
//     달력에서 고른 날 색(.day[data-tone]).
//  3. sw.js: 미리 받아 둘 그림 목록.
//  기본으로 켜 둘지는 DEFAULT_CHARACTERS에서 정한다. 넣지 않으면 설정에서 고른 사람에게만 나온다.

export const MAX_CHARACTERS = 3;

const MEALS = ['breakfast', 'lunch', 'dinner', 'snack', 'full'];
const mealArt = (id) => Object.fromEntries(MEALS.map((m) => [m, `assets/art/meal/${id}-${m}.png`]));
const poses = (camera, list, id) => [camera, ...list.map((p) => `assets/poses/${id}-${p}.png`)];

export const CHARACTERS = [
  {
    id: 'odung',
    name: '오둥이',
    face: 'assets/mascots/odung-calendar-face-v7.png', // 스탬프 고르기 · 당기기 · 안내 옆 얼굴
    hero: 'assets/art/odung-hero.png', // 앱 아이콘과 같은 그림 (첫 화면 · 시작 화면 · 설정)
    empty: 'assets/art/odung-empty.png', // 빈 접시 (사진이 없는 끼니 · 날)
    album: 'assets/art/album/odung.png', // 카메라를 길게 누르면 뜨는 ‘앨범에서 고르기’
    send: 'assets/art/send/odung-v1.png', // 식단 보내기
    cake: 'assets/art/birthday/odung-cake-v1.png', // 생일 밥상
    meal: mealArt('odung'), // 밥상 카드: 아침 · 점심 · 저녁 · 간식 · 다 먹음
    calendar: { // 달력 도장
      smile: 'assets/art/calendar/odung-complete-smile-v4.png',
      wink: 'assets/art/calendar/odung-complete-wink-v4.png',
      miss: 'assets/art/calendar/odung-incomplete-v3.png',
      birthday: 'assets/art/birthday/odung-stamp-v1.png',
      christmas: 'assets/art/christmas/odung-stamp-v1.png',
    },
    // 사진 스탬프에 그때그때 다르게 나오는 모습
    poses: poses('assets/mascots/odung-camera-v3.png', ['summary', 'strength', 'running', 'stairs', 'pt', 'solo', 'fullbody'], 'odung'),
    // 앨범 빈칸 음식 (assets/art/fill/odung-<음식>-v1.png)
    foods: ['onigiri', 'bread', 'strawberry', 'pancake', 'croissant', 'peach', 'grapes', 'steamed-bun', 'omurice', 'sushi', 'avocado-toast', 'watermelon', 'corn'],
  },
  {
    id: 'perpeng',
    name: '퍼펭이',
    face: 'assets/mascots/perpeng-calendar-face-v4.png',
    hero: 'assets/art/perpeng-hero.png',
    empty: 'assets/art/perpeng-empty.png',
    album: 'assets/art/album/perpeng.png',
    send: 'assets/art/send/perpeng-v1.png',
    cake: 'assets/art/birthday/perpeng-cake-v1.png',
    meal: mealArt('perpeng'),
    calendar: {
      smile: 'assets/art/calendar/perpeng-complete-smile-v2.png',
      wink: 'assets/art/calendar/perpeng-complete-wink-v2.png',
      miss: 'assets/art/calendar/perpeng-incomplete-v1.png',
      birthday: 'assets/art/birthday/perpeng-stamp-v1.png',
      christmas: 'assets/art/christmas/perpeng-stamp-v1.png',
    },
    poses: poses('assets/mascots/perpeng-camera-v3.png', ['summary', 'running', 'stairs', 'pt', 'solo', 'fullbody', 'chest', 'arms'], 'perpeng'),
    foods: ['noodle', 'egg', 'icecream', 'dumpling', 'sweet-potato', 'bagel', 'cherries', 'pizza', 'pumpkin-soup', 'orange', 'macaron', 'sandwich', 'cookie'],
  },
  {
    id: 'samgun',
    name: '삼군이',
    face: 'assets/mascots/samgun-calendar-face-v1.png',
    hero: 'assets/art/samgun-hero.png',
    empty: 'assets/art/samgun-empty.png',
    album: 'assets/art/album/samgun.png',
    send: 'assets/art/send/samgun-v1.png',
    cake: 'assets/art/birthday/samgun-cake-v1.png',
    meal: mealArt('samgun'),
    calendar: {
      smile: 'assets/art/calendar/samgun-complete-smile-v1.png',
      wink: 'assets/art/calendar/samgun-complete-wink-v1.png',
      miss: 'assets/art/calendar/samgun-incomplete-v1.png',
      birthday: 'assets/art/birthday/samgun-stamp-v1.png',
      christmas: 'assets/art/christmas/samgun-stamp-v1.png',
    },
    poses: poses('assets/mascots/samgun-camera-v1.png', ['summary', 'pt', 'solo', 'fullbody', 'running', 'stairs', 'strength', 'chest', 'arms'], 'samgun'),
    foods: ['gimbap', 'hotdog', 'tteokbokki', 'bungeoppang', 'waffle', 'donut', 'salad', 'yogurt', 'chicken-skewer', 'apple', 'blueberry', 'kiwi', 'chestnut'],
  },
];

// 크리스마스 이브 · 당일에 무작위로 나오는 모습: 산타 · 수면 모자 · 눈놀이 · 파티
export const christmasPoses = (id) => [`assets/art/variants/${id}-santa-v1.png`, ...['breakfast', 'lunch', 'dinner'].map((meal) => `assets/art/christmas/${meal}-${id}-v1.png`)];

export const CHARACTER_IDS = CHARACTERS.map((c) => c.id);
const BY_ID = new Map(CHARACTERS.map((c) => [c.id, c]));
export const characterOf = (id) => BY_ID.get(id) || CHARACTERS[0];
export const isCharacter = (id) => BY_ID.has(id);

// 설정을 한 번도 바꾸지 않은 사람에게 나오는 친구들
export const DEFAULT_CHARACTERS = ['odung', 'perpeng'].filter(isCharacter);

// 저장된 선택을 정리한다: 없는 친구는 빼고, 목록 순서로, 최대 세 명. 비면 기본값.
export function pickCharacters(saved) {
  const chosen = Array.isArray(saved) ? CHARACTER_IDS.filter((id) => saved.includes(id)).slice(0, MAX_CHARACTERS) : [];
  return chosen.length ? chosen : [...DEFAULT_CHARACTERS];
}

// 고른 친구들이 목록 순서대로 돌아가며 나온다. 한 명이면 늘 그 친구.
export function nextCharacter(last, enabled) {
  const list = enabled.length ? enabled : DEFAULT_CHARACTERS;
  const n = CHARACTER_IDS.length;
  const from = CHARACTER_IDS.indexOf(last);
  for (let i = 1; i <= n; i++) {
    const id = CHARACTER_IDS[(from + i + n) % n];
    if (list.includes(id)) return id;
  }
  return list[0];
}

// 받침에 맞는 조사 (오둥이와 · 삼군이가 …)
const hasBatchim = (word) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
};
export const josa = (word, withB, withoutB) => word + (hasBatchim(word) ? withB : withoutB);

// 설정 화면 안내: 누가 어떻게 나오는지
export function charactersNote(enabled) {
  const names = enabled.map((id) => characterOf(id).name);
  if (names.length <= 1) return `${names[0] || CHARACTERS[0].name}만 나와요`;
  if (names.length === 2) return `${josa(names[0], '과', '와')} ${josa(names[1], '이', '가')} 번갈아 나와요`;
  return `${names.slice(0, -1).join(', ')}, ${josa(names[names.length - 1], '이', '가')} 번갈아 나와요`;
}
