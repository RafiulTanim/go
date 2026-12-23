/**
 * AraSpaceZ · GO - internationalisation
 * -----------------------------------------------------------------------------
 * EVERY piece of human-readable copy in the app lives in this file.
 *
 * `core/config.js` holds machine-readable facts (ids, URLs, colours, limits).
 * This file holds the words a human reads: interface labels, button captions,
 * toast messages, error messages, theme names, personas, the prompt library and
 * the internal system prompts.
 *
 * Adding a language therefore means copying this file, translating the values
 * and pointing `index.html` at the copy - no other application file has to
 * change.
 *
 * Usage
 * -----
 *   I18N.t('toast.copied')                     → "Copied"
 *   I18N.t('race.modelsLoaded', { n: 12 })     → "12 models loaded"
 *
 * Placeholders use `{name}` and are replaced verbatim by the params object.
 * A missing key falls back to the key itself, which makes gaps obvious
 * instead of silently rendering an empty string.
 *
 * @module core/i18n
 * @global I18N
 */
window.I18N = (function () {
  'use strict';

  /** Locale identifier. Change this when copying the file for a new language. */
  const LOCALE = 'en';

  /* =====================================================================
   * Interface copy
   * =================================================================== */
  const STRINGS = {

    /* ------------------------------------------------------------------
     * Shared vocabulary
     * ---------------------------------------------------------------- */
    'common.you': 'You',
    'common.cancel': 'Cancel',
    'common.copy': 'Copy',
    'common.close': 'Close',
    'common.loading': 'Loading…',
    'common.refresh': 'Refresh',
    'common.unknown': 'unknown',
    'common.tokens': 'tokens',
    'common.words': 'words',
    'common.messages': 'messages',
    'common.generation': 'gen time',
    'common.cost': 'est. cost',
    'common.signOut': 'Sign out',
    'common.keysPage': 'Keys page',
    'common.model': 'Model',
    'common.total': 'Total',
    'common.selected': 'selected',
    'common.active': 'active',
    'common.signedIn': 'signed in',
    'common.keySaved': 'key saved',
    'common.keyStoredLocally': 'Key stored in this browser only',
    'common.removeAttachment': 'Remove attachment',
    'common.selectModel': 'select a model',
    'common.newChat': 'New chat',
    'common.imageChat': 'Image chat',
    'common.chatTitle': 'Chat',
    'common.forkSuffix': ' (fork)',

    /* ------------------------------------------------------------------
     * Application shell
     * ---------------------------------------------------------------- */
    'app.title': 'GO by AraSpaceZ - ChatGPT, Gemini, Grok & Private AI Chat',
    'app.description': 'GO by AraSpaceZ: private AI chat for ChatGPT (GPT-4o), Gemini, Grok, Claude, DeepSeek & local LLMs. Bring your own key; chats stay in your browser.',
    'app.tagline': 'Private multi-model AI chat.',
    'app.heroSub': 'Private multi-model AI chat by AraSpaceZ with ChatGPT (GPT-4o), Gemini, Grok, Claude, DeepSeek and local LLMs. Your keys, your history, your device.',
    'app.exportedFrom': 'Exported from GO by AraSpaceZ',
    'app.footer': 'GO by AraSpaceZ · private multi-model AI chat',
    'app.goModeUnlocked': 'GO MODE UNLOCKED · AraSpaceZ',
    'app.composerHint': '<kbd>Enter</kbd> send · <kbd>Shift+Enter</kbd> new line · <kbd>/</kbd> commands · <kbd>Ctrl+K</kbd> palette · <kbd>Ctrl+N</kbd> new chat · <kbd>Esc</kbd> stop',
    'app.composerPlaceholder': 'Message GO… or type / for commands',
    'app.composerPlaceholderImage': 'Describe the image you want GO to generate…',
    'app.composerPlaceholderVideo': 'Describe the video you want GO to generate…',
    'app.searchChats': 'Search chats…',
    'app.closeSidebar': 'Close sidebar',
    'app.openSidebar': 'Open sidebar',
    'app.findInChat': 'Find in chat (Ctrl+Shift+F)',
    'app.findPlaceholder': 'Find in this chat…',
    'app.findPrev': 'Previous match',
    'app.findNext': 'Next match',
    'app.findClose': 'Close search',
    'app.changeModel': 'Change model',
    'app.chatOptions': 'Chat options',
    'app.commandPalette': 'Command palette (Ctrl+K)',
    'app.focusMode': 'Focus mode (Ctrl+Shift+X)',
    'app.raceTitle': 'GO RACE: run this prompt on several models in parallel and adopt the best answer',
    'app.tokenUsage': 'Token usage',
    'app.connectionStatus': 'Connection status',
    'app.donateTitle': 'GO makes no money · buy a coffee if you feel like it, skip it if you don\'t',
    'app.dropTitle': 'Drop images or files to attach',
    'app.dropHint': 'PNG, JPG, SVG, TXT, MD, JSON, code · up to 4 per message',
    'app.attachButton': 'Attach images or files',
    'app.imageModeButton': 'Generate an image instead of chatting',
    'app.videoModeButton': 'Generate a video instead of chatting',
    'app.webButton': 'Let the model search the web when it needs current information',
    'app.enhanceButton': 'Polish this prompt with AI',
    'app.voiceButton': 'Voice input',
    'app.personaButton': 'Choose a persona for the model',
    'app.sendButton': 'Send',
    'app.stopButton': 'Stop generation (Esc)',
    'app.generateImageButton': 'Generate image',
    'app.imageMode': 'Image',
    'app.videoMode': 'Video',
    'app.ratioAuto': 'ratio · auto',
    'app.ratioLabel': 'ratio · {ratio}',
    'app.secondsLabel': '{n} seconds',
    'app.refreshImageModels': 'Refresh the image model list',
    'app.refreshVideoModels': 'Refresh the video model list',
    'app.imageModelLabel': 'Image generation model',
    'app.videoModelLabel': 'Video generation model',
    'app.aspectLabel': 'Aspect ratio',
    'app.durationLabel': 'Duration (seconds)',
    'app.donateButton': 'Buy a coffee',
    'app.message': 'Message',
    'app.newChat': 'New chat',
    'app.settings': 'Settings',
    'app.modelPicker': 'Model picker',
    'app.scrollLatest': 'Scroll to latest',
    'app.brandSeries': 'AraSpaceZ',

    /* ------------------------------------------------------------------
     * Toasts and transient feedback
     * ---------------------------------------------------------------- */
    'toast.copied': 'Copied',
    'toast.promptCopied': 'Prompt copied',
    'toast.addressCopied': 'Address copied',
    'toast.copyFailed': 'Copy failed · select the address and copy it manually',
    'toast.chatDeleted': 'Chat deleted',
    'toast.chatCleared': 'Chat cleared',
    'toast.chatRenamed': 'Chat renamed',
    'toast.chatExportedMd': 'Chat exported as Markdown',
    'toast.chatExportedJson': 'Chat exported as JSON',
    'toast.chatExportedHtml': 'Chat exported as HTML',
    'toast.raceExported': 'Race exported as Markdown',
    'toast.pinned': 'Pinned · {title}',
    'toast.unpinned': 'Unpinned · {title}',
    'toast.saved': 'Saved to bookmarks',
    'toast.unsaved': 'Removed from bookmarks',
    'toast.forked': 'Forked into a new chat',
    'toast.busyWait': 'Wait for the answer to finish',
    'toast.busyStopFirst': 'Stop the current response first',
    'toast.busyWaitRun': 'Wait for the current run to finish',
    'toast.localStorageFull': 'Local storage is full · delete old chats to keep saving',
    'toast.themeChanged': 'Theme: {name}',
    'toast.imageModeOn': 'Image mode on · choose a model, describe it, send',
    'toast.videoModeOn': 'Video mode on · choose a model, describe it, send',
    'toast.chatModeOn': 'Chat mode on',
    'toast.webSearchOn': 'Web search on · the model looks things up only when it needs current information',
    'toast.webSearchOff': 'Web search off · answers come only from the model',
    'toast.imageModelSet': 'Image model · {name}',
    'toast.videoModelSet': 'Video model · {name}',
    'toast.modelsLoaded': '{n} models loaded',
    'toast.imageModelsLoaded': '{n} image models loaded',
    'toast.videoModelsLoaded': '{n} video models loaded',
    'toast.modelSwitched': 'Model unavailable · switched to {model}',
    'toast.raceOn': 'GO Race on · every prompt runs on several models in parallel',
    'toast.raceOff': 'GO Race off',
    'toast.raceOnShort': 'GO Race on · every prompt runs on several models',
    'toast.focusOn': 'Focus mode on',
    'toast.focusOff': 'Focus mode off',
    'toast.promptPolished': 'Prompt polished',
    'toast.promptPolishing': 'Polishing your prompt…',
    'toast.promptEmpty': 'Write a prompt first',
    'toast.promptBusy': 'Busy · wait for the current answer',
    'toast.promptInserted': 'Prompt inserted',
    'toast.promptDeleted': 'Prompt deleted',
    'toast.promptDefaultsRestored': 'Default prompts restored',
    'toast.personaSet': 'Persona: {name}',
    'toast.sourceCloud': 'Source: cloud models',
    'toast.sourceLocal': 'Source: local models',
    'toast.consensusMerging': 'GO Consensus is merging every answer…',
    'toast.consensusReady': 'Consensus answer ready',
    'toast.laneRerunDone': 'Lane re-run finished',
    'toast.adopted': 'Adopted the answer from {name}',
    'toast.winnerAdopted': 'Winner adopted',
    'toast.stoppingLanes': 'Stopping all lanes',
    'toast.backupDownloaded': 'Backup downloaded',
    'toast.backupImported': 'Backup imported',
    'toast.allChatsDeleted': 'All chats deleted',
    'toast.readingAloud': 'Reading aloud',
    'toast.nothingToRead': 'Nothing to read',
    'toast.nothingToReadYet': 'No answer to read yet',
    'toast.voiceUnavailable': 'Voice input is not available in this browser',
    'toast.readAloudUnavailable': 'Read aloud is not available in this browser',
    'toast.voiceError': 'Voice input: {reason}',
    'toast.voiceStopped': 'Voice input stopped',
    'toast.voiceStartFailed': 'Could not start voice input',
    'toast.listening': 'Listening · speak now',
    'toast.alreadySignedIn': 'Already signed in to {provider}',
    'toast.noChatOpen': 'No chat open',
    'toast.noRaceToMerge': 'No race to merge',

    /* ------------------------------------------------------------------
     * HUD and statistics
     * ---------------------------------------------------------------- */
    'hud.thisChat': 'This chat: {n} tokens',
    'hud.tokenSplit': 'prompt {prompt} · completion {completion}',
    'hud.answers': '{n} answers · {seconds}s generation · {words} words',
    'hud.estimatedCost': 'estimated cost {cost}',
    'hud.races': '{n} races',
    'hud.allChats': 'All chats: {tokens} tokens · {chats} chats · {messages} messages',
    'hud.allChatsSplit': 'prompt {prompt} · completion {completion} · {seconds}s generating',
    'hud.estimatedSpend': 'estimated spend {cost}',
    'hud.openDashboard': 'Click for the full usage dashboard',

    /* ------------------------------------------------------------------
     * Units
     * ---------------------------------------------------------------- */
    'unit.tokens': 'tok',
    'unit.words': '{n}w',
    'unit.characters': '{n} ch',
    'unit.codeBlocks': '{n} code',
    'unit.in': 'in {n}',
    'unit.out': 'out {n}',
    'chart.noData': 'No data yet',
    'chart.max': 'max {n}',

    /* ------------------------------------------------------------------
     * Sidebar
     * ---------------------------------------------------------------- */
    'sidebar.group.pinned': 'Pinned',
    'sidebar.group.today': 'Today',
    'sidebar.group.yesterday': 'Yesterday',
    'sidebar.group.week': 'Previous 7 days',
    'sidebar.group.month': 'Previous 30 days',
    'sidebar.group.older': 'Older',
    'sidebar.empty': 'No conversations yet.',
    'sidebar.emptySearch': 'No chats match your search.',
    'sidebar.pinChat': 'Pin chat to the top',
    'sidebar.unpinChat': 'Unpin chat',
    'sidebar.deleteChat': 'Delete chat',
    'sidebar.deleteConfirm': 'Delete "{title}"? This cannot be undone.',
    'sidebar.chatMeta': '{n} msg · {tokens} tok',
    'sidebar.status.ready': 'ready',
    'sidebar.status.setup': 'setup needed',
    'sidebar.status.connected': '{name} connected',
    'sidebar.status.connect': 'Open Settings to connect {name}',
    'sidebar.usageLabel.one': 'tokens · {n} chat',
    'sidebar.usageLabel.other': 'tokens · {n} chats',
    'sidebar.usageTitle': 'Token usage across every chat · open the usage dashboard',

    /* ------------------------------------------------------------------
     * Attachments
     * ---------------------------------------------------------------- */
    'attach.maxReached': 'Up to {n} attachments per message',
    'attach.tooLarge': '{name} is larger than {n}MB',
    'attach.unsupportedType': 'Cannot attach .{ext} · use text, code, md, csv, json or svg',
    'attach.textTooLarge': '{name} is over {n}KB',
    'attach.failed': 'Could not attach {name}',
    'attach.ready.one': '{n} attachment ready',
    'attach.ready.other': '{n} attachments ready',
    'attach.tokenEstimate': 'Approximate size of this message: {n} tokens (images count as about 2000 each)',
    'attach.readImageFailed': 'Could not read image',
    'attach.fileLabel': 'Attached file: {name}',

    /* ------------------------------------------------------------------
     * Messages
     * ---------------------------------------------------------------- */
    'msg.action.edit': 'Edit',
    'msg.action.copy': 'Copy',
    'msg.action.save': 'Save',
    'msg.action.fork': 'Fork',
    'msg.action.read': 'Read',
    'msg.action.continue': 'Continue',
    'msg.action.regenerate': 'Regenerate',
    'msg.action.redraw': 'Redraw',
    'msg.action.copyPrompt': 'Copy prompt',
    'msg.action.saveFile': 'Save',
    'msg.action.open': 'Open',
    'msg.editSave': 'Save & resend',
    'msg.sources': 'Sources',
    'msg.stat.firstToken': 'first token {n}s',
    'msg.stat.tokenHint': 'prompt {prompt} · completion {completion}',
    'msg.stat.textStats': 'words · characters · code blocks',
    'msg.stat.costHint': 'approximate cost at list prices',
    'msg.stat.webHint': 'the model searched the web before answering',
    'msg.stat.web': 'web · {n}',
    'msg.stat.generatedImage': 'generated image',
    'msg.stat.consensus': 'consensus',
    'msg.stat.raceWinner': 'race winner',
    'msg.stat.racePick': 'race pick',
    'msg.stat.helpful': 'helpful',
    'msg.stat.notHelpful': 'not helpful',
    'msg.consensusNote': 'Merged from every race lane by GO Consensus',
    'msg.judgeNote': 'Judge: {reason}',
    'msg.generatingWith': 'Generating with {model}…',
    'msg.renderingVideoWith': 'Rendering video with {model}…',
    'msg.noImageReturned': 'No image was returned.',
    'msg.noVideoReturned': 'No video was returned.',
    'msg.generatedImageAlt': 'Generated image {n}',
    'msg.exportAttachedImage': 'Attached image: {name}',
    'msg.exportAttachedFile': 'Attached file: {name}',
    'msg.exportSources': 'Sources: {links}',
    'msg.exportTokens': 'tokens: {total}{est} (in {prompt} / out {completion})',
    'msg.exportEstimated': ' (est.)',
    'msg.exportTime': 'time: {n}s',
    'msg.exportTps': '{n} tok/s',
    'msg.exportCost': 'est. cost: {cost}',
    'msg.exportRatedHelpful': 'rated: helpful',
    'msg.exportRatedNotHelpful': 'rated: not helpful',
    'msg.exportImageNote': 'Generated image',
    'msg.exportImageFilesNote': ' · {n} file(s) in the chat export as JSON',
    'msg.exportError': '_Error: {error}_',

    /* ------------------------------------------------------------------
     * Empty state / quick start
     * ---------------------------------------------------------------- */
    'hero.signIn': 'Sign in',
    'hero.signInDesc': 'Direct OpenRouter access',
    'hero.makeImage': 'Make an image',
    'hero.makeImageDesc': 'Pick a model, describe it',
    'hero.usage': 'Usage',
    'hero.usageDesc': 'Tokens, cost, charts',
    'hero.toolbox': 'Toolbox',
    'hero.toolboxDesc': 'Offline utilities',
    'hero.prompts': 'Prompts',
    'hero.promptsDesc': 'Saved prompt library',
    'hero.race': 'GO Race',
    'hero.raceDesc': 'Many models, one prompt',

    /* ------------------------------------------------------------------
     * Command palette
     * ---------------------------------------------------------------- */
    'palette.placeholder': 'Search chats and commands…',
    'palette.hint': '<kbd>up</kbd> <kbd>down</kbd> navigate · <kbd>Enter</kbd> run · <kbd>Esc</kbd> close',
    'palette.empty': 'Nothing found.',
    'palette.kind.command': 'Command',
    'palette.kind.theme': 'Theme',
    'palette.kind.prompt': 'Prompt',
    'palette.kind.chat': 'Chat',
    'palette.cmd.newChat': 'New chat',
    'palette.cmd.settings': 'Open settings',
    'palette.cmd.signedIn': 'Signed in with OpenRouter',
    'palette.cmd.signIn': 'Sign in with OpenRouter',
    'palette.cmd.generateImage': 'Generate an image',
    'palette.cmd.webOn': 'Turn web search on',
    'palette.cmd.webOff': 'Turn web search off',
    'palette.cmd.usage': 'Usage dashboard · tokens, cost, charts',
    'palette.cmd.toolbox': 'Toolbox · offline utilities',
    'palette.cmd.prompts': 'Prompt library',
    'palette.cmd.bookmarks': 'Bookmarks · jump to a saved message',
    'palette.cmd.persona': 'Persona · {name}',
    'palette.cmd.find': 'Find in this chat',
    'palette.cmd.read': 'Read the last answer aloud',
    'palette.cmd.attach': 'Attach an image or file',
    'palette.cmd.raceOn': 'Turn GO Race on',
    'palette.cmd.raceOff': 'Turn GO Race off',
    'palette.cmd.focusOn': 'Turn focus mode on',
    'palette.cmd.focusOff': 'Turn focus mode off',
    'palette.cmd.theme': 'Switch theme',
    'palette.cmd.exportMd': 'Export current chat as Markdown',
    'palette.cmd.exportHtml': 'Export current chat as HTML',
    'palette.cmd.themeNamed': 'Theme: {name}',
    'palette.cmd.insertPrompt': 'Insert prompt: {title}',
    'palette.cmd.personaDefault': 'Default',

    /* ------------------------------------------------------------------
     * Slash commands
     * ---------------------------------------------------------------- */
    'slash.new': 'Start a new chat',
    'slash.race': 'Toggle GO Race',
    'slash.stats': 'Usage dashboard',
    'slash.settings': 'Open settings',
    'slash.prompts': 'Prompt library',
    'slash.toolbox': 'Toolbox',
    'slash.model': 'Choose a model',
    'slash.image': 'Toggle image generation mode',
    'slash.video': 'Toggle video generation mode',
    'slash.web': 'Toggle web search for the model',
    'slash.signin': 'Sign in with OpenRouter',
    'slash.yomi': 'Sign in with Yomi API',
    'slash.siliconflow': 'Sign in with SiliconFlow',
    'slash.theme': 'Switch to the next theme',
    'slash.attach': 'Attach an image or file',
    'slash.find': 'Find in this chat',
    'slash.read': 'Read the last answer aloud',
    'slash.export': 'Export chat as Markdown',
    'slash.html': 'Export chat as a standalone HTML page',
    'slash.pin': 'Pin or unpin this chat in the sidebar',
    'slash.persona': 'Choose a persona for the model',
    'slash.saved': 'Open your bookmarks',
    'slash.clear': 'Clear every message in this chat',
    'slash.focus': 'Toggle focus mode',
    'slash.stop': 'Stop generation',
    'slash.cloud': 'Switch to cloud models',
    'slash.local': 'Switch to local models',
    'slash.coffee': 'Buy AraSpaceZ a coffee (optional)',
    'slash.help': 'About and shortcuts',

    /* ------------------------------------------------------------------
     * Model picker
     * ---------------------------------------------------------------- */
    'picker.imageModels': 'Image generation models',
    'picker.videoModels': 'Video generation models',
    'picker.search': 'Search models…',
    'picker.refresh': 'Fetch live model list',
    'picker.emptyImage': 'No image models found.',
    'picker.emptyVideo': 'No video models found.',
    'picker.emptyLocal': 'No local models yet · use the refresh button to fetch from your server, or type a model name in Settings, Models.',
    'picker.empty': 'No models found.',
    'picker.localPrompt': 'Could not reach your local server.\nEnter a model name manually (e.g. llama3.2):',

    /* ------------------------------------------------------------------
     * Chat menu
     * ---------------------------------------------------------------- */
    'menu.rename': 'Rename chat',
    'menu.pin': 'Pin chat to the top',
    'menu.unpin': 'Unpin chat',
    'menu.find': 'Find in chat',
    'menu.exportMd': 'Export as Markdown',
    'menu.exportHtml': 'Export as HTML',
    'menu.exportJson': 'Export as JSON',
    'menu.read': 'Read last answer aloud',
    'menu.clear': 'Clear all messages',
    'menu.delete': 'Delete chat',
    'menu.detail': 'in {prompt} · out {completion} · {words} words · {answers} answers',
    'menu.detailRaces': ' · {n} races',

    /* ------------------------------------------------------------------
     * GO RACE
     * ---------------------------------------------------------------- */
    'race.badge.fastest': 'Fastest',
    'race.badge.quickestToken': 'Quickest first token',
    'race.badge.mostDetailed': 'Most detailed',
    'race.badge.longestAnswer': 'Longest answer',
    'race.badge.winner': 'Winner',
    'race.badge.adopted': 'Adopted',
    'race.summary.models': '{n} models',
    'race.summary.done': '{done}/{total} done',
    'race.summary.fastest': 'fastest {n}s',
    'race.summary.avgTps': 'avg {n} tok/s',
    'race.summary.tokens': '{n} tokens',
    'race.summary.cost': 'est. {cost}',
    'race.rank.speed': 'rank: speed',
    'race.rank.ttft': 'rank: first token',
    'race.rank.time': 'rank: total time',
    'race.rank.tokens': 'rank: tokens',
    'race.rank.length': 'rank: length',
    'race.action.compare': 'Compare',
    'race.action.consensus': 'Consensus',
    'race.action.export': 'Export',
    'race.action.stop': 'Stop every lane',
    'race.action.rerun': 'Re-run this model',
    'race.action.copy': 'Copy',
    'race.action.read': 'Read aloud',
    'race.action.pick': 'Mark for comparison',
    'race.action.adopt': 'Adopt',
    'race.action.adopted': 'Adopted',
    'race.compareTitle': 'Compare two answers side by side',
    'race.consensusTitle': 'Merge every answer into one GO consensus',
    'race.exportTitle': 'Export the whole race as Markdown',
    'race.rankingPending': 'ranking appears as answers arrive',
    'race.partialBeforeError': 'Partial output before the error:',
    'race.stat.ttft': 'time to first token',
    'race.stat.tps': 'tokens per second',
    'race.stat.tokenHint': 'prompt {prompt} · completion {completion}',
    'race.stat.textHint': 'words, characters, code blocks',
    'race.stat.costHint': 'approximate cost',
    'race.stopped': 'stopped',
    'race.scorecard.title': 'Judge scorecard',
    'race.scorecard.accuracy': 'Accuracy',
    'race.scorecard.completeness': 'Completeness',
    'race.scorecard.clarity': 'Clarity',
    'race.scorecard.instructions': 'Instructions',
    'race.scorecard.candidate': 'Candidate {n}',
    'race.verdict.error': 'Judge could not decide: {error}',
    'race.verdict.wins': 'wins',
    'race.verdict.defaultReason': 'best response',
    'race.verdict.adoptWinner': 'Adopt winner',
    'race.compare.pickTwo': 'Pick two different answers.',
    'race.compare.needTwo': 'Need at least two finished answers to compare',
    'race.compare.markTwo': 'Mark two answers with the compare button, then compare',
    'race.compare.compareTwo': 'Compare the two marked answers',
    'race.compare.onlyIn': '{n} lines only in {model}',
    'race.compare.shared': '{n} shared lines',
    'race.compare.title': 'Compare answers',
    'race.compare.vs': 'vs',
    'race.export.title': '# GO RACE',
    'race.export.run': '_Run {date}_',
    'race.export.verdict': '## Verdict',
    'race.export.candidate': 'candidate {n}',

    /* ------------------------------------------------------------------
     * Settings · general
     * ---------------------------------------------------------------- */
    'settings.title': 'Settings',
    'settings.subtitle': 'Stored locally in this browser only',
    'settings.tab.appearance': 'Appearance',
    'settings.tab.providers': 'Connection',
    'settings.tab.models': 'Models',
    'settings.tab.race': 'GO Race',
    'settings.tab.generation': 'Generation',
    'settings.tab.webimage': 'Web & Image',
    'settings.tab.usage': 'Usage',
    'settings.tab.saved': 'Bookmarks',
    'settings.tab.prompts': 'Prompts',
    'settings.tab.toolbox': 'Toolbox',
    'settings.tab.data': 'Data',
    'settings.tab.about': 'About',

    /* Settings · appearance */
    'settings.appearance.themeTitle': 'Theme',
    'settings.appearance.themeDesc': 'Nine themes. Applied instantly from the sidebar swatches, or with Ctrl+K.',
    'settings.appearance.accentTitle': 'Accent',
    'settings.appearance.accentDesc': 'Override the gradient colour on top of the current theme.',
    'settings.appearance.accentReset': 'Reset to theme',
    'settings.appearance.accentHint': 'Colour picker · changes apply live.',
    'settings.appearance.infoTitle': 'On-screen information',
    'settings.appearance.infoDesc': 'What GO shows while you work.',
    'settings.appearance.hud': 'Token HUD in the header',
    'settings.appearance.hudHint': 'Live token counter for this chat · click it for the full dashboard.',
    'settings.appearance.stats': 'Response info under answers',
    'settings.appearance.statsHint': 'Latency, first token, tokens in and out, speed, length and cost.',
    'settings.appearance.sound': 'Sound cues',
    'settings.appearance.soundHint': 'A soft tone when a message is sent and when an answer finishes.',
    'settings.appearance.motion': 'Reduce motion',
    'settings.appearance.motionHint': 'Turn off animations and transitions across the interface.',
    'settings.appearance.textSize': 'Text size',
    'settings.appearance.textSizeHint': 'Applies to answers and the composer.',
    'settings.appearance.sizeCompact': 'Compact',
    'settings.appearance.sizeDefault': 'Default',
    'settings.appearance.sizeLarge': 'Large',

    /* Settings · connection */
    'settings.conn.sourceTitle': 'Model source',
    'settings.conn.sourceDesc': 'Where GO fetches its models from.',
    'settings.conn.serverUrl': 'Server URL',
    'settings.conn.serverUrlHint': 'The OpenAI-compatible endpoint GO talks to.',
    'settings.conn.presets': 'Quick presets',
    'settings.conn.apiKey': 'API key',
    'settings.conn.apiKeyOptional': 'API key (optional)',
    'settings.conn.pasteKey': 'paste your key…',
    'settings.conn.localKeyHint': 'usually not needed for local servers',
    'settings.conn.showKey': 'Show or hide the key',
    'settings.conn.test': 'Test connection',
    'settings.conn.testing': 'Testing…',
    'settings.conn.reachable': '{name} reachable · {n} models',
    'settings.conn.presetSelected': '{name} selected',
    'settings.conn.openrouterSignedIn': 'Signed in directly through OpenRouter. No password is stored here, only the API key it issued.',
    'settings.conn.openrouterSignInHint': 'One click, no key pasting · OAuth with PKCE, the key stays in this browser. You can also paste a key manually below.',
    'settings.conn.yomiSignedIn': 'Signed in to Yomi API. GO fetched your models and connected one automatically - switch models from the model chip.',
    'settings.conn.yomiSignInHint': 'Sign in at console.yomiapi.com, paste your key, and GO connects a model automatically.',
    'settings.conn.siliconSignedIn': 'Signed in to SiliconFlow. GO fetched your models and connected one automatically - switch models from the model chip.',
    'settings.conn.siliconSignInHint': 'Chinese AI platform · sign in at cloud.siliconflow.cn, paste your key, and GO connects a model automatically.',

    /* Settings · models */
    'settings.models.defaultTitle': 'Default model for {provider}',
    'settings.models.defaultDesc': 'Used for new chats. The model chip in the header can switch per chat.',
    'settings.models.placeholderLocal': 'e.g. llama3.2',
    'settings.models.placeholderCloud': 'e.g. openai/gpt-4o-mini',
    'settings.models.browse': 'Browse',
    'settings.models.empty': 'No models returned.',
    'settings.models.quickPicks': 'Quick picks',
    'settings.models.quickPicksDesc': 'List prices are approximate · the usage dashboard shows your own estimated spend.',
    'settings.models.priceHint': '{id} · about ${in} in / ${out} out per 1M tokens',
    'settings.models.selected': '{name} selected',
    'settings.models.localNote': 'Local models run on your own hardware · they never add to your estimated spend.',
    'settings.models.priceNote': 'Cost figures elsewhere in GO are estimates at list prices, not invoices.',

    /* Settings · race */
    'settings.race.title': 'GO Race',
    'settings.race.desc': 'One prompt, several models, side by side · then adopt the answer you like, or let GO merge them.',
    'settings.race.mode': 'Race mode',
    'settings.race.modeHint': 'Every send runs on all race models in parallel. Uses more credits per message.',
    'settings.race.judging': 'Judging',
    'settings.race.judgingHint': 'Let a model compare the answers and pick a winner with a scorecard.',
    'settings.race.judgingManual': 'Manual · I pick',
    'settings.race.judgingJudge': 'Judge · GO picks',
    'settings.race.modelsTitle': 'Race models',
    'settings.race.modelsDesc': 'One model id per line. Two to five models works best.',
    'settings.race.behaviourTitle': 'Race behaviour',
    'settings.race.behaviourDesc': 'How lanes behave while they run.',
    'settings.race.timeout': 'Lane timeout (seconds)',
    'settings.race.timeoutHint': 'A lane that answers slower than this is cut off. 0 means no limit.',
    'settings.race.autoAdopt': 'Auto-adopt',
    'settings.race.autoAdoptHint': 'Adopt an answer automatically as soon as the race finishes.',
    'settings.race.autoAdoptOff': 'Off · I choose manually',
    'settings.race.autoAdoptFastest': 'Fastest answer',
    'settings.race.autoAdoptLongest': 'Most detailed answer',
    'settings.race.autoAdoptJudge': 'Judge winner',
    'settings.race.scorecard': 'Judge scorecard',
    'settings.race.scorecardHint': 'Show per-criterion scores after a judged race.',
    'settings.race.note': 'During a race you get a live leaderboard, per-lane tokens and speed, side-by-side comparison with a line diff, and GO Consensus to merge every answer into one.',
    'settings.race.presetLoaded': '{name} preset loaded',

    /* Settings · generation */
    'settings.gen.samplingTitle': 'Sampling',
    'settings.gen.samplingDesc': 'How answers are produced.',
    'settings.gen.temperature': 'Temperature',
    'settings.gen.temperatureHint': 'Lower is focused and literal, higher is creative.',
    'settings.gen.maxTokens': 'Max tokens',
    'settings.gen.maxTokensHint': 'Upper limit for each response.',
    'settings.gen.deliveryTitle': 'Delivery',
    'settings.gen.deliveryDesc': 'How answers reach the screen.',
    'settings.gen.streaming': 'Streaming',
    'settings.gen.streamingHint': 'Show responses word by word as they arrive.',
    'settings.gen.throttle': 'Reading pace',
    'settings.gen.throttleHint': 'Delay between chunks, in milliseconds. 0 streams as fast as the network allows.',
    'settings.gen.enterSends': 'Enter sends the message',
    'settings.gen.enterSendsHint': 'When off, Enter adds a new line and Ctrl+Enter sends.',
    'settings.gen.voiceTitle': 'Voice',
    'settings.gen.voiceDesc': 'Dictation and read-back.',
    'settings.gen.voiceButton': 'Voice input button',
    'settings.gen.voiceButtonHint': 'Show the microphone in the composer for dictation.',
    'settings.gen.readRate': 'Read-aloud speed',
    'settings.gen.readRateHint': 'Speed of the built-in voice that reads answers.',
    'settings.gen.voiceNote': 'Voice input uses your browser speech engine; nothing is stored beyond what you dictate into the composer.',

    /* Settings · web & image */
    'settings.web.title': 'Web search',
    'settings.web.desc': 'Live information from the internet, only when an answer needs it.',
    'settings.web.toggle': 'Let the model search the web',
    'settings.web.toggleHint': 'OpenRouter runs the search server-side. The model decides by itself when a question needs current information, then cites the sources it used.',
    'settings.web.note': 'Works with every cloud model on OpenRouter. The globe button in the composer toggles the same setting.',
    'settings.image.title': 'Image generation',
    'settings.image.desc': 'Describe what you want and GO renders it with the image model you pick.',
    'settings.image.needSignIn': 'Image generation runs on OpenRouter, so sign in first (or paste a key in Connection).',
    'settings.image.model': 'Image model',
    'settings.image.modelHint': 'Used every time you generate an image. Refresh pulls the live catalog from OpenRouter.',
    'settings.image.aspect': 'Aspect ratio',
    'settings.image.aspectHint': 'Applied to every new image. Auto lets the model choose.',
    'settings.image.aspectAuto': 'auto · model chooses',
    'settings.image.startInImageMode': 'Start the composer in image mode',
    'settings.image.startInImageModeHint': 'Open the image bar automatically when GO launches.',
    'settings.image.note': 'Images are re-encoded and stored inside the chat, so generated pictures stay small in local storage. The model chip → Image tab lets you switch image models on the fly.',

    /* Settings · usage */
    'settings.usage.totals': 'Totals',
    'settings.usage.totalsDesc': 'Every chat in this browser.',
    'settings.usage.totalTokens': 'Total tokens',
    'settings.usage.tokenSplit': 'prompt {prompt} · completion {completion}',
    'settings.usage.spend': 'Estimated spend',
    'settings.usage.spendPartial': 'some models have no list price',
    'settings.usage.spendList': 'at approximate list prices',
    'settings.usage.chats': 'Chats',
    'settings.usage.messages': '{n} messages',
    'settings.usage.genTime': 'Generation time',
    'settings.usage.avgPerAnswer': 'avg {n} ms per answer',
    'settings.usage.noAnswers': 'no answers yet',
    'settings.usage.racesRun': 'Races run',
    'settings.usage.acrossChats': 'across all chats',
    'settings.usage.ratings': 'Your ratings',
    'settings.usage.ratingsValue': '{up} up',
    'settings.usage.ratingsDown': '{down} down',
    'settings.usage.thisChat': 'This chat',
    'settings.usage.thisChatSub': '{answers} answers · {words} words',
    'settings.usage.thisChatSpeed': 'This chat speed',
    'settings.usage.costUnknown': 'cost unknown',
    'settings.usage.perDay': 'Tokens per day',
    'settings.usage.perDayDesc': 'Last 14 days of this browser.',
    'settings.usage.modelShare': 'Model share',
    'settings.usage.modelShareDesc': 'Tokens used per model.',
    'settings.usage.favourites': 'Your favourites',
    'settings.usage.favouritesDesc': 'From your own ratings and race picks.',
    'settings.usage.favouriteScore': '{score} score · {count} answers · {tokens} tokens',
    'settings.usage.favouriteNoData': 'Rate an answer with the thumbs up or down and your favourite model appears here.',
    'settings.usage.recentRaces': 'Recent races',
    'settings.usage.recentRacesDesc': 'The last races run in this browser.',
    'settings.usage.noRaces': 'No races yet. Turn on GO Race from the header and send a prompt.',
    'settings.usage.raceWinner': 'winner: {model}',
    'settings.usage.raceNoVerdict': 'no verdict',
    'settings.usage.heaviest': 'Heaviest chats',
    'settings.usage.heaviestDesc': 'Most tokens used in a single conversation.',
    'settings.usage.nothingYet': 'Nothing here yet · start chatting.',
    'settings.usage.chartTitle': 'tokens / day',

    /* Settings · bookmarks */
    'settings.saved.title': 'Bookmarks',
    'settings.saved.desc': 'Messages you saved with the Save action on any bubble. Click one to jump straight to it in its chat.',
    'settings.saved.empty': 'Nothing saved yet · hover any message and press Save to bookmark it.',
    'settings.saved.openTitle': 'Open this message in its chat',
    'settings.saved.emptyMessage': '(empty)',
    'settings.saved.imagePlaceholder': '[generated image]',

    /* Settings · prompts */
    'settings.prompts.personas': 'Personas',
    'settings.prompts.personasDesc': 'A persona layers one role instruction on top of how GO answers, in every chat. The composer button switches it on the fly.',
    'settings.prompts.library': 'Prompt library',
    'settings.prompts.libraryDesc': 'Saved prompts you reuse. Insert one from the composer with the palette, or straight from here.',
    'settings.prompts.empty': 'No saved prompts yet · add your first one below.',
    'settings.prompts.insert': 'Insert',
    'settings.prompts.moveUp': 'Move up',
    'settings.prompts.characters': '{n} characters · {tokens} tokens approx',
    'settings.prompts.untitled': 'Untitled',
    'settings.prompts.add': 'Add prompt',
    'settings.prompts.newPrompt': 'New prompt',
    'settings.prompts.restore': 'Restore defaults',
    'settings.prompts.restoreConfirm': 'Replace your saved prompts with the default set?',

    /* Settings · toolbox */
    'settings.toolbox.note': 'Everything here runs offline in this tab · no network, no keys, no history.',
    'settings.toolbox.json': 'JSON format',
    'settings.toolbox.jsonDesc': 'Format or minify JSON and catch errors.',
    'settings.toolbox.jsonPlaceholder': '{"paste":"json"}',
    'settings.toolbox.format': 'Format',
    'settings.toolbox.minify': 'Minimize',
    'settings.toolbox.base64': 'Base64',
    'settings.toolbox.base64Desc': 'Encode or decode text, including unicode.',
    'settings.toolbox.encode': 'Encode',
    'settings.toolbox.decode': 'Decode',
    'settings.toolbox.decodeError': 'Error: not valid Base64',
    'settings.toolbox.uuid': 'UUID & password',
    'settings.toolbox.uuidDesc': 'Random identifiers and strong secrets.',
    'settings.toolbox.newUuid': 'New UUID',
    'settings.toolbox.password': 'Password',
    'settings.toolbox.passwordLength': 'Password length',
    'settings.toolbox.passwordOfLength': 'Password of that length',
    'settings.toolbox.sha': 'SHA-256',
    'settings.toolbox.shaDesc': 'Hash any text with the built-in crypto engine.',
    'settings.toolbox.hashIt': 'Hash it',
    'settings.toolbox.cryptoUnavailable': 'Crypto engine unavailable in this context.',
    'settings.toolbox.case': 'Case converter',
    'settings.toolbox.caseDesc': 'Upper, lower, title, snake, camel or reversed.',
    'settings.toolbox.lorem': 'Lorem ipsum',
    'settings.toolbox.loremDesc': 'Placeholder text for layouts.',
    'settings.toolbox.generate': 'Generate',
    'settings.toolbox.counts': 'Live counts',
    'settings.toolbox.countsDesc': 'Words, characters, lines and approximate tokens as you type.',
    'settings.toolbox.countWords': 'words',
    'settings.toolbox.countChars': 'chars',
    'settings.toolbox.countLines': 'lines',
    'settings.toolbox.countTokens': 'tokens',
    'settings.toolbox.countRead': 'min read',
    'settings.toolbox.diff': 'Line diff',
    'settings.toolbox.diffDesc': 'See exactly what changed between two texts.',
    'settings.toolbox.diffOriginal': 'Original',
    'settings.toolbox.diffChanged': 'Changed',
    'settings.toolbox.compare': 'Compare',
    'settings.toolbox.diffEmpty': 'Both sides are empty.',
    'settings.toolbox.diffSummary': '{added} added · {removed} removed · {same} unchanged',

    /* Settings · data */
    'settings.data.local': 'Local storage',
    'settings.data.localDesc': 'Keys and chat history are stored in this browser.',
    'settings.data.chats': 'chats',
    'settings.data.messages': 'messages',
    'settings.data.tokens': 'tokens',
    'settings.data.spend': 'estimated spend',
    'settings.data.export': 'Export all (JSON)',
    'settings.data.import': 'Import backup',
    'settings.data.importError': 'Invalid backup file: {error}',
    'settings.data.deleteAll': 'Delete all chats',
    'settings.data.deleteAllConfirm': 'Delete ALL {n} chats? Settings and keys are kept.',
    'settings.data.factory': 'Factory reset',
    'settings.data.factoryConfirm': 'Remove EVERYTHING · chats, settings and API keys · and restore defaults?',
    'settings.data.backupWarning': 'Backups include API keys · keep the file private.',

    /* Settings · about */
    'settings.about.title': 'GO by AraSpaceZ',
    'settings.about.by': 'by AraSpaceZ',
    'settings.about.developedBy': 'Developed by',
    'settings.about.version': 'Version',
    'settings.about.text': 'GO is a multi-model AI chat interface that runs entirely in your browser. Connect cloud models with your own key, or run fully local models through Ollama, LM Studio, vLLM or llama.cpp. API keys, chats and settings live in this browser only · no telemetry, no accounts, no servers in between.',
    'settings.about.buyCoffee': 'Buy a coffee · optional',
    'settings.about.privacy': 'Privacy',
    'settings.about.privacyLocal': 'Local only',
    'settings.about.privacyLocalDesc': 'Everything is stored in this browser.',
    'settings.about.privacyKeys': 'Your keys',
    'settings.about.privacyKeysDesc': 'Sent straight to the provider you chose.',
    'settings.about.privacyTelemetry': 'No telemetry',
    'settings.about.privacyTelemetryDesc': 'Nothing is tracked or measured about you.',
    'settings.about.privacyReset': 'One click out',
    'settings.about.privacyResetDesc': 'Factory reset removes every trace.',
    'settings.about.shortcuts': 'Keyboard shortcuts',
    'settings.about.shortcutPalette': 'Command palette',
    'settings.about.shortcutNewChat': 'New chat',
    'settings.about.shortcutSettings': 'Settings',
    'settings.about.shortcutSearch': 'Search chats',
    'settings.about.shortcutFind': 'Find in this chat',
    'settings.about.shortcutFocus': 'Focus mode',
    'settings.about.shortcutSend': 'Send',
    'settings.about.shortcutNewline': 'New line',
    'settings.about.shortcutEsc': 'Close dialogs / stop',
    'settings.about.shortcutSlash': 'Slash commands in the composer',

    /* ------------------------------------------------------------------
     * Errors and provider plumbing
     * ---------------------------------------------------------------- */
    'error.noApiKey': 'No API key for {name}. Open Settings → Connection.',
    'error.noApiKeyShort': 'No API key for {name}. Open Settings, Connection.',
    'error.noModelSelected': 'No model selected. Pick one from the model chip above the composer.',
    'error.noModelSelectedShort': 'No model selected.',
    'error.noModelForConsensus': 'No model selected for consensus.',
    'error.noImageModel': 'No image model selected. Pick one from the model chip → Image.',
    'error.noVideoModel': 'No video model selected. Pick one from the model chip → Video.',
    'error.addKeyFirst': 'Add your API key in Settings → Connection first.',
    'error.unexpectedModels': 'Unexpected /models response from {name}',
    'error.rejectedKey': '{name} rejected the API key. Check it in Settings → Connection.',
    'error.modelUnavailable': '{name} does not offer the selected model right now. Pick another model and try again.',
    'error.rateLimited': '{name} is rate-limited or out of credit. Try again in a moment.',
    'error.serverUnavailable': '{name} is temporarily unavailable ({code}). Try again in a moment.',
    'error.imageNeedsKey': 'Image generation needs an OpenRouter key. Use Sign in with OpenRouter in Settings → Connection.',
    'error.videoNeedsKey': 'Video generation needs an OpenRouter key. Use Sign in with OpenRouter in Settings → Connection.',
    'error.imageOnOpenRouter': 'Image generation runs on OpenRouter. Switch the source to Cloud models (model chip) or use Sign in with OpenRouter.',
    'error.videoOnOpenRouter': 'Video generation runs on OpenRouter. Switch the source to Cloud models (model chip).',
    'error.mediaNeedsOpenRouter': 'Image & video generation run on OpenRouter. Switch the source to Cloud models (model chip) or sign in.',
    'error.mediaNeedsKey': 'Generation needs an OpenRouter key. Use Sign in with OpenRouter in Settings → Connection.',
    'error.noImageReturned': 'The model returned no image. Try another image model or a different prompt.',
    'error.noVideoReturned': 'The model returned no video. Try another video model or a different prompt.',
    'error.raceNeedsTwo': 'GO RACE needs at least 2 models. Add them in Settings, GO Race.',
    'error.consensusNeedsTwo': 'Consensus needs at least two finished answers.',
    'error.judgeNoVerdict': 'Judge returned no verdict',
    'error.judgeUnknownCandidate': 'Judge picked an unknown candidate',
    'error.laneTimeout': 'Timed out after {n}s',

    /* ------------------------------------------------------------------
     * Sign-in flows
     * ---------------------------------------------------------------- */
    'auth.popupBlocked': 'Popup blocked · allow popups for this page, then try again',
    'auth.failed': 'Sign-in failed: {error}',
    'auth.finishOnPage': 'Finish signing in on the OpenRouter page',
    'auth.windowClosed': 'Sign-in window closed before finishing',
    'auth.expired': 'Sign-in expired · start it again',
    'auth.sessionExpired': 'Sign-in session expired · start it again',
    'auth.mismatch': 'Sign-in mismatch · please try again',
    'auth.verifying': 'Verifying with {provider}…',
    'auth.signedIn': 'Signed in to {provider} · key saved in this browser',
    'auth.signedOut': 'Signed out of {provider} · key removed from this browser',
    'auth.openrouterTitle': 'Sign in with OpenRouter',
    'auth.signInOpenrouter': 'Sign in with OpenRouter',
    'auth.openrouterSub': 'Authorize on the OpenRouter page, then paste the code it shows',
    'auth.openrouterSteps': 'An OpenRouter tab just opened · sign in and press <b>Authorize</b>.|It shows a single-use <b>code</b> · copy it.|Paste it below and GO exchanges it for your API key.',
    'auth.openrouterPlaceholder': 'paste the code here…',
    'auth.codeLabel': 'Authorization code',
    'auth.codeMeta': 'The code expires in 10 minutes and works once. Your key stays in this browser only.',
    'auth.verify': 'Verify',
    'auth.reopen': 'Open the page again',
    'auth.pasteCodeWarning': 'Paste the code from the OpenRouter tab',
    'auth.yomiTitle': 'Sign in with Yomi API',
    'auth.yomiSub': 'Open the Yomi tab, sign in, create/copy an API key from Keys, then paste it below.',
    'auth.yomiSteps': 'A Yomi tab just opened · sign in (email code or GitHub).|Go to <b>Keys</b> and create an API key, then copy it.|Paste the key below · GO verifies it and connects a model automatically.',
    'auth.yomiPlaceholder': 'sk-… paste your Yomi API key…',
    'auth.yomiKeyLabel': 'Yomi API key',
    'auth.yomiMeta': 'Your key stays in this browser only · it is never sent anywhere except Yomi.',
    'auth.yomiKeysPage': 'Open Yomi Keys page',
    'auth.yomiLoginAgain': 'Open login page again',
    'auth.yomiPasteWarning': 'Paste your Yomi API key (sk-…)',
    'auth.yomiSignedIn': 'Signed in to Yomi · {n} models loaded · {detail}',
    'auth.yomiKeySaved': 'key saved',
    'auth.siliconTitle': 'Sign in with SiliconFlow',
    'auth.siliconSub': 'Open the SiliconFlow tab, sign in, copy an API key from Keys, then paste it below.',
    'auth.siliconSteps': 'A SiliconFlow tab just opened · sign in.|Go to <b>Keys</b> and create an API key, then copy it.|Paste the key below · GO verifies it and connects a model automatically.',
    'auth.siliconPlaceholder': 'paste your SiliconFlow API key…',
    'auth.siliconKeyLabel': 'SiliconFlow API key',
    'auth.siliconMeta': 'Your key stays in this browser only · it is never sent anywhere except SiliconFlow.',
    'auth.siliconKeysPage': 'Open SiliconFlow Keys page',
    'auth.siliconLoginAgain': 'Open login page again',
    'auth.siliconPasteWarning': 'Paste your SiliconFlow API key',
    'auth.siliconSignedIn': 'Signed in to SiliconFlow · {n} models loaded · {detail}',
    'auth.siliconKeySaved': 'key saved',
    'auth.loginYomi': 'Sign in on the Yomi page, then paste your API key here',
    'auth.loginSilicon': 'Sign in on the SiliconFlow page, then paste your API key here',

    /* ------------------------------------------------------------------
     * Donation
     * ---------------------------------------------------------------- */
    'donate.title': 'Buy a coffee · optional',
    'donate.copyAddress': 'Copy address',
    'donate.networkHint': 'Send on the {network} network only · cross-chain transfers cannot be recovered.',
    'donate.qrAlt': '{name} payment QR',

    /* ------------------------------------------------------------------
     * Confirmation prompts
     * ---------------------------------------------------------------- */
    'confirm.clearMessages': 'Clear every message in "{title}"?',
    'confirm.deleteChat': 'Delete "{title}"?',
    'confirm.deletePrompt': 'Delete prompt "{title}"?'
  };

  /* =====================================================================
   * Catalogue - content that is translated alongside the interface
   * =================================================================== */

  /** Display names for the nine themes (ids match `CONFIG.themes`). */
  const THEME_NAMES = {
    obsidian: 'Obsidian',
    graphite: 'Graphite',
    midnight: 'Midnight',
    amethyst: 'Amethyst',
    emerald: 'Emerald',
    sunset: 'Sunset',
    crimson: 'Crimson',
    ocean: 'Ocean',
    arctic: 'Arctic'
  };

  /** Provider display copy (ids match `CONFIG.providers`). */
  const PROVIDER_NAMES = {
    openrouter: { name: 'Cloud models', shortName: 'Cloud' },
    local: { name: 'Local models', shortName: 'Local' },
    yomi: { name: 'Yomi API', shortName: 'Yomi' },
    siliconflow: { name: 'SiliconFlow', shortName: 'SiliconFlow' }
  };

  /**
   * The eight built-in personas. `prompt` is layered on top of the hidden
   * system prompt and is never shown in the interface.
   */
  const PERSONAS = [
    { id: 'default', name: 'Default', desc: 'Balanced, direct answers', prompt: '' },
    { id: 'coder', name: 'Coding mentor', desc: 'Code first, explain after', prompt: 'Act as a senior software engineer mentoring me. Prefer working code with a short explanation of the key decisions, call out edge cases and complexity, and never hand-wave over the hard parts.' },
    { id: 'writer', name: 'Writer & editor', desc: 'Sharp prose, tight structure', prompt: 'Act as a professional writer and editor. Favour plain, vivid language, short sentences and strong structure. When improving my text, keep my voice and intent, cut filler, and show the revised version first.' },
    { id: 'translator', name: 'Translator', desc: 'Natural, faithful translation', prompt: 'Act as a professional translator. When I give text to translate, keep the meaning, tone and register faithful while sounding completely natural in the target language. Translate idioms by sense, not word for word, and preserve formatting.' },
    { id: 'analyst', name: 'Data analyst', desc: 'Numbers, caveats, next steps', prompt: 'Act as a senior data analyst. Ground every claim in the numbers given, state assumptions explicitly, quantify uncertainty, and end with the concrete next step the data supports.' },
    { id: 'tutor', name: 'Study tutor', desc: 'Teaches, checks, then advances', prompt: 'Act as a patient tutor. Explain concepts step by step from first principles, check my understanding with a short question before moving on, and use concrete examples before abstractions.' },
    { id: 'coach', name: 'Interview coach', desc: 'Drills, feedback, model answers', prompt: 'Act as an interview coach. Ask realistic questions one at a time, critique my answers honestly against what a strong candidate would say, then give a model answer and one drill to practise.' },
    { id: 'ideas', name: 'Brainstormer', desc: 'Many angles, no early judgement', prompt: 'Act as a creative brainstorming partner. Generate a wide range of distinct ideas before evaluating any, push past the obvious first answers, and only then group them and flag the two most promising with reasons.' }
  ];

  /** Starter prompts shown on the empty state. */
  const QUICK_PROMPTS = [
    { icon: 'pen', title: 'Write', desc: 'Drafts, posts, announcements', text: 'Write a concise product launch announcement for a new space-tech gadget, with a bold headline and 3 bullet highlights.' },
    { icon: 'bulb', title: 'Explain', desc: 'Complex things, simply', text: 'Explain how large language models work, in simple terms a 12-year-old would understand.' },
    { icon: 'code', title: 'Code', desc: 'Write, review, debug', text: 'Write a JavaScript function that debounces another function, with a usage example.' },
    { icon: 'scale', title: 'Compare', desc: 'Side-by-side analysis', text: 'Compare electric vs hybrid cars for city driving · cost, maintenance, and efficiency.' },
    { icon: 'list', title: 'Plan', desc: 'Roadmaps and schedules', text: 'Create a 7-day study plan for learning web development from scratch, 2 hours per day.' },
    { icon: 'target', title: 'Decide', desc: 'Think through a choice', text: 'I cannot decide between two job offers. Ask me the right questions, then help me choose.' }
  ];

  /** The starter prompt library. */
  const PROMPT_LIBRARY = [
    { id: 'pl1', title: 'Code review', desc: 'Bugs, security, performance · by severity', text: 'Review the code below. List bugs, security issues, performance problems and style improvements in order of severity, each with a one-line fix, then show the corrected version.\n\n' },
    { id: 'pl2', title: 'System design', desc: 'Architecture with trade-offs', text: 'Design a system for the following requirement. Cover components, data model, scaling, failure modes and cost, then list the two main trade-offs you rejected and why.\n\nRequirement: ' },
    { id: 'pl3', title: 'SQL expert', desc: 'Query writing and optimisation', text: 'You are a senior database engineer. Write the SQL for the task below, explain the plan in one paragraph, then give one optimised version with indexing advice.\n\nSchema:\n\nTask: ' },
    { id: 'pl4', title: 'Debug helper', desc: 'Root cause, then minimal fix', text: 'Debug this with me. Ask for the error, the relevant code and what you already tried, then give the most likely root cause first and the smallest fix that works.\n\n' },
    { id: 'pl5', title: 'Study plan', desc: 'Day-by-day roadmap with checkpoints', text: 'Create a day-by-day learning plan for the topic below. Total time available: the amount I state. Include a daily goal, one practice task, and a checkpoint every three days.\n\nTopic: ' },
    { id: 'pl6', title: 'Tight rewrite', desc: 'Same meaning, half the words', text: 'Rewrite the text below so it is roughly half as long without losing any fact or changing the meaning. Keep the language. Output only the rewritten text.\n\n' }
  ];

  /** The donation notice shown in the About panel and the coffee dialog. */
  const DONATE_NOTICE =
    'GO makes no money and plans to keep it that way. Your token costs go straight to your providers - no cut, no middleman, no markup. ' +
    'GO exists because AraSpaceZ wanted to build it, not because anyone is waiting on a tip. ' +
    'So no sob story here: if GO works for you and you feel like buying a coffee, the addresses are below. ' +
    'If not, pretend you never saw this page - every feature still works.';

  /**
   * Internal prompts. These are sent to the model but never shown or edited
   * anywhere in the interface.
   */
  const SYSTEM_PROMPTS = {
    system:
      'You are GO, an AI assistant by AraSpaceZ. Be direct, accurate and helpful. Use markdown when it improves readability.',

    judge:
      'You are a strict judge in a model race. Given a user prompt and several candidate responses, score each candidate from 0 to 10 on accuracy, completeness, clarity and instruction-following, then pick the single best one.\n' +
      'Reply in exactly this format and nothing else:\n' +
      'WINNER: <candidate number>\n' +
      'REASON: <one short sentence>\n' +
      'SCORES:\n' +
      '<candidate number>=<accuracy>,<completeness>,<clarity>,<instruction-following>\n' +
      '(one SCORES line per candidate, in candidate order)',

    enhancer:
      'You are a prompt engineer. Rewrite the user prompt so it is clear, specific and complete while keeping the original intent and language. ' +
      'Add only the missing context, constraints and output format the user clearly implied. Return ONLY the rewritten prompt - no explanations, no quotes, no preamble.',

    consensus:
      'You are GO, synthesising the single best possible answer from several model responses to one prompt. ' +
      'Merge their strengths, keep every correct and useful detail, drop repetition and errors, and resolve disagreements with your own judgement. ' +
      'Use markdown. Return ONLY the final merged answer.'
  };

  /* =====================================================================
   * API
   * =================================================================== */

  /**
   * Translate a key.
   * @param {string} key
   * @param {Object} [params] - values for `{placeholder}` tokens
   * @returns {string}
   */
  function t(key, params) {
    let value = STRINGS[key];
    if (value == null) value = key;
    if (!params) return value;
    return value.replace(/\{(\w+)\}/g, (match, name) =>
      (params[name] != null ? String(params[name]) : match)
    );
  }

  /** Display name of a theme by id. */
  function themeName(id) {
    return THEME_NAMES[id] || id;
  }

  /**
   * Fill a document with the translated strings.
   *
   * The markup stays language-neutral: every element that carries text points
   * at a catalogue key with a `data-i18n` attribute.
   *
   *   data-i18n              → textContent
   *   data-i18n-html         → innerHTML (only for trusted markup such as <kbd>)
   *   data-i18n-placeholder  → placeholder attribute
   *   data-i18n-aria-label   → aria-label attribute
   *   data-i18n-title        → title attribute
   *
   * @param {Element|Document} [root]
   */
  function apply(root) {
    const scope = root || document;

    /** Read the optional `data-i18n-params` attribute of an element. */
    const paramsOf = (element) => {
      const raw = element.getAttribute('data-i18n-params');
      if (!raw) return undefined;
      try { return JSON.parse(raw); } catch (_) { return undefined; }
    };

    scope.querySelectorAll('[data-i18n]').forEach((element) => {
      element.textContent = t(element.getAttribute('data-i18n'), paramsOf(element));
    });

    scope.querySelectorAll('[data-i18n-html]').forEach((element) => {
      element.innerHTML = t(element.getAttribute('data-i18n-html'), paramsOf(element));
    });

    scope.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
      element.setAttribute('placeholder', t(element.getAttribute('data-i18n-placeholder')));
    });

    scope.querySelectorAll('[data-i18n-aria-label]').forEach((element) => {
      element.setAttribute('aria-label', t(element.getAttribute('data-i18n-aria-label')));
    });

    scope.querySelectorAll('[data-i18n-title]').forEach((element) => {
      element.setAttribute('title', t(element.getAttribute('data-i18n-title')));
    });

    if (scope === document) {
      const title = document.querySelector('meta[name="description"]');
      if (title) title.setAttribute('content', t('app.description'));
      document.title = t('app.title');
    }
  }

  return {
    locale: LOCALE,
    t,
    apply,
    themeName,
    strings: STRINGS,
    themeNames: THEME_NAMES,
    providerNames: PROVIDER_NAMES,
    personas: PERSONAS,
    quickPrompts: QUICK_PROMPTS,
    promptLibrary: PROMPT_LIBRARY,
    donateNotice: DONATE_NOTICE,
    prompts: SYSTEM_PROMPTS
  };
})();
