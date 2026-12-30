// What to take from each source and how. Frame numbers are at 30 per second in the source clip.
const wet = (k, r0, g0, b0) => (r, g, b) => { const l = 0.3 * r + 0.59 * g + 0.11 * b; return [(r * (1 - k) + l * k) * r0, (g * (1 - k) + l * k) * g0, (b * (1 - k) + l * k) * b0]; };
const DJ = { root: /hips/i, feet: [/L_foot/, /R_foot/] };
const MIX = { root: /Hips/, feet: [/LeftToeBase|LeftFoot/, /RightToeBase|RightFoot/] };
const lunge = [[/L_arm|LeftArm(?!.*Fore)/, 'x', [[0, 0], [0.35, -70], [0.55, 20], [1, 0]]], [/R_arm|RightArm(?!.*Fore)/, 'x', [[0, 0], [0.4, -80], [0.6, 25], [1, 0]]]];

const wing = (amp) => [[0, 0], [0.5, amp], [1, 0]];
const flap = [[/wingbase1l/, 'z', wing(-55)], [/wingbase2l/, 'z', wing(-45)], [/wingbase1r/, 'z', wing(55)], [/wingbase2r/, 'z', wing(45)]];
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;

const H = Math.PI / 2;
export const MODELS = {
  soldier: { kind: 'soldier', src: 'f85a4ed8', helmet: 'cf1917b2', id: 'soldier', height: 1.8, belt: 1.06, helmetUp: 0.055, helmetFwd: 0.02, helmetYaw: 0, tex: 2048, lods: [16000, 5000, 1500, 420] },
  drowned: { src: 'f37f43b2', id: 'drowned', height: 1.78, ref: [0, 10], ...DJ, tex: 1024, normal: true, paint: wet(0.45, 0.72, 0.86, 0.84), rough: 0.45, lods: [5200, 1500, 420],
    clips: { idle: { f: [1, 60], loop: 1, fps: 12 }, walk: { f: [878, 909], loop: 1, move: 1 }, run: { f: [556, 577], loop: 1, move: 1 }, attack: { f: [292, 330] }, attack2: { f: [334, 370] }, rise: { f: [500, 548] }, die: { f: [258, 291] } } },
  husk: { src: '093d4624', id: 'husk', height: 1.72, ref: [9, 0], root: /^Bone_66/, feet: [/Bone015L/, /Bone015R/], tex: 1024, normal: true, paint: wet(0.3, 0.8, 0.98, 0.98), rough: 0.5, lods: [5200, 1500, 420],
    clips: { idle: { i: 9, f: [0, 39], loop: 1, fps: 12 }, walk: { i: 11, f: [0, 27], loop: 1, move: 1 }, run: { i: 6, f: [0, 15], loop: 1, move: 1 }, attack: { i: 1, f: [0, 18] }, attack2: { i: 2, f: [0, 18] }, die: { i: 3, f: [0, 27] }, die2: { i: 4, f: [0, 30] } } },
  stalker: { src: '6ec771b0', id: 'stalker', height: 1.9, ref: [2, 0], root: /^Skel_0/, feet: [/Toes_L/, /Toes_R/], tex: 1024, normal: true, rough: 0.35, lods: [5200, 1600, 450],
    clips: { idle: { i: 1, f: [0, 39], loop: 1, fps: 12 }, run: { i: 2, f: [0, 29], loop: 1, move: 1 }, attack: { i: 1, f: [0, 18], over: [[/Spine02/, 'x', [[0, 0], [0.35, -12], [0.6, 38], [1, 0]]], [/UpperArm_L/, 'x', [[0, 0], [0.35, -110], [0.6, -20], [1, 0]]], [/UpperArm_R/, 'x', [[0, 0], [0.42, -120], [0.68, -20], [1, 0]]]] }, die: { i: 1, f: [0, 2], n: 18, hold: 1, over: [[/UpperArm_L/, 'z', [[0, 0], [1, 60]]], [/UpperArm_R/, 'z', [[0, 0], [1, -60]]]], fall: { deg: -86, lift: 0.15 } } } },
  crawler: { src: 'a87532a3', id: 'crawler', height: 0.75, ref: [0, 30], root: /Hips/, feet: [/LeftHand_/, /RightHand_/], tex: 512, rough: 0.35, lods: [4200, 1400, 420],
    paint: (r, g, b, n, u, v) => { const k = 0.62 + 0.38 * fbm(u * 26, v * 26), m = fbm(u * 70 + 9, v * 70), s = fbm(u * 9 + 3, v * 9 + 7); return [(118 + s * 60) * k, (112 + s * 20 + m * 16) * k, (104 + m * 22) * k]; },
    clips: { idle: { f: [0, 37], loop: 1, fps: 10, rate: 0.6 }, walk: { f: [0, 148], loop: 1, rate: 2, speed: 1.9 }, attack: { f: [88, 118], rate: 1.6 }, die: { f: [66, 74], n: 14, fall: { axis: 'z', deg: 98, lift: 0.3 } } } },
  ripper: { src: 'd2f9be4f', id: 'ripper', height: 2.05, ref: [0, 60], ...MIX, tex: 1024, normal: true, paint: wet(0.15, 0.86, 0.9, 0.86), rough: 0.45, lods: [5000, 1500, 450], donor: { src: '319bd7aa', bones: /UpLeg|LeftLeg|RightLeg|Foot|ToeBase/ },
    clips: { idle: { f: [0, 120], loop: 1, fps: 12 }, walk: { f: [60, 95], legs: [0, 34], loop: 1, move: 1, rate: 1.1 }, attack: { f: [60, 78], over: [[/Spine1/, 'x', [[0, 0], [0.4, -18], [0.62, 32], [1, 0]]], [/LeftArm_/, 'x', [[0, 0], [0.4, -75], [0.62, 45], [1, 0]]], [/RightArm_/, 'x', [[0, 0], [0.48, -85], [0.7, 45], [1, 0]]]] }, die: { f: [60, 62], n: 18, over: [[/LeftArm_/, 'x', [[0, 0], [1, 70]]], [/RightArm_/, 'x', [[0, 0], [1, 55]]], [/Spine_/, 'x', [[0, 0], [1, -15]]]], fall: { deg: -88, lift: 0.22 } } } },
  bloater: { src: 'cea04aa0', id: 'bloater', height: 2.3, ref: [0, 0], ...MIX, tex: 1024, normal: true, rough: 0.25, lods: [5200, 1600, 450], donor: { src: '319bd7aa', bones: /UpLeg|LeftLeg|RightLeg|Foot|ToeBase/ },
    paint: (r, g, b) => { const l = (0.3 * r + 0.5 * g + 0.2 * b) / 255, d = 1 - l, red = Math.max(0, r - g) / 255; return [34 + 104 * l + red * 200, 38 + 96 * l - red * 50, 30 + 66 * l + d * 26]; },
    clips: { idle: { f: [0, 58], loop: 1, fps: 12 }, walk: { f: [0, 34], legs: [0, 34], loop: 1, move: 1, rate: 0.8 }, die: { f: [0, 2], n: 10, over: [[/Spine_/, 'x', [[0, 0], [1, -25]]]] } } },
  brute: { src: '4cb82518', id: 'brute', height: 3.6, ref: [0, 5], ...DJ, tex: 1024, normal: true, paint: wet(0.5, 0.62, 0.72, 0.7), rough: 0.4, lods: [5800, 1900, 520],
    clips: { idle: { f: [1, 59], loop: 1, fps: 12 }, walk: { f: [60, 90], loop: 1, move: 1 }, run: { f: [184, 214], loop: 1, move: 1 }, attack: { f: [364, 398] }, attack2: { f: [331, 357] }, roar: { f: [255, 299] }, die: { f: [437, 463] } } },
  goonch: { src: '319bd7aa', id: 'goonch', height: 2.9, ref: [0, 0], ...MIX, tex: 1024, rough: 0.25, lods: [8500, 2400, 600], paint: wet(0.2, 0.75, 0.8, 0.82),
    clips: { idle: { f: [118, 135], loop: 1, fps: 10, rate: 0.5, over: [] }, walk: { f: [0, 34], loop: 1, move: 1 }, attack: { f: [0, 24], n: 22, hold: 1, over: [[/Spine1/, 'x', [[0, 0], [0.4, -22], [0.62, 34], [1, 0]]], [/LeftArm_/, 'x', [[0, 0], [0.4, -120], [0.62, 10], [1, 0]]], [/RightArm_/, 'x', [[0, 0], [0.45, -130], [0.68, 10], [1, 0]]]] }, die: { f: [0, 2], n: 24, hold: 1, over: [[/Spine_/, 'x', [[0, 0], [0.5, 25], [1, 10]]]], fall: { deg: 84, lift: 0.55 } } } },
  mantis: { src: '01323e4b', id: 'mantis', height: 1.7, ref: [0, 30], center: 'box', root: /Pelvis/, feet: [/toebasel/, /toebaser/], tex: 1024, normal: true, paint: wet(0.3, 0.7, 0.85, 0.8), rough: 0.4, lods: [6000, 1900, 500],
    clips: { idle: { f: [16, 44], loop: 1, fps: 12, rate: 0.6 }, walk: { f: [16, 44], loop: 1, rate: 1.6, speed: 3.2 }, fly: { f: [12, 14], n: 8, fps: 30, loop: 1, hold: 1, over: flap }, attack: { f: [20, 40], over: [[/Bicepl/, 'x', [[0, 0], [0.35, -70], [0.6, 30], [1, 0]]], [/Bicepr/, 'x', [[0, 0], [0.42, -70], [0.66, 30], [1, 0]]], [/Torso/, 'x', [[0, 0], [0.35, -20], [0.6, 20], [1, 0]]]] }, die: { f: [20, 22], n: 16, hold: 1, fall: { axis: 'z', deg: 165, lift: 0.8 } } } },
  worm: { src: 'c1df6ca0', id: 'worm', height: 3.4, ref: [0, 0], center: 'box', root: /CATRigHub001_0/, tex: 1024, normal: true, rough: 0.3, lods: [12000, 4000, 1200], clips: { idle: { f: [0, 299], loop: 1, fps: 15 } } },
  leviathan: { src: '98903043', id: 'leviathan', height: 13, ref: [0, 180], center: 'box', root: /Bip001_Pelvis/, tex: 1024, normal: true, rough: 0.3, lods: [22000, 7000, 2000],
    clips: { idle: { f: [180, 270], loop: 1, fps: 15 }, walk: { f: [0, 90], loop: 1, fps: 15, speed: 4 }, attack: { f: [360, 419], fps: 15 }, roar: { f: [420, 479], fps: 15 }, die: { f: [180, 182], n: 32, hold: 1, fps: 15, fall: { axis: 'z', deg: 82, lift: 2.4 } } } },

  // Weapons: barrel along +z, up +y, origin at the pistol grip.
  gewehr: { kind: 'prop', src: '9d802e02', id: 'gewehr', rot: [0, -H, 0], size: [2, 1.12], grip: [0.10, -0.28], tex: 256, lods: [3000, 700, 150] },
  mp40: { kind: 'prop', src: '2b0a107a', id: 'mp40', rot: [H, 0, Math.PI], size: [2, 0.84], grip: [0.14, -0.15], tex: 256, lods: [3000, 700, 150] },
  mg42: { kind: 'prop', src: 'c63321cd', id: 'mg42', rot: [0, H, 0], only: /body/, size: [2, 1.22], grip: [0.055, -0.27], tex: 512, lods: [3000, 700, 150] },
  mortar: { kind: 'prop', src: '20ff1ac9', id: 'mortar', rot: [0, -H, 0], size: [1, 1.15], tex: 512, lods: [3500, 900] },
  pak40: { kind: 'prop', src: 'cb0bc925', id: 'pak40', skip: /material_0/, cut: (c) => c.x > 0.5, matOf: (o) => ({ rough: 0.6, metal: 0.3, part: /Object_52$/.test(o) ? 2 : 0 }), pivots: [[0, 1.2, 0], [0, 1.3, 0]], size: [2, 6.1], tex: 1024, lods: [9000, 2200] },
  flak88: { kind: 'prop', src: '95b13355', id: 'flak88', rot: [0, -H, 0], matOf: (o, m) => ({ rough: 0.6, metal: 0.25, part: m === 'Mat_haut' ? 2 : m === 'mat_sous_haut' ? 1 : 0 }), pivots: [[0, 1, -0.63], [0, 1.95, -0.75]], size: [2, 7.8], tex: 1024, lods: [14000, 3500] },
  panzer: { kind: 'prop', src: '14c74d14', id: 'panzer', square: true, size: [1, 2.68], part: (p, k) => k || (p.y > 1.8 ? 1 : 0), matOf: (o, m) => ({ rough: 0.8, metal: 0.1, part: (/5934|5935/.test(m) ? 1 : /5932/.test(m) ? 2 : 0) }), pivots: [[0, 1.8, -0.55], [0, 2.14, 1.1]], tex: 1024, lods: [12000, 3000] },
  opel: { kind: 'prop', src: '19d30236', id: 'opel', paint: (r, g, b) => { const l = 0.3 * r + 0.59 * g + 0.11 * b, k = Math.abs(r - b) < 14 ? 1 : 0; return k ? [l * 0.62, l * 0.6, l * 0.46] : [r * 0.8, g * 0.8, b * 0.8]; }, rot: [0, Math.PI, 0], size: [2, 6.0], tex: 1024, lods: [5000, 1500] },
  halftrack: { kind: 'prop', src: 'f1ef76c3', id: 'halftrack', rot: [0, Math.PI, 0], size: [2, 5.8], tex: 1024, lods: [9000, 2500] },
  stuka: { kind: 'prop', src: 'a03d335e', id: 'stuka', skip: /Cylinder08-FACES/, prepare: (r) => r.traverse((o) => { if (o.isMesh && /Ellipse(05|15)-FACES/.test(o.material.name)) { o.material.map = null; o.material.color.set(0x42583f); } }), paint: (r, g, b) => [r * 0.62, g * 0.66, b * 0.62], rot: [0, 0.8, 0], square: true, size: [0, 13.8], tex: 1024, lods: [12000, 3000] },
  ju52: { kind: 'prop', src: '1d30f9ae', id: 'ju52', skip: /VINT/, paint: (r, g, b) => { const l = (0.3 * r + 0.55 * g + 0.15 * b) / 255, y = Math.max(0, Math.min(r, g) - b) / 255, k = l < 0.5 ? [58 + 70 * l, 72 + 70 * l, 54 + 60 * l] : [120 * l, 132 * l, 134 * l]; return [k[0] + y * 60, k[1] + y * 40, k[2] - y * 30]; }, rot: [0, 1.1, 0], square: true, size: [0, 29.2], tex: 1024, lods: [12000, 3000] },
  ringstand: { kind: 'prop', src: 'cf7707a1', id: 'ringstand', rot: [0, H, 0], size: [2, 4.5], tex: 1024, normal: true, lods: [3000] },
  tobruk: { kind: 'prop', src: '4f8f8a90', id: 'tobruk', rot: [0, H, 0], size: [2, 3.5], tex: 512, normal: true, lods: [1000] },
  teeth: { kind: 'prop', src: 'f7a6c987', id: 'teeth', size: [1, 1.1], tex: 512, normal: true, lods: [600] },
  bunker: { kind: 'prop', src: '65a0b828', id: 'bunker', size: [1, 3.6], tex: 1024, normal: true, lods: [1500] },
  bags: { kind: 'prop', src: '6ab8f2c7', id: 'bags', rot: [0, -H, 0], size: [1, 1.12], tex: 512, lods: [2200, 500] },
  house: { kind: 'prop', src: 'f325d9f0', id: 'house', size: [1, 7.5], tex: 1024, normal: true, lods: [5000, 1400] },
  church: { kind: 'prop', src: 'b5eaf6f2', id: 'church', paint: (r, g, b, n) => { const l = 0.3 * r + 0.59 * g + 0.11 * b; return n === 'telha' ? [l * 0.75, l * 0.8, l * 0.88] : [l * 0.76, l * 0.74, l * 0.68]; }, size: [1, 34], tex: 1024, lods: [12000, 3000] },
  barn: { kind: 'prop', src: 'd5825447', id: 'barn', paint: (r, g, b) => { const l = 0.3 * r + 0.59 * g + 0.11 * b; return [l * 0.9 + 14, l * 0.86 + 12, l * 0.74 + 8]; }, size: [1, 7], tex: 1024, normal: true, lods: [1000] },
  searchlight: { kind: 'prop', src: 'bc623305', id: 'searchlight', rot: [0, -H, 0], part: (p) => (p.y > 1.15 && p.z < 0.75 ? 2 : p.y > 0.8 ? 1 : 0), pivots: [[0, 0, -0.75], [0, 1.95, -0.75]], size: [1, 3.0], tex: 512, lods: [9000, 2000] },
  lamp: { kind: 'prop', src: '6881aa1e', id: 'lamp', size: [1, 5.4], tex: 256, lods: [2600, 500] },
  hedgehog: { kind: 'prop', src: '483a5b96', id: 'hedgehog', size: [1, 1.5], tex: 512, lods: [2000, 300], paint: (r, g, b) => { const l = 0.3 * r + 0.59 * g + 0.11 * b; return [l * 0.52 + 22, l * 0.42 + 12, l * 0.34 + 8]; } },
  oak: { kind: 'prop', src: 'd841c3bc', id: 'oak', size: [1, 10], tex: 1024, alpha: true, lods: [14000, 5000] },
  grass: { kind: 'prop', src: '6952780b', id: 'grass', size: [0, 4], tex: 1024, alpha: true, lods: [1910] },
  crate: { kind: 'prop', src: '6a834e91', id: 'crate', size: [0, 1.05], tex: 512, lods: [900] },
  tower: { kind: 'prop', src: '042f327a', id: 'tower', size: [1, 11], tex: 1024, normal: true, lods: [6000, 1800] },
};
