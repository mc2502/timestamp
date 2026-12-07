// 기존 일러스트 자리의 후보만 관리한다. 캐릭터 설정·달력·운동/식사 의미 그림은 변경하지 않는다.
export const VARIANT_SLUGS = ["basic", "smile", "heart", "tired", "thoughtful", "music", "sunglasses", "casual-cap", "cherry-blossom", "summer", "maple", "santa", "strawberry", "peach", "banana", "mandarin", "camping", "photographer", "painter", "fishing", "baseball", "tennis", "skateboard", "golf", "shark", "orca", "turtle", "crab", "sheep", "lion", "fox", "deer", "hero", "princess", "wizard", "archer", "sphinx", "unicorn", "phoenix", "blue-dragon", "zeus", "poseidon", "hades", "athena", "cheerleader", "conductor", "barista", "angel", "general", "king", "runner", "explorer", "mentor", "sage", "inspector", "artisan", "scooter", "racer", "scholar", "doctor", "puzzle", "strategist", "communicator", "mc", "safety", "guardian", "scientist", "einstein", "polar-white", "midnight", "messenger", "farewell"];
// 장식 자리와 사진 포즈 모두 같은 72종을 사용한다.
export const FOOD_VARIANTS = VARIANT_SLUGS;
export const variantSrc = (family, slug) => `assets/art/variants/${family}-${slug}-v1.png`;
export const variantPoses = (family) => VARIANT_SLUGS.map(slug => variantSrc(family, slug));
export const welcomeVariants = () => [...VARIANT_SLUGS];
const safeStorage = () => { try { return globalThis.localStorage; } catch { return null; } };
const shuffle = (values, random) => {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
const samePool = (left, right) => Array.isArray(left) && left.length === right.length && left.every((value, i) => value === right[i]);
// 가족·자리별로 72종을 한 번씩 뽑고 다시 섞는다. 남은 순서는 다음 실행에도 이어 쓴다.
// 단순 재렌더에서는 같은 선택. fresh는 새 사진·기존 재탭에서만 쓴다.
export function createArtPicker({storage = safeStorage(), random = Math.random} = {}) {
  const chosen = new Map(), bags = new Map();
  return (key, candidates, {fresh = false, avoid = null} = {}) => {
    const pool = [...new Set(candidates)];
    if (!pool.length) return null;
    if (!fresh && chosen.has(key) && pool.includes(chosen.get(key))) return chosen.get(key);
    const storageKey = `timestamp:variant:${key}`;
    let bag = bags.get(key);
    if (!bag) {
      let saved, previous;
      try { const raw = storage?.getItem(storageKey); previous = raw; saved = JSON.parse(raw || 'null'); } catch {}
      const valid = saved?.version === 2 && samePool(saved.candidates, pool)
        && Array.isArray(saved.remaining) && new Set(saved.remaining).size === saved.remaining.length
        && saved.remaining.every(value => pool.includes(value)) && pool.includes(saved.last);
      bag = valid ? saved : {version: 2, candidates: pool, remaining: [], last: pool.includes(saved?.last) ? saved.last : previous};
    }
    if (!samePool(bag.candidates, pool)) bag = {version: 2, candidates: pool, remaining: [], last: bag.last};
    if (!bag.remaining.length) bag.remaining = shuffle(pool, random);
    // 보류한 후보는 버리지 않는다. 가능한 다음 후보와 순서만 바꿔 한 바퀴의 누락을 막는다.
    let index = bag.remaining.findIndex(value => value !== bag.last && value !== avoid);
    if (index < 0) index = bag.remaining.findIndex(value => value !== avoid);
    if (index < 0) index = 0; // 후보가 하나뿐이거나 마지막 후보를 avoid로 지정한 경우
    const [picked] = bag.remaining.splice(index, 1);
    bag.last = picked;
    bags.set(key, bag);
    chosen.set(key, picked);
    try { storage?.setItem(storageKey, JSON.stringify(bag)); } catch {}
    return picked;
  };
}
export const pickArt = createArtPicker();
// 앨범도 한 벌을 세션 동안 고정한다. 섞인 72칸을 한 칸씩 돌려 같은 월의 같은
// 자리에서 72종을 모두 보기 전에는 반복하지 않는다. 다음 바퀴도 직전 자리와 겹치지 않는다.
export function shuffledFoodDeck(family, random = Math.random, storage = safeStorage()) {
  const key = `timestamp:variant:food-deck:${family}`;
  let saved;
  try { saved = JSON.parse(storage?.getItem(key) || 'null'); } catch {}
  const isDeck = values => Array.isArray(values) && values.length === VARIANT_SLUGS.length
    && new Set(values).size === VARIANT_SLUGS.length && values.every(value => VARIANT_SLUGS.includes(value));
  const valid = saved?.version === 2 && isDeck(saved.deck) && Number.isInteger(saved.offset)
    && saved.offset >= 0 && saved.offset < VARIANT_SLUGS.length;
  let deck = valid ? saved.deck : null, offset = valid ? saved.offset : 0;
  if (!deck) {
    const previous = isDeck(saved?.last) ? saved.last : isDeck(saved) ? saved : null;
    for (let attempt = 0; attempt < 12; attempt++) {
      deck = shuffle(VARIANT_SLUGS, random);
      if (!previous || deck.every((value, i) => value !== previous[i])) break;
    }
    if (previous && deck.some((value, i) => value === previous[i])) {
      const shift = 1 + Math.floor(random() * (deck.length - 1));
      deck = previous.slice(shift).concat(previous.slice(0, shift));
    }
  }
  const result = deck.slice(offset).concat(deck.slice(0, offset));
  try { storage?.setItem(key, JSON.stringify({version: 2, deck, offset: offset + 1, last: result})); } catch {}
  return result;
}
