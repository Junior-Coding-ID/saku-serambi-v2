// Saku Serambi app — hash router, Home renderer, Money Map, entry modal, lazy loader.
import {
  createState, totals, moneyMap, goalPlan, categorySpent, isBillPaid,
  debtRemaining, debtPaymentsLeft, fmtRp, fmtCompact, fmtPct, fmtDate, addTransaction,
  updateTransaction, deleteTransaction, markBillPaid, payDebt, editLimit, moveMoney,
} from './ledger.js';

let state = createState();
let storageMod = null, store = null, saveError = '', notice = '';
const view = document.getElementById('view');
const modalRoot = document.getElementById('modal-root');

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function persist() {
  if (!storageMod || !store) return;
  const r = storageMod.saveState(store, state);
  saveError = r.error || '';
}

function commit(next) { state = next; persist(); render(); }

function setActiveNav(route) {
  for (const a of document.querySelectorAll('[data-nav]')) a.classList.toggle('active', a.dataset.nav === route);
}

// ---- Actions (shared with the lazy pages through ctx) ----
const actions = {
  addEntry: () => openEntryModal(null),
  editEntry: (id) => openEntryModal(state.transactions.find((t) => t.id === id) || null),
  deleteEntry: (id) => { if (confirm('Delete this entry?')) { const r = deleteTransaction(state, id); if (!r.error) commit(r.state); } },
  payBill: (id) => {
    const r = markBillPaid(state, id);
    if (r.error) { notice = r.error; render(); return; }
    if (!r.state) { notice = 'Already paid — no second payment was made.'; render(); return; }
    notice = 'Bill paid — one linked transaction added.';
    commit(r.state);
  },
  contribute: (goalId) => openEntryModal(null, { type: 'goalTransfer', goalId }),
  logInstallment: () => {
    const debt = state.debts[0];
    const r = payDebt(state, debt.id, debt.installment);
    if (r.error) { notice = r.error; render(); return; }
    notice = 'Installment logged: debt down by one payment, counted once.';
    commit(r.state);
  },
  applyScenario: () => {
    const sc = state.scenarioA;
    const r = editLimit(state, 'groceries', sc.groceriesLimit);
    if (r.error) { notice = r.error; render(); return; }
    const next = structuredClone(r.state);
    next.goals.find((g) => g.id === 'emergency').monthlyTarget = sc.emergencyMonthly;
    notice = 'Scenario A applied. November cash unchanged.';
    commit(next);
  },
  editLimit: (catId, limit) => { const r = editLimit(state, catId, limit); if (r.error) notice = r.error; else commit(r.state); },
  moveMoney: (fromId, toId, amount) => { const r = moveMoney(state, fromId, toId, amount); if (r.error) notice = r.error; else commit(r.state); },
  applyState: (next) => commit(next),
  exportJSON: () => {
    if (!storageMod) return;
    const blob = new Blob([storageMod.exportJSON(state)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'saku-serambi-backup.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  importJSON: (text) => {
    if (!storageMod) return;
    const r = storageMod.importJSON(store, text);
    if (r.error) { notice = r.error; render(); return; }
    notice = 'Backup imported.';
    commit(r.state);
  },
  resetDemo: () => {
    if (!storageMod || !confirm('Reset the demo? All changes will be lost.')) return;
    state = storageMod.resetDemo(store).state; saveError = ''; notice = 'Demo reset to the November baseline.';
    render();
  },
};

function ctx() { return { state, actions, notice, saveError }; }

// ---- Entry modal (add / edit) ----
function entryFormHTML(tx, preset) {
  const t = tx || { date: '2026-11-27', type: (preset && preset.type) || 'expense', categoryId: 'groceries', goalId: (preset && preset.goalId) || 'emergency', description: '', amount: '' };
  const catOpts = state.categories.map((c) => `<option value="${c.id}"${t.categoryId === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
  const goalOpts = state.goals.map((g) => `<option value="${g.id}"${t.goalId === g.id ? ' selected' : ''}>${esc(g.name)}</option>`).join('');
  return `<form id="entry-form" data-edit="${tx ? tx.id : ''}">
    <label>Date <input type="date" name="date" value="${t.date}" min="2026-11-01" max="2026-11-30" required></label>
    <label>Type <select name="type" id="entry-type">
      <option value="expense"${t.type === 'expense' ? ' selected' : ''}>Expense</option>
      <option value="income"${t.type === 'income' ? ' selected' : ''}>Income</option>
      <option value="goalTransfer"${t.type === 'goalTransfer' ? ' selected' : ''}>Goal Transfer</option>
    </select></label>
    <label data-field="category">Category <select name="categoryId">${catOpts}</select></label>
    <label data-field="goal">Savings goal <select name="goalId">${goalOpts}</select></label>
    <label>Description <input type="text" name="description" maxlength="120" value="${esc(t.description)}" placeholder="e.g. Warung — daily groceries" required></label>
    <label>Amount (Rp) <input type="number" name="amount" min="1" max="1000000000" step="1" value="${t.amount}" placeholder="50000" required></label>
    <p class="form-error" id="entry-error" role="alert"></p>
    <div class="form-actions"><button type="submit">${tx ? 'Save changes' : 'Add Entry'}</button>
    <button type="button" data-action="close-modal">Cancel</button></div></form>`;
}

function openEntryModal(tx, preset) {
  modalRoot.innerHTML = `<div class="modal-backdrop" data-action="close-modal"><div class="modal" role="dialog" aria-label="${tx ? 'Edit entry' : 'Add entry'}" onclick="event.stopPropagation()">
    <h2>${tx ? 'Edit entry' : 'Add entry'}</h2>${entryFormHTML(tx, preset)}</div></div>`;
  const typeSel = document.getElementById('entry-type');
  const catField = modalRoot.querySelector('[data-field="category"]');
  const goalField = modalRoot.querySelector('[data-field="goal"]');
  const sync = () => {
    const v = typeSel.value;
    catField.style.display = v === 'expense' ? '' : 'none';
    goalField.style.display = v === 'goalTransfer' ? '' : 'none';
  };
  typeSel.addEventListener('change', sync); sync();
  modalRoot.querySelector('input[name="date"]').focus();
}

function closeModal() { modalRoot.innerHTML = ''; }

// ---- Home ----
function moneyMapHTML() {
  const map = moneyMap(state);
  const bar = map.segments.map((s, i) => `<span class="map-seg seg-${i}" style="width:${s.pct.toFixed(2)}%"></span>`).join('');
  const chips = map.segments.map((s, i) => `<li><i class="dot seg-${i}"></i>${esc(s.label)} <b>${fmtRp(s.amount)}</b> · ${fmtPct(s.pct)}</li>`).join('');
  const label = map.segments.map((s) => `${s.label} ${fmtPct(s.pct)}`).join(', ');
  return `<section class="card map" aria-label="Full-income money map">
    <h2>Money Map — where ${fmtRp(map.income)} goes</h2>
    <div class="map-bar" role="img" aria-label="${label}">${bar}</div>
    <ul class="map-legend">${chips}</ul></section>`;
}

function renderHome() {
  const t = totals(state);
  const due = state.bills.filter((b) => !isBillPaid(state, b.id));
  const paid = state.bills.filter((b) => isBillPaid(state, b.id));
  const watch = [...state.categories]
    .filter((c) => ['groceries', 'transport', 'utilities', 'household', 'leisure', 'healthcare'].includes(c.id))
    .sort((a, b) => categorySpent(state, b.id) - categorySpent(state, a.id)).slice(0, 3);
  const goals = state.goals.map((g) => {
    const plan = goalPlan(state, g);
    const pct = Math.round((plan.balance / g.target) * 100);
    return `<div class="goal"><div class="goal-head"><b>${esc(g.name)}</b><span>${fmtCompact(plan.balance)} / ${fmtCompact(g.target)} · ${pct}%</span></div>
      <div class="bar"><span style="width:${pct}%"></span></div>
      <p class="goal-meta">ETA ${plan.finish} · ${plan.transfers} transfers · last ${fmtRp(plan.lastTransfer)}</p>
      <button type="button" data-action="contribute" data-goal="${g.id}">Contribute</button></div>`;
  }).join('');
  const debt = state.debts[0];
  return `
  <header class="page-head"><div><h1>November 2026 Household Desk</h1>
    <p class="sub">Arif &amp; Maya · Rupiah Household (IDR) · through 27 Nov 2026</p></div>
    <div class="head-actions"><button type="button" class="primary" data-action="add">+ Add Entry</button>
    <a class="btn" href="#review">Review Report</a></div></header>
  ${notice ? '<p class="notice" role="status">' + esc(notice) + '</p>' : ''}
  ${saveError ? '<p class="error-banner" role="alert">' + esc(saveError) + '</p>' : ''}
  <section class="hero" aria-label="Cash overview">
    <div class="hero-main"><span class="kpi-label">Operating Cash Left</span>
      <strong>${fmtRp(t.cashLeft)}</strong>
      <span class="equation">${fmtCompact(t.income)} − ${fmtCompact(t.expenses)} − ${fmtCompact(t.transfers)}</span></div>
    <div class="hero-side"><span class="kpi-label">Remaining Envelopes</span><strong>${fmtRp(t.remainingEnvelopes)}</strong></div>
    <div class="hero-side"><span class="kpi-label">Unallocated Buffer</span><strong>${fmtRp(t.buffer)}</strong></div>
  </section>
  ${moneyMapHTML()}
  <div class="grid-2">
    <section class="card" aria-label="Bills">
      <h2>Upcoming &amp; Paid Bills <span class="meta">${t.billsPaid}/${t.billsTotal} Paid · ${fmtCompact(t.billsPaidAmount)}</span></h2>
      ${due.map((b) => '<div class="due-row"><div><b>' + esc(b.name) + (b.sub ? ' (' + esc(b.sub) + ')' : '') + '</b><span>Due ' + fmtDate(b.due) + ' · ' + fmtRp(b.amount) + '</span></div><button type="button" class="primary" data-action="pay-bill" data-bill="' + b.id + '">Pay ' + fmtCompact(b.amount) + '</button></div>').join('')}
      <ul class="paid-list">${paid.slice(0, 3).map((b) => '<li>' + esc(b.name) + ' <span class="badge-paid">Paid</span> <span>' + fmtRp(b.amount) + '</span></li>').join('')}</ul>
      <h3>Top Envelopes Watch</h3>
      <ul class="watch-list">${watch.map((c) => '<li><span>' + esc(c.name) + '</span><span class="bar"><span style="width:' + Math.min(100, Math.round((categorySpent(state, c.id) / c.limit) * 100)) + '%"></span></span><b>' + fmtCompact(categorySpent(state, c.id)) + ' / ' + fmtCompact(c.limit) + '</b></li>').join('')}</ul>
    </section>
    <section class="card" aria-label="Savings goals">
      <h2>Savings Goals <span class="meta">${fmtCompact(t.goalsSaved)} / ${fmtCompact(t.goalsTarget)}</span></h2>
      ${goals}
      <div class="debt-strip"><b>${esc(debt.name)}</b><span>${fmtCompact(debtRemaining(state, debt))} left · ${debtPaymentsLeft(state, debt)} payments · 0% APR</span>
      <button type="button" data-action="log-installment">Log Installment</button></div>
    </section>
  </div>
  <footer class="page-foot"><p>${esc(state.meta.datasetText)}</p>
    <p>Saved locally · ${t.txCount} entries · Savings Rate ${fmtPct(t.savingsRate * 100)}</p></footer>`;
}

// ---- Router ----
async function render() {
  const hash = location.hash || '#home';
  const route = hash.slice(1).split('/')[0] || 'home';
  setActiveNav(route);
  if (route === 'plan') { const m = await import('./planner.js'); view.innerHTML = m.renderPlan(ctx()); if (m.bindPlan) m.bindPlan(ctx()); }
  else if (route === 'activity') { const m = await import('./activity.js'); view.innerHTML = m.renderActivity(ctx()); if (m.bindActivity) m.bindActivity(ctx()); }
  else if (route === 'review') { const m = await import('./reports.js'); view.innerHTML = m.renderReview(ctx()); if (m.bindReview) m.bindReview(ctx()); }
  else view.innerHTML = renderHome();
  notice = '';
  const sub = hash.slice(1).split('/')[1];
  if (sub) document.getElementById(sub)?.scrollIntoView();
  window.scrollTo(0, 0);
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (a === 'add') actions.addEntry();
  else if (a === 'pay-bill') actions.payBill(el.dataset.bill);
  else if (a === 'contribute') actions.contribute(el.dataset.goal);
  else if (a === 'log-installment') actions.logInstallment();
  else if (a === 'edit-entry') actions.editEntry(el.dataset.id);
  else if (a === 'delete-entry') actions.deleteEntry(el.dataset.id);
  else if (a === 'close-modal') closeModal();
  else if (a === 'export') actions.exportJSON();
  else if (a === 'reset') actions.resetDemo();
  else if (a === 'apply-scenario') actions.applyScenario();
});

document.addEventListener('submit', (e) => {
  const form = e.target;
  if (form.id !== 'entry-form') return;
  e.preventDefault();
    const fd = new FormData(form);
    const tx = {
      date: String(fd.get('date')), type: String(fd.get('type')),
      categoryId: String(fd.get('categoryId') || ''), goalId: String(fd.get('goalId') || ''),
      description: String(fd.get('description') || '').trim(),
      amount: Number(fd.get('amount')),
    };
    if (tx.type !== 'expense') delete tx.categoryId;
    if (tx.type !== 'goalTransfer') delete tx.goalId;
    const editId = form.dataset.edit;
    const r = editId ? updateTransaction(state, editId, tx) : addTransaction(state, tx);
    if (r.error) { document.getElementById('entry-error').textContent = r.error; return; }
    closeModal(); commit(r.state);
});

window.addEventListener('hashchange', render);

// Boot: load the saved state if there is one, then render.
(async () => {
  try {
    storageMod = await import('./storage.js');
    store = window.localStorage;
    const loaded = storageMod.loadState(store);
    if (loaded.state) state = loaded.state;
    else if (loaded.error) saveError = loaded.error;
  } catch (e) { saveError = 'Saved data could not be read.'; }
  render();
})();
