// Stopp klokka på nøyaktig riktig tid – men tallene forsvinner underveis.
import { formatSeconds } from '../logic.js';

export default {
  id: 'stoppeklokke',
  name: 'Stopp klokka',
  emoji: '⏱️',
  instruction: 'Trykk STOPP på nøyaktig riktig tid. Tallene forsvinner etter et par sekunder, så tell i hodet!',
  start(api) {
    const target = api.pick([5, 6, 7, 8]);
    const tolerance = 0.35 + 0.15 * api.level;
    const visibleFor = 2 + 0.5 * api.level;
    const wrap = api.el('div', 'g-sw');
    api.el('div', 'sw-goal', wrap, `Stopp på ${target},00 sekunder`);
    const face = api.el('div', 'sw-face', wrap, '0,00');
    const note = api.el('div', 'sw-note', wrap, ' ');
    const btn = api.el('button', 'btn btn-go sw-btn', wrap, 'STOPP!');
    const t0 = performance.now();
    let stopped = false;

    api.loop(() => {
      if (stopped) return;
      const s = (performance.now() - t0) / 1000;
      if (s < visibleFor) {
        face.textContent = formatSeconds(s * 1000);
      } else if (!face.classList.contains('blind')) {
        face.classList.add('blind');
        face.textContent = '?,??';
        note.textContent = 'Tell i hodet …';
      }
      if (s > target + 3) {
        stopped = true;
        api.fail('Du glemte å trykke. Sovnet du?');
      }
    });

    api.on(btn, 'pointerdown', (e) => {
      e.preventDefault();
      if (stopped) return;
      stopped = true;
      const s = (performance.now() - t0) / 1000;
      const diff = s - target;
      const ok = Math.abs(diff) <= tolerance;
      face.classList.remove('blind');
      face.classList.add(ok ? 'good' : 'bad');
      face.textContent = formatSeconds(s * 1000);
      note.textContent = `${diff >= 0 ? '+' : '−'}${formatSeconds(Math.abs(diff) * 1000)} s fra målet`;
      btn.disabled = true;
      const said = `${formatSeconds(s * 1000)} sekunder.`;
      api.timeout(() => (ok ? api.win() : api.fail(diff > 0 ? `${said} For sent!` : `${said} For tidlig!`)), 1000);
    });
  },
};
