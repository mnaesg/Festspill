// Databasereglene (krever Firebase-emulatoren): bare verten styrer runden,
// spillere kan bare skrive til seg selv, og rommet kan ikke kapres.
const assert = require('assert');
const { BASE, launch, watchErrors } = require('./helpers.cjs');

const ROOM = `regler${Date.now().toString(36)}`;

(async () => {
  const errors = [];
  const browser = await launch();
  try {
    const host = await (await browser.newContext()).newPage();
    watchErrors(host, 'host', errors);
    await host.goto(`${BASE}/host.html?emu&rom=${ROOM}`);
    await host.waitForSelector('#v-lobby:not([hidden])');

    const thief = await (await browser.newContext()).newPage();
    await thief.goto(`${BASE}/host.html?emu&rom=${ROOM}`);
    await thief.waitForSelector('#v-taken:not([hidden])');

    const makePlayer = async (name) => {
      const p = await (await browser.newContext()).newPage();
      watchErrors(p, name, errors);
      await p.goto(`${BASE}/index.html?emu&test&rom=${ROOM}`);
      await p.fill('#name', name);
      await p.click('#join-btn');
      await p.waitForSelector('#s-lobby:not([hidden])');
      return p;
    };
    const a = await makePlayer('Anne');
    const b = await makePlayer('Bjørn');
    const bUid = await b.evaluate(() => window.__fs.uid);

    // Prøver en skriving med spillerens innlogging og returnerer feilkoden (eller 'ok').
    const attempt = (page, path, value) =>
      page.evaluate(
        async ({ path, value }) => {
          const { getApps } = await import('./js/vendor/firebase/firebase-app.js');
          const fd = await import('./js/vendor/firebase/firebase-database.js');
          try {
            await fd.set(fd.ref(fd.getDatabase(getApps()[0]), path), value);
            return 'ok';
          } catch (err) {
            return String(err.code || err.message);
          }
        },
        { path, value },
      );

    const denied = /permission[_ ]denied/i;
    assert.match(await attempt(a, `rooms/${ROOM}/state/phase`, 'finished'), denied, 'spiller kan ikke styre runden');
    assert.match(await attempt(a, `rooms/${ROOM}/hostUid`, 'meg'), denied, 'spiller kan ikke ta over rommet');
    assert.match(await attempt(a, `rooms/${ROOM}/players/${bUid}/progress`, 99), denied, 'kan ikke endre andres fremgang');
    const aUid = await a.evaluate(() => window.__fs.uid);
    assert.equal(await attempt(a, `rooms/${ROOM}/players/${aUid}/progress`, 1), 'ok', 'kan oppdatere egen fremgang');
    assert.match(await attempt(a, `rooms/${ROOM}/players/${aUid}/name`, 'x'.repeat(40)), denied, 'for langt navn avvises');

    // Verten kan sparke ut en spiller.
    host.once('dialog', (d) => d.accept());
    await host.hover('#host-players .host-chip:has-text("Bjørn")');
    await host.click('#host-players .host-chip:has-text("Bjørn") .kick');
    await b.waitForSelector('#s-join:not([hidden])');
    console.log('Regeltest OK');
  } finally {
    if (errors.length) console.error(errors.join('\n'));
    await browser.close();
  }
  if (errors.length) process.exit(1);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
