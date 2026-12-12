// Ren spillogikk uten DOM og nettverk, slik at den kan testes med `node --test`.

// FNV-1a: gjør en tekst (f.eks. spiller-id) om til et 32-bits tall.
export function hashString(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// Liten, rask tilfeldighetsgenerator med frø (samme frø gir samme rekke).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rng = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function randomSeed() {
  return Math.floor(Math.random() * 4294967296) >>> 0;
}

// Velger hvilke minispill som er med i runden (likt for alle).
export function pickGames(pool, count, rng = Math.random) {
  const n = Math.max(1, Math.min(count, pool.length));
  return shuffle(pool, rng).slice(0, n);
}

// Samme minispill for alle, men hver spiller får sin egen rekkefølge.
// Rekkefølgen er fast for en gitt runde og spiller, så den overlever omlasting.
export function playerOrder(games, seed, uid) {
  const mixed = (hashString(String(uid)) ^ (seed >>> 0)) >>> 0;
  return shuffle(games, mulberry32(mixed));
}

// Vinner man et minispill, går man ett hakk fram.
export function afterWin(progress, total) {
  const next = Math.min(total, progress + 1);
  return { progress: next, finished: next >= total };
}

// Feiler man, blir man sendt tilbake til forrige spill, men aldri forbi det første.
export function afterFail(progress) {
  return Math.max(0, progress - 1);
}

// Hvert mislykkede forsøk på samme spill gjør det litt lettere (maks nivå 3).
export function levelFor(failCount) {
  return Math.max(0, Math.min(3, failCount || 0));
}

// Hvor langt en spiller har kommet i gjeldende runde.
export function roundStats(player, round) {
  const inRound = !!player && !!round && player.round === round;
  return {
    inRound,
    progress: inRound ? player.progress || 0 : 0,
    progressAt: inRound && typeof player.progressAt === 'number' ? player.progressAt : Infinity,
    finishedAt: inRound && typeof player.finishedAt === 'number' && player.finishedAt > 0 ? player.finishedAt : null,
    fails: inRound ? player.fails || 0 : 0,
  };
}

export function someoneFinished(players, round) {
  return Object.values(players || {}).some((p) => roundStats(p, round).finishedAt !== null);
}

function cmp(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

// Rangering: de som er i mål kommer først (etter måltid). Resten rangeres etter
// hvor langt de har kommet, og ved likt antall spill vinner den som kom dit først.
export function rankPlayers(players, round) {
  const rows = Object.entries(players || {})
    .filter(([, p]) => p && p.name)
    .map(([uid, p]) => ({
      uid,
      name: p.name,
      emoji: p.emoji || '🙂',
      online: p.online !== false,
      joinedAt: p.joinedAt || 0,
      ...roundStats(p, round),
    }))
    // Folk som har forlatt festen uten å spille denne runden, tas ikke med.
    .filter((r) => r.inRound || r.online);
  rows.sort(
    (a, b) =>
      cmp(a.finishedAt === null, b.finishedAt === null) ||
      cmp(a.finishedAt ?? 0, b.finishedAt ?? 0) ||
      cmp(b.progress, a.progress) ||
      cmp(a.progressAt, b.progressAt) ||
      cmp(a.joinedAt, b.joinedAt) ||
      cmp(a.name, b.name),
  );
  rows.forEach((r, i) => {
    r.place = i + 1;
  });
  return rows;
}

// Resultatlisten som fryses når runden er over (uten Infinity/null, som databasen ikke liker).
export function freezeResults(rows) {
  return rows.map((r) => ({
    uid: r.uid,
    name: r.name,
    emoji: r.emoji,
    place: r.place,
    progress: r.progress,
    fails: r.fails,
    finishedAt: r.finishedAt ?? 0,
  }));
}

// Hvilken skjerm en spiller skal se, ut fra rommets tilstand.
export function playerScreen({ state, players, uid, now }) {
  const me = players && players[uid];
  if (!me || !me.name) return 'join';
  if (!state || state.phase === 'lobby' || !state.round) return 'lobby';
  if (state.phase === 'finished') return 'results';
  if (now < state.startAt) return 'countdown';
  if (someoneFinished(players, state.round)) return 'results';
  return 'playing';
}

export function countdownValue(startAt, now, from = 10) {
  const remaining = startAt - now;
  if (remaining <= 0) return 0;
  return Math.min(from, Math.ceil(remaining / 1000));
}

// Hendelser til tickeren på storskjermen, ved å sammenligne to øyeblikksbilder.
export function diffEvents(prev, next, round, total) {
  const events = [];
  for (const [uid, p] of Object.entries(next || {})) {
    if (!p || !p.name) continue;
    const before = prev && prev[uid];
    const who = { uid, name: p.name, emoji: p.emoji || '🙂' };
    if (!before || !before.name) {
      events.push({ type: 'join', ...who });
      continue;
    }
    const a = roundStats(before, round);
    const b = roundStats(p, round);
    if (!b.inRound) continue;
    if (b.finishedAt !== null && a.finishedAt === null) {
      events.push({ type: 'finish', ...who });
    } else if (b.fails > a.fails) {
      events.push({ type: 'fail', ...who, game: (p.lastFail && p.lastFail.g) || null, progress: b.progress });
    } else if (b.progress > a.progress && total > 4 && b.progress === total - 3) {
      events.push({ type: 'close', ...who, left: 3 });
    }
  }
  if (round) {
    const leadBefore = rankPlayers(prev, round)[0];
    const leadNow = rankPlayers(next, round)[0];
    if (leadNow && leadNow.progress > 0 && leadNow.finishedAt === null && (!leadBefore || leadBefore.uid !== leadNow.uid)) {
      events.push({ type: 'lead', uid: leadNow.uid, name: leadNow.name, emoji: leadNow.emoji });
    }
  }
  return events;
}

export function sanitizeName(raw) {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16);
}

export function formatClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatSeconds(ms, decimals = 2) {
  return (ms / 1000).toFixed(decimals).replace('.', ',');
}
