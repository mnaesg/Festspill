// Finn den som skiller seg ut: én figur er litt annerledes enn resten.
const PAIRS = [
  ['🍺', '🍻'],
  ['🎄', '🌲'],
  ['😐', '😑'],
  ['🙂', '🙃'],
  ['🔔', '🔕'],
  ['🌝', '🌚'],
  ['🎅', '🤶'],
  ['🕐', '🕑'],
  ['😀', '😃'],
  ['🐑', '🐏'],
  ['🦌', '🐐'],
  ['🥶', '🥵'],
];

export default {
  id: 'finn',
  name: 'Finn den som skiller seg ut',
  emoji: '🔍',
  instruction: 'Én av figurene er annerledes. Finn den og trykk på den. Tre runder, og rutenettet blir større hver gang.',
  start(api) {
    const sizes = api.level >= 2 ? [3, 4, 5] : [4, 5, 6];
    const per = 6.5 + 1.5 * api.level;
    const wrap = api.el('div', 'g-finn');
    const counter = api.el('div', 'g-counter', wrap);
    const board = api.el('div', 'finn-board', wrap);
    const pairs = api.shuffle(PAIRS);
    let stage = 0;
    let odd = -1;
    let locked = false;
    let bar = null;

    function round() {
      const n = sizes[stage];
      const [same, other] = api.rng() < 0.5 ? pairs[stage] : [...pairs[stage]].reverse();
      odd = api.randInt(0, n * n - 1);
      board.innerHTML = '';
      board.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
      const side = Math.min(api.W - 24, api.H - 90);
      board.style.width = `${side}px`;
      board.style.setProperty('--fs', `${(side / n) * 0.58}px`);
      for (let k = 0; k < n * n; k++) {
        const cell = api.el('button', 'finn-cell', board, k === odd ? other : same);
        cell.dataset.k = k;
      }
      counter.textContent = `${stage + 1} / ${sizes.length}`;
      locked = false;
      bar = api.timebar(per, () => {
        locked = true;
        reveal();
        api.timeout(() => api.fail('Den sto der hele tiden …'), 900);
      });
    }

    function reveal() {
      const cell = board.children[odd];
      if (cell) cell.classList.add('reveal');
    }

    api.on(board, 'pointerdown', (e) => {
      const cell = e.target.closest('.finn-cell');
      if (!cell || locked) return;
      e.preventDefault();
      if (Number(cell.dataset.k) === odd) {
        api.sfx.good();
        stage += 1;
        if (stage >= sizes.length) {
          locked = true;
          bar.stop();
          cell.classList.add('reveal');
          api.timeout(() => api.win(), 300);
        } else {
          round();
        }
        return;
      }
      locked = true;
      bar.stop();
      cell.classList.add('wrong');
      reveal();
      api.timeout(() => api.fail('Den var helt lik de andre. Skjerp deg!'), 900);
    });

    round();
  },
};
