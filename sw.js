// 버전 숫자는 scripts/bump-version.sh 가 올린다.
const VERSION = '180';
const CACHE = `timestamp-v${VERSION}`;
const ART_CACHE = 'timestamp-art-v1';
const SHELL = [
  './',
  './index.html',
  `./styles.css?v=${VERSION}`,
  `./manifest.webmanifest?v=${VERSION}`,
  `./js/app.js?v=${VERSION}`,
  `./js/format.js?v=${VERSION}`,
  `./js/exif.js?v=${VERSION}`,
  `./js/stamp.js?v=${VERSION}`,
  `./js/db.js?v=${VERSION}`,
  `./js/meal-order.js?v=${VERSION}`,
  `./js/backup.js?v=${VERSION}`,
  `./js/album-copy.js?v=${VERSION}`,
  `./js/calendar-copy.js?v=${VERSION}`,
  `./js/calendar-stamps.js?v=${VERSION}`,
  `./js/characters.js?v=${VERSION}`,
  `./js/releases.js?v=${VERSION}`,
  `./js/meal-transfer.js?v=${VERSION}`,
  `./js/meal-transfer-model.js?v=${VERSION}`,
  `./js/meal-transfer-store.js?v=${VERSION}`,
  `./js/meal-relay.js?v=${VERSION}`,
  './assets/art/send/odung-v1.png',
  './assets/art/send/perpeng-v1.png',
  './assets/art/send/samgun-v1.png',
  './assets/mascots/samgun-camera-v1.png',
  ...['summary', 'pt', 'solo', 'fullbody', 'running', 'stairs', 'strength', 'chest', 'arms'].map(pose => `./assets/poses/samgun-${pose}.png`),
  './assets/mascots/samgun-calendar-face-v1.png',
  './assets/art/samgun-hero.png',
  './assets/art/samgun-empty.png',
  './assets/art/stamp/samgun-smile.png',
  './assets/mascots/odung-camera-v3.png',
  './assets/mascots/perpeng-camera-v3.png',
  './assets/poses/odung-fullbody.png',
  './assets/poses/odung-pt.png',
  './assets/poses/odung-running.png',
  './assets/poses/odung-solo.png',
  './assets/poses/odung-stairs.png',
  './assets/poses/odung-strength.png',
  './assets/poses/odung-summary.png',
  './assets/poses/perpeng-arms.png',
  './assets/poses/perpeng-chest.png',
  './assets/poses/perpeng-fullbody.png',
  './assets/poses/perpeng-pt.png',
  './assets/poses/perpeng-running.png',
  './assets/poses/perpeng-solo.png',
  './assets/poses/perpeng-stairs.png',
  './assets/poses/perpeng-summary.png',
  './assets/mascots/odung-calendar-face-v7.png',
  './assets/mascots/perpeng-calendar-face-v4.png',
  './assets/art/odung-hero.png',
  './assets/art/perpeng-hero.png',
  './assets/art/odung-empty.png',
  './assets/art/perpeng-empty.png',
  './assets/art/seal-ring-rough.png',
  './assets/art/seal-disc-rough.png',
  './assets/art/calendar/ink-grain-v1.svg',
  './assets/art/birthday/cake-mark-v1.svg',
  ...['odung', 'perpeng', 'samgun'].flatMap(who => [
    `./assets/art/birthday/${who}-cake-v1.png`,
    `./assets/art/birthday/${who}-stamp-v1.png`,
  ]),
  ...['breakfast', 'lunch', 'dinner', 'snack'].map(meal => `./assets/art/birthday/slot-${meal}-v1.png`),
  ...Object.entries({ odung: { complete: 4, miss: 3 }, perpeng: { complete: 2, miss: 1 }, samgun: { complete: 1, miss: 1 } }).flatMap(([who, version]) => [
    ...['breakfast', 'lunch', 'dinner', 'full', 'snack'].map((m) => `./assets/art/meal/${who}-${m}.png`),
    ...['smile', 'wink'].map((f) => `./assets/art/calendar/${who}-complete-${f}-v${version.complete}.png`),
    `./assets/art/calendar/${who}-incomplete-v${version.miss}.png`,
  ]),
  ...['breakfast', 'lunch', 'dinner', 'snack', 'snack-2'].map((m) => `./assets/art/slot/${m}.png`),
  './assets/art/album/odung.png',
  './assets/art/album/perpeng.png',
  './assets/art/album/samgun.png',
  ...Object.entries({
    odung: ['onigiri', 'bread', 'strawberry', 'pancake', 'croissant', 'peach', 'grapes', 'steamed-bun', 'omurice', 'sushi', 'avocado-toast', 'watermelon', 'corn'],
    perpeng: ['noodle', 'egg', 'icecream', 'dumpling', 'sweet-potato', 'bagel', 'cherries', 'pizza', 'pumpkin-soup', 'orange', 'macaron', 'sandwich', 'cookie'],
    samgun: ['gimbap', 'hotdog', 'tteokbokki', 'bungeoppang', 'waffle', 'donut', 'salad', 'yogurt', 'chicken-skewer', 'apple', 'blueberry', 'kiwi', 'chestnut'],
  }).flatMap(([family, foods]) => foods.map(food => `./assets/art/fill/${family}-${food}-v1.png`)),
  `./assets/icons/icon-192.png?v=${VERSION}`,
  `./assets/icons/apple-touch-icon.png?v=${VERSION}`,
];

// 그림 내용 지문. scripts/art-hashes.mjs가 배포 때(bump-version.sh) 채운다. 손으로 고치지 않는다.
const ART_HASH = {
  'assets/art/album/odung.png': '04ebdeb66f0e',
  'assets/art/album/perpeng.png': 'badc585df962',
  'assets/art/album/samgun.png': '75f386f89af5',
  'assets/art/birthday/cake-mark-v1.svg': 'a6f381fe7fb1',
  'assets/art/birthday/odung-cake-v1.png': '7c54a7563711',
  'assets/art/birthday/odung-stamp-v1.png': '74e3857d5163',
  'assets/art/birthday/perpeng-cake-v1.png': '986b952ccea5',
  'assets/art/birthday/perpeng-stamp-v1.png': '5016d23bc34c',
  'assets/art/birthday/samgun-cake-v1.png': 'b058b78614e1',
  'assets/art/birthday/samgun-stamp-v1.png': '80495e8741b4',
  'assets/art/birthday/slot-breakfast-v1.png': 'd5f18bb21fd7',
  'assets/art/birthday/slot-dinner-v1.png': '3be5e710ad15',
  'assets/art/birthday/slot-lunch-v1.png': '7f5a231a9e15',
  'assets/art/birthday/slot-snack-v1.png': '07c6a16aae54',
  'assets/art/calendar/ink-grain-v1.svg': '86fc0d21d7ad',
  'assets/art/calendar/odung-complete-smile-v1.png': '332406da921f',
  'assets/art/calendar/odung-complete-smile-v2.png': 'a430a1b9f1b3',
  'assets/art/calendar/odung-complete-smile-v3.png': '7e091b275c4d',
  'assets/art/calendar/odung-complete-smile-v4.png': '709b6f8c461f',
  'assets/art/calendar/odung-complete-wink-v1.png': '262ff7e9c497',
  'assets/art/calendar/odung-complete-wink-v2.png': 'c2da9da7297f',
  'assets/art/calendar/odung-complete-wink-v3.png': 'aae0fad1566d',
  'assets/art/calendar/odung-complete-wink-v4.png': '08aa1228bcfe',
  'assets/art/calendar/odung-incomplete-v1.png': 'af09555df60c',
  'assets/art/calendar/odung-incomplete-v2.png': '8898fabefe3e',
  'assets/art/calendar/odung-incomplete-v3.png': 'aff77784d7bd',
  'assets/art/calendar/odung-thumb-v1.png': '70bd6a0de2d0',
  'assets/art/calendar/perpeng-complete-smile-v1.png': 'e89f64b3ab1a',
  'assets/art/calendar/perpeng-complete-smile-v2.png': '46cd735a3c00',
  'assets/art/calendar/perpeng-complete-wink-v1.png': '401f0a8e46ad',
  'assets/art/calendar/perpeng-complete-wink-v2.png': 'a2b9e77d4765',
  'assets/art/calendar/perpeng-incomplete-v1.png': 'd65bc70fa773',
  'assets/art/calendar/perpeng-thumb-v1.png': '31a5a1d2e159',
  'assets/art/calendar/samgun-complete-smile-v1.png': '99a9d78c343c',
  'assets/art/calendar/samgun-complete-wink-v1.png': '5e34e99af58d',
  'assets/art/calendar/samgun-incomplete-v1.png': 'cf31614f9628',
  'assets/art/fill/odung-avocado-toast-v1.png': 'fbb0669da29d',
  'assets/art/fill/odung-bread-v1.png': 'fc804d7a1411',
  'assets/art/fill/odung-corn-v1.png': 'b7395d93d52a',
  'assets/art/fill/odung-croissant-v1.png': 'a34206e885c0',
  'assets/art/fill/odung-grapes-v1.png': 'cee9546ee786',
  'assets/art/fill/odung-omurice-v1.png': '0402ef26fe3b',
  'assets/art/fill/odung-onigiri-v1.png': 'e5b90a34af10',
  'assets/art/fill/odung-pancake-v1.png': 'bec8a81017fc',
  'assets/art/fill/odung-peach-v1.png': 'cf07f5000b78',
  'assets/art/fill/odung-steamed-bun-v1.png': '5dee07edfb07',
  'assets/art/fill/odung-strawberry-v1.png': '1ed21a9a28ba',
  'assets/art/fill/odung-sushi-v1.png': 'bb15efad3391',
  'assets/art/fill/odung-watermelon-v1.png': 'c359d1683777',
  'assets/art/fill/perpeng-bagel-v1.png': 'a6dd56b3866a',
  'assets/art/fill/perpeng-cherries-v1.png': 'd2b9c99a369e',
  'assets/art/fill/perpeng-cookie-v1.png': '271055d60bd1',
  'assets/art/fill/perpeng-dumpling-v1.png': '4d13eef1f6f1',
  'assets/art/fill/perpeng-egg-v1.png': '5a24bcf45250',
  'assets/art/fill/perpeng-icecream-v1.png': 'a7c0d2d76d39',
  'assets/art/fill/perpeng-macaron-v1.png': '10fe42948615',
  'assets/art/fill/perpeng-noodle-v1.png': '535032f45771',
  'assets/art/fill/perpeng-orange-v1.png': 'c5cc8516e603',
  'assets/art/fill/perpeng-pizza-v1.png': 'd8542a2cd60b',
  'assets/art/fill/perpeng-pumpkin-soup-v1.png': '61f578b281b4',
  'assets/art/fill/perpeng-sandwich-v1.png': 'd11735228e4e',
  'assets/art/fill/perpeng-sweet-potato-v1.png': '3e98275f480c',
  'assets/art/fill/samgun-apple-v1.png': 'dfb8131d7580',
  'assets/art/fill/samgun-blueberry-v1.png': '58fc12200d79',
  'assets/art/fill/samgun-bungeoppang-v1.png': '1a637e1b87fb',
  'assets/art/fill/samgun-chestnut-v1.png': '5b0231aeb503',
  'assets/art/fill/samgun-chicken-skewer-v1.png': '80de03d0a703',
  'assets/art/fill/samgun-donut-v1.png': '4ceb9b7c334b',
  'assets/art/fill/samgun-gimbap-v1.png': '8a8298ed9c42',
  'assets/art/fill/samgun-hotdog-v1.png': '2a03a8ad67e1',
  'assets/art/fill/samgun-kiwi-v1.png': '1617405cf3b1',
  'assets/art/fill/samgun-salad-v1.png': '6bebf972c011',
  'assets/art/fill/samgun-tteokbokki-v1.png': '01b65a23ab2e',
  'assets/art/fill/samgun-waffle-v1.png': 'f70099bf609f',
  'assets/art/fill/samgun-yogurt-v1.png': '16e0917d6c46',
  'assets/art/meal/odung-breakfast.png': 'aeb7030e9444',
  'assets/art/meal/odung-dinner.png': '54fd9c53dc53',
  'assets/art/meal/odung-full.png': '8179ee54c968',
  'assets/art/meal/odung-lunch.png': '3c421e4baa42',
  'assets/art/meal/odung-snack.png': 'f8b24aece774',
  'assets/art/meal/perpeng-breakfast.png': '8816c11ec72c',
  'assets/art/meal/perpeng-dinner.png': '12d674117169',
  'assets/art/meal/perpeng-full.png': '0fe8aea53f02',
  'assets/art/meal/perpeng-lunch.png': '6b7b45f49508',
  'assets/art/meal/perpeng-snack.png': '11320ad94f98',
  'assets/art/meal/samgun-breakfast.png': 'b54ffc6e86f9',
  'assets/art/meal/samgun-dinner.png': '99c9ec4c8d74',
  'assets/art/meal/samgun-full.png': '6d73ab4888c4',
  'assets/art/meal/samgun-lunch.png': '7faf2f6b22a7',
  'assets/art/meal/samgun-snack.png': '3c491f112bd4',
  'assets/art/odung-empty.png': '4b7f1405f0be',
  'assets/art/odung-hero.png': '7da9b37a04a2',
  'assets/art/perpeng-empty.png': 'ec2037a757f9',
  'assets/art/perpeng-hero.png': '29f032dca72b',
  'assets/art/samgun-empty.png': 'ad090e05960e',
  'assets/art/samgun-hero.png': '60cbc7792f92',
  'assets/art/seal-disc-rough.png': '303af379e529',
  'assets/art/seal-ring-rough.png': '721578cf1869',
  'assets/art/send/odung-v1.png': '9a4947b5f3f0',
  'assets/art/send/perpeng-v1.png': '7f558bcd4a23',
  'assets/art/send/samgun-v1.png': '0d67fa2e14f4',
  'assets/art/slot/breakfast.png': '8428534a9978',
  'assets/art/slot/dinner.png': 'a416362bd7f9',
  'assets/art/slot/lunch.png': '15a5bbf0219f',
  'assets/art/slot/snack-2.png': '27abc82055d5',
  'assets/art/slot/snack.png': '6c491de649ae',
  'assets/art/stamp/odung-miss-hungry.png': '86f4a110e684',
  'assets/art/stamp/odung-miss-sad.png': 'e8860ceb0416',
  'assets/art/stamp/odung-smile.png': '71e9ba2be8cf',
  'assets/art/stamp/odung-wink.png': 'b9ec1c28dd51',
  'assets/art/stamp/odung-yum.png': 'b7744cfc17d2',
  'assets/art/stamp/perpeng-miss-hungry.png': 'e926f22f126a',
  'assets/art/stamp/perpeng-miss-sad.png': '20c3da495e07',
  'assets/art/stamp/perpeng-smile.png': '7f5037c681e5',
  'assets/art/stamp/perpeng-wink.png': '74d30ca77531',
  'assets/art/stamp/perpeng-yum.png': '445075884be6',
  'assets/art/stamp/samgun-smile.png': '8b092b320d34',
  'assets/mascots/odung-calendar-face-v7.png': '908c0f7e46eb',
  'assets/mascots/odung-camera-v2.png': '8a293f71d7e9',
  'assets/mascots/odung-camera-v3.png': '578d0ace9a04',
  'assets/mascots/perpeng-calendar-face-v4.png': 'fe62e86efc53',
  'assets/mascots/perpeng-camera-v2.png': '8ccba3d1eb32',
  'assets/mascots/perpeng-camera-v3.png': '0af9dd8b3ff9',
  'assets/mascots/samgun-calendar-face-v1.png': '39f6844a6bab',
  'assets/mascots/samgun-camera-v1.png': '3894ecf6b222',
  'assets/poses/odung-fullbody.png': '31affb22788c',
  'assets/poses/odung-pt.png': '6e2eabb384e5',
  'assets/poses/odung-running.png': 'b617c6f7ec59',
  'assets/poses/odung-solo.png': 'd92ca4201248',
  'assets/poses/odung-stairs.png': '900390a69f74',
  'assets/poses/odung-strength.png': '4b32b92ca52f',
  'assets/poses/odung-summary.png': 'f568dd98b64c',
  'assets/poses/perpeng-arms.png': '9636f9f5d737',
  'assets/poses/perpeng-chest.png': '6935058aaf8e',
  'assets/poses/perpeng-fullbody.png': '3df7900fb1c1',
  'assets/poses/perpeng-pt.png': '9bc63f8140ac',
  'assets/poses/perpeng-running.png': '13243b7afcb7',
  'assets/poses/perpeng-solo.png': 'a6fbf41aebf7',
  'assets/poses/perpeng-stairs.png': 'cffb5630ba63',
  'assets/poses/perpeng-summary.png': '1150a0a17639',
  'assets/poses/samgun-arms.png': '9eafc479e571',
  'assets/poses/samgun-chest.png': '0b7e6bfb280a',
  'assets/poses/samgun-fullbody.png': '1ef2236f1995',
  'assets/poses/samgun-pt.png': '80e77e936d97',
  'assets/poses/samgun-running.png': 'c48193195574',
  'assets/poses/samgun-solo.png': '783b9f883ee2',
  'assets/poses/samgun-stairs.png': 'b13c05970d41',
  'assets/poses/samgun-strength.png': '910378fe30f5',
  'assets/poses/samgun-summary.png': 'bd18c3c05c47',
};

// 주소에 ?v= 가 없는 assets/ 파일만 그림 캐시에 둔다. (?v= 아이콘은 버전 캐시로)
const scopePath = new URL(self.registration.scope).pathname;
const artPath = (url) => (url.origin === self.location.origin && !url.search && url.pathname.startsWith(`${scopePath}assets/`)
  ? url.pathname.slice(scopePath.length) : null);

// 지문을 응답 머리에 붙여 저장한다. 다음 배포에서 지문이 같으면 다시 받지 않는다.
async function putArt(cache, req, res, path) {
  const hash = ART_HASH[path];
  if (!hash) { await cache.put(req, res); return; }
  const headers = new Headers(res.headers);
  headers.set('x-art-hash', hash);
  await cache.put(req, new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers }));
}

// 코드와 첫 화면은 같은 버전으로 설치. 그림은 내용(지문)이 바뀐 것만 새로 받는다.
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(CACHE);
    const art = await caches.open(ART_CACHE);
    await Promise.all(SHELL.map(async (path) => {
      const req = new Request(new URL(path, self.registration.scope));
      const key = artPath(new URL(req.url));
      if (key) {
        const hit = await art.match(req);
        if (hit && (!ART_HASH[key] || hit.headers.get('x-art-hash') === ART_HASH[key])) return;
      }
      const res = await fetch(req, { cache: 'reload' });
      if (!res.ok) throw new Error(`Install failed: ${path}`);
      if (key) await putArt(art, req, res, key);
      else await shell.put(req, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // 저장 중인 이전 화면도 모듈을 읽을 수 있게 바로 전 버전은 남긴다.
    const previous = `timestamp-v${Number(VERSION) - 1}`;
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => /^timestamp-v\d+$/.test(k) && ![CACHE, previous].includes(k)).map((k) => caches.delete(k)));
    // 그림 캐시 정리: 예전에 쌓인 ?v= 아이콘과 더 이상 배포하지 않는 그림. 다른 곳(글꼴 CDN) 파일은 둔다.
    const art = await caches.open(ART_CACHE);
    const shipped = Object.keys(ART_HASH).length > 0;
    await Promise.all((await art.keys()).map((req) => {
      const url = new URL(req.url);
      if (url.origin !== self.location.origin) return null;
      const stale = url.search || (shipped && !ART_HASH[artPath(url)]);
      return stale ? art.delete(req) : null;
    }));
    await self.clients.claim();
  })());
});

async function network(req, ms = 2800) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin', signal: controller.signal });
    const body = await res.arrayBuffer(); // 헤더 뒤 본문이 멈추는 경우에도 같은 제한 시간을 적용
    const headers = new Headers(res.headers);
    headers.delete('content-encoding');
    headers.delete('content-length');
    return new Response(body, { status: res.status, statusText: res.statusText, headers });
  } finally { clearTimeout(timer); }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && url.hostname !== 'cdn.jsdelivr.net') return;
  // 버전 확인 요청은 저장하지 않고, 실패해도 예전 HTML을 최신으로 반환하지 않는다.
  if (sameOrigin && url.searchParams.has('check')) {
    event.respondWith(network(req).catch(() => Response.error()));
    return;
  }
  event.respondWith((async () => {
    if (req.mode === 'navigate') {
      const key = new URL('index.html', self.registration.scope).href;
      const shell = await caches.open(CACHE);
      try {
        const res = await network(req);
        if (!res.ok) throw new Error('Navigation failed');
        // 다른 버전 HTML로 이 버전의 오프라인 첫 화면을 덮어쓰지 않는다.
        const html = await res.clone().text();
        if (/app\.js\?v=(\d+)/.exec(html)?.[1] === VERSION) await shell.put(key, res.clone());
        return res;
      } catch { return await shell.match(key) || Response.error(); }
    }
    const key = artPath(url);
    const cache = await caches.open(key || !sameOrigin ? ART_CACHE : CACHE);
    const hit = await cache.match(req) || await caches.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (key && res.ok) await putArt(cache, req, res.clone(), key);
    else if (res.ok || res.type === 'opaque') await cache.put(req, res.clone());
    return res;
  })().catch(() => Response.error()));
});
