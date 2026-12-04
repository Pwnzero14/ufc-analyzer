// Read-only phone presentation. Outcomes always come from the ledger grader.
// GLOW-UP 1083: one slip, one card. The phone used to draw this hero card AND
// the old slip row under it, so every leg was listed twice. The card is now the
// whole slip: header (book, legs, state), a segment per leg, then one row per
// leg. The old row's money and action buttons are pulled into the card by CSS
// (this element is display:contents there); its leg list is hidden on phones.
export interface CageLeg {
  fighter: string; stat: string; label: string; pick: string; dir: string;
  line: number | null; actual: number | null; numerical: boolean;
  outcome: 'hit' | 'miss' | 'pending' | 'void';
  /** Readable side ("OVER", "YES", "MOST") and market ("SS", "Decision"). */
  side?: string; market?: string;
  /** Hand-grade button HTML from the ledger, when this leg takes a tap. */
  grade?: string;
  /** How many of this card's slips carry the same leg. */
  shared?: number;
  /** Extra ledger controls for the leg (the round-spread judges button). */
  tools?: string;
  /** The model's projection on the live card, as printed, with its tooltip (GLOW-UP 1090). */
  proj?: { shown: string; tip: string };
}
const books: Record<string, [string, string, string]> = {
  pick6: ['Pick6', '#ff9a55', 'pick6'], underdog: ['Underdog', '#ffe348', 'underdog'],
  prizepicks: ['PrizePicks', '#b989ff', 'prizepicks'], betr: ['Betr Picks', '#c292ff', 'betr-picks'],
  betr_sportsbook: ['Betr Sportsbook', '#c292ff', 'betr-sportsbook'],
  draftkings_sportsbook: ['DraftKings', '#95e154', 'dk'], draftkings: ['DraftKings', '#95e154', 'dk'],
  fanatics: ['Fanatics', '#ff715f', 'fanatics'], kalshi: ['Kalshi', '#38dda2', 'kalshi'],
  thescore: ['theScore Bet', '#76aaff', 'thescore'], betmgm: ['BetMGM', '#e8c16e', 'betmgm'],
  fanduel: ['FanDuel', '#4fa3ff', ''],
};
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]!));
const fmt = (n: number) => String(Math.round(n * 10) / 10);
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '±') + fmt(Math.abs(n));
const names = { hit:'Hit', miss:'Miss', pending:'Pending', void:'Void' };
const marks = { hit:'✓', miss:'✗', pending:'', void:'⊘' };

export function cagesideSlip(book: string, label: string, legs: CageLeg[], voided: boolean, bookStatus?: string, awaitingBook = false): string {
  if (!legs.length) return '';
  const [title, ink, mark] = Object.prototype.hasOwnProperty.call(books, book) ? books[book]! : [label || book || 'Slip', '#b6d4e5', ''];
  const totals = { hit:0, miss:0, pending:0, void:0 };
  legs.forEach(l => { totals[l.outcome]++; });
  const n = legs.length, live = n - totals.void, graded = live - totals.pending;
  // The slip's state, in the words a bettor uses: one miss busts it.
  // The ledger's settlement wins: a slip it still holds for the book (a
  // canceled leg, no return entered) never reads as cashed here.
  const state = voided || !live ? 'void' : awaitingBook ? 'book' : totals.miss ? (totals.miss === 1 && !totals.pending ? 'near' : 'miss') : !totals.pending ? 'hit' : graded ? 'live' : 'pending';
  const stateText = voided || !live ? 'Void' : awaitingBook ? 'Awaiting book'
    : totals.miss ? (totals.miss === 1 && !totals.pending ? '1 away' : 'Bust')
    : !totals.pending ? 'Cashed' : graded ? `Live ${totals.hit}/${live}` : 'Pending';
  const sub = awaitingBook ? `${totals.hit} of ${live} landed, a leg was canceled` : bookStatus || (state === 'pending' ? 'not started' : state === 'live' ? `${totals.pending} to go` : state === 'hit' ? 'every leg landed' : state === 'miss' || state === 'near' ? `${totals.hit} of ${live} landed` : 'voided');
  const logo = mark
    ? '<img alt="" class="cs-logo' + (mark.startsWith('betr-') ? ' cs-wide' : '') + '" src="/book-marks/' + mark + (mark.startsWith('betr-') ? '.svg' : '.jpg') + '">'
    : '<span class="cs-logo cs-mono" aria-hidden="true">' + esc(title.slice(0, 2).toUpperCase()) + '</span>';
  const segs = legs.map((l, i) => '<i data-state="' + l.outcome + '" title="Leg ' + (i + 1) + ': ' + names[l.outcome] + '"></i>').join('');
  const rows = legs.map(l => {
    const numericLine = l.numerical && l.line !== null && Number.isFinite(l.line);
    const settled = l.outcome === 'hit' || l.outcome === 'miss';
    const val = numericLine && settled && l.actual !== null && Number.isFinite(l.actual) ? l.actual : null;
    const margin = val !== null ? (val - l.line!) * (l.dir === 'UNDER' ? -1 : 1) : null;
    const side = (l.side || (numericLine ? l.dir : l.pick) || '').toUpperCase();
    const up = side === 'OVER' || side === 'YES' || side === 'MOST';
    const market = l.market || l.label || l.stat;
    // A settled count shows where it finished against the line: the bar runs
    // to the final, the white tick is the line, so a near miss reads as one.
    const meter = val !== null ? (() => {
      const hi = Math.max(l.line!, val, 1) * 1.15;
      const x = (v: number) => Math.min(100, Math.max(0, v / hi * 100));
      return '<span class="cs-meter" aria-hidden="true"><i style="width:' + x(val) + '%"></i><b style="left:' + x(l.line!) + '%"></b></span>';
    })() : '';
    const res = val !== null
      ? '<span class="cs-final"><b>' + fmt(val) + '</b><small>' + signed(margin!) + '</small></span>'
      : '<span class="cs-final cs-word">' + names[l.outcome] + '</span>';
    return '<div class="cs-row" data-state="' + l.outcome + '">'
      + '<span class="cs-mark">' + (l.grade || '<i data-state="' + l.outcome + '">' + marks[l.outcome] + '</i>') + '</span>'
      + '<span class="cs-who"><strong>' + esc(l.fighter) + '</strong>'
      + '<small><em class="cs-dir' + (up ? ' up' : ' dn') + '">' + (up ? '▲' : '▼') + ' ' + esc(side) + '</em>'
      + (numericLine ? '<b class="cs-ln">' + fmt(l.line!) + '</b>' : '')
      + '<em class="cs-mkt">' + esc(market) + '</em>'
      + (l.proj ? '<em class="cs-proj" title="' + esc(l.proj.tip) + '">proj <b>' + esc(l.proj.shown) + '</b></em>' : '')
      + ((l.shared || 1) > 1 ? '<em class="cs-shared" title="This leg is in ' + l.shared + ' of your slips on this card; they win or lose together.">×' + l.shared + '</em>' : '')
      + '</small></span>'
      + res + (l.tools ? '<span class="cs-tools">' + l.tools + '</span>' : '') + meter + '</div>';
  }).join('');
  return '<cageside-slip style="--cs-ink:' + ink + '" data-state="' + state + '">'
    + '<div class="cs-head">' + logo
    + '<span class="cs-id"><strong>' + esc(title) + '</strong><small>' + n + (n === 1 ? ' leg' : ' legs') + ' · ' + esc(sub) + '</small></span>'
    + '<span class="cs-state" data-state="' + state + '">' + esc(stateText) + '</span></div>'
    + '<div class="cs-prog" role="img" aria-label="' + totals.hit + ' hit, ' + totals.miss + ' missed, ' + totals.pending + ' pending of ' + n + ' legs">' + segs + '</div>'
    + '<div class="cs-legs">' + rows + '</div>'
    + '</cageside-slip>';
}
// The card no longer has jump or chart-mode buttons; kept so the listener in
// analyzer.ts stays harmless.
export function handleCagesideClick(_e: MouseEvent): void { /* nothing to do */ }
/** A book's ink, the colour its slips and ticket rows are edged in (GLOW-UP 1089). */
export function bookInk(book: string): string {
  const k = String(book || '').toLowerCase();
  return Object.prototype.hasOwnProperty.call(books, k) ? books[k]![1] : '#6fe7ff';
}
