import { transferStore } from './meal-transfer-store.js?v=197';
import { characterOf } from './characters.js?v=197';
import { MEAL_IDS, allSent, canRemove, omittedSnack, transferMealName, selectMeals, photoHash, validateStatus, transferView, recentMealDay, mealEntryView, canFillMeals, isNoteId, noteHash, SEND_DAYS, sendDeadline, daySendMark } from './meal-transfer-model.js?v=197';

// The relay is injected so interaction tests never use real accounts or photos.
export function initMealTransfer({api, records, selectedDay, today, family, openSheet, closeSheet, beginWork, endWork, holdReload = () => () => {}, setPhrases, onDays = () => {}, store = transferStore}) {
  const entry = document.querySelector('#open-meal-transfer');
  const setting = document.querySelector('#meal-transfer-settings');
  if (!api) return null;
  entry.hidden = setting.hidden = false;
  setting.closest('.transfer-settings-group').hidden = false;
  const sheet = document.createElement('div');
  sheet.id = 'meal-transfer'; sheet.className = 'sheet'; sheet.hidden = true;
  sheet.innerHTML = `<div class="sheet-in transfer-in" role="dialog" aria-modal="true" aria-labelledby="transfer-title">
    <button class="sheet-x transfer-close" type="button" aria-label="닫기" data-close data-autofocus><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6l-12 12"/><path d="M6 6l12 12"/></svg></button>
    <div class="transfer-account-head" hidden><h2 id="transfer-account-title">PS.Fit 연결</h2></div>
    <div class="sheet-b transfer-body">
      <section data-panel="batch">
        <div class="transfer-hero"><div><h2 id="transfer-title"></h2><p class="transfer-date"></p>
          <button class="transfer-account" type="button"><span>PS.Fit</span><strong></strong><span aria-hidden="true">›</span></button></div>
          <img class="transfer-mascot" alt="" width="112" height="112"></div>
        <div class="transfer-photos-heading"><h3>보낼 사진</h3><p class="transfer-guide"></p></div>
        <div class="transfer-meals"></div>
      </section>
      <section data-panel="comment" hidden>
        <h2 id="transfer-comment-title"></h2><div class="transfer-context"><img alt=""><div><b></b><p></p></div></div>
        <label class="transfer-label" for="transfer-comment"><span class="transfer-label-text"></span> <span class="transfer-optional">선택</span></label>
        <textarea id="transfer-comment" rows="3" maxlength="300" placeholder="예: 밥은 반 공기 먹었어요"></textarea>
        <div class="transfer-quick" role="group" aria-label="자주 쓰는 글" hidden><button type="button">안 먹었어요</button><button type="button">사진을 못 찍었어요</button></div>
      </section>
      <section data-panel="remove" hidden>
        <h2 id="transfer-remove-title" tabindex="-1">PS.Fit에서 삭제할까요?</h2>
        <div class="transfer-removal"><img alt=""><div><b></b><p></p></div></div>
        <p class="transfer-impact"></p>
      </section>
      <section data-panel="account" hidden>
        <div class="transfer-connection" hidden><p class="transfer-member"><strong></strong><span> 연결되었어요</span></p>
          <button type="button" class="transfer-disconnect" aria-label="이 기기에서 PS.Fit 연결 해제" hidden>연결 해제</button>
        </div>
        <p class="transfer-explain">연결한 계정으로 사진과 코멘트를 보내요</p>
        <form class="transfer-login" autocomplete="off" hidden>
          <label for="transfer-login-id">PS.Fit 아이디</label><input id="transfer-login-id" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="tel" maxlength="20" required>
          <label for="transfer-password">비밀번호</label><input id="transfer-password" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="512" required>
          <p>암호는 로그인할 때만 쓰고 저장하지 않아요<br>이 기기의 연결은 유지돼요</p>
        </form>
      </section>
      <details class="transfer-rules" hidden>
        <summary>식단 보내기 안내</summary>
        <dl>
          <dt>내 계정으로 연결해요</dt><dd>본인의 PS.Fit 아이디와 비밀번호로 연결하면 이 기기에서 계속 사용할 수 있어요.</dd>
          <dt>달력에서 보낼 날짜를 골라요</dt><dd>오늘을 포함한 최근 ${SEND_DAYS}일의 식단만 보낼 수 있어요. 더 오래된 사진은 앱에서 볼 수 있지만 보낼 수는 없어요. 달력의 체크 표시는 최종 등록을 마친 날, 화살표 표시는 아직 보낼 수 있는 날이에요.</dd>
          <dt>세 끼를 채우거나, 저녁 6시부터 보내요</dt><dd>아침·점심·저녁 사진이 모두 있으면 언제든 보낼 수 있어요. 오늘은 저녁 6시부터, 지난날은 언제든 사진이 한 장만 있어도 보낼 수 있고, 빈 끼니는 먹은 음식을 글로 적어 함께 보내요. 간식 사진이 있으면 먼저 남긴 두 장(간식 1 · 2)까지 함께 보내요. 보내기 화면에서 사진마다 코멘트를 남길 수 있어요.</dd>
          <dt>이미 등록된 사진은 보호해요</dt><dd>PS.Fit에 직접 올린 사진이 있는 날은 새로 보내지 않아요. TimeStamp로 보낸 사진도 다시 보내지 않으며, 전송이 중간에 끊겼다면 결과를 확인한 뒤 처음 고른 사진 중 남은 것만 이어 보내요. 전송을 시작한 뒤 추가한 사진은 포함되지 않아요. 등록 여부를 확인할 수 없을 때는 전송하지 않아요.</dd>
          <dt>보낸 사진을 지우려면</dt><dd>최종 등록 전에 ‘보낸 식단 확인’에서 사진 위 휴지통을 눌러요. PS.Fit에서만 사진과 코멘트가 삭제돼요. 세 끼 중 하나를 지웠다면 해당 사진을 다시 보내 주세요. 간식은 빼고 등록할 수 있어요.</dd>
          <dt>최종 등록까지 마쳐 주세요</dt><dd>사진을 보낸 다음 최종 등록을 확정해야 PS.Fit에 식단이 제출돼요. PS.Fit의 ‘피드백 요청하기’에 해당하며, 확정 후에는 사진을 추가로 보낼 수 없어요. 이후 피드백은 PS.Fit에서 확인해 주세요.</dd>
        </dl>
      </details>
    </div>
    <div class="transfer-footer">
      <p class="transfer-message" role="status" aria-live="polite" hidden></p>
      <button type="button" class="btn primary transfer-primary"></button>
      <button type="button" class="transfer-later" hidden>돌아가기</button>
    </div></div>`;
  document.body.append(sheet);
  const $ = s => sheet.querySelector(s);
  let data = {}, generation = 0, editing = 0, returnTo = null;
  let entryData = null, entryKey = '', entryGeneration = 0;
  let listless = false; // 날짜 목록을 주지 않는 예전 서버면 고른 날만 묻는다
  const RECHECK = 6 * 60 * 60 * 1000; // PS.Fit에서 직접 바꾼 내용은 이 간격으로 한 번만 다시 읽는다
  const daysOf = () => store.ledger?.(api.connectionId?.()) || null;
  const receiptOf = day => store.receipt?.(api.connectionId?.(), day) || null;
  const isFresh = days => Boolean(days) && Date.now() >= days.at && Date.now() - days.at < RECHECK;
  // 다시 묻지 않고도 버튼 문구를 정할 수 있는 날. 실제로 보낼 때는 보내기 화면이 늘 새로 확인한다.
  function isKnown(day, days = daysOf()) {
    const receipt = receiptOf(day);
    if (receipt === 'completed') return true;
    if (!days || receipt === 'blocked' || store.doubt?.(api.connectionId?.(), day)) return false;
    return receipt === 'editing' || days.open.includes(day) === (receipt === 'registered');
  }
  function paintEntry(status, options = {}) {
    if (!entryData) return;
    const {day} = entryData;
    const view = mealEntryView({...entryData, today:today(), status, receipt:receiptOf(day), open:Boolean(daysOf()?.open.includes(day)), ...options});
    const ready = !view.disabled && ['식단 보내기', '최종 등록하기', '보낸 식단 확인', '식단 이어 보내기'].includes(view.label);
    const left = ready && !options.needsLogin ? sendDeadline(day, today()) : '';
    entry.disabled = view.disabled; entry.textContent = view.label;
    if (left) { const el = document.createElement('small'); el.textContent = left; entry.append(el); }
    entry.dataset.sendReady = String(ready);
    entry.dataset.done = String(view.label === '등록 완료');
    entry.setAttribute('aria-label', left ? `${view.label}, ${left}` : view.label);
    entry.setAttribute('aria-busy', String(Boolean(options.checking)));
  }
  function rememberEntry(status) {
    const unsure = !status.completed && Boolean(status.completeUnknown || status.items.some(i => i.state === 'unknown'));
    const result = status.completed ? 'completed' : status.conflicts.length ? 'blocked' : allSent(status) ? 'registered' : status.items.some(i => i.state === 'removed') || (status.items.some(i => i.state === 'registered') && !unsure) ? 'editing' : null;
    store.setDoubt?.(status.accountId, status.day, unsure);
    store.saveReceipt?.(status.accountId, status.day, result);
    if (status.completedDays) store.saveDays?.(status.accountId, status.completedDays, status.openDays || []);
    onDays();
    if (entryData?.day !== status?.day) return;
    if (api.connectionId && api.connectionId() !== status.accountId) return;
    entryGeneration++; paintEntry(status);
  }
  const entryKeyOf = next => { const days = daysOf(); return JSON.stringify([next.day, next.ready, !next.full && next.fill, next.photos, today(), api.connectionId?.(), Boolean(days) && !isFresh(days)]); };
  async function updateEntry(next = entryData, force = false) {
    if (!next) return;
    const fill = canFillMeals(next.day, today());
    next = {...next, fill, ready:next.full || (next.count > 0 && fill)};
    const fresh = isFresh(daysOf()), key = entryKeyOf(next);
    if (!force && key === entryKey) return;
    // 보내는 중에 등록 여부를 또 물으면 서버가 둘 중 하나를 거절한다. 끝난 뒤에 확인한다.
    if (data.busy && !force) { entryData = next; entryWaiting = true; return; }
    entryKey = key; entryData = next; onDays();
    const version = ++entryGeneration;
    const {day} = next, watching = next.ready && recentMealDay(day, today()) && receiptOf(day) !== 'completed';
    if (api.needsLogin?.()) { paintEntry(null, {needsLogin:true}); return; }
    const known = !watching || isKnown(day);
    paintEntry(null, known ? {known} : {checking:true});
    // 이미 아는 날은 조용히 둔다. 끊긴 전송이 남은 날과, 읽은 지 오래된 목록만 다시 확인한다.
    if (known && fresh) {
      if (!watching || receiptOf(day)) return;
      const pending = await store.batch(api.connectionId(), day).catch(() => null);
      if (!pending || version !== entryGeneration) return;
    } else if (!watching && !api.connectionId?.()) return;
    const target = watching ? day : today();
    if (!watching && !daysOf() && listless) return;
    const releaseReload = holdReload();
    try {
      const account = await api.account();
      if (version !== entryGeneration) return;
      if (!account) { paintEntry(null, {needsLogin:true}); onDays(); return; }
      const pending = await store.batch(account.id, target);
      const status = validateStatus(await api.inspect(target, pending?.requestId), account.id, target);
      listless = !status.completedDays;
      if (version === entryGeneration) { rememberEntry(status); if (target !== day) paintEntry(null, {known}); entryKey = entryKeyOf(entryData); }
      else if (status.completedDays) { store.saveDays?.(status.accountId, status.completedDays, status.openDays || []); onDays(); } // 다른 날로 옮겼어도 읽은 목록은 남긴다
    } catch { if (version === entryGeneration) paintEntry(null, known ? {known} : {error:true}); } // Opening still requires a fresh verified result before any send.
    finally { releaseReload(); }
  }
  window.addEventListener('storage', e => { if (e.key?.startsWith('timestamp-meal-days:')) onDays(); if (e.key === 'timestamp-meal-connection' || e.key?.startsWith('timestamp-meal-result:')) updateEntry(entryData, true); });
  const urls = [];
  const dateText = day => new Intl.DateTimeFormat('ko-KR', {month: 'long', day: 'numeric', weekday: 'long'}).format(new Date(`${day}T12:00:00`));
  function revoke() { urls.splice(0).forEach(URL.revokeObjectURL); }
  function photoURL(photo) { const url = URL.createObjectURL(photo.thumb || photo.blob); urls.push(url); return url; }
  // 서버가 작업을 받은 뒤에는 이미 올라갔거나 결과를 모르는 끼니만 잠근다. 받은 적이 없으면 아직 아무것도 보내지 않은 것이다.
  const frozenItem = (status, i) => Boolean(status?.requestId) && status.items[i]?.state !== 'removed' && !status.items[i]?.canReplace;
  const isLocked = i => frozenItem(data.status, i);
  // Once the server holds this job, its rows are the truth, not our copy.
  const settle = (pending, status) => status.requestId && (status.items.some(i => i.state === 'removed') || pending?.requestId === status.requestId)
    ? {day:status.day, requestId:status.requestId, items:status.items.map(({meal,photoId,hash,comment}) => ({meal,photoId,hash,comment}))} : pending;
  // The server rotates the batch ID after a verified removal. Rebuild the
  // frozen list from that receipt, including when a delete response was lost.
  async function loadBatch(account, pending, status) {
    const settled = settle(pending, status);
    if (settled !== pending) await store.saveBatch(account.id, status.day, pending = settled);
    const photos = selectMeals(await records(), status.day, status.requestId ? status.items : null, canFillMeals(status.day, today()));
    const comments = await Promise.all(photos.map(async (photo, i) => {
      const item = status.items[i];
      if (item?.state === 'registered') {
        if (photo && !photo.note && item.canRemove && await photoHash(photo.blob) !== item.hash) photos[i] = null;
        return item.comment;
      }
      if (frozenItem(status, i)) return item.comment;
      return photo ? localText(account.id, status.day, photo.id, pending) : '';
    }));
    return {account, pending, status, photos, comments};
  }
  // 마지막에 적은 글이 먼저다. 이 기기에 없으면 보내려던 내용을 쓴다.
  const localText = async (account, day, id, pending) => (await store.draft(account, day, id) ?? pending?.items.find(i => i.photoId === id)?.comment ?? '').trim();
  function close() {
    if (data.busy) return;
    $('#transfer-password').value = '';
    if (data.panel !== 'batch' && returnTo === 'batch') {
      const removing = data.panel === 'remove';
      data.panel = 'batch'; data.error = ''; render();
      if (removing) $(`[data-remove="${editing}"]`)?.focus({preventScroll:true});
      return;
    }
    generation++; revoke(); closeSheet(sheet); fitKeyboard();
  }
  // 아이폰은 키보드가 화면을 줄이지 않고 덮는다. 가려진 만큼 창 아래를 비워 적는 칸과 버튼을 키보드 위에 둔다.
  const viewport = window.visualViewport;
  function fitKeyboard() {
    const covered = viewport && viewport.scale < 1.01 && !sheet.hidden ? Math.round(window.innerHeight - viewport.height - viewport.offsetTop) : 0;
    const typing = covered > 80;
    sheet.classList.toggle('has-keyboard', typing);
    if (typing) sheet.style.setProperty('--keyboard', `${covered}px`); else sheet.style.removeProperty('--keyboard');
    const field = document.activeElement;
    if (typing && sheet.contains(field) && field.matches('input, textarea')) field.scrollIntoView({block: 'nearest'});
  }
  viewport?.addEventListener('resize', fitKeyboard);
  viewport?.addEventListener('scroll', fitKeyboard);
  sheet.addEventListener('focusin', fitKeyboard);
  sheet.onRequestClose = close;
  sheet.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const focusable = [...sheet.querySelectorAll('button:not(:disabled), textarea:not(:disabled), input:not(:disabled), summary')].filter(el => !el.closest('[hidden]'));
    const index = focusable.indexOf(document.activeElement);
    // Safari may otherwise skip buttons according to its keyboard preference.
    e.preventDefault();
    const next = index < 0 ? (e.shiftKey ? focusable.length - 1 : 0) : (index + (e.shiftKey ? -1 : 1) + focusable.length) % focusable.length;
    focusable[next]?.focus();
  });
  let entryWaiting = false;
  function currentReceipt() { return data.account ? store.receipt?.(data.account.id, data.day) : null; }
  function render() {
    if (entryWaiting && !data.busy) { entryWaiting = false; queueMicrotask(() => updateEntry()); }
    const {panel = 'batch', account, day, photos = [], comments = [], status, busy, error} = data;
    for (const el of sheet.querySelectorAll('[data-panel]')) el.hidden = el.dataset.panel !== panel;
    $('.transfer-in').setAttribute('aria-labelledby', panel === 'batch' ? 'transfer-title' : `transfer-${panel}-title`);
    $('.transfer-close').disabled = Boolean(busy);
    $('.transfer-account').disabled = Boolean(busy);
    $('.transfer-account strong').textContent = account?.displayName || '연결하기';
    const view = transferView({...data, today: today(), receipt:currentReceipt()}); data.action = view.action; data.target = view.target;
    sheet.dataset.activePanel = panel;
    $('.transfer-footer').classList.toggle('has-error', Boolean(error));
    $('#transfer-title').textContent = view.title;
    $('.transfer-date').textContent = day ? dateText(day) : '';
    $('.transfer-mascot').src = characterOf(family()).send;
    revoke();
    const snackCount = photos.slice(3).filter((_, j) => !omittedSnack(status?.items[j+3])).length;
    const editable = panel === 'batch' && !busy && !error && !data.confirming && account && api.remove &&
      recentMealDay(day, today()) && currentReceipt() !== 'completed' && (!data.pending || data.pending.requestId === status?.requestId);
    const meals = photos.map((photo, i) => {
      if (omittedSnack(status?.items[i])) return null;
      const item = document.createElement('div'); item.className = 'transfer-meal';
      const button = document.createElement('button'); button.type = 'button'; button.className = 'transfer-photo';
      const written = photo ? Boolean(photo.note) : status?.items[i]?.state !== 'removed' && isNoteId(status?.items[i]?.photoId);
      button.disabled = !photo || Boolean(busy) || !account || !status; // 등록 여부를 알기 전에는 글을 고치지 않는다
      button.setAttribute('aria-label', `${transferMealName(i)} ${written ? '글' : '사진 코멘트'} ${isLocked(i) ? '보기' : '작성 및 수정'}`);
      const frame = document.createElement('span'); frame.className = 'transfer-thumb';
      if (written) {
        frame.classList.add('is-note'); frame.classList.toggle('is-blank', Boolean(status) && !comments[i]);
        const text = document.createElement('span'); text.textContent = comments[i] || (status ? '글로 적기' : ''); frame.append(text);
      } else if (photo) { const img = document.createElement('img'); img.src = photoURL(photo); img.alt = ''; frame.append(img); }
      else frame.textContent = status?.items[i]?.state === 'registered' ? '전송한 사진' : '사진 없음';
      const label = document.createElement('b'); label.textContent = i < 3 ? transferMealName(i) : photos.length > 4 ? (snackCount === 1 ? transferMealName(i) : String(i - 2)) : '';
      button.append(frame, label);
      if (comments[i] && !written) { const text = document.createElement('span'); text.className = 'transfer-caption'; text.textContent = comments[i]; button.append(text); }
      button.onclick = () => edit(i);
      item.append(button);
      const state = status?.items[i]?.state;
      if (editable && canRemove(status, i)) {
        const remove = document.createElement('button');
        remove.type = 'button'; remove.className = 'transfer-remove'; remove.dataset.remove = String(i);
        remove.setAttribute('aria-label', `${transferMealName(i)} ${written ? '글을' : '사진을'} PS.Fit에서 삭제`);
        remove.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 6.5h17M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M5.5 7l1 12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2l1-12M10 10.5v6M14 10.5v6"/></svg>';
        remove.onclick = () => {
          if (data.busy || data.confirming || status !== data.status) return;
          editing = i; returnTo = 'batch'; data.panel = 'remove'; render();
          $('.transfer-body').scrollTop = 0; $('#transfer-remove-title').focus({preventScroll:true});
        };
        item.append(remove);
      }
      if (state && state !== 'empty' && !(state === 'registered' && allSent(status) && status.items.some(i => i.canRemove))) {
        const note = document.createElement('small');
        note.textContent = ({registered: status.completed ? '등록 완료' : '전송됨', removed: written ? '다시 보낼 글' : '다시 보낼 사진', failed: '전송 실패', unknown: '결과 확인 중'})[state];
        note.classList.toggle('is-unsent', state === 'removed');
        item.append(note);
      }
      return item;
    });
    const blocks = [...meals.slice(0,3)];
    if (snackCount) {
      const snacks = document.createElement('section'); snacks.className = 'transfer-snacks';
      snacks.setAttribute('aria-label', `함께 보낼 간식 사진 ${snackCount}장`);
      const heading = document.createElement('p'); heading.className = 'transfer-snack-heading';
      const title = document.createElement('b'); title.textContent = '간식';
      const count = document.createElement('span'); count.textContent = `${snackCount}장`;
      heading.append(title, count);
      const strip = document.createElement('div'); strip.className = 'transfer-snack-list';
      strip.append(...meals.slice(3).filter(Boolean)); snacks.append(heading, strip); blocks.push(snacks);
    }
    $('.transfer-meals').replaceChildren(...blocks);
    $('.transfer-photos-heading h3').textContent = `${status?.completed ? '등록한' : status && allSent(status) ? '전송한' : '보낼'} ${photos.some(p => p?.note) ? '식단' : '사진'}`;
    $('.transfer-guide').textContent = busy ? '' : photos.some(p => p?.note) ? (photos.some((p, i) => p?.note && !isLocked(i)) ? '눌러서 글 남기기' : '눌러서 내용 보기') : status?.items.some(i => i.state === 'removed' && i.meal !== 'snack') ? '사진을 눌러 코멘트 확인' : data.pending ? '사진을 눌러 코멘트 보기' : '사진을 눌러 코멘트 남기기';
    $('.transfer-primary').textContent = view.label;
    $('.transfer-primary').disabled = view.disabled;
    let message = view.message;
    if (panel === 'comment') {
      const note = Boolean(photos[editing]?.note), thumb = $('.transfer-context img');
      $('#transfer-comment-title').textContent = `${transferMealName(editing)} ${note ? '식단' : '사진'}`;
      thumb.hidden = note || !photos[editing];
      if (thumb.hidden) thumb.removeAttribute('src'); else thumb.src = photoURL(photos[editing]);
      $('.transfer-label-text').textContent = note ? '먹은 음식' : '코멘트';
      $('.transfer-optional').textContent = note ? '사진 대신 글로 보내요' : '선택';
      $('#transfer-comment').placeholder = note ? '예: 회사 근처 한식뷔페, 밥은 반 공기' : '예: 밥은 반 공기 먹었어요';
      $('.transfer-quick').hidden = !note || isLocked(editing) || Boolean(busy);
      queueMicrotask(paintQuick);
      $('.transfer-context b').textContent = `${account.displayName}의 식단`;
      $('.transfer-context p').textContent = dateText(day);
      $('#transfer-comment').value = comments[editing] || '';
      $('#transfer-comment').readOnly = isLocked(editing);
      $('#transfer-comment').disabled = Boolean(busy);
      $('.transfer-primary').textContent = busy ? '저장하고 있어요' : isLocked(editing) ? '닫기' : '확인';
      $('.transfer-primary').disabled = Boolean(busy);
      message = error;
    }
    if (panel === 'remove') {
      const preview = $('.transfer-removal img'), photo = photos[editing], note = isNoteId(status?.items[editing]?.photoId);
      preview.hidden = !photo || note;
      if (!preview.hidden) preview.src = photoURL(photo);
      $('.transfer-removal b').textContent = `${transferMealName(editing)} ${note ? '글' : '사진'}`;
      $('.transfer-removal p').textContent = `${dateText(day)} · ${account.displayName}`;
      $('.transfer-impact').textContent = (note ? 'PS.Fit에 올린 글만 지워요\n' : 'TimeStamp 원본은 그대로 남아요\n') + (editing < 3
        ? '최종 등록하려면 이 끼니를 다시 보내 주세요' : '이 간식은 빼고 최종 등록할 수 있어요');
      $('.transfer-primary').textContent = busy ? '삭제하고 있어요' : note ? '글 삭제' : comments[editing] ? '사진과 코멘트 삭제' : '사진 삭제';
      $('.transfer-primary').disabled = Boolean(busy);
      message = '';
    }
    if (panel === 'account') {
      $('.transfer-connection').hidden = !account;
      $('.transfer-member').hidden = !account;
      const name = account?.displayName || '', last = name.charCodeAt(name.length - 1);
      const particle = last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 ? '이가' : '가';
      $('.transfer-member strong').textContent = name ? `${name}${particle}` : '';
      $('.transfer-explain').textContent = account ? '연결한 계정으로 사진과 코멘트를 보내요' : 'PS.Fit 아이디와 비밀번호로 연결해 주세요';
      $('.transfer-primary').textContent = busy ? '확인하고 있어요' : account ? '확인' : '계정 연결하기';
      $('.transfer-primary').disabled = Boolean(busy); message = error;
      $('.transfer-login').hidden = Boolean(account);
      $('.transfer-disconnect').hidden = !account || !api.disconnect;
      $('.transfer-disconnect').disabled = Boolean(busy);
      for (const input of $('.transfer-login').querySelectorAll('input')) input.disabled = Boolean(busy);
    }
    $('.transfer-account-head').hidden = panel !== 'account';
    $('.transfer-body').classList.toggle('is-account', panel === 'account');
    $('.transfer-rules').hidden = panel !== 'account';
    $('.transfer-later').textContent = panel === 'remove' ? '취소' : '돌아가기';
    $('.transfer-later').hidden = panel === 'remove' ? Boolean(busy) : !data.confirming || panel !== 'batch';
    $('.transfer-message').hidden = !message;
    setPhrases($('.transfer-message'), message || '');
  }
  // 직접 적은 글이 있으면 자주 쓰는 글로 덮어쓰지 않는다.
  function paintQuick() {
    const quick = [...sheet.querySelectorAll('.transfer-quick button')], value = $('#transfer-comment').value.trim();
    for (const b of quick) b.disabled = Boolean(value) && !quick.some(q => q.textContent === value);
  }
  function edit(i) { if (!data.status || data.busy) return; editing = i; returnTo = 'batch'; data.panel = 'comment'; data.error = ''; render(); $('#transfer-comment').focus({preventScroll: true}); }
  async function authenticate() {
    const account = await api.account();
    if (!account || typeof account.id !== 'string' || !account.id || typeof account.displayName !== 'string') throw new Error('AUTH');
    if (data.account && data.account.id !== account.id) throw new Error('ACCOUNT_CHANGED');
    return account;
  }
  async function refresh() {
    if (data.busy) return;
    const version = generation;
    data.busy = true; data.phase = 'lookup'; data.error = ''; render();
    const releaseReload = holdReload();
    try {
      if (data.panel === 'batch' || returnTo === 'batch') {
        const local = await records();
        if (generation !== version) return;
        // Remote lookup failure must not make saved local photographs disappear.
        data.photos = selectMeals(local, data.day, data.pending?.items || (data.status?.requestId ? data.status.items : null), canFillMeals(data.day, today()));
        render();
      }
      const account = await authenticate();
      if (generation !== version) return;
      data.account = account; // 식단 조회가 실패해도 이미 확인한 연결 계정은 유지한다.
      if (data.panel === 'account' && returnTo !== 'batch') return;
      const pending = await store.batch(account.id, data.day);
      // PS.Fit을 읽지 못해도 이 기기에 적어 둔 글은 그대로 보여 준다.
      const local = await Promise.all(data.photos.map(p => p ? localText(account.id, data.day, p.id, pending) : ''));
      if (generation !== version) return;
      if (!data.status) { data.comments = local; render(); }
      const status = validateStatus(await api.inspect(data.day, pending?.requestId), account.id, data.day);
      const batch = await loadBatch(account, pending, status);
      if (generation !== version) return;
      Object.assign(data, batch);
      rememberEntry(status);
    } catch (err) {
      if (generation !== version) return;
      if (err.message === 'AUTH') { if (data.panel !== 'account') returnTo = 'batch'; data.account = null; data.panel = 'account'; }
      data.error = err.message === 'ACCOUNT_CHANGED' ? '연결 계정이 바뀌었어요. 닫고 다시 열어 주세요'
        : err.message === 'AUTH' ? (api.needsLogin?.() ? '' : 'PS.Fit 계정을 다시 연결해 주세요')
        : err.message === 'BUSY' ? '앞선 식단 확인이 아직 끝나지 않았어요\n잠시 뒤 다시 확인해 주세요'
        : err.message === 'PROVIDER_CHANGED' ? 'PS.Fit 식단 화면을 읽지 못했어요\n잠시 뒤 다시 확인해 주세요'
        : err.message === 'PROVIDER_UNAVAILABLE' ? 'PS.Fit에서 식단 화면을 가져오지 못했어요\n잠시 뒤 다시 확인해 주세요'
        : '식단 등록 여부를 확인하지 못했어요\n잠시 뒤 다시 확인해 주세요';
    } finally {
      releaseReload();
      if (generation === version) { data.busy = false; render(); }
    }
  }
  async function open({settings = false} = {}) {
    generation++; revoke();
    data = {day: selectedDay(), panel: settings ? 'account' : 'batch', photos: [null, null, null], comments: [], busy: false, confirming: false};
    returnTo = settings ? null : 'batch';
    $('.transfer-login').reset();
    $('.transfer-rules').open = false;
    render(); openSheet(sheet); $('.transfer-body').scrollTop = 0; await refresh();
  }
  async function saveComment() {
    if (!data.status || isLocked(editing)) { close(); return; }
    const value = $('#transfer-comment').value.trim();
    if (value.length > 300) { data.error = '코멘트는 300자까지 남길 수 있어요'; render(); return; }
    const photo = data.photos[editing], account = data.account;
    data.busy = true; data.error = ''; render(); beginWork();
    try {
      await authenticate();
      const current = photo.note ? photo : (await records()).find(p => p.day === data.day && p.id === photo.id);
      if (!current || current.id !== photo.id) throw new Error('PHOTO_CHANGED');
      await store.saveDraft(account.id, data.day, photo.id, value);
      data.comments[editing] = value; data.panel = 'batch';
    } catch (err) {
      data.error = err.message === 'PHOTO_CHANGED' ? '사진이 바뀌었어요. 닫고 다시 확인해 주세요' : '코멘트를 저장하지 못했어요. 다시 확인해 주세요';
    } finally {
      data.busy = false; render();
      if (data.panel === 'comment') $('#transfer-comment').value = value;
      else $('.transfer-meals').querySelectorAll('.transfer-photo')[editing]?.focus({preventScroll: true, focusVisible: false});
      endWork();
    }
  }
  async function send() {
    data.busy = true; data.phase = 'photos'; data.error = ''; render(); beginWork();
    try {
      if (!recentMealDay(data.day, today())) throw new Error('DAY_EXPIRED');
      await authenticate();
      const saved = await store.batch(data.account.id, data.day);
      const status = validateStatus(await api.inspect(data.day, saved?.requestId), data.account.id, data.day), pending = settle(saved, status);
      if ((data.status?.requestId && status.requestId !== data.status.requestId) || status.requestId && status.requestId !== pending?.requestId) throw new Error('PHOTO_CHANGED');
      const photos = selectMeals(await records(), data.day, status.requestId ? status.items : null, canFillMeals(data.day, today()));
      if (photos.length !== data.photos.length || photos.some((p, i) => status.items[i]?.state !== 'registered' && p?.id !== data.photos[i]?.id)) throw new Error('PHOTO_CHANGED');
      Object.assign(data, await loadBatch(data.account, saved, status)); // 이미 올라간 끼니는 PS.Fit에 있는 글 그대로 보여 준다
      rememberEntry(status);
      if (transferView({...data, busy: false, today: today(), receipt:currentReceipt()}).action !== 'send' || transferView({...data, busy: false, today: today(), receipt:currentReceipt()}).disabled) return;
      const items = await Promise.all(photos.map(async (photo, i) => {
        const current = status.items[i];
        if (current?.state === 'registered' || omittedSnack(current)) return pending.items[i];
        const frozen = frozenItem(status, i);
        const text = frozen ? pending.items[i].comment : await localText(data.account.id, data.day, photo.id, pending);
        if (photo.note && !text) throw new Error('PHOTO_CHANGED');
        const hash = photo.note ? await noteHash(text) : await photoHash(photo.blob);
        if (frozen && (pending.items[i].photoId !== photo.id || pending.items[i].hash !== hash)) throw new Error('PHOTO_CHANGED');
        return {meal: i < 3 ? MEAL_IDS[i] : 'snack', photoId: photo.id, hash, comment: text};
      }));
      const batch = {requestId: pending?.requestId || crypto.randomUUID(), day: data.day, items};
      // Persist BEFORE any write. A lost response keeps this same request ID.
      await store.saveBatch(data.account.id, data.day, batch); data.pending = batch;
      data.comments = batch.items.map(i => i.comment);
      const uploads = photos.filter((p, i) => !p?.note && status.items[i]?.state !== 'registered' && !omittedSnack(status.items[i])).map(p => ({photoId: p.id, blob: p.blob}));
      // This is an identity precondition, never an authorization selector: the
      // relay must reject it if the signed-in account changed in another tab.
      store.setDoubt?.(data.account.id, data.day, true); // 답이 끊겨도 다음에 꼭 다시 확인한다
      data.status = validateStatus(await api.send({...batch, accountId: data.account.id}, uploads), data.account.id, data.day);
      if (data.status.requestId !== batch.requestId) throw new Error('INVALID_STATUS');
      rememberEntry(data.status);
    } catch (err) {
      data.status = null; // 결과를 다시 읽기 전에는 글을 고치지 않는다
      data.error = err.message === 'DAY_EXPIRED' ? `오늘을 포함한 최근 ${SEND_DAYS}일의 식단만 보낼 수 있어요` : err.message === 'PHOTO_CHANGED' ? '전송을 시작한 사진이 바뀌었어요\n기존 전송 결과를 먼저 확인해 주세요' : '전송 결과를 확인하지 못했어요\n다시 보내기 전에 결과를 확인해 주세요';
    } finally { data.busy = false; render(); endWork(); }
  }
  async function removePhoto() {
    const {account, day, status} = data, item = status.items[editing];
    if (!canRemove(status, editing) || !recentMealDay(day, today())) { close(); return refresh(); }
    data.busy = true; data.error = ''; render(); beginWork();
    try {
      await authenticate();
      store.setDoubt?.(account.id, day, true);
      const result = validateStatus(await api.remove({accountId:account.id, day, requestId:status.requestId,
        meal:item.meal, photoId:item.photoId, hash:item.hash}), account.id, day);
      if (result.completed || result.conflicts.length || result.requestId === status.requestId ||
          result.items[editing]?.photoId !== item.photoId || result.items[editing]?.state !== 'removed') throw new Error('UNCONFIRMED');
      Object.assign(data, await loadBatch(account, data.pending, result));
      rememberEntry(result);
    } catch (err) {
      data.error = err.message === 'ACCOUNT_CHANGED' ? '연결 계정이 바뀌었어요. 닫고 다시 열어 주세요'
        : err.message === 'REMOVE_UNAVAILABLE' ? '지금은 PS.Fit에서 이 사진을 삭제할 수 없어요'
        : '삭제 결과를 확인하지 못했어요\nPS.Fit에 남아 있는 사진을 다시 확인해 주세요';
      data.status = null;
    } finally {
      data.panel = 'batch'; data.busy = false; render(); endWork();
      $('.transfer-close').focus({preventScroll:true});
    }
  }
  async function complete() {
    data.busy = true; data.error = ''; render(); beginWork();
    try {
      if (!recentMealDay(data.day, today())) throw new Error('DAY_EXPIRED');
      await authenticate();
      const current = validateStatus(await api.inspect(data.day, data.pending?.requestId), data.account.id, data.day);
      if (current.requestId !== data.status.requestId || current.completeUnknown || !allSent(current) || current.conflicts.length ||
          current.items.length !== data.status.items.length || current.items.some((i,n) => i.photoId !== data.status.items[n].photoId || i.hash !== data.status.items[n].hash || i.state !== data.status.items[n].state)) {
        data.confirming = false; data.error = '전송한 사진이 바뀌었어요. 다시 확인해 주세요'; return;
      }
      data.status = current;
      if (!current.completed) store.setDoubt?.(data.account.id, data.day, true);
      if (!current.completed) data.status = validateStatus(await api.complete({day: data.day, requestId: current.requestId, accountId: data.account.id}), data.account.id, data.day);
      rememberEntry(data.status);
      data.confirming = false;
    } catch { data.error = '최종 등록 여부를 확인하지 못했어요. 결과를 다시 확인해 주세요'; data.confirming = false; }
    finally { data.busy = false; render(); endWork(); }
  }
  $('.transfer-primary').onclick = async () => {
    if (data.busy) return;
    if (data.panel === 'remove') return removePhoto();
    if (data.panel === 'comment') return saveComment();
    if (data.panel === 'account') {
      if (data.account) { close(); return; }
      if (!$('.transfer-login').reportValidity()) return;
      const credentials = {loginId:$('#transfer-login-id').value.trim(), password:$('#transfer-password').value};
      // This connects another service; do not leave its secret in the site's login form.
      // Safari may still offer password saving despite autocomplete="off".
      $('#transfer-password').value = '';
      data.busy = true; data.error = ''; render();
      try {
        const account = await api.connect(credentials);
        if (account) { data.account = account; data.error = ''; }
      } catch (err) {
        data.error = ({AUTH:'아이디와 암호를 확인해 주세요', MEMBER_NOT_ALLOWED:'이 PS.Fit 계정은 연결할 수 없어요', ACCOUNT_CHANGED:'이 기기에 연결했던 PS.Fit 계정으로 로그인해 주세요', RATE_LIMIT:'로그인 시도가 많아요. 잠시 뒤 다시 연결해 주세요', DEVICE_STORAGE:'기기에 연결을 저장하지 못했어요. 저장 공간을 확인해 주세요'})[err.message] || '연결하지 못했어요. 잠시 뒤 다시 확인해 주세요';
      }
      finally { credentials.password = ''; data.busy = false; render(); }
      if (data.account && returnTo !== 'batch') updateEntry(entryData, true);
      if (data.account && returnTo === 'batch') { data.panel = 'batch'; await refresh(); }
      return;
    }
    if (data.action === 'refresh') return refresh();
    if (data.action === 'send') return send();
    if (data.action === 'write') return edit(data.target);
    if (data.action === 'confirm') { data.confirming = true; render(); return; }
    if (data.action === 'complete') return complete();
    close();
  };
  for (const b of sheet.querySelectorAll('.transfer-quick button')) b.onclick = () => { $('#transfer-comment').value = b.textContent; paintQuick(); };
  $('#transfer-comment').addEventListener('input', paintQuick);
  $('.transfer-account').onclick = () => { returnTo = 'batch'; data.panel = 'account'; render(); };
  $('.transfer-login').onsubmit = e => { e.preventDefault(); $('.transfer-primary').click(); };
  $('.transfer-disconnect').onclick = async () => {
    if (data.busy) return;
    data.busy = true; render();
    try { await api.disconnect(); generation++; data.account = null; data.status = null; data.pending = null; data.comments = []; data.error = ''; updateEntry(entryData, true); onDays(); }
    catch { data.error = '연결을 해제하지 못했어요. 다시 확인해 주세요'; }
    finally { data.busy = false; render(); }
  };
  $('.transfer-later').onclick = () => { if (data.panel === 'remove') return close(); data.confirming = false; render(); };
  entry.onclick = () => open(); setting.onclick = () => open({settings: true});
  const connectionLink = location.hash === '#psfit-connect' || /^#psfit-connect=ts_[A-Za-z0-9_-]{43}$/.test(location.hash);
  if (connectionLink) {
    history.replaceState(history.state, '', location.pathname + location.search);
    queueMicrotask(() => open({settings:true}));
  }
  // 네 끼를 채운 날 먼저 권해도 되는지: 연결돼 있고, 보낼 수 있는 기간이고, 아직 보내기를 시작하지 않은 날만.
  const canOffer = day => !api.needsLogin?.() && Boolean(api.connectionId?.())
    && recentMealDay(day, today()) && !store.receipt?.(api.connectionId(), day);
  // 달력의 날짜 표시. 적어 둔 기록만 읽고 서버에는 묻지 않는다.
  const dayMark = (day, {full, count}) => api.needsLogin?.() ? null : daySendMark({day, today:today(), receipt:receiptOf(day),
    checked:Boolean(daysOf()) && (Boolean(receiptOf(day)) || !daysOf().open.includes(day)), ready:full || (count > 0 && canFillMeals(day, today()))});
  return {open, close, updateEntry, canOffer, dayMark};
}
