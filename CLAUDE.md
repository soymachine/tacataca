# Tacataca

Comedia de supervivencia en 3D para navegador. Diseño completo: `docs/plan.md`.
**Estado: fase 2, "Un lunes completo", construida.** Bastón, pañal, Remedios, dentadura, cinco zonas, tres tareas, dignidad, Doña Virtudes, Borja y herencia. Falta que un desconocido termine el día sin ayuda. No añadir nada de la fase 3 en adelante sin que se pida.
Publicación: `.github/workflows/publicar.yml` sube `dist/` a GitHub Pages con cada cambio.

## Comandos

- `npm run dev` · servidor con recarga
- `npm test` · reglas de `core/` y partidas completas simuladas con física, sin gráficos (Vitest)
- `npm run test:e2e` · compila y juega en un navegador (Playwright)
- `npm run build` · tipos + `dist/` estático
- `npm run assets:sfx` · muestra lista y coste; solo genera con `-- --yes`
- `npm run assets:steps` · separa las pisadas de una grabación (`scripts/assets/steps.json`), sin gastar
- `npm run assets:images` · imágenes de estilo en `assets/style/`; igual, solo gasta con `-- --yes`
- `npm run assets:models` · modelos 3D con esqueleto (solo gasta con `-- --yes`); `slim-model.mjs` los aligera para `public/models/`
- `npm run assets:music` · igual, para la música; `assets:music:cut` recorta el bucle sin gastar

## Arquitectura

- `src/core/` reglas puras. Sin Three.js, DOM ni `Math.random` (lo vigila su `tsconfig.json`). Recibe entrada, suelo y tiempo; devuelve eventos.
- `src/data/` valores (`tuning.json`), niveles y sonidos. `lunes.json` es el día completo (`core/day.ts`); `pasillo.json`, el prototipo, se juega con `?pasillo`. Ningún número de juego en el código.
- `src/game/rig.ts` mueve el esqueleto con giros sobre la postura original; `eusebio.ts` decide la pose y `cast.ts` (`Puppet`) mueve a Virtudes, Borja y Remedios, cuyas poses están en `family.ts` y sus gestos (boca, cejas) en `face.ts`.
- `src/game/` escena, cámara, Eusebio, Rapier y bucle a paso fijo. Rapier mueve y avisa de choques; `core` decide qué significan.
- `src/audio/` reloj de pulsos, música y efectos.
- `src/data/map.ts` decide qué sale en el mapa y `src/ui/minimap.ts` lo dibuja a partir del nivel: una zona nueva en los datos sale sola.
- `src/ui/` indicadores, carteles y panel F1 (HTML/CSS). `src/locales/` textos.

## Normas

- La versión visible (`0.<fase>.<cambios en git>`) la calcula `vite.config.ts`; al cambiar de fase, subir `PHASE`.
- El ritmo se mide con el reloj de Web Audio, nunca con fotogramas.
- Azar de juego solo con `Rng` y semilla. `?seed=7` fija la partida; `?debug` expone `window.__tacataca`.
- Todo texto visible va en `src/locales/es.json`.
- `base: './'`: rutas siempre relativas (`import.meta.env.BASE_URL`).
- fal.ai solo en desarrollo, desde `scripts/assets/`. `FAL_KEY` va en el entorno: nunca en código, commits ni `VITE_*`. Antes de cada tanda: número de recursos, coste y visto bueno. Cada recurso se apunta en `assets/manifest.json`.
- No generar modelos 3D hasta tener aprobados el prototipo y una imagen de estilo.
- Tono: nos reímos con los abuelos, no de ellos. La demencia nunca es el chiste. Caídas de dibujos animados, sin sangre. La pastilla es «la Azul».
