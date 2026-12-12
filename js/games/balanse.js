// Balanser ølen: vipp telefonen så glasset holder seg inne i den grønne ringen.
// Uten bevegelsessensor (f.eks. på PC) styrer man ved å dra fingeren.
import { requestMotion } from '../sensors.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export default {
  id: 'balanse',
  name: 'Balanser ølen',
  emoji: '🍺',
  sensor: true,
  instruction:
    'Vipp telefonen for å holde ølglasset inne i den grønne ringen i 5 sekunder til sammen. Ikke la det skli over kanten av brettet!',
  prepare() {
    requestMotion();
  },
  start(api) {
    const { W, H, level } = api;
    const wrap = api.el('div', 'g-balanse');
    const label = api.el('div', 'g-label', wrap, 'Hold ølet i den grønne ringen');
    const meter = api.el('div', 'bal-meter', wrap);
    const meterFill = api.el('div', 'bal-meter-fill', meter);
    const R = Math.min(W * 0.46, (H - 130) * 0.46);
    const cx = W / 2;
    const cy = 80 + (H - 80) / 2;
    const zoneR = R * (0.45 + 0.06 * level);
    const g = R * 0.15;
    const NEED = 5 - 0.5 * Math.min(2, level);

    const tray = api.el('div', 'tray', wrap);
    Object.assign(tray.style, { width: `${2 * R}px`, height: `${2 * R}px`, left: `${cx - R}px`, top: `${cy - R}px` });
    const zone = api.el('div', 'zone', tray);
    Object.assign(zone.style, { width: `${2 * zoneR}px`, height: `${2 * zoneR}px`, left: `${R - zoneR}px`, top: `${R - zoneR}px` });
    const glass = api.el('div', 'bal-glass', wrap, '🍺');
    Object.assign(glass.style, { width: `${2 * g}px`, height: `${2 * g}px`, fontSize: `${g * 1.3}px` });

    let x = 0;
    let y = 0;
    let vx = 0;
    let vy = 0;
    let inside = 0;
    let t = 0;
    let over = false;
    let wind = { x: 0, y: 0 };
    let windGoal = { x: 0, y: 0 };
    let nextWind = 0.6;
    let pointer = null;
    const tilt = api.tilt();

    const pos = (e) => {
      const rect = wrap.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    };
    api.on(wrap, 'pointerdown', (e) => {
      e.preventDefault();
      pointer = pos(e);
    });
    api.on(wrap, 'pointermove', (e) => {
      if (pointer) pointer = pos(e);
    });
    api.on(wrap, 'pointerup', () => {
      pointer = null;
    });
    api.on(wrap, 'pointercancel', () => {
      pointer = null;
    });
    api.timeout(() => {
      if (!tilt.active() && !over) label.textContent = 'Ingen sensor: dra fingeren dit ølet skal';
    }, 1200);

    api.loop((dt) => {
      if (over) return;
      t += dt;
      let ix = 0;
      let iy = 0;
      const tv = tilt.read();
      if (tv) {
        ix = tv.x;
        iy = tv.y;
      } else if (pointer) {
        ix = clamp((pointer[0] - (cx + x)) / R, -1, 1);
        iy = clamp((pointer[1] - (cy + y)) / R, -1, 1);
      }
      // Vinden (eller fylla) dytter glasset, og blir sterkere jo lenger det varer.
      if (t >= nextWind) {
        const a = api.rand(0, Math.PI * 2);
        const m = R * (0.45 + 0.1 * t) * (1 - 0.2 * level);
        windGoal = { x: Math.cos(a) * m, y: Math.sin(a) * m };
        nextWind = t + api.rand(0.8, 1.6);
      }
      const k = Math.min(1, dt * 2);
      wind = { x: wind.x + (windGoal.x - wind.x) * k, y: wind.y + (windGoal.y - wind.y) * k };
      const A = R * 3.2;
      vx += (ix * A + wind.x) * dt;
      vy += (iy * A + wind.y) * dt;
      const damp = Math.exp(-1.6 * dt);
      vx *= damp;
      vy *= damp;
      x += vx * dt;
      y += vy * dt;
      const d = Math.hypot(x, y);
      glass.style.transform = `translate(${cx + x - g}px, ${cy + y - g}px) rotate(${x * 0.15}deg)`;
      if (d + g * 0.6 > R) {
        over = true;
        glass.classList.add('fall');
        api.sfx.fail();
        api.timeout(() => api.fail('Ølet gikk i gulvet. Det er en forbrytelse mot juleølet.'), 700);
        return;
      }
      const inZone = d <= zoneR - g * 0.4;
      zone.classList.toggle('active', inZone);
      if (inZone) inside += dt;
      meterFill.style.transform = `scaleX(${Math.min(1, inside / NEED)})`;
      if (inside >= NEED) {
        over = true;
        api.sfx.good();
        api.timeout(() => api.win(), 300);
      }
    });

    api.timebar(16, () => {
      over = true;
      api.fail('Ølet ble aldri rolig. Akkurat som deg.');
    });
  },
};
