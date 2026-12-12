// Hvor er nissen? Nissen gjemmer seg under en kopp, koppene bytter plass, og du må følge med.
export default {
  id: 'nissen',
  name: 'Hvor er nissen?',
  emoji: '🎩',
  instruction: 'Nissen gjemmer seg under en av koppene. Følg med mens de bytter plass, og trykk på koppen han er under.',
  start(api) {
    const { W, H, level } = api;
    const wrap = api.el('div', 'g-nissen');
    const label = api.el('div', 'g-label nissen-label', wrap, 'Her er nissen …');
    const cupW = Math.min(104, W * 0.26);
    const gap = (W - 3 * cupW) / 4;
    const slotX = [0, 1, 2].map((i) => gap + i * (cupW + gap));
    const swaps = Math.max(4, 7 - level);
    const slow = 1 + 0.18 * level;
    const hidden = api.randInt(0, 2);
    let over = false;
    let asking = false;

    const cups = [0, 1, 2].map((i) => {
      const box = api.el('div', 'kopp-slot', wrap);
      Object.assign(box.style, { width: `${cupW}px`, height: `${cupW * 1.25}px`, top: `${H * 0.32}px` });
      box.style.transform = `translateX(${slotX[i]}px)`;
      if (i === hidden) api.el('div', 'kopp-nisse', box, '🎅').style.fontSize = `${cupW * 0.6}px`;
      api.el('div', 'kopp lifted', box);
      box.hasNisse = i === hidden; // Brukes av de automatiske testene.
      const cup = { box, slot: i };
      api.on(box, 'pointerdown', (e) => {
        e.preventDefault();
        choose(cup);
      });
      return cup;
    });

    const lift = (cup, up) => cup.box.querySelector('.kopp').classList.toggle('lifted', up);

    // Vis nissen, senk koppene og bytt plass et antall ganger.
    api.timeout(() => {
      cups.forEach((c) => lift(c, false));
      label.textContent = 'Følg med …';
      api.timeout(() => swap(0), 450);
    }, 1300);

    function swap(k) {
      if (k >= swaps) {
        asking = true;
        wrap.classList.add('ask');
        label.textContent = 'Hvor er nissen?';
        api.timebar(6 + level, () => {
          if (over) return;
          over = true;
          reveal();
          api.timeout(() => api.fail('Svar da! Nissen ble lei av å vente.'), 900);
        });
        return;
      }
      const [a, b] = api.shuffle([0, 1, 2]);
      const ca = cups.find((c) => c.slot === a);
      const cb = cups.find((c) => c.slot === b);
      const dur = Math.max(260, 520 - k * 40) * slow;
      move(ca, slotX[a], slotX[b], -cupW * 0.25, dur);
      move(cb, slotX[b], slotX[a], cupW * 0.18, dur);
      ca.slot = b;
      cb.slot = a;
      api.sfx.tap();
      api.timeout(() => swap(k + 1), dur + 70);
    }

    function move(cup, from, to, bend, dur) {
      const mid = (from + to) / 2;
      cup.box.animate(
        [
          { transform: `translateX(${from}px)` },
          { transform: `translate(${mid}px, ${bend}px) scale(${bend < 0 ? 1.08 : 0.92})` },
          { transform: `translateX(${to}px)` },
        ],
        { duration: dur, easing: 'ease-in-out' },
      );
      cup.box.style.transform = `translateX(${to}px)`;
    }

    function reveal() {
      cups.forEach((c) => {
        if (c.box.hasNisse) lift(c, true);
      });
    }

    function choose(cup) {
      if (!asking || over) return;
      over = true;
      lift(cup, true);
      if (cup.box.hasNisse) {
        label.textContent = 'Der var han! 🎅';
        api.sfx.good();
        api.timeout(() => api.win(), 600);
      } else {
        api.sfx.bonk();
        api.timeout(reveal, 350);
        api.timeout(() => api.fail('Nissen var under en annen kopp. Lurt igjen!'), 1100);
      }
    }
  },
};
