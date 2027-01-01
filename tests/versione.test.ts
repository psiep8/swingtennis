import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP_VERSION } from '../src/version.ts';

const SEMVER = /^\d+\.\d+\.\d+$/;

test('versione: un solo numero, allineato in codice, pacchetto, changelog e documenti', () => {
  assert.match(APP_VERSION, SEMVER, 'APP_VERSION is maggiore.minore.correttivo');
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version?: string };
  assert.equal(pkg.version, APP_VERSION, 'package.json version');
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as { version?: string; packages?: Record<string, { version?: string }> };
  assert.equal(lock.version, APP_VERSION, 'package-lock.json version');
  assert.equal(lock.packages?.['']?.version, APP_VERSION, 'package-lock.json root package version');
  const changelog = readFileSync('CHANGELOG.md', 'utf8');
  assert.ok(changelog.includes(`## [${APP_VERSION}]`), 'CHANGELOG.md has an entry for the current version');
  assert.ok(readFileSync('README.md', 'utf8').includes(APP_VERSION), 'README.md shows the current version');
  assert.ok(readFileSync('docs/VERSIONE.md', 'utf8').includes(APP_VERSION), 'docs/VERSIONE.md shows the current version');
  assert.equal(APP_VERSION, '0.2.0', 'version 0.2.0 (G9, sezione V)');
});

test('versione in gioco: menu TV e pagina del telefono mostrano APP_VERSION', () => {
  const menu = readFileSync('src/ui/menuView.ts', 'utf8');
  assert.ok(menu.includes("import { APP_VERSION } from '../version.ts';"), 'menuView imports APP_VERSION');
  assert.ok(menu.includes('menu-foot') && menu.includes('v${APP_VERSION}'), 'TV menu shows the version');
  const css = readFileSync('src/ui/theme.css', 'utf8');
  assert.ok(css.includes('.menu-foot {'), 'TV menu has a style for the version line');
  const html = readFileSync('controller.html', 'utf8');
  assert.ok(html.includes('<footer id="ctrl-foot"></footer>'), 'phone page has the version footer');
  const phone = readFileSync('src/controller/main.ts', 'utf8');
  assert.ok(phone.includes("import { APP_VERSION } from '../version.ts';"), 'phone page imports APP_VERSION');
  assert.ok(phone.includes("'#ctrl-foot'") && phone.includes('SwingTennis v${APP_VERSION}'), 'phone page fills the version footer');
});
