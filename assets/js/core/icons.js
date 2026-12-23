/**
 * AraSpaceZ · GO - icon set
 * -----------------------------------------------------------------------------
 * A hand-drawn set of SVG line icons. Every icon is a 24×24 stroke path so it
 * inherits `currentColor` and scales cleanly.
 *
 * House rule: no emoji, no icon fonts, no glyph characters. Icons are drawn
 * as SVG so they stay crisp, themeable and printable.
 *
 * @module core/icons
 * @global Icons
 */
window.Icons = (function () {
  'use strict';

  /** The icon paths, keyed by name. */
  const PATHS = {
    plus:      '<path d="M12 5v14M5 12h14"/>',
    search:    '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    gear:      '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.34 1.87l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.7 1.7 0 00-1.87-.34 1.7 1.7 0 00-1.03 1.56V21a2 2 0 11-4 0v-.09a1.7 1.7 0 00-1.11-1.56 1.7 1.7 0 00-1.87.34l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.7 1.7 0 00.34-1.87 1.7 1.7 0 00-1.56-1.03H3a2 2 0 110-4h.09a1.7 1.7 0 001.56-1.11 1.7 1.7 0 00-.34-1.87l-.06-.06a2 2 0 112.83-2.83l.06.06a1.7 1.7 0 001.87.34h.09A1.7 1.7 0 0010 4.09V4a2 2 0 114 0v.09a1.7 1.7 0 001.03 1.56 1.7 1.7 0 001.87-.34l.06-.06a2 2 0 112.83 2.83l-.06.06a1.7 1.7 0 00-.34 1.87v.09A1.7 1.7 0 0020 11h.09a2 2 0 110 4H20a1.7 1.7 0 00-1.56 1.03z"/>',
    bolt:      '<path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/>',
    contrast:  '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 000 18z" fill="currentColor" stroke="none"/>',
    download:  '<path d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"/>',
    pencil:    '<path d="M17 3a2.83 2.83 0 114 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>',
    trash:     '<path d="M4 7h16M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2m-9 0l1 13h8l1-13"/>',
    copy:      '<rect x="9" y="9" width="12" height="12" rx="1.5"/><path d="M5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1"/>',
    refresh:   '<path d="M20.5 12a8.5 8.5 0 11-2.6-6.1M20.5 4v5h-5"/>',
    x:         '<path d="M6 6l12 12M18 6L6 18"/>',
    chevron:   '<path d="M6 9l6 6 6-6"/>',
    dots:      '<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    menu:      '<path d="M4 7h16M4 12h16M4 17h16"/>',
    arrowDown: '<path d="M12 5v14m0 0l-6-6m6 6l6-6"/>',
    arrowRight:'<path d="M5 12h14m0 0l-6-6m6 6l-6 6"/>',
    stop:      '<rect x="7" y="7" width="10" height="10" rx="1" fill="currentColor" stroke="none"/>',
    image:     '<rect x="3" y="5" width="18" height="14" rx="1.5"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 15l-4.5-4.5L9 18l-2.5-2L3 19"/>',
    clip:      '<path d="M21 11l-8.4 8.4a5 5 0 01-7.1-7.1L14 3.9a3.6 3.6 0 015.1 5.1l-8.5 8.5a2.1 2.1 0 01-3-3L15.5 7"/>',
    check:     '<path d="M5 13l4 4L19 7"/>',
    alert:     '<path d="M12 3L2 20h20L12 3zM12 10v4m0 3h.01"/>',
    chat:      '<path d="M4 20l1.6-3.2A8 8 0 1112 20H4z"/>',
    crown:     '<path d="M4 18h16M3 9l5.5 4L12 5l3.5 8L21 9l-1.2 9H4.2L3 9z"/>',
    timer:     '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
    hash:      '<path d="M5 9h14M5 15h14M10 3L8 21M16 3l-2 18"/>',
    gauge:     '<path d="M5 19a9 9 0 1114 0"/><path d="M12 15l3.5-4"/>',
    target:    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
    bulb:      '<path d="M9 18h6M10 21h4M12 3a6 6 0 014 10.5c-.6.6-1 1.3-1 2H9c0-.7-.4-1.4-1-2A6 6 0 0112 3z"/>',
    code:      '<path d="M8 6l-6 6 6 6M16 6l6 6-6 6"/>',
    list:      '<path d="M9 6h11M9 12h11M9 18h11M5 6h.01M5 12h.01M5 18h.01"/>',
    pen:       '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    scale:     '<path d="M12 3v18M5 7l7-2 7 2M3 13l2-6 2 6a3 3 0 01-4 0zm14 0l2-6 2 6a3 3 0 01-4 0z"/>',
    command:   '<path d="M9 6a3 3 0 10-3 3h12a3 3 0 10-3-3v12a3 3 0 103-3H6a3 3 0 103 3V6z"/>',
    file:      '<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5zM14 3v5h5"/>',
    info:      '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M12 11v5"/>',
    layers:    '<path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17l9 5 9-5"/>',
    send:      '<path d="M4.5 12h13M12 5.5l6.5 6.5L12 18.5"/>',
    database:  '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    sliders:   '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="14" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
    mic:       '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3M9 21h6"/>',
    volume:    '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>',
    thumbsUp:  '<path d="M7 10v11H4V10h3zm0 0l4.6-7a2 2 0 013.7 1.4L14.4 9H20a2 2 0 012 2.4l-1.4 7A2 2 0 0118.6 20H7"/>',
    thumbsDown:'<path d="M17 14V3h3v11h-3zm0 0l-4.6 7a2 2 0 01-3.7-1.4L9.6 15H4a2 2 0 01-2-2.4l1.4-7A2 2 0 015.4 4H17"/>',
    fork:      '<circle cx="6" cy="5" r="2.5"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="9" r="2.5"/><path d="M6 7.5v9M8.5 5H13a3 3 0 013 3v1"/>',
    activity:  '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    bars:      '<path d="M5 20V11M12 20V4M19 20v-6"/>',
    wand:      '<path d="M4 20L15 9M14.5 3.5v4M12.5 5.5h4M6.5 3v3.5M4.75 4.75h3.5M17.5 14v4M15.5 16h4"/>',
    star:      '<path d="M12 3.2l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.2 6.6 20.1l1-6.1-4.4-4.3 6.1-.9L12 3.2z"/>',
    bookmark:  '<path d="M6 3h12v18l-6-4.6L6 21V3z"/>',
    keyboard:  '<rect x="2.5" y="6" width="19" height="12" rx="1"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M18.5 10h.01M8 14h8"/>',
    maximize:  '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    minimize:  '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    tool:      '<path d="M14.5 6.5a4 4 0 00-5.2 5.2L4 17v3h3l5.3-5.3a4 4 0 005.2-5.2l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6z"/>',
    cpu:       '<rect x="7" y="7" width="10" height="10"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
    clock:     '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.2 2"/>',
    calendar:  '<rect x="3.5" y="5" width="17" height="15.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    coin:      '<circle cx="12" cy="12" r="9"/><path d="M12 6.5v11M14.6 9.3a2.6 2.6 0 00-5.2 0c0 3.1 5.2 1.6 5.2 4.7a2.6 2.6 0 01-5.2 0"/>',
    flag:      '<path d="M5.5 21V4H19l-3 4.2L19 12.4H5.5"/>',
    filter:    '<path d="M3.5 5h17l-6.8 8v5.6l-3.4 1.8V13L3.5 5z"/>',
    tag:       '<path d="M3.5 12.2V4h8.2l10 10-8.2 8.2-10-10z"/><circle cx="7.6" cy="7.6" r="1.3" fill="currentColor" stroke="none"/>',
    table:     '<rect x="3.5" y="4.5" width="17" height="15"/><path d="M3.5 9.5h17M9.5 9.5v10M15 9.5v10"/>',
    compare:   '<path d="M12 3v18M7.5 7.5L3.5 12l4 4.5M16.5 7.5l4 4.5-4 4.5"/>',
    play:      '<path d="M7.5 4.5L19 12 7.5 19.5V4.5z"/>',
    pause:     '<path d="M8.5 5v14M15.5 5v14"/>',
    upload:    '<path d="M12 20V8m0 0l-4.5 4.5M12 8l4.5 4.5M4 6.5V5a2 2 0 012-2h12a2 2 0 012 2v1.5"/>',
    shield:    '<path d="M12 3l8 3v6c0 5-3.5 8.2-8 9-4.5-.8-8-4-8-9V6l8-3z"/>',
    grid:      '<rect x="3.5" y="3.5" width="7" height="7"/><rect x="13.5" y="3.5" width="7" height="7"/><rect x="3.5" y="13.5" width="7" height="7"/><rect x="13.5" y="13.5" width="7" height="7"/>',
    arrowUp:   '<path d="M12 19.5V5m0 0l-6 6m6-6l6 6"/>',
    arrowLeft: '<path d="M19.5 12H5m0 0l6-6m-6 6l6 6"/>',
    link:      '<path d="M10.5 13.5a4.5 4.5 0 006.6.4l2.6-2.6a4.5 4.5 0 00-6.4-6.4l-1.5 1.5"/><path d="M13.5 10.5a4.5 4.5 0 00-6.6-.4l-2.6 2.6a4.5 4.5 0 006.4 6.4l1.5-1.5"/>',
    text:      '<path d="M5 6h14M5 11.5h14M5 17h9"/>',
    key:       '<circle cx="8" cy="14" r="4.5"/><path d="M11.5 10.5L21 1.5M17 5.5l3 3M14.5 8l2.5 2.5"/>',
    layers3:   '<path d="M12 3l9 4.5-9 4.5L3 7.5 12 3zM3 12.5l9 4.5 9-4.5M3 17l9 4.5L21 17"/>',
    logout:    '<path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 8l-4 4 4 4M6 12h10"/>',
    eye:       '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/>',
    eyeOff:    '<path d="M3 3l18 18M10.6 6.2A9.9 9.9 0 0112 6c6.4 0 10 6 10 6a17 17 0 01-3.2 3.9M6.4 8.1A17 17 0 002 12s3.6 6 10 6c1.3 0 2.4-.2 3.5-.6M9.9 9.9a3 3 0 004.2 4.2"/>',
    globe:     '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9S14.6 18.4 12 21c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z"/>',
    sparkle:   '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM18.5 15l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6z"/>',
    coffee:    '<path d="M4 8h13v6a5.5 5.5 0 01-5.5 5.5h-2A5.5 5.5 0 014 14V8z"/><path d="M17 9h1.5a2.5 2.5 0 010 5H17"/><path d="M7.5 2v2.5M11 2v2.5M14.5 2v2.5"/>'
  };

  /**
   * Render an icon.
   * @param {string} name - key in the icon set; unknown names fall back to `info`
   * @param {string} [cls] - extra class names
   * @returns {string} SVG markup
   */
  function get(name, cls) {
    const body = PATHS[name] || PATHS.info;
    return (
      '<svg class="icon' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      body +
      '</svg>'
    );
  }

  return { get, paths: PATHS };
})();
