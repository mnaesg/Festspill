// Julekalenderen: åpne lukene fra 1 til 12 så fort du kan. Feil luke koster tid.
const TREATS = ['🍬', '🍫', '🍪', '🍺', '🥨', '🎁', '🧦', '🍊', '🥃', '⭐', '🔔', '🦌'];
const DOORS = ['#b8322a', '#1e7a46', '#a8741a', '#245f9e', '#7a3b93'];

export default {
  id: 'kalender',
  name: 'Julekalenderen',
  emoji: '📅',
  instruction: 'Åpne lukene i riktig rekkefølge, fra 1 til 12, så fort du kan. Trykker du på feil luke, mister du tid!',
  start(api) {
    const COUNT = 12;
    const wrap = api.el('div', 'g-kalender');
    const counter = api.el('div', 'g-counter', wrap, `0 / ${COUNT}`);
    const grid = api.el('div', 'kal-grid', wrap);
    let next = 1;
    let over = false;

    const bar = api.timebar(14 + 3 * api.level, () => {
      over = true;
      api.fail(`Tiden er ute! Du rakk ${next - 1} av ${COUNT} luker. Julen er avlyst.`);
    });

    for (const n of api.shuffle(Array.from({ length: COUNT }, (_, k) => k + 1))) {
      const door = api.el('button', 'luke', grid);
      door.dataset.n = n;
      door.style.setProperty('--door', api.pick(DOORS));
      const num = api.el('span', 'luke-num', door, String(n));
      num.style.transform = `rotate(${api.rand(-18, 18)}deg) scale(${api.rand(0.85, 1.2)})`;
    }

    api.on(grid, 'pointerdown', (e) => {
      const door = e.target.closest('.luke');
      if (!door || over || door.classList.contains('open')) return;
      e.preventDefault();
      if (Number(door.dataset.n) !== next) {
        door.classList.remove('shake');
        void door.offsetWidth;
        door.classList.add('shake');
        api.sfx.bonk();
        bar.penalty(1000);
        return;
      }
      door.classList.add('open');
      door.textContent = api.pick(TREATS);
      api.sfx.pop();
      next += 1;
      counter.textContent = `${next - 1} / ${COUNT}`;
      if (next > COUNT) {
        over = true;
        bar.stop();
        api.timeout(() => api.win(), 300);
      }
    });
  },
};
