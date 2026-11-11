// GLOW-UP 571 fixture (dev-only): the Archive's Rule Scoreboard and Challengers,
// copied from the live markup on the UFC 333 week (10-23).
//   FIXTURE=rulescore VIEW=archive node dev/bp-fixture/shot.js out.png "" 1707
const dots = (hits, miss, more = 0) => `<span class="rsb-dots">${'<i class="is-hit"></i>'.repeat(hits)}${'<i class="is-miss"></i>'.repeat(miss)}${more ? `<s>+${more}</s>` : ''}</span>`;
const pend = (n) => `<span class="rsb-dots">${'<i class="is-pend"></i>'.repeat(n)}</span>`;
const meter = (fill, floor, floorLbl, promise) => `<div class="rsb-meter" style="--fl:${floor};--pr:${promise}"><div class="rsb-track"><i style="width:${fill}%"></i></div><span class="rsb-tick is-floor" style="left:${floor}%"><em>${floorLbl}</em></span><span class="rsb-tick is-promise" style="left:${promise}%"><em>${promise}</em></span></div>`;
const row = (k, v, note) => `<div class="rsb-row"><span class="rsb-k">${k}</span><span class="rsb-v">${v}</span><span class="rsb-note">${note}</span></div>`;
const card = ({ st, ver, title, label, what, big, m, rows, strip, verdict }) => `<div class="rsb-card st-${st}">
  <div class="rsb-top"><span class="rsb-ver">${ver}</span><span class="rsb-title">${title}</span><span class="rsb-status">${label}</span></div>
  <div class="rsb-what">${what}.</div>
  <div class="rsb-main"><div class="rsb-big" style="--p:${m.match(/width:(\d+)/)[1]}">${big}</div>${m}</div>
  <div class="rsb-rows">${rows.join('')}</div>
  <div class="rsb-strip">${strip}</div>
  <div class="rsb-verdict">${verdict}</div></div>`;
const rules = [
  card({ st: 'early', ver: 'v64', title: 'Weak SS overs → under', label: 'EARLY', what: 'An SS over below 72 confidence on a non-favourite is called under',
    big: '<b>0<i>%</i></b><em>0 of 1 flipped legs hit · the old side would have hit 1</em>', m: meter(0, 50, 'OLD SIDE 50', 58),
    rows: [row('PROMISED', '<b class="is-gold">58%</b>', 'the under hit 58% of 282 legs in the 24-card replay'),
      row('ALL SS LEANS', '<b>53%</b> before <span class="rsb-arrow">→</span> <b class="is-live">50%</b> since <em>3/6</em>', 'replay 54.4% → 63.5%'),
      row('LAST 10 CARDS', '<b class="is-live">0%</b> <em>0/1 · 1 card</em>', 'the switch checks it once these cards hold 20 legs (19 to go)')],
    strip: `<span class="rsb-card-chip is-low"><b>OCT 17</b>${dots(0, 1)}<em>0/1</em></span>`, verdict: 'Too few legs to call yet: 1 of 10.' }),
  card({ st: 'wait', ver: 'v64', title: 'Weak TD overs → under', label: 'WAITING', what: 'A TD over below 63 confidence is called under',
    big: '<b class="is-none">--<i>%</i></b><em>no settled flipped legs yet</em>', m: meter(0, 50, 'OLD SIDE 50', 66),
    rows: [row('PROMISED', '<b class="is-gold">66%</b>', 'the under hit 66% of 29 legs in the 24-card replay'),
      row('ALL TD LEANS', '<b>65%</b> before <span class="rsb-arrow">→</span> <b class="is-live">89%</b> since <em>8/9</em>', 'replay 65.0% → 68.0%'),
      row('LAST 10 CARDS', '—', 'the switch checks it once these cards hold 20 legs (20 to go)')],
    strip: '<span class="rsb-card-empty">Card by card, once v64 legs settle</span>', verdict: 'Fills in after the first card built on v64 settles.' }),
  card({ st: 'early', ver: 'v62', title: 'FP unders on favourites → over', label: 'EARLY', what: 'An FP under on a −120 to −249 favourite below 62 confidence is called over',
    big: '<b>0<i>%</i></b><em>0 of 1 flipped legs hit · the old side would have hit 1</em>', m: meter(0, 50, 'OLD SIDE 50', 79),
    rows: [row('PROMISED', '<b class="is-gold">79%</b>', 'the over hit 19 of 24 on the 14 cards it was built on'),
      row('ALL FP LEANS', '<b>51%</b> before <span class="rsb-arrow">→</span> <b class="is-live">47%</b> since <em>9/19</em>', 'replay 53.1% → 58.4%'),
      row('LAST 10 CARDS', '<b class="is-live">0%</b> <em>0/1 · 1 card</em>', 'the switch checks it once these cards hold 20 legs (19 to go)')],
    strip: `<span class="rsb-card-chip is-low"><b>OCT 17</b>${dots(0, 1)}<em>0/1</em></span>`, verdict: 'Too few legs to call yet: 1 of 10.' }),
  card({ st: 'behind', ver: 'v63', title: 'Parlay legs priced at 56%', label: 'BEHIND', what: 'Parlay Lab prices every leg 55–57%; v55 priced them about 52%',
    big: '<b>53<i>%</i></b><em>9 of 17 placed legs hit</em>', m: meter(53, 52, 'v55 52', 56),
    rows: [row('PROMISED', '<b class="is-gold">56%</b>', 'legs should hit about the price v63 puts on them'),
      row('PLACED LEGS', '<b>60%</b> before <em>285/474</em> <span class="rsb-arrow">→</span> <b class="is-live">53%</b> since', 'price ~52% → 56%')],
    strip: `<span class="rsb-card-chip is-mid"><b>OCT 17</b>${dots(9, 5, 3)}<em>9/17</em></span>`, verdict: "Watch: legs are hitting under the 56% price; v55's lower price was closer." }),
];
const chal = [
  card({ st: 'wait', ver: 'C1', title: 'Wrestler over', label: 'LOGGED', what: 'A TD over when a wrestler meets a fighter who gives up takedowns',
    big: '<b class="is-none">--<i>%</i></b><em>no settled legs where it differs from the live lean yet</em>', m: meter(0, 50, 'LIVE 50', 61),
    rows: [row('BUILT ON', '<b class="is-gold">61%</b>', 'hit 61% of 88 legs on the 24 cards it was built on'),
      row('ALL CALLS', '— · 2 agreed with the live lean', '5 waiting on Oct 24')],
    strip: `<span class="rsb-card-chip is-pend"><b>OCT 24</b>${pend(5)}<em>LOGGED</em></span>`, verdict: '5 calls logged for the Oct 24 card; graded once it settles.' }),
  card({ st: 'on', ver: 'C3', title: 'Lopsided fight SS under', label: 'WINNING', what: 'An SS under on the big underdog in a lopsided fight',
    big: '<b>67<i>%</i></b><em>8 of 12 legs hit where it differs from the live lean · the live lean would have hit 4</em>', m: meter(67, 50, 'LIVE 50', 63),
    rows: [row('BUILT ON', '<b class="is-gold">63%</b>', 'hit 63% of 140 legs in the replay'),
      row('ALL CALLS', '<b class="is-live">64%</b> <em>16/25</em> · 13 agreed with the live lean', 'none waiting')],
    strip: `<span class="rsb-card-chip is-on"><b>OCT 10</b>${dots(4, 2)}<em>4/6</em></span><span class="rsb-card-chip is-on"><b>OCT 17</b>${dots(4, 2)}<em>4/6</em></span>`, verdict: 'Beating the live lean by more than luck. Ready to offer as a model change.' }),
];
const intro = (t) => `<div class="rsb-intro"><span class="rsb-live"></span><span>${t}</span></div>`;
const sec = (id, title, count, body) => `<div class="best-picks-section" data-section-id="${id}" style="margin-bottom:12px"><div class="best-picks-header"><span class="best-picks-title">${title}</span><span class="best-picks-count"><span style="font-size:10px;color:var(--text-muted)">${count}</span></span><span class="section-chevron">▼</span></div><div class="section-body">${body}</div></div>`;
const rsb = sec('rule-scoreboard', 'Rule Scoreboard', '1 behind · 3 early · 1 card', `<div class="rsb">${intro("This week's rules, graded live on each settled card against the record they were built on. A flip earns its keep when the side it calls beats the side it replaced, so <b>over 50%</b> means keep it. A flip that falls to 50% or less on its last 10 cards (20+ legs) switches itself off until it is back at 55%.")}<div class="rsb-grid">${rules.join('')}</div></div>`);
const chl = sec('challengers', 'Challengers', '8 challengers · calls logged for 1 card, waiting for results', `<div class="rsb rsb-board-chal">${intro("Ideas tested live before they can change a pick. Each one's calls are saved before the card next to what the live model says on the same line, then graded once the card settles. Only the legs where they differ count, so <b>over 50%</b> means the idea beats the live lean.")}<div class="rsb-grid">${chal.join('')}</div></div>`);
// ONLY=rules or ONLY=challengers renders one board.
const only = process.env.ONLY;
const html = `<div style="padding:12px 24px">${only === 'challengers' ? '' : rsb}${only === 'rules' ? '' : chl}</div>`;
module.exports = { target: '#cardContainer', html };
