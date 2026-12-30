import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKeyboard } from '../src/input/keyboard.ts';

// G1 (docs/CONTINUAZIONE.md, PARTE A §2–§3): keyboard cancel of the shot preparation (src/input/keyboard.ts):
// Shift, or another shot key within 150 ms, ends the preparation with no swing; a second shot key after 150 ms is
// ignored (the first one keeps charging); losing the window focus cancels the preparation.
test('G1 keyboard cancel: Shift or another shot key within 150 ms cancels; a later second key is ignored; focus loss cancels', async () => {
  const mk = () => {
    const h: Record<string, (e: unknown) => void> = {};
    const target = { addEventListener: (n: string, f: (e: unknown) => void) => { h[n] = f; }, removeEventListener: () => {} };
    const k = createKeyboard(target as unknown as Window);
    return {
      k,
      down: (code: string) => h.keydown?.({ code, repeat: false, preventDefault() {} }),
      up: (code: string) => h.keyup?.({ code, preventDefault() {} }),
      blur: () => h.blur?.({}),
    };
  };
  // Shift cancels: no swing on the release of Shift nor of the held key.
  const a = mk();
  a.down('Space');
  assert.equal(a.k.heldShot(), 'topspin');
  a.down('ShiftLeft');
  assert.equal(a.k.heldShot(), null, 'Shift cancels the preparation');
  a.up('ShiftLeft');
  a.up('Space');
  assert.equal(a.k.consumeSwing(), null, 'cancelled press: no swing on the release');
  // Another shot key within 150 ms cancels both keys; a new press then works normally.
  const b = mk();
  b.down('Space');
  b.down('KeyJ');
  assert.equal(b.k.heldShot(), null, 'a second shot key within 150 ms cancels the preparation');
  b.up('KeyJ');
  b.up('Space');
  assert.equal(b.k.consumeSwing(), null, 'neither release swings');
  b.down('Space');
  b.up('Space');
  assert.equal(b.k.consumeSwing(), 'topspin', 'a new press after the cancel swings normally');
  // Another shot key after 150 ms is ignored: the first key keeps charging and swings on its release.
  const c = mk();
  c.down('Space');
  await new Promise((r) => setTimeout(r, 170));
  c.down('KeyJ');
  assert.equal(c.k.heldShot(), 'topspin', 'after 150 ms the second key does not cancel');
  c.up('KeyJ');
  assert.equal(c.k.consumeSwing(), null, 'the ignored key does not swing');
  c.up('Space');
  assert.equal(c.k.consumeSwing(), 'topspin', 'the first key still swings');
  assert.ok(c.k.holdMs() >= 165, `hold time kept (${c.k.holdMs().toFixed(0)} ms)`);
  // Window lost focus: no swing on the release.
  const d = mk();
  d.down('KeyL');
  d.blur();
  d.up('KeyL');
  assert.equal(d.k.consumeSwing(), null, 'lost focus cancels the preparation');
});
