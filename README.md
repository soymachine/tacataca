# Tacataca

Llegar al baño nunca fue tan épico. Comedia de supervivencia en 3D para navegador: eres Eusebio, 84 años, y tienes que acabar el día con la dignidad puesta.

Hoy se juega un lunes completo (fase 2): recuperar los dientes, desayunar y llegar al baño. Con dos recados de tres ya puedes echarte la siesta. Por el camino están Remedios, Doña Virtudes y Borja.

Si Eusebio se queda quieto, cuenta una batallita y se duerme de pie. La rodilla le avisa de que va a llover, y el desayuno tiene consecuencias.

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
| E | X | Coger cosas o cambiarlas, y sentarse (retrete, desayuno, cama) |
| 1, 2 y 3 | X, Y y B | Elegir réplica en las discusiones con Doña Virtudes |
| Dirección contraria | Stick contrario | Salvarse de un tropiezo |
| R | Start | Reiniciar |
| F1 | Select | Panel de ajustes |

El prototipo de la fase 1, solo el pasillo, se sigue jugando añadiendo `?pasillo` a la dirección.

`npm run build` genera `dist/`, listo para itch.io (ZIP), Cloudflare Pages o GitHub Pages. Para los tests e2e en local, la primera vez: `npx playwright install chromium`.

Diseño en [docs/plan.md](docs/plan.md), normas de trabajo en [CLAUDE.md](CLAUDE.md).
