// Simulación de la idea 1, «La Copa del Tacataca». Solo números: no es el juego.
// node docs/bucle-de-juego-4-carrera.mjs
// Mide dos cosas: si cuándo tomar café y cuándo ir al baño es una decisión,
// y si importa qué pieza se coge sabiendo que las demás se las quedan los rivales.

const RUNS = 4000;
const LAPS = 6;
const LAP = 20; // segundos de una vuelta limpia
const COFFEE = 2.4; // segundos que ahorra un café en esa vuelta
const SIP = 0.5; // lo que se tarda en cogerlo
const FILL = 0.14; // vejiga por vuelta
const FILL_COFFEE = 0.2; // de más por café
const STOP = 5; // parada en el baño
const QUEUE = 6; // de más si está ocupado
const BUSY = 0.4;
const ACCIDENT = 14;
// Con la vejiga llena se anda con las rodillas juntas.
const squeeze = (b) => (b > 0.65 ? (b - 0.65) * 12 : 0);

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PLANS = {
  'sin café': () => ({ coffee: false, stop: false }),
  'café siempre, baño solo si revienta': (s) => ({ coffee: true, stop: s.bladder > 0.9 }),
  'café siempre, baño en cuanto aprieta': (s) => ({ coffee: true, stop: s.bladder > 0.5 }),
  'café al final, sin parar': (s) => ({ coffee: s.lap >= 4, stop: false }),
  // Para solo si el baño está libre y queda carrera para aprovecharlo.
  'mira el baño y las vueltas que quedan': (s) => {
    const left = LAPS - s.lap;
    const stop = s.bladder > (s.busy ? 0.85 : 0.5) && left >= 2;
    const b = stop ? 0 : s.bladder;
    return { stop, coffee: b + (FILL + FILL_COFFEE) + Math.max(0, left - 1) * FILL < 1.02 || (left > 2 && b < 0.5) };
  },
};

/** Devuelve los segundos de una carrera. `kit` son las piezas puestas. */
function race(plan, kit, r) {
  const s = { lap: 0, bladder: 0.25, busy: false };
  let time = 0;
  for (; s.lap < LAPS; s.lap++) {
    s.busy = r() < BUSY;
    const { coffee, stop } = plan(s);
    if (stop) {
      time += (STOP + (s.busy ? QUEUE : 0)) * (kit.includes('pañal') ? 0.4 : 1);
      s.bladder = 0;
    }
    s.bladder += FILL + (coffee ? FILL_COFFEE * (kit.includes('faja') ? 0.5 : 1) : 0);
    time += LAP + squeeze(s.bladder) + (r() - 0.5) * 2;
    if (coffee) time += SIP - COFFEE * (kit.includes('termo') ? 1.5 : 1);
    if (kit.includes('pelotas')) time -= 0.5;
    if (kit.includes('muelle')) time -= r() < 0.8 ? 1 : -2;
    if (s.bladder >= 1) {
      time += ACCIDENT;
      s.bladder = 0;
    }
  }
  return time;
}

console.log('Una carrera de seis vueltas, sin piezas');
for (const [name, plan] of Object.entries(PLANS)) {
  const r = rng(7);
  const times = Array.from({ length: RUNS }, () => race(plan, [], r)).sort((a, b) => a - b);
  console.log(`  ${name}: media ${(times.reduce((a, b) => a + b) / RUNS).toFixed(1)} s, de ${times[RUNS * 0.1].toFixed(0)} a ${times[RUNS * 0.9].toFixed(0)}`);
}

const PARTS = ['termo', 'faja', 'pañal', 'pelotas', 'muelle'];
const RIVALS = [PLANS['café siempre, baño en cuanto aprieta'], PLANS['sin café'], PLANS['café siempre, baño solo si revienta']];
const smart = PLANS['mira el baño y las vueltas que quedan'];
// Lo que mejor le va a cada rival, según su manía.
const WANTS = [['pañal', 'termo', 'faja'], ['pelotas', 'muelle'], ['faja', 'pañal', 'termo']];
const PICK = {
  'nadie lleva piezas': null,
  'coge al azar': (offer, _k, r) => offer[Math.floor(r() * offer.length)],
  'coge siempre lo más rápido': (offer) => ['pelotas', 'muelle', 'termo', 'faja', 'pañal'].find((p) => offer.includes(p)),
  'monta un andador cafetero': (offer) => ['termo', 'faja', 'pañal', 'pelotas', 'muelle'].find((p) => offer.includes(p)),
  'le quita al rival lo que busca': (offer) => ['pañal', 'faja', 'termo', 'pelotas', 'muelle'].find((p) => offer.includes(p)),
};

console.log('Una copa de cinco carreras: gana quien queda primero en la final');
for (const [name, pick] of Object.entries(PICK)) {
  const r = rng(11);
  let won = 0;
  for (let i = 0; i < RUNS; i++) {
    const mine = [];
    const theirs = RIVALS.map(() => []);
    for (let leg = 0; leg < 4 && pick; leg++) {
      const offer = [...PARTS].sort(() => r() - 0.5).slice(0, 4).filter((p) => !mine.includes(p));
      const got = pick(offer, mine, r);
      if (got) mine.push(got);
      const rest = offer.filter((p) => p !== got);
      theirs.forEach((kit, k) => {
        const p = WANTS[k].find((w) => rest.includes(w) && !kit.includes(w));
        if (!p) return;
        kit.push(p);
        rest.splice(rest.indexOf(p), 1);
      });
    }
    const me = race(smart, mine.slice(0, 3), r);
    if (RIVALS.every((plan, k) => race(plan, theirs[k].slice(0, 3), r) > me)) won++;
  }
  console.log(`  ${name}: gana el ${((won / RUNS) * 100).toFixed(0)} %`);
}
