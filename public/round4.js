/* EDITRR round 4: mobile pass (Nov 24, 2026).
   - One header: undo, redo, hold-to-compare, upload and export as icons; Shuffle, Animate, Reset
     sit inline on desktop and in a "More" menu on phones. The separate toolbar row is gone.
   - Phones: the header and the photo stay pinned while the controls scroll under them.
   - Micro-interactions: outline that settles onto the picked look, a ring on the new tab,
     pills that slide in, springy icon presses. All off under prefers-reduced-motion.
   - Vercel Web Analytics + three custom events (effect picked, style saved, export).
   Only moves existing elements and adds CSS; core.js, round2.js and round3.js are untouched. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const svg = (inner, cls = "") => `<svg class="${cls}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  const I = {
    upload: svg('<path d="M4 15v2.5A2.5 2.5 0 006.5 20h11a2.5 2.5 0 002.5-2.5V15"/><g class="arw"><path d="M12 15V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/></g>'),
    export: svg('<path d="M4 15v2.5A2.5 2.5 0 006.5 20h11a2.5 2.5 0 002.5-2.5V15"/><g class="arw"><path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/></g>'),
    more: svg('<circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none"/>'),
    shuffle: svg('<path d="M16 4h4v4"/><path d="M4 20L20 4"/><path d="M20 16v4h-4"/><path d="M14.5 14.5L20 20"/><path d="M4 4l5 5"/>'),
    animate: svg('<circle cx="12" cy="12" r="8.5"/><path d="M10.2 8.8v6.4l5-3.2z" fill="currentColor" stroke="none"/>'),
    reset: svg('<path d="M4 12a8 8 0 108-8 8.2 8.2 0 00-5.7 2.4L4 8.7"/><path d="M4 4v4.7h4.7"/>')
  };

  const css = `
.ed-sr{position:absolute!important;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.top{position:relative;z-index:12;background:var(--bg)}
.ed-hbar{display:flex;align-items:center;gap:6px;min-width:0}
.ed-hist{display:flex;align-items:center;gap:2px}
.ed-vsep{width:1px;height:20px;background:var(--line2);margin:0 4px}
.top .actions{gap:6px}
.ed-ib{position:relative;width:38px;height:38px;padding:0;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:var(--muted);background:transparent;transition:background .18s var(--ease),color .18s var(--ease),transform .32s cubic-bezier(.3,1.7,.5,1),opacity .2s}
.ed-ib svg{width:20px;height:20px;overflow:visible}
.ed-ib:hover{background:var(--raised);color:var(--fg)}
.ed-ib:active{transform:scale(.88);transition-duration:.08s}
.ed-ib:disabled{opacity:.28;pointer-events:none}
.ed-ib .arw{transition:transform .32s cubic-bezier(.3,1.7,.5,1)}
label.ed-ib.ed-up input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
label.ed-ib.ed-up:focus-within{outline:2px solid var(--fg);outline-offset:2px}
label.ed-ib.ed-up{cursor:pointer;background:var(--raised);color:var(--fg)}
label.ed-ib.ed-up:hover{background:var(--raised2)}
label.ed-ib.ed-up:hover .arw{transform:translateY(-2px)}
#exportBtn.ed-ib{background:var(--fg);color:#0a0a0a}
#exportBtn.ed-ib:hover{background:#fff}
#exportBtn.ed-ib:hover .arw{transform:translateY(2px)}
#exportBtn.ed-ib[aria-expanded=true]{animation:edRing .5s var(--ease)}
#hold.ed-ib:active,#hold.ed-ib.ed-holding{background:var(--fg);color:#0a0a0a;transform:scale(.94)}
#undo.ed-spin svg{animation:edBack .38s cubic-bezier(.3,1.5,.5,1)}
#redo.ed-spin svg{animation:edFwd .38s cubic-bezier(.3,1.5,.5,1)}
@keyframes edBack{40%{transform:rotate(-28deg)}}
@keyframes edFwd{40%{transform:rotate(28deg)}}
@keyframes edRing{from{outline:1.5px solid rgba(245,245,245,.7);outline-offset:0}to{outline:1.5px solid rgba(245,245,245,0);outline-offset:7px}}
.ed-morebtn svg{transition:transform .32s cubic-bezier(.3,1.6,.5,1)}
.ed-morebtn[aria-expanded=true]{background:var(--raised);color:var(--fg)}
.ed-morebtn[aria-expanded=true] svg{transform:rotate(90deg)}
.ed-extra{display:flex;align-items:center;gap:2px}
.ed-extra .btn{gap:7px}
.ed-extra .btn svg{display:none;width:18px;height:18px}
.ed-morebtn{display:none}
.dock .tools{display:none}
/* tabs: ring on the newly picked section */
.st{transition:background .2s var(--ease),color .2s var(--ease),transform .34s cubic-bezier(.3,1.6,.5,1)}
.st:active{transform:scale(.94)}
.st.ed-now{animation:edTab .42s cubic-bezier(.3,1.6,.5,1),edRing .55s var(--ease)}
@keyframes edTab{from{transform:scale(.9)}}
/* chips: outline settles onto the picked look */
.chip .th{outline:2px solid transparent;outline-offset:8px;transition:transform .3s cubic-bezier(.3,1.6,.5,1),outline-offset .38s cubic-bezier(.3,1.5,.5,1),outline-color .22s var(--ease)}
.chip[aria-pressed=true] .th{outline-color:var(--fg);outline-offset:2px}
.chip:active .th{transform:scale(.94)}
.chip.ed-picked .th{animation:edPick .42s cubic-bezier(.3,1.6,.5,1)}
@keyframes edPick{from{transform:scale(.92)}}
.chip .nm{transition:color .2s var(--ease)}
/* applied-effect pills slide in */
.pill.ed-in{animation:edIn .36s cubic-bezier(.3,1.4,.5,1)}
@keyframes edIn{from{opacity:0;transform:translateY(6px) scale(.96)}}
.pill .x{transition:color .15s var(--ease),transform .25s cubic-bezier(.3,1.7,.5,1)}
.pill .x:active{transform:scale(.8)}
/* sliders: thumb grows while dragging */
input[type=range]::-webkit-slider-thumb{transition:transform .22s cubic-bezier(.3,1.7,.5,1)}
input[type=range]:active::-webkit-slider-thumb{transform:scale(1.3)}
input[type=range]::-moz-range-thumb{transition:transform .22s cubic-bezier(.3,1.7,.5,1)}
input[type=range]:active::-moz-range-thumb{transform:scale(1.3)}
.current{transition:background .2s var(--ease)}
.ed-pin{display:contents}
@media (max-width:760px){
  .top{position:sticky;top:0;height:auto;min-height:56px;padding:env(safe-area-inset-top,0px) max(16px,env(safe-area-inset-right,0px)) 0 max(16px,env(safe-area-inset-left,0px));margin:0 calc(-1*max(16px,env(safe-area-inset-right,0px))) 0 calc(-1*max(16px,env(safe-area-inset-left,0px)));gap:8px;border-bottom:1px solid transparent;transition:border-color .25s var(--ease)}
  .top.ed-scrolled{border-bottom-color:var(--line)}
  .brand{flex:none}
  .stage{display:contents}
  .ed-pin{display:block;position:sticky;top:var(--ed-hdr,56px);z-index:11;background:var(--bg);margin:0 calc(-1*max(16px,env(safe-area-inset-right,0px))) 0 calc(-1*max(16px,env(safe-area-inset-left,0px)));padding:4px max(16px,env(safe-area-inset-right,0px)) 10px max(16px,env(safe-area-inset-left,0px))}
  .view{--edh:46vh;--edh:46svh;max-height:none;aspect-ratio:var(--ed-ar,1);width:min(100%,calc(var(--edh) * var(--ed-ar,1)));margin-inline:auto;transition:width .3s var(--ease)}
  .secs{position:sticky;top:calc(var(--ed-hdr,56px) + var(--ed-pin,0px));z-index:6;background:var(--panel);padding-top:6px;padding-bottom:6px;margin-top:-6px;margin-bottom:-6px}
  .work{gap:12px;padding-bottom:calc(24px + env(safe-area-inset-bottom,0px))}
  .ed-morebtn{display:inline-flex}
  .ed-extra{position:absolute;z-index:30;top:calc(100% + 6px);right:max(16px,env(safe-area-inset-right,0px));flex-direction:column;align-items:stretch;gap:2px;min-width:188px;padding:6px;background:var(--raised);border:1px solid var(--line2);border-radius:var(--r-md);transform-origin:top right}
  .ed-extra:not(.open){display:none}
  .ed-extra.open{animation:edMenu .22s cubic-bezier(.3,1.4,.5,1)}
  @keyframes edMenu{from{opacity:0;transform:translateY(-4px) scale(.96)}}
  .ed-extra .btn{justify-content:flex-start;height:44px;padding:0 12px;border-radius:var(--r-sm);font-size:15px;color:var(--fg)}
  .ed-extra .btn:hover,.ed-extra .btn:active{background:var(--raised2)}
  .ed-extra .btn svg{display:block;color:var(--muted)}
  .dock{justify-content:flex-start}
  .recipe{flex-wrap:nowrap;justify-content:flex-start;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:0 16px;width:calc(100% + 32px)}
  .recipe::-webkit-scrollbar{display:none}
  .pill{flex:none;height:34px}
  .st{height:40px}
  .inspector{padding:12px 14px 14px}
  .current{padding:10px 12px}
  .cur-name{font-size:17px}
  .toast{bottom:calc(20px + env(safe-area-inset-bottom,0px))}
}
@media (max-width:359px){.ed-ib{width:34px;height:34px}.ed-hist{gap:0}.ed-hbar{gap:3px}.ed-vsep{margin:0 2px}}
@media (min-width:761px){.ed-extra .btn{height:34px;padding:0 12px;font-size:13px;color:var(--muted)}.ed-extra .btn:hover{color:var(--fg);background:var(--raised)}}
`;

  function analytics() {
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    if (!document.querySelector('script[src="/_vercel/insights/script.js"]')) {
      const s = document.createElement("script"); s.defer = true; s.src = "/_vercel/insights/script.js"; document.head.append(s);
    }
  }
  const track = (name, data) => { try { window.va("event", data ? { name, data } : { name }); } catch (e) {} };

  function setup() {
    const top = document.querySelector(".top"), actions = top && top.querySelector(".actions");
    const undo = $("undo"), redo = $("redo"), hold = $("hold"), shuffle = $("shuffle"), clear = $("clear");
    const fileLabel = document.querySelector('label[for="file"]'), exBtn = $("exportBtn");
    if (!top || !actions || !undo || !redo || !hold || !shuffle || !clear || !fileLabel || !exBtn) return false;

    const st = document.createElement("style"); st.id = "edRound4"; st.textContent = css; document.head.append(st);

    // header bar
    const hbar = document.createElement("div"); hbar.className = "ed-hbar";
    const extra = document.createElement("div"); extra.className = "ed-extra"; extra.id = "edMore"; extra.setAttribute("role", "group"); extra.setAttribute("aria-label", "More");
    const hist = document.createElement("div"); hist.className = "ed-hist";
    const moreBtn = document.createElement("button");
    moreBtn.type = "button"; moreBtn.className = "ed-ib ed-morebtn"; moreBtn.id = "edMoreBtn";
    moreBtn.setAttribute("aria-label", "More: shuffle, animate, reset"); moreBtn.setAttribute("aria-expanded", "false"); moreBtn.setAttribute("aria-controls", "edMore");
    moreBtn.title = "More"; moreBtn.innerHTML = I.more;
    const vsep = document.createElement("span"); vsep.className = "ed-vsep"; vsep.setAttribute("aria-hidden", "true");
    top.insertBefore(hbar, actions);
    hbar.append(extra, hist, vsep, actions);

    // undo / redo / compare as icons
    [undo, redo].forEach(b => { b.className = "ed-ib"; hist.append(b); });
    undo.addEventListener("click", () => spin(undo)); redo.addEventListener("click", () => spin(redo));
    hold.className = "ed-ib"; hold.setAttribute("aria-label", "Hold to compare");
    [...hold.childNodes].forEach(n => { if (n.nodeType === 3) n.remove(); });
    const holdTxt = document.createElement("span"); holdTxt.className = "ed-sr"; holdTxt.textContent = "Hold to compare"; hold.append(holdTxt);
    hold.addEventListener("pointerdown", () => hold.classList.add("ed-holding"));
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => hold.addEventListener(ev, () => hold.classList.remove("ed-holding")));
    hist.append(hold, moreBtn);

    // Shuffle / Animate / Reset: inline on desktop, a menu on phones
    const decorate = (b, icon) => { if (!b.querySelector("svg")) b.insertAdjacentHTML("afterbegin", icon); };
    decorate(shuffle, I.shuffle); decorate(clear, I.reset);
    extra.append(shuffle, clear);
    const placeAnim = () => {
      const a = $("edAnimate"); if (!a) return false;
      if (a.parentNode !== extra || a.nextSibling !== clear) extra.insertBefore(a, clear);
      if (!a.querySelector("svg")) {
        // round 2 rewrites textContent ("Animate · 2"); keep the icon outside that text
        a.insertAdjacentHTML("afterbegin", I.animate);
        new MutationObserver(() => { if (!a.querySelector("svg")) a.insertAdjacentHTML("afterbegin", I.animate); }).observe(a, { childList: true });
      }
      return true;
    };
    if (!placeAnim()) { let n = 0; const t = setInterval(() => { if (placeAnim() || ++n > 80) clearInterval(t); }, 100); }
    const phone = matchMedia("(max-width:760px)");
    const setMenu = open => { extra.classList.toggle("open", open); moreBtn.setAttribute("aria-expanded", open ? "true" : "false"); };
    moreBtn.addEventListener("click", () => setMenu(!extra.classList.contains("open")));
    extra.addEventListener("click", e => { const b = e.target.closest("button"); if (b && b !== shuffle && phone.matches) setMenu(false); });
    document.addEventListener("pointerdown", e => { if (extra.classList.contains("open") && !extra.contains(e.target) && !moreBtn.contains(e.target)) setMenu(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && extra.classList.contains("open")) { setMenu(false); moreBtn.focus(); } });
    const tools = document.querySelector(".dock .tools"); if (tools) tools.remove();

    // upload / export as icons, names kept for screen readers
    const fileInput = $("file");
    [...fileLabel.childNodes].forEach(n => { if (n !== fileInput) n.remove(); });
    fileLabel.className = "ed-ib ed-up"; fileLabel.title = "Upload photo";
    fileLabel.insertAdjacentHTML("afterbegin", I.upload + '<span class="ed-sr">Upload photo</span>');
    exBtn.className = "ed-ib"; exBtn.title = "Export"; exBtn.setAttribute("aria-label", "Export");
    exBtn.innerHTML = I.export + '<span class="ed-sr">Export</span>';

    // pin the photo on phones
    const view = $("view");
    if (view && view.parentNode) {
      const pin = document.createElement("div"); pin.className = "ed-pin";
      view.parentNode.insertBefore(pin, view); pin.append(view);
      if (window.ResizeObserver) {
        new ResizeObserver(() => window.dispatchEvent(new Event("resize"))).observe(view);
        new ResizeObserver(() => document.documentElement.style.setProperty("--ed-pin", pin.getBoundingClientRect().height + "px")).observe(pin);
      }
      // size the phone frame to the photo, so it sits edge to edge with no black bars
      const gl = $("gl");
      if (gl) new MutationObserver(() => {
        const w = parseFloat(gl.style.width), h = parseFloat(gl.style.height); if (!(w > 0 && h > 0)) return;
        const r = Math.min(3, Math.max(1 / 3, w / h)), old = parseFloat(view.style.getPropertyValue("--ed-ar")) || 0;
        if (Math.abs(r - old) > .01) view.style.setProperty("--ed-ar", r.toFixed(4));
      }).observe(gl, { attributes: true, attributeFilter: ["style"] });
    }
    const setHdr = () => document.documentElement.style.setProperty("--ed-hdr", top.getBoundingClientRect().height + "px");
    setHdr(); if (window.ResizeObserver) new ResizeObserver(setHdr).observe(top);
    const onScroll = () => top.classList.toggle("ed-scrolled", window.scrollY > 4);
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

    // tab ring
    const secGrid = $("secGrid"); let lastTab = null;
    if (secGrid) new MutationObserver(() => {
      const cur = secGrid.querySelector('[aria-current="true"]'); if (!cur) return;
      const name = (cur.querySelector("b") || cur).textContent;
      if (lastTab !== null && name !== lastTab) { cur.classList.add("ed-now"); }
      lastTab = name;
    }).observe(secGrid, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-current"] });

    // chip pick bounce + analytics
    const chips = $("chips");
    if (chips) chips.addEventListener("click", e => {
      const c = e.target.closest(".chip"); if (!c) return;
      c.classList.remove("ed-picked"); void c.offsetWidth; c.classList.add("ed-picked");
      setTimeout(() => c.classList.remove("ed-picked"), 500);
      const tab = secGrid && secGrid.querySelector('[aria-current="true"] b');
      const section = tab ? tab.textContent : "";
      const nm = c.querySelector(".nm");
      // user-made styles carry names people typed: count them without the name
      const name = section === "Styles" ? "custom" : (nm ? nm.textContent : c.dataset.id || "");
      if (c.dataset.id !== "none" && name && !/^Add inspo/i.test(name)) track("Effect picked", { section, name: name.slice(0, 60) });
    });

    // pills slide in when added
    const recipe = $("recipe"); let seen = new Set();
    const pillKey = p => (p.querySelector(".go") || p).textContent.trim();
    if (recipe) {
      recipe.querySelectorAll(".pill").forEach(p => seen.add(pillKey(p)));
      new MutationObserver(() => {
        const now = new Set();
        recipe.querySelectorAll(".pill").forEach(p => { const k = pillKey(p); now.add(k); if (!seen.has(k)) p.classList.add("ed-in"); });
        seen = now;
      }).observe(recipe, { childList: true });
    }

    // analytics: style saved, export
    document.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.a === "ok" && /save style/i.test(b.textContent)) track("Style saved");
      else if (b.id === "save") { const f = document.querySelector('#segFmt [aria-checked="true"]'); track("Export", { format: f ? f.textContent.trim().toLowerCase() : "image" }); }
      else if (b.id === "edExport") track("Export", { format: "mp4 loop" });
    }, true);

    window.dispatchEvent(new Event("resize"));
    return true;
  }

  function spin(b) { b.classList.remove("ed-spin"); void b.offsetWidth; b.classList.add("ed-spin"); setTimeout(() => b.classList.remove("ed-spin"), 450); }

  analytics();
  const go = () => { try { setup(); } catch (e) { console.error("EDITRR round 4 disabled:", e); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();
