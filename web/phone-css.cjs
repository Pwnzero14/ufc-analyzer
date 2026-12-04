// ── 1092 · phone-site stylesheet trim ────────────────────────────────────────
// The phone site ships analyzer.html's one big <style> block (about 3.5 MB,
// 20,000 rules). About 1,200 of its selectors start with
// html:not(.is-phone-web): laptop-only rules that can never match on the phone,
// because phone-shim.js puts .is-phone-web on <html> before any CSS loads and
// nothing ever takes it off.
//
// They are not free to keep. Some of them ask :has() of <body> and of the filter
// bars, and a few read the inline style attribute inside :has(). The browser
// checks the :has() part before it gets to the html:not(.is-phone-web) part, so
// on the phone those rules still mark <body> as a :has() anchor, and then every
// inserted element and every inline style change restyles the whole page.
// Measured in phone emulation on the My Bets screen: one inline style change
// cost ~0.7 s and one added element ~0.7 s, every time.
//
// Dropping the selectors changes nothing the phone can show (they never match
// there), so this runs on the phone build only; the laptop keeps the file as is.
//
// A small tokenizer, not a regex: rules are found by matching braces outside
// comments and strings, at-rule blocks (@media, @supports, @container) are
// walked into, and @keyframes / @property / @font-face bodies are copied as they
// are. A selector list loses only the laptop-only selectors; a rule left with
// none is removed whole. Everything else is copied byte for byte, which
// phoneCss.selfTest() checks.
'use strict';

/** First compound is <html> or :root with :not(.is-phone-web) in it. */
const LAPTOP_ONLY = /^\s*(?:html|:root)(?:[.#:[][^\s>+~]*?)?:not\(\s*\.is-phone-web\s*\)/;

// Index just past the comment or string that starts at i, or i if none starts there.
function skipLiteral(css, i) {
  const ch = css[i];
  if (ch === '/' && css[i + 1] === '*') {
    const end = css.indexOf('*/', i + 2);
    return end < 0 ? css.length : end + 2;
  }
  if (ch === '"' || ch === "'") {
    let j = i + 1;
    while (j < css.length && css[j] !== ch) { if (css[j] === '\\') j++; j++; }
    return Math.min(css.length, j + 1);
  }
  return i;
}

// Index of the next '{', ';' or '}' at bracket depth 0, outside literals.
function findStop(css, i) {
  let depth = 0;
  while (i < css.length) {
    const j = skipLiteral(css, i);
    if (j !== i) { i = j; continue; }
    const ch = css[i];
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (depth <= 0 && (ch === '{' || ch === ';' || ch === '}')) return i;
    i++;
  }
  return css.length;
}

// Index of the '}' that closes the block whose '{' is at open.
function findClose(css, open) {
  let depth = 0;
  let i = open;
  while (i < css.length) {
    const j = skipLiteral(css, i);
    if (j !== i) { i = j; continue; }
    const ch = css[i];
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) return i; }
    i++;
  }
  return css.length - 1;
}

// Top-level commas of a selector list, outside brackets and literals.
function splitSelectors(prelude) {
  const out = [];
  let depth = 0, start = 0, i = 0;
  while (i < prelude.length) {
    const j = skipLiteral(prelude, i);
    if (j !== i) { i = j; continue; }
    const ch = prelude[i];
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === ',' && depth === 0) { out.push(prelude.slice(start, i)); start = i + 1; }
    i++;
  }
  out.push(prelude.slice(start));
  return out;
}

const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ');
const WALK_INTO = /^@(?:media|supports|container|layer|document)\b/i;

/**
 * Trim one stylesheet's text. keep(selector) decides per selector; the default
 * keeps every selector that is not laptop-only.
 */
function trim(css, keep = (sel) => !LAPTOP_ONLY.test(stripComments(sel)), stats = { removedSelectors: 0, removedRules: 0 }) {
  let out = '';
  let i = 0;
  while (i < css.length) {
    const stop = findStop(css, i);
    if (stop >= css.length) { out += css.slice(i); break; }
    const ch = css[stop];
    if (ch === ';' || ch === '}') { out += css.slice(i, stop + 1); i = stop + 1; continue; }
    // ch === '{': a rule or an at-rule block.
    const prelude = css.slice(i, stop);
    const close = findClose(css, stop);
    const head = stripComments(prelude).trim();
    if (head.startsWith('@')) {
      if (WALK_INTO.test(head)) out += prelude + '{' + trim(css.slice(stop + 1, close), keep, stats) + '}';
      else out += css.slice(i, close + 1);
    } else {
      const parts = splitSelectors(prelude);
      const kept = parts.filter((p) => keep(p));
      if (kept.length === parts.length) out += css.slice(i, close + 1);
      else {
        stats.removedSelectors += parts.length - kept.length;
        if (kept.length) {
          // Keep the whitespace that led into the rule so the file reads the same.
          const lead = (prelude.match(/^\s*/) || [''])[0];
          out += lead + kept.map((p) => p.trim()).join(', ') + ' ' + css.slice(stop, close + 1);
        } else {
          stats.removedRules++;
          out += (prelude.match(/^\s*/) || [''])[0];
        }
      }
    }
    i = close + 1;
  }
  return out;
}

/** The phone page: trims the inline <style> blocks of analyzer.html. */
function trimHtml(html, stats = { removedSelectors: 0, removedRules: 0 }) {
  return html.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/gi, (m, open, css, close) => open + trim(css, undefined, stats) + close);
}

/** Keep-everything pass must give back the input byte for byte. */
function selfTest(css) {
  return trim(css, () => true) === css;
}

module.exports = { trim, trimHtml, selfTest, LAPTOP_ONLY };
