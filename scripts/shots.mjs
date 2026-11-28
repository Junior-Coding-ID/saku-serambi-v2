// Saku Serambi screenshot + browser checks (T01, T02, T15, T16 contrast).
// Serves app/ on localhost, drives headless Chromium over CDP with the Node
// standard library only (global WebSocket), takes the 4 screenshots and
// asserts: 0 console errors, 0 failed requests, 0 external requests,
// zero overflow at desktop + phone widths, offline navigation, contrast >= 4.5.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8123;
const DEBUG_PORT = 9223;
const HOME = process.env.HOME || '/home/hatch';
const CHROME = process.env.CHROME_BIN || join(HOME, '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const SHOTS = JSON.parse(readFileSync(join(ROOT, 'shots.json'), 'utf8'));
const ORIGIN = `http://localhost:${PORT}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, timeout = 20000, step = 200) {
  const t0 = Date.now();
  for (;;) {
    try { const v = await fn(); if (v) return v; } catch { /* retry */ }
    if (Date.now() - t0 > timeout) throw new Error('timed out waiting');
    await sleep(step);
  }
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.consoleErrors = [];
    this.failedRequests = [];
    this.externalRequests = [];
    this.ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && this.pending.has(d.id)) { const { res, rej } = this.pending.get(d.id); this.pending.delete(d.id); d.error ? rej(new Error(d.error.message)) : res(d.result); return; }
      if (d.method === 'Runtime.exceptionThrown') this.consoleErrors.push(d.params.exceptionDetails.text + ' ' + (d.params.exceptionDetails.exception?.description || ''));
      if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') this.consoleErrors.push(d.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
      if (d.method === 'Network.loadingFailed') this.failedRequests.push(d.params.errorText);
      if (d.method === 'Network.responseReceived' && d.params.response.status >= 400) this.failedRequests.push(`${d.params.response.status} ${d.params.response.url}`);
      if (d.method === 'Network.requestWillBeSent' && !d.params.request.url.startsWith(ORIGIN) && !d.params.request.url.startsWith('data:') && !d.params.request.url.startsWith('blob:')) this.externalRequests.push(d.params.request.url);
    };
  }
  ready() { return new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; }); }
  send(method, params = {}) {
    return new Promise((res, rej) => {
      const id = ++this.id;
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('evaluate failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result.value;
  }
  close() { try { this.ws.close(); } catch { /* closed */ } }
}

async function newTab(url) {
  const r = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/new?about:blank`, { method: 'PUT' });
  const target = await r.json();
  const cdp = new CDP(target.webSocketDebuggerUrl);
  await cdp.ready();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');
  await cdp.send('Page.navigate', { url });
  return { cdp, target };
}

async function closeTab(target) {
  try { await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/close/${target.id}`); } catch { /* gone */ }
}

async function waitRendered(cdp, marker, timeout = 15000) {
  await waitFor(async () => {
    const ok = await cdp.eval(`document.readyState === 'complete' && document.querySelector('#view') && document.querySelector('#view').children.length > 0 && !!document.querySelector(${JSON.stringify(marker)})`);
    return ok || null;
  }, timeout);
  await sleep(700);
}

function pngSize(buf) { return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }; }

function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(fg, bg) {
  const l1 = luminance(fg), l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
function parseRgb(s) { const m = s.match(/rgba?\(([^)]+)\)/); return m[1].split(',').slice(0, 3).map(Number); }

const report = { shots: [], t15: [], t02: null, contrast: [], failures: [] };
const fail = (msg) => { report.failures.push(msg); console.error('FAIL:', msg); };

let server, chrome;
try {
  mkdirSync(join(ROOT, 'screenshots'), { recursive: true });
  server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
  await waitFor(async () => (await fetch(`${ORIGIN}/`)).ok);
  chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, '--no-sandbox', '--disable-gpu', `--user-data-dir=${join(ROOT, '.chrome-profile')}`, 'about:blank'], { stdio: 'ignore' });
  await waitFor(async () => (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`)).ok);

  // ---- 4 screenshots + T01 per route ----
  const markers = {
    '#home': '[data-action="pay-bill"]',
    '#plan': '.env-table',
    '#activity': '#activity-add-form',
    '#review': '#import-file',
  };
  for (const shot of SHOTS) {
    const { cdp, target } = await newTab(`${ORIGIN}/${shot.path}`);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: shot.viewport.width, height: shot.viewport.height, deviceScaleFactor: 1, mobile: shot.viewport.width <= 768 });
    await waitRendered(cdp, markers[shot.path]);
    const metrics = await cdp.eval(`({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: window.innerWidth, ih: window.innerHeight })`);
    const overflowX = metrics.sw > metrics.iw;
    const overflowY = metrics.sh > metrics.ih;
    const shotPng = await cdp.send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(shotPng.data, 'base64');
    writeFileSync(join(ROOT, 'screenshots', shot.file), buf);
    const size = pngSize(buf);
    const entry = { file: shot.file, route: shot.path, size, metrics, consoleErrors: cdp.consoleErrors, failedRequests: cdp.failedRequests, externalRequests: cdp.externalRequests };
    report.shots.push(entry);
    console.log(`${shot.file}: ${size.width}x${size.height} scroll ${metrics.sw}x${metrics.sh} vs viewport ${metrics.iw}x${metrics.ih} errors=${cdp.consoleErrors.length} failed=${cdp.failedRequests.length} external=${cdp.externalRequests.length}`);
    if (size.width !== shot.viewport.width || size.height !== shot.viewport.height) fail(`${shot.file} is ${size.width}x${size.height}, want ${shot.viewport.width}x${shot.viewport.height}`);
    if (overflowX) fail(`${shot.file} has horizontal overflow (${metrics.sw} > ${metrics.iw})`);
    if (overflowY) fail(`${shot.file} has vertical overflow (${metrics.sh} > ${metrics.ih}) — content is clipped below the fold`);
    if (cdp.consoleErrors.length) fail(`${shot.file} console errors: ${cdp.consoleErrors.join(' | ')}`);
    if (cdp.failedRequests.length) fail(`${shot.file} failed requests: ${cdp.failedRequests.join(' | ')}`);
    if (cdp.externalRequests.length) fail(`${shot.file} external requests: ${cdp.externalRequests.join(' | ')}`);
    if (shot.path === '#home') {
      const keys = await cdp.eval(`({ add: !!document.querySelector('[data-action="add"]'), pay: !!document.querySelector('[data-action="pay-bill"]'), map: !!document.querySelector('.map-bar'), goals: document.querySelectorAll('.goal').length })`);
      if (!keys.add || !keys.pay || !keys.map || keys.goals !== 2) fail(`#home missing key controls: ${JSON.stringify(keys)}`);
    }
    cdp.close();
    await closeTab(target);
  }

  // ---- T15 mobile widths ----
  for (const w of [320, 360, 390, 420]) {
    const { cdp, target } = await newTab(`${ORIGIN}/#review`);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 1, mobile: true });
    await waitRendered(cdp, '#import-file');
    const m = await cdp.eval(`({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, nav: !!document.querySelector('.bottomnav'), top: !!document.querySelector('.topbar') })`);
    report.t15.push({ width: w, ...m, consoleErrors: cdp.consoleErrors });
    console.log(`T15 ${w}px: scrollWidth ${m.sw} vs ${m.iw}, bottomnav=${m.nav}, topbar=${m.top}, errors=${cdp.consoleErrors.length}`);
    if (m.sw > m.iw) fail(`T15 ${w}px horizontal overflow (${m.sw} > ${m.iw})`);
    if (!m.nav || !m.top) fail(`T15 ${w}px missing mobile chrome`);
    if (cdp.consoleErrors.length) fail(`T15 ${w}px console errors: ${cdp.consoleErrors.join(' | ')}`);
    cdp.close();
    await closeTab(target);
  }

  // ---- T02 offline: visit all routes online, then offline and re-navigate ----
  {
    const { cdp, target } = await newTab(`${ORIGIN}/#home`);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 960, deviceScaleFactor: 1, mobile: false });
    await waitRendered(cdp, '[data-action="pay-bill"]');
    for (const route of ['#plan', '#activity', '#review']) {
      await cdp.eval(`location.hash = '${route}'`);
      await sleep(900);
    }
    await cdp.eval(`location.hash = '#home'`);
    await sleep(600);
    await cdp.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    const results = {};
    for (const route of ['#home', '#plan', '#activity', '#review']) {
      await cdp.eval(`location.hash = '${route}'`);
      await sleep(900);
      results[route] = await cdp.eval(`document.querySelector('#view').children.length > 0 && document.querySelector('#view').textContent.length > 200`);
    }
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    report.t02 = { results, consoleErrors: cdp.consoleErrors, failedRequests: cdp.failedRequests };
    console.log('T02 offline routes:', JSON.stringify(results), 'errors=', cdp.consoleErrors.length, 'failed=', cdp.failedRequests.length);
    for (const [route, ok] of Object.entries(results)) if (!ok) fail(`T02 ${route} did not render offline`);
    if (cdp.consoleErrors.length) fail(`T02 console errors: ${cdp.consoleErrors.join(' | ')}`);
    cdp.close();
    await closeTab(target);
  }

  // ---- T16 contrast ----
  {
    const { cdp, target } = await newTab(`${ORIGIN}/#home`);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 960, deviceScaleFactor: 1, mobile: false });
    await waitRendered(cdp, '[data-action="pay-bill"]');
    const styles = await cdp.eval(`(() => {
      const cs = (sel, prop) => getComputedStyle(document.querySelector(sel))[prop];
      return {
        body: [cs('body', 'color'), cs('body', 'backgroundColor')],
        muted: [cs('.sub', 'color'), cs('body', 'backgroundColor')],
        heroText: [cs('.hero strong', 'color'), cs('.hero', 'backgroundColor')],
        heroLabel: [cs('.hero .kpi-label', 'color'), cs('.hero', 'backgroundColor')],
        primaryBtn: [cs('button.primary', 'color'), cs('button.primary', 'backgroundColor')],
        cardMuted: [cs('.meta', 'color'), cs('.card', 'backgroundColor')],
      };
    })()`);
    for (const [name, [fg, bg]] of Object.entries(styles)) {
      const r = ratio(parseRgb(fg), parseRgb(bg));
      report.contrast.push({ name, fg, bg, ratio: Math.round(r * 100) / 100 });
      console.log(`contrast ${name}: ${r.toFixed(2)}:1 (${fg} on ${bg})`);
      if (r < 4.5) fail(`T16 contrast ${name} is ${r.toFixed(2)}:1, below 4.5:1`);
    }
    cdp.close();
    await closeTab(target);
  }
} catch (e) {
  fail(`script error: ${e.message}`);
} finally {
  if (chrome) chrome.kill('SIGKILL');
  if (server) server.kill('SIGKILL');
}

writeFileSync(join(ROOT, 'scripts', 'shots-report.json'), JSON.stringify(report, null, 2));
console.log(report.failures.length === 0 ? 'ALL BROWSER CHECKS PASSED' : `${report.failures.length} FAILURE(S)`);
process.exit(report.failures.length === 0 ? 0 : 1);
