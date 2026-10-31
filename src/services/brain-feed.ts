// ── GLOW-UP 641 · THE BRAIN ON THE FIGHTER CARD ─────────────────────────────
// The shared brain (the private ufc-brain vault the Claude sessions write to) sits
// inside the project folder on the laptop. Its build writes app.json: for each
// fighter with something to say, his arc, his scouting (FightingStats reports in
// the brain's own words) and the lines in Lessons/ and Cards/ that name him. The
// laptop's auto-update pulls the brain every 15 minutes; the background reads the
// file into BRAIN_KEY when its signature changes (the phone gets it with the
// snapshot), and fighter cards show a 📓 chip that opens it. Display only.

export const BRAIN_KEY = 'brain_app_v1';
/** Inside the extension (= project) folder. */
export const BRAIN_FILE = 'ufc-brain/app.json';

export interface BrainNote { src: string; text: string }
export interface BrainFighter {
  arc?: string;
  arcDate?: string;
  arcNote?: string;
  /** Markdown: a bold first line, then bullets. */
  scouting?: string;
  notes?: BrainNote[];
  tags?: string[];
}
export interface BrainFeed { v: 1; sig: string; at?: number; fighters: Record<string, BrainFighter> }

export function isBrainFeed(v: unknown): v is BrainFeed {
  const b = v as BrainFeed | null;
  return !!b && b.v === 1 && typeof b.sig === 'string' && !!b.fighters && typeof b.fighters === 'object';
}

/** A fighter's entry, by the app's name matcher (the brain spells names the encyclopedia's way). */
export function brainFor(feed: BrainFeed | null | undefined, name: string, same: (a: string, b: string) => boolean): { name: string; e: BrainFighter } | null {
  if (!feed) return null;
  if (feed.fighters[name]) return { name, e: feed.fighters[name] };
  for (const [n, e] of Object.entries(feed.fighters)) if (same(n, name)) return { name: n, e };
  return null;
}

/** The scouting's bullets as [label, text] pairs (label empty when a bullet has none). */
export function brainBullets(md: string | undefined): { head: string; items: Array<[string, string]> } {
  const lines = String(md || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const head = lines.length && !lines[0].startsWith('- ') ? lines.shift()! : '';
  const items = lines.filter(l => l.startsWith('- ')).map((l): [string, string] => {
    const m = /^- \*\*([^*]+?):?\*\*:?\s*(.*)$/.exec(l);
    return m ? [m[1].replace(/:$/, ''), m[2]] : ['', l.slice(2)];
  });
  return { head: head.replace(/\*\*/g, ''), items };
}

/** The arc's tone for the chip colour. */
export function brainArcTone(arc: string | undefined): 'up' | 'down' | 'flat' | 'none' {
  const a = String(arc || '').toLowerCase();
  if (!a) return 'none';
  if (/improv|rising|breakout|peak|hot|up/.test(a)) return 'up';
  if (/declin|fading|skid|slump|down|cold|wear/.test(a)) return 'down';
  return 'flat';
}
