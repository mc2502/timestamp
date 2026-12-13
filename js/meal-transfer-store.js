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
export const transferStore = {
  receipt, saveReceipt,
  draft: (account, day, photo) => transact('drafts', 'readonly', s => s.get([account, day, photo])),
  saveDraft: (account, day, photo, text) => transact('drafts', 'readwrite', s => s.put(text, [account, day, photo])),
  batch: (account, day) => transact('batches', 'readonly', s => s.get([account, day])),
  saveBatch: (account, day, batch) => transact('batches', 'readwrite', s => s.put(batch, [account, day])),
};
