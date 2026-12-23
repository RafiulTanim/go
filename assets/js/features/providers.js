/**
 * AraSpaceZ · GO - provider API layer
 * -----------------------------------------------------------------------------
 * One small client for every OpenAI-compatible backend the app supports:
 * OpenRouter, Yomi API, SiliconFlow and any local server (Ollama, LM Studio,
 * vLLM, llama.cpp).
 *
 * The layer is responsible for:
 *   - building request headers (including OpenRouter's attribution headers),
 *   - streaming server-sent events and reporting time-to-first-token,
 *   - collecting usage numbers and web-search citations,
 *   - image and video generation,
 *   - translating HTTP failures into errors the UI can act on.
 *
 * Errors carry an `status` property so upper layers can tell "this model is
 * gone" apart from "your key is wrong" and react accordingly.
 *
 * @module features/providers
 * @global Providers
 */
window.Providers = (function () {
  'use strict';

  const CACHE_TTL = 864e5;   // 24 hours, in milliseconds

  /* =====================================================================
   * Provider configuration
   * =================================================================== */

  /** Resolve the live configuration for a provider id. */
  function providerConfig(id) {
    const settings = Store.settings;
    const meta = CONFIG.providers[id] || CONFIG.providers.openrouter;
    const local = settings.providers[id] || {};
    return {
      id,
      name: meta.name,
      baseUrl: (local.baseUrl || meta.baseUrl).replace(/\/+$/, ''),
      apiKey: local.apiKey || '',
      needsKey: !!meta.needsKey
    };
  }

  /** True when the provider has everything it needs to answer a request. */
  function ready(id) {
    const provider = providerConfig(id);
    return !provider.needsKey || provider.apiKey.length > 0;
  }

  /** Request headers, including the bearer token and OpenRouter attribution. */
  function headers(provider) {
    const h = { 'Content-Type': 'application/json' };
    if (provider.apiKey) h.Authorization = 'Bearer ' + provider.apiKey;
    if (provider.id === 'openrouter') {
      h['HTTP-Referer'] = location.origin || 'https://araspacz.local';
      h['X-Title'] = 'AraSpaceZ GO';
    }
    return h;
  }

  /* =====================================================================
   * Errors
   * =================================================================== */

  /** Build an error that remembers the HTTP status. */
  function httpError(name, status, detail) {
    const error = new Error(name + ' HTTP ' + status + (detail ? ' · ' + detail : ''));
    error.status = status;
    error.detail = detail || '';
    return error;
  }

  /** Turn a failed response into an error that carries its status. */
  async function errorFromResponse(name, res) {
    let detail = '';
    try {
      const body = await res.json();
      detail = (body.error && body.error.message) || '';
    } catch (_) { /* the body was not JSON - keep the status only */ }
    return httpError(name, res.status, detail);
  }

  /* =====================================================================
   * Model discovery
   * =================================================================== */

  /**
   * Fetch the live model list from a provider.
   * @returns {Promise<{id: string, name: string}[]>}
   */
  async function listModels(id) {
    const provider = providerConfig(id);
    if (provider.needsKey && !provider.apiKey) {
      throw new Error(I18N.t('error.addKeyFirst'));
    }
    const res = await fetch(provider.baseUrl + '/models', { headers: headers(provider) });
    if (!res.ok) throw await errorFromResponse(provider.name, res);

    const json = await res.json();
    const arr = json.data || json.models || json;
    if (!Array.isArray(arr)) throw new Error(I18N.t('error.unexpectedModels', { name: provider.name }));

    return arr
      .map((m) => ({ id: m.id || m.slug || m.name, name: String(m.name || m.id || '') }))
      .filter((m) => m.id)
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  /* =====================================================================
   * Chat completions
   * =================================================================== */

  /**
   * Convert stored messages (which may carry attachments) into the wire format
   * understood by every OpenAI-compatible backend.
   */
  function toWireMessages(messages) {
    return messages.map((m) => {
      if (m.role === 'user' && m.attachments && m.attachments.length) {
        const parts = [];
        if (m.content) parts.push({ type: 'text', text: m.content });
        for (const a of m.attachments) {
          if (a.kind === 'image') {
            parts.push({ type: 'image_url', image_url: { url: a.dataUrl } });
          } else {
            parts.push({ type: 'text', text: I18N.t('attach.fileLabel', { name: a.name }) + '\n' + (a.text || '') });
          }
        }
        if (!parts.length) parts.push({ type: 'text', text: '(empty message)' });
        return { role: 'user', content: parts };
      }
      return { role: m.role, content: m.content || '' };
    });
  }

  /**
   * Consume one chunk of a server-sent-events stream.
   * @param {string} chunk - raw text from the reader
   * @param {string} buffer - leftover text carried over from the previous chunk
   * @param {Function} onDelta - called with every content delta
   * @param {Object} state - accumulates usage, annotations and tool activity
   * @returns {string} the new buffer
   */
  function parseSSE(chunk, buffer, onDelta, state) {
    buffer += chunk;
    const parts = buffer.split('\n');
    buffer = parts.pop();

    for (const raw of parts) {
      const line = raw.trim();
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') continue;

      try {
        const json = JSON.parse(data);
        if (json.usage) state.usage = json.usage;

        const choice = json.choices && json.choices[0];
        const delta = choice && choice.delta;

        if (delta && typeof delta.content === 'string' && delta.content) onDelta(delta.content);
        else if (typeof json.content === 'string' && json.content) onDelta(json.content);

        collectAnnotations(delta && delta.annotations, state);
        if (Array.isArray(delta && delta.tool_calls)) {
          state.toolCalls = (state.toolCalls || 0) + delta.tool_calls.length;
        }
        if (choice && choice.message) collectAnnotations(choice.message.annotations, state);
      } catch (_) {
        /* keep-alive ping or a partial frame - ignore it */
      }
    }
    return buffer;
  }

  /** Merge web-search citations into the state, without duplicates. */
  function collectAnnotations(list, state) {
    if (!Array.isArray(list) || !list.length) return;
    state.annotations = state.annotations || [];
    const seen = {};
    state.annotations.forEach((a) => { if (a && a.url) seen[a.url] = 1; });

    for (const a of list) {
      if (!a || !a.url || seen[a.url]) continue;
      seen[a.url] = 1;
      state.annotations.push({ url: a.url, title: a.title || a.url });
    }
  }

  /** How many web searches the model performed. */
  function searchesFrom(state) {
    const usage = state.usage;
    const reported = usage && usage.server_tool_use_details && usage.server_tool_use_details.web_search_requests;
    if (reported) return reported;
    return state.toolCalls || 0;
  }

  /** True when the caller supplied its own tool configuration. */
  function extraTools(extra) { return !!(extra && extra.tools); }

  /** Abortable delay, used to throttle the streaming speed. */
  const sleep = (ms, signal) => new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    if (signal) {
      signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
    }
  });

  /**
   * Send a chat completion request.
   *
   * @param {Object} opts
   * @param {string} opts.providerId
   * @param {string} opts.model
   * @param {Object[]} opts.messages - messages in the wire format
   * @param {AbortSignal} [opts.signal]
   * @param {Function} [opts.onDelta] - called with (fullText, delta)
   * @param {Object} [opts.extra] - extra body fields
   * @param {boolean} [opts.webSearch] - allow the model to search the web
   * @returns {Promise<{content: string, ms: number, ttft: number|null,
   *                    usage: Object|null, annotations: Object[], searches: number}>}
   */
  async function chat(opts) {
    const { providerId, model, messages, signal, onDelta, extra } = opts;
    const generation = Store.settings.generation;
    const provider = providerConfig(providerId);

    if (provider.needsKey && !provider.apiKey) {
      throw new Error(I18N.t('error.noApiKeyShort', { name: provider.name }));
    }
    if (!model) throw new Error(I18N.t('error.noModelSelectedShort'));

    const body = {
      model,
      messages: toWireMessages(messages),
      temperature: generation.temperature,
      max_tokens: generation.maxTokens,
      stream: !!generation.stream
    };

    if (body.stream && provider.id === 'openrouter') {
      body.stream_options = { include_usage: true };
      body.usage = { include: true };
    }
    if (extra) Object.assign(body, extra);

    /* Web search runs server-side: the model decides when it needs the internet. */
    const canSearch = provider.id === 'openrouter' && !body.tools && !extraTools(extra);
    if (opts.webSearch && canSearch) {
      body.tools = [{ type: 'openrouter:web_search', parameters: { max_results: 5 } }];
    }

    const startedAt = performance.now();
    const state = { usage: null, annotations: [], toolCalls: 0 };

    const res = await fetch(provider.baseUrl + '/chat/completions', {
      method: 'POST',
      headers: headers(provider),
      body: JSON.stringify(body),
      signal
    });
    if (!res.ok) throw await errorFromResponse(provider.name, res);

    let content = '';
    let ttft = null;
    const wrappedDelta = (chunk) => {
      if (ttft === null) ttft = Math.round(performance.now() - startedAt);
      content += chunk;
      if (onDelta) onDelta(content, chunk);
    };

    const throttle = Math.max(0, Number((Store.settings.generation || {}).throttle) || 0);

    if (body.stream && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer = parseSSE(decoder.decode(value, { stream: true }), buffer, wrappedDelta, state);
        if (throttle) await sleep(throttle, signal);
      }
    } else {
      const json = await res.json();
      content = (json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content) || '';
      if (json.usage) state.usage = json.usage;
      collectAnnotations(json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.annotations, state);
      ttft = Math.round(performance.now() - startedAt);
      if (onDelta) onDelta(content, content);
    }

    return {
      content,
      ms: Math.round(performance.now() - startedAt),
      ttft,
      usage: state.usage,
      annotations: state.annotations || [],
      searches: searchesFrom(state)
    };
  }

  /* =====================================================================
   * Image generation
   * =================================================================== */

  /**
   * Re-encode a generated image so a chat stays small in localStorage.
   * SVG is passed through untouched; everything else becomes WebP or JPEG.
   */
  function shrinkImage(dataUrl, mediaType, maxDim) {
    return new Promise((resolve) => {
      if (!mediaType || mediaType === 'image/svg+xml' || typeof document === 'undefined') {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, (maxDim || 1280) / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);

          const keepAlpha = /png|webp/.test(mediaType);
          let out = '';
          try {
            out = canvas.toDataURL(keepAlpha ? 'image/webp' : 'image/jpeg', 0.92);
          } catch (_) { /* canvas tainted or unsupported - keep the original */ }

          if (out && out.startsWith('data:image/') && out.length < dataUrl.length) resolve(out);
          else resolve(dataUrl);
        } catch (_) {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  /**
   * Generate one or more images.
   * @returns {Promise<{images: Object[], ms: number, usage: Object|null, cost: number|null}>}
   */
  async function generateImage(opts) {
    const provider = providerConfig('openrouter');
    if (!provider.apiKey) throw new Error(I18N.t('error.imageNeedsKey'));

    const body = { model: opts.model, prompt: opts.prompt, n: 1, output_format: 'png' };
    if (opts.aspect && opts.aspect !== 'auto') body.aspect_ratio = opts.aspect;
    if (opts.resolution) body.resolution = opts.resolution;
    if (extraTools(opts.extra)) Object.assign(body, opts.extra);

    const startedAt = performance.now();
    const res = await fetch(provider.baseUrl + '/images', {
      method: 'POST',
      headers: headers(provider),
      body: JSON.stringify(body),
      signal: opts.signal
    });
    if (!res.ok) throw await errorFromResponse('Image API', res);

    const json = await res.json();
    const raw = (json.data || []).filter((d) => d && d.b64_json);
    if (!raw.length) throw new Error(I18N.t('error.noImageReturned'));

    const images = [];
    for (const d of raw.slice(0, 4)) {
      const media = d.media_type || 'image/png';
      const url = 'data:' + media + ';base64,' + d.b64_json;
      images.push({ url: await shrinkImage(url, media, 1280), mediaType: media });
    }

    const usage = json.usage || null;
    return {
      images,
      ms: Math.round(performance.now() - startedAt),
      usage: usage
        ? {
            prompt: usage.prompt_tokens || 0,
            completion: usage.completion_tokens || 0,
            total: usage.total_tokens || 0,
            estimated: false
          }
        : null,
      cost: usage && usage.cost != null ? usage.cost : null
    };
  }

  /* =====================================================================
   * Model catalogs (image + video)
   * =================================================================== */

  /**
   * Read a cached catalog from localStorage.
   * @returns {Array|null} the cached list, or null when stale or missing
   */
  function readCache(key) {
    try {
      const cached = JSON.parse(localStorage.getItem(key) || 'null');
      if (cached && cached.ts && Date.now() - cached.ts < CACHE_TTL && Array.isArray(cached.list) && cached.list.length) {
        return cached.list;
      }
    } catch (_) { /* a corrupted cache is simply ignored */ }
    return null;
  }

  /** Store a catalog in localStorage, ignoring quota errors. */
  function writeCache(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify({ list, ts: Date.now() }));
    } catch (_) { /* storage full - the live list still works */ }
  }

  /**
   * Fetch a catalog of image models, with a 24-hour cache and an offline
   * fallback list.
   */
  async function listImageModels(force) {
    const key = CONFIG.imageModels.cacheKey;
    if (!force) {
      const cached = readCache(key);
      if (cached) return cached;
    }

    try {
      const provider = providerConfig('openrouter');
      const res = await fetch(provider.baseUrl + '/images/models', { headers: headers(provider) });
      if (res.ok) {
        const json = await res.json();
        const list = (json.data || [])
          .filter((m) => m && m.id)
          .map((m) => ({ id: m.id, name: m.name || m.id, streaming: !!m.supports_streaming }))
          .sort((a, b) => a.name.localeCompare(b.name));
        if (list.length) {
          writeCache(key, list);
          return list;
        }
      }
    } catch (_) { /* offline - fall through to the cache or the built-in list */ }

    const cached = readCache(key);
    if (cached) return cached;
    return CONFIG.imageModels.fallback.slice();
  }

  /**
   * Fetch a catalog of video models, with a 24-hour cache and an offline
   * fallback list.
   */
  async function listVideoModels(force) {
    const key = CONFIG.videoModels.cacheKey;
    if (!force) {
      const cached = readCache(key);
      if (cached) return cached;
    }

    try {
      const provider = providerConfig('openrouter');
      const res = await fetch(provider.baseUrl + '/video/models', { headers: headers(provider) });
      if (res.ok) {
        const json = await res.json();
        const list = (json.data || [])
          .filter((m) => m && m.id)
          .map((m) => ({ id: m.id, name: m.name || m.id }))
          .sort((a, b) => a.name.localeCompare(b.name));
        if (list.length) {
          writeCache(key, list);
          return list;
        }
      }
    } catch (_) { /* offline - fall through to the cache or the built-in list */ }

    const cached = readCache(key);
    if (cached) return cached;
    return CONFIG.videoModels.fallback.slice();
  }

  /**
   * Generate a video.
   * @returns {Promise<{videos: Object[], ms: number, usage: Object|null, cost: number|null}>}
   */
  async function generateVideo(opts) {
    const provider = providerConfig('openrouter');
    if (!provider.apiKey) throw new Error(I18N.t('error.videoNeedsKey'));

    const body = { model: opts.model, prompt: opts.prompt };
    if (opts.aspect && opts.aspect !== 'auto') body.aspect_ratio = opts.aspect;
    if (opts.duration) body.duration = opts.duration;

    const startedAt = performance.now();
    const res = await fetch(provider.baseUrl + '/video', {
      method: 'POST',
      headers: headers(provider),
      body: JSON.stringify(body),
      signal: opts.signal
    });
    if (!res.ok) throw await errorFromResponse('Video API', res);

    const json = await res.json();
    const raw = (json.data || []).filter((d) => d && (d.video_url || d.b64_json));
    if (!raw.length) throw new Error(I18N.t('error.noVideoReturned'));

    const videos = [];
    for (const d of raw.slice(0, 2)) {
      const media = d.media_type || 'video/mp4';
      let url = d.video_url;
      if (d.b64_json && !url) url = 'data:' + media + ';base64,' + d.b64_json;
      videos.push({ url, mediaType: media });
    }

    const usage = json.usage || null;
    return {
      videos,
      ms: Math.round(performance.now() - startedAt),
      usage: usage
        ? {
            prompt: usage.prompt_tokens || 0,
            completion: usage.completion_tokens || 0,
            total: usage.total_tokens || 0,
            estimated: false
          }
        : null,
      cost: usage && usage.cost != null ? usage.cost : null
    };
  }

  /* =====================================================================
   * Active model helpers
   * =================================================================== */

  /** The model id currently selected for a provider. */
  function activeModel(providerId) {
    const id = providerId || Store.settings.activeProvider;
    return Store.settings.models[id] || '';
  }

  /** The offline fallback catalog for a provider. */
  function catalog(providerId) {
    return CONFIG.modelCatalog[providerId] || [];
  }

  /* =====================================================================
   * Model auto-recovery
   * =================================================================== */

  /* Non-chat models cannot be used with /chat/completions, so they must never
     be picked as a replacement. */
  const NON_CHAT_RE = /embed|rerank|bge|tts|asr|whisper|speech|classifier|reward|stable-diffusion|sdxl|flux|dall|imagen|cogview|kolors|banana|seedream|midjourney|ideogram|recraft|-vl-|audio|vision|video|ray-2|kling|hailuo|gen-4|pika/i;

  /** True when a model id looks like a chat model. */
  function isChatModel(id) {
    return typeof id === 'string' && id.length > 0 && !NON_CHAT_RE.test(id);
  }

  /** Chat families, ordered by how likely they are to answer well. */
  const FAMILY_RANK = ['deepseek', 'qwen', 'kimi', 'glm', 'gpt', 'claude', 'gemini', 'llama', 'grok', 'mistral'];

  /** Position of a model family in the ranking. */
  function rankOf(id) {
    const low = id.toLowerCase();
    for (let i = 0; i < FAMILY_RANK.length; i++) {
      if (low.indexOf(FAMILY_RANK[i]) !== -1) return i;
    }
    return FAMILY_RANK.length;
  }

  /**
   * Pick a sensible replacement model.
   *
   * Priority:
   *   1. the configured default, if it is available;
   *   2. another model from the same family as the failed one;
   *   3. a known chat family, preferring chat/instruct variants;
   *   4. the first candidate.
   */
  function pickSmartDefault(providerId, ids, failedModel) {
    if (!ids || !ids.length) return null;

    const preferred = (CONFIG.defaultSettings.models && CONFIG.defaultSettings.models[providerId]) || '';
    if (preferred && ids.indexOf(preferred) !== -1) return preferred;

    const chatModels = ids.filter(isChatModel);
    const pool = chatModels.length ? chatModels : ids;
    const failedFamily = failedModel
      ? (FAMILY_RANK.find((f) => failedModel.toLowerCase().indexOf(f) !== -1) || '')
      : '';

    function score(id) {
      const low = id.toLowerCase();
      let value = 0;
      if (failedFamily && low.indexOf(failedFamily) !== -1) value -= 1000;  // keep the family
      value += rankOf(id) * 100;
      if (/chat|instruct/.test(low)) value -= 50;
      return value;
    }

    const sorted = pool.slice().sort((a, b) => score(a) - score(b) || a.localeCompare(b));
    return sorted[0] || pool[0] || null;
  }

  /**
   * Find a working replacement for a model that is no longer available.
   *
   * Returns null when the failed model is still listed (an auth or parameter
   * problem, not an availability problem) or when the list cannot be fetched.
   */
  async function recoverModel(providerId, failedModel) {
    try {
      const list = await listModels(providerId);
      const ids = list.map((m) => m.id).filter(Boolean);
      if (!ids.length) return null;
      if (failedModel && ids.indexOf(failedModel) !== -1) return null;
      return pickSmartDefault(providerId, ids, failedModel);
    } catch (_) {
      return null;
    }
  }

  return {
    providerConfig, ready, listModels, chat, toWireMessages, activeModel, catalog,
    generateImage, listImageModels, generateVideo, listVideoModels, recoverModel
  };
})();
