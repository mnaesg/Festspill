// Spillerens side: bli med, vent på verten, nedtelling, minispill og resultat.
// Ekstra moduser for testing: ?ov (øvingsrunde uten nett), ?spill=<id> (ett spill om og om igjen).
import { connect } from './net.js';
import { DEFAULT_ROOM, COUNTDOWN_SECONDS } from './config.js';
import { GAMES, GAME_LIST } from './games/index.js';
import * as L from './logic.js';
import * as T from './tekster.js';
import { $, el, showScreen, pick, toArray, keepAwake, startSnow, confetti } from './ui.js';
import { sfx, unlockAudio, vibrate } from './sfx.js';
import { requestMotion } from './sensors.js';
import { Runner, Cancelled } from './runner.js';

const params = new URLSearchParams(location.search);
// En forhåndsvisning uten adressefelt kan velge modus slik: { mode: 'ov' } eller { mode: 'spill', arg: 'polse' }.
if (window.FESTSPILL_PREVIEW) params.set(window.FESTSPILL_PREVIEW.mode, window.FESTSPILL_PREVIEW.arg || '');
const room = cleanRoom(params.get('rom')) || DEFAULT_ROOM;
const base = `rooms/${room}`;
const PROFILE_KEY = 'festspill-profil';

let net = null;
let roomState = null;
let players = {};
const loaded = { state: false, players: false };
let screen = null;
let runner = null;
let editing = false;
let stopPresence = null;
let hud = null;
let snow = null;
let chosenEmoji = null;
let lastCount = null;
let lobbyKey = '';
let resultsKey = '';
let doneKey = '';
let celebratedRound = null;
let seenLeadAt = undefined;
let slowTimer = null;

function cleanRoom(v) {
  return v ? v.toLowerCase().replace(/[^a-z0-9æøå_-]/g, '').slice(0, 32) : '';
}

const warn = (err) => console.warn(err);

// Husker navn og figur til neste gang. I demo-modus deler alle fanene lagring,
// så der huskes det per spiller.
const profileKey = () => (net && net.mode === 'local' ? `${PROFILE_KEY}-${net.uid}` : PROFILE_KEY);

function loadProfile() {
  try {
    return JSON.parse(localStorage.getItem(profileKey())) || {};
  } catch {
    return {};
  }
}

function saveProfile(p) {
  try {
    localStorage.setItem(profileKey(), JSON.stringify(p));
  } catch {
    // Privat modus o.l. – ikke så farlig.
  }
}

// Antall feil per minispill i runden (gjør spillet litt lettere for hvert forsøk).
const failsKey = (round) => `festspill-feil-${room}-${round}`;
function loadFails(round) {
  try {
    return JSON.parse(localStorage.getItem(failsKey(round))) || {};
  } catch {
    return {};
  }
}
function saveFails(round, counts) {
  try {
    localStorage.setItem(failsKey(round), JSON.stringify(counts));
  } catch {
    // Ikke så farlig.
  }
}

function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    t.hidden = true;
  }, 4000);
}

// ---------------------------------------------------------------- Oppstart

async function boot() {
  snow = startSnow($('#snow'));
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  document.addEventListener('pointerdown', keepAwake, { once: true });
  for (const n of document.querySelectorAll('[data-title]')) n.textContent = T.TITLE;
  for (const n of document.querySelectorAll('[data-subtitle]')) n.textContent = T.SUBTITLE;
  if (params.has('test')) exposeTestHooks();
  if (params.has('ov')) return practice();
  if (params.has('spill')) return single(params.get('spill'));

  showScreen('s-connecting');
  slowTimer = setTimeout(() => {
    $('#connect-msg').textContent = 'Får ikke kontakt med spillet. Sjekk at du har nett (prøv mobildata i stedet for wifi), og last siden på nytt.';
  }, 12000);
  try {
    net = await connect();
  } catch (err) {
    showError(err);
    return;
  }
  $('#demo-banner').hidden = net.mode !== 'local';
  document.body.classList.toggle('banner-on', net.mode === 'local');
  setupJoinForm();
  net.on(`${base}/state`, (v) => {
    roomState = v;
    loaded.state = true;
    checkLead();
    render();
  });
  net.on(`${base}/players`, (v) => {
    players = v || {};
    loaded.players = true;
    render();
  });
  net.onConnected((ok) => {
    $('#offline').hidden = ok;
  });
  setInterval(render, 150);
  setInterval(() => {
    $('#lobby-tip').textContent = pick(T.LOBBY_TIPS);
  }, 7000);
  $('#lobby-tip').textContent = pick(T.LOBBY_TIPS);
  $('#edit-me').addEventListener('click', () => {
    editing = true;
    render();
  });
  $('#join-cancel').addEventListener('click', () => {
    editing = false;
    render();
  });
}

function showError(err) {
  console.error(err);
  const code = String((err && (err.code || err.message)) || err);
  let help = 'Sjekk at du har nett, og last siden på nytt.';
  if (/operation-not-allowed|admin-restricted/.test(code)) {
    help = 'Anonym innlogging er ikke slått på i Firebase (Authentication → Sign-in method → Anonymous).';
  } else if (/api-key|invalid-api-key|configuration/.test(code)) {
    help = 'Firebase-oppsettet i js/config.js ser ikke riktig ut.';
  } else if (/permission|PERMISSION_DENIED/i.test(code)) {
    help = 'Databasereglene mangler. Lim inn database.rules.json i Firebase-konsollen.';
  }
  $('#error-text').textContent = help;
  $('#error-code').textContent = code;
  showScreen('s-error');
}

// ---------------------------------------------------------------- Skjermstyring

function render() {
  if (!net || !loaded.state || !loaded.players) return;
  clearTimeout(slowTimer);
  const now = net.now();
  const me = players[net.uid];
  if (me && me.name && !stopPresence) stopPresence = net.presence(`${base}/players/${net.uid}/online`);
  if ((!me || !me.name) && stopPresence) {
    stopPresence();
    stopPresence = null;
  }
  let next = L.playerScreen({ state: roomState, players, uid: net.uid, now });
  if (editing && next === 'lobby') next = 'join';
  if (next !== screen) enter(next);
  if (screen === 'lobby') renderLobby();
  else if (screen === 'countdown') renderCountdown(now);
  else if (screen === 'playing') renderHud(now);
  else if (screen === 'done') renderDone(now);
  else if (screen === 'results') renderResults();
}

function enter(next) {
  const prev = screen;
  screen = next;
  if (prev === 'playing' && runner) {
    runner.cancel();
    runner = null;
  }
  showScreen(`s-${next}`);
  if (snow) snow.pause(next === 'playing' || next === 'countdown');
  if (next === 'join') fillJoinForm();
  if (next === 'lobby') lobbyKey = '';
  if (next === 'countdown') lastCount = null;
  if (next === 'playing') startPlaying();
  if (next === 'done') doneKey = '';
  if (next === 'results') resultsKey = '';
}

// ---------------------------------------------------------------- Lederskifte

// Verten melder hvem som leder (state.lead). Alle får et lite pling når ledelsen
// skifter – men ikke når noen kommer i mål, og ikke om hvilket spill de er på.
function checkLead() {
  const lead = roomState && roomState.lead;
  const id = lead ? lead.id : null;
  if (seenLeadAt === undefined) {
    seenLeadAt = id;
    return;
  }
  if (id === seenLeadAt) return;
  seenLeadAt = id;
  if (!lead || !net || !['playing', 'done', 'countdown'].includes(screen)) return;
  let text;
  if (lead.uid === net.uid) text = T.leadYou();
  else if (lead.prev === net.uid) text = T.leadLost(lead);
  else text = T.leadOther(lead);
  showLead(text, lead.uid === net.uid);
}

function showLead(text, mine) {
  const b = $('#lead-banner');
  b.textContent = text;
  b.classList.toggle('mine', mine);
  b.hidden = false;
  b.classList.remove('show');
  void b.offsetWidth;
  b.classList.add('show');
  sfx.ding();
  vibrate(mine ? [60, 40, 60] : 40);
  clearTimeout(showLead.timer);
  showLead.timer = setTimeout(() => {
    b.hidden = true;
  }, 3200);
}

// ---------------------------------------------------------------- Bli med

function setupJoinForm() {
  const grid = $('#emoji-grid');
  for (const e of T.EMOJIS) {
    const b = el('button', 'emoji-opt', grid, e);
    b.type = 'button';
    b.addEventListener('click', () => selectEmoji(e));
  }
  $('#join-form').addEventListener('submit', onJoin);
}

function selectEmoji(e) {
  chosenEmoji = e;
  for (const b of document.querySelectorAll('.emoji-opt')) b.classList.toggle('on', b.textContent === e);
}

function fillJoinForm() {
  const me = players[net.uid];
  const saved = loadProfile();
  $('#name').value = (me && me.name) || saved.name || '';
  selectEmoji((me && me.emoji) || saved.emoji || pick(T.EMOJIS));
  $('#join-btn').textContent = me && me.name ? 'LAGRE' : 'BLI MED 🍺';
  $('#join-cancel').hidden = !(me && me.name);
}

async function onJoin(ev) {
  ev.preventDefault();
  const name = L.sanitizeName($('#name').value);
  if (!name) {
    const input = $('#name');
    input.classList.remove('shake');
    void input.offsetWidth;
    input.classList.add('shake');
    input.focus();
    return;
  }
  // Disse må skje i selve trykket for å virke på iPhone.
  requestMotion();
  unlockAudio();
  keepAwake();
  saveProfile({ name, emoji: chosenEmoji });
  const me = players[net.uid];
  const btn = $('#join-btn');
  btn.disabled = true;
  try {
    await net.update(`${base}/players/${net.uid}`, {
      name,
      emoji: chosenEmoji,
      joinedAt: (me && me.joinedAt) || net.TS,
      online: true,
    });
    editing = false;
    if (document.activeElement) document.activeElement.blur();
    render();
  } catch (err) {
    console.error(err);
    toast(`Kunne ikke bli med: ${err.message || err}`);
  } finally {
    btn.disabled = false;
  }
}

// ---------------------------------------------------------------- Lobby og nedtelling

function renderLobby() {
  const me = players[net.uid];
  $('#me-emoji').textContent = me.emoji || '🙂';
  $('#me-name').textContent = me.name;
  const here = Object.entries(players).filter(([, p]) => p && p.name && p.online !== false);
  const key = JSON.stringify(here.map(([u, p]) => [u, p.name, p.emoji]));
  if (key === lobbyKey) return;
  lobbyKey = key;
  const list = $('#lobby-players');
  list.innerHTML = '';
  for (const [uid, p] of here) {
    const chip = el('li', uid === net.uid ? 'chip me' : 'chip', list);
    el('span', 'chip-emoji', chip, p.emoji || '🙂');
    el('span', 'chip-name', chip, p.name);
  }
  $('#lobby-count').textContent = `${here.length} ${here.length === 1 ? 'spiller' : 'spillere'} klare`;
}

function renderCountdown(now) {
  const n = L.countdownValue(roomState.startAt, now, COUNTDOWN_SECONDS);
  if (n !== lastCount) {
    lastCount = n;
    const num = $('#count-num');
    num.textContent = n > 0 ? String(n) : 'KJØR!';
    num.classList.remove('pop');
    void num.offsetWidth;
    num.classList.add('pop');
    if (n > 0 && n <= 3) sfx.tick();
    if (n === COUNTDOWN_SECONDS || n === 5) $('#count-line').textContent = pick(T.COUNTDOWN_LINES);
    const games = toArray(roomState.games).length;
    const mins = roomState.endsAt ? Math.round((roomState.endsAt - roomState.startAt) / 60000) : null;
    $('#count-info').textContent = mins ? `${games} minispill · maks ${mins} minutter` : `${games} minispill`;
  }
  const left = roomState.startAt - now;
  if (left < 200) setTimeout(render, Math.max(0, left) + 5);
}

// ---------------------------------------------------------------- Spillet

function renderHud(now) {
  if (!hud) return;
  const shown = Math.min(hud.progress + 1, hud.total);
  $('#hud-progress').textContent = hud.label || `Spill ${shown}/${hud.total}`;
  $('#hud-bar-fill').style.transform = `scaleX(${hud.total ? hud.progress / hud.total : 0})`;
  const left = hud.endsAt ? Math.max(0, hud.endsAt - now) : null;
  const time = $('#hud-time');
  time.textContent = left === null ? L.formatClock(now - hud.startAt) : `⏱ ${L.formatClock(left)}`;
  time.classList.toggle('urgent', left !== null && left < 60000);
  let side = '';
  if (hud.stats) side = hud.stats();
  else if (net && hud.round) {
    const mine = L.rankPlayers(players, hud.round).find((r) => r.uid === net.uid);
    if (mine) side = `${mine.place}. plass`;
  }
  $('#hud-place').textContent = side;
}

// Spiller minispillene i rekkefølge. Feil sender deg ett spill tilbake.
async function playSequence({ order, total, progress, failCounts, onWin, onFail, finishText }) {
  const r = new Runner({ stage: $('#stage'), overlay: $('#overlay') });
  runner = r;
  hud.progress = progress;
  try {
    for (;;) {
      const id = order[progress];
      const game = GAMES[id];
      hud.progress = progress;
      renderHud(hud.now());
      await r.intro(game, { index: progress + 1, total });
      const res = await r.run(game, L.levelFor(failCounts[id]));
      if (res.ok) {
        const step = L.afterWin(progress, total);
        progress = step.progress;
        hud.progress = progress;
        onWin(progress, step.finished, id);
        if (step.finished) {
          r.finish(finishText);
          return;
        }
        await r.success(pick(T.PRAISE));
      } else {
        failCounts[id] = (failCounts[id] || 0) + 1;
        const back = L.afterFail(progress);
        hud.progress = back;
        onFail(back, id, failCounts, back < progress);
        await r.failure(res.reason, pick(T.ROASTS), back < progress ? T.backTo(back + 1) : T.TRY_AGAIN);
        progress = back;
      }
    }
  } catch (err) {
    if (!(err instanceof Cancelled)) console.error(err);
  }
}

function startPlaying() {
  const st = roomState;
  const round = st.round;
  const games = toArray(st.games);
  const total = games.length;
  if (!total) {
    showError(new Error('Runden har ingen minispill. Be verten sjekke innstillingene.'));
    return;
  }
  const order = L.playerOrder(games, st.seed, net.uid);
  const me = players[net.uid];
  const mine = L.roundStats(me, round);
  const myPath = `${base}/players/${net.uid}`;
  let fails = mine.fails;
  let attempts = mine.attempts;
  const tries = mine.inRound && me.tries ? { ...me.tries } : {};
  if (!mine.inRound) {
    net
      .update(myPath, {
        round,
        progress: 0,
        fails: 0,
        attempts: 0,
        tries: null,
        progressAt: net.TS,
        startedAt: net.TS,
        finishedAt: null,
        lastFail: null,
      })
      .catch(warn);
  }
  hud = { round, total, progress: mine.progress, startAt: st.startAt, endsAt: st.endsAt || null, now: () => net.now() };
  sfx.go();
  playSequence({
    order,
    total,
    progress: mine.progress,
    failCounts: loadFails(round),
    finishText: 'I MÅL! 🏁',
    onWin(progress, finished, id) {
      attempts += 1;
      tries[id] = (tries[id] || 0) + 1;
      const upd = { progress, progressAt: net.TS, attempts, [`tries/${id}`]: tries[id] };
      if (finished) upd.finishedAt = net.TS;
      net.update(myPath, upd).catch(warn);
    },
    onFail(back, id, counts, moved) {
      fails += 1;
      attempts += 1;
      tries[id] = (tries[id] || 0) + 1;
      saveFails(round, counts);
      const upd = { progress: back, fails, attempts, [`tries/${id}`]: tries[id], lastFail: { g: id, at: net.TS } };
      // Tiden på «nåværende spill» nullstilles bare når man faktisk flyttes tilbake.
      if (moved) upd.progressAt = net.TS;
      net.update(myPath, upd).catch(warn);
    },
  });
}

// ---------------------------------------------------------------- I mål og resultat

// Fyller en rangeringsliste. Den som er i mål vises med tiden sin.
function fillRankList(list, rows, total, startAt) {
  list.innerHTML = '';
  for (const r of rows) {
    const li = el('li', r.uid === net.uid ? 'rank-row me' : 'rank-row', list);
    el('span', 'rank-place', li, `${r.place}.`);
    el('span', 'rank-who', li, `${r.emoji} ${r.name}`);
    const time = r.time || (r.finishedAt ? r.finishedAt - startAt : 0);
    el('span', 'rank-prog', li, r.finishedAt ? `🏁 ${L.formatClock(time)}` : `${r.progress}/${total}`);
    el('span', 'rank-fails', li, `💥${r.fails || 0}`);
  }
}

// I mål, men de andre spiller fortsatt: vis egen tid og stillingen live.
function renderDone(now) {
  const st = roomState;
  const total = toArray(st.games).length;
  const left = L.timeLeft(st, now);
  $('#done-left').textContent = left === null ? '' : `De andre har ⏱ ${L.formatClock(left)} igjen`;
  const rows = L.rankPlayers(players, st.round);
  const key = JSON.stringify(rows.map((r) => [r.uid, r.progress, r.finishedAt, r.fails]));
  if (key === doneKey) return;
  doneKey = key;
  const mine = rows.find((r) => r.uid === net.uid);
  if (!mine) return;
  $('#done-time').textContent = `Din tid: ${L.formatClock(mine.finishedAt - st.startAt)}`;
  const finishers = rows.filter((r) => r.finishedAt !== null).length;
  $('#done-place').textContent =
    mine.place === 1 ? 'Du var først i mål! 🥇' : `Du kom i mål som nr. ${mine.place}.`;
  $('#done-count').textContent = `${finishers} av ${rows.length} er i mål`;
  fillRankList($('#done-list'), rows, total, st.startAt);
}

function renderResults() {
  const st = roomState || {};
  const round = st.round;
  const total = toArray(st.games).length;
  const frozen = st.phase === 'finished' && st.results ? toArray(st.results) : null;
  const rows = frozen || L.rankPlayers(players, round);
  const key = JSON.stringify([round, !!frozen, rows.map((r) => [r.uid, r.place, r.progress, r.fails])]);
  if (key === resultsKey) return;
  resultsKey = key;
  const mine = rows.find((r) => r.uid === net.uid);
  const winner = rows[0];
  const won = mine && mine.place === 1;
  $('#res-banner').textContent = !frozen && st.endsAt && net.now() >= st.endsAt ? '⏰ Tiden er ute!' : '';
  $('#res-title').textContent = !winner ? 'Runden er over' : won ? '🏆 DU VANT!' : `🏆 ${winner.emoji} ${winner.name} vant!`;
  $('#res-place').textContent = mine ? `Du ble nr. ${mine.place} av ${rows.length}` : 'Du var ikke med denne runden';
  const myTime = mine && (mine.time || (mine.finishedAt ? mine.finishedAt - st.startAt : 0));
  $('#res-progress').textContent = !mine
    ? ''
    : mine.finishedAt
      ? `Du kom i mål på ${L.formatClock(myTime)}!`
      : `Du kom til spill ${Math.min(mine.progress + 1, total)} av ${total}`;
  $('#res-line').textContent = mine ? T.resultLine(mine.place, rows.length) : '';
  fillRankList($('#res-list'), rows, total, st.startAt);
  $('#res-wait').textContent = frozen ? 'Venter på at verten starter neste runde …' : 'Venter på det endelige resultatet …';
  if (won && frozen && celebratedRound !== round) {
    celebratedRound = round;
    confetti();
    sfx.fanfare();
  }
}

// ---------------------------------------------------------------- Øving uten nett

function practice() {
  const all = GAME_LIST.map((g) => g.id);
  const count = Math.max(1, Math.min(all.length, Number(params.get('antall')) || all.length));
  const order = L.shuffle(all).slice(0, count);
  showScreen('s-playing');
  if (snow) snow.pause(true);
  let fails = 0;
  hud = { total: count, progress: 0, startAt: Date.now(), now: () => Date.now(), stats: () => `💥 ${fails}` };
  const timer = setInterval(() => renderHud(Date.now()), 250);
  playSequence({
    order,
    total: count,
    progress: 0,
    failCounts: {},
    finishText: 'Øvingsrunden er ferdig!',
    onWin(progress, finished) {
      if (!finished) return;
      clearInterval(timer);
      const ms = Date.now() - hud.startAt;
      setTimeout(() => showPractice(ms, fails, count), 1600);
    },
    onFail() {
      fails += 1;
    },
  });
}

function showPractice(ms, fails, count) {
  showScreen('s-results');
  $('#res-title').textContent = '🏁 Øvingsrunde ferdig!';
  $('#res-place').textContent = `Tid: ${L.formatClock(ms)}`;
  $('#res-progress').textContent = `${count} minispill, ${fails} tilbakefall`;
  $('#res-line').textContent = fails === 0 ? 'Null feil. Er du i det hele tatt full?' : pick(T.ROASTS);
  $('#res-list').innerHTML = '';
  $('#res-wait').textContent = '';
  const again = $('#res-again');
  again.hidden = false;
  again.addEventListener('click', () => location.reload(), { once: true });
}

async function single(id) {
  const game = GAMES[id];
  if (!game) {
    $('#error-text').textContent = `Fant ikke spillet «${id}». Tilgjengelige: ${GAME_LIST.map((g) => g.id).join(', ')}`;
    $('#error-code').textContent = '';
    showScreen('s-error');
    return;
  }
  showScreen('s-playing');
  if (snow) snow.pause(true);
  const level = Number(params.get('niva')) || 0;
  let ok = 0;
  let bad = 0;
  hud = {
    total: 0,
    progress: 0,
    label: `Øving: ${game.name}`,
    startAt: Date.now(),
    now: () => Date.now(),
    stats: () => `✅ ${ok}  💥 ${bad}`,
  };
  setInterval(() => renderHud(Date.now()), 250);
  const r = new Runner({ stage: $('#stage'), overlay: $('#overlay') });
  runner = r;
  for (;;) {
    await r.intro(game, {});
    const res = await r.run(game, level);
    if (res.ok) {
      ok += 1;
      await r.success(pick(T.PRAISE));
    } else {
      bad += 1;
      await r.failure(res.reason, pick(T.ROASTS), '↩ Prøv igjen');
    }
  }
}

// ---------------------------------------------------------------- Testkroker

function exposeTestHooks() {
  window.__fs = {
    get screen() {
      return screen;
    },
    get uid() {
      return net && net.uid;
    },
    get hud() {
      return hud && { progress: hud.progress, total: hud.total };
    },
    get game() {
      return runner && runner.api ? true : false;
    },
    go: () => {
      const b = document.querySelector('#overlay:not([hidden]) .intro-go');
      if (b && !b.disabled) b.click();
      return !!b && !b.disabled;
    },
    get lead() {
      const b = document.querySelector('#lead-banner');
      return b && !b.hidden ? b.textContent : '';
    },
    win: () => runner && runner.api && runner.api.win(),
    fail: (why) => runner && runner.api && runner.api.fail(why || 'Testfeil'),
  };
}

boot();
