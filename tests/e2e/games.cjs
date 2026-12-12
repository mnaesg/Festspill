// En «flink robot» spiller hvert minispill (via ?spill=<id>&test) og sjekker at det
// faktisk kan vinnes – og at noen typiske feil gir tap.
const assert = require('assert');
const { BASE, PHONE, launch, watchErrors } = require('./helpers.cjs');

// Hver robot kjører inne i siden og avslutter når den har gjort jobben sin.
const BOTS = {
  stoppeklokke: async () => {
    const target = Number(document.querySelector('.sw-goal').textContent.match(/(\d+),00/)[1]);
    await new Promise((r) => setTimeout(r, target * 1000 - (performance.now() - window.__t0)));
    document.querySelector('.sw-btn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  },
  polse: async (frame) => {
    let hits = 0;
    while (hits < 3) {
      await frame();
      const s = document.querySelector('.polse');
      const bun = document.querySelector('.brod');
      if (!s || !bun || s.classList.contains('nam')) continue;
      const m = /translate\(([-\d.]+)px/.exec(s.style.transform);
      const sx = Number(m[1]) + s.offsetWidth / 2;
      const bx = bun.offsetLeft + bun.offsetWidth / 2;
      if (Math.abs(sx - bx) < 10) {
        document.querySelector('.g-polse').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        hits += 1;
        await new Promise((r) => setTimeout(r, 1400));
      }
    }
  },
  farger: async (frame) => {
    for (let i = 0; i < 5; i++) {
      await new Promise((r) => setTimeout(r, 120));
      const rule = document.querySelector('.farge-rule').textContent;
      const word = document.querySelector('.farge-word');
      const btns = [...document.querySelectorAll('.farge-btn')];
      const pick = rule.includes('FARGEN')
        ? btns.find((b) => b.style.background === word.style.color)
        : btns.find((b) => b.textContent === word.textContent);
      pick.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await frame();
    }
  },
  grontlys: async (frame) => {
    let hits = 0;
    let last = '';
    while (hits < 3) {
      await frame();
      const t = document.querySelector('.lys-text').textContent;
      if (t === 'TRYKK!' && last !== 'TRYKK!') {
        await new Promise((r) => setTimeout(r, 150));
        document.querySelector('.g-lys').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        hits += 1;
      }
      last = t;
    }
  },
  brunost: async (frame) => {
    let placed = 0;
    while (placed < 6) {
      await frame();
      const mover = document.querySelector('.slice.moving');
      if (!mover) continue;
      const fixed = [...document.querySelectorAll('.slice:not(.moving):not(.cut)')];
      const top = fixed.reduce((a, b) => (parseFloat(b.style.top) < parseFloat(a.style.top) ? b : a));
      if (Math.abs(parseFloat(mover.style.left) - parseFloat(top.style.left)) < 4) {
        document.querySelector('.g-brunost').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        placed += 1;
        await frame();
      }
    }
  },
  elger: async (frame) => {
    const moose = [...document.querySelectorAll('.dyr')].filter((d) => d.textContent === '🦌').length;
    while (!document.querySelector('.answer-btn')) await frame();
    const btn = [...document.querySelectorAll('.answer-btn')].find((b) => Number(b.textContent) === moose);
    btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  },
  troll: async (frame) => {
    const end = performance.now() + 20000;
    while (performance.now() < end && document.querySelector('.g-troll')) {
      await frame();
      for (const hole of document.querySelectorAll('.hole.up:not(.hit)')) {
        if (hole.textContent === '👹') hole.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      }
    }
  },
  simon: async (frame) => {
    const btns = [...document.querySelectorAll('.simon-btn')];
    const seq = [];
    const seen = new Set();
    while (!document.querySelector('.simon-grid.ready')) {
      await frame();
      btns.forEach((b, i) => {
        if (b.classList.contains('lit') && !seen.has(b)) {
          seen.add(b);
          seq.push(i);
        }
        if (!b.classList.contains('lit')) seen.delete(b);
      });
    }
    for (const i of seq) {
      btns[i].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 120));
    }
  },
  finn: async () => {
    for (let k = 0; k < 3; k++) {
      await new Promise((r) => setTimeout(r, 200));
      const cells = [...document.querySelectorAll('.finn-cell')];
      const count = {};
      cells.forEach((c) => (count[c.textContent] = (count[c.textContent] || 0) + 1));
      const odd = cells.find((c) => count[c.textContent] === 1);
      odd.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    }
  },
  sti: async (frame) => {
    const canvas = document.querySelector('.sti-canvas');
    const rect = canvas.getBoundingClientRect();
    const at = (p) => ({ bubbles: true, pointerId: 7, clientX: rect.left + p[0], clientY: rect.top + p[1] });
    canvas.dispatchEvent(new PointerEvent('pointerdown', at(canvas.path[0])));
    for (let i = 4; i < canvas.path.length; i += 4) {
      canvas.dispatchEvent(new PointerEvent('pointermove', at(canvas.path[i])));
      if (i % 40 === 0) await frame();
    }
    canvas.dispatchEvent(new PointerEvent('pointermove', at(canvas.path[canvas.path.length - 1])));
  },
  banditt: async (frame) => {
    const target = document.querySelector('.g-banditt .g-label').textContent.match(/Få tre (.+) på rad/)[1].trim();
    const reels = [...document.querySelectorAll('.reel')];
    const cell = reels[0].offsetHeight / 3;
    for (let i = 0; i < 3; i++) {
      for (;;) {
        await frame();
        const hit = [...reels[i].querySelectorAll('.sym')].some((n) => {
          const y = Number(/translateY\(([-\d.]+)px/.exec(n.style.transform)[1]);
          return n.textContent === target && Math.abs(y - cell) < cell * 0.18;
        });
        if (hit) break;
      }
      document.querySelector('.slot-btn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 200));
    }
  },
  balanse: async (frame) => {
    const send = (beta, gamma) =>
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta, gamma }));
    for (let i = 0; i < 6; i++) {
      send(40, 0);
      await frame();
    }
    const tray = document.querySelector('.tray');
    const glass = document.querySelector('.bal-glass');
    let prev = null;
    const end = performance.now() + 15000;
    while (performance.now() < end && document.querySelector('.g-balanse')) {
      await frame();
      const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(glass.style.transform);
      if (!m) continue;
      const g = glass.offsetWidth / 2;
      const R = tray.offsetWidth / 2;
      const x = (Number(m[1]) + g - (tray.offsetLeft + R)) / R;
      const y = (Number(m[2]) + g - (tray.offsetTop + R)) / R;
      const vx = prev ? (x - prev[0]) * 60 : 0;
      const vy = prev ? (y - prev[1]) * 60 : 0;
      prev = [x, y];
      const tx = Math.max(-1, Math.min(1, -3 * x - 0.9 * vx));
      const ty = Math.max(-1, Math.min(1, -3 * y - 0.9 * vy));
      send(40 + ty * 22, tx * 22);
    }
  },
  skjenk: async (frame) => {
    const btn = document.querySelector('.skjenk-btn');
    for (let glassNo = 0; glassNo < 2; glassNo++) {
      while (btn.disabled) await frame();
      await new Promise((r) => setTimeout(r, 150));
      const marks = [...document.querySelectorAll('.mark')].map((m) => parseFloat(m.style.bottom) / 100);
      const goal = (Math.min(...marks) + Math.max(...marks)) / 2;
      const beer = document.querySelector('.beer');
      btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 3 }));
      let t0 = null;
      for (;;) {
        await frame();
        const level = parseFloat(beer.style.height) / 100;
        if (!t0 && level > 0.05) t0 = { t: performance.now(), level };
        if (t0 && level > 0.2) {
          const rate = (level - t0.level) / ((performance.now() - t0.t) / 1000);
          if (level + rate * 0.22 >= goal - 0.01) break;
        }
      }
      btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 3 }));
      await new Promise((r) => setTimeout(r, 1200));
    }
  },
  ikketrykk: async () => {},
  piler: async (frame) => {
    const keys = { 0: 'ArrowUp', 90: 'ArrowRight', 180: 'ArrowDown', 270: 'ArrowLeft' };
    const opposite = { ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp', ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };
    for (let i = 0; i < 8; i++) {
      await frame();
      await new Promise((r) => setTimeout(r, 100));
      const pil = document.querySelector('.pil');
      const rot = parseInt(pil.style.getPropertyValue('--rot'), 10);
      let key = keys[rot];
      if (pil.classList.contains('opp')) key = opposite[key];
      if (i === 0) {
        // Første pil tas med et ekte sveip, resten med piltastene.
        const wrap = document.querySelector('.g-piler');
        const d = { ArrowUp: [0, -80], ArrowDown: [0, 80], ArrowLeft: [-80, 0], ArrowRight: [80, 0] }[key];
        wrap.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 5, clientX: 200, clientY: 300 }));
        wrap.dispatchEvent(
          new PointerEvent('pointermove', { bubbles: true, pointerId: 5, clientX: 200 + d[0], clientY: 300 + d[1] }),
        );
      } else {
        window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      }
    }
  },
  kalender: async () => {
    for (let n = 1; n <= 12; n++) {
      document.querySelector(`.luke[data-n="${n}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 60));
    }
  },
  nissen: async (frame) => {
    while (!document.querySelector('.g-nissen.ask')) await frame();
    const cup = [...document.querySelectorAll('.kopp-slot')].find((c) => c.hasNisse);
    cup.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  },
  pepperkaker: async (frame) => {
    const wrap = document.querySelector('.g-pepper');
    const rect = wrap.getBoundingClientRect();
    const basketW = document.querySelector('.kurv').offsetWidth;
    const lineY = wrap.offsetHeight - 74;
    let x = rect.width / 2;
    while (document.querySelector('.g-pepper')) {
      await frame();
      const items = wrap.items.filter((it) => !it.checked && it.y < lineY);
      const cookies = items.filter((it) => it.kind === 'kake').sort((a, b) => b.y - a.y);
      const coal = items.filter((it) => it.kind === 'kull' && it.y > lineY - 140);
      let target = cookies.length ? cookies[0].x : x;
      const blocked = (tx) => coal.some((c) => Math.abs(c.x - tx) < basketW * 0.75);
      if (blocked(target)) {
        // Ikke ta kullet: gå så langt unna som mulig, til siden med mest plass.
        target = coal[0].x > rect.width / 2 ? basketW / 2 : rect.width - basketW / 2;
      }
      x = target;
      wrap.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: rect.left + x, clientY: rect.top + 100 }));
    }
  },
  takt: async () => {
    const r = document.querySelector('.g-takt').rhythm;
    const wrap = document.querySelector('.g-takt');
    for (let j = 0; j < r.count; j++) {
      const at = r.t0 + (r.first + j) * r.interval;
      await new Promise((res) => setTimeout(res, Math.max(0, at - performance.now())));
      wrap.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    }
  },
  memory: async (frame) => {
    while (!document.querySelector('.mem-grid.ready')) await frame();
    const cards = [...document.querySelectorAll('.mem-card')];
    const done = new Set();
    for (const c of cards) {
      if (done.has(c)) continue;
      const twin = cards.find((o) => o !== c && o.face === c.face);
      for (const card of [c, twin]) {
        card.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        done.add(card);
        await new Promise((res) => setTimeout(res, 80));
      }
    }
  },
};

// Noen bevisste tabber som skal gi tap.
const FAILS = {
  nissen: async (frame) => {
    while (!document.querySelector('.g-nissen.ask')) await frame();
    const cup = [...document.querySelectorAll('.kopp-slot')].find((c) => !c.hasNisse);
    cup.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  },
  takt: async () => {
    const r = document.querySelector('.g-takt').rhythm;
    const at = r.t0 + r.first * r.interval + 260;
    await new Promise((res) => setTimeout(res, Math.max(0, at - performance.now())));
    document.querySelector('.g-takt').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  },
  // Står helt i ro i hjørnet: pepperkakene havner på gulvet.
  pepperkaker: async () => {},
  stoppeklokke: () =>
    document.querySelector('.sw-btn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })),
  ikketrykk: async () => {
    await new Promise((r) => setTimeout(r, 1500));
    document.querySelector('.g-ikke').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  },
  kalender: async () => {
    // Bare feil luker: tiden renner ut (og straffes).
    for (let i = 0; i < 30; i++) {
      document.querySelector('.luke[data-n="12"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 100));
    }
  },
  sti: async () => {
    const canvas = document.querySelector('.sti-canvas');
    const rect = canvas.getBoundingClientRect();
    const p = canvas.path[0];
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, clientX: rect.left + p[0], clientY: rect.top + p[1] }),
    );
    canvas.dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, clientX: rect.left + 2, clientY: rect.top + rect.height - 2 }),
    );
  },
};

async function playOnce(page, id, bot) {
  await page.waitForSelector('#overlay.intro:not([hidden]) .intro-go:not([disabled])');
  const outcome = await page.evaluate(
    async ({ src }) => {
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      const stage = document.querySelector('#stage');
      const started = new Promise((resolve) => {
        const obs = new MutationObserver(() => {
          if (stage.children.length) {
            obs.disconnect();
            resolve();
          }
        });
        obs.observe(stage, { childList: true });
      });
      document.querySelector('.intro-go').click();
      await started;
      window.__t0 = performance.now();
      const fn = eval(`(${src})`);
      const result = new Promise((resolve) => {
        const obs = new MutationObserver(() => {
          const o = document.querySelector('#overlay');
          if (!o.hidden && (o.classList.contains('success') || o.classList.contains('fail'))) {
            obs.disconnect();
            resolve(o.classList.contains('success') ? 'win' : `fail: ${o.querySelector('.res-reason').textContent}`);
          }
        });
        obs.observe(document.querySelector('#overlay'), { attributes: true, childList: true });
      });
      Promise.resolve()
        .then(() => fn(frame))
        .catch((e) => console.error('robot', e));
      return result;
    },
    { src: bot.toString() },
  );
  return outcome;
}

(async () => {
  const errors = [];
  const browser = await launch();
  const only = process.argv[2];
  const results = [];
  try {
    const context = await browser.newContext(PHONE);
    for (const [id, bot] of Object.entries(BOTS)) {
      if (only && only !== id) continue;
      const page = await context.newPage();
      watchErrors(page, id, errors);
      await page.goto(`${BASE}/index.html?spill=${id}&test`);
      const outcome = await playOnce(page, id, bot);
      results.push(`${id}: ${outcome}`);
      assert.equal(outcome, 'win', `${id} skulle vært vunnet`);
      if (FAILS[id]) {
        await page.waitForSelector('#overlay.intro:not([hidden])', { timeout: 10000 });
        const bad = await playOnce(page, id, FAILS[id]);
        results.push(`${id} (bevisst tabbe): ${bad}`);
        assert.match(bad, /^fail/, `${id} skulle gitt tap`);
      }
      await page.close();
    }
  } finally {
    console.log(results.join('\n'));
    if (errors.length) console.error(errors.join('\n'));
    await browser.close();
  }
  if (errors.length) process.exit(1);
  console.log('Spilltest OK');
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
