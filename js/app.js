import {
  WEEKDAYS, MEALS, fmtClock, monthDay, dayKey, fromDayKey, fileStamp,
  relDay, mealLabel, mealFor, toLocalInput, fromLocalInput, keepPhrases,
} from './format.js?v=196';
import { readExifDate } from './exif.js?v=196';
import { drawStamp, characterBox, SEAL_RING, SEAL_DISC, STYLES, COLORS, styleUsesColor } from './stamp.js?v=196';
import * as db from './db.js?v=196';
import { mealOrderIssue } from './meal-order.js?v=196';
import { albumCaption, createAlbumDecor } from './album-copy.js?v=196';
import { calendarCaption } from './calendar-copy.js?v=196';
import { createBackup, readBackup } from './backup.js?v=196';
import { RELEASES, APP_VERSION } from './releases.js?v=196';
import { initMealTransfer } from './meal-transfer.js?v=196';
import { createMealRelay } from './meal-relay.js?v=196';
import { assignCompletionStamps, calendarStamp, calendarStampAngle, festivalOf, canSelectCalendarDay } from './calendar-stamps.js?v=196';
import { variantSrc, variantPoses, welcomeVariants, pickArt } from './character-variants.js?v=196';
import { christmasPoses, CHARACTERS, MAX_CHARACTERS, isCharacter, pickCharacters, nextCharacter, charactersNote, josa } from './characters.js?v=196';

// 캐시 갱신용 번호. 사용자에게 보여 주는 버전은 releases.js에서 관리한다.
const APP_BUILD = '196';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 새 저장본만 1080~1440px JPEG로 만든다. 이미 보관한 사진은 다시 압축하지 않는다.
const OUT_MIN = 1080;
const OUT_MAX = 1440;
const MAX_ZOOM = 3;
const JPEG_QUALITY = 0.85;
const RELAUNCH_AFTER = 3 * 60 * 1000; // 이만큼 쉬었다 돌아오면 ‘앱 열면 바로 카메라’를 다시 띄운다

/* ── 이 기기에만 남는 값 ── */

const local = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* 저장 못 해도 동작에는 지장 없음 */ } },
};

const SETTINGS_KEY = 'timestamp:settings';
const settings = {
  launchCamera: false,
  instantSave: false,
  photoTime: true, // 사진에 남은 촬영 시각(EXIF)을 쓴다. 끄면 지금 시각
  effects: true,
  stampStyle: null, // 마지막에 고른 스탬프 종류. 캐릭터였으면 열 때마다 고른 친구 중 무작위 (즉시 저장도 같다)
  stampColor: 'white',
  characters: null, // 설정에서 고른 캐릭터 (최대 세 명, 목록 순서). 없으면 기본 친구들
};
try { Object.assign(settings, JSON.parse(local.get(SETTINGS_KEY) || '{}')); } catch { /* 기본값 사용 */ }
if (!COLORS[settings.stampColor]) settings.stampColor = 'white';
const saveSettings = () => local.set(SETTINGS_KEY, JSON.stringify(settings));

/* ── 마스코트: 설정에서 고른 친구들이 앱을 열 때마다 돌아가며 나온다 (한 명이면 늘 그 친구) ── */

// 그림은 모두 js/characters.js에 있다 (얼굴 · 대표 그림 · 빈 접시 · 앨범 · 밥상 · 도장 · 포즈 …)
const ART = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
// 캐릭터 스탬프에 그때그때 다르게 나오는 모습들
const POSES = Object.fromEntries(CHARACTERS.map((c) => [c.id, variantPoses(c.id)]));
const shownCharacters = () => pickCharacters(settings.characters);

function chooseFamily() {
  const next = nextCharacter(local.get('timestamp:family'), shownCharacters());
  local.set('timestamp:family', next);
  return next;
}

const FILTERS = [['all', '전체'], ...MEALS];

const state = {
  family: chooseFamily(),
  chars: {}, // 카메라 든 오둥이·퍼펭이 (캐릭터 스탬프에 쓴다)
  records: [],
  thumbUrls: new Map(),
  fresh: new Set(),
  dbOk: true,
  loaded: false,
  view: 'album',
  filter: FILTERS.some(([id]) => id === local.get('timestamp:filter')) ? local.get('timestamp:filter') : 'all',
  month: null,
  selectedDay: null,
  todayKey: dayKey(new Date()),
  hiddenAt: 0,
};
const art = () => ART[state.family] || ART[CHARACTERS[0].id]; // 지금 나와 있는 친구의 그림
let albumMonthDecor = createAlbumDecor(state.family);
let mealTransfer;
// 이브 · 당일에는 고른 친구들의 크리스마스 그림이 섞여 나온다. 한 바퀴를 다 돌기 전에는 같은 그림이 다시 나오지 않는다.
const christmasArt = (slot, fresh) => pickArt(`christmas:${slot}`, shownCharacters().flatMap(christmasPoses), { fresh });
function applyDecorativeArt(fresh = false) {
  const family = state.family;
  const christmas = FESTIVALS[festivalOf(state.todayKey)]?.theme === 'christmas';
  for (const [selector, slot] of [['#album-intro .hero-main', 'welcome'], ['.today-hero', 'today']]) {
    const img = $(selector);
    img.dataset.variantFallback = art().hero;
    img.src = christmas ? christmasArt(slot, fresh) : pickArt(`${family}:${slot}`, welcomeVariants().map(slug => variantSrc(family, slug)));
  }
}
// 모든 기존 기능 그림의 오류 처리는 그대로 두고, 새 후보에만 기존 그림 대체를 적용한다.
document.addEventListener('error', event => {
  const img = event.target;
  if (img instanceof HTMLImageElement && img.dataset.variantFallback) {
    const fallback = img.dataset.variantFallback;
    delete img.dataset.variantFallback;
    img.src = fallback;
  }
}, true);


// 캐릭터 스탬프가 기본: 처음이거나 예전 ‘마스코트’를 쓰던 사람은 그날의 캐릭터로 시작한다
if (!settings.charDefault || !STYLES.some((s) => s.id === settings.stampStyle)) {
  settings.stampStyle = state.family;
  settings.charDefault = true;
  local.set(SETTINGS_KEY, JSON.stringify(settings));
}

// 새로고침(당기기 · 새 버전 자동 적용)해도 보던 자리로 돌아온다. 앱을 새로 켜면 앨범부터.
const PLACE_KEY = 'timestamp:place';
function rememberPlace() {
  if (!state.month) return;
  const place = { view: state.view, month: state.month.getTime(), day: state.selectedDay, y: Math.round(window.scrollY) };
  try { sessionStorage.setItem(PLACE_KEY, JSON.stringify(place)); } catch { /* 못 남겨도 동작에는 지장 없음 */ }
}
function recallPlace() {
  try { return JSON.parse(sessionStorage.getItem(PLACE_KEY) || 'null'); } catch { return null; }
}
let activeWork = 0;
let reloadHolds = 0;
let pendingReload = false;
let reloadTimer = null;
let pickingFile = false;
function beginWork() { activeWork++; }
function endWork() {
  activeWork = Math.max(0, activeWork - 1);
  resumeReload();
}
// A background lookup must survive app updates without disabling photo controls.
function holdReload() {
  reloadHolds++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    reloadHolds--;
    resumeReload();
  };
}
function resumeReload() {
  if (!pendingReload || activeWork || reloadHolds || pickingFile || openSheets.length || reloadTimer !== null) return;
  reloadTimer = setTimeout(() => {
    reloadTimer = null;
    if (pendingReload) reload();
  }, 1500);
}
function reload() {
  if (activeWork || reloadHolds || pickingFile || openSheets.length) { pendingReload = true; return; }
  pendingReload = false;
  clearTimeout(reloadTimer); reloadTimer = null;
  rememberPlace();
  location.reload();
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ── 시작 ── */

async function init() {
  document.documentElement.dataset.family = state.family;
  $$('[data-art]').forEach((img) => { img.src = art()[img.dataset.art]; });
  applyDecorativeArt();
  const now = new Date();
  state.month = new Date(now.getFullYear(), now.getMonth(), 1);
  state.selectedDay = dayKey(now);
  const place = recallPlace();
  if (place) {
    if (Number.isFinite(place.month)) state.month = clampMonth(new Date(place.month));
    if (/^\d{4}-\d{2}-\d{2}$/.test(place.day || '') && place.day >= dayKey(FIRST_MONTH)) state.selectedDay = place.day;
    if (place.view === 'calendar') showView('calendar', { keepScroll: true });
  }

  bindEvents();
  bindPull();
  bindScrollState();
  bindEditor();
  bindViewer();
  fillSettings();
  renderAll();
  $('#app-version').textContent = `버전 ${APP_VERSION}`;
  renderReleaseNotes();
  window.__tsBooted = true;
  try { sessionStorage.removeItem('timestamp:healed'); } catch { /* 없어도 된다 */ }
  charsReady();
  fontsReady();
  await loadRecords();
  renderAll();
  if (settings.launchCamera) openLaunch();
  if (place?.y > 0) window.scrollTo({ top: place.y });
  window.addEventListener('pagehide', rememberPlace);

  setInterval(() => tick(), 15000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { state.hiddenAt = Date.now(); rememberPlace(); return; }
    tick();
    freshFestivalArt();
    checkForUpdate();
    if (settings.launchCamera && !openSheets.length && !activeWork && !pickingFile && state.hiddenAt && Date.now() - state.hiddenAt > RELAUNCH_AFTER) openLaunch();
  });
  setTimeout(checkForUpdate, 3000);

  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      swSwapped = true;
      if (awaitingUpdate) reload();
    });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

// 앱으로 돌아올 때마다 새 버전이 있는지 보고, 있으면 그 자리에서 새로 불러온다.
// (홈 화면 앱은 켜 둔 채로 돌아오면 예전 화면이 그대로 남아 있기 때문)
let checkingUpdate = false;
async function checkForUpdate() {
  if (checkingUpdate || navigator.onLine === false) return;
  checkingUpdate = true;
  try {
    const res = await fetch(`index.html?check=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(3500) });
    const html = res.ok ? await res.text() : '';
    const latest = /app\.js\?v=(\d+)/.exec(html)?.[1];
    if (latest && latest !== APP_BUILD && !refreshing) applyUpdate();
  } catch { /* 확인 못 해도 지금 버전으로 계속 쓴다 */ }
  checkingUpdate = false;
}

// 서비스 워커가 새 버전을 다 받아 자리를 바꾼 뒤에 새로 불러온다.
// 바로 새로고침하면, 느린 망에서는 첫 화면이 저장본(예전 버전)으로 다시 열려 새로고침이 되풀이된다.
let swSwapped = false;
let awaitingUpdate = false;
function applyUpdate() {
  const sw = navigator.serviceWorker;
  if (!sw?.controller || swSwapped) { reload(); return; }
  awaitingUpdate = true;
  sw.getRegistration().then((reg) => reg?.update()).catch(() => { /* 다음 확인 때 다시 */ });
}

// 현재 쓰는 포즈만 기다린다. 느리거나 실패한 그림은 다음 선택 때 다시 받을 수 있다.
const imageJobs = new Map();
function loadArt(src, done = () => {}) {
  if (!imageJobs.has(src)) {
    const job = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { resolve(img); schedulePreview(); };
      img.onerror = () => { imageJobs.delete(src); resolve(null); };
      img.src = src;
    });
    imageJobs.set(src, job);
  }
  return imageJobs.get(src).then(img => { if (img) done(img); return img; });
}
const poseJobs = new Map();
function loadPose(who, i) {
  if (state.chars[who]?.[i]) return Promise.resolve(state.chars[who][i]);
  const key = `${who}:${i}`;
  if (!poseJobs.has(key)) {
    const fallback = loadArt(ART[who].poses[0]);
    const selected = loadArt(POSES[who][i]).then(img => img || fallback);
    // 느리거나 오프라인이면 기존 카메라 그림을 먼저 사용한다. 늦게 온 후보로 바꾸지 않는다.
    const job = Promise.race([selected, wait(1800).then(() => fallback)]).then(img => {
      if (img) { (state.chars[who] ||= [])[i] = img; schedulePreview(); }
      else poseJobs.delete(key);
      return img;
    });
    poseJobs.set(key, job);
  }
  return poseJobs.get(key);
}
function charsReady(pick = { [state.family]: 0 }) {
  const jobs = [
    loadArt('assets/art/seal-ring-rough.png', (img) => { SEAL_RING.img = img; }),
    loadArt('assets/art/seal-disc-rough.png', (img) => { SEAL_DISC.img = img; }),
    ...Object.entries(pick).map(([who, i]) => loadPose(who, i)),
  ];
  return Promise.race([Promise.all(jobs), wait(2500)]);
}

// 지금 보이는 친구들마다 무작위 모습 하나씩
const posePick = () => Object.fromEntries(shownCharacters().map((who) => [who, randomPose(who)]));
// 스탬프 화면을 열 때마다 고른 친구들 중 한 명을 무작위로 고른다. 바로 전에 나온 친구는 빼서
// 연달아 같은 친구가 나오지 않는다 (둘이면 번갈아, 셋이면 나머지 둘 중 하나). 한 명이면 늘 그 친구.
// 마지막에 글자 스탬프(기본 · 캡슐 · 없음 등)를 골랐으면 그것을 그대로 쓴다.
const stampStyleNow = () => {
  const last = settings.stampStyle;
  if (last && !isCharacter(last)) return last;
  const shown = shownCharacters();
  const pool = shown.length > 1 ? shown.filter((id) => id !== last) : shown;
  const pick = pool[Math.floor(Math.random() * pool.length)] || state.family;
  settings.stampStyle = pick; // 다음에 열 때 이 친구를 뺀다
  saveSettings();
  return pick;
};

// 무작위로 한 모습. 바로 전과 같은 모습은 피한다.
function randomPose(who, avoid = -1) {
  const picked = pickArt(`${who}:photo`, POSES[who], {fresh:true, avoid:POSES[who][avoid]});
  return POSES[who].indexOf(picked);
}

function poseImages(pick, displayed = {}) {
  const out = {};
  for (const who of Object.keys(POSES)) {
    out[who] = state.chars[who]?.[pick[who]] || displayed[who] || null;
  }
  return out;
}

// 캔버스에 쓸 글꼴을 미리 받아 둔다
let fontsLoading = null;
function fontsReady() {
  if (!document.fonts?.load) return Promise.resolve();
  if (!fontsLoading) {
    const sample = '0123456789:() ·년월일화수목금토오전후아침점심저녁간식사';
    const family = '"Pretendard Variable"';
    fontsLoading = Promise.race([
      Promise.all([600, 700, 800].map((w) => document.fonts.load(`${w} 44px ${family}`, sample))),
      wait(2500),
    ]).catch(() => {});
  }
  return fontsLoading;
}

async function loadRecords() {
  try {
    const list = await db.all();
    state.records = list.sort((a, b) => a.takenAt - b.takenAt);
    state.dbOk = true;
  } catch {
    state.dbOk = false;
  } finally { state.loaded = true; }
}

function tick() {
  const key = dayKey(new Date());
  if (key !== state.todayKey) {
    if (state.selectedDay === state.todayKey) {
      state.selectedDay = key;
      const now = new Date();
      state.month = new Date(now.getFullYear(), now.getMonth(), 1); // 자정에 달이 바뀌면 달력도 이번 달로
    }
    state.todayKey = key;
    applyDecorativeArt(); // 기념일이 시작되거나 끝나면 오늘 카드 그림도
    renderAll();
  }
  renderTodayCard(state.records.length > 0, state.todayKey); // 끼니가 바뀌면 오늘 카드 문구도
  mealTransfer?.updateEntry(); // 저녁 6시가 되면 보내기 버튼도
  paintSendMarks(); // 달력 표시도 같은 시각에
}

/* ── 셔터 소리 · 스탬프 효과 ── */

let audioCtx = null;

// 아이폰은 손가락으로 누른 순간에만 소리를 켤 수 있다
function unlockAudio() {
  if (!settings.effects) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch {
    audioCtx = null;
  }
}

// ‘탁’ 하는 도장 소리: 낮게 떨어지는 울림 + 짧은 마찰음
function playStampSound() {
  if (!settings.effects || !audioCtx || audioCtx.state !== 'running') return;
  const t = audioCtx.currentTime + 0.01;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(190, t);
  osc.frequency.exponentialRampToValueAtTime(58, t + 0.13);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.55, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + 0.2);

  const len = Math.floor(audioCtx.sampleRate * 0.045);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const noise = audioCtx.createBufferSource();
  noise.buffer = buf;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1700;
  const ngain = audioCtx.createGain();
  ngain.gain.value = 0.28;
  noise.connect(filter).connect(ngain).connect(audioCtx.destination);
  noise.start(t);
}

const easeOutBack = (p) => {
  const c1 = 1.70158;
  return 1 + (c1 + 1) * (p - 1) ** 3 + c1 * (p - 1) ** 2;
};

/* ── 당겨서 새로고침 (PT Note와 같은 방식) ──
   스크롤과 위 · 아래 끝의 탄성은 아이폰 기본 그대로 둔다(화면을 직접 움직이지 않는다).
   맨 위에서 아래로 당기는 손가락 거리만 지켜보다가, 충분히 당긴 채 놓으면 새로고침한다.
   알약은 상태 표시줄 아래 제자리에서 당기는 만큼 나타나고, 다음 마스코트 얼굴이 굴러 들어온다.
   홈 화면 앱에서만 (사파리에서는 사파리의 당겨서 새로고침이 있다) */

const PULL_READY = 96; // 손가락이 이만큼 내려오면 놓을 준비 (PT Note와 같다)
let refreshing = false;
let pillTimer = 0;
const standaloneMode = window.matchMedia?.('(display-mode: standalone)');
const isStandalone = () => navigator.standalone === true || Boolean(standaloneMode?.matches);

function setRefreshState(s) {
  if (s) document.documentElement.dataset.refreshState = s;
  else delete document.documentElement.dataset.refreshState;
}

function showPill(opacity) {
  const pill = $('#pull');
  clearTimeout(pillTimer);
  pill.hidden = false;
  pill.style.transition = 'none';
  pill.style.opacity = String(opacity);
}

// 알약을 흐리게 지운 뒤 숨긴다
function hidePillSoon() {
  clearTimeout(pillTimer);
  const pill = $('#pull');
  pill.style.transition = 'opacity .2s ease-out';
  pill.style.opacity = '0';
  pillTimer = setTimeout(() => {
    if (refreshing || document.documentElement.dataset.refreshState) return;
    pill.hidden = true;
    for (const prop of ['opacity', 'transition']) pill.style.removeProperty(prop);
  }, reducedMotion() ? 0 : 220);
}

// 맨 위에서는 헤더가 투명, 사진이 밑으로 지나가면 유리 + 가는 선
function bindScrollState() {
  const root = document.documentElement;
  let queued = false;
  const update = () => {
    queued = false;
    const head = $('.view:not([hidden]) .page-head');
    root.classList.toggle('is-scrolled', window.scrollY > (head ? head.offsetHeight - 2 : 2));
  };
  window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

// 당기면 다음에 올 친구 (한 명만 골랐으면 그 친구)
function updatePullTarget() {
  const pill = $('#pull');
  const next = nextCharacter(state.family, shownCharacters());
  pill.dataset.family = next;
  $('#pull-face').src = ART[next].face;
  pill.refreshLabel = `${ART[next].name} 오는 중`;
}

function bindPull() {
  const pill = $('#pull');
  const label = $('#pull-label');
  updatePullTarget();

  let gesture = null;
  const atTop = () => window.scrollY <= 1; // 아이폰이 위로 늘어나는 동안엔 음수
  const settle = () => {
    gesture = null;
    if (refreshing) return;
    setRefreshState(null);
    hidePillSoon();
  };

  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { if (gesture) settle(); return; }
    // 홈 화면 앱에서, 맨 위에서, 시트가 닫혀 있고, 사진 칸 · 흰 막대 · 탭 밖에서 시작한 한 손가락만
    if (!isStandalone() || refreshing || openSheets.length || !atTop() || e.target.closest('#day-slots, #filters, .tabs, .sheet')) return;
    const t = e.touches[0];
    if (t.clientX < 24 || t.clientX > window.innerWidth - 24) return; // 화면 가장자리의 뒤로 가기 손짓은 건드리지 않는다
    gesture = { id: t.identifier, x: t.clientX, y: t.clientY, tracking: false, distance: 0 };
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!gesture) return;
    if (e.touches.length !== 1) { settle(); return; }
    const t = [...e.touches].find((x) => x.identifier === gesture.id);
    if (!t) { settle(); return; }
    const dx = t.clientX - gesture.x, dy = t.clientY - gesture.y;
    if (!gesture.tracking) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      // 첫 움직임이 아래로 당기기일 때만. 옆으로 넘기거나 위로 스크롤하는 손가락은 놓아 준다
      if (dy <= 0 || Math.abs(dx) > dy * 0.65 || !atTop()) { gesture = null; return; }
      gesture.tracking = true;
    }
    // 거리만 읽는다. 손가락 · 관성 · 탄성은 아이폰이 그대로 움직인다
    gesture.distance = Math.max(0, dy);
    showPill(Math.min(1, gesture.distance / 80).toFixed(3));
    pill.style.setProperty('--pull', Math.min(1, gesture.distance / PULL_READY).toFixed(3));
    const ready = gesture.distance >= PULL_READY;
    if (document.documentElement.dataset.refreshState !== (ready ? 'ready' : 'pulling')) {
      setRefreshState(ready ? 'ready' : 'pulling');
      const name = ART[pill.dataset.family].name;
      label.textContent = ready ? `놓으면 ${josa(name, '이', '가')} 와요` : `당겨서 ${name} 부르기`;
    }
  }, { passive: true });

  const end = (e) => {
    if (!gesture) return;
    if (![...e.changedTouches].some((t) => t.identifier === gesture.id)) return;
    const ready = gesture.tracking && gesture.distance >= PULL_READY && !e.touches.length;
    gesture = null;
    if (ready && atTop()) refreshApp(); else settle();
  };
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', () => { if (gesture) settle(); }, { passive: true });

  $('#refresh-now').addEventListener('click', () => { closeSheet($('#settings')); refreshApp(); });
}

async function refreshApp() {
  if (refreshing) return;
  refreshing = true;
  const pill = $('#pull');
  const label = $('#pull-label');
  pill.style.setProperty('--pull', '1');
  showPill(1); // 설정 › 새로고침으로 왔을 때도 같은 자리에 나타난다

  if (navigator.onLine === false) {
    setRefreshState('error');
    label.textContent = '연결을 확인해 주세요';
    await wait(1600);
    refreshing = false;
    setRefreshState(null);
    hidePillSoon();
    return;
  }

  setRefreshState('refreshing');
  label.textContent = pill.refreshLabel;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await Promise.race([reg?.update(), wait(1500)]);
  } catch { /* 새 버전 확인은 못 해도 다시 불러오면 된다 */ }
  await wait(650); // 마스코트가 뒤뚱거리는 모습이 잠깐 보이도록
  // 아이폰 탄성이 제자리로 돌아온 뒤에 다시 불러온다 (튕기는 도중에 화면이 바뀌지 않게, 길어도 1.8초)
  await new Promise((resolve) => {
    const until = performance.now() + 1800;
    const tick = () => (window.scrollY >= 0 || performance.now() > until ? resolve() : requestAnimationFrame(tick));
    tick();
  });
  setRefreshState('settling');
  reload();
}

/* ── 이벤트 ── */

function bindEvents() {
  mealTransfer = initMealTransfer({
    api: createMealRelay(), // TimeStamp 전용 연결, 로그인 전에는 외부 사진 요청 없음.
    records: () => db.all(), selectedDay: () => state.selectedDay,
    today: () => dayKey(new Date()), family: () => state.family,
    openSheet, closeSheet, beginWork, endWork, holdReload, setPhrases, onDays: paintSendMarks,
  });
  $('#day-complete-send').addEventListener('click', sendOfferedDay);
  document.addEventListener('pointerdown', unlockAudio, { capture: true });

  document.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-view]');
    if (tab) { showView(tab.dataset.view); return; }
    const filter = e.target.closest('[data-filter]');
    if (filter) { setFilter(filter.dataset.filter); return; }
    const slot = e.target.closest('[data-slot]');
    if (slot) { pickForSlot(slot); return; }
    const photo = e.target.closest('[data-id]');
    if (photo) { openViewer(photo.dataset.id); return; }
    const day = e.target.closest('[data-day]');
    if (day && !day.disabled) {
      state.selectedDay = day.dataset.day;
      renderCalendar();
      renderDay(true);
    }
  });

  // 가운데 카메라는 바로 촬영. 앨범에서 고르기는 앨범 탭 위 버튼으로 (자주 쓰지 않으니까)
  bindAddButton();
  bindDaySlots();
  bindPillDrags();
  $('#input-photo').addEventListener('change', (e) => handleFile(e.target.files?.[0]));
  $('#input-camera').addEventListener('change', (e) => handleFile(e.target.files?.[0], { camera: true }));
  for (const input of [$('#input-photo'), $('#input-camera')]) input.addEventListener('cancel', () => { pickingFile = false; pendingTarget = null; resumeReload(); });

  $('#launch-shoot').addEventListener('click', () => { closeSheet($('#launch')); openInput('#input-camera'); });
  $('#launch-album').addEventListener('click', () => { closeSheet($('#launch')); openInput('#input-photo'); });

  for (const b of $$('.open-settings')) b.addEventListener('click', () => { renderStorageNote(); openSheet($('#settings')); }); // 앨범 · 달력 제목 줄
  $('#backup-export').addEventListener('click', exportBackup);
  $('#backup-import').addEventListener('click', () => { $('#input-backup').value = ''; $('#input-backup').click(); });
  $('#input-backup').addEventListener('change', (e) => restoreBackup(e.target.files?.[0]));

  $('#mon-prev').addEventListener('click', () => shiftMonth(-1));
  $('#mon-next').addEventListener('click', () => shiftMonth(1));

  $('#char-picks').addEventListener('click', (e) => {
    const pick = e.target.closest('[data-char]');
    if (pick) toggleCharacter(pick.dataset.char);
  });

  for (const input of $$('[data-setting]')) {
    input.addEventListener('change', () => {
      settings[input.dataset.setting] = input.checked;
      saveSettings();
      if (input.dataset.setting === 'effects' && input.checked) { unlockAudio(); playStampSound(); }
    });
  }


  for (const sheet of $$('.sheet')) {
    sheet.addEventListener('click', (e) => {
      if (e.target === sheet || e.target.closest('[data-close]')) requestClose(sheet);
    });
    sheet.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); requestClose(sheet); }
      if (sheet.id === 'festival-surprise' && e.key === 'Tab') {
        const buttons = $$('button', sheet);
        const first = buttons[0], last = buttons.at(-1);
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }
}

// 가운데 카메라: 누르면 바로 촬영. 길게 누르면 버튼이 톡 튀며(안드로이드는 진동도) 바로 위에 ‘앨범에서 고르기’가 뜬다.
// 손을 뗀 뒤 그 버튼을 누른다. 아이폰은 ‘끌어서 놓기’로는 사진 고르기 창을 열어 주지 않아서(탭이어야 함),
// 누른 채 올려서 놓으면 메뉴를 그대로 띄워 두고 눌러 주기를 기다린다. 바깥을 누르면 닫힌다
const HOLD_MS = 420;
function bindAddButton() {
  const add = $('#add');
  const pop = $('#add-pop');
  const album = $('#add-album');
  let timer = 0;
  let held = false;
  let start = null;
  const overAlbum = (e) => Boolean(document.elementFromPoint(e.clientX, e.clientY)?.closest('#add-album'));
  const isOpen = () => !pop.hidden && !pop.classList.contains('is-closing');
  let closeTimer = 0;
  const openPop = () => {
    clearTimeout(closeTimer);
    pop.classList.remove('is-closing'); // 닫히며 내려가던 중이면 다시 솟아오른다
    pop.hidden = false;
    add.setAttribute('aria-expanded', 'true');
  };
  // 닫을 때는 카메라 버튼 뒤로 다시 들어간 다음에 숨긴다
  const closePop = () => {
    album.classList.remove('is-over');
    add.setAttribute('aria-expanded', 'false');
    if (!isOpen()) return;
    pop.classList.add('is-closing');
    closeTimer = setTimeout(() => { pop.hidden = true; pop.classList.remove('is-closing'); }, 200);
  };
  add.addEventListener('pointerdown', (e) => {
    held = false;
    start = { x: e.clientX, y: e.clientY };
    clearTimeout(timer);
    timer = setTimeout(() => {
      held = true;
      buzz();
      add.classList.remove('is-held');
      void add.offsetWidth; // 다시 누를 때도 튀는 움직임이 처음부터
      add.classList.add('is-held');
      openPop();
    }, HOLD_MS);
  });
  add.addEventListener('pointermove', (e) => {
    if (!held && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) clearTimeout(timer); // 끌면 길게 누르기 취소
    if (held) album.classList.toggle('is-over', overAlbum(e));
  });
  add.addEventListener('pointerup', () => {
    clearTimeout(timer);
    start = null;
    album.classList.remove('is-over'); // 올려서 놓았어도 메뉴는 남겨 두고, 눌러서 고른다
  });
  add.addEventListener('pointercancel', () => { clearTimeout(timer); start = null; });
  add.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!held) { held = true; openPop(); } }); // 마우스 오른쪽 · 키보드 메뉴 키
  add.addEventListener('click', (e) => {
    if (held) { e.preventDefault(); held = false; return; } // 길게 누른 뒤의 클릭은 촬영이 아니다
    if (isOpen()) { closePop(); return; }
    openInput('#input-camera');
  });
  album.addEventListener('click', () => { closePop(); openInput('#input-photo'); });
  document.addEventListener('pointerdown', (e) => {
    if (isOpen() && !e.target.closest('#add-pop, #add')) closePop();
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) closePop(); });
}

// 살짝 진동: 진동을 허락하는 브라우저(안드로이드)에서만. 아이폰 웹앱은 누르고 있는 동안 진동을 낼 수 없다
function buzz() {
  try { navigator.vibrate?.(12); } catch { /* 진동이 없는 기기 */ }
}

// #input-photo: 사진 보관함에서 고른다
// #input-camera: 기본 카메라를 바로 연다
// target: 달력의 끼니 칸에서 열었을 때 그 날 · 끼니. 다른 곳에서 열면 지워져서 엉뚱한 칸에 들어가지 않는다
let pendingTarget = null;
function openInput(sel, { target = null } = {}) {
  if (activeWork || !state.loaded || !state.dbOk) { showToast('기록을 확인한 뒤 다시 시도해 주세요'); return; }
  pendingTarget = target;
  const input = $(sel);
  input.value = '';
  pickingFile = true;
  input.click();
}

function handleFile(file, { camera = false } = {}) {
  const target = pendingTarget;
  pendingTarget = null;
  pickingFile = false;
  if (!file || activeWork) { resumeReload(); return; }
  // 사진 교체하기: 스탬프 화면에서 골라 바꾼다
  if (target?.edit) startEdit(file, { target });
  // 끼니 칸에서 고른 사진은 스탬프 화면 없이 그 칸에 바로, 스탬프 없이 (있던 사진은 새 사진으로 바뀐다)
  else if (target) quickSave(file, { target });
  else if (settings.instantSave) quickSave(file);
  else startEdit(file, { camera });
}

// 달력의 끼니 칸: 빈 칸을 누르면 사진을 골라 그 칸에 바로 넣는다. 사진이 있는 칸은 사진 보기(지우기 · 바꾸기)를 연다.
// 빈 칸은 누른 순간에만 옅은 테두리가 잠깐 켜졌다 사라진다
// 오늘 칸은 아직 안 온 끼니를 미리 채우지 않게, 끼니 시간보다 2시간 앞서 열린다 (지난날은 언제든)
const SLOT_OPEN = { breakfast: 3, lunch: 9, dinner: 15 };
function slotOpensAt(day, meal) {
  if (day !== dayKey(new Date())) return null;
  const at = fromDayKey(day);
  at.setHours(SLOT_OPEN[meal] ?? 0, 0, 0, 0);
  return at.getTime() > Date.now() ? at : null;
}
const slotOpenNote = (meal, at) => {
  const h = at.getHours();
  return `${mealLabel(meal)}은 ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시부터 올릴 수 있어요`;
};

function pickForSlot(el) {
  // 앞으로 올 기념일은 미리보기만. 사진의 날짜를 미래로 저장하지 않는다.
  if (el.disabled || state.selectedDay > dayKey(new Date())) return;
  // 사진이 있는 칸은 바로 사진 고르기를 열지 않고, 사진 보기에서 지우거나 바꾼다
  if (el.dataset.photo) { openViewer(el.dataset.photo, { from: 'calendar' }); return; }
  const meal = el.dataset.slot;
  const opens = slotOpensAt(state.selectedDay, meal);
  if (opens) { showToast(slotOpenNote(meal, opens)); return; }
  clearTimeout(el.tapTimer);
  el.classList.remove('is-tapped');
  void el.offsetWidth; // 연달아 눌러도 처음부터
  el.classList.add('is-tapped');
  el.tapTimer = setTimeout(() => el.classList.remove('is-tapped'), 800); // 사진 고르기 창이 떠 있는 동안에도 확실히 지운다
  // 달력에서 올리는 사진은 스탬프 없이 사진만 넣는다
  openInput('#input-photo', { target: { day: state.selectedDay, meal: el.dataset.slot, plain: true } });
}

// 끼니 칸에 넣은 사진이 다른 날 사진(또는 시각이 없는 사진)이면, 그 날의 끼니 시각으로 둔다. 오늘인데 아직 안 온 시각이면 지금
const SLOT_TIME = { breakfast: [8, 0], lunch: [12, 30], dinner: [18, 30], snack: [15, 30] };
function slotTime({ day, meal }) {
  const d = fromDayKey(day);
  const [h, m] = SLOT_TIME[meal] || [12, 0];
  d.setHours(h, m, 0, 0);
  return d.getTime() > Date.now() ? new Date() : d;
}

function showView(view, { keepScroll = false } = {}) {
  const entering = state.view !== view;
  state.view = view;
  $('#view-album').hidden = view !== 'album';
  $('#view-calendar').hidden = view !== 'calendar';
  for (const tab of $$('.tab')) {
    const on = tab.dataset.view === view;
    tab.classList.toggle('on', on);
    if (on) tab.setAttribute('aria-current', 'page'); else tab.removeAttribute('aria-current');
  }
  if (!keepScroll) window.scrollTo({ top: 0 });
  if (view === 'calendar') {
    if (state.loaded && entering) renderDay(true);
    restoreDaySlotsScroll();
  }
  rememberPlace();
}

function setFilter(id) {
  state.filter = id;
  local.set('timestamp:filter', id);
  renderAlbum();
}

// 달력은 앱을 낸 달(2026년 11월)부터 이번 달까지만 넘긴다
const FIRST_MONTH = new Date(2026, 10, 1);
function clampMonth(d) {
  const now = new Date();
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  if (d < FIRST_MONTH) return new Date(FIRST_MONTH);
  if (d > thisMonth) return thisMonth;
  return d;
}

function shiftMonth(delta) {
  const m = state.month;
  state.month = clampMonth(new Date(m.getFullYear(), m.getMonth() + delta, 1));
  renderCalendar();
}

function fillSettings() {
  for (const input of $$('[data-setting]')) input.checked = Boolean(settings[input.dataset.setting]);
  buildCharacterPicks();
}

/* ── 설정 › 캐릭터: 한 명이면 그 친구만, 두세 명이면 앱을 열 때마다 돌아가며 나온다 ── */

function buildCharacterPicks() {
  // 아직 오지 않은 친구 자리는 ‘준비 중’ 칸으로 남겨 둔다 (최대 세 명)
  const soon = Math.max(0, MAX_CHARACTERS - CHARACTERS.length);
  $('#char-picks').innerHTML = CHARACTERS.map((c) =>
    `<button class="char-pick" type="button" data-char="${c.id}" aria-pressed="false">`
    + `<span class="char-art"><img src="${c.hero}" alt="" width="64" height="64"></span>`
    + `<span class="char-name">${c.name}</span><span class="char-check" aria-hidden="true">${CHECK_SVG}</span></button>`).join('')
    + '<div class="char-pick is-soon" aria-hidden="true"><span class="char-art"></span><span class="char-name">준비 중</span></div>'.repeat(soon);
  syncCharacterPicks();
}

let charNoteTimer = null;
function syncCharacterPicks(warn = '') {
  const shown = shownCharacters();
  for (const b of $$('[data-char]', $('#char-picks'))) b.setAttribute('aria-pressed', String(shown.includes(b.dataset.char)));
  const note = $('#chars-note');
  note.textContent = warn || charactersNote(shown);
  note.classList.toggle('is-warn', Boolean(warn));
  clearTimeout(charNoteTimer);
  if (warn) charNoteTimer = setTimeout(() => syncCharacterPicks(), 2400);
}

function toggleCharacter(id) {
  const shown = shownCharacters();
  let next;
  if (shown.includes(id)) {
    if (shown.length === 1) { syncCharacterPicks('한 친구는 꼭 골라 주세요'); return; }
    next = shown.filter((x) => x !== id);
  } else {
    if (shown.length >= MAX_CHARACTERS) { syncCharacterPicks(`최대 ${MAX_CHARACTERS}명까지 고를 수 있어요`); return; }
    next = [...shown, id];
  }
  settings.characters = pickCharacters(next);
  saveSettings();
  syncCharacterPicks();
  // 지금 나와 있는 친구를 뺐으면 바로 다음 친구로 바꾼다. 아니면 다음에 열 때부터 돌아가며 나온다
  if (!settings.characters.includes(state.family)) applyFamily(nextCharacter(state.family, settings.characters));
  else {
    updatePullTarget();
    if (state.loaded) renderCalendar(); // 달력 도장도 고른 친구로
  }
}

// 앱 전체의 캐릭터를 바꾼다: 첫 화면 · 빈 접시 · 앨범 빈칸 · 밥상 · 알림 · 당기기
function applyFamily(next) {
  state.family = next;
  local.set('timestamp:family', next);
  albumMonthDecor = createAlbumDecor(next);
  document.documentElement.dataset.family = next;
  $$('[data-art]').forEach((img) => { img.src = art()[img.dataset.art]; });
  applyDecorativeArt();
  updatePullTarget();
  charsReady();
  renderAll();
}

// 최신 버전만 펼쳐 두고, 이전 버전은 ‘버전 · 날짜 · 제목’ 한 덩어리로 접어 둔다(눌러서 펼치기). 노트가 쌓여도 스크롤이 길어지지 않게
function renderReleaseNotes() {
  const fragment = document.createDocumentFragment();
  for (const [index, release] of RELEASES.entries()) {
    const latest = index === 0;
    const entry = document.createElement(latest ? 'article' : 'details');
    entry.className = latest ? 'release-entry' : 'release-entry release-old';
    const header = document.createElement('header');
    const version = document.createElement('h3');
    version.textContent = release.version;
    const date = document.createElement('time');
    // 배포한 한국 시각 그대로 보여 준다 (기기 시간대와 상관없이)
    const [y, m, d] = release.date.split('-');
    const [hh, mm] = (release.time || '').split(':').map(Number);
    const clock = Number.isFinite(hh) && Number.isFinite(mm) ? ` ${hh < 12 ? '오전' : '오후'} ${hh % 12 || 12}:${String(mm).padStart(2, '0')}` : '';
    date.dateTime = release.time ? `${release.date}T${release.time}+09:00` : release.date;
    date.textContent = `${y}. ${Number(m)}. ${Number(d)}${clock}`;
    header.append(version, date);
    const title = document.createElement('p');
    title.className = 'release-title';
    title.textContent = release.title;
    const list = document.createElement('ul');
    for (const change of release.changes) {
      const item = document.createElement('li');
      item.textContent = change;
      list.append(item);
    }
    if (latest) entry.append(header, title, list);
    else {
      const summary = document.createElement('summary');
      const text = document.createElement('div');
      text.className = 'release-sum';
      text.append(header, title);
      summary.append(text);
      summary.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7l-7 7"/></svg>');
      entry.append(summary, list);
    }
    fragment.append(entry);
  }
  $('#release-list').replaceChildren(fragment);
}

/* ── 시트 ── */

const appRoot = $('#app');
const openSheets = [];

function openSheet(sheet) {
  if (!sheet.hidden) return;
  sheet.returnFocus = document.activeElement;
  sheet.hidden = false;
  openSheets.push(sheet);
  appRoot.inert = true;
  document.documentElement.classList.add('is-locked');
  requestAnimationFrame(() => {
    // 그새 시트 안의 다른 곳(끼니 막대 등)을 눌렀으면 포커스를 빼앗지 않는다
    if (sheet.hidden || sheet.contains(document.activeElement)) return;
    const target = sheet.querySelector('[data-autofocus]') || sheet.querySelector('button');
    target?.focus({ preventScroll: true, focusVisible: false });
  });
}

function closeSheet(sheet) {
  if (!sheet || sheet.hidden) return;
  sheet.hidden = true;
  openSheets.splice(openSheets.indexOf(sheet), 1);
  if (!openSheets.length) {
    appRoot.inert = false;
    document.documentElement.classList.remove('is-locked');
  }
  resumeReload();
  const back = sheet.returnFocus;
  if (back && document.contains(back) && !back.closest('[hidden]')) back.focus({ preventScroll: true });
}

function requestClose(sheet) {
  if (sheet.onRequestClose) { sheet.onRequestClose(); return; }
  if (sheet.id === 'settings' && backupBusy) return;
  if (sheet.id === 'viewer' && activeWork) return;
  if (sheet.id === 'editor') closeEditor();
  else if (sheet.id === 'viewer') closeViewer();
  else closeSheet(sheet);
}

// 잘 됐을 때는 그날의 캐릭터 얼굴과 함께
function showMsg(slot, kind, text) {
  const face = kind === 'ok' ? `<img class="msg-face" src="${art().face}" alt="" aria-hidden="true">` : '';
  slot.innerHTML = text ? `<p class="msg ${kind}"${kind === 'err' ? ' role="alert"' : ''}>${face}<span>${escapeHtml(text)}</span></p>` : '';
}

function openLaunch() {
  const now = new Date();
  const meal = mealFor(now);
  const done = recordsOn(dayKey(now)).some((r) => r.meal === meal);
  $('#launch-t').innerHTML = done ? `${mealLabel(meal)} 사진을<br>잘 남겼어요` : `${mealLabel(meal)} 사진을<br>찍어 볼까요?`;
  $('#launch-date').textContent = `${monthDay(now)} ${fmtClock(now)}`;
  openSheet($('#launch'));
}

/* ── 알림 ── */

let toastTimer = 0;

// 짧은 알림은 3초, 긴 안내는 읽을 시간을 더 준다. 저장 중 알림은 완료될 때까지 유지.
// 알림 문장: 함께 읽어야 하는 말(keepPhrases가 묶은 덩어리)은 줄바꿈하지 않는 칸에 넣고,
// 띄어쓰기와 <wbr> 자리에서만 줄을 바꾼다. Safari는 줄바꿈 없는 공백 말고는 :, ) 뒤에서도 끊어서 칸으로 막는다.
// 글자는 원래 문장 그대로다(화면 읽기·검사에도 같은 문장).
function setPhrases(el, text) {
  const value = text || '';
  if (el.dataset.phrases === value && el.textContent === value) return;
  el.dataset.phrases = value;
  el.replaceChildren(...keepPhrases(value).split(/([ \u200b\n])/).filter(Boolean).map((part) => {
    if (part === '\u200b') return document.createElement('wbr');
    if (part === ' ' || part === '\n') return part;
    const chunk = document.createElement('span');
    chunk.className = 'phrase';
    chunk.textContent = part.replace(/\u00a0/g, ' ').replace(/\u2060/g, '');
    return chunk;
  }));
}

function showToast(text, { pop = false, stay = false, tone = 'info', detail = '' } = {}) {
  const el = $('#toast');
  clearTimeout(toastTimer);
  // 편집 중 안내는 끼니 바로 아래에 둔다. 사진 위에 떠서 가리는 알림은 쓰지 않는다.
  if (ed?.ready && !E.sheet.hidden) {
    el.hidden = true;
    ed.notice = { text, tone, detail };
    fillEditorFeedback();
    if (!stay) toastTimer = setTimeout(hideToast, clamp(text.length * 90, 3000, 6500));
    return;
  }
  el.dataset.family = state.family;
  setPhrases($('#toast-text'), text);
  el.classList.remove('pop');
  el.hidden = false;
  if (pop && settings.effects && !reducedMotion()) {
    void el.offsetWidth;
    el.classList.add('pop');
  }
  if (!stay) toastTimer = setTimeout(hideToast, clamp(text.length * 90, 3000, 6500));
}

function hideToast() {
  clearTimeout(toastTimer);
  $('#toast').hidden = true;
  if (ed) { ed.notice = null; fillEditorFeedback(); }
}

// 기념일마다 다른 문구와 그림. 나머지 움직임은 모두 같다.
// cards: 그 끼니 사진을 남긴 뒤 뜨는 깜짝 카드. theme: 색(styles.css의 .is-<theme>)
const CHRISTMAS_LOOK = {
  theme: 'christmas',
  mark: 'assets/art/christmas/tree-mark-v1.png',
  pose: (who, fresh) => christmasArt('day', fresh),
  dish: (meal) => `assets/art/christmas/slot-${meal}-v1.png`,
  friend: (who, meal) => `assets/art/christmas/${meal}-${who.id}-v1.png`,
  // 카드보다 먼저 뜨는 선물 상자. 누르면 친구들이 나온다
  gift: (meal) => ({ src: `assets/art/christmas/gift-${meal}-v1.png`, title: [`${mealLabel(meal)} 먹은 닌겐`, '선물 받아라'], note: '상자를 톡 눌러 봐요' }),
  seen: (meal) => `christmas-${meal}`,
  colors: ['#c3d9ec', '#d5e4f1', '#e9c3c5', '#bcd6c4'], // 눈송이
};
const FESTIVALS = {
  birthday: {
    theme: 'birthday',
    tag: '일군이 생일', preview: '생일 미리보기', soon: '미리 축하해요', say: '생일 축하해요',
    mark: 'assets/art/birthday/cake-mark-v1.svg',
    pose: (who) => who.cake,
    dish: (meal) => `assets/art/birthday/slot-${meal}-v1.png`,
    date: '12월 11일',
    cards: { lunch: { title: ['일군이의 생일을', '축하합니다'], note: '맛점해라 닌겐' } },
    seen: () => 'birthday-lunch',
    friend: (who) => who.id === 'samgun' ? 'assets/art/birthday/samgun-surprise-v2.png' : who.cake,
    colors: ['#dba8bc', '#9cc8d9', '#e6ce8b', '#b5d6c6'],
  },
  eve: {
    ...CHRISTMAS_LOOK,
    mark: 'assets/art/christmas/tree-mark-eve-v1.png', // 이브는 달이 뜬 트리, 당일은 별이 달린 트리
    tag: '크리스마스 이브', preview: '크리스마스 이브 미리보기', soon: '양말 준비해라 닌겐', say: '산타 출근 준비 중',
    date: '12월 24일',
    cards: {
      breakfast: { title: ['산타도 아침은', '먹고 출근한다'], note: '오늘 야근이라 든든히 먹었대요' },
      lunch: { title: ['착한 닌겐 명단', '확인하는 중'], note: '점심 챙겨 먹었으니 일단 합격' },
      dinner: { title: ['양말 걸고', '일찍 자라 닌겐'], note: '안 자면 산타가 그냥 지나가요' },
    },
  },
  christmas: {
    ...CHRISTMAS_LOOK,
    tag: '크리스마스', preview: '크리스마스 미리보기', soon: '산타 오는 중', say: '메리 크리스마스',
    date: '12월 25일',
    cards: {
      breakfast: { title: ['산타가', '다녀갔다 닌겐'], note: '선물은 방금 드신 아침밥입니다' },
      lunch: { title: ['메리 맛점', '크리스마스'], note: '루돌프도 지금 밥 먹으러 갔어요' },
      dinner: { title: ['오늘 케이크는', '0칼로리'], note: '산타가 그랬어요. 책임은 산타가 져요' },
    },
  },
};

// 기념일 당일의 저장 성공 뒤에만, 카드마다 한 번. 다시 열기·지난날 채우기·저장 실패에는 나오지 않는다.
// 축하 화면에 문제가 있어도 이미 끝난 사진 저장을 실패로 안내하지 않는다.
const festivalShown = new Set();
let giftTimer = 0;
let offerAfterFestival = null; // 축하 카드를 닫은 뒤 식단 보내기를 권할 날
function showFestivalSurprise(record) {
  const today = dayKey(new Date());
  const kind = festivalOf(today);
  if (!kind || record?.day !== today) return;
  const festival = FESTIVALS[kind];
  const card = festival.cards[record.meal];
  if (!card) return;
  const seenKey = `timestamp:${festival.seen(record.meal)}:${today}`;
  if (festivalShown.has(seenKey) || local.get(seenKey)) return;
  try {
    const sheet = $('#festival-surprise');
    sheet.dataset.festival = festival.theme;
    $('#festival-date').textContent = festival.date;
    const say = ({ title, note }) => {
      $('#festival-title').replaceChildren(title[0], document.createElement('br'), title[1]);
      $('#festival-note').textContent = note;
    };
    // 축하 카드에는 설정에서 고른 친구와 관계없이 세 친구가 모두 함께한다.
    $('#festival-friends').replaceChildren(...[ART.odung, ART.samgun, ART.perpeng].map(who => {
      const image = new Image();
      image.src = festival.friend(who, record.meal);
      image.alt = '';
      image.width = image.height = 144; return image;
    }));
    const animate = settings.effects && !reducedMotion();
    sheet.classList.toggle('is-still', !animate);
    const celebrate = () => $('#festival-confetti').replaceChildren(...Array.from({length: animate ? 20 : 0}, (_, i) => {
      const piece = document.createElement('i');
      piece.style.cssText = `--x:${(i * 37) % 100}%;--delay:${(i % 5) * .09}s;--turn:${i % 2 ? 230 : -190}deg;--color:${festival.colors[i % 4]}`;
      return piece;
    }));
    // 선물 상자가 있으면 상자부터. 상자나 아래 버튼을 누르면 열린다
    const gift = festival.gift?.(record.meal);
    const box = $('#festival-gift'), ok = $('#festival-ok');
    const reveal = () => {
      if (sheet.hidden && gift) return;
      sheet.dataset.phase = 'open';
      box.hidden = true;
      ok.textContent = '확인';
      say(card);
      celebrate();
    };
    clearTimeout(giftTimer);
    if (gift) {
      sheet.dataset.phase = 'gift';
      $('#festival-confetti').replaceChildren();
      $('img', box).src = gift.src;
      box.hidden = false;
      ok.textContent = '열어 보기';
      say(gift);
      const open = (e) => {
        if (sheet.dataset.phase === 'open') return; // 연 뒤의 아래 버튼은 닫기
        e.stopPropagation();
        if (sheet.dataset.phase === 'opening') return;
        sheet.dataset.phase = 'opening';
        ok.focus({ preventScroll: true, focusVisible: false }); // 상자가 사라져도 포커스를 잃지 않게
        if (animate) giftTimer = setTimeout(reveal, 260); else reveal();
      };
      box.onclick = open; ok.onclick = open;
    } else { box.onclick = ok.onclick = null; reveal(); }
    offerAfterFestival = null;
    sheet.onRequestClose = () => {
      const day = offerAfterFestival;
      offerAfterFestival = null;
      clearTimeout(giftTimer);
      closeSheet(sheet);
      if (day) try { offerMealSend(day); } catch { /* 사진은 이미 남겼다 */ }
    };
    openSheet(sheet);
    festivalShown.add(seenKey);
    local.set(seenKey, '1');
    hideToast();
  } catch { /* 사진 저장은 성공했다. 기존 완료 알림을 유지한다. */ }
}

// 새 사진으로 아침 · 점심 · 저녁 · 간식이 다 모이면 식단 보내기를 권한다. 날짜마다 한 번만.
// 보내기는 늘 보내기 화면에서 직접 누른다. 여기서 자동으로 보내지 않는다.
let offerDay = null;
function offerMealSend(day) {
  const seenKey = `timestamp:meal-offer:${day}`;
  if (!$('#festival-surprise').hidden) { offerAfterFestival = day; return; } // 축하 카드를 먼저 보고 나서
  if (openSheets.length || offerDay === day || local.get(seenKey) || !mealTransfer?.canOffer(day)) return;
  const list = recordsOn(day);
  const photos = DAY_SLOTS.map((meal) => list.find((r) => r.meal === meal));
  if (photos.some((r) => !r)) return;
  const d = fromDayKey(day);
  $('#day-complete-t').textContent = `${day === dayKey(new Date()) ? '오늘' : `${d.getMonth() + 1}월 ${d.getDate()}일`} 식단을 다 채웠어요`;
  $('#day-complete-char').src = art().meal.full;
  $('#day-complete-meals').replaceChildren(...photos.map((r) => {
    const item = document.createElement('div');
    const img = new Image();
    img.src = thumbUrl(r); img.alt = '';
    const name = document.createElement('span');
    name.textContent = mealLabel(r.meal);
    item.append(img, name);
    return item;
  }));
  offerDay = day;
  local.set(seenKey, '1');
  hideToast(); // 같은 말을 두 번 하지 않는다
  openSheet($('#day-complete'));
}

// 그날 달력으로 옮긴 뒤 보내기 화면을 연다. 닫으면 그날 밥상이 그대로 보인다.
function sendOfferedDay() {
  const d = fromDayKey(offerDay);
  state.selectedDay = offerDay;
  state.month = new Date(d.getFullYear(), d.getMonth(), 1);
  showView('calendar');
  renderCalendar();
  renderDay();
  mealTransfer.open(); // 먼저 열어, 미뤄 둔 새로고침이 두 창 사이에 끼어들지 않게 한다
  closeSheet($('#day-complete'));
}

/* ── 기록 데이터 ── */

const recordsOn = (key) => state.records.filter((r) => r.day === key).sort((a, b) => a.takenAt - b.takenAt); // 이른 사진부터

function thumbUrl(rec) {
  let url = state.thumbUrls.get(rec.id);
  if (!url) {
    url = URL.createObjectURL(rec.thumb || rec.blob);
    state.thumbUrls.set(rec.id, url);
  }
  return url;
}

function forgetThumb(id) {
  const url = state.thumbUrls.get(id);
  if (url) URL.revokeObjectURL(url);
  state.thumbUrls.delete(id);
}

function upsertRecord(rec) {
  backupFile = null;
  forgetThumb(rec.id);
  const i = state.records.findIndex((r) => r.id === rec.id);
  if (i >= 0) state.records[i] = rec; else state.records.push(rec);
  state.records.sort((a, b) => a.takenAt - b.takenAt);
}

// 한 끼니에 한 장: 같은 날 같은 끼니(아침 · 점심 · 저녁)에 이미 있는 사진. 간식은 따로 두 장까지, 끼니 없음은 여러 장이어도 된다
function mealTaken(day, meal, exceptId = null) {
  if (!['breakfast', 'lunch', 'dinner'].includes(meal)) return null;
  return state.records.find((r) => r.day === day && r.meal === meal && r.id !== exceptId) || null;
}

// 간식은 하루 두 장까지 (달력 간식 칸 두 개 · PS.Fit에 보내는 간식 두 장과 같다).
// except: 지금 다루는 사진과 바뀔 사진은 세지 않는다
const SNACK_MAX = 2;
const SNACK_FULL_NOTE = '간식은 하루 두 장까지 남길 수 있어요';
function snackFull(day, meal, ...except) {
  return meal === 'snack' && state.records.filter((r) => r.day === day && r.meal === 'snack' && !except.includes(r.id)).length >= SNACK_MAX;
}

function forgetRecord(id) {
  backupFile = null;
  forgetThumb(id);
  state.records = state.records.filter((r) => r.id !== id);
}
function showSavedRecord(meal) {
  if (state.filter !== 'all' && state.filter !== meal) setFilter('all');
}

const stampedName = (date) => `TimeStamp_${fileStamp(date)}.jpg`;

/* ── 화면 그리기 ── */

function renderAll() {
  renderAlbum();
  if (state.loaded) { renderCalendar(); renderDay(); }
}

// 오늘 카드: 지금 끼니를 아직 안 찍었으면 권하고, 찍었으면 칭찬한다. 사진이 있고 ‘전체’를 볼 때만
function renderTodayCard(has, todayKey) {
  const card = $('#today-card');
  card.hidden = !has || state.filter !== 'all';
  if (card.hidden) return;
  const now = new Date();
  const meal = mealFor(now);
  const today = recordsOn(todayKey);
  const done = today.some((r) => r.meal === meal);
  const title = done ? `${mealLabel(meal)} 사진까지 남겼어요` : `${mealLabel(meal)} 사진을 찍어 볼까요?`;
  const sub = albumCaption(meal, done, todayKey);
  $('#today-t').textContent = title;
  $('#today-s').textContent = sub;
  card.classList.toggle('is-done', done);
}


function tileHtml(r, animate) {
  const t = new Date(r.takenAt);
  const label = `${monthDay(t)} ${mealLabel(r.meal) || ''} ${fmtClock(t)} 사진 보기`.replace(/\s+/g, ' ');
  const fresh = animate && state.fresh.has(r.id) ? ' is-new' : '';
  return `<button class="tile${fresh}" type="button" data-id="${r.id}" aria-label="${label}"><img src="${thumbUrl(r)}" alt="" loading="lazy"></button>`;
}


// 앨범: 윗줄엔 끼니 고르기와 설정만. 그 아래 오늘 카드와 사진 벽 (날짜 머리글 없이)
function renderAlbum() {
  const has = state.records.length > 0;
  $('#album-intro').hidden = has || !state.loaded || !state.dbOk;
  $('#boot-status').hidden = state.loaded && state.dbOk;
  if (state.loaded && !state.dbOk) {
    $('#boot-status span').textContent = '사진첩을 열지 못했어요. 다시 열어 주세요';
    $('#boot-retry').hidden = false;
  }
  $('#filters').hidden = !has;

  const counts = { all: state.records.length };
  for (const r of state.records) if (r.meal) counts[r.meal] = (counts[r.meal] || 0) + 1;
  // 끼니 거르기: 하나의 세그먼트, 흰 손잡이가 미끄러져 옮겨 간다
  const filters = $('#filters');
  filters.style.setProperty('--i', String(Math.max(0, FILTERS.findIndex(([id]) => id === state.filter))));
  filters.innerHTML = FILTERS.map(([id, label]) =>
    `<button type="button" data-filter="${id}" aria-pressed="${state.filter === id}" aria-label="${label} ${counts[id] || 0}장">${label}</button>`).join('');

  const list = state.records.filter((r) => state.filter === 'all' || r.meal === state.filter);
  // 위 오른쪽 장수: 전체는 모든 사진, 끼니를 고르면 그 끼니 사진 수
  $('#album-meta').textContent = !has ? '' : state.filter === 'all' ? `총 ${state.records.length}장` : `${mealLabel(state.filter)} ${list.length}장`;
  const todayKey = dayKey(new Date());
  renderTodayCard(has, todayKey);
  const animate = settings.effects && !reducedMotion();
  // 사진은 최신순 세 칸씩, 달마다 마지막 줄의 빈칸만 그림으로 채운다.
  // 장수는 현재 필터의 사진만 센다. 그림은 사진 보기·선택·기록에 포함하지 않는다.
  const now = new Date();
  const months = new Map();
  for (const r of list.slice().sort((a, b) => b.takenAt - a.takenAt)) {
    const d = new Date(r.takenAt);
    const year = d.getFullYear(), month = d.getMonth() + 1, key = year * 12 + month - 1;
    if (!months.has(key)) months.set(key, {year, month, photos: []});
    months.get(key).photos.push(r);
  }
  const wall = [...months.values()].map(({year, month, photos}) => {
    const label = `${year !== now.getFullYear() ? `${year}년 ` : ''}${month}월`;
    const {caption, fills, fallbacks} = albumMonthDecor(year, month, photos.length);
    const head = `<h2 class="wall-month" aria-label="${label}, 사진 ${photos.length}장"><span class="month-name" aria-hidden="true">${label}</span><span class="month-season" aria-hidden="true">${caption}</span><span class="month-count" aria-hidden="true"><b>${photos.length}</b>장</span></h2>`;
    const empty = fills.map((src, i) => `<div class="album-fill" aria-hidden="true"><img src="${src}" data-variant-fallback="${fallbacks[i]}" alt="" width="360" height="360" loading="lazy" decoding="async"></div>`).join('');
    return head + photos.map(r => tileHtml(r, animate)).join('') + empty;
  }).join('');
  $('#album-grid').innerHTML = list.length
    ? `<section class="wall" aria-label="${state.filter === 'all' ? '모든 사진' : `${mealLabel(state.filter)} 사진`}">${wall}</section>` : '';

  const emptyFilter = has && list.length === 0;
  $('#filter-empty').hidden = !emptyFilter;
  if (emptyFilter) $('#filter-empty-text').textContent = `아직 ${mealLabel(state.filter)} 사진이 없어요.`;
  state.fresh.clear();
}

// 끼니 체크: 아침 · 점심 · 저녁 세 칸. 간식과 끼니 없는 사진은 체크에 들어가지 않는다
const MAIN_MEALS = ['breakfast', 'lunch', 'dinner'];
// 화면에만 간식 한 칸을 더한다. 완료 도장·연속 기록·PS.Fit는 MAIN_MEALS만 사용한다.
const DAY_SLOTS = [...MAIN_MEALS, 'snack'];
let daySlotsDay = null;
let daySlotsMarkup = null;
let daySlotsScroll = 0;

function updateDaySlotsEdge() {
  const rail = $('#day-slots');
  rail.classList.toggle('is-at-end', rail.scrollLeft > 1 && rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1);
}

function restoreDaySlotsScroll() {
  const rail = $('#day-slots');
  if (!rail.clientWidth) return;
  rail.scrollLeft = daySlotsScroll;
  updateDaySlotsEdge();
}

function revealDaySlot(meal) {
  const rail = $('#day-slots');
  if (!rail.clientWidth) return;
  if (meal === 'snack') {
    daySlotsScroll = rail.scrollWidth - rail.clientWidth;
    restoreDaySlotsScroll();
  }
}

// 흰 막대 끌기: 앨범 끼니 거르기 · 아래 앨범 ↔ 달력 탭. 막대 위에서 손가락을 옆으로 움직이면 흰 손잡이가 따라오고,
// 놓으면 가까운 칸에 붙어 그 칸으로 바뀐다. 거의 움직이지 않은 누르기는 원래처럼 누르기로 둔다.
function dragPill(bar, { skip = () => false, at, paint, pick, settle }) {
  let start = null, moved = false, blockClick = 0;
  bar.addEventListener('pointerdown', (e) => {
    blockClick = 0; // 새로 누르면 바로 누르기로 받는다
    if (e.button > 0 || skip(e)) return;
    start = { id: e.pointerId, x: e.clientX };
    moved = false;
  });
  bar.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    if (!moved) {
      if (Math.abs(e.clientX - start.x) < 8) return;
      moved = true;
      try { bar.setPointerCapture(e.pointerId); } catch { /* 잡지 못해도 움직임은 받는다 */ }
      bar.classList.add('is-dragging');
    }
    paint(at(e));
  });
  const end = (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dragged = moved;
    start = null;
    moved = false;
    if (!dragged) return;
    // 끈 뒤 손을 뗀 자리의 누르기는 받지 않는다 (바꾸기는 여기서 한 번만)
    blockClick = performance.now() + 400;
    bar.classList.toggle('is-dragging', false);
    if (e.type === 'pointerup') pick(Math.round(at(e)));
    settle();
  };
  bar.addEventListener('pointerup', end);
  bar.addEventListener('pointercancel', end);
  bar.addEventListener('click', (e) => {
    if (performance.now() < blockClick) { e.preventDefault(); e.stopPropagation(); }
  }, { capture: true });
}

function bindPillDrags() {
  const near = (els, i) => els.forEach((el, k) => el.classList.toggle('is-near', k === i));
  // 끼니 거르기: 다섯 칸 (전체 · 아침 · 점심 · 저녁 · 간식)
  const filters = $('#filters');
  const n = FILTERS.length;
  dragPill(filters, {
    at: (e) => {
      const r = filters.getBoundingClientRect();
      const w = (r.width - 8) / n; // 한 칸 너비 = 손잡이 너비
      return clamp((e.clientX - r.left - 4 - w / 2) / Math.max(1, w * (n - 1)), 0, 1) * (n - 1);
    },
    paint: (p) => { filters.style.setProperty('--i', p.toFixed(3)); near($$('[data-filter]', filters), Math.round(p)); },
    pick: (i) => { if (FILTERS[i][0] !== state.filter) setFilter(FILTERS[i][0]); },
    settle: () => {
      filters.style.setProperty('--i', String(Math.max(0, FILTERS.findIndex(([id]) => id === state.filter))));
      near($$('[data-filter]', filters), -1);
    },
  });
  // 아래 탭: 앨범 ↔ 달력 (가운데 카메라 버튼은 원래대로 누르기 · 길게 누르기)
  const bar = $('.tabs-in');
  const tabs = [$('.tab[data-view="album"]'), $('.tab[data-view="calendar"]')];
  const mid = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
  dragPill(bar, {
    skip: (e) => Boolean(e.target.closest('.add, .add-pop')),
    at: (e) => clamp((e.clientX - mid(tabs[0])) / Math.max(1, mid(tabs[1]) - mid(tabs[0])), 0, 1),
    paint: (t) => { bar.style.setProperty('--t', t.toFixed(3)); near(tabs, Math.round(t)); },
    pick: (i) => { const view = i ? 'calendar' : 'album'; if (view !== state.view) showView(view); },
    settle: () => near(tabs, -1),
  });
}

function bindDaySlots() {
  const rail = $('#day-slots');
  let start = null, blockUntil = 0, lastScroll = -Infinity;
  rail.addEventListener('pointerdown', (e) => {
    start = { x: e.clientX, y: e.clientY, moved: false };
    // 관성 스크롤을 멈추는 탭은 사진 선택으로 이어지지 않게 한다.
    blockUntil = performance.now() - lastScroll < 100 ? performance.now() + 450 : 0;
  }, { passive: true });
  rail.addEventListener('pointermove', (e) => {
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) start.moved = true;
  }, { passive: true });
  const finish = (cancelled) => {
    if (cancelled || start?.moved) blockUntil = performance.now() + 450;
    start = null;
  };
  rail.addEventListener('pointerup', () => finish(false), { passive: true });
  rail.addEventListener('pointercancel', () => finish(true), { passive: true });
  rail.addEventListener('scroll', () => {
    if (!rail.clientWidth) return;
    daySlotsScroll = rail.scrollLeft;
    lastScroll = performance.now();
    updateDaySlotsEdge();
  }, { passive: true });
  rail.addEventListener('click', (e) => {
    // 키보드·화면 읽기 클릭(detail=0)은 허용한다.
    if (e.detail !== 0 && performance.now() < blockUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, { capture: true });
  window.addEventListener('resize', restoreDaySlotsScroll, { passive: true });
}

const CALENDAR_STAMPS_KEY = 'timestamp:calendar-stamps-v2';
let completionStamps = {};
try { completionStamps = JSON.parse(local.get(CALENDAR_STAMPS_KEY) || '{}'); } catch { /* 처음 배정 */ }
function updateCompletionStamps(meals) {
  const completed = [...meals].filter(([, got]) => got.size === 3).map(([key]) => key);
  const next = assignCompletionStamps(completed, completionStamps, shownCharacters());
  const saved = JSON.stringify(next);
  if (saved !== JSON.stringify(completionStamps)) local.set(CALENDAR_STAMPS_KEY, saved);
  completionStamps = next;
}
// 밥상 카드의 캐릭터: 아직 안 먹은 날은 빈 그릇, 먹은 끼니가 있으면 마지막 끼니를 먹는 모습, 세 끼 다면 배부른 모습
const mealArt = (pose) => (pose && art().meal[pose]) || art().empty;
const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12l5 5l10 -10"/></svg>';

// 날마다 남긴 끼니 (day → Set). 사진은 있는데 세 끼가 하나도 없는 날도 빈 Set으로 들어간다
function mealsByDay() {
  const map = new Map();
  for (const r of state.records) {
    if (!map.has(r.day)) map.set(r.day, new Set());
    if (MAIN_MEALS.includes(r.meal)) map.get(r.day).add(r.meal);
  }
  return map;
}

// 세 끼를 다 채운 날이 며칠 이어졌는지 (오늘을 아직 못 채웠으면 어제부터 센다)
function fullStreak(meals) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  if (meals.get(dayKey(d))?.size !== 3) d.setDate(d.getDate() - 1);
  let n = 0;
  while (meals.get(dayKey(d))?.size === 3) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// 달력: 남긴 끼니만큼 점이 차고(아침 · 점심 · 저녁 순), 세 끼를 다 채운 날엔 마스코트 얼굴 도장
function renderCalendar() {
  const m = state.month;
  const y = m.getFullYear();
  const mo = m.getMonth();
  const now = new Date();
  const prefix = `${y}-${String(mo + 1).padStart(2, '0')}`;
  $('#mon-t').textContent = `${y}년 ${mo + 1}월`;
  $('#mon-prev').disabled = m <= FIRST_MONTH;
  $('#mon-next').disabled = y === now.getFullYear() && mo === now.getMonth();

  const meals = mealsByDay();
  updateCompletionStamps(meals);
  const monthKeys = [...meals.keys()].filter((k) => k.startsWith(prefix));
  const monthFull = monthKeys.filter((k) => meals.get(k).size === 3).length;
  $('#mon-sum').innerHTML = monthKeys.length ? `<span>도장 <b>${monthFull}개</b></span>` : '기록 없음';
  const streak = fullStreak(meals);
  $('#cal-meta').textContent = streak >= 2 ? `${streak}일 연속` : '';

  const todayKey = dayKey(now);
  const firstKey = dayKey(FIRST_MONTH);
  const first = new Date(y, mo, 1).getDay();
  const last = new Date(y, mo + 1, 0).getDate();
  $('.cal-card').classList.toggle('has-six-weeks', first + last > 35);

  let html = WEEKDAYS.map((w, i) => `<div class="hd${i === 0 ? ' sun' : i === 6 ? ' sat' : ''}" aria-hidden="true">${w}</div>`).join('');
  for (let i = 0; i < first; i++) html += '<div aria-hidden="true"></div>';
  for (let d = 1; d <= last; d++) {
    const key = dayKey(new Date(y, mo, d));
    const got = meals.get(key);
    const full = got?.size === 3;
    const future = key > todayKey;
    const selected = key === state.selectedDay;
    const kind = festivalOf(key), festival = FESTIVALS[kind];
    const cls = ['num', key === todayKey && 'today', selected && 'selected', future && !festival && 'off', got && 'has'].filter(Boolean).join(' ');
    // 지난날인데 세 끼를 다 못 채웠으면 ‘못 채운 날’ 도장 (오늘 · 앞날은 아직 아니다)
    const missed = !full && key < todayKey && key >= firstKey;
    const said = full ? ', 세 끼 다 남김'
      : got?.size ? `, ${MAIN_MEALS.filter((m) => got.has(m)).map(mealLabel).join(' · ')} 남김`
        : got ? ', 간식만 남김' : '';
    // 기념일 도장만 앱을 열 때 고른 친구로 바뀐다. 기존 날짜의 저장된 도장은 그대로 둔다.
    const st = festival || full || missed ? calendarStamp(key, full, completionStamps, state.family, shownCharacters()) : null;
    const mark = st ? `<span class="day-seal is-${st.who}${missed || (festival && !full) ? ' is-miss' : ''}${festival ? ` is-festive${!full && !missed ? ' is-preview' : ''}` : ''}" style="--stamp-angle:${calendarStampAngle(key)}deg" aria-hidden="true"><img class="day-face" src="${st.src}" alt="" width="28" height="28"></span>`
      : got ? `<span class="day-dots" aria-hidden="true">${MAIN_MEALS.map((m) => `<i${got.has(m) ? ' class="on"' : ''}></i>`).join('')}</span>` : '';
    html += `<button class="day${festival ? ` is-festive is-${festival.theme}` : ''}" type="button" data-day="${key}" data-tone="${full ? st.who : 'incomplete'}" aria-pressed="${selected}"${key === todayKey ? ' aria-current="date"' : ''} aria-label="${mo + 1}월 ${d}일${festival ? `, ${festival.tag}` : ''}${said}${missed ? ', 못 채운 날' : ''}${future && festival ? `, ${festival.preview}` : ''}"${!canSelectCalendarDay(key, todayKey) ? ' disabled' : ''}>`
      + `<span class="${cls}">${d}${festival ? `<img class="festival-mark" src="${festival.mark}" width="12" height="12" alt="" aria-hidden="true">` : ''}</span>${mark}</button>`;
  }
  $('#cal').innerHTML = html;
  paintSendMarks();
}

// 식단을 보낸 날과 아직 보낼 수 있는 날 표시. 달력을 다시 그리지 않고 표시만 바꾼다.
const SEND_MARKS = {
  done: ['PS.Fit 등록 완료', '<path d="M3.4 6.3l1.8 1.8 3.5-3.9"/>'],
  send: ['식단을 보낼 수 있음', '<path d="M6 8.7V3.5M3.7 5.7L6 3.4l2.3 2.3"/>'],
};
function paintSendMarks() {
  if (!state.loaded) return;
  for (const cell of $$('#cal [data-day]')) {
    const key = cell.dataset.day;
    const list = recordsOn(key).filter((r) => DAY_SLOTS.includes(r.meal));
    const kind = mealTransfer?.dayMark(key, { full: MAIN_MEALS.every((m) => list.some((r) => r.meal === m)), count: list.length }) || '';
    if ((cell.dataset.sent || '') === kind) continue;
    cell.dataset.sent = kind;
    cell.querySelector('.send-mark')?.remove();
    cell.plainLabel ??= cell.getAttribute('aria-label');
    cell.setAttribute('aria-label', kind ? `${cell.plainLabel}, ${SEND_MARKS[kind][0]}` : cell.plainLabel);
    if (kind) cell.insertAdjacentHTML('beforeend', `<svg class="send-mark is-${kind}" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${SEND_MARKS[kind][1]}</svg>`);
  }
}

// 앱으로 돌아올 때마다 크리스마스 그림을 새로 고른다
function freshFestivalArt() {
  if (!state.loaded) return;
  if (FESTIVALS[festivalOf(state.todayKey)]?.theme === 'christmas') applyDecorativeArt(true);
  if (festivalOf(state.selectedDay)) renderDay(true);
}

// 고른 날의 밥상: 캐릭터 + 옆으로 넘기는 식사·간식 칸.
// fresh: 날짜를 누르거나 달력을 새로 열 때만. 시계 갱신 같은 다시 그리기에서는 그림이 바뀌지 않는다.
function renderDay(fresh = false) {
  const key = state.selectedDay;
  const d = fromDayKey(key);
  const kind = festivalOf(key), festival = FESTIVALS[kind];
  const future = key > dayKey(new Date());
  $('.meal-card').classList.toggle('is-festive', Boolean(festival));
  for (const theme of ['birthday', 'christmas']) $('.meal-card').classList.toggle(`is-${theme}`, theme === festival?.theme);
  $('#view-calendar').classList.toggle('is-festival-preview', Boolean(festival) && future);
  const list = recordsOn(key); // 이른 사진부터
  const isToday = key === dayKey(new Date());
  const main = list.filter((r) => MAIN_MEALS.includes(r.meal));
  const got = new Set(main.map((r) => r.meal));
  mealTransfer?.updateEntry({day:key, full:got.size === 3, count:list.filter(r => DAY_SLOTS.includes(r.meal)).length, photos:list.filter(r => [...MAIN_MEALS,'snack'].includes(r.meal)).map(r => r.id).join('|')});
  const relative = ({오늘:'오늘', 어제:'어제', '2일 전':'그제', '3일 전':'엊그제', '4일 전':'4일 전', '5일 전':'5일 전', '6일 전':'6일 전', '7일 전':'일주일 전'})[relDay(d)] || '';
  const dayTag = festival ? festival.tag : relative;
  $('#day-title').innerHTML = `${d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() + '년 ' : ''}${d.getMonth()+1}월 ${d.getDate()}일<small${dayTag ? '' : ' aria-hidden="true"'}>${dayTag}</small>`;
  $('#day-say').textContent = festival ? (future ? festival.soon : festival.say) : calendarCaption(key, got, list.some(r => r.meal === 'snack'), isToday);
  const meals = list.filter((r) => DAY_SLOTS.includes(r.meal));
  const snacks = list.filter((r) => r.meal === 'snack');
  const snackSlots = Math.max(snacks.length, Math.min(snacks.length + 1, SNACK_MAX));
  const pose = got.size === 3 ? 'full' : meals.length ? meals[meals.length - 1].meal : null;
  const char = $('#day-char');
  const src = festival ? festival.pose(art(), fresh) : mealArt(pose);
  if (char.getAttribute('src') !== src) char.src = src;
  const rail = $('#day-slots');
  const sameDay = daySlotsDay === key;
  if (!sameDay) { daySlotsDay = key; daySlotsScroll = 0; }
  else if (rail.clientWidth) daySlotsScroll = rail.scrollLeft;
  const disabled = future ? ' disabled' : '';
  // 사진이 있는 칸: 누르면 사진 보기에서 지우거나 바꾼다
  const filled = (m, r, more = 0, label = mealLabel(m)) => `<div class="slot"><button class="slot-ph" type="button" data-slot="${m}" data-photo="${r.id}"${disabled} aria-label="${label} ${fmtClock(new Date(r.takenAt))} 사진 보기, 지우거나 바꾸기"><img src="${thumbUrl(r)}" alt="">${more ? `<span class="slot-more">+${more}</span>` : ''}</button>`
    + `<p class="slot-lb">${CHECK_SVG}${label}</p></div>`;
  // 빈 칸: 아직 비어 있는 그릇 그림만 (글씨 없이). 누르면 이 끼니 사진을 올린다
  const empty = (m, dish, label = mealLabel(m)) => `<div class="slot"><button class="slot-ph is-empty${isToday ? ' is-today' : ''}" type="button" data-slot="${m}"${disabled} aria-label="${label} ${future ? '사진은 해당 날짜부터 올릴 수 있어요' : '사진 올리기'}"><img class="slot-dish" src="${dish}" alt=""></button>`
    + `<p class="slot-lb is-wait">${label}</p></div>`;
  const markup = MAIN_MEALS.map((m) => {
    const items = list.filter((r) => r.meal === m);
    return items.length ? filled(m, items[0], items.length - 1)
      : empty(m, festival ? festival.dish(m) : `assets/art/slot/${m}.png`);
  }).join('')
    // 간식은 하루 두 칸까지: 사진마다 한 칸, 두 장이 안 되면 뒤에 빈 간식 칸 하나 (첫 칸 디저트 컵 · 둘째 칸 쿠키 병).
    // 간식 칸이 하나뿐이면 ‘간식’, 두 칸이면 ‘간식 1’ · ‘간식 2’
    + snacks.map((r, i) => filled('snack', r, 0, snackSlots > 1 ? `간식 ${i + 1}` : '간식')).join('')
    + (snacks.length < SNACK_MAX ? empty('snack', festival ? festival.dish('snack') : `assets/art/slot/${snacks.length ? 'snack-2' : 'snack'}.png`, snacks.length ? `간식 ${snacks.length + 1}` : '간식') : '');
  // 시계 갱신이나 다른 탭의 갱신만으로 스와이프 위치·포커스를 잃지 않게 한다.
  if (markup !== daySlotsMarkup) { rail.innerHTML = markup; daySlotsMarkup = markup; }
  if (!sameDay || rail.scrollLeft !== daySlotsScroll) restoreDaySlotsScroll();
  updateDaySlotsEdge();
}

async function renderStorageNote() {
  const n = state.records.length;
  let size = '';
  try {
    const est = await navigator.storage?.estimate?.();
    if (est?.usage) size = `(약 ${Math.max(1, Math.round(est.usage / 1048576))}MB)`;
  } catch { /* 크기는 못 보여 줘도 된다 */ }
  // ‘백업 파일 만들기’ 바로 아래에 사진 보관·백업 안내를 표시한다
  setPhrases($('#storage-note'), n
    ? `지금 사진 ${n}장${size}은 이 기기에만 있어요. 백업 파일로 따로 저장해 두면 나중에 되살릴 수 있어요.`
    : '아직 남긴 사진이 없어요. 사진은 이 기기에만 보관돼요.');
}

/* ── 백업: 먼저 검증한 뒤 기존 기록에 없는 사진만 복원 ── */
let backupFile = null;
let backupBusy = false;
function backupStatus(text) { setPhrases($('#backup-status'), text); }
function setBackupBusy(busy) {
  backupBusy = busy;
  $('#backup-export').disabled = $('#backup-import').disabled = busy;
}
async function exportBackup() {
  if (backupBusy) return;
  setBackupBusy(true);
  beginWork();
  try {
    if (!backupFile) {
      backupStatus('백업 파일을 만들고 있어요');
      const records = await db.all();
      if (!records.length) { backupStatus('아직 백업할 사진이 없어요'); return; }
      backupFile = await createBackup(records, (n, total) => backupStatus(`사진 ${n} / ${total}장 준비 중`));
    }
    const result = await shareFiles([backupFile]);
    if (result === 'retry') {
      $('#backup-export span').textContent = '준비한 백업 파일 저장';
      backupStatus('파일을 준비했어요. 위 버튼을 한 번 더 눌러 파일에 저장해 주세요');
    } else if (result === 'cancelled') {
      backupStatus('저장을 취소했어요. 다시 눌러 백업 파일을 저장할 수 있어요');
    } else if (result === 'error') {
      backupStatus('저장 화면을 열지 못했어요. 다시 눌러 주세요');
    } else {
      backupStatus('백업 파일을 파일 앱이나 다른 기기에 보관해 주세요');
      backupFile = null;
      $('#backup-export span').textContent = '백업 파일 만들기';
    }
  } catch (err) { backupStatus((/백업/.test(err.message) ? err.message : '백업 파일을 만들지 못했어요. 다시 시도해 주세요')); }
  finally { setBackupBusy(false); endWork(); }
}
async function restoreBackup(file) {
  if (!file || backupBusy) return;
  setBackupBusy(true);
  beginWork();
  try {
    backupStatus('백업 파일을 확인하고 있어요');
    const records = await readBackup(file, (n, total) => backupStatus(`사진 ${n} / ${total}장 확인 중`));
    const result = await db.merge(records);
    await loadRecords();
    renderAll();
    renderStorageNote();
    backupFile = null;
    backupStatus(`${result.added}장을 복원했어요${result.skipped ? `. 이미 있는 ${result.skipped}장은 그대로 뒀어요` : ''}`);
  } catch (err) { backupStatus((/백업/.test(err.message) ? err.message : '복원하지 못했어요. 기존 사진은 그대로 있어요')); }
  finally { setBackupBusy(false); endWork(); }
}

/* ── 사진 읽기 · 스탬프 찍기 (스탬프 화면과 즉시 저장이 함께 쓴다) ── */

function loadPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
    img.src = url;
  });
}

// 촬영 시각: EXIF → 파일 시각(1분 넘게 차이 날 때만) → 지금
async function readPhoto(file) {
  const useTime = settings.photoTime !== false; // 설정에서 끄면 사진의 시각은 보지 않는다
  const [{ img, url }, exifDate] = await Promise.all([loadPhoto(file), useTime ? readExifDate(file) : null, fontsReady()]);
  let takenAt;
  let timeSource;
  if (!useTime) { takenAt = new Date(); timeSource = 'set'; } // 지금 시각 (스탬프 화면에서 바꿀 수 있다)
  else if (exifDate) { takenAt = exifDate; timeSource = 'exif'; }
  else if (file.lastModified && Math.abs(Date.now() - file.lastModified) > 60000) { takenAt = new Date(file.lastModified); timeSource = 'file'; }
  else { takenAt = new Date(); timeSource = 'now'; }
  return { img, url, takenAt, timeSource, W0: img.naturalWidth, H0: img.naturalHeight };
}

function canvasBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), type, quality);
  });
}

// 원본 좌표의 정사각형 r을 S×S에 그린다. 사진을 줄여 전체가 보일 때는 남는 곳을 같은 사진을 흐리게 깔아 채운다.
function drawTurnedImage(ctx, src, turns, width, height) {
  const odd = turns % 2;
  const w = odd ? height : width, h = odd ? width : height;
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(turns * Math.PI / 2);
  ctx.drawImage(src, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawCrop(ctx, src, k, r, S, W0, H0, backdrop, turns = 0) {
  ctx.imageSmoothingQuality = 'high';
  const e = 1e-6;
  const inside = r.x >= -e && r.y >= -e && r.x + r.side <= W0 + e && r.y + r.side <= H0 + e;
  if (inside && !turns) {
    const side = Math.min(r.side, W0, H0);
    const x = clamp(r.x, 0, W0 - side);
    const y = clamp(r.y, 0, H0 - side);
    ctx.drawImage(src, x * k, y * k, side * k, side * k, 0, 0, S, S);
    return;
  }
  if (!inside) {
    if (backdrop) ctx.drawImage(backdrop, 0, 0, S, S);
    else { ctx.fillStyle = '#eef3f9'; ctx.fillRect(0, 0, S, S); }
  }
  const s = S / r.side;
  ctx.save();
  ctx.translate(-r.x * s, -r.y * s);
  ctx.scale(s, s);
  drawTurnedImage(ctx, src, turns, W0, H0);
  ctx.restore();
}

// 흐린 바탕: 아주 작게 줄였다가 여러 번 나눠 키우면 어느 브라우저에서나 부드럽게 번진다
function makeBackdrop(src) {
  const w = src.width;
  const h = src.height;
  const m = Math.min(w, h);
  let prev = document.createElement('canvas');
  prev.width = prev.height = 20;
  const p0 = prev.getContext('2d');
  p0.imageSmoothingQuality = 'high';
  p0.drawImage(src, (w - m) / 2, (h - m) / 2, m, m, 0, 0, 20, 20);
  for (const size of [60, 180, 400]) {
    const next = document.createElement('canvas');
    next.width = next.height = size;
    const nctx = next.getContext('2d');
    nctx.imageSmoothingQuality = 'high';
    nctx.drawImage(prev, 0, 0, size, size);
    prev = next;
  }
  const ctx = prev.getContext('2d');
  ctx.fillStyle = 'rgba(25, 31, 40, 0.14)';
  ctx.fillRect(0, 0, prev.width, prev.height);
  return prev;
}

const minZoom = (e) => Math.min(e.W0, e.H0) / Math.max(e.W0, e.H0); // 이만큼 줄이면 사진 전체가 들어온다

async function renderStamped(img, rect, info, look, frame = {}) {
  const S = clamp(Math.round(rect.side), OUT_MIN, OUT_MAX);
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  drawCrop(ctx, img, 1, rect, S, frame.W0 ?? img.naturalWidth ?? img.width, frame.H0 ?? img.naturalHeight ?? img.height, frame.backdrop, frame.turns || 0);
  if (look) drawStamp(ctx, S, info, look); // look이 없으면 스탬프 없이 사진만
  const blob = await canvasBlob(c, 'image/jpeg', JPEG_QUALITY);

  const t = document.createElement('canvas');
  t.width = 360;
  t.height = 360;
  const tctx = t.getContext('2d');
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(c, 0, 0, 360, 360);
  const thumb = await canvasBlob(t, 'image/jpeg', 0.8);
  c.width = c.height = 1;
  t.width = t.height = 1;
  return { file: new File([blob], stampedName(info.date), { type: 'image/jpeg', lastModified: info.date.getTime() }), thumb, size: S };
}

/* ── 즉시 저장: 스탬프 화면 없이, 가운데를 정사각형으로, 마지막에 쓴 스탬프로 ── */

// target: 달력의 끼니 칸이나 사진 보기의 ‘바꾸기’에서 골랐을 때 그 날 · 끼니(· 바꿀 사진). 스탬프 화면 없이 바로 넣고,
// 있던 사진은 새 사진으로 바꾼다. target.plain(달력 칸)이면 스탬프를 찍지 않고 사진만 넣는다
async function quickSave(file, { target = null } = {}) {
  const plain = Boolean(target?.plain);
  const retry = target?.replaceOf ? '사진 교체하기를 다시 눌러 주세요' : '칸을 다시 눌러 주세요';
  if (activeWork) return;
  beginWork();
  showToast('사진을 남기고 있어요', { stay: true });
  let photo;
  try {
    photo = await readPhoto(file);
    // 2026년 11월 1일 전이나 미래에 찍힌 사진은 어디로 넣든 받지 않는다.
    // 달력 칸 · 사진 교체하기에서 그 날 시각으로 옮기기 전에, 사진에 남은 원래 시각으로 먼저 본다
    if (timeBlocked(photo.takenAt)) { showToast(blockNote(photo.takenAt)); return; }
    // 바뀔 사진: 사진 보기의 ‘바꾸기’면 그 사진, 달력 칸이면 그 칸에 있던 사진
    const prev = target
      ? (target.replaceOf ? state.records.find((r) => r.id === target.replaceOf) : mealTaken(target.day, target.meal)) || null
      : null;
    // 그 날 사진이 아니면(시각이 없는 사진 포함) 바뀔 사진의 시각, 빈 칸이면 그 날의 끼니 시각으로
    const adjusted = target && dayKey(photo.takenAt) !== target.day;
    if (adjusted) photo.takenAt = prev ? new Date(prev.takenAt) : slotTime(target);
    const side = Math.min(photo.W0, photo.H0);
    const rect = { x: (photo.W0 - side) / 2, y: (photo.H0 - side) / 2, side };
    if (timeBlocked(photo.takenAt)) { showToast(blockNote(photo.takenAt)); return; }
    const meal = target ? target.meal : mealFor(photo.takenAt);
    const opens = target && slotOpensAt(target.day, meal);
    if (opens) { showToast(slotOpenNote(meal, opens)); return; }
    const replacing = prev;
    const orderIssue = mealOrderIssue({day:dayKey(photo.takenAt), meal, takenAt:+photo.takenAt}, state.records, [replacing?.id]);
    if (orderIssue) { showToast(orderIssue.message, {tone:'error', detail:orderIssue.detail}); return; }
    if (target && snackFull(dayKey(photo.takenAt), meal, replacing?.id)) { showToast(SNACK_FULL_NOTE); return; }
    if (!target && (mealTaken(dayKey(photo.takenAt), meal) || snackFull(dayKey(photo.takenAt), meal))) {
      releasePhoto(photo);
      photo = null;
      await startEdit(file);
      return;
    }
    let out;
    let style = 'none';
    if (plain) out = await renderStamped(photo.img, rect, { date: photo.takenAt, meal }, null);
    else {
      const look = { style: stampStyleNow(), color: settings.stampColor };
      const pick = posePick();
      await charsReady(pick);
      if (POSES[look.style] && !poseImages(pick)[look.style]) throw new Error('art');
      out = await renderStamped(photo.img, rect, { date: photo.takenAt, meal, chars: poseImages(pick) }, look);
      style = look.style;
    }
    const rec = {
      id: uid(),
      takenAt: photo.takenAt.getTime(),
      day: dayKey(photo.takenAt),
      meal,
      style,
      width: out.size,
      height: out.size,
      blob: out.file,
      thumb: out.thumb,
      createdAt: Date.now(),
    };
    try { await db.put(rec, replacing?.id); }
    catch (err) {
      if (err.code === 'MEAL_TIME_ORDER') { showToast(err.message, {tone:'error', detail:err.detail}); return; }
      // 스탬프 없이 넣는 사진은 스탬프 화면으로 보내지 않는다. 칸을 다시 누르면 된다
      if (plain) { showToast(`사진을 저장하지 못했어요. ${retry}`, { tone: 'error' }); return; }
      await startEdit(file, { target, notice: { text: '사진을 저장하지 못했어요', detail: '사진은 그대로 있어요. 아래 버튼으로 다시 시도해 주세요', tone: 'error', stay: true } });
      return;
    }
    state.dbOk = true;
    if (replacing) forgetRecord(replacing.id);
    upsertRecord(rec);
    state.fresh.add(rec.id);
    if (!target) {
      if (state.view !== 'album') showView('album');
      showSavedRecord(meal);
      window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
    renderAll();
    if (target?.meal === 'snack' && !replacing && state.selectedDay === rec.day) revealDaySlot('snack');
    if (style !== 'none') playStampSound(); // 스탬프를 찍을 때만 소리
    const done = target
      ? `${mealLabel(meal) ? `${mealLabel(meal)} ` : ''}사진을 ${replacing ? '교체했어요' : '남겼어요'}`
      : `${fmtClock(photo.takenAt)} 사진을 남겼어요`;
    showToast(adjusted ? `${done}. 다른 날 사진이라 ${shortWhen(photo.takenAt)}으로 넣었어요` : done, { pop: true });
    showFestivalSurprise(rec);
    if (!replacing) try { offerMealSend(rec.day); } catch { /* 사진은 이미 남겼다 */ }
  } catch {
    if (plain) { showToast(`사진을 넣지 못했어요. ${retry}`, { tone: 'error' }); return; }
    await startEdit(file, { target, notice: { text: '사진을 확인해 주세요', detail: '끼니와 시각을 확인한 뒤 아래 버튼으로 저장해 주세요' } });
  } finally {
    releasePhoto(photo);
    endWork();
  }
}

/* ── 스탬프 화면 ── */

let ed = null;
const E = {
  sheet: $('#editor'),
  preview: $('#preview'),
  skel: $('#preview-skel'),
  skelText: $('#preview-skel span'),
  canvas: $('#preview-canvas'),
  hint: $('#ed-hint'),
  reset: $('#crop-reset'),
  fit: $('#ed-fit'),
  rotate: $('#ed-rotate'),
  strip: $('#style-strip'),
  swatches: $('#swatches'),
  time: $('#ed-time'),
  timeText: $('#ed-time-text'),
  timePill: $('#ed-time-pill'),
  done: $('#ed-done'),
  save: $('#ed-save'),
  feedback: $('#ed-feedback'),
  feedbackTitle: $('#ed-feedback-title'),
  feedbackDetail: $('#ed-feedback-detail'),
  existingPhoto: $('#ed-existing-photo'),
  doneLabel: $('#ed-done-label'),
};

// 미래 사진은 남기지 않는다: 지금보다 2시간 넘게 뒤의 시각이면 미래로 본다
// (2시간까지는 기기 시계 · 시간대가 조금 어긋난 것으로 보고 받아 준다)
// 지난 쪽은 앱을 낸 2026년 11월 1일(FIRST_MONTH)부터만 받는다. 그 전 사진은 달력에도 없는 달이라 남기지 않는다
const FUTURE_SLACK = 2 * 60 * 60 * 1000;
const isFuture = (d) => d.getTime() > Date.now() + FUTURE_SLACK;
const isTooEarly = (d) => d < FIRST_MONTH;
const timeBlocked = (d) => isFuture(d) || isTooEarly(d);
const shortWhen = (d) => `${d.getFullYear() !== new Date().getFullYear() ? `${d.getFullYear()}년 ` : ''}${d.getMonth() + 1}월 ${d.getDate()}일 ${fmtClock(d)}`;
// 바로 남기기 알림 · 스탬프 화면 안내 · 시각 고치기 알림
const blockNote = (d) => (isFuture(d)
  ? `미래 시각(${shortWhen(d)})에 찍힌 사진이라 남길 수 없어요`
  : `11월 1일 전(${shortWhen(d)})에 찍힌 사진이라 남길 수 없어요`);
const blockDetail = (d) => `${shortWhen(d)}에 찍힌 사진이에요.\n${isFuture(d)
  ? '지금보다 2시간 넘게 뒤는 미래라서 남길 수 없어요.'
  : '2026년 11월 1일부터 찍은 사진만 남길 수 있어요.'}`;
const editBlockNote = (d) => (isFuture(d)
  ? '지금보다 2시간 넘게 뒤는 미래라서 넣을 수 없어요'
  : '2026년 11월 1일 전 시각은 넣을 수 없어요');

// 시각을 지어내지 않는다: 사진에 시각이 없을 때만 알려 준다
const TIME_NOTES = {
  file: '파일에 남은 시각이에요. 맞는지 확인해 주세요',
  now: '촬영 시각이 없어 지금 시각을 넣었어요',
};

const infoOf = (e) => ({ date: e.takenAt, meal: e.meal, chars: poseImages(e.pose, e.poseDisplay), charPos: e.charPos });
const lookOf = (e, pop = null) => ({ style: e.style, color: e.color, pop });

async function startEdit(file, { camera = false, target = null, notice = null } = {}) {
  hideToast();
  const mine = {
    id: uid(), createdAt: Date.now(), version: 0, job: null, source: file, busy: false,
    file: null, thumb: null, persistedVersion: null,
    meal: null, mealAuto: true, ready: false, crop: null, cropMoved: false,
    style: stampStyleNow(), color: settings.stampColor,
    pose: posePick(), // 사진마다 다른 모습
    charPos: null, // 캐릭터를 옮긴 자리 (없으면 도장에 붙어 있다)
    turns: 0, geometryVersion: 0,
  };
  ed = mine;
  fillEditorFeedback();
  E.canvas.hidden = true;
  E.skel.hidden = false;
  E.reset.hidden = true;
  E.rotate.hidden = true;
  E.fit.hidden = true;
  E.done.disabled = true;
  E.save.disabled = true;
  E.timeText.textContent = '';
  E.timePill.classList.remove('is-guess');
  E.skel.classList.remove('is-err');
  E.skelText.textContent = '사진을 준비하고 있어요';
  E.hint.textContent = STYLES.find((s) => s.id === mine.style)?.character
    ? '사진과 캐릭터를 끌어서 옮겨요' : '끌어서 옮기고, 두 손가락으로 줄이거나 키워요';
  E.hint.classList.remove('gone');
  buildStrip();
  openSheet(E.sheet);
  E.strip.scrollLeft = 0;
  revealTile(E.strip.querySelector('[aria-checked="true"]'));

  try {
    const photo = await readPhoto(file);
    if (ed !== mine) { URL.revokeObjectURL(photo.url); return; }
    if (timeBlocked(photo.takenAt)) {
      URL.revokeObjectURL(photo.url);
      E.skel.classList.add('is-err');
      E.hint.classList.add('gone');
      E.skelText.textContent = blockDetail(photo.takenAt);
      return;
    }
    Object.assign(mine, photo);
    // 방금 카메라로 찍은 사진이면 지금 시각이 곧 찍은 시각이다
    if (camera && mine.timeSource !== 'exif') mine.timeSource = 'camera';
    mine.meal = target ? target.meal : mealFor(mine.takenAt);
    if (target) {
      const prev = state.records.find((r) => r.id === target.replaceOf) || mealTaken(target.day, target.meal);
      if (dayKey(mine.takenAt) !== target.day) {
        mine.takenAt = prev ? new Date(prev.takenAt) : slotTime(target);
        mine.timeSource = 'edited';
        const adjustedNote = `다른 날 사진이라 ${shortWhen(mine.takenAt)}으로 맞췄어요`;
        notice = notice ? { ...notice, detail: adjustedNote } : { text: '선택한 날의 시각으로 맞췄어요', detail: adjustedNote };
      }
      mine.replaceId = prev?.id || null;
      mine.replaceOf = target.replaceOf || null; // 사진 보기에서 바꾸기로 한 사진 (끼니를 바꿔도 이 사진을 바꾼다)
      mine.mealAuto = false;
    }
    await charsReady(mine.pose);
    if (ed !== mine) { releasePhoto(mine); return; }
    mine.crop = { cx: mine.W0 / 2, cy: mine.H0 / 2, z: 1 };

    buildPreview(mine);
    mine.ready = true;

    E.skel.hidden = true;
    E.canvas.hidden = false;
    E.done.disabled = false;
    E.save.disabled = false;
    fillFields();
    stampIn();
    markDirty();
    if (notice) showToast(notice.text, notice);
    setTimeout(() => { if (ed === mine) E.hint.classList.add('gone'); }, 2600);
  } catch {
    if (ed !== mine) return;
    E.skel.classList.add('is-err');
    E.hint.classList.add('gone');
    E.skelText.textContent = '사진을 열지 못했어요.\n다른 사진으로 다시 시도해 주세요.';
  }
}

// 스탬프 고르기: 작은 그림 타일 일곱 개가 한 줄에. 결과는 위의 큰 사진에서 바로 보인다.
// 캐릭터는 얼굴, 나머지는 모양을 닮은 작은 표시. 고른 캐릭터를 한 번 더 누르면 다른 포즈
const STYLE_GLYPH = {
  basic: '<span class="g-basic"><i></i><i></i></span>',
  big: '<b class="g-big">7:46</b>',
  film: '<b class="g-film">\'26</b>',
  meal: '<span class="g-mix"><b></b><i></i><i></i></span>', // 끼니 꼬리표 + 시각 + 날짜를 섞은 모양
  capsule: '<span class="g-capsule"></span>',
  none: '<span class="g-none"></span>', // 빗금 친 동그라미: 스탬프 없음
};
// 스탬프 줄은 칸 크기를 그대로 두고 옆으로 넘긴다. 고른 칸이 가려져 있으면 보이게 옮긴다
function revealTile(tile, smooth = false) {
  if (!tile) return;
  const strip = E.strip.getBoundingClientRect();
  const r = tile.getBoundingClientRect();
  const pad = parseFloat(getComputedStyle(E.strip).paddingLeft) || 0;
  const left = r.left - (strip.left + pad);
  const right = r.right - (strip.right - pad);
  const dx = left < 0 ? left : right > 0 ? right : 0;
  if (dx) E.strip.scrollBy({ left: dx, behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
}
function buildStrip() {
  const shown = shownCharacters();
  E.strip.innerHTML = STYLES.filter((s) => !s.character || shown.includes(s.id)).map((s) =>
    `<button class="st-tile" type="button" role="radio" data-style="${s.id}" aria-checked="${s.id === ed.style}" aria-label="${s.label}"${s.character ? ' aria-description="한 번 더 누르면 다른 포즈"' : ''}>`
    + `<span class="t-box" aria-hidden="true">${s.character ? `<img src="${ART[s.id].face}" alt="">` : STYLE_GLYPH[s.id] || ''}</span>`
    + `<span class="t-name" aria-hidden="true">${s.label}</span></button>`).join('');
}

function fillLook() {
  for (const b of $$('[data-style]', E.strip)) {
    const on = b.dataset.style === ed.style;
    b.setAttribute('aria-checked', String(on));
  }
  for (const b of $$('[data-color]', E.swatches)) b.setAttribute('aria-checked', String(b.dataset.color === ed.color));
  E.swatches.classList.toggle('is-off', !styleUsesColor(ed.style));
}

// 다른 모습의 오둥이·퍼펭이로 바꾼다
function shufflePose() {
  if (!ed?.ready || ed.busy || !POSES[ed.style]) return;
  const mine = ed;
  // 새 포즈가 준비되는 동안 현재 보이는 그림을 유지한다. 저장은 선택한 포즈의 로드를 따로 확인한다.
  ed.poseDisplay = poseImages(ed.pose, ed.poseDisplay);
  ed.pose = { ...ed.pose, [ed.style]: randomPose(ed.style, ed.pose[ed.style]) };
  charsReady(ed.pose).then(() => { if (ed === mine) { ed.stampLayer = null; schedulePreview(); } });
  stampIn({ preview: true });
  markDirty();
}

function fillFields() {
  const d = ed.takenAt;
  const [ampm, hm] = fmtClock(d).split(' ');
  E.timeText.innerHTML = `${d.getMonth() + 1}월 ${d.getDate()}일 <small>${ampm}</small> ${hm}`;
  E.time.setAttribute('aria-label', `촬영 시각 ${monthDay(d)} ${fmtClock(d)}`);
  E.time.value = toLocalInput(d);
  E.time.min = toLocalInput(FIRST_MONTH);
  E.time.max = toLocalInput(new Date(Date.now() + FUTURE_SLACK));
  E.timePill.classList.toggle('is-guess', Boolean(TIME_NOTES[ed.timeSource]));
  edMealBar.show();
  fillLook();
  fillEditorFeedback();
}

function fillEditorFeedback() {
  const ready = ed?.ready;
  const taken = ready ? mealTaken(dayKey(ed.takenAt), ed.meal, ed.id) : null;
  // 사진 보기의 ‘사진 교체하기’로 연 경우: 바꿀 사진. 다른 사진이 있는 끼니로 옮기면(clash) 그 사진을 보여 준다
  const replacing = ready && ed.replaceOf ? state.records.find((r) => r.id === ed.replaceOf) || null : null;
  const clash = Boolean(replacing && taken && taken.id !== replacing.id);
  const shown = clash ? taken : replacing || taken;
  const note = ready && ed.notice;
  const meal = ready ? mealLabel(ed.meal) : '';
  let title = '', detail = '';
  if (ready && replacing && !clash) {
    title = '원래 사진을 새 사진으로 바꿔요';
    detail = TIME_NOTES[ed.timeSource] || '';
  } else if (ready && snackFull(dayKey(ed.takenAt), ed.meal, ed.id, ed.replaceOf)) {
    title = '간식 사진이 두 장 있어요';
    detail = '간식은 하루 두 장까지예요. 다른 끼니를 골라 주세요';
  } else if (ready) {
    title = taken ? `${meal} 사진이 있어요` : meal ? `${meal} 사진으로 남겨요` : '끼니 구분 없이 남겨요';
    detail = clash ? '다른 끼니를 골라 주세요' : TIME_NOTES[ed.timeSource] || (taken ? '새 사진으로 교체할 수 있어요' : '');
  }
  const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  setPhrases(E.feedbackTitle, note ? note.text : title);
  setPhrases(E.feedbackDetail, note ? note.detail : detail);
  E.feedback.dataset.tone = note?.tone || 'info';
  E.existingPhoto.hidden = !shown || Boolean(note);
  if (shown && !note) {
    const src = thumbUrl(shown);
    if (E.existingPhoto.getAttribute('src') !== src) E.existingPhoto.src = src;
  } else E.existingPhoto.removeAttribute('src');
  setText(E.doneLabel, ed?.busy ? '저장 중' : shown ? '기록 교체' : '기록만 남기기');
}

// 끼니 막대: 다섯 칸(아침 · 점심 · 저녁 · 간식 · 없음)의 이름이 막대 안에 있다.
// 흰 손잡이를 끌면 손가락을 따라가고, 놓으면 가까운 칸에 붙는다. 손잡이 위 이름이 고른 끼니.
// 스탬프 화면(끄는 동안 바로 바뀜)과 사진 보기(놓을 때 한 번 저장)에서 같이 쓴다
const MEAL_STOPS = ['breakfast', 'lunch', 'dinner', 'snack', null];
const stopLabel = (m) => mealLabel(m) || '끼니 없음';
function mealBar(track, { current, choose, ready, live }) {
  const n = MEAL_STOPS.length;
  const labels = $$('.mp-labels > span', track);
  const fills = $$('.mp-records > i', track);
  const paint = (p) => {
    const i = clamp(Math.round(p), 0, n - 1);
    // 간식·끼니 없음도 기록 색상은 표시한다. 한 장 제한/교체 여부와는 별개다.
    const records = ed?.ready ? recordsOn(dayKey(ed.takenAt)).filter((r) => r.id !== ed.id) : [];
    const occupied = MEAL_STOPS.map((meal) => records.some((r) => (r.meal ?? null) === meal));
    track.style.setProperty('--p', String(p / (n - 1)));
    track.classList.toggle('record-selected', occupied[i]);
    fills.forEach((el, k) => {
      el.classList.toggle('recorded', occupied[k]);
      el.classList.toggle('join-left', occupied[k] && Boolean(occupied[k - 1]));
      el.classList.toggle('join-right', occupied[k] && Boolean(occupied[k + 1]));
    });
    labels.forEach((el, k) => {
      el.classList.toggle('on', k === i);
      el.classList.toggle('recorded', occupied[k]);
    });
    track.setAttribute('aria-valuenow', String(i));
    track.setAttribute('aria-valuetext', `${stopLabel(MEAL_STOPS[i])}${occupied[i] ? ', 사진 있음' : ''}`);
  };
  const show = () => paint(MEAL_STOPS.indexOf(current() ?? null));
  const pick = (i) => {
    const meal = MEAL_STOPS[i];
    if (ready() && meal !== (current() ?? null)) choose(meal);
  };
  const at = (e) => {
    const r = track.getBoundingClientRect();
    const w = (r.width - 8) / n; // 한 칸 너비 = 손잡이 너비
    return clamp((e.clientX - r.left - 4 - w / 2) / Math.max(1, w * (n - 1)), 0, 1) * (n - 1);
  };
  let drag = null;
  let last = 0;
  track.addEventListener('pointerdown', (e) => {
    if (!ready()) return;
    e.preventDefault();
    e.stopPropagation();
    try { track.setPointerCapture(e.pointerId); } catch { /* 잡지 못해도 움직임은 받는다 */ }
    drag = e.pointerId;
    track.classList.add('is-dragging');
    last = at(e);
    paint(last);
    if (live) pick(Math.round(last));
  });
  track.addEventListener('pointermove', (e) => {
    if (drag !== e.pointerId) return;
    last = at(e);
    paint(last);
    if (live) pick(Math.round(last));
  });
  const end = (e) => {
    if (drag !== e.pointerId) return;
    drag = null;
    track.classList.remove('is-dragging');
    if (e.type === 'pointerup') pick(Math.round(last));
    show(); // 가까운 칸에 붙는다 (못 바꿨으면 원래 칸으로)
  };
  track.addEventListener('pointerup', end);
  track.addEventListener('pointercancel', end);
  track.addEventListener('keydown', (e) => {
    if (!ready()) return;
    const now = MEAL_STOPS.indexOf(current() ?? null);
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    const next = step ? now + step : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null;
    if (next === null) return;
    e.preventDefault();
    pick(clamp(next, 0, n - 1));
    show();
  });
  return { show };
}

const edMealBar = mealBar($('#meal-track'), {
  current: () => ed?.meal,
  ready: () => Boolean(ed?.ready && !ed.busy),
  live: true, // 끄는 동안 사진 속 도장 글씨도 바로 바뀐다
  choose: (meal) => {
    ed.meal = meal;
    ed.mealAuto = false;
    hideToast();
    changed(); // 혼합 스탬프 · 도장에는 끼니가 찍힌다
  },
});

// 처음 찍을 때는 도장 효과, 모양을 고를 때는 농도를 유지한 작은 움직임만 준다.
function stampIn({ preview = false } = {}) {
  const mine = ed;
  if (!mine) return;
  const motion = mine.stampMotion = (mine.stampMotion || 0) + 1;
  if (mine.style !== 'none') playStampSound(); // ‘없음’은 찍는 소리 없이
  if (!settings.effects || reducedMotion()) { drawPreview(); return; }
  const start = performance.now();
  const dur = preview ? 180 : 380;
  const lift = preview ? .06 : .45;
  drawPreview({ scale: 1 + lift, alpha: preview ? 1 : 0 });
  // 화면이 잠시 가려져 애니메이션이 멈춰도 스탬프는 반드시 제자리에 그려 둔다
  setTimeout(() => { if (ed === mine && mine.stampMotion === motion) drawPreview(); }, dur + 120);
  const step = (now) => {
    if (ed !== mine || mine.stampMotion !== motion) return;
    if (mine.gesturing) { drawPreview(); return; }
    const p = Math.min(1, (now - start) / dur);
    if (p >= 1) { drawPreview(); return; }
    drawPreview({ scale: 1 + lift * (1 - easeOutBack(Math.max(0, p))), alpha: preview ? 1 : clamp(p * 3, 0, 1) });
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// 확대해도 흐려지지 않을 만큼만 줄인 미리보기용 사본
function buildPreview(e) {
  for (const key of ['base', 'backdrop']) if (e[key]) { e[key].width = e[key].height = 1; e[key] = null; }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const css = Math.max(200, E.preview.clientWidth || 402);
  const P = Math.round(css * dpr);
  E.canvas.width = P;
  E.canvas.height = P;

  const minSide = Math.min(e.W0, e.H0);
  const k = Math.min(1, (css * 1.5) / minSide, 2048 / Math.max(e.W0, e.H0));
  const base = document.createElement('canvas');
  base.width = Math.max(1, Math.round(e.W0 * k));
  base.height = Math.max(1, Math.round(e.H0 * k));
  const bctx = base.getContext('2d');
  bctx.imageSmoothingQuality = 'high';
  drawTurnedImage(bctx, e.img, e.turns || 0, base.width, base.height);
  e.base = base;
  e.baseK = base.width / e.W0;
  e.backdrop = makeBackdrop(base);
}

// 원본 좌표의 정사각형 자르기 영역.
// 채울 때(z ≥ 1)는 사진 밖으로 나가지 않게, 줄였을 때(z < 1)는 사진이 정사각형 밖으로 나가지 않게 붙잡는다.
const keepIn = (c, side, dim) => (side <= dim ? clamp(c, side / 2, dim - side / 2) : clamp(c, dim - side / 2, side / 2));
function cropRect(e) {
  e.crop.z = clamp(e.crop.z, minZoom(e), MAX_ZOOM);
  const side = Math.min(e.W0, e.H0) / e.crop.z;
  e.crop.cx = keepIn(e.crop.cx, side, e.W0);
  e.crop.cy = keepIn(e.crop.cy, side, e.H0);
  return { x: e.crop.cx - side / 2, y: e.crop.cy - side / 2, side };
}

// 사진이 정사각형이 아니면 ‘전체 보기’ 버튼을 보인다
const isFit = (e) => e.crop.z <= minZoom(e) + 0.001;
function fillFit() {
  E.rotate.hidden = !ed?.ready;
  const can = ed?.ready && minZoom(ed) < 0.995;
  E.fit.hidden = !can;
  if (!can) return;
  const fit = isFit(ed);
  E.fit.classList.toggle('is-fit', fit);
  E.fit.setAttribute('aria-label', fit ? '꽉 채우기' : '사진 전체 보기');
}

function toggleFit() {
  if (!ed?.ready || ed.busy || minZoom(ed) >= 0.995) return;
  stopEditorTurn(ed);
  const from = { ...ed.crop };
  const to = isFit(ed) ? { cx: ed.W0 / 2, cy: ed.H0 / 2, z: 1 } : { cx: ed.W0 / 2, cy: ed.H0 / 2, z: minZoom(ed) };
  ed.cropMoved = to.z !== 1;
  const mine = ed;
  const geometry = ++mine.geometryVersion;
  const done = () => { if (ed !== mine || mine.geometryVersion !== geometry) return; ed.crop = to; changed(); };
  if (!settings.effects || reducedMotion()) { done(); return; }
  const start = performance.now();
  const dur = 260;
  const step = (now) => {
    if (ed !== mine || mine.geometryVersion !== geometry) return;
    const p = Math.min(1, (now - start) / dur);
    if (p >= 1) { done(); return; }
    const q = 1 - (1 - p) ** 3;
    ed.crop = { cx: from.cx + (to.cx - from.cx) * q, cy: from.cy + (to.cy - from.cy) * q, z: from.z * (to.z / from.z) ** q };
    drawPreview();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  setTimeout(() => { if (ed === mine && ed.crop !== to && performance.now() - start > dur + 100) done(); }, dur + 160);
}

const PHOTO_TURN_MS = 240;
function editorTurnAngle(e) {
  if (!e?.turnMotion) return 0;
  const p = clamp((performance.now() - e.turnMotion.start) / PHOTO_TURN_MS, 0, 1);
  return e.turnMotion.from * (1 + Math.cos(Math.PI * p)) / 2;
}

function stopEditorTurn(e) {
  if (!e?.turnMotion) return;
  cancelAnimationFrame(e.turnMotion.frame);
  clearTimeout(e.turnMotion.timer);
  e.turnMotion = null;
}

function animateEditorTurn(e, from) {
  stopEditorTurn(e);
  // 직접 돌리는 사진의 움직임은 ‘셔터 소리 · 스탬프 효과’ 설정과 별개다.
  if (reducedMotion()) return;
  const motion = e.turnMotion = { from, start: performance.now() };
  const finish = () => {
    if (ed !== e || e.turnMotion !== motion) return;
    stopEditorTurn(e);
    drawPreview();
  };
  const step = () => {
    if (ed !== e || e.turnMotion !== motion) return;
    if (performance.now() - motion.start >= PHOTO_TURN_MS) { finish(); return; }
    drawPreview();
    motion.frame = requestAnimationFrame(step);
  };
  motion.frame = requestAnimationFrame(step);
  // 화면을 잠시 가려 프레임이 멈춰도 다음에 볼 때는 최종 각도로 남긴다.
  motion.timer = setTimeout(finish, PHOTO_TURN_MS + 80);
}

function rotateEditor() {
  if (!ed?.ready || ed.busy) return;
  const from = editorTurnAngle(ed) - Math.PI / 2;
  const {W0, H0, crop} = ed;
  ed.geometryVersion++;
  ed.turns = (ed.turns + 1) % 4;
  ed.W0 = H0; ed.H0 = W0;
  ed.crop = {cx:H0 - crop.cy, cy:crop.cx, z:crop.z};
  buildPreview(ed);
  // 저장할 각도는 즉시 확정하고, 미리보기만 현재 보이는 각도에서 이어 돌린다.
  animateEditorTurn(ed, from);
  changed();
}

let frame = 0;
function schedulePreview() {
  if (frame) return;
  frame = requestAnimationFrame(() => { frame = 0; drawPreview(); });
}

function drawPreview(pop = null) {
  if (!ed?.base) return;
  const c = E.canvas;
  const ctx = c.getContext('2d');
  const r = cropRect(ed);
  const angle = editorTurnAngle(ed);
  ctx.clearRect(0, 0, c.width, c.height);
  if (angle) ctx.drawImage(ed.backdrop, 0, 0, c.width, c.height);
  ctx.save();
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(angle);
  ctx.translate(-c.width / 2, -c.height / 2);
  drawCrop(ctx, ed.base, ed.baseK, r, c.width, ed.W0, ed.H0, ed.backdrop);
  ctx.restore();
  const key = JSON.stringify([ed.style, ed.color, +ed.takenAt, ed.meal, ed.pose, ed.charPos,
    ...Object.values(poseImages(ed.pose)).map((img) => img?.src), SEAL_RING.img?.src, SEAL_DISC.img?.src]);
  if (pop) drawStamp(ctx, c.width, infoOf(ed), lookOf(ed, pop));
  else {
    if (!ed.stampLayer || ed.stampKey !== key) {
      if (!ed.stampLayer) ed.stampLayer = document.createElement('canvas');
      ed.stampLayer.width = ed.stampLayer.height = c.width;
      drawStamp(ed.stampLayer.getContext('2d'), c.width, infoOf(ed), lookOf(ed));
      ed.stampKey = key;
    }
    ctx.drawImage(ed.stampLayer, 0, 0);
  }
  E.reset.hidden = !ed.cropMoved && !ed.charPos && !ed.turns;
  fillFit();
}

// 스탬프·시각·식사·위치가 바뀌면 저장본을 다시 만든다
function changed() {
  drawPreview();
  markDirty();
}

function markDirty() {
  if (!ed) return;
  const mine = ed;
  mine.version++;
  mine.file = null;
  mine.job = null;
}

async function exportFor(e, v) {
  await charsReady(e.pose);
  if (POSES[e.style] && !poseImages(e.pose)[e.style]) throw new Error('art');
  if (e.job && e.job.v === v) return e.job.p;
  const p = renderStamped(e.img, cropRect(e), infoOf(e), lookOf(e), { W0: e.W0, H0: e.H0, backdrop: e.backdrop, turns:e.turns }).then((out) => {
    if (e.version !== v) return null;
    e.file = out.file;
    e.thumb = out.thumb;
    e.outSize = out.size;
    return e.file;
  }).catch((err) => { e.job = null; throw err; });
  e.job = { v, p };
  return p;
}

async function persistEdit(e) {
  if (!e.file) return false;
  const isNew = e.persistedVersion === null;
  const rec = {
    id: e.id,
    takenAt: e.takenAt.getTime(),
    day: dayKey(e.takenAt),
    meal: e.meal,
    style: e.style,
    width: e.outSize,
    height: e.outSize,
    blob: e.file,
    thumb: e.thumb,
    createdAt: e.createdAt,
  };
  try {
    await db.put(rec, e.replaceId);
    state.dbOk = true;
  } catch (err) {
    if (err.code === 'MEAL_TIME_ORDER') throw err;
    return false;
  }
  e.persistedVersion = e.version;
  upsertRecord(rec);
  if (isNew) state.fresh.add(rec.id);
  if (e.replaceId) { forgetRecord(e.replaceId); e.replaceId = null; }
  showSavedRecord(e.meal);
  renderAll();
  return true;
}

// 스탬프 화면 아래 두 버튼과 위의 X
//  · 기록만 남기기(왼쪽): 앱(앨범 탭 · 달력)에 남기고 닫는다
//  · 사진 저장(오른쪽 주 버튼): 아이폰 공유 화면의 ‘이미지 저장’으로 사진 앱에 넣고, 앱에도 남기고 닫는다 (웹앱은 공유 화면 없이 바로 넣을 수 없다)
//  · X(닫기): 남기지 않고 닫는다
// 한 끼니에 한 장: 그날 그 끼니 사진이 이미 있으면 바꿀지 묻고, 취소하면 스탬프 화면에 그대로 남아 끼니를 고를 수 있다
function readyToKeep(e) {
  if (timeBlocked(e.takenAt)) { showToast(editBlockNote(e.takenAt), { tone: 'error' }); return false; }
  // 오늘의 아직 안 열린 끼니(달력 칸과 같은 규칙: 아침 3시 · 점심 9시 · 저녁 15시)로는 남기지 않는다
  const day = dayKey(e.takenAt);
  const opens = MAIN_MEALS.includes(e.meal) ? slotOpensAt(day, e.meal) : null;
  if (opens) { showToast(slotOpenNote(e.meal, opens)); return false; }
  const orderIssue = mealOrderIssue({id:e.id, day, meal:e.meal, takenAt:+e.takenAt}, state.records, [e.replaceOf]);
  if (orderIssue) { showToast(orderIssue.message, {tone:'error', detail:orderIssue.detail}); return false; }
  if (snackFull(day, e.meal, e.id, e.replaceOf)) { showToast(SNACK_FULL_NOTE, { detail: '다른 끼니를 고르거나 있던 간식 사진을 바꿔 주세요' }); return false; }
  const taken = mealTaken(day, e.meal, e.id);
  // 사진 보기의 ‘사진 교체하기’: 보던 사진을 바꾼다. 다른 사진이 있는 끼니로 옮기면 두 장이 한꺼번에 사라지지 않게 막는다
  if (e.replaceOf) {
    if (taken && taken.id !== e.replaceOf) { showToast(`이날 ${mealLabel(e.meal)} 사진이 이미 있어요. 다른 끼니를 골라 주세요`); return false; }
    e.replaceId = e.replaceOf;
    return true;
  }
  // 앞서 바꾸기로 했던 사진이 지금 끼니 · 날과 겹치지 않으면 바꾸기는 취소 (끼니를 바꾼 뒤 엉뚱한 사진이 지워지지 않게)
  if (e.replaceId && e.replaceId !== taken?.id) e.replaceId = null;
  if (taken && e.replaceId !== taken.id) {
    if (!window.confirm(`${day === dayKey(new Date()) ? '오늘' : '이날'} ${mealLabel(e.meal)} 사진이 이미 있어요.\n새 사진으로 바꿀까요?`)) {
      hideToast();
      return false;
    }
    e.replaceId = taken.id;
  }
  return true;
}

function setEditorBusy(mine, busy) {
  if (busy) { stopEditorTurn(mine); drawPreview(); }
  mine.busy = busy;
  E.done.disabled = E.save.disabled = busy;
  $('#ed-close').disabled = busy;
  // 안내 영역은 화면 읽기에서 계속 접근 가능하게 두고 조작부만 잠근다.
  for (const el of [E.strip, $('#meal-seg'), $('.ed-row')]) el.inert = busy;
  E.preview.inert = busy;
  E.preview.setAttribute('aria-busy', String(busy));
  fillEditorFeedback();
}
async function finishEditor(share = false) {
  const mine = ed;
  if (!mine?.ready || mine.busy || !readyToKeep(mine)) return;
  setEditorBusy(mine, true);
  beginWork();
  showToast(share ? '사진을 준비하고 있어요' : '사진을 남기고 있어요', { stay: true, tone: 'busy' });
  try {
    if (!mine.file) await exportFor(mine, mine.version);
    if (share) {
      hideToast();
      const result = await shareFiles([mine.file]);
      if (result === 'cancelled') return;
      if (result === 'retry') { showToast('사진을 준비했어요', { detail: '사진 저장을 한 번 더 눌러 주세요' }); return; }
      if (result === 'error') { showToast('저장 화면을 열지 못했어요', { tone: 'error', detail: '사진 저장을 눌러 다시 시도해 주세요' }); return; }
    }
    showToast('사진을 남기고 있어요', { stay: true, tone: 'busy' });
    const replacing = Boolean(mine.replaceId);
    if (!await persistEdit(mine)) {
      showToast('사진을 저장하지 못했어요', { stay: true, tone: 'error', detail: '사진은 그대로 있어요. 아래 버튼으로 다시 시도해 주세요' });
      return;
    }
    setEditorBusy(mine, false);
    closeEditor();
    showToast(`${mealLabel(mine.meal) ? `${mealLabel(mine.meal)} ` : ''}사진을 ${replacing ? '교체했어요' : '남겼어요'}`, { pop: true });
    showFestivalSurprise({meal: mine.meal, day: dayKey(mine.takenAt)});
    if (!replacing) try { offerMealSend(dayKey(mine.takenAt)); } catch { /* 사진은 이미 남겼다 */ }
  } catch (err) { showToast(err.code === 'MEAL_TIME_ORDER' ? err.message : '사진을 준비하지 못했어요', { tone: 'error', detail: err.code === 'MEAL_TIME_ORDER' ? err.detail : '아래 버튼으로 다시 시도해 주세요' }); }
  finally {
    if (ed === mine) setEditorBusy(mine, false);
    endWork();
  }
}
const editorDone = () => finishEditor(false);
const editorSave = () => finishEditor(true);

// 아이폰 공유 화면을 연다(‘이미지 저장’을 고르면 사진 앱에). 공유를 못 쓰는 브라우저에서는 파일로 내려받는다
async function shareFiles(files) {
  if (navigator.canShare && navigator.canShare({ files })) {
    try {
      await navigator.share({ files });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
      if (err?.name === 'NotAllowedError') return 'retry';
      return 'error';
    }
  }
  for (const f of files) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return 'downloaded';
}

function releasePhoto(photo) {
  if (!photo) return;
  if (photo.url) URL.revokeObjectURL(photo.url);
  if (photo.img) { photo.img.removeAttribute('src'); photo.img = null; }
  for (const key of ['base', 'backdrop', 'stampLayer']) {
    if (photo[key]) photo[key].width = photo[key].height = 1;
    photo[key] = null;
  }
  photo.source = photo.file = photo.thumb = photo.job = null;
}

// 쓰기가 끝난 다음에만 닫는다. 실패하면 편집 중인 사진을 그대로 둔다.
function closeEditor() {
  if (ed?.busy) return;
  const mine = ed;
  stopEditorTurn(mine);
  ed = null;
  E.canvas.width = E.canvas.height = 1;
  closeSheet(E.sheet);
  hideToast();
  releasePhoto(mine);
}

function bindEditor() {
  $('#ed-close').addEventListener('click', () => closeEditor()); // 남기지 않고 닫기
  E.done.addEventListener('click', editorDone);
  E.save.addEventListener('click', editorSave);

  E.strip.addEventListener('click', (e) => {
    const b = e.target.closest('[data-style]');
    if (!b || !ed?.ready || ed.busy) return;
    revealTile(b, true);
    if (b.dataset.style === ed.style) { shufflePose(); return; } // 고른 캐릭터를 한 번 더 누르면 다른 모습
    {
      const mine = ed;
      ed.style = b.dataset.style;
      charsReady(ed.pose).then(() => { if (ed === mine) { ed.stampLayer = null; schedulePreview(); } });
      settings.stampStyle = ed.style;
      saveSettings();
      fillLook();
      stampIn({ preview: true });
      markDirty();
    }
  });

  E.swatches.addEventListener('click', (e) => {
    const b = e.target.closest('[data-color]');
    if (!b || !ed?.ready || ed.busy || b.dataset.color === ed.color) return;
    ed.color = b.dataset.color;
    settings.stampColor = ed.color;
    saveSettings();
    fillLook();
    changed();
  });


  E.time.addEventListener('change', () => {
    if (!ed?.ready || ed.busy) return;
    const d = fromLocalInput(E.time.value);
    if (!d) { fillFields(); return; }
    if (timeBlocked(d)) { showToast(editBlockNote(d), { tone: 'error' }); fillFields(); return; } // 원래 시각으로 되돌린다
    hideToast();
    ed.takenAt = d;
    ed.timeSource = 'edited';
    if (ed.mealAuto) ed.meal = mealFor(d);
    fillFields();
    changed();
  });

  E.fit.addEventListener('click', toggleFit);
  E.rotate.addEventListener('click', rotateEditor);

  E.reset.addEventListener('click', () => {
    if (!ed?.ready || ed.busy) return;
    stopEditorTurn(ed);
    ed.geometryVersion++;
    if (ed.turns) {
      ed.turns = 0;
      ed.W0 = ed.img.naturalWidth; ed.H0 = ed.img.naturalHeight;
      buildPreview(ed);
    }
    ed.crop = { cx: ed.W0 / 2, cy: ed.H0 / 2, z: 1 };
    ed.cropMoved = false;
    ed.charPos = null; // 캐릭터도 도장 옆으로
    changed();
  });

  // 한 손가락: 옮기기, 두 손가락: 키우기 · 줄이기
  const pointers = new Map();
  let gesture = null;
  let lastTap = 0;
  const center = (pts) => ({ x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length });
  const spread = (pts) => (pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0);

  const beginGesture = () => {
    const pts = [...pointers.values()];
    gesture = {
      n: pts.length, p: center(pts), d: spread(pts),
      cx: ed.crop.cx, cy: ed.crop.cy, z: ed.crop.z, moved: gesture?.moved || false,
    };
  };

  // 캐릭터를 집었는지: 그림 둘레의 투명 여백은 빼고 가운데 쪽만
  const charAt = (x, y) => {
    const box = characterBox(1, ed.style, infoOf(ed));
    if (!box) return null;
    const r = E.canvas.getBoundingClientRect();
    const nx = (x - r.left) / r.width;
    const ny = (y - r.top) / r.height;
    const pad = box.size * 0.16;
    if (nx < box.x + pad || nx > box.x + box.size - pad || ny < box.y + pad || ny > box.y + box.size - pad) return null;
    return { cx: box.x + box.size / 2, cy: box.y + box.size / 2, rect: r };
  };

  E.preview.addEventListener('pointerdown', (e) => {
    if (!ed?.ready || ed.busy || e.target.closest('button')) return;
    stopEditorTurn(ed);
    drawPreview();
    e.preventDefault();
    if (gesture?.mode === 'char') return; // 캐릭터를 옮기는 중엔 다른 손가락은 무시
    E.hint.classList.add('gone');
    if (!pointers.size) {
      const hit = charAt(e.clientX, e.clientY);
      if (hit) {
        try { E.preview.setPointerCapture(e.pointerId); } catch { /* 이미 끝난 손가락 */ }
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        gesture = { mode: 'char', p: { x: e.clientX, y: e.clientY }, from: { x: hit.cx, y: hit.cy }, rect: hit.rect, moved: false };
        ed.gesturing = true;
        return;
      }
    }
    try { E.preview.setPointerCapture(e.pointerId); } catch { /* 이미 끝난 손가락 */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    E.preview.classList.add('grabbing');
    E.hint.classList.add('gone');
    ed.gesturing = true;
    beginGesture();
  });

  E.preview.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId) || !gesture || !ed?.ready) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture.mode === 'char') {
      const dx = e.clientX - gesture.p.x;
      const dy = e.clientY - gesture.p.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) gesture.moved = true;
      if (!gesture.moved) return;
      ed.charPos = {
        x: clamp(gesture.from.x + dx / gesture.rect.width, 0.08, 0.92),
        y: clamp(gesture.from.y + dy / gesture.rect.height, 0.08, 0.92),
      };
      schedulePreview();
      return;
    }
    const pts = [...pointers.values()];
    if (pts.length !== gesture.n) { beginGesture(); return; }
    const c = center(pts);
    let z = gesture.z;
    if (pts.length > 1 && gesture.d > 0) z = clamp(gesture.z * (spread(pts) / gesture.d), minZoom(ed), MAX_ZOOM);
    const cssSize = E.canvas.getBoundingClientRect().width || 1;
    const k = Math.min(ed.W0, ed.H0) / z / cssSize;
    ed.crop = { z, cx: gesture.cx - (c.x - gesture.p.x) * k, cy: gesture.cy - (c.y - gesture.p.y) * k };
    if (Math.abs(c.x - gesture.p.x) + Math.abs(c.y - gesture.p.y) > 2 || z !== gesture.z) gesture.moved = true;
    schedulePreview();
  });

  const endPointer = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (gesture?.mode === 'char') {
      const moved = gesture.moved;
      gesture = null;
      E.preview.classList.remove('grabbing');
      if (!ed?.ready || ed.busy) return;
      ed.gesturing = false;
      lastTap = 0;
      if (moved) changed();
      else shufflePose(); // 캐릭터를 톡 누르면 다른 포즈
      return;
    }
    if (pointers.size) { beginGesture(); return; }
    E.preview.classList.remove('grabbing');
    const moved = gesture?.moved;
    gesture = null;
    if (!ed?.ready || ed.busy) return;
    ed.gesturing = false;
    if (moved) {
      lastTap = 0;
      ed.cropMoved = true;
      changed();
      return;
    }
    // 두 번 톡: 꽉 채우기 ↔ 사진 전체
    const now = performance.now();
    if (now - lastTap < 320) { lastTap = 0; toggleFit(); } else lastTap = now;
  };
  E.preview.addEventListener('pointerup', endPointer);
  E.preview.addEventListener('pointercancel', endPointer);

  // Mac 미리보기용: 휠로 확대
  E.preview.addEventListener('wheel', (e) => {
    if (!ed?.ready || ed.busy) return;
    stopEditorTurn(ed);
    e.preventDefault();
    ed.crop.z = clamp(ed.crop.z * Math.exp(-e.deltaY * 0.0015), minZoom(ed), MAX_ZOOM);
    ed.cropMoved = true;
    schedulePreview();
    markDirty();
  }, { passive: false });
}

/* ── 사진 보기 ── */

let vw = null;
const V = {
  sheet: $('#viewer'),
  title: $('#vw-t'),
  sub: $('#vw-s'),
  img: $('#vw-img'),
  msg: $('#vw-msg'),
};

function viewerTitles(rec) {
  const d = new Date(rec.takenAt);
  // 끼니는 바꿀 수 없고 제목에 붙여 보여 준다 (끼니는 찍을 때 스탬프 화면에서 정한다)
  V.title.textContent = rec.meal ? `${monthDay(d)} ${mealLabel(rec.meal)}` : monthDay(d);
  V.sub.textContent = fmtClock(d);
}

function openViewer(id, { from = 'album' } = {}) {
  const rec = state.records.find((r) => r.id === id);
  if (!rec) return;
  const d = new Date(rec.takenAt);
  vw = {
    rec,
    from,
    url: URL.createObjectURL(rec.blob),
  };
  viewerTitles(rec);
  V.img.src = vw.url;
  V.img.alt = `${monthDay(d)} ${fmtClock(d)}에 찍은 ${mealLabel(rec.meal) || ''} 사진`.replace(/\s+/g, ' ');
  showMsg(V.msg, '', '');
  openSheet(V.sheet);
}


function closeViewer() {
  if (vw) URL.revokeObjectURL(vw.url);
  vw = null;
  V.img.removeAttribute('src');
  closeSheet(V.sheet);
}

// 바꾸기: 이 사진 자리에 새 사진을 넣는다 (앱에 이미 남아 있는 사진이라 ‘저장’ 대신).
// 사진 보기를 닫고 바로 사진 고르기를 연다(아이폰은 누른 그 순간에 열어야 해서). 고르면 스탬프 화면 없이
// 같은 날 · 같은 끼니로 들어가고 이 사진은 앱에서 빠진다
function viewerReplace() {
  if (!vw || activeWork) return;
  const { id, day, meal } = vw.rec;
  const fromCalendar = vw.from === 'calendar';
  closeViewer();
  // 달력 칸에서 연 사진은 달력 규칙대로 스탬프 없이 그 자리에 바로 넣는다
  if (fromCalendar) { openInput('#input-photo', { target: { day, meal: meal ?? null, replaceOf: id, plain: true } }); return; }
  // 고른 사진으로 스탬프 화면을 연다. 완료하면 보던 사진 대신 들어간다
  openInput('#input-photo', { target: { day, meal: meal ?? null, replaceOf: id, edit: true } });
}

async function viewerDelete() {
  if (!vw || activeWork) return;
  if (!window.confirm('이 사진을 앱에서 지울까요? 아이폰 사진 앱에 있는 사진은 그대로 남아요.')) return;
  const { id } = vw.rec;
  beginWork();
  try {
    await db.remove(id);
  } catch {
    showMsg(V.msg, 'err', '지우지 못했어요. 잠시 후 다시 시도해 주세요.');
    return;
  } finally { endWork(); }
  forgetRecord(id);
  closeViewer();
  renderAll();
  showToast('사진을 지웠어요');
}

function bindViewer() {
  $('#vw-replace').addEventListener('click', viewerReplace);
  $('#vw-del').addEventListener('click', viewerDelete);
}

init();
