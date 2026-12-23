/**
 * AraSpaceZ · GO - shared utilities
 * -----------------------------------------------------------------------------
 * Small, dependency-free helpers used across the whole app: DOM lookups,
 * number/date formatting, text slugs and file downloads.
 *
 * This module intentionally has no dependencies of its own so it can be loaded
 * first and used by every other module.
 *
 * @module core/util
 * @global Util
 */
window.Util = (function () {
  'use strict';

  /* ---------------------------------------------------------------------
   * DOM
   * ------------------------------------------------------------------ */

  /** Query a single element. @returns {Element|null} */
  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  /** Query all matching elements as a real array. @returns {Element[]} */
  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  /**
   * Create an element.
   * @param {string} tag
   * @param {string} [className]
   * @param {string} [text] - textContent (never innerHTML - keeps XSS out)
   */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  /* ---------------------------------------------------------------------
   * Formatting
   * ------------------------------------------------------------------ */

  /** Compact number formatting: 1234 -> "1.2k", 1234567 -> "1.2M". */
  function shortNum(n) {
    n = Number(n) || 0;
    const abs = Math.abs(n);
    if (abs >= 1e6) return (n / 1e6).toFixed(abs >= 1e7 ? 0 : 1) + 'M';
    if (abs >= 1e3) return (n / 1e3).toFixed(abs >= 1e4 ? 0 : 1) + 'k';
    return String(Math.round(n));
  }

  /** Clock time for a timestamp, e.g. "14:05". */
  function fmtTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  /** Byte size for a file, e.g. "12.4 KB". */
  function fmtSize(bytes) {
    if (!bytes) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  }

  /**
   * Format a USD amount with a sensible number of decimals.
   * Returns null for an unknown cost so callers can show a placeholder.
   */
  function fmtCost(c) {
    if (c == null) return null;
    if (c === 0) return 'local';
    if (c < 0.01) return '$' + c.toFixed(4);
    if (c < 1) return '$' + c.toFixed(3);
    return '$' + c.toFixed(2);
  }

  /** Same as {@link fmtCost} but never returns null - used by the settings panel. */
  function fmtUsd(c) {
    if (c == null) return 'unknown';
    if (c === 0) return 'local · free';
    return fmtCost(c);
  }

  /** Clamp a number into a range. */
  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  /* ---------------------------------------------------------------------
   * Text
   * ------------------------------------------------------------------ */

  /** Escape a value for use inside an HTML attribute. */
  function escapeAttr(value) {
    return MD.esc(String(value == null ? '' : value));
  }

  /** URL-safe file name derived from a chat title. */
  function slug(text) {
    return (
      String(text)
        .replace(/[^\w\- ]+/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .toLowerCase()
        .slice(0, 50) || 'go-chat'
    );
  }

  /* ---------------------------------------------------------------------
   * Files
   * ------------------------------------------------------------------ */

  /** Trigger a browser download for a string payload. */
  function download(text, name, mime) {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /* ---------------------------------------------------------------------
   * Randomness (toolbox)
   * ------------------------------------------------------------------ */

  const PASSWORD_ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_=+';

  /** Generate a cryptographically random password. */
  function makePassword(length) {
    const len = clamp(parseInt(length, 10) || 20, 8, 64);
    const bytes = new Uint8Array(len);
    if (crypto && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < len; i++) bytes[i] = Math.floor(Math.random() * 255);
    }
    return Array.from(bytes, (b) => PASSWORD_ALPHABET[b % PASSWORD_ALPHABET.length]).join('');
  }

  const LOREM_WORDS = (
    'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor ' +
    'incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud ' +
    'exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute ' +
    'irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur'
  ).split(' ');

  /** Placeholder text for mock layouts. */
  function lorem(paragraphs) {
    const out = [];
    for (let p = 0; p < paragraphs; p++) {
      const sentences = [];
      for (let s = 0; s < 4; s++) {
        const start = Math.floor(Math.random() * LOREM_WORDS.length);
        const len = 8 + Math.floor(Math.random() * 10);
        const words = [];
        for (let k = 0; k < len; k++) words.push(LOREM_WORDS[(start + k) % LOREM_WORDS.length]);
        sentences.push(words.join(' ').replace(/^./, (c) => c.toUpperCase()) + '.');
      }
      out.push(sentences.join(' '));
    }
    return out.join('\n\n');
  }

  /* ---------------------------------------------------------------------
   * Misc
   * ------------------------------------------------------------------ */

  /** Trailing-edge debounce. */
  function debounce(fn, wait) {
    let timer = null;
    return function debounced() {
      const args = arguments;
      const self = this;
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(self, args), wait);
    };
  }

  return {
    $, $$, el,
    shortNum, fmtTime, fmtSize, fmtCost, fmtUsd, clamp,
    escapeAttr, slug, download,
    makePassword, lorem, debounce
  };
})();
