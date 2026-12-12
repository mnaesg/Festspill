// Røyktest: alle sider lastes uten feil, og hvert minispill kan startes.
const { BASE, PHONE, TV, launch, watchErrors, shot, sleep } = require('./helpers.cjs');

(async () => {
  const errors = [];
  const browser = await launch();
  try {
    const tv = await browser.newContext(TV);
    const host = await tv.newPage();
    watchErrors(host, 'host', errors);
    await host.goto(`${BASE}/host.html?demo`);
    await host.waitForSelector('#v-lobby:not([hidden]) #qr svg');
    await shot(host, 'smoke-host-lobby');

    const phone = await browser.newContext(PHONE);
    const p = await phone.newPage();
    watchErrors(p, 'player', errors);
    await p.goto(`${BASE}/index.html?demo`);
    await p.waitForSelector('#s-join:not([hidden])');
    await shot(p, 'smoke-player-join');

    const ids = await p.evaluate(async () => (await import('./js/games/index.js')).GAME_LIST.map((g) => g.id));
    for (const id of ids) {
      await p.goto(`${BASE}/index.html?spill=${id}&test`);
      await p.waitForSelector('#overlay.intro:not([hidden]) .intro-go:not([disabled])');
      await shot(p, `smoke-intro-${id}`);
      await p.click('.intro-go');
      await sleep(id === 'elger' ? 1500 : 900);
      await shot(p, `smoke-game-${id}`);
    }
    console.log(`Spill testet: ${ids.length}`);
  } finally {
    await browser.close();
  }
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log('Røyktest OK');
})();
