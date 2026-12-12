// Hold takten: trommen slår fire slag, så skal du fortsette i samme takt uten hjelp.
import { formatSeconds } from '../logic.js';

export default {
  id: 'takt',
  name: 'Hold takten',
  emoji: '🥁',
  instruction: 'Trommen slår fire slag. Trykk så videre i nøyaktig samme takt, åtte slag til, selv etter at den slutter å blinke!',
  start(api) {
    const level = api.level;
    const interval = api.pick([520, 560, 600, 640]);
    const LEAD = 4;
    const PLAY = 8;
    const GUIDED = 2;
    const tol = 160 + 40 * level;
    const wrap = api.el('div', 'g-takt');
    const label = api.el('div', 'g-label takt-label', wrap, 'Se på trommen …');
    const drum = api.el('div', 'tromme', wrap, '🥁');
    const dotsBox = api.el('div', 'takt-dots', wrap);
    const dots = Array.from({ length: PLAY }, () => api.el('span', 'takt-dot', dotsBox));
    const t0 = performance.now() + 800;
    const beatAt = (k) => t0 + k * interval;
    wrap.rhythm = { t0, interval, first: LEAD, count: PLAY }; // Brukes av de automatiske testene.
    const hit = new Array(PLAY).fill(false);
    let over = false;
    let flashed = -1;

    function finish(ok, why) {
      if (over) return;
      over = true;
      if (ok) {
        label.textContent = 'Taktfast! 🥁';
        api.sfx.good();
        api.timeout(() => api.win(), 400);
      } else {
        drum.classList.add('bom');
        api.timeout(() => api.fail(why), 500);
      }
    }

    api.loop(() => {
      if (over) return;
      const now = performance.now();
      const k = Math.floor((now - t0) / interval);
      // Blink (og tikk) på innledningsslagene og de to første slagene du skal ta selv.
      if (k >= 0 && k !== flashed && k < LEAD + GUIDED) {
        flashed = k;
        drum.classList.remove('slag');
        void drum.offsetWidth;
        drum.classList.add('slag');
        if (k < LEAD) api.sfx.tick();
      }
      if (k === LEAD - 1) label.textContent = 'Nå er det din tur!';
      if (k === LEAD + GUIDED) label.textContent = 'Fortsett i samme takt …';
      for (let j = 0; j < PLAY; j++) {
        if (!hit[j] && now > beatAt(LEAD + j) + Math.max(tol, interval / 2)) {
          finish(false, 'Du hoppet over et slag. Takten forsvant i ølskummet.');
          return;
        }
      }
      if (hit.every(Boolean)) finish(true);
    });

    api.on(wrap, 'pointerdown', (e) => {
      e.preventDefault();
      if (over) return;
      const now = performance.now();
      // Det er lov å trykke med på innledningsslagene; det teller ikke.
      if (now < beatAt(LEAD) - interval / 2) return;
      const j = Math.round((now - t0) / interval) - LEAD;
      if (j < 0 || j >= PLAY || hit[j]) return;
      const err = now - beatAt(LEAD + j);
      if (Math.abs(err) > tol) {
        finish(false, `${err > 0 ? 'For sent' : 'For tidlig'}: ${formatSeconds(Math.abs(err))} s ved siden av. Takten er ikke din venn.`);
        return;
      }
      hit[j] = true;
      dots[j].classList.add('ok');
      drum.classList.remove('treff');
      void drum.offsetWidth;
      drum.classList.add('treff');
      api.sfx.tap();
    });
  },
};
