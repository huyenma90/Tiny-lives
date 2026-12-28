// The fall of the guard, seen from the player's window at 21:46. Pure data in,
// positions out, so both ways of drawing the tower can stage the same scene.
// x and z are metres in front of the opposite tower: its door is at x = 0, z = 0.
export const BOOTH = { x: -5.3, z: 2.2, w: 2.3, d: 1.8, h: 2.35 }; // the guard's little room beside the entrance
export const BREAK = 7.4, FALL = 11.4, OVER = 15; // seconds: the door gives, the guard goes down, it is done

// Every path is [second, x, z, what they do from then on].
const GUARD = [[0, -5.1, 2.3, 'idle'], [2.6, -5.1, 2.3, 'wave'], [5, -5.1, 2.3, 'cower'], [BREAK, -5.1, 2.3, 'fight'], [8.4, -3.7, 3.1, 'fight'], [9.6, -3.4, 3.9, 'fight'], [FALL, -3.3, 4.1, 'down']];
const PACK = [
  [[0, 3.6, 4.2, 'go'], [5.2, -3.1, 2.4, 'bash'], [BREAK, -3.1, 2.4, 'attack'], [9.6, -2.5, 3.6, 'attack'], [12.4, -3.2, 3.3, 'feed']],
  [[0, 5.2, 3.2, 'go'], [6.2, -3.4, 3.6, 'bash'], [BREAK, -3.4, 3.6, 'attack'], [8.3, -2.7, 4.3, 'attack'], [FALL, -2.6, 4.4, 'attack'], [13, -4, 4.9, 'feed']],
  [[0, 7.4, 4.8, 'go'], [9.4, -2.4, 4.9, 'attack'], [12.6, -2.4, 4.9, 'go'], [17, 0.2, 1.6, 'go'], [20, 0.1, -1.2, 'idle']],
  [[0, 9.2, 3.6, 'go'], [11, -1.9, 3, 'attack'], [12, -1.9, 3, 'go'], [15, 0.4, 1.2, 'go'], [18, 0.6, -1.1, 'idle']],
];

function along(path, t) {
  let i = 0; while (i < path.length - 1 && path[i + 1][0] <= t) i++;
  const [t0, x0, z0, act] = path[i], n = path[i + 1]; if (!n) return { x: x0, z: z0, act, v: 0 };
  const k = (t - t0) / (n[0] - t0), dx = n[1] - x0, dz = n[2] - z0, v = Math.hypot(dx, dz) / (n[0] - t0);
  return { x: x0 + dx * k, z: z0 + dz * k, act, v, yaw: v > 0.1 ? Math.atan2(dx, dz) : null };
}

/** Everyone on stage `t` seconds in. `fall` runs from 0, standing, to 1, on the ground. */
export function intro(t) {
  const g = along(GUARD, t), fall = Math.max(0, Math.min(1, (t - FALL) / 0.7));
  const cast = PACK.map((p, i) => { const a = along(p, t), near = Math.hypot(g.x - a.x, g.z - a.z) < 2.2;
    return { ...a, id: -200 - i, zombie: true, seed: [4, 9, 14, 7][i], moving: a.v > 0.1, yaw: a.act === 'attack' && near || a.yaw === null || a.yaw === undefined ? (a.act === 'idle' ? Math.PI : Math.atan2(g.x - a.x, g.z - a.z)) : a.yaw };
  });
  const foe = cast.reduce((a, b) => (Math.hypot(b.x - g.x, b.z - g.z) < Math.hypot(a.x - g.x, a.z - g.z) ? b : a));
  cast.push({ ...g, id: -210, guard: true, moving: g.v > 0.5 && !fall, yaw: t < 2 ? 0.2 : fall ? 1.5 : Math.atan2(foe.x - g.x, foe.z - g.z), fall: fall * fall, act: g.act === 'down' ? (t < OVER ? 'fight' : 'idle') : g.act });
  return cast;
}
