// Ni spillere samtidig mot Firebase-emulatoren, med alle 20 minispillene.
// Hver spiller har sin egen nettleserprofil og vinner/bommer tilfeldig så fort
// den kan. Testen sjekker underveis at vertens dashbord viser nøyaktig samme
// spill, fremdrift og antall forsøk som hver telefon, at alle får varsel om
// lederskifter (og aldri om at noen er i mål), og at sluttresultatet stemmer.
//   EMU-krav: firebase emulators:start --only auth,database (med reglene lastet).
const assert = require('assert');
const { BASE, PHONE, launch, watchErrors, shot, sleep, waitFor } = require('./helpers.cjs');

const ROOM = `ni${Date.now().toString(36)}`;
const COUNT = 9;
const FAIL_RATE = 0.25;
const NAMES = ['Tørste-Tor', 'Pils-Per', 'Glögg-Geir', 'Akevitt-Arne', 'Bayer-Bjørn', 'Stout-Stian', 'Lager-Lars', 'Porter-Pål', 'IPA-Ivar'];

(async () => {
  const errors = [];
  const browser = await launch();
  try {
    const host = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
    watchErrors(host, 'vert', errors);
    await host.goto(`${BASE}/host.html?emu&rom=${ROOM}&vis=dashbord`);
    await host.waitForSelector('#v-dash:not([hidden])');
    assert.match(await host.textContent('#btn-start'), /20 spill · 15 min/);

    const players = [];
    for (const name of NAMES.slice(0, COUNT)) {
      const page = await (await browser.newContext(PHONE)).newPage();
      watchErrors(page, name, errors);
      await page.goto(`${BASE}/index.html?emu&test&rom=${ROOM}`);
      await page.fill('#name', name);
      await page.click('#join-btn');
      await page.waitForSelector('#s-lobby:not([hidden])');
      players.push({ name, page, attempts: 0, fails: 0, leads: [] });
    }
    await waitFor(async () => (await host.$$('#dash-rows tr')).length === COUNT, { what: '9 spillere på dashbordet' });

    await host.click('#btn-start');
    for (const p of players) await p.page.waitForSelector('#s-playing:not([hidden])', { timeout: 20000 });
    const t0 = Date.now();

    // En tilskuer på mobil ser dashbordet, men kan ikke styre runden.
    const watcher = await (await browser.newContext({ ...PHONE, viewport: { width: 390, height: 844 } })).newPage();
    watchErrors(watcher, 'tilskuer', errors);
    await watcher.goto(`${BASE}/host.html?emu&rom=${ROOM}&tilskuer&vis=dashbord`);
    await waitFor(async () => (await watcher.$$('#dash-rows tr')).length === COUNT, { what: 'tilskueren ser alle' });
    for (const id of ['#btn-start', '#btn-end', '#btn-new', '#btn-reset', '#btn-settings']) {
      assert.equal(await watcher.isVisible(id), false, `${id} skjult for tilskuer`);
    }
    assert.equal(await watcher.$$eval('.d-kick', (b) => b.length), 0, 'tilskuer kan ikke fjerne spillere');

    // Samle opp alle ledervarsler hver telefon får.
    for (const p of players) {
      await p.page.exposeFunction('__leadSeen', (text) => p.leads.push(text));
      await p.page.evaluate(() => {
        const b = document.querySelector('#lead-banner');
        new MutationObserver(() => {
          if (!b.hidden) window.__leadSeen(b.textContent);
        }).observe(b, { attributes: true, attributeFilter: ['hidden', 'class'], childList: true });
      });
    }

    const introReady = (page) =>
      page.evaluate(() => !!document.querySelector('#overlay.intro:not([hidden]) .intro-go:not([disabled])'));

    async function run(p, rnd) {
      for (;;) {
        const screen = await p.page.evaluate(() => window.__fs.screen);
        if (screen !== 'playing') return screen;
        if (!(await introReady(p.page))) {
          await sleep(60);
          continue;
        }
        await p.page.evaluate(() => window.__fs.go());
        await waitFor(() => p.page.evaluate(() => window.__fs.game || window.__fs.screen !== 'playing'), { what: `${p.name} spiller` });
        const win = rnd() > FAIL_RATE;
        p.attempts += 1;
        if (!win) p.fails += 1;
        await p.page.evaluate((w) => (w ? window.__fs.win() : window.__fs.fail('Testbom')), win);
      }
    }

    // Sjekker at dashbordet viser det samme som telefonene, for spillere som står på et introkort.
    let checks = 0;
    async function compare() {
      const dash = await host.evaluate(() =>
        Object.fromEntries(
          [...document.querySelectorAll('#dash-rows tr')].map((tr) => [
            tr.querySelector('.d-name-text').textContent,
            { now: tr.querySelector('.d-now').textContent, attempts: Number(tr.querySelector('.d-attempts').textContent) },
          ]),
        ),
      );
      for (const p of players) {
        const phone = await p.page.evaluate(() => {
          const o = document.querySelector('#overlay.intro:not([hidden])');
          return o && { title: o.querySelector('.intro-title').textContent, count: o.querySelector('.intro-count').textContent, progress: window.__fs.hud.progress };
        });
        if (!phone) continue;
        // Gi databasen et øyeblikk på å komme à jour, og sjekk på nytt hvis det ikke stemmer.
        const row = dash[p.name];
        if (row.now.includes(phone.title) && row.now.startsWith(`${phone.progress + 1}/20`)) {
          checks += 1;
          continue;
        }
        await sleep(700);
        const again = await host.evaluate((n) => {
          const tr = [...document.querySelectorAll('#dash-rows tr')].find((r) => r.querySelector('.d-name-text').textContent === n);
          return tr.querySelector('.d-now').textContent;
        }, p.name);
        const still = await p.page.evaluate(() => window.__fs.hud.progress);
        if (still === phone.progress) {
          assert.ok(again.includes(phone.title), `${p.name}: dashbordet viser «${again}», telefonen «${phone.title}»`);
          checks += 1;
        }
      }
    }

    const seeded = (seed) => () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const runners = players.map((p, i) => run(p, seeded(1000 + i * 77)));
    let done = false;
    const checker = (async () => {
      let shotTaken = false;
      while (!done) {
        await sleep(2500);
        if (done) break;
        await compare();
        if (!shotTaken && Date.now() - t0 > 15000) {
          shotTaken = true;
          await shot(watcher, 'nine-dash-mobil');
          await shot(host, 'nine-dash');
          await host.keyboard.press('d');
          await sleep(600);
          await shot(host, 'nine-tv');
          await host.keyboard.press('d');
        }
      }
    })();
    const ends = await Promise.all(runners);
    done = true;
    await checker;
    console.log(`Alle ni ferdige etter ${Math.round((Date.now() - t0) / 1000)} s. Sluttskjermer: ${[...new Set(ends)].join(', ')}`);
    console.log(`Dashbord-sjekker som stemte: ${checks}`);
    assert.ok(checks >= 20, 'dashbordet ble sjekket mange ganger underveis');

    // Når alle er i mål, avslutter verten runden.
    await host.keyboard.press('d');
    await host.waitForSelector('#v-finished:not([hidden])', { timeout: 15000 });
    for (const p of players) await p.page.waitForSelector('#s-results:not([hidden])', { timeout: 15000 });

    // Dashbordet (etter runden) har samme antall forsøk og bom som testen telte.
    await host.keyboard.press('d');
    await host.waitForSelector('#v-dash:not([hidden])');
    await sleep(500);
    const final = await host.evaluate(() =>
      [...document.querySelectorAll('#dash-rows tr')].map((tr) => ({
        name: tr.querySelector('.d-name-text').textContent,
        place: Number(tr.querySelector('.d-place').textContent),
        attempts: Number(tr.querySelector('.d-attempts').textContent),
        fails: Number(tr.querySelector('.d-fails').textContent),
        status: tr.querySelector('.d-status').textContent,
      })),
    );
    for (const p of players) {
      const row = final.find((r) => r.name === p.name);
      assert.equal(row.status, 'I mål', `${p.name} er i mål`);
      assert.equal(row.attempts, p.attempts, `${p.name}: forsøk på dashbordet`);
      assert.equal(row.fails, p.fails, `${p.name}: bom på dashbordet`);
    }
    await shot(host, 'nine-dash-final');

    // Alle telefoner viser samme vinner, og rekkefølgen følger måltidene.
    const winners = new Set();
    for (const p of players) winners.add(await p.page.textContent('#res-list .rank-row:first-child .rank-who'));
    assert.equal(winners.size, 1, 'alle ser samme vinner');
    const order = await players[0].page.evaluate(() =>
      [...document.querySelectorAll('#res-list .rank-row')].map((r) => r.querySelector('.rank-prog').textContent),
    );
    const secs = order.map((t) => {
      const m = /(\d+):(\d\d)/.exec(t);
      return Number(m[1]) * 60 + Number(m[2]);
    });
    assert.deepEqual([...secs].sort((a, b) => a - b), secs, 'sortert etter måltid');

    // Ledervarsler: alle fikk minst ett, og ingen handlet om å komme i mål.
    const counts = players.map((p) => p.leads.length);
    console.log(`Ledervarsler per telefon: ${counts.join(', ')}`);
    assert.ok(counts.every((c) => c >= 1), 'alle fikk ledervarsler');
    assert.ok(players.every((p) => p.leads.every((t) => /ledelsen/.test(t) && !/mål/.test(t))));
    await shot(players[0].page, 'nine-player-results');
    console.log('Nitest OK');
  } finally {
    if (errors.length) console.error(errors.join('\n'));
    await browser.close();
  }
  if (errors.length) process.exit(1);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
