// Tell elgene: dyr løper over skjermen, og bare elgene skal telles.
const DECOYS = ['🐄', '🐖', '🐐', '🐑', '🐎'];

export default {
  id: 'elger',
  name: 'Tell elgene',
  emoji: '🦌',
  instruction:
    'Dyr løper over skjermen. Tell bare elgene 🦌 (ja, vi vet at det er en hjort). Etterpå skal du svare hvor mange det var.',
  start(api) {
    const { W, H, level } = api;
    const moose = api.randInt(4, level >= 2 ? 6 : 8);
    const decoys = api.randInt(3, level >= 2 ? 4 : 6);
    const slow = 1 - 0.12 * level;
    const wrap = api.el('div', 'g-elger');
    const label = api.el('div', 'g-label', wrap, 'Tell elgene!');
    const kinds = api.shuffle([...Array(moose).fill('🦌'), ...Array.from({ length: decoys }, () => api.pick(DECOYS))]);
    const spawnSpan = 4.2;
    const herd = kinds.map((emoji, i) => {
      const dir = api.rng() < 0.5 ? 1 : -1;
      const size = api.rand(40, 56);
      const node = api.el('div', 'dyr', wrap, emoji);
      node.style.fontSize = `${size}px`;
      node.style.top = `${api.rand(H * 0.12, H * 0.8)}px`;
      const x = dir === 1 ? -size * 1.4 : W + size * 0.2;
      node.style.transform = `translateX(${x}px)`;
      return {
        node,
        dir,
        size,
        x,
        speed: api.rand(150, 270) * slow,
        startAt: (i / kinds.length) * spawnSpan + api.rand(0, 0.35),
        done: false,
      };
    });
    let t = 0;
    let phase = 'watch';

    api.loop((dt) => {
      if (phase !== 'watch') return;
      t += dt;
      let running = 0;
      for (const a of herd) {
        if (a.done) continue;
        running += 1;
        if (t < a.startAt) continue;
        a.x += a.dir * a.speed * dt;
        a.node.style.transform = `translateX(${a.x}px) scaleX(${a.dir === 1 ? -1 : 1})`;
        if ((a.dir === 1 && a.x > W + 10) || (a.dir === -1 && a.x < -a.size * 1.5)) {
          a.done = true;
          a.node.remove();
        }
      }
      if (running === 0) ask();
    });

    function ask() {
      phase = 'ask';
      label.textContent = 'Hvor mange ELGER?';
      const options = new Set([moose]);
      while (options.size < 4) {
        const guess = moose + api.pick([-2, -1, 1, 2, 3]);
        if (guess >= 1) options.add(guess);
      }
      const grid = api.el('div', 'answer-grid', wrap);
      let answered = false;
      const bar = api.timebar(6 + level, () => {
        answered = true;
        api.fail(`Svar da! Det var ${moose} elger.`);
      });
      for (const n of [...options].sort((a, b) => a - b)) {
        const b = api.el('button', 'answer-btn', grid, String(n));
        api.on(b, 'pointerdown', (e) => {
          e.preventDefault();
          if (answered) return;
          answered = true;
          bar.stop();
          b.classList.add(n === moose ? 'right' : 'wrong');
          if (n === moose) api.timeout(() => api.win(), 350);
          else api.timeout(() => api.fail(`Det var ${moose} elger. Så du dobbelt?`), 600);
        });
      }
    }
  },
};
