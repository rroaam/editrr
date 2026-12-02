/* EDITRR loader (rounds 2, 3, 4, 6, 7 and 8).
   core.js is the live EDITRR app, byte for byte. round2.js adds the lo-fi pack,
   prep sliders and motion loops; round3.js adds Styles (inspo image to preset).
   round4.js is the mobile pass and analytics (layout and CSS only, no patches).
   round6.js makes the 14mm to 35mm lenses look real with clean edges.
   round7.js adds the Zine tab: print, collage and smear looks.
   round8.js swaps the twelve tabs for two modes, Looks and Build, and merges
   the duplicate effects into Finish and Layout.
   round9.js gives the editor the clean card look (layout and CSS only, like round4).
   Rounds 2 and 3 wire in through a few small,
   exact-match patches. If any patch target is missing, core.js runs unchanged. */
(() => {
  "use strict";
  const addScript = src => new Promise(res => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => res(true);
    s.onerror = () => res(false);
    document.head.append(s);
  });
  addScript("round4.js");
  addScript("round9.js");
  const addon = addScript("round2.js").then(ok => ok ? addScript("round3.js").then(() => addScript("round6.js")).then(() => addScript("round7.js")).then(() => addScript("round8.js")).then(() => true) : false);
  const core = fetch("core.js").then(r => { if (!r.ok) throw new Error(r.status); return r.text(); });
  function run(src) {
    const url = URL.createObjectURL(new Blob([src + "\n//# sourceURL=core.js"], { type: "text/javascript" }));
    const el = document.createElement("script");
    el.src = url;
    el.onload = () => URL.revokeObjectURL(url);
    document.body.append(el);
  }
  Promise.all([addon, core]).then(([ok, text]) => {
    let src = text;
    if (ok && window.__ED) {
      try { src = window.__ED.patch(text); } catch (e) { console.error("EDITRR round 2 disabled:", e); src = text; }
    }
    run(src);
  }).catch(() => {
    const el = document.createElement("script");
    el.src = "core.js";
    document.body.append(el);
  });
})();
