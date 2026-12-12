// Skjenk juleølet: hold inne for å skjenke, slipp i tide. Skummet stiger litt etterpå.
const FOAM = 0.07;

export default {
  id: 'skjenk',
  name: 'Skjenk juleølet',
  emoji: '🍻',
  instruction:
    'Hold knappen inne for å skjenke. Slipp så ølet (med skum) havner mellom strekene. Skummet stiger litt etter at du slipper! To glass.',
  start(api) {
    const wrap = api.el('div', 'g-skjenk');
    const label = api.el('div', 'g-label', wrap);
    const box = api.el('div', 'skjenk-box', wrap);
    api.el('div', 'tap', box);
    const stream = api.el('div', 'stream', box);
    const glass = api.el('div', 'pint', box);
    const beer = api.el('div', 'beer', glass);
    const foam = api.el('div', 'foam', glass);
    const hi = api.el('div', 'mark', glass);
    const lo = api.el('div', 'mark', glass);
    const btn = api.el('button', 'btn btn-go skjenk-btn', wrap, 'HOLD FOR Å SKJENKE');
    let glassNo = 0;
    let level = 0;
    let rate = 0;
    let low = 0;
    let high = 0;
    let mode = 'ready';
    let settle = null;
    let bar = null;

    function draw() {
      beer.style.height = `${Math.min(1, level) * 100}%`;
      foam.style.bottom = `${Math.max(0, level - FOAM) * 100}%`;
      foam.style.height = `${Math.min(level, FOAM) * 100}%`;
    }

    function setup() {
      glassNo += 1;
      label.textContent = `Glass ${glassNo} av 2`;
      glass.className = 'pint';
      level = 0;
      mode = 'ready';
      rate = glassNo === 1 ? api.rand(0.2, 0.28) : api.rand(0.28, 0.36);
      low = api.rand(0.7, 0.78);
      high = low + 0.1 + 0.03 * api.level;
      lo.style.bottom = `${low * 100}%`;
      hi.style.bottom = `${high * 100}%`;
      btn.disabled = false;
      draw();
      bar = api.timebar(9, () => {
        if (mode !== 'ready') return;
        mode = 'done';
        api.fail('Tørst? Du må faktisk skjenke.');
      });
    }

    function overflow() {
      mode = 'done';
      level = 1;
      draw();
      stream.classList.remove('on');
      glass.classList.add('spill');
      api.sfx.fail();
      api.timeout(() => api.fail('Du sølte! Å søle juleøl er straffbart.'), 700);
    }

    function judge() {
      mode = 'done';
      if (level >= low && level <= high) {
        glass.classList.add('perfect');
        label.textContent = 'Perfekt skjenket! 👌';
        api.sfx.good();
        if (glassNo >= 2) api.timeout(() => api.win(), 600);
        else api.timeout(setup, 900);
      } else if (level < low) {
        api.timeout(() => api.fail('Det der er en barneporsjon. Skjenk ordentlig!'), 500);
      } else {
        api.timeout(() => api.fail('Over streken! Det er ikke en øl, det er en skumfest.'), 500);
      }
    }

    api.on(btn, 'pointerdown', (e) => {
      e.preventDefault();
      if (mode !== 'ready') return;
      mode = 'pour';
      if (bar) bar.stop();
      stream.classList.add('on');
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // Ikke støttet – slipp-hendelsen kommer uansett.
      }
    });
    const release = () => {
      if (mode !== 'pour') return;
      mode = 'settle';
      btn.disabled = true;
      stream.classList.remove('on');
      settle = { from: level, extra: rate * 0.22, t: 0 };
    };
    api.on(btn, 'pointerup', release);
    api.on(btn, 'pointercancel', release);

    api.loop((dt) => {
      if (mode === 'pour') {
        level += rate * dt;
        if (level >= 1) overflow();
        else draw();
      } else if (mode === 'settle') {
        settle.t = Math.min(1, settle.t + dt / 0.45);
        const eased = 1 - (1 - settle.t) * (1 - settle.t);
        level = settle.from + settle.extra * eased;
        if (level >= 1) {
          overflow();
          return;
        }
        draw();
        if (settle.t >= 1) judge();
      }
    });

    setup();
  },
};
