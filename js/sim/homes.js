// The houses of the village and the command post are hollow and furnished: this is where every wall, door and piece stands.
// The rules stop the player at all of it, the picture (view/home.js) draws exactly the same list, and tools/bake/rooms.py
// works out from it how the lamps of every room fall on walls and furniture.
// Measures in metres in the frame of the house: x to the right, z to the front, turned by `yaw` like every other work.
import { SIZE } from './pieces.js';
import { ROOM, into } from './room.js';

/** The houses of the village: what each looks like inside, where it stands and how it is turned. Every door faces the nearest road. */
export const VILLAGE = [['home1', -181, -38, 5.93], ['barn1', -106, -52, 1.48], ['home2', -150, -76, 2.79], ['home3', -98, -104, 3.4], ['barn2', -197, -118, 1.83], ['home4', -104, 36, 1.92], ['home5', -158, 84, 0.35], ['barn3', -96, 112, 0.09], ['home6', -205, 100, 0.96]];

const P = 0.15; // half the thickness of a wall between two rooms
/** x, z: half the room inside; outX, outZ: to the outer face; high: floor to ceiling; door: in the back wall; cross: walls inside, [along, where, from, to, door]. */
export const HALL = {
  cottage: { x: 6.15, z: 2.75, outX: 6.6, outZ: 3.2, floor: 0.15, high: 2.75, door: { x: 0, w: 0.45, head: 2.1 }, win: { w: 0.5, sill: 0.9, head: 2.1 }, windows: { front: [-4.1, 0, 4.1], back: [-4.1, 4.1] }, cross: [['z', -2, -2.75, 2.75, -1.5], ['z', 2, -2.75, 2.75, -1.5]] },
  barn: { x: 6.95, z: 3.45, outX: 7.4, outZ: 3.9, floor: 0.15, high: 2.75, door: { x: 0, w: 0.45, head: 2.1 }, win: { w: 0.5, sill: 0.9, head: 2.1 }, windows: { front: [-4.6, 4.3], back: [-4.6] }, cross: [['z', 1.6, -3.45, 3.45, -1.55]] },
  // the command post: thick concrete all round, and a passage through the porch to the yard
  hq: { x: 7.4, z: 3.9, back: -5.4, floor: 0.1, high: 2.85, door: { x: 5.6, w: 0.75, head: 2.2, at: 8.1 }, windows: {}, hall: [4.85, 6.35, 3.9, 8.95], shell: [[-9, -7.4, -6.95, 5.45], [7.4, 9, -6.95, 5.45], [-7.4, 7.4, -6.95, -5.4], [-7.4, 4.85, 3.9, 5.45], [6.35, 7.4, 3.9, 5.45], [-7.2, 3.4, 5.45, 7.15], [3.7, 4.85, 5.45, 8.95], [6.35, 7.5, 5.45, 8.95]],
    cross: [['z', -2.6, -5.4, 3.9, 1.5], ['x', -1, -7.4, -2.6, -4.2], ['x', -2.15, -2.6, 7.4, 0.6, 4.6], ['z', 2.5, -5.4, -2.15]] },
};
/** The rooms of a house, each with the lamp that lights it: [x0, x1, z0, z1]. */
const ROOMS = { cottage: [[-6.15, -2, -2.75, 2.75], [-2, 2, -2.75, 2.75], [2, 6.15, -2.75, 2.75]], barn: [[-6.95, 1.6, -3.45, 3.45], [1.6, 6.95, -3.45, 3.45]], hq: [[-2.6, 7.4, -2.15, 9], [-7.4, -2.6, -1, 3.9], [-7.4, -2.6, -5.4, -1], [-2.6, 2.5, -5.4, -2.15], [2.5, 7.4, -5.4, -2.15]], villa: [[-3.75, 3.75, -3.05, 3.05]] };

// --- furnishing ------------------------------------------------------------------------------------------------------
// A piece is [name, x, z, turn in degrees (0 looks to the front), height above the floor, more]. Pieces that lean on a wall have their back at z = 0.
const on = { table: 0.76, map: 0.764, side: 0.66, board: 0.88, night: 0.62, chest: 0.85, crate: 0.418, box: 0.3, small: 0.22, stool: 0.375, trunk: 0.36 };
/** The inner doors stand open, flat against the wall of the outer room. */
const doors = (c) => [[`door_interior_${c}`, -2, -1.5, -90, 0, { leaf: -172 }], [`door_interior_${c}`, 2, -1.5, 90, 0, { leaf: -172 }]];
/** A kitchen at the gable on side s (-1 left, 1 right). d counts from the gable inwards. */
const gable = (s, L) => L.map(([p, d, z, r = 0, y = 0, o]) => [p, +(s * (6.15 - d)).toFixed(3), z, r * s, y, o]);
const kitchen = (s, c, more = []) => gable(s, [['range_cast_iron', 0, -0.6, -90], ['coal_scuttle', 0.3, 0.25, 20], ['log_basket', 0.28, 0.95, 90], ['sink_stone_pump', 2.05, -2.75], ['bucket_wood', 2.78, -2.5], ['crock_large', 1.3, -2.52], [`dresser_${c}`, 4, 0.5, 90], ['shelf_crocks', 0.75, -2.75, 0, 1.45],
  ['table_kitchen', 1.95, 1.0], ['oil_lamp', 2.15, 1.05, 0, on.table, { lit: 1 }], ['chair_kitchen', 1.5, 0.36, 4], ['chair_kitchen', 2.35, 0.36, -9], ['bench_kitchen', 1.95, 1.68], ['wash_tub', 0.45, 2.3], ['crate', 3.62, 2.42, 90], ['sack', 3.0, 2.44, 30], ...more]);
const bedroom = (s, more = []) => gable(s, [['bed_iron', 1.06, 0.95, -90], ['nightstand', 0, 0.02, -90], ['oil_lamp', 0.2, 0.02, 0, on.night, { lit: 1 }], ['wardrobe', 0.62, -2.75], ['washstand', 4, 0.6, 90], ['wall_mirror', 4, 0.6, 90, 1.35], ['chest_drawers', 2.05, 2.75, 180], ['candle', 1.75, 2.5, 0, on.chest], ['rug', 2.55, -0.55], ['chair_kitchen', 3.45, 2.25, 150], ['picture_frame', 0, 0.95, -90, 1.5], ...more]);
/** Two beds for soldiers who were sent to sleep in somebody's house. */
const camp = (s) => gable(s, [['bed_iron', 1.06, 2.14, -90], ['bed_iron', 1.06, 0.34, -90], ['nightstand', 0, 1.24, -90], ['lantern', 0.2, 1.24, 0, on.night, { lit: 1 }], ['field_chest', 2.5, 0.34, 90], ['field_chest', 2.5, 2.14, 90], ['helmet', 2.5, 2.14, 40, on.trunk], ['wardrobe', 0.62, -2.75], ['washstand', 4, 1.3, 90], ['wall_mirror', 4, 1.3, 90, 1.35], ['folding_chair', 3.5, 0.25, 110], ['ammo_crate_small', 2.0, -2.5, 8], ['jerrycan', 2.7, -2.55, 5], ['coat_rail', 4, 2.3, 90, 1.65]]);
const parlour = (s = 1) => [['rug', 0, 0.85], ['sideboard', -1.85 * s, -0.2, 90 * s], ['radio_set', -1.6 * s, -0.2, 90 * s, on.board], ['picture_frame', -1.85 * s, 0.95, 90 * s, 1.45], ['armchair', -1.2 * s, 1.75, 128 * s], ['armchair', 1.2 * s, 1.75, -132 * s], ['side_table', 0, 2.3, 4], ['oil_lamp', 0, 2.3, 0, on.side, { lit: 1 }], ['wall_clock', 1.85 * s, 0.1, -90 * s, 1.3], ['chair_kitchen', 1.58 * s, -0.35, -90 * s], ['coat_rail', 1.2, -2.75, 0, 1.65], ['picture_frame', 1.85 * s, 1.1, -90 * s, 1.5]];
/** A field post in somebody's parlour. */
const post = () => [['map_table', -0.1, 0.5], ['lantern', 0.15, 0.72, 0, on.map, { lit: 1 }], ['field_telephone', 0.55, 0.4, 200, on.map], ['typewriter', -0.68, 0.55, 180, on.map], ['folding_chair', -0.62, -0.25, 6], ['folding_chair', 0.45, 1.25, 176], ['sandbag_wall', 0, 2.54, 180], ['sandbag_wall', 0.02, 2.53, 0, 0.5], ['crate', -1.5, 1.45, 90], ['field_radio', -1.5, 1.45, 90, on.crate], ['ammo_crate_long', 1.6, 1.75, 90], ['ammo_crate_long', 1.61, 1.72, 93, on.box], ['ammo_crate_small', 1.58, 0.75, 84], ['helmet', 1.58, 0.75, 30, on.small], ['jerrycan', 1.66, -0.2, 2], ['jerrycan', 1.65, -0.42, -3], ['coat_rail', 1.2, -2.75, 0, 1.65], ['map', -1.85, 0.1, 90, 1.05, { w: 1.5, h: 1.15 }]];
/** What a shell leaves of a kitchen, a parlour and a bedroom. */
const ruined = (s) => [...gable(s, [['range_cast_iron', 0, -0.6, -90], ['coal_scuttle', 0.95, -0.2, 20], ['sink_stone_pump', 2.05, -2.75], ['dresser_green', 4, 0.5, 90], ['table_kitchen_broken', 2.1, 0.75, 22], ['chair_kitchen_broken', 2.95, 2.3, 5], ['chair_kitchen', 1.2, 2.2, 200], ['bricks_loose', 1.3, 1.6, 50], ['rubble_pile_c', 0.75, 1.35, 30], ['bucket_wood', 2.8, -2.45], ['candle', 1.75, 2.45, 0, on.crate, { lit: 1 }], ['crate', 1.75, 2.45, 8], ['crock_large', 3.75, 2.5]]),
  ['armchair', 1.3, 1.35, -140], ['side_table', -1.45, 1.55, 20], ['candle', -1.45, 1.55, 0, on.side, { lit: 1 }], ['planks_splintered', 0.2, 1.5, 24], ['bricks_loose', 0.1, 0.1, 100], ['coat_rail', 1.2, -2.75, 0, 1.65], ['helmet', -1.3, -0.4, 60], ['stretcher', -0.25, 2.42, 1], ['picture_frame', 1.85, 0.3, -90, 1.42],
  ...gable(-s, [['bed_iron', 1.06, 0.95, -90], ['wardrobe', 0.62, -2.75], ['rubble_pile_c', 3.3, 1.9, 200], ['chest_drawers', 2.05, 2.75, 180], ['candle', 1.8, 2.5, 0, on.chest, { lit: 1 }], ['bricks_loose', 2.7, 0.35, 140], ['washstand', 4, 0.35, 90], ['stool', 2.4, -1.4, 10]])];
/** Where the wounded lay until somebody came for them. */
const ward = () => [['stretcher', -1.45, 0.35, 90], ['stretcher', 1.35, 0.9, 90], ['side_table', 0, 2.35, 4], ['oil_lamp', 0.05, 2.35, 0, on.side, { lit: 1 }], ['chair_kitchen', -0.45, 0.35, -90], ['bucket_wood', 0.75, 2.45], ['wash_tub', -1.4, 2.25], ['field_chest', 1.35, 2.35, 180], ['helmet', 1.35, 2.35, 60, on.trunk], ['coat_rail', 1.2, -2.75, 0, 1.65], ['wall_mirror', -1.85, 0.3, 90, 1.4], ['wall_clock', 1.85, 0.6, -90, 1.3]];

const cellar = [['wine_rack', 6.95, -0.9, -90], ['wine_rack', 6.95, 0.15, -90], ['wine_rack', 6.95, 1.2, -90], ['shelving_cellar', 4.3, -3.45], ['shelving_cellar', 5.6, -3.45], ['barrel', 2.12, 3.08, 20], ['barrel', 2.75, 3.1, 70], ['barrel', 3.38, 3.08, 130], ['barrel', 2.42, 2.52, 10], ['hatch_cellar', 4.3, -0.3], ['crate', 5.3, 3.0, 4], ['crate', 5.32, 3.0, -6, on.crate], ['lantern', 5.3, 3.02, 0, on.crate * 2, { lit: 1 }], ['sack', 6.5, 2.35, -60], ['sack', 6.55, 2.9, -120], ['crock_large', 2.1, 0.65], ['crock_large', 2.12, 1.05], ['door_cellar_oak', 1.6, -1.55, 90, 0, { leaf: -172 }]];
const timber = [['post_timber', -2.9, -1.3], ['post_timber', -2.9, 1.3], ['lantern', -2.66, 1.3, 90, 1.5, { lit: 1 }]]; // a lantern on a nail
const barns = [
  [...timber, ...cellar, ['table_kitchen', -4.6, 2.85], ['lantern', -4.35, 2.95, 0, on.table, { lit: 1 }], ['stool', -4.4, 2.15], ['bucket_wood', -5.15, 2.9, 0, on.table], ['barrel', -6.5, 1.5], ['barrel', -6.5, 0.88, 40], ['barrel', -5.93, 1.2, 80], ['sack', -6.45, -0.2, 90], ['sack', -6.5, -0.7, 70], ['sack', -5.95, -0.45, 110], ['crate', -6.5, -2.9, 2], ['crate', -5.85, -2.95, -5], ['crate', -6.2, -2.92, 6, on.crate], ['wash_tub', -3.4, -3.0], ['log_basket', -2.2, -3.1], ['bench_kitchen', -1.1, 3.15], ['shelving_cellar', 1.45, 0.3, -90], ['shelving_cellar', 1.45, 1.6, -90], ['crock_large', -0.1, 3.1], ['coal_scuttle', 1.1, 3.0]],
  // requisitioned: ammunition on one side, what the farm had left on the other
  [...timber, ...cellar, ['ammo_crate_long', -6.35, -2.95, 1], ['ammo_crate_long', -6.35, -2.95, -2, on.box], ['ammo_crate_long', -6.34, -2.94, 3, on.box * 2], ['ammo_crate_long', -5.3, -3.0, -2], ['ammo_crate_long', -5.31, -2.99, 2, on.box], ['ammo_crate_small', -6.55, -2.25, 92], ['ammo_crate_small', -6.55, -2.24, 86, on.small], ['ammo_crate_small', -6.5, -1.6, 94], ['helmet', -6.5, -1.6, 10, on.small], ['sandbag_wall', -4.6, 3.18, 180], ['sandbag_wall', -4.58, 3.17, 0, 0.5], ['jerrycan', -3.15, 3.25, 2], ['jerrycan', -2.75, 3.26, -3], ['jerrycan', -2.35, 3.25, 1], ['jerrycan', -1.95, 3.25, 4], ['map_table', -5.2, 0.9], ['lantern', -5.0, 1.0, 0, on.map, { lit: 1 }], ['field_telephone', -5.75, 0.95, 190, on.map], ['folding_chair', -5.2, 0.2], ['folding_chair', -4.9, 1.65, 180], ['field_chest', -1.1, -3.1], ['shelving_cellar', 1.45, 0.3, -90], ['crate', 1.1, 1.7, 90], ['crate', 1.1, 2.4, 86], ['crate', 1.1, 2.05, 92, on.crate], ['stretcher', -0.55, 3.1]],
  // a farm that was left in a hurry
  [...timber, ...cellar, ['table_kitchen_broken', -4.9, 2.3, 15], ['chair_kitchen_broken', -4.0, 1.2, 60], ['bench_kitchen', -1.4, 3.15, -3], ['barrel', -6.5, -2.95], ['barrel', -5.87, -2.98, 60], ['barrel', -6.2, -2.4, 20], ['crate', -4.2, -2.95, 3], ['lantern', -4.2, -2.95, 0, on.crate, { lit: 1 }], ['sack', -6.5, 0.4, 80], ['sack', -6.45, 0.95, 100], ['log_basket', -6.4, -1.0, 90], ['bucket_wood', -1.9, -2.9], ['wash_tub', -2.9, 2.9], ['shelving_cellar', 1.45, 0.3, -90], ['shelving_cellar', 1.45, 1.6, -90], ['coal_scuttle', 1.05, 2.9], ['bricks_loose', -5.4, 0.2, 30]],
];

const command = [
  // the operations room
  ['map_table', 1, 0.75], ['map_table', 1, 1.65, 180], ['pendant_bulb', 1, 1.2, 0, 2.85, { lit: 1 }], ['field_telephone', 1.62, 0.52, 10, on.map], ['helmet', 0.32, 1.9, 200, on.map], ['lantern', 1.7, 1.85, 0, on.map], ['folding_chair', 0.45, 0.02, 4], ['folding_chair', 1.6, 0.0, -8], ['folding_chair', -0.3, 1.25, 94], ['folding_chair', 2.32, 1.3, -88], ['folding_chair', 0.9, 2.42, 178],
  ['table_kitchen', -1.35, 3.42, 180], ['typewriter', -1.45, 3.35, 180, on.table], ['field_telephone', -0.8, 3.5, 190, on.table], ['oil_lamp', -2.0, 3.6, 0, on.table, { lit: 1 }], ['folding_chair', -1.45, 2.68, 2], ['table_kitchen', 3.5, 3.42, 180], ['typewriter', 3.75, 3.35, 180, on.table], ['field_telephone', 3.05, 3.5, 170, on.table], ['oil_lamp', 4.15, 3.6, 0, on.table, { lit: 1 }], ['folding_chair', 3.7, 2.66, -3],
  ['range_cast_iron', 7.4, 0.9, -90], ['coal_scuttle', 7.1, 1.72, 30], ['bench_kitchen', 7.22, 2.9, 90], ['coat_rail', 7.4, 2.9, -90, 1.65], ['sideboard', 7.4, -0.75, -90], ['radio_set', 7.14, -0.95, -90, on.board], ['candle', 7.12, -0.35, 0, on.board], ['wall_clock', 2.5, -2, 0, 1.45], ['map', -1.1, -2, 0, 0.95, { w: 1.9, h: 1.45 }], ['map', -2.45, -0.55, 90, 1.0, { w: 1.6, h: 1.3 }], ['field_chest', -2.15, -0.55, 90], ['bucket_wood', 7.15, -1.75], ['ammo_crate_small', 3.55, -1.75, 2],
  ['door_interior_green', -2.6, 1.5, -90, 0, { leaf: -172 }], ['door_interior_green', -4.2, -1, 180, 0, { leaf: -172 }], ['door_interior_green', 0.6, -2.15, 180, 0, { leaf: -172 }], ['door_interior_green', 4.6, -2.15, 180, 0, { leaf: -172 }],
  // the commander's office
  ['rug', -5.5, 1.5, 90], ['table_kitchen', -5.7, 1.5, 90], ['chair_kitchen', -6.5, 1.5, 88], ['oil_lamp', -5.6, 0.95, 0, on.table, { lit: 1 }], ['field_telephone', -5.55, 2.05, 100, on.table], ['typewriter', -5.85, 1.5, -90, on.table], ['chair_kitchen', -4.72, 1.1, -84], ['chair_kitchen', -4.72, 1.95, -96], ['sideboard', -7.4, 0.05, 90], ['radio_set', -7.14, 0.05, 90, on.board], ['dresser_green', -5.95, -0.85], ['wall_clock', -3.2, -0.85, 0, 1.4], ['armchair', -6.85, 3.3, 130], ['side_table', -6.0, 3.5, 3], ['candle', -6.0, 3.5, 0, on.side], ['armchair', -5.15, 3.35, 190], ['coat_rail', -2.75, 2.75, -90, 1.65], ['picture_frame', -7.4, 1.5, 90, 1.5], ['map', -4.0, 3.9, 180, 1.0, { w: 1.5, h: 1.2 }], ['field_chest', -3.1, 3.5, -90],
  // where he sleeps, and his adjutant
  ['bed_iron', -6.34, -4.72, 90], ['bed_iron', -6.34, -2.0, 90], ['nightstand', -7.4, -3.35, 90], ['lantern', -7.2, -3.35, 0, on.night, { lit: 1 }], ['field_chest', -4.95, -4.72, 90], ['wardrobe', -3.6, -5.4], ['washstand', -2.75, -3.5, -90], ['wall_mirror', -2.75, -3.5, -90, 1.35], ['stool', -3.35, -2.85], ['rug', -4.7, -3.3, 90], ['picture_frame', -7.4, -2.0, 90, 1.45],
  // the wireless
  ['table_kitchen', -1.3, -4.98], ['table_kitchen', 0.75, -4.98], ['field_radio', -1.8, -5.05, 0, on.table], ['field_radio', -1.2, -5.05, 3, on.table], ['field_telephone', -0.72, -4.9, 10, on.table], ['typewriter', 0.35, -4.9, 2, on.table], ['radio_set', 1.1, -5.05, -6, on.table], ['oil_lamp', -0.3, -5.15, 0, on.table, { lit: 1 }], ['folding_chair', -1.45, -4.22, 176], ['folding_chair', 0.4, -4.22, 184], ['map', -2.45, -3.75, 90, 1.0, { w: 1.4, h: 1.15 }], ['crate', 2.05, -4.6, 90], ['crate', 2.05, -4.6, 84, on.crate], ['ammo_crate_small', 2.08, -3.9, 88], ['jerrycan', 2.12, -3.45, 2], ['jerrycan', 2.13, -3.22, -3], ['coat_rail', -1.3, -2.3, 180, 1.65],
  // stores
  ['ammo_crate_long', 6.95, -3.0, 90], ['ammo_crate_long', 6.95, -3.0, 87, on.box], ['ammo_crate_long', 6.96, -3.01, 92, on.box * 2], ['ammo_crate_long', 6.95, -4.0, 91], ['ammo_crate_long', 6.95, -4.0, 88, on.box], ['helmet', 6.95, -4.0, 70, on.box * 2], ['crate', 6.95, -5.0, 90], ['crate', 6.94, -5.0, 86, on.crate], ['lantern', 6.95, -5.0, 0, on.crate * 2, { lit: 1 }], ['ammo_crate_small', 6.2, -5.15, 2], ['ammo_crate_small', 6.2, -5.15, -4, on.small], ['ammo_crate_small', 5.6, -5.15, 1], ['field_chest', 4.75, -5.1], ['field_chest', 4.75, -5.1, 3, on.trunk], ['barrel', 3.05, -5.05], ['barrel', 3.05, -4.4, 50], ['barrel', 3.66, -5.05, 90], ['jerrycan', 2.87, -3.75, 1], ['jerrycan', 2.88, -3.53, -2], ['jerrycan', 2.87, -3.3, 3], ['jerrycan', 2.88, -3.07, -1], ['sack', 6.35, -3.0, -90],
];

// The three tall houses: men climb through them to the windows, so everything keeps clear of their ways. One list for each floor.
const up = (list, f) => list.map(([p, x, z, r = 0, y = 0, o]) => [p, x, z, r, y, { ...o, f }]);
const house = (...F) => F.flatMap((l, f) => up(l, f));
const hearth = [['fireplace', -3.75, -0.25, 90]];
const villas = [
  house([...hearth, ['table_kitchen', 0.42, 1.62], ['oil_lamp', 0.62, 1.66, 0, on.table, { lit: 1 }], ['chair_kitchen', 0.1, 2.3, 176], ['chair_kitchen', 0.9, 2.32, 190], ['dresser_green', 3.75, -1.5, -90], ['crock_large', 3.5, -2.5], ['bucket_wood', 3.52, -0.5], ['wardrobe', -3.16, 3.05, 180], ['log_basket', -3.4, 1.85, 90], ['side_table', 3.3, 2.65, 5], ['radio_set', 3.3, 2.65, 200, on.side], ['coat_rail', 2.95, -3.05, 0, 1.65], ['wall_clock', 0, 3.05, 180, 1.35]],
    [['bed_iron', 3.1, -1.98], ['nightstand', 3.75, -0.55, -90], ['oil_lamp', 3.55, -0.55, 0, on.night, { lit: 1 }], ['chest_drawers', -3.75, -0.3, 90], ['picture_frame', -3.75, -0.3, 90, 1.45], ['sideboard', 0, 3.05, 180], ['candle', 0.35, 2.85, 0, on.board], ['armchair', 0.35, 1.55, 200], ['wardrobe', -3.16, 3.05, 180], ['washstand', 3.3, 3.05, 180], ['wall_mirror', 3.3, 3.05, 180, 1.35]],
    [['field_chest', -0.15, 2.72, 184], ['lantern', -0.35, 2.7, 0, on.trunk, { lit: 1 }], ['crate', -3.35, 2.75, 5], ['crate', -3.33, 2.75, -7, on.crate], ['chair_kitchen_broken', -2.2, -0.2, 40], ['sack', -3.4, -0.5, 90], ['crock_large', -3.5, 0.02], ['stool', 0.1, 1.3, 10]]),
  house([...hearth, ['map_table', 0.42, 1.55], ['lantern', 0.7, 1.7, 0, on.map, { lit: 1 }], ['field_telephone', 1.05, 1.45, 190, on.map], ['typewriter', -0.1, 1.6, 4, on.map], ['folding_chair', 0.4, 2.35, 180], ['field_radio', 3.4, -1.0, -90, on.crate], ['crate', 3.4, -1.0, 90], ['ammo_crate_long', 3.5, -1.85, 90], ['ammo_crate_long', 3.5, -1.85, 86, on.box], ['ammo_crate_small', 3.45, -2.65, 90], ['helmet', 3.45, -2.65, 20, on.small], ['jerrycan', -3.2, 2.85, 2], ['jerrycan', -2.8, 2.86, -4], ['crate', 3.3, 2.75, 4], ['map', -3.75, 1.9, 90, 1.0, { w: 1.1, h: 0.9 }], ['coat_rail', 2.95, -3.05, 0, 1.65]],
    [['bed_iron', 3.1, -1.98], ['field_chest', 3.3, 2.7, 180], ['nightstand', 3.75, -0.55, -90], ['lantern', 3.55, -0.55, 0, on.night, { lit: 1 }], ['ammo_crate_long', 0, 2.82, 2], ['ammo_crate_small', 0.1, 2.83, -6, on.box], ['folding_chair', 0.35, 1.5, 190], ['chest_drawers', -3.75, -0.3, 90], ['wall_mirror', -3.75, -0.3, 90, 1.3], ['wardrobe', -3.16, 3.05, 180]],
    [['ammo_crate_long', -0.1, 2.8, 181], ['ammo_crate_long', -0.1, 2.8, 184, on.box], ['lantern', 0.2, 2.8, 0, on.box * 2, { lit: 1 }], ['ammo_crate_small', -3.4, 2.75, 90], ['field_chest', -3.4, -0.4, 90], ['stool', 0.2, 1.3, 10], ['sack', -3.35, 2.1, 90]]),
  house([...hearth, ['table_kitchen_broken', 0.35, 1.6, 8], ['chair_kitchen', 0.9, 2.5, 200], ['dresser_blue', 3.75, -1.5, -90], ['bucket_wood', 3.52, -0.5], ['crock_large', 3.5, -2.5], ['wash_tub', -3.25, 2.7], ['bench_kitchen', 3.45, 2.3, 90], ['candle', 3.45, 2.5, 0, 0.45, { lit: 1 }], ['bricks_loose', -2.0, -0.6, 40], ['coat_rail', 2.95, -3.05, 0, 1.65], ['picture_frame', 0, 3.05, 180, 1.45]],
    [['bed_iron', 3.1, -1.98], ['nightstand', 3.75, -0.55, -90], ['candle', 3.55, -0.55, 0, on.night, { lit: 1 }], ['stretcher', -0.1, 2.68, 3], ['armchair', 0.35, 1.5, 170], ['sideboard', -3.75, -0.25, 90], ['radio_set', -3.5, -0.25, 90, on.board], ['washstand', -3.2, 3.05, 180], ['wall_mirror', -3.2, 3.05, 180, 1.35], ['field_chest', 3.3, 2.7, 180]],
    [['crate', -0.2, 2.7, 3], ['log_basket', -3.35, 2.75], ['sack', -3.4, -0.6, 90], ['crate', -3.4, 0.05, 92], ['lantern', -3.35, 0.05, 90, on.crate, { lit: 1 }], ['stool', 0.1, 1.3]]),
];

/** What every house looks like inside. `wall`, `floor`: the sheets on the walls and floor of every room. */
export const PLAN = {
  home1: { k: 'cottage', wall: ['limewash_a', 'plaster_a', 'plaster_c'], floor: ['flags', 'planks', 'planks'], list: [...doors('green'), ...kitchen(-1, 'green'), ...parlour(), ...bedroom(1)] },
  home2: { k: 'cottage', wall: ['plaster_b', 'limewash_a', 'plaster_b'], floor: ['flags', 'flags', 'planks'], list: [...doors('blue'), ...kitchen(1, 'blue'), ...post(), ...camp(-1)] },
  home3: { k: 'cottage', wall: ['limewash_shelled', 'plaster_shelled', 'plaster_shelled'], floor: ['flags', 'planks', 'planks'], list: [...doors('green'), ...ruined(1)] },
  home4: { k: 'cottage', wall: ['plaster_c', 'plaster_b', 'limewash_a'], floor: ['flags', 'flags', 'planks'], list: [...doors('blue'), ...kitchen(-1, 'blue', [['stool', 3.0, 2.0, 15]]), ...parlour(-1), ...bedroom(1)] },
  home5: { k: 'cottage', wall: ['limewash_a', 'plaster_shelled', 'plaster_a'], floor: ['flags', 'flags', 'planks'], list: [...doors('green'), ...kitchen(1, 'green'), ...ward(), ...camp(-1)] },
  home6: { k: 'cottage', wall: ['plaster_a', 'limewash_a', 'plaster_b'], floor: ['flags', 'planks', 'planks'], list: [...doors('blue'), ...kitchen(1, 'blue'), ...parlour(), ...bedroom(-1)] },
  barn1: { k: 'barn', wall: ['stone_a', 'stone_a'], floor: ['flags', 'flags'], list: barns[0] },
  barn2: { k: 'barn', wall: ['limewash_a', 'stone_a'], floor: ['flags', 'flags'], list: barns[1] },
  barn3: { k: 'barn', wall: ['stone_shelled', 'stone_a'], floor: ['flags', 'flags'], list: barns[2] },
  villa1: { k: 'villa', wall: ['limewash_a', 'plaster_a', 'plaster_b'], floor: ['flags', 'planks', 'planks'], list: villas[0] },
  villa2: { k: 'villa', wall: ['plaster_b', 'limewash_a', 'plaster_c'], floor: ['flags', 'planks', 'planks'], list: villas[1] },
  villa3: { k: 'villa', wall: ['limewash_shelled', 'plaster_shelled', 'plaster_b'], floor: ['flags', 'planks', 'planks'], list: villas[2] },
  hq: { k: 'hq', wall: ['ceiling_plaster', 'ceiling_plaster', 'ceiling_plaster', 'stone_smooth', 'stone_smooth'], floor: ['flags', 'planks', 'planks', 'flags', 'stone_smooth'], list: command },
};
for (const p of Object.values(PLAN)) { p.rooms = ROOMS[p.k]; p.levels = ROOM[p.k]?.levels || [HALL[p.k].floor]; }

/** How high above its foot a lamp burns. */
export const FLAME = { oil_lamp: 0.27, lantern: 0.19, candle: 0.2, pendant_bulb: -0.66 };
/** The rooms of a plan, floor by floor: [x0, x1, z0, z1, floor]. */
export const roomsOf = (p) => p.levels.flatMap((_, f) => p.rooms.map((r) => [...r, f]));
/** Every burning lamp, and for every room the one that lights it (its number, or -1). Only what has `lit` counts as the light of a room. */
export function lampsOf(p) {
  const all = p.list.filter(([n]) => FLAME[n]).map(([n, x, z, , y = 0, o = {}]) => ({ n, x, y: p.levels[o.f || 0] + y + FLAME[n], z, f: o.f || 0, lit: !!o.lit })); return { all, main: roomsOf(p).map(([a, b, c, d, f]) => all.findIndex((l) => l.lit && l.f === f && l.x > a && l.x < b && l.z > c && l.z < d)) };
}

// --- what stops a man ------------------------------------------------------------------------------------------------
const TURNS = new Set(['barrel', 'crock_large', 'wash_tub', 'bucket_wood']); // round: it does not matter how they are turned
const FLAT = new Set(['rug', 'bricks_loose', 'hatch_cellar', 'map', 'planks_splintered']), ROUND = { rubble_pile_c: 0.75, table_kitchen_broken: 0.92 };
/** The pieces of a plan that stand in the way, as turned boxes from y0 to y1 above the ground the house stands on. */
function bulks(p) {
  const L = []; for (const [n, x, z, r = 0, y = 0, o = {}] of p.list) {
    const s = SIZE[n], f = p.levels[o.f || 0], t = ((TURNS.has(n) ? 0 : r) * Math.PI) / 180, c = Math.cos(t), q = Math.sin(t); if (n.startsWith('door_')) { // the leaf, folded back
      const a = t + (o.leaf * Math.PI) / 180, hx = x - 0.41 * c + 0.14 * q, hz = z + 0.41 * q + 0.14 * c; L.push({ x: hx + 0.41 * Math.cos(a), z: hz - 0.41 * Math.sin(a), yaw: a, hw: 0.42, hd: 0.035, y0: f, y1: f + 2.05, n }); continue; }
    if (FLAT.has(n) || !s) continue; const k = ROUND[n] || 1, mx = (s[0] + s[1]) / 2, mz = (s[4] + s[5]) / 2; L.push({ x: x + mx * c + mz * q, z: z - mx * q + mz * c, yaw: t, hw: ((s[1] - s[0]) / 2) * k, hd: ((s[5] - s[4]) / 2) * k, y0: f + y + s[2], y1: f + y + s[3], n, f: o.f || 0 });
  } return L;
}
/** The walls of a hall as boxes [x0, x1, z0, z1, windows], the door left open. */
function walls(k) {
  const H = HALL[k], L = []; if (!H) return L; if (H.shell) L.push(...H.shell.map((b) => [...b])); else {
    const D = H.door, w = H.windows; L.push([-H.outX, -H.x, -H.outZ, H.outZ], [H.x, H.outX, -H.outZ, H.outZ], [-H.x, H.x, H.z, H.outZ, w.front], [-H.x, D.x - D.w, -H.outZ, -H.z, w.back], [D.x + D.w, H.x, -H.outZ, -H.z, w.back]);
  }
  for (const [way, at, a, b, ...gaps] of H.cross) { let from = a; for (const g of [...gaps, null]) { const to = g == null ? b : g - 0.45; L.push(way === 'z' ? [at - P, at + P, from, to] : [from, to, at - P, at + P]); if (g != null) from = g + 0.45; } } return L;
}
const WALLS = { cottage: walls('cottage'), barn: walls('barn'), hq: walls('hq') }, memo = new Map();
export const bulk = (name) => { let b = memo.get(name); if (!b) memo.set(name, (b = bulks(PLAN[name]))); return b; };
/** Is he in this house, or in its doorway? */
export function within(s, x, z) { const H = HALL[s.k]; if (!H || s.dead) return false; const [a, b] = into(s, x, z); if (Math.abs(a) < H.x && b > (H.back ?? -H.z) && b < H.z) return true; if (H.hall) return a > H.hall[0] && a < H.hall[1] && b > H.hall[2] && b < H.hall[3]; return Math.abs(a - H.door.x) < H.door.w && b > -H.outZ - 0.1 && b <= -H.z; }
/** The hollow house the player is in. The command post counts as one. */
export function hallAt(sim, x, z) { for (const s of sim.homes) if (Math.abs(s.x - x) < 9 && Math.abs(s.z - z) < 9 && within(s, x, z)) return s; return Math.abs(sim.hq.x - x) < 11 && Math.abs(sim.hq.z - z) < 11 && within(sim.hq, x, z) ? sim.hq : null; }
const near = (b, x, z, r) => { const c = Math.cos(b.yaw), n = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z, p = Math.max(0, Math.abs(dx * c - dz * n) - b.hw), q = Math.max(0, Math.abs(dx * n + dz * c) - b.hd); return p * p + q * q < r * r; };
const STEP = 0.12, TALL = 1.75; // he steps over what is lower, and under what hangs higher
/** Does something of this house stand within r of a place: a wall, the furniture? y: the height of his feet. */
export function stands(s, x, z, r, y) {
  const H = HALL[s.k], [a, b] = into(s, x, z); if (H) { if (s.dead || Math.abs(a) > 9.6 || Math.abs(b) > 9.6) return false; for (const [x0, x1, z0, z1] of WALLS[s.k]) { const p = a - Math.max(x0, Math.min(x1, a)), q = b - Math.max(z0, Math.min(z1, b)); if (p * p + q * q < r * r) return true; } }
  if (!s.plan || s.dead || s.built < 1) return false; const h = y - s.y; for (const q of bulk(s.plan)) if (q.y0 - h < TALL && q.y1 - h > STEP && near(q, a, b, r)) return true; return false;
}
/** Where a straight line strikes a box: 0 to 1, or 2. */
function hit(x0, x1, y0, y1, z0, z1, o, d) { let a = 0, e = 1; for (const [lo, hi, p, v] of [[x0, x1, o[0], d[0]], [y0, y1, o[1], d[1]], [z0, z1, o[2], d[2]]]) { if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return [2, 2]; continue; } let t0 = (lo - p) / v, t1 = (hi - p) / v; if (t0 > t1) [t0, t1] = [t1, t0]; a = Math.max(a, t0); e = Math.min(e, t1); if (a > e) return [2, 2]; } return [a, e]; }
/** A line that begins in a hall: how far along it strikes something, or 2 when it leaves by a window or the open door. undefined when it begins outside. */
export function lineFrom(s, x0, y0, z0, x1, y1, z1) {
  const H = HALL[s.k]; if (!H || y0 - s.y > H.floor + H.high + 0.1 || !within(s, x0, z0)) return undefined; const [a, b] = into(s, x0, z0), [c, e] = into(s, x1, z1), o = [a, y0 - s.y, b], d = [c - a, y1 - y0, e - b], lo = H.floor, hi = H.floor + H.high; let best = 2;
  for (const [u0, u1, v0, v1, win] of WALLS[s.k]) { const [t, q] = hit(u0, u1, -1, 9, v0, v1, o, d); if (t >= best) continue; if (win) { const W = H.win, x = o[0] + d[0] * t, X = o[0] + d[0] * q, y = o[1] + d[1] * t, Y = o[1] + d[1] * q; if (win.some((w) => Math.abs(x - w) < W.w && Math.abs(X - w) < W.w && Math.min(y, Y) > lo + W.sill && Math.max(y, Y) < lo + W.head)) continue; } best = t; }
  for (const q of bulk(s.plan)) { const k = Math.cos(q.yaw), n = Math.sin(q.yaw), px = o[0] - q.x, pz = o[2] - q.z, [t] = hit(-q.hw, q.hw, q.y0, q.y1, -q.hd, q.hd, [px * k - pz * n, o[1], px * n + pz * k], [d[0] * k - d[2] * n, d[1], d[0] * n + d[2] * k]); if (t > 0 && t < best) best = t; }
  if (d[1]) { const t = ((d[1] > 0 ? hi : lo) - o[1]) / d[1], x = o[0] + d[0] * t, z = o[2] + d[2] * t; if (t >= 0 && t < best && Math.abs(x) < H.x && z > (H.back ?? -H.z) && z < H.z) best = t; }
  const D = H.door, at = D.at ?? -H.outZ + 0.1; if (!(s.ajar > 0.3) && d[2]) { const t = (at - o[2]) / d[2]; if (t > 0 && t < best && Math.abs(o[0] + d[0] * t - D.x) < D.w) best = t; } return best;
}
/** The floor under somebody in one of these houses. */
export const floorOf = (s) => s.y + HALL[s.k].floor;
/** The step before the door, outside. */
export const doorstep = (s, out = 1) => { const H = HALL[s.k], D = H.door, z = D.at ? D.at + 0.9 + out : -H.outZ - out, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [s.x + D.x * c + z * n, s.z - D.x * n + z * c]; };
/** The middle of the threshold. */
export const sill = (s) => { const H = HALL[s.k], D = H.door, z = D.at ?? -(H.outZ + H.z) / 2, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [s.x + D.x * c + z * n, s.z - D.x * n + z * c]; };
