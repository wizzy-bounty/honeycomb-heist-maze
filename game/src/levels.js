// The three gardens. Each is bigger, loopier and better guarded than the
// last; par is the three-star time and waspMs is how often a wasp steps.

export const LEVELS = [
  {
    name: 'Dawn Clover', cols: 10, rows: 7, seed: 20261213, loops: 4,
    pollen: 6, keys: 0, honey: 1, wasps: 1, waspMs: 620, par: 45,
  },
  {
    name: 'Amber Hollow', cols: 12, rows: 8, seed: 11235813, loops: 7,
    pollen: 9, keys: 1, honey: 1, wasps: 2, waspMs: 540, par: 75,
  },
  {
    name: 'The Wasp Court', cols: 14, rows: 9, seed: 98765431, loops: 10,
    pollen: 12, keys: 2, honey: 2, wasps: 3, waspMs: 470, par: 110,
  },
];

export const SCORE = {
  pollen: 100,
  key: 150,
  honey: 50,
  sting: -200,
  secondUnderPar: 10,
  gardenClear: 500,
};

export function starsFor(level, seconds, pollenGot, stings) {
  let stars = 1;
  if (seconds <= level.par * 1.6 && pollenGot >= Math.ceil(level.pollen * 0.6)) stars = 2;
  if (seconds <= level.par && pollenGot >= level.pollen && stings === 0) stars = 3;
  return stars;
}
