// T10 (persistence), T11 (backup export/import), T12 (validation guard)
// against the storage module with an injected in-memory store.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, addTransaction, totals } from '../app/ledger.js';
import { loadState, saveState, exportJSON, importJSON, resetDemo, storageStatus } from '../app/storage.js';

class MemStore {
  constructor() { this.map = new Map(); }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) { this.map.set(k, v); }
  removeItem(k) { this.map.delete(k); }
}
class BrokenStore extends MemStore {
  setItem() { throw new Error('quota'); }
  getItem() { throw new Error('denied'); }
}

test('T10 persistence: a mutation survives a reload; failure surfaces explicitly', () => {
  const store = new MemStore();
  assert.equal(loadState(store).state, null, 'fresh store has no saved state');
  let s = createState();
  const added = addTransaction(s, { date: '2026-11-27', type: 'expense', categoryId: 'groceries', description: 'Warung — daily groceries', amount: 50000 });
  s = added.state;
  assert.equal(saveState(store, s).ok, true);
  const loaded = loadState(store);
  assert.equal(loaded.error, undefined);
  assert.equal(totals(loaded.state).txCount, 41);
  assert.equal(totals(loaded.state).expenses, 8750000);
  assert.deepEqual(loaded.state.transactions, s.transactions);
  const broken = new BrokenStore();
  assert.match(saveState(broken, s).error, /unavailable or full/);
  assert.match(loadState(broken).error, /could not be read/);
  assert.equal(storageStatus(store, s).available, true);
  assert.equal(storageStatus(store, s).entries, 41);
});

test('T11 backup: export, reset, import restores the exact state', () => {
  const store = new MemStore();
  let s = createState();
  s = addTransaction(s, { date: '2026-11-27', type: 'expense', categoryId: 'groceries', description: 'Warung — daily groceries', amount: 50000 }).state;
  saveState(store, s);
  const backup = exportJSON(s);
  const reset = resetDemo(store);
  assert.equal(totals(reset.state).txCount, 40, 'reset returns the 40-transaction baseline');
  assert.equal(loadState(store).state, null, 'reset clears the saved state');
  const back = importJSON(store, backup);
  assert.equal(back.error, undefined);
  assert.equal(totals(back.state).txCount, 41);
  assert.equal(totals(back.state).expenses, 8750000);
  assert.deepEqual(back.state, s, 'imported state is byte-identical in content');
});

test('T12 invalid imports are rejected with a clear message', () => {
  const store = new MemStore();
  assert.match(importJSON(store, 'not json').error, /Not valid JSON/);
  assert.match(importJSON(store, '{"schemaVersion":2}').error, /schemaVersion 1/);
  assert.match(importJSON(store, '{"schemaVersion":1}').error, /missing transactions/);
  const badTx = JSON.stringify({ schemaVersion: 1, transactions: [{ type: 'expense', categoryId: 'nope', description: 'x', amount: 1, date: '2026-11-27' }], categories: [], bills: [] });
  assert.match(importJSON(store, badTx).error, /Invalid transaction/);
  assert.equal(loadState(store).state, null, 'a rejected import leaves nothing saved');
});
