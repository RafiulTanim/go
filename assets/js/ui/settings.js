/**
 * AraSpaceZ · GO - settings panel
 * -----------------------------------------------------------------------------
 * The modal settings window: a rail of tabs on the left and a scrollable
 * content pane on the right.
 *
 * Tabs
 *   Appearance · Connection · Models · GO Race · Generation · Web & Image ·
 *   Usage · Bookmarks · Prompts · Toolbox · Data · About
 *
 * @module ui/settings
 * @global Settings
 */
window.Settings = (function () {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const icon = (name, cls) => Icons.get(name, cls);
  const t = (key, params) => I18N.t(key, params);

  /** The tabs of the settings panel, in display order. */
  const TABS = [
    { id: 'appearance', labelKey: 'settings.tab.appearance', icon: 'contrast' },
    { id: 'providers', labelKey: 'settings.tab.providers', icon: 'cpu' },
    { id: 'models', labelKey: 'settings.tab.models', icon: 'layers' },
    { id: 'race', labelKey: 'settings.tab.race', icon: 'bolt' },
    { id: 'generation', labelKey: 'settings.tab.generation', icon: 'sliders' },
    { id: 'webimage', labelKey: 'settings.tab.webimage', icon: 'globe' },
    { id: 'usage', labelKey: 'settings.tab.usage', icon: 'bars' },
    { id: 'saved', labelKey: 'settings.tab.saved', icon: 'star' },
    { id: 'prompts', labelKey: 'settings.tab.prompts', icon: 'bookmark' },
    { id: 'toolbox', labelKey: 'settings.tab.toolbox', icon: 'tool' },
    { id: 'data', labelKey: 'settings.tab.data', icon: 'database' },
    { id: 'about', labelKey: 'settings.tab.about', icon: 'info' }
  ];

  /** The tab that is currently open. */
  let currentTab = 'appearance';

  /* =====================================================================
   * Panel lifecycle
   * =================================================================== */

  /**
   * Open the settings panel.
   * @param {string} [tab] - the tab to open
   */
  function open(tab) {
    currentTab = TABS.some((x) => x.id === tab) ? tab : 'appearance';
    $('#settings-modal').classList.add('open');
    document.body.classList.add('modal-open');
    draw();
  }

  /** Close the settings panel. */
  function close() {
    $('#settings-modal').classList.remove('open');
    document.body.classList.remove('modal-open');
    UI.renderModelChip();
    UI.renderStatus();
    UI.renderSidebar();
    UI.renderHud();
  }

  /** Redraw the whole panel. */
  function draw() {
    const modal = $('#settings-modal');
    modal.innerHTML =
      '<div class="modal-backdrop" data-close></div>' +
      '<div class="modal-panel" role="dialog" aria-label="' + t('settings.title') + '">' +
        '<div class="modal-head">' +
          '<div class="modal-brand">' +
            '<div class="modal-logo">' + UI.LOGO_IMG + '</div>' +
            '<div><div class="modal-title">' + t('settings.title') + '</div>' +
            '<div class="modal-sub">' + t('settings.subtitle') + '</div></div>' +
          '</div>' +
          '<button class="modal-x" data-close aria-label="' + t('common.close') + '">' + icon('x') + '</button>' +
        '</div>' +
        '<div class="modal-body">' +
          '<nav class="modal-rail"></nav>' +
          '<div class="modal-content"></div>' +
        '</div>' +
      '</div>';

    /* --- the rail --- */
    const rail = modal.querySelector('.modal-rail');
    TABS.forEach((tab) => {
      const button = document.createElement('button');
      button.className = 'rail-tab' + (tab.id === currentTab ? ' active' : '');
      button.innerHTML = icon(tab.icon, 'rail-i') + '<span class="rail-label">' + t(tab.labelKey) + '</span>';
      button.addEventListener('click', () => { currentTab = tab.id; draw(); });
      rail.appendChild(button);
    });

    modal.querySelectorAll('[data-close]').forEach((element) => element.addEventListener('click', close));

    /* --- the content --- */
    const content = modal.querySelector('.modal-content');
    const views = {
      appearance: drawAppearance,
      providers: drawProviders,
      models: drawModels,
      race: drawRace,
      generation: drawGeneration,
      webimage: drawWebImage,
      usage: drawUsage,
      saved: drawSaved,
      prompts: drawPrompts,
      toolbox: drawToolbox,
      data: drawData,
      about: drawAbout
    };
    (views[currentTab] || drawAppearance)(content);
    content.scrollTop = 0;
  }

  /* =====================================================================
   * Shared controls
   * =================================================================== */

  /** A labelled field with an optional hint. */
  function field(label, hint) {
    const wrap = document.createElement('div');
    wrap.className = 'set-field';

    if (label) {
      const caption = document.createElement('label');
      caption.className = 'set-label';
      caption.textContent = label;
      wrap.appendChild(caption);
    }

    if (hint) {
      const help = document.createElement('div');
      help.className = 'set-hint';
      help.textContent = hint;
      wrap.appendChild(help);
    }

    return wrap;
  }

  /**
   * Add a titled section to the panel.
   * @returns {HTMLElement} the body of the section
   */
  function section(root, iconName, title, desc) {
    const node = document.createElement('div');
    node.className = 'set-section';
    node.innerHTML =
      '<div class="set-sec-head">' + icon(iconName, 'set-sec-i') +
      '<div class="set-sec-text"><div class="set-sec-title"></div><div class="set-sec-desc"></div></div></div>' +
      '<div class="set-sec-body"></div>';

    node.querySelector('.set-sec-title').textContent = title;
    if (desc) node.querySelector('.set-sec-desc').textContent = desc;
    else node.querySelector('.set-sec-desc').remove();

    root.appendChild(node);
    return node.querySelector('.set-sec-body');
  }

  /** A labelled on/off switch. */
  function toggleField(parent, label, hint, get, set) {
    const wrapper = field(label, hint);
    wrapper.classList.add('set-field-inline');

    const button = document.createElement('button');
    button.className = 'toggle' + (get() ? ' on' : '');
    button.type = 'button';
    button.setAttribute('role', 'switch');
    button.setAttribute('aria-checked', String(!!get()));
    button.innerHTML = '<span class="toggle-knob"></span>';

    button.addEventListener('click', () => {
      const value = !get();
      set(value);
      button.classList.toggle('on', value);
      button.setAttribute('aria-checked', String(value));
    });

    wrapper.appendChild(button);
    parent.appendChild(wrapper);
    return wrapper;
  }

  /** A labelled slider. */
  function rangeField(parent, label, hint, min, max, step, get, format, set) {
    const wrapper = field(label + ' · ' + format(get()), hint);

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = String(min);
    slider.max = String(max);
    slider.step = String(step);
    slider.value = String(get());
    slider.className = 'set-range';

    slider.addEventListener('input', () => {
      const value = parseFloat(slider.value);
      set(value);
      wrapper.querySelector('.set-label').textContent = label + ' · ' + format(value);
    });

    wrapper.appendChild(slider);
    parent.appendChild(wrapper);
    return wrapper;
  }

  /** A labelled segmented button group. */
  function segField(parent, label, hint, options, get, set) {
    const wrapper = field(label, hint);
    const group = document.createElement('div');
    group.className = 'seg';

    options.forEach((option) => {
      const button = document.createElement('button');
      button.className = 'seg-btn' + (get() === option.value ? ' active' : '');
      button.textContent = option.label;
      button.addEventListener('click', () => { set(option.value); draw(); });
      group.appendChild(button);
    });

    wrapper.appendChild(group);
    parent.appendChild(wrapper);
    return wrapper;
  }

  /** A labelled dropdown. */
  function selectField(parent, label, hint, options, get, set) {
    const wrapper = field(label, hint);
    const select = document.createElement('select');
    select.className = 'set-input set-select';

    options.forEach((option) => {
      const element = document.createElement('option');
      element.value = option.value;
      element.textContent = option.label;
      if (get() === option.value) element.selected = true;
      select.appendChild(element);
    });

    select.addEventListener('change', () => set(select.value));
    wrapper.appendChild(select);
    parent.appendChild(wrapper);
    return wrapper;
  }

  /** A button. */
  function btn(parent, className, label, iconName, run) {
    const button = document.createElement('button');
    button.className = className;
    button.innerHTML = (iconName ? icon(iconName, 'btn-i') : '') + '<span>' + label + '</span>';
    button.addEventListener('click', run);
    if (parent) parent.appendChild(button);
    return button;
  }

  /* =====================================================================
   * Appearance
   * =================================================================== */

  function drawAppearance(root) {
    /* --- theme picker --- */
    const themeSection = section(root, 'contrast', t('settings.appearance.themeTitle'), t('settings.appearance.themeDesc'));
    const grid = document.createElement('div');
    grid.className = 'theme-grid';

    CONFIG.themes.forEach((theme) => {
      const card = document.createElement('button');
      card.className = 'theme-card' + (Store.settings.theme === theme.id ? ' active' : '');
      card.innerHTML =
        '<span class="theme-preview" style="background:' + theme.bg + '">' +
          '<span class="tp-surface" style="background:' + theme.surface + '"></span>' +
          '<span class="tp-grad" style="background:linear-gradient(120deg,' + theme.a + ',' + theme.b + ')"></span>' +
          '<span class="tp-line" style="background:' + theme.text + '"></span>' +
        '</span>' +
        '<span class="theme-name"></span>' +
        (Store.settings.theme === theme.id ? '<span class="theme-check">' + icon('check') + '</span>' : '');

      card.querySelector('.theme-name').textContent = I18N.themeName(theme.id);
      card.addEventListener('click', () => {
        Store.setSetting('theme', theme.id);
        Store.setSetting('accentOverride', '');
        UI.applyTheme();
        draw();
      });

      grid.appendChild(card);
    });

    themeSection.appendChild(grid);

    /* --- accent override --- */
    const accentSection = section(root, 'star', t('settings.appearance.accentTitle'), t('settings.appearance.accentDesc'));
    const row = document.createElement('div');
    row.className = 'accent-row';

    const picker = document.createElement('input');
    picker.type = 'color';
    picker.className = 'accent-input';
    picker.value = Store.settings.accentOverride ||
      (CONFIG.themes.find((x) => x.id === Store.settings.theme) || CONFIG.themes[0]).a;
    picker.setAttribute('aria-label', t('settings.appearance.accentTitle'));
    picker.addEventListener('input', () => {
      Store.setSetting('accentOverride', picker.value);
      UI.applyTheme();
    });

    const reset = document.createElement('button');
    reset.className = 'btn-ghost';
    reset.innerHTML = icon('refresh', 'btn-i') + '<span>' + t('settings.appearance.accentReset') + '</span>';
    reset.addEventListener('click', () => { Store.setSetting('accentOverride', ''); UI.applyTheme(); draw(); });

    const label = document.createElement('span');
    label.className = 'accent-hint';
    label.textContent = t('settings.appearance.accentHint');

    row.append(picker, reset, label);
    accentSection.appendChild(row);

    /* --- on-screen information --- */
    const infoSection = section(root, 'activity', t('settings.appearance.infoTitle'), t('settings.appearance.infoDesc'));
    toggleField(infoSection, t('settings.appearance.hud'), t('settings.appearance.hudHint'),
      () => Store.settings.hud, (v) => Store.setSetting('hud', v));
    toggleField(infoSection, t('settings.appearance.stats'), t('settings.appearance.statsHint'),
      () => Store.settings.showStats, (v) => { Store.setSetting('showStats', v); UI.renderMessages(); });
    toggleField(infoSection, t('settings.appearance.sound'), t('settings.appearance.soundHint'),
      () => Store.settings.sound, (v) => Store.setSetting('sound', v));
    toggleField(infoSection, t('settings.appearance.motion'), t('settings.appearance.motionHint'),
      () => Store.settings.reduceMotion, (v) => { Store.setSetting('reduceMotion', v); UI.applyTheme(); });
    segField(infoSection, t('settings.appearance.textSize'), t('settings.appearance.textSizeHint'),
      [
        { value: 'sm', label: t('settings.appearance.sizeCompact') },
        { value: 'md', label: t('settings.appearance.sizeDefault') },
        { value: 'lg', label: t('settings.appearance.sizeLarge') }
      ],
      () => Store.settings.textSize || 'md',
      (v) => { Store.setSetting('textSize', v); UI.applyTheme(); });
  }

  /* =====================================================================
   * Connection
   * =================================================================== */

  /**
   * Draw a sign-in card for one provider.
   * @param {HTMLElement} root
   * @param {Object} options
   */
  function signInCard(root, options) {
    const signedIn = Providers.ready(options.providerId);
    const card = document.createElement('div');
    card.className = 'set-card signin-card' + (signedIn ? ' signin-done' : '');

    card.innerHTML =
      '<div class="set-card-title">' + icon(options.icon, 'set-card-i') +
      '<span>' + options.title + '</span>' +
      (signedIn ? '<span class="set-card-tag">' + t('common.signedIn') + '</span>' : '') +
      '</div>';

    const row = document.createElement('div');
    row.className = 'signin-row';

    if (signedIn) {
      const key = document.createElement('div');
      key.className = 'signin-key';
      key.innerHTML = icon('key', 'signin-key-i') + '<span></span>';
      key.querySelector('span').textContent = options.maskKey(options.getKey()) || t('common.keySaved');
      key.title = t('common.keyStoredLocally');
      row.appendChild(key);

      btn(row, 'btn-ghost', t('common.signOut'), 'logout', options.signOut);
      if (options.keysPage) {
        btn(row, 'btn-ghost', t('common.keysPage'), 'link', () => window.open(options.keysPage, '_blank', 'noopener'));
      }

      const hint = document.createElement('div');
      hint.className = 'set-hint signin-hint';
      hint.textContent = options.signedInHint;
      card.appendChild(row);
      card.appendChild(hint);
    } else {
      btn(row, 'btn-primary', options.signInLabel, options.icon, options.start);
      const hint = document.createElement('div');
      hint.className = 'set-hint signin-hint';
      hint.textContent = options.signInHint;
      card.appendChild(row);
      card.appendChild(hint);
    }

    root.appendChild(card);
  }

  function drawProviders(root) {
    const settings = Store.settings;

    /* --- direct sign-in cards --- */
    signInCard(root, {
      providerId: 'openrouter',
      title: 'OpenRouter',
      icon: 'sparkle',
      signInLabel: 'Sign in with OpenRouter',
      signedInHint: t('settings.conn.openrouterSignedIn'),
      signInHint: t('settings.conn.openrouterSignInHint'),
      getKey: Auth.getKey,
      maskKey: Auth.maskKey,
      signOut: Auth.signOut,
      start: Auth.start,
      keysPage: Auth.KEYS_PAGE
    });

    signInCard(root, {
      providerId: 'yomi',
      title: 'Yomi API',
      icon: 'bolt',
      signInLabel: 'Sign in with Yomi API',
      signedInHint: t('settings.conn.yomiSignedIn'),
      signInHint: t('settings.conn.yomiSignInHint'),
      getKey: Yomi.getKey,
      maskKey: Yomi.maskKey,
      signOut: Yomi.signOut,
      start: Yomi.start,
      keysPage: Yomi.KEYS_PAGE
    });

    signInCard(root, {
      providerId: 'siliconflow',
      title: 'SiliconFlow',
      icon: 'cpu',
      signInLabel: 'Sign in with SiliconFlow',
      signedInHint: t('settings.conn.siliconSignedIn'),
      signInHint: t('settings.conn.siliconSignInHint'),
      getKey: Silicon.getKey,
      maskKey: Silicon.maskKey,
      signOut: Silicon.signOut,
      start: Silicon.start,
      keysPage: Silicon.KEYS_PAGE
    });

    /* --- source selector --- */
    const sourceSection = section(root, 'cpu', t('settings.conn.sourceTitle'), t('settings.conn.sourceDesc'));
    segField(sourceSection, null, null,
      Object.values(CONFIG.providers).map((p) => ({ value: p.id, label: p.name })),
      () => settings.activeProvider,
      (v) => { Store.setSetting('activeProvider', v); UI.renderModelChip(); UI.renderStatus(); });

    /* --- one card per provider --- */
    Object.values(CONFIG.providers).forEach((provider) => {
      const local = settings.providers[provider.id] || {};
      const card = document.createElement('div');
      card.className = 'set-card' + (settings.activeProvider === provider.id ? ' set-card-active' : '');
      card.innerHTML =
        '<div class="set-card-title">' + icon(provider.id === 'local' ? 'cpu' : 'shield', 'set-card-i') +
        '<span>' + provider.name + '</span>' +
        (settings.activeProvider === provider.id ? '<span class="set-card-tag">' + t('common.active') + '</span>' : '') +
        '</div>';

      /* --- server URL --- */
      const urlField = field(t('settings.conn.serverUrl'), provider.id === 'local' ? t('settings.conn.serverUrlHint') : '');
      const url = document.createElement('input');
      url.type = 'text';
      url.className = 'set-input';
      url.value = local.baseUrl || provider.baseUrl;
      url.spellcheck = false;
      url.addEventListener('change', () => Store.setSetting('providers.' + provider.id + '.baseUrl', url.value.trim()));
      urlField.appendChild(url);
      card.appendChild(urlField);

      /* --- presets --- */
      if (provider.presets) {
        const presetField = field(t('settings.conn.presets'));
        const presetRow = document.createElement('div');
        presetRow.className = 'preset-row';

        provider.presets.forEach((preset) => {
          const button = document.createElement('button');
          button.className = 'chip';
          button.textContent = preset.name;
          button.addEventListener('click', () => {
            url.value = preset.url;
            Store.setSetting('providers.' + provider.id + '.baseUrl', preset.url);
            UI.toast(t('settings.conn.presetSelected', { name: preset.name }));
          });
          presetRow.appendChild(button);
        });

        presetField.appendChild(presetRow);
        card.appendChild(presetField);
      }

      /* --- API key --- */
      const keyField = field(
        provider.needsKey ? t('settings.conn.apiKey') : t('settings.conn.apiKeyOptional'),
        provider.keyHelp || ''
      );

      const keyWrap = document.createElement('div');
      keyWrap.className = 'key-wrap';

      const key = document.createElement('input');
      key.type = 'password';
      key.className = 'set-input';
      key.placeholder = provider.needsKey ? t('settings.conn.pasteKey') : t('settings.conn.localKeyHint');
      key.value = local.apiKey || '';
      key.autocomplete = 'off';
      key.spellcheck = false;
      key.addEventListener('input', () => Store.setSetting('providers.' + provider.id + '.apiKey', key.value.trim()));
      key.addEventListener('change', () => Store.setSetting('providers.' + provider.id + '.apiKey', key.value.trim()));

      const eye = document.createElement('button');
      eye.className = 'key-eye';
      eye.innerHTML = icon('eye');
      eye.title = t('settings.conn.showKey');
      eye.setAttribute('aria-label', t('settings.conn.showKey'));
      eye.addEventListener('click', () => {
        const show = key.type === 'password';
        key.type = show ? 'text' : 'password';
        eye.innerHTML = icon(show ? 'eyeOff' : 'eye');
      });

      keyWrap.append(key, eye);
      keyField.appendChild(keyWrap);
      card.appendChild(keyField);

      /* --- test connection --- */
      const actions = document.createElement('div');
      actions.className = 'set-actions';

      const test = btn(actions, 'btn-ghost', t('settings.conn.test'), 'activity', async () => {
        test.disabled = true;
        test.querySelector('span').textContent = t('settings.conn.testing');
        try {
          const models = await Providers.listModels(provider.id);
          UI.toast(t('settings.conn.reachable', { name: provider.name, n: models.length }));
        } catch (error) {
          UI.toast(error.message, 'error');
        } finally {
          test.disabled = false;
          test.querySelector('span').textContent = t('settings.conn.test');
        }
      });

      card.appendChild(actions);
      root.appendChild(card);
    });
  }

  /* =====================================================================
   * Models
   * =================================================================== */

  function drawModels(root) {
    const settings = Store.settings;
    const providerName = CONFIG.providers[settings.activeProvider].name;

    const defaultSection = section(
      root, 'layers',
      t('settings.models.defaultTitle', { provider: providerName }),
      t('settings.models.defaultDesc')
    );

    const row = document.createElement('div');
    row.className = 'model-row';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'set-input';
    input.placeholder = settings.activeProvider === 'local'
      ? t('settings.models.placeholderLocal')
      : t('settings.models.placeholderCloud');
    input.value = settings.models[settings.activeProvider] || '';
    input.spellcheck = false;
    input.addEventListener('change', () => Store.setSetting('models.' + settings.activeProvider, input.value.trim()));

    const browse = btn(null, 'btn-ghost', t('settings.models.browse'), 'grid', async () => {
      browse.disabled = true;
      browse.querySelector('span').textContent = t('common.loading');
      try {
        const models = await Providers.listModels(settings.activeProvider);
        fillList(models);
      } catch (error) {
        UI.toast(error.message, 'error');
      } finally {
        browse.disabled = false;
        browse.querySelector('span').textContent = t('settings.models.browse');
      }
    });

    row.append(input, browse);
    defaultSection.appendChild(row);

    const listWrap = document.createElement('div');
    listWrap.className = 'model-list';
    defaultSection.appendChild(listWrap);

    /** Draw the fetched model list. */
    function fillList(models) {
      listWrap.innerHTML = '';

      models.slice(0, 400).forEach((model) => {
        const button = document.createElement('button');
        button.className = 'model-list-row' + (model.id === input.value ? ' selected' : '');
        button.innerHTML = '<span></span>';
        button.querySelector('span').textContent = model.id;
        button.addEventListener('click', () => {
          input.value = model.id;
          Store.setSetting('models.' + settings.activeProvider, model.id);
          fillList(models);
          UI.renderModelChip();
        });
        listWrap.appendChild(button);
      });

      if (!models.length) listWrap.innerHTML = '<div class="picker-empty">' + t('settings.models.empty') + '</div>';
    }

    /* --- quick picks --- */
    const catalog = CONFIG.modelCatalog[settings.activeProvider] || [];
    if (catalog.length) {
      const quickSection = section(root, 'grid', t('settings.models.quickPicks'), t('settings.models.quickPicksDesc'));
      const quickRow = document.createElement('div');
      quickRow.className = 'preset-row';

      catalog.forEach((model) => {
        const price = CONFIG.pricing[model.id];
        const button = document.createElement('button');
        button.className = 'chip chip-price';
        button.title = price
          ? t('settings.models.priceHint', { id: model.id, in: price.in, out: price.out })
          : model.id;
        button.innerHTML =
          '<span class="chip-name"></span>' +
          (price ? '<span class="chip-price-v">$' + price.in + '/' + price.out + '</span>' : '');
        button.querySelector('.chip-name').textContent = model.name;
        button.addEventListener('click', () => {
          input.value = model.id;
          Store.setSetting('models.' + settings.activeProvider, model.id);
          UI.renderModelChip();
          UI.toast(t('settings.models.selected', { name: model.name }));
        });
        quickRow.appendChild(button);
      });

      quickSection.appendChild(quickRow);
    }

    const note = document.createElement('div');
    note.className = 'set-note';
    note.textContent = settings.activeProvider === 'local'
      ? t('settings.models.localNote')
      : t('settings.models.priceNote');
    root.appendChild(note);
  }

  /* =====================================================================
   * GO Race
   * =================================================================== */

  function drawRace(root) {
    const settings = Store.settings;

    const mainSection = section(root, 'bolt', t('settings.race.title'), t('settings.race.desc'));
    toggleField(mainSection, t('settings.race.mode'), t('settings.race.modeHint'),
      () => settings.race.enabled,
      (v) => { Store.setSetting('race.enabled', v); UI.renderModelChip(); });

    segField(mainSection, t('settings.race.judging'), t('settings.race.judgingHint'),
      [
        { value: 'manual', label: t('settings.race.judgingManual') },
        { value: 'judge', label: t('settings.race.judgingJudge') }
      ],
      () => settings.race.mode,
      (v) => Store.setSetting('race.mode', v));

    /* --- race models --- */
    const modelsSection = section(root, 'layers', t('settings.race.modelsTitle'), t('settings.race.modelsDesc'));
    const textarea = document.createElement('textarea');
    textarea.className = 'set-input set-ta';
    textarea.rows = 6;
    textarea.value = (settings.race.models || []).join('\n');
    textarea.spellcheck = false;
    textarea.addEventListener('change', () => {
      Store.setSetting('race.models', textarea.value.split('\n').map((x) => x.trim()).filter(Boolean));
    });
    modelsSection.appendChild(textarea);

    const presets = document.createElement('div');
    presets.className = 'preset-row';
    [
      ['Duel', 2, ['openai/gpt-4o-mini', 'anthropic/claude-3.5-haiku']],
      ['Panel', 4, ['openai/gpt-4o-mini', 'anthropic/claude-3.5-haiku', 'google/gemini-2.0-flash-001', 'deepseek/deepseek-chat']],
      ['Council', 6, ['openai/gpt-4o', 'anthropic/claude-sonnet-4', 'google/gemini-2.5-flash', 'deepseek/deepseek-chat', 'meta-llama/llama-3.3-70b-instruct', 'x-ai/grok-2-1212']]
    ].forEach(([name, count, list]) => {
      const button = document.createElement('button');
      button.className = 'chip';
      button.textContent = name + ' · ' + count;
      button.addEventListener('click', () => {
        textarea.value = list.join('\n');
        Store.setSetting('race.models', list);
        UI.toast(t('settings.race.presetLoaded', { name }));
      });
      presets.appendChild(button);
    });
    modelsSection.appendChild(presets);
    root.appendChild(modelsSection);

    /* --- behaviour --- */
    const behaviourSection = section(root, 'gauge', t('settings.race.behaviourTitle'), t('settings.race.behaviourDesc'));

    const timeoutField = field(t('settings.race.timeout'), t('settings.race.timeoutHint'));
    const timeout = document.createElement('input');
    timeout.type = 'number';
    timeout.className = 'set-input';
    timeout.min = '0';
    timeout.max = '900';
    timeout.value = String(settings.race.timeoutSec || 0);
    timeout.addEventListener('change', () => Store.setSetting('race.timeoutSec', Math.max(0, parseInt(timeout.value, 10) || 0)));
    timeoutField.appendChild(timeout);
    behaviourSection.appendChild(timeoutField);

    selectField(behaviourSection, t('settings.race.autoAdopt'), t('settings.race.autoAdoptHint'),
      [
        { value: 'off', label: t('settings.race.autoAdoptOff') },
        { value: 'fastest', label: t('settings.race.autoAdoptFastest') },
        { value: 'longest', label: t('settings.race.autoAdoptLongest') },
        { value: 'judge', label: t('settings.race.autoAdoptJudge') }
      ],
      () => settings.race.autoAdopt,
      (v) => Store.setSetting('race.autoAdopt', v));

    toggleField(behaviourSection, t('settings.race.scorecard'), t('settings.race.scorecardHint'),
      () => settings.race.scorecard,
      (v) => Store.setSetting('race.scorecard', v));

    const note = document.createElement('div');
    note.className = 'set-note';
    note.textContent = t('settings.race.note');
    root.appendChild(note);
  }

  /* =====================================================================
   * Generation
   * =================================================================== */

  function drawGeneration(root) {
    const generation = Store.settings.generation;

    /* --- sampling --- */
    const sampling = section(root, 'sliders', t('settings.gen.samplingTitle'), t('settings.gen.samplingDesc'));
    rangeField(sampling, t('settings.gen.temperature'), t('settings.gen.temperatureHint'), 0, 2, 0.1,
      () => generation.temperature, (v) => v.toFixed(1),
      (v) => Store.setSetting('generation.temperature', v));

    const maxField = field(t('settings.gen.maxTokens'), t('settings.gen.maxTokensHint'));
    const max = document.createElement('input');
    max.type = 'number';
    max.className = 'set-input';
    max.min = '64';
    max.max = '131072';
    max.value = String(generation.maxTokens);
    max.addEventListener('change', () => Store.setSetting('generation.maxTokens', Math.max(64, parseInt(max.value, 10) || 2048)));
    maxField.appendChild(max);
    sampling.appendChild(maxField);

    /* --- delivery --- */
    const delivery = section(root, 'activity', t('settings.gen.deliveryTitle'), t('settings.gen.deliveryDesc'));
    toggleField(delivery, t('settings.gen.streaming'), t('settings.gen.streamingHint'),
      () => generation.stream,
      (v) => Store.setSetting('generation.stream', v));
    rangeField(delivery, t('settings.gen.throttle'), t('settings.gen.throttleHint'), 0, 120, 5,
      () => generation.throttle || 0, (v) => v + ' ms',
      (v) => Store.setSetting('generation.throttle', v));
    toggleField(delivery, t('settings.gen.enterSends'), t('settings.gen.enterSendsHint'),
      () => Store.settings.sendOnEnter,
      (v) => Store.setSetting('sendOnEnter', v));

    /* --- voice --- */
    const voice = section(root, 'mic', t('settings.gen.voiceTitle'), t('settings.gen.voiceDesc'));
    toggleField(voice, t('settings.gen.voiceButton'), t('settings.gen.voiceButtonHint'),
      () => Store.settings.voice,
      (v) => { Store.setSetting('voice', v); UI.renderMessages(); draw(); });
    rangeField(voice, t('settings.gen.readRate'), t('settings.gen.readRateHint'), 0.5, 2, 0.25,
      () => Store.settings.readAloudRate || 1, (v) => v.toFixed(2) + 'x',
      (v) => Store.setSetting('readAloudRate', v));

    const note = document.createElement('div');
    note.className = 'set-note';
    note.textContent = t('settings.gen.voiceNote');
    voice.appendChild(note);
  }

  /* =====================================================================
   * Web & image
   * =================================================================== */

  function drawWebImage(root) {
    /* --- web search --- */
    const webSection = section(root, 'globe', t('settings.web.title'), t('settings.web.desc'));
    toggleField(webSection, t('settings.web.toggle'), t('settings.web.toggleHint'),
      () => Store.settings.webSearch !== false,
      (v) => { Store.setSetting('webSearch', v); UI.renderWebBtn(); });

    const webNote = document.createElement('div');
    webNote.className = 'set-note';
    webNote.textContent = t('settings.web.note');
    webSection.appendChild(webNote);

    /* --- image generation --- */
    const imageSection = section(root, 'image', t('settings.image.title'), t('settings.image.desc'));

    if (!Providers.ready('openrouter')) {
      const card = document.createElement('div');
      card.className = 'signin-card';
      const row = document.createElement('div');
      row.className = 'signin-row';
      btn(row, 'btn-primary', t('auth.signInOpenrouter'), 'sparkle', () => Auth.start());
      card.appendChild(row);

      const hint = document.createElement('div');
      hint.className = 'set-hint signin-hint';
      hint.textContent = t('settings.image.needSignIn');
      card.appendChild(hint);
      imageSection.appendChild(card);
    } else {
      const row = document.createElement('div');
      row.className = 'signin-row';

      const key = document.createElement('div');
      key.className = 'signin-key';
      key.innerHTML = icon('key', 'signin-key-i') + '<span></span>';
      key.querySelector('span').textContent = Auth.maskKey(Auth.getKey()) || t('common.keySaved');
      key.title = t('common.keyStoredLocally');
      row.appendChild(key);

      btn(row, 'btn-ghost', t('common.signOut'), 'logout', () => Auth.signOut());
      imageSection.appendChild(row);
    }

    /* --- image model --- */
    const modelField = field(t('settings.image.model'), t('settings.image.modelHint'));
    const modelRow = document.createElement('div');
    modelRow.className = 'model-row';

    const select = document.createElement('select');
    select.className = 'set-input set-select';
    select.innerHTML = '<option value="">loading image models…</option>';

    const refresh = btn(null, 'btn-ghost', t('common.refresh'), 'refresh', async () => {
      refresh.disabled = true;
      refresh.querySelector('span').textContent = t('common.loading');
      try {
        const list = await Providers.listImageModels(true);
        fill(list);
        UI.fillImageModels(true);
        UI.toast(t('toast.imageModelsLoaded', { n: list.length }));
      } catch (error) {
        UI.toast(error.message, 'error');
      } finally {
        refresh.disabled = false;
        refresh.querySelector('span').textContent = t('common.refresh');
      }
    });

    modelRow.append(select, refresh);
    modelField.appendChild(modelRow);
    imageSection.appendChild(modelField);

    /** Fill the model dropdown. */
    function fill(list) {
      const current = Store.settings.imageModel;
      select.innerHTML = '';
      list.forEach((model) => {
        const option = document.createElement('option');
        option.value = model.id;
        option.textContent = model.name || model.id;
        select.appendChild(option);
      });
      if (list.length && !list.some((m) => m.id === current)) Store.setSetting('imageModel', list[0].id);
      select.value = Store.settings.imageModel;
    }

    select.addEventListener('change', () => {
      Store.setSetting('imageModel', select.value);
      UI.fillImageModels();
    });
    Providers.listImageModels().then(fill).catch(() => fill(CONFIG.imageModels.fallback.slice()));

    /* --- aspect ratio --- */
    selectField(imageSection, t('settings.image.aspect'), t('settings.image.aspectHint'),
      ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'].map((value) => ({
        value,
        label: value === 'auto' ? t('settings.image.aspectAuto') : value
      })),
      () => Store.settings.imageAspect || 'auto',
      (v) => Store.setSetting('imageAspect', v));

    toggleField(imageSection, t('settings.image.startInImageMode'), t('settings.image.startInImageModeHint'),
      () => !!Store.settings.imageMode,
      (v) => { Store.setSetting('imageMode', v); UI.setImageMode(v); });

    const note = document.createElement('div');
    note.className = 'set-note';
    note.textContent = t('settings.image.note');
    imageSection.appendChild(note);
  }

  /* =====================================================================
   * Usage dashboard
   * =================================================================== */

  function drawUsage(root) {
    const globalStats = Chat.globalStats();
    const chat = Chat.active();
    const chatStats = chat ? Chat.chatStats(chat.id) : null;

    /* --- totals --- */
    const totalsSection = section(root, 'bars', t('settings.usage.totals'), t('settings.usage.totalsDesc'));
    const tiles = document.createElement('div');
    tiles.className = 'stat-tiles';

    /** A single dashboard tile. */
    const tile = (iconName, label, value, sub) => {
      const node = document.createElement('div');
      node.className = 'stat-tile';
      node.innerHTML = icon(iconName, 'st-i') +
        '<span class="st-v"></span><span class="st-l"></span>' + (sub ? '<span class="st-s"></span>' : '');
      node.querySelector('.st-v').textContent = value;
      node.querySelector('.st-l').textContent = label;
      if (sub) node.querySelector('.st-s').textContent = sub;
      return node;
    };

    tiles.append(
      tile('hash', t('settings.usage.totalTokens'),
        (globalStats.estimated ? '~' : '') + globalStats.tokens.toLocaleString(),
        t('settings.usage.tokenSplit', { prompt: globalStats.prompt.toLocaleString(), completion: globalStats.completion.toLocaleString() })),
      tile('coin', t('settings.usage.spend'),
        globalStats.cost != null ? Util.fmtUsd(globalStats.cost) : t('common.unknown'),
        globalStats.costPartial ? t('settings.usage.spendPartial') : t('settings.usage.spendList')),
      tile('chat', t('settings.usage.chats'), String(globalStats.chats),
        t('settings.usage.messages', { n: globalStats.messages })),
      tile('timer', t('settings.usage.genTime'), globalStats.seconds.toLocaleString() + 's',
        globalStats.responses
          ? t('settings.usage.avgPerAnswer', { n: Math.round(globalStats.ms / globalStats.responses) })
          : t('settings.usage.noAnswers')),
      tile('bolt', t('settings.usage.racesRun'), String(globalStats.races), t('settings.usage.acrossChats')),
      tile('thumbsUp', t('settings.usage.ratings'), t('settings.usage.ratingsValue', { up: globalStats.up }),
        t('settings.usage.ratingsDown', { down: globalStats.down }))
    );

    if (chatStats) {
      tiles.append(
        tile('layers', t('settings.usage.thisChat'),
          (chatStats.estimated ? '~' : '') + chatStats.tokens.toLocaleString(),
          t('settings.usage.thisChatSub', { answers: chatStats.responses, words: chatStats.words.toLocaleString() })),
        tile('activity', t('settings.usage.thisChatSpeed'),
          chatStats.ms ? Math.round(chatStats.ms / 1000) + 's' : '·',
          chatStats.cost != null ? 'est. ' + Util.fmtUsd(chatStats.cost) : t('settings.usage.costUnknown'))
      );
    }

    totalsSection.append(tiles);

    /* --- tokens per day --- */
    const daySection = section(root, 'calendar', t('settings.usage.perDay'), t('settings.usage.perDayDesc'));
    const dayChart = document.createElement('canvas');
    dayChart.className = 'chart';
    dayChart.style.height = '150px';
    daySection.appendChild(dayChart);

    /* --- model share --- */
    const modelSection = section(root, 'layers', t('settings.usage.modelShare'), t('settings.usage.modelShareDesc'));
    const modelChart = document.createElement('canvas');
    modelChart.className = 'chart';
    modelChart.style.height = '170px';
    modelSection.appendChild(modelChart);

    requestAnimationFrame(() => {
      UI.chartBars(dayChart, globalStats.days.map((d) => ({ label: d.date, v: d.tokens })), {
        title: t('settings.usage.chartTitle')
      });
      UI.chartHBars(modelChart, globalStats.perModel.slice(0, 8).map((m) => ({
        label: m.model.length > 26 ? m.model.slice(0, 25) + '…' : m.model,
        v: m.tokens,
        display: m.tokens.toLocaleString()
      })), {});
    });

    /* --- favourites --- */
    const favouriteSection = section(root, 'star', t('settings.usage.favourites'), t('settings.usage.favouritesDesc'));
    if (globalStats.topModel) {
      const box = document.createElement('div');
      box.className = 'model-verdict';
      box.innerHTML = icon('crown', 'mv-i') + '<div><div class="mv-name"></div><div class="mv-sub"></div></div>';
      box.querySelector('.mv-name').textContent = globalStats.topModel.model;

      const score = globalStats.topModel.rating;
      box.querySelector('.mv-sub').textContent =
        t('settings.usage.favouriteScore', {
          score: (score > 0 ? '+' : '') + score,
          count: globalStats.topModel.count,
          tokens: globalStats.topModel.tokens.toLocaleString()
        }) + (globalStats.topModel.ms ? ' · ' + Math.round(globalStats.topModel.ms / 1000) + 's generating' : '');

      favouriteSection.appendChild(box);
    } else {
      const note = document.createElement('div');
      note.className = 'set-note';
      note.textContent = t('settings.usage.favouriteNoData');
      favouriteSection.appendChild(note);
    }

    /* --- recent races --- */
    const raceSection = section(root, 'flag', t('settings.usage.recentRaces'), t('settings.usage.recentRacesDesc'));
    const races = [];
    Store.chats.forEach((c) => (c.raceHistory || []).forEach((r) => races.push(Object.assign({ chatTitle: c.title }, r))));
    races.sort((a, b) => b.ts - a.ts);

    if (!races.length) {
      const note = document.createElement('div');
      note.className = 'set-note';
      note.textContent = t('settings.usage.noRaces');
      raceSection.appendChild(note);
    } else {
      const list = document.createElement('div');
      list.className = 'race-history';

      races.slice(0, 10).forEach((race) => {
        const row = document.createElement('div');
        row.className = 'rh-row';
        row.innerHTML =
          '<span class="rh-time"></span>' +
          '<span class="rh-prompt"></span>' +
          '<span class="rh-meta"></span>';
        row.querySelector('.rh-time').textContent =
          new Date(race.ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        row.querySelector('.rh-prompt').textContent = race.prompt;
        row.querySelector('.rh-meta').textContent =
          race.models.length + ' models · ' +
          (race.winner ? t('settings.usage.raceWinner', { model: race.winner }) : t('settings.usage.raceNoVerdict')) +
          (race.tokens ? ' · ' + race.tokens.toLocaleString() + ' tok' : '') +
          (race.seconds ? ' · ' + race.seconds + 's' : '');
        list.appendChild(row);
      });

      raceSection.appendChild(list);
    }

    /* --- heaviest chats --- */
    const heavySection = section(root, 'chat', t('settings.usage.heaviest'), t('settings.usage.heaviestDesc'));
    const ranked = Store.chats
      .map((c) => ({ c, s: Chat.chatStats(c.id) }))
      .filter((x) => x.s && x.s.tokens)
      .sort((a, b) => b.s.tokens - a.s.tokens)
      .slice(0, 6);

    if (!ranked.length) {
      const note = document.createElement('div');
      note.className = 'set-note';
      note.textContent = t('settings.usage.nothingYet');
      heavySection.appendChild(note);
    } else {
      const list = document.createElement('div');
      list.className = 'race-history';

      ranked.forEach((entry) => {
        const row = document.createElement('div');
        row.className = 'rh-row';
        row.innerHTML = '<span class="rh-time"></span><span class="rh-prompt"></span><span class="rh-meta"></span>';
        row.querySelector('.rh-time').textContent = Util.shortNum(entry.s.tokens);
        row.querySelector('.rh-prompt').textContent = entry.c.title;
        row.querySelector('.rh-meta').textContent =
          entry.s.responses + ' answers · ' + entry.s.words.toLocaleString() + ' words · ' +
          (entry.s.cost != null ? Util.fmtUsd(entry.s.cost) : t('settings.usage.costUnknown'));
        row.style.cursor = 'pointer';
        row.addEventListener('click', () => { close(); UI.openChat(entry.c.id); });
        list.appendChild(row);
      });

      heavySection.appendChild(list);
    }
  }

  /* =====================================================================
   * Bookmarks
   * =================================================================== */

  function drawSaved(root) {
    const items = [];
    Store.chats.forEach((c) => (c.messages || []).forEach((m) => { if (m && m.starred) items.push({ c, m }); }));
    items.sort((a, b) => (b.m.ts || 0) - (a.m.ts || 0));

    const section_ = section(root, 'star', t('settings.saved.title'), t('settings.saved.desc'));

    if (!items.length) {
      const note = document.createElement('div');
      note.className = 'set-note';
      note.textContent = t('settings.saved.empty');
      section_.appendChild(note);
      return;
    }

    const list = document.createElement('div');
    list.className = 'race-history';

    items.forEach((entry) => {
      const row = document.createElement('div');
      row.className = 'rh-row saved-row';

      const snippet = (entry.m.content || (entry.m.kind === 'image' ? t('settings.saved.imagePlaceholder') : ''))
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 150);

      row.innerHTML =
        '<span class="rh-time"></span>' +
        '<span class="rh-prompt"></span>' +
        '<span class="rh-meta"></span>';
      row.querySelector('.rh-time').textContent = entry.m.role === 'user' ? t('common.you') : 'GO';
      row.querySelector('.rh-prompt').textContent = snippet || t('settings.saved.emptyMessage');
      row.querySelector('.rh-meta').textContent =
        entry.c.title + (entry.m.model ? ' · ' + entry.m.model : '') + ' · ' +
        new Date(entry.m.ts || Date.now()).toLocaleDateString();
      row.title = t('settings.saved.openTitle');
      row.addEventListener('click', () => { close(); UI.jumpToMessage(entry.c.id, entry.m.ts); });

      list.appendChild(row);
    });

    section_.appendChild(list);
  }

  /* =====================================================================
   * Prompt library
   * =================================================================== */

  function drawPrompts(root) {
    /* --- personas --- */
    const personaSection = section(root, 'tag', t('settings.prompts.personas'), t('settings.prompts.personasDesc'));
    const personaRow = document.createElement('div');
    personaRow.className = 'preset-row';

    (I18N.personas || []).forEach((persona) => {
      const button = document.createElement('button');
      button.className = 'chip' + (Store.settings.persona === persona.id ? ' chip-on' : '');
      button.textContent = persona.name;
      button.title = persona.desc;
      button.addEventListener('click', () => {
        Store.setSetting('persona', persona.id);
        UI.renderPersonaBtn();
        UI.toast(t('toast.personaSet', { name: persona.name }));
        draw();
      });
      personaRow.appendChild(button);
    });

    personaSection.appendChild(personaRow);

    /* --- prompt library --- */
    const librarySection = section(root, 'bookmark', t('settings.prompts.library'), t('settings.prompts.libraryDesc'));
    const list = document.createElement('div');
    list.className = 'prompt-list';
    const library = Store.settings.promptLibrary || [];

    if (!library.length) {
      const note = document.createElement('div');
      note.className = 'set-note';
      note.textContent = t('settings.prompts.empty');
      librarySection.appendChild(note);
    }

    library.forEach((prompt, index) => {
      const item = document.createElement('div');
      item.className = 'prompt-item';
      item.innerHTML =
        '<div class="prompt-head">' +
          '<input class="set-input prompt-title" maxlength="60">' +
          '<div class="prompt-actions">' +
            '<button class="btn-ghost btn-sm" data-act="insert">' + icon('arrowRight', 'btn-i') + '<span>' + t('settings.prompts.insert') + '</span></button>' +
            '<button class="btn-ghost btn-sm" data-act="up" title="' + t('settings.prompts.moveUp') + '">' + icon('arrowUp', 'btn-i') + '</button>' +
            '<button class="btn-danger btn-sm" data-act="del">' + icon('trash', 'btn-i') + '</button>' +
          '</div>' +
        '</div>' +
        '<textarea class="set-input set-ta prompt-text" rows="4"></textarea>' +
        '<div class="prompt-meta"></div>';

      const title = item.querySelector('.prompt-title');
      const text = item.querySelector('.prompt-text');
      title.value = prompt.title;
      text.value = prompt.text;
      item.querySelector('.prompt-meta').textContent = t('settings.prompts.characters', {
        n: prompt.text.length,
        tokens: Math.max(1, Math.round(prompt.text.length / 4))
      });

      title.addEventListener('change', () => { prompt.title = title.value.trim() || t('settings.prompts.untitled'); saveLibrary(library); });
      text.addEventListener('input', () => {
        item.querySelector('.prompt-meta').textContent = t('settings.prompts.characters', {
          n: text.value.length,
          tokens: Math.max(1, Math.round(text.value.length / 4))
        });
      });
      text.addEventListener('change', () => { prompt.text = text.value; saveLibrary(library); });
      item.querySelector('[data-act="insert"]').addEventListener('click', () => insertPrompt(text.value));

      item.querySelector('[data-act="up"]').addEventListener('click', () => {
        if (index === 0) return;
        const swap = library[index - 1];
        library[index - 1] = library[index];
        library[index] = swap;
        saveLibrary(library);
        draw();
      });

      item.querySelector('[data-act="del"]').addEventListener('click', () => {
        if (!confirm(t('confirm.deletePrompt', { title: prompt.title }))) return;
        library.splice(index, 1);
        saveLibrary(library);
        draw();
        UI.toast(t('toast.promptDeleted'));
      });

      list.appendChild(item);
    });

    librarySection.appendChild(list);

    const actions = document.createElement('div');
    actions.className = 'set-actions';
    btn(actions, 'btn-grad', t('settings.prompts.add'), 'plus', () => {
      library.unshift({ id: 'pl' + Date.now().toString(36), title: t('settings.prompts.newPrompt'), desc: '', text: '' });
      saveLibrary(library);
      draw();
      setTimeout(() => {
        const field = $('.prompt-title');
        if (field) { field.focus(); field.select(); }
      }, 30);
    });
    btn(actions, 'btn-ghost', t('settings.prompts.restore'), 'refresh', () => {
      if (!confirm(t('settings.prompts.restoreConfirm'))) return;
      Store.setSetting('promptLibrary', JSON.parse(JSON.stringify(I18N.promptLibrary)));
      draw();
      UI.toast(t('toast.promptDefaultsRestored'));
    });
    librarySection.appendChild(actions);
  }

  /** Persist the prompt library. */
  function saveLibrary(library) {
    Store.setSetting('promptLibrary', library);
    UI.renderSidebar();
  }

  /** Put a saved prompt into the composer. */
  function insertPrompt(text) {
    const input = $('#composer-input');
    input.value = (input.value ? input.value.replace(/\s+$/, '') + '\n' : '') + text;
    close();
    UI.autoGrow(input);
    input.focus();
    UI.toast(t('toast.promptInserted'));
  }

  /* =====================================================================
   * Toolbox - offline utilities
   * =================================================================== */

  /** A titled toolbox card. */
  function toolCard(root, iconName, title, desc) {
    const card = document.createElement('div');
    card.className = 'tool-card';
    card.innerHTML =
      '<div class="tool-head">' + icon(iconName, 'tool-i') +
        '<div><div class="tool-title"></div><div class="tool-desc"></div></div>' +
      '</div><div class="tool-body"></div>';
    card.querySelector('.tool-title').textContent = title;
    card.querySelector('.tool-desc').textContent = desc;
    root.appendChild(card);
    return card.querySelector('.tool-body');
  }

  /** A read-only output area. */
  function outArea(parent) {
    const output = document.createElement('textarea');
    output.className = 'set-input set-ta tool-out';
    output.rows = 4;
    output.readOnly = true;
    parent.appendChild(output);
    return output;
  }

  function drawToolbox(root) {
    const note = document.createElement('div');
    note.className = 'set-note note-top';
    note.textContent = t('settings.toolbox.note');
    root.appendChild(note);

    const grid = document.createElement('div');
    grid.className = 'tool-grid';
    root.appendChild(grid);

    /* --- JSON --- */
    {
      const body = toolCard(grid, 'code', t('settings.toolbox.json'), t('settings.toolbox.jsonDesc'));
      const input = document.createElement('textarea');
      input.className = 'set-input set-ta';
      input.rows = 4;
      input.placeholder = t('settings.toolbox.jsonPlaceholder');

      const actions = document.createElement('div');
      actions.className = 'set-actions';
      const output = outArea(body);

      btn(actions, 'btn-grad btn-sm', t('settings.toolbox.format'), 'check', () => {
        try { output.value = JSON.stringify(JSON.parse(input.value), null, 2); }
        catch (error) { output.value = t('msg.exportError', { error: error.message }); }
      });
      btn(actions, 'btn-ghost btn-sm', t('settings.toolbox.minify'), 'filter', () => {
        try { output.value = JSON.stringify(JSON.parse(input.value)); }
        catch (error) { output.value = t('msg.exportError', { error: error.message }); }
      });

      body.append(input, actions, output);
    }

    /* --- Base64 --- */
    {
      const body = toolCard(grid, 'layers', t('settings.toolbox.base64'), t('settings.toolbox.base64Desc'));
      const input = document.createElement('textarea');
      input.className = 'set-input set-ta';
      input.rows = 3;

      const actions = document.createElement('div');
      actions.className = 'set-actions';
      const output = outArea(body);

      btn(actions, 'btn-grad btn-sm', t('settings.toolbox.encode'), 'arrowRight', () => {
        try {
          const bytes = new TextEncoder().encode(input.value);
          let binary = '';
          bytes.forEach((c) => { binary += String.fromCharCode(c); });
          output.value = btoa(binary);
        } catch (error) {
          output.value = t('msg.exportError', { error: error.message });
        }
      });

      btn(actions, 'btn-ghost btn-sm', t('settings.toolbox.decode'), 'arrowLeft', () => {
        try {
          const binary = atob(input.value.trim());
          const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
          output.value = new TextDecoder().decode(bytes);
        } catch (_) {
          output.value = t('settings.toolbox.decodeError');
        }
      });

      body.append(input, actions, output);
    }

    /* --- UUID & password --- */
    {
      const body = toolCard(grid, 'shield', t('settings.toolbox.uuid'), t('settings.toolbox.uuidDesc'));
      const actions = document.createElement('div');
      actions.className = 'set-actions';
      const lengthRow = document.createElement('div');
      lengthRow.className = 'set-actions';
      const output = outArea(body);

      btn(actions, 'btn-grad btn-sm', t('settings.toolbox.newUuid'), 'plus', () => {
        let id;
        if (crypto.randomUUID) {
          id = crypto.randomUUID();
        } else {
          const bytes = new Uint8Array(16);
          crypto.getRandomValues(bytes);
          bytes[6] = (bytes[6] & 0x0f) | 0x40;
          bytes[8] = (bytes[8] & 0x3f) | 0x80;
          const hex = Array.from(bytes, (x) => x.toString(16).padStart(2, '0'));
          id = hex.slice(0, 4).join('') + '-' + hex.slice(4, 6).join('') + '-' +
              hex.slice(6, 8).join('') + '-' + hex.slice(8, 10).join('') + '-' + hex.slice(10).join('');
        }
        output.value = id;
      });

      btn(actions, 'btn-ghost btn-sm', t('settings.toolbox.password'), 'key', () => { output.value = Util.makePassword(20); });

      const length = document.createElement('input');
      length.type = 'number';
      length.className = 'set-input set-narrow';
      length.min = '8';
      length.max = '64';
      length.value = '20';
      length.title = t('settings.toolbox.passwordLength');
      lengthRow.append(length);

      btn(lengthRow, 'btn-ghost btn-sm', t('settings.toolbox.passwordOfLength'), 'key', () => {
        output.value = Util.makePassword(Math.max(8, Math.min(64, parseInt(length.value, 10) || 20)));
      });

      body.append(actions, lengthRow, output);
    }

    /* --- SHA-256 --- */
    {
      const body = toolCard(grid, 'hash', t('settings.toolbox.sha'), t('settings.toolbox.shaDesc'));
      const input = document.createElement('textarea');
      input.className = 'set-input set-ta';
      input.rows = 2;

      const actions = document.createElement('div');
      actions.className = 'set-actions';
      const output = outArea(body);

      btn(actions, 'btn-grad btn-sm', t('settings.toolbox.hashIt'), 'check', async () => {
        if (!crypto.subtle) { output.value = t('settings.toolbox.cryptoUnavailable'); return; }
        try {
          const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input.value));
          output.value = Array.from(new Uint8Array(buffer), (x) => x.toString(16).padStart(2, '0')).join('');
        } catch (error) {
          output.value = t('msg.exportError', { error: error.message });
        }
      });

      body.append(input, actions, output);
    }

    /* --- case converter --- */
    {
      const body = toolCard(grid, 'text', t('settings.toolbox.case'), t('settings.toolbox.caseDesc'));
      const input = document.createElement('textarea');
      input.className = 'set-input set-ta';
      input.rows = 3;

      const actions = document.createElement('div');
      actions.className = 'set-actions';
      const output = outArea(body);
      const words = () => input.value.trim().split(/[\s_\-]+/).filter(Boolean);

      [
        ['UPPER', (v) => v.toUpperCase()],
        ['lower', (v) => v.toLowerCase()],
        ['Title', (v) => v.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase())],
        ['snake', (v) => words().map((w) => w.toLowerCase()).join('_')],
        ['camel', (v) => words().map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join('')],
        ['Reverse', (v) => v.split('').reverse().join('')]
      ].forEach(([label, fn]) => btn(actions, 'btn-ghost btn-sm', label, null, () => { output.value = fn(input.value); }));

      body.append(input, actions, output);
    }

    /* --- lorem ipsum --- */
    {
      const body = toolCard(grid, 'list', t('settings.toolbox.lorem'), t('settings.toolbox.loremDesc'));
      const actions = document.createElement('div');
      actions.className = 'set-actions';
      const count = document.createElement('input');
      count.type = 'number';
      count.className = 'set-input set-narrow';
      count.min = '1';
      count.max = '40';
      count.value = '4';
      const output = outArea(body);

      btn(actions, 'btn-grad btn-sm', t('settings.toolbox.generate'), 'plus', () => {
        output.value = Util.lorem(Math.max(1, Math.min(40, parseInt(count.value, 10) || 4)));
      });
      actions.prepend(count);

      body.append(actions, output);
    }

    /* --- live counts --- */
    {
      const body = toolCard(grid, 'gauge', t('settings.toolbox.counts'), t('settings.toolbox.countsDesc'));
      const input = document.createElement('textarea');
      input.className = 'set-input set-ta';
      input.rows = 4;

      const stats = document.createElement('div');
      stats.className = 'count-live';

      const update = () => {
        const value = input.value;
        const words = (value.trim().match(/\S+/g) || []).length;
        stats.innerHTML =
          '<span><b>' + words.toLocaleString() + '</b> ' + t('settings.toolbox.countWords') + '</span>' +
          '<span><b>' + value.length.toLocaleString() + '</b> ' + t('settings.toolbox.countChars') + '</span>' +
          '<span><b>' + value.split('\n').length.toLocaleString() + '</b> ' + t('settings.toolbox.countLines') + '</span>' +
          '<span><b>' + Math.max(0, Math.round(value.trim().length / 4)).toLocaleString() + '</b> ' + t('settings.toolbox.countTokens') + '</span>' +
          '<span><b>' + (value.trim() ? (words / 200).toFixed(1) : '0') + '</b> ' + t('settings.toolbox.countRead') + '</span>';
      };

      input.addEventListener('input', update);
      body.append(input, stats);
      update();
    }

    /* --- line diff --- */
    {
      const body = toolCard(grid, 'compare', t('settings.toolbox.diff'), t('settings.toolbox.diffDesc'));
      const wrap = document.createElement('div');
      wrap.className = 'diff-inputs';

      const original = document.createElement('textarea');
      original.className = 'set-input set-ta';
      original.rows = 4;
      original.placeholder = t('settings.toolbox.diffOriginal');

      const changed = document.createElement('textarea');
      changed.className = 'set-input set-ta';
      changed.rows = 4;
      changed.placeholder = t('settings.toolbox.diffChanged');

      wrap.append(original, changed);

      const actions = document.createElement('div');
      actions.className = 'set-actions';
      const output = document.createElement('div');
      output.className = 'diff-out';

      btn(actions, 'btn-grad btn-sm', t('settings.toolbox.compare'), 'compare', () => {
        const diff = Diff.lines(original.value, changed.value);
        const counts = Diff.counts(diff);

        output.innerHTML = diff.length
          ? diff.map((d) =>
              '<div class="cmp-line cmp-' + (d.t === '=' ? 'same' : d.t === '+' ? 'add' : 'del') + '">' +
                '<span class="cmp-sign">' + (d.t === '=' ? ' ' : d.t) + '</span>' +
                '<span class="cmp-text">' + MD.esc(d.text) + '</span></div>'
            ).join('')
          : '<div class="set-note">' + t('settings.toolbox.diffEmpty') + '</div>';

        output.insertAdjacentHTML('afterbegin',
          '<div class="diff-sum">' + t('settings.toolbox.diffSummary', counts) + '</div>');
      });

      body.append(wrap, actions, output);
    }
  }

  /* =====================================================================
   * Data
   * =================================================================== */

  function drawData(root) {
    const chats = Store.chats;
    const messageCount = chats.reduce((n, c) => n + c.messages.length, 0);
    const globalStats = Chat.globalStats();

    const storageSection = section(root, 'database', t('settings.data.local'), t('settings.data.localDesc'));
    const summary = document.createElement('div');
    summary.className = 'stat-tiles';

    /** A compact storage tile. */
    const tile = (iconName, value, label) => {
      const node = document.createElement('div');
      node.className = 'stat-tile';
      node.innerHTML = icon(iconName, 'st-i') + '<span class="st-v"></span><span class="st-l"></span>';
      node.querySelector('.st-v').textContent = value;
      node.querySelector('.st-l').textContent = label;
      return node;
    };

    summary.append(
      tile('chat', String(chats.length), t('settings.data.chats')),
      tile('text', messageCount.toLocaleString(), t('settings.data.messages')),
      tile('hash', (globalStats.estimated ? '~' : '') + globalStats.tokens.toLocaleString(), t('settings.data.tokens')),
      tile('coin', globalStats.cost != null ? Util.fmtUsd(globalStats.cost) : t('common.unknown'), t('settings.data.spend'))
    );
    storageSection.appendChild(summary);

    const actions = document.createElement('div');
    actions.className = 'set-actions';

    btn(actions, 'btn-ghost', t('settings.data.export'), 'download', () => {
      const blob = new Blob([Store.exportAll()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'go-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      UI.toast(t('toast.backupDownloaded'));
    });

    btn(actions, 'btn-ghost', t('settings.data.import'), 'upload', () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.addEventListener('change', () => {
        const file = input.files && input.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
          try {
            Store.importAll(String(reader.result));
            UI.toast(t('toast.backupImported'));
            UI.applyTheme();
            UI.renderSidebar(); UI.renderModelChip(); UI.renderMessages(); UI.renderHud();
            draw();
          } catch (error) {
            UI.toast(t('settings.data.importError', { error: error.message }), 'error');
          }
        };
        reader.readAsText(file);
      });
      input.click();
    });

    btn(actions, 'btn-danger', t('settings.data.deleteAll'), 'trash', () => {
      if (!confirm(t('settings.data.deleteAllConfirm', { n: chats.length }))) return;
      Store.replaceChats([]);
      Chat.setActive(null);
      UI.clearRaceGrid();
      UI.renderSidebar(); UI.renderMessages(); UI.renderHud();
      draw();
      UI.toast(t('toast.allChatsDeleted'));
    });

    btn(actions, 'btn-danger', t('settings.data.factory'), 'refresh', () => {
      if (!confirm(t('settings.data.factoryConfirm'))) return;
      /* Remove every key GO owns - settings, chats, drafts and the model
         caches - then reload so the app starts again from its defaults. */
      const prefix = 'araspacz.go.';
      Object.keys(localStorage)
        .filter((key) => key.startsWith(prefix))
        .forEach((key) => localStorage.removeItem(key));
      location.reload();
    });

    storageSection.appendChild(actions);

    const note = document.createElement('div');
    note.className = 'set-note';
    note.textContent = t('settings.data.backupWarning');
    storageSection.appendChild(note);
  }

  /* =====================================================================
   * About
   * =================================================================== */

  function drawAbout(root) {
    const aboutSection = section(root, 'info', t('settings.about.title'), null);

    const element = document.createElement('div');
    element.className = 'about';
    element.innerHTML =
      '<div class="about-logo">' + UI.LOGO_IMG + '</div>' +
      '<div class="about-name grad-text">GO</div>' +
      '<div class="about-co">' + t('settings.about.by') + '</div>' +
      '<div class="about-dev"><span>' + t('settings.about.developedBy') + '</span><b>Rafiul Tanim</b></div>' +
      '<div class="about-ver"><span>' + t('settings.about.version') + '</span><b>v' + CONFIG.version + '</b></div>' +
      '<p class="about-text">' + t('settings.about.text') + '</p>';
    aboutSection.appendChild(element);

    const donateNote = document.createElement('div');
    donateNote.className = 'set-note';
    donateNote.textContent = CONFIG.donate.notice;
    aboutSection.appendChild(donateNote);

    const donateRow = document.createElement('div');
    donateRow.className = 'set-actions';
    btn(donateRow, 'btn-ghost', t('settings.about.buyCoffee'), 'coffee', () => { close(); UI.openDonate(); });
    aboutSection.appendChild(donateRow);

    /* --- privacy --- */
    const privacySection = section(root, 'shield', t('settings.about.privacy'), null);
    const privacy = document.createElement('div');
    privacy.className = 'privacy-grid';

    [
      ['database', t('settings.about.privacyLocal'), t('settings.about.privacyLocalDesc')],
      ['cpu', t('settings.about.privacyKeys'), t('settings.about.privacyKeysDesc')],
      ['filter', t('settings.about.privacyTelemetry'), t('settings.about.privacyTelemetryDesc')],
      ['trash', t('settings.about.privacyReset'), t('settings.about.privacyResetDesc')]
    ].forEach(([iconName, title, desc]) => {
      const item = document.createElement('div');
      item.className = 'privacy-item';
      item.innerHTML = icon(iconName, 'pv-i') + '<div><div class="pv-t"></div><div class="pv-d"></div></div>';
      item.querySelector('.pv-t').textContent = title;
      item.querySelector('.pv-d').textContent = desc;
      privacy.appendChild(item);
    });

    privacySection.appendChild(privacy);

    /* --- shortcuts --- */
    const keysSection = section(root, 'keyboard', t('settings.about.shortcuts'), null);
    const keys = document.createElement('div');
    keys.className = 'keys-grid';

    [
      ['Ctrl + K', t('settings.about.shortcutPalette')],
      ['Ctrl + N', t('settings.about.shortcutNewChat')],
      ['Ctrl + ,', t('settings.about.shortcutSettings')],
      ['Ctrl + F', t('settings.about.shortcutSearch')],
      ['Ctrl + Shift + F', t('settings.about.shortcutFind')],
      ['Ctrl + Shift + X', t('settings.about.shortcutFocus')],
      ['Enter', t('settings.about.shortcutSend')],
      ['Shift + Enter', t('settings.about.shortcutNewline')],
      ['Esc', t('settings.about.shortcutEsc')],
      ['/', t('settings.about.shortcutSlash')]
    ].forEach(([key, desc]) => {
      const row = document.createElement('div');
      row.className = 'key-row';
      row.innerHTML = '<kbd>' + key + '</kbd><span></span>';
      row.querySelector('span').textContent = desc;
      keys.appendChild(row);
    });

    keysSection.appendChild(keys);
  }

  return { open, close, draw };
})();
