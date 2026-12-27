import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS, CARD, STAND_START, cardAlts, cheerDelay, cheerJump, pickCells } from '../src/render/crowd.ts';

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test('crowd atlas: 10 x 9 cells from 14 scans, 53 base cards and the extra reaction sections', () => {
  assert.equal(ATLAS.cols, 10);
  assert.equal(ATLAS.rows, 9);
  assert.equal(ATLAS.cells, ATLAS.cols * ATLAS.rows);
  assert.equal(ATLAS.base, 53, '20 seated + 33 bust cards');
  assert.equal(STAND_START, 70, 'cells 63..69 stay empty between the poses and the standing cells');
  assert.equal(ATLAS.cellW / ATLAS.cellH, 192 / 240);
  assert.ok(CARD.w > 0.6 && CARD.w < 1 && CARD.h > 1.2 && CARD.h < 1.5 && CARD.drop > 0.3 && CARD.drop < 0.5);
});

test('crowd atlas: base cards never pick the posed or standing cells, and every base cell is used evenly', () => {
  const rnd = seeded(9173);
  const cells = pickCells(ATLAS.base * 7, ATLAS.base, rnd);
  const seen = new Map<number, number>();
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i]!;
    assert.ok(Number.isInteger(c) && c >= 0 && c < ATLAS.base, `base cell ${c}`);
    seen.set(c, (seen.get(c) ?? 0) + 1);
    if (i > 0) assert.notEqual(c, cells[i - 1], 'two cards in a row never share a cell');
  }
  assert.equal(seen.size, ATLAS.base, 'every seated and bust scan/angle shows up');
  for (const count of seen.values()) assert.ok(count >= 5 && count <= 9, `cell used ${count} times in 7 bags`);
});

test('crowd atlas: seated people keep their photo for every reaction; standing people get a standing-ovation cell', () => {
  for (let cell = 0; cell < ATLAS.base; cell++) {
    const alts = cardAlts(cell);
    for (const [name, alt] of Object.entries(alts)) {
      assert.ok(Number.isInteger(alt) && alt >= 0 && alt < ATLAS.cells, `cell ${cell} ${name} -> ${alt}`);
    }
    if (cell < 20) {
      // Four seated scans: no standing pose, no arm poses: every reaction keeps the base photo.
      assert.deepEqual(alts, { stand: cell, head: cell, cheer: cell, clap: cell }, `seated cell ${cell}`);
    } else {
      // Standing scans: every kind has its own standing-ovation pair in 70..89.
      assert.ok(alts.stand >= STAND_START && alts.stand < STAND_START + 20, `cell ${cell} stand ${alts.stand}`);
      const kind = Math.floor((alts.stand - STAND_START) / 2);
      const kStart = [20, 23, 26, 29, 32, 35, 38, 42, 46, 50][kind]!;
      const kLen = [3, 3, 3, 3, 3, 3, 4, 4, 4, 3][kind]!;
      assert.ok(cell >= kStart && cell < kStart + kLen, `cell ${cell} stands as its own scan (${kStart}..${kStart + kLen - 1})`);
    }
  }
});

test('crowd atlas: only nathan and sophia have posed arm cells (hands on head, cheer, clap)', () => {
  const poseOf = (cell: number) => {
    const a = cardAlts(cell);
    return [a.head, a.cheer, a.clap];
  };
  // Every other scan keeps its base photo for the arm reactions.
  for (let cell = 0; cell < 42; cell++) assert.deepEqual(poseOf(cell), [cell, cell, cell], `cell ${cell} has no arm pose`);
  for (let cell = 50; cell < ATLAS.base; cell++) assert.deepEqual(poseOf(cell), [cell, cell, cell], `cell ${cell} has no arm pose`);
  // nathan 42..45: angles -24, -8, 8, 24 -> the two middle angles share the facing angle of the posed cell.
  assert.deepEqual([42, 43, 44, 45].map((c) => cardAlts(c).head), [53, 53, 54, 54]);
  assert.deepEqual([42, 43, 44, 45].map((c) => cardAlts(c).cheer), [57, 57, 58, 58]);
  assert.deepEqual([42, 43, 44, 45].map((c) => cardAlts(c).clap), [61, 61, 62, 62]);
  // sophia 46..49: hands on head 55..56, arms up 59..60, no clap cell.
  assert.deepEqual([46, 47, 48, 49].map((c) => cardAlts(c).head), [55, 55, 56, 56]);
  assert.deepEqual([46, 47, 48, 49].map((c) => cardAlts(c).cheer), [59, 59, 60, 60]);
  assert.deepEqual([46, 47, 48, 49].map((c) => cardAlts(c).clap), [46, 47, 48, 49]);
  // The posed cells and standing cells themselves are never base cards.
  assert.ok(ATLAS.base <= 53 && STAND_START >= 63);
});

test('crowd cheer: jump ends on its own and start delays stay inside the spread', () => {
  assert.equal(cheerJump(0), 0);
  assert.equal(cheerJump(0.9), 0);
  assert.equal(cheerJump(1.5), 0);
  let peak = 0;
  for (let t = 0.01; t < 0.9; t += 0.01) peak = Math.max(peak, cheerJump(t));
  assert.ok(peak > 0.14 && peak <= 0.2, `peak jump ${peak.toFixed(3)} m`);
  for (let i = 0; i < 13; i++) {
    const d = cheerDelay(i, 13);
    assert.ok(d >= 0 && d < 0.18, `delay ${d}`);
  }
});
