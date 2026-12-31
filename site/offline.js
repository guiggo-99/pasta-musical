'use strict';
const OfflineLibrary = (() => {
  const activeKey = 'pasta-musical-offline-account-v1';
  let dbPromise;
  function database() {
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open('pasta-musical-offline-v1', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('libraries', {keyPath:'account'});
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Offline storage blocked'));
    }).catch(error => { dbPromise = null; throw error; });
    return dbPromise;
  }
  async function read(account) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const req = db.transaction('libraries','readonly').objectStore('libraries').get(account);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }
  async function put(record) {
    try {
      const db = await database();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('libraries','readwrite');
        tx.objectStore('libraries').put(record);
        tx.oncomplete = resolve;
        tx.onabort = tx.onerror = () => reject(tx.error);
      });
      return true;
    } catch { return false; }
  }
  function active() { try { return localStorage.getItem(activeKey); } catch { return null; } }
  function enable(account) { try { localStorage.setItem(activeKey, account); return true; } catch { return false; } }
  function disable() { try { localStorage.removeItem(activeKey); } catch {} }
  return { read, put, active, enable, disable };
})();