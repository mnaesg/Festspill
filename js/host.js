// Storskjermen (TV): QR-kode og lobby, nedtelling, løpet og pallen.
// Verten styrer alt herfra. Rommet «eies» av nettleseren som åpnet det først.
import { connect } from './net.js';
import { DEFAULT_ROOM, DEFAULT_GAME_COUNT, COUNTDOWN_SECONDS } from './config.js';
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

let net = null;
let roomState = null;
let players = {};
let havePlayers = false;
let view = null;
let finalizingRound = null;
let lastCount = null;
let lobbyKey = '';
let raceKey = '';
let finishKey = '';
let celebratedRound = null;
const hitUntil = new Map();

function cleanRoom(v) {
  return v ? v.toLowerCase().replace(/[^a-z0-9æøå_-]/g, '').slice(0, 32) : '';
}

// ---------------------------------------------------------------- Innstillinger

function loadSettings() {
  const fallback = { count: DEFAULT_GAME_COUNT, off: [] };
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
  const list = $('#set-games');
  const sync = () => {
    const s = loadSettings();
    const max = Math.max(1, enabledGames().length);
    range.max = String(max);
    range.value = String(Math.min(s.count, max));
    out.textContent = range.value;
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
  $('#btn-start').textContent = `▶ START (${gameCount()} minispill)`;
}

// ---------------------------------------------------------------- Oppstart

async function boot() {
  startSnow($('#snow'), 140);
  document.addEventListener('pointerdown', unlockAudio);
  for (const n of document.querySelectorAll('[data-title]')) n.textContent = T.TITLE;
  for (const n of document.querySelectorAll('[data-subtitle]')) n.textContent = T.SUBTITLE;
  showScreen('v-connecting');
  try {
    net = await connect();
  } catch (err) {
    showError(err);
    return;
  }
  const owner = await net.claim(`${base}/hostUid`, net.uid);
  if (owner !== net.uid) {
    showTaken();
    return;
  }
  $('#demo-banner').hidden = net.mode !== 'local';
  document.body.classList.toggle('banner-on', net.mode === 'local');
  $('#room-name').textContent = room;
  $('#controls').hidden = false;
  setupQr();
  setupSettings();
  setupControls();
  setupIdle();
  keepAwake();
  net.on(`${base}/state`, (v) => {
    roomState = v;
    if (!v) net.set(`${base}/state`, { phase: 'lobby', round: 0 });
    render();
  });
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
    net.update(`${base}/state`, { phase: 'lobby', winner: null, results: null, endedAt: null }),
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

// Skjuler knappene og musepekeren når ingen rører musa.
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
  const ids = enabledGames();
  if (!ids.length) {
    alert('Velg minst ett minispill i innstillingene.');
    return;
  }
  unlockAudio();
  clearTicker();
  const round = (roomState.round || 0) + 1;
  await net.update(`${base}/state`, {
    phase: 'playing',
    round,
    games: L.pickGames(ids, gameCount()),
    seed: L.randomSeed(),
    startAt: net.now() + COUNTDOWN_SECONDS * 1000 + 600,
    winner: null,
    results: null,
    endedAt: null,
  });
}

// Når noen er i mål, fryses resultatet: resten rangeres etter hvor langt de kom.
async function finalize() {
  const st = roomState;
  if (!st || st.phase !== 'playing' || finalizingRound === st.round) return;
  finalizingRound = st.round;
  const rows = L.rankPlayers(players, st.round);
  await net.update(`${base}/state`, {
    phase: 'finished',
    winner: rows[0] ? rows[0].uid : null,
    results: L.freezeResults(rows),
    endedAt: net.TS,
  });
}

// ---------------------------------------------------------------- Visning

function hostView(now) {
  const st = roomState;
  if (!st || st.phase === 'lobby' || !st.round) return 'lobby';
  if (st.phase === 'finished') return 'finished';
  return now < st.startAt ? 'countdown' : 'race';
}

function render() {
  if (!net || !roomState) return;
  const now = net.now();
  const v = hostView(now);
  if (v !== view) enterView(v);
  if (view === 'lobby') renderLobby();
  else if (view === 'countdown') renderCountdown(now);
  else if (view === 'race') {
    renderRace(now);
    if (L.someoneFinished(players, roomState.round)) finalize();
  } else if (view === 'finished') renderFinished();
}

function enterView(v) {
  view = v;
  document.body.dataset.view = v;
  showScreen(`v-${v}`);
  lobbyKey = '';
  raceKey = '';
  finishKey = '';
  lastCount = null;
  $('#btn-start').hidden = v !== 'lobby';
  $('#btn-settings').hidden = v !== 'lobby';
  $('#btn-end').hidden = v !== 'race' && v !== 'countdown';
  $('#btn-new').hidden = v !== 'finished';
  $('#btn-reset').hidden = v === 'race' || v === 'countdown';
  if (v === 'race') sfx.go();
}

function renderLobby() {
  const here = Object.entries(players).filter(([, p]) => p && p.name);
  const key = JSON.stringify([roomState.round, here.map(([u, p]) => [u, p.name, p.emoji, p.online !== false])]);
  if (key === lobbyKey) return;
  lobbyKey = key;
  const list = $('#host-players');
  list.innerHTML = '';
  list.classList.toggle('many', here.length > 10);
  for (const [uid, p] of here) {
    const chip = el('li', p.online === false ? 'host-chip away' : 'host-chip', list);
    el('span', 'host-chip-emoji', chip, p.emoji || '🙂');
    el('span', 'host-chip-name', chip, p.name);
    const kick = el('button', 'kick', chip, '✕');
    kick.title = `Fjern ${p.name}`;
    kick.addEventListener('click', () => {
      if (confirm(`Fjerne ${p.name}?`)) net.remove(`${base}/players/${uid}`);
    });
  }
  const online = here.filter(([, p]) => p.online !== false).length;
  $('#host-count').textContent = online ? `${online} ${online === 1 ? 'spiller' : 'spillere'} klare` : 'Venter på spillere …';
  $('#host-hint').textContent =
    roomState.round > 0
      ? `Runde ${roomState.round} er ferdig. Klare for en ny?`
      : 'Scan QR-koden med mobilkameraet for å bli med.';
  $('#btn-start').disabled = online === 0;
  renderStartLabel();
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
}

function renderRace(now) {
  const st = roomState;
  const total = toArray(st.games).length;
  $('#race-time').textContent = L.formatClock(now - st.startAt);
  const rows = L.rankPlayers(players, st.round);
  const t = performance.now();
  const key = JSON.stringify(rows.map((r) => [r.uid, r.progress, r.fails, r.online, (hitUntil.get(r.uid) || 0) > t]));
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
    lane.classList.toggle('leader', r.place === 1 && r.progress > 0);
    lane.classList.toggle('away', !r.online);
    lane.classList.toggle('hit', (hitUntil.get(r.uid) || 0) > t);
    lane.querySelector('.lane-place').textContent = r.place;
    lane.querySelector('.lane-emoji').textContent = r.emoji;
    lane.querySelector('.lane-name').textContent = r.name;
    lane.querySelector('.runner').textContent = r.emoji;
    lane.querySelector('.runner').style.left = `${(r.progress / total) * 100}%`;
    lane.querySelector('.track-fill').style.width = `${(r.progress / total) * 100}%`;
    lane.querySelector('.track').style.setProperty('--segments', String(total));
    lane.querySelector('.lane-prog').textContent = `${r.progress}/${total}`;
    lane.querySelector('.lane-fails').textContent = `💥 ${r.fails}`;
    lanes.appendChild(lane);
  }
  // Animer plassbytter (FLIP).
  for (const lane of lanes.children) {
    const old = before.get(lane.dataset.uid);
    if (!old) continue;
    const now = lane.getBoundingClientRect();
    const dx = old.left - now.left;
    const dy = old.top - now.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    lane.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], {
      duration: 450,
      easing: 'cubic-bezier(.2,.8,.2,1)',
    });
  }
}

// Én kolonne opptil 8 spillere, ellers to. Banene blir så høye som plassen tillater (maks 9 % av skjermen).
function sizeLanes(lanes, count) {
  const cols = count > 8 ? 2 : 1;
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
  const racing = st.phase === 'playing' && view === 'race';
  const events = L.diffEvents(before, after, racing ? st.round : null, toArray(st.games).length);
  for (const ev of events) {
    if (ev.type === 'join' && view !== 'lobby' && !racing) continue;
    const game = ev.game && GAMES[ev.game] ? GAMES[ev.game].name : null;
    pushTicker(T.tickerText(ev, game));
    if (ev.type === 'fail') {
      hitUntil.set(ev.uid, performance.now() + 900);
      sfx.bonk();
    } else if (ev.type === 'join' || ev.type === 'lead') {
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
  const podium = $('#podium');
  podium.innerHTML = '';
  for (const place of [2, 1, 3]) {
    const r = rows.find((x) => x.place === place);
    if (!r) continue;
    const col = el('div', `step step-${place}`, podium);
    el('div', 'step-emoji', col, r.emoji);
    el('div', 'step-name', col, r.name);
    el('div', 'step-block', col, String(place));
  }
  const rest = $('#rest');
  rest.innerHTML = '';
  for (const r of rows.filter((x) => x.place > 3)) {
    const li = el('li', 'rest-row', rest);
    el('span', 'rest-place', li, `${r.place}.`);
    el('span', 'rest-who', li, `${r.emoji} ${r.name}`);
    el('span', 'rest-prog', li, `${r.progress}/${total}`);
  }
  const awards = $('#awards');
  awards.innerHTML = '';
  const mostFails = rows.reduce((best, r) => ((r.fails || 0) > ((best && best.fails) || 0) ? r : best), null);
  const list = [];
  if (mostFails) list.push(T.AWARDS.fails(mostFails));
  if (rows.length >= 3) list.push(T.AWARDS.last(rows[rows.length - 1]));
  for (const a of list) {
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

boot();
