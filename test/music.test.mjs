// Music: on the title and under the map, one piece at a time, and nothing anywhere else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CREDITS } from '../js/credits.js';
import { Sound } from '../js/audio.js';

/** A browser's sound, as far as music needs it: what is asked of a volume is there at once. */
const made = []; globalThis.Audio = class { constructor(src) { this.src = src; this.paused = true; this.currentTime = 0; made.push(this); } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } };
const node = () => ({ connect: (to) => to, gain: { value: 1, cancelScheduledValues() {}, setTargetAtTime(v) { this.value = v; } } });
const open = (state = 'running') => { const s = new Sound(); s.ctx = { state, currentTime: 0, createGain: node, createMediaElementSource: () => node() }; s.out = node(); s.under = node(); return s; };
const loud = (s) => Object.entries(s.tunes).filter(([, m]) => m.g?.gain.value > 0).map(([k]) => k);

test('one piece at a time, and none when none is asked for', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const s = open(); s.music('title'); assert.deepEqual(loud(s), ['title']); s.music(null); s.music('map'); assert.deepEqual(loud(s), ['map']); t.mock.timers.tick(9000); assert.ok(s.tunes.title.el.paused && !s.tunes.map.el.paused);
  s.tunes.map.el.currentTime = 50; s.music(null, 0.3); assert.deepEqual(loud(s), []); assert.ok(!s.tunes.map.el.paused, 'it fades, it is not cut'); t.mock.timers.tick(9000); assert.ok(s.tunes.map.el.paused); assert.equal(s.tunes.map.el.currentTime, 0);
});

test('whoever leaves the map and starts again at once hears its music from the beginning', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const s = open(); s.music('map'); s.tunes.map.el.currentTime = 30; s.music('title'); s.music('map'); assert.equal(s.tunes.map.el.currentTime, 0); t.mock.timers.tick(9000); assert.ok(!s.tunes.map.el.paused); assert.deepEqual(loud(s), ['map']);
});

test('before the browser allows sound nothing plays, and the piece is not forgotten', () => { const s = open('suspended'); s.music('map'); assert.deepEqual(loud(s), []); s.ctx.state = 'running'; s.music(s.song); assert.deepEqual(loud(s), ['map']); });

test('the music under the map waits while nobody is looking, the title does not', () => {
  const s = open(); s.music('title'); s.rest(true); assert.ok(!s.tunes.title.el.paused); s.music('map'); s.rest(true); assert.ok(s.tunes.map.el.paused); s.rest(false); assert.ok(!s.tunes.map.el.paused); s.music(null); s.rest(false);
});

test('both pieces are there, and their makers are named', () => { for (const a of made) assert.ok(existsSync(new URL(a.src)), a.src); for (const k of ['title music', 'map of Europe, shortened']) assert.ok(CREDITS.some((c) => c[0].includes(k)), k); });
