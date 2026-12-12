// Klask trollet: slå trollene, men for all del ikke bestemor eller nissen.
const LOOKS = { troll: '👹', bestemor: '👵', nisse: '🎅' };

export default {
  id: 'troll',
  name: 'Klask trollet',
  emoji: '👹',
  instruction: 'Klask trollene 👹 når de titter opp! Men IKKE bestemor 👵 eller nissen 🎅. Klask 8 troll før tiden går ut.',
  start(api) {
    const NEED = 8;
    const showMs = 950 + 150 * api.level;
    const wrap = api.el('div', 'g-troll');
    const counter = api.el('div', 'g-counter', wrap, `0 / ${NEED}`);
    const grid = api.el('div', 'troll-grid', wrap);
    let hits = 0;
    let over = false;

    const holes = Array.from({ length: 9 }, () => {
      const hole = api.el('div', 'hole', grid);
      const who = api.el('div', 'who', hole);
      const h = { hole, who, kind: null, token: null };
      api.on(hole, 'pointerdown', (e) => {
        e.preventDefault();
        whack(h);
      });
      return h;
    });

    api.timebar(15 + 3 * api.level, () => {
      over = true;
      api.fail(`Bare ${hits} av ${NEED} troll. Trollene vant.`);
    });

    function hide(h, token) {
      if (token && h.token !== token) return;
      h.kind = null;
      h.token = null;
      h.hole.classList.remove('up', 'hit');
    }

    function spawn() {
      if (over) return;
      const free = holes.filter((h) => !h.kind);
      if (free.length) {
        const h = api.pick(free);
        const r = api.rng();
        h.kind = r < 0.7 ? 'troll' : r < 0.88 ? 'bestemor' : 'nisse';
        h.who.textContent = LOOKS[h.kind];
        h.hole.classList.add('up');
        const token = {};
        h.token = token;
        api.timeout(() => hide(h, token), h.kind === 'troll' ? showMs : showMs + 200);
      }
      api.timeout(spawn, api.rand(450, 800) * (1 + 0.12 * api.level));
    }

    function whack(h) {
      if (over || !h.kind || h.kind === 'hit') return;
      if (h.kind === 'troll') {
        hits += 1;
        counter.textContent = `${hits} / ${NEED}`;
        api.sfx.bonk();
        h.kind = 'hit';
        h.hole.classList.add('hit');
        const token = h.token;
        api.timeout(() => hide(h, token), 200);
        if (hits >= NEED) {
          over = true;
          api.timeout(() => api.win(), 300);
        }
        return;
      }
      over = true;
      h.hole.classList.add('oops');
      api.sfx.fail();
      const why =
        h.kind === 'bestemor'
          ? 'Du klasket til bestemor! Hun hadde med seg krumkaker.'
          : 'Du slo nissen. Ingen pakker til deg i år.';
      api.timeout(() => api.fail(why), 550);
    }

    api.timeout(spawn, 400);
  },
};
