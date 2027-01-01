// The three places a campaign is kept in. Each holds one campaign and nothing else: the settings and the commander's file belong to the machine.
export const SLOTS = 3;
/* The first place is where the game saved when it had only one, under a name from before it was called Not the Allies. It stays, or everyone would lose their campaign. */
const key = (i) => `tiny-lives-normandy${i ? `-${i + 1}` : ''}`;

/** What is kept in a place, or null. */
export const load = (i) => { try { const s = JSON.parse(localStorage.getItem(key(i))); return s?.v === 1 || s?.v === 2 ? s : null; } catch { return null; } };
/** Keeps a campaign there, with the time at which it was done. */
export const keep = (i, s, now = Date.now()) => { try { localStorage.setItem(key(i), JSON.stringify({ ...s, at: now })); } catch { /* private browsing: play on without saving */ } };
export const erase = (i) => { try { localStorage.removeItem(key(i)); } catch { /* nothing was kept */ } };
export const all = () => Array.from({ length: SLOTS }, (_, i) => load(i));
/** The place to go on from: the one played last, or if that is empty the one saved last. The first when nothing is kept at all. */
export const latest = (last, l = all()) => { if (l[last]) return last; let best = 0; l.forEach((s, i) => { if (s && (!l[best] || (s.at || 0) > (l[best].at || 0))) best = i; }); return best; };
