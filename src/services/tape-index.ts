// ── GLOW-UP 630 · TAPE INDEX ────────────────────────────────────────────────
// fightingstats.com/tape-index lists every career bout of every fighter on the
// upcoming card: the UFCStats per-round numbers for each UFC bout, two derived
// standing numbers, and a film link (Fight Pass or YouTube) where one exists.
// There is no API: the page is server-rendered, and the table data rides in the
// page's React Server Components payload (`self.__next_f.push([1,"…"])` chunks)
// as one `{"bouts":[…]}` object. The laptop's background fetches the page (one
// request every few hours), pulls that object out, keeps a trimmed copy under
// TAPE_KEY (which the phone gets with its snapshot), and the analyzer shows it.
//
// Their derived numbers, as the page defines them:
//   stand time   = fight time − (fighter control + opponent control)
//   stand SS/min = (sig strikes landed − ground sig strikes landed) ÷ stand minutes
//   round diff   = fighter sig strikes landed − opponent's, per round
// Display only for now: nothing here moves a lean.

export const TAPE_KEY = 'tape_index_v1';
export const TAPE_URL = 'https://fightingstats.com/tape-index';
/** The page changes when a card's tape pack lands and as stats update. */
export const TAPE_REFRESH_MS = 3 * 3_600_000;

/** [the fighter, the opponent against him] */
export type TapePair = [number, number];
export interface TapeStats {
  /** Fight time in seconds. */
  sec: number;
  kd: TapePair; sigL: TapePair; sigA: TapePair; totL: TapePair; totA: TapePair;
  tdL: TapePair; tdA: TapePair; sub: TapePair; rev: TapePair;
  /** Control seconds. */
  ctrl: TapePair;
  /** Ground significant strikes landed / attempted. */
  gndL: TapePair; gndA: TapePair;
  standSec: number | null;
  standRate: [number | null, number | null];
  /** Sig strikes landed minus the opponent's, R1..R5 (null: the round wasn't fought). */
  diff: Array<number | null>;
}
export interface TapeRow {
  opp: string; event: string; date: string;
  result: string; method: string; round: number | null;
  film: string | null;
  /** UFCStats numbers; null for bouts UFCStats doesn't track (regional, DWCS, RTU, TUF). */
  st: TapeStats | null;
}
export interface TapeFighter { name: string; slug: string; rows: TapeRow[] }
export interface TapeBout { f1: string; f2: string; weightClass?: string }
export interface TapeCard { v: 1; source: string; fetchedAt: number; title?: string; /** The page's date · venue line under the title. */ sub?: string; bouts: TapeBout[]; fighters: TapeFighter[] }

/** The page's RSC payload, its chunks joined back into one string. */
export function tapeRscText(html: string): string {
  const out: string[] = [];
  const re = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    try { out.push(JSON.parse(`"${m[1]}"`) as string); } catch { /* a chunk we can't read */ }
  }
  return out.join('');
}

/** The JSON value (array or object) that starts at `start`, by bracket matching outside strings. */
export function tapeJsonAt(text: string, start: number): string | null {
  let depth = 0, inStr = false, esc = false;
  for (let k = start; k < text.length; k++) {
    const c = text[k];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '[' || c === '{') depth++;
    else if (c === ']' || c === '}') { depth--; if (depth === 0) return text.slice(start, k + 1); }
  }
  return null;
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string => (typeof v === 'string' && v !== '$undefined' ? v : '');
function pair(v: unknown): TapePair {
  const o = (v && typeof v === 'object' ? v : {}) as { off?: unknown; def?: unknown };
  return [num(o.off), num(o.def)];
}

function trimStats(raw: unknown): TapeStats | null {
  const s = raw as { status?: string; fightSeconds?: unknown; totals?: Record<string, unknown>; standingSeconds?: unknown; standingSigPerMin?: { off?: unknown; def?: unknown }; roundDiff?: unknown[] } | null;
  if (!s || s.status !== 'full' || !s.totals) return null;
  const t = s.totals;
  return {
    sec: num(s.fightSeconds),
    kd: pair(t['kd']), sigL: pair(t['sigL']), sigA: pair(t['sigA']), totL: pair(t['totL']), totA: pair(t['totA']),
    tdL: pair(t['tdL']), tdA: pair(t['tdA']), sub: pair(t['sub']), rev: pair(t['rev']),
    ctrl: pair(t['ctrl']), gndL: pair(t['gndL']), gndA: pair(t['gndA']),
    standSec: numOrNull(s.standingSeconds),
    standRate: [numOrNull(s.standingSigPerMin?.off), numOrNull(s.standingSigPerMin?.def)],
    diff: Array.isArray(s.roundDiff) ? s.roundDiff.slice(0, 5).map(numOrNull) : [],
  };
}

/** The card's tape from the page's HTML, or null when the bouts object isn't there. */
export function parseTapeIndex(html: string, now = Date.now(), source = TAPE_URL): TapeCard | null {
  const text = tapeRscText(html);
  const at = text.indexOf('{"bouts":[');
  if (at < 0) return null;
  const json = tapeJsonAt(text, at + '{"bouts":'.length);
  if (!json) return null;
  let bouts: unknown;
  try { bouts = JSON.parse(json); } catch { return null; }
  if (!Array.isArray(bouts)) return null;
  const card: TapeCard = { v: 1, source, fetchedAt: now, bouts: [], fighters: [] };
  const h = /<h2[^>]*>([^<]{4,120})<\/h2>/.exec(html);
  if (h) card.title = h[1].replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").trim();
  if (h) {
    // The "Saturday, October 31, 2026 · Meta APEX, Las Vegas" line just under the title.
    const after = html.slice(h.index + h[0].length, h.index + h[0].length + 4000).replace(/<!--.*?-->/g, '').replace(/<\/(?:p|div|h\d|li|section|header)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&middot;|&#183;/g, '·');
    const d = /(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,[^\n]{6,140}/.exec(after);
    if (d) card.sub = d[0].replace(/\s+/g, ' ').trim();
  }
  for (const b of bouts as Array<{ weightClass?: unknown; fighters?: unknown[] }>) {
    const fs = (Array.isArray(b?.fighters) ? b.fighters : []) as Array<{ fighterName?: unknown; fighterSlug?: unknown; rows?: unknown[] }>;
    const named = fs.map(f => str(f?.fighterName)).filter(Boolean);
    if (named.length === 2) card.bouts.push({ f1: named[0], f2: named[1], weightClass: str(b.weightClass) || undefined });
    for (const f of fs) {
      const name = str(f?.fighterName);
      if (!name) continue;
      const rows: TapeRow[] = (Array.isArray(f.rows) ? f.rows : []).map((r) => {
        const x = r as Record<string, unknown>;
        const film = str(x['filmUrl']);
        return {
          opp: str(x['opponentName']), event: str(x['eventName']), date: str(x['eventDateLabel']),
          result: str(x['result']), method: str(x['method']), round: numOrNull(x['round']),
          film: /^https:\/\//.test(film) ? film : null,
          st: trimStats(x['stats']),
        };
      });
      card.fighters.push({ name, slug: str(f.fighterSlug), rows });
    }
  }
  return card.fighters.length ? card : null;
}

export function isTapeCard(v: unknown): v is TapeCard {
  const c = v as TapeCard | null;
  return !!c && c.v === 1 && Array.isArray(c.fighters) && Array.isArray(c.bouts) && Number.isFinite(c.fetchedAt);
}

/**
 * A fighter's tape. `same` is the app's name matcher. The page can spell a name
 * differently (Zachary / Zach, Joseph / Joe), so when the name doesn't match,
 * his opponent's does and the bout gives the other corner.
 */
export function tapeFighterFor(card: TapeCard | null | undefined, name: string, opponent: string | null | undefined, same: (a: string, b: string) => boolean): TapeFighter | null {
  if (!card) return null;
  const hit = card.fighters.find(f => same(f.name, name));
  if (hit) return hit;
  if (!opponent) return null;
  const bout = card.bouts.find(b => same(b.f1, opponent) || same(b.f2, opponent));
  if (!bout) return null;
  const other = same(bout.f1, opponent) ? bout.f2 : bout.f1;
  return card.fighters.find(f => f.name === other) || null;
}

export interface TapeSummary {
  /** UFC bouts with full stats behind the numbers (the most recent `n`). */
  bouts: number;
  mins: number;
  /** Share of fight time standing (not controlled by either fighter). */
  standShare: number | null;
  /** Sig strikes per standing minute: his, and the opponents' against him. */
  standRate: [number | null, number | null];
  /** Per 15 minutes of fight time: takedowns landed, control minutes, sub attempts — his and against him. */
  td15: [number, number]; ctrl15: [number, number]; sub15: [number, number];
  tdAcc: number | null;
  kd: [number, number];
  /** Average R1 sig-strike margin. */
  r1Diff: number | null;
  /** Bouts in his whole list with film. */
  films: number;
  rows: number;
}

/** His last `n` UFC bouts with full stats, summed (rates are time-weighted, not averaged per fight). */
export function tapeSummary(f: TapeFighter | null | undefined, n = 5): TapeSummary | null {
  if (!f) return null;
  const used = f.rows.filter(r => r.st && r.st.sec > 0).slice(0, n);
  const films = f.rows.filter(r => r.film).length;
  if (!used.length) return { bouts: 0, mins: 0, standShare: null, standRate: [null, null], td15: [0, 0], ctrl15: [0, 0], sub15: [0, 0], tdAcc: null, kd: [0, 0], r1Diff: null, films, rows: f.rows.length };
  let sec = 0, stand = 0, standFor = 0, standAg = 0, tdF = 0, tdA = 0, tdAtt = 0, ctF = 0, ctA = 0, sbF = 0, sbA = 0, kdF = 0, kdA = 0;
  const r1: number[] = [];
  for (const r of used) {
    const s = r.st!;
    sec += s.sec;
    const st = s.standSec ?? Math.max(0, s.sec - s.ctrl[0] - s.ctrl[1]);
    stand += st;
    standFor += Math.max(0, s.sigL[0] - s.gndL[0]);
    standAg += Math.max(0, s.sigL[1] - s.gndL[1]);
    tdF += s.tdL[0]; tdA += s.tdL[1]; tdAtt += s.tdA[0];
    ctF += s.ctrl[0]; ctA += s.ctrl[1];
    sbF += s.sub[0]; sbA += s.sub[1];
    kdF += s.kd[0]; kdA += s.kd[1];
    if (s.diff[0] != null) r1.push(s.diff[0]);
  }
  const per15 = (v: number): number => (sec > 0 ? (v / sec) * 900 : 0);
  return {
    bouts: used.length,
    mins: sec / 60,
    standShare: sec > 0 ? stand / sec : null,
    standRate: stand > 0 ? [(standFor / stand) * 60, (standAg / stand) * 60] : [null, null],
    td15: [per15(tdF), per15(tdA)],
    ctrl15: [per15(ctF) / 60, per15(ctA) / 60],
    sub15: [per15(sbF), per15(sbA)],
    tdAcc: tdAtt > 0 ? tdF / tdAtt : null,
    kd: [kdF, kdA],
    r1Diff: r1.length ? r1.reduce((a, b) => a + b, 0) / r1.length : null,
    films,
    rows: f.rows.length,
  };
}

export interface TapeMatchup {
  /** Expected share of the fight on the feet, from both men's control for and against. */
  standShare: number | null;
  /** Each man's expected sig strikes per 5-minute round while standing (his rate and the other's rate against). */
  perRound: [number | null, number | null];
}
/**
 * A rough read of the fight on tape: the standing share is one minus each man's
 * expected control share (the mean of his control rate and the other's control
 * conceded); each man's standing pace is the mean of his standing rate and the
 * rate the other concedes. Display only.
 */
export function tapeMatchup(a: TapeSummary | null, b: TapeSummary | null): TapeMatchup | null {
  if (!a || !b || !a.bouts || !b.bouts) return null;
  const ctrlShare = (x: number): number => x / 15; // minutes of control per 15 → share of fight time
  const aTop = (ctrlShare(a.ctrl15[0]) + ctrlShare(b.ctrl15[1])) / 2;
  const bTop = (ctrlShare(b.ctrl15[0]) + ctrlShare(a.ctrl15[1])) / 2;
  const standShare = Math.max(0, Math.min(1, 1 - aTop - bTop));
  const pace = (mine: number | null, theirsAgainst: number | null): number | null =>
    mine == null || theirsAgainst == null ? null : ((mine + theirsAgainst) / 2) * 5 * standShare;
  return { standShare, perRound: [pace(a.standRate[0], b.standRate[1]), pace(b.standRate[0], a.standRate[1])] };
}

// ── 635 · TAPE CHALLENGERS ──────────────────────────────────────────────────
// The rates two challengers read from a fighter's last ten UFC bouts on tape.
// Backtested on UFCStats fights as of each card (SS 429 lines, TD 306, since 2021).
export interface TapeLeanRead {
  bouts: number;
  /** Sig strikes per fight minute, his and against him. */
  ss: [number, number];
  /** Sig strikes per standing minute (sig minus ground), his and against him. */
  stand: [number, number];
  /** Share of fight time each man was in control: his, against him. */
  ctrl: [number, number];
  /** His ground sig strikes per minute of his own control (0.5 with under 2 min of control, at most 4). */
  gndPerCtrl: number;
  /** Takedowns per fight minute, his and against him. */
  td: [number, number];
  /** Opponents in those bouts, newest first. */
  opps: string[];
}
export function tapeLeanRead(f: TapeFighter | null | undefined, n = 10): TapeLeanRead | null {
  const used = (f?.rows || []).filter(r => r.st && r.st.sec > 0).slice(0, n);
  let sec = 0, stand = 0, ssF = 0, ssA = 0, stF = 0, stA = 0, cF = 0, cA = 0, gF = 0, tdF = 0, tdA = 0;
  for (const r of used) {
    const s = r.st!;
    sec += s.sec;
    stand += Math.max(0, s.sec - s.ctrl[0] - s.ctrl[1]);
    ssF += s.sigL[0]; ssA += s.sigL[1];
    stF += Math.max(0, s.sigL[0] - s.gndL[0]); stA += Math.max(0, s.sigL[1] - s.gndL[1]);
    cF += s.ctrl[0]; cA += s.ctrl[1]; gF += s.gndL[0];
    tdF += s.tdL[0]; tdA += s.tdL[1];
  }
  if (used.length < 2 || sec < 600 || stand <= 0) return null;
  const pm = (v: number): number => v / sec * 60;
  return {
    bouts: used.length,
    ss: [pm(ssF), pm(ssA)],
    stand: [stF / stand * 60, stA / stand * 60],
    ctrl: [cF / sec, cA / sec],
    gndPerCtrl: cF >= 120 ? Math.min(4, gF / (cF / 60)) : 0.5,
    td: [pm(tdF), pm(tdA)],
    opps: used.map(r => r.opp),
  };
}
/**
 * His SS from the tape's standing model over his plain pace, the same fight length
 * on both sides so it cancels. Plain: 65% his SS per minute, 35% what the other man
 * takes. Standing: the expected standing share (one minus each man's expected
 * control, the mean of his control and the other's conceded) times the same blend
 * of standing rates, plus his ground strikes in the control he is expected to get.
 */
export function tapeStandRatio(a: TapeLeanRead | null, b: TapeLeanRead | null): number | null {
  if (!a || !b) return null;
  const aTop = (a.ctrl[0] + b.ctrl[1]) / 2;
  const bTop = (b.ctrl[0] + a.ctrl[1]) / 2;
  const share = Math.max(0.05, 1 - aTop - bTop);
  const plain = 0.65 * a.ss[0] + 0.35 * b.ss[1];
  if (!(plain > 0)) return null;
  return (share * (0.65 * a.stand[0] + 0.35 * b.stand[1]) + aTop * a.gndPerCtrl) / plain;
}
