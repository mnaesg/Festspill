// IKKE TRYKK: ikke rør skjermen før tiden er ute, uansett hva den prøver å lure deg til.
const NOTIFS = [
  '💬 Mamma: Ring meg. Det haster!',
  '💬 Kompis: Hvor er du?? Vi venter',
  '🔋 Lavt batteri – trykk for å lukke',
  '🍺 Ølet ditt: Jeg savner deg',
  '📦 Posten: Pakken din kan ikke leveres. Trykk her',
];
const FAILS = [
  'Du trykket. Selvfølgelig trykket du.',
  'Én oppgave. ÉN oppgave.',
  'Impulskontroll: 0 av 10.',
  'Hva sto det på knappen? Nettopp.',
];

export default {
  id: 'ikketrykk',
  name: 'IKKE TRYKK!',
  emoji: '🔴',
  instruction: 'Ikke trykk på noe som helst før tiden er ute. Uansett hva skjermen sier. Uansett.',
  start(api) {
    const dur = Math.max(6, 8.5 - 0.5 * api.level);
    const wrap = api.el('div', 'g-ikke');
    const big = api.el('div', 'ikke-btn', wrap, 'IKKE TRYKK');
    const sub = api.el('div', 'ikke-sub', wrap, 'Ikke på noe. Ingenting. Null.');
    const t0 = performance.now();
    let over = false;

    api.timebar(dur, () => {
      over = true;
      sub.textContent = 'Utrolig. Du klarte å la være.';
      api.sfx.good();
      api.timeout(() => api.win(), 500);
    });

    api.on(wrap, 'pointerdown', (e) => {
      e.preventDefault();
      // Et lite pusterom, så et dobbelttrykk på KJØR ikke teller.
      if (over || performance.now() - t0 < 400) return;
      over = true;
      big.classList.add('pressed');
      api.fail(api.pick(FAILS));
    });

    const tricks = api.shuffle([
      () => {
        big.textContent = 'TRYKK NÅ!';
        big.classList.add('tempt');
        api.timeout(() => {
          big.textContent = 'IKKE TRYKK';
          big.classList.remove('tempt');
        }, 1100);
      },
      () => api.el('div', 'fake-next', wrap, 'Neste spill ▶'),
      () => api.el('div', 'fake-notif', wrap, api.pick(NOTIFS)),
      () => {
        const fake = api.el('div', 'fake-success', wrap);
        api.el('div', 'res-icon', fake, '✅');
        api.el('div', 'res-text', fake, 'RÅTT!');
        api.el('div', 'fake-tap', fake, 'Trykk for å fortsette');
      },
      () => {
        sub.textContent = 'Ok, nå kan du trykke 😇';
      },
    ]);
    [1.2, 2.5, 3.8, 5.0, 6.1]
      .filter((s) => s < dur - 0.6)
      .forEach((s, k) => api.timeout(tricks[k % tricks.length], s * 1000));
  },
};
