// Saku Serambi Plan page — editable envelopes, Move Money, funded What-if
// simulator (Canonical Scenario A), savings goals, linked debt payoff.
// Every figure is derived from the ledger state.
import { categorySpent, categoryLeft, goalPlan, scenarioA, debtRemaining, debtPaymentsLeft, unallocatedBuffer, fmtRp, fmtCompact } from './ledger.js';

function envelopeRows(state) {
  return state.categories.map((c) => {
    const spent = categorySpent(state, c.id), left = categoryLeft(state, c);
    const pct = c.limit > 0 ? Math.min(100, Math.round((spent / c.limit) * 100)) : 0;
    return `<tr><th scope="row">${c.name}</th>
      <td class="num limit-cell" data-cat="${c.id}">${fmtRp(c.limit)}</td>
      <td class="num">${fmtRp(spent)}</td>
      <td class="num ${left < 0 ? 'over' : ''}">${fmtRp(left)}</td>
      <td><span class="bar"><span style="width:${pct}%"></span></span></td>
      <td><button type="button" class="link-btn" data-edit-cat="${c.id}">Edit</button></td></tr>`;
  }).join('');
}

function goalsHTML(state, actions) {
  return state.goals.map((g) => {
    const plan = goalPlan(state, g);
    const pct = Math.round((plan.balance / g.target) * 100);
    return `<div class="goal"><div class="goal-head"><b>${g.name}</b><span>${fmtCompact(plan.balance)} / ${fmtCompact(g.target)} · ${pct}%</span></div>
      <div class="bar"><span style="width:${pct}%"></span></div>
      <p class="goal-meta">${fmtRp(g.monthlyTarget)}/mo · ETA ${plan.finish} · ${plan.transfers} transfers · last ${fmtRp(plan.lastTransfer)}</p>
      <button type="button" data-action="contribute" data-goal="${g.id}">Contribute</button></div>`;
  }).join('');
}

export function renderPlan(ctx) {
  const { state } = ctx;
  const sc = scenarioA(state);
  const t = state.categories.reduce((a, c) => ({ p: a.p + c.limit, s: a.s + categorySpent(state, c.id), l: a.l + categoryLeft(state, c) }), { p: 0, s: 0, l: 0 });
  const debt = state.debts[0];
  const groceriesNow = state.categories.find((c) => c.id === 'groceries').limit;
  const emergencyNow = state.goals.find((g) => g.id === 'emergency').monthlyTarget;
  const savingsNow = state.goals.reduce((a, g) => a + g.monthlyTarget, 0);
  const opts = state.categories.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
  const deficit = sc.plannedBuffer < 0;
  return `
  <header class="page-head"><div><h1>Household Plan — November 2026</h1>
    <p class="sub">9 envelopes · funded simulator · goals &amp; debt, all live from the ledger</p></div>
    <div class="head-actions"><a class="btn" href="#plan/move-money-form">Move Money</a>
    <a class="btn" href="#plan/goals">Goals</a><a class="btn" href="#plan/debt">Debt</a></div></header>
  ${ctx.notice ? '<p class="notice" role="status">' + ctx.notice + '</p>' : ''}
  ${ctx.saveError ? '<p class="error-banner" role="alert">' + ctx.saveError + '</p>' : ''}
  <div class="grid-2 plan-grid">
    <section class="card" id="envelopes" aria-label="Editable envelopes">
      <h2>Envelopes <span class="meta">${fmtRp(t.p)} planned</span></h2>
      <table class="env-table"><thead><tr><th scope="col">Envelope</th><th scope="col">Planned</th><th scope="col">Spent</th><th scope="col">Left</th><th scope="col">Use</th><th scope="col"><span class="visually-hidden">Edit</span></th></tr></thead>
      <tbody>${envelopeRows(state)}</tbody>
      <tfoot><tr><th scope="row">Total</th><td class="num">${fmtRp(t.p)}</td><td class="num">${fmtRp(t.s)}</td><td class="num">${fmtRp(t.l)}</td><td></td><td></td></tr></tfoot></table>
      <form id="move-money-form" class="move-form">
        <label>Move <select name="fromId">${opts}</select></label>
        <span aria-hidden="true">→</span>
        <label>to <select name="toId">${opts}</select></label>
        <label>Amount (Rp) <input type="number" name="amount" min="1" step="1" value="100000" required></label>
        <button type="submit">Move Money</button>
      </form>
    </section>
    <div class="stack">
      <section class="card" id="whatif" aria-label="Funded what-if simulator">
        <h2>Funded What-if Simulator <span class="meta">Scenario A</span></h2>
        <ul class="whatif-list">
          <li>Groceries <b>${fmtRp(groceriesNow)} → ${fmtRp(sc.groceriesLimit)}</b> (−${fmtRp(groceriesNow - sc.groceriesLimit)}/mo)</li>
          <li>Emergency transfer <b>${fmtRp(emergencyNow)} → ${fmtRp(sc.emergencyMonthly)}/mo</b> (+${fmtRp(sc.emergencyMonthly - emergencyNow)}/mo)</li>
          <li>Total monthly savings <b>${fmtRp(savingsNow)} → ${fmtRp(sc.totalSavingsMonthly)}/mo</b></li>
          <li>Emergency ETA <b>${sc.baselineEta} → ${sc.emergencyEta}</b> · ${sc.emergencyTransfers} transfers · last ${fmtRp(sc.emergencyLast)}</li>
          <li>Planned monthly buffer <b>${fmtRp(unallocatedBuffer(state))} → ${fmtRp(sc.plannedBuffer)}/mo</b></li>
        </ul>
        ${deficit ? '<p class="error-banner" role="alert">Deficit warning: this plan spends more than the buffer covers.</p>' : ''}
        <p class="fine">November cash is unchanged: ${fmtRp(sc.novemberCashUnchanged)}. Scenario A is a December 2026 plan, not a November transaction.</p>
        <button type="button" class="primary" data-action="apply-scenario">Apply Next-Month Plan</button>
      </section>
      <section class="card" id="goals" aria-label="Savings goals">${goalsHTML(state)}</section>
      <section class="card debt-card" id="debt" aria-label="Linked debt payoff">
        <h2>Linked Debt Payoff</h2>
        <p><b>${debt.name} · 0% APR</b> — ${fmtRp(debtRemaining(state, debt))} left · ${debtPaymentsLeft(state, debt)} installments of ${fmtRp(debt.installment)} · ${debt.schedule}</p>
        <div class="bar"><span style="width:${Math.round(((debt.openingBalance - debtRemaining(state, debt)) / debt.openingBalance) * 100)}%"></span></div>
        <button type="button" data-action="log-installment">Log Installment</button>
      </section>
    </div>
  </div>`;
}

export function bindPlan(ctx) {
  const view = document.getElementById('view');
  view.querySelectorAll('[data-edit-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const catId = btn.dataset.editCat;
      const cell = view.querySelector(`.limit-cell[data-cat="${catId}"]`);
      const cat = ctx.state.categories.find((c) => c.id === catId);
      cell.innerHTML = `<form class="limit-form"><label><span class="visually-hidden">New limit for ${cat.name}</span><input type="number" name="limit" min="0" step="1" value="${cat.limit}" required></label><button type="submit">Save</button></form>`;
      const form = cell.querySelector('.limit-form');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        ctx.actions.editLimit(catId, Number(new FormData(form).get('limit')));
      });
      cell.querySelector('input').focus();
      cell.querySelector('input').select();
    });
  });
  const move = view.querySelector('#move-money-form');
  if (move) move.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(move);
    ctx.actions.moveMoney(String(fd.get('fromId')), String(fd.get('toId')), Number(fd.get('amount')));
  });
}
