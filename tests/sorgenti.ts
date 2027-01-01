import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Testo di src/main.ts più tutti i moduli dell'applicazione (app/, camera/, replay/, input/, ui/).
 * COD-1: il codice che prima stava in main.ts è stato diviso in questi moduli; i test di cablaggio
 * continuano a leggere lo stesso sorgente, solo distribuito nei file nuovi.
 */
export function readApp(): string {
  const files = ['src/main.ts'];
  for (const dir of ['src/app', 'src/camera', 'src/replay', 'src/input', 'src/ui']) {
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts')).sort()) files.push(join(dir, f));
  }
  return files.map((f) => readFileSync(f, 'utf8')).join('\n');
}
