// THE CHRISTMAS PACKAGE (Alex, 2026-12-20), just for the holidays: frosted edges, snowflakes
// down both sides and a strand of lights along the top bar of the OBS custom chat, all of it
// behind the chat and its controls, plus a bee-in-a-Santa-hat button left of the stats
// button that turns Christmas mode on and off.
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
    /* Christmas mode off: the package hides; only the bee button stays, so it can come back. */
    body.xmas-off :is(.xsnow, .xlights) { display: none !important; }
    .xmas-btn { order: 2; padding: 0 !important; overflow: hidden; } /* same place in the row as the round buttons */
    .xmas-btn svg { display: block; width: 24px; height: 24px; margin: auto; }
    body.xmas-off .xmas-btn svg { filter: grayscale(1); opacity: 0.55; }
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
  }
  // Christmas mode on and off: a small round button, a bee in a Santa hat, just left of the
  // stats button (the bee: Fluent Emoji "honeybee", Microsoft, MIT; the hat drawn here).
  // Remembered on this computer.
  const BEE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" aria-hidden="true"><g fill="none"><path fill="#212121" d="M5.43 13.36c-.28 0-.5-.22-.5-.5V12c0-.71-.4-1.35-1.04-1.67l-.67-.38a.5.5 0 1 1 .44-.9l.68.38c.98.49 1.59 1.47 1.59 2.57v.86c0 .28-.22.5-.5.5M24.3 27.001h-1.47c-1.02 0-1.84-.83-1.84-1.84v-3.36c0-.41.34-.75.75-.75s.75.34.75.75v3.35c0 .19.15.34.34.34h1.47c.41 0 .75.34.75.75s-.34.76-.75.76m-14.5 1.98c-.19 0-.38-.07-.53-.22a.754.754 0 0 1 0-1.06l.65-.65c.36-.36.56-.85.56-1.36v-1.89c0-.41.34-.75.75-.75s.75.34.75.75v1.89c0 .91-.36 1.77-1 2.42l-.65.65c-.15.15-.34.22-.53.22m8.84-.22c.15.15.34.22.53.22s.38-.07.53-.22c.29-.29.29-.77 0-1.06l-.65-.65c-.36-.36-.56-.85-.56-1.36v-1.89c0-.41-.34-.75-.75-.75s-.75.34-.75.75v1.89c0 .91.35 1.77 1 2.42zM28 16.36l1.78.38c.29.06.29.47 0 .54l-1.78.38l-1-.66z"/><path fill="#ffb02e" d="M17 25.001h2.11c.647 0 1.282-.09 1.89-.26L23.5 17L21 9.28a7 7 0 0 0-1.89-.259H17L15 17zM12 9.147a8 8 0 0 0-4.819 2.884L7.5 13.5v7l-.306 1.507A8 8 0 0 0 12 24.875L14.5 17zM24.5 17l1.5-3.377l2 2.755v1.267l-2 2.754z"/><path fill="#533566" d="M16.98 9.021h-3.77c-.42.01-.83.06-1.23.13v15.72c.4.07.81.12 1.23.13h3.77zm-8.61 4.36c0-.75-.6-1.35-1.34-1.36h-.08c-2.74 0-4.95 2.24-4.95 5s2.22 5 4.95 5h.08c.75-.02 1.34-.62 1.34-1.37zm16.67-1.08l.94 1.3v6.8l-.94 1.3c-.94 1.5-2.4 2.57-4.06 3.03V9.271c1.67.47 3.12 1.53 4.06 3.03"/><path fill="#aeddff" d="M14.94 4.74A4.47 4.47 0 0 1 18.57 3c2.39.04 4.35 1.99 4.41 4.38a4.49 4.49 0 0 1-4.49 4.6H10.9c-.55 0-.86-.63-.54-1.07l4.5-6.06c.02-.03.04-.05.06-.08z"/><path fill="#212121" d="M5.44 18.001a1 1 0 1 0 0-2a1 1 0 0 0 0 2"/></g><g transform="translate(-0.6 4.2) scale(.8) rotate(-16 7 7)"><path d="M2.5 10.2 C3.2 5 6.2 1.6 10.6 2.2 C12.4 2.5 13.4 4.2 13 6.4 C12.2 5.2 11 4.9 10.2 5.6 C9.2 6.6 9.6 8.6 10.6 10.2 Z" fill="#e23b3b"/><path d="M8.6 3.6 C10.4 3 12.2 3.6 12.6 5.6" fill="none" stroke="#b82626" stroke-width=".7" opacity=".6"/><rect x="1.4" y="9.2" width="10.4" height="3.1" rx="1.55" fill="#fff"/><circle cx="13.2" cy="6.9" r="1.75" fill="#fff"/></g></svg>`;
  const KEY = "xmasMode";
  const isOn = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "pill pill--icon xmas-btn";
  btn.innerHTML = BEE;
  function show() {
    const on = isOn();
    document.body.classList.toggle("xmas-off", !on);
    btn.setAttribute("aria-pressed", String(on));
    btn.title = btn.ariaLabel = on ? "Christmas mode: on (click to turn off)" : "Christmas mode: off (click to turn on)";
  }
  btn.addEventListener("click", () => {
    try { localStorage.setItem(KEY, isOn() ? "off" : "on"); } catch {}
    show();
  });
  show();
  let timer = 0;
  addEventListener("resize", () => { clearTimeout(timer); timer = setTimeout(() => { lay(); hang(); }, 150); });
  lay();
  // Into the custom chat once it's built (first, so everything in it draws on top).
  const mount = () => {
    const oc = document.querySelector(".oc"), bar = document.querySelector(".bar");
    if (oc && oc.firstElementChild !== layer) oc.prepend(layer);
    if (bar && bar.firstElementChild !== lightsBox) { bar.prepend(lightsBox); hang(); }
    // The bee button, just left of the stats button once it's there (else before the first
    // round button that shows).
    if (bar) {
      const before = bar.querySelector(":scope > .tally-btn") ||
        [...bar.querySelectorAll(":scope > .pill--icon:not(.xmas-btn)")].find((e) => e.offsetWidth);
      if (before && btn.nextElementSibling !== before) before.before(btn);
    }
    return !!(oc && bar);
  };
  // Keep watching (cheap: two lookups per change), so if the dock rebuilds its top bar or the
  // chat, the package goes straight back in.
  mount();
  new MutationObserver(mount).observe(document.body, { childList: true, subtree: true });
})();
