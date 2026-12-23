/**
 * AraSpaceZ · GO - core smoke test
 * -----------------------------------------------------------------------------
 * Loads the browser modules into a minimal fake DOM and exercises the pure
 * logic: i18n, markdown, store merging, the line diff and the helpers.
 *
 * Usage:  node tools/smoke.js
 *
 * @module tools/smoke
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const jsDir = path.join(root, 'assets', 'js');

/* ---------- minimal DOM + storage shim ---------- */
const storage = new Map();
const localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k)
};

const sandbox = {
  console,
  localStorage,
  location: { origin: 'http://localhost:8000', pathname: '/index.html', search: '', protocol: 'http:' },
  performance: { now: () => Date.now() },
  crypto: { subtle: { digest: async () => new Uint8Array(32) }, getRandomValues: (a) => a },
  setTimeout,
  clearTimeout,
  navigator: { language: 'en-US', clipboard: { writeText: async () => {} } },
  document: {
    documentElement: { dataset: {}, style: { setProperty() {} }, classList: { add() {}, remove() {} } },
    body: { classList: { add() {}, remove() {}, toggle() {} } },
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, appendChild() {}, setAttribute() {}, addEventListener() {} }),
    addEventListener() {},
    title: ''
  },
  window: null
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

function load(rel) {
  const file = path.join(jsDir, rel);
  const code = fs.readFileSync(file, 'utf8');
  vm.runInContext(code, sandbox, { filename: file });
}

/* ---------- load the core modules ---------- */
load('core/i18n.js');
load('core/util.js');
load('core/config.js');
load('core/store.js');
load('core/markdown.js');
load('core/icons.js');
load('features/diff.js');

let failures = 0;
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failures++;
    console.log('  ✗ ' + name);
    console.log('      expected: ' + JSON.stringify(expected));
    console.log('      actual:   ' + JSON.stringify(actual));
  } else {
    console.log('  ✓ ' + name);
  }
}

/* ---------- i18n ---------- */
console.log('--- i18n ---');
check('t() returns the string', sandbox.I18N.t('app.newChat'), sandbox.I18N.strings['app.newChat']);
check('t() interpolates', sandbox.I18N.t('hud.thisChat', { n: '1,234' }).includes('1,234'), true);
check('t() keeps unknown placeholders', sandbox.I18N.t('hud.thisChat', {}).includes('{n}'), true);
check('t() falls back to the key', sandbox.I18N.t('does.not.exist'), 'does.not.exist');
check('locale is set', typeof sandbox.I18N.locale, 'string');

/* ---------- markdown ---------- */
console.log('\n--- markdown ---');
const MD = sandbox.MD;
check('escapes HTML', MD.render('<script>alert(1)</script>').includes('&lt;script&gt;'), true);
check('renders headings', MD.render('# Title').includes('<h1 class="md-h1">Title</h1>'), true);
check('renders bold', MD.render('**bold**').includes('<strong>bold</strong>'), true);
check('renders inline code', MD.render('`x = 1`').includes('<code class="md-inline-code">x = 1</code>'), true);
check('renders a code block', MD.render('```js\nlet a = 1;\n```').includes('class="language-js"'), true);
check('code block content is escaped', MD.render('```\n<b>x</b>\n```').includes('&lt;b&gt;x&lt;/b&gt;'), true);
check('renders a list', MD.render('- a\n- b').includes('<ul class="md-ul">'), true);
check('renders a table', MD.render('| a | b |\n| --- | --- |\n| 1 | 2 |').includes('<table class="md-table">'), true);
check('renders a link safely', MD.render('[x](https://example.com)').includes('rel="noopener noreferrer"'), true);
check('does not linkify javascript urls', MD.render('[x](javascript:alert(1))').includes('<a '), false);
check('renders a quote', MD.render('> quoted').includes('<blockquote class="md-quote">'), true);

/* ---------- store ---------- */
console.log('\n--- store ---');
const Store = sandbox.Store;
check('starts with defaults', Store.settings.theme, 'obsidian');
check('saves a dotted setting', (Store.setSetting('race.enabled', true), Store.settings.race.enabled), true);
check('merges new default keys', (Store.setSetting('theme', 'midnight'), Store.settings.theme), 'midnight');
check('stores a chat', (Store.saveChat({ id: 'a', title: 'One', messages: [] }), Store.chats.length), 1);
check('updates a chat', (Store.saveChat({ id: 'a', title: 'Two', messages: [] }), Store.getChat('a').title), 'Two');
check('deletes a chat', (Store.deleteChat('a'), Store.chats.length), 0);
check('keeps drafts apart', (Store.setDraft('a', 'hello'), Store.getDraft('a')), 'hello');
check('clears a draft', (Store.setDraft('a', ''), Store.getDraft('a')), '');

/* ---------- diff ---------- */
console.log('\n--- diff ---');
const Diff = sandbox.Diff;
const d = Diff.lines('a\nb\nc', 'a\nx\nc');
check('detects one changed line', Diff.counts(d).added, 1);
check('detects one removed line', Diff.counts(d).removed, 1);
check('detects two shared lines', Diff.counts(d).same, 2);
check('identical texts have no changes', Diff.counts(Diff.lines('a\nb', 'a\nb')).added, 0);

/* ---------- util ---------- */
console.log('\n--- util ---');
const Util = sandbox.Util;
check('shortNum', Util.shortNum(1234), '1.2k');
check('shortNum large', Util.shortNum(12345678), '12M');
check('fmtSize', Util.fmtSize(2048), '2.0 KB');
check('fmtCost small', Util.fmtCost(0.001), '$0.0010');
check('fmtCost local', Util.fmtCost(0), 'local');
check('slug', Util.slug('My Chat: Hello!'), 'my-chat-hello');
check('makePassword length', Util.makePassword(24).length, 24);
check('makePassword charset', /^[A-Za-z0-9!@#$%^&*\-_=+]+$/.test(Util.makePassword(32)), true);

/* ---------- config ---------- */
console.log('\n--- config ---');
const CONFIG = sandbox.CONFIG;
check('nine themes', CONFIG.themes.length, 9);
check('four providers', Object.keys(CONFIG.providers).length, 4);
check('eight personas', sandbox.I18N.personas.length, 8);
check('six quick prompts', sandbox.I18N.quickPrompts.length, 6);
check('six default prompts', CONFIG.defaultSettings.promptLibrary.length, 6);
check('theme names resolve', sandbox.I18N.themeName('obsidian'), sandbox.I18N.themeNames.obsidian);
check('storage keys are namespaced', /^(araspacz\.go|araspacz\.goqu)\./.test(CONFIG.storageKeys.settings), true);

console.log('\n' + (failures ? failures + ' FAILURE(S)' : 'ALL SMOKE TESTS PASSED'));
process.exit(failures ? 1 : 0);
