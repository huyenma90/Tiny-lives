// What the game is running on. A computer gets everything as fine as it was made, a telephone or a tablet gets less to download and to draw.

/** A telephone or a tablet? `n`: navigator, `fine`: has it a mouse or a touch pad, `coarse`: is a finger its main pointer. */
export function isPhone(n, { coarse = false, fine = true } = {}) {
  if (n.userAgentData?.mobile) return true; const ua = n.userAgent || ''; if (/Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua)) return true;
  if (/Mac/.test(n.platform || ua) && n.maxTouchPoints > 1) return true; // an iPad says it is a Mac
  return coarse && !fine; // a laptop with a touch screen has a touch pad as well, and stays a computer
}
const OWN = /NVIDIA|GeForce|Quadro|RTX|GTX|Radeon (RX|Pro)|Arc\b|Apple (M\d|GPU)/i, NONE = /SwiftShader|llvmpipe|Basic Render/i;
/** Does this chip borrow the computer's own memory, or is there no chip at all? Then the same picture is drawn with lighter smoothing (view/stage.js). */
export const shares = (gl) => !OWN.test(gl);
/** What the chip is called, out of everything a browser says about it: "ANGLE (Intel, Intel(R) UHD Graphics 630 (0x00003E9B) Direct3D11 vs_5_0 ps_5_0, D3D11)". */
export const chipName = (gl) => (/^ANGLE \([^,]*, (?:ANGLE Metal Renderer: )?(.+)\)(?:, or similar)?$/.exec(gl)?.[1] ?? gl).replace(/ ?\(0x[0-9a-f]+\).*$/i, '').replace(/,? ?(Direct3D|OpenGL|Vulkan|D3D1|Unspecified|vs_).*$/, '').replace(/\((R|TM|C)\)/gi, '').replace(/\s+/g, ' ').trim();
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
export const finestFor = (renderer, isPhoneHere) => finest({ phone: isPhoneHere, gl: chip(renderer), size: renderer.capabilities.maxTextureSize, mem: navigator.deviceMemory || 8 });
