// Trykk når det står TRYKK! – men ikke når det står TRYNE, TRIKK eller noe annet tull.
const FAKES = [
  'TRYNE!', 'TRIKK!', 'TRØKK!', 'IKKE TRYKK!', 'TRYKT!', 'TYKK!', 'TRYGG!',
  'STRYK!', 'TRYKK IKKE!', 'KRYKKE!', 'TRØBBEL!', 'TRYLL!',
];
const FAKE_BG = ['#1fb36b', '#1fb36b', '#d62839', '#3f6cff', '#8e44ad'];

export default {
  id: 'grontlys',
  name: 'Trykk på TRYKK',
  emoji: '🚦',
  instruction:
    'Trykk så fort du kan når det står TRYKK! Står det noe annet (TRYNE, TRIKK …), skal du holde fingrene av fatet.',
  start(api) {
    const REAL = 3;
    const windowMs = 950 + 150 * api.level;
    // Siste signal er alltid et ekte, så alle fintene rekker å vises.
    const fakes = api.rng() < 0.5 ? ['F', 'F'] : ['F', 'F', 'F'];
    const seq = [...api.shuffle(['R', 'R', ...fakes]), 'R'];
    const panel = api.el('div', 'g-lys');
    const counter = api.el('div', 'g-counter', panel, `0 / ${REAL}`);
    const text = api.el('div', 'lys-text', panel, 'Vent …');
    let idx = 0;
    let hits = 0;
    let mode = 'wait';
    let lastFake = null;
    let lastFakeAt = 0;

    function idle() {
      mode = 'wait';
      panel.className = 'g-lys';
      panel.style.background = '';
      text.textContent = 'Vent …';
      api.timeout(show, api.rand(650, 1700));
    }

    function show() {
      const kind = seq[idx++];
      panel.className = 'g-lys on';
      if (kind === 'R') {
        mode = 'real';
        panel.style.background = '#1fb36b';
        text.textContent = 'TRYKK!';
        api.sfx.tick();
        api.timeout(() => {
          if (mode !== 'real') return;
          mode = 'done';
          api.fail('For treg! Bestemor reagerer raskere. Og hun er død.');
        }, windowMs);
      } else {
        mode = 'fake';
        lastFake = api.pick(FAKES);
        panel.style.background = api.pick(FAKE_BG);
        text.textContent = lastFake;
        api.timeout(() => {
          if (mode !== 'fake') return;
          lastFakeAt = performance.now();
          idle();
        }, windowMs);
      }
    }

    api.on(panel, 'pointerdown', (e) => {
      e.preventDefault();
      if (mode === 'real') {
        hits += 1;
        counter.textContent = `${hits} / ${REAL}`;
        api.sfx.good();
        mode = 'cool';
        panel.className = 'g-lys hit';
        text.textContent = '👍';
        if (hits >= REAL) {
          mode = 'done';
          api.timeout(() => api.win(), 350);
        } else {
          api.timeout(idle, 300);
        }
      } else if (mode === 'fake' || (mode === 'wait' && lastFake && performance.now() - lastFakeAt < 450)) {
        mode = 'done';
        api.fail(`Det sto «${lastFake}». Lær deg å lese.`);
      } else if (mode === 'wait') {
        mode = 'done';
        api.fail('Tjuvstart! Du trykket før det sto noe.');
      }
    });

    idle();
  },
};
