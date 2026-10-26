// GLOW-UP 604 preview panel. Loaded by the preview server for ?panel=g604.
// Adds dev/g604-preview.css and a fixed panel: one switch per level, BEFORE / AFTER to flip
// every level at once, and a live haze line for the header bars, the board chrome and the
// closed rows (an open fight, its row included, and the other views are out of scope).
// Nothing is saved.
(() => {
  const LEVELS = [
    ['L1', 'One ground (navy, also in OS dark mode)'],
    ['L2', 'Book pills off the stat colours'],
    ['L3', 'One gold focus ring'],
    ['L4', 'Freshness on the status colours'],
    ['L5', 'Rows without the gold wash'],
    ['L6', 'No text glow'],
    ['L7', 'No halos on marks and chrome'],
    ['L8', 'Chrome motion stops (STALE fetch + DUE keep)'],
    ['L9', 'Chrome without blur'],
  ];
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/dev/g604-preview.css?' + Date.now();
  document.head.appendChild(link);

  const SCOPE = '.header, .filter-bar, .view-tabs, .status-strip, .fight-spine, .fight-spine-filled, .fight-badge, .slate-cmd-header, .fighter-header-row';
  const inScope = (el) => !el.closest('#g604-panel, .detail-grid') && !el.matches('.fighter-row.expanded')
    && (el.closest('.fighter-row') || el.closest(SCOPE));
  const halo = (bs) => bs && bs !== 'none' && bs.split(/,(?![^(]*\))/).some((p) => {
    if (/inset/.test(p)) return false;
    const n = p.replace(/(rgba?|color|hsla?|oklch)\([^)]*\)/g, '').trim().split(/\s+/).map(parseFloat).filter((x) => !isNaN(x));
    return n.length >= 3 && n[0] === 0 && n[1] === 0 && n[2] > 2 && !/rgba\([^)]*,\s*0\)/.test(p);
  });
  const measure = () => {
    const c = { text: 0, halo: 0, blur: 0, loops: 0 };
    for (const el of document.querySelectorAll('body *')) {
      if (!inScope(el) || (el.checkVisibility && !el.checkVisibility())) continue;
      const cs = getComputedStyle(el);
      if (cs.textShadow !== 'none' && el.textContent.trim()) c.text++;
      if (halo(cs.boxShadow)) c.halo++;
      if (cs.backdropFilter && cs.backdropFilter !== 'none') c.blur++;
    }
    for (const a of document.getAnimations()) {
      const t = a.effect && a.effect.getTiming && a.effect.getTiming();
      const g = a.effect && a.effect.target;
      if (t && t.iterations === Infinity && a.playState === 'running' && g && (inScope(g) || g.closest('.particles, .quantum-particles'))) c.loops++;
    }
    return c;
  };

  const set = (id, on) => document.body.classList.toggle('g604-' + id, on);
  const build = () => {
    if (!document.body) return setTimeout(build, 50);
    LEVELS.forEach(([id]) => set(id, true));
    const box = document.createElement('div');
    box.id = 'g604-panel';
    box.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483647;background:#0b1020;border:1px solid #f8c64a;border-radius:8px;padding:10px 12px;font:12px/1.5 "JetBrains Mono",monospace;color:#dfe6f5;min-width:300px';
    box.innerHTML = '<div style="display:flex;gap:6px;align-items:center;margin-bottom:6px"><b style="color:#f8c64a;letter-spacing:.08em;flex:1">GLOW-UP 604</b>'
      + '<button data-all="0" style="all:unset;cursor:pointer;padding:2px 8px;border:1px solid #8b9abf;border-radius:4px">BEFORE</button>'
      + '<button data-all="1" style="all:unset;cursor:pointer;padding:2px 8px;border:1px solid #20df8f;border-radius:4px;color:#20df8f">AFTER</button>'
      + '<button data-hide style="all:unset;cursor:pointer;padding:2px 6px;color:#8b9abf">–</button></div>'
      + LEVELS.map(([id, label]) => `<div data-l="${id}" style="display:flex;gap:8px;align-items:center;cursor:pointer;padding:1px 0"><b data-mark style="width:28px">ON</b>${id} ${label}</div>`).join('')
      + '<div data-haze style="margin-top:6px;padding-top:6px;border-top:1px solid #263149;color:#8b9abf">measuring…</div>';
    // Native checkboxes draw unreliably on this page, so each row is a text toggle.
    const paint = (row, on) => {
      row.dataset.on = on ? '1' : '0';
      const mark = row.querySelector('[data-mark]');
      mark.textContent = on ? 'ON' : 'OFF';
      mark.style.color = on ? '#20df8f' : '#8b9abf';
      row.style.color = on ? '#dfe6f5' : '#8b9abf';
    };
    const rows = () => box.querySelectorAll('div[data-l]');
    const hazeLine = box.querySelector('[data-haze]');
    let pending = 0;
    const remeasure = () => {
      clearTimeout(pending);
      pending = setTimeout(() => {
        const c = measure();
        hazeLine.textContent = `in scope: ${c.text} text glows · ${c.halo} halos · ${c.blur} blurs · ${c.loops} loops`;
      }, 400);
    };
    rows().forEach((r) => paint(r, true));
    box.addEventListener('click', (e) => {
      const row = e.target.closest('div[data-l]');
      if (row) { const on = row.dataset.on !== '1'; paint(row, on); set(row.dataset.l, on); remeasure(); return; }
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.hide != null) {
        const hide = rows()[0].style.display !== 'none';
        rows().forEach((r) => { r.style.display = hide ? 'none' : 'flex'; });
        hazeLine.style.display = hide ? 'none' : 'block';
        b.textContent = hide ? '+' : '–';
        return;
      }
      const on = b.dataset.all === '1';
      rows().forEach((r) => { paint(r, on); set(r.dataset.l, on); });
      remeasure();
    });
    document.body.appendChild(box);
    remeasure();
    // Phone width: start folded to the header so it doesn't cover the card.
    if (innerWidth < 600) box.querySelector('[data-hide]').click();
  };
  build();
})();
