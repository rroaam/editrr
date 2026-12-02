/* EDITRR round 6: real-looking wide lenses (Nov 30, 2026).
   The 14mm to 35mm presets used to bend the photo so hard that the edges were
   sampled from outside the picture, which repeated the last row of pixels as
   streaks. Now:
   - a gentle, lens-like barrel curve (strongest at 14mm, faint by 35mm)
   - an automatic crop so every output pixel comes from inside the photo,
     worked out per frame size and Amount, for every lens preset except the
     circular fisheye (whose black ring is the point)
   - lens cues: a touch of colour fringing and softness in the corners, and
     a light vignette. */
(() => {
"use strict";
const ED = window.__ED;
if (!ED || !ED.patch) return;
const E6 = window.__ED6 = {};

/* ---------- the lens mapping, mirrored from the shader ---------- */
function mapPt(ux, uy, o, k, asp, cover) {
  const cy = 0.5 + (o.cy || 0) * k;
  let x0 = (ux - 0.5) * asp[0] * cover, y0 = (uy - cy) * asp[1] * cover;
  x0 *= 1 + (o.key || 0) * k * (uy - 0.5) * 1.2;
  const a = (o.rot || 0) * k, ca = Math.cos(a), sa = Math.sin(a);
  let x1 = ca * x0 + sa * y0, y1 = -sa * x0 + ca * y0;
  const R = o.circle ? 0.5 : Math.hypot(asp[0], asp[1]) / 2;
  const r = Math.hypot(x1, y1), x = r / R;
  let g = x;
  if ((o.wide || 0) > 0) { const t = o.wide * k; g = Math.atan(x * t) / Math.atan(t); }
  if ((o.bar || 0) > 0) { const b = o.bar * k, x2 = x * x; g = x * (1 + b * x2 * (1 + 0.4 * x2)); }
  if ((o.fish || 0) > 0) g = Math.pow(g, 1 + o.fish * k);
  const s = g / Math.max(x, 1e-4) / (1 + ((o.zoom || 1) - 1) * k);
  return [x1 * s / asp[0] + 0.5, y1 * s / asp[1] + cy];
}
const EPS = 1e-4, N = 64;
function inside(o, k, asp, cover) {
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    for (const [ux, uy] of [[t, 0], [t, 1], [0, t], [1, t]]) {
      const [sx, sy] = mapPt(ux, uy, o, k, asp, cover);
      if (sx < -EPS || sx > 1 + EPS || sy < -EPS || sy > 1 + EPS) return false;
    }
  }
  return true;
}
const memo = new Map();
E6.cover = (o, k, asp) => {
  if (!o || o.circle || k <= 0) return 1;
  const key = (o.id || "") + "|" + k.toFixed(4) + "|" + asp[0].toFixed(4) + "|" + asp[1].toFixed(4);
  if (memo.has(key)) return memo.get(key);
  let c = 1;
  if (!inside(o, k, asp, 1)) {
    let lo = 0.2, hi = 1;
    for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (inside(o, k, asp, m)) lo = m; else hi = m; }
    c = lo;
  }
  if (memo.size > 400) memo.clear();
  memo.set(key, c);
  return c;
};
E6.lens = (U, D, o, k, asp) => {
  o = o || {};
  U(D, "uLBar", o.bar || 0);
  U(D, "uLCA", o.ca || 0);
  U(D, "uLSoft", o.soft || 0);
  U(D, "uLCover", E6.cover(o, k, asp));
};

/* ---------- new focal length presets ---------- */
// bar: barrel strength, ca: corner colour fringing, soft: corner softness, vig: vignette
const FOCAL = {
  "14": '{id:"14",g:"Focal length",name:"14mm",bar:.27,ca:.007,soft:.55,vig:.2}',
  "16": '{id:"16",g:"Focal length",name:"16mm",bar:.2,ca:.0055,soft:.45,vig:.16}',
  "24": '{id:"24",g:"Focal length",name:"24mm",bar:.11,ca:.0035,soft:.3,vig:.11}',
  "28": '{id:"28",g:"Focal length",name:"28mm",bar:.07,ca:.0025,soft:.22,vig:.08}',
  "35": '{id:"35",g:"Focal length",name:"35mm",bar:.04,ca:.0015,soft:.14,vig:.08}'
};

/* ---------- patches on top of rounds 2 and 3 (exact token matches, whitespace tolerant) ---------- */
const esc = c => c.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
const rx = s => s.replace(/[\s;]+/g, "").split("").map(esc).join("[\\s;]*");
const SRC_NEW =
  "vec4 SRC(vec2 u){ vec2 m = lensMap(u); if (uLAmt <= 0. || (uLCA <= 0. && uLSoft <= 0.)) return texture(uSrc, m); " +
  "vec2 q = (u-0.5)*uAsp; float e = clamp(dot(q,q)/dot(uAsp*0.5,uAsp*0.5), 0., 1.); " +
  "float bias = uLSoft*uLAmt*smoothstep(0.25, 1., e)*2.6; vec4 t = texture(uSrc, m, bias); " +
  "if (uLCA > 0.){ vec2 o = vec2(0.5, 0.5 + uLCy*uLAmt); float a = uLCA*uLAmt*e; " +
  "t.g = texture(uSrc, o+(m-o)*(1.-a*0.5), bias).g; t.b = texture(uSrc, o+(m-o)*(1.-a), bias).b; } " +
  "return t; }";
const P6 = [
  // [name, find, where, insert]  where: "after" | "before" | "swap"
  ["unis", "vec2 lensMap(vec2 u){", "before", "uniform float uLBar, uLCover, uLCA, uLSoft; "],
  ["cover", "vec2 c = (u-ctr)*uAsp;", "swap", "vec2 c = (u-ctr)*uAsp*uLCover"],
  ["barrel", "if (uLFish > 0.){ g = pow(g, 1. + uLFish*k); }", "before",
   "if (uLBar > 0.){ float b = uLBar*k; float x2 = x*x; g = x*(1. + b*x2*(1. + 0.4*x2)); } "],
  ["src", "vec4 SRC(vec2 u){ return texture(uSrc, lensMap(u)); }", "swap", SRC_NEW],
  ["set", 'U(D,"uLCy",lo2.cy||0)', "after", ";window.__ED6.lens(U,D,lo2,lA,asp)"],
  ["f14", '{id:"14",g:"Focal length",name:"14mm",wide:2,vig:.15}', "swap", FOCAL["14"]],
  ["f16", '{id:"16",g:"Focal length",name:"16mm",wide:1.6,vig:.12}', "swap", FOCAL["16"]],
  ["f24", '{id:"24",g:"Focal length",name:"24mm",wide:1,vig:.1}', "swap", FOCAL["24"]],
  ["f28", '{id:"28",g:"Focal length",name:"28mm",wide:.7,vig:.08}', "swap", FOCAL["28"]],
  ["f35", '{id:"35",g:"Focal length",name:"35mm",wide:.4,vig:.1}', "swap", FOCAL["35"]]
];
function patch6(text) {
  let out = text;
  for (const [name, find, where, ins] of P6) {
    const re = new RegExp(rx(find), "g");
    const hits = out.match(re);
    if (!hits || hits.length !== 1) throw new Error("round 6 patch '" + name + "' found " + (hits ? hits.length : 0) + " times");
    out = out.replace(new RegExp(rx(find)), m => where === "after" ? m + ins : where === "before" ? ins + m : ins);
  }
  return out;
}
const prev = ED.patch;
ED.patch = text => {
  const before = prev(text);
  try { const r = patch6(before); document.documentElement.dataset.round6 = "patched"; return r; }
  catch (e) { console.error("EDITRR lens update disabled:", e); document.documentElement.dataset.round6 = "off"; return before; }
};
})();
