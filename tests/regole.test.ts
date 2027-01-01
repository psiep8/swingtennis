// REG-1/REG-2/REG-4: project rules updated for the modern UI, Blender 5.2 and real-human realism.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const read = (p: string): string => readFileSync(p, 'utf8');

test('REG-1/REG-2/REG-4: AGENTS moderno, G8 obbligatorio con C4 e Blender 5.2, REG-4 nel piano e nello stato', () => {
  const agents = read('AGENTS.md');
  assert.ok(agents.includes('stile moderno e minimale'), 'AGENTS asks for the G9 modern style');
  assert.ok(!agents.includes('**stile cabinato arcade**'), 'old permanent arcade style is gone from AGENTS');
  assert.ok(agents.includes('Niente NES.css, Press Start 2P'), 'AGENTS forbids the arcade packages');
  assert.ok(agents.includes('Blender aggiornato alla **5.2**'), 'AGENTS records Blender 5.2');
  assert.ok(agents.includes('simili a un essere umano reale'), 'AGENTS records the real-human realism rule');
  const g8 = read('docs/PIANO-G8.md');
  assert.ok(g8.includes('### C4. Somiglianza con un essere umano reale'), 'PIANO-G8 condition C4 exists');
  assert.ok(g8.includes('**Blender 5.2**'), 'PIANO-G8 asks for Blender 5.2');
  assert.ok(!g8.includes('Blender 4.2 o più recente'), 'old Blender 4.2 requirement replaced');
  const g9 = read('docs/PIANO-G9.md');
  assert.ok(g9.includes('`REG-4`') && g9.includes('simili a un essere umano reale'), 'REG-4 added to PIANO-G9');
  const stato = read('docs/G9-STATO.md');
  assert.ok(stato.includes('| REG-4 |'), 'REG-4 row added to G9-STATO');
  assert.ok(!existsSync('docs/UI-ARCADE.md') && existsSync('docs/UI-MODERNO.md'), 'arcade UI doc replaced by the modern UI doc');
  const credits = read('assets/CREDITS.md');
  assert.ok(credits.includes('Blender 5.2.6 LTS'), 'credits note the Blender 5.2 update');
});
