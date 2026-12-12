// Følg stien: dra fingeren fra START til ølet uten å gå utenfor kanten.

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [0, 1].map(
    (k) =>
      0.5 *
      (2 * p1[k] +
        (-p0[k] + p2[k]) * t +
        (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
        (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3),
  );
}

// Glatt kurve gjennom punktene, med like stor avstand mellom hvert punkt.
function buildPath(pts, spacing) {
  const dense = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < 40; s++) dense.push(catmullRom(p0, pts[i], pts[i + 1], p3, s / 40));
  }
  dense.push(pts[pts.length - 1]);
  const out = [dense[0]];
  let carry = 0;
  for (let i = 1; i < dense.length; i++) {
    let [ax, ay] = dense[i - 1];
    const [bx, by] = dense[i];
    let seg = Math.hypot(bx - ax, by - ay);
    while (carry + seg >= spacing) {
      const t = (spacing - carry) / seg;
      ax += (bx - ax) * t;
      ay += (by - ay) * t;
      out.push([ax, ay]);
      seg = Math.hypot(bx - ax, by - ay);
      carry = 0;
    }
    carry += seg;
  }
  out.push(dense[dense.length - 1]);
  return out;
}

export default {
  id: 'sti',
  name: 'Følg stien',
  emoji: '〰️',
  instruction: 'Sett fingeren på START og dra den langs stien helt fram til ølet. Går du utenfor kanten, er det over!',
  start(api) {
    const { W, H, level } = api;
    const wrap = api.el('div', 'g-sti');
    const hint = api.el('div', 'g-label sti-hint', wrap, 'Sett fingeren på START');
    const canvas = api.el('canvas', 'sti-canvas', wrap);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const band = Math.min(72, 54 + 9 * level);
    const r = band / 2;
    const top = H * 0.16;
    const bottom = H * 0.9;
    const steps = 5;
    const way = [];
    for (let i = 0; i <= steps; i++) {
      const y = top + ((bottom - top) * i) / steps;
      const edge = i === 0 || i === steps;
      const fx = edge ? api.rand(0.3, 0.7) : i % 2 ? api.rand(0.55, 0.82) : api.rand(0.18, 0.45);
      way.push([W * fx, y]);
    }
    const path = buildPath(way, 3);
    const last = path.length - 1;
    canvas.path = path; // Brukes av de automatiske testene.
    let best = 0;
    let dragging = false;
    let prev = null;
    let finger = null;
    let over = false;
    let crash = null;

    function stroke(upTo, width, color) {
      ctx.beginPath();
      ctx.moveTo(path[0][0], path[0][1]);
      for (let i = 1; i <= upTo; i++) ctx.lineTo(path[i][0], path[i][1]);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      stroke(last, band + 8, '#6f93e8');
      stroke(last, band, '#eef3ff');
      ctx.setLineDash([6, 10]);
      stroke(last, 2, 'rgba(40,60,110,0.35)');
      ctx.setLineDash([]);
      if (best > 0) stroke(best, band * 0.45, '#f5a623');
      const [sx, sy] = path[0];
      ctx.fillStyle = '#2fbf71';
      ctx.beginPath();
      ctx.arc(sx, sy, r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(r * 0.55)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('START', sx, sy);
      const [gx, gy] = path[last];
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(gx, gy, r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `${Math.round(r * 1.1)}px system-ui, sans-serif`;
      ctx.fillText('🍺', gx, gy + 2);
      if (finger && !crash) {
        ctx.fillStyle = 'rgba(245,166,35,0.9)';
        ctx.beginPath();
        ctx.arc(finger[0], finger[1], 12, 0, Math.PI * 2);
        ctx.fill();
      }
      if (crash) {
        ctx.strokeStyle = '#ff3355';
        ctx.lineWidth = 6;
        const [cx, cy] = crash;
        ctx.beginPath();
        ctx.moveTo(cx - 14, cy - 14);
        ctx.lineTo(cx + 14, cy + 14);
        ctx.moveTo(cx + 14, cy - 14);
        ctx.lineTo(cx - 14, cy + 14);
        ctx.stroke();
      }
    }

    function nearest(p) {
      let idx = best;
      let dist = Infinity;
      const from = Math.max(0, best - 40);
      const to = Math.min(last, best + 60);
      for (let i = from; i <= to; i++) {
        const d = Math.hypot(path[i][0] - p[0], path[i][1] - p[1]);
        if (d < dist) {
          dist = d;
          idx = i;
        }
      }
      return { idx, dist };
    }

    // Sjekker hele strekningen siden forrige punkt, så raske bevegelser ikke hopper over hjørner.
    function advance(p) {
      const d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      const n = Math.max(1, Math.ceil(d / 5));
      for (let i = 1; i <= n; i++) {
        const q = [prev[0] + ((p[0] - prev[0]) * i) / n, prev[1] + ((p[1] - prev[1]) * i) / n];
        const { idx, dist } = nearest(q);
        if (dist > r) {
          crashAt(q);
          return false;
        }
        if (idx > best) best = idx;
        if (best >= last - 3) {
          over = true;
          finger = null;
          hint.textContent = 'Skål! 🍺';
          draw();
          api.sfx.good();
          api.timeout(() => api.win(), 350);
          return false;
        }
      }
      prev = p;
      return true;
    }

    function crashAt(q) {
      over = true;
      crash = q;
      draw();
      api.sfx.bonk();
      api.vibrate(120);
      api.timeout(() => api.fail('Du gikk utenfor stien! Rett ut i snøfonna med deg.'), 650);
    }

    const pos = (e) => {
      const rect = canvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    };

    api.on(canvas, 'pointerdown', (e) => {
      e.preventDefault();
      if (over) return;
      const p = pos(e);
      if (Math.hypot(p[0] - path[best][0], p[1] - path[best][1]) <= r * 1.35) {
        dragging = true;
        prev = p;
        finger = p;
        hint.textContent = 'Dra langs stien!';
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ikke alle nettlesere støtter dette.
        }
        draw();
      } else {
        hint.textContent = best === 0 ? 'Start på den grønne sirkelen!' : 'Fortsett der du slapp!';
      }
    });

    api.on(canvas, 'pointermove', (e) => {
      if (!dragging || over) return;
      const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const ev of list.length ? list : [e]) {
        const p = pos(ev);
        finger = p;
        if (!advance(p)) return;
      }
      draw();
    });

    const release = () => {
      if (!dragging || over) return;
      dragging = false;
      finger = null;
      hint.textContent = 'Fortsett der du slapp!';
      draw();
    };
    api.on(canvas, 'pointerup', release);
    api.on(canvas, 'pointercancel', release);

    api.timebar(12 + 3 * level, () => {
      over = true;
      api.fail('For treg! Ølet ble lunkent mens du nølte.');
    });
    draw();
  },
};
