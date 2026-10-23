// ── 561 · FAN INTEL ─────────────────────────────────────────────────────────
// The study loop's read of each fighter, shown where the leans are researched:
// tendency tags from the playbook's fighter encyclopedia (built from UFCStats
// fights and checked on fights they weren't built from) and Claude's dated arc
// read (improving / peaking / plateauing / declining). Display only: no lean
// reads this. The data file is regenerated each week by dev/build-fan-intel.mjs.
import { FAN_INTEL, FAN_INTEL_UPDATED } from './fan-intel-data.js';

export interface FanIntel {
  name: string;
  tags: string[];
  /** % of UFC fights that went the distance. */
  dist: number | null;
  fights: number | null;
  arc?: 'improving' | 'peaking' | 'plateauing' | 'declining';
  note?: string;
  date?: string;
}

export function fanIntelKey(n: string | null | undefined): string {
  return String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
}

let byLast: Map<string, FanIntel[]> | null = null;
/** Exact name first, then the one fighter sharing the last name and first initial
 *  (books spell first names differently: "Cam"/"Cameron", "Ramazan"/"Ramazonbek"). */
export function fanIntelFor(...names: Array<string | null | undefined>): FanIntel | null {
  for (const n of names) { const hit = FAN_INTEL[fanIntelKey(n)]; if (hit) return hit; }
  if (!byLast) {
    byLast = new Map();
    for (const [k, v] of Object.entries(FAN_INTEL)) {
      const last = k.split(' ').pop() || '';
      byLast.set(last, [...(byLast.get(last) || []), v]);
    }
  }
  for (const n of names) {
    const k = fanIntelKey(n); if (!k) continue;
    const parts = k.split(' ');
    const cands = (byLast.get(parts[parts.length - 1]) || []).filter(v => fanIntelKey(v.name)[0] === k[0]);
    if (cands.length === 1) return cands[0];
  }
  return null;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Tags worth a chip, in the order they show, with what each meant when checked.
const TAG_CHIPS: Array<{ tag: string | RegExp; label: string; tip: string }> = [
  { tag: 'wrestler', label: 'WRESTLER', tip: '3+ takedowns per 15 min. On posted lines since March, wrestlers went over SS 55% and FP 53% (vs 40% and 38% for everyone); TD overs against another wrestler hit 18%.' },
  { tag: 'KO power', label: 'KO POWER', tip: '3+ KO wins, finishing at least half of their wins. KO props on these fighters cashed 16 of 33.' },
  { tag: 'submission threat', label: 'SUB THREAT', tip: '3+ submission wins. SUB props in general cashed only 4 of 95, so treat this as finish risk, not a prop.' },
  { tag: 'chin concerns', label: 'CHIN?', tip: '2+ KO losses. KO\'d 26-29% vs 19% for everyone, but only 10-11% against opponents who finish under 35% of their wins: the chin matters only when this opponent can finish.' },
  { tag: 'goes the distance', label: 'GOES LONG', tip: '65%+ of UFC fights went the distance. When both fighters carry this, 67% of fights went the distance (vs 46%).' },
  { tag: 'fights end early', label: 'ENDS EARLY', tip: '30% or fewer UFC fights went the distance. Fights with one of these went the distance 36%.' },
  { tag: /^5R tested/, label: '5R', tip: 'Has 2+ five-round fights that got past round 3; the count shows how many went the full 25.' },
  { tag: 'never finished', label: 'NEVER FINISHED', tip: '2+ UFC losses and none of them finishes. These fighters were finished 18% vs 26% for everyone.' },
  { tag: '3-fight skid', label: '3-SKID', tip: 'Lost the last three. Lost again 5 of 8 so far, too few to lean on.' },
];

const ARC_CHIP: Record<string, { icon: string; label: string }> = {
  improving: { icon: '↗', label: 'RISING' },
  peaking: { icon: '▲', label: 'PEAK' },
  plateauing: { icon: '→', label: 'PLATEAU' },
  declining: { icon: '↘', label: 'FADING' },
};

/** Chips for one fighter: arc first (when the study loop has read them), then tags. */
export function fanIntelBadgeHtml(...names: Array<string | null | undefined>): string {
  const fi = fanIntelFor(...names);
  if (!fi) return '';
  const chips: string[] = [];
  const a = fi.arc ? ARC_CHIP[fi.arc] : null;
  if (a) {
    const tip = `Claude's read (${fi.date || FAN_INTEL_UPDATED}): ${fi.arc}. ${fi.note || ''} From the weekly study loop; graded after each card.`;
    chips.push(`<span class="style-matchup-chip fi-chip fi-arc fi-${fi.arc}" title="${esc(tip)}">${a.icon} ${a.label}</span>`);
  }
  for (const t of TAG_CHIPS) {
    const hit = fi.tags.find(x => typeof t.tag === 'string' ? x === t.tag : t.tag.test(x));
    if (!hit) continue;
    const m = /\((\d+)\/(\d+) to 25\)/.exec(hit);
    const label = m ? `5R ${m[1]}/${m[2]}` : t.label;
    chips.push(`<span class="style-matchup-chip fi-chip" title="${esc(`${hit}: ${t.tip}`)}">${label}</span>`);
  }
  return chips.join('');
}
