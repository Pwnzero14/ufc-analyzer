// GLOW-UP 557e — reading ufc.com's Official Scorecards images.
//
// After each card ufc.com posts one scorecard image per fight: three judges'
// boxes side by side, red corner's round scores down the left edge of each box,
// the round number in the middle, blue corner's scores down the right edge,
// then a TOTAL row. A round point spread (DK's "R1 Point Spread") that went to
// the cards grades on each fighter's judges' score for that round, so this
// reads those cells.
//
// No OCR library and no key: the cells only ever hold 10, 9, 8 or 7, and those
// tell apart by their closed loops. 8 has two, 9 one up top, the 0 of 10 one
// tall one, 7 none. The caller scales the image to SCORECARD_WIDTH first so
// every size below is in the same pixels the reader was built on (ufc.com's
// own 804 px images). Anything that doesn't read cleanly fails closed: the
// round is left out and the leg waits for a tap.
//
// Checks before a judge's card counts: one side of every scored round is 10 and
// the other 7-10, and the TOTAL cells' loops agree with the rounds' sums (a 9
// misread as 8 changes the total's last digit). A round with ink in a
// point-deduction cell is left out.

export const SCORECARD_WIDTH = 804;

export interface JudgeCard {
  /** Index 0 is R1. null: the cell is blank (the round wasn't scored);
   *  NaN: something is there that didn't read. */
  red: Array<number | null>;
  blue: Array<number | null>;
  /** Rounds with ink in either point-deduction cell. */
  deducted: boolean[];
  /** 583: rounds whose own scores didn't read or check out. Only these are
   *  lost when the rest of the card is clean apart from them. */
  bad: boolean[];
  /** Whether the TOTAL cells agree with the rounds' sums; null when nothing
   *  was scored. */
  totalsOk: boolean | null;
  problems: string[];
}

export interface ScorecardRead {
  /** Round rows printed on the card (3 or 5). */
  rounds: number;
  judges: JudgeCard[];
  /** Per round (index 0 = R1): red's summed score minus blue's, when all three
   *  judges scored it and every check passed; null otherwise. */
  margins: Array<number | null>;
  /** 731: the "POINT DEDUCTIONS" box under the first judge's card: true when a
   *  line is written under its label ("R2 Brown 1pt Other"), false when it's
   *  empty, null when the label wasn't found. */
  deductionNote: boolean | null;
  problems: string[];
}

interface Comp { id: number; x0: number; y0: number; x1: number; y1: number; w: number; h: number; n: number; clip?: boolean }

const INK = 140;

function grayOf(px: ArrayLike<number>, w: number, h: number): Float32Array {
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  return g;
}

function components(g: Float32Array, w: number, h: number): { comps: Comp[]; lab: Int32Array } {
  const lab = new Int32Array(w * h).fill(-1);
  const comps: Comp[] = [];
  const stack: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (g[i] >= INK || lab[i] >= 0) continue;
    const id = comps.length;
    let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0;
    stack.push(i); lab[i] = id;
    while (stack.length) {
      const p = stack.pop() as number;
      const x = p % w, y = (p / w) | 0;
      n++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const q = yy * w + xx;
        if (lab[q] < 0 && g[q] < INK) { lab[q] = id; stack.push(q); }
      }
    }
    comps.push({ id, x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, n });
  }
  return { comps, lab };
}

interface Hole { cx: number; cy: number; hh: number }

const UP = 3;

/** The glyph's closed loops, found at 3x with the glyph's own ink/paper split
 *  so a 9's small loop doesn't close up in the image's compression noise.
 *  `thin` (below 1) counts only the darker part of the ink, which opens a
 *  small loop a blurry image has filled in. */
function holesOf(c: Comp, g: Float32Array, lab: Int32Array, w: number, thin: number): Hole[] {
  const pad = 2;
  const gx0 = c.x0 - pad, gy0 = c.y0 - pad, gw = c.w + 2 * pad, gh = c.h + 2 * pad;
  const at = (x: number, y: number): number => {
    const xx = Math.min(Math.max(x, 0), gw - 1), yy = Math.min(Math.max(y, 0), gh - 1);
    const sx = gx0 + xx, sy = gy0 + yy;
    if (c.clip && (sx < c.x0 || sx > c.x1)) return 255;
    // Paper outside the glyph's own pixels and their 1 px rim, so a neighbour
    // (the 1 beside a 0) can't close a loop.
    let mine = false;
    for (let dy = -1; dy <= 1 && !mine; dy++) for (let dx = -1; dx <= 1; dx++) {
      const q = (sy + dy) * w + sx + dx;
      if (q >= 0 && q < lab.length && lab[q] === c.id) { mine = true; break; }
    }
    return mine ? g[sy * w + sx] : 255;
  };
  const W2 = gw * UP, H2 = gh * UP;
  const v = new Float32Array(W2 * H2);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const fx = (x + 0.5) / UP - 0.5, fy = (y + 0.5) / UP - 0.5;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
    v[y * W2 + x] = (1 - ay) * ((1 - ax) * at(x0, y0) + ax * at(x0 + 1, y0)) + ay * ((1 - ax) * at(x0, y0 + 1) + ax * at(x0 + 1, y0 + 1));
  }
  // Otsu over the glyph's crop: the cut between its ink and its paper.
  const hist = new Array<number>(256).fill(0);
  for (let i = 0; i < v.length; i++) hist[Math.min(255, Math.max(0, Math.round(v[i])))]++;
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, cut = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue;
    const wF = v.length - wB; if (!wF) break;
    sB += t * hist[t];
    const mB = sB / wB, mF = (sum - sB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) { best = between; cut = t; }
  }
  const ink = new Uint8Array(W2 * H2);
  for (let i = 0; i < v.length; i++) ink[i] = v[i] <= cut * thin ? 1 : 0;
  const seen = new Uint8Array(W2 * H2);
  const fill = (start: number): number[] => {
    const out: number[] = []; const st = [start]; seen[start] = 1;
    while (st.length) {
      const p = st.pop() as number; out.push(p);
      const x = p % W2, y = (p / W2) | 0;
      const nb = [x > 0 ? p - 1 : -1, x < W2 - 1 ? p + 1 : -1, y > 0 ? p - W2 : -1, y < H2 - 1 ? p + W2 : -1];
      for (const q of nb) if (q >= 0 && !ink[q] && !seen[q]) { seen[q] = 1; st.push(q); }
    }
    return out;
  };
  for (let x = 0; x < W2; x++) { if (!ink[x] && !seen[x]) fill(x); const b = (H2 - 1) * W2 + x; if (!ink[b] && !seen[b]) fill(b); }
  for (let y = 0; y < H2; y++) { const l = y * W2, r = y * W2 + W2 - 1; if (!ink[l] && !seen[l]) fill(l); if (!ink[r] && !seen[r]) fill(r); }
  const holes: Hole[] = [];
  const top = pad * UP, hgt = c.h * UP, left = pad * UP, wid = c.w * UP;
  for (let i = 0; i < ink.length; i++) {
    if (ink[i] || seen[i]) continue;
    const px = fill(i);
    if (px.length < 6) continue;
    let sx = 0, sy = 0, ya = H2, yb = 0;
    for (const p of px) { const x = p % W2, y = (p / W2) | 0; sx += x; sy += y; if (y < ya) ya = y; if (y > yb) yb = y; }
    holes.push({ cx: (sx / px.length - left) / wid, cy: (sy / px.length - top) / hgt, hh: (yb - ya + 1) / hgt });
  }
  return holes.sort((a, b) => a.cy - b.cy);
}

type HoleKind = 'O' | 'U' | 'L';
const holeKind = (h: Hole): HoleKind => (h.hh >= 0.4 && h.cy > 0.3 && h.cy < 0.7 ? 'O' : h.cy < 0.5 ? 'U' : 'L');

/** A 7: a bar across the top and one thin stroke below it. A 9 whose loop has
 *  closed up fails this (its loop's bottom is a full-width row), so it reads as
 *  nothing rather than 7. */
function looksLikeSeven(c: Comp, lab: Int32Array, w: number): boolean {
  const run = (y: number): number => {
    let a = -1, b = -1;
    for (let x = c.x0; x <= c.x1; x++) if (lab[y * w + x] === c.id) { if (a < 0) a = x; b = x; }
    return a < 0 ? 0 : b - a + 1;
  };
  const topRows = Math.max(1, Math.round(c.h * 0.2));
  let top = 0; for (let y = c.y0; y < c.y0 + topRows; y++) top = Math.max(top, run(y));
  if (top < c.w * 0.75) return false;
  for (let y = c.y0 + Math.ceil(c.h * 0.4); y <= c.y1; y++) if (run(y) > c.w * 0.6) return false;
  return true;
}

/** Two digits that touch read as one wide mark; cut it at its thinnest
 *  column. Otherwise the gap they enclose looks like a loop. */
function pieces(c: Comp, lab: Int32Array, w: number): Comp[] {
  if (c.w / c.h <= 0.8) return [c];
  let cut = -1, least = Infinity;
  const mid = c.x0 + Math.floor(c.w / 2);
  for (let x = mid - 1; x <= mid + 1; x++) {
    let n = 0; for (let y = c.y0; y <= c.y1; y++) if (lab[y * w + x] === c.id) n++;
    if (n < least) { least = n; cut = x; }
  }
  const left: Comp = { ...c, x1: cut - 1, w: cut - c.x0, clip: true };
  const right: Comp = { ...c, x0: cut + 1, w: c.x1 - cut, clip: true };
  return [left, right];
}

const loops = (c: Comp, g: Float32Array, lab: Int32Array, w: number, thin: number): string => holesOf(c, g, lab, w, thin).map(holeKind).join('');

/** A score cell: null when blank, the score when it reads, NaN when it doesn't.
 *  The cells only ever hold 10, 9, 8 or 7, so each is told by its loops: 10 is
 *  two marks with the 0's tall loop second, 8 has loops top and bottom, 9 one
 *  on top, 7 none and a 7's shape. A lone bottom loop (a 6, or an 8 whose top
 *  loop filled in) doesn't read. */
function cellScore(cells: Comp[], g: Float32Array, lab: Int32Array, w: number, thin: number): number | null {
  if (!cells.length) return null;
  const marks = cells.sort((a, b) => a.x0 - b.x0).flatMap(c => pieces(c, lab, w));
  if (marks.length === 2) {
    const [one, zero] = marks;
    return !loops(one, g, lab, w, thin) && one.w / one.h < 0.7 && loops(zero, g, lab, w, thin) === 'O' ? 10 : NaN;
  }
  if (marks.length !== 1) return NaN;
  const k = loops(marks[0], g, lab, w, thin);
  if (k === 'UL') return 8;
  if (k === 'U') return 9;
  if (!k && !marks[0].clip && looksLikeSeven(marks[0], lab, w)) return 7;
  return NaN;
}

/** The loops each printed digit should show: 0 → O, 6 → L, 8 → U then L,
 *  9 → U, the rest none. null for a 4, whose loop depends on the font. */
const expectedLoops = (n: number): Array<string | null> =>
  [...String(n)].map(d => (d === '4' ? null : d === '0' ? 'O' : d === '6' ? 'L' : d === '8' ? 'UL' : d === '9' ? 'U' : ''));

/** Whether a TOTAL cell's digits show the loops `n` should. */
function totalMatches(cells: Comp[], n: number, g: Float32Array, lab: Int32Array, w: number, thin: number): boolean {
  const marks = cells.sort((a, b) => a.x0 - b.x0).flatMap(c => pieces(c, lab, w));
  const want = expectedLoops(n);
  return marks.length === want.length && marks.every((m, i) => want[i] == null || loops(m, g, lab, w, thin) === want[i]);
}

const cx = (c: Comp): number => (c.x0 + c.x1) / 2;
const cy = (c: Comp): number => (c.y0 + c.y1) / 2;

const THIN = [0.78, 0.62, 0.5];

interface JudgeRead extends JudgeCard { rounds: number }

function readJudge(j: number, b: Comp, glyphs: Comp[], g: Float32Array, lab: Int32Array, width: number, thin: number): JudgeRead {
  const card: JudgeRead = { rounds: 0, red: [], blue: [], deducted: [], bad: [], totalsOk: null, problems: [] };
  const inBox = glyphs.filter(c => c.x0 > b.x0 && c.x1 < b.x1 && c.y0 > b.y0 && c.y1 < b.y1);
  const rel = (c: Comp): number => (cx(c) - b.x0) / b.w;
  // Round numbers: digit-sized marks down the middle column. The column
  // header, TOTAL and the judge's name are other sizes.
  // 586: a 5-round card's taller box reaches the judge's name, whose letters
  // are the same size, so only the run of labels from the top that keeps one
  // column and one pitch counts.
  const marks = inBox.filter(c => rel(c) > 0.42 && rel(c) < 0.58 && c.h >= 8 && c.h <= 12 && c.w <= 8).sort((a, z) => a.y0 - z.y0);
  const labels: Comp[] = marks.slice(0, 1);
  for (const c of marks.slice(1)) {
    if (Math.abs(cx(c) - cx(labels[0])) > 3) continue;
    const gap = cy(c) - cy(labels[labels.length - 1]);
    const step = labels.length > 1 ? cy(labels[1]) - cy(labels[0]) : gap;
    if (gap > 40 || Math.abs(gap - step) > step * 0.2) break;
    labels.push(c);
  }
  if (labels.length < 1 || labels.length > 5) { card.problems.push(`judge ${j + 1}: ${labels.length} round rows`); return card; }
  const gaps = labels.slice(1).map((l, i) => cy(l) - cy(labels[i]));
  const pitch = gaps.length ? gaps.slice().sort((a, z) => a - z)[gaps.length >> 1] : 25;
  if (gaps.some(gp => Math.abs(gp - pitch) > pitch * 0.2)) { card.problems.push(`judge ${j + 1}: round rows unevenly spaced`); return card; }
  card.rounds = labels.length;
  const rowOf = (y: number): Comp[] => inBox.filter(c => c.h >= 7 && Math.abs(cy(c) - y) <= pitch * 0.35);
  for (const l of labels) {
    const row = rowOf(cy(l)).filter(c => c !== l);
    card.red.push(cellScore(row.filter(c => rel(c) < 0.21), g, lab, width, thin));
    card.blue.push(cellScore(row.filter(c => rel(c) > 0.79), g, lab, width, thin));
    card.deducted.push(row.some(c => (rel(c) > 0.21 && rel(c) < 0.42) || (rel(c) > 0.58 && rel(c) < 0.79)));
    card.bad.push(false);
  }
  // Each scored round: both sides read, one of them 10, the other 7-10.
  let sumR = 0, sumB = 0, scored = 0;
  for (let r = 0; r < labels.length; r++) {
    const a = card.red[r], z = card.blue[r];
    if (a == null && z == null) continue;
    if (a == null || z == null || !Number.isFinite(a) || !Number.isFinite(z)) { card.problems.push(`judge ${j + 1} R${r + 1}: a score didn't read`); card.bad[r] = true; continue; }
    if (Math.max(a, z) !== 10 || Math.min(a, z) < 7) { card.problems.push(`judge ${j + 1} R${r + 1}: ${a}-${z} isn't a round score`); card.bad[r] = true; continue; }
    sumR += a; sumB += z; scored++;
  }
  // A card with a round that didn't read (a hand-corrected point deduction)
  // skips the TOTAL check, which can't add up without that round; its other
  // rounds still count, each on its own 10 and 7-9.
  if (!scored || card.problems.length) return card;
  // TOTAL row, one pitch below the last round. Its last digits move when any
  // round is misread by a point, so its loops have to agree with the sums.
  const total = rowOf(cy(labels[labels.length - 1]) + pitch).filter(c => c.h >= 8);
  const tr = total.filter(c => rel(c) < 0.42), tb = total.filter(c => rel(c) > 0.58);
  if (!tr.length || !tb.length) { card.problems.push(`judge ${j + 1}: totals missing`); return card; }
  card.totalsOk = totalMatches(tr, sumR, g, lab, width, thin) && totalMatches(tb, sumB, g, lab, width, thin);
  if (!card.totalsOk) card.problems.push(`judge ${j + 1}: totals don't match ${sumR}-${sumB}`);
  return card;
}

/** 731: the "POINT DEDUCTIONS" box sits under the first judge's card, left of
 *  the second card ("NOTES" is under that one, RESULT under the third). Its
 *  label is the first line of text there; anything on a line below it is a
 *  deduction written in. */
function deductionNoteOf(boxes: Comp[], comps: Comp[], boxSet: Set<number>, height: number): boolean | null {
  const below = Math.max(...boxes.map(b => b.y1));
  const left = boxes[0].x0 - 4, right = boxes[1].x0 - 4;
  const ink = comps.filter(c => !boxSet.has(c.id) && c.y0 > below + 2 && c.x0 >= left && c.x1 < right && c.h >= 4 && c.h <= 18 && c.w <= 40 && c.n >= 4);
  if (!ink.length) return null;
  const labelTop = Math.min(...ink.map(c => c.y0));
  // The label: the marks on the first line, a word's worth of letters at least.
  const label = ink.filter(c => c.y0 <= labelTop + 4);
  if (label.length < 6) return null;
  const labelBottom = Math.max(...label.map(c => c.y1));
  // A written line starts a little under the label and within the box's depth.
  const lines = ink.filter(c => c.y0 > labelBottom + 3 && c.y0 < labelBottom + Math.max(40, height * 0.08));
  return lines.length >= 2;
}

export function readScorecard(px: ArrayLike<number>, width: number, height: number): ScorecardRead {
  const out: ScorecardRead = { rounds: 0, judges: [], margins: [], deductionNote: null, problems: [] };
  const g = grayOf(px, width, height);
  const { comps, lab } = components(g, width, height);
  const boxes = comps.filter(c => c.w > width * 0.2 && c.h > height * 0.3).sort((a, b) => a.x0 - b.x0);
  if (boxes.length !== 3) { out.problems.push(`found ${boxes.length} judges' boxes, expected 3`); return out; }
  const boxSet = new Set(boxes.map(b => b.id));
  const glyphs = comps.filter(c => !boxSet.has(c.id) && c.h >= 6 && c.h <= 18 && c.w <= 24 && c.n >= 6);
  for (const [j, b] of boxes.entries()) {
    // A blurrier image fills in small loops, so a card that doesn't pass every
    // check is read again counting only darker ink. The first reading that
    // passes them all counts; one that never does keeps its first problems.
    let card = readJudge(j, b, glyphs, g, lab, width, THIN[0]);
    for (const thin of THIN.slice(1)) {
      if (!card.problems.length) break;
      const again = readJudge(j, b, glyphs, g, lab, width, thin);
      if (!again.problems.length) card = again;
    }
    if (card.rounds) {
      if (!out.rounds) out.rounds = card.rounds;
      else if (out.rounds !== card.rounds) card.problems.push(`judge ${j + 1}: ${card.rounds} rounds vs ${out.rounds}`);
    }
    out.judges.push(card);
  }
  for (const c of out.judges) out.problems.push(...c.problems);
  out.deductionNote = deductionNoteOf(boxes, comps, boxSet, height);
  for (let r = 0; r < out.rounds; r++) {
    let m = 0, ok = out.judges.length === 3;
    for (const c of out.judges) {
      const a = c.red[r], z = c.blue[r];
      // 583: only a problem in this round, or one with the whole card (rows,
      // totals, round count), costs this round.
      const whole = c.problems.some(p => !/^judge \d+ R\d+:/.test(p));
      if (whole || c.bad[r] || c.deducted[r] || a == null || z == null || !Number.isFinite(a) || !Number.isFinite(z)) { ok = false; break; }
      m += a - z;
    }
    out.margins.push(ok ? m : null);
  }
  return out;
}
