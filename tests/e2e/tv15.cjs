// Storskjermen med 15 spillere (simulert i demo-modus): lobby, løp og resultat.
const { BASE, TV, launch, watchErrors, shot, sleep } = require('./helpers.cjs');

const ROOM = `tv${Date.now().toString(36)}`;
const NAMES = [
  'Tørste-Tor', 'Pils-Per', 'Glögg-Geir', 'Akevitt-Arne', 'Bayer-Bjørn', 'Stout-Stian', 'Lager-Lars',
  'Porter-Pål', 'IPA-Ivar', 'Mjød-Magnus', 'Cider-Sindre', 'Bokk-Bård', 'Fatøl-Frode', 'Humle-Henrik',
  'Malt-Martin',
];
const EMOJIS = ['🎅', '🦌', '🍺', '👹', '⛄', '🐷', '🤡', '💀', '🎄', '🥨', '🌶️', '🐸', '🦆', '🍖', '🧀'];

(async () => {
  const errors = [];
  const browser = await launch();
  try {
    const page = await (await browser.newContext(TV)).newPage();
    watchErrors(page, 'tv', errors);
    await page.goto(`${BASE}/host.html?demo&rom=${ROOM}`);
    await page.waitForSelector('#v-lobby:not([hidden]) #qr svg');
    const write = (entries) =>
      page.evaluate(
        ({ entries }) => {
          for (const [k, v] of entries) localStorage.setItem(`festspill-demo:${k}`, JSON.stringify(v));
          new BroadcastChannel('festspill-demo').postMessage({ type: 'changed' });
        },
        { entries },
      );
    const now = await page.evaluate(() => Date.now());
    const players = NAMES.map((name, i) => [
      `rooms/${ROOM}/players/p${i}`,
      { name, emoji: EMOJIS[i], joinedAt: now + i, online: true },
    ]);
    await write(players);
    await sleep(800);
    await shot(page, 'tv15-lobby');

    const games = ['stoppeklokke', 'polse', 'farger', 'grontlys', 'brunost', 'elger', 'troll', 'simon', 'finn', 'sti', 'banditt', 'balanse', 'skjenk', 'ikketrykk', 'piler'];
    await write([[`rooms/${ROOM}/state`, { phase: 'playing', round: 1, games, seed: 1, startAt: now - 154000 }]]);
    await write(
      players.map(([k, p], i) => [k, { ...p, round: 1, progress: Math.max(0, 13 - i), progressAt: now + i, fails: (i * 7) % 5 }]),
    );
    await sleep(1500);
    await shot(page, 'tv15-race');

    await page.evaluate(() => document.querySelector('#controls').removeAttribute('hidden'));
    const finishers = players.map(([k, p], i) => [
      k,
      { ...p, round: 1, progress: i < 3 ? 15 : Math.max(0, 13 - i), finishedAt: i < 3 ? now - 60000 + i * 9000 : 0, progressAt: now + i, fails: (i * 7) % 5 },
    ]);
    await write(finishers);
    // Runden slutter ikke når én er i mål, men når tiden er ute.
    await write([[`rooms/${ROOM}/state`, { phase: 'playing', round: 1, games, seed: 1, startAt: now - 154000, endsAt: now - 1000 }]]);
    await page.waitForSelector('#v-finished:not([hidden])');
    await sleep(2500);
    await shot(page, 'tv15-finished');
    console.log('TV-test OK');
  } finally {
    if (errors.length) console.error(errors.join('\n'));
    await browser.close();
  }
  if (errors.length) process.exit(1);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
