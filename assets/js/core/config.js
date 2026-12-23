/**
 * AraSpaceZ · GO - configuration
 * -----------------------------------------------------------------------------
 * Machine-readable facts only: identifiers, endpoints, limits, colour palettes
 * and default values.
 *
 * Everything a human reads lives in `core/i18n.js`, so adding a language never
 * requires touching this file.
 *
 * @module core/config
 * @global CONFIG
 */
window.CONFIG = (function () {
  'use strict';

  return {
    /** Product name shown in the title bar. */
    appName: 'GO',
    /** Application version - keep in sync with package.json. */
    version: '1.0.0',
    /** Organisation behind the product. */
    company: 'AraSpaceZ',
    /** One-line product description. */
    tagline: I18N.t('app.tagline'),
    /** Active locale, mirrored from the i18n module. */
    locale: I18N.locale,

    /* ------------------------------------------------------------------
     * Internal prompts - sent to the model, never shown in the interface.
     * ---------------------------------------------------------------- */
    systemPrompt: I18N.prompts.system,
    judgePrompt: I18N.prompts.judge,
    enhancerPrompt: I18N.prompts.enhancer,
    consensusPrompt: I18N.prompts.consensus,

    /* ------------------------------------------------------------------
     * localStorage keys
     * ---------------------------------------------------------------- */
    storageKeys: {
      settings: 'araspacz.go.settings.v1',
      chats: 'araspacz.go.chats.v1',
      drafts: 'araspacz.go.drafts.v1'
    },

    /* ------------------------------------------------------------------
     * Image generation (OpenRouter Image API)
     * The live catalog is fetched and cached for 24 hours; this list keeps
     * the picker usable while offline.
     * ---------------------------------------------------------------- */
    imageModels: {
      cacheKey: 'araspacz.go.imagemodels.v1',
      fallback: [
        { id: 'openai/gpt-image-2.6-sunburst', name: 'GPT Image 2.6' },
        { id: 'google/gemini-nano-banana-2.1', name: 'Nano Banana 2.1' },
        { id: 'bytedance-seed/seedream-5-0-pro', name: 'Seedream 5.0 Pro' },
        { id: 'bytedance-seed/seedream-5-0-flash', name: 'Seedream 5.0 Flash' },
        { id: 'black-forest-labs/flux-3-image', name: 'FLUX 3 Image' },
        { id: 'qwen/qwen-image-3-pro', name: 'Qwen Image 3 Pro' },
        { id: 'recraft/recraft-v4.1-flash', name: 'Recraft V4.1 Flash' },
        { id: 'x-ai/grok-imagine-image-2.0', name: 'Grok Imagine 2.0' },
        { id: 'microsoft/mai-image-2.6', name: 'MAI Image 2.6' },
        { id: 'meta/muse-image', name: 'Muse Image' }
      ]
    },

    /* ------------------------------------------------------------------
     * Video generation (OpenRouter video models)
     * ---------------------------------------------------------------- */
    videoModels: {
      cacheKey: 'araspacz.go.videomodels.v1',
      fallback: [
        { id: 'luma/dream-machine-ray-2', name: 'Luma Ray 2' },
        { id: 'klingai/kling-v2.1', name: 'Kling 2.1' },
        { id: 'minimax/hailuo-02', name: 'Hailuo 02' },
        { id: 'runway/gen-4', name: 'Runway Gen-4' },
        { id: 'pika/pika-2.0', name: 'Pika 2.0' },
        { id: 'stable-video-diffusion/svd-xt', name: 'Stable Video Diffusion' }
      ]
    },

    /* ------------------------------------------------------------------
     * Attachment limits
     * ---------------------------------------------------------------- */
    attachments: {
      maxCount: 4,
      maxImageMB: 8,
      imageMaxDim: 1280,
      imageQuality: 0.85,
      maxTextKB: 150,
      textExts: [
        'txt', 'md', 'json', 'js', 'ts', 'jsx', 'tsx', 'py', 'html', 'css', 'csv',
        'log', 'xml', 'yml', 'yaml', 'sql', 'sh', 'c', 'cpp', 'java', 'rb', 'go',
        'rs', 'php', 'ini', 'conf', 'gitignore', 'env', 'svg'
      ]
    },

    /* ------------------------------------------------------------------
     * Themes - colours only; the display names live in the i18n module.
     * ---------------------------------------------------------------- */
    themes: [
      { id: 'obsidian', a: '#6366f1', b: '#22d3ee', bg: '#030304', surface: '#0a0a11', panel: '#101019', text: '#e8e8f0', muted: '#8b8b9a', dark: true },
      { id: 'graphite', a: '#d4d4d8', b: '#71717a', bg: '#050505', surface: '#0d0d0d', panel: '#141414', text: '#e4e4e7', muted: '#8a8a93', dark: true },
      { id: 'midnight', a: '#3b82f6', b: '#38bdf8', bg: '#020409', surface: '#060d1a', panel: '#0a1424', text: '#e2e8f4', muted: '#7d8aa0', dark: true },
      { id: 'amethyst', a: '#a855f7', b: '#ec4899', bg: '#060309', surface: '#0e0a17', panel: '#150e21', text: '#ece7f4', muted: '#978ba8', dark: true },
      { id: 'emerald', a: '#10b981', b: '#84cc16', bg: '#020704', surface: '#06110b', panel: '#0a1a11', text: '#e4f0e8', muted: '#83a08e', dark: true },
      { id: 'sunset', a: '#f59e0b', b: '#f43f5e', bg: '#0a0402', surface: '#140a05', panel: '#1b0f07', text: '#f4e9e2', muted: '#a8907e', dark: true },
      { id: 'crimson', a: '#ef4444', b: '#fb923c', bg: '#080203', surface: '#120709', panel: '#190b0e', text: '#f2e6e7', muted: '#a58a8d', dark: true },
      { id: 'ocean', a: '#06b6d4', b: '#818cf8', bg: '#01070a', surface: '#05111a', panel: '#091824', text: '#e2eef4', muted: '#7e97a6', dark: true },
      { id: 'arctic', a: '#4f46e5', b: '#0ea5e9', bg: '#f4f5f8', surface: '#ffffff', panel: '#ffffff', text: '#1a1a22', muted: '#6e6e7a', dark: false }
    ],

    /* ------------------------------------------------------------------
     * Providers
     * ---------------------------------------------------------------- */
    providers: {
      openrouter: {
        id: 'openrouter',
        name: I18N.providerNames.openrouter.name,
        shortName: I18N.providerNames.openrouter.shortName,
        baseUrl: 'https://openrouter.ai/api/v1',
        needsKey: true,
        keysPage: 'https://openrouter.ai/settings/keys'
      },
      local: {
        id: 'local',
        name: I18N.providerNames.local.name,
        shortName: I18N.providerNames.local.shortName,
        baseUrl: 'http://localhost:11434/v1',
        needsKey: false,
        presets: [
          { name: 'Ollama', url: 'http://localhost:11434/v1' },
          { name: 'LM Studio', url: 'http://localhost:1234/v1' },
          { name: 'vLLM', url: 'http://localhost:8000/v1' },
          { name: 'llama.cpp', url: 'http://localhost:8080/v1' }
        ]
      },
      yomi: {
        id: 'yomi',
        name: I18N.providerNames.yomi.name,
        shortName: I18N.providerNames.yomi.shortName,
        baseUrl: 'https://api.yomiapi.com/v1',
        needsKey: true,
        keysPage: 'https://console.yomiapi.com/keys',
        loginPage: 'https://console.yomiapi.com/login'
      },
      siliconflow: {
        id: 'siliconflow',
        name: I18N.providerNames.siliconflow.name,
        shortName: I18N.providerNames.siliconflow.shortName,
        baseUrl: 'https://api.siliconflow.cn/v1',
        needsKey: true,
        keysPage: 'https://cloud.siliconflow.cn/user/ak',
        loginPage: 'https://cloud.siliconflow.cn/login'
      }
    },

    /* ------------------------------------------------------------------
     * Default settings - merged over whatever is stored in the browser.
     * ---------------------------------------------------------------- */
    defaultSettings: {
      activeProvider: 'openrouter',
      providers: {
        openrouter: { apiKey: '', enabled: true, baseUrl: 'https://openrouter.ai/api/v1' },
        local: { apiKey: '', enabled: true, baseUrl: 'http://localhost:11434/v1' },
        yomi: { apiKey: '', enabled: true, baseUrl: 'https://api.yomiapi.com/v1' },
        siliconflow: { apiKey: '', enabled: true, baseUrl: 'https://api.siliconflow.cn/v1' }
      },
      models: { openrouter: 'openai/gpt-4o-mini', local: '', yomi: '', siliconflow: '' },

      race: {
        enabled: false,
        mode: 'judge',                 // 'manual' | 'judge'
        models: [
          'openai/gpt-4o',
          'anthropic/claude-sonnet-4',
          'google/gemini-2.5-pro',
          'deepseek/deepseek-chat',
          'meta-llama/llama-3.3-70b-instruct',
          'x-ai/grok-2-1212'
        ],
        timeoutSec: 180,               // per-lane hard timeout, 0 = unlimited
        autoAdopt: 'judge',            // 'off' | 'fastest' | 'longest' | 'judge'
        scorecard: true,               // show the judge scorecard after a judged race
        compare: true                  // allow lane-vs-lane compare after a race
      },

      generation: { temperature: 0.7, maxTokens: 2048, stream: true, throttle: 0 },

      webSearch: true,                // let the model search the web when it needs it
      imageMode: false,               // composer starts in image generation mode
      imageModel: 'openai/gpt-image-2.6-sunburst',
      imageAspect: 'auto',
      videoMode: false,               // composer starts in video generation mode
      videoModel: 'luma/dream-machine-ray-2',
      videoAspect: '16:9',
      videoDuration: 5,

      theme: 'obsidian',
      accentOverride: '',
      textSize: 'md',
      persona: 'default',
      sendOnEnter: true,
      showStats: true,
      hud: true,
      sound: false,
      reduceMotion: false,
      voice: true,
      readAloudRate: 1,

      promptLibrary: I18N.promptLibrary.map((p) => Object.assign({}, p))
    },

    /* ------------------------------------------------------------------
     * Approximate list prices in USD per 1M tokens.
     * Shown as an estimate only - never as an invoice.
     * ---------------------------------------------------------------- */
    pricing: {
      'openai/gpt-4o': { in: 2.5, out: 10 },
      'openai/gpt-4o-mini': { in: 0.15, out: 0.6 },
      'anthropic/claude-sonnet-4': { in: 3, out: 15 },
      'anthropic/claude-3.5-haiku': { in: 0.8, out: 4 },
      'google/gemini-2.5-pro': { in: 1.25, out: 10 },
      'google/gemini-2.5-flash': { in: 0.3, out: 2.5 },
      'google/gemini-2.0-flash-001': { in: 0.1, out: 0.4 },
      'deepseek/deepseek-chat': { in: 0.27, out: 1.1 },
      'deepseek/deepseek-r1': { in: 0.55, out: 2.19 },
      'meta-llama/llama-3.3-70b-instruct': { in: 0.3, out: 0.4 },
      'qwen/qwen-2.5-72b-instruct': { in: 0.35, out: 0.4 },
      'mistralai/mistral-small-3.1-24b-instruct': { in: 0.1, out: 0.3 },
      'x-ai/grok-2-1212': { in: 2, out: 10 }
    },

    /* ------------------------------------------------------------------
     * Offline fallback catalogue of chat models.
     * ---------------------------------------------------------------- */
    modelCatalog: {
      openrouter: [
        { id: 'openai/gpt-4o', name: 'GPT-4o' },
        { id: 'openai/gpt-4o-mini', name: 'GPT-4o mini' },
        { id: 'anthropic/claude-sonnet-4', name: 'Claude Sonnet 4' },
        { id: 'anthropic/claude-3.5-haiku', name: 'Claude 3.5 Haiku' },
        { id: 'google/gemini-2.5-pro', name: 'Gemini 2.5 Pro' },
        { id: 'google/gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
        { id: 'google/gemini-2.0-flash-001', name: 'Gemini 2.0 Flash' },
        { id: 'deepseek/deepseek-chat', name: 'DeepSeek V3' },
        { id: 'deepseek/deepseek-r1', name: 'DeepSeek R1' },
        { id: 'meta-llama/llama-3.3-70b-instruct', name: 'Llama 3.3 70B' },
        { id: 'qwen/qwen-2.5-72b-instruct', name: 'Qwen 2.5 72B' },
        { id: 'mistralai/mistral-small-3.1-24b-instruct', name: 'Mistral Small 3.1' },
        { id: 'x-ai/grok-2-1212', name: 'Grok 2' }
      ],
      local: []
    },

    /* ------------------------------------------------------------------
     * Donation - voluntary support. QR codes live in assets/img/coffee/.
     * ---------------------------------------------------------------- */
    donate: {
      notice: I18N.donateNotice,
      channels: [
        {
          id: 'btc',
          name: 'Bitcoin (BTC)',
          address: 'bc1qqnp4v45k0fl5fddw8yv3l7x597smjl077x8x73',
          qr: 'assets/img/coffee/bc1qqnp4v45k0fl5fddw8yv3l7x597smjl077x8x73.jpg'
        },
        {
          id: 'trx',
          name: 'Tron (TRX)',
          address: 'TRx17DSZwoNjB895EXnQ1PJWjCFVcZyn1A',
          qr: 'assets/img/coffee/TRx17DSZwoNjB895EXnQ1PJWjCFVcZyn1A.jpg'
        }
      ]
    },

    /* ------------------------------------------------------------------
     * Easter egg - the Konami code still works.
     * ---------------------------------------------------------------- */
    KONAMI: ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']
  };
})();
