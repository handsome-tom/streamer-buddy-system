// Keep your place in chat: click a message and an orange line goes under it, right across
// chat, for when you step away (the owner, 2026-12-20; the streamer's OBS chat has the same one,
// ownchat.js). Click another message and it moves there, or drag it up and down. A second
// click, on the line or on that same message, takes it off (the owner, 2026-12-29). Only you see it, on any channel's chat, and nothing is saved or sent.
//
// The line sits inside the message it's under and takes no room, so chat never moves.
// Twitch only keeps so many messages: when that one is gone from chat, so is the line.
//
// Started only if it's switched on (settings.js).
whenOn("placeline", "Keep your place in chat (click a message)", () => {
  // Clicks on these do their own thing: names, links, emotes, buttons, our notes and boxes.
  const BUSY = 'button, a, input, textarea, img, form, [role="button"], [contenteditable], [data-a-target="chat-message-username"], ' +
    '.seventv-chat-user, .tbc-place, .tbc-notes, .tbc-cnotes';
  const NOT_CHAT = '.chat-input, [class*="chat-input-tray"]'; // the "Replying to" box
  const TITLE = "Where you were. Click to take it off, drag to move it";

  const bar = document.createElement("div");
  bar.className = "tbc-place";
  bar.title = TITLE;
  bar.setAttribute("role", "separator");
  bar.setAttribute("aria-label", TITLE);

  function put(chatLine) {
    const line = tbcLineHost(chatLine); // under Twitch's box, if it's in one (settings.js)
    if (bar.parentElement === line) return;
    bar.parentElement?.classList.remove("tbc-placed");
    line.classList.add("tbc-placed");
    line.append(bar);
  }
  function off() {
    bar.parentElement?.classList.remove("tbc-placed");
    bar.remove();
  }
  let letGo = 0; // when the line itself was last let go: the click that comes with it isn't another one

  document.addEventListener("click", (e) => {
    const line = e.target.closest?.(TBC_CHAT_LINE);
    if (!line || e.button || e.target.closest(BUSY) || line.closest(NOT_CHAT)) return;
    if (String(getSelection() || "")) return; // selecting text, not marking a place
    if (Date.now() - letGo < 50) return;
    if (bar.isConnected && bar.parentElement === tbcLineHost(line)) off();
    else put(line);
  });

  // What scrolls the chat this line is in.
  function scrollerOf(line) {
    for (let p = line.parentElement; p && p !== document.body; p = p.parentElement) {
      if (p.scrollHeight > p.clientHeight && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
    }
    return null;
  }

  // Dragging: it follows the pointer from message to message, and chat scrolls along at
  // either end.
  bar.addEventListener("pointerdown", (e) => {
    if (e.button || !bar.parentElement) return;
    e.preventDefault();
    const scroller = scrollerOf(bar.parentElement);
    const holder = scroller || document.documentElement;
    const from = e.clientY;
    let y = from, moved = false; // moved: more than a click's wobble
    const follow = () => {
      let to = null;
      for (const l of holder.querySelectorAll(TBC_CHAT_LINE)) {
        if (l.closest(NOT_CHAT)) continue;
        const r = l.getBoundingClientRect();
        if (!r.height) continue;
        if (to && r.top + r.height / 2 >= y) break;
        to = l; // the last one whose middle is above the pointer, or the very first
      }
      if (to) put(to);
    };
    try {
      holder.setPointerCapture(e.pointerId); // not the line itself: moving an element drops its hold
    } catch {}
    bar.classList.add("tbc-place--moving");
    const edge = setInterval(() => {
      if (!scroller || !moved) return;
      const box = scroller.getBoundingClientRect();
      const by = y < box.top + 24 ? -12 : y > box.bottom - 24 ? 12 : 0;
      if (!by) return;
      scroller.scrollTop += by;
      follow();
    }, 40);
    const move = (ev) => {
      y = ev.clientY;
      moved ||= Math.abs(y - from) > 4;
      if (moved) follow();
    };
    const ENDS = ["pointerup", "pointercancel", "lostpointercapture"];
    const done = (ev) => {
      letGo = Date.now();
      if (ev.type === "pointerup" && !moved) off();
      clearInterval(edge);
      document.removeEventListener("pointermove", move);
      ENDS.forEach((t) => document.removeEventListener(t, done, true));
      bar.classList.remove("tbc-place--moving");
    };
    document.addEventListener("pointermove", move);
    ENDS.forEach((t) => document.addEventListener(t, done, true));
  });
});
