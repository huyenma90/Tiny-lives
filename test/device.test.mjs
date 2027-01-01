// A computer gets the finest picture, a telephone the light one.
import test from 'node:test'; import assert from 'node:assert/strict'; import { isPhone, finest, chipName, shares } from '../js/device.js';
test('telephones and tablets are told from computers', () => {
  const win = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140 Safari/537.36', platform: 'Win32', maxTouchPoints: 0 }, mac = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605', platform: 'MacIntel', maxTouchPoints: 0 };
  assert.ok(!isPhone(win)); assert.ok(!isPhone(mac)); assert.ok(!isPhone({ ...win, maxTouchPoints: 10 }, { coarse: true, fine: true }), 'a laptop with a touch screen'); assert.ok(!isPhone({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Firefox/145' }));
  assert.ok(isPhone({ userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140 Mobile Safari/537.36' }, { coarse: true, fine: false })); assert.ok(isPhone({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Mobile/15E148' })); assert.ok(isPhone({ ...mac, maxTouchPoints: 5 }), 'an iPad calls itself a Mac'); assert.ok(isPhone({ userAgent: '', userAgentData: { mobile: true } }));
});
test('a computer takes the surfaces in the size they were made in, as many at once as its graphics card can hold', () => {
  const pc = (gl, o) => finest({ phone: false, gl, ...o }); assert.deepEqual(finest({ phone: true, gl: 'Adreno' }), { fine: 1, most: 0 }); assert.deepEqual(pc('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)'), { fine: 4, most: 30 }); assert.deepEqual(pc('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)'), { fine: 4, most: 30 });
  assert.deepEqual(pc('ANGLE (Intel, Intel(R) UHD Graphics 620)'), { fine: 4, most: 10 }); assert.equal(pc('ANGLE (Intel, UHD)', { mem: 4 }).most, 4); assert.equal(pc('SwiftShader').fine, 2); assert.equal(pc('GeForce', { size: 2048 }).fine, 2);
});
test('the chip is called by its name, and it is known whether it borrows the memory of the computer', () => {
  const uhd = 'ANGLE (Intel, Intel(R) UHD Graphics 630 (0x00003E9B) Direct3D11 vs_5_0 ps_5_0, D3D11)', quadro = 'ANGLE (NVIDIA, NVIDIA Quadro P2000 with Max-Q Design (0x00001CBA) Direct3D11 vs_5_0 ps_5_0, D3D11)';
  assert.equal(chipName(uhd), 'Intel UHD Graphics 630'); assert.equal(chipName(quadro), 'NVIDIA Quadro P2000 with Max-Q Design'); assert.equal(chipName('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)'), 'Apple M2'); assert.equal(chipName('ANGLE (NVIDIA, NVIDIA GeForce GTX 980 Direct3D11 vs_5_0 ps_5_0), or similar'), 'NVIDIA GeForce GTX 980'); assert.equal(chipName('Adreno (TM) 740'), 'Adreno 740');
  assert.ok(shares(uhd)); assert.ok(!shares(quadro)); assert.ok(shares('ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11)')); assert.ok(!shares('ANGLE (AMD, AMD Radeon RX 6600 Direct3D11)'));
});
