// The light of one day for the pictures of «С утра до вечера»: 22 September, when the sun rises
// right in front of the doors and sets right behind the school. renders.mjs takes the pictures.

import { TIMES, sunAt } from "../day.js";

export { sunAt };

const DAY = {
  zenith: [0.085, 0.225, 0.52], middle: [0.13, 0.32, 0.7], horizon: [0.42, 0.57, 0.81], glow: [0.95, 0.85, 0.66],
  lit: [1.32, 1.3, 1.26], shade: [0.5, 0.57, 0.68], hills: [0.24, 0.32, 0.42], cover: 0.535
};

/** at: the hour; lamps: how much of the evening light already burns; the rest goes to `hour()` in frame.html. */
export const HOURS = [
  {
    at: TIMES[0], colour: "#ffa458", strength: 6.4, exposure: 1.35, sheet: 0.66, fog: [90, 1200],
    sky: { zenith: [0.07, 0.15, 0.35], middle: [0.23, 0.33, 0.56], horizon: [0.7, 0.55, 0.54], glow: [1, 0.6, 0.35], lit: [1.5, 1.02, 0.74], shade: [0.5, 0.45, 0.55], hills: [0.3, 0.29, 0.4], cover: 0.52 }
  },
  {
    at: TIMES[1], colour: "#ffd9a6", strength: 5.8, exposure: 1.35, sheet: 0.9, fog: [100, 1400],
    sky: { ...DAY, zenith: [0.08, 0.2, 0.46], middle: [0.16, 0.33, 0.66], horizon: [0.56, 0.6, 0.72], glow: [1, 0.78, 0.52], lit: [1.42, 1.25, 1.08] }
  },
  { at: TIMES[2], colour: "#fff0dc", strength: 5.6, exposure: 1.35, sheet: 1, fog: [100, 1500], sky: DAY },
  { at: TIMES[3], colour: "#fff6e8", strength: 6.2, exposure: 1.35, sheet: 1.12, fog: [100, 1500], sky: { ...DAY, zenith: [0.075, 0.21, 0.5], horizon: [0.46, 0.61, 0.84] } },
  {
    at: TIMES[4], colour: "#ffeccd", strength: 5.6, exposure: 1.42, sheet: 1.3, fog: [100, 1500],
    sky: { ...DAY, zenith: [0.085, 0.215, 0.49], middle: [0.19, 0.37, 0.68], horizon: [0.62, 0.68, 0.78], glow: [1.1, 0.9, 0.62] }
  },
  {
    at: TIMES[5], colour: "#ffb562", strength: 6.5, exposure: 1.42, sheet: 1.02, fog: [90, 1200],
    sky: { zenith: [0.08, 0.17, 0.38], middle: [0.36, 0.38, 0.45], horizon: [1.25, 0.8, 0.38], glow: [1.9, 1.05, 0.38], lit: [1.9, 1.25, 0.66], shade: [0.55, 0.43, 0.4], hills: [0.36, 0.28, 0.28], cover: 0.5 }
  },
  {
    at: TIMES[6], colour: "#ff8a4a", strength: 0, exposure: 1.45, sheet: 0.6, lamps: 0.7, fog: [90, 1100],
    sky: { zenith: [0.03, 0.07, 0.2], middle: [0.18, 0.2, 0.33], horizon: [1.15, 0.5, 0.15], glow: [2.2, 0.95, 0.24], lit: [1.6, 0.66, 0.28], shade: [0.2, 0.14, 0.18], hills: [0.14, 0.11, 0.15], cover: 0.48 }
  },
  { at: TIMES[7], night: true }
];

/** Where the pictures are taken from: the crossing before the gate, straight on. */
export const STAND = {
  wide: { far: 44, y: 2.2, w: 80, cy: 14 },
  tall: { far: 40, y: 2.2, w: 39, cy: 16 }
};
