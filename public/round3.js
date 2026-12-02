/* EDITRR round 3: Styles. Drop in an inspo image, EDITRR reads its look
   (palette and tint, tone curve, contrast, saturation, grain, softness, glow,
   vignette) and saves it as your own style, built from the Aura controls.
   The inspo image is only measured. It is never drawn into the output. */
(() => {
"use strict";
const ED = window.__ED;
if (!ED || !ED.patch) return;
const E3 = window.__ED3 = {};
const $ = id => document.getElementById(id);
const KEY = "editrr.styles.v1";
const NONE = { o:"none", amt:100, k:50 };

/* ---------- storage (this device only) ---------- */
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || "null"); return d && Array.isArray(d.styles) ? d.styles.filter(ok) : []; }
  catch (e) { return []; }
}
function ok(s) { return s && typeof s.id === "string" && Array.isArray(s.ramp) && s.ramp.length >= 2 && s.v && typeof s.name === "string"; }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ v:1, styles:STY })); return true; }
  catch (e) { return false; }
}
const STY = load();
const find = id => STY.find(s => s.id === id);

/* ---------- options handed to the app ---------- */
E3.TAB = { id:"styles", name:"Styles", p:"Your own looks, read from an inspo image and saved on this device." };
E3.OPTS = [{ id:"none", name:"None" }];
let AURA = null;
const auraEntry = s => ({ id:s.id, g:"Yours", name:s.name, ramp:s.ramp.slice(), v:{ ...s.v } });
function rebuildOpts() {
  E3.OPTS.length = 1;
  STY.forEach(s => E3.OPTS.push({ id:s.id, name:s.name }));
  if (!AURA) return;
  for (let i = AURA.length - 1; i >= 0; i--) if (AURA[i].g === "Yours") AURA.splice(i, 1);
  STY.forEach(s => AURA.push(auraEntry(s)));
}
E3.attach = A => { AURA = A; rebuildOpts(); };
rebuildOpts();

/* ---------- state glue ---------- */
E3.setStyle = (s, id, amt) => {
  const prev = s.styles && find(s.styles.o);
  if (prev && prev.film && s.film && s.film.o === prev.film.o) s.film = { ...NONE };
  const st = find(id);
  if (!st) {
    if (s.aura && find(s.aura.o)) { s.aura = { ...NONE }; s.aura.v = { ...(AURA ? AURA[1].v : {}) }; }
    s.styles = { ...NONE };
    return s;
  }
  const a = amt ?? 100;
  // a style is a whole look, like the Looks tab: it starts from a clean recipe
  if (api) api.CATS.forEach(c => { if (c !== "aura") s[c] = { ...NONE }; });
  s.look = null; s.base = {};
  s.aura = { o:st.id, amt:a, k:50 }; s.aura.v = { ...st.v };
  if (st.film) s.film = { o:st.film.o, amt:Math.round(st.film.amt * a / 100), k:st.film.k };
  s.styles = { o:st.id, amt:a, k:50 };
  return s;
};
E3.sync = S => {
  if (!S) return;
  S.styles = S.aura && find(S.aura.o) ? { o:S.aura.o, amt:S.aura.amt, k:50 } : { ...NONE };
};
E3.slide = (S, which, v) => {
  if (which !== "amt") return;
  S.aura.amt = v;
  const st = find(S.styles.o);
  if (st && st.film && S.film && S.film.o === st.film.o) S.film.amt = Math.round(st.film.amt * v / 100);
};

/* ---------- patches on top of round 2 (exact token matches, whitespace tolerant) ---------- */
const esc = c => c.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
const rx = s => s.replace(/[\s;]+/g, "").split("").map(esc).join("[\\s;]*");
const P3 = [
  // [name, find, where, insert]  where: "after" | "before" | "swap"
  ["tabs", 'p:"Finished recipes. Pick one, then set its strength."}', "after", ",window.__ED3.TAB"],
  ["opts", "aura:AURA", "after", ",styles:window.__ED3.OPTS"],
  ["attach", "const AURA_SLIDERS=", "before", ";window.__ED3.attach(AURA);"],
  ["def", "s.aura.v={...AURA[1].v}", "after", ';s.styles={o:"none",amt:100,k:50}'],
  ["clone", "n.aura.v={...s.aura.v}", "after", ';n.styles={o:"none",amt:100,k:50,...(s.styles||{})}'],
  ["setopt", "function setOpt(s,cat,id,amt){", "after", 'if(cat==="styles")return window.__ED3.setStyle(s,id,amt);'],
  ["sync", "function refresh(){", "after", "window.__ED3.sync(S);"],
  ["slide", "S[tab][which]=v", "after", ';if(tab==="styles")window.__ED3.slide(S,which,v)'],
  ["fine", '$("fine").hidden=!(tab==="aura"&&on)', "swap", '$("fine").hidden=!((tab==="aura"||tab==="styles")&&on)'],
  ["finesync", 'if(tab==="aura")syncFine()', "swap", 'if(tab==="aura"||tab==="styles")syncFine()']
];
function patch3(text) {
  let out = text;
  for (const [name, find, where, ins] of P3) {
    const re = new RegExp(rx(find), "g");
    const hits = out.match(re);
    if (!hits || hits.length !== 1) throw new Error("round 3 patch '" + name + "' found " + (hits ? hits.length : 0) + " times");
    out = out.replace(new RegExp(rx(find)), m => where === "after" ? m + ins : where === "before" ? ins + m : ins);
  }
  return out;
}
const p2 = ED.patch;
ED.patch = text => {
  const r2 = p2(text);
  try { const r3 = patch3(r2); document.documentElement.dataset.round3 = "patched"; return r3; }
  catch (e) { console.error("EDITRR styles disabled:", e); document.documentElement.dataset.round3 = "off"; rebuildOpts(); return r2; }
};

/* ---------- reading a look from an image ---------- */
const lumOf = (r, g, b) => .2126 * r + .7152 * g + .0722 * b;
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hex = c => "#" + c.map(v => Math.round(clamp01(v) * 255).toString(16).padStart(2, "0")).join("");
// the Aura pass bends luminance with a soft S curve before the palette lookup; undo it
const bend = L => L + .55 * (L * L * (3 - 2 * L) - L);
function unbend(t) { let a = 0, b = 1; for (let i = 0; i < 32; i++) { const m = (a + b) / 2; if (bend(m) < t) a = m; else b = m; } return (a + b) / 2; }

function pixels(src, long) {
  const w0 = src.width, h0 = src.height, sc = Math.min(1, long / Math.max(w0, h0));
  const w = Math.max(8, Math.round(w0 * sc)), h = Math.max(8, Math.round(h0 * sc));
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const cx = cv.getContext("2d", { willReadFrequently:true });
  cx.imageSmoothingQuality = "high"; cx.drawImage(src, 0, 0, w, h);
  return { w, h, d:cx.getImageData(0, 0, w, h).data };
}

E3.analyze = function analyze(src) {
  /* palette and tone: luminance-ranked colors */
  const A = pixels(src, 512), n = A.w * A.h, d = A.d;
  const NB = 1024, cnt = new Float64Array(NB), sr = new Float64Array(NB), sg = new Float64Array(NB), sb = new Float64Array(NB), sc = new Float64Array(NB);
  const L = new Float32Array(n);
  let satSum = 0;
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const r = d[j] / 255, g = d[j + 1] / 255, b = d[j + 2] / 255, l = lumOf(r, g, b);
    L[i] = l;
    const k = Math.min(NB - 1, Math.floor(l * NB));
    const c = Math.hypot(r - l, g - l, b - l);
    cnt[k]++; sr[k] += r; sg[k] += g; sb[k] += b; sc[k] += c; satSum += c;
  }
  const cum = new Float64Array(NB + 1); for (let k = 0; k < NB; k++) cum[k + 1] = cum[k] + cnt[k];
  const lq = q => { const t = q * n; let k = 0; while (k < NB && cum[k + 1] < t) k++; return (k + .5) / NB; };
  const p01 = lq(.01), p05 = lq(.05), p25 = lq(.25), p50 = lq(.5), p75 = lq(.75), p95 = lq(.95), p99 = lq(.99);
  // mean color of the pixels whose luminance lies in [l0, l1)
  function band(l0, l1) {
    let k0 = Math.max(0, Math.floor(l0 * NB)), k1 = Math.min(NB, Math.ceil(l1 * NB)), c = 0, R = 0, G = 0, B = 0, C = 0;
    for (let k = k0; k < k1; k++) { c += cnt[k]; R += sr[k]; G += sg[k]; B += sb[k]; C += sc[k]; }
    return c ? { n:c, r:R / c, g:G / c, b:B / c, c:C / c } : null;
  }
  // the inspo's tint at a given brightness, widening the band until enough pixels answer
  function tintAt(y) {
    for (let w = .04; w < 1; w *= 1.6) { const q = band(y - w, y + w); if (q && q.n > n * .004) { const l = lumOf(q.r, q.g, q.b); return { d:[q.r - l, q.g - l, q.b - l], coh:Math.hypot(q.r - l, q.g - l, q.b - l), c:q.c }; } }
    return { d:[0, 0, 0], coh:0, c:0 };
  }
  /* tone curve: black and white points, with a hedged midtone and contrast read */
  const lo = Math.min(p01, .5), hi = Math.max(p99, lo + .2);
  const mid = clamp01((p50 - lo) / (hi - lo));
  const gam = Math.min(1.35, Math.max(.75, Math.pow(Math.log(Math.max(.05, Math.min(.95, mid))) / Math.log(.5), .4)));
  const kq = (p75 - p25) / Math.max(.05, p95 - p05);
  const con = .55 * sstep(.42, .62, kq);
  const NS = 10, ramp = [], ys = [], tints = [];
  for (let i = 0; i < NS; i++) {
    const x = unbend(i / (NS - 1));
    const y = lo + (hi - lo) * Math.pow(x + con * (x * x * (3 - 2 * x) - x), gam);
    ys.push(y); tints.push(tintAt(y).d);
  }
  const meanSat = satSum / n; // how colorful the inspo is
  /* one shared tint per brightness (a grade) or many hues (the scene's own colors)? */
  const BN = 20, bc = new Float64Array(BN), bm = new Float64Array(BN * 3);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const l = L[i], k = Math.min(BN - 1, Math.floor(l * BN));
    bc[k]++; bm[k * 3] += d[j] / 255 - l; bm[k * 3 + 1] += d[j + 1] / 255 - l; bm[k * 3 + 2] += d[j + 2] / 255 - l;
  }
  let tintMag = 0;
  for (let k = 0; k < BN; k++) if (bc[k]) { for (let c = 0; c < 3; c++) bm[k * 3 + c] /= bc[k]; tintMag += Math.hypot(bm[k * 3], bm[k * 3 + 1], bm[k * 3 + 2]) * bc[k]; }
  let resid = 0;
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const l = L[i], k = Math.min(BN - 1, Math.floor(l * BN));
    resid += Math.hypot(d[j] / 255 - l - bm[k * 3], d[j + 1] / 255 - l - bm[k * 3 + 1], d[j + 2] / 255 - l - bm[k * 3 + 2]);
  }
  tintMag /= n; resid /= n;
  const spread = resid / (tintMag + resid + 1e-6); // low = graded, high = many hues

  /* how much of the palette replaces the photo's own colors */
  const mono = meanSat < .025;
  const color = mono ? 1 : .95 - .65 * sstep(.14, .36, spread);
  // when the hues belong to the scene rather than a grade, keep only a trace of them in the palette
  const keepTint = mono ? 0 : .25 + .75 * (1 - sstep(.14, .36, spread));
  for (let i = 0; i < NS; i++) {
    const y = ys[i], t = tints[i];
    let c = [y + t[0] * keepTint, y + t[1] * keepTint, y + t[2] * keepTint].map(clamp01);
    const e = y - lumOf(c[0], c[1], c[2]); c = c.map(v => clamp01(v + e));
    ramp.push(hex(c));
  }

  /* sharpness, measured on the same 512 px copy */
  const W = A.w, H = A.h;
  const ghist = new Float64Array(256); let gN = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, gx = (L[i + 1] - L[i - 1]) / 2, gy = (L[i + W] - L[i - W]) / 2;
    const g = Math.hypot(gx, gy); ghist[Math.min(255, Math.floor(g * 512))]++; gN++;
  }
  let acc = 0, g98 = 0; for (let k = 0; k < 256; k++) { acc += ghist[k]; if (acc >= gN * .985) { g98 = k / 512; break; } }
  const range = Math.max(.08, p95 - p05);
  const sharp = g98 / range;
  const softN = 1 - sstep(.12, .32, sharp);

  /* grain, measured as fine noise in flat areas at up to 1024 px */
  const Bp = pixels(src, 1024), BW = Bp.w, BH = Bp.h, bd = Bp.d, BL = new Float32Array(BW * BH);
  for (let i = 0, j = 0; i < BL.length; i++, j += 4) BL[i] = lumOf(bd[j], bd[j + 1], bd[j + 2]) / 255;
  let rs = 0, rn = 0, ra = 0, rna = 0;
  for (let y = 2; y < BH - 2; y += 1) for (let x = 2; x < BW - 2; x += 1) {
    const i = y * BW + x;
    const m = (BL[i - 1] + BL[i + 1] + BL[i - BW] + BL[i + BW] + BL[i - BW - 1] + BL[i - BW + 1] + BL[i + BW - 1] + BL[i + BW + 1]) / 8;
    const res = BL[i] - m;
    const gx = (BL[i + 2] - BL[i - 2]) / 4, gy = (BL[i + 2 * BW] - BL[i - 2 * BW]) / 4;
    ra += res * res; rna++;
    if (Math.abs(gx) + Math.abs(gy) < .012) { rs += res * res; rn++; }
  }
  const noise = Math.sqrt(rn > rna * .03 ? rs / rn : ra / Math.max(1, rna));
  const grainN = sstep(.014, .04, noise);

  /* vignette: corners against the middle */
  let cS = 0, cN = 0, oS = 0, oN = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x + .5) / W * 2 - 1, dy = (y + .5) / H * 2 - 1, r = Math.hypot(dx, dy) / Math.SQRT2;
    if (r < .35) { cS += L[y * W + x]; cN++; } else if (r > .8) { oS += L[y * W + x]; oN++; }
  }
  const Lc = cS / Math.max(1, cN), Lo = oS / Math.max(1, oN);
  const vigN = sstep(.3, .6, (Lc - Lo) / Math.max(.06, Lc));

  /* highlights: how much glows, and whether it bleeds warm (halation) */
  let hiN = 0, ringR = 0, ringN = 0, allR = 0;
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const i = y * W + x, j = i * 4, warm = (d[j] - (d[j + 1] + d[j + 2]) / 2) / 255;
    allR += warm;
    if (L[i] > .82) { hiN++; continue; }
    if (L[i + 2] > .82 || L[i - 2] > .82 || L[i + 2 * W] > .82 || L[i - 2 * W] > .82) { ringR += warm; ringN++; }
  }
  const hiFrac = hiN / n, warmRing = ringN > n * .002 ? ringR / ringN - allR / n : 0;

  const v = {
    grain: Math.round(4 + 76 * grainN),
    fade: 0,
    soft: Math.round(6 + 44 * softN),
    glow: Math.round(8 + 52 * softN * sstep(.005, .08, hiFrac) + 10 * softN),
    halation: Math.round(60 * sstep(.02, .09, warmRing) * sstep(.002, .03, hiFrac)),
    aura: Math.round(10 + 35 * softN),
    vignette: Math.round(60 * vigN),
    halo: 0,
    ghost: 0,
    expo: 50,
    color: Math.round(color * 100),
    accent: mono ? 0 : Math.round(color > .7 ? 12 : 8)
  };
  // a vivid, many-hued inspo needs more saturation than the photo's own colors give
  let film = null;
  if (color < .6 && meanSat > .17) film = { o:"slide", amt:Math.round(15 + 45 * sstep(.17, .3, meanSat)), k:0 };
  return { ramp, v, film, stats:{ meanSat, spread, sharp, noise, vig:(Lc - Lo) / Math.max(.06, Lc), hiFrac, warmRing, lo, hi, gam, con, kq } };
};

/* small thumbnail of the inspo, only for the shelf */
function thumbOf(src) {
  const s = 160 / Math.max(src.width, src.height), w = Math.max(1, Math.round(src.width * s)), h = Math.max(1, Math.round(src.height * s));
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const cx = cv.getContext("2d"); cx.imageSmoothingQuality = "high"; cx.drawImage(src, 0, 0, w, h);
  try { return cv.toDataURL("image/jpeg", .82); } catch (e) { return ""; }
}

/* ---------- UI ---------- */
let api = null, dialog = null, pending = null, delArm = 0;
const css = `
.chip.s3add .th{display:flex;align-items:center;justify-content:center;background:transparent;border:1.5px dashed var(--line2);box-sizing:border-box;color:var(--muted);transition:border-color .15s var(--ease),color .15s var(--ease),transform .15s var(--ease)}
.chip.s3add:hover .th,.chip.s3add.over .th{border-color:var(--fg);color:var(--fg)}
.chip.s3add .th svg{width:22px;height:22px}
.chip.s3add.busy .th svg{animation:s3spin 1s linear infinite}
@keyframes s3spin{to{transform:rotate(360deg)}}
.chip .s3mini{position:absolute;right:4px;bottom:4px;width:26px;height:26px;border-radius:6px;object-fit:cover;outline:1.5px solid var(--panel)}
.s3row{flex-basis:100%;display:flex;flex-wrap:wrap;align-items:center;gap:8px 4px;border-top:1px solid var(--line);padding-top:10px}
.s3row img{width:32px;height:32px;border-radius:6px;object-fit:cover;margin-right:6px}
.s3row .s3from{font-size:13px;color:var(--muted);margin-right:auto}
.s3row .btn.quiet.s3arm{color:var(--safelight)}
.s3pop{position:fixed;top:76px;right:max(16px,calc((100vw - 1180px) / 2 + 16px));width:min(340px,calc(100vw - 32px));padding:16px;display:flex;flex-direction:column;gap:14px;z-index:35;background:var(--raised);border:1px solid var(--line2);border-radius:var(--r-md);animation:s3in .16s var(--ease)}
@keyframes s3in{from{opacity:0}to{opacity:1}}
.s3pop .s3top{display:flex;gap:12px;align-items:center}
.s3pop .s3top img{width:64px;height:64px;border-radius:8px;object-fit:cover;flex:none;background:var(--bg)}
.s3pop .s3meta{display:flex;flex-direction:column;gap:8px;min-width:0;flex:1}
.s3pop .s3sw{height:6px;border-radius:3px}
.s3pop .s3read{font-family:var(--pixel);font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--faint);line-height:1.5}
.s3pop input[type=text]{height:40px;border-radius:10px;border:1px solid var(--line2);background:var(--bg);color:var(--fg);font:15px var(--sans);padding:0 12px;outline:0}
.s3pop input[type=text]:focus{border-color:var(--fg)}
.s3pop .s3note{font-size:13px;color:var(--muted);margin:0}
.s3pop .s3btns{display:flex;flex-direction:column;align-items:center;gap:6px}
@media (max-width:760px){.current.s3on .cur-empty{flex-basis:100%}.s3row .s3from{display:none}.s3pop{top:auto;left:16px;right:16px;width:auto;bottom:calc(16px + env(safe-area-inset-bottom,0px))}}
`;
const PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const RING = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M12 3a9 9 0 109 9"/></svg>';
let fileIn = null, actRow = null, emptyText = null, fineText = null;

function grad(r) { return "linear-gradient(90deg," + r.join(",") + ")"; }
function readout(a) {
  const v = a.v, bits = [];
  bits.push(v.color >= 80 ? "Strong tint" : v.color >= 55 ? "Tint" : "Keeps colors");
  if (a.film) bits.push("More saturation");
  if (v.grain > 20) bits.push("Grain " + v.grain);
  if (v.soft > 30) bits.push("Soft " + v.soft);
  if (v.vignette > 10) bits.push("Vignette " + v.vignette);
  if (v.halation > 10) bits.push("Halation " + v.halation);
  return bits.join(" · ");
}
function cleanName(f) {
  const base = (f || "").replace(/\.[^.]+$/, "").replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!base || /^(img|image|photo|dsc|pxl|screenshot|screen shot|pasted|untitled)\b/i.test(base) || /^\d+$/.test(base)) return "Style " + (STY.length + 1);
  return base.slice(0, 40).replace(/\b\w/g, c => c.toUpperCase());
}

async function fromFile(f) {
  if (!f || !/^image\//.test(f.type)) { api.toast("That file isn't an image. Try a JPG or PNG."); return; }
  const add = document.querySelector(".chip.s3add");
  if (add) { add.classList.add("busy"); add.querySelector(".th").innerHTML = RING; add.querySelector(".nm").textContent = "Reading…"; }
  try {
    const bmp = await createImageBitmap(f, { imageOrientation:"from-image" });
    await new Promise(r => setTimeout(r, 30));
    const a = E3.analyze(bmp), thumb = thumbOf(bmp);
    bmp.close && bmp.close();
    preview({ id:"u" + Date.now().toString(36), name:cleanName(f.name), ramp:a.ramp, v:a.v, film:a.film, thumb, ts:Date.now() }, a);
  } catch (e) {
    console.error(e); api.toast("That image couldn't be read. Try a JPG or PNG.");
  } finally {
    if (add) { add.classList.remove("busy"); add.querySelector(".th").innerHTML = PLUS; add.querySelector(".nm").textContent = "Add inspo"; }
  }
}

/* try the new style on the photo while it gets a name */
function preview(st, a) {
  const before = api.clone(api.S);
  STY.push(st); rebuildOpts();
  api.crossfade(); const s = api.S; E3.setStyle(s, st.id, 100); s.look = null; api.S = s;
  api.openTab("styles"); api.schedule();
  pending = { st, before, isNew:true };
  openDialog("New style", st, a);
}
function finish(okd) {
  if (!pending) return;
  const { st, before, isNew } = pending; pending = null;
  const name = dialog.querySelector("input").value.trim().slice(0, 40);
  closeDialog();
  if (!okd) {
    if (isNew) { STY.splice(STY.indexOf(st), 1); rebuildOpts(); api.crossfade(); api.S = before; api.openTab("styles"); api.schedule(); }
    return;
  }
  st.name = name || st.name;
  rebuildOpts();
  const saved = save();
  api.openTab("styles"); api.commit();
  api.toast(saved ? (isNew ? "Saved “" + st.name + "” on this device." : "Renamed.") : "Couldn't save on this device. It stays until you close the page.");
}
function openDialog(title, st, a) {
  closeDialog();
  dialog = document.createElement("div");
  dialog.className = "s3pop"; dialog.setAttribute("role", "dialog"); dialog.setAttribute("aria-label", title);
  dialog.innerHTML = `<div class="ptitle"></div><div class="s3top"><img alt=""><div class="s3meta"><i class="s3sw"></i><div class="s3read"></div></div></div>
<div class="field"><label class="flabel" for="s3name">Name</label><input id="s3name" type="text" maxlength="40" autocomplete="off" spellcheck="false"></div>
<p class="s3note">Saved on this device. Your inspo image only sets the look and is never added to your photo.</p>
<div class="s3btns"><button class="btn primary wide" type="button" data-a="ok">Save style</button><button class="btn quiet" type="button" data-a="no">Cancel</button></div>`;
  dialog.querySelector(".ptitle").textContent = title;
  const img = dialog.querySelector("img"); if (st.thumb) img.src = st.thumb; else img.hidden = true;
  dialog.querySelector(".s3sw").style.background = grad(st.ramp);
  dialog.querySelector(".s3read").textContent = readout(a || { v:st.v, film:st.film });
  const inp = dialog.querySelector("input"); inp.value = st.name;
  if (!pending.isNew) dialog.querySelector('[data-a="ok"]').textContent = "Save name";
  dialog.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b) finish(b.dataset.a === "ok"); });
  dialog.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); finish(true); } else if (e.key === "Escape") { e.preventDefault(); finish(false); } e.stopPropagation(); });
  document.body.append(dialog);
  setTimeout(() => { inp.focus(); inp.select(); }, 30);
}
function closeDialog() { if (dialog) { dialog.remove(); dialog = null; } }

function rename(st) { pending = { st, before:null, isNew:false }; openDialog("Rename style", st, null); }
function remove(st) {
  const i = STY.indexOf(st); if (i < 0) return;
  const S = api.S, inUse = S.aura && S.aura.o === st.id;
  if (inUse) { api.crossfade(); E3.setStyle(S, "none"); S.look = null; }
  STY.splice(i, 1); rebuildOpts(); save();
  api.openTab("styles"); api.schedule(); if (inUse) api.commit();
  api.toast("Deleted “" + st.name + "”.");
}
function tweaked(st) { const v = api.S.aura.v; return Object.keys(st.v).some(k => Math.round(v[k]) !== Math.round(st.v[k])); }
function saveTweaks(st) {
  st.v = { ...api.S.aura.v }; rebuildOpts();
  api.toast(save() ? "Saved your tweaks to “" + st.name + "”." : "Couldn't save on this device.");
  api.openTab("styles");
}

function addChip() {
  const b = document.createElement("button");
  b.type = "button"; b.className = "chip s3add"; b.dataset.id = "__add";
  b.innerHTML = `<div class="th">${PLUS}</div><span class="nm">Add inspo</span>`;
  b.title = "Drop in an inspo image to make a style";
  b.addEventListener("click", () => fileIn.click());
  b.addEventListener("dragover", e => { e.preventDefault(); e.stopPropagation(); b.classList.add("over"); });
  b.addEventListener("dragleave", () => b.classList.remove("over"));
  b.addEventListener("drop", e => {
    e.preventDefault(); e.stopPropagation(); b.classList.remove("over");
    window.dispatchEvent(new Event("drop")); // let the page clear its "drop to open" state
    const f = [...(e.dataTransfer?.files || [])].find(f => f.type.startsWith("image/"));
    if (f) fromFile(f);
  });
  return b;
}
function decorate(tab, on) {
  const chips = $("chips"), cur = $("current");
  if (!actRow) {
    actRow = document.createElement("div"); actRow.className = "s3row"; actRow.hidden = true;
    actRow.innerHTML = `<img alt=""><span class="s3from">From your inspo</span><button class="btn quiet" type="button" data-a="tweak">Save tweaks</button><button class="btn quiet" type="button" data-a="rename">Rename</button><button class="btn quiet" type="button" data-a="del">Delete</button>`;
    actRow.addEventListener("click", e => {
      const b = e.target.closest("[data-a]"); if (!b) return;
      const st = find(api.S.aura.o); if (!st) return;
      if (b.dataset.a === "rename") rename(st);
      else if (b.dataset.a === "tweak") saveTweaks(st);
      else if (b.dataset.a === "del") {
        if (Date.now() - delArm < 3000) { delArm = 0; remove(st); }
        else { delArm = Date.now(); b.textContent = "Tap again to delete"; b.classList.add("s3arm");
          setTimeout(() => { b.textContent = "Delete"; b.classList.remove("s3arm"); }, 3000); }
      }
    });
    const fine = $("fine"); cur.insertBefore(actRow, fine);
    emptyText = $("curEmpty").textContent;
    fineText = $("fine").querySelector("summary").textContent;
  }
  const isS = tab === "styles";
  cur.classList.toggle("s3on", isS);
  $("curEmpty").textContent = isS ? (STY.length ? "Pick one of your styles, or add another inspo image." : "Add an inspo image. EDITRR reads its look and saves it here.") : emptyText;
  $("fine").querySelector("summary").textContent = isS ? "Fine-tune this style" : fineText;
  const st = isS && find(api.S.aura.o);
  actRow.hidden = !st;
  if (st) {
    const img = actRow.querySelector("img"); img.hidden = !st.thumb; if (st.thumb && img.src !== st.thumb) img.src = st.thumb;
    actRow.querySelector('[data-a="tweak"]').hidden = !tweaked(st);
  }
  if (isS && !chips.querySelector(".s3add")) {
    const none = chips.querySelector('.chip[data-id="none"]'); if (none) none.hidden = true;
    chips.prepend(addChip());
    chips.querySelectorAll(".chip").forEach(c => {
      const s = find(c.dataset.id); if (!s || c.querySelector(".sw")) return;
      const th = c.querySelector(".th");
      if (s.thumb) { const m = document.createElement("img"); m.className = "s3mini"; m.alt = ""; m.src = s.thumb; th.append(m); }
      const sw = document.createElement("i"); sw.className = "sw"; sw.style.background = grad(s.ramp); c.insertBefore(sw, c.querySelector(".nm"));
    });
  }
}

const b2 = ED.bind;
ED.bind = a => {
  api = a; b2(a);
  if (document.documentElement.dataset.round3 !== "patched") return;
  const st = document.createElement("style"); st.textContent = css; document.head.append(st);
  fileIn = document.createElement("input"); fileIn.type = "file"; fileIn.accept = "image/*"; fileIn.hidden = true;
  fileIn.addEventListener("change", () => { const f = fileIn.files && fileIn.files[0]; fileIn.value = ""; if (f) fromFile(f); });
  document.body.append(fileIn);
  // keep the slider input live for "Save tweaks"
  $("finebody").addEventListener("input", () => { if (api.getTab() === "styles") decorate("styles", true); });
};
const r2 = ED.refresh;
ED.refresh = (tab, on) => { r2(tab, on); if (api && actRow !== undefined && document.documentElement.dataset.round3 === "patched") { try { decorate(tab, on); } catch (e) { console.error(e); } } };
E3.list = () => STY.map(s => ({ ...s }));
})();
