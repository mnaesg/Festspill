// Pølse i brødet: slipp pølsa når den svinger over brødet. Tre treff på rad.
export default {
  id: 'polse',
  name: 'Pølse i brødet',
  emoji: '🌭',
  instruction: 'Pølsa svinger fram og tilbake. Trykk for å slippe den ned i brødet. Tre treff på rad!',
  start(api) {
    const { W, H, level } = api;
    const NEED = 3;
    const wrap = api.el('div', 'g-polse');
    const counter = api.el('div', 'g-counter', wrap, `0 / ${NEED}`);
    const sw = Math.min(120, W * 0.3);
    const bw = Math.min(190, W * 0.46) * (1 + 0.12 * level);
    const sausage = api.el('div', 'polse', wrap);
    sausage.style.width = `${sw}px`;
    const bun = api.el('div', 'brod', wrap);
    bun.style.width = `${bw}px`;
    const topY = H * 0.2;
    const bunY = H * 0.74;
    bun.style.top = `${bunY}px`;

    let hits = 0;
    let x = 0;
    let y = topY;
    let vy = 0;
    let rot = 0;
    let dir = 1;
    let speed = 0;
    let bunX = 0;
    let mode = 'swing';

    function setup() {
      speed = W * (0.72 + 0.16 * hits) * (1 - 0.1 * level);
      x = sw / 2 + api.rand(0, W - sw);
      dir = api.rng() < 0.5 ? 1 : -1;
      bunX = bw / 2 + 8 + api.rand(0, Math.max(0, W - bw - 16));
      bun.style.left = `${bunX - bw / 2}px`;
      y = topY;
      vy = 0;
      rot = 0;
      mode = 'swing';
      sausage.className = 'polse';
    }

    function land() {
      if (Math.abs(x - bunX) <= (bw - sw * 0.5) / 2) {
        mode = 'landed';
        y = bunY - 18;
        hits += 1;
        counter.textContent = `${hits} / ${NEED}`;
        sausage.classList.add('nam');
        api.sfx.good();
        if (hits >= NEED) api.timeout(() => api.win(), 500);
        else api.timeout(setup, 650);
      } else {
        mode = 'miss';
        api.sfx.bonk();
        api.timeout(() => api.fail('Pølsa havnet på gulvet. Fem-sekundersregelen gjelder ikke på fest.'), 800);
      }
    }

    api.loop((dt) => {
      if (mode === 'swing') {
        x += dir * speed * dt;
        if (x > W - sw / 2) {
          x = W - sw / 2;
          dir = -1;
        }
        if (x < sw / 2) {
          x = sw / 2;
          dir = 1;
        }
      } else if (mode === 'drop' || mode === 'miss') {
        vy += 2800 * dt;
        y += vy * dt;
        if (mode === 'drop' && y >= bunY - 18) land();
        if (mode === 'miss') rot += 380 * dt;
      }
      sausage.style.transform = `translate(${x - sw / 2}px, ${y}px) rotate(${rot}deg)`;
    });

    api.on(wrap, 'pointerdown', (e) => {
      e.preventDefault();
      if (mode !== 'swing') return;
      mode = 'drop';
      vy = 0;
      api.sfx.tap();
    });

    setup();
  },
};
