/**
 * AraSpaceZ · GO - bootstrap
 * -----------------------------------------------------------------------------
 * Wires the interface together and owns the things that belong to the shell
 * rather than to a single view:
 *
 *   - the composer and the send pipeline (chat, image, video, race),
 *   - slash commands,
 *   - global keyboard shortcuts,
 *   - drag & drop and paste attachments,
 *   - focus mode,
 *   - cross-tab synchronisation,
 *   - the Konami code.
 *
 * @module ui/app
 * @global App
 */
window.App = (function () {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.prototype.slice.call(document.querySelectorAll(selector));
  const t = (key, params) => I18N.t(key, params);

  /** Lanes of the race currently on screen. */
  let raceLanes = null;

  /**
   * The handlers every streaming call reports through.
   * The UI layer reacts to these; the engine never touches the DOM.
   */
  const streamHandlers = {
    onUserEcho() {
      UI.renderMessages();
      UI.renderSidebar();
      UI.renderModelChip();
      UI.renderHud();
    },
    onAssistantStart(chat, message) {
      UI.hideTyping();
      if (message.kind !== 'image') UI.showTyping(message.model);
      UI.setSendMode('stop');
      UI.renderHud();
    },
    onAssistantDelta(message, full) {
      UI.hideTyping();
      UI.updateStreaming(message, full);
    },
    onAssistantDone(chat, message) {
      UI.hideTyping();
      UI.finalizeStreaming();
      UI.setSendMode('send');
      UI.renderMessages();
      UI.renderSidebar();
      UI.renderHud();
      UI.beep('done');
    },
    onError(error) {
      UI.hideTyping();
      UI.setSendMode('send');
      UI.toast(error.message, 'error');
    },
    onFinally() { UI.setSendMode('send'); }
  };

  /* =====================================================================
   * Sending
   * =================================================================== */

  /**
   * Why the message cannot be sent right now, or null when it can.
   *
   * Checked before the composer is cleared, so a blocked send never discards
   * what the user typed.
   */
  function sendBlocker() {
    if (UI.getImageMode() || UI.getVideoMode()) {
      if (Store.settings.activeProvider === 'local') return t('error.mediaNeedsOpenRouter');
      if (!Providers.ready('openrouter')) return t('error.mediaNeedsKey');
      return null;
    }

    const providerId = Store.settings.activeProvider;
    if (!Providers.ready(providerId)) {
      return t('error.noApiKey', { name: Providers.providerConfig(providerId).name });
    }
    if (!Providers.activeModel(providerId)) return t('error.noModelSelected');
    return null;
  }

  /** Send whatever is in the composer. */
  function submit() {
    const input = $('#composer-input');
    const text = input.value.trim();
    const attachments = UI.getPending().slice();

    if ((!text && !attachments.length) || Chat.isBusy()) return;

    const blocked = sendBlocker();
    if (blocked) { UI.toast(blocked, 'error'); input.focus(); return; }

    input.value = '';
    Store.setDraft(Chat.getActiveId(), '');
    UI.autoGrow(input);
    UI.clearPending();
    UI.clearRaceGrid();
    UI.hideSlash();
    UI.beep('send');

    const staged = attachments.length ? attachments : undefined;

    /* --- image generation mode --- */
    if (UI.getImageMode() && text && !staged) {
      Chat.generateImage(text, streamHandlers);
      return;
    }

    /* --- video generation mode --- */
    if (UI.getVideoMode() && text && !staged) {
      Chat.generateVideo(text, streamHandlers);
      return;
    }

    /* --- normal chat or a race --- */
    if (Store.settings.race.enabled) {
      let lanes = null;
      let verdict = null;
      let judging = false;
      const paint = (extra) => UI.renderRaceGrid(lanes, Object.assign({ verdict, judging }, extra || {}));

      Chat.race(text, Object.assign({}, streamHandlers, {
        onRaceStart(chat, list) {
          lanes = list;
          raceLanes = list;
          verdict = null;
          judging = false;
          UI.setSendMode('stop');
          paint();
        },
        onRaceDelta() { if (lanes) paint(); },
        onJudgeStart() { judging = true; if (lanes) paint(); },
        onJudgeDone(list, result) { verdict = result; judging = false; if (lanes) paint(); },
        onRaceDone(chat, list, info) {
          lanes = list;
          raceLanes = list;
          judging = false;
          if (info && info.verdict) verdict = info.verdict;
          paint({ autoMsg: info && info.autoMsg });
          UI.setSendMode('send');
          UI.renderSidebar();
          UI.renderMessages();
          UI.renderHud();
          UI.beep('done');
        }
      }), staged);
    } else {
      Chat.send(text, streamHandlers, staged);
    }
  }

  /** Throw away the last answer and ask again. */
  function regenerate() {
    if (Chat.isBusy()) return;
    UI.clearRaceGrid();
    Chat.regenerate(streamHandlers);
  }

  /** Resume an answer that was cut off. */
  function continueAt(index) {
    UI.clearRaceGrid();
    Chat.continueFrom(index, streamHandlers);
  }

  /** Start a new conversation. */
  function newChat() {
    if (Chat.isBusy()) { UI.toast(t('toast.busyStopFirst'), 'warn'); return; }
    UI.clearRaceGrid();
    Chat.newChat();
    UI.renderSidebar();
    UI.renderMessages();
    UI.renderModelChip();
    UI.renderHud();
    $('#composer-input').focus();
  }

  /* =====================================================================
   * Race helpers
   * =================================================================== */

  /** Run a single lane of the race again. */
  function rerunLane(index) {
    if (Chat.isBusy()) { UI.toast(t('toast.busyWaitRun'), 'warn'); return; }
    Chat.rerunLane(index, {
      onRaceDelta() {
        const lanes = UI.getRaceLanes();
        if (lanes) UI.renderRaceGrid(lanes, UI.getRaceOpts());
      },
      onRerunDone() {
        const lanes = UI.getRaceLanes();
        if (lanes) UI.renderRaceGrid(lanes, UI.getRaceOpts());
        UI.renderHud();
        UI.toast(t('toast.laneRerunDone'));
      }
    });
  }

  /** Merge every lane of a race into one consensus answer. */
  function consensus(lanes) {
    if (Chat.isBusy()) { UI.toast(t('toast.busyWaitRun'), 'warn'); return; }
    const list = lanes || UI.getRaceLanes() || raceLanes;
    if (!list) { UI.toast(t('toast.noRaceToMerge'), 'warn'); return; }

    UI.toast(t('toast.consensusMerging'));
    Chat.consensus(list, Object.assign({}, streamHandlers, {
      onConsensusStart() { UI.setSendMode('stop'); UI.hideTyping(); },
      onConsensusDelta(message, full) { UI.updateStreaming(message, full); },
      onConsensusDone() {
        UI.setSendMode('send');
        UI.finalizeStreaming();
        UI.renderMessages();
        UI.renderSidebar();
        UI.renderHud();
        UI.beep('done');
        UI.toast(t('toast.consensusReady'));
      }
    }));
  }

  /* =====================================================================
   * Prompt enhancer
   * =================================================================== */

  /** Rewrite the draft prompt into a sharper one using the active model. */
  async function enhancePrompt() {
    const textarea = $('#composer-input');
    const text = textarea.value.trim();

    if (!text) { UI.toast(t('toast.promptEmpty'), 'warn'); return; }
    if (Chat.isBusy()) { UI.toast(t('toast.promptBusy'), 'warn'); return; }

    const button = $('#enhance-btn');
    button.disabled = true;
    button.classList.add('busy');
    UI.toast(t('toast.promptPolishing'));

    try {
      const providerId = Store.settings.activeProvider;
      if (!Providers.ready(providerId)) {
        throw new Error(t('error.noApiKeyShort', { name: Providers.providerConfig(providerId).name }));
      }
      const model = Providers.activeModel(providerId);
      if (!model) throw new Error(t('error.noModelSelectedShort'));

      const res = await Providers.chat({
        providerId,
        model,
        messages: [
          { role: 'system', content: CONFIG.enhancerPrompt },
          { role: 'user', content: text }
        ],
        extra: { temperature: 0.5 },
        signal: null,
        onDelta: null
      });

      textarea.value = (res.content || '').trim() || text;
      UI.autoGrow(textarea);
      UI.toast(t('toast.promptPolished'));
    } catch (error) {
      UI.toast(error.message, 'error');
    } finally {
      button.disabled = false;
      button.classList.remove('busy');
    }
  }

  /* =====================================================================
   * Focus mode
   * =================================================================== */

  /** Dim everything except the active conversation. */
  function toggleFocus() {
    const on = document.body.classList.toggle('focus-mode');
    $('#focus-btn').classList.toggle('active', on);
    $('#focus-btn').innerHTML = UI.icon(on ? 'minimize' : 'maximize');
    UI.toast(on ? t('toast.focusOn') : t('toast.focusOff'));
  }

  /* =====================================================================
   * Slash commands
   * =================================================================== */

  /** Every slash command, in the order they appear in the menu. */
  const SLASH = [
    { cmd: 'new', icon: 'plus', desc: t('slash.new'), run: () => newChat() },
    { cmd: 'race', icon: 'bolt', desc: t('slash.race'), run: () => {
      const next = !Store.settings.race.enabled;
      Store.setSetting('race.enabled', next);
      UI.renderModelChip();
      UI.toast(next ? t('toast.raceOn') : t('toast.raceOff'));
    } },
    { cmd: 'stats', icon: 'bars', desc: t('slash.stats'), run: () => Settings.open('usage') },
    { cmd: 'settings', icon: 'gear', desc: t('slash.settings'), run: () => Settings.open() },
    { cmd: 'prompts', icon: 'bookmark', desc: t('slash.prompts'), run: () => Settings.open('prompts') },
    { cmd: 'toolbox', icon: 'tool', desc: t('slash.toolbox'), run: () => Settings.open('toolbox') },
    { cmd: 'model', icon: 'layers', desc: t('slash.model'), run: () => UI.openModelPicker() },
    { cmd: 'image', icon: 'image', desc: t('slash.image'), run: () => UI.toggleImageMode() },
    { cmd: 'video', icon: 'play', desc: t('slash.video'), run: () => UI.toggleVideoMode() },
    { cmd: 'web', icon: 'globe', desc: t('slash.web'), run: () => UI.toggleWebSearch() },
    { cmd: 'signin', icon: 'sparkle', desc: t('slash.signin'), run: () => {
      if (Providers.ready('openrouter')) UI.toast(t('toast.alreadySignedIn', { provider: 'OpenRouter' }));
      else Auth.start();
    } },
    { cmd: 'yomi', icon: 'bolt', desc: t('slash.yomi'), run: () => {
      if (Providers.ready('yomi')) UI.toast(t('toast.alreadySignedIn', { provider: 'Yomi API' }));
      else Yomi.start();
    } },
    { cmd: 'siliconflow', icon: 'cpu', desc: t('slash.siliconflow'), run: () => {
      if (Providers.ready('siliconflow')) UI.toast(t('toast.alreadySignedIn', { provider: 'SiliconFlow' }));
      else Silicon.start();
    } },
    { cmd: 'theme', icon: 'contrast', desc: t('slash.theme'), run: () => UI.cycleTheme() },
    { cmd: 'attach', icon: 'clip', desc: t('slash.attach'), run: () => $('#file-input').click() },
    { cmd: 'find', icon: 'search', desc: t('slash.find'), run: () => UI.openFind() },
    { cmd: 'read', icon: 'volume', desc: t('slash.read'), run: () => {
      const chat = Chat.active();
      const last = chat && [...chat.messages].reverse().find((m) => m.role === 'assistant' && m.content);
      if (last) UI.readAloud(last.content.replace(/```[\s\S]*?```/g, ' code block omitted '));
      else UI.toast(t('toast.nothingToReadYet'), 'warn');
    } },
    { cmd: 'export', icon: 'download', desc: t('slash.export'), run: () => {
      const chat = Chat.active();
      if (chat) UI.exportChatMd(chat);
      else UI.toast(t('toast.noChatOpen'));
    } },
    { cmd: 'html', icon: 'file', desc: t('slash.html'), run: () => {
      const chat = Chat.active();
      if (chat) UI.exportChatHtml(chat);
      else UI.toast(t('toast.noChatOpen'));
    } },
    { cmd: 'pin', icon: 'star', desc: t('slash.pin'), run: () => {
      const chat = Chat.active();
      if (!chat) { UI.toast(t('toast.noChatOpen')); return; }
      const on = Chat.togglePin(chat.id);
      UI.renderSidebar();
      UI.toast(on ? t('toast.pinned', { title: chat.title }) : t('toast.unpinned', { title: chat.title }));
    } },
    { cmd: 'persona', icon: 'tag', desc: t('slash.persona'), run: () => UI.openPersonaMenu() },
    { cmd: 'saved', icon: 'bookmark', desc: t('slash.saved'), run: () => Settings.open('saved') },
    { cmd: 'clear', icon: 'trash', desc: t('slash.clear'), run: () => {
      const chat = Chat.active();
      if (!chat) return;
      if (!confirm(t('confirm.clearMessages', { title: chat.title }))) return;
      Chat.clearMessages();
      UI.clearRaceGrid();
      UI.renderSidebar();
      UI.renderMessages();
      UI.renderModelChip();
      UI.renderHud();
      UI.toast(t('toast.chatCleared'));
    } },
    { cmd: 'focus', icon: 'maximize', desc: t('slash.focus'), run: () => toggleFocus() },
    { cmd: 'stop', icon: 'stop', desc: t('slash.stop'), run: () => Chat.stop() },
    { cmd: 'cloud', icon: 'shield', desc: t('slash.cloud'), run: () => {
      Store.setSetting('activeProvider', 'openrouter');
      UI.renderModelChip(); UI.renderStatus();
      UI.toast(t('toast.sourceCloud'));
    } },
    { cmd: 'local', icon: 'cpu', desc: t('slash.local'), run: () => {
      Store.setSetting('activeProvider', 'local');
      UI.renderModelChip(); UI.renderStatus();
      UI.toast(t('toast.sourceLocal'));
    } },
    { cmd: 'coffee', icon: 'coffee', desc: t('slash.coffee'), run: () => UI.openDonate() },
    { cmd: 'help', icon: 'info', desc: t('slash.help'), run: () => Settings.open('about') }
  ];

  /** The slash command list. */
  function slashCommands() { return SLASH; }

  /* =====================================================================
   * Easter egg
   * =================================================================== */

  let konamiPosition = 0;

  /** Track the Konami code; the app is never mentioned, it just appears. */
  function konami(event) {
    const expected = CONFIG.KONAMI[konamiPosition];
    if (event.key === expected || (event.key && event.key.toLowerCase() === expected.toLowerCase())) {
      konamiPosition++;
    } else {
      konamiPosition = 0;
    }

    if (konamiPosition !== CONFIG.KONAMI.length) return;

    konamiPosition = 0;
    document.body.classList.add('go-mode');

    const banner = document.createElement('div');
    banner.className = 'go-mode-banner';
    banner.innerHTML = UI.icon('bolt', 'banner-i') + '<span>' + t('app.goModeUnlocked') + '</span>';
    document.body.appendChild(banner);

    requestAnimationFrame(() => banner.classList.add('show'));
    setTimeout(() => {
      banner.classList.remove('show');
      setTimeout(() => banner.remove(), 600);
    }, 4000);
  }

  /* =====================================================================
   * Attachments
   * =================================================================== */

  /** Wire the attach button, drag & drop and clipboard paste. */
  function wireAttachments() {
    const fileInput = $('#file-input');

    $('#attach-btn').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      UI.addFiles(fileInput.files);
      fileInput.value = '';
    });

    let dragDepth = 0;
    const overlay = $('#drop-overlay');
    const show = () => overlay.classList.add('show');
    const hide = () => { dragDepth = 0; overlay.classList.remove('show'); };

    window.addEventListener('dragenter', (event) => {
      if (!event.dataTransfer || !Array.prototype.slice.call(event.dataTransfer.types || []).includes('Files')) return;
      event.preventDefault();
      dragDepth++;
      show();
    });

    window.addEventListener('dragover', (event) => {
      if (!event.dataTransfer || !Array.prototype.slice.call(event.dataTransfer.types || []).includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    });

    window.addEventListener('dragleave', (event) => {
      if (event.clientX === 0 && event.clientY === 0) { hide(); return; }
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) hide();
    });

    window.addEventListener('drop', (event) => {
      if (!event.dataTransfer || !event.dataTransfer.files || !event.dataTransfer.files.length) return;
      event.preventDefault();
      hide();
      UI.addFiles(event.dataTransfer.files);
    });

    document.addEventListener('paste', (event) => {
      const target = event.target;
      if (target && (target.closest('#settings-modal') || target.closest('#palette'))) return;

      const items = Array.prototype.slice.call((event.clipboardData && event.clipboardData.items) || []);
      const files = items.map((it) => (it.kind === 'file' ? it.getAsFile() : null)).filter(Boolean);

      if (files.length) {
        event.preventDefault();
        UI.addFiles(files);
      }
    });
  }

  /* =====================================================================
   * Boot
   * =================================================================== */

  /** Wire everything up. Called once the DOM is ready. */
  function init() {
    /* Fill the static markup with the active language before the first paint. */
    try { I18N.apply(document); } catch (_) { /* the markup stays untranslated */ }

    /* An OAuth redirect (?code=) lands here first. */
    try { Auth.finishFromUrl(); } catch (_) { /* no redirect in progress */ }

    UI.refreshIcons();
    UI.applyTheme();

    const chats = Store.chats.slice().sort((a, b) => b.updatedAt - a.updatedAt);
    if (chats.length) Chat.setActive(chats[0].id);

    /* --- sidebar --- */
    $('#brand-logo').innerHTML = UI.LOGO_SVG;
    $('#new-chat-btn').addEventListener('click', newChat);
    $('#sidebar-search').addEventListener('input', (event) => UI.setSearch(event.target.value));
    $('#open-settings').addEventListener('click', () => Settings.open());
    $('#donate-btn').addEventListener('click', () => UI.openDonate());
    $('#mobile-close').addEventListener('click', UI.closeMobileSidebar);
    $('#hamburger').addEventListener('click', UI.openMobileSidebar);
    $('#mobile-backdrop').addEventListener('click', UI.closeMobileSidebar);

    /* --- top bar --- */
    $('#model-chip').addEventListener('click', UI.openModelPicker);
    $('#race-btn').addEventListener('click', () => {
      const next = !Store.settings.race.enabled;
      Store.setSetting('race.enabled', next);
      UI.renderModelChip();
      UI.toast(next ? t('toast.raceOn') : t('toast.raceOff'));
    });
    $('#palette-btn').addEventListener('click', UI.openPalette);
    $('#chat-menu-btn').addEventListener('click', () => UI.toggleChatMenu());
    $('#hud-chip').addEventListener('click', () => Settings.open('usage'));
    $('#find-btn').addEventListener('click', () => {
      const bar = $('#chat-search');
      if (bar.classList.contains('open')) UI.closeFind();
      else UI.openFind();
    });
    $('#focus-btn').addEventListener('click', toggleFocus);

    /* --- find bar --- */
    $('#find-input').addEventListener('input', (event) => UI.highlightFind(event.target.value));
    $('#find-input').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); UI.jumpFind(event.shiftKey ? -1 : 1); }
      if (event.key === 'Escape') { event.preventDefault(); UI.closeFind(); }
    });
    $('#find-prev').addEventListener('click', () => UI.jumpFind(-1));
    $('#find-next').addEventListener('click', () => UI.jumpFind(1));
    $('#find-close').addEventListener('click', () => UI.closeFind());

    /* --- composer --- */
    const input = $('#composer-input');

    input.addEventListener('input', () => {
      UI.autoGrow(input);
      Store.setDraft(Chat.getActiveId(), input.value.trim());
      const value = input.value;
      if (value.startsWith('/') && !value.includes('\n') && value.length < 40) UI.renderSlash(value.slice(1));
      else UI.hideSlash();
    });

    input.addEventListener('keydown', (event) => {
      const slashOpen = $('#slash-menu') && $('#slash-menu').classList.contains('open');

      if (slashOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Tab')) {
        event.preventDefault();
        const items = $$('#slash-menu .slash-item');
        if (!items.length) return;
        let index = items.findIndex((x) => x.classList.contains('active'));
        if (event.key === 'ArrowUp') index = index <= 0 ? items.length - 1 : index - 1;
        else index = index >= items.length - 1 ? 0 : index + 1;
        items.forEach((x, n) => x.classList.toggle('active', n === index));
        return;
      }

      if (slashOpen && event.key === 'Enter' && !event.shiftKey) {
        const items = $$('#slash-menu .slash-item');
        const active = items.find((x) => x.classList.contains('active')) || items[0];
        if (active) { event.preventDefault(); active.dispatchEvent(new Event('mousedown')); }
        return;
      }

      if (event.key === 'Enter' && !event.shiftKey && Store.settings.sendOnEnter) {
        event.preventDefault();
        submit();
      } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !Store.settings.sendOnEnter) {
        event.preventDefault();
        submit();
      } else if (event.key === 'Escape') {
        UI.hideSlash();
      }
    });

    $('#send-btn').addEventListener('click', () => {
      if ($('#send-btn').dataset.mode === 'stop') Chat.stop();
      else submit();
    });
    $('#enhance-btn').addEventListener('click', enhancePrompt);
    $('#persona-btn').addEventListener('click', () => UI.openPersonaMenu());
    UI.renderPersonaBtn();
    $('#image-mode-btn').addEventListener('click', () => UI.toggleImageMode());

    const videoModeButton = $('#video-mode-btn');
    if (videoModeButton) videoModeButton.addEventListener('click', () => UI.toggleVideoMode());

    $('#web-btn').addEventListener('click', () => UI.toggleWebSearch());

    /* --- media model selectors --- */
    const imageModel = $('#image-model');
    if (imageModel) {
      imageModel.addEventListener('change', () => {
        if (!imageModel.value) return;
        Store.setSetting('imageModel', imageModel.value);
      });
    }

    const imageAspect = $('#image-aspect');
    if (imageAspect) {
      imageAspect.value = Store.settings.imageAspect || 'auto';
      imageAspect.addEventListener('change', () => Store.setSetting('imageAspect', imageAspect.value));
    }

    const imageRefresh = $('#image-refresh');
    if (imageRefresh) imageRefresh.addEventListener('click', () => UI.fillImageModels(true));

    const videoModel = $('#video-model');
    if (videoModel) {
      videoModel.addEventListener('change', () => {
        if (!videoModel.value) return;
        Store.setSetting('videoModel', videoModel.value);
      });
    }

    const videoAspect = $('#video-aspect');
    if (videoAspect) {
      videoAspect.value = Store.settings.videoAspect || '16:9';
      videoAspect.addEventListener('change', () => Store.setSetting('videoAspect', videoAspect.value));
    }

    const videoDuration = $('#video-duration');
    if (videoDuration) {
      videoDuration.value = String(Store.settings.videoDuration || '5');
      videoDuration.addEventListener('change', () => Store.setSetting('videoDuration', videoDuration.value));
    }

    const videoRefresh = $('#video-refresh');
    if (videoRefresh) videoRefresh.addEventListener('click', () => UI.fillVideoModels(true));

    UI.renderWebBtn();
    if (Store.settings.imageMode) UI.setImageMode(true);
    if (Store.settings.videoMode) UI.setVideoMode(true);

    const voiceButton = $('#voice-btn');
    if (!Store.settings.voice && voiceButton) voiceButton.style.display = 'none';
    if (voiceButton) voiceButton.addEventListener('click', () => UI.voiceToggle());

    wireAttachments();

    /* --- scrolling --- */
    $('#messages').addEventListener('scroll', UI.updateScrollBtn);
    $('#scroll-bottom').addEventListener('click', () => UI.scrollToBottom(true));

    /* --- global shortcuts --- */
    document.addEventListener('keydown', (event) => {
      if (event.ctrlKey && event.key.toLowerCase() === 'k') { event.preventDefault(); UI.openPalette(); return; }

      if (event.key === 'Escape') {
        if ($('#palette').classList.contains('open')) { UI.closePalette(); return; }
        if ($('#compare-overlay').classList.contains('open')) { UI.closeCompare(); return; }
        if ($('#settings-modal').classList.contains('open')) { Settings.close(); return; }
        if ($('#donate-overlay').classList.contains('open')) { UI.closeDonate(); return; }
        if ($('#model-picker').classList.contains('open')) { UI.closeModelPicker(); return; }
        if ($('#chat-menu').classList.contains('open')) { UI.toggleChatMenu(false); return; }
        if ($('#persona-menu') && $('#persona-menu').classList.contains('open')) { UI.openPersonaMenu(false); return; }
        if ($('#slash-menu') && $('#slash-menu').classList.contains('open')) { UI.hideSlash(); return; }
        if ($('#chat-search').classList.contains('open')) { UI.closeFind(); return; }
        if (Chat.isBusy()) Chat.stop();
        return;
      }

      if (event.ctrlKey && event.key.toLowerCase() === 'n') { event.preventDefault(); newChat(); }

      if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
        event.preventDefault();
        UI.switchChatRelative(event.key === 'ArrowUp' ? -1 : 1);
        return;
      }

      if (event.ctrlKey && event.key === ',') { event.preventDefault(); Settings.open(); }

      if (event.ctrlKey && event.key.toLowerCase() === 'f' && !event.shiftKey) {
        event.preventDefault();
        $('#sidebar-search').focus();
        UI.openMobileSidebar();
      }

      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        UI.openFind();
      }

      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'x') {
        event.preventDefault();
        toggleFocus();
      }

      konami(event);
    });

    /* --- first paint --- */
    UI.renderSidebar();
    UI.renderMessages();
    UI.renderModelChip();
    UI.setSendMode('send');
    UI.renderHud();
    UI.renderSideUsage();

    /* --- restore the draft of whichever chat opened first --- */
    const textarea = $('#composer-input');
    if (textarea) {
      textarea.value = Store.getDraft(Chat.getActiveId()) || '';
      UI.autoGrow(textarea);
    }

    /* --- live sync with other tabs --- */
    window.addEventListener('storage', (event) => {
      if (event.key !== CONFIG.storageKeys.chats && event.key !== CONFIG.storageKeys.settings) return;
      if (Chat.isBusy()) return;

      Store.reload();
      UI.applyTheme();
      UI.renderSidebar();
      UI.renderMessages();
      UI.renderModelChip();
      UI.renderHud();
      UI.renderSideUsage();
      UI.renderPersonaBtn();
    });

    /* --- never lose a half-typed message --- */
    window.addEventListener('beforeunload', () => {
      const field = $('#composer-input');
      if (field) Store.setDraft(Chat.getActiveId(), field.value.trim());
    });
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    submit, newChat, regenerate, continueAt, consensus, rerunLane,
    toggleFocus, slashCommands, enhancePrompt,
    streamHandlers: () => streamHandlers
  };
})();
