/**
 * AraSpaceZ · GO - sign-in flows
 * -----------------------------------------------------------------------------
 * Three ways to connect a provider, all handled without a backend:
 *
 *   1. **OpenRouter** - OAuth 2.0 Authorization Code with PKCE. Over http(s)
 *      the provider redirects straight back to the app; over `file://` it
 *      shows a one-time code that the user pastes in.
 *      Reference: https://openrouter.ai/docs/guides/overview/auth/oauth
 *
 *   2. **Yomi API** - the user signs in on the Yomi console and pastes an
 *      API key. GO verifies it, fetches the live model list and connects a
 *      model automatically.
 *
 *   3. **SiliconFlow** - the same pattern as Yomi, against the SiliconFlow
 *      console.
 *
 * The two key-based flows share one implementation (`KeyAuth.create`) so the
 * behaviour of all three stays consistent.
 *
 * @module features/auth
 * @global Auth, KeyAuth, Yomi, Silicon
 */
window.Auth = (function () {
  'use strict';

  const AUTH_URL = 'https://openrouter.ai/auth';
  const EXCHANGE_URL = 'https://openrouter.ai/api/v1/auth/keys';
  const KEYS_PAGE = 'https://openrouter.ai/settings/keys';
  const APP_LABEL = 'GO by AraSpaceZ';
  const KEY_PATH = 'providers.openrouter.apiKey';
  const CODE_LIFETIME = 9 * 60 * 1000;   // codes are valid for 10 minutes

  /** @type {{verifier: string, challenge: string, state: string, mode: string, popup: Window|null}|null} */
  let flow = null;
  /** @type {HTMLElement|null} */
  let dialog = null;
  /** @type {number|null} */
  let poll = null;

  /* =====================================================================
   * Helpers
   * =================================================================== */

  /** Base64url-encode a byte array. */
  function b64url(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  /** The stored OpenRouter key. */
  function getKey() {
    return (((Store.settings || {}).providers || {}).openrouter || {}).apiKey || '';
  }

  /** Mask a key for display: `sk-1234567890abcdef…cdef`. */
  function maskKey(key) {
    key = key || '';
    if (!key) return '';
    return key.length > 16 ? key.slice(0, 11) + '…' + key.slice(-4) : key;
  }

  /** True when a key is stored. */
  function hasKey() { return !!getKey(); }

  /** True when the app is served over http(s) and can use the redirect flow. */
  function canRedirect() {
    return location.protocol === 'http:' || location.protocol === 'https:';
  }

  /** The active flow: `redirect` or `code`. */
  function mode() { return canRedirect() ? 'redirect' : 'code'; }

  /** The URL OpenRouter sends the user back to. */
  function callbackUrl() { return location.origin + location.pathname; }

  /** Build the authorization URL. */
  function authUrl(pk, state, flowMode) {
    const url = new URL(AUTH_URL);
    url.searchParams.set('code_challenge', pk.challenge);
    url.searchParams.set('code_challenge_method', 'S256');
    url.searchParams.set('key_label', APP_LABEL);
    if (flowMode === 'redirect') {
      url.searchParams.set('callback_url', callbackUrl());
      url.searchParams.set('state', state);
    }
    return url.toString();
  }

  /** Generate a PKCE verifier/challenge pair. */
  async function makePkce() {
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    return { verifier, challenge: b64url(new Uint8Array(digest)) };
  }

  /* =====================================================================
   * Flow control
   * =================================================================== */

  /** Start the sign-in flow in a popup. */
  async function start() {
    try {
      const pk = await makePkce();
      const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
      const flowMode = mode();
      flow = { verifier: pk.verifier, challenge: pk.challenge, state, mode: flowMode, startedAt: Date.now() };

      const popup = window.open(authUrl(pk, state, flowMode), 'go-or-signin', 'width=560,height=780');
      if (!popup) {
        flow = null;
        UI.toast(I18N.t('auth.popupBlocked'), 'error');
        return;
      }
      flow.popup = popup;
      watchPopup();

      if (flowMode === 'redirect') UI.toast(I18N.t('auth.finishOnPage'));
      else openDialog();
    } catch (error) {
      flow = null;
      UI.toast(I18N.t('auth.failed', { error: error.message }), 'error');
    }
  }

  /** Watch the popup: notice when it is closed or the code expires. */
  function watchPopup() {
    stopPoll();
    poll = setInterval(() => {
      if (!flow) { stopPoll(); return; }

      if (flow.popup && flow.popup.closed) {
        stopPoll();
        const input = dialog && dialog.querySelector('.auth-code');
        if (input) {
          input.focus();
          input.select();
        } else if (flow.mode === 'redirect') {
          UI.toast(I18N.t('auth.windowClosed'), 'warn');
        }
      }

      if (Date.now() - flow.startedAt > CODE_LIFETIME) {
        stopPoll();
        UI.toast(I18N.t('auth.expired'), 'warn');
      }
    }, 700);
  }

  /** Stop the popup watcher. */
  function stopPoll() {
    if (poll) { clearInterval(poll); poll = null; }
  }

  /* =====================================================================
   * Code → key
   * =================================================================== */

  /**
   * Exchange an authorization code for an API key.
   * @param {string} code
   * @returns {Promise<boolean>} whether the exchange succeeded
   */
  async function exchange(code) {
    if (!flow || !flow.verifier) {
      UI.toast(I18N.t('auth.sessionExpired'), 'error');
      return false;
    }

    const verifier = flow.verifier;
    UI.toast(I18N.t('auth.verifying', { provider: 'OpenRouter' }));

    try {
      const res = await fetch(EXCHANGE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          code_verifier: verifier,
          code_challenge_method: 'S256'
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.key) {
        const message = (data && (data.error || data.message || data.code)) || ('HTTP ' + res.status);
        throw new Error(typeof message === 'string' ? message : JSON.stringify(message));
      }

      saveKey(data.key);
      closeDialog();
      stopPoll();
      if (flow && flow.popup && !flow.popup.closed) {
        try { flow.popup.close(); } catch (_) { /* already gone */ }
      }
      flow = null;
      return true;
    } catch (error) {
      UI.toast(I18N.t('auth.failed', { error: error.message }), 'error');
      return false;
    }
  }

  /** Store the key and refresh every part of the UI that shows it. */
  function saveKey(key) {
    Store.setSetting(KEY_PATH, String(key).trim());
    if (Store.settings.activeProvider !== 'openrouter') Store.setSetting('activeProvider', 'openrouter');
    refresh();
    UI.toast(I18N.t('auth.signedIn', { provider: 'OpenRouter' }));
    try { document.dispatchEvent(new CustomEvent('go:signed-in')); } catch (_) { /* no listeners */ }
  }

  /** Forget the stored key. */
  function signOut() {
    Store.setSetting(KEY_PATH, '');
    refresh();
    UI.toast(I18N.t('auth.signedOut', { provider: 'OpenRouter' }));
  }

  /** Redraw everything that depends on the connection state. */
  function refresh() {
    UI.renderModelChip();
    UI.renderStatus();
    UI.renderSidebar();
    UI.renderHud();
    const modal = document.querySelector('#settings-modal');
    if (modal && modal.innerHTML) {
      try { Settings.draw(); } catch (_) { /* the panel is closed */ }
    }
    try { UI.refreshIcons(); } catch (_) { /* nothing to refresh */ }
  }

  /* =====================================================================
   * Receiving the redirect
   * =================================================================== */

  /**
   * Handle a `?code=` callback. Called once at start-up.
   * When the app runs in a popup the code is posted to the opener; otherwise
   * the top-level window exchanges it directly.
   */
  function finishFromUrl() {
    let params;
    try {
      params = new URLSearchParams(location.search);
    } catch (_) {
      return;
    }

    const code = params.get('code');
    if (!code) return;

    const state = params.get('state');
    try { history.replaceState({}, '', location.pathname + location.hash); } catch (_) { /* ignore */ }

    if (window.opener) {
      /* Only post back to our own origin; file:// pages have an opaque origin. */
      const targetOrigin = location.origin && location.origin !== 'null' ? location.origin : '*';
      try {
        window.opener.postMessage({ source: 'go-oauth', code, state }, targetOrigin);
      } catch (_) { /* the opener went away */ }
      setTimeout(() => { try { window.close(); } catch (_) { /* ignore */ } }, 80);
      return;
    }

    exchange(code);
  }

  window.addEventListener('message', (event) => {
    const data = event && event.data;
    if (!data || data.source !== 'go-oauth' || !data.code) return;
    if (event.origin !== location.origin) return;
    if (!flow) {
      UI.toast(I18N.t('auth.sessionExpired'), 'error');
      return;
    }
    if (data.state && flow.state && data.state !== flow.state) {
      UI.toast(I18N.t('auth.mismatch'), 'error');
      return;
    }
    exchange(data.code);
  });

  /* =====================================================================
   * Paste-the-code dialog (file:// mode)
   * =================================================================== */

  /** Open the dialog that asks the user to paste the one-time code. */
  function openDialog() {
    closeDialog();

    const element = document.createElement('div');
    element.className = 'auth-dialog open';

    const steps = I18N.t('auth.openrouterSteps')
      .split('|')
      .map((text) => '<li>' + text + '</li>')
      .join('');

    element.innerHTML =
      '<div class="auth-backdrop"></div>' +
      '<div class="auth-panel" role="dialog" aria-label="' + I18N.t('auth.openrouterTitle') + '">' +
        '<div class="auth-head">' + Icons.get('key', 'auth-i') +
          '<div><div class="auth-title">' + I18N.t('auth.openrouterTitle') + '</div>' +
          '<div class="auth-sub">' + I18N.t('auth.openrouterSub') + '</div></div>' +
        '</div>' +
        '<ol class="auth-steps">' + steps + '</ol>' +
        '<div class="auth-code-row">' +
          '<input class="set-input auth-code" placeholder="' + I18N.t('auth.openrouterPlaceholder') + '" autocomplete="off" spellcheck="false" aria-label="' + I18N.t('auth.codeLabel') + '">' +
          '<button class="btn-primary auth-verify">' + Icons.get('check', 'btn-i') + '<span>' + I18N.t('auth.verify') + '</span></button>' +
        '</div>' +
        '<div class="auth-meta">' + I18N.t('auth.codeMeta') + '</div>' +
        '<div class="auth-actions">' +
          '<button class="btn-ghost auth-retry">' + Icons.get('refresh', 'btn-i') + '<span>' + I18N.t('auth.reopen') + '</span></button>' +
          '<button class="btn-ghost auth-cancel">' + I18N.t('common.cancel') + '</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(element);
    dialog = element;

    const input = element.querySelector('.auth-code');
    const verify = async () => {
      const code = input.value.trim();
      if (!code) {
        input.focus();
        UI.toast(I18N.t('auth.pasteCodeWarning'), 'warn');
        return;
      }
      const ok = await exchange(code);
      if (ok) closeDialog();
      else { input.focus(); input.select(); }
    };

    element.querySelector('.auth-verify').addEventListener('click', verify);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); verify(); }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDialog(); }
    });
    element.querySelector('.auth-cancel').addEventListener('click', () => { closeDialog(); flow = null; stopPoll(); });
    element.querySelector('.auth-backdrop').addEventListener('click', () => { closeDialog(); flow = null; stopPoll(); });
    element.querySelector('.auth-retry').addEventListener('click', () => { start(); });

    setTimeout(() => input.focus(), 60);
  }

  /** Close the paste-the-code dialog. */
  function closeDialog() {
    if (dialog && dialog.parentNode) dialog.parentNode.removeChild(dialog);
    dialog = null;
  }

  /** True while the dialog is open. */
  function isOpen() { return !!dialog; }

  return {
    start, exchange, signOut, saveKey, finishFromUrl,
    hasKey, getKey, maskKey, mode, isOpen, closeDialog,
    KEYS_PAGE
  };
})();


/**
 * Shared implementation for the key-based sign-in flows (Yomi API, SiliconFlow).
 * @module features/auth
 * @global KeyAuth
 */
window.KeyAuth = (function () {
  'use strict';

  /**
   * Build a sign-in controller for a provider that authenticates with an API
   * key created in the provider's own console.
   *
   * @param {Object} options
   * @param {string} options.id - provider id, e.g. `yomi`
   * @param {string} options.label - display name used in messages
   * @param {string} options.loginPage - console URL
   * @param {string} options.keysPage - console URL for API keys
   * @param {string} options.keyPath - settings path of the key
   * @param {string} options.titleKey - i18n key for the dialog title
   * @param {string} options.subKey - i18n key for the dialog subtitle
   * @param {string} options.stepsKey - i18n key for the numbered steps
   * @param {string} options.placeholderKey - i18n key for the input placeholder
   * @param {string} options.fieldLabelKey - i18n key for the input label
   * @param {string} options.metaKey - i18n key for the note under the input
   * @param {string} options.keysButtonKey - i18n key for the "keys page" button
   * @param {string} options.retryKey - i18n key for the "open login again" button
   * @param {string} options.warningKey - i18n key for the empty-input warning
   * @param {string} options.signedInKey - i18n key for the success message
   * @param {string} options.eventName - custom event dispatched on success
   * @param {Function} options.onSaved - called with the fetched model list
   */
  function create(options) {
    const keyPath = options.keyPath;
    let dialog = null;

    /** The stored key. */
    function getKey() {
      return (((Store.settings || {}).providers || {})[options.id] || {}).apiKey || '';
    }

    /** Mask a key for display. */
    function maskKey(key) {
      key = key || '';
      if (!key) return '';
      return key.length > 16 ? key.slice(0, 11) + '…' + key.slice(-4) : key;
    }

    /** True when a key is stored. */
    function hasKey() { return !!getKey(); }

    /** Redraw everything that depends on the connection state. */
    function refresh() {
      UI.renderModelChip();
      UI.renderStatus();
      UI.renderSidebar();
      UI.renderHud();
      const modal = document.querySelector('#settings-modal');
      if (modal && modal.innerHTML) {
        try { Settings.draw(); } catch (_) { /* the panel is closed */ }
      }
      try { UI.refreshIcons(); } catch (_) { /* nothing to refresh */ }
    }

    /** Open the provider's login page in a popup. */
    function start() {
      try {
        const popup = window.open(options.loginPage, 'go-' + options.id + '-signin', 'width=560,height=780');
        if (!popup) {
          UI.toast(I18N.t('auth.popupBlocked'), 'error');
          return;
        }
        openDialog();
        UI.toast(I18N.t(options.id === 'yomi' ? 'auth.loginYomi' : 'auth.loginSilicon'));
      } catch (error) {
        UI.toast(I18N.t('auth.failed', { error: error.message }), 'error');
      }
    }

    /** Close the dialog. */
    function closeDialog() {
      if (dialog && dialog.parentNode) dialog.parentNode.removeChild(dialog);
      dialog = null;
    }

    /** True while the dialog is open. */
    function isOpen() { return !!dialog; }

    /**
     * Verify a key, fetch the live model list and connect a model.
     * @param {string} key
     * @returns {Promise<boolean>}
     */
    async function saveKey(key) {
      key = String(key || '').trim();
      if (!key) {
        UI.toast(I18N.t(options.warningKey), 'warn');
        return false;
      }

      /* Store the key first so the verification request can use it. */
      Store.setSetting(keyPath, key);
      Store.setSetting('activeProvider', options.id);

      try {
        UI.toast(I18N.t('auth.verifying', { provider: options.label }));
        const models = await Providers.listModels(options.id);

        if (models.length) {
          Store.setSetting('models.' + options.id, models[0].id);
          const chat = Chat.active();
          if (chat && chat.messages.length === 0) chat.model = models[0].id;
        }

        closeDialog();
        UI.toast(I18N.t(options.signedInKey, {
          n: models.length,
          detail: models.length ? models[0].id + ' ' + I18N.t('common.selected') : I18N.t(options.id === 'yomi' ? 'auth.yomiKeySaved' : 'auth.siliconKeySaved')
        }));

        refresh();
        try { document.dispatchEvent(new CustomEvent(options.eventName)); } catch (_) { /* no listeners */ }
        return true;
      } catch (error) {
        Store.setSetting(keyPath, '');   // a key that does not work is not kept
        UI.toast(I18N.t('auth.failed', { error: error.message }), 'error');
        return false;
      }
    }

    /** Forget the stored key and the connected model. */
    function signOut() {
      Store.setSetting(keyPath, '');
      Store.setSetting('models.' + options.id, '');
      refresh();
      UI.toast(I18N.t('auth.signedOut', { provider: options.label }));
    }

    /** Open the paste-your-key dialog. */
    function openDialog() {
      closeDialog();

      const element = document.createElement('div');
      element.className = 'auth-dialog open';

      const steps = I18N.t(options.stepsKey)
        .split('|')
        .map((text) => '<li>' + text + '</li>')
        .join('');

      element.innerHTML =
        '<div class="auth-backdrop"></div>' +
        '<div class="auth-panel" role="dialog" aria-label="' + I18N.t(options.titleKey) + '">' +
          '<div class="auth-head">' + Icons.get('key', 'auth-i') +
            '<div><div class="auth-title">' + I18N.t(options.titleKey) + '</div>' +
            '<div class="auth-sub">' + I18N.t(options.subKey) + '</div></div>' +
          '</div>' +
          '<ol class="auth-steps">' + steps + '</ol>' +
          '<div class="auth-code-row">' +
            '<input class="set-input auth-code" placeholder="' + I18N.t(options.placeholderKey) + '" autocomplete="off" spellcheck="false" aria-label="' + I18N.t(options.fieldLabelKey) + '">' +
            '<button class="btn-primary auth-verify">' + Icons.get('check', 'btn-i') + '<span>' + I18N.t('auth.verify') + '</span></button>' +
          '</div>' +
          '<div class="auth-meta">' + I18N.t(options.metaKey) + '</div>' +
          '<div class="auth-actions">' +
            '<button class="btn-ghost auth-keys">' + Icons.get('key', 'btn-i') + '<span>' + I18N.t(options.keysButtonKey) + '</span></button>' +
            '<button class="btn-ghost auth-retry">' + Icons.get('refresh', 'btn-i') + '<span>' + I18N.t(options.retryKey) + '</span></button>' +
            '<button class="btn-ghost auth-cancel">' + I18N.t('common.cancel') + '</button>' +
          '</div>' +
        '</div>';

      document.body.appendChild(element);
      dialog = element;

      const input = element.querySelector('.auth-code');
      const verify = async () => {
        const ok = await saveKey(input.value);
        if (ok) closeDialog();
        else { input.focus(); input.select(); }
      };

      element.querySelector('.auth-verify').addEventListener('click', verify);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); verify(); }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDialog(); }
      });
      element.querySelector('.auth-cancel').addEventListener('click', () => { closeDialog(); });
      element.querySelector('.auth-backdrop').addEventListener('click', () => { closeDialog(); });
      element.querySelector('.auth-retry').addEventListener('click', () => { start(); });
      element.querySelector('.auth-keys').addEventListener('click', () => {
        window.open(options.keysPage, '_blank', 'noopener');
      });

      setTimeout(() => input.focus(), 60);
    }

    return {
      start, saveKey, signOut, hasKey, getKey, maskKey,
      isOpen, closeDialog,
      LOGIN_PAGE: options.loginPage,
      KEYS_PAGE: options.keysPage
    };
  }

  return { create };
})();


/** Yomi API sign-in. @global Yomi */
window.Yomi = window.KeyAuth.create({
  id: 'yomi',
  label: 'Yomi API',
  loginPage: 'https://console.yomiapi.com/login',
  keysPage: 'https://console.yomiapi.com/keys',
  keyPath: 'providers.yomi.apiKey',
  titleKey: 'auth.yomiTitle',
  subKey: 'auth.yomiSub',
  stepsKey: 'auth.yomiSteps',
  placeholderKey: 'auth.yomiPlaceholder',
  fieldLabelKey: 'auth.yomiKeyLabel',
  metaKey: 'auth.yomiMeta',
  keysButtonKey: 'auth.yomiKeysPage',
  retryKey: 'auth.yomiLoginAgain',
  warningKey: 'auth.yomiPasteWarning',
  signedInKey: 'auth.yomiSignedIn',
  eventName: 'go:yomi-signed-in'
});


/** SiliconFlow sign-in. @global Silicon */
window.Silicon = window.KeyAuth.create({
  id: 'siliconflow',
  label: 'SiliconFlow',
  loginPage: 'https://cloud.siliconflow.cn/login',
  keysPage: 'https://cloud.siliconflow.cn/user/ak',
  keyPath: 'providers.siliconflow.apiKey',
  titleKey: 'auth.siliconTitle',
  subKey: 'auth.siliconSub',
  stepsKey: 'auth.siliconSteps',
  placeholderKey: 'auth.siliconPlaceholder',
  fieldLabelKey: 'auth.siliconKeyLabel',
  metaKey: 'auth.siliconMeta',
  keysButtonKey: 'auth.siliconKeysPage',
  retryKey: 'auth.siliconLoginAgain',
  warningKey: 'auth.siliconPasteWarning',
  signedInKey: 'auth.siliconSignedIn',
  eventName: 'go:silicon-signed-in'
});
