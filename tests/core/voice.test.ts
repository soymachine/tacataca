import { expect, it } from 'vitest';
import { Voice } from '../../src/game/face';

const loudest = (v: Voice, from: number, to: number): number => {
  let most = 0;
  for (let t = from; t < to; t += 1 / 60) {
    const open = v.open(t);
    expect(open).toBeGreaterThanOrEqual(0);
    expect(open).toBeLessThanOrEqual(1);
    most = Math.max(most, open);
  }
  return most;
};

it('la boca se mueve al hablar y para con la frase, no con el bocadillo', () => {
  const v = new Voice();
  expect(loudest(v, 0, 1)).toBe(0);
  v.say('Con esa rebeca pareces una cortina.', 10, 8);
  expect(loudest(v, 10, 12)).toBeGreaterThan(0.6);
  expect(loudest(v, 13.5, 18)).toBe(0);
});

it('una frase larga se corta con el bocadillo', () => {
  const v = new Voice();
  v.say('a'.repeat(300), 0, 2);
  expect(loudest(v, 2, 20)).toBe(0);
});
