// Husk rekkefølgen: knappene lyser i en rekkefølge som skal gjentas.
const SYMS = [
  { e: '🧀', c: '#f2b134', f: 392 },
  { e: '🦌', c: '#b07a45', f: 494 },
  { e: '🍺', c: '#e8890c', f: 587 },
  { e: '🌮', c: '#d9534f', f: 698 },
];

export default {
  id: 'simon',
  name: 'Husk rekkefølgen',
  emoji: '🧠',
  instruction: 'Se nøye på hvilke knapper som lyser, og trykk dem i samme rekkefølge etterpå.',
  start(api) {
    const len = Math.max(3, 5 - api.level);
    const seq = Array.from({ length: len }, () => api.randInt(0, SYMS.length - 1));
    const wrap = api.el('div', 'g-simon');
    const label = api.el('div', 'g-label', wrap, 'Se nøye …');
    const grid = api.el('div', 'simon-grid', wrap);
    let mode = 'watch';
    let pos = 0;

    const buttons = SYMS.map((s, i) => {
      const b = api.el('button', 'simon-btn', grid, s.e);
      b.style.setProperty('--c', s.c);
      api.on(b, 'pointerdown', (e) => {
        e.preventDefault();
        press(i);
      });
      return b;
    });

    function flash(i, ms) {
      const b = buttons[i];
      b.classList.add('lit');
      api.sfx.note(SYMS[i].f);
      api.timeout(() => b.classList.remove('lit'), ms);
    }

    const on = 520;
    const off = 230;
    seq.forEach((s, k) => api.timeout(() => flash(s, on), 700 + k * (on + off)));
    api.timeout(() => {
      mode = 'input';
      label.textContent = 'Din tur!';
      grid.classList.add('ready');
      api.timebar(9 + 2 * api.level, () => {
        mode = 'done';
        api.fail('Tiden gikk ut. Hukommelsen din ligger i bunnen av glasset.');
      });
    }, 700 + len * (on + off));

    function press(i) {
      if (mode !== 'input') return;
      flash(i, 220);
      if (i !== seq[pos]) {
        mode = 'done';
        buttons[i].classList.add('wrong');
        api.timeout(() => api.fail(`Feil! Det skulle vært ${SYMS[seq[pos]].e}.`), 500);
        return;
      }
      pos += 1;
      if (pos >= seq.length) {
        mode = 'done';
        api.timeout(() => api.win(), 350);
      }
    }
  },
};
