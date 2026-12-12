// Bevegelsessensor til «Balanser ølen». På iPhone må man trykke «Tillat»,
// og spørsmålet kan bare stilles mens man trykker på noe.

export function requestMotion() {
  try {
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      return DOE.requestPermission()
        .then((res) => res === 'granted')
        .catch(() => false);
    }
    return Promise.resolve('DeviceOrientationEvent' in window);
  } catch {
    return Promise.resolve(false);
  }
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function screenAngle() {
  if (screen.orientation && typeof screen.orientation.angle === 'number') return screen.orientation.angle;
  return typeof window.orientation === 'number' ? window.orientation : 0;
}

// Leser helning som x/y mellom -1 og 1. Måten telefonen holdes på ved start
// regnes som «rett», så man ikke må holde den flatt.
export function createTilt({ range = 22 } = {}) {
  let base = null;
  let last = null;
  const samples = [];
  const handler = (e) => {
    if (e.beta == null || e.gamma == null) return;
    let x = e.gamma;
    let y = e.beta;
    const angle = screenAngle();
    if (angle === 90) [x, y] = [e.beta, -e.gamma];
    else if (angle === -90 || angle === 270) [x, y] = [-e.beta, e.gamma];
    else if (angle === 180) [x, y] = [-e.gamma, -e.beta];
    if (!base) {
      samples.push([x, y]);
      if (samples.length >= 4) {
        base = [0, 1].map((k) => samples.reduce((s, v) => s + v[k], 0) / samples.length);
      }
      return;
    }
    last = { x: clamp((x - base[0]) / range, -1, 1), y: clamp((y - base[1]) / range, -1, 1) };
  };
  window.addEventListener('deviceorientation', handler);
  return {
    read: () => last,
    active: () => last !== null,
    stop: () => window.removeEventListener('deviceorientation', handler),
  };
}
