# Tacataca

Llegar al baño nunca fue tan épico. Prototipo de la fase 1: un pasillo, un andador y una vejiga.

```bash
npm install
npm run dev
```

| Teclado | Mando | Acción |
| --- | --- | --- |
| WASD o flechas | Stick izquierdo o cruceta | Caminar |
| M | Y | Abrir el plano entero (pausa la partida) |
| Shift | RT | Darse prisa (gasta equilibrio) |
| Espacio | A | Golpe de andador: cuatro a ritmo activan el modo tacataca |
| Dirección contraria | Stick contrario | Salvarse de un tropiezo |
| R | Start | Reiniciar |
| F1 | Select | Panel de ajustes |

`npm run build` genera `dist/`, listo para itch.io (ZIP), Cloudflare Pages o GitHub Pages. Para los tests e2e en local, la primera vez: `npx playwright install chromium`.

Diseño en [docs/plan.md](docs/plan.md), normas de trabajo en [CLAUDE.md](CLAUDE.md).
