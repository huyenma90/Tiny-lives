// The garrison as people: a name for everybody, how long he has been here, and how those ended who are no longer.
import { rng } from './util.js';
import { pack, unpack } from './traits.js';

/** Nobody is called what a man of the real war was known by: neither a name here nor a pair of them should call one to mind. Weber is the sergeant and Vogt the doctor of the story. */
export const FIRST = ['Hans', 'Karl', 'Otto', 'Franz', 'Emil', 'Werner', 'Paul', 'Kurt', 'Heinz', 'Josef', 'Georg', 'Walter', 'Fritz', 'Ernst', 'Anton', 'Willi', 'Rolf', 'Bruno', 'Erich', 'Max', 'Gustav', 'Herbert', 'Helmut', 'Günther', 'Gerhard', 'Rudi', 'Alfred', 'Albert', 'Horst', 'Ludwig', 'August', 'Peter', 'Johann', 'Jakob', 'Konrad', 'Dieter', 'Lothar', 'Theo', 'Viktor', 'Egon', 'Arno', 'Siegfried', 'Wilhelm', 'Friedrich', 'Matthias', 'Stefan', 'Ulrich'];
export const FAMILY = ['Keller', 'Vogel', 'Schuster', 'Franke', 'Winter', 'Ackermann', 'Bachmann', 'Baumann', 'Bergmann', 'Bender', 'Biermann', 'Binder', 'Blum', 'Conrad', 'Diehl', 'Dorn', 'Eckert', 'Fiedler', 'Fink', 'Fuchs', 'Gärtner', 'Gebauer', 'Geiger', 'Gerlach', 'Götz', 'Gruber', 'Hagen', 'Heck', 'Heinze', 'Hempel', 'Herbst', 'Heuer', 'Holz', 'Jansen', 'Kern', 'Kessler', 'Klug', 'Knapp', 'König', 'Kranz', 'Krause', 'Kunze', 'Lehmann', 'Lindner', 'Lutz', 'Menzel', 'Mertens', 'Metzger', 'Nagel', 'Neubert', 'Pfeiffer', 'Petersen', 'Preuss', 'Reimann', 'Riedel', 'Rösler', 'Rupp', 'Sander', 'Scheffler', 'Schenk', 'Schilling', 'Schwab', 'Seifert', 'Singer', 'Stein', 'Stoll', 'Strobel', 'Unger', 'Wendt', 'Westphal', 'Wieland', 'Winkler', 'Zeller', 'Zimmer', 'Zorn', 'Böttcher', 'Dreyer', 'Eberle', 'Hübner', 'Köhler', 'Kolb', 'Löffler', 'Paulsen', 'Rademacher', 'Sturm', 'Thomsen', 'Trautmann', 'Vetter', 'Wiese', 'Ahrens', 'Bartels', 'Behnke', 'Beermann', 'Brinkmann', 'Clasen', 'Dahlke', 'Detlefsen', 'Drews', 'Feddersen', 'Gehrke', 'Haberland', 'Harms', 'Hinrichs', 'Hollmann', 'Jürgens', 'Kaltenbach', 'Kirsch', 'Kleinert', 'Kröger', 'Lampe', 'Lüders', 'Marquardt', 'Niebuhr', 'Pagel', 'Rehder', 'Struve', 'Tiedemann', 'Uhlig', 'Volkmann', 'Wichmann', 'Zander'];
/** Nights a man has to live through before the others call him an old hand. */
export const VETERAN = 5;

const mix = (L, R) => { const l = [...L]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
/** The name of the next man. Both lists are gone through in an order of this campaign's own, one step of each at a time. Their lengths share no factor, so no name comes twice in thousands of men, and comrades who came together have neither name in common. */
export function enrol(sim) {
  const [A, B] = (sim.names ||= ((R) => [mix(FIRST, R), mix(FAMILY, R)])(rng(sim.who * 31 + 7))); let n; do { n = `${A[sim.born % A.length]} ${B[sim.born % B.length]}`; sim.born++; } while (sim.soldiers.some((m) => m.name === n)); return n; // a campaign from an older version brings names along
}

/** The night he came, counted from 0. An older version did not note it: then m.since is -1 minus the night on which the book was begun, and all that is known is that he was there by then. */
export const came = (since) => (since < 0 ? -1 - since : since);
/** How many nights he has lived through. `night`: the one that is on or about to begin. */
export const nights = (m, night) => Math.max(0, night - came(m.since));
export const served = (sim, m) => nights(m, sim.night + (sim.phase === 'won' ? 1 : 0));
/** Whoever brings so many kills along from an older version has seen more than one night. */
const KNOWN = 20;
export const isOld = (m, night) => nights(m, night) >= VETERAN || (m.since < 0 && m.kills >= KNOWN);
export const veteran = (sim, m) => !m.vehicle && isOld(m, sim.night + (sim.phase === 'won' ? 1 : 0));

/** Writes a man into the book of the dead. `how`: 'slain' where he stood, 'bled' because nobody brought him in, 'eaten', 'turned' into one of them. m.foe: the kind of creature that struck him down, 'own' if it was our own fire, or nothing. */
export const bury = (sim, m, how) => { sim.fallen.push({ name: m.name, k: m.k, since: m.since, night: sim.night, kills: m.kills || 0, how, foe: m.foe || null, rank: m.rank || 0, traits: m.traits || [], saved: m.saved || 0 }); };
/** Who struck him, in the words of the book. An arm of the octopus is the octopus. */
export const foeOf = (by) => (!by ? null : by === 'own' || by.u ? 'own' : by.def?.limb ? 'kraken' : by.k);

/** As they are kept. */
export const line = (m) => [m.k, +m.x.toFixed(1), +m.z.toFixed(1), m.team, m.role, m.name, m.kills || 0, m.since, Math.round(m.xp || 0), pack(m.traits), m.saved || 0];
export const graves = (L) => L.map((f) => [f.name, f.k, f.since, f.night, f.kills, f.how, f.foe, f.rank, pack(f.traits), f.saved || 0]);
export const unearth = (L = []) => L.map(([name, k, since, night, kills, how, foe, rank = 0, traits, saved = 0]) => ({ name, k, since, night, kills, how, foe, rank, traits: unpack(traits) || [], saved }));
/** Longest here first, then by what he has done. */
export const senior = (a, b) => came(a.since) - came(b.since) || (b.kills || 0) - (a.kills || 0) || (a.name < b.name ? -1 : 1);
