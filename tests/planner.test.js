// T05 (plan edits), T13 (funded what-if planner) at the ledger level.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, totals, scenarioA, editLimit, moveMoney, categorySpent } from '../app/ledger.js';

test('T13 Scenario A is funded and November cash is untouched', () => {
  const s = createState();
  const sc = scenarioA(s);
  assert.equal(sc.groceriesLimit, 2100000);
  assert.equal(sc.emergencyMonthly, 1300000);
  assert.equal(sc.totalSavingsMonthly, 1800000);
  assert.equal(sc.plannedBuffer, 400000, 'buffer 500,000 - (300,000 - 200,000)');
  assert.ok(sc.plannedBuffer >= 0, 'funded: no deficit warning for Scenario A');
  assert.equal(sc.novemberCashUnchanged, 2300000);
});

test('T13 an unfunded plan shows a deficit (planned buffer below zero)', () => {
  const s = createState();
  const stretched = structuredClone(s);
  stretched.scenarioA = { ...s.scenarioA, emergencyMonthly: 2000000 };
  const sc = scenarioA(stretched);
  assert.equal(sc.plannedBuffer, -300000);
  assert.ok(sc.plannedBuffer < 0, 'UI must show an explicit deficit warning here');
});

test('T05 edit envelope limit updates aggregates; T13 move money keeps the plan total', () => {
  const s = createState();
  const edited = editLimit(s, 'groceries', 2100000);
  assert.equal(edited.error, undefined);
  assert.equal(totals(edited.state).remainingEnvelopes, 1600000);
  assert.equal(categorySpent(edited.state, 'groceries'), 1780000);
  assert.equal(editLimit(s, 'groceries', -1).error, 'Limit must be a whole number of rupiah.');
  assert.equal(editLimit(s, 'nope', 100).error, 'Category not found.');
  const moved = moveMoney(s, 'groceries', 'transport', 200000);
  assert.equal(moved.error, undefined);
  assert.equal(moved.state.categories.find((c) => c.id === 'groceries').limit, 2100000);
  assert.equal(moved.state.categories.find((c) => c.id === 'transport').limit, 1350000);
  assert.equal(totals(moved.state).remainingEnvelopes, 1800000, 'moving money never changes the envelope total');
  assert.equal(moveMoney(s, 'groceries', 'groceries', 1).error, 'Choose two different envelopes.');
  assert.equal(moveMoney(s, 'groceries', 'transport', 99999999).error, 'Not enough planned money in the source envelope.');
});
