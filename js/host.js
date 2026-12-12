// Vertens side: storskjerm (QR-kode og lobby, nedtelling, løpet og pallen) og et
// dashbord som viser hvor hver spiller er, hvor lenge de har holdt på og hvor
// mange forsøk de har brukt. Rommet «eies» av nettleseren som åpnet det først;
// andre enheter kan følge med som tilskuer (kun visning), f.eks. TV-en mens
// verten styrer fra mobilen.
import { connect } from './net.js';
import { DEFAULT_ROOM, DEFAULT_GAME_COUNT, TIME_LIMIT_MINUTES, COUNTDOWN_SECONDS } from './config.js';
import { GAMES, GAME_LIST } from './games/index.js';
import * as L from './logic.js';
import * as T from './tekster.js';
import { $, el, showScreen, toArray, keepAwake, startSnow, confetti } from './ui.js';
import { sfx, unlockAudio } from './sfx.js';
import qrcode from './vendor/qrcode.mjs';

const params = new URLSearchParams(location.search);
const room = cleanRoom(params.get('rom')) || DEFAULT_ROOM;
const base = `rooms/${room}`;
const SETTINGS_KEY = 'festspill-vert';
const DISPLAY_KEY = 'festspill-visning';
// En ny leder må holde ledelsen så lenge før alle varsles, og det går minst
// så lang tid mellom to varsler (så det ikke pinger i ett sett når flere ligger likt).
const LEAD_STABLE_MS = 1500;
const LEAD_GAP_MS = 3000;
// Dashbordet farger tiden på et spill gul og rød når noen står fast.
const STUCK_WARN_MS = 90_000;
const STUCK_ALERT_MS = 180_000;

let net = null;
let controller = false;
let roomState = null;
let players = {};
let havePlayers = false;
let phase = null;
let screenId = null;
let display = initialDisplay();
let finalizingRound = null;
let starting = false;
let lastCount = null;
let lobbyKey = '';
let raceKey = '';
let finishKey = '';
let celebratedRound = null;
let seenLeadAt;
let leadPending = null;
let lastLeadWrite = 0;
const hitUntil = new Map();

function cleanRoom(v) {
  return v ? v.toLowerCase().replace(/[^a-z0-9æøå_-]/g, '').slice(0, 32) : '';
}

function initialDisplay() {
  const v = params.get('vis');
  if (v === 'dashbord' || v === 'tv') return v === 'dashbord' ? 'dash' : 'tv';
  try {
    return localStorage.getItem(DISPLAY_KEY) === 'dash' ? 'dash' : 'tv';
  } catch {
    return 'tv';
  }
}

// ---------------------------------------------------------------- Innstillinger

function loadSettings() {
  const fallback = { count: DEFAULT_GAME_COUNT, off: [], minutes: TIME_LIMIT_MINUTES };
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return fallback;
  }
}

function saveSettings(s) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // Ikke så farlig.
  }
}

function enabledGames() {
  const { off } = loadSettings();
  return GAME_LIST.filter((g) => !off.includes(g.id)).map((g) => g.id);
}

function gameCount() {
  return Math.max(1, Math.min(loadSettings().count, enabledGames().length));
}

function setupSettings() {
  const dialog = $('#settings');
  const range = $('#set-count');
  const out = $('#set-count-out');
  const minutes = $('#set-minutes');
  const list = $('#set-games');
  const sync = () => {
    const s = loadSettings();
    const max = Math.max(1, enabledGames().length);
    range.max = String(max);
    range.value = String(Math.min(s.count, max));
    out.textContent = range.value;
    if (![...minutes.options].some((o) => Number(o.value) === s.minutes)) {
      minutes.append(new Option(`${s.minutes} minutter`, String(s.minutes)));
    }
    minutes.value = String(s.minutes);
    renderStartLabel();
  };
  for (const g of GAME_LIST) {
    const label = el('label', 'set-game', list);
    const box = el('input', null, label);
    box.type = 'checkbox';
    box.value = g.id;
    el('span', null, label, `${g.emoji} ${g.name}`);
    box.addEventListener('change', () => {
      const s = loadSettings();
      s.off = box.checked ? s.off.filter((id) => id !== g.id) : [...new Set([...s.off, g.id])];
      saveSettings(s);
      sync();
    });
  }
  range.addEventListener('input', () => {
    const s = loadSettings();
    s.count = Number(range.value);
    saveSettings(s);
    out.textContent = range.value;
    renderStartLabel();
  });
  minutes.addEventListener('change', () => {
    const s = loadSettings();
    s.minutes = Number(minutes.value);
    saveSettings(s);
    renderStartLabel();
  });
  $('#btn-settings').addEventListener('click', () => {
    const { off } = loadSettings();
    for (const box of list.querySelectorAll('input')) box.checked = !off.includes(box.value);
    sync();
    dialog.showModal();
  });
  $('#set-close').addEventListener('click', () => dialog.close());
  sync();
}

function renderStartLabel() {
  $('#btn-start').textContent = `▶ START (${gameCount()} spill · ${loadSettings().minutes} min)`;
}

// ---------------------------------------------------------------- Oppstart

async function boot() {
  startSnow($('#snow'), 140);
  document.addEventListener('pointerdown', unlockAudio);
  for (const n of document.querySelectorAll('[data-title]')) n.textContent = T.TITLE;
  for (const n of document.querySelectorAll('[data-subtitle]')) n.textContent = T.SUBTITLE;
  showScreen('v-connecting');
  const slow = setTimeout(() => {
    $('#connect-msg').textContent = 'Får ikke kontakt med Firebase. Sjekk nettforbindelsen og at databasen er opprettet (se README), og last siden på nytt.';
  }, 12000);
  try {
    net = await connect();
  } catch (err) {
    showError(err);
    return;
  }
  if (params.has('tilskuer')) {
    clearTimeout(slow);
    begin(false);
    return;
  }
  const owner = await net.claim(`${base}/hostUid`, net.uid);
  clearTimeout(slow);
  if (owner !== net.uid) {
    showTaken();
    return;
  }
  begin(true);
}

// Starter siden som vert (kan styre) eller tilskuer (kun visning).
function begin(asController) {
  controller = asController;
  document.body.classList.toggle('observer', !controller);
  $('#demo-banner').hidden = net.mode !== 'local';
  document.body.classList.toggle('banner-on', net.mode === 'local');
  $('#room-name').textContent = controller ? room : `${room} (tilskuer)`;
  $('#controls').hidden = false;
  setupQr();
  if (controller) {
    setupSettings();
    setupControls();
  }
  setupDisplayToggle();
  setupIdle();
  keepAwake();
  net.on(`${base}/state`, onState);
  net.on(`${base}/players`, (v) => {
    const before = havePlayers ? players : null;
    players = v || {};
    havePlayers = true;
    if (before) onPlayersChanged(before, players);
    render();
  });
  net.onConnected((ok) => {
    $('#offline').hidden = ok;
  });
  setInterval(render, 100);
  window.addEventListener('resize', () => {
    raceKey = '';
  });
}

function showError(err) {
  console.error(err);
  $('#error-text').textContent = String((err && (err.code || err.message)) || err);
  showScreen('v-error');
}

function showTaken() {
  $('#taken-room').textContent = room;
  showScreen('v-taken');
  $('#btn-watch').addEventListener('click', () => begin(false), { once: true });
  $('#btn-new-room').addEventListener('click', () => {
    const name = `${DEFAULT_ROOM}-${Math.random().toString(36).slice(2, 6)}`;
    location.search = `?rom=${name}`;
  });
}

function playerUrl() {
  const u = new URL('./', location.href);
  u.search = '';
  u.hash = '';
  if (room !== DEFAULT_ROOM) u.searchParams.set('rom', room);
  for (const k of ['demo', 'emu']) if (params.has(k)) u.searchParams.set(k, params.get(k));
  return u.toString();
}

function setupQr() {
  const url = playerUrl();
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  $('#qr').innerHTML = qr.createSvgTag({ cellSize: 10, scalable: true, alt: `QR-kode til ${url}` });
  $('#qr-url').textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  $('#open-player').href = url;
}

function setupControls() {
  $('#btn-start').addEventListener('click', startRound);
  $('#btn-new').addEventListener('click', () =>
    net.update(`${base}/state`, { phase: 'lobby', winner: null, results: null, endedAt: null, lead: null }),
  );
  $('#btn-end').addEventListener('click', () => {
    if (confirm('Avslutte runden nå? De som har kommet lengst, vinner.')) finalize();
  });
  $('#btn-reset').addEventListener('click', () => {
    if (!confirm('Fjerne alle spillerne og starte helt på nytt?')) return;
    clearTicker();
    net.update(base, { players: null, state: { phase: 'lobby', round: 0 } });
  });
}

function setupDisplayToggle() {
  const btn = $('#btn-display');
  const label = () => {
    btn.textContent = display === 'dash' ? '📺 Storskjerm' : '📊 Dashbord';
    document.body.dataset.display = display;
  };
  const toggle = () => {
    display = display === 'dash' ? 'tv' : 'dash';
    try {
      localStorage.setItem(DISPLAY_KEY, display);
    } catch {
      // Ikke så farlig.
    }
    label();
    render();
  };
  btn.addEventListener('click', toggle);
  document.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'd' && !e.target.closest('input, select, textarea, dialog')) toggle();
  });
  label();
}

// Skjuler knappene og musepekeren når ingen rører musa (ikke i lobbyen og ikke på dashbordet).
function setupIdle() {
  let timer = null;
  const wake = () => {
    document.body.classList.remove('idle');
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!$('#settings').open) document.body.classList.add('idle');
    }, 4000);
  };
  document.addEventListener('pointermove', wake);
  document.addEventListener('pointerdown', wake);
  document.addEventListener('keydown', wake);
  wake();
}

// ---------------------------------------------------------------- Rundestyring

async function startRound() {
  // Et dobbelttrykk skal ikke starte to runder med ulik rekkefølge.
  if (starting || phase !== 'lobby') return;
  const ids = enabledGames();
  if (!ids.length) {
    alert('Velg minst ett minispill i innstillingene.');
    return;
  }
  starting = true;
  $('#btn-start').disabled = true;
  unlockAudio();
  clearTicker();
  const round = (roomState.round || 0) + 1;
  const startAt = net.now() + COUNTDOWN_SECONDS * 1000 + 600;
  try {
    await net.update(`${base}/state`, {
      phase: 'playing',
      round,
      games: L.pickGames(ids, gameCount()),
      seed: L.randomSeed(),
      startAt,
      endsAt: startAt + loadSettings().minutes * 60_000,
      winner: null,
      results: null,
      endedAt: null,
      lead: null,
    });
  } finally {
    starting = false;
  }
}

// Runden er over når alle er i mål, tiden er ute eller verten avslutter.
// Da fryses resultatet: i mål først (etter tid), så etter hvor langt de kom.
async function finalize() {
  const st = roomState;
  if (!controller || !st || st.phase !== 'playing' || finalizingRound === st.round) return;
  finalizingRound = st.round;
  const rows = L.rankPlayers(players, st.round);
  await net.update(`${base}/state`, {
    phase: 'finished',
    winner: rows[0] ? rows[0].uid : null,
    results: L.freezeResults(rows, st.startAt),
    endedAt: net.TS,
  });
}

// Vertens nettleser bestemmer hvem som leder og melder det til alle via state.lead.
function trackLead() {
  const st = roomState;
  const top = L.leaderOf(players, st.round);
  const current = st.lead ? st.lead.uid : null;
  if (!top || top.uid === current) {
    leadPending = null;
    return;
  }
  const t = performance.now();
  if (!leadPending || leadPending.uid !== top.uid) {
    leadPending = { uid: top.uid, since: t };
    return;
  }
  if (t - leadPending.since < LEAD_STABLE_MS || t - lastLeadWrite < LEAD_GAP_MS) return;
  lastLeadWrite = t;
  leadPending = null;
  net
    .update(`${base}/state`, {
      // id gjør hvert lederskifte unikt (tidsstempelet endrer seg når serveren bekrefter det).
      lead: { id: Math.random().toString(36).slice(2, 10), uid: top.uid, name: top.name, emoji: top.emoji, prev: current, at: net.TS },
    })
    .catch((err) => console.warn(err));
}

function onState(v) {
  roomState = v;
  if (!v && controller) net.set(`${base}/state`, { phase: 'lobby', round: 0 });
  const lead = v && v.lead;
  const id = lead ? lead.id : null;
  if (seenLeadAt === undefined) seenLeadAt = id;
  else if (id !== seenLeadAt) {
    seenLeadAt = id;
    if (lead && phase === 'race') {
      pushTicker(T.tickerText({ type: 'lead', ...lead }));
      sfx.ding();
    }
  }
  render();
}

// ---------------------------------------------------------------- Visning

function hostPhase(st, now) {
  if (!st || st.phase === 'lobby' || !st.round) return 'lobby';
  if (st.phase === 'finished') return 'finished';
  return now < st.startAt ? 'countdown' : 'race';
}

function render() {
  if (!net) return;
  const now = net.now();
  const st = roomState || { phase: 'lobby', round: 0 };
  const p = hostPhase(st, now);
  if (p !== phase) enterPhase(p);
  const id = display === 'dash' ? 'v-dash' : `v-${p}`;
  if (id !== screenId) {
    screenId = id;
    showScreen(id);
    lobbyKey = '';
    raceKey = '';
    finishKey = '';
    lastCount = null;
  }
  if (display === 'dash') renderDash(now);
  else if (p === 'lobby') renderLobby();
  else if (p === 'countdown') renderCountdown(now);
  else if (p === 'race') renderRace(now);
  else renderFinished();
  if (controller && p === 'race') {
    trackLead();
    if ((st.endsAt && now >= st.endsAt) || L.allFinished(players, st.round)) finalize();
  }
}

function enterPhase(p) {
  phase = p;
  document.body.dataset.view = p;
  $('#btn-start').hidden = !controller || p !== 'lobby';
  $('#btn-settings').hidden = !controller || p !== 'lobby';
  $('#btn-end').hidden = !controller || (p !== 'race' && p !== 'countdown');
  $('#btn-new').hidden = !controller || p !== 'finished';
  $('#btn-reset').hidden = !controller || p === 'race' || p === 'countdown';
  if (p === 'race') sfx.go();
  if (p === 'countdown' || p === 'race') leadPending = null;
}

function renderLobby() {
  const here = Object.entries(players).filter(([, p]) => p && p.name);
  const key = JSON.stringify([roomState && roomState.round, here.map(([u, p]) => [u, p.name, p.emoji, p.online !== false])]);
  if (key === lobbyKey) return;
  lobbyKey = key;
  const list = $('#host-players');
  list.innerHTML = '';
  list.classList.toggle('many', here.length > 10);
  for (const [uid, p] of here) {
    const chip = el('li', p.online === false ? 'host-chip away' : 'host-chip', list);
    el('span', 'host-chip-emoji', chip, p.emoji || '🙂');
    el('span', 'host-chip-name', chip, p.name);
    if (controller) {
      const kick = el('button', 'kick', chip, '✕');
      kick.title = `Fjern ${p.name}`;
      kick.addEventListener('click', () => kickPlayer(uid, p.name));
    }
  }
  const online = here.filter(([, p]) => p.online !== false).length;
  $('#host-count').textContent = online ? `${online} ${online === 1 ? 'spiller' : 'spillere'} klare` : 'Venter på spillere …';
  $('#host-hint').textContent =
    roomState && roomState.round > 0
      ? `Runde ${roomState.round} er ferdig. Klare for en ny?`
      : 'Scan QR-koden med mobilkameraet for å bli med.';
  if (controller) {
    $('#btn-start').disabled = online === 0 || starting;
    renderStartLabel();
  }
}

function kickPlayer(uid, name) {
  if (controller && confirm(`Fjerne ${name} fra spillet?`)) net.remove(`${base}/players/${uid}`);
}

function renderCountdown(now) {
  const n = L.countdownValue(roomState.startAt, now, COUNTDOWN_SECONDS);
  if (n === lastCount) return;
  lastCount = n;
  const num = $('#host-count-num');
  num.textContent = n > 0 ? String(n) : 'KJØR!';
  num.classList.remove('pop');
  void num.offsetWidth;
  num.classList.add('pop');
  if (n > 0) sfx.tick();
  const games = toArray(roomState.games).length;
  const mins = roomState.endsAt ? Math.round((roomState.endsAt - roomState.startAt) / 60000) : null;
  $('#host-count-info').textContent = mins ? `${games} minispill · maks ${mins} minutter` : `${games} minispill`;
}

function renderRace(now) {
  const st = roomState;
  const total = toArray(st.games).length;
  const left = L.timeLeft(st, now);
  const clock = $('#race-time');
  clock.textContent = left === null ? L.formatClock(now - st.startAt) : `⏱ ${L.formatClock(left)}`;
  clock.classList.toggle('urgent', left !== null && left < 60000);
  const rows = L.rankPlayers(players, st.round);
  const t = performance.now();
  const key = JSON.stringify(rows.map((r) => [r.uid, r.progress, r.fails, r.online, r.finishedAt, (hitUntil.get(r.uid) || 0) > t]));
  if (key === raceKey) return;
  raceKey = key;
  const lanes = $('#lanes');
  sizeLanes(lanes, rows.length);
  const before = new Map([...lanes.children].map((n) => [n.dataset.uid, n.getBoundingClientRect()]));
  const keep = new Set(rows.map((r) => r.uid));
  for (const n of [...lanes.children]) if (!keep.has(n.dataset.uid)) n.remove();
  for (const r of rows) {
    let lane = lanes.querySelector(`[data-uid="${CSS.escape(r.uid)}"]`);
    if (!lane) lane = buildLane(r.uid);
    const done = r.finishedAt !== null;
    lane.classList.toggle('leader', r.place === 1 && (r.progress > 0 || done));
    lane.classList.toggle('done', done);
    lane.classList.toggle('away', !r.online && !done);
    lane.classList.toggle('hit', (hitUntil.get(r.uid) || 0) > t);
    lane.querySelector('.lane-place').textContent = r.place;
    lane.querySelector('.lane-emoji').textContent = r.emoji;
    lane.querySelector('.lane-name').textContent = r.name;
    lane.querySelector('.runner').textContent = r.emoji;
    lane.querySelector('.runner').style.left = `${(r.progress / total) * 100}%`;
    lane.querySelector('.track-fill').style.width = `${(r.progress / total) * 100}%`;
    lane.querySelector('.track').style.setProperty('--segments', String(total));
    lane.querySelector('.lane-prog').textContent = done ? `🏁 ${L.formatClock(r.finishedAt - st.startAt)}` : `${r.progress}/${total}`;
    lane.querySelector('.lane-fails').textContent = `💥 ${r.fails}`;
    lanes.appendChild(lane);
  }
  // Animer plassbytter (FLIP).
  for (const lane of lanes.children) {
    const old = before.get(lane.dataset.uid);
    if (!old) continue;
    const pos = lane.getBoundingClientRect();
    const dx = old.left - pos.left;
    const dy = old.top - pos.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    lane.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], {
      duration: 450,
      easing: 'cubic-bezier(.2,.8,.2,1)',
    });
  }
}

// Én kolonne opptil 10 spillere, ellers to. Banene blir så høye som plassen tillater (maks 9 % av skjermen).
function sizeLanes(lanes, count) {
  const cols = count > 10 ? 2 : 1;
  lanes.classList.toggle('two', cols === 2);
  const rows = Math.max(1, Math.ceil(count / cols));
  const gap = window.innerHeight * 0.008;
  const h = Math.min(window.innerHeight * 0.09, (lanes.clientHeight - gap * (rows - 1)) / rows);
  lanes.style.setProperty('--cols', String(cols));
  lanes.style.setProperty('--rows', String(rows));
  lanes.style.setProperty('--h', `${Math.max(20, h)}px`);
}

function buildLane(uid) {
  const lane = el('li', 'lane');
  lane.dataset.uid = uid;
  el('span', 'lane-place', lane);
  const who = el('span', 'lane-who', lane);
  el('span', 'lane-emoji', who);
  el('span', 'lane-name', who);
  const track = el('div', 'track', lane);
  el('div', 'track-fill', track);
  el('div', 'runner', track);
  el('div', 'flag', track, '🏁');
  el('span', 'lane-prog', lane);
  el('span', 'lane-fails', lane);
  return lane;
}

function onPlayersChanged(before, after) {
  const st = roomState;
  if (!st) return;
  const racing = st.phase === 'playing' && phase === 'race';
  const events = L.diffEvents(before, after, racing ? st.round : null, toArray(st.games).length);
  for (const ev of events) {
    if (ev.type === 'join' && phase !== 'lobby' && !racing) continue;
    const game = ev.game && GAMES[ev.game] ? GAMES[ev.game].name : null;
    pushTicker(T.tickerText(ev, game));
    if (ev.type === 'fail') {
      hitUntil.set(ev.uid, performance.now() + 900);
      sfx.bonk();
    } else if (ev.type === 'join') {
      sfx.pop();
    }
  }
}

// Nyeste hendelse øverst. Bare den nye animeres inn; de eldre blir liggende.
function pushTicker(text) {
  if (!text) return;
  const list = $('#ticker');
  list.prepend(el('li', 'tick', null, text));
  while (list.children.length > 3) list.lastChild.remove();
}

function clearTicker() {
  $('#ticker').innerHTML = '';
}

function renderFinished() {
  const st = roomState;
  const rows = toArray(st.results);
  const total = toArray(st.games).length;
  const key = JSON.stringify([st.round, rows.map((r) => [r.uid, r.place])]);
  if (key === finishKey) return;
  finishKey = key;
  const winner = rows[0];
  const banner = $('#winner');
  banner.innerHTML = '';
  if (winner) {
    el('div', 'winner-emoji', banner, winner.emoji);
    el('div', 'winner-name', banner, `${winner.name} VANT!`);
  } else {
    el('div', 'winner-name', banner, 'Ingen vinner denne gangen');
  }
  const finishers = rows.filter((r) => r.finishedAt).length;
  $('#finish-summary').textContent = `${finishers} av ${rows.length} fullførte alle ${total} minispillene`;
  const podium = $('#podium');
  podium.innerHTML = '';
  for (const place of [2, 1, 3]) {
    const r = rows.find((x) => x.place === place);
    if (!r) continue;
    const col = el('div', `step step-${place}`, podium);
    el('div', 'step-emoji', col, r.emoji);
    el('div', 'step-name', col, r.name);
    el('div', 'step-time', col, r.finishedAt ? `🏁 ${L.formatClock(r.time || 0)}` : `${r.progress}/${total}`);
    el('div', 'step-block', col, String(place));
  }
  const rest = $('#rest');
  rest.innerHTML = '';
  for (const r of rows.filter((x) => x.place > 3)) {
    const li = el('li', 'rest-row', rest);
    el('span', 'rest-place', li, `${r.place}.`);
    el('span', 'rest-who', li, `${r.emoji} ${r.name}`);
    el('span', 'rest-prog', li, r.finishedAt ? `🏁 ${L.formatClock(r.time || 0)}` : `${r.progress}/${total}`);
  }
  const awards = $('#awards');
  awards.innerHTML = '';
  for (const a of pickAwards(rows, total)) {
    const card = el('div', 'award', awards);
    el('div', 'award-icon', card, a.icon);
    el('div', 'award-title', card, a.title);
    el('div', 'award-text', card, a.text);
  }
  if (celebratedRound !== st.round) {
    celebratedRound = st.round;
    confetti(7000, 260);
    sfx.fanfare();
  }
}

function pickAwards(rows, total) {
  const list = [];
  const mostFails = rows.reduce((best, r) => ((r.fails || 0) > ((best && best.fails) || 0) ? r : best), null);
  if (mostFails) list.push(T.AWARDS.fails(mostFails));
  // Færrest bom blant dem som kom minst halvveis.
  const serious = rows.filter((r) => r.finishedAt || r.progress >= total / 2);
  const sharp = serious.reduce((best, r) => (!best || (r.fails || 0) < (best.fails || 0) ? r : best), null);
  if (rows.length >= 3 && sharp && sharp !== mostFails) list.push(T.AWARDS.sharp(sharp));
  if (rows.length >= 3) list.push(T.AWARDS.last(rows[rows.length - 1]));
  return list;
}

// ---------------------------------------------------------------- Dashbord

const STATUS_TEXT = { playing: 'Spiller', done: 'I mål', away: 'Frakoblet', waiting: 'Ikke startet' };

function renderDash(now) {
  const st = roomState || { phase: 'lobby', round: 0 };
  const rows = L.trackPlayers(players, st, now);
  const total = toArray(st.games).length;
  const round = st.round || 0;
  let status;
  if (phase === 'lobby') status = round ? `Runde ${round} er ferdig · venter på ny runde` : 'Venter på at runden starter';
  else if (phase === 'countdown') status = `Runde ${round} starter om ${L.countdownValue(st.startAt, now, COUNTDOWN_SECONDS)} s`;
  else if (phase === 'race') status = `Runde ${round} pågår · ${total} minispill`;
  else status = `Runde ${round} er ferdig`;
  $('#dash-status').textContent = status;
  const left = L.timeLeft(st, now);
  const leftEl = $('#dash-left');
  leftEl.textContent = phase === 'race' && left !== null ? L.formatClock(left) : phase === 'finished' ? 'Slutt' : '–';
  leftEl.classList.toggle('urgent', phase === 'race' && left !== null && left < 60000);
  const inRound = phase === 'race' || phase === 'finished';
  $('#dash-done').textContent = inRound ? `${rows.filter((r) => r.status === 'done').length}/${rows.length}` : '–';
  $('#dash-online').textContent = `${rows.filter((r) => r.online).length}/${rows.length}`;
  $('#dash-attempts').textContent = String(rows.reduce((sum, r) => sum + (r.attempts || 0), 0));
  $('#dash-empty').hidden = rows.length > 0;

  const body = $('#dash-rows');
  const keep = new Set(rows.map((r) => r.uid));
  for (const tr of [...body.children]) if (!keep.has(tr.dataset.uid)) tr.remove();
  for (const r of rows) {
    let tr = body.querySelector(`[data-uid="${CSS.escape(r.uid)}"]`);
    if (!tr) tr = buildDashRow(r.uid);
    fillDashRow(tr, r, inRound, st);
    body.appendChild(tr);
  }
}

function buildDashRow(uid) {
  const tr = el('tr', 'dash-row');
  tr.dataset.uid = uid;
  const cell = (cls, label) => {
    const td = el('td', cls, tr);
    if (label) td.dataset.label = label;
    return td;
  };
  cell('d-place');
  const who = cell('d-who');
  el('span', 'd-emoji', who);
  const nm = el('span', 'd-name', who);
  el('span', 'd-dot', nm);
  el('span', 'd-name-text', nm);
  el('span', 'd-status', who);
  cell('d-now', 'Nå');
  el('div', 'd-cells', cell('d-map', 'Spillene'));
  cell('d-ongame', 'På dette spillet');
  cell('d-time', 'Tid totalt');
  cell('d-attempts', 'Forsøk');
  cell('d-fails', 'Bom');
  const act = cell('d-act');
  if (controller) {
    const kick = el('button', 'd-kick', act, '✕');
    kick.type = 'button';
    kick.addEventListener('click', () => kickPlayer(uid, tr.dataset.name || 'spilleren'));
  }
  return tr;
}

function fillDashRow(tr, r, inRound, st) {
  tr.dataset.name = r.name;
  tr.className = `dash-row s-${r.status}${r.place === 1 && inRound && (r.progress > 0 || r.status === 'done') ? ' lead' : ''}`;
  tr.querySelector('.d-place').textContent = inRound ? String(r.place) : '';
  tr.querySelector('.d-emoji').textContent = r.emoji;
  tr.querySelector('.d-name-text').textContent = r.name;
  tr.querySelector('.d-dot').classList.toggle('on', r.online);
  tr.querySelector('.d-status').textContent = inRound ? STATUS_TEXT[r.status] : r.online ? 'Klar' : 'Frakoblet';
  const nowCell = tr.querySelector('.d-now');
  if (!inRound) nowCell.textContent = '–';
  else if (r.status === 'done') nowCell.textContent = `🏁 I mål på ${L.formatClock(r.timeMs)}`;
  else if (r.current) nowCell.textContent = `${r.progress + 1}/${r.total} · ${GAMES[r.current].emoji} ${GAMES[r.current].name}`;
  else nowCell.textContent = 'Ikke startet';
  const cells = tr.querySelector('.d-cells');
  const mapKey = JSON.stringify([r.order, r.progress, r.status, r.tries]);
  if (cells.dataset.key !== mapKey) {
    cells.dataset.key = mapKey;
    cells.innerHTML = '';
    r.order.forEach((id, i) => {
      const g = GAMES[id];
      const tries = r.tries[id] || 0;
      const state = i < r.progress || r.status === 'done' ? 'ok' : i === r.progress && r.inRound ? 'cur' : '';
      const c = el('span', `d-cell ${state}`, cells, g ? g.emoji : '?');
      c.title = `${i + 1}. ${g ? g.name : id}${tries ? ` · ${tries} forsøk` : ''}`;
      // Tallet viser forsøk når det har krevd mer enn ett, eller man har bommet på et spill man ennå ikke har klart.
      if (tries > 1 || (tries > 0 && state !== 'ok')) el('i', null, c, String(tries));
    });
  }
  const on = tr.querySelector('.d-ongame');
  if (inRound && r.current) {
    on.textContent = `${L.formatClock(r.onGameMs)}${r.currentTries ? ` · ${r.currentTries} forsøk` : ''}`;
    on.classList.toggle('warn', r.onGameMs >= STUCK_WARN_MS && r.onGameMs < STUCK_ALERT_MS);
    on.classList.toggle('alert', r.onGameMs >= STUCK_ALERT_MS);
  } else {
    on.textContent = '–';
    on.classList.remove('warn', 'alert');
  }
  tr.querySelector('.d-time').textContent = inRound && r.inRound ? L.formatClock(r.timeMs) : '–';
  tr.querySelector('.d-attempts').textContent = inRound ? String(r.attempts || 0) : '–';
  tr.querySelector('.d-fails').textContent = inRound ? String(r.fails || 0) : '–';
}

boot();
