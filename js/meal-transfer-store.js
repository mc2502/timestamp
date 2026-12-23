// Separate from the photo database: drafts never change or migrate saved photos.
// Compound keys include the authenticated account, day and immutable photo ID.
const database = () => new Promise((resolve, reject) => {
  const request = indexedDB.open('timestamp-meal-transfer', 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore('drafts');
    request.result.createObjectStore('batches');
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
  request.onblocked = () => reject(new Error('Storage unavailable'));
});
async function transact(store, mode, operation) {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const request = operation(tx.objectStore(store));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error || new Error('Draft not saved'));
      tx.onerror = () => {};
    });
  } finally { db.close(); }
}
// Minimal display receipts only; never used to authorize a write. No photos or comments.
const RECEIPT_PREFIX = 'timestamp-meal-result:';
const receiptMemory = new Map();
function receipt(account, day) {
  if (!account) return null;
  const key = `${RECEIPT_PREFIX}${account}:${day}`;
  try { const value = localStorage.getItem(key); if (['registered','completed','blocked','editing'].includes(value)) { receiptMemory.set(key,value); return value; } } catch { /* memory still works when device storage is unavailable */ }
  return receiptMemory.get(key) || null;
}
function saveReceipt(account, day, next) {
  const previous = receipt(account, day);
  // A later empty/failed read must not undo an acknowledged successful transfer.
  if (previous === 'completed' || (previous === 'registered' && !['completed', 'editing'].includes(next))) return previous;
  const key = `${RECEIPT_PREFIX}${account}:${day}`;
  receiptMemory.set(key, next || null);
  try { if (next) localStorage.setItem(key,next); else localStorage.removeItem(key); } catch { /* receipt remains available in this page */ }
  return next || null;
}
// 마지막으로 PS.Fit을 읽은 때와, 사진은 있지만 최종 등록하지 않은 날. 화면 표시에만 쓴다.
const LEDGER_PREFIX = 'timestamp-meal-days:';
const ledgerMemory = new Map();
function ledger(account) {
  if (!account) return null;
  try {
    const value = JSON.parse(localStorage.getItem(LEDGER_PREFIX + account));
    if (value && Number.isFinite(value.at) && Array.isArray(value.open)) return value;
  } catch { /* 저장 공간을 못 쓰면 이 화면이 열려 있는 동안만 기억한다 */ }
  return ledgerMemory.get(account) || null;
}
// 한 번 읽을 때 모든 날의 완료 여부가 함께 온다. 완료된 날은 다시 묻지 않도록 날짜마다 적어 둔다.
function saveDays(account, completed, open) {
  for (const day of completed) saveReceipt(account, day, 'completed');
  putLedger(account, {at:Date.now(), open:[...open]});
}
// 보내기 · 삭제 · 최종 등록의 답을 아직 확실히 받지 못한 날. 확인될 때까지는 적어 둔 기록을 믿지 않고 다시 묻는다.
const DOUBT_PREFIX = 'timestamp-meal-doubt:';
const doubtMemory = new Set();
function doubt(account, day) {
  const key = `${DOUBT_PREFIX}${account}:${day}`;
  try { return localStorage.getItem(key) === '1' || doubtMemory.has(key); } catch { return doubtMemory.has(key); }
}
function setDoubt(account, day, on) {
  const key = `${DOUBT_PREFIX}${account}:${day}`;
  if (on) doubtMemory.add(key); else doubtMemory.delete(key);
  try { if (on) localStorage.setItem(key, '1'); else localStorage.removeItem(key); } catch { /* 위와 같다 */ }
}
function putLedger(account, value) {
  ledgerMemory.set(account, value);
  try { localStorage.setItem(LEDGER_PREFIX + account, JSON.stringify(value)); } catch { /* 위와 같다 */ }
}
export const transferStore = {
  receipt, saveReceipt, ledger, saveDays, doubt, setDoubt,
  draft: (account, day, photo) => transact('drafts', 'readonly', s => s.get([account, day, photo])),
  saveDraft: (account, day, photo, text) => transact('drafts', 'readwrite', s => s.put(text, [account, day, photo])),
  batch: (account, day) => transact('batches', 'readonly', s => s.get([account, day])),
  saveBatch: (account, day, batch) => transact('batches', 'readwrite', s => s.put(batch, [account, day])),
};
