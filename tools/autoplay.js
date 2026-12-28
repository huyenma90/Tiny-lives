// Plays whole nights without a browser to check difficulty.
//   node tools/autoplay.js [nights per policy]
import { Game } from '../js/game.js';
import { team } from '../js/crew.js';
import * as S from '../js/sim.js';

const policies = {
  // Never opens the door, never answers.
  ignore: null,
  // Answers everything but chooses blindly, never looks outside.
  random: { watch: 0, orders: false, choose: (g, k, list) => g.rng.pick(list) },
  // Looks, listens and picks the choice with the best odds.
  careful: { watch: 1, orders: true, choose: (g, k, list) => list.reduce((a, b) => (value(g, k, b) > value(g, k, a) ? b : a)) },
};

function value(g, k, o) {
  const ch = k.choices[o.i];
  const tower = k.src === 'phone' ? 'other' : 'mine';
  return g.chance(ch, tower, o.actor ?? k.who) - (ch.sure ? 0.42 : 0) + (ch.pick ? 0.02 : 0);
}

export function play(policy, seed) {
  const g = new Game(seed);
  while (!g.result) {
    g.advance(0.5);
    if (!policy) continue;
    if (policy.watch) {
      const f = Math.floor(g.now / 1.2) % S.FLOORS;
      if (!g.talk && !g.action && g.now % 20 < 9) g.gaze(f, 4.5, 0.8);
      if (g.bulletin()) g.watchNews();
      else if (g.reinforced < 3 && g.now > 25 * 60 && !g.door) g.reinforce();
    }
    if (g.room && !g.talk) g.talkInside();
    if (g.phone && !g.talk) g.answer(); else if (g.door && !g.talk) g.openDoor();
    else if (policy.orders && g.now % 30 === 0) g.callNeighbour();
    else if (policy.orders && g.now % 30 === 15) g.callFriend();
    if (g.talk) {
      while (g.talk?.stage === 'report') g.nextStage();
      const k = g.talk;
      if (k?.stage === 'ask') {
        const list = [];
        k.choices.forEach((ch, i) => {
          if (!g.usable(ch)) return;
          if (ch.pick) g.candidates(ch).forEach((actor) => list.push({ i, actor }));
          else list.push({ i });
        });
        if (k.orders && policy.orders) { // rotate news, walls, checks
          const n = Math.floor(g.now / 30) % 3;
          const want = k.src === 'phone' && team(g.other).length < 4 ? k.choices.at(-1) : k.choices[[0, 1, 2][n] + (k.src === 'phone' ? 1 : 0)];
          const only = list.filter((o) => k.choices[o.i] === want);
          if (only.length) list.splice(0, list.length, ...only);
        }
        const o = list.length ? policy.choose(g, k, list) : null; // everyone may be out on a job
        if (o) g.choose(o.i, o.actor ?? null);
      }
      if (g.talk) g.hangUp();
      g.advance(0.5); // the clock stands still while people talk
    }
  }
  return g;
}

if (process.argv[1]?.endsWith('autoplay.js')) {
  const n = +process.argv[2] || 200;
  for (const [name, policy] of Object.entries(policies)) {
    const c = {}; let end = 0, pct = 0, mine = 0, other = 0, talks = 0, dead = 0;
    for (let i = 0; i < n; i++) {
      const g = play(policy, i * 7919 + 13), r = g.result;
      c[r.type] = (c[r.type] ?? 0) + 1;
      if (r.how === 'dead') { end += r.at; dead++; }
      pct += r.pct; mine += r.mine; other += r.other; talks += g.log.length;
    }
    const h = dead ? end / dead / 60 : 0;
    console.log(name.padEnd(8), JSON.stringify(c), 'avg death', dead ? `${Math.floor(h) % 24}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}` : '-',
      'survivors', (pct / n * 100).toFixed(0) + '%', 'mine', (mine / n).toFixed(1), 'other', (other / n).toFixed(1), 'log', (talks / n).toFixed(0));
  }
}
export { policies };
