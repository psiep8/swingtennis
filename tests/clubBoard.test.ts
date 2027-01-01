import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardRows, pointCell } from '../src/render/clubBoard.ts';
import { RENDER } from '../src/config.ts';

const names: [string, string] = ['Rossi', 'Bianchi'];

test('SwingTennis Club physical board: same rows as the TV score (0 0 0, then 0 0 15)', () => {
  const start = boardRows({ points: [0, 0], games: [0, 0], sets: [0, 0], tiebreak: false }, names);
  assert.deepEqual(start, [
    { name: 'ROSSI', set: '0', game: '0', point: '0' },
    { name: 'BIANCHI', set: '0', game: '0', point: '0' },
  ]);
  const fifteen = boardRows({ points: [1, 0], games: [0, 0], sets: [0, 0], tiebreak: false }, names);
  assert.deepEqual(fifteen[0], { name: 'ROSSI', set: '0', game: '0', point: '15' });
  assert.deepEqual(fifteen[1], { name: 'BIANCHI', set: '0', game: '0', point: '0' });
  const games = boardRows({ points: [2, 3], games: [3, 2], sets: [1, 0], tiebreak: false }, names);
  assert.deepEqual(games[0], { name: 'ROSSI', set: '1', game: '3', point: '30' });
  assert.deepEqual(games[1], { name: 'BIANCHI', set: '0', game: '2', point: '40' });
  // Long names are cut to 10 characters on the board (so AVVERSARIO fits whole).
  const long = boardRows({ points: [0, 0], games: [0, 0], sets: [0, 0], tiebreak: false }, ['Alessandro', 'Bartolomeo']);
  assert.equal(long[0].name.length, 10);
  assert.equal(long[1].name.length, 10);
  const vs = boardRows({ points: [0, 0], games: [0, 0], sets: [0, 0], tiebreak: false }, ['Tu', 'Avversario']);
  assert.equal(vs[1].name, 'AVVERSARIO');
});

test('SwingTennis Club physical board: 40, advantage and tie-break cells', () => {
  const both = pointCell([3, 3], false, 0);
  assert.equal(both, '40');
  assert.equal(pointCell([4, 3], false, 0), 'A', 'advantage for player 0');
  assert.equal(pointCell([4, 3], false, 1), '40');
  assert.equal(pointCell([3, 4], false, 1), 'A', 'advantage for player 1');
  assert.equal(pointCell([3, 4], false, 0), '40');
  assert.equal(pointCell([6, 5], true, 0), '6', 'tie-break shows plain numbers');
  assert.equal(pointCell([6, 5], true, 1), '5');
});

test('G4 ball: only the real 6.7 cm ball remains (the giant 12 cm readable ball was removed from the menu on 27/12)', () => {
  assert.ok(Math.abs(RENDER.ballRealRadius - 0.0335) < 1e-6, 'real ball radius: 6.7 cm diameter');
  assert.ok(RENDER.ballRealRadius * 2 >= 0.0654 && RENDER.ballRealRadius * 2 <= 0.0686, 'ITF type 2 diameter range');
  assert.equal('ballVisualRadius' in RENDER, false, 'no giant readable ball any more');
});
