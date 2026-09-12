> **DONE 2026-09-11 — L6 shipped in the same session (b7f3142 → f7177b9). Kept for the trap notes; nothing below is open.** The one trap this plan did NOT predict: the `≤1180px` media variant of `.plp-leg` / `.plc-bet` carried the old widths and was the live rule with DevTools docked — always list every `@media` variant of a grid before moving one.

# RESUME — GLOW-UP 374 L6: the model's projection on every leg

**Last session:** 2026-09-11 (Friday, Noche UFC props day). Branch `feature/sleek-theme-v1`
@ `28fe3b3`, `master` @ `4ba8486` — merged, trees identical, both pushed. Working tree clean.
Build clean, guards green.

**State:** GLOW-UP 374 L1–L5 shipped and verified on the user's board (P(cash) per slip +
expected-cash band, EXPOSURE rail by fighter, hover cross-highlight, ALIVE/DEAD/CASHED live
states, book split). **L6 was deliberately not started** because it is a grid-track change,
and those get staged one step at a time with a screenshot between each (365 established this;
366 broke the board by skipping it).

---

## Before L6 — two things happen first on Saturday/Sunday, and they outrank it

1. **Saturday 09-12 during the card:** after two or three fights settle, `ARCHIVE → Parlays`,
   screenshot the NOCHE header row + first few slips. That is L4's **first live render** —
   `✗ DEAD · 1/4`, `○ ALIVE · needs 2`, and the head tally `n cashed · n dead · n alive` have
   never been seen on screen. If anything looks wrong there, fix it before touching L6.
2. **Sunday after settle:** first settled card for stake / payout / returned / VOID. Hand-check
   the money strip against what the books paid. Then Repair once after the next Auto-Fetch,
   expect 0.

---

## What L6 is

On each leg, the model's own projected number for that stat beside the line the user holds —
`▲ 91.5 FP` with a recessed `m 96` — so the placed ledger answers "did the model agree with
this when I placed it" and the parlay ledger shows which legs are model-backed vs taken
against it. Neutral colour, no direction glyph: a chip carrying two signals must not let them
contradict (305 rule). The user's line vs the projection is the reading; colour would decide it
for them.

**The number:** `StatPrediction.line` from `PropPrediction` (`src/types/index.ts:375`,
`:392`). Only **ss / td / fantasy / ss_r1** carry one. FT, CTRL and KD have **no model
projection** — those legs get nothing, not a placeholder. Expect roughly half the legs on a
typical card to carry it.

---

## The two traps, already found — do not rediscover them

### 1. `_cachedPredictions` is hydrated AFTER the ledgers are built

`src/analyzer.ts` — `renderArchivePanel` (starts ~16700):
- the parlay-ledger IIFE that builds the HTML runs at **~17600**
- `_cachedPredictions = await PropLinePredictorService.getPredictions();` is at **~19380**

Same function, later line. The ledger would read the PREVIOUS render's predictions — `null`
on first open, stale after an Auto-Fetch. This is the `project_view_scoped_cache_hydration`
bug, and it would ship silently (tsc cannot see it, and the second render "works").

**Stage 0, before any UI:** hoist a hydration to just above the ledger data construction
(there is an existing `storageGet` Promise.all at ~16486 that loads every store the panel
needs — that is the right neighbourhood). Leave the later block in place; it also does
`_marketFpShift` and the event auto-correct. A second read of storage is cheap. **Verify by
opening the Data view cold after an extension reload** and confirming the projection renders
on the FIRST paint, not the second.

Resolving a fighter to a prediction: `_cachedPredictions` is `PredictionEvent[]`; pick the
event for the current card (match by fighters the way the auto-correct at ~19388 does, not by
name string — the same card has lived under two event names), then match the leg's fighter
with `areSameFighter` (analyzer.ts:12224), never exact-string.

### 2. Every row is a fixed grid at its child limit — a new child overflows (bug 347)

| element | tracks (analyzer.html) | children now |
|---|---|---|
| `.plp-leg` (parlay) | `14px minmax(0,300px) 154px 28px` @ ~34139 | dot · name · `.plc-bet` · shared tag = **4/4** |
| `.plc-bet` (shared!) | `46px 52px 44px` @ ~34140 (parlay) / `44px 52px auto` @ ~34036 | dir · line · stat = **3/3** |
| `.plg-leg` (placed) | 9 tracks @ ~34097: fighter 130–170 · BET 150 · opp · book 92 · N 46 · entry→close 112 · actual 78 · result 66 · margin | **9/9** |

`.plc-bet` has been ONE class for both ledgers since 365 Stage 3 ("a bet cannot render
differently in each"). Widening it is a change to both ledgers at once.

**The recommended seat, which needs NO track change:** the projection is a fact about the
bet, so it belongs inside `.plc-bet` — but as text appended to the existing `.bps-line` /
`.bps-stat` cell, NOT as a fourth sub-item. Concretely, render the stat cell as
`<i class="bps-stat st-fp">FP<small class="bps-proj">m 96</small></i>` and let the 44px stat
track become `auto` on the parlay side only if measured ink demands it. **Measure the ink
first** (the 365 Stage 2 lesson: "my theory was wrong before I measured"), across all rows,
before touching any track. If the stat cell cannot hold it, the fallback is the placed
ledger's `.plc-clv` cell (`ENTRY → CLOSE`, 112px, analyzer.ts:17487) which is prose already
and can take a third figure — but that seats it on the placed ledger only.

Whatever the seat: **one stage per commit, screenshot between**, and verify child counts by
probe (`snippets/2026-09-09_glowup366_verify.js` has the pattern: `.plp-leg` children within
tracks, zero wrapped rows).

---

## Rules that held across L1–L5 and must hold here

- Scope every CSS rule to `.best-picks-section[data-section-id="parlay-ledger"]` (and
  `placed-ledger`). `.plc-bet`, `.bps-line`, `.bps-stat` all live on the fighter board too.
- No new colour meaning. The projection is neutral ink (`--text3` / `rgba(var(--lg-ink),…)`).
- **Never `[title*=…]`** — 372's prose selector painted L1's chip amber. Never
  `:first-of-type` on a mixed-tag row — it counts tag, not position (L2's edge shipped dead).
- No `backdrop-filter`, no `transform: scale()`, no `::before` on `.plg-leg` / `.plp-leg`.
- Helpers as `function` declarations (hoisted), or check every const's line number against
  its first reader. Three TDZs in one day on 09-09.
- `npx tsc --noEmit` before trusting `npm run build` — build EMITS on type errors (L3 caught
  this: `for…of` over a NodeList and generic `closest<T>` are rejected under this lib config;
  use `.forEach` and casts).
- Verification asks to the user are **numbered steps** with visible labels and landmarks
  (`feedback_organized_steps` — said four times, standing requirement).

---

## Probe skeleton for the verify step

```js
(() => {
  const ev = document.querySelector('[data-section-id="parlay-ledger"] .plg-event[data-evkey^="noche"]');
  if (!ev) { console.log('open Archive → Parlays first'); return; }
  const legs = [...ev.querySelectorAll('.plp-leg')];
  const over = legs.filter(l => l.children.length > 4).length;          // bug 347 check
  const proj = [...ev.querySelectorAll('.bps-proj')].map(p => p.textContent);
  const stats = [...ev.querySelectorAll('.plp-leg .bps-stat')].map(s => s.textContent.replace(/m .*/, '').trim());
  console.log(JSON.stringify({ legs: legs.length, overflowingRows: over, projections: proj.length,
    projOnFtCtrlKd: legs.filter(l => /FT|CTRL|KD/.test(l.querySelector('.bps-stat')?.textContent||'') && l.querySelector('.bps-proj')).length,
    sample: proj.slice(0, 5) }, null, 1));
})();
```
Expected: `overflowingRows` 0, `projOnFtCtrlKd` 0, `projections` ≈ half of `legs`.

---

## After L6 — nothing else is queued from the 09-11 list

The five suggestions were L1–L5 + this one. Next candidates once L6 lands: the variance band
is now live, so after two or three settled cards compare `≈N CASH` against actual cashes per
card — that comparison is the whole reason L1 exists.
