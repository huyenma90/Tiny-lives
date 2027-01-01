// node tools/bake/rooms.mjs > plans.json   The floor plans, for tools/bake/rooms.py.
import { PLAN, HALL, lampsOf, roomsOf } from '../../js/sim/homes.js'; import { ROOM } from '../../js/sim/room.js';
console.log(JSON.stringify({ hall: HALL, villa: ROOM.villa, plans: Object.fromEntries(Object.entries(PLAN).map(([n, p]) => [n, { k: p.k, wall: p.wall, floor: p.floor, list: p.list, levels: p.levels, rooms: roomsOf(p), lamps: lampsOf(p) }])) }));
