// T14 (live reports) and T16 (accessibility & copy audit) — the copy audit
// scans the shipped app files, so a forbidden phrase can never reach the UI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createState, historySeries, moneyMap, totals, fmtCompact, addTransaction } from '../app/ledger.js';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app');
const files = readdirSync(appDir, { recursive: true }).filter((f) => /\.(js|html|css|svg)$/.test(f));
const sources = files.map((f) => ({ file: f, text: readFileSync(join(appDir, f), 'utf8') }));

test('T16 forbidden labels, numbers and prompt jargon are absent from every shipped file', () => {
  const forbidden = [
    'Safe to Spend', 'Net Liquid', 'Rp9.9M', '9,85 jt', '9.9M',
    'twelve-month', 'Twelve-month', 'Segmen tipis', 'bukan angka yang dihafal',
    'September: belanja Rp9,85M', 'ETA 9,0 bln', 'Rp9,85M',
  ];
  for (const { file, text } of sources) {
    for (const phrase of forbidden) assert.ok(!text.includes(phrase), `${file} must not contain ${JSON.stringify(phrase)}`);
  }
});

test('T16 required labels are present and September formats as Rp9.85M', () => {
  const all = sources.map((s) => s.text).join('\n');
  for (const label of ['Operating Cash Left', 'Remaining Envelopes', 'Unallocated Buffer', 'Savings Rate', 'Money Map']) {
    assert.ok(all.includes(label), `missing required label ${label}`);
  }
  assert.equal(fmtCompact(9850000), 'Rp9.85M');
  assert.equal(fmtCompact(330000), 'Rp330K');
  assert.equal(fmtCompact(12500000), 'Rp12.50M');
});

test('T14 reports recompute from state; Money Map still sums to 100% after a change', () => {
  const s = createState();
  const r = addTransaction(s, { date: '2026-11-27', type: 'goalTransfer', goalId: 'school', description: 'Transfer to School Fund', amount: 100000 });
  const series = historySeries(r.state);
  assert.equal(series[3].savings, 1600000);
  assert.equal(series[3].cashLeft, 2200000);
  assert.equal(series[1].expenses, 9850000, 'September never moves');
  const map = moneyMap(r.state);
  assert.equal(Math.round(map.totalPct * 100) / 100, 100);
  assert.equal(totals(r.state).savingsRate, 0.128);
});
