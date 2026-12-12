// Enarmet banditt: stopp tre hjul på samme symbol.
const SYMS = ['🍺', '🎅', '🧀', '🎄', '🦌'];
const N = SYMS.length;
const symAt = (m) => SYMS[((m % N) + N) % N];

export default {
  id: 'banditt',
  name: 'Enarmet banditt',
  emoji: '🎰',
  instruction: 'Stopp hjulene ett og ett med STOPP-knappen. Alle tre må lande på symbolet som vises øverst.',
  start(api) {
    const target = api.pick(SYMS);
    const wrap = api.el('div', 'g-banditt');
    const label = api.el('div', 'g-label', wrap, `Få tre ${target} på rad!`);
    const machine = api.el('div', 'slot', wrap);
    const cell = Math.min(88, api.W * 0.23, (api.H - 220) / 3);
    machine.style.setProperty('--cell', `${cell}px`);
    const reels = [0, 1, 2].map((i) => {
      const reel = api.el('div', 'reel', machine);
      const nodes = Array.from({ length: 5 }, () => api.el('div', 'sym', reel));
      return {
        reel,
        nodes,
        p: api.rand(0, N),
        speed: (2.8 + 0.4 * i) * (1 - 0.15 * api.level),
        stopped: false,
        snap: null,
      };
    });
    const btn = api.el('button', 'btn btn-go slot-btn', wrap, 'STOPP!');
    let next = 0;
    let over = false;

    // Symbol m står midt i vinduet når p === m. Økende p ruller hjulet nedover.
    function render(r) {
      const base = Math.round(r.p);
      r.nodes.forEach((node, j) => {
        const m = base + j - 2;
        const sym = symAt(m);
        if (node.textContent !== sym) node.textContent = sym;
        node.style.transform = `translateY(${(r.p - m + 1) * cell}px)`;
      });
    }

    api.loop((dt) => {
      for (const r of reels) {
        if (!r.stopped) {
          r.p += r.speed * dt;
        } else if (r.snap) {
          r.snap.t = Math.min(1, r.snap.t + dt / 0.12);
          r.p = r.snap.from + (r.snap.to - r.snap.from) * r.snap.t;
          if (r.snap.t >= 1) r.snap = null;
        }
        render(r);
      }
    });

    api.on(btn, 'pointerdown', (e) => {
      e.preventDefault();
      if (over || next > 2) return;
      const r = reels[next];
      next += 1;
      r.stopped = true;
      const to = Math.round(r.p);
      r.snap = { from: r.p, to, t: 0 };
      const sym = symAt(to);
      api.sfx.tap();
      if (sym !== target) {
        over = true;
        r.reel.classList.add('bad');
        btn.disabled = true;
        api.timeout(() => api.fail(`Det ble ${sym}. Huset vinner alltid.`), 800);
        return;
      }
      r.reel.classList.add('good');
      if (next === 3) {
        over = true;
        btn.disabled = true;
        machine.classList.add('jackpot');
        label.textContent = 'JACKPOT!';
        api.sfx.win();
        api.timeout(() => api.win(), 900);
      }
    });

    api.timebar(15, () => {
      over = true;
      api.fail('Du nølte for lenge. Kasinoet stengte.');
    });
  },
};
