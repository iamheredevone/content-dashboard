// Shared persistence for content plans, tasks, chat, and per-account notifications.
window.StudioSync = (() => {
  const apiBase = window.StudioConfig?.apiBaseUrl || window.location.origin;
  const sharedKeys = [
    "studio-content-plan-v1",
    "studio-content-tiktok-v1",
    "studio-content-youtube-v1",
    "studio-content-threads-v1",
    "studio-manual-tasks-v1",
    "studio-chat-messages-v1",
    "studio-contact-list-v1",
  ];
  const accountIds = ["ilham", "adha", "deby", "junin", "yoga", "head", "superadmin"];
  const notificationKeyPattern = /^content-plan-notifications-(ilham|adha|deby|junin|yoga|head|superadmin)$/;
  const lastSeen = new Map();
  const pendingWrites = new Set();
  const writeQueues = new Map();
  let nativeSetItem;
  let currentUserId = null;
  let polling = false;

  function isSyncKey(key) {
    return sharedKeys.includes(key) || notificationKeyPattern.test(key);
  }

  function accountNotificationKey(userId) {
    return `content-plan-notifications-${userId}`;
  }

  async function request(path, options = {}) {
    const response = await fetch(`${apiBase}${path}`, {
      credentials: "include",
      cache: "no-store",
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `Sinkronisasi gagal (${response.status}).`);
    return payload;
  }

  function readLocal(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? undefined : JSON.parse(raw);
    } catch {
      return undefined;
    }
  }

  function updateLocal(key, value, notify = true) {
    const oldValue = localStorage.getItem(key);
    const newValue = JSON.stringify(value);
    if (oldValue === newValue) return;
    nativeSetItem.call(localStorage, key, newValue);
    if (notify) {
      window.dispatchEvent(new StorageEvent("storage", {
        key,
        oldValue,
        newValue,
        storageArea: localStorage,
        url: location.href,
      }));
    }
  }

  function revision(value) {
    const parsed = Number(value || 0);
    return Number.isSafeInteger(parsed) ? parsed : 0;
  }

  async function storeRemote(key, value) {
    const previous = writeQueues.get(key) || Promise.resolve();
    const next = previous
      .catch(() => {})
      .then(async () => {
        pendingWrites.add(key);
        try {
          const result = await request("/api/sync", {
            method: "PUT",
            body: JSON.stringify({ key, value }),
          });
          lastSeen.set(key, revision(result.record?.revision));
          if (result.record && JSON.stringify(result.record.value) !== JSON.stringify(value)) {
            updateLocal(key, result.record.value);
          }
        } finally {
          pendingWrites.delete(key);
        }
      });
    writeQueues.set(key, next);
    try {
      await next;
    } catch (error) {
      console.warn(`Data ${key} belum tersinkron:`, error.message);
    }
  }

  async function pullRemote() {
    if (polling || !currentUserId || !navigator.onLine) return;
    polling = true;
    try {
      const { records = [] } = await request("/api/sync");
      const returned = new Set();
      for (const record of records) {
        if (!isSyncKey(record.key)) continue;
        if (notificationKeyPattern.test(record.key) &&
            record.key !== accountNotificationKey(currentUserId)) continue;
        returned.add(record.key);
        const remoteRevision = revision(record.revision);
        const knownRevision = lastSeen.get(record.key) || 0;
        if (remoteRevision > knownRevision && !pendingWrites.has(record.key)) {
          lastSeen.set(record.key, remoteRevision);
          updateLocal(record.key, record.value);
        }
      }
      // On the first login, seed empty server records from data already on this browser.
      for (const key of [...sharedKeys, accountNotificationKey(currentUserId)]) {
        if (returned.has(key) || lastSeen.has(key)) continue;
        const localValue = readLocal(key);
        if (localValue !== undefined) await storeRemote(key, localValue);
      }
    } catch (error) {
      console.warn("Data dashboard belum tersinkron:", error.message);
    } finally {
      polling = false;
    }
  }

  async function start(user) {
    if (!user?.id || !accountIds.includes(user.id)) return;
    currentUserId = user.id;
    nativeSetItem = Storage.prototype.setItem;
    await pullRemote();
    Storage.prototype.setItem = function (key, value) {
      nativeSetItem.call(this, key, value);
      if (this === localStorage && isSyncKey(String(key))) {
        let parsed;
        try {
          parsed = JSON.parse(String(value));
        } catch {
          return;
        }
        storeRemote(String(key), parsed);
      }
    };
    window.setInterval(pullRemote, 5000);
    window.addEventListener("online", pullRemote);
  }

  return { start };
})();
