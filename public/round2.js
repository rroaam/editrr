/* EDITRR round 2: lo-fi effect pack, prep sliders, keyframed MP4 loops. */
(() => {
"use strict";
const ED = window.__ED = {};
const $ = id => document.getElementById(id);

/* ---------- options and defaults ---------- */
const PXDEF = { black:0, white:100, gamma:50, blur:0, angle:45, dmin:0, dmax:100, pal:"mono", sort:"h" };
const PXNUM = ["black","white","gamma","blur","angle","dmin","dmax"];
ED.pxDef = () => ({ ...PXDEF });
ED.OPTS = [
  { id:"none", g:"Dither", name:"None" },
  { id:"bayer", g:"Dither", name:"Ordered Dither", knob:"Dot size", k:12 },
  { id:"floyd", g:"Dither", name:"Error Diffusion", knob:"Dot size", k:12 },
  { id:"atkinson", g:"Dither", name:"Atkinson", knob:"Dot size", k:12 },
  { id:"ascii", g:"Type & print", name:"ASCII", knob:"Cell size", k:40 },
  { id:"halftone", g:"Type & print", name:"Halftone Dots", knob:"Dot size", k:30 },
  { id:"benday", g:"Type & print", name:"Benday Dots", knob:"Dot size", k:35 },
  { id:"sort", g:"Glitch", name:"Pixel Sort", knob:"Threshold", k:45 }
];
ED.TAB = { id:"lofi", name:"Lo-fi", p:"Dithers, ASCII, print dots and pixel sorting, applied after everything else. Prep sets the tones first." };
const fxOf = id => ED.OPTS.find(o => o.id === id) || ED.OPTS[0];

/* ---------- patching the live app (exact token matches, whitespace tolerant) ---------- */
const esc = c => c.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
const rx = s => s.replace(/[\s;]+/g, "").split("").map(esc).join("[\\s;]*");
const PATCHES = [
  ["cats", 'const CATS=["lens","distort","camera","aura","light","film","grade","texture"', "§", ',"lofi"'],
  ["names", 'distort:"Distort",aura:"Aura"', "§", ',lofi:"Lo-fi"'],
  ["opts", "aura:AURA", "§", ",lofi:window.__ED.OPTS"],
  ["tabs", 'tunnel vignette."}', "§", ",window.__ED.TAB"],
  ["def", "s.aura.v={...AURA[1].v}§return s}", "", ";s.px=window.__ED.pxDef();"],
  ["clone", "n.aura.v={...s.aura.v}§return n}", "", ";n.px={...window.__ED.pxDef(),...(s.px||{})};"],
  ["post", 'U(F,"uRes",[w,h]);draw(F,out,w,h)', "§", ";window.__ED.post(gl,out,w,h,split,st)"],
  ["paint", "render(w,h,null,holding?1:0,S)", "=", "render(w,h,null,holding?1:0,window.__ED.cur(S))"],
  ["refresh", 'if(tab==="aura")syncFine()}§renderRecipe()}function renderRecipe(){', "", ";window.__ED.refresh(tab,on);"],
  ["api", "§window.auraDarkroom={", "",
   ";let __g=null;window.__ED.bind({get S(){return S},set S(v){S=v},clone:clone,changed:changed,commit:commit,schedule:schedule," +
   "queueThumbs:queueThumbs,openTab:openTab,setRange:setRange,toast:toast,crossfade:crossfade,CATS:CATS,getTab:()=>tab," +
   "exportDims:()=>outDims(),srcSize:()=>[srcW,srcH],get fileName(){return fileName},get downloads(){return downloads}," +
   "grab:(w,h,st,buf)=>{if(!__g||__g.w!==w||__g.h!==h){freeT(__g);__g=target(w,h,1)}render(w,h,__g,0,st);" +
   "const px=buf&&buf.length===w*h*4?buf:new Uint8Array(w*h*4);gl.bindFramebuffer(gl.FRAMEBUFFER,__g.f);" +
   "gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);return px}," +
   "release:(w,h)=>{freeT(__g);__g=null;dropTargets(w,h);schedule()}});"]
];
ED.patch = text => {
  let out = text;
  for (const [name, find, mode, ins] of PATCHES) {
    let re, rep;
    if (find.includes("§")) {
      const [a, b] = find.split("§");
      re = new RegExp("(" + rx(a) + ")([\\s;]*" + rx(b) + ")");
      rep = (m, x, y) => x + ins + y;
    } else if (mode === "=") {
      re = new RegExp(rx(find)); rep = () => ins;
    } else {
      re = new RegExp("(" + rx(find) + ")"); rep = (m, x) => x + ins;
    }
    const hits = out.match(new RegExp(re.source, "g"));
    if (!hits || hits.length !== 1) {
      document.documentElement.dataset.round2 = "off:" + name;
      throw new Error("patch target '" + name + "' found " + (hits ? hits.length : 0) + " times");
    }
    out = out.replace(re, rep);
  }
  document.documentElement.dataset.round2 = "patched";
  return out;
};

/* ---------- live hooks ---------- */
let api = null;
ED.override = null;
ED.cur = s => ED.override || s;

/* ---------- pixel helpers ---------- */
const INK = [19,20,23], PAPER = [240,236,227], NIGHT = [10,10,11];
const B8 = (() => { const m = new Float32Array(64); const b2 = (x, y) => ((x & 1) ^ (y & 1)) * 2 + (y & 1);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const v = b2(x >> 2, y >> 2) + 4 * b2(x >> 1, y >> 1) + 16 * b2(x, y);
    m[y * 8 + x] = (v + .5) / 64; }
  return m; })();
const lum = (r, g, b) => .2126 * r + .7152 * g + .0722 * b;
let tmpA = null;
const tmp = n => (tmpA && tmpA.length >= n) ? tmpA : (tmpA = new Uint8ClampedArray(n));

function blur1(src, dst, w, h, r, horiz) {
  const lines = horiz ? h : w, len = horiz ? w : h, step = horiz ? 4 : w * 4, inv = 1 / (2 * r + 1);
  for (let l = 0; l < lines; l++) {
    const base = horiz ? l * w * 4 : l * 4;
    for (let c = 0; c < 3; c++) {
      let s = 0;
      for (let i = -r; i <= r; i++) s += src[base + Math.min(len - 1, Math.max(0, i)) * step + c];
      for (let i = 0; i < len; i++) {
        dst[base + i * step + c] = s * inv;
        s += src[base + Math.min(len - 1, i + r + 1) * step + c] - src[base + Math.max(0, i - r) * step + c];
      }
    }
  }
}
function boxBlur(d, w, h, r, passes) {
  const t = tmp(d.length);
  for (let p = 0; p < passes; p++) { blur1(d, t, w, h, r, true); blur1(t, d, w, h, r, false); }
}
function prep(d, w, h, p) {
  if (p.blur > 0) { const r = Math.round(p.blur / 100 * Math.min(w, h) * .012); if (r >= 1) boxBlur(d, w, h, r, 2); }
  if (p.black > 0 || p.white < 100 || p.gamma !== 50) {
    const bp = p.black / 100, wp = Math.max(bp + .01, p.white / 100), g = Math.pow(2, (p.gamma - 50) / 25), lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) { const v = Math.min(1, Math.max(0, (i / 255 - bp) / (wp - bp))); lut[i] = Math.round(Math.pow(v, 1 / g) * 255); }
    for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i+1] = lut[d[i+1]]; d[i+2] = lut[d[i+2]]; }
  }
}
function cellAvg(d, w, h, cw, ch) {
  const gw = Math.ceil(w / cw), gh = Math.ceil(h / ch), a = new Float32Array(gw * gh * 3), n = new Float32Array(gw * gh);
  for (let y = 0; y < h; y++) { const gy = (y / ch) | 0;
    for (let x = 0; x < w; x++) { const gi = gy * gw + ((x / cw) | 0), i = (y * w + x) * 4;
      a[gi*3] += d[i]; a[gi*3+1] += d[i+1]; a[gi*3+2] += d[i+2]; n[gi]++; } }
  for (let i = 0; i < gw * gh; i++) { const k = 1 / (n[i] || 1); a[i*3] *= k; a[i*3+1] *= k; a[i*3+2] *= k; }
  return { gw, gh, a };
}
function fillCells(o, w, h, cw, ch, gw, colAt) {
  for (let y = 0; y < h; y++) { const gy = (y / ch) | 0;
    for (let x = 0; x < w; x++) { const c = colAt(gy * gw + ((x / cw) | 0), (x / cw) | 0, gy), i = (y * w + x) * 4;
      o[i] = c[0]; o[i+1] = c[1]; o[i+2] = c[2]; o[i+3] = 255; } }
}

/* ---------- the effects ---------- */
function fxBayer(d, o, w, h, q, p) {
  const cell = Math.max(1, Math.round(Math.min(w, h) * (.0015 + q * .012)));
  const { gw, a } = cellAvg(d, w, h, cell, cell), c3 = [0,0,0];
  fillCells(o, w, h, cell, cell, gw, (gi, gx, gy) => {
    const t = B8[(gy & 7) * 8 + (gx & 7)];
    if (p.pal === "color") { for (let j = 0; j < 3; j++) c3[j] = a[gi*3+j] / 255 > t ? 255 : 0; return c3; }
    return lum(a[gi*3], a[gi*3+1], a[gi*3+2]) / 255 > t ? PAPER : INK;
  });
}
function fxDiffuse(d, o, w, h, q, p, atk) {
  const cell = Math.max(1, Math.round(Math.min(w, h) * (.0008 + q * .008)));
  const { gw, gh, a } = cellAvg(d, w, h, cell, cell), N = gw * gh, color = p.pal === "color";
  const ch = color ? 3 : 1, v = new Float32Array(N * ch), bit = new Uint8Array(N * ch);
  for (let i = 0; i < N; i++) { if (color) { v[i*3] = a[i*3] / 255; v[i*3+1] = a[i*3+1] / 255; v[i*3+2] = a[i*3+2] / 255; } else v[i] = lum(a[i*3], a[i*3+1], a[i*3+2]) / 255; }
  const add = (x, y, c, e) => { if (x >= 0 && x < gw && y < gh) v[(y * gw + x) * ch + c] += e; };
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) for (let c = 0; c < ch; c++) {
    const k = (y * gw + x) * ch + c, old = v[k], nw = old > .5 ? 1 : 0, e = old - nw; bit[k] = nw;
    if (atk) { const f = e / 8; add(x+1,y,c,f); add(x+2,y,c,f); add(x-1,y+1,c,f); add(x,y+1,c,f); add(x+1,y+1,c,f); add(x,y+2,c,f); }
    else { add(x+1,y,c,e*7/16); add(x-1,y+1,c,e*3/16); add(x,y+1,c,e*5/16); add(x+1,y+1,c,e/16); }
  }
  const c3 = [0,0,0];
  fillCells(o, w, h, cell, cell, gw, gi => { if (color) { c3[0] = bit[gi*3] * 255; c3[1] = bit[gi*3+1] * 255; c3[2] = bit[gi*3+2] * 255; return c3; } return bit[gi] ? PAPER : INK; });
}
const RAMP = " .,:;-=+*x#%@";
const MONO = '"Geist Mono","JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace';
const ATLAS = new Map();
function atlas(cw, ch) {
  const key = cw + "x" + ch; if (ATLAS.has(key)) return ATLAS.get(key);
  const cv = document.createElement("canvas"); cv.width = cw * RAMP.length; cv.height = ch;
  const x = cv.getContext("2d", { willReadFrequently:true }); x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = `600 ${Math.max(4, Math.round(ch * .9))}px ${MONO}`;
  for (let i = 0; i < RAMP.length; i++) x.fillText(RAMP[i], i * cw + cw / 2, ch * .55);
  const id = x.getImageData(0, 0, cv.width, ch).data, m = new Uint8Array(cv.width * ch);
  for (let i = 0; i < m.length; i++) m[i] = id[i * 4 + 3];
  const r = { m, W: cv.width }; if (ATLAS.size > 12) ATLAS.clear(); ATLAS.set(key, r); return r;
}
function fxAscii(d, o, w, h, q, p) {
  const ch = Math.max(5, Math.round(Math.min(w, h) * (.006 + q * .03))), cw = Math.max(3, Math.round(ch * .6));
  const { gw, a } = cellAvg(d, w, h, cw, ch), A = atlas(cw, ch), N = RAMP.length, color = p.pal === "color";
  for (let y = 0; y < h; y++) { const gy = (y / ch) | 0, py = y - gy * ch;
    for (let x = 0; x < w; x++) { const gx = (x / cw) | 0, gi = gy * gw + gx, i = (y * w + x) * 4;
      const r = a[gi*3], g = a[gi*3+1], b = a[gi*3+2], L = Math.pow(Math.min(1, Math.max(0, (lum(r, g, b) / 255 - .06) / .82)), .75), gl = Math.min(N - 1, (L * N) | 0);
      const al = A.m[py * A.W + gl * cw + (x - gx * cw)] / 255;
      let fr = PAPER[0], fg = PAPER[1], fb = PAPER[2];
      if (color) { const k = 255 / Math.max(60, r, g, b); fr = r * k; fg = g * k; fb = b * k; }
      o[i] = NIGHT[0] + (fr - NIGHT[0]) * al; o[i+1] = NIGHT[1] + (fg - NIGHT[1]) * al; o[i+2] = NIGHT[2] + (fb - NIGHT[2]) * al; o[i+3] = 255; } }
}
const INKS = [[0,160,228],[230,0,126],[255,222,0],[226,35,26],[20,60,160],[25,25,28]];
function fxDots(d, o, w, h, q, p, benday) {
  const short = Math.min(w, h), cell = Math.max(3, short * (.006 + q * .03));
  const sb = new Uint8ClampedArray(d.length); sb.set(d); const br = Math.max(1, Math.round(cell / 2.5));
  boxBlur(sb, w, h, br, 2);
  const ang = (p.angle || 0) * Math.PI / 180, cs = Math.cos(ang), sn = Math.sin(ang);
  const rmin = Math.max(0, p.dmin) / 100 * .71, rmax = Math.max(rmin, p.dmax / 100 * .71), aa = .9 / cell;
  const memo = new Map();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x * cs + y * sn) / cell, v = (-x * sn + y * cs) / cell, iu = Math.floor(u), iv = Math.floor(v);
    const lx = u - iu - .5, ly = v - iv - .5, dist = Math.sqrt(lx * lx + ly * ly), key = (iu + 32768) * 65536 + (iv + 32768);
    let m = memo.get(key);
    if (!m) {
      const cu = iu + .5, cv = iv + .5, X = Math.min(w - 1, Math.max(0, Math.round((cu * cs - cv * sn) * cell))), Y = Math.min(h - 1, Math.max(0, Math.round((cu * sn + cv * cs) * cell)));
      const j = (Y * w + X) * 4, r = sb[j], g = sb[j+1], b = sb[j+2];
      if (!benday) { const cover = 1 - lum(r, g, b) / 255; m = { rad: cover < .004 && rmin === 0 ? -1 : rmin + (rmax - rmin) * Math.sqrt(cover), c: INK }; }
      else {
        let best = 1e12, bi = 0, bt = 0;
        for (let k = 0; k < INKS.length; k++) { const K = INKS[k], dx = PAPER[0] - K[0], dy = PAPER[1] - K[1], dz = PAPER[2] - K[2];
          let t = ((PAPER[0] - r) * dx + (PAPER[1] - g) * dy + (PAPER[2] - b) * dz) / (dx * dx + dy * dy + dz * dz);
          t = Math.min(1, Math.max(0, t));
          const er = PAPER[0] - dx * t - r, eg = PAPER[1] - dy * t - g, eb = PAPER[2] - dz * t - b, e = er * er + eg * eg + eb * eb;
          if (e < best) { best = e; bi = k; bt = t; } }
        m = { rad: bt < .004 && rmin === 0 ? -1 : rmin + (rmax - rmin) * Math.sqrt(bt), c: INKS[bi] };
      }
      memo.set(key, m);
    }
    const i = (y * w + x) * 4;
    let al = 0; if (m.rad > 0) { const t = Math.min(1, Math.max(0, (dist - (m.rad - aa)) / (2 * aa))); al = 1 - t * t * (3 - 2 * t); }
    o[i] = PAPER[0] + (m.c[0] - PAPER[0]) * al; o[i+1] = PAPER[1] + (m.c[1] - PAPER[1]) * al; o[i+2] = PAPER[2] + (m.c[2] - PAPER[2]) * al; o[i+3] = 255;
  }
}
let keyBuf = null;
function fxSort(d, o, w, h, q, p) {
  o.set(d);
  const thr = q * 255, vert = p.sort === "v", lines = vert ? w : h, len = vert ? h : w, N = w * h;
  const px = new Uint32Array(o.buffer, o.byteOffset, N), src = new Uint32Array(d.buffer, d.byteOffset, N), Lm = new Uint8Array(N);
  for (let i = 0; i < N; i++) Lm[i] = lum(d[i*4], d[i*4+1], d[i*4+2]);
  if (!keyBuf || keyBuf.length < len) keyBuf = new Uint32Array(len);
  for (let l = 0; l < lines; l++) {
    const b0 = vert ? l : l * w, st = vert ? w : 1;
    let i = 0;
    while (i < len) {
      if (Lm[b0 + i * st] < thr) { i++; continue; }
      let e = i; while (e < len && Lm[b0 + e * st] >= thr) e++;
      const n = e - i;
      if (n > 1) {
        const kb = keyBuf.subarray(0, n);
        for (let k = 0; k < n; k++) kb[k] = (Lm[b0 + (i + k) * st] << 24 | k) >>> 0;
        kb.sort();
        for (let k = 0; k < n; k++) px[b0 + (i + k) * st] = src[b0 + (i + (kb[k] & 0xffffff)) * st];
      }
      i = e;
    }
  }
}
function runFx(id, d, o, w, h, q, p) {
  if (id === "bayer") fxBayer(d, o, w, h, q, p);
  else if (id === "floyd") fxDiffuse(d, o, w, h, q, p, false);
  else if (id === "atkinson") fxDiffuse(d, o, w, h, q, p, true);
  else if (id === "ascii") fxAscii(d, o, w, h, q, p);
  else if (id === "halftone") fxDots(d, o, w, h, q, p, false);
  else if (id === "benday") fxDots(d, o, w, h, q, p, true);
  else if (id === "sort") fxSort(d, o, w, h, q, p);
  else return false;
  return true;
}

/* ---------- GPU hand-off: read the finished frame, process it, draw it back ---------- */
let PG = null, PT = null, raw = null, img = null, res = null;
function blit(gl, out, w, h, data) {
  if (!PG) {
    const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, "#version 300 es\nin vec2 p; out vec2 vUv; void main(){ vUv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }"));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, "#version 300 es\nprecision highp float; uniform sampler2D uT; in vec2 vUv; out vec4 o; void main(){ o = vec4(texture(uT, vec2(vUv.x, 1.-vUv.y)).rgb, 1.); }"));
    gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p);
    PG = { p, u: gl.getUniformLocation(p, "uT") };
    PT = gl.createTexture();
  }
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, PT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, w, h);
  gl.useProgram(PG.p); gl.uniform1i(PG.u, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
ED.post = (gl, out, w, h, split, st) => {
  try {
    if (split > 0 || !st || !st.lofi) return;
    const p = { ...PXDEF, ...(st.px || {}) }, o = fxOf(st.lofi.o), A = o.id !== "none" ? st.lofi.amt / 100 : 0;
    const prepOn = p.black > 0 || p.white < 100 || p.gamma !== 50 || p.blur > 0;
    if (!(A > 0) && !prepOn) return;
    const n = w * h * 4;
    if (!raw || raw.length !== n) { raw = new Uint8Array(n); img = new Uint8ClampedArray(n); res = new Uint8ClampedArray(n); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const row = w * 4; for (let y = 0; y < h; y++) img.set(raw.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    if (prepOn) prep(img, w, h, p);
    let outBuf = img;
    if (A > 0 && runFx(o.id, img, res, w, h, st.lofi.k / 100, p)) {
      if (A < 1) for (let i = 0; i < n; i++) res[i] = img[i] + (res[i] - img[i]) * A;
      outBuf = res;
    }
    blit(gl, out, w, h, outBuf);
  } catch (e) { console.error("lo-fi pass", e); }
};

/* ---------- UI: shared builders that reuse the app's own classes ---------- */
const el = (tag, attrs, kids) => { const n = document.createElement(tag); if (attrs) for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k === "html") n.innerHTML = v; else n.setAttribute(k, v); } (kids || []).forEach(c => n.append(c)); return n; };
function sliderRow(key, label, min, max, onInput, onChange) {
  const row = el("div", { class:"sl", "data-k":key });
  row.innerHTML = `<div class="sl-top"><label for="s-lf-${key}">${label}</label><output id="o-lf-${key}" for="s-lf-${key}"></output></div><input id="s-lf-${key}" type="range" min="${min}" max="${max}" step="1">`;
  const inp = row.querySelector("input");
  inp.addEventListener("input", () => onInput(+inp.value));
  inp.addEventListener("change", () => onChange && onChange(+inp.value));
  return row;
}
const setR = (id, v) => { const n = $(id); if (!n) return; n.value = v; const mn = +n.min || 0, mx = +n.max || 100; n.style.setProperty("--p", ((v - mn) / (mx - mn) * 100) + "%"); const out = $(id.replace("s-", "o-")); if (out) out.textContent = Math.round(v); };
function segCtl(id, opts, get, set, label) {
  const s = el("div", { class:"seg", id, role:"radiogroup", "aria-label":label });
  opts.forEach(([v, t]) => { const b = el("button", { type:"button", role:"radio", "data-v":v, text:t }); b.addEventListener("click", () => { set(v); sync(); }); s.append(b); });
  const sync = () => s.querySelectorAll("button").forEach(b => b.setAttribute("aria-checked", b.dataset.v === String(get()) ? "true" : "false"));
  s.sync = sync; sync(); return s;
}

/* ---------- Lo-fi fine-tune + prep panel ---------- */
let fine = null, fineBody = null;
const SL = {};
function pxSet(k, v) {
  if (!api) return; api.S.px = { ...PXDEF, ...(api.S.px || {}), [k]: v }; api.S.look = null;
  setR("s-lf-" + k, v); api.schedule(); api.queueThumbs();
}
function buildFine() {
  fine = el("details", { id:"lofiFine", hidden:"" });
  fine.open = true;
  fine.append(el("summary", { text:"Prep and fine-tune" }));
  fineBody = el("div", { class:"finebody", id:"lofiFineBody" });
  const grp = (t, k) => { const g = el("div", { class:"grp", text:t }); if (k) g.dataset.only = k; fineBody.append(g); return g; };
  const add = (key, label, min, max, only) => { const r = sliderRow(key, label, min, max, v => pxSet(key, v), () => api && api.commit()); if (only) r.dataset.only = only; SL[key] = r; fineBody.append(r); };
  grp("Prep · before the effect");
  add("black", "Black point", 0, 100); add("white", "White point", 0, 100); add("gamma", "Gamma", 0, 100); add("blur", "Blur", 0, 100);
  grp("Dots", "dots");
  add("angle", "Screen angle", 0, 90, "dots"); add("dmin", "Min dot size", 0, 100, "dots"); add("dmax", "Max dot size", 0, 100, "dots");
  const pg = grp("Palette", "pal");
  const pal = segCtl("lfPal", [["mono", "Ink on paper"], ["color", "Color"]], () => (api && api.S.px || PXDEF).pal, v => { pxSet("pal", v); api && api.commit(); }, "Palette");
  pal.dataset.only = "pal"; fineBody.append(pal);
  grp("Direction", "sort");
  const dir = segCtl("lfDir", [["h", "Across"], ["v", "Down"]], () => (api && api.S.px || PXDEF).sort, v => { pxSet("sort", v); api && api.commit(); }, "Sort direction");
  dir.dataset.only = "sort"; fineBody.append(dir);
  fine.append(fineBody);
  fine._segs = [pal, dir];
  const anchor = $("fine");
  if (anchor && anchor.parentNode) anchor.after(fine); else ($("current") || document.body).append(fine);
}
const ONLY = { dots:["halftone","benday"], pal:["bayer","floyd","atkinson","ascii"], sort:["sort"] };
ED.refresh = (tab) => {
  if (!fine || !api) return;
  fine.hidden = tab !== "lofi";
  if (tab !== "lofi") return;
  const p = { ...PXDEF, ...(api.S.px || {}) }, o = api.S.lofi ? api.S.lofi.o : "none";
  fineBody.querySelectorAll("[data-only]").forEach(n => { n.hidden = !ONLY[n.dataset.only].includes(o); });
  PXNUM.forEach(k => setR("s-lf-" + k, p[k]));
  fine._segs.forEach(s => s.sync());
};

/* ---------- motion: keyframes, playback, scrubbing ---------- */
const M = { keys:[], dur:4, ease:"smooth", t:0, playing:false, raf:0, t0:0 };
const EASE = { linear:u => u, smooth:u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, in:u => u * u * u, out:u => 1 - Math.pow(1 - u, 3) };
function mixState(a, b, e) {
  const n = api.clone(a), L = (x, y) => x + (y - x) * e;
  n.lookStr = L(a.lookStr, b.lookStr); n.look = e < .5 ? a.look : b.look; n.base = { ...(e < .5 ? a.base : b.base) };
  api.CATS.forEach(c => {
    const A = a[c], B = b[c];
    if (A.o === B.o) n[c] = { ...A, amt:L(A.amt, B.amt), k:L(A.k, B.k) };
    else if (e < .5) n[c] = { ...A, amt:A.amt * (1 - 2 * e) };
    else n[c] = { ...B, amt:B.amt * (2 * e - 1) };
  });
  const v = {}; Object.keys(a.aura.v).forEach(k => v[k] = L(a.aura.v[k], b.aura.v[k] ?? a.aura.v[k])); n.aura.v = v;
  const pa = { ...PXDEF, ...(a.px || {}) }, pb = { ...PXDEF, ...(b.px || {}) }, pn = { ...(e < .5 ? pa : pb) };
  PXNUM.forEach(k => pn[k] = L(pa[k], pb[k])); n.px = pn;
  return n;
}
function interp(t) {
  const K = M.keys; if (!K.length) return api.clone(api.S); if (K.length === 1) return api.clone(K[0].st);
  const D = M.dur; t = ((t % D) + D) % D;
  const i = K.findIndex(k => k.t > t);
  let a, b, ta, tb;
  if (i === -1) { a = K[K.length - 1]; b = K[0]; ta = a.t; tb = b.t + D; }
  else if (i === 0) { a = K[K.length - 1]; b = K[0]; ta = a.t - D; tb = b.t; }
  else { a = K[i - 1]; b = K[i]; ta = a.t; tb = b.t; }
  const u = tb > ta ? Math.min(1, Math.max(0, (t - ta) / (tb - ta))) : 0;
  return mixState(a.st, b.st, EASE[M.ease](u));
}
ED.interp = interp; ED.motion = M;

let bar = null, track = null, head = null, timeEl = null, keyBtn = null, delBtn = null, playBtn = null, animBtn = null;
const ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M8 5.6v12.8a.8.8 0 0 0 1.2.7l10.2-6.4a.8.8 0 0 0 0-1.4L9.2 4.9A.8.8 0 0 0 8 5.6z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>';
const near = t => M.keys.findIndex(k => Math.abs(k.t - t) < M.dur / 120 + .001);
function drawBar() {
  if (!bar) return;
  head.style.left = (M.t / M.dur * 100) + "%";
  timeEl.textContent = `${M.t.toFixed(1)} / ${M.dur} s`;
  track.querySelectorAll(".ed-key").forEach(n => n.remove());
  M.keys.forEach((k, i) => {
    const d = el("button", { type:"button", class:"ed-key" + (near(M.t) === i ? " on" : ""), "aria-label":`Keyframe at ${k.t.toFixed(1)} seconds` });
    d.style.left = (k.t / M.dur * 100) + "%";
    d.addEventListener("pointerdown", e => e.stopPropagation());
    d.addEventListener("click", e => { e.stopPropagation(); seek(k.t, true); });
    track.append(d);
  });
  const ni = near(M.t);
  keyBtn.textContent = ni >= 0 ? "Update keyframe" : "Add keyframe";
  delBtn.hidden = ni < 0;
  track.setAttribute("aria-valuenow", M.t.toFixed(2));
  animBtn.textContent = M.keys.length ? `Animate · ${M.keys.length}` : "Animate";
  syncLoopMeta();
}
function seek(t, apply) {
  M.t = Math.min(M.dur, Math.max(0, t));
  if (apply && M.keys.length && api) { api.S = interp(M.t); api.changed(); }
  drawBar();
}
function stop() {
  if (!M.playing) return;
  M.playing = false; cancelAnimationFrame(M.raf); ED.override = null;
  playBtn.innerHTML = ICON_PLAY; playBtn.setAttribute("aria-label", "Play");
  if (api && M.keys.length) { api.S = interp(M.t); api.changed(); }
}
function play() {
  if (!api) return;
  if (M.keys.length < 2) { api.toast("Add two keyframes first: set the sliders, add a keyframe, move the playhead, change them, add another."); return; }
  M.playing = true; playBtn.innerHTML = ICON_PAUSE; playBtn.setAttribute("aria-label", "Pause");
  const start = performance.now() - M.t * 1000;
  const tick = now => {
    if (!M.playing) return;
    M.t = ((now - start) / 1000) % M.dur;
    ED.override = interp(M.t); api.schedule(); drawBar();
    M.raf = requestAnimationFrame(tick);
  };
  M.raf = requestAnimationFrame(tick);
}
function buildBar() {
  const stage = document.querySelector(".stage") || ($("view") && $("view").parentNode);
  bar = el("div", { class:"ed-motion", id:"edMotion", hidden:"" });
  playBtn = el("button", { type:"button", class:"icon", id:"edPlay", "aria-label":"Play", html:ICON_PLAY });
  playBtn.addEventListener("click", () => M.playing ? stop() : play());
  track = el("div", { class:"ed-track", id:"edTrack", role:"slider", tabindex:"0", "aria-label":"Playhead", "aria-valuemin":"0", "aria-valuemax":String(M.dur) });
  head = el("div", { class:"ed-head" }); track.append(head);
  const scrub = e => { const r = track.getBoundingClientRect(); seek((e.clientX - r.left) / r.width * M.dur, true); };
  track.addEventListener("pointerdown", e => { stop(); track.setPointerCapture(e.pointerId); scrub(e); track.onpointermove = scrub; });
  ["pointerup","pointercancel","lostpointercapture"].forEach(ev => track.addEventListener(ev, () => { track.onpointermove = null; }));
  track.addEventListener("keydown", e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); stop(); seek(M.t + (e.key === "ArrowRight" ? .1 : -.1), true); } });
  timeEl = el("span", { class:"ed-time" });
  keyBtn = el("button", { type:"button", class:"btn quiet ed-addkey", id:"edKey", text:"Add keyframe" });
  keyBtn.addEventListener("click", () => {
    if (!api) return; stop();
    const i = near(M.t), st = api.clone(api.S);
    if (i >= 0) M.keys[i].st = st; else { M.keys.push({ t:M.t, st }); M.keys.sort((a, b) => a.t - b.t); }
    if (M.keys.length === 1) api.toast("Keyframe set. Move the playhead, change any slider, then add another.");
    drawBar();
  });
  delBtn = el("button", { type:"button", class:"btn quiet", id:"edDel", text:"Remove", hidden:"" });
  delBtn.addEventListener("click", () => { const i = near(M.t); if (i >= 0) { M.keys.splice(i, 1); drawBar(); } });
  const len = segCtl("edLen", [["2","2s"],["4","4s"],["6","6s"],["10","10s"]], () => String(M.dur), v => {
    const nd = +v, k = nd / M.dur; M.keys.forEach(x => x.t = Math.min(nd, x.t * k)); M.t = Math.min(nd, M.t * k); M.dur = nd;
    track.setAttribute("aria-valuemax", v); drawBar(); }, "Loop length");
  const ease = segCtl("edEase", [["linear","Linear"],["smooth","Smooth"],["in","Ease in"],["out","Ease out"]], () => M.ease, v => { M.ease = v; if (!M.playing) seek(M.t, true); }, "Easing");
  len.classList.add("ed-seg"); ease.classList.add("ed-seg");
  const row1 = el("div", { class:"ed-row" }, [playBtn, track, timeEl]);
  const row2 = el("div", { class:"ed-row ed-row2" }, [keyBtn, delBtn, el("span", { class:"ed-gap" }), len, ease]);
  bar.append(row1, row2);
  const dock = document.querySelector(".dock");
  if (dock && dock.parentNode) dock.before(bar); else if (stage) stage.append(bar);
  animBtn = el("button", { type:"button", class:"btn quiet", id:"edAnimate", text:"Animate", "aria-expanded":"false", "aria-controls":"edMotion" });
  animBtn.addEventListener("click", () => { bar.hidden = !bar.hidden; animBtn.setAttribute("aria-expanded", bar.hidden ? "false" : "true"); if (bar.hidden) stop(); drawBar(); });
  const clear = $("clear"); if (clear) clear.after(animBtn); else bar.before(animBtn);
  drawBar();
}

/* ---------- MP4 loop export ---------- */
let loopMeta = null, loopBtn = null, loopOut = null, loopVid = null, loopSave = null, loopBlob = null, loopName = "";
const FPS = 30;
function videoDims() {
  const d = api.exportDims(); let vw = d.ow, vh = d.oh;
  const s = Math.min(1, 1920 / Math.max(vw, vh), Math.sqrt(1920 * 1080 / (vw * vh)));
  vw = Math.max(2, 2 * Math.round(vw * s / 2)); vh = Math.max(2, 2 * Math.round(vh * s / 2));
  return { d, vw, vh };
}
function syncLoopMeta() {
  if (!loopMeta || !api) return;
  const ok = M.keys.length >= 2; loopBtn.disabled = !ok || ED.busy;
  if (!ok) { loopMeta.textContent = "Add two keyframes in Animate to export a loop."; return; }
  try { const { vw, vh } = videoDims(); loopMeta.textContent = `${M.dur} s · ${FPS} fps · ${vw.toLocaleString()} × ${vh.toLocaleString()} px · MP4`; } catch (e) {}
}
function buildExport() {
  const pop = $("exportPop"), save = $("save"); if (!pop) return;
  const f = el("div", { class:"field ed-loop" });
  f.append(el("span", { class:"flabel", text:"Motion loop" }));
  loopMeta = el("div", { class:"pmeta", id:"edLoopMeta" });
  loopBtn = el("button", { type:"button", class:"btn ghost wide", id:"edExport", text:"Export MP4 loop" });
  loopOut = el("div", { class:"ed-out", id:"edOut", hidden:"" });
  loopVid = el("video", { playsinline:"", muted:"", loop:"", autoplay:"", id:"edVid" }); loopVid.muted = true;
  loopSave = el("button", { type:"button", class:"btn primary wide", id:"edSave", text:"Download MP4" });
  loopOut.append(loopVid, loopSave);
  f.append(loopMeta, loopBtn, loopOut);
  (save ? save.after(f) : pop.append(f));
  loopBtn.addEventListener("click", exportLoop);
  loopSave.addEventListener("click", saveLoop);
  const exBtn = $("exportBtn"); if (exBtn) exBtn.addEventListener("click", () => setTimeout(syncLoopMeta, 0));
  ["segCrop","segSize"].forEach(id => { const s = $(id); if (s) s.addEventListener("click", () => setTimeout(syncLoopMeta, 0)); });
  syncLoopMeta();
}
async function saveLoop() {
  if (!loopBlob) return;
  const dl = api.downloads;
  try {
    let r;
    if (dl) r = await dl.save({ filename:loopName, data:loopBlob });
    else { const u = URL.createObjectURL(loopBlob), a = el("a", { href:u, download:loopName }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4e3); r = { status:"saved" }; }
    if (r && r.status === "saved") api.toast("Saved your loop.");
  } catch (e) { api.toast("The download didn't go through. Try again."); }
}
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
async function exportLoop() {
  if (!api || ED.busy || M.keys.length < 2) return;
  stop(); ED.busy = true; loopBtn.disabled = true; loopOut.hidden = true;
  const label = t => { loopBtn.textContent = t; };
  label("Rendering…");
  const { d, vw, vh } = videoDims(), k = vw / d.cw;
  const rw = Math.max(vw, Math.round(d.W * k)), rh = Math.max(vh, Math.round(d.H * k)), ox = Math.floor((rw - vw) / 2), oy = Math.floor((rh - vh) / 2);
  const N = Math.round(M.dur * FPS), cv = document.createElement("canvas"); cv.width = vw; cv.height = vh;
  const cx = cv.getContext("2d"), idata = cx.createImageData(vw, vh), buf = new Uint8Array(rw * rh * 4);
  const frameAt = i => {
    const px = api.grab(rw, rh, interp(i / FPS), buf), row = vw * 4;
    for (let y = 0; y < vh; y++) { const sr = rh - 1 - (oy + y); idata.data.set(px.subarray((sr * rw + ox) * 4, (sr * rw + ox) * 4 + row), y * row); }
    cx.putImageData(idata, 0, 0);
  };
  try {
    let blob = null, ext = "mp4";
    const cfg = await pickCodec(vw, vh);
    if (cfg) {
      const chunks = []; let desc = null, err = null;
      const enc = new VideoEncoder({
        output: (c, meta) => {
          const dc = meta && meta.decoderConfig;
          if (dc && dc.description && !desc) { const x = dc.description; desc = x instanceof ArrayBuffer ? new Uint8Array(x.slice(0)) : new Uint8Array(x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength)); }
          const b = new Uint8Array(c.byteLength); c.copyTo(b); chunks.push({ b, ts:c.timestamp, key:c.type === "key" });
        },
        error: e => { err = e; }
      });
      enc.configure(cfg);
      for (let i = 0; i < N; i++) {
        if (err) throw err;
        frameAt(i);
        const vf = new VideoFrame(cv, { timestamp:Math.round(i * 1e6 / FPS), duration:Math.round(1e6 / FPS) });
        enc.encode(vf, { keyFrame:i % FPS === 0 }); vf.close();
        while (enc.encodeQueueSize > 3) await new Promise(r => setTimeout(r, 5));
        if (i % 3 === 0) { label(`Rendering ${Math.round(i / N * 100)}%`); await nextFrame(); }
      }
      await enc.flush(); enc.close();
      if (err) throw err;
      if (!desc) throw new Error("no avcC");
      blob = muxMP4(chunks, desc, vw, vh, FPS);
    } else {
      const r = await recordFallback(cv, frameAt, N, label); blob = r.blob; ext = r.ext;
    }
    loopBlob = blob; loopName = `${api.fileName}-editrr-loop.${ext}`;
    if (loopVid.src) URL.revokeObjectURL(loopVid.src);
    loopVid.src = URL.createObjectURL(blob); loopOut.hidden = false;
    loopSave.textContent = ext === "mp4" ? "Download MP4" : "Download WebM";
    loopVid.play().catch(() => {});
    api.toast(`Loop ready: ${M.dur} s, ${vw.toLocaleString()} × ${vh.toLocaleString()}`);
  } catch (e) {
    console.error(e); api.toast("The loop couldn't be made on this device. Try a smaller width.");
  } finally {
    api.release(rw, rh); ED.busy = false; label("Export MP4 loop"); syncLoopMeta();
  }
}
async function pickCodec(w, h) {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return null;
  const bitrate = Math.round(Math.min(20e6, Math.max(4e6, w * h * FPS * .22)));
  for (const codec of ["avc1.640028","avc1.4d0028","avc1.42e028","avc1.640032","avc1.42e032"]) {
    const cfg = { codec, width:w, height:h, bitrate, framerate:FPS, avc:{ format:"avc" }, latencyMode:"realtime", bitrateMode:"variable" };
    try { const r = await VideoEncoder.isConfigSupported(cfg); if (r.supported) return r.config || cfg; } catch (e) {}
  }
  return null;
}
async function recordFallback(cv, frameAt, N, label) {
  const types = ["video/mp4;codecs=avc1","video/mp4","video/webm;codecs=vp9","video/webm"];
  const mime = typeof MediaRecorder !== "undefined" && types.find(t => MediaRecorder.isTypeSupported(t));
  if (!mime || !cv.captureStream) throw new Error("no recorder");
  const stream = cv.captureStream(0), track = stream.getVideoTracks()[0], parts = [];
  const rec = new MediaRecorder(stream, { mimeType:mime, videoBitsPerSecond:12e6 });
  rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  const done = new Promise(r => rec.onstop = r);
  frameAt(0); rec.start();
  const t0 = performance.now();
  for (let i = 0; i < N; i++) {
    frameAt(i); if (track.requestFrame) track.requestFrame();
    const wait = t0 + (i + 1) * 1000 / FPS - performance.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait)); else await nextFrame();
    if (i % 3 === 0) label(`Recording ${Math.round(i / N * 100)}%`);
  }
  rec.stop(); await done;
  return { blob:new Blob(parts, { type:mime.split(";")[0] }), ext:mime.startsWith("video/mp4") ? "mp4" : "webm" };
}

/* ---------- a small MP4 writer for one H.264 track ---------- */
function muxMP4(chunks, avcC, w, h, fps) {
  const TS = fps * 1000, DELTA = 1000, N = chunks.length;
  const enc = new TextEncoder();
  const u32 = v => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255], u16 = v => [(v >> 8) & 255, v & 255];
  const cat = parts => { let n = 0; parts.forEach(p => n += p.length); const o = new Uint8Array(n); let i = 0; parts.forEach(p => { o.set(p, i); i += p.length; }); return o; };
  const box = (type, ...parts) => { const body = cat(parts.map(p => p instanceof Uint8Array ? p : new Uint8Array(p))); return cat([new Uint8Array(u32(body.length + 8)), enc.encode(type), body]); };
  const full = (type, v, flags, ...parts) => box(type, [v, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255], ...parts);
  const MATRIX = [].concat(u32(0x10000), u32(0), u32(0), u32(0), u32(0x10000), u32(0), u32(0), u32(0), u32(0x40000000));
  const durMs = Math.round(N * 1000 / fps), mdDur = N * DELTA;
  const pts = chunks.map(c => Math.round(c.ts * TS / 1e6));
  const offs = pts.map((p, i) => p - i * DELTA), needCtts = offs.some(o => o !== 0);
  const build = mdatOff => {
    const ftypB = null;
    const mvhd = full("mvhd", 0, 0, u32(0), u32(0), u32(1000), u32(durMs), u32(0x10000), u16(0x100), new Uint8Array(10), MATRIX, new Uint8Array(24), u32(2));
    const tkhd = full("tkhd", 0, 3, u32(0), u32(0), u32(1), u32(0), u32(durMs), new Uint8Array(8), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(w << 16 >>> 0), u32(h << 16 >>> 0));
    const mdhd = full("mdhd", 0, 0, u32(0), u32(0), u32(TS), u32(mdDur), u16(0x55c4), u16(0));
    const hdlr = full("hdlr", 0, 0, u32(0), enc.encode("vide"), new Uint8Array(12), enc.encode("EDITRR video\0"));
    const vmhd = full("vmhd", 0, 1, u16(0), u16(0), u16(0), u16(0));
    const dinf = box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1)));
    const avc1 = box("avc1", new Uint8Array(6), u16(1), u16(0), u16(0), new Uint8Array(12), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(0x18), u16(0xffff), box("avcC", avcC), box("pasp", u32(1), u32(1)));
    const stsd = full("stsd", 0, 0, u32(1), avc1);
    const stts = full("stts", 0, 0, u32(1), u32(N), u32(DELTA));
    const keys = []; chunks.forEach((c, i) => { if (c.key) keys.push(i + 1); });
    const stss = full("stss", 0, 0, u32(keys.length), ...keys.map(k => new Uint8Array(u32(k))));
    const ctts = needCtts ? full("ctts", 1, 0, u32(N), ...offs.map(o => new Uint8Array([].concat(u32(1), u32(o >>> 0))))) : new Uint8Array(0);
    const stsc = full("stsc", 0, 0, u32(1), u32(1), u32(N), u32(1));
    const stsz = full("stsz", 0, 0, u32(0), u32(N), ...chunks.map(c => new Uint8Array(u32(c.b.length))));
    const stco = full("stco", 0, 0, u32(1), u32(mdatOff));
    const stbl = box("stbl", stsd, stts, ctts, stss, stsc, stsz, stco);
    const minf = box("minf", vmhd, dinf, stbl);
    const mdia = box("mdia", mdhd, hdlr, minf);
    const trak = box("trak", tkhd, mdia);
    return box("moov", mvhd, trak);
  };
  const ftyp = box("ftyp", enc.encode("isom"), u32(512), enc.encode("isomiso2avc1mp41"));
  const moovLen = build(0).length;
  const dataLen = chunks.reduce((s, c) => s + c.b.length, 0);
  const moov = build(ftyp.length + moovLen + 8);
  const mdatHead = new Uint8Array([].concat(u32(dataLen + 8), Array.from(enc.encode("mdat"))));
  return new Blob([ftyp, moov, mdatHead, ...chunks.map(c => c.b)], { type:"video/mp4" });
}
ED.muxMP4 = muxMP4;

/* ---------- styles (reuse the app's tokens, add only what's new) ---------- */
function styles() {
  const css = `
.ed-motion{display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-radius:var(--r-lg,16px);background:var(--panel,#111113)}
.ed-row{display:flex;align-items:center;gap:10px;min-width:0}
.ed-row2{flex-wrap:wrap;gap:8px}
.ed-gap{flex:1}
.ed-track{position:relative;flex:1;min-width:120px;height:32px;border-radius:999px;background:var(--raised,#1c1c1f);cursor:pointer;touch-action:none}
.ed-track:focus-visible{outline:2px solid var(--fg,#f5f5f7);outline-offset:2px}
.ed-head{position:absolute;top:5px;bottom:5px;width:2px;margin-left:-1px;border-radius:2px;background:var(--fg,#f5f5f7);pointer-events:none}
.ed-key{position:absolute;top:50%;width:11px;height:11px;margin:-5.5px 0 0 -5.5px;transform:rotate(45deg);border-radius:2px;background:var(--muted,#a1a1a6)}
.ed-key.on{background:var(--safelight,#ff453a)}
.ed-time{font-size:13px;color:var(--muted,#a1a1a6);font-variant-numeric:tabular-nums;white-space:nowrap;min-width:72px;text-align:right}
.ed-seg{min-width:0}
.ed-seg button{padding:0 10px;white-space:nowrap}
.ed-out{display:flex;flex-direction:column;gap:10px}
.ed-out video{width:100%;max-height:220px;object-fit:contain;border-radius:var(--r-sm,8px);background:#000;display:block}
#edExport{background:var(--raised2,#2a2a2e)}#edExport:hover{background:var(--line2,#3a3a3e)}#edExport:disabled{opacity:.45;pointer-events:none}
#exportPop{max-height:calc(100dvh - 96px);overflow-y:auto;overscroll-behavior:contain}
#lofiFine .seg button{padding:0 8px}
@media (min-width:901px){.secs .st:nth-child(10){grid-column:1/-1}}
@media (max-width:900px){.ed-time{min-width:0}.ed-row2 .ed-gap{display:none}.ed-row2 .ed-seg{flex:1 1 100%}}`;
  document.head.append(el("style", { id:"editrr-round2", text:css }));
}

/* ---------- start ---------- */
function build() {
  styles(); buildFine(); buildBar(); buildExport();
  window.addEventListener("keydown", e => {
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "0" && api) api.openTab("lofi");
  });
}
ED.bind = a => { api = a; drawBar(); syncLoopMeta(); };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();
