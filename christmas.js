// THE CHRISTMAS PACKAGE (Alex, 2026-12-20), just for the holidays: frosted edges, snowflakes
// down both sides, a strand of lights along the top bar of the OBS custom chat and small
// wreaths round the four buttons at its top right, all of it
// behind the chat and its controls.
// Everything lives in this file. To take it out: remove "christmas.js" from the list of
// scripts in index.html, run python3 dev/csp.py, and delete this file.
(() => {
  // A smooth six-armed flake, each arm with a little V near its tip.
  const arm = "M12 12V2.5M12 6l-2.6-2.4M12 6l2.6-2.4";
  const FLAKE = `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${
    [0, 60, 120, 180, 240, 300].map((r) => `<path d="${arm}" transform="rotate(${r} 12 12)"/>`).join("")
  }</g><circle cx="12" cy="12" r="1.8" fill="currentColor"/></svg>`;

  const style = document.createElement("style");
  style.textContent = `
    .xsnow { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
    /* Behind everything: the package sits first inside the custom chat, over the chat's dark
       background but under every message, button and box, which are lifted above it. */
    .oc > :not(.xsnow) { position: relative; }
    /* Frost on the glass: a soft pale haze in from every edge, thicker in uneven clumps,
       like a snowy window. Thin, so chat stays readable. */
    .xsnow::before { content: ""; position: absolute; inset: 0;
      box-shadow: inset 0 0 14px 3px rgba(225, 240, 255, 0.32), inset 0 0 3px 1px rgba(255, 255, 255, 0.35); }
    .xsnow__frost { position: absolute; display: block; border-radius: 50%; width: var(--fw); height: var(--fh);
      margin: calc(var(--fh) / -2) 0 0 calc(var(--fw) / -2);
      background: radial-gradient(closest-side, rgba(235, 245, 255, var(--fo)), rgba(235, 245, 255, 0)); }
    .xsnow__f { position: absolute; display: block; color: #fff; opacity: var(--o);
      width: var(--s); height: var(--s); margin: calc(var(--s) / -2) 0 0 calc(var(--s) / -2);
      filter: drop-shadow(0 0 3px rgba(170, 215, 255, 0.75));
      animation: xsnow-twinkle var(--d) ease-in-out var(--w) infinite alternate, xsnow-turn var(--t) linear infinite; }
    .xsnow__f svg { display: block; width: 100%; height: 100%; }
    @keyframes xsnow-twinkle { from { opacity: calc(var(--o) * 0.35); scale: 0.82; } to { opacity: var(--o); scale: 1; } }
    @keyframes xsnow-turn { to { rotate: 360deg; } }
    /* Lights: a thin dark wire swagging along the top bar, small bulbs hanging from it, brand
       light blue, each glowing softly and slowly. */
    .xlights { position: absolute; left: 0; top: 0; right: 0; z-index: -1; pointer-events: none; }
    .xlights svg { display: block; overflow: visible; }
    .xwreath { position: absolute; display: block; filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5)); }
    .xwreath svg { display: block; width: 100%; height: 100%; }
    .xsnow__bulb { animation: xsnow-glow var(--d) ease-in-out var(--w) infinite alternate; }
    /* Slow and soft, never a beat: each bulb drifts between a gentle glow and a slightly
       brighter one on its own long, uneven cycle (Alex: the blinking was distracting). */
    @keyframes xsnow-glow { 0% { opacity: 0.8; filter: drop-shadow(0 0 2px var(--c)); } 37% { opacity: 0.92; filter: drop-shadow(0 0 3px var(--c)); } 61% { opacity: 0.85; filter: drop-shadow(0 0 2.5px var(--c)); } 100% { opacity: 1; filter: drop-shadow(0 0 4px var(--c)); } }
    @media (prefers-reduced-motion: reduce) { .xsnow__f, .xsnow__bulb { animation: none; } }
  `;
  document.head.append(style);

  const layer = document.createElement("div");
  layer.className = "xsnow";
  const rand = (a, b) => a + Math.random() * (b - a);

  // Snowflakes close together down both side edges, just inside the edge; frost on every edge.
  // Laid out again when OBS resizes the dock.
  function lay() {
    const w = innerWidth, h = innerHeight, gap = 22, inset = 10;
    const spots = [];
    for (let y = gap; y < h - gap / 2; y += gap) spots.push([inset, y], [w - inset, y]);
    // Frost clumps first (under the flakes), bunched thicker in the corners.
    const frost = [];
    const clump = (x, y, big) => {
      const c = document.createElement("i");
      c.className = "xsnow__frost";
      const fw = rand(30, 70) * big, fh = rand(14, 26) * big;
      const side = x <= 0 || x >= w; // on the left or right edge: stand the clump upright
      c.style.cssText = `left:${x}px;top:${y}px;--fw:${(side ? fh : fw).toFixed(0)}px;--fh:${(side ? fw : fh).toFixed(0)}px;--fo:${rand(0.18, 0.34).toFixed(2)}`;
      frost.push(c);
    };
    for (let x = 0; x < w; x += rand(28, 48)) { clump(x, 0, 1); clump(x, h, 1); }
    for (let y = 0; y < h; y += rand(28, 48)) { clump(0, y, 1); clump(w, y, 1); }
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) clump(x, y, 2.2);
    layer.replaceChildren(...frost, ...spots.map(([x, y]) => {
      const f = document.createElement("i");
      f.className = "xsnow__f";
      f.innerHTML = FLAKE;
      const s = rand(9, 16);
      f.style.cssText = `left:${x + rand(-3, 3)}px;top:${y + rand(-5, 5)}px;--s:${s.toFixed(1)}px;--o:${rand(0.4, 0.75).toFixed(2)};` +
        `--d:${rand(1.6, 3.2).toFixed(2)}s;--w:${(-rand(0, 3)).toFixed(2)}s;--t:${rand(14, 30).toFixed(1)}s;` +
        `animation-direction:alternate,${Math.random() < 0.5 ? "normal" : "reverse"}`;
      return f;
    }));
  }
  // A strand of lights along the top, inside the top bar (mods' pictures, numbers, buttons):
  // over the bar's background, under everything on it. Swags dip 7px, a bulb at each dip.
  const lightsBox = document.createElement("div");
  lightsBox.className = "xlights";
  function hang() {
    const bar = lightsBox.parentElement;
    const w = bar ? bar.clientWidth : innerWidth;
    const NS = "http://www.w3.org/2000/svg", dip = 7, base = 2;
    const n = Math.max(1, Math.round(w / 58)), span = w / n;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", w);
    svg.setAttribute("height", 28);
    let d = `M0 ${base}`;
    for (let j = 0; j < n; j++) d += ` Q${j * span + span / 2} ${base + dip * 2} ${(j + 1) * span} ${base}`;
    svg.innerHTML = `<path d="${d}" fill="none" stroke="#1d2a24" stroke-width="1.4"/>`;
    for (let j = 0; j < n; j++) {
      const c = "#7db0ef"; // brand light blue (no orange: Alex, 12-20)
      const g = document.createElementNS(NS, "g");
      g.setAttribute("class", "xsnow__bulb");
      g.setAttribute("transform", `translate(${(j * span + span / 2).toFixed(1)} ${base + dip}) rotate(${rand(-12, 12).toFixed(0)})`);
      g.style.cssText = `--c:${c};--d:${rand(5, 11).toFixed(2)}s;--w:${(-rand(0, 11)).toFixed(2)}s`;
      g.innerHTML = `<rect x="-2" y="-1" width="4" height="3.5" rx="0.8" fill="#3a4a42"/><ellipse cx="0" cy="6.5" rx="3.3" ry="4.6" fill="${c}"/><ellipse cx="-1" cy="5" rx="1" ry="1.6" fill="#fff" opacity=".55"/>`;
      svg.append(g);
    }
    lightsBox.replaceChildren(svg);
    delete lightsBox.dataset.w;
    wreaths();
  }
  // Small wreaths round the four round buttons at the top right, behind them in the top bar's
  // lights layer, so each button sits in the middle of its wreath.
  const WREATH = (() => {
    let g = "";
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * 360, dark = k % 2;
      g += `<ellipse cx="20" cy="4.2" rx="3.6" ry="1.9" fill="${dark ? "#1f6b3a" : "#2f8f4e"}" transform="rotate(${a + (dark ? 9 : -9)} 20 20)"/>`;
    }
    for (const a of [20, 95, 160, 235, 300]) g += `<circle cx="20" cy="3.4" r="1.3" fill="#d8323f" transform="rotate(${a} 20 20)"/>`;
    return `<svg viewBox="0 0 40 40" aria-hidden="true">${g}</svg>`;
  })();
  function wreaths() {
    const bar = lightsBox.parentElement;
    if (!bar) return;
    const b = bar.getBoundingClientRect();
    const btns = [...bar.querySelectorAll(":scope > .pill")].filter((e) => e.offsetWidth && e.offsetHeight).slice(-4);
    const key = btns.map((e) => { const r = e.getBoundingClientRect(); return `${r.left - b.left},${r.top - b.top},${r.width}`; }).join("|");
    if (key === lightsBox.dataset.w) return;
    lightsBox.dataset.w = key;
    lightsBox.querySelectorAll(".xwreath").forEach((x) => x.remove());
    for (const e of btns) {
      const r = e.getBoundingClientRect(), size = Math.max(r.width, r.height) + 11;
      const wr = document.createElement("i");
      wr.className = "xwreath";
      wr.innerHTML = WREATH;
      wr.style.cssText = `left:${(r.left - b.left + r.width / 2 - size / 2).toFixed(1)}px;top:${(r.top - b.top + r.height / 2 - size / 2).toFixed(1)}px;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px`;
      lightsBox.append(wr);
    }
  }
  let timer = 0;
  addEventListener("resize", () => { clearTimeout(timer); timer = setTimeout(() => { lay(); hang(); }, 150); });
  lay();
  // Into the custom chat once it's built (first, so everything in it draws on top).
  const mount = () => {
    const oc = document.querySelector(".oc"), bar = document.querySelector(".bar");
    if (oc && oc.firstElementChild !== layer) oc.prepend(layer);
    if (bar && bar.firstElementChild !== lightsBox) { bar.prepend(lightsBox); hang(); }
    else if (bar) wreaths(); // buttons can come and go: keep a wreath round each
    return !!(oc && bar);
  };
  // Keep watching (cheap: two lookups per change), so if the dock rebuilds its top bar or the
  // chat, the package goes straight back in.
  mount();
  new MutationObserver(mount).observe(document.body, { childList: true, subtree: true });
})();
