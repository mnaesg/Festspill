import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';

const GAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o'];

test('playerOrder gir samme spill i fast, men personlig rekkefølge', () => {
  const one = L.playerOrder(GAMES, 1234, 'ola');
  assert.deepEqual(one, L.playerOrder(GAMES, 1234, 'ola'));
  assert.deepEqual([...one].sort(), [...GAMES].sort());
  const others = ['per', 'pål', 'espen', 'kari'].map((uid) => L.playerOrder(GAMES, 1234, uid).join());
  assert.ok(others.some((o) => o !== one.join()), 'minst én annen spiller får en annen rekkefølge');
  assert.notDeepEqual(one, L.playerOrder(GAMES, 999, 'ola'), 'ny runde gir ny rekkefølge');
});

test('pickGames velger unike spill og respekterer antallet', () => {
  const picked = L.pickGames(GAMES, 10);
  assert.equal(picked.length, 10);
  assert.equal(new Set(picked).size, 10);
  assert.equal(L.pickGames(GAMES, 99).length, GAMES.length);
  assert.equal(L.pickGames(GAMES, 0).length, 1);
});

test('vinner går ett fram, feil sender ett tilbake men aldri forbi start', () => {
  assert.deepEqual(L.afterWin(0, 15), { progress: 1, finished: false });
  assert.deepEqual(L.afterWin(14, 15), { progress: 15, finished: true });
  assert.equal(L.afterFail(5), 4);
  assert.equal(L.afterFail(0), 0);
  assert.equal(L.levelFor(0), 0);
  assert.equal(L.levelFor(7), 3);
});

test('rangering: i mål først, så lengst kommet, så den som kom dit først', () => {
  const players = {
    a: { name: 'A', round: 2, progress: 9, progressAt: 500 },
    b: { name: 'B', round: 2, progress: 15, progressAt: 900, finishedAt: 900 },
    c: { name: 'C', round: 2, progress: 9, progressAt: 400 },
    d: { name: 'D', round: 2, progress: 12, progressAt: 800 },
    e: { name: 'E', round: 1, progress: 15, finishedAt: 100, online: true },
    f: { name: 'F', round: 1, progress: 3, online: false },
  };
  const rows = L.rankPlayers(players, 2);
  assert.deepEqual(
    rows.map((r) => r.uid),
    ['b', 'd', 'c', 'a', 'e'],
  );
  assert.deepEqual(
    rows.map((r) => r.place),
    [1, 2, 3, 4, 5],
  );
  assert.equal(rows.find((r) => r.uid === 'e').progress, 0, 'gammel runde teller ikke');
  assert.ok(!rows.some((r) => r.uid === 'f'), 'frakoblet og ikke med i runden tas ikke med');
});

test('to i mål: raskeste måltid vinner', () => {
  const rows = L.rankPlayers(
    {
      x: { name: 'X', round: 1, progress: 15, finishedAt: 2000 },
      y: { name: 'Y', round: 1, progress: 15, finishedAt: 1990 },
    },
    1,
  );
  assert.equal(rows[0].uid, 'y');
});

test('freezeResults lagrer bare tall og tekst, med måltid', () => {
  const rows = L.rankPlayers({ a: { name: 'A', round: 1, progress: 2 }, b: { name: 'B' }, c: { name: 'C', round: 1, progress: 20, finishedAt: 9000 } }, 1);
  const frozen = L.freezeResults(rows, 1000);
  const json = JSON.stringify(frozen);
  assert.ok(!json.includes('null'));
  assert.equal(frozen[0].uid, 'c');
  assert.equal(frozen[0].time, 8000);
  assert.equal(frozen[1].finishedAt, 0);
  assert.equal(frozen[1].time, 0);
});

test('playerScreen: alle spiller til de er i mål eller tiden er ute', () => {
  const me = { name: 'Meg', round: 3, progress: 4 };
  const playing = { phase: 'playing', round: 3, startAt: 10_000, endsAt: 910_000 };
  const at = (players, now, state = playing) => L.playerScreen({ state, players, uid: 'u', now });
  assert.equal(L.playerScreen({ state: null, players: {}, uid: 'u', now: 0 }), 'join');
  assert.equal(at({ u: me }, 0, { phase: 'lobby', round: 2 }), 'lobby');
  assert.equal(at({ u: me }, 5_000), 'countdown');
  assert.equal(at({ u: me }, 10_000), 'playing');
  // At en annen kommer i mål, avslutter ikke runden for meg.
  const other = { name: 'V', round: 3, progress: 20, finishedAt: 12_000 };
  assert.equal(at({ u: me, v: other }, 13_000), 'playing');
  assert.equal(at({ u: { ...me, progress: 20, finishedAt: 14_000 }, v: other }, 15_000), 'done');
  assert.equal(at({ u: me }, 910_000), 'results', 'tiden er ute');
  assert.equal(at({ u: me }, 13_000, { ...playing, phase: 'finished' }), 'results');
});

test('allFinished, leaderOf og timeLeft', () => {
  const players = {
    a: { name: 'A', round: 1, progress: 20, finishedAt: 500 },
    b: { name: 'B', round: 1, progress: 12, progressAt: 400 },
    c: { name: 'C', round: 0, online: false },
  };
  assert.equal(L.allFinished(players, 1), false);
  assert.equal(L.allFinished({ ...players, b: { ...players.b, progress: 20, finishedAt: 600 } }, 1), true);
  assert.equal(L.allFinished({}, 1), false);
  // En tilkoblet spiller som ikke har startet ennå, holder runden åpen.
  assert.equal(L.allFinished({ a: players.a, d: { name: 'D', online: true } }, 1), false);
  assert.equal(L.leaderOf(players, 1).uid, 'a');
  assert.equal(L.leaderOf({ x: { name: 'X', round: 1, progress: 0 } }, 1), null);
  assert.equal(L.timeLeft({ endsAt: 1000 }, 400), 600);
  assert.equal(L.timeLeft({ endsAt: 1000 }, 4000), 0);
  assert.equal(L.timeLeft({}, 0), null);
});

test('trackPlayers viser samme spill som telefonen, med tid og forsøk', () => {
  const state = { phase: 'playing', round: 2, games: GAMES.slice(0, 10), seed: 77, startAt: 1000, endsAt: 901_000 };
  const players = {
    ola: { name: 'Ola', round: 2, progress: 3, progressAt: 20_000, startedAt: 1000, attempts: 5, fails: 2, tries: { [L.playerOrder(state.games, 77, 'ola')[3]]: 2 } },
    kari: { name: 'Kari', round: 2, progress: 10, finishedAt: 61_000, startedAt: 1000, attempts: 12, fails: 2 },
  };
  const rows = L.trackPlayers(players, state, 50_000);
  const kari = rows.find((r) => r.uid === 'kari');
  const ola = rows.find((r) => r.uid === 'ola');
  assert.equal(kari.status, 'done');
  assert.equal(kari.timeMs, 60_000);
  assert.equal(kari.current, null);
  assert.equal(ola.status, 'playing');
  assert.equal(ola.current, L.playerOrder(state.games, 77, 'ola')[3], 'samme spill som telefonen regner ut');
  assert.equal(ola.currentTries, 2);
  assert.equal(ola.onGameMs, 30_000);
  assert.equal(ola.timeMs, 49_000);
  assert.equal(ola.attempts, 5);
  // Når runden er avsluttet, stopper klokkene.
  const ended = L.trackPlayers(players, { ...state, phase: 'finished', endedAt: 40_000 }, 99_000);
  assert.equal(ended.find((r) => r.uid === 'ola').timeMs, 39_000);
});

test('nedtellingen viser 10 til 1 og så 0', () => {
  assert.equal(L.countdownValue(10_600, 0), 10);
  assert.equal(L.countdownValue(10_000, 0), 10);
  assert.equal(L.countdownValue(10_000, 9_001), 1);
  assert.equal(L.countdownValue(10_000, 10_000), 0);
});

test('diffEvents lager hendelser til tickeren, men melder ikke at noen er i mål', () => {
  const before = {
    a: { name: 'A', emoji: '🎅', round: 1, progress: 5, fails: 0, progressAt: 1 },
    b: { name: 'B', emoji: '🦌', round: 1, progress: 6, fails: 0, progressAt: 1 },
  };
  const after = {
    a: { ...before.a, progress: 4, fails: 1, lastFail: { g: 'polse' } },
    b: { ...before.b, progress: 12, progressAt: 2 },
    c: { name: 'C', emoji: '🍺' },
  };
  const events = L.diffEvents(before, after, 1, 15);
  const types = events.map((e) => `${e.type}:${e.uid}`).sort();
  assert.deepEqual(types, ['close:b', 'fail:a', 'join:c']);
  assert.equal(events.find((e) => e.type === 'fail').game, 'polse');
  const finish = L.diffEvents(after, { ...after, b: { ...after.b, progress: 15, finishedAt: 9 } }, 1, 15);
  assert.deepEqual(finish, []);
});

test('navn og tidsformat', () => {
  assert.equal(L.sanitizeName('   Tørste   Tor   '), 'Tørste Tor');
  assert.equal(L.sanitizeName('x'.repeat(40)).length, 16);
  assert.equal(L.formatClock(125_000), '2:05');
  assert.equal(L.formatSeconds(6820), '6,82');
});
