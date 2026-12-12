// Hele flyten med vertsskjerm og tre spillere:
// - lobby, nedtelling og at et dobbelttrykk på START bare starter én runde
// - feil sender deg tilbake ett spill
// - varsel til alle når ledelsen skifter (og ikke når noen kommer i mål)
// - dashbordet viser samme spill, forsøk og bom som telefonene
// - runden fortsetter etter at førstemann er i mål, og slutter når alle er ferdige
// - tidsgrensen avslutter runden, sen ankomst, omlasting, manuell avslutning og nullstilling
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
    await host.goto(`${BASE}/host.html${q('&vis=tv')}`);
    await host.waitForSelector('#v-lobby:not([hidden]) #qr svg');
    const settings = (s) => host.evaluate((v) => localStorage.setItem('festspill-vert', JSON.stringify(v)), s);
    await settings({ count: 4, off: [], minutes: 3 });
    await host.reload();
    await host.waitForSelector('#v-lobby:not([hidden]) #qr svg');
    assert.match(await host.textContent('#btn-start'), /4 spill · 3 min/);

    const join = async (name) => {
      const p = await (await ctx()).newPage();
      watchErrors(p, name, errors);
      await p.setViewportSize({ width: 390, height: 780 });
      await p.goto(`${BASE}/index.html${q()}`);
      await p.waitForSelector('#s-join:not([hidden])');
      await p.fill('#name', name);
      await p.click('#join-btn');
      return p;
    };
    const players = [];
    for (const name of ['Tørste-Tor', 'Pils-Per', 'Glögg-Geir']) {
      const p = await join(name);
      await p.waitForSelector('#s-lobby:not([hidden])');
      players.push(p);
    }
    const [p1, p2, p3] = players;
    await waitFor(async () => (await host.$$('#host-players .host-chip')).length === 3, { what: '3 spillere i lobbyen' });
    await shot(host, 'flow-host-lobby');

    const hostClick = async (sel) => {
      await host.mouse.move(Math.random() * 400 + 100, Math.random() * 300 + 100);
      await sleep(100);
      await host.click(sel);
    };

    // Et (fullt) dobbelttrykk på START skal bare gi én runde.
    await host.dblclick('#btn-start');
    await p1.waitForSelector('#s-countdown:not([hidden])');
    await sleep(1200);
    assert.match(await p1.textContent('#count-info'), /4 minispill · maks 3 minutter/);
    await shot(p1, 'flow-player-countdown');
    for (const p of players) await p.waitForSelector('#s-playing:not([hidden])', { timeout: 15000 });
    await host.waitForSelector('#v-race:not([hidden])');

    const prog = (p) => p.evaluate(() => window.__fs.hud.progress);
    const lead = (p) => p.evaluate(() => window.__fs.lead);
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

    // P2 feiler på første spill (blir stående), klarer så ett og tar ledelsen.
    await play(p2, false);
    await p2.waitForSelector('#overlay.fail:not([hidden])');
    assert.equal(await prog(p2), 0);
    await play(p2, true);
    await waitFor(async () => /Pils-Per har tatt ledelsen/.test(await lead(p1)), { what: 'P1 varsles om at P2 leder', timeout: 10000 });
    assert.match(await lead(p2), /Du har tatt ledelsen/);
    assert.match(await lead(p3), /Pils-Per har tatt ledelsen/);
    await shot(p3, 'flow-player-lead');

    // P1 klarer to og tar ledelsen fra P2.
    await play(p1, true);
    await play(p1, true);
    await waitFor(async () => /Tørste-Tor tok ledelsen fra deg/.test(await lead(p2)), { what: 'P2 mister ledelsen', timeout: 12000 });
    assert.match(await lead(p1), /Du har tatt ledelsen/);

    // P2: klarer ett, feiler og sendes tilbake til spill 2.
    await play(p2, true);
    await waitFor(async () => (await prog(p2)) === 2, { what: 'P2 på spill 3' });
    await play(p2, false);
    await waitFor(async () => (await prog(p2)) === 1, { what: 'P2 sendt tilbake til spill 2' });
    await p2.waitForSelector('#overlay.fail:not([hidden]) .res-back');
    assert.match(await p2.textContent('#overlay .res-back'), /Tilbake til spill 2/);
    await play(p3, true);
    await waitFor(async () => (await prog(p3)) === 1);
    await waitFor(async () => /bommet/.test(await host.textContent('#ticker')), { what: 'ticker' });
    await shot(host, 'flow-host-race');

    // Dashbordet: samme spill som telefonen viser, og riktige tall for forsøk og bom.
    await hostClick('#btn-display');
    await host.waitForSelector('#v-dash:not([hidden])');
    await intro(p1);
    const p1Game = await p1.textContent('#overlay .intro-title');
    const row = (name) =>
      host.evaluate((n) => {
        const tr = [...document.querySelectorAll('#dash-rows tr')].find((r) => r.querySelector('.d-name-text').textContent === n);
        return tr && {
          place: tr.querySelector('.d-place').textContent,
          now: tr.querySelector('.d-now').textContent,
          attempts: tr.querySelector('.d-attempts').textContent,
          fails: tr.querySelector('.d-fails').textContent,
          cells: tr.querySelectorAll('.d-cell').length,
          ok: tr.querySelectorAll('.d-cell.ok').length,
        };
      }, name);
    await waitFor(async () => (await row('Pils-Per')).attempts === '4', { what: 'P2 har 4 forsøk på dashbordet' });
    const r1 = await row('Tørste-Tor');
    assert.equal(r1.place, '1');
    assert.ok(r1.now.includes(p1Game), `dashbordet viser ${r1.now}, telefonen ${p1Game}`);
    assert.match(r1.now, /^3\/4/);
    assert.equal(r1.cells, 4);
    assert.equal(r1.ok, 2);
    const r2 = await row('Pils-Per');
    assert.equal(r2.fails, '2');
    assert.match(r2.now, /^2\/4/);
    await shot(host, 'flow-host-dash');

    // Omlasting midt i løpet: P3 fortsetter der den slapp.
    await p3.reload();
    await p3.waitForSelector('#s-playing:not([hidden])');
    await intro(p3);
    assert.equal(await prog(p3), 1, 'P3 beholder fremgangen etter omlasting');

    // P1 kommer i mål: får venteskjerm, mens de andre spiller videre uten varsel om det.
    await play(p1, true);
    await play(p1, true);
    await p1.waitForSelector('#s-done:not([hidden])');
    assert.match(await p1.textContent('#done-place'), /først i mål/);
    await sleep(1500);
    assert.equal(await p2.evaluate(() => window.__fs.screen), 'playing', 'runden fortsetter for de andre');
    assert.ok(!/mål/.test(await lead(p2)), 'ingen melding om at noen er i mål');
    await shot(p1, 'flow-player-done');
    await hostClick('#btn-display');
    await host.waitForSelector('#v-race:not([hidden])');
    await waitFor(async () => /🏁/.test(await host.textContent('#lanes')), { what: 'P1 i mål på storskjermen' });

    // Når alle er i mål, er runden over.
    for (let i = 0; i < 3; i++) await play(p2, true);
    for (let i = 0; i < 3; i++) await play(p3, true);
    await host.waitForSelector('#v-finished:not([hidden])', { timeout: 10000 });
    for (const p of players) await p.waitForSelector('#s-results:not([hidden])');
    await waitFor(async () => /Venter på at verten/.test(await p2.textContent('#res-wait')), { what: 'endelig resultat' });
    assert.match(await p1.textContent('#res-title'), /DU VANT/);
    assert.match(await host.textContent('#winner'), /Tørste-Tor VANT/);
    assert.match(await host.textContent('#finish-summary'), /3 av 3 fullførte/);
    await sleep(800);
    await shot(host, 'flow-host-finished');
    await shot(p2, 'flow-player-results');

    // Runde 2 med kort tidsgrense: tiden går ut før noen er ferdige. En kommer for sent.
    await hostClick('#btn-new');
    for (const p of players) await p.waitForSelector('#s-lobby:not([hidden])');
    await settings({ count: 4, off: [], minutes: 0.3 });
    await hostClick('#btn-start');
    await p1.waitForSelector('#s-playing:not([hidden])', { timeout: 15000 });
    const late = await join('Sene-Sondre');
    await late.waitForSelector('#s-playing:not([hidden])');
    await intro(late);
    assert.equal(await prog(late), 0);
    await play(p3, true);
    await host.waitForSelector('#v-finished:not([hidden])', { timeout: 30000 });
    await p2.waitForSelector('#s-results:not([hidden])');
    assert.match(await host.textContent('#winner'), /Glögg-Geir VANT/);

    // Runde 3: verten avslutter manuelt.
    await hostClick('#btn-new');
    await settings({ count: 4, off: [], minutes: 3 });
    await host.waitForSelector('#v-lobby:not([hidden])');
    await hostClick('#btn-start');
    await p2.waitForSelector('#s-playing:not([hidden])', { timeout: 15000 });
    await play(p2, true);
    await waitFor(async () => (await prog(p2)) === 1);
    host.once('dialog', (d) => d.accept());
    await hostClick('#btn-end');
    await host.waitForSelector('#v-finished:not([hidden])');
    assert.match(await host.textContent('#winner'), /Pils-Per VANT/);

    // Nullstill: alle må bli med på nytt, og navnet huskes.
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
