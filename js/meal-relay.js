// This client knows only TimeStamp's own API. Provider credentials and protocols
// stay in the private relay; meal photos never enter its persistent storage.
const ROOT = 'https://timestamp-psfit-relay.mungcats25.workers.dev';
const STORAGE = 'timestamp-meal-connection';
export function createMealRelay({root = ROOT, storage = localStorage, fetcher = fetch} = {}) {
  function saved() { try { const v = JSON.parse(storage.getItem(STORAGE)); return v && /^[A-Za-z0-9_-]{43}$/.test(v.token) ? v : null; } catch { return null; } }
  async function request(path, {method = 'GET', body, headers = {}, anonymous = false, timeout = 60000} = {}) {
    const connection = saved();
    if (!anonymous && !connection) throw new Error('AUTH');
    if (connection) headers.Authorization = `Bearer ${connection.token}`;
    const response = await fetcher(root + path, {method, body, headers, credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(timeout)});
    let value; try { value = await response.json(); } catch { throw new Error('UNAVAILABLE'); }
    if (!response.ok) {
      if (response.status === 401 && (path !== '/v1/connect' || value.error === 'LOGIN_REJECTED')) throw new Error('AUTH');
      throw new Error(typeof value.error === 'string' ? value.error : 'UNAVAILABLE');
    }
    return value;
  }
  const json = (path, body, options = {}) => request(path, {method:'POST', body:JSON.stringify(body), headers:{'Content-Type':'application/json'}, ...options});
  return {
    needsLogin: () => !saved(),
    connectionId: () => saved()?.account?.id || null,
    async account() {
      if (!saved()) return null;
      try { return await request('/v1/account'); }
      catch (err) { if (err.message === 'AUTH') { storage.removeItem(STORAGE); return null; } throw err; }
    },
    async connect({loginId, password}) {
      const value = await json('/v1/connect', {loginId, password}, {anonymous:true});
      if (!value?.account?.id || typeof value.account.displayName !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(value.token)) throw new Error('AUTH');
      // Persist the dedicated revocable device token, never the password.
      try { storage.setItem(STORAGE, JSON.stringify(value)); } catch { throw new Error('DEVICE_STORAGE'); }
      return value.account;
    },
    async disconnect() { await json('/v1/disconnect', {}); storage.removeItem(STORAGE); },
    inspect: (day, requestId) => request(`/v1/inspect?${new URLSearchParams({day, ...(requestId ? {requestId} : {})})}`),
    async send(batch, photos) {
      let status = await json('/v1/prepare', batch);
      // One request per photo bounds memory and CPU on the free server plan.
      // A lost response stops here; the next tap reconciles instead of retrying.
      for (const item of batch.items) {
        if (status.items.find(i => i.photoId === item.photoId)?.state === 'registered') continue;
        const photo = photos.find(p => p.photoId === item.photoId);
        if (!photo || status.completed || status.conflicts.length || status.items.some(i => i.state === 'unknown')) break;
        status = await request(`/v1/photo?${new URLSearchParams({day:batch.day, requestId:batch.requestId, meal:item.meal, photoId:item.photoId})}`, {
          method:'POST', body:photo.blob, headers:{'Content-Type':'image/jpeg','X-TimeStamp-Account':batch.accountId},
        });
      }
      return status;
    },
    complete: body => json('/v1/complete', body),
  };
}
