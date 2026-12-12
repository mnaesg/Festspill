// Felles oppsett for nettlesertestene (Playwright). Kjøres med:
//   NODE_PATH=$(npm root -g) node tests/e2e/<test>.cjs
// mens nettsiden serveres på BASE (standard http://127.0.0.1:8080).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'http://127.0.0.1:8080';
const SHOTS = process.env.SHOTS || path.join(process.cwd(), 'test-results');
fs.mkdirSync(SHOTS, { recursive: true });

const PHONE = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const TV = { viewport: { width: 1920, height: 1080 } };

async function launch() {
  return chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
}

// Samler opp konsollfeil, så testen kan feile på dem til slutt.
function watchErrors(page, label, errors) {
  page.on('pageerror', (err) => errors.push(`[${label}] ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[${label}] console: ${msg.text()}`);
  });
}

async function shot(page, name) {
  const file = path.join(SHOTS, `${name}.png`);
  await page.screenshot({ path: file });
  return file;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, { timeout = 15000, every = 50, what = 'betingelse' } = {}) {
  const end = Date.now() + timeout;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`Tidsavbrudd: ${what}`);
    await sleep(every);
  }
}

module.exports = { BASE, SHOTS, PHONE, TV, launch, watchErrors, shot, sleep, waitFor };
