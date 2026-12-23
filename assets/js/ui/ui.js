/**
 * AraSpaceZ · GO - rendering layer
 * -----------------------------------------------------------------------------
 * Every DOM update in the app lives here: the sidebar, the message list, the
 * composer, attachments, the model picker, the command palette, the GO RACE
 * grid, the compare overlay, the charts and the donation dialog.
 *
 * The module keeps no knowledge of the network - it renders state that
 * `Chat`, `Store` and `Providers` hand it.
 *
 * @module ui/ui
 * @global UI
 */
window.UI = (function () {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.prototype.slice.call(document.querySelectorAll(selector));
  const icon = (name, cls) => Icons.get(name, cls);
  const t = (key, params) => I18N.t(key, params);

  /* =====================================================================
   * Module state
   * =================================================================== */

  /** Live model lists, keyed by provider id. */
  let modelCache = {};
  /** Which tab of the model picker is open: `chat`, `image` or `video`. */
  let pickerMode = 'chat';
  /** Current sidebar search term. */
  let searchQuery = '';
  /** Highlighted row in the command palette. */
  let paletteIndex = 0;
  /** Rows currently shown in the command palette. */
  let paletteItems = [];
  /** Attachments staged for the next message. */
  let pending = [];
  /** Lanes of the last rendered race. */
  let raceLanes = null;
  /** Options of the last race render (verdict, judging, adopted). */
  let raceOpts = {};
  /** Whether the race grid is currently on screen. */
  let raceVisible = false;
  /** Which metric the race leaderboard ranks by. */
  let raceMetric = 'tps';
  /** Highlighted matches of the find-in-chat bar. */
  let findMatches = [];
  /** Index of the current find match. */
  let findIdx = 0;
  /** Speech recognition instance. */
  let recognizer = null;
  /** Text present before dictation started. */
  let voiceBase = '';
  /** Reusable audio context for the optional sound cues. */
  let audioContext = null;

  /* =====================================================================
   * Small helpers
   * =================================================================== */

  /* =====================================================================
   * Toasts
   * =================================================================== */

  /**
   * Show a transient message.
   * @param {string} message
   * @param {'info'|'error'|'warn'} [kind]
   */
  function toast(message, kind) {
    const element = document.createElement('div');
    element.className = 'toast toast-' + (kind || 'info');
    element.innerHTML = icon(kind === 'error' || kind === 'warn' ? 'alert' : 'info', 'toast-icon') + '<span></span>';
    element.querySelector('span').textContent = message;
    $('#toasts').appendChild(element);
    requestAnimationFrame(() => element.classList.add('show'));
    setTimeout(() => {
      element.classList.remove('show');
      setTimeout(() => element.remove(), 300);
    }, 3800);
  }

  /* =====================================================================
   * Sound cues (optional)
   * =================================================================== */

  /** Play a short tone when a message is sent or an answer arrives. */
  function beep(kind) {
    if (!Store.settings.sound) return;
    try {
      audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === 'suspended') audioContext.resume();

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const config = kind === 'done' ? [880, 0.10] : kind === 'send' ? [520, 0.05] : [660, 0.03];

      oscillator.type = 'sine';
      oscillator.frequency.value = config[0];
      gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.05, audioContext.currentTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + config[1]);

      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + config[1] + 0.03);
    } catch (_) { /* audio is not available in this context */ }
  }

  /* =====================================================================
   * Theme
   * =================================================================== */

  /** Apply the active theme, accent colour and text size to the document. */
  function applyTheme() {
    const theme = CONFIG.themes.find((x) => x.id === Store.settings.theme) || CONFIG.themes[0];
    const root = document.documentElement;

    root.dataset.theme = theme.id;
    root.dataset.textsize = Store.settings.textSize || 'md';

    const accent = Store.settings.accentOverride;
    root.style.setProperty('--accent-a', accent || theme.a);
    root.style.setProperty('--accent-b', theme.b);

    document.body.classList.toggle('light', !theme.dark);
    document.body.classList.toggle('no-motion', !!Store.settings.reduceMotion);

    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = theme.bg;
  }

  /** Switch to the next theme in the list. */
  function cycleTheme() {
    const list = CONFIG.themes;
    const index = list.findIndex((x) => x.id === Store.settings.theme);
    const next = list[(index + 1) % list.length];
    Store.setSetting('theme', next.id);
    Store.setSetting('accentOverride', '');
    applyTheme();
    toast(t('toast.themeChanged', { name: I18N.themeName(next.id) }));
  }

  /* =====================================================================
   * Icons in static markup
   * =================================================================== */

  /**
   * Replace every `[data-ic]` placeholder with its SVG icon.
   * @param {Element|Document} [root]
   */
  function refreshIcons(root) {
    (root || document).querySelectorAll('[data-ic]').forEach((element) => {
      if (element.dataset.icDone) return;
      element.innerHTML = icon(element.dataset.ic) + (element.innerHTML || '');
      element.dataset.icDone = '1';
    });
  }

  /* =====================================================================
   * Composer modes - chat, image and video
   * =================================================================== */

  let imageModelList = [];
  let videoModelList = [];

  /** True when the composer is in image generation mode. */
  function getImageMode() { return !!Store.settings.imageMode; }

  /**
   * Fill the image model dropdown.
   * @param {boolean} [force] - bypass the cache
   */
  async function fillImageModels(force) {
    const select = $('#image-model');
    if (!select) return [];
    if (!imageModelList.length) select.innerHTML = '<option value="">loading image models…</option>';

    try {
      imageModelList = await Providers.listImageModels(force);
    } catch (_) {
      imageModelList = CONFIG.imageModels.fallback.slice();
    }

    const current = Store.settings.imageModel;
    if (!imageModelList.some((m) => m.id === current) && imageModelList.length) {
      Store.setSetting('imageModel', imageModelList[0].id);
    }

    select.innerHTML = '';
    imageModelList.forEach((m) => {
      const option = document.createElement('option');
      option.value = m.id;
      option.textContent = m.name;
      select.appendChild(option);
    });
    select.value = Store.settings.imageModel;

    if (force) toast(t('toast.imageModelsLoaded', { n: imageModelList.length }));
    return imageModelList;
  }

  /** Switch the composer between chat and image mode. */
  function setImageMode(on) {
    on = !!on;
    if (on) setVideoMode(false);

    Store.setSetting('imageMode', on);
    document.body.classList.toggle('image-mode', on);

    const bar = $('#image-bar');
    if (bar) bar.classList.toggle('open', on);

    const button = $('#image-mode-btn');
    if (button) button.classList.toggle('on', on);

    const input = $('#composer-input');
    if (input) input.placeholder = on ? t('app.composerPlaceholderImage') : t('app.composerPlaceholder');

    const race = $('#race-btn');
    if (race) race.style.display = on ? 'none' : '';

    const send = $('#send-btn');
    setSendMode(send && send.dataset.mode === 'stop' ? 'stop' : 'send');

    if (on) fillImageModels();
    renderWebBtn();
  }

  /** Toggle image generation mode. */
  function toggleImageMode() {
    const next = !getImageMode();
    setImageMode(next);
    toast(next ? t('toast.imageModeOn') : t('toast.chatModeOn'));
    if (next) {
      const input = $('#composer-input');
      if (input) input.focus();
    }
  }

  /** True when the composer is in video generation mode. */
  function getVideoMode() { return !!Store.settings.videoMode; }

  /**
   * Fill the video model dropdown.
   * @param {boolean} [force] - bypass the cache
   */
  async function fillVideoModels(force) {
    const select = $('#video-model');
    if (!select) return [];
    if (!videoModelList.length) select.innerHTML = '<option value="">loading video models…</option>';

    try {
      videoModelList = await Providers.listVideoModels(force);
    } catch (_) {
      videoModelList = CONFIG.videoModels.fallback.slice();
    }

    const current = Store.settings.videoModel;
    if (!videoModelList.some((m) => m.id === current) && videoModelList.length) {
      Store.setSetting('videoModel', videoModelList[0].id);
    }

    select.innerHTML = '';
    videoModelList.forEach((m) => {
      const option = document.createElement('option');
      option.value = m.id;
      option.textContent = m.name;
      select.appendChild(option);
    });
    select.value = Store.settings.videoModel;

    if (force) toast(t('toast.videoModelsLoaded', { n: videoModelList.length }));
    return videoModelList;
  }

  /** Switch the composer between chat and video mode. */
  function setVideoMode(on) {
    on = !!on;
    if (on) setImageMode(false);

    Store.setSetting('videoMode', on);
    document.body.classList.toggle('video-mode', on);

    const bar = $('#video-bar');
    if (bar) bar.classList.toggle('open', on);

    const button = $('#video-mode-btn');
    if (button) button.classList.toggle('on', on);

    const input = $('#composer-input');
    if (input) input.placeholder = on ? t('app.composerPlaceholderVideo') : t('app.composerPlaceholder');

    const race = $('#race-btn');
    if (race) race.style.display = on ? 'none' : '';

    const imageButton = $('#image-mode-btn');
    if (imageButton) imageButton.style.display = on ? 'none' : '';

    const send = $('#send-btn');
    setSendMode(send && send.dataset.mode === 'stop' ? 'stop' : 'send');

    if (on) fillVideoModels();
    renderWebBtn();
  }

  /** Toggle video generation mode. */
  function toggleVideoMode() {
    const next = !getVideoMode();
    setVideoMode(next);
    toast(next ? t('toast.videoModeOn') : t('toast.chatModeOn'));
    if (next) {
      const input = $('#composer-input');
      if (input) input.focus();
    }
  }

  /** Reflect the web-search setting on the globe button. */
  function renderWebBtn() {
    const button = $('#web-btn');
    if (button) button.classList.toggle('on', Store.settings.webSearch !== false);
  }

  /** Turn the model's web-search access on or off. */
  function toggleWebSearch() {
    const next = Store.settings.webSearch === false;
    Store.setSetting('webSearch', next);
    renderWebBtn();
    toast(next ? t('toast.webSearchOn') : t('toast.webSearchOff'));
  }

  /* =====================================================================
   * Model naming
   * =================================================================== */

  /** A friendly name for a model id. */
  function friendlyModel(id, providerId) {
    if (!id) return t('common.selectModel');
    const pid = providerId || Store.settings.activeProvider;
    const hit = (modelCache[pid] || CONFIG.modelCatalog[pid] || []).find((m) => m.id === id);
    return hit ? hit.name : id;
  }

  /* =====================================================================
   * Attachments
   * =================================================================== */

  /** Replace the staged attachment list. */
  function setPending(list) { pending = list || []; renderPending(); }

  /** The staged attachment list. */
  function getPending() { return pending; }

  /** Drop every staged attachment. */
  function clearPending() { pending = []; renderPending(); }

  /** Draw the attachment chips above the composer. */
  function renderPending() {
    const wrap = $('#attach-row');
    if (!wrap) return;

    wrap.innerHTML = '';
    wrap.classList.toggle('has-items', pending.length > 0);

    pending.forEach((attachment, index) => {
      const chip = document.createElement('div');
      chip.className = 'attach-chip' + (attachment.kind === 'image' ? ' is-img' : '');

      if (attachment.kind === 'image') {
        const image = document.createElement('img');
        image.src = attachment.dataUrl;
        image.alt = attachment.name;
        chip.appendChild(image);
      } else {
        chip.insertAdjacentHTML('beforeend', icon('file', 'attach-file-icon'));
      }

      const meta = document.createElement('span');
      meta.className = 'attach-meta';

      const name = document.createElement('span');
      name.className = 'attach-name';
      name.textContent = attachment.name;

      const size = document.createElement('span');
      size.className = 'attach-size';
      size.textContent = Util.fmtSize(attachment.size || (attachment.dataUrl ? attachment.dataUrl.length * 0.75 : 0));

      meta.append(name, size);
      chip.appendChild(meta);

      const remove = document.createElement('button');
      remove.className = 'attach-x';
      remove.innerHTML = icon('x');
      remove.title = t('common.removeAttachment');
      remove.addEventListener('click', () => {
        pending.splice(index, 1);
        renderPending();
      });

      chip.appendChild(remove);
      wrap.appendChild(chip);
    });

    renderDraftTokens();
  }

  /** Show an estimate of how many tokens the staged message will use. */
  function renderDraftTokens() {
    const element = $('#draft-tokens');
    if (!element) return;

    const input = $('#composer-input');
    const text = (input && input.value) || '';
    let tokens = text.trim() ? Math.max(1, Math.round(text.trim().length / 4)) : 0;

    pending.forEach((attachment) => {
      tokens += attachment.kind === 'image' ? 2000 : Math.round((attachment.text || '').length / 4);
    });

    if (!tokens) {
      element.innerHTML = '';
      element.classList.remove('on');
      return;
    }

    element.classList.add('on');
    element.innerHTML = icon('hash', 'dt-i') + '<span>' + Util.shortNum(tokens) + ' ' + t('unit.tokens') + '</span>';
    element.title = t('attach.tokenEstimate', { n: tokens.toLocaleString() });
  }

  /**
   * Read an image file and downscale it before it is uploaded.
   * @param {File} file
   * @param {Object} cfg - the attachment limits
   * @returns {Promise<string>} a data URL
   */
  function readImage(file, cfg) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();

      image.onload = () => {
        try {
          let width = image.naturalWidth;
          let height = image.naturalHeight;
          const max = cfg.imageMaxDim || 1280;

          if (width > max || height > max) {
            const scale = Math.min(max / width, max / height);
            width = Math.max(1, Math.round(width * scale));
            height = Math.max(1, Math.round(height * scale));
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext('2d');
          context.fillStyle = '#0d0d14';
          context.fillRect(0, 0, width, height);
          context.drawImage(image, 0, 0, width, height);

          resolve(canvas.toDataURL('image/jpeg', cfg.imageQuality || 0.85));
        } catch (error) {
          reject(error);
        } finally {
          URL.revokeObjectURL(url);
        }
      };

      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error(t('attach.readImageFailed')));
      };

      image.src = url;
    });
  }

  /**
   * Stage files for the next message.
   * @param {FileList|File[]} fileList
   */
  async function addFiles(fileList) {
    const cfg = CONFIG.attachments;
    const files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;

    let added = 0;

    for (const file of files) {
      if (pending.length >= cfg.maxCount) {
        toast(t('attach.maxReached', { n: cfg.maxCount }), 'warn');
        break;
      }

      try {
        if ((file.type || '').startsWith('image/')) {
          if (file.size > cfg.maxImageMB * 1024 * 1024) {
            toast(t('attach.tooLarge', { name: file.name, n: cfg.maxImageMB }), 'warn');
            continue;
          }
          const dataUrl = await readImage(file, cfg);
          pending.push({ kind: 'image', name: file.name, size: file.size, dataUrl });
        } else {
          const ext = (file.name.split('.').pop() || '').toLowerCase();
          if (!cfg.textExts.includes(ext)) {
            toast(t('attach.unsupportedType', { ext }), 'warn');
            continue;
          }
          if (file.size > cfg.maxTextKB * 1024) {
            toast(t('attach.textTooLarge', { name: file.name, n: cfg.maxTextKB }), 'warn');
            continue;
          }
          const text = (await file.text()).slice(0, cfg.maxTextKB * 1024);
          pending.push({ kind: 'file', name: file.name, size: file.size, text });
        }
        added++;
      } catch (_) {
        toast(t('attach.failed', { name: file.name }), 'error');
      }
    }

    if (added) {
      renderPending();
      toast(t(added === 1 ? 'attach.ready.one' : 'attach.ready.other', { n: added }), 'info');
    }
  }

  /* =====================================================================
   * Sidebar
   * =================================================================== */

  /** Bucket a timestamp into a date group. */
  function groupLabel(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const days = Math.floor((startOf(now) - startOf(date)) / 86400000);

    if (days <= 0) return t('sidebar.group.today');
    if (days === 1) return t('sidebar.group.yesterday');
    if (days < 7) return t('sidebar.group.week');
    if (days < 30) return t('sidebar.group.month');
    return t('sidebar.group.older');
  }

  /** Draw the conversation list. */
  function renderSidebar() {
    const list = $('#chat-list');
    const chats = Store.chats.slice().sort((a, b) => b.updatedAt - a.updatedAt);
    const query = searchQuery.toLowerCase();

    const filtered = query
      ? chats.filter((c) =>
          c.title.toLowerCase().includes(query) ||
          c.messages.some((m) => (m.content || '').toLowerCase().includes(query))
        )
      : chats;

    list.innerHTML = '';
    if (!filtered.length) {
      list.innerHTML =
        '<div class="sidebar-empty">' + (query ? t('sidebar.emptySearch') : t('sidebar.empty')) + '</div>';
    }

    /* --- build the groups --- */
    const groups = [];
    const pinned = filtered.filter((c) => c.pinned);
    if (pinned.length) groups.push({ label: t('sidebar.group.pinned'), items: pinned, pinned: true });

    for (const chat of filtered) {
      if (chat.pinned) continue;
      const label = groupLabel(chat.updatedAt);
      let group = groups.find((x) => x.label === label);
      if (!group) { group = { label, items: [] }; groups.push(group); }
      group.items.push(chat);
    }

    /* --- draw them --- */
    for (const group of groups) {
      const heading = document.createElement('div');
      heading.className = 'group-label' + (group.pinned ? ' pinned' : '');
      heading.textContent = group.label;
      list.appendChild(heading);

      for (const chat of group.items) {
        const item = document.createElement('button');
        item.className = 'chat-item' + (chat.id === Chat.getActiveId() ? ' active' : '');
        item.dataset.id = chat.id;
        item.innerHTML =
          '<span class="chat-item-title"></span>' +
          '<span class="chat-item-meta"></span>' +
          '<span class="chat-item-pin' + (chat.pinned ? ' on' : '') + '" title="' +
            (chat.pinned ? t('sidebar.unpinChat') : t('sidebar.pinChat')) + '" role="button">' + icon('star') + '</span>' +
          '<span class="chat-item-del" title="' + t('sidebar.deleteChat') + '" role="button">' + icon('trash') + '</span>';

        item.querySelector('.chat-item-title').textContent = chat.title;

        const stats = Chat.chatStats(chat.id);
        item.querySelector('.chat-item-meta').textContent = t('sidebar.chatMeta', {
          n: chat.messages.length,
          tokens: stats && stats.tokens ? Util.shortNum(stats.tokens) : '0'
        });

        item.addEventListener('click', (event) => {
          if (event.target.closest('.chat-item-del') || event.target.closest('.chat-item-pin')) return;
          openChat(chat.id);
        });

        item.querySelector('.chat-item-pin').addEventListener('click', (event) => {
          event.stopPropagation();
          const on = Chat.togglePin(chat.id);
          renderSidebar();
          toast(on ? t('toast.pinned', { title: chat.title }) : t('toast.unpinned', { title: chat.title }));
        });

        item.querySelector('.chat-item-del').addEventListener('click', (event) => {
          event.stopPropagation();
          if (!confirm(t('sidebar.deleteConfirm', { title: chat.title }))) return;
          const wasActive = chat.id === Chat.getActiveId();
          Store.deleteChat(chat.id);
          if (wasActive) Chat.setActive(null);
          renderSidebar();
          if (wasActive) renderMessages();
          toast(t('toast.chatDeleted'));
        });

        list.appendChild(item);
      }
    }

    renderStatus();
    renderSideUsage();
  }

  /** Draw the connection status pill in the sidebar footer. */
  function renderStatus() {
    const element = $('#provider-status');
    if (!element) return;

    const provider = Providers.providerConfig(Store.settings.activeProvider);
    const ok = Providers.ready(provider.id);

    element.innerHTML =
      '<span class="status-dot ' + (ok ? 'on' : 'off') + '"></span>' +
      '<span class="status-name">' + MD.esc(provider.name) + '</span>' +
      '<span class="status-hint">' + (ok ? t('sidebar.status.ready') : t('sidebar.status.setup')) + '</span>';

    element.title = ok
      ? t('sidebar.status.connected', { name: provider.name })
      : t('sidebar.status.connect', { name: provider.name.toLowerCase() });
    element.onclick = () => Settings.open(ok ? 'models' : 'providers');
  }

  /** Draw the token counter in the sidebar footer. */
  function renderSideUsage() {
    const element = $('#side-usage');
    if (!element) return;

    const stats = Chat.globalStats();
    element.innerHTML =
      icon('bars', 'side-usage-i') +
      '<span class="side-usage-t">' + Util.shortNum(stats.tokens) + '</span>' +
      '<span class="side-usage-l">' + t(stats.chats === 1 ? 'sidebar.usageLabel.one' : 'sidebar.usageLabel.other', { n: stats.chats }) + '</span>' +
      (stats.cost != null ? '<span class="side-usage-c">' + Util.fmtCost(stats.cost) + '</span>' : '');

    element.onclick = () => Settings.open('usage');
    element.title = t('sidebar.usageTitle');
  }

  /** Open a conversation. */
  function openChat(id) {
    if (Chat.isBusy()) { toast(t('toast.busyStopFirst'), 'warn'); return; }

    const input = $('#composer-input');
    if (input) Store.setDraft(Chat.getActiveId(), input.value.trim());

    Chat.setActive(id);
    clearRaceGrid();
    renderSidebar();
    renderMessages();
    renderModelChip();
    renderHud();
    closeMobileSidebar();

    if (input) {
      input.value = Store.getDraft(id) || '';
      autoGrow(input);
    }
  }

  /** Move to the previous or next conversation in sidebar order. */
  function switchChatRelative(direction) {
    const list = Store.chats.slice().sort((a, b) => b.updatedAt - a.updatedAt);
    if (!list.length) return;
    const index = list.findIndex((c) => c.id === Chat.getActiveId());
    const next = index < 0 ? 0 : (index + direction + list.length) % list.length;
    openChat(list[next].id);
  }

  /** Open a conversation and flash one of its messages. */
  function jumpToMessage(chatId, timestamp) {
    const chat = Store.getChat(chatId);
    if (!chat) return;
    const index = chat.messages.findIndex((m) => m.ts === timestamp);
    openChat(chatId);

    requestAnimationFrame(() => {
      const wrap = $('#messages');
      const element = wrap && wrap.children[index];
      if (element && element.scrollIntoView) {
        element.scrollIntoView({ block: 'center' });
        element.classList.add('flash');
        setTimeout(() => element.classList.remove('flash'), 1600);
      }
    });
  }

  /* =====================================================================
   * HUD
   * =================================================================== */

  /** Draw the live token counter in the header. */
  function renderHud() {
    const text = $('#hud-text');
    const chip = $('#hud-chip');
    if (!text || !chip) return;

    const chat = Chat.active();
    const chatStats = chat ? Chat.chatStats(chat.id) : null;
    const globalStats = Chat.globalStats();

    const live = $('#messages .msg-assistant.streaming .msg-content');
    const liveExtra = live ? Math.round((live.textContent || '').length / 4) : 0;
    const chatTokens = (chatStats ? chatStats.tokens : 0) + liveExtra;

    text.textContent = Util.shortNum(chatTokens);
    chip.classList.toggle('live', !!live);
    chip.classList.toggle('off', !Store.settings.hud);
    chip.style.display = Store.settings.hud ? '' : 'none';

    const bits = [];
    bits.push(t('hud.thisChat', { n: (chatStats && chatStats.estimated ? '~' : '') + chatTokens.toLocaleString() }));

    if (chatStats) {
      bits.push(t('hud.tokenSplit', {
        prompt: chatStats.prompt.toLocaleString(),
        completion: chatStats.completion.toLocaleString()
      }));
      bits.push(t('hud.answers', {
        n: chatStats.responses,
        seconds: chatStats.seconds,
        words: chatStats.words.toLocaleString()
      }));
      if (chatStats.cost != null) bits.push(t('hud.estimatedCost', { cost: Util.fmtCost(chatStats.cost) }));
      if (chatStats.races) bits.push(t('hud.races', { n: chatStats.races }));
    }

    bits.push('');
    bits.push(t('hud.allChats', {
      tokens: globalStats.tokens.toLocaleString(),
      chats: globalStats.chats,
      messages: globalStats.messages
    }));
    bits.push(t('hud.allChatsSplit', {
      prompt: globalStats.prompt.toLocaleString(),
      completion: globalStats.completion.toLocaleString(),
      seconds: globalStats.seconds.toLocaleString()
    }));
    if (globalStats.cost != null) bits.push(t('hud.estimatedSpend', { cost: Util.fmtCost(globalStats.cost) }));
    bits.push(t('hud.openDashboard'));

    chip.title = bits.join('\n');
  }

  /* =====================================================================
   * Model chip and picker
   * =================================================================== */

  /** Draw the model chip in the header. */
  function renderModelChip() {
    const chip = $('#model-chip');
    if (!chip) return;

    const model = Providers.activeModel();
    $('#model-chip-model').textContent = friendlyModel(model);
    chip.classList.toggle('warn', !Providers.ready(Store.settings.activeProvider) || !model);
    $('#race-btn').classList.toggle('active', Store.settings.race.enabled);

    const chat = Chat.active();
    $('#chat-title').textContent = chat ? chat.title : '';

    renderHud();
  }

  /** Open the model picker. */
  function openModelPicker() {
    const pop = $('#model-picker');
    pop.innerHTML = '';

    /* --- tabs --- */
    const tabs = document.createElement('div');
    tabs.className = 'picker-tabs';

    Object.values(CONFIG.providers).forEach((provider) => {
      const button = document.createElement('button');
      button.className = 'picker-tab' + (pickerMode !== 'image' && Store.settings.activeProvider === provider.id ? ' active' : '');
      button.innerHTML = icon('layers') + '<span>' + provider.shortName + '</span>';
      button.addEventListener('click', () => {
        pickerMode = 'chat';
        Store.setSetting('activeProvider', provider.id);
        renderModelChip();
        renderStatus();
        openModelPicker();
      });
      tabs.appendChild(button);
    });

    const imageTab = document.createElement('button');
    imageTab.className = 'picker-tab' + (pickerMode === 'image' ? ' active' : '');
    imageTab.innerHTML = icon('image') + '<span>' + t('app.imageMode') + '</span>';
    imageTab.title = t('picker.imageModels');
    imageTab.addEventListener('click', () => { pickerMode = 'image'; openModelPicker(); });
    tabs.appendChild(imageTab);

    const videoTab = document.createElement('button');
    videoTab.className = 'picker-tab' + (pickerMode === 'video' ? ' active' : '');
    videoTab.innerHTML = icon('play') + '<span>' + t('app.videoMode') + '</span>';
    videoTab.title = t('picker.videoModels');
    videoTab.addEventListener('click', () => { pickerMode = 'video'; openModelPicker(); });
    tabs.appendChild(videoTab);

    pop.appendChild(tabs);

    /* --- search + refresh --- */
    const head = document.createElement('div');
    head.className = 'picker-head';

    const search = document.createElement('input');
    search.type = 'text';
    search.className = 'picker-search';
    search.placeholder = t('picker.search');
    search.autocomplete = 'off';

    const refresh = document.createElement('button');
    refresh.className = 'picker-refresh';
    refresh.innerHTML = icon('refresh');
    refresh.title = t('picker.refresh');

    head.append(search, refresh);
    pop.appendChild(head);

    const listElement = document.createElement('div');
    listElement.className = 'picker-list';
    pop.appendChild(listElement);

    const providerId = Store.settings.activeProvider;
    const isImage = pickerMode === 'image';
    const isVideo = pickerMode === 'video';

    /** Draw the list of models. */
    function draw(models) {
      const query = search.value.toLowerCase();
      listElement.innerHTML = '';

      const selectedId = isImage
        ? Store.settings.imageModel
        : isVideo
          ? Store.settings.videoModel
          : Providers.activeModel(providerId);

      const shown = models.filter((m) => (m.id + ' ' + (m.name || '')).toLowerCase().includes(query));

      if (!shown.length) {
        listElement.innerHTML = '<div class="picker-empty">' + (
          isImage ? t('picker.emptyImage')
            : isVideo ? t('picker.emptyVideo')
              : providerId === 'local' ? t('picker.emptyLocal')
                : t('picker.empty')
        ) + '</div>';
        return;
      }

      for (const m of shown.slice(0, 300)) {
        const row = document.createElement('button');
        row.className = 'picker-row' + (m.id === selectedId ? ' selected' : '');
        row.innerHTML =
          '<span class="picker-row-name"></span><span class="picker-row-id"></span>' +
          (m.id === selectedId ? icon('check', 'picker-check') : '');

        row.querySelector('.picker-row-name').textContent = m.name || m.id;
        row.querySelector('.picker-row-id').textContent = m.id;

        row.addEventListener('click', () => {
          if (isImage) {
            Store.setSetting('imageModel', m.id);
            closeModelPicker();
            fillImageModels();
            if (!getImageMode()) setImageMode(true);
            toast(t('toast.imageModelSet', { name: m.name || m.id }));
            return;
          }
          if (isVideo) {
            Store.setSetting('videoModel', m.id);
            closeModelPicker();
            fillVideoModels();
            if (!getVideoMode()) setVideoMode(true);
            toast(t('toast.videoModelSet', { name: m.name || m.id }));
            return;
          }
          Store.setSetting('models.' + providerId, m.id);
          const chat = Chat.active();
          if (chat && chat.messages.length === 0) chat.model = m.id;
          closeModelPicker();
          renderModelChip();
          renderMessages();
        });

        listElement.appendChild(row);
      }
    }

    let models = isImage
      ? (imageModelList.length ? imageModelList : CONFIG.imageModels.fallback.slice())
      : isVideo
        ? (videoModelList.length ? videoModelList : CONFIG.videoModels.fallback.slice())
        : (modelCache[providerId] || CONFIG.modelCatalog[providerId] || []);

    draw(models);
    search.focus();
    search.addEventListener('input', () => draw(models));

    if (isImage) {
      fillImageModels().then((list) => { if (list && list.length) { models = list; draw(models); } });
    }
    if (isVideo) {
      fillVideoModels().then((list) => { if (list && list.length) { models = list; draw(models); } });
    }

    /* Providers without a static catalog (Yomi, SiliconFlow) get their model
       list fetched automatically, so the picker is useful right after sign-in. */
    if (!isImage && !isVideo && !models.length && Providers.ready(providerId) && !(CONFIG.modelCatalog[providerId] || []).length) {
      Providers.listModels(providerId).then((list) => {
        modelCache[providerId] = list;
        models = list;
        draw(list);
        toast(t('toast.modelsLoaded', { n: list.length }));
      }).catch((error) => { toast(error.message, 'error'); });
    }

    refresh.addEventListener('click', async () => {
      refresh.disabled = true;
      try {
        if (isImage) {
          const list = await Providers.listImageModels(true);
          imageModelList = list;
          models = list;
          draw(list);
          toast(t('toast.imageModelsLoaded', { n: list.length }));
          return;
        }
        if (isVideo) {
          const list = await Providers.listVideoModels(true);
          videoModelList = list;
          models = list;
          draw(list);
          toast(t('toast.videoModelsLoaded', { n: list.length }));
          return;
        }
        const list = await Providers.listModels(providerId);
        modelCache[providerId] = list;
        models = list;
        draw(list);
        toast(t('toast.modelsLoaded', { n: list.length }));
      } catch (error) {
        toast(error.message, 'error');

        /* A local server that cannot be reached is common - offer a manual entry. */
        if (!isImage && !isVideo && !models.length && providerId === 'local') {
          const guess = prompt(t('picker.localPrompt'));
          if (guess && guess.trim()) {
            const manual = [{ id: guess.trim(), name: guess.trim() }];
            modelCache[providerId] = manual;
            models = manual;
            draw(manual);
          }
        }
      } finally {
        refresh.disabled = false;
      }
    });

    pop.classList.add('open');
    setTimeout(() => {
      const close = (event) => {
        if (!pop.contains(event.target) && !event.target.closest('#model-chip')) {
          closeModelPicker();
          document.removeEventListener('mousedown', close);
        }
      };
      document.addEventListener('mousedown', close);
    }, 0);
  }

  /** Close the model picker. */
  function closeModelPicker() {
    $('#model-picker').classList.remove('open');
    pickerMode = 'chat';
  }

  /* =====================================================================
   * Chat menu
   * =================================================================== */

  /** Open the "…" menu in the header. */
  function toggleChatMenu(force) {
    const menu = $('#chat-menu');
    const chat = Chat.active();
    if (!chat) { toast(t('toast.noChatOpen')); return; }
    if (force === false || menu.classList.contains('open')) { menu.classList.remove('open'); return; }

    menu.innerHTML = '';

    /* --- quick stats --- */
    const stats = Chat.chatStats(chat.id);
    const statsElement = document.createElement('div');
    statsElement.className = 'menu-stats';
    statsElement.innerHTML =
      '<div class="menu-stat"><span class="ms-v">' +
        (stats.tokens ? (stats.estimated ? '~' : '') + Util.shortNum(stats.tokens) : '0') +
      '</span><span class="ms-l">' + t('common.tokens') + '</span></div>' +
      '<div class="menu-stat"><span class="ms-v">' + stats.messages + '</span><span class="ms-l">' + t('common.messages') + '</span></div>' +
      '<div class="menu-stat"><span class="ms-v">' + (stats.seconds || 0) + 's</span><span class="ms-l">' + t('common.generation') + '</span></div>' +
      '<div class="menu-stat"><span class="ms-v">' + (Util.fmtCost(stats.cost) || '·') + '</span><span class="ms-l">' + t('common.cost') + '</span></div>';
    menu.appendChild(statsElement);

    const detail = document.createElement('div');
    detail.className = 'menu-detail';
    detail.textContent =
      t('menu.detail', {
        prompt: stats.prompt.toLocaleString(),
        completion: stats.completion.toLocaleString(),
        words: stats.words.toLocaleString(),
        answers: stats.responses
      }) + (stats.races ? t('menu.detailRaces', { n: stats.races }) : '');
    menu.appendChild(detail);

    /* --- rename field --- */
    const renameRow = document.createElement('div');
    renameRow.className = 'menu-row';
    const input = document.createElement('input');
    input.className = 'menu-rename';
    input.type = 'text';
    input.maxLength = 80;
    input.value = chat.title;
    input.setAttribute('aria-label', t('menu.rename'));
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        Chat.renameChat(chat.id, input.value);
        menu.classList.remove('open');
        renderSidebar();
        renderModelChip();
        toast(t('toast.chatRenamed'));
      }
      if (event.key === 'Escape') menu.classList.remove('open');
    });
    renameRow.appendChild(input);
    menu.appendChild(renameRow);

    const lastAssistant = [...chat.messages].reverse().findIndex((m) => m.role === 'assistant');
    const lastIndex = lastAssistant >= 0 ? chat.messages.length - 1 - lastAssistant : -1;

    /* --- menu items --- */
    const items = [
      ['pencil', t('menu.rename'), () => { input.focus(); input.select(); }],
      ['star', chat.pinned ? t('menu.unpin') : t('menu.pin'), () => {
        menu.classList.remove('open');
        const on = Chat.togglePin(chat.id);
        renderSidebar();
        toast(on ? t('toast.pinned', { title: chat.title }) : t('toast.unpinned', { title: chat.title }));
      }],
      ['search', t('menu.find'), () => { menu.classList.remove('open'); openFind(); }],
      ['download', t('menu.exportMd'), () => { menu.classList.remove('open'); exportChatMd(chat); }],
      ['file', t('menu.exportHtml'), () => { menu.classList.remove('open'); exportChatHtml(chat); }],
      ['database', t('menu.exportJson'), () => { menu.classList.remove('open'); exportChatJson(chat); }],
      ['volume', t('menu.read'), () => {
        menu.classList.remove('open');
        if (lastIndex < 0) { toast(t('toast.nothingToReadYet'), 'warn'); return; }
        readAloud((chat.messages[lastIndex].content || '').replace(/```[\s\S]*?```/g, ' code block omitted '));
      }, lastIndex < 0],
      ['x', t('menu.clear'), () => {
        menu.classList.remove('open');
        if (!confirm(t('confirm.clearMessages', { title: chat.title }))) return;
        Chat.clearMessages();
        clearRaceGrid();
        renderSidebar(); renderMessages(); renderModelChip();
        toast(t('toast.chatCleared'));
      }],
      ['trash', t('menu.delete'), () => {
        menu.classList.remove('open');
        if (!confirm(t('confirm.deleteChat', { title: chat.title }))) return;
        Store.deleteChat(chat.id);
        Chat.setActive(null);
        clearRaceGrid();
        renderSidebar(); renderMessages(); renderModelChip();
        toast(t('toast.chatDeleted'));
      }, true]
    ];

    for (const [iconName, label, run, disabled] of items) {
      const button = document.createElement('button');
      button.className = 'menu-item' + (disabled ? ' is-disabled' : '');
      button.innerHTML = icon(iconName, 'menu-icon');
      const span = document.createElement('span');
      span.textContent = label;
      button.appendChild(span);
      button.addEventListener('click', () => { if (!disabled) run(); });
      menu.appendChild(button);
    }

    menu.classList.add('open');
    setTimeout(() => {
      const close = (event) => {
        if (!menu.contains(event.target) && !event.target.closest('#chat-menu-btn')) {
          menu.classList.remove('open');
          document.removeEventListener('mousedown', close);
        }
      };
      document.addEventListener('mousedown', close);
    }, 0);
  }

  /* =====================================================================
   * Export
   * =================================================================== */

  /** Export a conversation as Markdown. */
  function exportChatMd(chat) {
    const lines = [
      '# ' + chat.title,
      '',
      '_' + t('app.exportedFrom') + ' · ' + new Date().toLocaleString() + '_',
      ''
    ];

    for (const m of chat.messages) {
      if (m.role === 'user') {
        lines.push('## ' + t('common.you'), '', m.content || '', '');
        for (const a of m.attachments || []) {
          lines.push('> ' + (a.kind === 'image' ? t('msg.exportAttachedImage', { name: a.name }) : t('msg.exportAttachedFile', { name: a.name })), '');
        }
      } else if (m.role === 'assistant') {
        const kind = m.kind === 'image' ? ' · image' : m.consensus ? ' · consensus' : m.race ? ' · race pick' : '';
        lines.push('## GO · ' + (m.model || '') + kind, '');

        if (m.kind === 'image') {
          lines.push(
            m.error
              ? '_' + t('msg.exportError', { error: m.error }) + '_'
              : '_' + t('msg.exportImageNote') + '_' +
                (m.images && m.images.length ? t('msg.exportImageFilesNote', { n: m.images.length }) : ''),
            ''
          );
        } else {
          lines.push(m.error ? '_' + t('msg.exportError', { error: m.error }) + '_' : m.content, '');
        }

        if (m.annotations && m.annotations.length) {
          lines.push(t('msg.exportSources', { links: m.annotations.map((a) => a.url).join(' · ') }), '');
        }

        const meta = [];
        if (m.usage) {
          meta.push(t('msg.exportTokens', {
            total: m.usage.total,
            est: m.usage.estimated ? t('msg.exportEstimated') : '',
            prompt: m.usage.prompt,
            completion: m.usage.completion
          }));
        }
        if (m.ms) meta.push(t('msg.exportTime', { n: (m.ms / 1000).toFixed(1) }));
        if (m.tps) meta.push(t('msg.exportTps', { n: m.tps }));
        if (m.cost != null) meta.push(t('msg.exportCost', { cost: Util.fmtCost(m.cost) }));
        if (m.rating === 1) meta.push(t('msg.exportRatedHelpful'));
        if (m.rating === -1) meta.push(t('msg.exportRatedNotHelpful'));
        if (meta.length) lines.push('_' + meta.join(' · ') + '_', '');
      }
    }

    Util.download(lines.join('\n'), Util.slug(chat.title) + '.md', 'text/markdown');
    toast(t('toast.chatExportedMd'));
  }

  /** Export a conversation as JSON. */
  function exportChatJson(chat) {
    Util.download(JSON.stringify(chat, null, 2), Util.slug(chat.title) + '.json', 'application/json');
    toast(t('toast.chatExportedJson'));
  }

  /**
   * Export a conversation as one self-contained HTML page.
   * The result opens offline and needs no dependencies.
   */
  function exportChatHtml(chat) {
    const esc = MD.esc;
    const rows = [];

    for (const m of chat.messages) {
      if (m.role === 'user') {
        const attachments = (m.attachments || []).map((a) =>
          a.kind === 'image'
            ? '<img class="att" src="' + a.dataUrl + '" alt="' + esc(a.name) + '">'
            : '<span class="att-file">' + esc(a.name) + '</span>'
        ).join('');

        rows.push(
          '<section class="m user"><div class="who">' + t('common.you') + ' · ' +
          new Date(m.ts || Date.now()).toLocaleString() + '</div>' +
          (m.content ? '<div class="body plain">' + esc(m.content).replace(/\n/g, '<br>') + '</div>' : '') +
          (attachments ? '<div class="atts">' + attachments + '</div>' : '') +
          '</section>'
        );
      } else if (m.role === 'assistant') {
        const body = m.kind === 'image'
          ? ((m.images || []).map((im) => '<img class="att" src="' + im.url + '" alt="generated image">').join('') || '<em>' + t('msg.noImageReturned') + '</em>')
          : MD.render(m.content || m.error || '');

        rows.push(
          '<section class="m"><div class="who">GO · ' + esc(m.model || '') + ' · ' +
          new Date(m.ts || Date.now()).toLocaleString() + '</div>' +
          '<div class="body md">' + body + '</div></section>'
        );
      }
    }

    const html =
      '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + esc(chat.title) + ' · GO by AraSpaceZ</title>\n<style>\n' +
      'body{margin:0;background:#0b0b10;color:#e8e8f0;font:15px/1.7 Inter,system-ui,"Segoe UI",sans-serif}' +
      'main{max-width:780px;margin:0 auto;padding:48px 20px 90px}' +
      'h1{font-size:26px;margin:0 0 4px}p.sub{color:#8b8b9a;margin:0 0 34px;font-size:13px}' +
      '.m{margin:0 0 22px;padding:16px 18px;border:1px solid #23232e;border-radius:12px;background:#101018}' +
      '.m.user{background:#141425;border-color:#2c2c44}' +
      '.who{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#8b8b9a;margin-bottom:8px}' +
      '.body.plain{white-space:normal}' +
      '.md pre{background:#0a0a10;border:1px solid #23232e;border-radius:8px;padding:12px;overflow-x:auto}' +
      '.md code{font-family:ui-monospace,Consolas,monospace;font-size:13px}' +
      '.md table{border-collapse:collapse}.md th,.md td{border:1px solid #2c2c3a;padding:6px 10px}' +
      '.md a{color:#7dd3fc}.atts{margin-top:10px;display:flex;gap:10px;flex-wrap:wrap}' +
      '.att{max-width:260px;border-radius:8px;border:1px solid #23232e}' +
      '.att-file{font-size:12px;color:#8b8b9a;border:1px dashed #3a3a4a;padding:4px 8px;border-radius:6px}' +
      'footer{margin-top:40px;color:#5d5d6b;font-size:12px}' +
      '</style>\n</head>\n<body>\n<main>\n<h1>' + esc(chat.title) + '</h1>\n' +
      '<p class="sub">' + t('app.exportedFrom') + ' · ' + new Date().toLocaleString() + '</p>\n' +
      rows.join('\n') + '\n<footer>' + t('app.footer') + '</footer>\n</main>\n</body>\n</html>';

    Util.download(html, Util.slug(chat.title) + '.html', 'text/html');
    toast(t('toast.chatExportedHtml'));
  }

  /** Export a race as Markdown. */
  function exportRace(lanes, verdict) {
    const lines = [t('race.export.title'), '', t('race.export.run', { date: new Date().toLocaleString() }), ''];

    (lanes || []).forEach((lane, index) => {
      lines.push('## ' + (index + 1) + '. ' + lane.model, '');
      if (lane.error) lines.push('_' + t('msg.exportError', { error: lane.error }) + '_', '');
      else lines.push(lane.content, '');

      const meta = [];
      if (lane.ms != null) meta.push((lane.ms / 1000).toFixed(1) + 's');
      if (lane.ttft != null) meta.push('ttft ' + (lane.ttft / 1000).toFixed(1) + 's');
      if (lane.tps) meta.push(t('msg.exportTps', { n: lane.tps }));
      if (lane.usage) meta.push(lane.usage.total + ' ' + t('common.tokens') + (lane.usage.estimated ? ' est.' : ''));
      if (lane.stats) meta.push(lane.stats.words + ' ' + t('common.words'));
      if (lane.cost != null) meta.push('est. ' + Util.fmtCost(lane.cost));
      if (meta.length) lines.push('_' + meta.join(' · ') + '_', '');
    });

    if (verdict && !verdict.error) {
      lines.push(t('race.export.verdict'), '', '**' + (lanes[verdict.winnerIndex] ? lanes[verdict.winnerIndex].model : '') + '** · ' + (verdict.reason || ''), '');

      if (verdict.scores) {
        lines.push(
          '| candidate | accuracy | completeness | clarity | instructions | total |',
          '| --- | --- | --- | --- | --- | --- |'
        );
        Object.keys(verdict.scores).forEach((n) => {
          const score = verdict.scores[n];
          const index = verdict.order ? verdict.order[+n - 1] : null;
          const name = index != null && lanes[index] ? lanes[index].model : t('race.export.candidate', { n });
          const total = score.accuracy + score.completeness + score.clarity + score.instructions;
          lines.push(
            '| ' + name + ' | ' + score.accuracy + ' | ' + score.completeness + ' | ' +
            score.clarity + ' | ' + score.instructions + ' | **' + total + '/40** |'
          );
        });
        lines.push('');
      }
    }

    Util.download(lines.join('\n'), 'go-race-' + Date.now() + '.md', 'text/markdown');
    toast(t('toast.raceExported'));
  }

  /* =====================================================================
   * Personas
   * =================================================================== */

  /** The selected persona. */
  function persona() {
    return (I18N.personas || []).find((p) => p.id === Store.settings.persona) || (I18N.personas || [])[0] || null;
  }

  /** Draw the persona button in the composer. */
  function renderPersonaBtn() {
    const button = $('#persona-btn');
    if (!button) return;

    const current = persona();
    const label = $('#persona-name');
    if (label) label.textContent = current && current.id !== 'default' ? current.name : t('app.personaButton');
    button.classList.toggle('on', !!(current && current.id !== 'default'));
    button.title = current && current.id !== 'default'
      ? 'Persona: ' + current.name + ' · ' + current.desc
      : t('app.personaButton');
  }

  /** Open the persona picker. */
  function openPersonaMenu(force) {
    const menu = $('#persona-menu');
    if (!menu) return;
    if (force === false || menu.classList.contains('open')) { menu.classList.remove('open'); return; }

    menu.innerHTML = '';

    (I18N.personas || []).forEach((p) => {
      const active = Store.settings.persona === p.id;
      const button = document.createElement('button');
      button.className = 'persona-item' + (active ? ' active' : '');
      button.innerHTML = icon(active ? 'check' : 'tag', 'persona-i') +
        '<span class="persona-text"><span class="persona-t"></span><span class="persona-d"></span></span>';
      button.querySelector('.persona-t').textContent = p.name;
      button.querySelector('.persona-d').textContent = p.desc;
      button.addEventListener('click', () => {
        Store.setSetting('persona', p.id);
        menu.classList.remove('open');
        renderPersonaBtn();
        toast(t('toast.personaSet', { name: p.name }));
      });
      menu.appendChild(button);
    });

    menu.classList.add('open');
    setTimeout(() => {
      const close = (event) => {
        if (!menu.contains(event.target) && !event.target.closest('#persona-btn')) {
          menu.classList.remove('open');
          document.removeEventListener('mousedown', close);
        }
      };
      document.addEventListener('mousedown', close);
    }, 0);
  }

  /* =====================================================================
   * Messages
   * =================================================================== */

  /** The per-message statistics strip. */
  function statsRow(m) {
    if (!Store.settings.showStats) return '';

    const bits = [];

    if (m.ms != null) {
      bits.push('<span class="stat">' + icon('timer', 'stat-i') + (m.ms / 1000).toFixed(1) + 's</span>');
    }
    if (m.ttft != null && m.ms != null && m.ttft < m.ms) {
      bits.push('<span class="stat">' + icon('bolt', 'stat-i') + t('msg.stat.firstToken', { n: (m.ttft / 1000).toFixed(1) }) + '</span>');
    }
    if (m.usage) {
      const approx = m.usage.estimated ? '~' : '';
      bits.push(
        '<span class="stat" title="' + t('msg.stat.tokenHint', { prompt: m.usage.prompt.toLocaleString(), completion: m.usage.completion.toLocaleString() }) + '">' +
        icon('hash', 'stat-i') + approx + m.usage.total.toLocaleString() + ' ' + t('unit.tokens') +
        '<em>' + t('unit.in', { n: approx + m.usage.prompt.toLocaleString() }) + ' · ' + t('unit.out', { n: approx + m.usage.completion.toLocaleString() }) + '</em></span>'
      );
    }
    if (m.tps) {
      bits.push('<span class="stat">' + icon('gauge', 'stat-i') + m.tps + ' tok/s</span>');
    }
    if (m.stats && m.stats.words) {
      bits.push(
        '<span class="stat" title="' + t('msg.stat.textStats') + '">' + icon('text', 'stat-i') +
        t('unit.words', { n: m.stats.words.toLocaleString() }) +
        '<em>' + t('unit.characters', { n: m.stats.chars.toLocaleString() }) +
        (m.stats.code ? ' · ' + t('unit.codeBlocks', { n: m.stats.code }) : '') + '</em></span>'
      );
    }
    if (m.cost != null) {
      bits.push('<span class="stat" title="' + t('msg.stat.costHint') + '">' + icon('coin', 'stat-i') + Util.fmtCost(m.cost) + '</span>');
    }
    if (m.searches) {
      bits.push('<span class="stat web-tag" title="' + t('msg.stat.webHint') + '">' + icon('globe', 'stat-i') + t('msg.stat.web', { n: m.searches }) + '</span>');
    }
    if (m.kind === 'image' && m.images && m.images.length) {
      bits.push('<span class="stat race-tag">' + icon('image', 'stat-i') + t('msg.stat.generatedImage') + '</span>');
    }
    if (m.race && m.consensus) {
      bits.push('<span class="stat race-tag">' + icon('layers', 'stat-i') + t('msg.stat.consensus') + '</span>');
    } else if (m.race) {
      bits.push('<span class="stat race-tag">' + icon('crown', 'stat-i') + (m.judgeReason ? t('msg.stat.raceWinner') : t('msg.stat.racePick')) + '</span>');
    }
    if (m.rating === 1) {
      bits.push('<span class="stat rate-up">' + icon('thumbsUp', 'stat-i') + t('msg.stat.helpful') + '</span>');
    }
    if (m.rating === -1) {
      bits.push('<span class="stat rate-down">' + icon('thumbsDown', 'stat-i') + t('msg.stat.notHelpful') + '</span>');
    }

    return bits.length ? '<div class="stats-row">' + bits.join('') + '</div>' : '';
  }

  /** Draw the whole message list. */
  function renderMessages() {
    const wrap = $('#messages');
    const chat = Chat.active();
    wrap.innerHTML = '';

    if (!chat || chat.messages.length === 0) {
      renderEmptyState(wrap);
      renderHud();
      return;
    }

    chat.messages.forEach((m, index) => {
      if (m.role === 'user') wrap.appendChild(userBubble(m, chat.id, index));
      else if (m.role === 'assistant' && m.kind === 'image') wrap.appendChild(imageBubble(m, chat.id, index));
      else if (m.role === 'assistant' && m.kind === 'video') wrap.appendChild(videoBubble(m, chat.id, index));
      else if (m.role === 'assistant') wrap.appendChild(assistantBubble(m, chat.id, index));
    });

    if (raceVisible && raceLanes) renderRaceGrid(raceLanes, raceOpts);
    if ($('#chat-search') && $('#chat-search').classList.contains('open')) highlightFind($('#find-input').value);

    scrollToBottom(true);
    renderHud();
  }

  /** Draw the empty state with the quick-start actions. */
  function renderEmptyState(wrap) {
    const element = document.createElement('div');
    element.className = 'empty-state';
    element.innerHTML =
      '<div class="hero">' +
        '<div class="hero-orbit">' + LOGO_SVG + '</div>' +
        '<h1 class="hero-sub">' + t('app.heroSub') + '</h1>' +
        '<div class="hero-actions"></div>' +
      '</div>' +
      '<div class="quick-grid"></div>';

    const actions = element.querySelector('.hero-actions');
    const heroActions = [];

    if (!Providers.ready('openrouter')) {
      heroActions.push(['sparkle', t('hero.signIn'), t('hero.signInDesc'), () => Auth.start()]);
    }

    heroActions.push(
      ['image', t('hero.makeImage'), t('hero.makeImageDesc'), () => {
        if (!getImageMode()) setImageMode(true);
        const input = $('#composer-input');
        if (input) input.focus();
      }],
      ['bars', t('hero.usage'), t('hero.usageDesc'), () => Settings.open('usage')],
      ['tool', t('hero.toolbox'), t('hero.toolboxDesc'), () => Settings.open('toolbox')],
      ['bookmark', t('hero.prompts'), t('hero.promptsDesc'), () => Settings.open('prompts')],
      ['bolt', t('hero.race'), t('hero.raceDesc'), () => {
        const next = !Store.settings.race.enabled;
        Store.setSetting('race.enabled', next);
        renderModelChip();
        toast(next ? t('toast.raceOnShort') : t('toast.raceOff'));
      }]
    );

    heroActions.forEach(([iconName, title, desc, run], index) => {
      const button = document.createElement('button');
      button.className = 'hero-act' + (index === 0 ? ' hero-act-primary' : '');
      button.innerHTML = icon(iconName, 'hero-act-i') + '<span class="hero-act-t"></span><span class="hero-act-d"></span>';
      button.querySelector('.hero-act-t').textContent = title;
      button.querySelector('.hero-act-d').textContent = desc;
      button.addEventListener('click', run);
      actions.appendChild(button);
    });

    const grid = element.querySelector('.quick-grid');
    for (const quick of I18N.quickPrompts) {
      const card = document.createElement('button');
      card.className = 'quick-card';
      card.innerHTML =
        '<span class="quick-icon">' + icon(quick.icon) + '</span>' +
        '<span class="quick-text"><span class="quick-title"></span><span class="quick-desc"></span></span>';
      card.querySelector('.quick-title').textContent = quick.title;
      card.querySelector('.quick-desc').textContent = quick.desc;
      card.title = quick.text;
      card.addEventListener('click', () => {
        const input = $('#composer-input');
        input.value = quick.text;
        input.focus();
        autoGrow(input);
      });
      grid.appendChild(card);
    }

    wrap.appendChild(element);
  }

  /** Attachment markup for a user message. */
  function attachmentsHtml(list) {
    if (!list || !list.length) return '';
    let html = '<div class="msg-attachments">';
    for (const a of list) {
      if (a.kind === 'image') {
        html += '<a class="att-thumb" href="' + a.dataUrl + '" target="_blank" rel="noopener"><img src="' + a.dataUrl + '" alt="' + Util.escapeAttr(a.name) + '"></a>';
      } else {
        html += '<span class="att-file">' + icon('file') + '<span class="att-file-name">' + MD.esc(a.name) + '</span><span class="att-file-size">' + Util.fmtSize(a.size || 0) + '</span></span>';
      }
    }
    return html + '</div>';
  }

  /** A small action button below a message. */
  function actionBtn(action, iconName, label, title) {
    return '<button class="msg-act" data-act="' + action + '" title="' + Util.escapeAttr(title || label) + '">' +
      icon(iconName) + (label ? '<span>' + label + '</span>' : '') + '</button>';
  }

  /** Draw a user message. */
  function userBubble(m, chatId, index) {
    const element = document.createElement('div');
    element.className = 'msg msg-user';
    element.innerHTML =
      '<div class="msg-body">' +
        attachmentsHtml(m.attachments) +
        '<div class="msg-content user-content"></div>' +
        '<div class="msg-meta user-meta">' + Util.fmtTime(m.ts) + '</div>' +
        '<div class="msg-actions">' +
          actionBtn('edit', 'pencil', t('msg.action.edit')) +
          actionBtn('copy', 'copy', t('msg.action.copy')) +
          actionBtn('star', 'star', t('msg.action.save')) +
          actionBtn('fork', 'fork', t('msg.action.fork')) +
          actionBtn('delete', 'trash', '') +
        '</div>' +
      '</div>';

    if (m.content) element.querySelector('.msg-content').textContent = m.content;
    else element.querySelector('.msg-content').remove();
    if (m.starred) element.querySelector('[data-act="star"]').classList.add('on');

    element.querySelector('[data-act="copy"]').addEventListener('click', () => {
      navigator.clipboard.writeText(m.content).then(() => toast(t('toast.copied')));
    });

    element.querySelector('[data-act="star"]').addEventListener('click', (event) => {
      const on = Chat.toggleStar(index);
      event.currentTarget.classList.toggle('on', on);
      toast(on ? t('toast.saved') : t('toast.unsaved'));
    });

    element.querySelector('[data-act="delete"]').addEventListener('click', () => {
      Chat.deleteMessage(chatId, index);
      renderMessages(); renderSidebar();
    });

    element.querySelector('[data-act="fork"]').addEventListener('click', () => forkAt(index));

    element.querySelector('[data-act="edit"]').addEventListener('click', () => {
      if (Chat.isBusy()) { toast(t('toast.busyStopFirst'), 'warn'); return; }

      const body = element.querySelector('.msg-content') || element.querySelector('.msg-attachments');
      const holder = element.querySelector('.msg-body');
      const existing = element.querySelector('.edit-box');
      if (existing) { existing.remove(); if (body) body.style.display = ''; return; }

      const box = document.createElement('div');
      box.className = 'edit-box';

      const textarea = document.createElement('textarea');
      textarea.className = 'edit-ta';
      textarea.value = m.content;

      const row = document.createElement('div');
      row.className = 'edit-row';

      const save = document.createElement('button');
      save.className = 'btn-grad-sm';
      save.innerHTML = icon('check') + '<span>' + t('msg.editSave') + '</span>';

      const cancel = document.createElement('button');
      cancel.className = 'btn-ghost-sm';
      cancel.textContent = t('common.cancel');

      row.append(save, cancel);
      box.append(textarea, row);
      holder.appendChild(box);
      if (body) body.style.display = 'none';

      textarea.focus();
      textarea.setSelectionRange(textarea.value.length, textarea.value.length);

      cancel.addEventListener('click', () => renderMessages());
      save.addEventListener('click', () => {
        const text = textarea.value.trim();
        if (!text && !(m.attachments && m.attachments.length)) return;
        clearRaceGrid();
        Chat.editAndResend(index, text, App.streamHandlers());
      });
    });

    return element;
  }

  /** Render the clickable source chips below an answer. */
  function renderSources(wrap, annotations) {
    if (!wrap) return;
    const list = (annotations || []).slice(0, 8);
    if (!list.length) { wrap.remove(); return; }

    wrap.innerHTML = '<span class="src-head">' + icon('globe', 'src-i') + '<span>' + t('msg.sources') + '</span></span>';

    list.forEach((a) => {
      const chip = document.createElement('a');
      chip.className = 'src-chip';
      chip.href = a.url;
      chip.target = '_blank';
      chip.rel = 'noopener noreferrer';
      chip.title = a.title || a.url;

      let host = a.url;
      try { host = new URL(a.url).hostname.replace(/^www\./, ''); } catch (_) { /* not a URL */ }

      chip.innerHTML = icon('link', 'src-ic') + '<span></span>';
      chip.querySelector('span').textContent = host;
      wrap.appendChild(chip);
    });
  }

  /** Draw a generated-image message. */
  function imageBubble(m, chatId, index) {
    const element = document.createElement('div');
    element.className = 'msg msg-assistant msg-image';
    element.dataset.idx = index;
    element.innerHTML =
      '<div class="msg-avatar go-avatar">' + LOGO_SVG + '</div>' +
      '<div class="msg-body">' +
        '<div class="msg-meta"></div>' +
        '<div class="msg-content"></div>' +
        statsRow(m) +
        '<div class="msg-actions">' +
          actionBtn('copy-prompt', 'copy', t('msg.action.copyPrompt')) +
          (m.images && m.images.length ? actionBtn('download', 'download', t('msg.action.saveFile')) : '') +
          actionBtn('regen', 'refresh', t('msg.action.redraw')) +
          actionBtn('rate-up', 'thumbsUp', '') +
          actionBtn('rate-down', 'thumbsDown', '') +
          actionBtn('delete', 'trash', '') +
        '</div>' +
      '</div>';

    const metaBits = [friendlyModel(m.model, m.provider), m.ts ? Util.fmtTime(m.ts) : ''];
    element.querySelector('.msg-meta').textContent = metaBits.filter(Boolean).join(' · ');

    const body = element.querySelector('.msg-content');

    if (m.pending) {
      body.innerHTML =
        '<div class="gen-skeleton">' +
          '<div class="gen-shimmer"></div>' +
          '<div class="gen-note">' + icon('sparkle', 'gen-i') + '<span></span></div>' +
        '</div>';
      body.querySelector('.gen-note span').textContent = t('msg.generatingWith', { model: friendlyModel(m.model, m.provider) });
    } else if (m.error) {
      body.innerHTML = '<div class="msg-error">' + icon('alert', 'err-i') + '<span></span></div>';
      body.querySelector('span').textContent = m.error;
    } else if (m.images && m.images.length) {
      const grid = document.createElement('div');
      grid.className = 'gen-grid';

      m.images.forEach((im, i) => {
        const figure = document.createElement('figure');
        figure.className = 'gen-frame';

        const image = document.createElement('img');
        image.src = im.url;
        image.alt = t('msg.generatedImageAlt', { n: i + 1 });
        image.loading = 'lazy';
        figure.appendChild(image);

        const tools = document.createElement('figcaption');
        tools.className = 'gen-tools';

        const save = document.createElement('a');
        save.className = 'gen-btn';
        save.href = im.url;
        save.download = 'go-image-' + (m.ts || Date.now()) + '-' + (i + 1) + '.png';
        save.innerHTML = icon('download', 'gen-btn-i') + '<span>' + t('msg.action.saveFile') + '</span>';

        const open = document.createElement('a');
        open.className = 'gen-btn';
        open.href = im.url;
        open.target = '_blank';
        open.rel = 'noopener';
        open.innerHTML = icon('maximize', 'gen-btn-i') + '<span>' + t('msg.action.open') + '</span>';

        tools.append(save, open);
        figure.appendChild(tools);
        grid.appendChild(figure);
      });

      body.innerHTML = '';
      body.appendChild(grid);
    } else {
      body.innerHTML = '<div class="gen-note muted">' + icon('image', 'gen-i') + '<span>' + t('msg.noImageReturned') + '</span></div>';
    }

    const up = element.querySelector('[data-act="rate-up"]');
    const down = element.querySelector('[data-act="rate-down"]');
    if (m.rating === 1) up.classList.add('on');
    if (m.rating === -1) down.classList.add('on');
    up.addEventListener('click', () => { Chat.rate(index, 1); renderMessages(); renderSidebar(); });
    down.addEventListener('click', () => { Chat.rate(index, -1); renderMessages(); renderSidebar(); });

    element.querySelector('[data-act="copy-prompt"]').addEventListener('click', () => {
      const previous = Chat.active() && Chat.active().messages[index - 1];
      const promptText = previous && previous.role === 'user' ? previous.content : '';
      navigator.clipboard.writeText(promptText).then(() => toast(t('toast.promptCopied')));
    });

    const download = element.querySelector('[data-act="download"]');
    if (download) {
      download.addEventListener('click', () => {
        const link = document.createElement('a');
        link.href = m.images[0].url;
        link.download = 'go-image-' + (m.ts || Date.now()) + '.png';
        link.click();
      });
    }

    element.querySelector('[data-act="regen"]').addEventListener('click', () => App.regenerate());
    element.querySelector('[data-act="delete"]').addEventListener('click', () => {
      Chat.deleteMessage(chatId, index);
      renderMessages(); renderSidebar();
    });

    return element;
  }

  /** Draw a generated-video message. */
  function videoBubble(m, chatId, index) {
    const element = document.createElement('div');
    element.className = 'msg msg-assistant msg-video';
    element.dataset.idx = index;
    element.innerHTML =
      '<div class="msg-avatar go-avatar">' + LOGO_SVG + '</div>' +
      '<div class="msg-body">' +
        '<div class="msg-meta"></div>' +
        '<div class="msg-content"></div>' +
        statsRow(m) +
        '<div class="msg-actions">' +
          actionBtn('copy-prompt', 'copy', t('msg.action.copyPrompt')) +
          (m.videos && m.videos.length ? actionBtn('download', 'download', t('msg.action.saveFile')) : '') +
          actionBtn('regen', 'refresh', t('msg.action.redraw')) +
          actionBtn('rate-up', 'thumbsUp', '') +
          actionBtn('rate-down', 'thumbsDown', '') +
          actionBtn('delete', 'trash', '') +
        '</div>' +
      '</div>';

    const metaBits = [friendlyModel(m.model, m.provider), m.ts ? Util.fmtTime(m.ts) : ''];
    element.querySelector('.msg-meta').textContent = metaBits.filter(Boolean).join(' · ');

    const body = element.querySelector('.msg-content');

    if (m.pending) {
      body.innerHTML =
        '<div class="gen-skeleton vid-skeleton">' +
          '<div class="gen-shimmer"></div>' +
          '<div class="gen-note">' + icon('play', 'gen-i') + '<span></span></div>' +
        '</div>';
      body.querySelector('.gen-note span').textContent = t('msg.renderingVideoWith', { model: friendlyModel(m.model, m.provider) });
    } else if (m.error) {
      body.innerHTML = '<div class="msg-error">' + icon('alert', 'err-i') + '<span></span></div>';
      body.querySelector('span').textContent = m.error;
    } else if (m.videos && m.videos.length) {
      const wrap = document.createElement('div');
      wrap.className = 'vid-grid';

      m.videos.forEach((v, i) => {
        const figure = document.createElement('figure');
        figure.className = 'vid-frame';

        const video = document.createElement('video');
        video.src = v.url;
        video.controls = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.style.width = '100%';
        video.style.display = 'block';
        figure.appendChild(video);

        const tools = document.createElement('figcaption');
        tools.className = 'gen-tools';

        const save = document.createElement('a');
        save.className = 'gen-btn';
        save.href = v.url;
        save.download = 'go-video-' + (m.ts || Date.now()) + '-' + (i + 1) + '.mp4';
        save.innerHTML = icon('download', 'gen-btn-i') + '<span>' + t('msg.action.saveFile') + '</span>';

        const open = document.createElement('a');
        open.className = 'gen-btn';
        open.href = v.url;
        open.target = '_blank';
        open.rel = 'noopener';
        open.innerHTML = icon('maximize', 'gen-btn-i') + '<span>' + t('msg.action.open') + '</span>';

        tools.append(save, open);
        figure.appendChild(tools);
        wrap.appendChild(figure);
      });

      body.innerHTML = '';
      body.appendChild(wrap);
    } else {
      body.innerHTML = '<div class="gen-note muted">' + icon('play', 'gen-i') + '<span>' + t('msg.noVideoReturned') + '</span></div>';
    }

    const up = element.querySelector('[data-act="rate-up"]');
    const down = element.querySelector('[data-act="rate-down"]');
    if (m.rating === 1) up.classList.add('on');
    if (m.rating === -1) down.classList.add('on');
    up.addEventListener('click', () => { Chat.rate(index, 1); renderMessages(); renderSidebar(); });
    down.addEventListener('click', () => { Chat.rate(index, -1); renderMessages(); renderSidebar(); });

    element.querySelector('[data-act="copy-prompt"]').addEventListener('click', () => {
      const previous = Chat.active() && Chat.active().messages[index - 1];
      const promptText = previous && previous.role === 'user' ? previous.content : '';
      navigator.clipboard.writeText(promptText).then(() => toast(t('toast.promptCopied')));
    });

    const download = element.querySelector('[data-act="download"]');
    if (download) {
      download.addEventListener('click', () => {
        const link = document.createElement('a');
        link.href = m.videos[0].url;
        link.download = 'go-video-' + (m.ts || Date.now()) + '.mp4';
        link.click();
      });
    }

    element.querySelector('[data-act="regen"]').addEventListener('click', () => App.regenerate());
    element.querySelector('[data-act="delete"]').addEventListener('click', () => {
      Chat.deleteMessage(chatId, index);
      renderMessages(); renderSidebar();
    });

    return element;
  }

  /** True when an answer looks like it was cut off and can be continued. */
  function needsContinue(m) {
    if (m.role !== 'assistant' || m.error || !m.content) return false;
    if (m.stopped) return true;
    const text = m.content.trim();
    if (!text || text.length < 400) return false;
    return !/[.!?:)'"\]]$/.test(text);
  }

  /** Draw an assistant message. */
  function assistantBubble(m, chatId, index) {
    const element = document.createElement('div');
    element.className = 'msg msg-assistant';
    element.dataset.idx = index;
    element.innerHTML =
      '<div class="msg-avatar go-avatar">' + LOGO_SVG + '</div>' +
      '<div class="msg-body">' +
        '<div class="msg-meta"></div>' +
        '<div class="msg-content md-body"></div>' +
        '<div class="msg-sources"></div>' +
        (m.judgeReason ? '<div class="judge-note">' + icon('crown', 'judge-note-i') + '<span></span></div>' : '') +
        (m.consensus ? '<div class="judge-note consensus-note">' + icon('layers', 'judge-note-i') + '<span>' + t('msg.consensusNote') + '</span></div>' : '') +
        statsRow(m) +
        '<div class="msg-actions">' +
          actionBtn('copy', 'copy', t('msg.action.copy')) +
          actionBtn('read', 'volume', t('msg.action.read')) +
          actionBtn('star', 'star', t('msg.action.save')) +
          (needsContinue(m) ? actionBtn('continue', 'play', t('msg.action.continue')) : '') +
          actionBtn('rate-up', 'thumbsUp', '') +
          actionBtn('rate-down', 'thumbsDown', '') +
          actionBtn('regen', 'refresh', t('msg.action.regenerate')) +
          actionBtn('fork', 'fork', t('msg.action.fork')) +
          actionBtn('delete', 'trash', '') +
        '</div>' +
      '</div>';

    const metaBits = [friendlyModel(m.model, m.provider)];
    if (m.provider) {
      metaBits.push(CONFIG.providers[m.provider] ? CONFIG.providers[m.provider].shortName : m.provider);
    }
    if (m.ts) metaBits.push(Util.fmtTime(m.ts));
    element.querySelector('.msg-meta').textContent = metaBits.join(' · ');

    if (m.judgeReason) element.querySelector('.judge-note span').textContent = t('msg.judgeNote', { reason: m.judgeReason });
    if (m.starred) element.querySelector('[data-act="star"]').classList.add('on');

    const body = element.querySelector('.msg-content');
    if (m.error) {
      body.innerHTML = '<div class="msg-error">' + icon('alert', 'err-i') + '<span></span></div>';
      body.querySelector('span').textContent = m.error;
    } else {
      body.innerHTML = MD.render(m.content);
      enhanceCode(body);
    }
    renderSources(element.querySelector('.msg-sources'), m.annotations);

    const up = element.querySelector('[data-act="rate-up"]');
    const down = element.querySelector('[data-act="rate-down"]');
    if (m.rating === 1) up.classList.add('on');
    if (m.rating === -1) down.classList.add('on');

    element.querySelector('[data-act="copy"]').addEventListener('click', () => {
      navigator.clipboard.writeText(m.content).then(() => toast(t('toast.copied')));
    });

    element.querySelector('[data-act="read"]').addEventListener('click', () => {
      readAloud((m.content || '').replace(/```[\s\S]*?```/g, ' code block omitted '));
    });

    element.querySelector('[data-act="star"]').addEventListener('click', (event) => {
      const on = Chat.toggleStar(index);
      event.currentTarget.classList.toggle('on', on);
      toast(on ? t('toast.saved') : t('toast.unsaved'));
    });

    up.addEventListener('click', () => {
      if (Chat.isBusy()) { toast(t('toast.busyWait'), 'warn'); return; }
      Chat.rate(index, 1); renderMessages(); renderSidebar();
    });

    down.addEventListener('click', () => {
      if (Chat.isBusy()) { toast(t('toast.busyWait'), 'warn'); return; }
      Chat.rate(index, -1); renderMessages(); renderSidebar();
    });

    const continueButton = element.querySelector('[data-act="continue"]');
    if (continueButton) {
      continueButton.addEventListener('click', () => {
        if (Chat.isBusy()) { toast(t('toast.busyStopFirst'), 'warn'); return; }
        clearRaceGrid();
        App.continueAt(index);
      });
    }

    element.querySelector('[data-act="delete"]').addEventListener('click', () => {
      Chat.deleteMessage(chatId, index);
      renderMessages(); renderSidebar();
    });

    element.querySelector('[data-act="regen"]').addEventListener('click', () => App.regenerate());
    element.querySelector('[data-act="fork"]').addEventListener('click', () => forkAt(index));

    return element;
  }

  /** Fork the conversation at a message. */
  function forkAt(index) {
    if (Chat.isBusy()) { toast(t('toast.busyStopFirst'), 'warn'); return; }
    const chat = Chat.fork(index);
    if (!chat) return;
    clearRaceGrid();
    renderSidebar();
    renderMessages();
    renderModelChip();
    toast(t('toast.forked'));
  }

  /** Add syntax highlighting and copy buttons to code blocks. */
  function enhanceCode(root) {
    root.querySelectorAll('.code-block').forEach((block) => {
      const code = block.querySelector('code');

      if (window.hljs && !code.dataset.done) {
        try { hljs.highlightElement(code); } catch (_) { /* highlighting is optional */ }
        code.dataset.done = '1';
      }

      const button = block.querySelector('.code-copy');
      button.innerHTML = icon('copy') + '<span>' + t('common.copy') + '</span>';
      button.addEventListener('click', () => {
        navigator.clipboard.writeText(code.textContent).then(() => {
          button.querySelector('span').textContent = t('toast.copied');
          setTimeout(() => (button.querySelector('span').textContent = t('common.copy')), 1500);
        });
      });
    });
  }

  /* =====================================================================
   * Streaming
   * =================================================================== */

  /** Update the streaming bubble while an answer is arriving. */
  function updateStreaming(assistantMessage, full) {
    const wrap = $('#messages');
    let element = wrap.querySelector('.msg-assistant.streaming');

    if (!element) {
      element = assistantBubble(assistantMessage, Chat.getActiveId(), -1);
      element.classList.add('streaming');
      wrap.appendChild(element);
    }

    element.querySelector('.msg-content').innerHTML = MD.render(full);
    scrollToBottom(true);
    renderHud();
  }

  /** Mark the streaming bubble as finished. */
  function finalizeStreaming() {
    const element = $('#messages .msg-assistant.streaming');
    if (element) element.classList.remove('streaming');
  }

  /** Show the typing indicator. */
  function showTyping(model) {
    const wrap = $('#messages');
    if (wrap.querySelector('.typing')) return;

    const element = document.createElement('div');
    element.className = 'msg msg-assistant typing';
    element.innerHTML =
      '<div class="msg-avatar go-avatar">' + LOGO_SVG + '</div>' +
      '<div class="msg-body"><div class="msg-meta"></div>' +
      '<div class="typing-dots"><span></span><span></span><span></span></div></div>';
    element.querySelector('.msg-meta').textContent = friendlyModel(model);
    wrap.appendChild(element);
    scrollToBottom(true);
  }

  /** Hide the typing indicator. */
  function hideTyping() {
    const element = $('#messages .typing');
    if (element) element.remove();
  }

  /** Scroll the message list to the bottom. */
  function scrollToBottom(force) {
    const wrap = $('#messages');
    if (!wrap) return;
    const nearBottom = wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight < 160;
    if (force || nearBottom) wrap.scrollTop = wrap.scrollHeight;
    updateScrollBtn();
  }

  /** Show or hide the "scroll to latest" button. */
  function updateScrollBtn() {
    const wrap = $('#messages');
    const button = $('#scroll-bottom');
    if (!button || !wrap) return;
    const away = wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight > 240;
    button.classList.toggle('show', away && !wrap.querySelector('.empty-state'));
  }

  /* =====================================================================
   * GO RACE
   * =================================================================== */

  /** The value of a lane for the currently selected ranking metric. */
  function laneValue(lane, metric) {
    if (metric === 'tps') return lane.tps || 0;
    if (metric === 'ms') return lane.ms != null ? lane.ms : 1e12;
    if (metric === 'ttft') return lane.ttft != null ? lane.ttft : 1e12;
    if (metric === 'tokens') return (lane.usage && lane.usage.total) || 0;
    if (metric === 'words') return (lane.stats && lane.stats.words) || 0;
    return 0;
  }

  /** Format a metric value for the leaderboard. */
  function fmtMetric(value, metric) {
    if (metric === 'tps') return Math.round(value) + '/s';
    if (metric === 'ms' || metric === 'ttft') return value >= 1e11 ? '·' : (value / 1000).toFixed(1) + 's';
    if (metric === 'tokens') return Util.shortNum(value) + ' tok';
    if (metric === 'words') return Util.shortNum(value) + ' w';
    return String(value);
  }

  /** Metrics where a lower number is better. */
  const LOWER_IS_BETTER = { ms: 1, ttft: 1 };

  /** Award the "fastest", "most detailed" … badges to the lanes. */
  function raceBadges(lanes) {
    const ok = lanes.map((l, i) => ({ l, i })).filter((x) => x.l.content && !x.l.error);
    const badges = {};

    if (ok.length > 1) {
      const fastest = ok.reduce((a, b) => ((a.l.ms || 1e9) <= (b.l.ms || 1e9) ? a : b));
      badges[fastest.i] = badges[fastest.i] || [];
      badges[fastest.i].push(['bolt', t('race.badge.fastest')]);

      const quickest = ok.filter((x) => x.l.tps).reduce((a, b) => ((a.l.tps || 0) >= (b.l.tps || 0) ? a : b), ok[0]);
      if (quickest && quickest.l.tps && quickest.i !== fastest.i) {
        badges[quickest.i] = badges[quickest.i] || [];
        badges[quickest.i].push(['gauge', t('race.badge.quickestToken')]);
      }

      const longest = ok.reduce((a, b) => (a.l.content.length >= b.l.content.length ? a : b));
      if (longest.i !== fastest.i) {
        badges[longest.i] = badges[longest.i] || [];
        badges[longest.i].push(['layers', t('race.badge.mostDetailed')]);
      }

      if (ok.length >= 3) {
        const mostWords = ok.reduce((a, b) => {
          const av = a.l.stats && a.l.stats.words ? a.l.stats.words : 0;
          const bv = b.l.stats && b.l.stats.words ? b.l.stats.words : 0;
          return av >= bv ? a : b;
        });
        if (mostWords && mostWords.l.stats && mostWords.i !== fastest.i && mostWords.i !== longest.i) {
          badges[mostWords.i] = badges[mostWords.i] || [];
          badges[mostWords.i].push(['text', t('race.badge.longestAnswer')]);
        }
      }
    }

    return badges;
  }

  /** Draw the race grid. */
  function renderRaceGrid(lanes, opts) {
    opts = opts || {};
    raceLanes = lanes;
    raceOpts = Object.assign({}, raceOpts, opts);
    raceVisible = true;
    opts = raceOpts;

    const wrap = $('#messages');
    let grid = wrap.querySelector('.race-wrap');
    const badges = raceBadges(lanes);

    if (!grid) {
      grid = document.createElement('div');
      grid.className = 'race-wrap';
      grid.innerHTML =
        '<div class="race-summary"></div>' +
        '<div class="race-leaderboard"></div>' +
        '<div class="race-grid"></div>' +
        '<div class="race-scorecard" style="display:none"></div>' +
        '<div class="race-verdict" style="display:none"></div>';
      wrap.appendChild(grid);
    }

    /* --- summary bar --- */
    const done = lanes.filter((l) => l.done);
    const okLanes = lanes.filter((l) => l.content && !l.error);
    const totalTokens = okLanes.reduce((n, l) => n + ((l.usage && l.usage.total) || 0), 0);
    const totalCost = okLanes.reduce((n, l) => n + (l.cost || 0), 0);
    const anyCost = okLanes.some((l) => l.cost != null);
    const fastest = okLanes.length ? Math.min.apply(null, okLanes.map((l) => l.ms || 1e9)) : null;
    const fastestLane = fastest != null ? okLanes.find((l) => l.ms === fastest) : null;
    const withTps = okLanes.filter((l) => l.tps);
    const avgTps = withTps.length
      ? Math.round(withTps.reduce((n, l) => n + l.tps, 0) / withTps.length)
      : null;

    const bar = grid.querySelector('.race-summary');
    bar.innerHTML =
      '<span class="rs-item">' + icon('layers', 'stat-i') + t('race.summary.models', { n: lanes.length }) + '</span>' +
      '<span class="rs-item">' + icon('timer', 'stat-i') + t('race.summary.done', { done: done.length, total: lanes.length }) + '</span>' +
      (fastest != null
        ? '<span class="rs-item">' + icon('bolt', 'stat-i') + t('race.summary.fastest', { n: (fastest / 1000).toFixed(1) }) +
          (fastestLane ? ' · ' + MD.esc(friendlyModel(fastestLane.model)) : '') + '</span>'
        : '') +
      (avgTps ? '<span class="rs-item">' + icon('gauge', 'stat-i') + t('race.summary.avgTps', { n: avgTps }) + '</span>' : '') +
      (totalTokens ? '<span class="rs-item">' + icon('hash', 'stat-i') + t('race.summary.tokens', { n: Util.shortNum(totalTokens) }) + '</span>' : '') +
      (anyCost ? '<span class="rs-item">' + icon('coin', 'stat-i') + t('race.summary.cost', { cost: Util.fmtCost(totalCost) }) + '</span>' : '') +
      '<span class="race-controls">' +
        '<select class="race-metric" title="' + t('race.rank.speed') + '">' +
          '<option value="tps"' + (raceMetric === 'tps' ? ' selected' : '') + '>' + t('race.rank.speed') + '</option>' +
          '<option value="ttft"' + (raceMetric === 'ttft' ? ' selected' : '') + '>' + t('race.rank.ttft') + '</option>' +
          '<option value="ms"' + (raceMetric === 'ms' ? ' selected' : '') + '>' + t('race.rank.time') + '</option>' +
          '<option value="tokens"' + (raceMetric === 'tokens' ? ' selected' : '') + '>' + t('race.rank.tokens') + '</option>' +
          '<option value="words"' + (raceMetric === 'words' ? ' selected' : '') + '>' + t('race.rank.length') + '</option>' +
        '</select>' +
        '<button class="rs-btn" data-act="compare" title="' + t('race.compareTitle') + '">' + icon('compare') + '<span>' + t('race.action.compare') + '</span></button>' +
        '<button class="rs-btn" data-act="consensus" title="' + t('race.consensusTitle') + '"' + (okLanes.length < 2 ? ' disabled' : '') + '>' + icon('layers') + '<span>' + t('race.action.consensus') + '</span></button>' +
        '<button class="rs-btn" data-act="export" title="' + t('race.exportTitle') + '">' + icon('download') + '<span>' + t('race.action.export') + '</span></button>' +
        '<button class="rs-btn rs-stop" data-act="stop" title="' + t('race.action.stop') + '">' + icon('stop') + '</button>' +
      '</span>';

    bar.querySelector('.race-metric').addEventListener('change', (event) => {
      raceMetric = event.target.value;
      renderRaceGrid(lanes, opts);
    });
    bar.querySelector('[data-act="compare"]').addEventListener('click', () => openCompare(lanes));
    bar.querySelector('[data-act="consensus"]').addEventListener('click', () => App.consensus(lanes));
    bar.querySelector('[data-act="export"]').addEventListener('click', () => exportRace(lanes, opts.verdict));
    bar.querySelector('[data-act="stop"]').addEventListener('click', () => { Chat.stop(); toast(t('toast.stoppingLanes')); });

    /* --- leaderboard --- */
    const leaderboard = grid.querySelector('.race-leaderboard');
    const ranked = okLanes
      .map((l) => ({ lane: l, idx: lanes.indexOf(l) }))
      .sort((a, b) => {
        const av = laneValue(a.lane, raceMetric);
        const bv = laneValue(b.lane, raceMetric);
        return LOWER_IS_BETTER[raceMetric] ? av - bv : bv - av;
      });

    leaderboard.innerHTML = ranked.length
      ? ranked.map((r, i) =>
          '<span class="lb-chip' + (opts.verdict && opts.verdict.winnerIndex === r.idx ? ' lb-winner' : '') + '">' +
            '<span class="lb-rank">' + (i + 1) + '</span>' +
            '<span class="lb-model">' + MD.esc(friendlyModel(r.lane.model)) + '</span>' +
            '<span class="lb-val">' + fmtMetric(laneValue(r.lane, raceMetric), raceMetric) + '</span>' +
          '</span>').join('')
      : '<span class="lb-chip lb-waiting">' + icon('activity', 'stat-i') + t('race.rankingPending') + '</span>';

    /* --- lane cards --- */
    const gridElement = grid.querySelector('.race-grid');

    lanes.forEach((lane, i) => {
      let card = gridElement.querySelector('.race-card[data-i="' + i + '"]');

      if (!card) {
        card = document.createElement('div');
        card.className = 'race-card';
        card.dataset.i = i;
        card.innerHTML =
          '<div class="race-card-head">' +
            '<span class="race-rank"></span>' +
            '<span class="race-model"></span>' +
            '<span class="race-badges"></span>' +
            '<span class="race-time"></span>' +
          '</div>' +
          '<div class="race-progress"><i></i></div>' +
          '<div class="race-body md-body"><div class="typing-dots"><span></span><span></span><span></span></div></div>' +
          '<div class="race-stats"></div>' +
          '<div class="race-card-foot">' +
            '<button class="race-act" data-act="rerun" title="' + t('race.action.rerun') + '">' + icon('refresh') + '</button>' +
            '<button class="race-act" data-act="copy" title="' + t('race.action.copy') + '">' + icon('copy') + '</button>' +
            '<button class="race-act" data-act="read" title="' + t('race.action.read') + '">' + icon('volume') + '</button>' +
            '<button class="race-act race-pick" data-act="pick" title="' + t('race.action.pick') + '">' + icon('compare') + '</button>' +
            '<button class="btn-adopt" disabled>' + icon('check') + '<span>' + t('race.action.adopt') + '</span></button>' +
          '</div>';

        card.querySelector('.race-model').textContent = friendlyModel(lane.model);
        card.querySelector('[data-act="rerun"]').addEventListener('click', () => App.rerunLane(i));

        card.querySelector('[data-act="copy"]').addEventListener('click', () => {
          navigator.clipboard.writeText(lane.content).then(() => toast(t('toast.copied')));
        });

        card.querySelector('[data-act="read"]').addEventListener('click', () => {
          readAloud((lane.content || '').replace(/```[\s\S]*?```/g, ' code block omitted '));
        });

        card.querySelector('[data-act="pick"]').addEventListener('click', () => {
          card.classList.toggle('picked');
          syncCompareCount(gridElement);
        });

        card.querySelector('.btn-adopt').addEventListener('click', () => {
          const message = Chat.adoptRace(lane, opts.verdict && opts.verdict.winnerIndex === i ? opts.verdict : null);
          if (message) {
            renderMessages();
            renderSidebar();
            renderHud();
            toast(t('toast.adopted', { name: friendlyModel(lane.model) }));
          }
        });

        gridElement.appendChild(card);
      }

      const rank = ranked.findIndex((r) => r.idx === i);
      const body = card.querySelector('.race-body');
      const time = card.querySelector('.race-time');
      const stats = card.querySelector('.race-stats');
      const adopt = card.querySelector('.btn-adopt');
      const badgeWrap = card.querySelector('.race-badges');
      const progress = card.querySelector('.race-progress');

      card.classList.toggle('done', lane.done && !lane.error);
      card.classList.toggle('failed', !!lane.error);
      card.classList.toggle('winner', opts.verdict && opts.verdict.winnerIndex === i);
      card.classList.toggle('adopted', !!(opts.autoMsg && opts.autoMsg.model === lane.model));
      card.querySelector('.race-rank').textContent = rank >= 0 ? String(rank + 1) : '·';

      badgeWrap.innerHTML =
        (badges[i] || []).map(([iconName, label]) =>
          '<span class="race-badge">' + icon(iconName, 'stat-i') + label + '</span>').join('') +
        (opts.verdict && opts.verdict.winnerIndex === i ? '<span class="race-badge winner-badge">' + icon('crown', 'stat-i') + t('race.badge.winner') + '</span>' : '') +
        (opts.autoMsg && opts.autoMsg.model === lane.model ? '<span class="race-badge adopted-badge">' + icon('check', 'stat-i') + t('race.badge.adopted') + '</span>' : '');

      progress.classList.toggle('on', !lane.done && !lane.error);
      if (!lane.done && !lane.error) {
        const percent = lane.content ? Math.min(92, 12 + Math.round(Math.log10(lane.content.length + 1) * 26)) : 6;
        progress.querySelector('i').style.width = percent + '%';
      }

      /* Only rebuild the body when its content actually changed. */
      const hash = (lane.content || '').length + '|' + (lane.error || '') + '|' + (lane.done ? 1 : 0) + '|' + (opts.verdict && opts.verdict.winnerIndex === i ? 'w' : '');
      if (body.dataset.hash !== hash) {
        body.dataset.hash = hash;

        if (lane.error) {
          body.innerHTML = '<div class="msg-error">' + icon('alert', 'err-i') + '<span></span></div>';
          body.querySelector('span').textContent = lane.error;

          if (lane.content) {
            const partial = document.createElement('div');
            partial.className = 'race-partial';
            partial.textContent = t('race.partialBeforeError');
            body.appendChild(partial);

            const pre = document.createElement('div');
            pre.className = 'race-partial-body md-body';
            pre.innerHTML = MD.render(lane.content);
            body.appendChild(pre);
            enhanceCode(pre);
          }
        } else if (!lane.content) {
          body.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>';
        } else {
          body.innerHTML = MD.render(lane.content);
          enhanceCode(body);
        }
      }

      if (lane.ms != null) time.textContent = (lane.ms / 1000).toFixed(1) + 's';
      else if (!lane.done) time.textContent = '…';
      else time.textContent = t('race.stopped');

      const bits = [];
      if (lane.ttft != null) bits.push('<span class="stat" title="' + t('race.stat.ttft') + '">' + icon('bolt', 'stat-i') + (lane.ttft / 1000).toFixed(1) + 's ttft</span>');
      if (lane.tps) bits.push('<span class="stat" title="' + t('race.stat.tps') + '">' + icon('gauge', 'stat-i') + lane.tps + '/s</span>');
      if (lane.usage) {
        bits.push(
          '<span class="stat" title="' + t('race.stat.tokenHint', { prompt: (lane.usage.prompt || 0).toLocaleString(), completion: (lane.usage.completion || 0).toLocaleString() }) + '">' +
          icon('hash', 'stat-i') + (lane.usage.estimated ? '~' : '') + (lane.usage.total || lane.usage.completion).toLocaleString() + ' tok</span>'
        );
      }
      if (lane.stats) {
        bits.push(
          '<span class="stat" title="' + t('race.stat.textHint') + '">' + icon('text', 'stat-i') +
          t('unit.words', { n: lane.stats.words.toLocaleString() }) +
          '<em>' + t('unit.characters', { n: lane.stats.chars.toLocaleString() }) +
          (lane.stats.code ? ' · ' + t('unit.codeBlocks', { n: lane.stats.code }) : '') + '</em></span>'
        );
      }
      if (lane.cost != null) {
        bits.push('<span class="stat" title="' + t('race.stat.costHint') + '">' + icon('coin', 'stat-i') + Util.fmtCost(lane.cost) + '</span>');
      }
      stats.innerHTML = bits.join('');

      adopt.disabled = !(lane.done && lane.content && !lane.error) || !!opts.judging || !!opts.autoMsg;
      if (opts.autoMsg && opts.autoMsg.model === lane.model) {
        adopt.innerHTML = icon('check') + '<span>' + t('race.action.adopted') + '</span>';
      } else {
        adopt.innerHTML = icon('check') + '<span>' + t('race.action.adopt') + '</span>';
      }
    });

    syncCompareCount(gridElement);

    /* --- judge scorecard --- */
    const scorecard = grid.querySelector('.race-scorecard');
    const verdict = opts.verdict;

    if (verdict && !verdict.error && verdict.scores && Store.settings.race.scorecard && Object.keys(verdict.scores).length) {
      scorecard.style.display = '';

      const rows = Object.keys(verdict.scores).map((n) => {
        const score = verdict.scores[n];
        const laneIndex = verdict.order ? verdict.order[+n - 1] : null;
        const lane = laneIndex != null ? lanes[laneIndex] : null;
        const total = score.accuracy + score.completeness + score.clarity + score.instructions;
        return {
          name: lane ? friendlyModel(lane.model) : t('race.scorecard.candidate', { n }),
          score,
          total,
          winner: laneIndex === verdict.winnerIndex
        };
      }).sort((a, b) => b.total - a.total);

      const criteria = [
        ['accuracy', t('race.scorecard.accuracy')],
        ['completeness', t('race.scorecard.completeness')],
        ['clarity', t('race.scorecard.clarity')],
        ['instructions', t('race.scorecard.instructions')]
      ];

      scorecard.innerHTML =
        '<div class="sc-head">' + icon('crown', 'stat-i') + '<span>' + t('race.scorecard.title') + '</span>' +
        '<span class="sc-model">' + MD.esc(verdict.judgeModel || '') + '</span></div>' +
        '<div class="sc-table">' +
          '<div class="sc-row sc-row-head"><span class="sc-name">' + t('common.model') + '</span>' +
            criteria.map((c) => '<span class="sc-crit">' + c[1] + '</span>').join('') +
            '<span class="sc-total">' + t('common.total') + '</span></div>' +
          rows.map((r) =>
            '<div class="sc-row' + (r.winner ? ' sc-winner' : '') + '">' +
              '<span class="sc-name">' + MD.esc(r.name) + (r.winner ? ' ' + icon('crown', 'stat-i') : '') + '</span>' +
              criteria.map((c) =>
                '<span class="sc-crit"><b>' + r.score[c[0]] + '</b><span class="sc-bar"><i style="width:' +
                Math.max(0, Math.min(10, r.score[c[0]])) * 10 + '%"></i></span></span>'
              ).join('') +
              '<span class="sc-total">' + r.total + '/40</span>' +
            '</div>').join('') +
        '</div>';
    } else {
      scorecard.style.display = 'none';
    }

    /* --- verdict banner --- */
    const banner = grid.querySelector('.race-verdict');
    if (verdict) {
      banner.style.display = '';
      if (verdict.error) {
        banner.className = 'race-verdict error';
        banner.innerHTML = icon('alert', 'stat-i') + '<span>' + t('race.verdict.error', { error: MD.esc(verdict.error) }) + '</span>';
      } else {
        banner.className = 'race-verdict';
        banner.innerHTML =
          icon('crown', 'stat-i') +
          '<span><strong>' + MD.esc(friendlyModel(lanes[verdict.winnerIndex] ? lanes[verdict.winnerIndex].model : '')) + '</strong> ' +
          t('race.verdict.wins') + ' · ' + MD.esc(verdict.reason || t('race.verdict.defaultReason')) + '</span>' +
          '<span class="rv-actions"><button class="rs-btn" data-act="adopt-winner">' + icon('check') + '<span>' + t('race.verdict.adoptWinner') + '</span></button></span>';

        const adoptWinner = banner.querySelector('[data-act="adopt-winner"]');
        if (adoptWinner) {
          adoptWinner.addEventListener('click', () => {
            const lane = lanes[verdict.winnerIndex];
            const message = lane && Chat.adoptRace(lane, verdict);
            if (message) {
              renderMessages();
              renderSidebar();
              renderHud();
              toast(t('toast.winnerAdopted'));
            }
          });
        }
      }
    } else {
      banner.style.display = 'none';
    }

    scrollToBottom(true);
  }

  /** Enable the compare button once two lanes are marked. */
  function syncCompareCount(gridElement) {
    const picks = gridElement.querySelectorAll('.race-card.picked');
    const button = gridElement.closest('.race-wrap').querySelector('[data-act="compare"]');
    if (!button) return;
    button.classList.toggle('armed', picks.length >= 2);
    button.title = picks.length >= 2 ? t('race.compare.compareTwo') : t('race.compare.markTwo');
  }

  /** Remove the race grid from the message list. */
  function clearRaceGrid() {
    const grid = $('#messages .race-wrap');
    if (grid) grid.remove();
    raceVisible = false;
    raceLanes = null;
    raceOpts = {};
  }

  /* =====================================================================
   * Compare overlay
   * =================================================================== */

  /** Open the side-by-side comparison of two race lanes. */
  function openCompare(lanes) {
    const ok = lanes.map((l, i) => ({ l, i })).filter((x) => x.l.content && !x.l.error);
    if (ok.length < 2) { toast(t('race.compare.needTwo'), 'warn'); return; }

    const overlay = $('#compare-overlay');
    const prePicked = Array.prototype.slice
      .call($('#messages').querySelectorAll('.race-card.picked'))
      .map((c) => +c.dataset.i)
      .filter((i) => ok.some((x) => x.i === i))
      .slice(0, 2);

    const a = prePicked[0] != null ? prePicked[0] : ok[0].i;
    const b = prePicked[1] != null ? prePicked[1] : (ok[1] ? ok[1].i : ok[0].i);

    overlay.innerHTML =
      '<div class="modal-backdrop" data-close></div>' +
      '<div class="compare-panel" role="dialog" aria-label="' + t('race.compare.title') + '">' +
        '<div class="compare-head">' +
          '<div class="compare-title">' + icon('compare') + '<span>' + t('race.compare.title') + '</span></div>' +
          '<select class="cmp-sel" id="cmp-a"></select>' +
          '<span class="cmp-vs">' + t('race.compare.vs') + '</span>' +
          '<select class="cmp-sel" id="cmp-b"></select>' +
          '<button class="modal-x" data-close aria-label="' + t('common.close') + '">' + icon('x') + '</button>' +
        '</div>' +
        '<div class="compare-body" id="cmp-body"></div>' +
      '</div>';

    overlay.classList.add('open');

    const options = ok.map((x) => '<option value="' + x.i + '">' + MD.esc(friendlyModel(x.l.model)) + '</option>').join('');
    const selectA = overlay.querySelector('#cmp-a');
    const selectB = overlay.querySelector('#cmp-b');
    selectA.innerHTML = options;
    selectB.innerHTML = options;
    selectA.value = String(a);
    selectB.value = String(b);

    /** Draw the line diff between the two selected answers. */
    function drawDiff() {
      const indexA = +selectA.value;
      const indexB = +selectB.value;
      const laneA = lanes[indexA];
      const laneB = lanes[indexB];
      const body = overlay.querySelector('#cmp-body');

      if (indexA === indexB) {
        body.innerHTML = '<div class="cmp-same">' + t('race.compare.pickTwo') + '</div>';
        return;
      }

      const diff = Diff.lines(laneA.content, laneB.content);
      const statsA = Chat.analyze(laneA.content);
      const statsB = Chat.analyze(laneB.content);

      const summary =
        '<div class="cmp-summary">' +
          '<div class="cmp-col"><span class="cmp-model">' + MD.esc(friendlyModel(laneA.model)) + '</span>' +
            '<span class="cmp-m">' + (laneA.ms ? (laneA.ms / 1000).toFixed(1) + 's · ' : '') + (laneA.tps || 0) + '/s · ' +
            statsA.words + 'w · ' + ((laneA.usage && laneA.usage.total) || 0) + ' tok</span></div>' +
          '<div class="cmp-col cmp-col-b"><span class="cmp-model">' + MD.esc(friendlyModel(laneB.model)) + '</span>' +
            '<span class="cmp-m">' + (laneB.ms ? (laneB.ms / 1000).toFixed(1) + 's · ' : '') + (laneB.tps || 0) + '/s · ' +
            statsB.words + 'w · ' + ((laneB.usage && laneB.usage.total) || 0) + ' tok</span></div>' +
        '</div>' +
        '<div class="cmp-stats">' +
          '<span>' + icon('plus', 'stat-i') + t('race.compare.onlyIn', { n: diff.filter((d) => d.t === '+').length, model: MD.esc(friendlyModel(laneB.model)) }) + '</span>' +
          '<span>' + icon('x', 'stat-i') + t('race.compare.onlyIn', { n: diff.filter((d) => d.t === '-').length, model: MD.esc(friendlyModel(laneA.model)) }) + '</span>' +
          '<span>' + icon('check', 'stat-i') + t('race.compare.shared', { n: diff.filter((d) => d.t === '=').length }) + '</span>' +
        '</div>';

      const lines = diff.map((d) =>
        '<div class="cmp-line cmp-' + (d.t === '=' ? 'same' : d.t === '+' ? 'add' : 'del') + '">' +
          '<span class="cmp-sign">' + (d.t === '=' ? ' ' : d.t) + '</span>' +
          '<span class="cmp-text">' + MD.esc(d.text) + '</span></div>').join('');

      body.innerHTML = summary + '<div class="cmp-diff">' + lines + '</div>';
    }

    selectA.addEventListener('change', drawDiff);
    selectB.addEventListener('change', drawDiff);
    overlay.querySelectorAll('[data-close]').forEach((element) => element.addEventListener('click', closeCompare));
    drawDiff();
  }

  /** Close the compare overlay. */
  function closeCompare() { $('#compare-overlay').classList.remove('open'); }

  /* =====================================================================
   * Command palette
   * =================================================================== */

  /** Open the command palette. */
  function openPalette() {
    const palette = $('#palette');
    palette.innerHTML =
      '<div class="pal-backdrop" data-pal-close></div>' +
      '<div class="pal-panel">' +
        '<div class="pal-input-row">' + icon('search', 'pal-search-icon') +
        '<input class="pal-input" type="text" placeholder="' + t('palette.placeholder') + '" autocomplete="off"></div>' +
        '<div class="pal-list"></div>' +
        '<div class="pal-foot">' + t('palette.hint') + '</div>' +
      '</div>';

    palette.classList.add('open');
    document.body.classList.add('modal-open');

    const input = palette.querySelector('.pal-input');
    input.addEventListener('input', () => buildPaletteList(input.value));
    input.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        paletteIndex = Math.min(paletteIndex + 1, paletteItems.length - 1);
        highlightPalette();
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        paletteIndex = Math.max(paletteIndex - 1, 0);
        highlightPalette();
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        const item = paletteItems[paletteIndex];
        if (item) item.run();
      }
      if (event.key === 'Escape') closePalette();
    });

    palette.querySelector('[data-pal-close]').addEventListener('click', closePalette);
    buildPaletteList('');
    input.focus();
  }

  /** Rebuild the palette rows for a search term. */
  function buildPaletteList(query) {
    query = query.toLowerCase();
    paletteItems = [];

    const commands = [
      { icon: 'plus', label: t('palette.cmd.newChat'), run: () => { closePalette(); App.newChat(); } },
      { icon: 'gear', label: t('palette.cmd.settings'), run: () => { closePalette(); Settings.open(); } },
      {
        icon: 'sparkle',
        label: () => (Providers.ready('openrouter') ? t('palette.cmd.signedIn') : t('palette.cmd.signIn')),
        run: () => {
          closePalette();
          if (Providers.ready('openrouter')) Auth.signOut();
          else Auth.start();
        }
      },
      {
        icon: 'image',
        label: t('palette.cmd.generateImage'),
        run: () => {
          closePalette();
          if (!getImageMode()) setImageMode(true);
          const input = $('#composer-input');
          if (input) input.focus();
        }
      },
      {
        icon: 'globe',
        label: () => (Store.settings.webSearch === false ? t('palette.cmd.webOn') : t('palette.cmd.webOff')),
        run: () => { closePalette(); toggleWebSearch(); }
      },
      { icon: 'bars', label: t('palette.cmd.usage'), run: () => { closePalette(); Settings.open('usage'); } },
      { icon: 'tool', label: t('palette.cmd.toolbox'), run: () => { closePalette(); Settings.open('toolbox'); } },
      { icon: 'bookmark', label: t('palette.cmd.prompts'), run: () => { closePalette(); Settings.open('prompts'); } },
      { icon: 'star', label: t('palette.cmd.bookmarks'), run: () => { closePalette(); Settings.open('saved'); } },
      {
        icon: 'tag',
        label: () => t('palette.cmd.persona', { name: (persona() || {}).name || t('palette.cmd.personaDefault') }),
        run: () => { closePalette(); openPersonaMenu(); }
      },
      { icon: 'search', label: t('palette.cmd.find'), run: () => { closePalette(); openFind(); } },
      {
        icon: 'volume',
        label: t('palette.cmd.read'),
        run: () => {
          closePalette();
          const chat = Chat.active();
          const last = chat && [...chat.messages].reverse().find((m) => m.role === 'assistant' && m.content);
          if (last) readAloud(last.content.replace(/```[\s\S]*?```/g, ' code block omitted '));
          else toast(t('toast.nothingToReadYet'), 'warn');
        }
      },
      { icon: 'clip', label: t('palette.cmd.attach'), run: () => { closePalette(); $('#file-input').click(); } },
      {
        icon: 'bolt',
        label: () => (Store.settings.race.enabled ? t('palette.cmd.raceOff') : t('palette.cmd.raceOn')),
        run: () => {
          Store.setSetting('race.enabled', !Store.settings.race.enabled);
          renderModelChip();
          closePalette();
          toast(Store.settings.race.enabled ? t('toast.raceOn') : t('toast.raceOff'));
        }
      },
      {
        icon: 'maximize',
        label: () => (document.body.classList.contains('focus-mode') ? t('palette.cmd.focusOff') : t('palette.cmd.focusOn')),
        run: () => { closePalette(); App.toggleFocus(); }
      },
      { icon: 'contrast', label: t('palette.cmd.theme'), run: () => { cycleTheme(); closePalette(); } },
      {
        icon: 'download',
        label: t('palette.cmd.exportMd'),
        run: () => {
          closePalette();
          const chat = Chat.active();
          if (chat) exportChatMd(chat);
          else toast(t('toast.noChatOpen'));
        }
      },
      {
        icon: 'file',
        label: t('palette.cmd.exportHtml'),
        run: () => {
          closePalette();
          const chat = Chat.active();
          if (chat) exportChatHtml(chat);
          else toast(t('toast.noChatOpen'));
        }
      }
    ];

    for (const command of commands) {
      const label = typeof command.label === 'function' ? command.label() : command.label;
      if (!query || label.toLowerCase().includes(query)) {
        paletteItems.push({ icon: command.icon, label, kind: t('palette.kind.command'), run: command.run });
      }
    }

    for (const theme of CONFIG.themes) {
      const label = t('palette.cmd.themeNamed', { name: I18N.themeName(theme.id) });
      if (!query || label.toLowerCase().includes(query)) {
        paletteItems.push({
          icon: 'contrast',
          label,
          kind: t('palette.kind.theme'),
          run: () => {
            Store.setSetting('theme', theme.id);
            Store.setSetting('accentOverride', '');
            applyTheme();
            closePalette();
          }
        });
      }
    }

    for (const prompt of (Store.settings.promptLibrary || [])) {
      const label = t('palette.cmd.insertPrompt', { title: prompt.title });
      if (!query || label.toLowerCase().includes(query) || prompt.title.toLowerCase().includes(query)) {
        paletteItems.push({
          icon: 'bookmark',
          label,
          kind: t('palette.kind.prompt'),
          run: () => {
            closePalette();
            const input = $('#composer-input');
            input.value = (input.value ? input.value.replace(/\s+$/, '') + '\n' : '') + prompt.text;
            autoGrow(input);
            input.focus();
          }
        });
      }
    }

    for (const chat of Store.chats.slice().sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 50)) {
      if (!query || chat.title.toLowerCase().includes(query) || chat.messages.some((m) => (m.content || '').toLowerCase().includes(query))) {
        paletteItems.push({
          icon: 'chat',
          label: chat.title,
          kind: t('palette.kind.chat'),
          run: () => { closePalette(); openChat(chat.id); }
        });
      }
    }

    paletteIndex = 0;
    drawPalette();
  }

  /** Draw the palette rows. */
  function drawPalette() {
    const list = $('#palette .pal-list');
    if (!list) return;

    list.innerHTML = '';
    if (!paletteItems.length) {
      list.innerHTML = '<div class="pal-empty">' + t('palette.empty') + '</div>';
      return;
    }

    paletteItems.forEach((item, index) => {
      const row = document.createElement('button');
      row.className = 'pal-row' + (index === paletteIndex ? ' selected' : '');
      row.innerHTML = icon(item.icon, 'pal-icon') + '<span class="pal-label"></span><span class="pal-kind">' + item.kind + '</span>';
      row.querySelector('.pal-label').textContent = item.label;
      row.addEventListener('click', item.run);
      row.addEventListener('mousemove', () => { paletteIndex = index; highlightPalette(); });
      list.appendChild(row);
    });
  }

  /** Move the palette highlight. */
  function highlightPalette() {
    $$('#palette .pal-row').forEach((row, index) => row.classList.toggle('selected', index === paletteIndex));
    const selected = $('#palette .pal-row.selected');
    if (selected) selected.scrollIntoView({ block: 'nearest' });
  }

  /** Close the command palette. */
  function closePalette() {
    $('#palette').classList.remove('open');
    document.body.classList.remove('modal-open');
  }

  /* =====================================================================
   * Slash menu
   * =================================================================== */

  /** Draw the slash command menu. */
  function renderSlash(query) {
    const menu = $('#slash-menu');
    if (!menu) return;

    query = (query || '').toLowerCase();
    const items = (App.slashCommands ? App.slashCommands() : []).filter((c) => !query || c.cmd.startsWith(query));
    if (!items.length) { menu.classList.remove('open'); menu.innerHTML = ''; return; }

    menu.innerHTML = '';
    items.forEach((command) => {
      const button = document.createElement('button');
      button.className = 'slash-item';
      button.innerHTML = icon(command.icon, 'slash-i') + '<span class="slash-cmd">/' + command.cmd + '</span><span class="slash-desc"></span>';
      button.querySelector('.slash-desc').textContent = command.desc;
      button.addEventListener('mousedown', (event) => {
        event.preventDefault();
        command.run();
        const input = $('#composer-input');
        if (input) { input.value = ''; autoGrow(input); }
        hideSlash();
      });
      menu.appendChild(button);
    });

    menu.classList.add('open');
  }

  /** Hide the slash command menu. */
  function hideSlash() {
    const menu = $('#slash-menu');
    if (menu) { menu.classList.remove('open'); menu.innerHTML = ''; }
  }

  /* =====================================================================
   * Find in chat
   * =================================================================== */

  /** Open the find bar. */
  function openFind() {
    const bar = $('#chat-search');
    if (!bar) return;
    bar.classList.add('open');
    const input = $('#find-input');
    input.focus();
    input.select();
    highlightFind(input.value);
  }

  /** Close the find bar. */
  function closeFind() {
    const bar = $('#chat-search');
    if (!bar) return;
    bar.classList.remove('open');
    clearFind();
  }

  /** Remove every highlight. */
  function clearFind() {
    $$('#messages .find-hl').forEach((mark) => {
      const parent = mark.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(mark.textContent), mark);
      parent.normalize();
    });
    findMatches = [];
    findIdx = 0;
    updateFindCount();
  }

  /** Highlight every occurrence of a search term. */
  function highlightFind(query) {
    clearFind();
    query = (query || '').trim();
    if (query.length < 2) { updateFindCount(); return; }

    const root = $('#messages');
    if (!root) return;

    const needle = query.toLowerCase();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (node.parentElement && node.parentElement.closest('.find-hl, .race-wrap')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const nodes = [];
    let node;
    while ((node = walker.nextNode())) nodes.push(node);

    nodes.forEach((textNode) => {
      const text = textNode.nodeValue;
      const lower = text.toLowerCase();
      let i = 0;
      let index;
      const fragment = document.createDocumentFragment();

      while ((index = lower.indexOf(needle, i)) !== -1) {
        if (index > i) fragment.appendChild(document.createTextNode(text.slice(i, index)));
        const mark = document.createElement('mark');
        mark.className = 'find-hl';
        mark.textContent = text.slice(index, index + needle.length);
        fragment.appendChild(mark);
        findMatches.push(mark);
        i = index + needle.length;
      }

      if (i < text.length) fragment.appendChild(document.createTextNode(text.slice(i)));
      if (fragment.childNodes.length && textNode.parentNode) textNode.parentNode.replaceChild(fragment, textNode);
    });

    findIdx = 0;
    if (findMatches.length) jumpFind(0);
    else updateFindCount();
  }

  /** Move to the next or previous match. */
  function jumpFind(direction) {
    if (!findMatches.length) { updateFindCount(); return; }
    findMatches.forEach((m) => m.classList.remove('current'));
    findIdx = (findIdx + direction + findMatches.length) % findMatches.length;
    const current = findMatches[findIdx];
    current.classList.add('current');
    current.scrollIntoView({ block: 'center' });
    updateFindCount();
  }

  /** Update the "3 / 12" counter. */
  function updateFindCount() {
    const element = $('#find-count');
    if (element) element.textContent = findMatches.length ? (findIdx + 1) + ' / ' + findMatches.length : '0';
  }

  /* =====================================================================
   * Voice
   * =================================================================== */

  /** Start or stop dictation. */
  function voiceToggle() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const button = $('#voice-btn');

    if (!SpeechRecognition) { toast(t('toast.voiceUnavailable'), 'warn'); return; }
    if (recognizer) { try { recognizer.stop(); } catch (_) { /* already stopped */ } return; }

    const input = $('#composer-input');
    voiceBase = input.value ? input.value.replace(/\s+$/, '') + ' ' : '';

    const instance = new SpeechRecognition();
    recognizer = instance;
    instance.lang = navigator.language || 'en-US';
    instance.interimResults = true;
    instance.continuous = true;

    instance.onresult = (event) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) final += transcript;
        else interim += transcript;
      }
      input.value = voiceBase + final + interim;
      autoGrow(input);
    };

    instance.onerror = (event) => {
      toast(t('toast.voiceError', { reason: event.error || 'failed' }), 'error');
    };

    instance.onend = () => {
      recognizer = null;
      if (button) button.classList.remove('rec');
      autoGrow(input);
      toast(t('toast.voiceStopped'));
    };

    try {
      instance.start();
      if (button) button.classList.add('rec');
      toast(t('toast.listening'));
    } catch (_) {
      recognizer = null;
      toast(t('toast.voiceStartFailed'), 'error');
    }
  }

  /** Read a message aloud. */
  function readAloud(text) {
    if (!('speechSynthesis' in window)) { toast(t('toast.readAloudUnavailable'), 'warn'); return; }
    if (!text) { toast(t('toast.nothingToRead'), 'warn'); return; }

    stopAloud();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = Number(Store.settings.readAloudRate) || 1;
    utterance.onstart = () => document.body.classList.add('reading');
    utterance.onend = () => document.body.classList.remove('reading');
    utterance.onerror = () => document.body.classList.remove('reading');

    speechSynthesis.speak(utterance);
    toast(t('toast.readingAloud'));
  }

  /** Stop the read-aloud voice. */
  function stopAloud() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    document.body.classList.remove('reading');
  }

  /* =====================================================================
   * Composer
   * =================================================================== */

  /** Grow the composer textarea to fit its content. */
  function autoGrow(textarea) {
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 220) + 'px';
    renderDraftTokens();
  }

  /** Switch the send button between "send" and "stop". */
  function setSendMode(mode) {
    const button = $('#send-btn');
    if (!button) return;

    button.dataset.mode = mode;
    if (mode === 'stop') {
      button.innerHTML = icon('stop');
      button.title = t('app.stopButton');
      return;
    }

    const isImage = getImageMode();
    button.innerHTML = icon(isImage ? 'sparkle' : 'send');
    button.title = isImage ? t('app.generateImageButton') : t('app.sendButton');
    button.classList.toggle('img-send', isImage);
  }

  /* =====================================================================
   * Charts
   * =================================================================== */

  /**
   * Draw a vertical bar chart on a canvas.
   * @param {HTMLCanvasElement} canvas
   * @param {{label: string, v: number}[]} data
   * @param {{title?: string}} [opts]
   */
  function chartBars(canvas, data, opts) {
    if (!canvas) return;
    opts = opts || {};

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 320;
    const height = canvas.clientHeight || 130;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const css = getComputedStyle(document.documentElement);
    const accentA = css.getPropertyValue('--accent-a').trim() || '#6366f1';
    const accentB = css.getPropertyValue('--accent-b').trim() || '#22d3ee';
    const muted = css.getPropertyValue('--muted').trim() || '#8b8b9a';
    const line = css.getPropertyValue('--line-strong').trim() || 'rgba(255,255,255,.12)';

    const max = Math.max(1, ...data.map((d) => d.v));
    const padLeft = 4, padRight = 4, padTop = 16, padBottom = 20;
    const innerWidth = width - padLeft - padRight;
    const innerHeight = height - padTop - padBottom;

    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padLeft, Math.round(padTop + innerHeight) + 0.5);
    ctx.lineTo(width - padRight, Math.round(padTop + innerHeight) + 0.5);
    ctx.stroke();

    const count = data.length;
    const gap = count > 1 ? Math.max(1.5, Math.min(7, (innerWidth / count) * 0.28)) : 0;
    const barWidth = count ? (innerWidth - (count - 1) * gap) / count : innerWidth;

    data.forEach((d, i) => {
      const barHeight = d.v > 0 ? Math.max(3, (d.v / max) * innerHeight) : 0;
      const x = padLeft + i * (barWidth + gap);
      const y = padTop + innerHeight - barHeight;

      if (barHeight > 0) {
        const gradient = ctx.createLinearGradient(0, y, 0, padTop + innerHeight);
        gradient.addColorStop(0, accentA);
        gradient.addColorStop(1, accentB);
        ctx.fillStyle = gradient;
        ctx.fillRect(x, y, barWidth, barHeight);
      } else {
        ctx.fillStyle = line;
        ctx.fillRect(x, padTop + innerHeight - 1.5, barWidth, 1.5);
      }

      if (d.v > 0 && barWidth > 22) {
        ctx.fillStyle = muted;
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(Util.shortNum(d.v), x + barWidth / 2, Math.max(9, y - 4));
      }
    });

    ctx.fillStyle = muted;
    ctx.font = '9px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(data.length ? data[0].label.slice(5) : '', padLeft, height - 6);
    ctx.textAlign = 'right';
    ctx.fillText(data.length ? data[data.length - 1].label.slice(5) : '', width - padRight, height - 6);
    ctx.textAlign = 'center';
    ctx.fillText(opts.title || '', width / 2, height - 6);
    ctx.textAlign = 'left';
    ctx.fillText(t('chart.max', { n: Util.shortNum(max) }), padLeft, 10);
  }

  /**
   * Draw a horizontal bar chart on a canvas.
   * @param {HTMLCanvasElement} canvas
   * @param {{label: string, v: number, display?: string}[]} items
   */
  function chartHBars(canvas, items, opts) {
    if (!canvas) return;
    opts = opts || {};

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 320;
    const height = canvas.clientHeight || 150;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const css = getComputedStyle(document.documentElement);
    const accentA = css.getPropertyValue('--accent-a').trim() || '#6366f1';
    const accentB = css.getPropertyValue('--accent-b').trim() || '#22d3ee';
    const muted = css.getPropertyValue('--muted').trim() || '#8b8b9a';
    const line = css.getPropertyValue('--line').trim() || 'rgba(255,255,255,.1)';

    if (!items.length) {
      ctx.fillStyle = muted;
      ctx.font = '11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(t('chart.noData'), width / 2, height / 2);
      return;
    }

    const max = Math.max(1, ...items.map((i) => i.v));
    const labelWidth = Math.min(150, Math.round(width * 0.42));
    const rowHeight = Math.min(30, (height - 6) / items.length);

    items.forEach((item, i) => {
      const y = 4 + i * rowHeight;
      const barHeight = Math.max(8, rowHeight - 12);

      ctx.fillStyle = muted;
      ctx.font = '10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, 0, y + barHeight - 1);

      const barX = labelWidth + 6;
      const barWidth = Math.max(2, ((width - barX - 46) * item.v) / max);

      ctx.fillStyle = line;
      ctx.fillRect(barX, y, width - barX - 46, barHeight);

      const gradient = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
      gradient.addColorStop(0, accentA);
      gradient.addColorStop(1, accentB);
      ctx.fillStyle = gradient;
      ctx.fillRect(barX, y, barWidth, barHeight);

      ctx.fillStyle = muted;
      ctx.textAlign = 'right';
      ctx.fillText(item.display != null ? item.display : Util.shortNum(item.v), width, y + barHeight - 1);
    });

    ctx.textAlign = 'left';
  }

  /* =====================================================================
   * Donation
   * =================================================================== */

  /** Copy a donation address to the clipboard. */
  function copyText(text) {
    const fallback = () => {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        textarea.remove();
        toast(t('toast.addressCopied'));
      } catch (_) {
        toast(t('toast.copyFailed'), 'warn');
      }
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(t('toast.addressCopied'))).catch(fallback);
    } else {
      fallback();
    }
  }

  /** Open the "buy a coffee" dialog. */
  function openDonate() {
    const overlay = $('#donate-overlay');
    const donate = CONFIG.donate;

    overlay.innerHTML =
      '<div class="modal-backdrop" data-dclose></div>' +
      '<div class="donate-panel" role="dialog" aria-label="' + t('donate.title') + '">' +
        '<button class="modal-x donate-x" data-dclose aria-label="' + t('common.close') + '">' + icon('x') + '</button>' +
        '<div class="donate-head">' + icon('coffee', 'donate-head-i') + '<span>' + t('donate.title') + '</span></div>' +
        '<p class="donate-note"></p>' +
        '<div class="donate-opts"></div>' +
        '<div class="donate-qr"></div>' +
      '</div>';

    overlay.querySelector('.donate-note').textContent = donate.notice;

    const options = overlay.querySelector('.donate-opts');
    const qrWrap = overlay.querySelector('.donate-qr');

    /** Show the QR code and address of one payment channel. */
    function showChannel(channel) {
      options.querySelectorAll('.donate-opt').forEach((b) => b.classList.toggle('active', b.dataset.id === channel.id));
      qrWrap.innerHTML = '';

      const image = document.createElement('img');
      image.className = 'donate-img';
      image.src = channel.qr;
      image.alt = t('donate.qrAlt', { name: channel.name });

      const address = document.createElement('div');
      address.className = 'donate-addr';
      address.textContent = channel.address;

      const copy = document.createElement('button');
      copy.className = 'btn-ghost btn-sm';
      copy.innerHTML = icon('copy', 'btn-i') + '<span>' + t('donate.copyAddress') + '</span>';
      copy.addEventListener('click', () => copyText(channel.address));

      const hint = document.createElement('div');
      hint.className = 'donate-hint';
      hint.textContent = t('donate.networkHint', { network: channel.name });

      qrWrap.append(image, address, copy, hint);
    }

    donate.channels.forEach((channel) => {
      const button = document.createElement('button');
      button.className = 'donate-opt';
      button.dataset.id = channel.id;
      button.innerHTML = icon('coin', 'donate-opt-i') + '<span></span>';
      button.querySelector('span').textContent = channel.name;
      button.addEventListener('click', () => showChannel(channel));
      options.appendChild(button);
    });

    showChannel(donate.channels[0]);

    overlay.classList.add('open');
    overlay.querySelectorAll('[data-dclose]').forEach((element) => element.addEventListener('click', closeDonate));
  }

  /** Close the donation dialog. */
  function closeDonate() {
    const overlay = $('#donate-overlay');
    overlay.classList.remove('open');
    overlay.innerHTML = '';
  }

  /* =====================================================================
   * Mobile
   * =================================================================== */

  /** Open the sidebar drawer on small screens. */
  function openMobileSidebar() { $('#app').classList.add('sidebar-open'); }

  /** Close the sidebar drawer on small screens. */
  function closeMobileSidebar() { $('#app').classList.remove('sidebar-open'); }

  /* =====================================================================
   * Brand mark
   * =================================================================== */

  /* The round orbit mark - kept round on purpose, it is the one circle in a
     squared design language. */
  const LOGO_SVG =
    '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="gog" x1="0" y1="0" x2="64" y2="64">' +
      '<stop offset="0" stop-color="var(--accent-a)"/><stop offset="1" stop-color="var(--accent-b)"/>' +
      '</linearGradient></defs>' +
      '<circle cx="32" cy="32" r="26" stroke="url(#gog)" stroke-width="2.6" fill="none"/>' +
      '<ellipse cx="32" cy="32" rx="27" ry="9.5" stroke="url(#gog)" stroke-width="1.5" opacity=".5" transform="rotate(-24 32 32)" fill="none"/>' +
      '<ellipse cx="32" cy="32" rx="27" ry="9.5" stroke="url(#gog)" stroke-width="1.1" opacity=".28" transform="rotate(38 32 32)" fill="none"/>' +
      '<circle cx="55" cy="20" r="3" fill="url(#gog)"/>' +
      '<text x="32" y="39.5" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="19" fill="url(#gog)">GO</text>' +
    '</svg>';

  const LOGO_IMG = '<img class="brand-img" src="assets/img/araspacez.png" alt="AraSpaceZ logo">';

  /* =====================================================================
   * Public API
   * =================================================================== */
  return {
    $, $$, toast, beep, applyTheme, cycleTheme, friendlyModel, fmtSize: Util.fmtSize,
    fmtCost: Util.fmtCost, shortNum: Util.shortNum,
    renderSidebar, renderMessages, renderModelChip, renderStatus, renderHud, renderSideUsage,
    openModelPicker, closeModelPicker, toggleChatMenu, exportChatMd, exportRace, exportChatHtml,
    updateStreaming, finalizeStreaming, showTyping, hideTyping,
    renderRaceGrid, clearRaceGrid, autoGrow, setSendMode,
    openPalette, closePalette, setPending, getPending, clearPending, renderPending, addFiles, renderDraftTokens,
    openMobileSidebar, closeMobileSidebar, openChat, updateScrollBtn, scrollToBottom,
    openFind, closeFind, highlightFind, jumpFind,
    setImageMode, getImageMode, toggleImageMode, fillImageModels, renderWebBtn, toggleWebSearch,
    setVideoMode, getVideoMode, toggleVideoMode, fillVideoModels,
    voiceToggle, readAloud, stopAloud,
    renderSlash, hideSlash,
    openCompare, closeCompare, chartBars, chartHBars, refreshIcons, forkAt,
    openDonate, closeDonate,
    openPersonaMenu, renderPersonaBtn, persona, switchChatRelative, jumpToMessage,
    getRaceLanes: () => raceLanes,
    getRaceOpts: () => raceOpts,
    LOGO_SVG, LOGO_IMG, icon,
    setSearch(query) { searchQuery = query; renderSidebar(); }
  };
})();
