/**
 * AraSpaceZ · GO - line diff
 * -----------------------------------------------------------------------------
 * A longest-common-subsequence line diff, shared by the GO RACE compare view
 * and the offline "Line diff" tool in the toolbox. Having a single
 * implementation guarantees both places agree on what changed.
 *
 * @module features/diff
 * @global Diff
 */
window.Diff = (function () {
  'use strict';

  /**
   * Diff two texts line by line.
   *
   * @param {string} a - original text
   * @param {string} b - changed text
   * @returns {{t: '='|'+'|'-', text: string}[]} one entry per line
   */
  function lines(a, b) {
    const A = String(a == null ? '' : a).split('\n');
    const B = String(b == null ? '' : b).split('\n');
    const m = A.length;
    const n = B.length;

    /* dp[i][j] = length of the longest common subsequence of A[i..] and B[j..] */
    const dp = [];
    for (let i = 0; i <= m; i++) dp.push(new Uint16Array(n + 1));

    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        dp[i][j] = A[i] === B[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }

    const out = [];
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (A[i] === B[j]) {
        out.push({ t: '=', text: A[i] });
        i++; j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        out.push({ t: '-', text: A[i++] });
      } else {
        out.push({ t: '+', text: B[j++] });
      }
    }
    while (i < m) out.push({ t: '-', text: A[i++] });
    while (j < n) out.push({ t: '+', text: B[j++] });
    return out;
  }

  /** Count added / removed / unchanged lines in a diff result. */
  function counts(diff) {
    const c = { added: 0, removed: 0, same: 0 };
    (diff || []).forEach((d) => {
      if (d.t === '+') c.added++;
      else if (d.t === '-') c.removed++;
      else c.same++;
    });
    return c;
  }

  return { lines, counts };
})();
