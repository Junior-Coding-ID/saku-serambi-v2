// Saku Serambi ledger — the single source of truth. Pure functions over a
// plain state object; every figure derives from state.transactions.
import { SEED } from './seed-data.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function createState(seed = SEED) { return structuredClone(seed); }
function clone(s) { return structuredClone(s); }
function sumTx(s, pred) { let n = 0; for (const t of s.transactions) if (pred(t)) n += t.amount; return n; }
export function totalIncome(s) { return sumTx(s, (t) => t.type === 'income'); }
export function totalExpenses(s) { return sumTx(s, (t) => t.type === 'expense'); }
export function totalTransfers(s) { return sumTx(s, (t) => t.type === 'goalTransfer'); }
export function categorySpent(s, id) { return sumTx(s, (t) => t.type === 'expense' && t.categoryId === id); }
export function categoryLeft(s, c) { return c.limit - categorySpent(s, c.id); }
// A bill is paid exactly when one expense transaction carries its billId,
// so no paid flag can go stale and a duplicate payment is impossible.
export function isBillPaid(s, id) { return s.transactions.some((t) => t.billId === id); }
export function unpaidBillsFor(s, id) {
  let n = 0; for (const b of s.bills) if (b.categoryId === id && !isBillPaid(s, b.id)) n += b.amount; return n;
}
export function categoryReserve(s, c) { return Math.max(0, categoryLeft(s, c), unpaidBillsFor(s, c.id)); }
export function remainingEnvelopes(s) { return s.categories.reduce((a, c) => a + Math.max(0, categoryLeft(s, c)), 0); }
export function overspentTotal(s) { return s.categories.reduce((a, c) => a + Math.max(0, -categoryLeft(s, c)), 0); }
export function unallocatedBuffer(s) {
  const cash = totalIncome(s) - totalExpenses(s) - totalTransfers(s);
  return cash - s.categories.reduce((a, c) => a + categoryReserve(s, c), 0);
}
export function goalBalance(s, g) { return g.openingBalance + sumTx(s, (t) => t.type === 'goalTransfer' && t.goalId === g.id); }
export function debtRemaining(s, d) { return Math.max(0, d.openingBalance - sumTx(s, (t) => t.type === 'expense' && t.debtId === d.id)); }
export function debtPaymentsLeft(s, d) { const l = debtRemaining(s, d); return l <= 0 ? 0 : Math.ceil(l / d.installment); }
// lastTransfer is never Rp0 when the remainder divides evenly.
export function partialTransfer(remaining, monthly) {
  if (remaining <= 0 || monthly <= 0) return { transfers: 0, lastTransfer: 0 };
  const transfers = Math.ceil(remaining / monthly);
  return { transfers, lastTransfer: remaining - (transfers - 1) * monthly };
}
export function monthLabel(base, add) {
  const [y, m] = base.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + add, 1));
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function goalPlan(s, g) {
  const balance = goalBalance(s, g);
  const remaining = Math.max(0, g.target - balance);
  const plan = partialTransfer(remaining, g.monthlyTarget);
  return { ...plan, balance, remaining, finish: plan.transfers ? monthLabel(s.activeMonth, plan.transfers) : null };
}
export function historySeries(s) {
  const live = { month: 'Nov 2026*', income: totalIncome(s), expenses: totalExpenses(s), savings: totalTransfers(s), cashLeft: totalIncome(s) - totalExpenses(s) - totalTransfers(s) };
  return [...s.history, live];
}
// Full-income Money Map: five segments from total income, summing to 100%.
export function moneyMap(s) {
  const income = totalIncome(s), expenses = totalExpenses(s), savings = totalTransfers(s);
  const unpaid = s.bills.reduce((a, b) => a + (isBillPaid(s, b.id) ? 0 : b.amount), 0);
  const nonBill = remainingEnvelopes(s) - unpaid, buffer = unallocatedBuffer(s);
  const seg = (label, v) => ({ label, amount: v, pct: income > 0 ? (v / income) * 100 : 0 });
  const segments = [seg('Expenses spent', expenses), seg('Savings transfers', savings), seg('Remaining non-bill envelopes', nonBill), seg('Reserved unpaid bill', unpaid), seg('Unallocated Buffer', buffer)];
  return { income, segments, totalPct: segments.reduce((a, x) => a + x.pct, 0) };
}
export function totals(s) {
  const income = totalIncome(s), expenses = totalExpenses(s), transfers = totalTransfers(s);
  return {
    income, expenses, transfers, cashLeft: income - expenses - transfers,
    remainingEnvelopes: remainingEnvelopes(s), overspent: overspentTotal(s), buffer: unallocatedBuffer(s),
    savingsRate: income > 0 ? transfers / income : 0,
    billsPaid: s.bills.filter((b) => isBillPaid(s, b.id)).length, billsTotal: s.bills.length,
    billsPaidAmount: s.bills.reduce((a, b) => a + (isBillPaid(s, b.id) ? b.amount : 0), 0),
    billsDueAmount: s.bills.reduce((a, b) => a + b.amount, 0),
    goalsSaved: s.goals.reduce((a, g) => a + goalBalance(s, g), 0),
    goalsTarget: s.goals.reduce((a, g) => a + g.target, 0), txCount: s.transactions.length,
  };
}
// Canonical Scenario A, computed from its locked inputs. November cash is untouched.
export function scenarioA(s) {
  const sc = s.scenarioA, em = s.goals.find((g) => g.id === 'emergency');
  const remaining = Math.max(0, em.target - goalBalance(s, em));
  const plan = partialTransfer(remaining, sc.emergencyMonthly);
  const groceries = s.categories.find((c) => c.id === 'groceries');
  const freed = groceries.limit - sc.groceriesLimit, extra = sc.emergencyMonthly - em.monthlyTarget;
  return {
    groceriesLimit: sc.groceriesLimit, emergencyMonthly: sc.emergencyMonthly,
    totalSavingsMonthly: sc.emergencyMonthly + sc.schoolMonthly,
    plannedBuffer: unallocatedBuffer(s) - (extra - freed),
    emergencyTransfers: plan.transfers, emergencyLast: plan.lastTransfer,
    emergencyEta: plan.transfers ? monthLabel(s.activeMonth, plan.transfers) : null,
    baselineEta: monthLabel(s.activeMonth, partialTransfer(remaining, em.monthlyTarget).transfers),
    novemberCashUnchanged: totalIncome(s) - totalExpenses(s) - totalTransfers(s),
  };
}
export function validateTransaction(tx, s) {
  if (!tx || typeof tx !== 'object') return 'Transaction is not an object.';
  if (!['income', 'expense', 'goalTransfer'].includes(tx.type)) return 'Type must be Income, Expense or Goal Transfer.';
  if (!Number.isInteger(tx.amount) || tx.amount <= 0) return 'Amount must be a positive whole number of rupiah.';
  if (tx.amount > 1000000000) return 'Amount is too large.';
  if (typeof tx.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(tx.date) || Number.isNaN(Date.parse(tx.date + 'T00:00:00Z'))) return 'Date must be a valid calendar date.';
  if (typeof tx.description !== 'string' || tx.description.trim().length === 0) return 'Description is required.';
  if (tx.description.length > 120) return 'Description is too long.';
  if (tx.type === 'expense' && !s.categories.some((c) => c.id === tx.categoryId)) return 'Choose a valid category.';
  if (tx.type === 'goalTransfer' && !s.goals.some((g) => g.id === tx.goalId)) return 'Choose a valid savings goal.';
  if (tx.billId && !s.bills.some((b) => b.id === tx.billId)) return 'Unknown bill.';
  if (tx.debtId && !s.debts.some((d) => d.id === tx.debtId)) return 'Unknown debt.';
  return null;
}
function nextId(s) { let n = s.transactions.length + 1; while (s.transactions.some((t) => t.id === `u${n}`)) n += 1; return `u${n}`; }
// Mutations return a NEW state (the old one is untouched) or { error }.
export function addTransaction(s, tx) {
  const err = validateTransaction(tx, s); if (err) return { error: err };
  const next = clone(s); next.transactions.push({ ...tx, id: tx.id || nextId(next) }); return { state: next };
}
export function updateTransaction(s, id, patch) {
  const found = s.transactions.find((t) => t.id === id); if (!found) return { error: 'Transaction not found.' };
  const merged = { ...found, ...patch, id }; const err = validateTransaction(merged, s); if (err) return { error: err };
  const next = clone(s); next.transactions = next.transactions.map((t) => (t.id === id ? merged : t)); return { state: next };
}
export function deleteTransaction(s, id) {
  if (!s.transactions.some((t) => t.id === id)) return { error: 'Transaction not found.' };
  const next = clone(s); next.transactions = next.transactions.filter((t) => t.id !== id); return { state: next };
}
// Paying a bill writes exactly ONE linked expense transaction; a second payment is refused.
export function markBillPaid(s, billId, date = '2026-11-28') {
  const bill = s.bills.find((b) => b.id === billId); if (!bill) return { error: 'Bill not found.' };
  if (isBillPaid(s, billId)) return { error: null, state: null };
  const tx = { date, type: 'expense', categoryId: bill.categoryId, billId: bill.id, description: bill.sub ? `${bill.name} (${bill.sub})` : bill.name, amount: bill.amount };
  if (bill.debtId) tx.debtId = bill.debtId;
  return addTransaction(s, tx);
}
export function contributeGoal(s, goalId, amount, date = '2026-11-27') {
  const goal = s.goals.find((g) => g.id === goalId); if (!goal) return { error: 'Goal not found.' };
  return addTransaction(s, { date, type: 'goalTransfer', goalId, description: `Transfer to ${goal.name}`, amount });
}
export function payDebt(s, debtId, amount, date = '2026-11-27') {
  const debt = s.debts.find((d) => d.id === debtId); if (!debt) return { error: 'Debt not found.' };
  return addTransaction(s, { date, type: 'expense', categoryId: 'debt', debtId, description: `${debt.name} — principal payment`, amount });
}
export function editLimit(s, categoryId, newLimit) {
  if (!Number.isInteger(newLimit) || newLimit < 0 || newLimit > 100000000) return { error: 'Limit must be a whole number of rupiah.' };
  if (!s.categories.some((c) => c.id === categoryId)) return { error: 'Category not found.' };
  const next = clone(s); next.categories.find((c) => c.id === categoryId).limit = newLimit; return { state: next };
}
export function moveMoney(s, fromId, toId, amount) {
  if (fromId === toId) return { error: 'Choose two different envelopes.' };
  if (!Number.isInteger(amount) || amount <= 0) return { error: 'Amount must be a positive whole number of rupiah.' };
  const from = s.categories.find((c) => c.id === fromId), to = s.categories.find((c) => c.id === toId);
  if (!from || !to) return { error: 'Category not found.' };
  if (from.limit - amount < 0) return { error: 'Not enough planned money in the source envelope.' };
  const next = clone(s);
  next.categories.find((c) => c.id === fromId).limit -= amount;
  next.categories.find((c) => c.id === toId).limit += amount;
  return { state: next };
}
// A JSON backup must validate whole before it may replace the state.
export function validateImport(data) {
  if (!data || typeof data !== 'object' || data.schemaVersion !== 1) return { error: 'Not a Saku Serambi backup (schemaVersion 1).' };
  if (!Array.isArray(data.transactions) || !Array.isArray(data.categories) || !Array.isArray(data.bills)) return { error: 'Backup is missing transactions, categories or bills.' };
  const probe = { ...createState(), ...data };
  for (const tx of data.transactions) { const err = validateTransaction(tx, probe); if (err) return { error: `Invalid transaction in backup: ${err}` }; }
  return { state: probe };
}
// Formatting: English chrome; Indonesian proper nouns stay in the data.
export function fmtRp(n) { return `Rp${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`; }
export function fmtCompact(n) {
  if (n >= 1000000) return `Rp${(n / 1000000).toFixed(2)}M`;
  if (n >= 1000) return `Rp${Math.round(n / 1000)}K`;
  return fmtRp(n);
}
export function fmtPct(x) { return `${x.toFixed(2)}%`; }
export function fmtDate(iso) { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; }
