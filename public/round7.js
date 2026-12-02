/* EDITRR round 7: the Zine tab. Fourteen print, collage and smear looks,
   written as recipes from reference images (nothing copied from them).
   They run on the finished frame, after Texture and Lo-fi. The Zine tab sits
   right after Looks, and its recipes are the first group in the Looks tab. */
(function (root) {
  'use strict';

  // ---------- basics ----------
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const mix = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const make = (w, h) => ({ w, h, d: new Uint8ClampedArray(w * h * 4) });
  const copy = img => ({ w: img.w, h: img.h, d: new Uint8ClampedArray(img.d) });
  function fill(img, c, a = 255) { const d = img.d; for (let i = 0; i < d.length; i += 4) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a; } return img; }
  function lumArr(img) {
    const n = img.w * img.h, L = new Float32Array(n), d = img.d;
    for (let i = 0; i < n; i++) L[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
    return L;
  }
  // bilinear sample (clamped edges), writes into out[0..3]
  function samp(img, x, y, out) {
    const w = img.w, h = img.h, d = img.d;
    x = clamp(x, 0, w - 1.001); y = clamp(y, 0, h - 1.001);
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
    const i00 = (y0 * w + x0) * 4, i10 = i00 + 4, i01 = i00 + w * 4, i11 = i01 + 4;
    for (let k = 0; k < 4; k++) {
      out[k] = (d[i00 + k] * (1 - fx) + d[i10 + k] * fx) * (1 - fy) + (d[i01 + k] * (1 - fx) + d[i11 + k] * fx) * fy;
    }
    return out;
  }
  // separable box blur on a Float32 single channel
  function blur1(a, w, h, r) {
    if (r < 1) return a;
    const t = new Float32Array(a.length), o = new Float32Array(a.length), n = r * 2 + 1;
    for (let y = 0; y < h; y++) {
      let s = 0; const row = y * w;
      for (let x = -r; x <= r; x++) s += a[row + clamp(x, 0, w - 1)];
      for (let x = 0; x < w; x++) { t[row + x] = s / n; s += a[row + clamp(x + r + 1, 0, w - 1)] - a[row + clamp(x - r, 0, w - 1)]; }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += t[clamp(y, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) { o[y * w + x] = s / n; s += t[clamp(y + r + 1, 0, h - 1) * w + x] - t[clamp(y - r, 0, h - 1) * w + x]; }
    }
    return o;
  }
  function blurRGB(img, r) {
    if (r < 1) return copy(img);
    const n = img.w * img.h, out = copy(img);
    for (let c = 0; c < 3; c++) {
      const a = new Float32Array(n);
      for (let i = 0; i < n; i++) a[i] = img.d[i * 4 + c];
      const b = blur1(a, img.w, img.h, r);
      for (let i = 0; i < n; i++) out.d[i * 4 + c] = b[i];
    }
    return out;
  }
  // value noise
  function noise2(seed) {
    const r = rng(seed), P = new Uint8Array(512), G = new Float32Array(256);
    for (let i = 0; i < 256; i++) { P[i] = i; G[i] = r(); }
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = P[i]; P[i] = P[j]; P[j] = t; }
    for (let i = 0; i < 256; i++) P[i + 256] = P[i];
    const v = (x, y) => G[P[(x & 255) + P[y & 255]]];
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const u = fx * fx * (3 - 2 * fx), q = fy * fy * (3 - 2 * fy);
      return mix(mix(v(xi, yi), v(xi + 1, yi), u), mix(v(xi, yi + 1), v(xi + 1, yi + 1), u), q);
    };
  }
  function grain(img, amt, seed, mono = true) {
    const r = rng(seed), d = img.d, s = amt * 255;
    for (let i = 0; i < d.length; i += 4) {
      const g = (r() + r() + r() - 1.5) * s;
      if (mono) { d[i] += g; d[i + 1] += g; d[i + 2] += g; }
      else { d[i] += g; d[i + 1] += (r() + r() + r() - 1.5) * s; d[i + 2] += (r() + r() + r() - 1.5) * s; }
    }
    return img;
  }
  // cover-crop src into a w x h box, centred on (cx,cy) in 0..1, zoom >= 1
  function crop(src, w, h, cx = 0.5, cy = 0.5, zoom = 1) {
    const out = make(w, h), s = Math.min(src.w / w, src.h / h) / zoom;
    const vw = w * s, vh = h * s;
    let x0 = cx * src.w - vw / 2, y0 = cy * src.h - vh / 2;
    x0 = clamp(x0, 0, src.w - vw); y0 = clamp(y0, 0, src.h - vh);
    const px = [0, 0, 0, 0];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      samp(src, x0 + (x + 0.5) * s - 0.5, y0 + (y + 0.5) * s - 0.5, px);
      const i = (y * w + x) * 4; out.d[i] = px[0]; out.d[i + 1] = px[1]; out.d[i + 2] = px[2]; out.d[i + 3] = 255;
    }
    return out;
  }
  // paste src at (ox,oy); optional rounded radius
  function paste(dst, src, ox, oy, rad = 0) {
    for (let y = 0; y < src.h; y++) {
      const ty = oy + y; if (ty < 0 || ty >= dst.h) continue;
      for (let x = 0; x < src.w; x++) {
        const tx = ox + x; if (tx < 0 || tx >= dst.w) continue;
        let a = 1;
        if (rad > 0) {
          const qx = Math.max(rad - x - 0.5, x + 0.5 - (src.w - rad), 0), qy = Math.max(rad - y - 0.5, y + 0.5 - (src.h - rad), 0);
          a = clamp(rad - Math.hypot(qx, qy) + 0.5, 0, 1);
          if (a <= 0) continue;
        }
        const si = (y * src.w + x) * 4, di = (ty * dst.w + tx) * 4;
        for (let k = 0; k < 3; k++) dst.d[di + k] = mix(dst.d[di + k], src.d[si + k], a);
      }
    }
  }
  function rect(img, x0, y0, w, h, c, a = 1, mode = 'normal') {
    const xa = Math.max(0, Math.round(x0)), ya = Math.max(0, Math.round(y0));
    const xb = Math.min(img.w, Math.round(x0 + w)), yb = Math.min(img.h, Math.round(y0 + h));
    for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) blendPx(img, (y * img.w + x) * 4, c, a, mode);
  }
  function blendPx(img, i, c, a, mode) {
    const d = img.d;
    for (let k = 0; k < 3; k++) {
      const b = d[i + k];
      const v = mode === 'multiply' ? b * c[k] / 255 : mode === 'screen' ? 255 - (255 - b) * (255 - c[k]) / 255 : c[k];
      d[i + k] = mix(b, v, a);
    }
  }
  // generic shape fill with 1px antialias via signed distance fn sd(x,y) (<0 inside)
  function shape(img, bx0, by0, bx1, by1, sd, c, a = 1, mode = 'normal') {
    const xa = Math.max(0, Math.floor(bx0)), ya = Math.max(0, Math.floor(by0));
    const xb = Math.min(img.w, Math.ceil(bx1)), yb = Math.min(img.h, Math.ceil(by1));
    for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) {
      const cov = clamp(0.5 - sd(x + 0.5, y + 0.5), 0, 1);
      if (cov > 0) blendPx(img, (y * img.w + x) * 4, c, a * cov, mode);
    }
  }
  function star(img, cx, cy, R, rot, c, a = 1, mode = 'normal') {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const ang = rot - Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.42 : R;
      pts.push([cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr]);
    }
    shape(img, cx - R - 2, cy - R - 2, cx + R + 2, cy + R + 2, (x, y) => polySD(pts, x, y), c, a, mode);
  }
  function polySD(p, x, y) {
    let dmin = Infinity, s = 1;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const ex = p[j][0] - p[i][0], ey = p[j][1] - p[i][1], wx = x - p[i][0], wy = y - p[i][1];
      const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
      dmin = Math.min(dmin, Math.hypot(wx - ex * t, wy - ey * t));
      const c1 = p[i][1] <= y, c2 = p[j][1] > y, c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * dmin;
  }
  const ellSD = (cx, cy, rx, ry) => (x, y) => (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry);

  // ---------- 5x7 mono font ----------
  const F = {
    '0': '01110100011001110101110011000101110', '1': '00100011000010000100001000010001110',
    '2': '01110100010000100010001000100011111', '3': '11111000100010000010000011000101110',
    '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110',
    '6': '00110010001000011110100011000101110', '7': '11111000010001000100010000100001000',
    '8': '01110100011000101110100011000101110', '9': '01110100011000101111000010001001100',
    'A': '01110100011000111111100011000110001', 'B': '11110100011000111110100011000111110',
    'C': '01110100011000010000100001000101110', 'D': '11100100101000110001100011001011100',
    'E': '11111100001000011110100001000011111', 'F': '11111100001000011110100001000010000',
    'G': '01110100011000010111100011000101111', 'H': '10001100011000111111100011000110001',
    'I': '01110001000010000100001000010001110', 'J': '00111000100001000010000101001001100',
    'K': '10001100101010011000101001001010001', 'L': '10000100001000010000100001000011111',
    'M': '10001110111010110101100011000110001', 'N': '10001100011100110101100111000110001',
    'O': '01110100011000110001100011000101110', 'P': '11110100011000111110100001000010000',
    'Q': '01110100011000110001101011001001101', 'R': '11110100011000111110101001001010001',
    'S': '01111100001000001110000010000111110', 'T': '11111001000010000100001000010000100',
    'U': '10001100011000110001100011000101110', 'V': '10001100011000110001100010101000100',
    'W': '10001100011000110101101011010101010', 'X': '10001100010101000100010101000110001',
    'Y': '10001100010101000100001000010000100', 'Z': '11111000010001000100010001000011111',
    '%': '11000110010001000100010001001100011', '.': '00000000000000000000000000110001100',
    ' ': '00000000000000000000000000000000000'
  };
  // draw text; s = pixel size of one font cell
  function text(img, str, x0, y0, s, c, a = 1, mode = 'normal', jit = null) {
    let x = x0;
    for (const ch of String(str).toUpperCase()) {
      const g = F[ch] || F[' '];
      const ox = jit ? (jit() - 0.5) * s * 0.6 : 0, oy = jit ? (jit() - 0.5) * s * 0.6 : 0;
      const ia = jit ? a * (0.55 + jit() * 0.45) : a;
      for (let r = 0; r < 7; r++) for (let q = 0; q < 5; q++) if (g[r * 5 + q] === '1') rect(img, x + q * s + ox, y0 + r * s + oy, s, s, c, ia, mode);
      x += 6 * s;
    }
  }
  const WORDS = 'THE LIGHT CAME IN LOW OVER THE WATER AND WE WAITED FOR NOTHING IN PARTICULAR A ROOM A WINDOW A LONG AFTERNOON THE SOUND OF SOMEONE TYPING IN THE NEXT ROOM SALT ON THE GLASS AND THE NIGHT STILL WARM WE MADE THE CROSSING SLOWLY'.split(' ');

  // ---------- shared looks ----------
  // halftone mask: returns Float32 coverage 0..1 (1 = ink) for darkness field D
  function halftone(D, w, h, cell, ang, gain = 1.15) {
    const out = new Float32Array(w * h), ca = Math.cos(ang), sa = Math.sin(ang);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x * ca + y * sa, v = -x * sa + y * ca;
      const cu = (Math.floor(u / cell) + 0.5) * cell, cv = (Math.floor(v / cell) + 0.5) * cell;
      const sx = clamp(Math.round(cu * ca - cv * sa), 0, w - 1), sy = clamp(Math.round(cu * sa + cv * ca), 0, h - 1);
      const dk = D[sy * w + sx];
      const rad = Math.min(cell * 0.64, cell * 0.5 * Math.sqrt(clamp(dk, 0, 1)) * gain * 1.414);
      const dist = Math.hypot(u - cu, v - cv);
      out[y * w + x] = clamp(rad - dist + 0.5, 0, 1);
    }
    return out;
  }
  function darkField(img, blurR, gamma = 1, lift = 0) {
    const L = stretch(blur1(lumArr(img), img.w, img.h, blurR), 0.02, 0.985);
    for (let i = 0; i < L.length; i++) L[i] = clamp(Math.pow(1 - clamp(L[i] + lift, 0, 1), gamma), 0, 1);
    return L;
  }
  const S = img => Math.max(img.w, img.h); // base size for scaling
  function stretch(A, lo = 0.04, hi = 0.96) {
    const t = Array.from(A.filter((_, i) => i % 7 === 0)).sort((a, b) => a - b);
    const a = t[Math.floor(t.length * lo)], b = t[Math.floor(t.length * hi)] + 1e-4;
    for (let i = 0; i < A.length; i++) A[i] = clamp((A[i] - a) / (b - a), 0, 1);
    return A;
  }

  // ---------- the looks ----------
  const LOOKS = {};

  // 01: red and yellow print blocks over a one-ink dot screen
  LOOKS.blockprint = (src, amt, seed) => {
    const r = rng(seed), { w, h } = src, out = fill(make(w, h), hex('#f4f1ea'));
    const cell = Math.max(4, S(src) / mix(150, 70, amt));
    const D = stretch(darkField(src, Math.round(cell / 3), 1));
    for (let i = 0; i < D.length; i++) D[i] = Math.pow(D[i], 1.8) * 0.88;
    const ink = hex('#141414'), red = hex('#e3271c'), yel = hex('#f6cf1d');
    // red panel on the left, a yellow block straddling the split, dots over both
    const split = w * mix(0.42, 0.62, r());
    rect(out, 0, 0, split, h, red);
    const bw = w * mix(0.16, 0.24, r()), bh = h * mix(0.35, 0.55, r());
    rect(out, split - bw * 0.5, h * mix(0.05, 0.2, r()), bw, bh, yel);
    const M = halftone(D, w, h, cell, Math.PI / 4, 1.05);
    for (let i = 0; i < w * h; i++) if (M[i] > 0) blendPx(out, i * 4, ink, M[i], 'normal');
    const q = S(src) * 0.07;
    rect(out, split + w * mix(0.05, 0.2, r()), h * mix(0.6, 0.8, r()), q, q, red);
    return grain(out, 0.04, seed + 1);
  };

  // 04: glossy black and white with spot blue stars
  LOOKS.bluestar = (src, amt, seed) => {
    const r = rng(seed), { w, h } = src, out = copy(src), L = stretch(lumArr(src), 0.01, 0.995);
    const B = blur1(L.map(v => v > 0.72 ? v : 0), w, h, Math.round(S(src) / 120));
    for (let i = 0; i < w * h; i++) {
      let v = L[i]; v = sstep(0.06, 0.94, v); v = v * v * (3 - 2 * v) * 0.35 + v * 0.65; // extra gloss curve
      v = clamp(v + B[i] * 0.35, 0, 1) * 255;
      out.d[i * 4] = v; out.d[i * 4 + 1] = v; out.d[i * 4 + 2] = v;
    }
    const blue = hex('#2f6ff2'), n = Math.round(mix(4, 9, amt));
    for (let k = 0; k < n; k++) {
      const R = S(src) * mix(0.03, 0.09, r() * r());
      star(out, w * r(), h * mix(0.1, 0.95, r()), R, (r() - 0.5) * 0.8, blue);
    }
    return grain(out, 0.025, seed + 2);
  };

  // 05: film still over a flat orange print block with a big black numeral
  LOOKS.printsplit = (src, amt, seed) => {
    const { w, h } = src, out = fill(make(w, h), hex('#ef5a1e'));
    const top = Math.round(h * 0.48);
    const im = crop(src, w, top, 0.5, 0.45);
    // warm print grade: cool shadows, hot mids
    for (let i = 0; i < im.d.length; i += 4) {
      const l = (im.d[i] * 0.3 + im.d[i + 1] * 0.59 + im.d[i + 2] * 0.11) / 255;
      im.d[i] = clamp(im.d[i] * 1.06 + 10 * (1 - l), 0, 255);
      im.d[i + 1] = clamp(im.d[i + 1] * 1.0 + 4, 0, 255);
      im.d[i + 2] = clamp(im.d[i + 2] * 0.9 + 28 * (1 - l), 0, 255);
    }
    paste(out, im, 0, 0);
    // numeral 8: two black ovals with orange counters
    const bot = h - top, cx = w * 0.5, k = Math.min(w * 0.46, bot * 0.5);
    const ink = hex('#151213'), org = hex('#ef5a1e');
    shape(out, 0, top, w, h, ellSD(cx, top + bot * 0.27, k * 0.8, bot * 0.27), ink);
    shape(out, 0, top, w, h, ellSD(cx, top + bot * 0.73, k * 1.0, bot * 0.31), ink);
    shape(out, 0, top, w, h, ellSD(cx, top + bot * 0.27, k * 0.32, bot * 0.1), org);
    shape(out, 0, top, w, h, ellSD(cx, top + bot * 0.74, k * 0.4, bot * 0.12), org);
    // the paper block gets heavy grain and specks, the photo lighter grain
    const r = rng(seed);
    for (let y = top; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, g = (r() + r() - 1) * 46 * (0.5 + amt);
      out.d[i] += g; out.d[i + 1] += g * 0.8; out.d[i + 2] += g * 0.7;
      if (r() < 0.004 * (0.5 + amt)) { const v = r() < 0.5 ? 20 : 240; out.d[i] = v; out.d[i + 1] = v * 0.4; out.d[i + 2] = v * 0.2; }
    }
    for (let y = 0; y < top; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, g = (r() + r() - 1) * 18; out.d[i] += g; out.d[i + 1] += g; out.d[i + 2] += g; }
    return out;
  };

  // 06: subject pulled into flame tongues (a liquify push along the edges)
  LOOKS.flamesmear = (src, amt, seed) => {
    const { w, h } = src, s = S(src), nT = noise2(seed), nW = noise2(seed + 7);
    // where the edges are: gradient of a soft luminance, spread out
    const L = blur1(lumArr(src), w, h, Math.max(1, Math.round(s / 160)));
    let E = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x; E[i] = Math.hypot(L[i + 1] - L[i - 1], L[i + w] - L[i - w]);
    }
    E = blur1(E, w, h, Math.max(2, Math.round(s / 24)));
    stretch(E, 0.25, 0.99);
    for (let i = 0; i < E.length; i++) E[i] = Math.pow(E[i], 0.8) * sstep(0.08, 0.3, E[i]); // reach a bit further, leave flat areas alone
    const len = s * mix(0.05, 0.15, amt), fa = 1 / (s * 0.02), fl = 1 / (s * 0.16);
    const dirA = -Math.PI * 0.18; // up and to the right, mostly sideways
    const ca = Math.cos(dirA), sa = Math.sin(dirA);
    // displacement field
    const DX = new Float32Array(w * h), DY = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, u = x * ca + y * sa, v = -x * sa + y * ca; // u along flow, v across
      const tongue = sstep(0.4, 0.72, nT(u * fl, v * fa)); // thin streams across the flow
      const wave = (nW(u * fl * 2, v * fa * 0.5) - 0.5) * 1.6;
      const m = len * E[i] * tongue;
      const a2 = dirA + wave * 0.7;
      DX[i] = Math.cos(a2) * m; DY[i] = Math.sin(a2) * m;
    }
    const sm = Math.max(1, Math.round(s / 200));
    const DXs = blur1(DX, w, h, sm), DYs = blur1(DY, w, h, sm);
    // four passes compose into long, pointed tongues
    let cur = src; const px = [0, 0, 0, 0];
    for (let pass = 0; pass < 4; pass++) {
      const out = make(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        samp(cur, x - DXs[i] * (pass + 1) / 10, y - DYs[i] * (pass + 1) / 10, px);
        out.d[i * 4] = px[0]; out.d[i * 4 + 1] = px[1]; out.d[i * 4 + 2] = px[2]; out.d[i * 4 + 3] = 255;
      }
      cur = out;
    }
    return cur;
  };

  // 07: round spotlight, typewritten text layer, hand drawn red ring
  LOOKS.spotlight = (src, amt, seed) => {
    const r = rng(seed), { w, h } = src, s = S(src), out = copy(src);
    const cx = w * mix(0.5, 0.62, r()), cy = h * mix(0.36, 0.46, r()), R = Math.min(w, h) * mix(0.46, 0.56, r());
    const L = lumArr(src);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, dd = Math.hypot(x - cx, y - cy), t = sstep(R + 1.5, R - 1.5, dd);
      // inside: lifted, slightly warm; outside: near black
      const l = L[y * w + x];
      for (let k = 0; k < 3; k++) {
        const lit = clamp(src.d[i + k] * 1.12 + 28 * (1 - l) * (k === 2 ? 0.6 : 1), 0, 255);
        out.d[i + k] = mix(14 + src.d[i + k] * 0.06, lit, t);
      }
    }
    // text layer
    const fs = Math.max(1, Math.round(s / 520)), lh = fs * 11, jit = rng(seed + 3);
    const tmp = make(w, h);
    for (let y = fs * 3, row = 0; y < h; y += lh, row++) {
      let line = '', wi = (row * 7) % WORDS.length;
      while (line.length * 6 * fs < w + 40) { line += WORDS[wi % WORDS.length] + ' '; wi++; }
      const xo = -((row * 13) % 5) * 6 * fs;
      // draw light text in the dark, dark text in the light (via two passes masked by spot)
      text(tmp, line, xo, y, fs, [255, 255, 255], 1, 'normal', jit);
    }
    for (let yy = 0; yy < h; yy++) for (let x = 0; x < w; x++) {
      const i = (yy * w + x) * 4; if (!tmp.d[i]) continue;
      const a = tmp.d[i] / 255 * mix(0.35, 0.75, amt);
      const inside = Math.hypot(x - cx, yy - cy) < R;
      blendPx(out, i, inside ? [30, 26, 22] : [205, 200, 190], a * (inside ? 0.55 : 0.6), 'normal');
    }
    // red ring, slightly wobbly
    const rx = cx - R * mix(0.25, 0.45, r()), ry = cy + R * mix(-0.05, 0.2, r()), rr = R * mix(0.18, 0.26, r()), th = Math.max(1.5, s / 400), wob = noise2(seed + 5);
    shape(out, rx - rr * 1.3, ry - rr * 1.3, rx + rr * 1.3, ry + rr * 1.3, (x, y) => {
      const a = Math.atan2(y - ry, x - rx), rad = rr * (1 + (wob(a * 2 + 10, 3) - 0.5) * 0.08);
      return Math.abs(Math.hypot(x - rx, y - ry) - rad) - th;
    }, hex('#b3261e'), 0.85);
    // two small round insets, bottom right, cool tint
    const ir = Math.min(w, h) * 0.075;
    for (let k = 0; k < 2; k++) {
      const ix = w - ir * (k === 0 ? 4.6 : 2.2), iy = h - ir * 2.2;
      const tile = crop(src, Math.round(ir * 2), Math.round(ir * 2), mix(0.3, 0.7, r()), mix(0.3, 0.6, r()), 1.6);
      for (let i = 0; i < tile.d.length; i += 4) { tile.d[i] *= 0.8; tile.d[i + 1] = tile.d[i + 1] * 0.95 + 8; tile.d[i + 2] = tile.d[i + 2] * 0.92 + 6; }
      paste(out, tile, Math.round(ix - ir), Math.round(iy - ir), Math.round(ir));
    }
    return grain(out, 0.05, seed + 9);
  };

  // 08: cream negative with positive paper strips
  LOOKS.negative = (src, amt, seed) => {
    const r = rng(seed), { w, h } = src, out = make(w, h), L = stretch(lumArr(src), 0.01, 0.99);
    const cream = hex('#efe6d2'), ink = hex('#131313');
    const tone = (v, neg) => { v = sstep(0.04, 0.96, neg ? 1 - v : v); return [mix(ink[0], cream[0], v), mix(ink[1], cream[1], v), mix(ink[2], cream[2], v)]; };
    for (let i = 0; i < w * h; i++) { const c = tone(L[i], true); out.d[i * 4] = c[0]; out.d[i * 4 + 1] = c[1]; out.d[i * 4 + 2] = c[2]; out.d[i * 4 + 3] = 255; }
    const n = 1 + Math.round(amt * 2);
    for (let k = 0; k < n; k++) {
      const sw = w * mix(0.22, 0.42, r()), sh = h * mix(0.09, 0.16, r()), sx = w * mix(0.15, 0.95, r()) - sw / 2, sy = h * mix(0.2, 0.8, r());
      for (let y = Math.max(0, sy | 0); y < Math.min(h, sy + sh); y++) for (let x = Math.max(0, sx | 0); x < Math.min(w, sx + sw); x++) {
        const i = y * w + x, c = tone(L[i] * 0.92 + 0.06, false);
        out.d[i * 4] = c[0]; out.d[i * 4 + 1] = c[1] * 0.99; out.d[i * 4 + 2] = c[2] * 0.95;
      }
    }
    return grain(out, 0.06, seed + 4);
  };

  // 09: coarse dot screen, blown highlights, a see-through yellow star
  LOOKS.dotstar = (src, amt, seed) => {
    const r = rng(seed), { w, h } = src, out = fill(make(w, h), [252, 251, 248]);
    const cell = Math.max(3, S(src) / mix(170, 90, amt));
    const D = darkField(src, Math.round(cell / 3), 0.8, 0.12);
    const M = halftone(D, w, h, cell, Math.PI / 4, 1.25);
    for (let i = 0; i < w * h; i++) {
      const m = clamp(M[i] + D[i] * 0.15, 0, 1);
      for (let k = 0; k < 3; k++) out.d[i * 4 + k] = mix(out.d[i * 4 + k], src.d[i * 4 + k] * 0.62, m);
    }
    const R = S(src) * mix(0.1, 0.14, r());
    const sx = w * mix(0.55, 0.68, r()), sy = h * mix(0.36, 0.48, r()), sr = (r() - 0.5) * 0.3;
    star(out, sx, sy, R, sr, hex('#e6dc1a'), 0.62, 'normal');
    star(out, sx, sy, R, sr, hex('#e6dc1a'), 0.75, 'multiply');
    return out;
  };

  // 10: two-ink print, off register, with a ghost exposure
  LOOKS.risoghost = (src, amt, seed) => {
    const r = rng(seed), { w, h } = src, s = S(src);
    const ghost = crop(src, w, h, mix(0.3, 0.42, r()), 0.5, mix(1.2, 1.4, r()));
    const base = copy(src);
    // double exposure (lighten-ish)
    for (let i = 0; i < base.d.length; i += 4) for (let k = 0; k < 3; k++) base.d[i + k] = mix(base.d[i + k], Math.max(base.d[i + k], ghost.d[i + k]), mix(0.35, 0.65, amt));
    const L = stretch(blur1(lumArr(base), w, h, Math.max(1, Math.round(s / 500))), 0.02, 0.98);
    const paper = hex('#eef0f6'), blue = hex('#6f8df5'), org = hex('#f0602e'), blk = hex('#1d1a2a');
    const out = fill(make(w, h), paper);
    const off = s * mix(0.004, 0.012, amt), oa = r() * 6.28, ox = Math.cos(oa) * off, oy = Math.sin(oa) * off;
    const sampleL = (x, y) => L[clamp(Math.round(y), 0, h - 1) * w + clamp(Math.round(x), 0, w - 1)];
    const R = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) { const d = base.d; R[i] = (d[i * 4] - (d[i * 4 + 2] + d[i * 4 + 1]) * 0.5) / 255; }
    const Rb = blur1(R, w, h, Math.max(1, Math.round(s / 400)));
    const Rs = Array.from(Rb.filter((_, i) => i % 11 === 0)).sort((a, b) => a - b), Rmed = Rs[Math.floor(Rs.length * 0.5)];
    for (let i = 0; i < Rb.length; i++) Rb[i] -= Rmed;
    const gr = rng(seed + 11);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, p = i * 4, n = (gr() - 0.5) * 0.07;
      // blue: everything but the brightest paper
      const lb = sampleL(x - ox, y - oy) + n;
      const b = sstep(0.92, 0.62, lb) * sstep(0.12, 0.4, lb);
      // orange: warm areas (skin), plus mids
      const lo = sampleL(x + ox, y + oy);
      const o = clamp(sstep(0.03, 0.14, Rb[i] + n * 0.3) * sstep(0.12, 0.4, lo) * sstep(0.92, 0.6, lo), 0, 1);
      // black: deep shadows
      const k = sstep(0.34, 0.1, L[i] + n);
      for (let c = 0; c < 3; c++) {
        let v = out.d[p + c];
        v = v * mix(1, blue[c] / 255, b * 0.85);
        v = v * mix(1, org[c] / 255, o * 0.92);
        v = v * mix(1, blk[c] / 255, k * 0.95);
        out.d[p + c] = v;
      }
    }
    return grain(out, 0.07, seed + 12);
  };

  // directional motion blur (for the smear grid)
  function motion(img, len, ang) {
    const out = copy(img), px = [0, 0, 0, 0], n = clamp(Math.round(len / 2), 2, 40), dx = Math.cos(ang) * len, dy = Math.sin(ang) * len;
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
      let a = 0, b = 0, c = 0;
      for (let k = 0; k < n; k++) { const t = k / (n - 1) - 0.5; samp(img, x + dx * t, y + dy * t, px); a += px[0]; b += px[1]; c += px[2]; }
      const i = (y * img.w + x) * 4; out.d[i] = a / n; out.d[i + 1] = b / n; out.d[i + 2] = c / n;
    }
    return out;
  }

  // 11: grid of smeared frames on white
  LOOKS.smeargrid = (src, amt, seed) => {
    const r = rng(seed), { w, h } = src, out = fill(make(w, h), [250, 250, 248]);
    const cols = 3, rows = 4, m = Math.round(Math.min(w, h) * 0.025), cw = Math.floor((w - m * 2) / cols), ch = Math.floor((h - m * 2) / rows);
    const tw = Math.round(cw * 0.98), th = Math.round(ch * 0.8);
    for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < cols; cx++) {
      if (r() < 0.15) continue;
      const ds = Math.min(1, 320 / Math.max(tw, th)), sw = Math.max(8, Math.round(tw * ds)), sh = Math.max(8, Math.round(th * ds));
      let t = crop(src, sw, sh, mix(0.3, 0.7, r()), mix(0.25, 0.6, r()), mix(1.1, 2.2, r()));
      t = motion(t, Math.min(sw, sh) * mix(0.05, 0.28, amt) * (0.4 + r()), r() * Math.PI);
      if (ds < 1) t = crop(t, tw, th, 0.5, 0.5, 1);
      const warm = r() < 0.5;
      for (let i = 0; i < t.d.length; i += 4) {
        if (warm) { t.d[i] = t.d[i] * 1.1 + 14; t.d[i + 1] = t.d[i + 1] * 0.95; t.d[i + 2] = t.d[i + 2] * 0.75; }
        else { t.d[i] = t.d[i] * 0.88; t.d[i + 1] = t.d[i + 1] * 0.96 + 6; t.d[i + 2] = t.d[i + 2] * 1.08 + 18; }
      }
      grain(t, 0.06, seed + ry * 9 + cx);
      paste(out, t, m + cx * cw, m + ry * ch + Math.round((r() - 0.5) * ch * 0.15));
    }
    return out;
  };

  // duotone helper
  function duo(img, dark, light, contrast = 1) {
    const L = stretch(lumArr(img), 0.02, 0.98), out = copy(img);
    for (let i = 0; i < L.length; i++) {
      const v = sstep(0.5 - 0.5 / contrast, 0.5 + 0.5 / contrast, L[i]);
      for (let k = 0; k < 3; k++) out.d[i * 4 + k] = mix(dark[k], light[k], v);
    }
    return out;
  }

  // 12: photo booth sheet, each frame a different duotone
  LOOKS.popbooth = (src, amt, seed) => {
    const r = rng(seed), { w, h } = src, out = fill(make(w, h), hex('#d9c4a1'));
    const cols = 4, rows = 4, m = Math.round(Math.min(w, h) * 0.022), g = Math.max(2, Math.round(m * 0.35));
    const cw = (w - m * 2) / cols, ch = (h - m * 2) / rows;
    const pal = ['#e9dcc3', '#e2b23a', '#b8a6dc', '#f08d6c', '#e9dcc3', '#e88ea6', '#e9dcc3'].map(hex);
    const ink = hex('#1b1716');
    const bx = (r() * (cols - 1)) | 0, by = (r() * (rows - 1)) | 0; // one big 2x2 frame
    const big = (x, y) => x >= bx && x <= bx + 1 && y >= by && y <= by + 1;
    const frame = (x0, y0, fw, fh, k, dots) => {
      const t = crop(src, Math.round(fw - g), Math.round(fh - g), 0.5, mix(0.35, 0.5, r()), mix(1, 1.25, r()));
      let tile = duo(t, ink, pal[k % pal.length], 1.25);
      if (dots) {
        const D = new Float32Array(tile.w * tile.h), L = stretch(lumArr(t), 0.02, 0.98);
        for (let i = 0; i < D.length; i++) D[i] = Math.pow(1 - L[i], 1.4);
        const M = halftone(D, tile.w, tile.h, Math.max(3, Math.min(tile.w, tile.h) / 70), Math.PI / 4);
        tile = fill(make(tile.w, tile.h), pal[k % pal.length]);
        for (let i = 0; i < M.length; i++) blendPx(tile, i * 4, ink, M[i], 'normal');
      }
      paste(out, grain(tile, 0.04, seed + k), Math.round(x0 + g / 2), Math.round(y0 + g / 2));
    };
    let k = (r() * 7) | 0;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (big(x, y)) { if (x === bx && y === by) frame(m + x * cw, m + y * ch, cw * 2, ch * 2, k++ , r() < 0.5 + amt * 0.4); continue; }
      frame(m + x * cw, m + y * ch, cw, ch, k++, r() < amt * 0.35);
    }
    return grain(out, 0.03, seed + 99);
  };

  // 13: photocopied quad, each frame a different colour drift
  LOOKS.xeroxquad = (src, amt, seed) => {
    const r = rng(seed), { w, h } = src, out = fill(make(w, h), [8, 8, 8]);
    const m = Math.round(Math.min(w, h) * 0.05), g = Math.max(1, Math.round(m * 0.04));
    const cw = Math.floor((w - m * 2 - g) / 2), ch = Math.floor((h - m * 2 - g) / 2);
    const looks = [
      d => { d[0] = d[0] * 1.08 + 10; d[2] = d[2] * 0.82; },
      d => { const l = (d[0] + d[1] + d[2]) / 3; d[0] = l * 0.72 + 60; d[1] = l * 0.76 + 68; d[2] = l * 0.62 + 140; },
      d => { const l = (d[0] + d[1] + d[2]) / 3; d[0] = l * 0.7 + 70; d[1] = l * 0.68 + 66; d[2] = l * 0.7 + 110; },
      d => { let l = (d[0] + d[1] + d[2]) / 3 / 255; l = sstep(0.1, 0.85, l) * 255; d[0] = d[1] = d[2] = l; }
    ];
    const order = [0, 1, 2, 3].sort(() => r() - 0.5);
    for (let q = 0; q < 4; q++) {
      const t = crop(src, cw, ch, mix(0.25, 0.75, r()), mix(0.25, 0.65, r()), mix(1.05, 2.0, r()));
      const tile = blurRGB(t, Math.max(1, Math.round(Math.min(cw, ch) / 400)));
      const f = looks[order[q]], px = [0, 0, 0];
      for (let i = 0; i < tile.d.length; i += 4) { px[0] = tile.d[i]; px[1] = tile.d[i + 1]; px[2] = tile.d[i + 2]; f(px); tile.d[i] = px[0]; tile.d[i + 1] = px[1]; tile.d[i + 2] = px[2]; }
      grain(tile, mix(0.06, 0.14, amt), seed + q * 31, false);
      paste(out, tile, m + (q % 2) * (cw + g), m + (q >> 1) * (ch + g));
    }
    return out;
  };

  // 14: reeded glass strips: each strip shows the scene a step further along, so the subject repeats
  LOOKS.glassstrips = (src, amt, seed) => {
    const r = rng(seed), { w, h } = src, out = copy(src), px = [0, 0, 0, 0];
    const soft = blurRGB(src, Math.max(1, Math.round(S(src) / 350)));
    const split = h * mix(0.42, 0.55, r());
    for (let band = 0; band < 2; band++) {
      const y0 = band ? Math.round(split) : 0, y1 = band ? h : Math.round(split);
      const P = band ? 5 : 4, mag = mix(0.8, 2.2, amt) * (band ? -1 : 1), base = (r() - 0.5) * w * 0.04;
      let x = 0, k = 0;
      while (x < w) {
        const sw = Math.max(4, w * mix(0.03, 0.065, r()));
        const shift = base + ((k % P) - (P - 1) / 2) * sw * mag + (r() - 0.5) * sw * 0.3, squeeze = mix(0.7, 1.0, r());
        for (let xx = Math.floor(x); xx < Math.min(w, x + sw); xx++) {
          const f = (xx - x) / sw;
          const sx = x + sw / 2 + (f - 0.5) * sw * squeeze + shift;
          const edge = Math.pow(Math.abs(f - 0.5) * 2, 8) * 14;
          for (let y = y0; y < y1; y++) {
            samp(soft, sx, y, px);
            const i = (y * w + xx) * 4;
            out.d[i] = clamp(px[0] + edge, 0, 255); out.d[i + 1] = clamp(px[1] + edge, 0, 255); out.d[i + 2] = clamp(px[2] + edge, 0, 255);
          }
        }
        x += sw; k++;
      }
    }
    // soft seam between the two rows
    const sy = Math.round(split);
    for (let y = Math.max(0, sy - 2); y < Math.min(h, sy + 2); y++) for (let x = 0; x < w; x++) blendPx(out, (y * w + x) * 4, [236, 240, 236], 0.12, 'normal');
    return grain(out, 0.025, seed + 3);
  };

  // 15: detection boxes with tinted, pixelated crops and scores
  LOOKS.scanboxes = (src, amt, seed) => {
    const r = rng(seed), { w, h } = src, s = S(src), out = copy(src);
    for (let i = 0; i < out.d.length; i += 4) for (let k = 0; k < 3; k++) out.d[i + k] = mix(out.d[i + k], 255, 0.08);
    const SL = stretch(lumArr(src), 0.02, 0.98);
    const cols = { g: hex('#22d64a'), b: hex('#3347ff'), r: hex('#ff4f5e') };
    const keys = ['g', 'g', 'g', 'b', 'b', 'r'];
    const n = Math.round(mix(6, 13, amt)), fs = Math.max(1, Math.round(s / 420)), th = Math.max(1, Math.round(s / 450));
    for (let k = 0; k < n; k++) {
      const bw = w * mix(0.14, 0.32, r()), bh = h * mix(0.1, 0.22, r());
      const tH0 = 9 * fs;
      const x0 = Math.round(clamp(w * mix(0.05, 0.95, r()) - bw / 2, 0, w - bw)), y0 = Math.round(clamp(h * mix(0.12, 0.9, r()) - bh / 2, tH0, h - bh));
      const c = cols[keys[(r() * keys.length) | 0]], blk = Math.max(2, Math.round(s / mix(260, 120, r())));
      for (let y = Math.max(0, y0); y < Math.min(h, y0 + bh); y++) for (let x = Math.max(0, x0); x < Math.min(w, x0 + bw); x++) {
        const sx = clamp(Math.floor(x / blk) * blk, 0, w - 1), sy = clamp(Math.floor(y / blk) * blk, 0, h - 1);
        const l = SL[sy * w + sx];
        const i = (y * w + x) * 4, v = sstep(0.05, 0.95, l);
        for (let q = 0; q < 3; q++) out.d[i + q] = mix(c[q] * 0.3, mix(c[q], 255, 0.6), v);
      }
      // outline
      rect(out, x0, y0, bw, th, c); rect(out, x0, y0 + bh - th, bw, th, c);
      rect(out, x0, y0, th, bh, c); rect(out, x0 + bw - th, y0, th, bh, c);
      // score tab
      const label = '0' + String(40 + ((r() * 60) | 0)).padStart(2, '0') + '%';
      const tw = label.length * 6 * fs + fs * 3, tH = 9 * fs;
      rect(out, x0, y0 - tH, Math.max(tw, bw * 0.35), tH, c);
      text(out, label, x0 + fs * 2, y0 - tH + fs, fs, [12, 12, 12]);
    }
    return out;
  };

  // 16: zoomed detail tiles in rounded frames on coloured backing
  LOOKS.tilepop = (src, amt, seed) => {
    const r = rng(seed), { w, h } = src, out = fill(make(w, h), [244, 242, 238]);
    const cols = 3, rows = Math.max(3, Math.round(3 * h / w)), cw = w / cols, ch = h / rows;
    const pal = ['#2f6fe0', '#e7b52c', '#7b3fa0', '#d9343b', '#e45ba2', '#8f6ad8'].map(hex);
    const pad = Math.round(Math.min(cw, ch) * 0.07), rad = Math.round(Math.min(cw, ch) * 0.14);
    const full = (r() * cols * rows) | 0;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const k = y * cols + x;
      rect(out, x * cw, y * ch, cw + 1, ch + 1, pal[(k + (seed % 6)) % pal.length]);
      const tw = Math.round(cw - pad * 2), th = Math.round(ch - pad * 2);
      const z = k === full ? 1 : mix(1.8, 3.2 + amt * 1.5, r());
      const t = crop(src, tw, th, mix(0.3, 0.7, r()), mix(0.22, 0.7, r()), z);
      for (let i = 0; i < t.d.length; i += 4) {
        const l = (t.d[i] + t.d[i + 1] + t.d[i + 2]) / 3;
        t.d[i] = clamp(l + (t.d[i] - l) * 1.35 + 12, 0, 255); t.d[i + 1] = clamp(l + (t.d[i + 1] - l) * 1.35 + 2, 0, 255); t.d[i + 2] = clamp(l + (t.d[i + 2] - l) * 1.25 - 10, 0, 255);
      }
      // thin dark keyline around each frame
      const kl = make(tw + 4, th + 4); fill(kl, [30, 24, 22]);
      paste(out, kl, Math.round(x * cw + pad - 2), Math.round(y * ch + pad - 2), rad + 2);
      paste(out, t, Math.round(x * cw + pad), Math.round(y * ch + pad), rad);
    }
    return grain(out, 0.035, seed + 6);
  };

  const META = [
    ['blockprint', 'Block Print', 1], ['bluestar', 'Blue Star', 4], ['printsplit', 'Print Split', 5],
    ['flamesmear', 'Flame Smear', 6], ['spotlight', 'Spotlight', 7], ['negative', 'Cream Negative', 8],
    ['dotstar', 'Dot Star', 9], ['risoghost', 'Riso Ghost', 10], ['smeargrid', 'Smear Grid', 11],
    ['popbooth', 'Pop Booth', 12], ['xeroxquad', 'Copy Quad', 13], ['glassstrips', 'Glass Strips', 14],
    ['scanboxes', 'Scan Boxes', 15], ['tilepop', 'Tile Pop', 16]
  ];
  const api = { LOOKS, META, make, crop };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.__R7FX = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* ---------- glue: a Zine tab that runs after everything else ---------- */
(() => {
'use strict';
const ED = window.__ED, FX = window.__R7FX;
if (!ED || !ED.patch || !FX) return;
const R7 = window.__R7 = {};
const GROUP = { blockprint:'Print', bluestar:'Print', printsplit:'Print', dotstar:'Print', risoghost:'Print', negative:'Print',
  spotlight:'Collage', smeargrid:'Collage', popbooth:'Collage', xeroxquad:'Collage', tilepop:'Collage', scanboxes:'Collage',
  flamesmear:'Smear', glassstrips:'Smear' };
const ORDER = ['Print', 'Collage', 'Smear'];
R7.TAB = { id:'zine', name:'Zine', p:'Print, collage and smear looks that rebuild your photo as a page. Applied last, on top of everything else.' };
R7.OPTS = [{ id:'none', g:'Print', name:'None' }];
ORDER.forEach(g => FX.META.forEach(([id, name]) => { if (GROUP[id] === g) R7.OPTS.push({ id:'z_' + id, g, name, knob:'Intensity', k:60 }); }));
const SEED = 7;
// the same looks as finished recipes, as the first group in the Looks tab
R7.LOOKS = R7.OPTS.filter(o => o.id !== 'none').map(o => ({ id:'zine_' + o.id.slice(2), g:'Zine', name:o.name, set:{ zine:[o.id, 100, 60] } }));

/* ---------- patches on top of rounds 2 and 3 ---------- */
const P7 = [
  ['cats', ',"lofi"', 'after', ',"zine"'],
  ['names', ',lofi:"Lo-fi"', 'after', ',zine:"Zine"'],
  ['opts', ',lofi:window.__ED.OPTS', 'after', ',zine:window.__R7.OPTS'],
  ['tabs', 'p:"Finished recipes. Pick one, then set its strength."}', 'after', ',window.__R7.TAB'],
  ['looks', '{id:"none",g:"Everyday",name:"None",set:{}}', 'before', '...window.__R7.LOOKS,']
];
// plain text matches: every target is either written by round 2 or sits on one line in core.js.
// The Zine tab goes right after Looks, and its recipes lead the Looks grid, so the newest looks come first.
function patch7(text) {
  let out = text;
  for (const [name, find, where, ins] of P7) {
    const parts = out.split(find);
    if (parts.length !== 2) throw new Error(`round 7 patch ${name} found ${parts.length - 1} times`);
    out = parts[0] + (where === 'after' ? find + ins : ins + find) + parts[1];
  }
  return out;
}
const pPrev = ED.patch;
ED.patch = text => {
  const r = pPrev(text);
  if (document.documentElement.dataset.round2 !== 'patched') return r;
  try { const r7 = patch7(r); document.documentElement.dataset.round7 = 'patched'; return r7; }
  catch (e) { console.error('EDITRR zine looks disabled:', e); document.documentElement.dataset.round7 = 'off'; return r; }
};

/* ---------- GPU hand-off: read the finished frame, rebuild it, draw it back ---------- */
let PG = null, PT = null, raw = null, cache = null;
const NL = String.fromCharCode(10);
function blit(gl, out, w, h, data) {
  if (!PG) {
    const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, '#version 300 es' + NL + 'in vec2 p; out vec2 vUv; void main(){ vUv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }'));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, '#version 300 es' + NL + 'precision highp float; uniform sampler2D uT; in vec2 vUv; out vec4 o; void main(){ o = vec4(texture(uT, vec2(vUv.x, 1.-vUv.y)).rgb, 1.); }'));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    PG = { p, u: gl.getUniformLocation(p, 'uT') };
    PT = gl.createTexture();
  }
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, PT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, w, h);
  gl.useProgram(PG.p); gl.uniform1i(PG.u, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
// cheap fingerprint so a re-render of the same frame reuses the last result
function sig(d) { let a = 0, b = 0; const st = Math.max(4, ((d.length / 4096) | 0) & ~3); for (let i = 0; i < d.length; i += st) { a = (a + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; b = (b * 31 + d[i + 1]) | 0; } return a + ':' + b; }
R7.run = (id, img, k) => FX.LOOKS[id](img, k, SEED); // for tests
const post2 = ED.post;
ED.post = (gl, out, w, h, split, st) => {
  post2(gl, out, w, h, split, st);
  try {
    if (split > 0 || !st || !st.zine || !st.zine.o || st.zine.o === 'none') return;
    const id = st.zine.o.slice(2), fn = FX.LOOKS[id], A = (st.zine.amt ?? 100) / 100, k = (st.zine.k ?? 60) / 100;
    if (!fn || !(A > 0)) return;
    const n = w * h * 4;
    if (!raw || raw.length !== n) raw = new Uint8Array(n);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const img = { w, h, d: new Uint8ClampedArray(n) }, row = w * 4;
    for (let y = 0; y < h; y++) img.d.set(raw.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    const key = id + '|' + Math.round(k * 100) + '|' + w + 'x' + h + '|' + sig(img.d);
    let res;
    if (cache && cache.key === key) res = cache.res;
    else { res = fn(img, k, SEED).d; cache = { key, res }; }
    let outBuf = res;
    if (A < 1) { outBuf = new Uint8ClampedArray(n); for (let i = 0; i < n; i++) outBuf[i] = img.d[i] + (res[i] - img.d[i]) * A; }
    blit(gl, out, w, h, outBuf);
  } catch (e) { console.error('zine pass', e); }
};
})();
