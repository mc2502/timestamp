// 기존 일러스트 자리의 후보만 관리한다. 캐릭터 설정·달력·운동/식사 의미 그림은 변경하지 않는다.
export const VARIANT_SLUGS = ["basic", "smile", "heart", "tired", "thoughtful", "music", "sunglasses", "casual-cap", "cherry-blossom", "summer", "maple", "santa", "strawberry", "peach", "banana", "mandarin", "camping", "photographer", "painter", "fishing", "baseball", "tennis", "skateboard", "golf", "shark", "orca", "turtle", "crab", "sheep", "lion", "fox", "deer", "hero", "princess", "wizard", "archer", "sphinx", "unicorn", "phoenix", "blue-dragon", "zeus", "poseidon", "hades", "athena", "cheerleader", "conductor", "barista", "angel", "general", "king", "runner", "explorer", "mentor", "sage", "inspector", "artisan", "scooter", "racer", "scholar", "doctor", "puzzle", "strategist", "communicator", "mc", "safety", "guardian", "scientist", "einstein", "polar-white", "midnight", "messenger", "farewell"];
export const FOOD_VARIANTS = ['strawberry', 'peach', 'banana', 'mandarin', 'barista'];
export const variantSrc = (family, slug) => `assets/art/variants/${family}-${slug}-v1.png`;
export const variantPoses = (family) => VARIANT_SLUGS.map(slug => variantSrc(family, slug));
export function welcomeVariants(month = new Date().getMonth() + 1) {
  const season = month >= 3 && month <= 5 ? 'cherry-blossom' : month >= 6 && month <= 8 ? 'summer' : month >= 9 && month <= 11 ? 'maple' : 'santa';
  return ['basic', 'smile', 'heart', 'music', 'casual-cap', 'photographer', 'painter', 'barista', 'cheerleader', season];
}
const safeStorage = () => { try { return globalThis.localStorage; } catch { return null; } };
// 단순 재렌더에서는 같은 선택. fresh는 새 사진·기존 재탭에서만 쓴다.
export function createArtPicker({storage = safeStorage(), random = Math.random} = {}) {
  const chosen = new Map();
  return (key, candidates, {fresh = false, avoid = null} = {}) => {
    if (!fresh && chosen.has(key)) return chosen.get(key);
    const storageKey = `timestamp:variant:${key}`;
    let previous = chosen.get(key);
    if (!previous) { try { previous = storage?.getItem(storageKey); } catch {} }
    let pool = candidates.filter(src => src !== previous && src !== avoid);
    if (!pool.length) pool = candidates.filter(src => src !== avoid);
    if (!pool.length) pool = candidates;
    const picked = pool[Math.floor(random() * pool.length)];
    chosen.set(key, picked);
    try { storage?.setItem(storageKey, picked); } catch {}
    return picked;
  };
}
export const pickArt = createArtPicker();
// 같은 월의 같은 장식 자리는 다음 실행에도 직전 그림과 겹치지 않는 순열을 쓴다.
export function shuffledFoodDeck(family, random = Math.random, storage = safeStorage()) {
  const key = `timestamp:variant:food-deck:${family}`;
  let previous = [];
  try { previous = JSON.parse(storage?.getItem(key) || '[]'); } catch {}
  const valid = Array.isArray(previous) && previous.length === FOOD_VARIANTS.length && new Set(previous).size === FOOD_VARIANTS.length && previous.every(x => FOOD_VARIANTS.includes(x));
  let deck;
  for (let attempt = 0; attempt < 12; attempt++) {
    deck = [...FOOD_VARIANTS];
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    if (!valid || deck.every((x, i) => x !== previous[i])) break;
  }
  if (valid && deck.some((x, i) => x === previous[i])) { const shift = 1 + Math.floor(random() * (deck.length - 1)); deck = previous.slice(shift).concat(previous.slice(0, shift)); }
  try { storage?.setItem(key, JSON.stringify(deck)); } catch {}
  return deck;
}
