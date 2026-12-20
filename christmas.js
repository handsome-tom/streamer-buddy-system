// THE CHRISTMAS PACKAGE (Alex, 2026-12-20), just for the holidays: frosted edges, snowflakes
// round the edge and a small strand of lights along the top of the OBS custom chat.
// Everything lives in this file. To take it out: remove "christmas.js" from the list of
// scripts in index.html, run python3 dev/csp.py, and delete this file.
(() => {
  // A smooth six-armed flake, each arm with a little V near its tip.
  const arm = "M12 12V2.5M12 6l-2.6-2.4M12 6l2.6-2.4";
  const FLAKE = `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${
    [0, 60, 120, 180, 240, 300].map((r) => `<path d="${arm}" transform="rotate(${r} 12 12)"/>`).join("")
  }</g><circle cx="12" cy="12" r="1.8" fill="currentColor"/></svg>`;

  const style = document.createElement("style");
  style.textContent = `
    .xsnow { position: fixed; inset: 0; z-index: 2147483000; pointer-events: none; overflow: hidden; }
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
    /* Lights: a thin dark wire swagging along the top, small bulbs hanging from it, brand light
       blue with some orange, each glowing softly on its own beat. */
    .xsnow__lights { position: absolute; left: 0; top: 0; overflow: visible; }
    .xsnow__bulb { animation: xsnow-glow var(--d) ease-in-out var(--w) infinite alternate; }
    @keyframes xsnow-glow { from { opacity: 0.55; filter: drop-shadow(0 0 1px var(--c)); } to { opacity: 1; filter: drop-shadow(0 0 4px var(--c)) drop-shadow(0 0 7px var(--c)); } }
    @media (prefers-reduced-motion: reduce) { .xsnow__f, .xsnow__bulb { animation: none; } }
  `;
  document.head.append(style);

  const layer = document.createElement("div");
  layer.className = "xsnow";
  const rand = (a, b) => a + Math.random() * (b - a);

  // Flakes spaced along all four edges, sitting just inside the edge so they read as a frame
  // without covering chat. Laid out again when OBS resizes the dock.
  function lay() {
    const w = innerWidth, h = innerHeight, gap = 46, inset = 7;
    const spots = [];
    for (let x = gap / 2; x < w; x += gap) spots.push([x, inset], [x, h - inset]);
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
    // The strand of lights along the top: swags 58px wide dipping 7px, a bulb at each dip.
    const NS = "http://www.w3.org/2000/svg", span = 58, dip = 7;
    const lights = document.createElementNS(NS, "svg");
    lights.setAttribute("class", "xsnow__lights");
    lights.setAttribute("width", w);
    lights.setAttribute("height", 26);
    let d = "M0 2";
    for (let x = 0; x < w + span; x += span) d += ` Q${x + span / 2} ${2 + dip * 2} ${x + span} 2`;
    const wire = document.createElementNS(NS, "path");
    wire.setAttribute("d", d);
    wire.setAttribute("fill", "none");
    wire.setAttribute("stroke", "#1d2a24");
    wire.setAttribute("stroke-width", "1.4");
    lights.append(wire);
    let i = 0;
    for (let x = span / 2; x < w; x += span, i++) {
      const c = i % 3 === 1 ? "#ff8a1f" : "#7db0ef"; // brand orange every third, brand light blue
      const g = document.createElementNS(NS, "g");
      g.setAttribute("class", "xsnow__bulb");
      g.setAttribute("transform", `translate(${x} ${2 + dip}) rotate(${rand(-12, 12).toFixed(0)})`);
      g.style.cssText = `--c:${c};--d:${rand(0.9, 1.8).toFixed(2)}s;--w:${(-rand(0, 2)).toFixed(2)}s`;
      g.innerHTML = `<rect x="-2" y="-1" width="4" height="3.5" rx="0.8" fill="#3a4a42"/><ellipse cx="0" cy="6.5" rx="3.3" ry="4.6" fill="${c}"/><ellipse cx="-1" cy="5" rx="1" ry="1.6" fill="#fff" opacity=".55"/>`;
      lights.append(g);
    }
    layer.replaceChildren(...frost, lights, ...spots.filter(([, y]) => y > 20).map(([x, y]) => {
      const f = document.createElement("i");
      f.className = "xsnow__f";
      f.innerHTML = FLAKE;
      const s = rand(9, 16);
      f.style.cssText = `left:${x + rand(-6, 6)}px;top:${y}px;--s:${s.toFixed(1)}px;--o:${rand(0.55, 0.95).toFixed(2)};` +
        `--d:${rand(1.6, 3.2).toFixed(2)}s;--w:${(-rand(0, 3)).toFixed(2)}s;--t:${rand(14, 30).toFixed(1)}s;` +
        `animation-direction:alternate,${Math.random() < 0.5 ? "normal" : "reverse"}`;
      return f;
    }));
  }
  let timer = 0;
  addEventListener("resize", () => { clearTimeout(timer); timer = setTimeout(lay, 150); });
  lay();
  document.body.append(layer);
})();
