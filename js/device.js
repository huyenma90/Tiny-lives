// What the game is running on. A computer gets everything as fine as it was made, a telephone or a tablet gets less to download and to draw.

/** A telephone or a tablet? `n`: navigator, `fine`: has it a mouse or a touch pad, `coarse`: is a finger its main pointer. */
export function isPhone(n, { coarse = false, fine = true } = {}) {
  if (n.userAgentData?.mobile) return true; const ua = n.userAgent || ''; if (/Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua)) return true;
  if (/Mac/.test(n.platform || ua) && n.maxTouchPoints > 1) return true; // an iPad says it is a Mac
  return coarse && !fine; // a laptop with a touch screen has a touch pad as well, and stays a computer
}
/** How large the pictures on walls and furniture are (view/home.js), and how many of the largest may be held at once: each takes 44 MB of graphics memory.
 *  `gl`: the name of the graphics chip, `size`: the largest picture it takes, `mem`: memory in GB, as far as the browser tells. */
export function finest({ phone, gl = '', size = 16384, mem = 8 }) {
  if (phone) return { fine: 1, most: 0 }; if (size < 4096 || mem < 4 || /SwiftShader|llvmpipe|Basic Render/i.test(gl)) return { fine: 2, most: 0 };
  return { fine: 4, most: /NVIDIA|GeForce|Quadro|RTX|GTX|Radeon (RX|Pro)|Arc\b|Apple (M\d|GPU)/i.test(gl) ? 40 : mem < 8 ? 8 : 14 };
}
/** The same questions put to the browser. */
export const phone = () => isPhone(navigator, { coarse: matchMedia('(pointer: coarse)').matches, fine: matchMedia('(any-pointer: fine)').matches });
export function finestFor(renderer, isPhoneHere) { const c = renderer.getContext(), e = c.getExtension('WEBGL_debug_renderer_info'); return finest({ phone: isPhoneHere, gl: String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER)), size: renderer.capabilities.maxTextureSize, mem: navigator.deviceMemory || 8 }); }
