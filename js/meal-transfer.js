import { transferStore } from './meal-transfer-store.js?v=118';
import { MEAL_IDS, MEAL_NAMES, selectMeals, photoHash, validateStatus, transferView } from './meal-transfer-model.js?v=118';

// The relay is injected so interaction tests never use real accounts or photos.
export function initMealTransfer({api, records, selectedDay, today, family, openSheet, closeSheet, beginWork, endWork, setPhrases, store = transferStore}) {
  const entry = document.querySelector('#open-meal-transfer');
  const setting = document.querySelector('#meal-transfer-settings');
  if (!api) return null;
  entry.hidden = setting.hidden = false;
  const sheet = document.createElement('div');
  sheet.id = 'meal-transfer'; sheet.className = 'sheet'; sheet.hidden = true;
  sheet.innerHTML = `<div class="sheet-in transfer-in" role="dialog" aria-modal="true" aria-labelledby="transfer-title">
    <button class="sheet-x transfer-close" type="button" aria-label="닫기" data-close data-autofocus>×</button>
    <div class="sheet-b transfer-body">
      <section data-panel="batch">
        <div class="transfer-hero"><div><h2 id="transfer-title"></h2><p class="transfer-date"></p>
          <button class="transfer-account" type="button"><span>연결 계정</span><strong></strong><span aria-hidden="true">›</span></button></div>
          <img class="transfer-mascot" alt="" width="144" height="144"></div>
        <div class="transfer-meals"></div><p class="transfer-guide"></p>
      </section>
      <section data-panel="comment" hidden>
        <h2 id="transfer-comment-title"></h2><div class="transfer-context"><img alt=""><div><b></b><p></p></div></div>
        <label class="transfer-label" for="transfer-comment">코멘트 <span>선택</span></label>
        <textarea id="transfer-comment" rows="3" maxlength="300" placeholder="예: 밥은 반 공기 먹었어요"></textarea>
      </section>
      <section data-panel="account" hidden>
        <h2 id="transfer-account-title">PS.Fit 연결</h2><p class="transfer-member"></p>
        <p class="transfer-explain">연결한 계정으로 사진과 코멘트를 보내요</p>
        <form class="transfer-login" hidden>
          <label for="transfer-login-id">PS.Fit 아이디</label><input id="transfer-login-id" autocomplete="username" inputmode="tel" maxlength="11" required>
          <label for="transfer-password">비밀번호</label><input id="transfer-password" type="password" autocomplete="current-password" maxlength="512" required>
          <div class="transfer-invite"><label for="transfer-invite">연결 코드</label><input id="transfer-invite" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="46"></div>
          <p>암호는 로그인할 때만 쓰고 저장하지 않아요<br>이 기기의 연결은 유지돼요</p>
        </form>
        <button type="button" class="transfer-disconnect" hidden>이 기기 연결 해제</button>
      </section>
      <p class="transfer-message" role="status" aria-live="polite" hidden></p>
      <button type="button" class="btn primary transfer-primary"></button>
      <button type="button" class="transfer-later" hidden>나중에 할게요</button>
    </div></div>`;
  document.body.append(sheet);
  const $ = s => sheet.querySelector(s);
  let data = {}, generation = 0, editing = 0, returnTo = null;
  const urls = [];
  const dateText = day => new Intl.DateTimeFormat('ko-KR', {month: 'long', day: 'numeric', weekday: 'long'}).format(new Date(`${day}T12:00:00`));
  function revoke() { urls.splice(0).forEach(URL.revokeObjectURL); }
  function photoURL(photo) { const url = URL.createObjectURL(photo.thumb || photo.blob); urls.push(url); return url; }
  const isLocked = i => Boolean(data.pending || data.status?.items[i]?.state === 'registered');
  function close() {
    if (data.busy) return;
    $('#transfer-password').value = '';
    if (data.panel !== 'batch' && returnTo === 'batch') { data.panel = 'batch'; data.error = ''; render(); return; }
    generation++; revoke(); closeSheet(sheet);
  }
  sheet.onRequestClose = close;
  sheet.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const focusable = [...sheet.querySelectorAll('button:not(:disabled), textarea:not(:disabled), input:not(:disabled)')].filter(el => !el.closest('[hidden]'));
    const index = focusable.indexOf(document.activeElement);
    if (index < 0 || (!e.shiftKey && index === focusable.length - 1) || (e.shiftKey && index === 0)) {
      e.preventDefault(); (e.shiftKey ? focusable.at(-1) : focusable[0])?.focus();
    }
  });
  function render() {
    const {panel = 'batch', account, day, photos = [], comments = [], status, busy, error} = data;
    for (const el of sheet.querySelectorAll('[data-panel]')) el.hidden = el.dataset.panel !== panel;
    $('.transfer-in').setAttribute('aria-labelledby', panel === 'batch' ? 'transfer-title' : `transfer-${panel}-title`);
    $('.transfer-close').disabled = Boolean(busy);
    $('.transfer-account').disabled = Boolean(busy);
    $('.transfer-account strong').textContent = account?.displayName || '연결하기';
    const view = transferView({...data, today: today()}); data.action = view.action;
    $('#transfer-title').textContent = view.title;
    $('.transfer-date').textContent = day ? dateText(day) : '';
    $('.transfer-mascot').src = `assets/art/send/${family() === 'perpeng' ? 'perpeng' : 'odung'}-v1.png`;
    revoke();
    const meals = photos.map((photo, i) => {
      const item = document.createElement('div'); item.className = 'transfer-meal';
      const button = document.createElement('button'); button.type = 'button'; button.className = 'transfer-photo';
      button.disabled = !photo || Boolean(busy) || !account;
      button.setAttribute('aria-label', `${MEAL_NAMES[i]} 사진 코멘트 ${isLocked(i) ? '보기' : '작성 및 수정'}`);
      const frame = document.createElement('span'); frame.className = 'transfer-thumb';
      if (photo) { const img = document.createElement('img'); img.src = photoURL(photo); img.alt = ''; frame.append(img); }
      else frame.textContent = '사진 없음';
      const label = document.createElement('b'); label.textContent = MEAL_NAMES[i];
      button.append(frame, label);
      if (comments[i]) { const text = document.createElement('span'); text.className = 'transfer-caption'; text.textContent = comments[i]; button.append(text); }
      button.onclick = () => { editing = i; returnTo = 'batch'; data.panel = 'comment'; data.error = ''; render(); $('#transfer-comment').focus({preventScroll: true}); };
      item.append(button);
      const state = status?.items[i]?.state;
      if (state && state !== 'empty') { const note = document.createElement('small'); note.textContent = ({registered: '등록 완료', failed: '전송 실패', unknown: '결과 확인 중'})[state]; item.append(note); }
      return item;
    });
    $('.transfer-meals').replaceChildren(...meals);
    $('.transfer-guide').textContent = data.pending ? '사진을 누르면 남긴 코멘트를 볼 수 있어요' : '사진을 눌러 코멘트를 남겨 보세요';
    $('.transfer-primary').textContent = view.label;
    $('.transfer-primary').disabled = view.disabled;
    let message = view.message;
    if (panel === 'comment') {
      $('#transfer-comment-title').textContent = `${MEAL_NAMES[editing]} 사진`;
      $('.transfer-context img').src = photoURL(photos[editing]);
      $('.transfer-context b').textContent = `${account.displayName}의 식단`;
      $('.transfer-context p').textContent = dateText(day);
      $('#transfer-comment').value = comments[editing] || '';
      $('#transfer-comment').readOnly = isLocked(editing);
      $('#transfer-comment').disabled = Boolean(busy);
      $('.transfer-primary').textContent = busy ? '저장하고 있어요' : isLocked(editing) ? '닫기' : '확인';
      $('.transfer-primary').disabled = Boolean(busy);
      message = error;
    }
    if (panel === 'account') {
      $('.transfer-member').textContent = account ? `${account.displayName} 님` : '계정을 연결해 주세요';
      $('.transfer-primary').textContent = busy ? '확인하고 있어요' : account ? '확인' : '계정 연결하기';
      $('.transfer-primary').disabled = Boolean(busy); message = error;
      $('.transfer-login').hidden = Boolean(account);
      $('.transfer-invite').hidden = api.needsInvite ? !api.needsInvite() : false;
      $('#transfer-invite').required = !$('.transfer-invite').hidden;
      $('.transfer-disconnect').hidden = !account || !api.disconnect;
      $('.transfer-disconnect').disabled = Boolean(busy);
      for (const input of $('.transfer-login').querySelectorAll('input')) input.disabled = Boolean(busy);
    }
    $('.transfer-later').hidden = !data.confirming || panel !== 'batch';
    $('.transfer-message').hidden = !message;
    setPhrases($('.transfer-message'), message || '');
  }
  async function authenticate() {
    const account = await api.account();
    if (!account || typeof account.id !== 'string' || !account.id || typeof account.displayName !== 'string') throw new Error('AUTH');
    if (data.account && data.account.id !== account.id) throw new Error('ACCOUNT_CHANGED');
    return account;
  }
  async function refresh() {
    if (data.busy) return;
    const version = generation;
    data.busy = true; data.error = ''; render();
    try {
      const account = await authenticate();
      const pending = await store.batch(account.id, data.day);
      const status = validateStatus(await api.inspect(data.day, pending?.requestId), account.id, data.day);
      const photos = selectMeals(await records(), data.day);
      const comments = await Promise.all(photos.map((p, i) => {
        if (pending) return pending.items[i].comment;
        if (status.items[i].state === 'registered') return status.items[i].comment;
        return p ? store.draft(account.id, data.day, p.id) : '';
      }));
      if (generation !== version) return;
      Object.assign(data, {account, pending, status, photos, comments});
    } catch (err) {
      if (generation !== version) return;
      if (err.message === 'AUTH') { data.account = null; data.panel = 'account'; returnTo = 'batch'; }
      data.error = err.message === 'ACCOUNT_CHANGED' ? '연결 계정이 바뀌었어요. 닫고 다시 열어 주세요' : err.message === 'AUTH' ? (api.needsInvite?.() ? '' : 'PS.Fit 계정을 다시 연결해 주세요') : '연결 상태를 확인하지 못했어요. 다시 확인해 주세요';
    } finally { if (generation === version) { data.busy = false; render(); } }
  }
  async function open({settings = false} = {}) {
    generation++; revoke();
    data = {day: selectedDay(), panel: settings ? 'account' : 'batch', photos: [null, null, null], comments: [], busy: false, confirming: false};
    returnTo = settings ? null : 'batch';
    $('.transfer-login').reset();
    render(); openSheet(sheet); await refresh();
  }
  async function saveComment() {
    if (isLocked(editing)) { close(); return; }
    const value = $('#transfer-comment').value.trim();
    if (value.length > 300) { data.error = '코멘트는 300자까지 남길 수 있어요'; render(); return; }
    const photo = data.photos[editing], account = data.account;
    data.busy = true; data.error = ''; render(); beginWork();
    try {
      await authenticate();
      const current = selectMeals(await records(), data.day)[editing];
      if (!current || current.id !== photo.id) throw new Error('PHOTO_CHANGED');
      await store.saveDraft(account.id, data.day, photo.id, value);
      data.comments[editing] = value; data.panel = 'batch';
    } catch (err) {
      data.error = err.message === 'PHOTO_CHANGED' ? '사진이 바뀌었어요. 닫고 다시 확인해 주세요' : '코멘트를 저장하지 못했어요. 다시 확인해 주세요';
    } finally {
      data.busy = false; render();
      if (data.panel === 'comment') $('#transfer-comment').value = value;
      else $('.transfer-meals').querySelectorAll('button')[editing]?.focus({preventScroll: true, focusVisible: false});
      endWork();
    }
  }
  async function send() {
    data.busy = true; data.error = ''; render(); beginWork();
    try {
      await authenticate();
      const pending = await store.batch(data.account.id, data.day);
      const status = validateStatus(await api.inspect(data.day, pending?.requestId), data.account.id, data.day);
      const photos = selectMeals(await records(), data.day);
      if (photos.some((p, i) => status.items[i].state !== 'registered' && p?.id !== data.photos[i]?.id)) throw new Error('PHOTO_CHANGED');
      Object.assign(data, {status, pending, photos});
      if (transferView({...data, busy: false, today: today()}).action !== 'send' || transferView({...data, busy: false, today: today()}).disabled) return;
      const items = await Promise.all(photos.map(async (photo, i) => {
        if (status.items[i].state === 'registered') return pending.items[i];
        const hash = await photoHash(photo.blob);
        if (pending && (pending.items[i].photoId !== photo.id || pending.items[i].hash !== hash)) throw new Error('PHOTO_CHANGED');
        return {meal: MEAL_IDS[i], photoId: photo.id, hash, comment: pending ? pending.items[i].comment : (await store.draft(data.account.id, data.day, photo.id) || '').trim()};
      }));
      const batch = pending || {requestId: crypto.randomUUID(), day: data.day, items};
      // Persist BEFORE any write. A lost response keeps this same request ID.
      await store.saveBatch(data.account.id, data.day, batch); data.pending = batch;
      data.comments = batch.items.map(i => i.comment);
      const uploads = photos.filter((p, i) => status.items[i].state !== 'registered').map(p => ({photoId: p.id, blob: p.blob}));
      // This is an identity precondition, never an authorization selector: the
      // relay must reject it if the signed-in account changed in another tab.
      data.status = validateStatus(await api.send({...batch, accountId: data.account.id}, uploads), data.account.id, data.day);
      if (data.status.requestId !== batch.requestId) throw new Error('INVALID_STATUS');
    } catch (err) {
      data.error = err.message === 'PHOTO_CHANGED' ? '전송을 시작한 사진이 바뀌었어요. 기존 전송 결과를 먼저 확인해 주세요' : '전송 결과를 확인하지 못했어요. 다시 보내기 전에 결과를 확인해 주세요';
    } finally { data.busy = false; render(); endWork(); }
  }
  async function complete() {
    data.busy = true; data.error = ''; render(); beginWork();
    try {
      await authenticate();
      const current = validateStatus(await api.inspect(data.day, data.pending?.requestId), data.account.id, data.day);
      data.status = current;
      if (!current.items.every(i => i.state === 'registered') || current.conflicts.length) return;
      if (!current.completed) data.status = validateStatus(await api.complete({day: data.day, requestId: current.requestId, accountId: data.account.id}), data.account.id, data.day);
      data.confirming = false;
    } catch { data.error = '완료 여부를 확인하지 못했어요. 결과를 다시 확인해 주세요'; data.confirming = false; }
    finally { data.busy = false; render(); endWork(); }
  }
  $('.transfer-primary').onclick = async () => {
    if (data.busy) return;
    if (data.panel === 'comment') return saveComment();
    if (data.panel === 'account') {
      if (data.account) { close(); return; }
      if (!$('.transfer-login').reportValidity()) return;
      data.busy = true; data.error = ''; render();
      try {
        const account = await api.connect({loginId:$('#transfer-login-id').value.trim(), password:$('#transfer-password').value, invite:$('#transfer-invite').value.trim()});
        if (account) { data.account = account; data.error = ''; }
      } catch (err) {
        data.error = ({AUTH:'아이디와 암호를 확인해 주세요', INVITE:'받은 연결 코드를 확인해 주세요', ACCOUNT_CHANGED:'이 기기에 연결했던 PS.Fit 계정으로 로그인해 주세요', RATE_LIMIT:'로그인 시도가 많아요. 잠시 뒤 다시 연결해 주세요', DEVICE_STORAGE:'기기에 연결을 저장하지 못했어요. 저장 공간을 확인해 주세요'})[err.message] || '연결하지 못했어요. 잠시 뒤 다시 확인해 주세요';
      }
      finally { data.busy = false; render(); }
      $('#transfer-password').value = '';
      if (data.account && returnTo === 'batch') { data.panel = 'batch'; await refresh(); }
      return;
    }
    if (data.action === 'refresh') return refresh();
    if (data.action === 'send') return send();
    if (data.action === 'confirm') { data.confirming = true; render(); return; }
    if (data.action === 'complete') return complete();
    close();
  };
  $('.transfer-account').onclick = () => { returnTo = 'batch'; data.panel = 'account'; render(); };
  $('.transfer-login').onsubmit = e => { e.preventDefault(); $('.transfer-primary').click(); };
  $('.transfer-disconnect').onclick = async () => {
    if (data.busy) return;
    data.busy = true; render();
    try { await api.disconnect(); generation++; data.account = null; data.status = null; data.pending = null; data.comments = []; data.error = ''; }
    catch { data.error = '연결을 해제하지 못했어요. 다시 확인해 주세요'; }
    finally { data.busy = false; render(); }
  };
  $('.transfer-later').onclick = () => { data.confirming = false; render(); };
  entry.onclick = () => open(); setting.onclick = () => open({settings: true});
  const invitation = location.hash.match(/^#psfit-connect=(ts_[A-Za-z0-9_-]{43})$/)?.[1];
  if (invitation) {
    history.replaceState(history.state, '', location.pathname + location.search);
    queueMicrotask(async () => { await open({settings:true}); $('#transfer-invite').value = invitation; });
  }
  return {open, close};
}
