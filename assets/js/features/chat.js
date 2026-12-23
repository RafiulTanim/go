/**
 * AraSpaceZ · GO - conversation engine
 * -----------------------------------------------------------------------------
 * Everything that happens inside a chat:
 *
 *   - sending a message and streaming the answer back,
 *   - generating images and videos,
 *   - continuing a cut-off answer,
 *   - GO RACE: running one prompt on several models in parallel, judging the
 *     answers and merging them into a consensus,
 *   - editing, forking, rating, pinning and deleting messages,
 *   - usage statistics for a single chat and for the whole browser.
 *
 * The engine never touches the DOM - it reports what happened through the
 * handler callbacks it is given, and the UI layer decides how to show it.
 *
 * @module features/chat
 * @global Chat
 */
window.Chat = (function () {
  'use strict';

  /** @type {string|null} id of the conversation currently open */
  let activeId = null;
  /** @type {AbortController|null} controller of the running request */
  let controller = null;
  /** @type {AbortController[]} controllers of the running race lanes */
  let raceControllers = [];
  /** @type {boolean} true while a request is in flight */
  let busy = false;
  /** @type {Object|null} the most recent race, kept for compare and consensus */
  let lastRace = null;

  /* =====================================================================
   * Conversation lifecycle
   * =================================================================== */

  /** Generate a short, collision-resistant id. */
  function uid() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  /** Create and store a new, empty conversation. */
  function newChat() {
    const chat = {
      id: uid(),
      title: I18N.t('common.newChat'),
      provider: Store.settings.activeProvider,
      model: Providers.activeModel(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
      raceHistory: []
    };
    Store.saveChat(chat);
    activeId = chat.id;
    return chat;
  }

  /** The conversation currently open. */
  function active() { return activeId ? Store.getChat(activeId) : null; }

  /** Open a conversation by id. */
  function setActive(id) { activeId = id; }

  /** The id of the conversation currently open. */
  function getActiveId() { return activeId; }

  /** True while a request is running. */
  function isBusy() { return busy; }

  /** Mark a conversation as changed and persist it. */
  function touch(chat) {
    chat.updatedAt = Date.now();
    if (!Store.saveChat(chat)) UI.toast(I18N.t('toast.localStorageFull'), 'warn');
  }

  /** Give a conversation a title derived from its first user message. */
  function autoTitle(chat) {
    const first = chat.messages.find((m) => m.role === 'user');
    if (first && chat.title === I18N.t('common.newChat')) {
      chat.title =
        (first.content || I18N.t('common.imageChat'))
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 48) || I18N.t('common.newChat');
    }
  }

  /* =====================================================================
   * Prompt assembly
   * =================================================================== */

  /**
   * The system prompt sent with every request.
   *
   * It is internal: it is never displayed and cannot be edited in the UI.
   * The selected persona adds exactly one extra role instruction on top.
   */
  function systemContent() {
    const persona = (I18N.personas || []).find((p) => p.id === Store.settings.persona);
    return persona && persona.prompt
      ? CONFIG.systemPrompt + '\n\n' + persona.prompt
      : CONFIG.systemPrompt;
  }

  /** Build the message list sent to the model for a conversation. */
  function buildMessages(chat) {
    const messages = [{ role: 'system', content: systemContent() }];
    for (const m of chat.messages) {
      if (m.kind === 'image' || m.kind === 'video') continue;   // media results are not text context
      if (m.role === 'user' || m.role === 'assistant') messages.push(m);
    }
    return messages;
  }

  /* =====================================================================
   * Content analysis and cost
   * =================================================================== */

  /** Count words, characters, code blocks, headings, lists and links. */
  function analyze(text) {
    const s = text || '';
    return {
      words: (s.trim().match(/\S+/g) || []).length,
      chars: s.length,
      code: Math.floor(((s.match(/```/g) || []).length) / 2),
      headings: (s.match(/^#{1,6}\s/gm) || []).length,
      lists: (s.match(/^\s*[-*+]\s/gm) || []).length + (s.match(/^\s*\d+[.)]\s/gm) || []).length,
      links: (s.match(/\[[^\]]+\]\(https?:\/\/[^)]+\)/g) || []).length
    };
  }

  /**
   * Estimate the cost of a request from the list prices in `CONFIG.pricing`.
   * Returns null when the price of the model is unknown.
   */
  function costUsd(model, providerId, usage) {
    if (!usage) return null;
    if (providerId === 'local') return 0;
    const price = CONFIG.pricing[model];
    if (!price) return null;
    const prompt = usage.prompt || 0;
    const completion = usage.completion || 0;
    if (!prompt && !completion) return 0;
    return (prompt / 1e6) * price.in + (completion / 1e6) * price.out;
  }

  /** Turn an API usage object into the shape the UI expects. */
  function usageFrom(res, wireMessages) {
    if (res.usage && res.usage.total_tokens) {
      return {
        prompt: res.usage.prompt_tokens || 0,
        completion: res.usage.completion_tokens || 0,
        total: res.usage.total_tokens,
        estimated: false
      };
    }
    const estimate = estimateUsage(wireMessages, res.content);
    return {
      prompt: estimate.prompt_tokens,
      completion: estimate.completion_tokens,
      total: estimate.total_tokens,
      estimated: true
    };
  }

  /** Rough token estimate for a request, used when a provider sends no usage. */
  function estimateUsage(messages, content) {
    let promptChars = 0;
    for (const m of messages) {
      promptChars += (m.content || '').length;
      for (const a of (m.attachments || [])) {
        promptChars += a.kind === 'image' ? 2000 : (a.text || '').length;
      }
    }
    const prompt = Math.max(1, Math.round(promptChars / 4));
    const completion = Math.max(1, Math.round((content || '').length / 4));
    return { prompt_tokens: prompt, completion_tokens: completion, total_tokens: prompt + completion, estimated: true };
  }

  /** Copy the response metadata onto the stored assistant message. */
  function finishAssistant(msg, res, wireMessages) {
    msg.content = res.content;
    msg.ms = res.ms;
    msg.ttft = res.ttft;
    msg.usage = usageFrom(res, wireMessages);
    msg.stats = analyze(res.content);
    msg.cost = costUsd(msg.model, msg.provider, msg.usage);
    if (res.annotations && res.annotations.length) msg.annotations = res.annotations;
    if (res.searches) msg.searches = res.searches;
    if (res.ms && msg.usage.completion) msg.tps = Math.round((msg.usage.completion / res.ms) * 1000);
  }

  /* =====================================================================
   * Errors
   * =================================================================== */

  /**
   * True for errors a different model might fix.
   * 404, or a 400/422 that mentions the model. Auth and quota errors are not
   * fixed by switching models.
   */
  function isModelAvailabilityError(error) {
    const status = error && error.status;
    if (status === 404) return true;
    const message = ((error && error.message) || '').toLowerCase();
    if ((status === 400 || status === 422) && /model/.test(message)) return true;
    return false;
  }

  /** Turn a raw HTTP error into a message a user can act on. */
  function friendlyError(error, providerId) {
    const status = error && error.status;
    const name = Providers.providerConfig(providerId).name;
    if (status === 401 || status === 403) return I18N.t('error.rejectedKey', { name });
    if (status === 404) return I18N.t('error.modelUnavailable', { name });
    if (status === 429) return I18N.t('error.rateLimited', { name });
    if (status >= 500) return I18N.t('error.serverUnavailable', { name, code: status });
    return error.message;
  }

  /* =====================================================================
   * Sending a message
   * =================================================================== */

  /**
   * Send a message and stream the answer.
   *
   * @param {string} text
   * @param {Object} handlers - onUserEcho, onAssistantStart, onAssistantDelta,
   *   onAssistantDone, onError, onFinally
   * @param {Object[]} [attachments]
   */
  async function send(text, handlers, attachments) {
    if (busy) return;

    const providerId = Store.settings.activeProvider;
    let model = Providers.activeModel(providerId) || (active() && active().model);

    if (!Providers.ready(providerId)) {
      handlers.onError(new Error(I18N.t('error.noApiKey', { name: Providers.providerConfig(providerId).name })));
      return;
    }
    if (!model) {
      handlers.onError(new Error(I18N.t('error.noModelSelected')));
      return;
    }

    const chat = active() || newChat();
    chat.provider = providerId;
    chat.model = model;

    const userMessage = { role: 'user', content: text, ts: Date.now() };
    if (attachments && attachments.length) userMessage.attachments = attachments;
    chat.messages.push(userMessage);
    autoTitle(chat);
    touch(chat);
    handlers.onUserEcho(chat);

    const assistantMessage = {
      role: 'assistant', content: '', model, provider: providerId,
      ts: Date.now(), ms: null, error: null
    };
    chat.messages.push(assistantMessage);
    handlers.onAssistantStart(chat, assistantMessage);

    const wireMessages = buildMessages(chat).slice(0, -1);

    busy = true;
    controller = new AbortController();

    try {
      const callChat = (m) => Providers.chat({
        providerId,
        model: m,
        messages: wireMessages,
        signal: controller.signal,
        webSearch: providerId === 'openrouter' && Store.settings.webSearch !== false,
        onDelta: (full) => handlers.onAssistantDelta(assistantMessage, full)
      });

      try {
        finishAssistant(assistantMessage, await callChat(model), wireMessages);
      } catch (error) {
        if (error.name === 'AbortError') throw error;

        /* The model vanished: fetch the live list, switch once and retry.
           Auth and quota problems are not fixed by a switch. */
        const alternative = isModelAvailabilityError(error)
          ? await Providers.recoverModel(providerId, model)
          : null;

        if (!alternative || alternative === model) {
          assistantMessage.error = friendlyError(error, providerId);
          handlers.onError(new Error(assistantMessage.error));
        } else {
          model = alternative;
          Store.setSetting('models.' + providerId, alternative);
          chat.model = alternative;
          assistantMessage.model = alternative;
          assistantMessage.content = '';
          assistantMessage.error = null;

          UI.toast(I18N.t('toast.modelSwitched', {
            model: UI.friendlyModel(alternative, providerId) || alternative
          }), 'warn');
          UI.renderModelChip();

          try {
            finishAssistant(assistantMessage, await callChat(alternative), wireMessages);
          } catch (secondError) {
            if (secondError.name === 'AbortError') throw secondError;
            assistantMessage.error = friendlyError(secondError, providerId);
            handlers.onError(new Error(assistantMessage.error));
          }
        }
      }
    } catch (error) {
      /* Aborted by the user - keep whatever was streamed so far. */
      assistantMessage.content = assistantMessage.content || '_Stopped._';
      assistantMessage.stopped = true;
      assistantMessage.stats = analyze(assistantMessage.content);
    } finally {
      busy = false;
      controller = null;
      touch(chat);
      handlers.onAssistantDone(chat, assistantMessage);
      if (handlers.onFinally) handlers.onFinally();
    }
  }

  /* =====================================================================
   * Image generation
   * =================================================================== */

  /** Generate an image from a prompt and store it as an assistant message. */
  async function generateImage(text, handlers) {
    if (busy) return;

    if (Store.settings.activeProvider === 'local') {
      handlers.onError(new Error(I18N.t('error.imageOnOpenRouter')));
      return;
    }
    if (!Providers.ready('openrouter')) {
      handlers.onError(new Error(I18N.t('error.imageNeedsKey')));
      return;
    }

    const model = Store.settings.imageModel || (CONFIG.imageModels.fallback[0] || {}).id;
    if (!model) {
      handlers.onError(new Error(I18N.t('error.noImageModel')));
      return;
    }

    const chat = active() || newChat();
    const userMessage = { role: 'user', content: text, ts: Date.now(), imagePrompt: true };
    chat.messages.push(userMessage);
    autoTitle(chat);
    touch(chat);
    handlers.onUserEcho(chat);

    const message = {
      role: 'assistant', kind: 'image', content: '', images: [],
      model, provider: 'openrouter', ts: Date.now(), ms: null, error: null, pending: true
    };
    chat.messages.push(message);
    handlers.onAssistantStart(chat, message);

    busy = true;
    controller = new AbortController();

    try {
      const res = await Providers.generateImage({
        model,
        prompt: text,
        aspect: Store.settings.imageAspect || 'auto',
        signal: controller.signal
      });
      message.images = res.images;
      message.usage = res.usage;
      message.cost = res.cost;
      message.ms = res.ms;
      message.pending = false;
    } catch (error) {
      message.pending = false;
      if (error.name === 'AbortError') {
        message.content = '_Stopped._';
        message.stopped = true;
      } else {
        message.error = error.message;
        handlers.onError(error);
      }
    } finally {
      busy = false;
      controller = null;
      touch(chat);
      handlers.onAssistantDone(chat, message);
      if (handlers.onFinally) handlers.onFinally();
    }
  }

  /* =====================================================================
   * Video generation
   * =================================================================== */

  /** Generate a video from a prompt and store it as an assistant message. */
  async function generateVideo(text, handlers) {
    if (busy) return;

    if (Store.settings.activeProvider === 'local') {
      handlers.onError(new Error(I18N.t('error.videoOnOpenRouter')));
      return;
    }
    if (!Providers.ready('openrouter')) {
      handlers.onError(new Error(I18N.t('error.videoNeedsKey')));
      return;
    }

    const model = Store.settings.videoModel || (CONFIG.videoModels.fallback[0] || {}).id;
    if (!model) {
      handlers.onError(new Error(I18N.t('error.noVideoModel')));
      return;
    }

    const chat = active() || newChat();
    const userMessage = { role: 'user', content: text, ts: Date.now(), videoPrompt: true };
    chat.messages.push(userMessage);
    autoTitle(chat);
    touch(chat);
    handlers.onUserEcho(chat);

    const message = {
      role: 'assistant', kind: 'video', content: '', videos: [],
      model, provider: 'openrouter', ts: Date.now(), ms: null, error: null, pending: true
    };
    chat.messages.push(message);
    handlers.onAssistantStart(chat, message);

    busy = true;
    controller = new AbortController();

    try {
      const res = await Providers.generateVideo({
        model,
        prompt: text,
        aspect: Store.settings.videoAspect || '16:9',
        duration: Store.settings.videoDuration || 5,
        signal: controller.signal
      });
      message.videos = res.videos;
      message.usage = res.usage;
      message.cost = res.cost;
      message.ms = res.ms;
      message.pending = false;
    } catch (error) {
      message.pending = false;
      if (error.name === 'AbortError') {
        message.content = '_Stopped._';
        message.stopped = true;
      } else {
        message.error = error.message;
        handlers.onError(error);
      }
    } finally {
      busy = false;
      controller = null;
      touch(chat);
      handlers.onAssistantDone(chat, message);
      if (handlers.onFinally) handlers.onFinally();
    }
  }

  /* =====================================================================
   * Continuing an answer
   * =================================================================== */

  /** Resume an answer that was cut off or stopped. */
  async function continueFrom(index, handlers) {
    if (busy) return;

    const chat = active();
    if (!chat) return;
    const message = chat.messages[index];
    if (!message || message.role !== 'assistant') return;

    const providerId = message.provider || chat.provider || Store.settings.activeProvider;
    const model = message.model || Providers.activeModel(providerId);
    if (!Providers.ready(providerId)) {
      handlers.onError(new Error(I18N.t('error.noApiKey', { name: Providers.providerConfig(providerId).name })));
      return;
    }

    const partial = message.content || '';
    const wireMessages = [{ role: 'system', content: systemContent() }]
      .concat(chat.messages.slice(0, index + 1).map((m) => ({ role: m.role, content: m.content || '' })))
      .concat([{
        role: 'user',
        content: 'Continue exactly where you stopped. Do not repeat anything you already wrote - resume from the last unfinished sentence and finish the answer.'
      }]);

    busy = true;
    controller = new AbortController();
    message.error = null;
    message.stopped = false;
    handlers.onAssistantStart(chat, message);

    try {
      const res = await Providers.chat({
        providerId, model, messages: wireMessages, signal: controller.signal,
        onDelta: (full) => handlers.onAssistantDelta(message, partial + full)
      });

      const added = usageFrom(res, wireMessages);
      if (message.usage) {
        message.usage = {
          prompt: message.usage.prompt + added.prompt,
          completion: message.usage.completion + added.completion,
          total: message.usage.total + added.total,
          estimated: message.usage.estimated || added.estimated
        };
      } else {
        message.usage = added;
      }

      message.ms = (message.ms || 0) + res.ms;
      message.ttft = res.ttft;
      message.continued = true;
      message.stats = analyze(partial + res.content);
      message.cost = costUsd(model, providerId, message.usage);
      if (message.ms && message.usage.completion) {
        message.tps = Math.round((message.usage.completion / message.ms) * 1000);
      }
    } catch (error) {
      if (error.name === 'AbortError') message.stopped = true;
      else { message.error = error.message; handlers.onError(error); }
    } finally {
      busy = false;
      controller = null;
      touch(chat);
      handlers.onAssistantDone(chat, message);
      if (handlers.onFinally) handlers.onFinally();
    }
  }

  /* =====================================================================
   * GO RACE
   * =================================================================== */

  /**
   * Run one prompt on several models in parallel.
   *
   * @param {string} text
   * @param {Object} handlers - onRaceStart, onRaceDelta, onRaceDone, onError …
   * @param {Object[]} [attachments]
   */
  async function race(text, handlers, attachments) {
    if (busy) return;

    const settings = Store.settings;
    const providerId = settings.activeProvider;
    const models = (settings.race.models || []).filter(Boolean);

    if (!Providers.ready(providerId)) {
      handlers.onError(new Error(I18N.t('error.noApiKey', { name: Providers.providerConfig(providerId).name })));
      return;
    }
    if (models.length < 2) {
      handlers.onError(new Error(I18N.t('error.raceNeedsTwo')));
      return;
    }

    const chat = active() || newChat();
    chat.provider = providerId;

    const userMessage = { role: 'user', content: text, ts: Date.now() };
    if (attachments && attachments.length) userMessage.attachments = attachments;
    chat.messages.push(userMessage);
    autoTitle(chat);
    touch(chat);
    handlers.onUserEcho(chat);

    const history = buildMessages(chat);
    const lanes = models.map((model, i) => ({
      id: i, model, content: '', ms: null, ttft: null, usage: null, stats: null,
      cost: null, tps: null, error: null, done: false, stopped: false, timedOut: false
    }));

    lastRace = { chatId: chat.id, providerId, history, lanes, prompt: text, verdict: null, adopted: false };
    handlers.onRaceStart(chat, lanes);

    busy = true;
    raceControllers = lanes.map(() => new AbortController());
    await runLanes(lanes, providerId, history, handlers, raceControllers, settings.race.timeoutSec);

    /* --- judge the lanes --- */
    const okLanes = lanes.filter((l) => !l.error && l.content);
    let verdict = null;
    if (settings.race.mode === 'judge' && okLanes.length >= 2) {
      if (handlers.onJudgeStart) handlers.onJudgeStart(lanes);
      try {
        verdict = await judge(text, lanes, providerId);
      } catch (error) {
        verdict = { error: error.message };
      }
      lastRace.verdict = verdict;
      if (handlers.onJudgeDone) handlers.onJudgeDone(lanes, verdict);
    }

    /* --- auto-adopt policy --- */
    const auto = settings.race.autoAdopt;
    let autoMessage = null;
    if (auto && auto !== 'off' && okLanes.length) {
      let pick = null;
      if (auto === 'judge' && verdict && verdict.winnerIndex != null) pick = lanes[verdict.winnerIndex];
      else if (auto === 'fastest') pick = okLanes.reduce((a, b) => ((a.ms || 1e9) <= (b.ms || 1e9) ? a : b));
      else if (auto === 'longest') pick = okLanes.reduce((a, b) => (a.content.length >= b.content.length ? a : b));

      if (pick && pick.content) {
        autoMessage = adoptRace(
          pick,
          verdict && verdict.winnerIndex != null && lanes[verdict.winnerIndex] === pick ? verdict : null
        );
      }
    }

    /* --- compact race record for the usage dashboard --- */
    chat.raceHistory = chat.raceHistory || [];
    chat.raceHistory.unshift({
      ts: Date.now(),
      prompt: String(text).replace(/\s+/g, ' ').slice(0, 140),
      models: lanes.map((l) => l.model),
      winner: verdict && verdict.winnerIndex != null ? lanes[verdict.winnerIndex].model : null,
      tokens: okLanes.reduce((n, l) => n + ((l.usage && l.usage.total) || 0), 0),
      seconds: okLanes.length ? Math.round(Math.max.apply(null, okLanes.map((l) => l.ms || 0)) / 100) / 10 : 0
    });
    chat.raceHistory = chat.raceHistory.slice(0, 25);

    busy = false;
    raceControllers = [];
    touch(chat);
    handlers.onRaceDone(chat, lanes, { verdict, autoMsg: autoMessage });
    if (handlers.onFinally) handlers.onFinally();
  }

  /** Run every lane in parallel, with an optional per-lane timeout. */
  async function runLanes(lanes, providerId, history, handlers, controllers, timeoutSec) {
    const timeoutMs = Math.max(0, Number(timeoutSec) || 0) * 1000;

    await Promise.all(lanes.map(async (lane, index) => {
      let timer = null;
      if (timeoutMs) {
        timer = setTimeout(() => {
          lane.timedOut = true;
          try { controllers[index].abort(); } catch (_) { /* already finished */ }
        }, timeoutMs);
      }

      try {
        const res = await Providers.chat({
          providerId,
          model: lane.model,
          messages: history,
          signal: controllers[index].signal,
          onDelta: (full) => { lane.content = full; handlers.onRaceDelta(index, lane); }
        });
        lane.ms = res.ms;
        lane.ttft = res.ttft;
        lane.usage = usageFrom(res, history);
        if (lane.usage.completion && res.ms) {
          lane.tps = Math.round((lane.usage.completion / res.ms) * 1000);
        }
      } catch (error) {
        if (error.name === 'AbortError') {
          if (lane.timedOut) lane.error = I18N.t('error.laneTimeout', { n: Math.round(timeoutMs / 1000) });
          else lane.stopped = true;
        } else {
          lane.error = error.message;
        }
      } finally {
        if (timer) clearTimeout(timer);

        if (lane.content) {
          lane.stats = analyze(lane.content);
          if (!lane.usage) {
            const estimate = estimateUsage(history, lane.content);
            lane.usage = {
              prompt: estimate.prompt_tokens,
              completion: estimate.completion_tokens,
              total: estimate.total_tokens,
              estimated: true
            };
            if (lane.ms) lane.tps = Math.round((lane.usage.completion / lane.ms) * 1000);
          }
          lane.cost = costUsd(lane.model, providerId, lane.usage);
        }

        lane.done = true;
        handlers.onRaceDelta(index, lane);
      }
    }));
  }

  /**
   * Ask a model to judge the lanes and pick the best answer.
   * @returns {Promise<Object>} the verdict
   */
  async function judge(prompt, lanes, providerId) {
    const candidates = lanes
      .map((l, i) => ({ l, n: i + 1 }))
      .filter((x) => x.l.content && !x.l.error);

    const listing = candidates.map((x) => 'Candidate ' + x.n + ' (' + x.l.model + '):\n' + x.l.content).join('\n\n');
    const judgeModel = Providers.activeModel(providerId) || candidates[0].l.model;

    const res = await Providers.chat({
      providerId,
      model: judgeModel,
      messages: [
        { role: 'system', content: CONFIG.judgePrompt },
        { role: 'user', content: 'Prompt:\n' + prompt + '\n\n' + listing }
      ],
      signal: null,
      onDelta: null,
      extra: { temperature: 0 }
    });

    const out = res.content || '';
    const winnerMatch = out.match(/WINNER:\s*(\d+)/i);
    const reason = (out.match(/REASON:\s*(.+)/i) || [, ''])[1].trim();

    const scores = {};
    const block = out.match(/SCORES:\s*([\s\S]*?)(?:\n\s*\n|$)/i);
    if (block) {
      block[1].split('\n').forEach((line) => {
        const match = line.match(/(\d+)\s*[=:]\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/);
        if (match) {
          scores[+match[1]] = {
            accuracy: +match[2],
            completeness: +match[3],
            clarity: +match[4],
            instructions: +match[5]
          };
        }
      });
    }

    if (!winnerMatch) return { error: I18N.t('error.judgeNoVerdict'), raw: out, judgeModel, ms: res.ms };

    const number = parseInt(winnerMatch[1], 10);
    const pick = candidates.find((x) => x.n === number);
    if (!pick) return { error: I18N.t('error.judgeUnknownCandidate'), raw: out, judgeModel, ms: res.ms };

    return {
      winnerIndex: lanes.indexOf(pick.l),
      reason,
      judgeModel,
      ms: res.ms,
      scores,
      order: candidates.map((x) => lanes.indexOf(x.l))
    };
  }

  /** Copy a lane's answer into the conversation as a normal assistant message. */
  function adoptRace(lane, judgeInfo) {
    const chat = active();
    if (!chat || !lane) return null;

    const message = {
      role: 'assistant',
      content: lane.content,
      model: lane.model,
      provider: chat.provider,
      ts: Date.now(),
      ms: lane.ms,
      ttft: lane.ttft,
      usage: lane.usage,
      tps: lane.tps,
      stats: lane.stats,
      cost: lane.cost,
      race: true
    };
    if (judgeInfo && judgeInfo.reason) {
      message.judgeReason = judgeInfo.reason;
      message.judgeModel = judgeInfo.judgeModel;
    }

    chat.messages.push(message);
    chat.model = lane.model;
    touch(chat);
    if (lastRace) lastRace.adopted = true;
    return message;
  }

  /* =====================================================================
   * GO Consensus
   * =================================================================== */

  /** Merge every finished lane into one synthesized answer. */
  async function consensus(lanes, handlers) {
    if (busy) return;

    const ok = (lanes || []).filter((l) => l && l.content && !l.error);
    if (ok.length < 2) {
      handlers.onError(new Error(I18N.t('error.consensusNeedsTwo')));
      return;
    }

    const providerId = Store.settings.activeProvider;
    if (!Providers.ready(providerId)) {
      handlers.onError(new Error(I18N.t('error.noApiKey', { name: Providers.providerConfig(providerId).name })));
      return;
    }

    const model = Providers.activeModel(providerId);
    if (!model) {
      handlers.onError(new Error(I18N.t('error.noModelForConsensus')));
      return;
    }

    const chat = active();
    const prompt = (lastRace && lastRace.prompt) || '';
    const listing = ok.map((l, i) => '### Candidate ' + (i + 1) + ' - ' + l.model + '\n\n' + l.content).join('\n\n');
    const wireMessages = [
      { role: 'system', content: CONFIG.consensusPrompt },
      { role: 'user', content: 'Original prompt:\n' + prompt + '\n\nCandidate answers:\n\n' + listing }
    ];

    const message = {
      role: 'assistant', content: '', model, provider: providerId,
      ts: Date.now(), ms: null, consensus: true, error: null
    };
    if (chat) chat.messages.push(message);

    busy = true;
    controller = new AbortController();
    if (handlers.onConsensusStart) handlers.onConsensusStart(message);

    try {
      const res = await Providers.chat({
        providerId, model, messages: wireMessages, extra: { temperature: 0.4 },
        signal: controller.signal,
        onDelta: (full) => handlers.onConsensusDelta && handlers.onConsensusDelta(message, full)
      });
      finishAssistant(message, res, wireMessages);
    } catch (error) {
      if (error.name === 'AbortError') {
        message.content = message.content || '_Stopped._';
        message.stopped = true;
      } else {
        message.error = error.message;
        handlers.onError(error);
      }
    } finally {
      busy = false;
      controller = null;
      if (chat) touch(chat);
      if (handlers.onConsensusDone) handlers.onConsensusDone(message);
      if (handlers.onFinally) handlers.onFinally();
    }
  }

  /** Re-run a single lane of the last race. */
  async function rerunLane(index, handlers) {
    if (!lastRace || busy) return;

    const { providerId, history, lanes } = lastRace;
    const lane = lanes[index];
    if (!lane) return;

    lane.content = '';
    lane.error = null;
    lane.done = false;
    lane.ms = null;
    lane.ttft = null;
    lane.usage = null;
    lane.stats = null;
    lane.cost = null;
    lane.tps = null;
    lane.stopped = false;
    lane.timedOut = false;

    busy = true;
    raceControllers = [new AbortController()];
    await runLanes([lane], providerId, history, {
      onRaceDelta: () => handlers.onRaceDelta(index, lane)
    }, raceControllers, Store.settings.race.timeoutSec);

    busy = false;
    raceControllers = [];
    if (handlers.onRerunDone) handlers.onRerunDone(lanes);
  }

  /** Abort whatever is running right now. */
  function stop() {
    if (controller) controller.abort();
    raceControllers.forEach((c) => { try { c.abort(); } catch (_) { /* already done */ } });
  }

  /* =====================================================================
   * Editing conversations
   * =================================================================== */

  /** Throw away the last answer and send the previous question again. */
  function regenerate(handlers) {
    const chat = active();
    if (!chat) return Promise.resolve();

    let wasImage = false;
    while (chat.messages.length && chat.messages[chat.messages.length - 1].role === 'assistant') {
      if (chat.messages[chat.messages.length - 1].kind === 'image') wasImage = true;
      chat.messages.pop();
    }

    const lastUser = [...chat.messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) { Store.saveChat(chat); return Promise.resolve(); }

    const attachments = lastUser.attachments;
    chat.messages.pop();
    Store.saveChat(chat);

    if (wasImage) return generateImage(lastUser.content, handlers);
    return send(lastUser.content, handlers, attachments);
  }

  /** Replace a message and resend from that point. */
  function editAndResend(index, newText, handlers) {
    if (busy) return Promise.resolve();
    const chat = active();
    if (!chat) return Promise.resolve();

    const original = chat.messages[index];
    const attachments = original && original.attachments;
    chat.messages = chat.messages.slice(0, index);
    touch(chat);
    return send(newText, handlers, attachments);
  }

  /** Delete one message from any conversation. */
  function deleteMessage(chatId, index) {
    const chat = Store.getChat(chatId);
    if (!chat) return;
    chat.messages.splice(index, 1);
    touch(chat);
  }

  /** Rate a message: 1 = helpful, -1 = not helpful, 0 = clear the rating. */
  function rate(index, value) {
    const chat = active();
    if (!chat) return 0;
    const message = chat.messages[index];
    if (!message) return 0;
    message.rating = message.rating === value ? 0 : value;
    touch(chat);
    return message.rating || 0;
  }

  /** Fork a conversation at a message into a new one. */
  function fork(index) {
    const source = active();
    if (!source) return null;

    const chat = {
      id: uid(),
      title: (source.title || I18N.t('common.chatTitle')).slice(0, 44) + I18N.t('common.forkSuffix'),
      provider: source.provider,
      model: source.model,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: source.messages.slice(0, index + 1).map((m) => JSON.parse(JSON.stringify(m))),
      raceHistory: []
    };
    Store.saveChat(chat);
    activeId = chat.id;
    return chat;
  }

  /** Remove every message from the open conversation. */
  function clearMessages() {
    const chat = active();
    if (!chat) return false;
    chat.messages = [];
    chat.title = I18N.t('common.newChat');
    touch(chat);
    return true;
  }

  /** Rename a conversation. */
  function renameChat(id, title) {
    const chat = Store.getChat(id);
    if (!chat) return;
    chat.title = title.trim() || chat.title;
    touch(chat);
  }

  /** Pin or unpin a conversation. */
  function togglePin(id) {
    const chat = Store.getChat(id);
    if (!chat) return false;
    chat.pinned = !chat.pinned;
    touch(chat);
    return !!chat.pinned;
  }

  /** Bookmark or un-bookmark a message. */
  function toggleStar(index) {
    const chat = active();
    if (!chat) return false;
    const message = chat.messages[index];
    if (!message) return false;
    message.starred = !message.starred;
    touch(chat);
    return !!message.starred;
  }

  /* =====================================================================
   * Statistics
   * =================================================================== */

  /** Usage numbers for a single conversation. */
  function chatStats(chatId) {
    const chat = Store.getChat(chatId);
    if (!chat) return null;

    let prompt = 0, completion = 0, tokens = 0, estimated = false, ms = 0, responses = 0;
    let chars = 0, words = 0, cost = 0, costKnown = true, up = 0, down = 0;
    const models = {};

    for (const m of chat.messages) {
      const content = m.content || '';
      chars += content.length;
      words += (content.trim().match(/\S+/g) || []).length;

      if (m.role !== 'assistant') continue;

      responses++;
      if (m.usage) {
        prompt += m.usage.prompt || 0;
        completion += m.usage.completion || 0;
        tokens += m.usage.total || 0;
        if (m.usage.estimated) estimated = true;
      }
      if (m.ms) ms += m.ms;
      if (m.model) models[m.model] = (models[m.model] || 0) + 1;
      if (m.rating === 1) up++;
      if (m.rating === -1) down++;
      if (m.cost == null) costKnown = false; else cost += m.cost;
    }

    return {
      messages: chat.messages.length, responses, prompt, completion, tokens, estimated,
      seconds: +(ms / 1000).toFixed(1), ms, chars, words,
      cost: costKnown ? cost : null, models, up, down,
      races: (chat.raceHistory || []).length
    };
  }

  /** Usage numbers across every conversation in this browser. */
  function globalStats() {
    let chats = Store.chats.length, messages = 0, responses = 0;
    let prompt = 0, completion = 0, tokens = 0, estimated = false, ms = 0;
    let cost = 0, costKnown = true, up = 0, down = 0, races = 0;
    const perDay = {};
    const perModelMap = {};

    for (const c of Store.chats) {
      messages += c.messages.length;
      races += (c.raceHistory || []).length;

      for (const m of c.messages) {
        if (m.role !== 'assistant') continue;
        responses++;

        const day = new Date(m.ts || c.updatedAt).toISOString().slice(0, 10);
        const model = m.model || 'unknown';
        if (!perModelMap[model]) perModelMap[model] = { model, tokens: 0, count: 0, rating: 0, ms: 0 };
        const entry = perModelMap[model];

        if (m.rating) {
          entry.rating += m.rating;
          if (m.rating === 1) up++;
          if (m.rating === -1) down++;
        }

        if (m.usage) {
          const total = m.usage.total || 0;
          prompt += m.usage.prompt || 0;
          completion += m.usage.completion || 0;
          tokens += total;
          if (m.usage.estimated) estimated = true;
          entry.tokens += total;

          if (!perDay[day]) perDay[day] = { date: day, tokens: 0, count: 0 };
          perDay[day].tokens += total;
          perDay[day].count++;
        }

        if (m.ms) { ms += m.ms; entry.ms += m.ms; }
        if (m.race && m.model) entry.rating += 1;
        if (m.cost == null) costKnown = false; else cost += m.cost;
        entry.count++;
      }
    }

    const days = [];
    for (let i = 13; i >= 0; i--) {
      const day = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      days.push(perDay[day] || { date: day, tokens: 0, count: 0 });
    }

    const perModel = Object.values(perModelMap).sort((a, b) => b.tokens - a.tokens);
    const topModel = perModel.slice().sort((a, b) => b.rating - a.rating || b.tokens - a.tokens)[0] || null;

    return {
      chats, messages, responses, prompt, completion, tokens, estimated,
      seconds: +(ms / 1000).toFixed(1), ms,
      cost: costKnown ? cost : null, costPartial: !costKnown,
      races, up, down, days, perModel, topModel
    };
  }

  return {
    uid, newChat, active, setActive, getActiveId, send, race, adoptRace, rerunLane,
    generateImage, generateVideo, consensus, continueFrom, fork, rate, clearMessages,
    stop, regenerate, editAndResend, renameChat, deleteMessage, touch, isBusy,
    togglePin, toggleStar, systemContent,
    chatStats, globalStats, analyze, costUsd, estimateUsage,
    getLastRace: () => lastRace
  };
})();
