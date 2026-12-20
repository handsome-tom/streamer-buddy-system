// Flagging chat for the streamer: point at a line of Twitch chat and a small
// flag appears. Click it and the line goes to the streamer's quick strip in
// Streamer Buddy System (with who said it and who flagged it, for 5 minutes),
// and it glows in the chat of everyone connected with that streamer who's
// watching, in the colour of whoever flagged it. Only people with StreamSpace
// see the glow: it can't change Twitch's chat for anyone else.
//
// The flag only appears in the chat of a channel you and its streamer have both
// connected with in Streamer Buddy System (or your own channel), not on every
// stream you watch. background.js keeps the connection to the relay, using the
// sign-in the hub handed over, so the StreamSpace button has to have been signed in once.
//
// Wrapped so its names don't clash with the other scripts, and only started if
// it's switched on (settings.js).
whenOn("flag", "Flag chat lines to the streamer", () => {
  if ((window.top !== window && !window.TWITCH_ME)) return;

  const LINE = ".chat-line__message";
  const GLOW_MS = 5 * 60 * 1000;
  const FLAG_ICON = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 18V3M5 4h10l-2.5 3.5L15 11H5"/></svg>';

  // A highlighter, for the soft highlight.
  const SOFT_ICON = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 3.5l4 4-7 7H6v-3.5zM3 18h14"/></svg>';

  // The channel whose chat this is.
  function channelName() {
    const parts = location.pathname.split("/").filter(Boolean);
    const name = (parts[0] === "popout" || parts[0] === "moderator" ? parts[1] : parts[0])?.toLowerCase();
    return name && /^[a-z0-9_]+$/.test(name) ? name : null;
  }

  // A line's words, with emotes as their names.
  function lineText(line) {
    const parts = [...line.querySelectorAll('[data-a-target="chat-line-message-body"]')];
    let text = "";
    for (const part of parts) {
      const walk = (node) => {
        if (node.nodeType === 3) text += node.textContent;
        else if (node.tagName === "IMG") text += node.alt || "";
        else node.childNodes.forEach(walk);
      };
      walk(part);
    }
    return text.replace(/\s+/g, " ").trim();
  }

  // Someone's chat colour and picture from Twitch (public, no sign-in needed),
  // looked up once per person.
  const people = new Map();
  function person(login) {
    if (!people.has(login)) {
      people.set(
        login,
        fetch("https://gql.twitch.tv/gql", {
          method: "POST",
          headers: { "Client-Id": "kimne78kx3ncx6brgo4mv6wki5h1ko" },
          body: JSON.stringify({ query: "query($l:String!){ user(login:$l){ chatColor profileImageURL(width:50) } }", variables: { l: login } }),
        })
          .then((r) => r.json())
          .then((j) => j.data?.user || {})
          .catch(() => ({}))
      );
    }
    return people.get(login);
  }

  // You, from Twitch's "login" cookie.
  const myLogin = document.cookie.match(/(?:^|; )login=([^;]+)/)?.[1];
  const me = myLogin ? person(decodeURIComponent(myLogin)) : Promise.resolve({});

  // A line's emotes, { name: picture }, so a copy of it can show them.
  function lineEmotes(line) {
    const emotes = {};
    for (const img of line.querySelectorAll('[data-a-target="chat-line-message-body"] img')) {
      if (img.alt && img.src) emotes[img.alt] = img.src;
    }
    return emotes;
  }

  // A line's name as shown and its colour as #rrggbb.
  function lineName(line) {
    const name = line.querySelector('[data-a-target="chat-message-username"]');
    if (!name) return {};
    const rgb = getComputedStyle(name).color.match(/\d+/g) || [];
    const color = rgb.length >= 3 ? `#${rgb.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("")}` : undefined;
    return { chatterName: name.textContent.trim(), chatterColor: color };
  }

  function unglow(line) {
    clearTimeout(line.tbcFlagTimer);
    line.classList.remove("tbc-flagged", "tbc-soft");
    line.title = "";
    delete line.dataset.tbcFlag;
    line.querySelector(".tbc-flagpic")?.remove();
    line.querySelector(".tbc-flagby")?.remove();
    line.querySelector(".tbc-flagx")?.remove();
  }

  function glow(line, color, who, id) {
    unglow(line);
    if (softLine === line) dropSoft(); // a flag says more
    line.dataset.tbcFlag = id;
    line.classList.add("tbc-flagged");
    line.style.setProperty("--tbc-flag", color || "#ffb31a");
    line.title = `Highlighted by ${who}`;
    // Who flagged it, in small words under the message (2026-12-05: instead of their picture,
    // as in the streamer's chat).
    const by = document.createElement("span");
    by.className = "tbc-flagby";
    by.textContent = `Highlighted by ${who}`;
    line.append(by);
    // Pointing at the line shows an X that clears it for everyone.
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "tbc-flagx";
    clear.title = "Clear this flag for everyone";
    clear.setAttribute("aria-label", "Clear this flag for everyone");
    clear.textContent = "×";
    clear.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      port?.postMessage({ t: "unflag", id });
      unglow(line);
    });
    line.append(clear);
    line.tbcFlagTimer = setTimeout(() => unglow(line), GLOW_MS);
  }

  // The soft highlight: a light yellow behind the line, and nothing else. No sound for the
  // streamer, nothing pinned. Its own button, pressed again, takes it off for everyone.
  function glowSoft(line, who, id) {
    if (line.classList.contains("tbc-flagged")) return; // a flag says more
    unglow(line);
    line.dataset.tbcFlag = id;
    line.classList.add("tbc-soft");
    line.title = `Highlighted by ${who}`;
    line.tbcFlagTimer = setTimeout(() => unglow(line), GLOW_MS);
    nameSoft(line);
  }

  function toast(text) {
    document.querySelector(".tbc-flagtoast")?.remove();
    const t = document.createElement("div");
    t.className = "tbc-flagtoast";
    t.textContent = text;
    document.body.append(t);
    setTimeout(() => t.remove(), 4000);
  }

  // Can you flag here? Your own channel, or one you're connected with both ways.
  let circle = { me: null, mutual: [], features: [] };
  function canFlag() {
    const channel = channelName();
    return !!channel && !!circle.me && (channel === circle.me || circle.mutual.includes(channel));
  }

  // Elsewhere there's no flag, and no strip left of each line to make room for it.
  function showFlagging() {
    const can = canFlag();
    document.documentElement.classList.toggle("tbc-flagging", can);
    // The soft highlight needs a relay that knows it: an older one would send a full flag.
    const soft = can && circle.features.includes("softFlag");
    document.documentElement.classList.toggle("tbc-softing", soft);
    if (!can) button.remove();
    if (!soft) dropSoft();
    return can;
  }

  // ===== The relay, through background.js ====================================================

  let port = null;
  function connect() {
    try {
      port = chrome.runtime.connect({ name: "hub" });
    } catch {
      return; // the extension was reloaded under this page
    }
    port.onMessage.addListener(heard);
    port.onDisconnect.addListener(() => {
      port = null;
      setTimeout(connect, 1000);
    });
  }

  function heard(m) {
    if (m.t === "people") {
      circle = { me: m.me, mutual: m.mutual, features: m.features || [] };
      showFlagging();
    } else if (m.t === "flash" && m.f.kind === "chat" && m.f.channel === channelName()) {
      const lines = [...document.querySelectorAll(LINE)].reverse();
      const line = lines.find((l) => l.dataset.aUser === m.f.chatter && lineText(l) === m.f.text);
      if (line) m.f.soft ? glowSoft(line, m.f.from, m.f.id) : glow(line, m.f.color, m.f.from, m.f.id);
    } else if (m.t === "unflash") {
      const line = document.querySelector(`[data-tbc-flag="${CSS.escape(m.id)}"]`);
      if (line) {
        unglow(line);
        nameSoft(line);
      }
    } else if (m.t === "flashed" && m.kind === "chat") {
      toast(m.reached ? `Sent to ${m.to}` : `${m.to}'s panel isn't open, so only the chat glow went out`);
    } else if (m.t === "needSignin") {
      toast("Click the StreamSpace button and sign in first, then flag again");
    } else if (m.t === "error") {
      toast(m.why);
    }
  }

  // ===== The flag button =====================================================================

  const button = document.createElement("button");
  button.type = "button";
  button.className = "tbc-flagbtn";
  button.title = "Flag this for the streamer";
  button.setAttribute("aria-label", "Flag this for the streamer");
  button.innerHTML = FLAG_ICON;
  async function flagLine(line, soft) {
    const channel = channelName();
    const chatter = line?.dataset.aUser;
    const text = line && lineText(line);
    if (!channel || !chatter || !text) return;
    const { chatColor } = await me;
    if (!port) return toast("Refresh Twitch and try again");
    port.postMessage({ t: "flag", channel, chatter, text, color: chatColor, emotes: lineEmotes(line), ...lineName(line), ...(soft ? { soft: true } : {}) });
  }
  button.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    flagLine(button.closest(LINE), false);
  });

  // Beside it: the soft highlight. It hangs just outside chat's left edge, over the video, so
  // all three can be a size you can hit (Alex, 2026-12-20). Chat cuts off whatever leaves it,
  // so it sits on the page itself, riding along with its line. Where there's no room outside
  // (popout chat), it goes in the line, above the flag.
  const OUT_W = 18;
  let softLine = null; // the line it's for
  const softButton = document.createElement("button");
  softButton.type = "button";
  softButton.className = "tbc-softbtn";
  softButton.innerHTML = SOFT_ICON;
  function nameSoft(line) {
    if (softLine !== line) return;
    const on = line.classList.contains("tbc-soft");
    softButton.title = on ? "Take the highlight off for everyone" : "Highlight this softly (light yellow, no sound)";
    softButton.setAttribute("aria-label", softButton.title);
    softButton.setAttribute("aria-pressed", String(on));
  }
  softButton.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const line = softLine;
    if (!line?.classList.contains("tbc-soft")) return flagLine(line, true);
    port?.postMessage({ t: "unflag", id: line.dataset.tbcFlag });
    unglow(line);
    nameSoft(line);
  });
  me.then((p) => {
    if (p.chatColor) button.style.setProperty("--tbc-mycolor", p.chatColor); // its color when pointed at
  });

  function dropSoft() {
    softLine?.classList.remove("tbc-linehold");
    softLine = null;
    softButton.remove();
  }
  function placeSoft(line) {
    if (softLine !== line) dropSoft();
    softLine = line;
    const out = line.getBoundingClientRect().left >= OUT_W;
    softButton.classList.toggle("tbc-softbtn--out", out);
    const home = out ? document.body : line;
    if (softButton.parentElement !== home) home.append(softButton);
    nameSoft(line);
    if (out) rideSoft();
    else softButton.style.left = softButton.style.top = "";
  }
  // Outside, it goes where its line goes, and only while that row is in view.
  function rideSoft() {
    if (!softLine || !softButton.classList.contains("tbc-softbtn--out")) return;
    if (!softLine.isConnected) return dropSoft();
    const r = softLine.getBoundingClientRect();
    const box = softLine.closest('.chat-scrollable-area__message-container, [data-test-selector="chat-scrollable-area__message-container"]')?.closest(".scrollable-area, .simplebar-scroll-content")?.getBoundingClientRect();
    if (box && (r.top < box.top - 8 || r.top + 24 > box.bottom)) return dropSoft();
    softButton.style.left = `${r.left - OUT_W}px`;
    softButton.style.top = `${r.top + 6}px`;
  }
  document.addEventListener("scroll", rideSoft, { capture: true, passive: true });
  window.addEventListener("resize", rideSoft);
  tbcWatch(rideSoft, 100); // new chat moving the lines along
  // Off the window altogether.
  document.documentElement.addEventListener("mouseleave", () => softButton.classList.contains("tbc-softbtn--out") && dropSoft());

  document.addEventListener("mouseover", (e) => {
    // On the highlight button outside, its line still counts as pointed at.
    if (softLine && softButton.classList.contains("tbc-softbtn--out")) {
      const on = softButton.contains(e.target);
      softLine.classList.toggle("tbc-linehold", on);
      if (on) return;
      if (!softLine.contains(e.target)) dropSoft();
    }
    const line = e.target.closest?.(LINE);
    if (!line || line.closest('.chat-input, [class*="chat-input-tray"]')) return; // not the "Replying to" box
    if (!showFlagging()) return;
    if (button.parentElement !== line) line.append(button);
    if (softLine !== line && circle.features.includes("softFlag") && !line.classList.contains("tbc-flagged")) placeSoft(line);
  });
  setInterval(showFlagging, 1000); // Twitch changes channel without loading a new page

  connect();
});
