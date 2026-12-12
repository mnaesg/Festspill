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

test('freezeResults lagrer bare tall og tekst', () => {
  const rows = L.rankPlayers({ a: { name: 'A', round: 1, progress: 2 }, b: { name: 'B' } }, 1);
  const frozen = L.freezeResults(rows);
  const json = JSON.stringify(frozen);
  assert.ok(!json.includes('null'));
  assert.equal(JSON.parse(json)[0].finishedAt, 0);
});

test('playerScreen følger rommets tilstand', () => {
  const me = { name: 'Meg', round: 3, progress: 4 };
  const playing = { phase: 'playing', round: 3, startAt: 10_000 };
  assert.equal(L.playerScreen({ state: null, players: {}, uid: 'u', now: 0 }), 'join');
  assert.equal(L.playerScreen({ state: { phase: 'lobby', round: 2 }, players: { u: me }, uid: 'u', now: 0 }), 'lobby');
  assert.equal(L.playerScreen({ state: playing, players: { u: me }, uid: 'u', now: 5_000 }), 'countdown');
  assert.equal(L.playerScreen({ state: playing, players: { u: me }, uid: 'u', now: 10_000 }), 'playing');
  const done = { u: me, v: { name: 'V', round: 3, progress: 15, finishedAt: 12_000 } };
  assert.equal(L.playerScreen({ state: playing, players: done, uid: 'u', now: 13_000 }), 'results');
  assert.equal(L.playerScreen({ state: { ...playing, phase: 'finished' }, players: { u: me }, uid: 'u', now: 13_000 }), 'results');
});

test('nedtellingen viser 10 til 1 og så 0', () => {
  assert.equal(L.countdownValue(10_600, 0), 10);
  assert.equal(L.countdownValue(10_000, 0), 10);
  assert.equal(L.countdownValue(10_000, 9_001), 1);
  assert.equal(L.countdownValue(10_000, 10_000), 0);
});

test('diffEvents lager hendelser til tickeren', () => {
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
  const lead = L.diffEvents(after, { ...after, a: { ...after.a, progress: 13, progressAt: 3 } }, 1, 15);
  assert.ok(lead.some((e) => e.type === 'lead' && e.uid === 'a'));
  const finish = L.diffEvents(after, { ...after, b: { ...after.b, progress: 15, finishedAt: 9 } }, 1, 15);
  assert.ok(finish.some((e) => e.type === 'finish' && e.uid === 'b'));
});

test('navn og tidsformat', () => {
  assert.equal(L.sanitizeName('   Tørste   Tor   '), 'Tørste Tor');
  assert.equal(L.sanitizeName('x'.repeat(40)).length, 16);
  assert.equal(L.formatClock(125_000), '2:05');
  assert.equal(L.formatSeconds(6820), '6,82');
});
