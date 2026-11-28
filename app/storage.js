// Saku Serambi storage — local persistence plus JSON backup.
// The store is injected (window.localStorage in the browser, a shim in tests),
// so every path is testable and every failure surfaces instead of failing silently.
import { createState, validateImport } from './ledger.js';

const KEY = 'saku-serambi-v1';

export function loadState(store) {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return { state: null };
    const data = JSON.parse(raw);
    const v = validateImport(data);
    if (v.error) return { error: v.error };
    return { state: v.state };
  } catch (e) {
    return { error: 'Saved data could not be read.' };
  }
}

export function saveState(store, state) {
  try {
    store.setItem(KEY, JSON.stringify(state));
    return { ok: true };
  } catch (e) {
    return { error: 'Could not save: storage is unavailable or full.' };
  }
}

export function exportJSON(state) {
  return JSON.stringify(state, null, 2);
}

export function importJSON(store, text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return { error: 'Not valid JSON.' }; }
  const v = validateImport(data);
  if (v.error) return v;
  const saved = saveState(store, v.state);
  if (saved.error) return saved;
  return { state: v.state };
}

export function resetDemo(store) {
  try { store.removeItem(KEY); } catch (e) { /* already gone */ }
  return { state: createState() };
}

export function storageStatus(store, state) {
  let available = true;
  try { store.setItem('__saku_probe__', '1'); store.removeItem('__saku_probe__'); } catch (e) { available = false; }
  return { available, entries: state.transactions.length };
}
