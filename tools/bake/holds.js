// Where a hand takes hold of each thing, in the thing's own space (a weapon: barrel along +z, up +y, x to the man's left).
// at: where the middle of the palm lies, f and n: which way fingers and palm point there, trigger: where the index finger goes.
// `node tools/bake/grips.mjs` turns these into the exact pose of the wrist and of all five fingers and keeps it in grips.json.
// FORE: the fore-end lies in the crook of the left hand, thumb along the near side, fingertips just reaching the top edge of the far one.
const FORE = { f: [-0.78, -0.36, 0.5], n: [-0.42, 0.9, 0] }, PISTOL = { f: [0.2, -0.12, 0.97], n: [0.97, 0, -0.2], thumb: [48, -20, 0, 10] }, WRIST = { f: [0.18, -0.42, 0.9], n: [0.95, 0.1, -0.15], thumb: [52, -20, 0, 5] };
export const HOLDS = {
  gewehr: { r: { at: [-0.024, 0, -0.058], ...WRIST, trigger: [0, -0.015, 0.075] }, l: { at: [0.016, 0.016, 0.3], ...FORE } },
  kar98: { r: { at: [-0.024, 0.015, -0.055], ...WRIST, trigger: [0, 0.012, 0.072] }, l: { at: [0.016, 0.037, 0.285], ...FORE } },
  // a submachine gun has no fore-end: the left hand is round the magazine
  mp40: { r: { at: [-0.018, 0, -0.022], ...PISTOL, trigger: [0, 0.035, 0.064] }, l: { at: [0.012, 0, 0.292], f: [-0.35, 0.15, 0.92], n: [-0.85, 0, -0.4], thumb: [35, 0, 5, 10] } },
  // s: behind the gun on its tripod the left hand steadies the stock
  mg42: { r: { at: [-0.018, 0, -0.022], ...PISTOL, trigger: [0, 0.035, 0.05] }, l: { at: [0.016, 0.089, 0.35], ...FORE }, s: { hand: 'l', at: [0.01, 0.08, -0.14], f: [-0.8, 0.1, 0.55], n: [0.1, 1, 0] } },
  // the flame gun is a straight tube: both hands lie under it, the right one at the lever, the left one at the cover
  flamer: { r: { at: [-0.012, -0.0175, -0.03], f: [0.8, -0.3, 0.45], n: [0.42, 0.9, 0], thumb: [40, -10, 5, 10] }, l: { at: [0.014, -0.019, 0.3], ...FORE } },
  m712: { r: { at: [-0.012, -0.045, -0.066], f: [-0.2, -0.12, 0.97], n: [0.95, 0, 0.25], trigger: [0, -0.018, 0], thumb: [48, -20, 0, 10] } },
  pole: { bar: [[0, 0, -0.3], [0, 0, 0.3], 0.021], l: { at: [0.021, 0.024, 0], f: [0.02, -1, 0.12], n: [-1, 0, 0], thumb: [50, -10, 10, 20] }, r: { at: [-0.021, 0.024, 0], f: [-0.02, -1, 0.12], n: [1, 0, 0], thumb: [50, -10, 10, 20] } },
  staff: { bar: [[0, -0.3, 0], [0, 0.3, 0], 0.019], l: { at: [0.019, 0, -0.012], f: [-0.25, 0.1, 0.96], n: [-1, 0, 0.1], thumb: [34, 0, 5, 12] }, r: { at: [-0.019, 0, -0.012], f: [0.25, 0.1, 0.96], n: [1, 0, 0.1], thumb: [34, 0, 5, 12] } },
  round: { bar: [[0, -0.06, 0], [0, 0.12, 0], 0.036], l: { at: [0.036, -0.005, -0.012], f: [-0.25, 0.4, 0.86], n: [-1, 0, 0.1], thumb: [30, 0, 0, 5] }, r: { at: [-0.036, -0.005, -0.012], f: [0.25, 0.4, 0.86], n: [1, 0, 0.1], thumb: [30, 0, 0, 5] } },
};
