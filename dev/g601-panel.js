// GLOW-UP 601 preview panel. Loaded by the preview server for ?panel=g601.
// Adds dev/g601-preview.css and a fixed panel: one switch per level, plus
// BEFORE / AFTER to flip every level at once. Nothing is saved.
(() => {
  const LEVELS = [
    ['L1', 'Bars, not haze'],
    ['L2', 'Line is a target rule'],
    ['L3', 'Dark pairs: blue own / orange allowed'],
    ['L4', 'Lit-line section labels'],
    ['L5', 'Quiet small marks'],
    ['L6', 'One motion moment'],
    ['L7', 'Faint grid'],
    ['L8', 'Leans + probability, crisp'],
  ];
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/dev/g601-preview.css?' + Date.now();
  document.head.appendChild(link);

  const set = (id, on) => document.body.classList.toggle('g601-' + id, on);
  const build = () => {
    if (!document.body) return setTimeout(build, 50);
    LEVELS.forEach(([id]) => set(id, true));
    const box = document.createElement('div');
    box.id = 'g601-panel';
    box.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483647;background:#0b1020;border:1px solid #f8c64a;border-radius:8px;padding:10px 12px;font:12px/1.5 "JetBrains Mono",monospace;color:#dfe6f5;min-width:250px';
    box.innerHTML = '<div style="display:flex;gap:6px;align-items:center;margin-bottom:6px"><b style="color:#f8c64a;letter-spacing:.08em;flex:1">GLOW-UP 601</b>'
      + '<button data-all="0" style="all:unset;cursor:pointer;padding:2px 8px;border:1px solid #5c6d92;border-radius:4px">BEFORE</button>'
      + '<button data-all="1" style="all:unset;cursor:pointer;padding:2px 8px;border:1px solid #20df8f;border-radius:4px;color:#20df8f">AFTER</button>'
      + '<button data-hide style="all:unset;cursor:pointer;padding:2px 6px;color:#5c6d92">–</button></div>'
      + LEVELS.map(([id, label]) => `<div data-l="${id}" style="display:flex;gap:8px;align-items:center;cursor:pointer;padding:1px 0"><b data-mark style="width:28px">ON</b>${id} ${label}</div>`).join('');
    // Native checkboxes draw unreliably on this page, so each row is a text toggle.
    const paint = (row, on) => {
      row.dataset.on = on ? '1' : '0';
      const mark = row.querySelector('[data-mark]');
      mark.textContent = on ? 'ON' : 'OFF';
      mark.style.color = on ? '#20df8f' : '#5c6d92';
      row.style.color = on ? '#dfe6f5' : '#5c6d92';
    };
    const rows = () => box.querySelectorAll('div[data-l]');
    rows().forEach((r) => paint(r, true));
    box.addEventListener('click', (e) => {
      const row = e.target.closest('div[data-l]');
      if (row) { const on = row.dataset.on !== '1'; paint(row, on); set(row.dataset.l, on); return; }
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.hide != null) {
        const hide = rows()[0].style.display !== 'none';
        rows().forEach((r) => { r.style.display = hide ? 'none' : 'flex'; });
        b.textContent = hide ? '+' : '–';
        return;
      }
      const on = b.dataset.all === '1';
      rows().forEach((r) => { paint(r, on); set(r.dataset.l, on); });
    });
    document.body.appendChild(box);
    // Phone width: start folded to the header so it doesn't cover the card.
    if (innerWidth < 600) box.querySelector('[data-hide]').click();
  };
  build();
})();
