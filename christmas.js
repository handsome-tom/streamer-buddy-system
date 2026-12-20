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
  // Small wreaths (a real wreath picture) round the four round buttons at the top right, behind them in the top bar's
  // lights layer, so each button sits in the middle of its wreath.
  // The wreath: "wreath" from with icons Skeuo by Evergrow (MIT licence,
  // github.com/withevergrow/withicons), green with red berries and a red bow.
  const WREATH = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 24 24"><g fill="none"><path fill="#15110d" fill-opacity=".2" fill-rule="evenodd" d="m16.48 12.71l-.56.17l-.33.22l-.46.62l-.14.77l.22.75l-.7-.35l-.39-.04l-.58.1l-.51.3l-.27.28l-.31.72l-.31-.72l-.27-.28l-.51-.3l-.58-.1l-.39.04l-.7.35l.22-.75l-.07-.58l-.16-.36l-.37-.45l-.33-.22l-.76-.18l.65-.43l.24-.32l.2-.55v-.59l-.11-.38l-.47-.63l.78.09l.38-.09l.51-.3l.27-.28l.26-.53l.05-.78l.38.45l.33.22l.76.18l.76-.18l.33-.22l.38-.45l.05.78l.26.53l.27.28l.51.3l.38.09l.78-.09l-.47.63l-.13.77l.22.75l.38.45l.51.3Zm5.16-.56l-.13.59l-.26.53l-.39.46l-.49.34l.25.52l.11.57l-.06.76l-.2.55l-.33.47l-.6.49l-.53.23l-.76.09l-.16.95l-.51.81l-.61.46l-.93.26l-.76-.06l-.71-.3l-.34.49l-.46.39l-.73.32l-.59.08l-.59-.08l-.73-.32l-.46-.39l-.34-.49l-.52.25l-.57.11l-.76-.06l-.55-.2l-.47-.33l-.49-.6l-.23-.53l-.09-.76l-.95-.16l-.81-.51l-.46-.61l-.26-.93l.06-.76l.3-.71l-.49-.34l-.39-.46l-.32-.73l-.07-.59l.07-.59l.32-.73l.39-.46l.49-.34l-.3-.71l-.06-.76l.26-.93l.46-.61l.81-.51l.95-.16l.09-.76l.23-.53l.49-.6l.47-.33l.55-.2l.76-.06l.57.11l.52.25l.34-.49l.46-.39l.73-.32l.59-.07l.59.07l.73.32l.46.39l.34.49l.52-.25l.57-.11l.76.06l.55.2l.47.33l.49.6l.23.53l.09.76l.95.16l.81.51l.46.61l.26.93l-.06.76l-.3.71l.49.34l.49.63l.22.56Z" class="wm-shadow"/><path fill="#2e8b3a" fill-rule="evenodd" d="M14.12 3.28A2.4 2.4 0 0 1 17.8 5.4a2.4 2.4 0 0 1 2.12 3.68a2.4 2.4 0 0 1 0 4.24A2.4 2.4 0 0 1 17.8 17a2.4 2.4 0 0 1-3.68 2.12a2.4 2.4 0 0 1-4.24 0A2.4 2.4 0 0 1 6.2 17a2.4 2.4 0 0 1-2.12-3.68a2.4 2.4 0 0 1 0-4.24A2.4 2.4 0 0 1 6.2 5.4a2.4 2.4 0 0 1 3.68-2.12a2.4 2.4 0 0 1 4.24 0m-.65 3.88a1.7 1.7 0 0 1-2.94 0a1.7 1.7 0 0 1-2.25 1.89a1.7 1.7 0 0 1-.51 2.9a1.7 1.7 0 0 1 1.47 2.54A1.7 1.7 0 0 1 12 15.5a1.7 1.7 0 0 1 2.76-1.01a1.7 1.7 0 0 1 1.47-2.54a1.7 1.7 0 0 1-.51-2.9a1.7 1.7 0 0 1-2.25-1.89" class="wm-k"/><path fill="#5dae3e" stroke="#0f3d17" stroke-opacity=".5" stroke-width=".3" d="M10.68 6.12q1.62-.17 2.64-1.44q-1.62.17-2.64 1.44Zm3.99-2.18q.24 1.61 1.56 2.57q-.24-1.61-1.56-2.57Zm1.07 3.58q.96 1.32 2.56 1.56q-.95-1.32-2.56-1.56Zm3.88 2.36q-1.27 1.02-1.44 2.64q1.27-1.02 1.44-2.64Zm-2.56 2.72q-.67 1.49-.07 3q.66-1.49.07-3Zm-.11 4.54q-1.51-.59-3 .07q1.51.6 3-.07Zm-3.63-.86q-1.62.17-2.64 1.44q1.62-.17 2.64-1.44Zm-3.99 2.18q-.24-1.61-1.56-2.57q.24 1.61 1.56 2.57Zm-1.07-3.58q-.96-1.32-2.56-1.56q.95 1.32 2.56 1.56Zm-3.88-2.36q1.27-1.02 1.44-2.64q-1.27 1.02-1.44 2.64ZM6.94 9.8q.67-1.49.07-3q-.66 1.49-.07 3Zm.11-4.54q1.51.59 3-.07q-1.51-.6-3 .07Z" class="wm-k"/><path fill="#15110d" fill-opacity=".26" fill-rule="evenodd" d="m3.48 12.52l-.45-.31l.33.52Zm2.21 4.44l-.09-.76l-.95-.16l-.72-.43l.26.43l.4.42l.49.31Zm3.74-3.63l-.2-.53l-.47-.52l.1.66l-.22.75l.33-.21Zm2.01 1.19l-.12-.1l.08.28Zm1.65-6.91l-.51.29l-.78.09l-.73-.26l-.54-.57l-.05.78l-.26.53l-.27.28l-.51.3l-.38.09l-.78-.09l.47.63l.13.57l-.06.59l-.4.68l-.1.09l-.57-.36l-.58-.1l.65-.43l.24-.32l.2-.55v-.59l-.11-.38l-.47-.63l.78.09l.38-.09l.51-.3l.27-.28l.26-.53l.05-.78l.38.45l.33.22l.76.18l.76-.18l.33-.22l.38-.45v.59Zm2.03.64l-.78.09l-.38-.09l-.41-.23l.36.6l.68.43l.26-.51Zm.51 2.9l-.42-.22l.12.25Zm1.96-6.53l-.39-.02l-.05-.58l-.17-.52l.5.61l.23.53Zm2.69 3.37l-.24.88l-.72-.59l.25-.52l.11-.57l-.02-.58l-.19-.62l.34.37l.29.5l.16.55Zm.92 3.21l-.21-.97l-.31-.51l-.31-.33l.22.81l-.13.99l-.38.69l-.76.64l.25.52l.11.57l-.06.76l-.2.55l-.33.47l-.6.49l-.53.23l-.76.09l-.09.76l-.34.7l-.53.55l-.5.29l-.55.16l-.58.02l-.57-.11l-.52-.25l-.34.49l-.46.39l-.73.32l-.59.08l-.59-.08l-.73-.32l-.46-.39l-.34-.49l-.71.3l-.76.06l-.75-.18l-.63-.38l.58.77l.65.41l.55.16l.58.02l.57-.11l.52-.25l.34.49l.46.39l.54.26l.58.13l.79-.07l.56-.22l.63-.49l.34-.49l.52.25l.57.11l.58-.02l.55-.16l.5-.29l.53-.55l.34-.7l.09-.76l.58-.05l.54-.18l.49-.31l.51-.58l.3-.71l.07-.57l-.07-.57l-.3-.71l.49-.34l.39-.46l.32-.73Z" class="wm-k"/><path fill="#fff" fill-opacity=".4" fill-rule="evenodd" d="m4.68 14.12l-.5-.35l-.14.49l-.02.51l.1.5l.21.45l.05-.89Zm2.14 4.08l-.02-.4h-.18Zm1.94-5.4l-.39-.05l.31-.15l.22.24Zm2.56 2.14h-.78l-.7.35l.15-.36l.07-.5l.43-.02l.32.07l.42.25l.24.26Zm.58.27l-.11-.07l.04-.12Zm.18 0l.09-.19l.07.2Zm1.31-12.27l-.79-.13l-.78.13l-.7.38l-.64.76l-.71-.3l-.76-.06l-.75.18l-.65.41l-.58.77l-.18.54l-.05.58l-.76.09l-.53.23l-.6.49l-.33.47l-.2.55l-.06.76l.11.57l.25.52l-.49.34l-.49.63l-.26.75l-.01.72l-.3-.77v-.7l.15-.5l.27-.45l.82-.74l-.35-1.19l.02-.51l.14-.48l.36-.57l.52-.43l.46-.2l.89-.17l.23-1.05l.23-.45l.34-.37l.57-.36l.65-.16l.67.05l.86.3l.74-.82l.45-.27l.5-.15l.52-.02l.52.11l.47.23l.41.36Zm.66 5.22v.16l-.11-.17l.13-.19Zm.46 6.16l-.18-.09l.07.2Zm.26-.2l-.19-.1l.06.19Zm1.01-2.42h.02l.01.03Zm.13.44l-.18-.11l.2-.05Zm.27-2.15l-.33.49l-.13.74l-.29-.62l.05-.67l.46.01l.38-.09Zm.65 2.76l-.35-.18l-.37-.33l-.5.16l-.39.29l-.19.26l-.17.45l.09 1.32l-1.28-.32l-.48.08l-.42.25l-.22.23l-.32.56l.26.4l.11.38l.31-.72l.27-.28l.51-.3l.58-.1l.39.04l.7.35l-.22-.75l.07-.58l.16-.36l.37-.45l.33-.22Zm.14-8.84l-.59-.46l-.64-.21h-.68l-.78.25l.44.59l.52-.25l.57-.11l.58.02Zm2.49 2.5l-.52-.43l-.57-.22l.03.44l.58.05Z" class="wm-k"/><path stroke="#0f3d17" stroke-linejoin="round" stroke-width=".55" d="M14.12 3.28A2.4 2.4 0 0 1 17.8 5.4a2.4 2.4 0 0 1 2.12 3.68a2.4 2.4 0 0 1 0 4.24A2.4 2.4 0 0 1 17.8 17a2.4 2.4 0 0 1-3.68 2.12a2.4 2.4 0 0 1-4.24 0A2.4 2.4 0 0 1 6.2 17a2.4 2.4 0 0 1-2.12-3.68a2.4 2.4 0 0 1 0-4.24A2.4 2.4 0 0 1 6.2 5.4a2.4 2.4 0 0 1 3.68-2.12a2.4 2.4 0 0 1 4.24 0Zm-.65 3.88a1.7 1.7 0 0 1-2.94 0a1.7 1.7 0 0 1-2.25 1.89a1.7 1.7 0 0 1-.51 2.9a1.7 1.7 0 0 1 1.47 2.54A1.7 1.7 0 0 1 12 15.5a1.7 1.7 0 0 1 2.76-1.01a1.7 1.7 0 0 1 1.47-2.54a1.7 1.7 0 0 1-.51-2.9a1.7 1.7 0 0 1-2.25-1.89Z" class="wm-k"/><circle cx="6.8" cy="6.08" r=".95" fill="#d7263d" stroke="#6e0f18" stroke-width=".35" class="wm-deco"/><circle cx="6.5" cy="5.78" r=".3" fill="#fff" fill-opacity=".9" class="wm-deco"/><circle cx="8.35" cy="5.83" r=".95" fill="#d7263d" stroke="#6e0f18" stroke-width=".35" class="wm-deco"/><circle cx="8.05" cy="5.53" r=".3" fill="#fff" fill-opacity=".9" class="wm-deco"/><circle cx="7.6" cy="7.03" r=".95" fill="#d7263d" stroke="#6e0f18" stroke-width=".35" class="wm-deco"/><circle cx="7.3" cy="6.73" r=".3" fill="#fff" fill-opacity=".9" class="wm-deco"/><circle cx="16.03" cy="6.5" r=".95" fill="#d7263d" stroke="#6e0f18" stroke-width=".35" class="wm-deco"/><circle cx="15.73" cy="6.2" r=".3" fill="#fff" fill-opacity=".9" class="wm-deco"/><circle cx="17.58" cy="6.25" r=".95" fill="#d7263d" stroke="#6e0f18" stroke-width=".35" class="wm-deco"/><circle cx="17.28" cy="5.95" r=".3" fill="#fff" fill-opacity=".9" class="wm-deco"/><circle cx="16.83" cy="7.45" r=".95" fill="#d7263d" stroke="#6e0f18" stroke-width=".35" class="wm-deco"/><circle cx="16.53" cy="7.15" r=".3" fill="#fff" fill-opacity=".9" class="wm-deco"/><circle cx="16.03" cy="15.5" r=".95" fill="#d7263d" stroke="#6e0f18" stroke-width=".35" class="wm-deco"/><circle cx="15.73" cy="15.2" r=".3" fill="#fff" fill-opacity=".9" class="wm-deco"/><circle cx="17.58" cy="15.25" r=".95" fill="#d7263d" stroke="#6e0f18" stroke-width=".35" class="wm-deco"/><circle cx="17.28" cy="14.95" r=".3" fill="#fff" fill-opacity=".9" class="wm-deco"/><circle cx="16.83" cy="16.45" r=".95" fill="#d7263d" stroke="#6e0f18" stroke-width=".35" class="wm-deco"/><circle cx="16.53" cy="16.15" r=".3" fill="#fff" fill-opacity=".9" class="wm-deco"/><path fill="#d7263d" d="m11.3 19.4l-1.9 3l1.4-.3l.9.8l.5-3.3Zm1.4 0l1.9 3l-1.4-.3l-.9.8l-.5-3.3Z" class="wm-a"/><path fill="#15110d" fill-opacity=".26" fill-rule="evenodd" d="m11.7 22.9l-.9-.8l-1.4.3l.32-.5l.81-.17l.9.8l.3-1.98l-.17-1.09l.32.07l-.08.07l.03.22l-.1.73l.16 1.09Zm2.9-.5l-1.93-2.99l1.66 2.62l-1.4-.3l-.71.62l.08.55l.9-.8Z" class="wm-a"/><path fill="#fff" fill-opacity=".45" fill-rule="evenodd" d="m11.64 19.6l.03.22l-.07-.02l-1.55 2.44l-.65.16l.21-.06l1.81-2.83l.39.15Zm.34-.04v-.01l.02.01Zm.02 0l.02-.01v.01Zm.51 3.12l-.21-1.36l.2-1.32l-.19-.04l-.11.7l.1.66l-.05.3l.16 1.17Zm-.2-2.73l.05-.35l-.17.05l.39-.14l.22.34Z" class="wm-a"/><path stroke="#6e0f18" stroke-linejoin="round" stroke-width=".45" d="m11.3 19.4l-1.9 3l1.4-.3l.9.8l.5-3.3Zm1.4 0l1.9 3l-1.4-.3l-.9.8l-.5-3.3Z" class="wm-a"/><path fill="#d7263d" d="M12 18.6c-1.4-1.4-4.4-2.2-4.6-.2s3 2 4.6 1c1.6 1 4.8 1 4.6-1s-3.2-1.2-4.6.2" class="wm-a"/><path fill="#15110d" fill-opacity=".26" fill-rule="evenodd" d="m16.61 18.56l-.12-.6l-.33-.45l.11.76l-.23.63l-.52.42l-.71.23l-.67.06l-.87-.08l-.85-.22l-.75-.36l-1.08.46l-1.22.19l-1.14-.12l-.74-.38l.23.35l.31.25l.39.18l.61.14l.67.03l.88-.1l.83-.26l.59-.29l.59.29l.66.22l1.39.14l.8-.12l.65-.3l.41-.51Z" class="wm-a"/><path fill="#fff" fill-opacity=".45" fill-rule="evenodd" d="m11.48 18.4l-.69-.45l-.79-.35l-.77-.18l-.57-.02l-.46.11l-.34.24l-.22.4l-.05.55l.17.49l.06-.62l.25-.47l.41-.29l.52-.12l.61.01l.65.15Zm4.69-.61l-.27-.23l-.44-.15l-.99.06l-1.26.48l-1.19.83l.34.3l.81-.64l1.13-.54l.97-.21h.45Z" class="wm-a"/><path stroke="#6e0f18" stroke-linejoin="round" stroke-width=".5" d="M12 18.6c-1.4-1.4-4.4-2.2-4.6-.2s3 2 4.6 1c1.6 1 4.8 1 4.6-1s-3.2-1.2-4.6.2Z" class="wm-a"/><path fill="#d7263d" d="M10.9 18.6a1.1 1.1 0 1 1 2.2 0a1.1 1.1 0 1 1-2.2 0" class="wm-a"/><path fill="#15110d" fill-opacity=".26" fill-rule="evenodd" d="m13.1 18.6l-.07-.38l-.27-.41l.1.3v.38l-.13.36l-.24.29l-.33.19l-.38.07l-.38-.07l-.38-.24l.43.46l.36.13h.38l.36-.13l.29-.24l.19-.33Z" class="wm-a"/><path fill="#fff" fill-opacity=".45" fill-rule="evenodd" d="m12.62 17.89l-.57-.05l-.52.24l-.32.46l-.06.54l-.11-.31v-.34l.12-.32l.22-.25l.29-.17l.33-.06l.33.06l.36.23Z" class="wm-a"/><path stroke="#6e0f18" stroke-linejoin="round" stroke-width=".45" d="M10.9 18.6a1.1 1.1 0 1 1 2.2 0a1.1 1.1 0 1 1-2.2 0Z" class="wm-a"/></g></svg>`;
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
      const r = e.getBoundingClientRect(), size = (Math.max(r.width, r.height) + 12) * 1.5; // the wreath fills about 2/3 of its picture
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
