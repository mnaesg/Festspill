// Fargeforvirring (Stroop): trykk på fargen ordet er skrevet med – eller ordet, når det står ORDET.
// Grønn er utelatt med vilje: rød/grønn er den vanligste fargeblindheten.
const COLORS = [
  { name: 'RØD', css: '#ff4d4d', ink: '#fff' },
  { name: 'BLÅ', css: '#3f8cff', ink: '#fff' },
  { name: 'GUL', css: '#ffd43b', ink: '#1a1a1a' },
  { name: 'HVIT', css: '#ffffff', ink: '#1a1a1a' },
];

export default {
  id: 'farger',
  name: 'Fargeforvirring',
  emoji: '🎨',
  instruction:
    'Et fargeord vises i feil farge. Trykk på FARGEN ordet er skrevet med, ikke det som står. Men følg med: noen ganger skal du trykke på ORDET!',
  start(api) {
    const ROUNDS = 5;
    const per = 3 + 0.6 * api.level;
    const wrap = api.el('div', 'g-farger');
    const counter = api.el('div', 'g-counter', wrap);
    const rule = api.el('div', 'farge-rule', wrap);
    const word = api.el('div', 'farge-word', wrap);
    const grid = api.el('div', 'farge-grid', wrap);
    let i = 0;
    let answer = null;
    let kind = 'FARGEN';
    let shown = null;
    let locked = false;
    let bar = null;

    for (const c of api.shuffle(COLORS)) {
      const b = api.el('button', 'farge-btn', grid, c.name);
      b.style.background = c.css;
      b.style.color = c.ink;
      api.on(b, 'pointerdown', (e) => {
        e.preventDefault();
        choose(c, b);
      });
    }

    function next() {
      if (i >= ROUNDS) {
        locked = true;
        if (bar) bar.stop();
        api.timeout(() => api.win(), 250);
        return;
      }
      const w = api.pick(COLORS);
      const ink = api.pick(COLORS.filter((c) => c !== w));
      kind = i >= 2 && api.rng() < 0.4 ? 'ORDET' : 'FARGEN';
      answer = kind === 'FARGEN' ? ink : w;
      shown = { w, ink };
      rule.textContent = kind === 'FARGEN' ? 'Trykk på FARGEN' : 'Trykk på ORDET!';
      rule.classList.toggle('twist', kind === 'ORDET');
      word.textContent = w.name;
      word.style.color = ink.css;
      word.classList.remove('pop');
      void word.offsetWidth;
      word.classList.add('pop');
      counter.textContent = `${i + 1} / ${ROUNDS}`;
      bar = api.timebar(per, () => {
        locked = true;
        api.fail('For treg! Fargene ble visst for mye for deg.');
      });
    }

    function choose(c, b) {
      if (locked) return;
      if (c === answer) {
        api.sfx.tap();
        i += 1;
        next();
        return;
      }
      locked = true;
      if (bar) bar.stop();
      b.classList.add('wrong');
      const why = kind === 'FARGEN' ? `Fargen var ${shown.ink.name}.` : `Ordet var ${shown.w.name}.`;
      api.timeout(() => api.fail(`Feil! ${why}`), 600);
    }

    next();
  },
};
