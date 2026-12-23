/**
 * AraSpaceZ · GO - safe markdown renderer
 * -----------------------------------------------------------------------------
 * A small, dependency-free markdown renderer.
 *
 * SECURITY: every character of the source is HTML-escaped *before* any
 * transformation happens, and no raw HTML is ever re-introduced afterwards.
 * That makes model output and user input safe to inject as HTML.
 *
 * Supports: headings (h1–h4), fenced code blocks, tables, blockquotes,
 * ordered and unordered lists, horizontal rules, paragraphs, inline code,
 * bold, italic, bold-italic, strikethrough and links (http/https only).
 *
 * @module core/markdown
 * @global MD
 */
window.MD = (function () {
  'use strict';

  /** Escape a string so it can be safely embedded in HTML. */
  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Only `http` and `https` links are allowed through. */
  function safeUrl(url) {
    return /^https?:\/\//i.test(String(url || '')) ? url : '#';
  }

  /**
   * Inline markdown → HTML.
   * Must be called with already-escaped text.
   */
  function inline(s) {
    return s
      .replace(/`([^`]+)`/g, (_, code) => '<code class="md-inline-code">' + code + '</code>')
      .replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/~~([^~]+)~~/g, '<del>$1</del>')
      .replace(
        /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
        (_, label, href) =>
          '<a href="' + safeUrl(href) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>'
      );
  }

  /** Render a markdown table. `rows` must be raw (unescaped) table lines. */
  function renderTable(rows) {
    const cells = (row) => row.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    const head = cells(rows[0]);
    const body = rows.slice(2).map(cells);

    let html = '<div class="md-table-wrap"><table class="md-table"><thead><tr>';
    head.forEach((h) => { html += '<th>' + inline(esc(h)) + '</th>'; });
    html += '</tr></thead><tbody>';
    body.forEach((row) => {
      html += '<tr>';
      row.forEach((c) => { html += '<td>' + inline(esc(c)) + '</td>'; });
      html += '</tr>';
    });
    return html + '</tbody></table></div>';
  }

  /**
   * Render a markdown document to safe HTML.
   * @param {string} src
   * @returns {string}
   */
  function render(src) {
    if (!src) return '';

    const codeBlocks = [];

    /* Pull fenced code blocks out first so their content is never treated
       as markdown - and so it stays exactly as the model wrote it. */
    let text = String(src).replace(/```(\w*)\n?([\s\S]*?)(?:```|$)/g, (_, lang, code) => {
      codeBlocks.push({ lang: lang || 'text', code });
      return '\u0000CB' + (codeBlocks.length - 1) + '\u0000';
    });

    text = esc(text);

    const lines = text.split('\n');
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      /* --- fenced code block placeholder --- */
      const codeMatch = line.match(/^\u0000CB(\d+)\u0000$/);
      if (codeMatch) {
        const block = codeBlocks[+codeMatch[1]];
        out.push(
          '<div class="code-block" data-lang="' + esc(block.lang) + '">' +
            '<div class="code-block-head"><span class="code-lang">' + esc(block.lang) + '</span>' +
            '<button class="code-copy" type="button">Copy</button></div>' +
            '<pre><code class="language-' + esc(block.lang) + '">' +
              esc(block.code).replace(/\n$/, '') +
            '</code></pre>' +
          '</div>'
        );
        i++;
        continue;
      }

      /* --- table --- */
      if (/^\|.+\|/.test(line) && i + 1 < lines.length && /^\|[\s:|-]+\|/.test(lines[i + 1])) {
        const rows = [];
        while (i < lines.length && /^\|.+\|/.test(lines[i])) {
          rows.push(lines[i].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
          i++;
        }
        out.push(renderTable(rows));
        continue;
      }

      /* --- heading --- */
      const heading = line.match(/^(#{1,4})\s+(.*)$/);
      if (heading) {
        const level = heading[1].length;
        out.push('<h' + level + ' class="md-h' + level + '">' + inline(heading[2]) + '</h' + level + '>');
        i++;
        continue;
      }

      /* --- horizontal rule --- */
      if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
        out.push('<hr class="md-hr">');
        i++;
        continue;
      }

      /* --- blockquote --- */
      if (/^&gt;\s?/.test(line)) {
        const quote = [];
        while (i < lines.length && /^&gt;\s?/.test(lines[i])) {
          quote.push(lines[i].replace(/^&gt;\s?/, ''));
          i++;
        }
        out.push('<blockquote class="md-quote">' + quote.map(inline).join('<br>') + '</blockquote>');
        continue;
      }

      /* --- unordered list --- */
      if (/^\s*[-*+]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
          i++;
        }
        out.push('<ul class="md-ul">' + items.map((it) => '<li>' + inline(it) + '</li>').join('') + '</ul>');
        continue;
      }

      /* --- ordered list --- */
      if (/^\s*\d+[.)]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
          i++;
        }
        out.push('<ol class="md-ol">' + items.map((it) => '<li>' + inline(it) + '</li>').join('') + '</ol>');
        continue;
      }

      /* --- blank line --- */
      if (!line.trim()) {
        i++;
        continue;
      }

      /* --- paragraph: join consecutive plain lines --- */
      const paragraph = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,4}\s|\s*[-*+]\s|\s*\d+[.)]\s|&gt;|\u0000CB|\|)/.test(lines[i])
      ) {
        paragraph.push(lines[i]);
        i++;
      }
      out.push('<p class="md-p">' + paragraph.map(inline).join('<br>') + '</p>');
    }

    return out.join('');
  }

  return { render, esc, safeUrl };
})();
