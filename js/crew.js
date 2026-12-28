// What Duy is asked to do over the phone, done on foot. A job sends Duy, and
// whoever has joined them, through the opposite tower: door to door, body to
// body, or down to the stairs with furniture. No DOM, like the rest of the rules.
import * as S from './sim.js';

export const TEAM_MAX = 8;
const BESIDE = 0.3; // columns between two people who talk
const STAY = { check: 1.1, inspect: 1.1, gather: 0.8, recruit: 1.8, meet: 4, care: 6 }; // minutes spent with each person
const WALL = 46; // how much a standing order to reinforce adds before Duy calls it done
const TOGETHER = new Set(['check', 'inspect', 'gather']); // everyone takes different people; otherwise the team stays with Duy
const PHYSICAL = new Set(['check', 'inspect', 'gather', 'build', 'guide', 'ambush']);

const able = (p) => S.alive(p) && !p.quarantined && !p.busy;
export const team = (t) => t.people.filter((p) => p.team && able(p));
/** More hands, better odds. Alone, Duy is worse off than before there was a team. */
export const handsBonus = (t, kind) => (PHYSICAL.has(kind) ? Math.min(6, team(t).length) * 0.06 - 0.12 : 0);

/** Lowest floor that can be reached without meeting the horde or climbing over the wall. */
export const lowest = (t) => { const l = S.line(t); return t.barrier[l] > 0 ? l : Math.min(S.FLOORS - 1, S.hordeTop(t) + 1); };

/** Duy, or whoever carries on once Duy cannot. */
export function leader(g) {
  const t = g.other, duy = t.people.find((p) => p.key === 'duy');
  if (duy && able(duy)) return duy;
  if (!g.friend()) return null;
  let p = t.people.find((q) => q.lead && able(q));
  if (!p) { p = team(t)[0] ?? t.people.filter((q) => able(q) && q.state === 'ok').sort((a, b) => b.f - a.f)[0]; if (p) p.lead = true; }
  return p ?? null;
}

/** Healthy people closest to Duy join the team at once, as thanks for something that went well. */
export function join(g, n) {
  const t = g.other, l = leader(g); if (!l) return;
  t.people.filter((p) => p !== l && !p.team && able(p) && p.state === 'ok' && p.f >= lowest(t))
    .sort((a, b) => Math.abs(a.f - l.f) - Math.abs(b.f - l.f)).slice(0, Math.min(n, TEAM_MAX - team(t).length)).forEach((p) => { p.team = p.aware = true; });
}

/** The same job takes far longer alone than with a team. */
export const slowness = (n) => [1.7, 1.35, 1.1, 1][n] ?? 0.85;
/** Is Duy still busy with this standing order? */
export const underway = (t, kind) => t.jobs.some((j) => j.standing && j.kind === kind);

/** Turn a phone task into a job. The latest word goes first; whatever Duy was doing is picked up again afterwards. */
export function assign(g, task) {
  const t = g.other, { ch } = task;
  if (t.jobs[0]?.own) end(t, t.jobs[0]);
  const job = { kind: ch.job, task, min: ch.min, at: ch.at, standing: !!ch.done, age: 0, seen: new Set(), pairs: new Map(), found: 0, refused: 0, joined: 0, added: 0 };
  task.job = job; task.end = Infinity;
  release(t); t.jobs.unshift(job);
}

function release(t) { for (const p of t.people) if (p.work) { p.work = null; p.moveT = 0; p.act = 'idle'; p.actUntil = 0; } for (const j of t.jobs) j.pairs.clear(); }
function end(t, job) { release(t); t.jobs = t.jobs.filter((j) => j !== job); }
export function disband(t) { release(t); t.jobs = []; }

export function stepJobs(g, dt) {
  const t = g.other, lead = leader(g), now = g.now;
  if (!lead) { for (const j of t.jobs) if (j.task) j.task.end = now; disband(t); return; }
  if (!t.jobs.length) { // left alone, Duy asks the people nearby, one at a time
    if (now < t.nextAsk || lead.state !== 'ok' || team(t).length >= 3) return;
    t.nextAsk = now + g.rng.range(12, 20);
    if (!prey(g, { kind: 'recruit', seen: new Set(), pairs: new Map() }, lead, 1)) return;
    t.jobs.push({ kind: 'recruit', own: true, min: 9, once: true, age: 0, seen: new Set(), pairs: new Map(), joined: 0, refused: 0 });
  }
  const job = t.jobs[0]; lead.aware = true;
  if (!job.age) { // time to get there comes on top, so a far floor is not a lost cause
    if (job.at) job.f = Math.max(1, Math.min(S.FLOORS - 1, job.at(g)));
    else if (job.kind === 'build') job.f = S.line(t);
    else if (['guide', 'ambush', 'lead'].includes(job.kind)) job.f = lowest(t);
    if (job.task && !job.standing && PHYSICAL.has(job.kind)) job.min *= slowness(team(t).length);
    if (job.f !== undefined) job.min = Math.max(job.min, Math.abs(job.f - lead.f) * S.CLIMB + 8);
  }
  job.age += dt;
  const crew = [lead, ...team(t).filter((p) => p !== lead)];
  for (const p of t.people) if (p.work && !crew.includes(p)) p.work = null;
  let idle = false;
  if (STAY[job.kind]) idle = visit(g, job, crew, dt);
  else if (job.kind === 'build') build(g, job, crew, dt);
  else crew.slice(0, job.kind === 'rest' || job.kind === 'hide' ? 1 : 4).forEach((p, i) => {
    const alone = job.kind === 'rest' || job.kind === 'hide';
    send(p, alone ? p.f : job.f, alone ? p.x : job.kind === 'guide' ? S.UNIT_X[1] + [0.35, -0.2, -0.65, 0.8][i] : S.STAIR_X + [-0.9, 0.9, -1.4, 1.4][i], { guide: 'window', ambush: 'nervous', lead: 'nervous', rest: 'think', hide: 'cower' }[job.kind]);
  });
  if (job.age >= job.min || job.added >= WALL || (idle && job.age > 2)) { if (job.task) job.task.end = now; end(t, job); }
}

const send = (p, f, x, act, who = null) => { p.work = { f, x: Math.max(0.3, Math.min(8.7, x)), act, who }; p.aware = true; };
const there = (p) => p.f === p.work.f && Math.abs(p.x - p.work.x) < 0.25;

/** The next person to see: the closest one nobody has dealt with yet. */
function prey(g, job, p, reach = 9) {
  const t = g.other, low = lowest(t), taken = new Set([...job.pairs.values()].map((v) => v.q)), lead = leader(g); let best = null, bd = Infinity;
  for (const q of t.people) {
    if (q === p || q === lead || !able(q) || taken.has(q) || (q.work && job.kind !== 'recruit') || job.seen.has(q.id) || q.f < low || Math.abs(q.f - p.f) > reach || S.zombiesOn(t, q.f).length) continue;
    if (job.kind === 'recruit' && (q.team || q.no > g.now || !q.nerve)) continue;
    if (job.kind === 'gather' && q.team) continue;
    if (job.f !== undefined && q.f !== job.f) continue;
    const d = Math.abs(q.f - p.f) * 6 + Math.abs(q.x - p.x) + [...taken].filter((o) => o.f === q.f).length * 4; // spread out over the floors
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}

function visit(g, job, crew, dt) {
  const one = job.once || job.kind === 'meet' || job.kind === 'care', workers = TOGETHER.has(job.kind) ? crew : crew.slice(0, 1); let busy = 0;
  for (const p of workers) {
    let v = job.pairs.get(p.id);
    if (v && (!able(v.q) || S.zombiesOn(g.other, v.q.f).length)) { job.pairs.delete(p.id); v = null; }
    if (!v && !(one && job.seen.size)) { const q = prey(g, job, p); if (q) { v = { q, left: STAY[job.kind] }; job.pairs.set(p.id, v); } }
    if (!v) { p.work = null; continue; }
    busy++;
    const side = p.f !== v.q.f ? Math.sign(S.STAIR_X - v.q.x) || 1 : Math.sign(p.x - v.q.x) || 1;
    send(p, v.q.f, v.q.x + side * BESIDE, job.kind, v.q.id);
    if (!there(p)) continue;
    if (!v.q.work) { v.q.held = g.now + 1; v.q.act = 'talk'; v.q.actUntil = g.now + 1; } // waits while spoken to
    v.left -= dt; if (v.left > 0) continue;
    job.pairs.delete(p.id); job.seen.add(v.q.id); meet(g, job, p, v.q);
  }
  if (!TOGETHER.has(job.kind)) crew.slice(1, 4).forEach((p, i) => { const l = crew[0]; if (l.work && !job.pairs.get(l.id)?.q.work) send(p, l.work.f, l.work.x + (l.work.x > S.STAIR_X ? 1 : -1) * (0.35 + i * 0.3), 'look'); });
  return !busy;
}

function meet(g, job, p, q) {
  const { rng, other: t } = g, talk = p.talk ?? 0.4;
  if (job.kind === 'gather') q.aware = true;
  else if (job.kind === 'recruit') {
    if (team(t).length < TEAM_MAX && q.state === 'ok' && rng.chance(0.3 + t.trust * 0.005 + (talk - 0.5) * 0.4 + (q.nerve - 0.5) * 0.4 + (q.aware ? 0.1 : -0.05))) { q.team = true; job.joined++; } else { q.no = g.now + 60; job.refused++; }
    q.aware = true;
  } else if (job.kind === 'check') {
    if (!q.team && rng.chance(0.3 - t.trust * 0.003)) { job.refused++; return; }
    if (q.state === 'bitten' && (!q.hidden || rng.chance(g.facts.has('fever') ? 0.92 : 0.65))) { q.quarantined = true; q.hidden = false; q.work = null; job.found++; }
  }
}

/** Furniture is fetched from the flats and stacked on the stairs, so the wall grows as fast as there are hands. */
function build(g, job, crew, dt) {
  const t = g.other, f = job.f = Math.min(S.FLOORS - 1, Math.max(job.f, S.hordeTop(t) + 1));
  crew.forEach((p, i) => {
    const side = i % 2 ? 1 : -1, fetch = (job.age + i * 1.7) % 5 > 3.2;
    send(p, f, S.STAIR_X + side * (fetch ? 1.6 + (i >> 1) * 0.25 : 0.6 + (i >> 1) * 0.12), fetch ? 'fetch' : 'build');
    if (!there(p) || p.act !== 'build') return;
    const hp = dt * (0.9 + p.str) * (job.standing ? 1.15 : 0.3);
    job.added += hp; t.barrier[f] = Math.min(130, t.barrier[f] + hp);
  });
}
