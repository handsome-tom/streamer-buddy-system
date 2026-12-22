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
  if ((window.top !== window && !window.TWITCH_ME) && !tbcDashChat) return; // (the dashboard's chats count: settings.js)

  const LINE = ".chat-line__message";
  // Twitch's notices: a watch streak shared, a sub, gift subs... A row with no chat line of its
  // own (or one inside it, when they added words). Read off real Twitch 2026-12-20.
  const NOTICE = '[data-test-selector="user-notice-line"]';
  const GLOW_MS = 5 * 60 * 1000;
  const FLAG_ICON = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 18V3M5 4h10l-2.5 3.5L15 11H5"/></svg>';

  const CLEAR_ICON = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 5l10 10M15 5L5 15"/></svg>';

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

  // ===== Notices (watch streaks, subs, gift subs) ==============================================
  // What you can flag is a chat line, or a whole row for one of Twitch's notices with nobody's
  // words in it. A notice with words is flagged by its chat line, as the note button is, and
  // the notice's own words go in front so the streamer knows it was a streak or a sub.

  // The row of Twitch's chat list something is in.
  function rowOf(el) {
    const list = el && tbcLineDock.list(el);
    if (!list || el === list) return null;
    let row = el;
    while (row.parentElement !== list) row = row.parentElement;
    return row;
  }
  const isNoticeRow = (el) => !el.matches(LINE) && !!el.querySelector(NOTICE);

  // What pointing at el would flag, or null.
  function target(el) {
    const row = rowOf(el);
    const words = row?.querySelector(LINE) || el.closest?.(LINE);
    if (words?.dataset.aUser) return words;
    return row && isNoticeRow(row) ? row : null;
  }

  // A notice's own words (not the chat line in it, Twitch's mod buttons or ours), emotes by name.
  function noticeText(el) {
    const notice = el.querySelector(NOTICE);
    if (!notice) return "";
    let text = "";
    const walk = (node) => {
      if (node.nodeType === 3) text += ` ${node.textContent} `;
      else if (node.tagName === "IMG") text += ` ${node.alt || ""} `;
      else if (node.nodeType === 1 && !node.matches(`${LINE}, button, svg, [class^="tbc-"]`)) node.childNodes.forEach(walk);
    };
    walk(notice);
    return text.replace(/\s+/g, " ").replace(/\s+([!.,:])/g, "$1").trim();
  }

  // Who and what a flaggable thing is: { chatter, text }, the same in every mod's chat.
  function itemKey(item) {
    if (isNoticeRow(item)) {
      const shown = item.querySelector(`${NOTICE} .chatter-name`)?.textContent.trim().toLowerCase() || "";
      return { chatter: /^[a-z0-9_]{1,25}$/.test(shown) ? shown : "", text: noticeText(item).slice(0, 500) };
    }
    const head = tbcLineBox(item)?.matches?.(`${NOTICE}, :has(${NOTICE})`) ? noticeText(tbcLineBox(item)) : "";
    const words = lineText(item);
    return { chatter: item.dataset.aUser || "", text: (head && words ? `${head} | ${words}` : head || words).slice(0, 500) };
  }

  // A line's emotes, { name: picture }, so a copy of it can show them.
  function lineEmotes(line) {
    const emotes = {};
    const where = isNoticeRow(line) ? `${NOTICE} img` : '[data-a-target="chat-line-message-body"] img';
    for (const img of line.querySelectorAll(where)) {
      if (img.alt && img.src) emotes[img.alt] = img.src;
    }
    return emotes;
  }

  // A line's name as shown and its colour as #rrggbb.
  function lineName(line) {
    const name = line.querySelector(isNoticeRow(line) ? `${NOTICE} .chatter-name` : '[data-a-target="chat-message-username"]');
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
    delete line.dataset.tbcFlagBy;
    line.classList.remove("tbc-inbox");
    line.tbcBoxMark?.remove();
    line.tbcBoxMark = null;
    line.querySelector(".tbc-flagpic")?.remove();
    line.querySelector(".tbc-flagby")?.remove();
    nameFlag(line);
  }

  // Who flagged or highlighted it, in small words under the message (2026-12-05: instead of
  // their picture, as in the streamer's chat).
  function tagBy(line, who) {
    const by = document.createElement("span");
    by.className = "tbc-flagby";
    by.textContent = `Highlighted by ${who}`;
    line.insertBefore(by, line.querySelector(":scope > :is(.tbc-notes, .tbc-cnotes)")); // right under the words, above notes
  }

  // In one of Twitch's own boxes (a first-time chatter, an announcement...) the highlight goes
  // round the whole box, over Twitch's own edge, instead of round the words inside it.
  function markBox(line, soft) {
    const box = tbcLineBox(line) || (isNoticeRow(line) ? rowBox(line) : null);
    if (!box) return;
    line.classList.add("tbc-inbox");
    const mark = document.createElement("div");
    mark.className = `tbc-boxmark${soft ? " tbc-boxmark--soft" : ""}`;
    const b = getComputedStyle(box);
    mark.style.inset = ["Top", "Right", "Bottom", "Left"].map((side) => `-${b[`border${side}Width`]}`).join(" ");
    mark.style.borderRadius = b.borderRadius;
    box.append(mark);
    line.tbcBoxMark = mark;
  }

  // The box a notice row draws: down its one-child wrappers to the first with more inside.
  function rowBox(row) {
    let el = row;
    for (;;) {
      const kids = [...el.children].filter((k) => !/^tbc-/.test(k.getAttribute("class") || ""));
      if (kids.length !== 1) return el === row ? null : el;
      el = kids[0];
    }
  }

  function glow(line, color, who, id) {
    unglow(line);
    if (tbcLineDock.lineOf(softButton) === line) softButton.remove(); // a flag says more
    line.dataset.tbcFlag = id;
    line.classList.add("tbc-flagged");
    markBox(line, false);
    line.style.setProperty("--tbc-flag", color || "#ffb31a");
    line.title = `Highlighted by ${who}`;
    line.dataset.tbcFlagBy = who;
    tagBy(line, who);
    nameFlag(line);
    line.tbcFlagTimer = setTimeout(() => {
      unglow(line);
      showAbove();
    }, GLOW_MS);
    showAbove();
  }

  // The soft highlight: a light yellow behind the line and who did it under it. No sound for the
  // streamer, nothing pinned. Its own button, pressed again, takes it off for everyone.
  function glowSoft(line, who, id) {
    if (line.classList.contains("tbc-flagged")) return; // a flag says more
    unglow(line);
    line.dataset.tbcFlag = id;
    line.classList.add("tbc-soft");
    markBox(line, true);
    line.title = `Highlighted by ${who}`;
    tagBy(line, who);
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
    if (!soft) softButton.remove();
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
      const notices = [...document.querySelectorAll(NOTICE)].map(rowOf).filter((r) => r && isNoticeRow(r));
      const lines = [...document.querySelectorAll(LINE), ...notices].sort((a, b) => (a.compareDocumentPosition(b) & 4 ? 1 : -1));
      const line = lines.find((l) => {
        const k = itemKey(l);
        return k.chatter === (m.f.chatter || "") && k.text === m.f.text;
      });
      if (line) m.f.soft ? glowSoft(line, m.f.from, m.f.id) : glow(line, m.f.color, m.f.from, m.f.id);
    } else if (m.t === "unflash") {
      const line = document.querySelector(`[data-tbc-flag="${CSS.escape(m.id)}"]`);
      if (line) {
        unglow(line);
        nameSoft(line);
        showAbove();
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
  // On a flagged line, the same square takes the flag off for everyone.
  function nameFlag(line) {
    if (tbcLineDock.lineOf(button) !== line) return;
    const on = line.classList.contains("tbc-flagged");
    button.title = on ? "Clear this flag for everyone" : "Flag this for the streamer";
    button.setAttribute("aria-label", button.title);
    button.innerHTML = on ? CLEAR_ICON : FLAG_ICON;
  }
  button.innerHTML = FLAG_ICON;
  async function flagLine(line, soft) {
    const channel = channelName();
    const { chatter, text } = line ? itemKey(line) : {};
    if (!channel || !text || (!chatter && !isNoticeRow(line))) return;
    const { chatColor } = await me;
    if (!port) return toast("Refresh Twitch and try again");
    port.postMessage({ t: "flag", channel, chatter, text, color: chatColor, emotes: lineEmotes(line), ...lineName(line), ...(soft ? { soft: true } : {}) });
  }
  button.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const line = tbcLineDock.lineOf(button);
    if (!line?.classList.contains("tbc-flagged")) return flagLine(line, false);
    port?.postMessage({ t: "unflag", id: line.dataset.tbcFlag });
    unglow(line);
    showAbove();
  });

  // Beside it: the soft highlight.
  const softButton = document.createElement("button");
  softButton.type = "button";
  softButton.className = "tbc-softbtn";
  softButton.innerHTML = SOFT_ICON;
  function nameSoft(line) {
    if (tbcLineDock.lineOf(softButton) !== line) return;
    const on = line.classList.contains("tbc-soft");
    softButton.title = on ? "Take the highlight off for everyone" : "Highlight this softly (light yellow, no sound)";
    softButton.setAttribute("aria-label", softButton.title);
    softButton.setAttribute("aria-pressed", String(on));
  }
  softButton.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const line = tbcLineDock.lineOf(softButton);
    if (!line?.classList.contains("tbc-soft")) return flagLine(line, true);
    port?.postMessage({ t: "unflag", id: line.dataset.tbcFlag });
    unglow(line);
    nameSoft(line);
  });
  me.then((p) => {
    if (p.chatColor) button.style.setProperty("--tbc-mycolor", p.chatColor); // its color when pointed at
  });

  document.addEventListener("mouseover", (e) => {
    const line = e.target.closest?.('.chat-input, [class*="chat-input-tray"]') ? null : target(e.target); // not the "Replying to" box
    if (!line) return;
    if (!showFlagging()) return;
    if (tbcLineDock.lineOf(button) !== line) {
      tbcLineDock.add(line, button);
      nameFlag(line);
    }
    if (tbcLineDock.lineOf(softButton) !== line && circle.features.includes("softFlag") && !line.classList.contains("tbc-flagged")) {
      tbcLineDock.add(line, softButton);
      nameSoft(line);
    }
  });
  setInterval(showFlagging, 1000); // Twitch changes channel without loading a new page

  // ===== Flags scrolled out of sight ===========================================================
  // Alex, 2026-12-20: once a flagged line has gone off the top of chat, a small orange glow
  // comes down from chat's top edge with a tiny picture of whoever flagged it (one per person).
  // Scroll back up until the line shows again and both go. Click a picture and chat scrolls up
  // to that person's flagged line nearest the top edge (Alex, 2026-12-20).
  const aboveMarks = new Map(); // chat's scrolling box -> its glow
  function showAbove() {
    const want = new Map();
    for (const line of document.querySelectorAll(".tbc-flagged")) {
      const list = tbcLineDock.list(line);
      const scroller = list?.closest(".scrollable-area, .simplebar-scroll-content");
      if (!scroller) continue;
      const box = scroller.getBoundingClientRect();
      const r = line.getBoundingClientRect();
      if (!r.height || r.bottom > box.top + 1) continue; // still in sight, or below
      if (!want.has(scroller)) want.set(scroller, new Set());
      if (line.dataset.tbcFlagBy) want.get(scroller).add(line.dataset.tbcFlagBy);
    }
    for (const [scroller, mark] of aboveMarks) {
      if (want.has(scroller)) continue;
      aboveMarks.delete(scroller);
      mark.classList.remove("tbc-flagabove--on");
      setTimeout(() => mark.isConnected && !mark.classList.contains("tbc-flagabove--on") && mark.remove(), 250);
    }
    for (const [scroller, who] of want) {
      let mark = aboveMarks.get(scroller);
      if (!mark) {
        mark = document.createElement("div");
        mark.className = "tbc-flagabove";
        mark.setAttribute("aria-hidden", "true");
        mark.innerHTML = '<div class="tbc-flagabove__pics"></div>';
        mark.tbcScroller = scroller;
        document.body.append(mark);
        aboveMarks.set(scroller, mark);
        requestAnimationFrame(() => mark.classList.add("tbc-flagabove--on"));
      }
      const box = scroller.getBoundingClientRect();
      Object.assign(mark.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px` });
      const pics = mark.firstElementChild;
      const have = [...pics.children].map((p) => p.dataset.who).join(",");
      if (have === [...who].join(",")) continue;
      pics.replaceChildren(
        ...[...who].slice(0, 5).map((login) => {
          const pic = document.createElement("span");
          pic.className = "tbc-flagabove__pic";
          pic.dataset.who = login;
          pic.title = `Flagged by ${login}: click to go to it`;
          pic.setAttribute("role", "button");
          pic.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            goTo(mark.tbcScroller, login);
          });
          person(login).then((p) => {
            if (p.profileImageURL) pic.style.backgroundImage = `url("${p.profileImageURL}")`;
            else pic.textContent = login[0].toUpperCase();
            if (p.chatColor) pic.style.setProperty("--tbc-who", p.chatColor);
          });
          return pic;
        })
      );
    }
  }
  // Up to the flagged line by this person that went off the top most recently.
  function goTo(scroller, login) {
    const top = scroller.getBoundingClientRect().top;
    const gone = [...scroller.querySelectorAll(".tbc-flagged")].filter((l) => l.dataset.tbcFlagBy === login && l.getBoundingClientRect().bottom <= top + 1);
    const line = gone.at(-1);
    if (!line) return;
    // Chat alone scrolls (scrollIntoView would move the page around it too), the line to the middle.
    const box = scroller.getBoundingClientRect(), r = line.getBoundingClientRect();
    scroller.scrollTo({ top: scroller.scrollTop + r.top - box.top - Math.max(0, (box.height - r.height) / 2), behavior: "smooth" });
  }
  document.addEventListener("scroll", showAbove, { capture: true, passive: true });
  window.addEventListener("resize", showAbove);
  tbcWatch(showAbove, 150); // new chat pushing flagged lines up and off

  connect();
});
