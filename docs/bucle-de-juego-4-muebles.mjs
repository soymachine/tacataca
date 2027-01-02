// Simulación de la idea 3, «De aquí no se mueve nada». Solo números: no es el juego.
// node docs/bucle-de-juego-4-muebles.mjs
// Mide si pensar el turno entero salva más muebles que ir mozo a mozo, y si hay
// turnos imposibles. Tablero de 7x7, tres abuelos, cinco turnos.

const N = 7;
const GAMES = 150;
const TURNS = 5;
const HOLD = 2; // tirones que aguanta un mueble; con 1 era casi imposible
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const at = (list, x, y) => list.findIndex((o) => o.x === x && o.y === y);
const copy = (s) => ({ elders: s.elders.map((o) => ({ ...o })), movers: s.movers.map((o) => ({ ...o })), things: s.things.map((o) => ({ ...o })) });
const free = (s, x, y) => inside(x, y) && at(s.elders, x, y) < 0 && at(s.movers, x, y) < 0 && at(s.things, x, y) < 0;
const key = (s) => [s.elders, s.movers, s.things].map((l) => l.map((o) => `${o.x}${o.y}${o.dir ?? ''}${o.hold ?? ''}${o.gone ? 'x' : ''}`).join()).join('|');

/** Empuja a un mozo una casilla. Su intención va con él: mira hacia el mismo lado. */
function shove(s, i, [dx, dy]) {
  const m = s.movers[i];
  if (free(s, m.x + dx, m.y + dy)) [m.x, m.y] = [m.x + dx, m.y + dy];
  else if (!inside(m.x + dx, m.y + dy)) s.movers.splice(i, 1); // por la puerta
}

/** Todo lo que puede hacer un abuelo: andar hasta dos casillas y usar su gesto. */
function options(s, e) {
  const from = s.elders[e];
  const seen = new Map([[`${from.x},${from.y}`, [from.x, from.y]]]);
  let edge = [[from.x, from.y]];
  for (let step = 0; step < 2; step++) {
    const next = [];
    for (const [x, y] of edge) for (const [dx, dy] of DIRS) {
      const k = `${x + dx},${y + dy}`;
      if (seen.has(k) || !free(s, x + dx, y + dy)) continue;
      seen.set(k, [x + dx, y + dy]);
      next.push([x + dx, y + dy]);
    }
    edge = next;
  }
  const out = [];
  for (const [x, y] of seen.values()) {
    const moved = copy(s);
    Object.assign(moved.elders[e], { x, y });
    out.push(moved);
    DIRS.forEach(([dx, dy], d) => {
      const reach = e === 0 ? 1 : 3; // Eusebio empuja de cerca; los otros, en línea
      for (let r = 1; r <= reach; r++) {
        const i = at(moved.movers, x + dx * r, y + dy * r);
        if (i < 0) {
          if (!free(moved, x + dx * r, y + dy * r)) break;
          continue;
        }
        const done = copy(moved);
        if (e === 0) shove(done, i, [dx, dy]);
        else if (e === 1) done.movers[i].dir = d; // Virtudes: se gira, le da la espalda
        else if (r > 1) shove(done, i, [-dx, -dy]); // Paquita: gancho con el bastón
        out.push(done);
        break;
      }
    });
  }
  return out;
}

/** Los mozos cumplen lo que anunciaron. Devuelve cuántos tirones han dado. */
function resolve(s) {
  let lost = 0;
  for (const m of [...s.movers]) {
    if (!s.movers.includes(m)) continue;
    const [dx, dy] = DIRS[m.dir];
    const other = at(s.movers, m.x + dx, m.y + dy);
    const thing = at(s.things, m.x + dx, m.y + dy);
    if (other >= 0) s.movers.splice(other, 1); // se cargan el uno al otro
    else if (thing >= 0) {
      // Un tirón lo descoloca; con el segundo se lo llevan.
      lost++;
      if (--s.things[thing].hold === 0) s.things.splice(thing, 1);
    }
  }
  return lost;
}
const score = (s) => {
  const c = copy(s);
  const lost = resolve(c);
  return -lost * 100 - c.movers.length * 3;
};

const PLAY = {
  'no hace nada': (s) => s,
  'cada abuelo va a lo suyo': (s) => {
    for (const e of [0, 1, 2]) s = options(s, e).reduce((a, b) => (score(b) > score(a) ? b : a), s);
    return s;
  },
  'piensa el turno entero': (s) => {
    let best = s;
    for (const order of [[0, 1, 2], [2, 1, 0], [1, 0, 2]]) {
      let layer = [s];
      for (const e of order) {
        const seen = new Map();
        for (const one of layer) for (const o of options(one, e)) seen.set(key(o), o);
        // Se queda con las mejores a medio turno: no es la solución perfecta.
        layer = [...seen.values()].sort((a, b) => score(b) - score(a)).slice(0, 150);
      }
      if (score(layer[0]) > score(best)) best = layer[0];
    }
    return best;
  },
};

function announce(s, r, count) {
  // Entran mozos hasta completar el turno y cada uno se arrima a un mueble.
  const spots = s.things.flatMap((t) => DIRS.map(([dx, dy], d) => ({ x: t.x - dx, y: t.y - dy, dir: d })));
  const took = (m) => {
    const ok = spots.filter((p) => free(s, p.x, p.y));
    if (ok.length) Object.assign(m, ok[Math.floor(r() * ok.length)]);
    return ok.length > 0;
  };
  for (const m of s.movers) took(m);
  while (s.movers.length < count) {
    const m = { x: -1, y: -1, dir: 0 };
    if (!took(m)) break;
    s.movers.push(m);
  }
}

// Sin argumentos, las tres dificultades; con números, solo esas.
const counts = process.argv.slice(2).map(Number);
for (const count of counts.length ? counts : [2, 3, 4]) {
  console.log(`${count} mozos por turno`);
  for (const [name, play] of Object.entries(PLAY)) {
    let kept = 0;
    let clean = 0;
    let turns = 0;
    for (let g = 1; g <= GAMES; g++) {
      const r = rng(g);
      let s = { elders: [{ x: 2, y: 3 }, { x: 3, y: 3 }, { x: 4, y: 3 }], movers: [], things: [] };
      while (s.things.length < 6) {
        const [x, y] = [1 + Math.floor(r() * 5), 1 + Math.floor(r() * 5)];
        if (free(s, x, y)) s.things.push({ x, y, hold: HOLD });
      }
      for (let turn = 0; turn < TURNS && s.things.length; turn++) {
        announce(s, r, count);
        s = copy(play(s));
        turns++;
        if (resolve(s) === 0) clean++;
      }
      kept += s.things.length;
    }
    console.log(`  ${name}: salva ${(kept / GAMES).toFixed(1)} de 6; turnos sin un tirón, ${((clean / turns) * 100).toFixed(0)} %`);
  }
}
