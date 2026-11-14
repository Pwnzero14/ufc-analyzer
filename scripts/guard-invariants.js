#!/usr/bin/env node
/**
 * Build-time guard for invariants that were each a real, shipped bug.
 *
 * Runs from `prebuild`, so a violation stops the build rather than being noticed a
 * month later. Every rule below cost real debugging once, and says which, so a
 * future reader can judge whether they genuinely mean to override it.
 *
 * Escape hatch: put `guard-ok` on the line to exempt it.
 */
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(p, 'utf8');
const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.ts')) out.push(p);
  }
  return out;
};
// Skip comment lines so a rule cannot fire on prose describing the bug it guards.
const isComment = (l) => /^\s*(\/\/|\/?\*)/.test(l);

const failures = [];
const srcFiles = walk('src');

const scan = (pattern, message) => {
  for (const f of srcFiles) {
    read(f).split('\n').forEach((line, i) => {
      if (isComment(line) || line.includes('guard-ok')) return;
      if (pattern.test(line)) failures.push(f + ':' + (i + 1) + '\n    ' + line.trim() + '\n    -> ' + message);
    });
  }
};

// 1 & 2 - the Archive freeze (2026-08-21). The archive is ~38,700 rows and grows
// every event; a per-item scan inside a render loop cost ~40s of blank skeleton.
scan(/allRows\.find\(/,
  'linear scan over the ~38.7k-row archive. Use the archiveIdx() Map in resolveVsArchive.\n       Keep candidate PRIORITY (Fantasy before Fantasy_PP, ctrl before Control) and first-row-wins.');
scan(/allRows\.filter\(\s*r\s*=>\s*eventDedupeKey\(/,
  'this exact filter ran at 8 sites inside 80-iteration loops. Use rowsForEvent(key).');

// 3 - writes that reported success on failure (2026-08-21). storageSet resolved
// without reading chrome.runtime.lastError, so a rejected write was
// indistinguishable from a stored one: a full quota looked like a dead button.
{
  const src = read('src/analyzer.ts');
  const at = src.indexOf('function storageSet(');
  const fn = at >= 0 ? src.slice(at) : '';
  const bodyTxt = fn.slice(0, fn.indexOf('\n}\n') + 3);
  if (!/runtime\??\.lastError/.test(bodyTxt)) {
    failures.push('src/analyzer.ts (storageSet)\n    -> must read chrome.runtime.lastError. Without it a rejected write\n       resolves as success and the caller silently loses data.');
  }
}

// 4 - the 10MB ceiling (2026-08-21). prop_archive_v1 alone is 6.4MB of
// irreplaceable line history and grows every event.
if (!/"unlimitedStorage"/.test(read('manifest.json'))) {
  failures.push('manifest.json\n    -> "unlimitedStorage" permission missing. The archive is 6.4MB and growing;\n       the default 10MB quota silently rejects writes once reached.');
}

// 5 - the stylesheet must actually parse (2026-09-08). Two failures in two
// sessions, both silent to tsc because CSS is not compiled, only served:
// GLOW-UP 363 appended a block AFTER the closing html tag (never parsed), and
// GLOW-UP 365 wrote the closing style tag as a literal inside a CSS comment.
// The HTML parser does not know CSS comments exist - it scans raw text for that
// tag and ends the stylesheet at the first one, so the rest of the CSS rendered
// on the page as visible text and every rule below it died.
{
  const html = read('analyzer.html');
  const opens = (html.match(/<style\b/gi) || []).length;
  const closes = (html.match(/<\/style\s*>/gi) || []).length;
  if (opens !== closes) {
    failures.push('analyzer.html\n    -> ' + opens + ' <style> vs ' + closes + ' closing tags. An unbalanced sheet\n       dumps CSS onto the page as text and kills every rule after the break.');
  }
  const lastClose = html.toLowerCase().lastIndexOf('</style');
  const headEnd = html.toLowerCase().indexOf('</head');
  if (lastClose < 0 || headEnd < 0 || lastClose > headEnd) {
    failures.push('analyzer.html\n    -> the stylesheet does not close before </head>. CSS outside the sheet\n       is served but never parsed - a clean tsc build proves nothing here.');
  }
  const htmlEnd = html.toLowerCase().lastIndexOf('</html');
  const styleStart = html.toLowerCase().indexOf('<style');
  if (htmlEnd >= 0 && styleStart >= 0 && lastClose > 0) {
    const trailing = html.slice(htmlEnd);
    if (/[{};]\s*$/.test(trailing.replace(/<\/html\s*>/i, '').trim())) {
      failures.push('analyzer.html\n    -> CSS-looking text appears AFTER the closing html tag. That is where\n       GLOW-UP 363 shipped 8 dead levels.');
    }
  }
}

// 6 - one storage precision for FP (2026-09-09). Settle stored Fantasy at 1dp
// while Repair from Cache and the archive writer stored the raw scorer value,
// so the two rewrote each other forever (repair moved 104.9 -> 104.857 because
// 0.043 clears its 0.005 tolerance; settle's shadow corrector moved it back
// because it compared with an exact !==). Three separate producers had to be
// found before it stopped. Every FP value entering the archive goes through
// archiveFP(); this checks the three that write one.
{
  const az = read('src/analyzer.ts');
  const bg = read('src/background.ts');
  const need = [
    [az, /const\s+fantasy\s*=\s*archiveFP\(/,      'src/analyzer.ts (archivePerformanceForRosterFighter, fighter FP)'],
    [az, /const\s+oppFantasy\s*=\s*archiveFP\(/,   'src/analyzer.ts (archivePerformanceForRosterFighter, opponent FP)'],
    [az, /\[\['fantasy'\],\s*archiveFP\(/,          'src/analyzer.ts (healArchiveFromCache targets)'],
    [bg, /return\s+archiveFP\(fp\);/,               'src/background.ts (computeFP / computeFP_PP)'],
  ];
  for (const [src, re, where] of need) {
    if (!re.test(src)) {
      failures.push(where + '\n    -> FP written to the archive without archiveFP(). Settle, repair and the\n       archive writer must share ONE precision or they rewrite each other\n       forever and report the churn as real corrections.');
    }
  }
}

// 7 - the Betr auth token must never be persisted or logged (2026-09-10).
// Betr's API began requiring a raw JWT, read from the user's logged-in page. It
// authenticates a FUNDED betting account, so it lives in a local for one fetch
// and nowhere else: not chrome.storage, not a log line, not a cached module
// variable. Only its expiry is ever printed.
{
  const bg = read('src/background.ts');
  const uses = bg.split('\n').filter((l) => /auth\.token/.test(l));
  for (const line of uses) {
    if (/console\.|storage|setLines|JSON\.stringify|localStorage/i.test(line)) {
      failures.push('src/background.ts\n    -> the Betr auth token appears on a line that logs or stores:\n       '
        + line.trim().slice(0, 110)
        + '\n       It is a live credential for a funded account. Header use only.');
    }
  }
  if (!/never written to chrome\.storage/i.test(bg)) {
    failures.push('src/background.ts (readBetrAuthToken)\n    -> the comment stating the token is never persisted has gone.\n'
      + '       That contract is the only thing keeping a credential out of storage; keep it stated.');
  }
}

// The laptop's TypeScript (5.9) has no DOM iterators with lib ["ES2020","DOM"], so
// spreading a NodeList or HTMLCollection fails its build, while TypeScript 6 (cloud
// sessions) allows it (2026-11-13: pass 799 passed in the cloud and failed the
// laptop's build twice). Use Array.from(...). content.ts is @ts-nocheck, so exempt.
for (const f of srcFiles) {
  if (/[\\/]content\.ts$/.test(f)) continue;
  read(f).split('\n').forEach((line, i) => {
    if (isComment(line) || line.includes('guard-ok')) return;
    if (/\[\s*\.\.\.\s*[\w.$?()]*\.(querySelectorAll(<[^>]*>)?\(|getElementsBy\w+\(|scripts\b|children\b|childNodes\b)/.test(line)) {
      failures.push(f + ':' + (i + 1) + '\n    ' + line.trim().slice(0, 140) + "\n    -> spread of a NodeList / HTMLCollection: the laptop's TypeScript 5.9 build fails on it. Use Array.from(...).");
    }
  });
}

if (failures.length) {
  console.error('\nX ' + failures.length + ' invariant violation(s) - each of these was a real bug once.\n');
  failures.forEach((f) => console.error('  ' + f + '\n'));
  console.error('  Add `guard-ok` to the line only if you genuinely mean to override it.\n');
  process.exit(1);
}
console.log('OK invariants (' + srcFiles.length + ' src files checked)');
