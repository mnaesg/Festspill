// Pil-panikk: sveip dit pila peker – eller stikk motsatt vei når det står MOTSATT.
const DIRS = {
  up: { rot: 0, key: 'ArrowUp' },
  right: { rot: 90, key: 'ArrowRight' },
  down: { rot: 180, key: 'ArrowDown' },
  left: { rot: 270, key: 'ArrowLeft' },
};
const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

export default {
  id: 'piler',
  name: 'Pil-panikk',
  emoji: '➡️',
  instruction: 'Sveip i retningen pila peker. Står det MOTSATT, skal du sveipe stikk motsatt vei!',
  start(api) {
    const COUNT = 8;
    const wrap = api.el('div', 'g-piler');
    const counter = api.el('div', 'g-counter', wrap);
    const tag = api.el('div', 'pil-tag', wrap, ' ');
    const arrow = api.el('div', 'pil', wrap);
    arrow.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6 L90 52 H64 V94 H36 V52 H10 Z"/></svg>';
    let i = 0;
    let dir = 'up';
    let flip = false;
    let over = false;
    let start = null;
    let bar = null;

    function next() {
      if (i >= COUNT) {
        over = true;
        if (bar) bar.stop();
        api.timeout(() => api.win(), 200);
        return;
      }
      dir = api.pick(Object.keys(DIRS));
      flip = i >= 2 && api.rng() < 0.4;
      arrow.style.setProperty('--rot', `${DIRS[dir].rot}deg`);
      arrow.className = flip ? 'pil opp' : 'pil';
      void arrow.offsetWidth;
      arrow.classList.add('pop');
      tag.textContent = flip ? 'MOTSATT!' : ' ';
      tag.classList.toggle('on', flip);
      counter.textContent = `${i + 1} / ${COUNT}`;
      bar = api.timebar(1.9 - 0.06 * i + 0.35 * api.level, () => {
        over = true;
        api.fail('For treg! Pila rakk å ruste.');
      });
    }

    function answer(d) {
      if (over) return;
      if (d === (flip ? OPPOSITE[dir] : dir)) {
        api.sfx.tap();
        i += 1;
        next();
        return;
      }
      over = true;
      if (bar) bar.stop();
      api.fail(flip ? 'Det sto MOTSATT, din tulling!' : 'Feil vei! Pila pekte den andre veien.');
    }

    api.on(wrap, 'pointerdown', (e) => {
      e.preventDefault();
      start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });
    api.on(wrap, 'pointermove', (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (Math.hypot(dx, dy) < 36) return;
      start = null;
      answer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    });
    const reset = () => {
      start = null;
    };
    api.on(wrap, 'pointerup', reset);
    api.on(wrap, 'pointercancel', reset);
    api.on(window, 'keydown', (e) => {
      const d = Object.keys(DIRS).find((k) => DIRS[k].key === e.key);
      if (!d) return;
      e.preventDefault();
      answer(d);
    });

    next();
  },
};
