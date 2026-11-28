// T03–T09, T12–T14 at the ledger level. All figures are the FINAL LOCK v2.2 baseline.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, totals, moneyMap, goalPlan, scenarioA, historySeries, partialTransfer,
  addTransaction, updateTransaction, deleteTransaction, markBillPaid, contributeGoal,
  payDebt, categorySpent, isBillPaid, validateTransaction,
} from '../app/ledger.js';

test('T03 baseline: 40 transactions, zero difference', () => {
  const s = createState();
  const t = totals(s);
  assert.equal(s.transactions.length, 40);
  assert.equal(t.income, 12500000);
  assert.equal(t.expenses, 8700000);
  assert.equal(t.transfers, 1500000);
  assert.equal(t.cashLeft, 2300000);
  assert.equal(t.remainingEnvelopes, 1800000);
  assert.equal(t.buffer, 500000);
  assert.equal(t.overspent, 0);
  assert.equal(t.savingsRate, 0.12);
  assert.equal(t.goalsSaved, 11400000);
  assert.equal(t.goalsTarget, 24000000);
  const map = moneyMap(s);
  assert.equal(map.totalPct, 100);
  assert.deepEqual(map.segments.map((x) => x.amount), [8700000, 1500000, 1470000, 330000, 500000]);
  assert.deepEqual(map.segments.map((x) => Number(x.pct.toFixed(2))), [69.6, 12, 11.76, 2.64, 4]);
});

test('T03 seed invariants: goal transfers equal monthly targets, bills 1:1, no misclassification', () => {
  const s = createState();
  for (const g of s.goals) {
    const sum = s.transactions.filter((t) => t.type === 'goalTransfer' && t.goalId === g.id).reduce((a, t) => a + t.amount, 0);
    assert.equal(sum, g.monthlyTarget, `${g.id} transfer must equal its monthly target`);
  }
  for (const b of s.bills) {
    const n = s.transactions.filter((t) => t.billId === b.id).length;
    assert.equal(n, isBillPaid(s, b.id) ? 1 : 0, `${b.id} must have exactly one linked transaction when paid, zero when unpaid`);
  }
  // Anti-BUG-15: every health description sits in the healthcare envelope.
  for (const t of s.transactions) {
    if (/apotek|apotik|asuransi|insurance|kesehatan/i.test(t.description)) assert.equal(t.categoryId, 'healthcare', t.id);
  }
  // Master table per category.
  const want = { housing: 3000000, groceries: 1780000, utilities: 720000, transport: 800000, education: 900000, healthcare: 190000, household: 310000, leisure: 250000, debt: 750000 };
  for (const [id, spent] of Object.entries(want)) assert.equal(categorySpent(s, id), spent, id);
});

test('T04 add expense Rp50,000 updates every aggregate', () => {
  const s = createState();
  const r = addTransaction(s, { date: '2026-11-27', type: 'expense', categoryId: 'groceries', description: 'Warung — daily groceries', amount: 50000 });
  assert.equal(r.error, undefined);
  const t = totals(r.state);
  assert.equal(t.txCount, 41);
  assert.equal(t.expenses, 8750000);
  assert.equal(t.cashLeft, 2250000);
  assert.equal(t.remainingEnvelopes, 1750000);
  assert.equal(categorySpent(r.state, 'groceries'), 1830000);
  assert.equal(s.transactions.length, 40, 'original state untouched');
});

test('T05 edit and delete update all aggregates', () => {
  const s = createState();
  const edited = updateTransaction(s, 't39', { amount: 100000 });
  assert.equal(totals(edited.state).expenses, 8690000);
  assert.equal(categorySpent(edited.state, 'healthcare'), 180000);
  const deleted = deleteTransaction(s, 't40');
  assert.equal(totals(deleted.state).expenses, 8620000);
  assert.equal(categorySpent(deleted.state, 'healthcare'), 110000);
  assert.equal(updateTransaction(s, 'nope', { amount: 1 }).error, 'Transaction not found.');
});

test('T06 pay Internet bill Rp330,000 is atomic (T06) and duplicate is refused (T07)', () => {
  const s = createState();
  const r = markBillPaid(s, 'bill-net');
  assert.equal(r.error, undefined);
  const t = totals(r.state);
  assert.equal(t.txCount, 41);
  assert.equal(t.expenses, 9030000);
  assert.equal(t.cashLeft, 1970000);
  assert.equal(t.remainingEnvelopes, 1470000);
  assert.equal(t.buffer, 500000, 'buffer stays Rp500,000');
  assert.equal(t.billsPaid, 7);
  assert.equal(categorySpent(r.state, 'utilities'), 1050000, 'utilities fully spent');
  const dup = markBillPaid(r.state, 'bill-net');
  assert.equal(dup.error, null);
  assert.equal(dup.state, null, 'second payment changes nothing');
  assert.equal(totals(r.state).expenses, 9030000);
  assert.equal(markBillPaid(s, 'bill-nope').error, 'Bill not found.');
});

test('T08 goal contribution updates balance, rate and ETA dynamically', () => {
  const s = createState();
  const r = contributeGoal(s, 'emergency', 100000);
  assert.equal(r.error, undefined);
  const t = totals(r.state);
  assert.equal(t.transfers, 1600000);
  assert.equal(t.savingsRate, 0.128);
  const plan = goalPlan(r.state, r.state.goals[0]);
  assert.equal(plan.balance, 9100000);
  assert.equal(plan.remaining, 8900000);
  assert.equal(plan.transfers, 9);
  assert.equal(plan.lastTransfer, 900000);
  assert.equal(plan.finish, 'Aug 2027');
});

test('T09 linked debt payment reduces debt exactly once, no double count', () => {
  const s = createState();
  const r = payDebt(s, 'debt-equip', 750000);
  assert.equal(r.error, undefined);
  const t = totals(r.state);
  assert.equal(t.txCount, 41);
  assert.equal(t.expenses, 9450000, 'one expense, counted once');
  const debt = r.state.debts[0];
  assert.equal(debt.openingBalance - 750000 - 750000, 5250000);
  assert.equal(r.state.transactions.filter((x) => x.debtId === 'debt-equip').length, 2, 'seed payment + this one');
});

test('T12 validation rejects bad data', () => {
  const s = createState();
  const bad = [
    [{ type: 'expense', categoryId: 'groceries', description: 'x', amount: 0, date: '2026-11-27' }, 'zero amount'],
    [{ type: 'expense', categoryId: 'groceries', description: 'x', amount: -5, date: '2026-11-27' }, 'negative amount'],
    [{ type: 'expense', categoryId: 'groceries', description: 'x', amount: 12.5, date: '2026-11-27' }, 'non-integer amount'],
    [{ type: 'expense', categoryId: 'nope', description: 'x', amount: 1, date: '2026-11-27' }, 'unknown category'],
    [{ type: 'expense', categoryId: 'groceries', description: '', amount: 1, date: '2026-11-27' }, 'empty description'],
    [{ type: 'expense', categoryId: 'groceries', description: 'x', amount: 1, date: '2026-13-40' }, 'invalid date'],
    [{ type: 'goalTransfer', goalId: 'nope', description: 'x', amount: 1, date: '2026-11-27' }, 'unknown goal'],
  ];
  for (const [tx, why] of bad) assert.ok(validateTransaction(tx, s), why);
  assert.equal(validateTransaction({ type: 'expense', categoryId: 'groceries', description: 'Warung — daily groceries', amount: 50000, date: '2026-11-27' }, s), null);
});

test('T13 partial-transfer formula never returns Rp0 when divisible; Scenario A', () => {
  assert.deepEqual(partialTransfer(9000000, 1000000), { transfers: 9, lastTransfer: 1000000 });
  assert.deepEqual(partialTransfer(9000000, 1300000), { transfers: 7, lastTransfer: 1200000 });
  assert.deepEqual(partialTransfer(3600000, 500000), { transfers: 8, lastTransfer: 100000 });
  assert.deepEqual(partialTransfer(0, 1000000), { transfers: 0, lastTransfer: 0 });
  const s = createState();
  const sc = scenarioA(s);
  assert.equal(sc.emergencyTransfers, 7);
  assert.equal(sc.emergencyLast, 1200000);
  assert.equal(sc.emergencyEta, 'Jun 2027');
  assert.equal(sc.baselineEta, 'Aug 2027');
  assert.equal(sc.plannedBuffer, 400000);
  assert.equal(sc.totalSavingsMonthly, 1800000);
  assert.equal(sc.novemberCashUnchanged, 2300000);
});

test('T14 live reports: November row follows the ledger, September stays Rp9.85M', () => {
  const s = createState();
  const before = historySeries(s);
  assert.equal(before[1].expenses, 9850000, 'September must be Rp9,850,000');
  assert.equal(before[3].month, 'Nov 2026*');
  assert.equal(before[3].expenses, 8700000);
  const r = addTransaction(s, { date: '2026-11-27', type: 'expense', categoryId: 'groceries', description: 'Warung — daily groceries', amount: 50000 });
  const after = historySeries(r.state);
  assert.equal(after[3].expenses, 8750000, 'November bar moves with the ledger');
  assert.equal(after[1].expenses, 9850000, 'September is closed history and never moves');
});
