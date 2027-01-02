// What the game is running on. A computer gets everything as fine as it was made, a telephone or a tablet gets less to download and to draw.

/** A telephone or a tablet? `n`: navigator, `fine`: has it a mouse or a touch pad, `coarse`: is a finger its main pointer. */
export function isPhone(n, { coarse = false, fine = true } = {}) {
  if (n.userAgentData?.mobile) return true; const ua = n.userAgent || ''; if (/Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua)) return true;
  if (/Mac/.test(n.platform || ua) && n.maxTouchPoints > 1) return true; // an iPad says it is a Mac
  return coarse && !fine; // a laptop with a touch screen has a touch pad as well, and stays a computer
}
const OWN = /NVIDIA|GeForce|Quadro|RTX|GTX|Radeon (RX|Pro)|Arc\b|Apple (M\d|GPU)/i, NONE = /SwiftShader|llvmpipe|softpipe|Basic Render|\bWARP\b|Software/i;
/** Does this chip borrow the computer's own memory, or is there no chip at all? Then the same picture is drawn with lighter smoothing (view/stage.js). */
export const shares = (gl) => !OWN.test(gl);
/** What the chip is called, out of everything a browser says about it: "ANGLE (Intel, Intel(R) UHD Graphics 630 (0x00003E9B) Direct3D11 vs_5_0 ps_5_0, D3D11)". */
export const chipName = (gl) => (/^ANGLE \([^,]*, (?:ANGLE Metal Renderer: )?(.+)\)(?:, or similar)?$/.exec(gl)?.[1] ?? gl).replace(/ ?\(0x[0-9a-f]+\).*$/i, '').replace(/,? ?(Direct3D|OpenGL|Vulkan|D3D1|Unspecified|vs_).*$/, '').replace(/\((R|TM|C)\)/gi, '').replace(/\s+/g, ' ').trim() || (NONE.exec(gl)?.[0] ?? '');
/** A chip inside the processor. "Radeon RX Vega 11 Graphics" is one as well, "Radeon RX Vega" is a card; an Arc with a number of three digits is one, "Arc A770" is a card. */
const PART = /Intel (U?HD|Iris(?! Xe MAX)|Graphics|Arc (Graphics|\d{3}))|Radeon (RX )?(Vega \d+ |R\d |\d{3}M )?Graphics/i;
/** What a browser draws with: 'none' if the processor does the work of a graphics chip, 'part' for a chip inside the processor, 'card' for one of its own, and '' where the browser keeps it to itself: then the player is told nothing rather than something wrong (gpu.js).
 *  `slow`: the browser says itself that it draws slowly. Firefox without graphics acceleration still gives the name of the card. It calls many AMD cards by the name of an old one, and says so: "or similar". */
export function drawnBy(gl, slow = false) { if (slow || NONE.test(gl)) return 'none'; const n = chipName(gl); return PART.test(n) ? (/Radeon.*or similar/i.test(gl) ? '' : 'part') : OWN.test(n) ? 'card' : ''; }
/** Whose settings have to be opened. Opera, Brave and the like keep theirs where Chrome does and understand its addresses. */
export const browserOf = (ua = '') => (/Edg\//.test(ua) ? 'edge' : /Firefox\//.test(ua) ? 'firefox' : /Chrome\//.test(ua) ? 'chrome' : '');
/** How large the pictures on walls and furniture are (view/home.js), and how many of the largest may be held at once: each takes 43 MB of graphics memory.
 *  There are 30. A graphics card with memory of its own holds them all, others the ones that cover most of what one sees.
 *  `gl`: the name of the graphics chip, `size`: the largest picture it takes, `mem`: memory in GB, as far as the browser tells. */
export function finest({ phone, gl = '', size = 16384, mem = 8 }) {
  if (phone) return { fine: 1, most: 0 }; if (size < 4096 || mem < 4 || NONE.test(gl)) return { fine: 2, most: 0 };
  return { fine: 4, most: !shares(gl) ? 30 : mem < 8 ? 4 : 10 };
}
/** The same questions put to the browser. */
export const phone = () => isPhone(navigator, { coarse: matchMedia('(pointer: coarse)').matches, fine: matchMedia('(any-pointer: fine)').matches });
/** Everything the browser says about the chip it draws with. */
export function chip(renderer) { const c = renderer.getContext(), e = c.getExtension('WEBGL_debug_renderer_info'); return String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER)); }
/** Does the browser warn that it would draw slowly? It refuses a canvas that asks not to be slow. */
export function slow() { try { const c = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); c?.getExtension('WEBGL_lose_context')?.loseContext(); return !c; } catch { return false; } }
export const finestFor = (renderer, isPhoneHere) => finest({ phone: isPhoneHere, gl: chip(renderer), size: renderer.capabilities.maxTextureSize, mem: navigator.deviceMemory || 8 });
