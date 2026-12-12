// Hele flyten med storskjerm og tre spillere: lobby, nedtelling, feil og tilbakefall,
// førstemann i mål, rangering, ny runde, sen ankomst og omlasting midt i løpet.
// Standard er demo-modus (alle faner i samme nettleser). Med EMU=1 brukes
// Firebase-emulatoren, og hver spiller får sin egen nettleserprofil.
const assert = require('assert');
const { BASE, launch, watchErrors, shot, sleep, waitFor } = require('./helpers.cjs');

const EMU = !!process.env.EMU;
const MODE = EMU ? 'emu' : 'demo';
const ROOM = `test${Date.now().toString(36)}`;
const q = (extra = '') => `?${MODE}&test&rom=${ROOM}${extra}`;

(async () => {
  const errors = [];
  const browser = await launch();
  const shared = await browser.newContext();
  const ctx = async () => (EMU ? browser.newContext() : shared);
  try {
    const host = await (await ctx()).newPage();
    watchErrors(host, 'host', errors);
    await host.setViewportSize({ width: 1920, height: 1080 });
    await host.goto(`${BASE}/host.html${q()}`);
    await host.waitForSelector('#v-lobby:not([hidden]) #qr svg');
    await host.evaluate(() => localStorage.setItem('festspill-vert', JSON.stringify({ count: 4, off: [] })));
    await host.reload();
    await host.waitForSelector('#v-lobby:not([hidden]) #qr svg');
    assert.match(await host.textContent('#btn-start'), /4 minispill/);

    const names = ['Tørste-Tor', 'Pils-Per', 'Glögg-Geir'];
    const players = [];
    for (const name of names) {
      const p = await (await ctx()).newPage();
      watchErrors(p, name, errors);
      await p.setViewportSize({ width: 390, height: 780 });
      await p.goto(`${BASE}/index.html${q()}`);
      await p.waitForSelector('#s-join:not([hidden])');
      await p.fill('#name', name);
      await p.click('#join-btn');
      await p.waitForSelector('#s-lobby:not([hidden])');
      players.push(p);
    }
    const [p1, p2, p3] = players;
    await waitFor(async () => (await host.$$('#host-players .host-chip')).length === 3, { what: '3 spillere i lobbyen' });
    await shot(p2, 'flow-player-lobby');
    await shot(host, 'flow-host-lobby');

    // Start runden.
    await host.click('#btn-start');
    await p1.waitForSelector('#s-countdown:not([hidden])');
    await host.waitForSelector('#v-countdown:not([hidden])');
    await sleep(1500);
    await shot(p1, 'flow-player-countdown');
    await shot(host, 'flow-host-countdown');
    for (const p of players) await p.waitForSelector('#s-playing:not([hidden])', { timeout: 15000 });
    await host.waitForSelector('#v-race:not([hidden])');

    const hostClick = async (sel) => {
      await host.mouse.move(Math.random() * 400 + 100, Math.random() * 300 + 100);
      await sleep(100);
      await host.click(sel);
    };
    const prog = (p) => p.evaluate(() => window.__fs.hud.progress);
    const intro = (p) =>
      waitFor(() => p.evaluate(() => !!document.querySelector('#overlay.intro:not([hidden]) .intro-go:not([disabled])')), {
        what: 'introkort',
      });
    async function play(p, ok) {
      await intro(p);
      await p.evaluate(() => window.__fs.go());
      await waitFor(() => p.evaluate(() => window.__fs.game), { what: 'spill i gang' });
      await p.evaluate((won) => (won ? window.__fs.win() : window.__fs.fail('Testfeil')), ok);
    }

    // P2 feiler på første spill: blir stående på spill 1.
    await play(p2, false);
    await p2.waitForSelector('#overlay.fail:not([hidden])');
    await shot(p2, 'flow-player-fail');
    assert.equal(await prog(p2), 0);
    // P2 klarer to, feiler så og sendes tilbake til spill 2.
    await play(p2, true);
    await play(p2, true);
    assert.equal(await waitFor(async () => (await prog(p2)) === 2), true);
    await play(p2, false);
    await waitFor(async () => (await prog(p2)) === 1, { what: 'P2 sendt tilbake til spill 2' });
    await p2.waitForSelector('#overlay.fail:not([hidden]) .res-back');
    assert.match(await p2.textContent('#overlay .res-back'), /Tilbake til spill 2/);

    // P3 klarer ett spill.
    await play(p3, true);
    await waitFor(async () => (await prog(p3)) === 1);

    // Storskjermen viser tilbakefallet i tickeren.
    await waitFor(async () => /bommet|sendt tilbake/.test(await host.textContent('#ticker')), { what: 'ticker' });
    await shot(host, 'flow-host-race');
    await shot(p3, 'flow-player-hud');

    // Omlasting midt i løpet: P3 fortsetter der den slapp.
    await p3.reload();
    await p3.waitForSelector('#s-playing:not([hidden])');
    await intro(p3);
    assert.equal(await prog(p3), 1, 'P3 beholder fremgangen etter omlasting');

    // P1 kjører gjennom alle fire og vinner.
    for (let i = 0; i < 4; i++) await play(p1, true);
    await host.waitForSelector('#v-finished:not([hidden])', { timeout: 10000 });
    for (const p of players) await p.waitForSelector('#s-results:not([hidden])');
    await waitFor(async () => /Venter på at verten/.test(await p2.textContent('#res-wait')), { what: 'endelig resultat' });
    assert.match(await p1.textContent('#res-title'), /DU VANT/);
    assert.match(await p2.textContent('#res-title'), /Tørste-Tor vant/);
    // P2 (spill 2, kom dit tidligere) og P3 (spill 2) – begge har 1 fullført; P2 nådde nivået sist (etter feilen).
    const ranks = await host.evaluate(() => [...document.querySelectorAll('.step')].map((s) => s.textContent));
    assert.equal(ranks.length, 3);
    assert.match(await host.textContent('#winner'), /Tørste-Tor VANT/);
    assert.match(await host.textContent('#awards'), /Pils-Per/);
    await sleep(800);
    await shot(host, 'flow-host-finished');
    await shot(p1, 'flow-player-won');
    await shot(p2, 'flow-player-results');

    // Ny runde: alle tilbake til lobbyen.
    await hostClick('#btn-new');
    for (const p of players) await p.waitForSelector('#s-lobby:not([hidden])');
    await host.waitForSelector('#v-lobby:not([hidden])');

    // Runde 2 med en som kommer for sent.
    await host.click('#btn-start');
    await p1.waitForSelector('#s-playing:not([hidden])', { timeout: 15000 });
    const late = await (await ctx()).newPage();
    watchErrors(late, 'sen', errors);
    await late.setViewportSize({ width: 390, height: 780 });
    await late.goto(`${BASE}/index.html${q()}`);
    await late.fill('#name', 'Sene-Sondre');
    await late.click('#join-btn');
    await late.waitForSelector('#s-playing:not([hidden])');
    await intro(late);
    assert.equal(await prog(late), 0);

    // Verten avslutter runden manuelt: den som har kommet lengst vinner.
    await play(p3, true);
    await waitFor(async () => (await prog(p3)) === 1);
    host.once('dialog', (d) => d.accept());
    await hostClick('#btn-end');
    await host.waitForSelector('#v-finished:not([hidden])');
    assert.match(await host.textContent('#winner'), /Glögg-Geir VANT/);
    await late.waitForSelector('#s-results:not([hidden])');

    // Nullstill: alle må bli med på nytt.
    await hostClick('#btn-new');
    await host.waitForSelector('#v-lobby:not([hidden])');
    host.once('dialog', (d) => d.accept());
    await hostClick('#btn-reset');
    await p1.waitForSelector('#s-join:not([hidden])');
    assert.equal(await p1.inputValue('#name'), 'Tørste-Tor', 'navnet huskes');
    console.log(`Flyttest OK (${MODE})`);
  } finally {
    if (errors.length) console.error(errors.join('\n'));
    await browser.close();
  }
  if (errors.length) process.exit(1);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
