// ── GLOW-UP 936 · SLIP AS AN IMAGE ──────────────────────────────────────────
// Draws a slip (My Slate tray, Parlay Lab slip) as a clean dark card on a canvas
// and puts the PNG on the clipboard, ready to paste into Discord or notes. If the
// browser refuses an image on the clipboard, the PNG downloads instead.
// No stake, payout or ledger money is ever drawn: names, sides, lines and books.

export interface SlipImageLeg {
  name: string;
  dir: string;            // 'OVER' | 'UNDER'
  line: number | null;
  stat: string;           // 'FP', 'SS', 'R1 SS', ...
  opponent?: string | null;
}
export interface SlipImageGroup { book: string; label: string; legs: SlipImageLeg[] }
export interface SlipImageSpec {
  title: string;          // 'MY SLATE', 'PARLAY SLIP'
  event?: string;         // the card's name
  date?: string;          // the card's date, as shown elsewhere
  groups: SlipImageGroup[];
}

// Book ink, the same colours the placed-slip view uses.
const INK: Record<string, string> = {
  pick6: '#ff9a55', underdog: '#ffe348', prizepicks: '#b989ff', betr: '#c292ff',
  betr_sportsbook: '#c292ff', draftkings_sportsbook: '#95e154', draftkings: '#95e154',
  fanatics: '#ff715f', kalshi: '#38dda2', thescore: '#76aaff', betmgm: '#e8c16e',
};
const C = {
  bg0: '#070b16', bg1: '#0d1424', line: '#22304d', fg: '#e6ecff', muted: '#8b9abb',
  gold: '#f8c64a', over: '#2ee59d', under: '#ff5d6c', row: 'rgba(255,255,255,0.025)',
};
const DISPLAY = "'Space Grotesk', system-ui, sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, monospace";
const BODY = "'Inter', system-ui, sans-serif";

const W = 640;          // CSS px; drawn at 2x
const PAD = 28;
const ROW = 46;
const GROUP_HEAD = 38;
const GROUP_GAP = 14;

function fmtLine(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return '—';
  return String(Math.round(n * 100) / 100);
}
function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

/** The slip as a canvas, 2x for a crisp paste. */
export async function drawSlipImage(spec: SlipImageSpec): Promise<HTMLCanvasElement> {
  try { await document.fonts?.ready; } catch { /* fonts API missing: system fallbacks */ }
  const groups = spec.groups.filter(g => g.legs.length);
  const legCount = groups.reduce((n, g) => n + g.legs.length, 0);
  const headH = spec.event ? 96 : 72;
  const bodyH = groups.reduce((h, g) => h + GROUP_HEAD + g.legs.length * ROW, 0) + Math.max(0, groups.length - 1) * GROUP_GAP;
  const H = headH + bodyH + 64;
  const scale = 2;
  const cv = document.createElement('canvas');
  cv.width = W * scale; cv.height = H * scale;
  const ctx = cv.getContext('2d');
  if (!ctx) throw new Error('no 2d canvas');
  ctx.scale(scale, scale);
  ctx.textBaseline = 'middle';

  // Card
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, C.bg1); grad.addColorStop(1, C.bg0);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.gold;
  ctx.fillRect(0, 0, W, 3);

  // Header
  ctx.fillStyle = C.gold;
  ctx.font = `700 22px ${DISPLAY}`;
  ctx.fillText(spec.title, PAD, 34);
  const tw = ctx.measureText(spec.title).width;
  ctx.fillStyle = C.muted;
  ctx.font = `600 12px ${MONO}`;
  ctx.fillText(`${legCount} LEG${legCount === 1 ? '' : 'S'}`, PAD + tw + 14, 35);
  if (spec.event) {
    ctx.fillStyle = C.fg;
    ctx.font = `500 15px ${BODY}`;
    ctx.fillText(fit(ctx, spec.event, W - PAD * 2 - 130), PAD, 64);
  }
  if (spec.date) {
    ctx.fillStyle = C.muted;
    ctx.font = `500 12px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(spec.date, W - PAD, spec.event ? 64 : 35);
    ctx.textAlign = 'left';
  }

  // Groups
  let y = headH;
  for (const g of groups) {
    const ink = INK[g.book] || '#b6d4e5';
    ctx.fillStyle = ink;
    ctx.fillRect(PAD, y + 10, 3, 18);
    ctx.font = `700 12px ${MONO}`;
    ctx.fillText(g.label.toUpperCase(), PAD + 12, y + 19);
    const lw = ctx.measureText(g.label.toUpperCase()).width;
    ctx.fillStyle = C.muted;
    ctx.font = `500 11px ${MONO}`;
    ctx.fillText(`${g.legs.length} leg${g.legs.length === 1 ? '' : 's'}`, PAD + 12 + lw + 10, y + 19);
    y += GROUP_HEAD;
    g.legs.forEach((l, i) => {
      if (i % 2 === 0) { ctx.fillStyle = C.row; ctx.fillRect(PAD, y, W - PAD * 2, ROW); }
      ctx.strokeStyle = C.line; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(PAD, y + ROW - 0.5); ctx.lineTo(W - PAD, y + ROW - 0.5); ctx.stroke();
      const over = l.dir.toUpperCase() === 'OVER';
      // Right side: ▲ OVER 71.5 FP
      const side = `${over ? '▲' : '▼'} ${over ? 'OVER' : 'UNDER'}`;
      const num = fmtLine(l.line);
      ctx.textAlign = 'right';
      ctx.font = `600 12px ${MONO}`;
      ctx.fillStyle = C.muted;
      const statW = Math.max(36, ctx.measureText(l.stat).width);
      ctx.fillText(l.stat, W - PAD - 12, y + ROW / 2);
      ctx.font = `700 18px ${DISPLAY}`;
      ctx.fillStyle = C.fg;
      const numX = W - PAD - 12 - statW - 10;
      ctx.fillText(num, numX, y + ROW / 2);
      const numW = ctx.measureText(num).width;
      ctx.font = `700 12px ${MONO}`;
      ctx.fillStyle = over ? C.over : C.under;
      const sideX = numX - numW - 10;
      ctx.fillText(side, sideX, y + ROW / 2);
      const sideW = ctx.measureText(side).width;
      ctx.textAlign = 'left';
      // Left side: name, then "vs opponent" in grey
      const leftMax = sideX - sideW - PAD - 24;
      ctx.font = `600 15px ${BODY}`;
      ctx.fillStyle = C.fg;
      const name = fit(ctx, l.name, leftMax);
      ctx.fillText(name, PAD + 12, y + ROW / 2);
      if (l.opponent) {
        const nw = ctx.measureText(name).width;
        ctx.font = `400 12px ${BODY}`;
        ctx.fillStyle = C.muted;
        const room = leftMax - nw - 10;
        if (room > 50) ctx.fillText(fit(ctx, `vs ${l.opponent}`, room), PAD + 12 + nw + 10, y + ROW / 2 + 1);
      }
      y += ROW;
    });
    y += GROUP_GAP;
  }

  // Footer
  ctx.fillStyle = C.muted;
  ctx.font = `500 11px ${MONO}`;
  ctx.fillText('UFC ANALYZER', PAD, H - 26);
  ctx.textAlign = 'right';
  ctx.fillText(new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), W - PAD, H - 26);
  ctx.textAlign = 'left';
  return cv;
}

/** Copies the slip as a PNG; downloads it when the clipboard won't take an image.
 *  Resolves to what happened, for the caller's toast. */
export async function copySlipImage(spec: SlipImageSpec): Promise<'copied' | 'downloaded'> {
  const cv = await drawSlipImage(spec);
  const blob = await new Promise<Blob>((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/png'));
  try {
    const CI = (window as unknown as { ClipboardItem?: typeof ClipboardItem }).ClipboardItem;
    if (!CI || !navigator.clipboard?.write) throw new Error('no image clipboard');
    await navigator.clipboard.write([new CI({ 'image/png': blob })]);
    return 'copied';
  } catch {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${spec.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.png`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return 'downloaded';
  }
}
