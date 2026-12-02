/* EDITRR round 9: the clean card look on the full editor (Dec 1, 2026).
   Brings the in-chat card's design to editrr.pics: photo with rounded corners,
   the look name big with "group · n of N" under it, picks as pills, one clean
   slider block, segmented tabs and a tile grid. Laptop: photo left, controls
   right. Phone: photo on top, controls under it.
   Layout and CSS only, like round 4: it moves a few existing elements and adds
   styles. Nothing in core.js or the effects changes, and every control is still
   there. Shuffle, Animate and Reset sit in the "More" menu at every size. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const IC = {
    photo: '<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4" width="15" height="12" rx="3"/><circle cx="7.5" cy="8.5" r="1.5"/><path d="M17.5 13l-4-4-7 7"/></svg>',
    save: '<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3v10M5.5 8.5L10 13l4.5-4.5M4 16.5h12"/></svg>'
  };

  const css = `
html.r9{--bg:#0b0b0c;--panel:#151516;--raised:#1f1f21;--raised2:#2a2a2d;--line:rgba(255,255,255,.08);--line2:rgba(255,255,255,.14);--fg:#f5f5f7;--muted:rgba(235,235,245,.62);--faint:rgba(235,235,245,.38);--sans:-apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",Helvetica,Arial,sans-serif;--display:-apple-system,BlinkMacSystemFont,"SF Pro Display","Helvetica Neue",Helvetica,Arial,sans-serif;--r9-ease:cubic-bezier(.32,.72,0,1)}
html.r9 body{background:var(--bg)}

/* header: logo left, quiet icons, photo button and a white Save pill */
html.r9 .top{height:64px}
html.r9 .ed-hist .ed-ib{color:var(--muted)}
html.r9 label.ed-ib.ed-up{background:var(--raised);color:var(--fg)}
html.r9 label.ed-ib.ed-up svg{width:19px;height:19px}
html.r9 #exportBtn.r9-save{width:auto;height:40px;padding:0 17px 0 14px;gap:7px;border-radius:999px;background:var(--fg);color:#0b0b0c;font:600 15px/1 var(--sans);letter-spacing:-.01em}
html.r9 #exportBtn.r9-save:hover{background:#fff}
html.r9 #exportBtn.r9-save svg{width:17px;height:17px}
html.r9 #exportBtn.r9-save .arw{transition:none}
/* Shuffle, Animate and Reset live in the More menu at every size */
html.r9 .ed-morebtn{display:inline-flex}
html.r9 .ed-extra{position:absolute;z-index:30;top:calc(100% + 6px);right:0;flex-direction:column;align-items:stretch;gap:2px;min-width:200px;padding:6px;background:var(--raised);border:1px solid var(--line2);border-radius:14px;transform-origin:top right}
html.r9 .ed-extra:not(.open){display:none}
html.r9 .ed-extra.open{animation:edMenu .22s cubic-bezier(.3,1.4,.5,1)}
html.r9 .ed-extra .btn{justify-content:flex-start;height:40px;padding:0 12px;border-radius:9px;font-size:14px;color:var(--fg)}
html.r9 .ed-extra .btn:hover,html.r9 .ed-extra .btn:active{background:var(--raised2)}
html.r9 .ed-extra .btn svg{display:block;color:var(--muted)}
html.r9 .export{border-radius:18px;background:var(--raised);border-color:var(--line2)}
html.r9 .seg{background:var(--bg);border-radius:11px}
html.r9 .seg button{border-radius:8px}
html.r9 .toast{background:var(--raised)}

/* photo: rounded, no black box */
html.r9 .view{background:transparent;border-radius:0}
html.r9 .view canvas{border-radius:20px}
html.r9 .dock{display:none}

/* controls column */
html.r9 .inspector{background:transparent;padding:0;border-radius:0;gap:18px}
html.r9 .inspector>.current{order:1}
html.r9 .inspector>.secs{order:2}
html.r9 .inspector>.grid{order:3}
html.r9 .current{position:relative;display:flex;flex-direction:column;flex-wrap:nowrap;align-items:stretch;gap:14px;padding:0;background:transparent;border-radius:0}
html.r9 .cur-id{width:auto;max-width:none;padding-right:84px;min-width:0}
html.r9 .current>.recipe{order:1}
html.r9 .current>.cur-empty{order:2}
html.r9 .current>.sliders{order:3}
html.r9 .current>details{order:4}
html.r9 .eyebrow{display:none}
html.r9 .cur-name{font:700 28px/1.1 var(--display);letter-spacing:-.03em;margin:0;overflow-wrap:anywhere}
html.r9 .r9-sub{margin-top:6px;font-size:13px;color:var(--faint);letter-spacing:-.005em}
html.r9 .r9-sub:empty{display:none}
html.r9 .cur-empty{font-size:14px;color:var(--muted)}
html.r9 #curOff{position:absolute;top:2px;right:-6px;height:30px;padding:0 10px;font-size:13px;color:var(--faint)}
html.r9 #curOff:hover{color:var(--fg);background:var(--raised)}
/* picks as pills, like the card */
html.r9 .current .recipe{display:flex;flex-wrap:wrap;justify-content:flex-start;gap:6px;margin:0;padding:0;width:auto;overflow:visible}
html.r9 .current .recipe:not(:has(.pill)){display:none}
html.r9 .pill{height:30px;background:var(--raised);font-size:13px;font-weight:500}
html.r9 .pill .go{padding:0 2px 0 12px}
html.r9 .pill .go b{display:none}
html.r9 .pill .x{width:28px;color:var(--faint)}
html.r9 .pill .x:hover{color:var(--fg)}
/* sliders */
html.r9 .sliders{flex:none;flex-direction:column;gap:14px;min-width:0}
html.r9 .sl{gap:4px}
html.r9 .sl-top{font-size:14px;color:var(--muted)}
html.r9 .sl-top output{font:600 14px var(--sans);color:var(--fg);font-variant-numeric:tabular-nums}
html.r9 input[type=range]{height:26px}
html.r9 input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:4px;background:linear-gradient(90deg,var(--fg) var(--p),#303033 var(--p))}
html.r9 input[type=range]::-webkit-slider-thumb{width:22px;height:22px;margin-top:-9px;background:#fff}
html.r9 input[type=range]::-moz-range-track{height:4px;border-radius:4px;background:#303033}
html.r9 input[type=range]::-moz-range-progress{height:4px;border-radius:4px;background:var(--fg)}
html.r9 input[type=range]::-moz-range-thumb{width:22px;height:22px;background:#fff}
html.r9 details{border-top-color:var(--line)}
/* segmented tabs */
html.r9 .secs{gap:2px;padding:3px;margin:0;border-radius:12px;background:var(--panel);border:1px solid var(--line);flex:none}
html.r9 .secs::before,html.r9 .secs::after{content:none}
html.r9 .st{height:32px;padding:0 12px;border-radius:9px;font-size:13.5px;font-weight:500;color:var(--muted);gap:6px;transition:background .25s var(--r9-ease),color .2s}
html.r9 .st:hover{background:transparent;color:var(--fg)}
html.r9 .st[aria-current=true]{background:var(--raised2);color:var(--fg)}
html.r9 .st.on::after{width:5px;height:5px}
html.r9 .secs[data-mode=looks] .st{flex:1 1 0;justify-content:center}
html.r9 .secs[data-mode=looks] .r8-mode{margin-left:0;border:0}
html.r9 .secs[data-mode=build]{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent)}
html.r9 .secs[data-mode=build] .st{flex:none}
html.r9 .secs[data-mode=build] .r8-back{border:0;background:var(--raised);margin-right:2px}
html.r9 .secs[data-mode=build] .r8-back::before{background:var(--panel)}
html.r9 .r8-cap{font:600 10px var(--sans);letter-spacing:.08em;color:var(--faint);padding:0 4px 0 10px}
/* tiles */
html.r9 .th{border-radius:16px;background:var(--raised)}
html.r9 .chip{color:var(--muted)}
html.r9 .chip .nm{font-size:11.5px;font-weight:500;letter-spacing:-.01em;min-height:0;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}
html.r9 .chip[aria-pressed=true] .nm{color:var(--fg);font-weight:600}
html.r9 .chip .th{outline-offset:8px}
html.r9 .chip[aria-pressed=true] .th{outline-offset:3px}
html.r9 .grid .group{font:600 11px/1.3 var(--sans);letter-spacing:.08em;color:var(--faint)}

/* laptop and up: photo left, controls right */
@media (min-width:761px){
  html.r9 .work{flex-direction:row;gap:32px;padding:4px 0 24px}
  html.r9 .stage{flex:1 1 auto;min-height:0}
  html.r9 .inspector{flex:0 0 clamp(300px,30vw,360px);min-height:0;overflow:hidden;padding-top:6px}
  html.r9 .grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px 10px;align-content:start;flex:1 1 auto;min-height:0;overflow-x:hidden;overflow-y:auto;scroll-snap-type:none;margin:0 -10px 0 -4px;padding:10px 8px 40px 4px;scrollbar-width:thin;scrollbar-color:#3a3a3d transparent;-webkit-mask-image:linear-gradient(180deg,transparent,#000 14px,#000 calc(100% - 56px),transparent);mask-image:linear-gradient(180deg,transparent,#000 14px,#000 calc(100% - 56px),transparent)}
  html.r9 .grid::-webkit-scrollbar{width:6px}
  html.r9 .grid::-webkit-scrollbar-thumb{background:#3a3a3d;border-radius:6px}
  html.r9 .grid::-webkit-scrollbar-track{background:transparent}
  html.r9 .chip{flex:none;min-width:0;align-items:stretch;gap:8px}
  html.r9 .grid .group{grid-column:1/-1;flex:none;height:auto;border:0;padding:12px 2px 0}
  html.r9 .grid .group:first-child{padding-top:2px}
}
@media (min-width:761px) and (max-height:780px){
  html.r9 .grid .group{height:auto}
  html.r9 .inspector{gap:14px}
  html.r9 .st{height:30px}
  html.r9 .cur-name{font-size:24px}
}

/* phones: photo on top, controls under it, tiles in one row */
@media (max-width:760px){
  html.r9 .top{height:auto;min-height:60px}
  html.r9 .ed-ib{width:36px;height:36px}
  html.r9 #hold{display:none}
  html.r9 .ed-extra{right:max(16px,env(safe-area-inset-right,0px))}
  html.r9 .view canvas{border-radius:18px}
  html.r9 .inspector{padding:2px 0 0;gap:16px}
  html.r9 .current{gap:12px}
  html.r9 .cur-name{font-size:26px}
  html.r9 #curOff{top:0}
  html.r9 .secs{position:sticky;top:calc(var(--ed-hdr,56px) + var(--ed-pin,0px));z-index:6;margin:0;padding:3px;background:var(--panel);outline:8px solid var(--bg)}
  html.r9 .st{height:34px}
  html.r9 .grid{gap:10px;margin-inline:-16px;padding:4px 16px 8px;scroll-padding-inline:16px;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 40px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 40px),transparent)}
  html.r9 .grid::-webkit-scrollbar{display:none}
  html.r9 .chip{flex:0 0 76px;gap:8px}
  html.r9 .grid .group{flex:0 0 auto;max-width:72px;height:76px;padding:0 4px 0 10px;border-left:1px solid var(--line2);font-size:10px}
  html.r9 .grid .group:first-child{border-left:0;padding-left:0}
}
@media (max-width:359px){html.r9 #exportBtn.r9-save .r9-lbl{display:none}html.r9 #exportBtn.r9-save{width:40px;padding:0}}
@media (prefers-reduced-motion:reduce){html.r9 *{transition:none!important;animation:none!important}}
`;

  // the new logo, swapped in as early as possible so the old one barely shows
  function brand() {
    if (!document.getElementById("r9Brand")) {
      const b = document.createElement("style"); b.id = "r9Brand";
      b.textContent = brandCss;
      document.head.append(b);
    }
    document.querySelectorAll('.brand img, .hero img.s').forEach(img => {
      if (img.dataset.r9) return; img.dataset.r9 = "1";
      img.src = "logo-stacked.svg"; img.width = 795; img.height = 331;
      if (img.closest(".brand")) img.classList.add("r9-logo");
    });
    const hero = document.querySelector(".hero"); if (hero) hero.classList.add("r9-hero");
  }

  const brandCss = `
/* new logo: the color bar over the wordmark, no registered mark until it is registered */
html.r9 .brand img,.brand img.r9-logo{height:34px;width:auto}
.hero.r9-hero{aspect-ratio:794.83/331.21;width:min(440px,80vw)}
.hero.r9-hero .s1{clip-path:polygon(0 0,100% 0,100% 37%,0 34%);transform-origin:50% 16%}
.hero.r9-hero .s2{clip-path:polygon(0 34%,100% 37%,100% 100%,0 100%);transform-origin:50% 66%}
@media (max-width:760px){html.r9 .brand img,.brand img.r9-logo{height:28px}}
`;

  // "Print · 4 of 14" under the name, like the card
  function sub(chips, el) {
    const eyebrow = $("curEyebrow"), name = $("curName");
    const on = chips.querySelector('.chip[aria-pressed="true"]');
    let text = "";
    if (on && on.dataset.id !== "none" && name && name.textContent.trim() !== "None") {
      let g = null, n = 0, i = 0;
      for (let p = on.previousElementSibling; p; p = p.previousElementSibling) if (p.classList.contains("group")) { g = p; break; }
      const start = g ? g.nextElementSibling : chips.firstElementChild;
      for (let c = start; c && !c.classList.contains("group"); c = c.nextElementSibling) {
        if (!c.classList.contains("chip")) continue;
        n++; if (c === on) i = n;
      }
      const cur = document.querySelector('#secGrid [aria-current="true"] b');
      const label = (g && g.textContent.trim()) || (cur && cur.textContent.trim()) || (eyebrow ? eyebrow.textContent.trim() : "");
      if (i && n > 1) text = label + " · " + i + " of " + n;
      else text = label;
    } else if (eyebrow) text = eyebrow.textContent.trim();
    if (el.textContent !== text) el.textContent = text;
  }

  function setup() {
    const hbar = document.querySelector(".ed-hbar"), current = $("current"), recipe = $("recipe"), chips = $("chips");
    const exBtn = $("exportBtn"), up = document.querySelector("label.ed-up"), extra = $("edMore"), moreBtn = $("edMoreBtn");
    const curId = current && current.querySelector(".cur-id");
    if (!hbar || !current || !recipe || !chips || !exBtn || !curId) return false;

    const st = document.createElement("style"); st.id = "edRound9"; st.textContent = css; document.head.append(st);
    document.documentElement.classList.add("r9");

    // header: photo icon and a Save pill (the export menu behind it is unchanged)
    if (up) { const old = up.querySelector("svg"); if (old) old.outerHTML = IC.photo; up.title = "Open a photo"; }
    exBtn.classList.add("r9-save");
    exBtn.innerHTML = IC.save + '<span class="r9-lbl">Save</span>';
    exBtn.title = "Save"; exBtn.setAttribute("aria-label", "Save");
    const pt = document.querySelector("#exportPop .ptitle"); if (pt) pt.textContent = "Save";

    // the More menu closes after a pick at every size (round 4 only did this on phones)
    if (extra && moreBtn) extra.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b || b.id === "shuffle") return;
      extra.classList.remove("open"); moreBtn.setAttribute("aria-expanded", "false");
    });

    // picks move up under the name, like the card
    const sl = current.querySelector(".sliders");
    current.insertBefore(recipe, sl || curId.nextSibling);
    const s = document.createElement("div"); s.className = "r9-sub"; s.id = "r9Sub"; s.setAttribute("aria-live", "polite");
    curId.append(s);
    const upd = () => sub(chips, s);
    new MutationObserver(upd).observe(chips, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
    const cn = $("curName"); if (cn) new MutationObserver(upd).observe(cn, { childList: true, characterData: true, subtree: true });
    upd();

    // keep the picked tile in view in the laptop grid
    let lastOn = null;
    new MutationObserver(() => {
      const on = chips.querySelector('.chip[aria-pressed="true"]');
      if (!on || on === lastOn) return; lastOn = on;
      if (getComputedStyle(chips).display !== "grid") return;
      const r = on.getBoundingClientRect(), g = chips.getBoundingClientRect();
      if (r.top < g.top || r.bottom > g.bottom - 48) chips.scrollTop += r.top - g.top - 40;
    }).observe(chips, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });

    window.dispatchEvent(new Event("resize"));
    return true;
  }

  try { brand(); } catch (e) { console.error("EDITRR round 9 logo:", e); }
  // wait for round 4's header and the core UI, then restyle
  const go = () => { try { return setup(); } catch (e) { console.error("EDITRR round 9 disabled:", e); return true; } };
  let n = 0;
  const t = setInterval(() => { if (go() || ++n > 150) clearInterval(t); }, 80);
})();
