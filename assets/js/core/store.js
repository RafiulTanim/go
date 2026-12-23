/**
 * AraSpaceZ · GO - local persistence layer
 * -----------------------------------------------------------------------------
 * Everything GO remembers lives here: settings, conversations and per-chat
 * composer drafts. The storage medium is `localStorage`, which means the data
 * never leaves the browser - there is no server in this project.
 *
 * Reads are defensive: a corrupted or hand-edited value falls back to the
 * default instead of breaking the app.
 *
 * @module core/store
 * @global Store
 */
window.Store = (function () {
  'use strict';

  const K = CONFIG.storageKeys;

  /** Read and parse a JSON value from localStorage. */
  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  /** Serialise and write a value to localStorage. */
  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  /**
   * Deep-merge `over` on top of `base`.
   * Arrays are replaced wholesale, plain values are overwritten, objects are
   * merged key by key. This is what lets a new release introduce new settings
   * without invalidating anything a user has already configured.
   */
  function merge(base, over) {
    if (over === null || over === undefined) return base;
    if (Array.isArray(base) || Array.isArray(over)) return over;
    if (typeof base !== 'object' || typeof over !== 'object') return over;
    const out = Object.assign({}, base);
    for (const k of Object.keys(over)) out[k] = merge(base[k], over[k]);
    return out;
  }

  let settings = merge(CONFIG.defaultSettings, read(K.settings, {}));
  let chats = read(K.chats, []);

  function saveSettings() { write(K.settings, settings); }
  function saveChats() { write(K.chats, chats); }

  /**
   * Re-read everything from localStorage.
   * Called when another browser tab writes new data.
   */
  function reload() {
    settings = merge(CONFIG.defaultSettings, read(K.settings, {}));
    chats = read(K.chats, []);
  }

  /* ------------------------------------------------------------------
   * Per-chat composer drafts.
   * Kept apart from the chats themselves so they never bloat an export.
   * ---------------------------------------------------------------- */
  function drafts() { return read(K.drafts, {}) || {}; }

  function getDraft(chatId) {
    return chatId ? (drafts()[chatId] || '') : '';
  }

  function setDraft(chatId, text) {
    if (!chatId) return;
    const all = drafts();
    if (text) all[chatId] = text;
    else delete all[chatId];
    write(K.drafts, all);
  }

  /* ------------------------------------------------------------------
   * Public API
   * ---------------------------------------------------------------- */
  return {
    /** Current settings object (live reference - mutate through the setters). */
    get settings() { return settings; },
    /** All stored conversations, newest first is NOT guaranteed - sort on read. */
    get chats() { return chats; },

    /** Merge a patch into the settings and persist. */
    updateSettings(patch) {
      settings = merge(settings, patch);
      saveSettings();
      return settings;
    },

    /** Set a single setting by dotted path, e.g. `race.enabled`. */
    setSetting(path, value) {
      const parts = path.split('.');
      let obj = settings;
      for (let i = 0; i < parts.length - 1; i++) {
        if (typeof obj[parts[i]] !== 'object' || obj[parts[i]] === null) obj[parts[i]] = {};
        obj = obj[parts[i]];
      }
      obj[parts[parts.length - 1]] = value;
      saveSettings();
    },

    /** Replace the whole settings object (used by imports and factory reset). */
    replaceSettings(next) {
      settings = merge(CONFIG.defaultSettings, next || {});
      saveSettings();
    },

    /** Replace the whole conversation list. */
    replaceChats(next) {
      chats = Array.isArray(next) ? next : [];
      saveChats();
    },

    /** Insert or update a conversation by id. */
    saveChat(chat) {
      const i = chats.findIndex((c) => c.id === chat.id);
      if (i >= 0) chats[i] = chat;
      else chats.unshift(chat);
      saveChats();
    },

    /** Delete a conversation by id. */
    deleteChat(id) {
      chats = chats.filter((c) => c.id !== id);
      saveChats();
    },

    /** Look up a conversation by id. */
    getChat(id) { return chats.find((c) => c.id === id) || null; },

    reload,
    getDraft,
    setDraft,

    /** Full backup as pretty-printed JSON (settings + chats). */
    exportAll() {
      return JSON.stringify({
        app: 'AraSpaceZ GO',
        exportedAt: new Date().toISOString(),
        settings,
        chats
      }, null, 2);
    },

    /** Restore a backup produced by {@link exportAll}. */
    importAll(json) {
      const data = JSON.parse(json);
      if (data.settings) this.replaceSettings(data.settings);
      if (Array.isArray(data.chats)) this.replaceChats(data.chats);
    }
  };
})();
