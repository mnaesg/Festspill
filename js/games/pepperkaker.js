// Fang pepperkakene: dra kurven og fang pepperkaker, men ikke kull.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export default {
  id: 'pepperkaker',
  name: 'Fang pepperkakene',
  emoji: '🍪',
  instruction: 'Dra kurven fram og tilbake og fang 10 pepperkaker 🍪. Ikke fang kull 🪨! Mister du tre pepperkaker, er det over.',
  start(api) {
    const { W, H, level } = api;
    const NEED = 10;
    const MAX_MISS = level >= 2 ? 4 : 3;
    const wrap = api.el('div', 'g-pepper');
    const counter = api.el('div', 'g-counter', wrap, `0 / ${NEED}`);
    const lives = api.el('div', 'g-label', wrap);
    const basketW = Math.min(118, W * 0.3) * (1 + 0.12 * level);
    const basket = api.el('div', 'kurv', wrap, '🧺');
    Object.assign(basket.style, { width: `${basketW}px`, fontSize: `${basketW * 0.62}px` });
    const lineY = H - 74;
    const items = [];
    wrap.items = items; // Brukes av de automatiske testene.
    let bx = W / 2;
    let caught = 0;
    let missed = 0;
    let over = false;
    let t = 0;
    let nextSpawn = 0.6;

    const showLives = () => {
      lives.textContent = `Mistet: ${'🍪'.repeat(missed)}${'⚪'.repeat(Math.max(0, MAX_MISS - missed))}`;
    };
    showLives();

    const follow = (e) => {
      const rect = wrap.getBoundingClientRect();
      bx = clamp(e.clientX - rect.left, basketW / 2, W - basketW / 2);
    };
    api.on(wrap, 'pointerdown', (e) => {
      e.preventDefault();
      follow(e);
    });
    api.on(wrap, 'pointermove', follow);

    function end(ok, why) {
      if (over) return;
      over = true;
      if (ok) {
        api.sfx.good();
        api.timeout(() => api.win(), 350);
      } else {
        api.sfx.fail();
        api.timeout(() => api.fail(why), 600);
      }
    }

    api.loop((dt) => {
      if (over) return;
      t += dt;
      basket.style.transform = `translate(${bx - basketW / 2}px, ${lineY}px)`;
      if (t >= nextSpawn) {
        const kind = api.rng() < 0.27 ? 'kull' : 'kake';
        const node = api.el('div', 'fall', wrap, kind === 'kull' ? '🪨' : '🍪');
        items.push({
          node,
          kind,
          x: api.rand(24, W - 24),
          y: -30,
          speed: (150 + 12 * caught + api.rand(0, 40)) * (1 - 0.12 * level),
          checked: false,
        });
        nextSpawn = t + api.rand(0.55, 0.85) * (1 + 0.1 * level);
      }
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.y += it.speed * dt;
        it.node.style.transform = `translate(${it.x - 20}px, ${it.y}px)`;
        if (!it.checked && it.y >= lineY - 18) {
          it.checked = true;
          if (Math.abs(it.x - bx) < basketW / 2) {
            it.node.remove();
            items.splice(i, 1);
            if (it.kind === 'kull') {
              end(false, 'Kull i kurven! Du har visst vært slem i år.');
              return;
            }
            caught += 1;
            counter.textContent = `${caught} / ${NEED}`;
            api.sfx.pop();
            if (caught >= NEED) end(true);
            continue;
          }
        }
        if (it.y > H + 20) {
          it.node.remove();
          items.splice(i, 1);
          if (it.kind === 'kake') {
            missed += 1;
            showLives();
            api.sfx.bonk();
            if (missed >= MAX_MISS) end(false, 'Tre pepperkaker i gulvet. Hunden takker for maten.');
          }
        }
      }
    });

    api.timebar(35 + 5 * level, () => end(false, `Bare ${caught} av ${NEED} pepperkaker. Julen er reddet av noen andre.`));
  },
};
