/*
 * READ-ONLY. Writes nothing.
 *
 * Measures the prop-line predictor's error against the POSTED LINE across the
 * stored learning cycles (prop_predictor_learning_log_v1). For each stat it
 * separates BIAS (mean signed predicted-minus-line — correctable with a shift)
 * from SPREAD (mean |error| — mostly irreducible noise). A big signed bias is
 * the high-value, low-risk fix; a big spread with ~0 bias is not.
 * FP is also split by weight class, because the calibration is per-class.
 *
 * Paste into the ANALYZER page console.
 */
(async () => {
  'use strict';
  const all = await new Promise((r) => chrome.storage.local.get(['prop_predictor_learning_log_v1'], r));
  const log = Array.isArray(all['prop_predictor_learning_log_v1']) ? all['prop_predictor_learning_log_v1'] : [];
  const L = [`cycles stored: ${log.length}`];
  const acc = (rows, pick) => {
    const xs = rows.map(pick).filter((v) => typeof v === 'number' && Number.isFinite(v));
    if (!xs.length) return null;
    const signed = xs.reduce((a, b) => a + b, 0) / xs.length;
    const abs = xs.reduce((a, b) => a + Math.abs(b), 0) / xs.length;
    return { n: xs.length, bias: +signed.toFixed(2), spread: +abs.toFixed(2) };
  };
  // predicted - marketTarget (posted line). Fall back to effectiveDelta when present.
  const errOf = (r, st) => {
    if (r.marketTarget && typeof r.marketTarget[st] === 'number' && typeof r.predicted?.[st] === 'number') return r.predicted[st] - r.marketTarget[st];
    if (r.effectiveDelta && typeof r.effectiveDelta[st] === 'number') return r.effectiveDelta[st];
    return null;
  };
  const allRows = log.flatMap((c) => (c.predictions || []).map((p) => ({ ...p, _ev: c.event, _date: c.date })));
  L.push('', '=== ERROR vs POSTED LINE (predicted - line), all cycles ===');
  for (const st of ['ss', 'td', 'fp']) {
    const a = acc(allRows, (r) => errOf(r, st));
    L.push(`  ${st.toUpperCase().padEnd(3)}  ${a ? `bias ${a.bias >= 0 ? '+' : ''}${a.bias}  spread ${a.spread}  (n=${a.n})` : 'no line data'}`);
  }
  L.push('', '=== last 3 cycles, per card ===');
  for (const c of log.slice(-3)) {
    const rows = (c.predictions || []);
    const line = ['ss', 'td', 'fp'].map((st) => { const a = acc(rows, (r) => errOf(r, st)); return `${st.toUpperCase()} ${a ? `${a.bias >= 0 ? '+' : ''}${a.bias}/±${a.spread}` : '—'}`; }).join('  ');
    L.push(`  ${String(c.event).slice(0, 34).padEnd(34)} ${line}`);
  }
  L.push('', '=== FP error by weight class (bias/spread) ===');
  const byWc = {};
  for (const r of allRows) { const e = errOf(r, 'fp'); if (e == null) continue; const w = r.weightClass || 'unknown'; (byWc[w] = byWc[w] || []).push(e); }
  for (const [w, xs] of Object.entries(byWc).sort((a, b) => b[1].length - a[1].length)) {
    const bias = xs.reduce((a, b) => a + b, 0) / xs.length, spread = xs.reduce((a, b) => a + Math.abs(b), 0) / xs.length;
    L.push(`  ${String(w).padEnd(16)} bias ${bias >= 0 ? '+' : ''}${bias.toFixed(1)}  spread ${spread.toFixed(1)}  (n=${xs.length})`);
  }
  console.log(L.join('\n'));
})();
