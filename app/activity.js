// Saku Serambi Activity page — add/edit/delete transaction form, multi-filter,
// 40-row ledger table, Bills Tracker. Every figure derives from the ledger.
import { totals, fmtRp, fmtDate, isBillPaid, addTransaction } from './ledger.js';

const filters = { q: '', type: 'all', category: 'all', date: '' };
let ctxRef = null;

function typeLabel(t) { return t === 'income' ? 'Income' : t === 'expense' ? 'Expense' : 'Goal Transfer'; }

function sortedTx(state) {
  const rank = { income: 0, goalTransfer: 1, expense: 2 };
  return [...state.transactions].sort((a, b) => rank[a.type] - rank[b.type] || (a.date < b.date ? 1 : -1));
}

function filteredTx(state) {
  return sortedTx(state).filter((t) => {
    if (filters.type !== 'all' && t.type !== filters.type) return false;
    if (filters.category !== 'all' && t.categoryId !== filters.category) return false;
    if (filters.date && t.date !== filters.date) return false;
    if (filters.q && !`${t.description} ${t.amount}`.toLowerCase().includes(filters.q)) return false;
    return true;
  });
}

function rowHTML(t, state) {
  const cat = t.categoryId ? state.categories.find((c) => c.id === t.categoryId) : null;
  const goal = t.goalId ? state.goals.find((g) => g.id === t.goalId) : null;
  const sign = t.type === 'income' ? '+' : t.type === 'expense' ? '−' : '→';
  return `<tr><td>${fmtDate(t.date)}</td><td>${t.description}</td><td>${cat ? cat.name : goal ? goal.name : '—'}</td>
    <td><span class="type-${t.type}">${typeLabel(t.type)}</span></td>
    <td class="num">${sign}${fmtRp(t.amount)}</td>
    <td><button type="button" class="link-btn" data-action="edit-entry" data-id="${t.id}">Edit</button>
    <button type="button" class="link-btn danger" data-action="delete-entry" data-id="${t.id}">Delete</button></td></tr>`;
}

function renderRows(state) {
  const list = filteredTx(state);
  const body = document.getElementById('ledger-body');
  const foot = document.getElementById('ledger-foot');
  if (!body) return;
  body.innerHTML = list.map((t) => rowHTML(t, state)).join('') || '<tr><td colspan="6">No entries match the filters.</td></tr>';
  const shown = list.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
  foot.textContent = `Showing ${list.length} of ${state.transactions.length} · Displayed expenses: ${fmtRp(shown)}`;
}

export function renderActivity(ctx) {
  ctxRef = ctx;
  const { state } = ctx;
  const t = totals(state);
  const catOpts = state.categories.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
  const goalOpts = state.goals.map((g) => `<option value="${g.id}">${g.name}</option>`).join('');
  const bills = state.bills.map((b) => {
    const paid = isBillPaid(state, b.id);
    return '<li><span>' + b.name + (b.sub ? ' (' + b.sub + ')' : '') + ' · Due ' + fmtDate(b.due) + '</span>'
      + (paid ? '<span class="badge-paid">Paid</span>' : '<button type="button" class="primary" data-action="pay-bill" data-bill="' + b.id + '">Mark Paid</button>')
      + '<b>' + fmtRp(b.amount) + '</b></li>';
  }).join('');
  return `
  <header class="page-head"><div><h1>Activity &amp; Bills Ledger</h1>
    <p class="sub">${t.txCount} entries · Income ${fmtRp(t.income)} · Expenses ${fmtRp(t.expenses)} · Transfers ${fmtRp(t.transfers)}</p></div>
    <div class="head-actions"><button type="button" class="primary" data-action="add">+ Add Entry</button></div></header>
  ${ctx.notice ? '<p class="notice" role="status">' + ctx.notice + '</p>' : ''}
  ${ctx.saveError ? '<p class="error-banner" role="alert">' + ctx.saveError + '</p>' : ''}
  <section class="card add-card" aria-label="Add entry">
    <form id="activity-add-form">
      <label>Date <input type="date" name="date" value="2026-11-27" min="2026-11-01" max="2026-11-30" required></label>
      <label>Type <select name="type" id="act-type">
        <option value="expense">Expense</option><option value="income">Income</option><option value="goalTransfer">Goal Transfer</option>
      </select></label>
      <label data-field="category">Category <select name="categoryId">${catOpts}</select></label>
      <label data-field="goal">Savings goal <select name="goalId">${goalOpts}</select></label>
      <label>Description <input type="text" name="description" maxlength="120" placeholder="e.g. Warung — daily groceries" required></label>
      <label>Amount (Rp) <input type="number" name="amount" min="1" max="1000000000" step="1" placeholder="50000" required></label>
      <button type="submit" class="primary">Add Entry</button>
      <span class="form-error" id="act-error" role="alert"></span>
    </form>
    <div class="filter-bar" role="search">
      <label>Search <input type="search" id="flt-q" value="${filters.q}" placeholder="Search entries"></label>
      <label>Type <select id="flt-type"><option value="all">All types</option><option value="income">Income</option><option value="expense">Expense</option><option value="goalTransfer">Goal Transfer</option></select></label>
      <label>Category <select id="flt-cat"><option value="all">All categories</option>${catOpts}</select></label>
      <label>Date <input type="date" id="flt-date" value="${filters.date}"></label>
    </div>
  </section>
  <div class="grid-2 activity-grid">
    <section class="card" aria-label="Ledger">
      <div class="ledger-scroll"><table class="ledger-table"><thead><tr><th scope="col">Date</th><th scope="col">Description</th><th scope="col">Category</th><th scope="col">Type</th><th scope="col">Amount</th><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
      <tbody id="ledger-body"></tbody></table></div>
      <p class="fine" id="ledger-foot"></p>
    </section>
    <section class="card" aria-label="Bills tracker">
      <h2>Bills Tracker <span class="meta">${t.billsPaid} of ${t.billsTotal} bills paid · ${fmtRp(t.billsPaidAmount)} / ${fmtRp(t.billsDueAmount)}</span></h2>
      <ul class="bills-list">${bills}</ul>
    </section>
  </div>`;
}

export function bindActivity(ctx) {
  const view = document.getElementById('view');
  renderRows(ctx.state);
  const typeSel = view.querySelector('#act-type');
  const sync = () => {
    view.querySelector('[data-field="category"]').style.display = typeSel.value === 'expense' ? '' : 'none';
    view.querySelector('[data-field="goal"]').style.display = typeSel.value === 'goalTransfer' ? '' : 'none';
  };
  typeSel.addEventListener('change', sync); sync();
  const form = view.querySelector('#activity-add-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const tx = {
      date: String(fd.get('date')), type: String(fd.get('type')),
      categoryId: String(fd.get('categoryId') || ''), goalId: String(fd.get('goalId') || ''),
      description: String(fd.get('description') || '').trim(), amount: Number(fd.get('amount')),
    };
    if (tx.type !== 'expense') delete tx.categoryId;
    if (tx.type !== 'goalTransfer') delete tx.goalId;
    const r = addTransaction(ctx.state, tx);
    if (r.error) { view.querySelector('#act-error').textContent = r.error; return; }
    ctx.actions.applyState(r.state);
  });
  const q = view.querySelector('#flt-q'), ty = view.querySelector('#flt-type'),
    cat = view.querySelector('#flt-cat'), dt = view.querySelector('#flt-date');
  ty.value = filters.type; cat.value = filters.category;
  q.addEventListener('input', () => { filters.q = q.value.trim().toLowerCase(); renderRows(ctxRef.state); });
  ty.addEventListener('change', () => { filters.type = ty.value; renderRows(ctxRef.state); });
  cat.addEventListener('change', () => { filters.category = cat.value; renderRows(ctxRef.state); });
  dt.addEventListener('change', () => { filters.date = dt.value; renderRows(ctxRef.state); });
}
