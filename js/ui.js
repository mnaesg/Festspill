// Små hjelpere for DOM, tilfeldighet og effekter (snø og konfetti).

export const $ = (sel, root = document) => root.querySelector(sel);

export function el(tag, cls, parent, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = text;
  if (parent) parent.appendChild(node);
  return node;
}

export function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const rand = (a, b, rng = Math.random) => a + rng() * (b - a);
export const randInt = (a, b, rng = Math.random) => a + Math.floor(rng() * (b - a + 1));
export const pick = (list, rng = Math.random) => list[Math.floor(rng() * list.length)];

export function toArray(v) {
  if (!v) return [];
  return Array.isArray(v) ? v.filter((x) => x != null) : Object.values(v);
}

// Holder skjermen våken mens man venter i lobbyen (der det støttes).
export function keepAwake() {
  if (!('wakeLock' in navigator)) return;
  let lock = null;
  const grab = async () => {
    try {
      if (document.visibilityState === 'visible' && !lock) {
        lock = await navigator.wakeLock.request('screen');
        lock.addEventListener('release', () => {
          lock = null;
        });
      }
    } catch {
      lock = null;
    }
  };
  grab();
  document.addEventListener('visibilitychange', grab);
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function fitCanvas(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

// Rolig snøfall i bakgrunnen.
export function startSnow(canvas, count = 70) {
  if (!canvas || reducedMotion()) return () => {};
  let flakes = [];
  let running = true;
  let paused = false;
  const make = (w, h, top) => ({
    x: Math.random() * w,
    y: top ? -10 : Math.random() * h,
    r: 1 + Math.random() * 2.6,
    vy: 18 + Math.random() * 40,
    drift: Math.random() * Math.PI * 2,
    a: 0.35 + Math.random() * 0.5,
  });
  let last = performance.now();
  const frame = (t) => {
    if (!running) return;
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (!paused) {
      const { ctx, w, h } = fitCanvas(canvas);
      while (flakes.length < count) flakes.push(make(w, h, false));
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.drift += dt;
        f.x += Math.sin(f.drift) * 12 * dt;
        if (f.y > h + 10) Object.assign(f, make(w, h, true));
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return {
    pause(v) {
      paused = v;
      if (v) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    },
    stop() {
      running = false;
      flakes = [];
    },
  };
}

// Konfetti over hele skjermen.
export function confetti(duration = 4500, amount = 160) {
  if (reducedMotion()) return;
  const canvas = el('canvas', 'confetti', document.body);
  const colors = ['#ffd166', '#f5a623', '#ef476f', '#06d6a0', '#4cc9f0', '#ffffff', '#e63946'];
  const { w } = fitCanvas(canvas);
  const parts = Array.from({ length: amount }, () => ({
    x: Math.random() * w,
    y: -20 - Math.random() * 300,
    vx: -60 + Math.random() * 120,
    vy: 120 + Math.random() * 220,
    rot: Math.random() * Math.PI,
    vr: -6 + Math.random() * 12,
    size: 6 + Math.random() * 8,
    color: pick(colors),
  }));
  const start = performance.now();
  let last = start;
  const frame = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    const { ctx, w: cw, h: ch } = fitCanvas(canvas);
    ctx.clearRect(0, 0, cw, ch);
    const fade = Math.max(0, Math.min(1, (duration - (t - start)) / 800));
    for (const p of parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.y > ch + 20 && t - start < duration - 1200) {
        p.y = -20;
        p.x = Math.random() * cw;
      }
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    if (t - start < duration) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}
