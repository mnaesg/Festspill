// Stable brunost: skivene glir fram og tilbake, det som stikker utenfor skjæres bort.
export default {
  id: 'brunost',
  name: 'Stable brunost',
  emoji: '🧀',
  instruction:
    'Brunostskivene glir fram og tilbake. Trykk for å slippe dem på stabelen. Det som stikker utenfor, blir skåret bort. Stable seks skiver!',
  start(api) {
    const { W, H, level } = api;
    const NEED = 6;
    const wrap = api.el('div', 'g-brunost');
    const counter = api.el('div', 'g-counter', wrap, `0 / ${NEED}`);
    const sliceH = Math.max(26, Math.min(40, H * 0.06));
    const plateY = H - 56;
    const plate = api.el('div', 'plate', wrap);
    plate.style.top = `${plateY}px`;
    const startW = W * 0.55;
    const stack = [{ x: (W - startW) / 2, w: startW, y: plateY - sliceH }];
    let mover = null;
    let dir = 1;
    let speed = 0;
    let mode = 'move';

    function drawSlice(s, cls) {
      const d = api.el('div', cls, wrap);
      d.style.left = `${s.x}px`;
      d.style.top = `${s.y}px`;
      d.style.width = `${s.w}px`;
      d.style.height = `${sliceH}px`;
      return d;
    }
    drawSlice(stack[0], 'slice base');

    function spawn() {
      const top = stack[stack.length - 1];
      const placed = stack.length - 1;
      speed = W * (0.5 + 0.08 * placed) * (1 - 0.12 * level);
      dir = placed % 2 === 0 ? 1 : -1;
      const x = dir === 1 ? -top.w * 0.3 : W - top.w * 0.7;
      mover = { x, w: top.w, y: top.y - sliceH };
      mover.el = drawSlice(mover, 'slice moving');
      mode = 'move';
    }

    api.loop((dt) => {
      if (mode !== 'move') return;
      mover.x += dir * speed * dt;
      const minX = -mover.w * 0.35;
      const maxX = W - mover.w * 0.65;
      if (mover.x > maxX) {
        mover.x = maxX;
        dir = -1;
      }
      if (mover.x < minX) {
        mover.x = minX;
        dir = 1;
      }
      mover.el.style.left = `${mover.x}px`;
    });

    api.on(wrap, 'pointerdown', (e) => {
      e.preventDefault();
      if (mode !== 'move') return;
      const top = stack[stack.length - 1];
      let x = mover.x;
      const perfect = Math.abs(x - top.x) < 6;
      if (perfect) x = top.x;
      const left = Math.max(x, top.x);
      const right = Math.min(x + mover.w, top.x + top.w);
      const overlap = right - left;
      if (overlap <= 2) {
        mode = 'done';
        mover.el.classList.add('fall');
        api.sfx.bonk();
        api.timeout(() => api.fail('Brunosten havnet på gulvet. Dette er nå et åsted.'), 700);
        return;
      }
      if (!perfect && overlap < mover.w - 0.5) {
        const cutLeft = x < top.x;
        const cut = drawSlice({ x: cutLeft ? x : right, y: mover.y, w: mover.w - overlap }, 'slice cut');
        cut.classList.add(cutLeft ? 'left' : 'right');
      } else {
        const msg = api.el('div', 'perfect', wrap, 'PERFEKT!');
        msg.style.top = `${mover.y - 30}px`;
      }
      mover.el.style.left = `${left}px`;
      mover.el.style.width = `${overlap}px`;
      mover.el.classList.remove('moving');
      stack.push({ x: left, w: overlap, y: mover.y });
      const placed = stack.length - 1;
      counter.textContent = `${placed} / ${NEED}`;
      api.sfx.tap();
      if (placed >= NEED) {
        mode = 'done';
        api.timeout(() => api.win(), 400);
      } else {
        spawn();
      }
    });

    spawn();
  },
};
