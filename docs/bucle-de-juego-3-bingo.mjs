// Simulación de la idea 3, «El bingo de Paquita». Solo números: no es el juego.
// node docs/bucle-de-juego-3-bingo.mjs
// Mide si cantar pronto, esperar siempre y decidir según la mesa dan resultados
// distintos, y si importa qué se compra.

const RUNS = 4000;
const BALLS = 40; // bolas del bombo al empezar
const LINES = 3;
const PER_LINE = 4;
const SHOWN = 3; // bolas que salen; se canta una
const PAY = [0, 15, 35, 75]; // flanes por cantar 1, 2 o 3 líneas de golpe
const ROUNDS = 3; // rondas por cuota
const QUOTAS = [10, 25, 45, 75, 110, 150, 195];
const PRICE = 12;
const GOALS = ['saca', 'mete', 'vecino'];

// Lo que se acerca Borja a cantar antes que tú: crece con cada bola y cada cuota.
const rival = (turn, quota) => Math.max(0, (turn - 6) * (0.01 + quota * 0.005));

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (list, r) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** Una ronda. Las bolas 0-11 son las del cartón; el resto no sirve. */
function round(bag, friends, quota, sing, r) {
  const marked = new Set();
  let drawn = [];
  for (let turn = 1; ; turn++) {
    if (drawn.length < SHOWN) drawn = shuffle(bag, r);
    const shown = drawn.splice(0, SHOWN);
    const left = (line) => PER_LINE - [...marked].filter((b) => Math.floor(b / PER_LINE) === line).length;
    // Canta la que más cerca deja una línea.
    const useful = shown.filter((b) => b < LINES * PER_LINE && !marked.has(b)).sort((a, b) => left(Math.floor(a / PER_LINE)) - left(Math.floor(b / PER_LINE)));
    if (useful.length) marked.add(useful[0]);
    const lines = [0, 1, 2].filter((l) => left(l) === 0).length;
    const missing = Math.min(...[0, 1, 2].filter((l) => left(l) > 0).map(left), 9);
    const pay = PAY[lines] * (1 + 0.5 * friends);
    if (lines === LINES || (lines > 0 && sing(lines, missing, rival(turn + 1, quota)))) return pay;
    if (r() < rival(turn, quota)) return 0;
  }
}

const SING = {
  'canta en cuanto puede': () => true,
  'espera siempre al bingo': () => false,
  'decide según la mesa': (lines, missing, risk) => 1 - (1 - risk) ** (missing * 1.6) > 1 - PAY[lines] / PAY[lines + 1] * 1.1,
};
const BUY = {
  'no compra': () => null,
  'compra al azar': (offer, _s, r) => offer[Math.floor(r() * offer.length)],
  'solo limpia el bombo': (offer) => (offer.includes('saca') ? 'saca' : null),
  'limpia primero y luego llena la mesa': (offer, s) => (s.bag.length > 26 && offer.includes('saca') ? 'saca' : offer.includes('vecino') ? 'vecino' : offer.includes('saca') ? 'saca' : null),
};

function run(seed, sing, buy) {
  const r = rng(seed);
  const s = { bag: Array.from({ length: BALLS }, (_, i) => i), friends: 0, flans: 0 };
  for (let q = 0; q < QUOTAS.length; q++) {
    for (let i = 0; i < ROUNDS; i++) s.flans += round(s.bag, s.friends, q, sing, r);
    if (s.flans < QUOTAS[q]) return q;
    s.flans -= QUOTAS[q];
    for (let i = 0; i < 4 && s.flans >= PRICE; i++) {
      const pick = buy(shuffle([...GOALS, ...GOALS], r).slice(0, 3), s, r);
      if (!pick) continue;
      s.flans -= PRICE;
      if (pick === 'saca') s.bag = [...s.bag.filter((b) => b < 12), ...s.bag.filter((b) => b >= 12).slice(3)];
      if (pick === 'mete') s.bag.push(Math.floor(r() * 12));
      if (pick === 'vecino' && s.friends < 5) s.friends++;
    }
  }
  return QUOTAS.length;
}

for (const [buyName, buy] of Object.entries(BUY)) {
  for (const [singName, sing] of Object.entries(SING)) {
    let won = 0;
    let quotas = 0;
    for (let i = 1; i <= RUNS; i++) {
      const q = run(i, sing, buy);
      quotas += q;
      if (q === QUOTAS.length) won++;
    }
    console.log(`${buyName} · ${singName}: gana ${((won / RUNS) * 100).toFixed(1)} %, cuotas pagadas ${(quotas / RUNS).toFixed(1)} de 7`);
  }
}
