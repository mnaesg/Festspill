// Kjører ett minispill om gangen: introkort, selve spillet og «riktig»/«feil»-skjermer.
import { el, pick, rand, randInt } from './ui.js';
import { shuffle } from './logic.js';
import { sfx, vibrate } from './sfx.js';
import { createTilt } from './sensors.js';

export class Cancelled extends Error {}

// Holder styr på alt et minispill setter i gang (tidtakere, animasjoner,
// lyttere), så alt kan ryddes bort med én gang når spillet er over.
function createScope() {
  let alive = true;
  const timers = new Set();
  const frames = new Set();
  const cleanups = [];
  return {
    get alive() {
      return alive;
    },
    timeout(fn, ms) {
      const id = setTimeout(() => {
        timers.delete(id);
        if (alive) fn();
      }, ms);
      timers.add(id);
      return id;
    },
    interval(fn, ms) {
      const id = setInterval(() => alive && fn(), ms);
      timers.add(id);
      return id;
    },
    loop(fn) {
      let last = performance.now();
      const frame = { id: 0 };
      const step = (t) => {
        if (!alive) return;
        const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
        last = t;
        fn(dt, t);
        if (alive) frame.id = requestAnimationFrame(step);
      };
      frame.id = requestAnimationFrame(step);
      frames.add(frame);
    },
    on(target, type, fn, opts) {
      target.addEventListener(type, fn, opts);
      cleanups.push(() => target.removeEventListener(type, fn, opts));
    },
    add(fn) {
      cleanups.push(fn);
    },
    dispose() {
      if (!alive) return;
      alive = false;
      for (const id of timers) {
        clearTimeout(id);
        clearInterval(id);
      }
      for (const f of frames) cancelAnimationFrame(f.id);
      for (const fn of cleanups) {
        try {
          fn();
        } catch (err) {
          console.warn(err);
        }
      }
    },
  };
}

// Verktøykassen hvert minispill får utdelt.
function makeApi(stage, scope, level, end) {
  const rect = stage.getBoundingClientRect();
  let activeBar = null;
  let tilt = null;
  return {
    stage,
    W: rect.width,
    H: rect.height,
    level,
    rng: Math.random,
    win: () => end(true),
    fail: (reason) => end(false, reason),
    timeout: (fn, ms) => scope.timeout(fn, ms),
    interval: (fn, ms) => scope.interval(fn, ms),
    loop: (fn) => scope.loop(fn),
    on: (target, type, fn, opts) => scope.on(target, type, fn, opts),
    add: (fn) => scope.add(fn),
    el: (tag, cls, parent, text) => el(tag, cls, parent || stage, text),
    pick: (list) => pick(list),
    rand: (a, b) => rand(a, b),
    randInt: (a, b) => randInt(a, b),
    shuffle: (list) => shuffle(list),
    sfx,
    vibrate,
    tilt() {
      if (!tilt) {
        tilt = createTilt();
        scope.add(() => tilt.stop());
      }
      return tilt;
    },
    // Tidslinje øverst i spillet. Kun én om gangen; en ny erstatter den gamle.
    timebar(seconds, onEnd) {
      if (activeBar) activeBar.stop();
      const bar = el('div', 'timebar', stage);
      const fill = el('div', 'timebar-fill', bar);
      const total = seconds * 1000;
      let left = total;
      let running = true;
      const handle = {
        stop() {
          running = false;
          bar.remove();
          if (activeBar === handle) activeBar = null;
        },
        penalty(ms) {
          left -= ms;
          bar.classList.remove('hit');
          void bar.offsetWidth;
          bar.classList.add('hit');
        },
        get left() {
          return left;
        },
      };
      scope.loop((dt) => {
        if (!running) return;
        left -= dt * 1000;
        fill.style.transform = `scaleX(${Math.max(0, left / total)})`;
        bar.classList.toggle('urgent', left < Math.min(2000, total * 0.35));
        if (left <= 0) {
          running = false;
          if (activeBar === handle) activeBar = null;
          onEnd();
        }
      });
      activeBar = handle;
      return handle;
    },
  };
}

export class Runner {
  constructor({ stage, overlay }) {
    this.stage = stage;
    this.overlay = overlay;
    this.pending = new Set();
    this.timers = new Set();
    this.scope = null;
    this.api = null;
    this.cancelled = false;
  }

  // Et løfte som kan avbrytes med cancel().
  _wait(executor) {
    if (this.cancelled) return Promise.reject(new Cancelled());
    return new Promise((resolve, reject) => {
      const entry = { reject };
      this.pending.add(entry);
      executor((value) => {
        if (!this.pending.has(entry)) return;
        this.pending.delete(entry);
        resolve(value);
      });
    });
  }

  _later(fn, ms) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      if (!this.cancelled) fn();
    }, ms);
    this.timers.add(id);
  }

  _overlay(kind) {
    const o = this.overlay;
    o.innerHTML = '';
    o.className = `overlay ${kind}`;
    o.hidden = false;
    return o;
  }

  hideOverlay() {
    this.overlay.hidden = true;
  }

  intro(game, { index, total, note } = {}) {
    return this._wait((done) => {
      const o = this._overlay('intro');
      if (total) el('div', 'intro-count', o, `Spill ${index} av ${total}`);
      el('div', 'intro-emoji', o, game.emoji);
      el('h2', 'intro-title', o, game.name);
      el('p', 'intro-text', o, game.instruction);
      if (note) el('p', 'intro-note', o, note);
      const btn = el('button', 'btn btn-go intro-go', o, 'KJØR!');
      btn.disabled = true;
      this._later(() => {
        btn.disabled = false;
      }, 400);
      btn.addEventListener(
        'click',
        () => {
          // Må skje i selve trykket (f.eks. tillatelse til bevegelsessensor på iPhone).
          if (game.prepare) game.prepare();
          sfx.tap();
          this.hideOverlay();
          done();
        },
        { once: true },
      );
    });
  }

  run(game, level = 0) {
    return this._wait((done) => {
      this.stage.innerHTML = '';
      const scope = createScope();
      this.scope = scope;
      const end = (ok, reason) => {
        if (!scope.alive) return;
        scope.dispose();
        if (this.scope === scope) this.scope = null;
        this.api = null;
        done({ ok, reason: reason || '' });
      };
      this.api = makeApi(this.stage, scope, level, end);
      try {
        game.start(this.api);
      } catch (err) {
        console.error(err);
        end(false, 'Spillet krasjet. Ikke din feil – denne gangen.');
      }
    });
  }

  success(text) {
    return this._wait((done) => {
      sfx.good();
      const o = this._overlay('success');
      el('div', 'res-icon', o, '✅');
      el('div', 'res-text', o, text);
      this._later(() => {
        this.hideOverlay();
        done();
      }, 800);
    });
  }

  failure(reason, roast, backText) {
    return this._wait((done) => {
      sfx.fail();
      vibrate([90, 60, 160]);
      const o = this._overlay('fail');
      el('div', 'res-icon', o, '💥');
      el('div', 'res-reason', o, reason);
      el('div', 'res-roast', o, roast);
      el('div', 'res-back', o, backText);
      this._later(() => {
        this.hideOverlay();
        done();
      }, 2700);
    });
  }

  finish(text) {
    sfx.win();
    const o = this._overlay('finish');
    el('div', 'res-icon', o, '🏁');
    el('div', 'res-text', o, text);
  }

  cancel() {
    this.cancelled = true;
    if (this.scope) this.scope.dispose();
    this.scope = null;
    this.api = null;
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
    this.overlay.hidden = true;
    this.overlay.innerHTML = '';
    this.stage.innerHTML = '';
    const err = new Cancelled();
    for (const p of this.pending) p.reject(err);
    this.pending.clear();
  }
}
