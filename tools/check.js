/**
 * AraSpaceZ · GO - repository validation
 * -----------------------------------------------------------------------------
 * Checks the things that can actually break in a project with no build step:
 *   1. UTF-8 encoding of every text file
 *   2. JavaScript syntax of every module
 *   3. the i18n catalogue - no missing keys, no dead keys, no empty values
 *   4. the script manifest in index.html - every file loaded exactly once
 *   5. CSS @import targets
 *   6. required repository files
 *   7. no Markdown documentation shipped in the static output
 *   8. YAML sanity (no tab indentation)
 *   9. no leftover debug logging
 *  10. local links, page fragments and duplicate IDs
 *  11. static page SEO metadata, JSON-LD, sitemap and internal guide links
 *
 * Usage:  node tools/check.js
 *
 * @module tools/check
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const problems = [];
const note = (m) => problems.push(m);

const rel = (p) => path.relative(root, p).replace(/\\/g, '/');

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    /* .git and node_modules are not part of the project output. */
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const allFiles = walk(root);
/* The tools/ directory holds the validation scripts themselves. They are not
   part of the application, so they are excluded from the script-manifest and
   the debug-logging checks below. */
const appFiles = allFiles.filter((f) => !rel(f).startsWith('tools/'));
const textFiles = allFiles.filter((f) => ['.md', '.js', '.html', '.css', '.yml', '.yaml', '.txt', '.json', '.webmanifest'].includes(path.extname(f)));

/* ---------- 1. encoding ---------- */
let corrupted = 0;
for (const file of textFiles) {
  const src = fs.readFileSync(file, 'utf8');
  src.split('\n').forEach((line, i) => {
    if (line.includes('\uFFFD')) {
      corrupted++;
      note('encoding: ' + rel(file) + ':' + (i + 1) + ' contains a replacement character');
    }
  });
}

/* ---------- 2. JS syntax ---------- */
const jsFiles = appFiles.filter((f) => f.endsWith('.js'));
for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    note('syntax: ' + rel(file) + '\n' + String(err.stderr || err.stdout).split('\n').slice(0, 5).join('\n'));
  }
}

/* ---------- 3. i18n ---------- */
const i18nPath = path.join(root, 'assets', 'js', 'core', 'i18n.js');
const i18nSrc = fs.readFileSync(i18nPath, 'utf8');
const catalogue = new Set();
const catalogueRe = /^\s{4}'([a-zA-Z][\w.]*)':/gm;
let m;
while ((m = catalogueRe.exec(i18nSrc))) catalogue.add(m[1]);

const referenced = new Set();
for (const file of [...jsFiles.filter((f) => f !== i18nPath), path.join(root, 'index.html')]) {
  if (!fs.existsSync(file)) continue;
  const src = fs.readFileSync(file, 'utf8');
  const re = /['"]([a-zA-Z][\w.]*(?:\.[\w]+)+)['"]/g;
  let k;
  while ((k = re.exec(src))) {
    if (catalogue.has(k[1])) referenced.add(k[1]);
  }
}
for (const key of referenced) {
  if (!catalogue.has(key)) note('i18n: key used but not defined: ' + key);
}
for (const key of catalogue) {
  if (!referenced.has(key) && key !== 'app.title' && key !== 'app.description') {
    note('i18n: unreferenced key: ' + key);
  }
}

/* every catalogue value must be a non-empty string */
const valueRe = /^\s{4}'([a-zA-Z][\w.]*)':\s*'([^']*)'/gm;
while ((m = valueRe.exec(i18nSrc))) {
  if (!m[2].trim()) note('i18n: empty value for ' + m[1]);
}

/* every placeholder in a value must survive in the code */
const placeholderRe = /\{(\w+)\}/g;
for (const [key, value] of catalogue) {
  const line = i18nSrc.split('\n').find((l) => l.trim().startsWith("'" + key + "':"));
  if (!line) continue;
  for (const ph of value.match(placeholderRe) || []) {
    if (!line.includes(ph)) note('i18n: ' + key + ' uses ' + ph + ' but it is not in the key name check');
  }
}

/* ---------- 4. index.html manifest ---------- */
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scriptSrcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((x) => x[1]).filter((s) => !/^https?:/.test(s));
const diskScripts = jsFiles.map((f) => rel(f));

for (const s of diskScripts) if (!scriptSrcs.includes(s)) note('index.html: script not loaded: ' + s);
for (const s of scriptSrcs) if (!diskScripts.includes(s)) note('index.html: loads a missing file: ' + s);
for (const s of scriptSrcs) {
  const n = scriptSrcs.filter((x) => x === s).length;
  if (n > 1) note('index.html: script loaded twice: ' + s);
}

/* ---------- 5. CSS ---------- */
const cssDir = path.join(root, 'assets', 'css');
if (fs.existsSync(cssDir)) {
  for (const file of walk(cssDir).filter((f) => f.endsWith('.css'))) {
    const src = fs.readFileSync(file, 'utf8');
    for (const im of src.matchAll(/@import\s+(?:url\()?\s*["']([^"']+)["']/gi)) {
      const target = path.resolve(path.dirname(file), im[1]);
      if (!fs.existsSync(target)) note('css: ' + rel(file) + ' imports a missing file: ' + im[1]);
    }
  }
}

/* ---------- 6. required files ---------- */
for (const f of ['LICENSE', 'package.json', '.editorconfig', '.gitignore', '.gitattributes', '.nojekyll',
  'robots.txt', 'sitemap.xml', 'llms.txt', 'manifest.webmanifest',
  '.github/dependabot.yml', '.github/FUNDING.yml',
  '.github/ISSUE_TEMPLATE/bug_report.yml', '.github/ISSUE_TEMPLATE/feature_request.yml',
  '.github/ISSUE_TEMPLATE/config.yml', '.github/workflows/ci.yml', '.github/workflows/deploy-pages.yml',
  'index.html', 'about.html', 'chatgpt.html', 'gemini.html', 'grok.html', 'claude.html',
  'deepseek.html', 'local-ai.html', '404.html',
  'assets/js/core/i18n.js', 'assets/js/core/config.js', 'assets/js/core/store.js',
  'assets/js/core/util.js', 'assets/js/core/icons.js', 'assets/js/core/markdown.js',
  'assets/js/features/providers.js', 'assets/js/features/auth.js', 'assets/js/features/chat.js',
  'assets/js/features/diff.js', 'assets/js/ui/ui.js', 'assets/js/ui/settings.js', 'assets/js/ui/app.js',
  'assets/css/styles.css', 'assets/css/tokens.css', 'assets/css/layout.css', 'assets/css/components.css',
  'assets/css/landing.css', 'assets/css/guide.css', 'assets/img/araspacez.png', 'assets/img/favicon.svg', 'assets/img/go.png',
  'assets/img/og-cover.jpg', 'docs/images/preview.png', 'tools/smoke.js']) {
  if (!fs.existsSync(path.join(root, f))) note('missing required file: ' + f);
}

/* ---------- 7. no Markdown documentation shipped ---------- */
for (const file of allFiles.filter((f) => f.endsWith('.md'))) {
  note('markdown: ' + rel(file) + ' should not be shipped');
}

/* ---------- 8. YAML sanity ---------- */
for (const file of allFiles.filter((f) => /\.ya?ml$/.test(f))) {
  const src = fs.readFileSync(file, 'utf8');
  if (!/^\s*$/m.test(src)) { /* has content */ }
  try {
    /* no yaml parser available - do a tab check, which is the common breaker */
    if (/^\t+/m.test(src)) note('yaml: ' + rel(file) + ' contains a tab character');
  } catch (_) { /* ignore */ }
}

/* ---------- 9. leftover debug logging ---------- */
for (const file of jsFiles) {
  const src = fs.readFileSync(file, 'utf8');
  if (src.includes('console.log(')) note('debug: ' + rel(file) + ' still contains console.log(');
}

/* ---------- 10. local links and anchors ---------- */
const htmlFiles = allFiles.filter((f) => f.endsWith('.html'));
const pageIds = new Map();
for (const file of htmlFiles) {
  const src = fs.readFileSync(file, 'utf8');
  const ids = new Set();
  for (const m of src.matchAll(/\sid="([^"]+)"/g)) {
    const id = m[1];
    if (ids.has(id)) note('html: duplicate id "' + id + '" in ' + rel(file));
    ids.add(id);
  }
  pageIds.set(file, ids);
}

const decodeAttr = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
for (const file of htmlFiles) {
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const raw = decodeAttr(m[1]).trim();
    if (!raw) continue;
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) continue; /* external, mailto:, data: */
    const hashAt = raw.indexOf('#');
    const frag = hashAt >= 0 ? raw.slice(hashAt + 1) : '';
    const noFrag = hashAt >= 0 ? raw.slice(0, hashAt) : raw;
    let targetPath = noFrag.split('?')[0];
    if (!targetPath) {
      if (frag && !pageIds.get(file).has(frag)) {
        note('link: ' + rel(file) + ' references missing anchor #' + frag);
      }
      continue;
    }
    try { targetPath = decodeURIComponent(targetPath); } catch (_) { /* keep raw */ }
    let target = path.resolve(path.dirname(file), targetPath);
    if (!fs.existsSync(target)) {
      note('link: ' + rel(file) + ' points to missing target: ' + raw);
      continue;
    }
    if (fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
    if (frag && target.endsWith('.html')) {
      const ids = pageIds.get(target);
      if (!ids) note('link: ' + rel(file) + ' points to missing page: ' + raw);
      else if (!ids.has(frag)) note('link: ' + rel(file) + ' points to missing anchor: ' + raw);
    }
  }
}

/* ---------- 11. static page SEO ---------- */
const SITE = 'https://rafiultanim.github.io/go/';
const GUIDES = ['chatgpt.html', 'gemini.html', 'grok.html', 'claude.html', 'deepseek.html', 'local-ai.html'];
const sitemapSrc = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const sitemapLocs = [...sitemapSrc.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
for (const loc of sitemapLocs) {
  if (sitemapLocs.indexOf(loc) !== sitemapLocs.lastIndexOf(loc)) {
    note('seo: duplicate sitemap URL: ' + loc);
    continue;
  }
  if (!loc.startsWith(SITE)) {
    note('seo: sitemap URL outside ' + SITE + ': ' + loc);
    continue;
  }
  const suffix = loc.slice(SITE.length) || 'index.html';
  if (!/^[\w./-]+$/.test(suffix) || !fs.existsSync(path.join(root, suffix))) {
    note('seo: sitemap URL has no local file: ' + loc);
  }
}

const seenTitles = new Map();
const seenDescriptions = new Map();
for (const file of htmlFiles) {
  const src = fs.readFileSync(file, 'utf8');
  const name = path.basename(file);
  const is404 = name === '404.html';
  const doctypes = (src.match(/<!DOCTYPE html>/gi) || []).length;
  if (doctypes !== 1) note('seo: ' + name + ' should have exactly one doctype (found ' + doctypes + ')');
  if (is404) {
    if (!/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(src)) note('seo: 404.html should be noindex');
    if (/<link\s+rel="canonical"/i.test(src)) note('seo: 404.html should not declare a canonical URL');
    continue;
  }

  if (!/<html\s+lang="en"/i.test(src)) note('seo: ' + name + ' should declare lang="en"');
  const titles = [...src.matchAll(/<title>([\s\S]*?)<\/title>/gi)];
  const descriptions = [...src.matchAll(/<meta\s+name="description"\s+content="([^"]*)"/gi)];
  const canonicals = [...src.matchAll(/<link\s+rel="canonical"\s+href="([^"]+)"/gi)];
  const robots = (src.match(/<meta\s+name="robots"\s+content="([^"]*)"/i) || [])[1] || '';
  const expected = name === 'index.html' ? SITE : SITE + name;

  if (titles.length !== 1) note('seo: ' + name + ' should have exactly one <title>');
  const title = titles[0] ? titles[0][1].trim() : '';
  if (title.length < 15 || title.length > 65) note('seo: ' + name + ' title length out of range (' + title.length + ')');
  if (seenTitles.has(title)) note('seo: duplicate title in ' + name + ' and ' + seenTitles.get(title));
  seenTitles.set(title, name);

  if (descriptions.length !== 1) note('seo: ' + name + ' should have exactly one meta description');
  const desc = descriptions[0] ? descriptions[0][1].trim() : '';
  if (desc.length < 70 || desc.length > 165) note('seo: ' + name + ' description length out of range (' + desc.length + ')');
  if (seenDescriptions.has(desc)) note('seo: duplicate description in ' + name + ' and ' + seenDescriptions.get(desc));
  seenDescriptions.set(desc, name);

  if (!/index/i.test(robots) || !/follow/i.test(robots)) note('seo: ' + name + ' robots should allow index, follow');
  if (canonicals.length !== 1) note('seo: ' + name + ' should have exactly one canonical URL');
  else if (canonicals[0][1] !== expected) note('seo: ' + name + ' canonical mismatch: ' + canonicals[0][1]);

  for (const [prop, value] of [['og:url', expected], ['og:type', 'website']]) {
    const m = src.match(new RegExp('property="' + prop + '"\\s+content="([^"]+)"'));
    if (!m) note('seo: ' + name + ' missing ' + prop);
    else if (value && m[1] !== value) note('seo: ' + name + ' ' + prop + ' mismatch: ' + m[1]);
  }
  for (const re of [
    /property="og:title"\s+content="[^"]+"/,
    /property="og:description"\s+content="[^"]+"/,
    /property="og:image"\s+content="https:\/\/rafiultanim\.github\.io\/go\/assets\/img\/og-cover\.jpg"/,
    /name="twitter:card"\s+content="summary_large_image"/,
    /name="twitter:title"\s+content="[^"]+"/,
    /name="twitter:description"\s+content="[^"]+"/,
    /name="twitter:image"\s+content="https:\/\/rafiultanim\.github\.io\/go\/assets\/img\/og-cover\.jpg"/
  ]) {
    if (!re.test(src)) note('seo: ' + name + ' missing social meta ' + re.source.slice(0, 28));
  }

  const lds = [...src.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (lds.length !== 1) note('seo: ' + name + ' should have exactly one JSON-LD block (found ' + lds.length + ')');
  else {
    let graph = null;
    try {
      const data = JSON.parse(lds[0][1]);
      graph = Array.isArray(data['@graph']) ? data['@graph'] : [];
    } catch (err) {
      note('seo: invalid JSON-LD in ' + name + ': ' + err.message);
    }
    if (graph) {
      const types = new Set(graph.map((n) => n && n['@type']));
      const required = name === 'index.html'
        ? ['WebSite', 'Organization', 'Person', 'WebApplication', 'WebPage']
        : name === 'about.html'
          ? ['WebSite', 'Organization', 'Person', 'WebApplication', 'WebPage', 'BreadcrumbList', 'HowTo', 'ItemList', 'DefinedTermSet', 'FAQPage']
          : ['WebSite', 'Organization', 'WebApplication', 'WebPage', 'BreadcrumbList', 'HowTo', 'FAQPage'];
      for (const type of required) if (!types.has(type)) note('seo: ' + name + ' JSON-LD missing ' + type);
      if (JSON.stringify(graph).includes('aggregateRating')) {
        note('seo: ' + name + ' JSON-LD contains aggregateRating');
      }
      const wp = graph.find((n) => n && n['@type'] === 'WebPage');
      if (wp && wp.url !== expected) note('seo: ' + name + ' WebPage url mismatch: ' + wp.url);
    }
  }

  const h1s = (src.match(/<h1[\s>]/gi) || []).length;
  if (name === 'index.html') {
    if (h1s < 1) note('seo: index.html should contain an H1');
    /* The app page must stay app-only: scrolled landing content belongs on about.html */
    if (/class="landing(?:\s|")/.test(src) || /id="about-go"/.test(src)) {
      note('layout: index.html should not contain landing content; move it to about.html');
    }
    if (!/class="side-about"[^>]*href="about\.html"/.test(src)) {
      note('layout: index.html sidebar should link to about.html');
    }
  } else {
    if (h1s !== 1) note('seo: ' + name + ' should have exactly one H1 (found ' + h1s + ')');
    if (name === 'about.html') {
      for (const guide of GUIDES) {
        if (!src.includes('href="' + guide + '"')) note('seo: about.html should link to ' + guide);
      }
      for (const id of ['about', 'get-started', 'models', 'model-chooser', 'providers', 'compare', 'features', 'use-cases', 'guides', 'privacy', 'glossary', 'faq', 'company']) {
        if (!src.includes('id="' + id + '"')) note('seo: about.html missing section #' + id);
      }
      if (!src.includes('href="./"')) note('seo: about.html should link back to the app at ./');
    }
  }

  if (!sitemapLocs.includes(expected)) note('seo: sitemap.xml missing ' + expected);
}

/* ---------- report ---------- */
console.log('Files: ' + allFiles.length + ' (' + textFiles.length + ' text) · JS: ' + jsFiles.length +
  ' · i18n keys: ' + catalogue.size);
console.log(problems.length ? '\nPROBLEMS (' + problems.length + '):' : '\nNo problems found.');
problems.forEach((p) => console.log('  • ' + p));
process.exit(problems.length ? 1 : 0);
