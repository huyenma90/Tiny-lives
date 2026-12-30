// The numbers of the game. Lengths in metres, times in seconds.

export const WEAPONS = {
  g43: { dmg: 34, rate: 0.95, mag: 25, mags: 3, range: 78, acc: 0.72, reload: 2.4, spread: 0.012, snd: 'rifle', model: 'gewehr' },
  mp40: { dmg: 17, rate: 8, mag: 50, mags: 2, range: 40, acc: 0.6, reload: 2.2, spread: 0.035, burst: 6, rest: 0.45, snd: 'smg', model: 'mp40' },
  mg42: { dmg: 22, rate: 12, mag: 150, mags: 2, range: 105, acc: 0.52, reload: 4.6, spread: 0.022, burst: 18, rest: 0.55, stun: 2.6, snd: 'mg', model: 'mg42' },
  mortar: { shell: 1, dmg: 190, blast: 6.6, rate: 0.27, mag: 1, mags: 26, range: 175, min: 26, crater: 2.3, snd: 'mortar' },
  pak: { shell: 1, direct: 1, dmg: 620, blast: 3.2, rate: 0.27, mag: 1, mags: 40, range: 150, crater: 1.6, snd: 'pak' },
  flak: { shell: 1, direct: 1, dmg: 900, blast: 5.2, rate: 0.24, mag: 1, mags: 40, range: 190, crater: 2.4, snd: 'flak' },
  tank: { shell: 1, direct: 1, dmg: 460, blast: 4.2, rate: 0.2, mag: 1, mags: 999, range: 120, crater: 1.9, snd: 'pak' },
};

/** Soldiers for hire. `n` is how many men come out of the bunker for the price. */
export const UNITS = {
  rifle: { gold: 25, hp: 100, w: 'g43', n: 1, speed: 4.5 },
  smg: { gold: 40, hp: 115, w: 'mp40', n: 1, speed: 4.9 },
  mg: { gold: 70, hp: 100, w: 'mg42', n: 1, speed: 4.0 },
  engineer: { gold: 35, hp: 100, w: 'mp40', n: 1, speed: 4.7, build: 2.6 },
  mortar: { gold: 110, hp: 95, w: 'mortar', n: 2, speed: 4.0, tech: 'mortar' },
  halftrack: { gold: 420, hp: 1500, vehicle: 'halftrack', w: 'mg42', speed: 5.2, tech: 'halftrack', box: [1.3, 3.1] },
  panzer: { gold: 780, hp: 4200, vehicle: 'panzer', w: 'tank', speed: 4.2, tech: 'panzer', box: [1.6, 3.4] },
};

/**
 * Structures. box: half width and half depth; build: man-seconds; detour: how many extra metres a monster would rather
 * walk than break it; men: what it costs a soldier to cross (50 and up is closed); posts: places to fight from
 * [x, z, stance, cover, height]; crew: posts that serve the gun; ward, duck, slit: how it protects (shelter.js);
 * aim, punch: how much better the men in it hit, and how much harder.
 */
export const STRUCTS = {
  hq: { hp: 5200, box: [9, 7], build: 1, detour: 0, men: 99, h: 5, ammo: 1, fixed: 1, posts: [[-3.4, 9.9, 'kneel', 0.6, 0], [0.4, 9.9, 'kneel', 0.6, 0], [3.6, 1.6, 'kneel', 0.7, 4.05], [12.2, 3, 'kneel', 0.6, 0, 1.2], [12.2, -1.6, 'kneel', 0.6, 0, 1.4]] },
  bags: { gold: 25, hp: 420, box: [2.0, 0.45], build: 5, detour: 9, men: 60, h: 1, cat: 'def', posts: [[-1.2, -0.95, 'kneel', 0.55, 0], [0, -0.85, 'kneel', 0.55, 0], [1.2, -0.95, 'kneel', 0.55, 0]] },
  wire: { gold: 20, hp: 260, box: [2.2, 0.7], build: 4, detour: 7, men: 70, h: 1, cat: 'def', slow: 0.28, dps: 7, pass: 1 },
  hedgehog: { gold: 15, hp: 600, box: [0.85, 0.85], build: 3, detour: 3, men: 8, h: 1.2, cat: 'def', pass: 1, slow: 0.75 },
  teeth: { gold: 60, hp: 2600, box: [4.6, 1.7], build: 11, detour: 14, men: 30, h: 1.1, cat: 'def', pass: 1, slow: 0.45, big: 1 },
  mines: { gold: 45, hp: 1, box: null, build: 5, h: 0.1, cat: 'def', count: 7, spread: 3.4, dmg: 210, blast: 3.4 },
  foxhole: { gold: 30, hp: 360, box: [1.3, 1.2], build: 5, detour: 3, men: 2, h: 0.5, cat: 'def', posts: [[-0.5, 0.15, 'kneel', 0.72, -0.42], [0.55, 0.15, 'kneel', 0.72, -0.42]], dig: 0.55, ward: 'front', duck: 0.75 },
  trench: { gold: 70, hp: 700, box: [3.4, 1.0], build: 11, detour: 4, men: 2, h: 0.5, cat: 'def', posts: [[-2.4, 0.05, 'kneel', 0.72, -0.42], [-0.8, 0.05, 'kneel', 0.72, -0.42], [0.8, 0.05, 'kneel', 0.72, -0.42], [2.4, 0.05, 'kneel', 0.72, -0.42]], dig: 0.7, ward: 'front', duck: 0.6 },
  nest: { gold: 130, hp: 760, box: [1.8, 1.7], build: 10, detour: 9, men: 1, h: 1, cat: 'gun', gun: 'mg42', crew: 1, posts: [[0, -0.62, 'gunner', 0.62, 0], [-1.05, -0.4, 'kneel', 0.6, 0], [1.05, -0.4, 'kneel', 0.6, 0]], gunAt: [0, 0, 0.22], ward: 'shut', aim: 1.15, punch: 1.1 },
  casemate: { gold: 340, hp: 3600, box: [3.1, 2.6], build: 26, detour: 30, men: 3, h: 2.6, cat: 'gun', gun: 'mg42', crew: 1, tech: 'concrete', roof: 1, posts: [[0, -0.35, 'gunner', 0.92, 0.62], [-1.6, 0.0, 'kneel', 0.92, 0.75], [1.6, 0.0, 'kneel', 0.92, 0.75]], gunAt: [0, 0.6, 0.5], door: [1.2, -3.6], ward: 'shut', slit: 0.3 },
  mortarpit: { gold: 140, hp: 620, box: [2.2, 2.2], build: 10, detour: 8, men: 1, h: 0.8, cat: 'gun', gun: 'mortar', crew: 2, tech: 'mortar', posts: [[-0.62, -0.5, 'crew', 0.55, 0, 0.5], [0.72, 0.1, 'loader', 0.55, 0, -1.2]], gunAt: [0, 0, 0.1], ward: 'shut', aim: 1.3, punch: 1.1 },
  pak40: { gold: 300, hp: 900, box: [1.9, 2.2], build: 14, detour: 10, men: 1, h: 1.4, cat: 'gun', gun: 'pak', crew: 2, tech: 'pak40', posts: [[-0.75, -0.75, 'crew', 0.6, 0, 0.1], [0.8, -1.2, 'crew', 0.6, 0, -0.3]], gunAt: [0, 0, 0], ward: 'shut' },
  flak88: { gold: 560, hp: 1600, box: [3.4, 3.4], build: 24, detour: 14, men: 1, h: 2.2, cat: 'gun', gun: 'flak', crew: 3, tech: 'flak88', posts: [[-1.35, -1.6, 'crew', 0.55, 0, 0.2], [1.35, -1.8, 'crew', 0.55, 0, -0.2], [0.3, -3, 'crew', 0.5, 0, 0]], gunAt: [0, 0, 0], ward: 'shut' },
  tower: { gold: 160, hp: 700, box: [1.9, 1.9], build: 14, detour: 8, men: 60, h: 10, cat: 'gun', tech: 'tower', posts: [[-0.7, 0.9, 'kneel', 0.5, 7.7], [0.7, 0.9, 'kneel', 0.5, 7.7]], light: { len: 70, wide: 0.16, power: 0.9, y: 9 }, ward: 'shut' },
  searchlight: { gold: 110, hp: 420, box: [1.4, 1.7], build: 9, detour: 6, men: 60, h: 2.6, cat: 'sup', light: { len: 135, wide: 0.105, power: 1.5, y: 2.2 } },
  lamp: { gold: 25, hp: 120, box: [0.3, 0.3], build: 3, detour: 1, men: 60, h: 5, cat: 'sup', pool: 15 },
  dump: { gold: 80, hp: 520, box: [2.0, 1.3], build: 8, detour: 8, men: 60, h: 1.7, cat: 'sup', ammo: 1 },
  aid: { gold: 120, hp: 420, box: [2.5, 3.4], build: 9, detour: 8, men: 60, h: 2.4, cat: 'sup', tech: 'aid', heal: 6, reach: 16 },
  hangar: { gold: 420, hp: 1500, box: [9.4, 7.6], build: 26, detour: 14, men: 60, h: 5.7, cat: 'sup', tech: 'stuka', pool: 12, max: 3, slots: 1, rearm: 34 },
  workshop: { gold: 240, hp: 700, box: [3.0, 2.3], build: 16, detour: 8, men: 60, h: 2.8, cat: 'sup', tech: 'workshop', income: 110, max: 4 },
};
// (the hangar goes on one of the plots beside the airstrip, and brings its own plane)
export const BUILD_MENU = ['bags', 'wire', 'hedgehog', 'mines', 'foxhole', 'trench', 'teeth', 'nest', 'casemate', 'mortarpit', 'pak40', 'flak88', 'tower', 'searchlight', 'lamp', 'dump', 'aid', 'workshop', 'hangar'];
export const HIRE_MENU = ['rifle', 'smg', 'mg', 'engineer', 'mortar', 'halftrack', 'panzer'];

/** Calls for help from outside. Each has a number of uses per night. */
export const SUPPORT = {
  flare: { gold: 15, uses: 6, cd: 6, r: 46, last: 30 },
  barrage: { gold: 0, uses: 1, cd: 25, r: 15, tech: 'barrage', shells: 12, dmg: 260, blast: 7 },
  stuka: { gold: 0, uses: 0, cd: 1, r: 13, seek: 20, tech: 'stuka', dmg: 1500, blast: 13 },
  para: { gold: 0, uses: 1, cd: 40, r: 12, tech: 'para', men: 8, alt: 46, speed: 40, gap: 0.17, lead: 4.2 },
};
/** Where the transport is t seconds after the call, along its line of flight: the picture and the men who jump both use this. */
export const flightOf = (t) => { const d = SUPPORT.para; return (t - d.lead - ((d.men - 1) / 2) * d.gap) * d.speed; };

/**
 * Monsters. r: body radius, reach: how far a blow carries, aggro: how near a man must be to draw it,
 * gold: bounty, armour: share of small-arms damage it shrugs off.
 */
export const MONSTERS = {
  drowned: { hp: 84, speed: 2.05, r: 0.42, h: 1.78, reach: 1.35, dmg: 13, cd: 1.5, hit: 0.5, aggro: 14, gold: 1, look: ['drowned', 'husk'] },
  runner: { hp: 56, speed: 5.0, r: 0.4, h: 1.72, reach: 1.3, dmg: 10, cd: 1.1, hit: 0.5, aggro: 22, gold: 2, look: ['husk'] },
  crawler: { hp: 58, speed: 3.1, r: 0.5, h: 0.75, reach: 1.5, dmg: 15, cd: 1.3, hit: 0.55, aggro: 12, gold: 2, low: 1, underwire: 1, look: ['crawler'] },
  bloater: { hp: 420, speed: 1.6, r: 0.75, h: 2.3, reach: 1.7, dmg: 0, cd: 9, hit: 0.2, aggro: 9, gold: 6, blast: 6, burst: 170, look: ['bloater'] },
  stalker: { hp: 190, speed: 4.6, r: 0.48, h: 1.9, reach: 1.5, dmg: 34, cd: 1.3, hit: 0.5, aggro: 34, gold: 6, hide: 1, look: ['stalker'] },
  ripper: { hp: 420, speed: 3.1, r: 0.5, h: 2.05, reach: 1.9, dmg: 42, cd: 1.0, hit: 0.5, aggro: 15, gold: 7, regen: 9, look: ['ripper'] },
  brute: { hp: 2300, speed: 3.1, r: 1.25, h: 3.6, reach: 3.0, dmg: 130, cd: 2.0, hit: 0.5, aggro: 9, gold: 30, armour: 0.35, crush: 2.2, charge: 6.2, look: ['brute'] },
  mantis: { hp: 150, speed: 7.5, r: 0.7, h: 1.7, reach: 2.0, dmg: 28, cd: 1.2, hit: 0.5, aggro: 200, gold: 8, fly: 7, look: ['mantis'] },
  goonch: { hp: 1500, speed: 2.2, r: 0.95, h: 2.9, reach: 2.4, dmg: 70, cd: 2.0, hit: 0.5, aggro: 9, gold: 30, armour: 0.5, spit: { range: 46, dmg: 75, blast: 3.4, cd: 6.5 }, look: ['goonch'] },
  worm: { hp: 9000, speed: 6, r: 2.4, h: 3.4, reach: 7, dmg: 260, cd: 3.2, hit: 0.5, aggro: 60, gold: 200, armour: 0.45, burrow: 1, boss: 1, look: ['worm'] },
  leviathan: { hp: 42000, speed: 1.9, r: 5.5, h: 13, reach: 11, dmg: 420, cd: 3.4, hit: 0.5, aggro: 14, gold: 1500, armour: 0.55, crush: 5, spit: { range: 95, dmg: 150, blast: 7, cd: 7, n: 3 }, brood: 14, boss: 1, look: ['leviathan'] },
};

/** Each night: length, sky, and what comes out of the water. [type, count, from, to, lanes] with times as shares of the night. */
export const NIGHTS = [
  { len: 200, sky: 'clear', new: ['drowned'], w: [['drowned', 50, 0, 0.18, 'n'], ['drowned', 65, 0.22, 0.42, 's'], ['drowned', 110, 0.5, 0.78, 'a']] },
  { len: 220, sky: 'fog', new: ['crawler'], w: [['drowned', 90, 0, 0.3, 'a'], ['crawler', 35, 0.2, 0.42, 's'], ['drowned', 80, 0.42, 0.62, 'n'], ['crawler', 35, 0.55, 0.78, 'a'], ['drowned', 70, 0.65, 0.82, 'c']] },
  { len: 240, sky: 'rain', new: ['bloater', 'runner'], w: [['drowned', 110, 0, 0.3, 'a'], ['runner', 40, 0.22, 0.4, 'n'], ['bloater', 7, 0.3, 0.6, 'a'], ['crawler', 50, 0.4, 0.6, 's'], ['drowned', 120, 0.5, 0.8, 'a'], ['runner', 45, 0.66, 0.82, 's']] },
  { len: 250, sky: 'clear', new: ['stalker'], w: [['drowned', 140, 0, 0.35, 'a'], ['stalker', 12, 0.15, 0.4, 's'], ['crawler', 60, 0.3, 0.55, 'n'], ['bloater', 10, 0.35, 0.7, 'a'], ['stalker', 18, 0.55, 0.8, 'a'], ['drowned', 130, 0.5, 0.82, 'a']] },
  { len: 265, sky: 'fog', new: ['brute'], w: [['drowned', 160, 0, 0.35, 'a'], ['brute', 2, 0.22, 0.34, 'n'], ['runner', 70, 0.3, 0.5, 's'], ['stalker', 18, 0.4, 0.65, 'a'], ['brute', 4, 0.55, 0.78, 'a'], ['drowned', 170, 0.5, 0.82, 'a'], ['bloater', 12, 0.6, 0.8, 'a']] },
  { len: 280, sky: 'rain', new: ['mantis', 'ripper'], w: [['drowned', 180, 0, 0.35, 'a'], ['mantis', 14, 0.15, 0.35, 'a'], ['ripper', 24, 0.3, 0.55, 's'], ['crawler', 90, 0.35, 0.6, 'n'], ['mantis', 20, 0.55, 0.75, 'a'], ['brute', 5, 0.5, 0.8, 'a'], ['ripper', 30, 0.62, 0.82, 'a'], ['drowned', 170, 0.5, 0.82, 'a']] },
  { len: 290, sky: 'clear', new: ['worm'], w: [['drowned', 200, 0, 0.35, 'a'], ['worm', 1, 0.28, 0.3, 'c'], ['stalker', 35, 0.3, 0.6, 'a'], ['runner', 110, 0.35, 0.6, 'a'], ['worm', 1, 0.6, 0.62, 's'], ['brute', 6, 0.5, 0.8, 'n'], ['bloater', 18, 0.5, 0.8, 'a'], ['drowned', 200, 0.5, 0.83, 'a'], ['mantis', 20, 0.6, 0.8, 'a']] },
  { len: 300, sky: 'seafog', new: ['goonch'], w: [['drowned', 230, 0, 0.36, 'a'], ['goonch', 4, 0.15, 0.35, 's'], ['ripper', 50, 0.3, 0.6, 'a'], ['crawler', 130, 0.3, 0.6, 'a'], ['goonch', 8, 0.5, 0.78, 'a'], ['mantis', 34, 0.45, 0.8, 'a'], ['stalker', 40, 0.5, 0.82, 'n'], ['drowned', 240, 0.5, 0.84, 'a']] },
  { len: 310, sky: 'rain', new: [], w: [['drowned', 260, 0, 0.36, 'a'], ['runner', 170, 0.12, 0.45, 'a'], ['brute', 8, 0.25, 0.5, 'a'], ['worm', 1, 0.3, 0.32, 'n'], ['goonch', 9, 0.4, 0.75, 'a'], ['ripper', 70, 0.45, 0.8, 'a'], ['bloater', 30, 0.4, 0.8, 'a'], ['worm', 2, 0.6, 0.66, 'a'], ['mantis', 45, 0.5, 0.82, 'a'], ['drowned', 270, 0.5, 0.84, 'a']] },
  { len: 330, sky: 'storm', new: ['leviathan'], w: [['drowned', 300, 0, 0.36, 'a'], ['crawler', 150, 0.1, 0.4, 'a'], ['brute', 8, 0.2, 0.45, 'a'], ['leviathan', 1, 0.38, 0.4, 'c'], ['stalker', 60, 0.4, 0.75, 'a'], ['ripper', 60, 0.45, 0.8, 'a'], ['goonch', 8, 0.45, 0.8, 'a'], ['mantis', 40, 0.45, 0.8, 'a'], ['runner', 160, 0.5, 0.82, 'a'], ['drowned', 280, 0.45, 0.84, 'a']] },
];
/** After the tenth night it goes on, worse each time. */
const CROWD = [1.5, 1.95, 2.05, 2.3, 2.25, 2.15, 2.05, 2.1, 1.9, 2.0], TOUGH = 0.05, TOUGHER = 0.08; // the works hold better than flesh, so from the sixth night on creatures are also harder to kill and to keep out
/** Many men stand against them now, so every creature takes this much more killing than its card in the table says. */
export const HARDY = 1.4;
export function nightPlan(n) {
  if (n < NIGHTS.length) { const b = NIGHTS[n], k = CROWD[n]; return { ...b, hard: 1 + n * TOUGH + Math.max(0, n - 4) * TOUGHER, w: b.w.map(([t, c, a, e, l]) => [t, MONSTERS[t].hp > 1000 ? c : Math.round(c * k), a, e, l]) }; } const k = 1.75 + (n - NIGHTS.length + 1) * 0.16, b = NIGHTS[7 + (n % 3)]; return { ...b, new: [], len: b.len, w: b.w.map(([t, c, a, e, l]) => [t, MONSTERS[t].boss ? Math.max(1, Math.round(c * (0.6 + k * 0.4))) : Math.round(c * k), a, e, l]), hard: 1 + n * TOUGH + (n - NIGHTS.length + 1) * 0.08 };
}
/**
 * The weather. aim: what is left of a man's chance to hit; see: how many metres off he can still make something out;
 * bank: a wall of fog that comes up out of the sea and lies over the beach until morning (Sim.fogAt).
 */
export const SKIES = {
  clear: { rain: 0, fog: 0.0011, low: 0.0, moon: 1, cloud: 0.18, wind: 0.35, sight: 1, aim: 1, see: 999 },
  fog: { rain: 0, fog: 0.0034, low: 0.024, moon: 0.62, cloud: 0.7, wind: 0.15, sight: 0.72, aim: 1, see: 58 },
  rain: { rain: 1, fog: 0.0024, low: 0.004, moon: 0.5, cloud: 1, wind: 0.8, sight: 0.82, aim: 0.75, see: 115 },
  storm: { rain: 1.35, fog: 0.0026, low: 0.004, moon: 0.45, cloud: 1.05, wind: 1.2, sight: 0.8, aim: 0.68, see: 100, thunder: 1 },
  seafog: { rain: 0, fog: 0.0018, low: 0.004, moon: 0.75, cloud: 0.55, wind: 0.12, sight: 0.8, aim: 1, see: 85, bank: 1 },
};

/** Improvements bought with merit between nights. */
export const TECH = {
  aim: { cat: 'men', cost: [1, 2, 3] }, vigor: { cat: 'men', cost: [1, 2] }, boots: { cat: 'men', cost: [1] }, aid: { cat: 'men', cost: [1] },
  mags: { cat: 'arms', cost: [1, 2] }, ap: { cat: 'arms', cost: [2, 3] }, mgtech: { cat: 'arms', cost: [2, 3] }, mortar: { cat: 'arms', cost: [1] }, shells: { cat: 'arms', cost: [2], need: 'mortar' }, pak40: { cat: 'arms', cost: [2] }, flak88: { cat: 'arms', cost: [3], need: 'pak40' },
  concrete: { cat: 'works', cost: [1] }, walls: { cat: 'works', cost: [1, 2] }, tower: { cat: 'works', cost: [1] }, lens: { cat: 'works', cost: [1] }, workshop: { cat: 'works', cost: [1] },
  halftrack: { cat: 'heavy', cost: [2] }, panzer: { cat: 'heavy', cost: [3], need: 'halftrack' }, barrage: { cat: 'heavy', cost: [2, 2] }, para: { cat: 'heavy', cost: [2] }, stuka: { cat: 'heavy', cost: [3, 2] },
  hq: { cat: 'hq', cost: [2, 3] },
};
/** How many men the command post can feed: at first, and for each of its improvements. */
export const ROOM = [64, 32];
export const START = { gold: 780, merit: 0, grant: (n) => 420 + n * 70 };
export const PREP = 60;
