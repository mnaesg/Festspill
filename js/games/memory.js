// Julememory: finn alle parene. Kortene vises et lite øyeblikk før de snus.
const FACES = ['🎅', '🦌', '🍺', '🎄', '⛄', '🧦', '🍪', '🔔', '🎁', '⭐'];

export default {
  id: 'memory',
  name: 'Julememory',
  emoji: '🃏',
  instruction: 'Finn alle de seks parene! Kortene vises et lite øyeblikk først. Snu to og to kort.',
  start(api) {
    const PAIRS = 6;
    const faces = api.shuffle(FACES).slice(0, PAIRS);
    const wrap = api.el('div', 'g-memory');
    const counter = api.el('div', 'g-counter', wrap, `0 / ${PAIRS}`);
    const label = api.el('div', 'g-label', wrap, 'Husk kortene …');
    const grid = api.el('div', 'mem-grid', wrap);
    const cards = api.shuffle([...faces, ...faces]).map((face) => {
      const card = api.el('button', 'mem-card open', grid);
      card.type = 'button';
      card.face = face; // Brukes av de automatiske testene.
      api.el('span', 'mem-face', card, face);
      return card;
    });
    let first = null;
    let locked = true;
    let pairs = 0;
    let over = false;

    api.timeout(() => {
      cards.forEach((c) => c.classList.remove('open'));
      grid.classList.add('ready');
      label.textContent = 'Finn parene!';
      locked = false;
      api.timebar(30 + 8 * api.level, () => {
        over = true;
        api.fail(`Du fant ${pairs} av ${PAIRS} par. Hukommelsen druknet i gløgg.`);
      });
    }, 1800);

    api.on(grid, 'pointerdown', (e) => {
      const card = e.target.closest('.mem-card');
      if (!card || locked || over || card.classList.contains('open')) return;
      e.preventDefault();
      card.classList.add('open');
      api.sfx.tap();
      if (!first) {
        first = card;
        return;
      }
      const a = first;
      first = null;
      if (a.face === card.face) {
        a.classList.add('match');
        card.classList.add('match');
        pairs += 1;
        counter.textContent = `${pairs} / ${PAIRS}`;
        api.sfx.good();
        if (pairs >= PAIRS) {
          over = true;
          api.timeout(() => api.win(), 400);
        }
        return;
      }
      locked = true;
      api.timeout(() => {
        a.classList.remove('open');
        card.classList.remove('open');
        locked = false;
      }, 650);
    });
  },
};
