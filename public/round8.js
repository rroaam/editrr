/* EDITRR round 8: one clear way through the effects.
   Two modes instead of twelve tabs. Looks (the default) holds the finished
   looks and your saved Styles. Build holds the parts, grouped the way a photo
   is made: Capture (Camera, Lens, Light), Develop (Film, Color, Aura) and
   Effects (Finish, Layout).
   Finish merges Texture, Lo-fi and the new Print looks into one list, one pick
   at a time. Layout merges Distort with the Collage and Smear looks.
   Duplicates are hidden from the lists only, so every old id still works.
   Like rounds 2, 3 and 7 it wires in through exact-match patches. If any
   target is missing, round 8 switches itself off and round 7 runs as before. */
(() => {
'use strict';
const ED = window.__ED, R7 = window.__R7, FX = window.__R7FX;
if (!ED || !ED.patch || !R7 || !FX) return;
const R8 = window.__R8 = {};

/* ---------- the new Print category (the six print looks move here from Zine) ---------- */
const PRINT_IDS = ['blockprint', 'bluestar', 'printsplit', 'dotstar', 'risoghost', 'negative'];
const nameOf = id => (FX.META.find(m => m[0] === id) || [id, id])[1];
R8.PRINT = [{ id:'none', g:'Print', name:'None' }].concat(PRINT_IDS.filter(id => FX.LOOKS[id]).map(id => ({ id:'z_' + id, g:'Print', name:nameOf(id), knob:'Intensity', k:60 })));
const FINISH_P = 'Print, dots, dither and pixels. One finish at a time, applied last.';
const LAYOUT_P = 'Collages, smears and warps that reshape the frame. One at a time.';
R8.PTAB = { id:'zprint', name:'Finish', p:FINISH_P };

/* ---------- sections ---------- */
// a section is what the nav shows. Most are one category; Finish and Layout merge several.
const SECTIONS = [
  { id:'looks', mode:'looks', cats:['looks'] },
  { id:'styles', mode:'looks', cats:['styles'] },
  { id:'camera', mode:'build', cap:'Capture', cats:['camera'] },
  { id:'lens', mode:'build', cats:['lens'] },
  { id:'light', mode:'build', cats:['light'] },
  { id:'film', mode:'build', cap:'Develop', cats:['film'] },
  { id:'grade', mode:'build', cats:['grade'] },
  { id:'aura', mode:'build', cats:['aura'] },
  { id:'finish', mode:'build', cap:'Effects', label:'Finish', cats:['zprint', 'texture', 'lofi'] },
  { id:'layout', mode:'build', label:'Layout', cats:['zine', 'distort'] }
];
// the order and groups inside the merged lists. '*' takes the rest of that category.
const LISTS = {
  finish: [
    ['Print', [['zprint', '*']]],
    ['Dots & screens', [['texture', 'halftone'], ['texture', 'cmyk'], ['texture', 'riso'], ['lofi', 'benday'], ['texture', 'lines'], ['texture', 'stipple'], ['texture', 'poster']]],
    ['Dither & pixels', [['lofi', 'bayer'], ['lofi', 'floyd'], ['lofi', 'atkinson'], ['texture', 'pixel'], ['texture', 'gameboy'], ['texture', 'crt']]],
    ['Type & glitch', [['lofi', 'ascii'], ['lofi', 'sort']]]
  ],
  layout: [
    [null, [['zine', '*']]],
    ['Warp', [['distort', '*']]]
  ]
};
// near-duplicates stay valid (old looks and undo still use them) but leave the lists
const HIDDEN = { texture:['dither', 'cdither'], lofi:['halftone'], distort:['glass'] };
const hidden = (c, id) => (HIDDEN[c] || []).includes(id);

let live = SECTIONS, OPTS = null;
const secOfCat = c => live.find(s => s.cats.includes(c));
const merged = s => s && s.cats.length > 1;

/* ---------- hooks called from the patched core ---------- */
R8.init = (TABS, CAT_NAME) => {
  const has = id => TABS.some(t => t.id === id);
  live = SECTIONS.map(s => ({ ...s, cats:s.cats.filter(has) })).filter(s => s.cats.length);
  TABS.forEach(t => {
    const s = secOfCat(t.id);
    if (s && s.id === 'finish') { t.name = 'Finish'; t.p = FINISH_P; }
    if (s && s.id === 'layout') { t.name = 'Layout'; t.p = LAYOUT_P; }
  });
  ['zprint', 'texture', 'lofi'].forEach(c => { if (CAT_NAME[c]) CAT_NAME[c] = 'Finish'; });
  ['zine', 'distort'].forEach(c => { if (CAT_NAME[c]) CAT_NAME[c] = 'Layout'; });
};

// the chips for the open tab. Merged sections get one list with group headers.
R8.items = (tab, opts, S) => {
  OPTS = opts;
  const sec = secOfCat(tab);
  if (!merged(sec)) return (opts[tab] || []).filter(o => !hidden(tab, o.id) || (S[tab] && S[tab].o === o.id));
  const out = [], seen = new Set();
  const add = (c, o, g) => {
    const key = c + ':' + o.id;
    if (o.id === 'none' || seen.has(key)) return;
    if (hidden(c, o.id) && !(S[c] && S[c].o === o.id)) return;
    seen.add(key);
    out.push({ ...o, id:key, g:g || o.g || 'More', _cat:c, _id:o.id });
  };
  (LISTS[sec.id] || []).forEach(([g, list]) => list.forEach(([c, id]) => {
    if (!sec.cats.includes(c) || !opts[c]) return;
    if (id === '*') opts[c].forEach(o => add(c, o, g));
    else { const o = opts[c].find(x => x.id === id); if (o) add(c, o, g); }
  }));
  sec.cats.forEach(c => (opts[c] || []).forEach(o => add(c, o, 'More')));
  out.unshift({ id:'none', g:out.length ? out[0].g : '', name:'None' });
  return out;
};

// which chip is pressed
R8.sel = (tab, S) => {
  if (tab === 'looks') return S.look || 'none';
  const sec = secOfCat(tab);
  if (!merged(sec)) return S[tab] ? S[tab].o : 'none';
  const c = sec.cats.find(x => S[x] && S[x].o !== 'none');
  return c ? c + ':' + S[c].o : 'none';
};

// one pick per merged section: picking clears the others and moves to that category
R8.pick = (id, S, tab, setTab, setOpt) => {
  if (tab === 'looks') return id;
  const sec = secOfCat(tab);
  if (!merged(sec)) return id;
  let c = tab, x = id;
  const i = id.indexOf(':');
  if (i > 0) { c = id.slice(0, i); x = id.slice(i + 1); }
  if (!sec.cats.includes(c)) return id;
  sec.cats.forEach(m => { if ((x === 'none' || m !== c) && S[m] && S[m].o !== 'none') setOpt(S, m, 'none'); });
  if (c !== tab) setTab(c);
  return x;
};

// the state a chip's thumbnail previews
R8.thumb = (s, cat, o, setOpt) => {
  const sec = secOfCat(cat);
  if (o._cat) {
    sec.cats.forEach(m => { if (m !== o._cat && s[m] && s[m].o !== 'none') setOpt(s, m, 'none'); });
    if (s[o._cat].o !== o._id) setOpt(s, o._cat, o._id);
  } else if (merged(sec) && o.id === 'none') {
    sec.cats.forEach(m => { if (s[m] && s[m].o !== 'none') setOpt(s, m, 'none'); });
  } else if (s[cat].o !== o.id) setOpt(s, cat, o.id);
  return s;
};

/* ---------- the nav ---------- */
let ctx = null, lastBuild = null, lastLooks = 'looks', lastTab = null, actions = [];
const CHEV = dir => '<svg aria-hidden="true" viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' + (dir > 0 ? 'M4.5 2.5L8 6l-3.5 3.5' : 'M7.5 2.5L4 6l3.5 3.5') + '"/></svg>';
const secOnOf = (s, c) => s.cats.some(x => c.secOn(x));
const realTab = (s, c) => {
  if (!merged(s)) return s.cats[0];
  return s.cats.find(x => c.secOn(x)) || s.cats[0];
};
function labelOf(s, TABS) {
  if (s.label) return s.label;
  const t = TABS.find(x => x.id === s.cats[0]);
  return t ? t.name : s.id;
}
R8.secs = c => {
  ctx = c;
  const { secGrid, TABS, tab } = c;
  const cur = secOfCat(tab);
  if (!cur) return false; // unknown tab: let the old nav draw
  const mode = cur.mode;
  if (mode === 'build') lastBuild = tab; else lastLooks = tab;
  secGrid.textContent = '';
  secGrid.dataset.mode = mode;
  actions = [];
  const pill = (text, on, current, go, extra) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'st' + (on ? ' on' : '') + (extra ? ' ' + extra : '');
    if (current) b.setAttribute('aria-current', 'true');
    const n = document.createElement('b');
    n.textContent = text;
    b.append(n);
    b.addEventListener('click', go);
    secGrid.append(b);
    actions.push(go);
    b.title = text + ' (' + actions.length + ')';
    return b;
  };
  const list = live.filter(s => s.mode === mode);
  if (mode === 'looks') {
    list.forEach(s => pill(labelOf(s, TABS), secOnOf(s, c), s === cur, () => c.openTab(realTab(s, c))));
    const anyBuild = live.some(s => s.mode === 'build' && secOnOf(s, c));
    const b = pill('Build', anyBuild, false, () => {
      // back to the last build section, or the first one that is doing something
      const s = lastBuild && secOfCat(lastBuild), B = live.filter(x => x.mode === 'build');
      const t = s && s.mode === 'build' ? s : B.find(x => secOnOf(x, c)) || B[0];
      if (t) c.openTab(realTab(t, c));
    }, 'r8-mode');
    b.insertAdjacentHTML('beforeend', CHEV(1));
    b.setAttribute('aria-label', 'Build: camera, lens, film, color and effects');
  } else {
    const b = pill('Looks', !!c.secOn('looks'), false, () => c.openTab(lastLooks && secOfCat(lastLooks) ? lastLooks : 'looks'), 'r8-mode r8-back');
    b.insertAdjacentHTML('afterbegin', CHEV(-1));
    b.setAttribute('aria-label', 'Back to looks');
    list.forEach(s => {
      if (s.cap) {
        const g = document.createElement('span');
        g.className = 'r8-cap';
        g.setAttribute('aria-hidden', 'true');
        g.textContent = s.cap;
        secGrid.append(g);
      }
      pill(labelOf(s, TABS), secOnOf(s, c), s === cur, () => c.openTab(realTab(s, c)));
    });
  }
  // keep the open section in view when the row is wider than the screen
  if (tab !== lastTab) {
    lastTab = tab;
    const a = secGrid.querySelector('[aria-current="true"]');
    if (a && secGrid.scrollWidth > secGrid.clientWidth) {
      // the pinned back pill covers the left edge, so leave room for it
      const back = secGrid.querySelector('.r8-back'), pad = back ? back.offsetWidth + 40 : 48;
      const l = a.offsetLeft - secGrid.offsetLeft, r = l + a.offsetWidth;
      if (l < secGrid.scrollLeft + pad || r > secGrid.scrollLeft + secGrid.clientWidth - 24) secGrid.scrollLeft = Math.max(0, l - pad);
    } else if (!a) secGrid.scrollLeft = 0;
  }
  return true;
};
// number keys follow the row as drawn
R8.key = n => { if (actions[n]) actions[n](); };

/* ---------- styles for the row ---------- */
const css = document.createElement('style');
css.textContent = [
  '.secs .r8-mode{gap:6px;color:var(--fg)}',
  '.secs .r8-mode svg{flex:none;opacity:.7}',
  '.secs .r8-back{padding-left:12px}',
  '.secs[data-mode=looks] .r8-mode{margin-left:10px;border:1px solid var(--raised2)}',
  '.secs[data-mode=build] .r8-back{margin-right:4px;border:1px solid var(--raised2);position:sticky;left:0;z-index:2;background:var(--panel)}',
  '.secs[data-mode=build] .r8-back::before{content:"";position:absolute;right:100%;top:-1px;bottom:-1px;width:16px;background:var(--panel)}',
  '.r8-cap{flex:none;align-self:center;padding:0 4px 0 12px;font-family:var(--pixel);font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--faint);white-space:nowrap}'
].join('');
document.head.append(css);

/* ---------- patches on top of rounds 2, 3 and 7 ---------- */
const esc = s => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
const rx = s => s.replace(/[\s;]+/g, '').split('').map(esc).join('[\\s;]*');
const P8 = [
  // the Print category, registered next to Zine
  ['cats', ',"zine"', 'after', ',"zprint"', 1],
  ['names', ',zine:"Zine"', 'after', ',zprint:"Print"', 1],
  ['opts', ',zine:window.__R7.OPTS', 'after', ',zprint:window.__R8.PRINT', 1],
  ['tabs', ',window.__R7.TAB', 'after', ',window.__R8.PTAB', 1],
  ['init', 'const LOOKS=[', 'before', 'window.__R8.init(TABS,CAT_NAME);', 1],
  // the nav
  ['secs', 'function renderSecs(){', 'after', 'if(window.__R8.secs({secGrid:secGrid,TABS:TABS,tab:tab,secOn:secOn,secValue:secValue,openTab:openTab}))return;', 1],
  ['keys', 'openTab(TABS[+e.key-1].id)', 'swap', 'window.__R8.key(+e.key-1)', 1],
  // merged lists, picks and thumbnails
  ['items', 'return tab==="looks"?LOOKS:OPTS[tab]}', 'swap', 'return tab==="looks"?LOOKS:window.__R8.items(tab,OPTS,S)}', 1],
  ['sel', 'tab==="looks"?S.look||"none":S[tab].o', 'swap', 'window.__R8.sel(tab,S)', 2],
  ['pick', 'function pick(id){crossfade();', 'swap', 'function pick(id){id=window.__R8.pick(id,S,tab,v=>{tab=v},setOpt);crossfade();', 1],
  ['thumb', 'if(s[cat].o!==o.id)setOpt(s,cat,o.id);return s}', 'swap', 'return window.__R8.thumb(s,cat,o,setOpt)}', 1]
];
function patch8(text) {
  let out = text;
  for (const [name, find, where, ins, n] of P8) {
    const hits = out.match(new RegExp(rx(find), 'g'));
    if (!hits || hits.length !== n) throw new Error('round 8 patch ' + name + ' found ' + (hits ? hits.length : 0) + ' times');
    out = out.replace(new RegExp(rx(find), 'g'), m => where === 'after' ? m + ins : where === 'before' ? ins + m : ins);
  }
  return out;
}
// move the print looks out of Zine (now Layout) and lead the Looks grid with them as "New"
function regroup() {
  for (let i = R7.OPTS.length - 1; i >= 0; i--) if (PRINT_IDS.includes(R7.OPTS[i].id.slice(2))) R7.OPTS.splice(i, 1);
  if (R7.OPTS[0] && R7.OPTS[0].id === 'none') R7.OPTS[0].g = R7.OPTS[1] ? R7.OPTS[1].g : 'Collage';
  R7.LOOKS.forEach(L => {
    L.g = 'New';
    const z = L.set && L.set.zine;
    if (z && PRINT_IDS.includes(String(z[0]).slice(2))) L.set = { zprint:z };
  });
  R7.TAB.name = 'Layout'; R7.TAB.p = LAYOUT_P;
}
const pPrev = ED.patch;
ED.patch = text => {
  const r = pPrev(text);
  if (document.documentElement.dataset.round7 !== 'patched') return r;
  try {
    const r8 = patch8(r);
    regroup();
    document.documentElement.dataset.round8 = 'patched';
    return r8;
  } catch (e) {
    console.error('EDITRR round 8 nav disabled:', e);
    document.documentElement.dataset.round8 = 'off';
    window.__R8 = null;
    return r;
  }
};

/* ---------- the Print pass: runs on the finished frame, after Layout's collages ---------- */
let PG = null, PT = null, raw = null, cache = null;
const NL = String.fromCharCode(10);
function blit(gl, out, w, h, data) {
  if (!PG) {
    const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, '#version 300 es' + NL + 'in vec2 p; out vec2 vUv; void main(){ vUv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }'));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, '#version 300 es' + NL + 'precision highp float; uniform sampler2D uT; in vec2 vUv; out vec4 o; void main(){ o = vec4(texture(uT, vec2(vUv.x, 1.-vUv.y)).rgb, 1.); }'));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    PG = { p, u:gl.getUniformLocation(p, 'uT') };
    PT = gl.createTexture();
  }
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, PT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, w, h);
  gl.useProgram(PG.p); gl.uniform1i(PG.u, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function sig(d) { let a = 0, b = 0; const st = Math.max(4, ((d.length / 4096) | 0) & ~3); for (let i = 0; i < d.length; i += st) { a = (a + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; b = (b * 31 + d[i + 1]) | 0; } return a + ':' + b; }
const SEED = 7;
const post7 = ED.post;
ED.post = (gl, out, w, h, split, st) => {
  post7(gl, out, w, h, split, st);
  try {
    if (split > 0 || !st || !st.zprint || !st.zprint.o || st.zprint.o === 'none') return;
    const id = st.zprint.o.slice(2), fn = FX.LOOKS[id], A = (st.zprint.amt ?? 100) / 100, k = (st.zprint.k ?? 60) / 100;
    if (!fn || !(A > 0)) return;
    const n = w * h * 4;
    if (!raw || raw.length !== n) raw = new Uint8Array(n);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const img = { w, h, d:new Uint8ClampedArray(n) }, row = w * 4;
    for (let y = 0; y < h; y++) img.d.set(raw.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    const key = id + '|' + Math.round(k * 100) + '|' + w + 'x' + h + '|' + sig(img.d);
    let res;
    if (cache && cache.key === key) res = cache.res;
    else { res = fn(img, k, SEED).d; cache = { key, res }; }
    let outBuf = res;
    if (A < 1) { outBuf = new Uint8ClampedArray(n); for (let i = 0; i < n; i++) outBuf[i] = img.d[i] + (res[i] - img.d[i]) * A; }
    blit(gl, out, w, h, outBuf);
  } catch (e) { console.error('print pass', e); }
};
})();
