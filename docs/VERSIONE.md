# Versione dell'app

Versione corrente: **0.2.0** (01/01/2027): l'atleta nuovo fatto in Blender e tutto ciò che è entrato dopo la 0.1.0. È la versione di partenza del piano G9 (`docs/PIANO-G9.md`); dalla 0.2.0 il lavoro del piano si fa sul ramo `g9` e lo stato dei codici è in `docs/G9-STATO.md`.

## Dove vive il numero

- `src/version.ts` → `APP_VERSION`: unica fonte usata dal gioco. Il numero compare in fondo alla scheda del menu TV e in fondo alla pagina del telefono.
- `package.json` e `package-lock.json` (radice e pacchetto `""`): lo stesso numero.
- `CHANGELOG.md`: una voce per ogni versione, la più recente in alto.
- `README.md` e questo file: la versione corrente.
- Tag Git `v0.1.0` sul commit della versione.

`tests/versione.test.ts` controlla che tutti questi punti abbiano lo stesso numero e che menu TV e pagina del telefono importino `APP_VERSION`.

## Come si cambia (SemVer: maggiore.minore.correttivo)

- **correttivo** (0.1.0 → 0.1.1): correzioni e ritocchi che non cambiano il gioco.
- **minore** (0.1.0 → 0.2.0): una tappa nuova, con funzioni o contenuti nuovi.
- **maggiore** (1.0.0): una versione stabile, completa e provata su telefono e TV veri.

Passi:
1. Cambia `APP_VERSION` in `src/version.ts`.
2. Copia lo stesso numero in `package.json` e `package-lock.json`.
3. Aggiungi la voce in cima a `CHANGELOG.md`.
4. Aggiorna `README.md` e questo file.
5. `npx tsc --noEmit`, `npm test`, `npm run build`.
6. Commit, tag `vX.Y.Z` (`git tag -a vX.Y.Z -m "SwingTennis vX.Y.Z"`), poi `git push origin master` e `git push origin vX.Y.Z`.

## Storia

| Versione | Data | Cosa |
| --- | --- | --- |
| 0.2.0 | 01/01/2027 | Atleta nuovo in Blender (MPFB), movimento reale, meteo e vento, suoni veri, gradazione; base del piano G9 |
| 0.1.0 | 28/12/2026 | Prima versione numerata: tutto quello che c'era fino alla Tappa 13 |
