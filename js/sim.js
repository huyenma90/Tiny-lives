// Both towers run on exactly the same rules. Nothing here touches the DOM, so
// the whole night can be simulated in Node.
export const FLOORS = 9; // 0 = ground, 8 = the player's floor
export const UNITS = 4;
export const START = 22 * 60;
export const END = 30 * 60; // 06:00 the next day
export const STAIR_X = 4.5;
export const UNIT_X = [1, 3, 6, 8]; // centre of each flat, in window columns (0..9)
export const PLAYER_UNIT = 3;
export const CLIMB = 1.8; // minutes a person on an errand needs for one flight of stairs
export const STEP = 0.5; // minutes per simulation step

export const ZOMBIE_TYPES = {
  walker: { speed: 0.55, climb: 5, dmg: 0.30, hp: 1, bite: 0.055 },
  runner: { speed: 1.6, climb: 2, dmg: 0.25, hp: 1, bite: 0.085 },
  brute: { speed: 0.4, climb: 7, dmg: 1.5, hp: 4, bite: 0.075 },
  screamer: { speed: 0.6, climb: 5, dmg: 0.2, hp: 1.5, bite: 0.045 },
};

export const DOOR_X = [2, 4, 5, 7]; // each flat's door, in the partition towards the stairs
const DOOR_HP = 5;
const CREW = 0.01; // kills per minute, per defender, per zombie at the wall
const HUNGER = [0.65, 1.25];
let nextId = 1;

/** Shut doors between two places on a floor, nearest to `from` first. */
export function shutBetween(t, f, from, to) {
  const order = from < to ? [0, 1, 2, 3] : [3, 2, 1, 0];
  return order.filter((u) => t.doors[f][u] > 0 && (from - DOOR_X[u]) * (to - DOOR_X[u]) < 0);
}

export function makePerson(rng, f, u, extra = {}) {
  return {
    id: nextId++, f, u, x: UNIT_X[u] + rng.range(-0.7, 0.7),
    state: 'ok', // ok | bitten | zombie | dead
    turnAt: 0, hidden: false, quarantined: false, busy: false, aware: false,
    guest: false, // sitting in the player's own flat, out of reach of the corridor
    str: rng.range(0.2, 0.8), spd: rng.range(0.25, 0.85), nerve: rng.range(0.2, 0.8),
    look: rng.int(0, 9999), act: 'idle', actUntil: 0, moveT: 0, key: null, ...extra,
  };
}

export function makeZombie(rng, f, x, type = 'walker') {
  return {
    id: nextId++, f, x: x ?? rng.range(0.5, 8.5), type, hp: ZOMBIE_TYPES[type].hp,
    act: 'shamble', climbT: 0, look: rng.int(0, 9999),
  };
}

export function makeTower(rng, id, cast, anonymous, zombies) {
  const t = {
    id, people: [], zombies: [],
    barrier: Array(FLOORS).fill(0), // barrier[f] blocks the stairs from f-1 to f
    doors: Array.from({ length: FLOORS }, () => Array(UNITS).fill(DOOR_HP)),
    trust: 25, intel: 10, supplies: 40, meds: 2, guns: 0,
    lure: 0, gateOpen: true, inflow: 1 / 12, safeFloor: 0, dead: 0, playerDoor: 34,
    breached: false, mutants: { runner: 0, brute: 0, screamer: 0 }, log: [],
    jobs: [], nextAsk: START + 14, // what Duy and their team are busy with, see crew.js
  };
  for (const c of cast) t.people.push(makePerson(rng, c.f, c.u, { ...c.stats, key: c.key }));
  for (let i = 0; i < anonymous; i++) {
    // Slightly more crowded near the ground, where the night starts badly.
    let f = i % FLOORS, u = rng.int(0, UNITS - 1);
    if (id === 'mine' && f === 8) { f = 1; }
    t.people.push(makePerson(rng, f, u));
  }
  for (let i = 0; i < zombies; i++) t.zombies.push(makeZombie(rng, 0));
  t.initial = t.people.length;
  return t;
}

export const alive = (p) => p.state === 'ok' || p.state === 'bitten';
export const living = (t) => t.people.filter(alive);
export const healthy = (t) => t.people.filter((p) => p.state === 'ok');
export const peopleOn = (t, f) => t.people.filter((p) => alive(p) && p.f === f);
export const zombiesOn = (t, f) => t.zombies.filter((z) => z.f === f);

/** Highest floor reached by a sizeable part of the horde that came from the street. */
export function hordeTop(t) {
  let top = -1;
  for (let f = 0; f < FLOORS; f++) {
    if (zombiesOn(t, f).length && (f === top + 1 || top === -1)) top = f;
  }
  return Math.max(0, top);
}

/** The floor whose stairs are the current line of defence. */
export function line(t) {
  const top = hordeTop(t);
  for (let f = top + 1; f < FLOORS; f++) if (t.barrier[f] > 0) return f;
  return Math.min(FLOORS - 1, top + 2);
}

export function bite(t, p, rng, now, { hidden } = {}) {
  if (p.state !== 'ok') return;
  p.state = 'bitten';
  p.turnAt = now + rng.range(50, 105);
  p.hidden = hidden ?? rng.chance(0.45);
}

export function kill(t, p) {
  if (!alive(p)) return;
  p.state = 'dead';
  t.dead++;
}

export function turn(t, p, rng) {
  if (!alive(p)) return;
  p.state = 'zombie';
  const z = makeZombie(rng, p.f, p.x);
  z.look = p.look;
  z.from = p.key; z.was = p.id;
  t.zombies.push(z);
  mutate(t, z, rng);
}

// The bigger the horde, the likelier the next body gets up as something worse.
function mutate(t, z, rng) {
  const n = t.zombies.length;
  if (!rng.chance(Math.min(0.3, Math.max(0, (n - 7) * 0.018)))) return;
  z.type = rng.pick(['runner', 'runner', 'brute', 'screamer']);
  z.hp = ZOMBIE_TYPES[z.type].hp;
  t.mutants[z.type]++;
}

export const hasMutant = (t, type) => t.zombies.some((z) => z.type === type);

export function removeZombies(t, n, floor = null) {
  let left = n;
  const pool = t.zombies.filter((z) => floor === null || z.f === floor)
    .sort((a, b) => b.f - a.f);
  for (const z of pool) {
    if (left <= 0) break;
    z.hp = 0; left--;
  }
  t.zombies = t.zombies.filter((z) => z.hp > 0);
  return n - left;
}

const setAct = (p, act, now, d = 3) => { p.act = act; p.actUntil = now + d; };

/** The horde starts sluggish and gets hungrier as the night goes on. */
export const hunger = (now) => HUNGER[0] + (HUNGER[1] - HUNGER[0]) * Math.min(1, Math.max(0, (now - START) / 300));

export function stepTower(t, rng, now, dt = STEP) {
  if (t.breached) return;
  if (t.lure > 0) t.lure = Math.max(0, t.lure - dt);
  if (t.inflow > 0 && now < END - 60 && rng.rate(t.gateOpen ? t.inflow : t.inflow * 0.12, dt)) {
    const z = makeZombie(rng, 0, rng.chance(0.5) ? 0.3 : 8.7);
    t.zombies.push(z);
    mutate(t, z, rng);
  }
  stepPeople(t, rng, now, dt);
  stepZombies(t, rng, now, dt * hunger(now));
}

function stepPeople(t, rng, now, dt) {
  const top = hordeTop(t);
  const def = line(t);
  const occupied = new Set(t.zombies.map((z) => z.f)), landing = new Set(t.zombies.filter((z) => Math.abs(z.x - STAIR_X) < 1.2).map((z) => z.f)); // stairs with a zombie at the top
  for (const p of t.people) {
    if (!alive(p) || p.guest) continue;
    if (p.state === 'bitten' && now >= p.turnAt) {
      if (p.quarantined || p.busy) kill(t, p); // locked room, or lost while away on a job
      else turn(t, p, rng);
      continue;
    }
    if (p.busy) continue;
    if (p.held > now) { p.toX = p.x; continue; } // somebody is talking to them
    if (now > p.actUntil) {
      p.act = rng.chance(p.aware ? 0.35 : 0.12) ? rng.pick(['talk', 'walk', 'walk', 'look']) : 'idle';
      p.actUntil = now + rng.range(2, 7);
      if (p.act === 'walk') p.goalX = UNIT_X[p.u] + rng.range(-0.8, 0.8);
    }
    if (p.act === 'walk' && p.goalX !== undefined) {
      p.toX = p.goalX; // toX is where the drawing walks to; the rules only read x
      p.x += Math.max(-0.25, Math.min(0.25, p.goalX - p.x));
    }
    // Word spreads through a building that trusts itself, and through screams.
    if (!p.aware && occupied.has(p.f) && rng.chance(0.4)) p.aware = true; // screams on the landing
    if (!p.aware && rng.rate(0.002 + t.trust * 0.00022 + (p.f <= top + 1 ? 0.03 : 0), dt)) p.aware = true;

    const danger = occupied.has(p.f);
    if (p.work && !danger && !p.quarantined) { errand(p, dt); continue; }
    if (p.work && p.act !== 'fight') { p.act = 'idle'; p.moveT = 0; p.toX = undefined; }
    const below = p.f < t.safeFloor || p.f <= top + 1;
    const trapped = danger && Math.abs(p.x - STAIR_X) > 0.5 && t.zombies.some((z) => z.f === p.f && (z.x - p.x) * (z.x - STAIR_X) < 0.6); // one stands between them and the stairs
    const blocked = !danger && landing.has(p.f + 1); // nobody climbs into a pack they can hear up there
    if ((trapped || (blocked && below)) && p.aware && !p.quarantined && p.act !== 'fight') {
      // Nobody runs into its arms: they keep to the back of the room they are in.
      const r = p.x < 2 ? 0 : p.x < 4 ? 1 : p.x < 7 ? 2 : 3, back = UNIT_X[r] + (r < 2 ? -0.6 : 0.6) * ((p.look % 100) / 50 - 0.7);
      setAct(p, 'cower', now, 1); p.toX = back; p.x += Math.max(-0.25, Math.min(0.25, back - p.x));
    } else if (p.aware && !p.quarantined && below && p.f < FLOORS - 1 && p.f < Math.max(def, t.safeFloor)) {
      p.moveT += dt * (0.4 + p.spd) * (p.grabbed > now ? 0.5 : danger ? 1.15 : 1); // hands on them slow them down
      setAct(p, danger ? 'run' : 'walk', now, 1);
      p.x += Math.sign(STAIR_X - p.x) * Math.min(0.5, Math.abs(STAIR_X - p.x)); p.toX = STAIR_X;
      if (p.moveT > 7) {
        p.moveT = 0; p.f++;
        p.u = rng.int(0, t.id === 'mine' && p.f === 8 ? 2 : 3);
        p.goalX = p.toX = UNIT_X[p.u] + rng.range(-0.7, 0.7);
        setAct(p, 'walk', now, 4);
      }
    } else if (p.aware && t.trust > 40 && p.state === 'ok' && p.f >= def && p.f <= def + 1 && def > top
      && t.barrier[def] > 0 && t.barrier[def] < 70) {
      t.barrier[def] += p.str * 0.055 * dt * (t.trust / 60);
      p.x += Math.sign(STAIR_X - p.x) * Math.min(0.2, Math.max(0, Math.abs(STAIR_X - p.x) - 0.7));
      setAct(p, 'build', now, 2);
    }
  }
}

/** One step of somebody with a place to be: along the corridor, up or down the stairs, then to work. */
function errand(p, dt) {
  const w = p.work, dir = Math.sign(w.f - p.f), x = dir ? STAIR_X : w.x, d = x - p.x;
  w.dir = 0;
  if (Math.abs(d) > 0.02) { p.x += Math.sign(d) * Math.min(2.2 * dt, Math.abs(d)); p.toX = x; p.act = 'go'; p.moveT = 0; if (dir) return; }
  if (!dir) { p.toX = x; p.act = Math.abs(x - p.x) > 0.25 ? 'go' : w.act; return; }
  p.act = 'go'; p.moveT += dt; w.dir = dir;
  if (p.moveT >= CLIMB) { p.moveT = 0; p.f += dir; w.dir = 0; if (p.f === w.f) p.u = w.x < 2 ? 0 : w.x < 4.5 ? 1 : w.x < 7 ? 2 : 3; }
}

function stepZombies(t, rng, now, dt) {
  const player = t.id === 'mine';
  const byFloor = Array.from({ length: FLOORS }, () => []);
  for (const p of t.people) if (alive(p) && !p.busy && !p.quarantined) byFloor[p.f].push(p);
  const atBarrier = Array(FLOORS).fill(0), hunted = new Map(); // how many are already after each person

  for (const z of t.zombies) {
    const k = ZOMBIE_TYPES[z.type];
    if (z.hp <= 0) continue;
    if (t.lure > 0 && rng.chance(0.85)) { // staring at the light outside
      z.x += Math.sign(8.8 - z.x) * Math.min(k.speed * dt, Math.abs(8.8 - z.x));
      z.act = 'stare';
      continue;
    }
    z.act = 'shamble'; z.gate = z.door = z.prey = z.toX = undefined; // what it is busy with, for the drawing
    const prey = byFloor[z.f];
    if (prey.length) {
      // Go for whoever is easiest to reach: a shut door counts as a long way round.
      let best = null, bd = 99, score = 99, door = -1;
      for (const p of prey) {
        const d = Math.abs(p.x - z.x), shut = shutBetween(t, z.f, z.x, p.x), s = d + shut.length * 3 + Math.min(3, hunted.get(p.id) ?? 0) * 0.45; // a pack spreads out over everyone in reach
        if (s < score) { score = s; bd = d; best = p; door = shut[0] ?? -1; }
      }
      hunted.set(best.id, (hunted.get(best.id) ?? 0) + 1);
      if (door >= 0) { // walk up to the door in the way, then break it down
        const at = DOOR_X[door] + (z.x > DOOR_X[door] ? 0.25 : -0.25);
        if (Math.abs(at - z.x) > 0.3) { z.toX = at; z.x += Math.sign(at - z.x) * Math.min(k.speed * dt, Math.abs(at - z.x)); continue; }
        t.doors[z.f][door] -= k.dmg * dt; z.act = 'bash'; z.door = door;
        continue;
      }
      if (bd > 0.5) { z.toX = best.x; z.x += Math.sign(best.x - z.x) * Math.min(k.speed * dt, bd); continue; }
      z.act = 'attack'; z.prey = best.id; best.grabbed = now + 1;
      setAct(best, 'fight', now, 1);
      const friends = prey.filter((p) => p.u === best.u && p.state === 'ok').length;
      const power = best.str * best.nerve * (1 + 0.25 * (friends - 1)) * (t.guns > 0 ? 2.6 : 1);
      if (rng.rate(0.075 * power, dt)) { z.hp -= 1; if (z.hp <= 0) continue; }
      if (rng.rate(k.bite * (best.aware ? 1 : 1.6), dt)) {
        if ((best.state === 'bitten' || rng.chance(0.3)) && best.key !== 'duy') { // Duy always gets a last call
          kill(t, best);
          byFloor[z.f] = prey.filter((p) => p !== best);
        } else bite(t, best, rng, now);
      }
      continue;
    }
    // Nobody left here: head for the nearest floor that still has people.
    let dir = 1, bd = 99;
    for (let f = 0; f < FLOORS; f++) {
      const n = byFloor[f].length + (player && f === 8 ? 1 : 0);
      if (n && Math.abs(f - z.f) < bd) { bd = Math.abs(f - z.f); dir = f >= z.f ? 1 : -1; }
    }
    if (bd === 99) continue;
    if (bd === 0) { // only the player's own flat is left on this floor
      const gx = UNIT_X[PLAYER_UNIT] - 0.8;
      if (Math.abs(z.x - gx) > 0.4) z.x += Math.sign(gx - z.x) * Math.min(k.speed * dt, 1);
      else {
        z.act = 'bash';
        t.playerDoor -= k.dmg * dt;
        if (t.playerDoor <= 0) { t.breached = true; return; }
      }
      continue;
    }
    const off = STAIR_X - z.x;
    z.dir = dir; z.climbs = k.climb;
    if (Math.abs(off) > 0.35) { z.toX = STAIR_X; z.x += Math.sign(off) * Math.min(k.speed * dt, Math.abs(off)); continue; }
    const gate = dir > 0 ? z.f + 1 : z.f;
    if (t.barrier[gate] > 0) {
      z.act = 'bash'; z.gate = gate;
      if (atBarrier[gate]++ < 7) t.barrier[gate] = Math.max(0, t.barrier[gate] - k.dmg * dt);
      // Whoever stands behind the wall fights through the gaps, if they trust each other enough to stay.
      const crew = Math.min(7, byFloor[gate].filter((p) => p.aware && p.state === 'ok').length);
      if (rng.rate(CREW * crew * Math.max(0, t.trust - 25) / 50 + 0.012 * t.guns, dt)) z.hp -= 1;
      continue;
    }
    z.act = 'climb';
    z.climbT += dt;
    if (z.climbT >= k.climb) { z.climbT = 0; z.f += dir; }
  }
  t.zombies = t.zombies.filter((z) => z.hp > 0);
}
