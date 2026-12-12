// Hold takten: trommen slår fire slag, og så skal du trykke hver gang ringen treffer trommen.
// Ringen viser når slaget kommer, så det handler om timing, ikke om å telle i blinde.
import { formatSeconds } from '../logic.js';

export default {
  id: 'takt',
  name: 'Hold takten',
  emoji: '🥁',
  instruction: 'Trommen slår fire slag. Deretter trykker du hver gang ringen treffer trommen, åtte slag. Du kan bomme to ganger.',
  start(api) {
    const level = api.level;
    const interval = api.pick([660, 700, 740]);
    const LEAD = 4;
    const PLAY = 8;
    const MAX_MISS = 2;
    const tol = 230 + 40 * level;
    const wrap = api.el('div', 'g-takt');
    const label = api.el('div', 'g-label takt-label', wrap, 'Se på trommen …');
    const box = api.el('div', 'tromme-box', wrap);
    const ring = api.el('div', 'takt-ring', box);
    const drum = api.el('div', 'tromme', box, '🥁');
    const feedback = api.el('div', 'takt-feedback', wrap, ' ');
    const dotsBox = api.el('div', 'takt-dots', wrap);
    const dots = Array.from({ length: PLAY }, () => api.el('span', 'takt-dot', dotsBox));
    const t0 = performance.now() + 800;
    const beatAt = (k) => t0 + k * interval;
    wrap.rhythm = { t0, interval, first: LEAD, count: PLAY }; // Brukes av de automatiske testene.
    // For hvert slag: null (ikke tatt ennå), true (treff) eller false (bom).
    const result = new Array(PLAY).fill(null);
    let misses = 0;
    let over = false;
    let flashed = -1;

    const pulse = (cls) => {
      drum.classList.remove(cls);
      void drum.offsetWidth;
      drum.classList.add(cls);
    };

    function say(text, cls) {
      feedback.textContent = text;
      feedback.className = `takt-feedback ${cls}`;
    }

    function miss(j, text) {
      result[j] = false;
      misses += 1;
      dots[j].classList.add('bad');
      say(text, 'bad');
      api.sfx.bonk();
      if (misses > MAX_MISS) finish(false, `${text} Tre bom, og takten forsvant i ølskummet.`);
    }

    function finish(ok, why) {
      if (over) return;
      over = true;
      ring.style.opacity = '0';
      if (ok) {
        label.textContent = 'Taktfast! 🥁';
        api.sfx.good();
        api.timeout(() => api.win(), 400);
      } else {
        drum.classList.add('bom');
        api.timeout(() => api.fail(why), 600);
      }
    }

    api.loop(() => {
      if (over) return;
      const now = performance.now();
      const k = Math.floor((now - t0) / interval);
      // Trommen blinker og tikker på innledningsslagene.
      if (k >= 0 && k !== flashed && k < LEAD) {
        flashed = k;
        pulse('slag');
        api.sfx.tick();
      }
      if (k === LEAD - 1) label.textContent = 'Trykk når ringen treffer!';
      // Ringen krymper inn mot trommen og treffer den nøyaktig på slaget.
      const next = result.findIndex((r, j) => r === null && beatAt(LEAD + j) > now - tol);
      if (next >= 0 && now > beatAt(LEAD + next) - interval) {
        const p = Math.min(1, Math.max(0, 1 - (beatAt(LEAD + next) - now) / interval));
        ring.style.transform = `scale(${1 + (1 - p) * 1.6})`;
        ring.style.opacity = String(0.35 + 0.65 * p);
      } else {
        ring.style.opacity = '0';
      }
      for (let j = 0; j < PLAY; j++) {
        if (result[j] === null && now > beatAt(LEAD + j) + Math.max(tol, interval / 2)) {
          miss(j, 'Du hoppet over et slag!');
          if (over) return;
        }
      }
      if (result.every((r) => r !== null)) finish(true);
    });

    api.on(wrap, 'pointerdown', (e) => {
      e.preventDefault();
      if (over) return;
      const now = performance.now();
      // Det er lov å trykke med på innledningsslagene; det teller ikke.
      if (now < beatAt(LEAD) - interval / 2) return;
      const j = Math.round((now - t0) / interval) - LEAD;
      if (j < 0 || j >= PLAY || result[j] !== null) return;
      const err = now - beatAt(LEAD + j);
      if (Math.abs(err) > tol) {
        miss(j, `${err > 0 ? 'For sent' : 'For tidlig'} (${formatSeconds(Math.abs(err))} s).`);
        return;
      }
      result[j] = true;
      dots[j].classList.add('ok');
      say(Math.abs(err) < 90 ? 'Perfekt!' : 'Bra!', 'ok');
      pulse('treff');
      api.sfx.tap();
    });
  },
};
