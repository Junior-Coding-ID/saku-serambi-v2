// Saku Serambi Review page — 4-month cash-flow chart, category breakdown,
// savings rate and tips, Data & Backup settings. All figures are live.
import { totals, historySeries, categorySpent, categoryLeft, fmtRp, fmtCompact, fmtPct } from './ledger.js';
import { storageStatus } from './storage.js';

let period = 'nov';

function chartSVG(state) {
  const series = historySeries(state);
  const max = Math.max(...series.flatMap((m) => [m.income, m.expenses, m.savings]));
  const W = 640, H = 240, base = 208, top = 28, x0 = 46;
  const scale = (H - base + top - 8) / max;
  const gw = (W - x0 - 8) / 4, bw = 34, gap = 6;
  const yOf = (v) => base - v * scale;
  let bars = '', labels = '', grid = '';
  for (const v of [0, 5000000, 10000000]) {
    grid += `<line x1="${x0}" y1="${yOf(v)}" x2="${W - 8}" y2="${yOf(v)}" class="grid"/><text x="${x0 - 6}" y="${yOf(v) + 4}" class="axis" text-anchor="end">${fmtCompact(v)}</text>`;
  }
  series.forEach((m, i) => {
    const gx = x0 + i * gw + (gw - (bw * 3 + gap * 2)) / 2;
    const vals = [[m.income, 'inc'], [m.expenses, 'exp'], [m.savings, 'sav']];
    vals.forEach(([v, cls], j) => {
      const h = Math.max(2, v * scale);
      bars += `<rect x="${(gx + j * (bw + gap)).toFixed(1)}" y="${(base - h).toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" class="bar-${cls}"><title>${m.month} ${cls === 'inc' ? 'Income' : cls === 'exp' ? 'Expenses' : 'Savings'} ${fmtRp(v)}</title></rect>`;
    });
    labels += `<text x="${(gx + (bw * 3 + gap * 2) / 2).toFixed(1)}" y="${(yOf(m.expenses) - 6).toFixed(1)}" class="axis val" text-anchor="middle">${fmtCompact(m.expenses)}</text>`;
    labels += `<text x="${(gx + (bw * 3 + gap * 2) / 2).toFixed(1)}" y="${base + 18}" class="axis" text-anchor="middle">${m.month.replace(' 2026', '')}</text>`;
  });
  const sep = series.find((m) => m.month.startsWith('Sep'));
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cash flow August to November 2026: income, expenses and savings per month">${grid}${bars}${labels}
    <line x1="${x0}" y1="${base}" x2="${W - 8}" y2="${base}" class="axis-line"/></svg>
  <p class="legend"><span><i class="dot bar-inc"></i>Income</span><span><i class="dot bar-exp"></i>Expenses</span><span><i class="dot bar-sav"></i>Savings</span></p>
  <p class="fine">*Nov through 27 Nov. September: ${fmtRp(sep.expenses)}.</p>`;
}

function topCategories(state) {
  const top = [...state.categories].sort((a, b) => categorySpent(state, b.id) - categorySpent(state, a.id)).slice(0, 4);
  const max = Math.max(...top.map((c) => categorySpent(state, c.id)), 1);
  return top.map((c) => {
    const spent = categorySpent(state, c.id);
    return `<li><span>${c.name}</span><span class="bar"><span style="width:${Math.round((spent / max) * 100)}%"></span></span><b>${fmtRp(spent)}</b></li>`;
  }).join('');
}

export function renderReview(ctx) {
  const { state } = ctx;
  const t = totals(state);
  const status = storageStatus(window.localStorage, state);
  const tipCat = [...state.categories].sort((a, b) => categoryLeft(state, b) - categoryLeft(state, a))[0];
  return `
  <header class="page-head"><div><h1>Review — November 2026</h1>
    <p class="sub">Reports, trends and your data</p></div>
    <div class="head-actions"><a class="btn" href="#review/reports">Reports</a><a class="btn" href="#review/settings">Data &amp; Backup</a></div></header>
  ${ctx.notice ? '<p class="notice" role="status">' + ctx.notice + '</p>' : ''}
  ${ctx.saveError ? '<p class="error-banner" role="alert">' + ctx.saveError + '</p>' : ''}
  <section class="card" id="reports" aria-label="Reports">
    <div class="switch-row">
      <div class="switch" role="group" aria-label="Period">
        <button type="button" data-period="nov" class="${period === 'nov' ? 'on' : ''}" aria-pressed="${period === 'nov'}">Nov 2026</button>
        <button type="button" data-period="trend" class="${period === 'trend' ? 'on' : ''}" aria-pressed="${period === 'trend'}">4-Mo Trend</button>
      </div>
      <p class="kpi-strip">Savings Rate <b>${fmtPct(t.savingsRate * 100)}</b> · Cash Left <b>${fmtCompact(t.cashLeft)}</b> · Buffer <b>${fmtCompact(t.buffer)}</b></p>
    </div>
    <h2>4-Month Cash Flow</h2>
    ${chartSVG(state)}
    <h3>Top Spend Categories</h3>
    <ul class="watch-list">${topCategories(state)}</ul>
    <p><a href="#plan">View all 9 envelopes →</a></p>
    <p class="fine">Tip: ${tipCat.name} has ${fmtRp(categoryLeft(state, tipCat))} left — move some to Emergency Fund.</p>
  </section>
  <section class="card" id="settings" aria-label="Data and backup">
    <h2>Data &amp; Backup</h2>
    <p>${status.available ? 'Saved locally · ' + status.entries + ' entries' : 'Local storage is unavailable — changes will not survive a reload.'}</p>
    <div class="head-actions">
      <button type="button" data-action="export">Export JSON</button>
      <label class="btn">Import JSON <input type="file" id="import-file" accept="application/json,.json" class="visually-hidden"></label>
      <button type="button" data-action="reset">Reset Demo</button>
    </div>
    <p class="fine">Export downloads the ledger. Import validates first.</p>
  </section>`;
}

export function bindReview(ctx) {
  const view = document.getElementById('view');
  view.querySelectorAll('[data-period]').forEach((btn) => {
    btn.addEventListener('click', () => { period = btn.dataset.period; ctx.actions.applyState(ctx.state); });
  });
  const file = view.querySelector('#import-file');
  if (file) file.addEventListener('change', async () => {
    const f = file.files && file.files[0];
    if (!f) return;
    const text = await f.text();
    ctx.actions.importJSON(text);
  });
}
