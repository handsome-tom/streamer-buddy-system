// Chat notes: a note on one line of any channel's chat, for the people you're connected with.
//
// Move toward the right of a line of chat, where Twitch's reply and three-dot buttons
// are, and after a moment a small dot with a speech bubble appears just left of them.
// Click it and a box opens above the line; Enter sends. The note slides up into a bubble above that line, with your
// picture and name, for everyone you're connected with both ways, on any channel's
// regular chat. When you're in that streamer's circle (it's your channel, or you and they
// are connected both ways), they and their connections see it too, in their chat dock.
// Nobody else sees it.
//
// The same works on a VOD's chat replay, for a note on something in the past: it's
// kept against that comment's moment, as if it had been written live.
//
// Notes belong to their moment in the stream. The relay keeps each one against when
// it was written (and drops it after 60 days, about as long as Twitch keeps a VOD).
// Watching that broadcast's VOD back, the note comes back on the same comment as chat
// replay reaches it. There's no list of notes anywhere: only the bubbles on their lines.
//
// A note finds its line by who said it and what they said. On a VOD the comment's time
// has to fit too (written up to 15 minutes after it), so a repeated message picks the
// right one. You can take back your own note with the × on it.
//
// Secret Chat (the chat box's tab, modtalk.js) comes through here too: a chat note
// marked secret (the relay keeps it from the streamer), drawn as its own rounded line in
// chat with the Connections icon, not as a reply to anyone. "Just me" notes from the same
// tab are drawn the same way, from this browser's storage only.
//
// And everything said to the streamer (the owner, 2026-12-18): every question and info message,
// from any mod, is a line of its own in this chat for all of them, saying which it is, with
// how it was answered and everyone's reactions. It stays in chat, and comes back in the VOD's
// replay. The relay's group feed keeps them (its feedGet / feed / unfeed).
//
// Wrapped so its names don't clash with the other scripts, and only started if
// it's switched on (settings.js).
whenOn("chatnotes", "Notes on chat lines for mods", () => {
  if ((window.top !== window && !window.tbcDashTest) && !tbcDashChat) return; // (the dashboard's chats count: settings.js)

  const LIVE_LINE = TBC_CHAT_LINE; // Twitch's chat or 7TV's (settings.js)
  // A VOD's chat replay: the old page's comments, and the replay editor's (what the streamer
  // and editors get, with the activity timeline under the video: vodeditor.js). The editor's
  // class names end in a code that changes ("message--SVU4b"); the start doesn't.
  const NEW_VOD_LINE = '[class*="chatColumn--"] ol > li[class*="message--"]';
  const VOD_LINE = `.vod-message, ${NEW_VOD_LINE}`;
  const isNewVod = (line) => line.matches(NEW_VOD_LINE);
  const REPLY_BOX = '.chat-input, [class*="chat-input-tray"]';
  const HOVER_MS = 0; // shows the moment you point at a line, with Twitch's reply button
  const NEAR_RIGHT = 0; // anywhere on the line, as Twitch's reply button does
  const LIVE_LOOKBACK_MS = 12 * 60 * 60 * 1000; // notes asked for on opening a live channel
  const VOD_BEFORE_S = 15 * 60; // a note can be written this long after its comment
  const VOD_AFTER_S = 60; // ... or seem a little before it (the stream's delay)
  const CROSSED_MS = 5000; // live: clocks and lines crossing on the way
  const SETTLE_MS = 15000; // live: how long chat gets to fill in after opening before notes stay put
  // One whose place isn't in this chat (Twitch only brings back the last few lines) goes at the
  // top on opening it, or under the newest line, only this soon after it was said. Older ones
  // stay out: they hung alone in an empty chat into the next day (the owner, 2026-12-27).
  const EARLIER_MS = 30 * 60 * 1000;
  const ALONE_MS = 3 * 60 * 60 * 1000; // ... and how long one stays in a chat with no lines at all
  const CLEARED_MS = 1500; // no lines for this long, where there were some: chat was cleared
  const MAX_BODY = 300;
  const BUBBLE_ICON = '<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h12a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 16 14h-6l-4 3v-3H4a1.5 1.5 0 0 1-1.5-1.5v-7A1.5 1.5 0 0 1 4 4z"/></svg>';
  // The side panel's Connections tab icon (two pixel people), and a pixel lock for Just me.
  const CONNECTIONS_ICON = '<svg viewBox="0 0 9 8" width="14" height="12" aria-hidden="true" fill="currentColor" shape-rendering="crispEdges"><path d="M1 0h2v1h-2zM6 0h2v1h-2zM1 1h2v1h-2zM6 1h2v1h-2zM1 3h2v1h-2zM6 3h2v1h-2zM0 4h4v1h-4zM5 4h4v1h-4zM0 5h4v1h-4zM5 5h4v1h-4zM0 6h4v1h-4zM5 6h4v1h-4z"/></svg>';
  const LOCK_ICON = '<svg viewBox="0 0 7 8" width="11" height="12" aria-hidden="true" fill="currentColor" shape-rendering="crispEdges"><path d="M2 0h3v1h-3zM1 1h1v1h-1zM5 1h1v1h-1zM1 2h1v1h-1zM5 2h1v1h-1zM0 3h7v1h-7zM0 4h3v1h-3zM4 4h3v1h-3zM0 5h3v1h-3zM4 5h3v1h-3zM0 6h7v1h-7zM0 7h7v1h-7z"/></svg>';
  const PRIVATE_KEY = "privateNotes"; // Just-me notes, kept only in this browser (modtalk.js writes them)

  // ===== Where we are =========================================================================

  const vodId = () => tbcPath().match(/^\/videos\/(\d+)/)?.[1] || null;

  // The live channel whose chat this is (null on a VOD).
  function liveChannel() {
    if (vodId()) return null;
    const parts = tbcPath().split("/").filter(Boolean);
    const name = (parts[0] === "popout" || parts[0] === "moderator" ? parts[1] : parts[0])?.toLowerCase();
    return name && /^[a-z0-9_]+$/.test(name) && name !== "directory" && name !== "videos" ? name : null;
  }

  // The VOD being watched: { id, channel, start } once Twitch has said.
  let vod = null;
  let vodAsking = null;
  function loadVod() {
    const id = vodId();
    if (!id) return (vod = null);
    if (vod?.id === id || vodAsking === id) return;
    vodAsking = id;
    vod = null;
    tbcLookup("video", { id })
      .then((j) => {
        if (vodId() !== id) return;
        const v = j?.data;
        if (v?.start && v.channel) {
          vod = { id, channel: v.channel.toLowerCase(), start: v.start };
          askNotes();
        }
      })
      .catch(() => {})
      .finally(() => {
        if (vodAsking === id) vodAsking = null;
      });
  }

  const channel = () => liveChannel() || vod?.channel || null;

  // Notes work on any channel once you're signed in to Streamer Buddy System; the relay
  // decides who sees each one.
  let circle = { me: null, mutual: [], features: [] };
  // Who you are and your circle, as last heard: kept so the note button is there from the
  // first hover after Twitch loads, instead of popping in once the relay answers.
  let circleKept = ""; // what's saved as "notesCircle", so it's only written when it changes
  chrome.storage.local.get("notesCircle", (d) => {
    if (d?.notesCircle) circleKept ||= JSON.stringify({ me: d.notesCircle.me, mutual: d.notesCircle.mutual });
    if (!circle.me && d?.notesCircle?.me) circle = d.notesCircle;
  });
  function canNote() {
    return !!channel() && !!circle.me;
  }

  // ===== People ===============================================================================

  // Someone's picture and chat colour from Twitch (public), looked up once each.
  const people = new Map();
  function person(login) {
    if (!people.has(login)) {
      people.set(
        login,
        tbcPerson(login)
      );
    }
    return people.get(login);
  }
  window.tbcChatColor = (login) => person(login).then((p) => p.chatColor); // modtalk.js's small feed
  const myLogin = decodeURIComponent(document.cookie.match(/(?:^|; )login=([^;]+)/)?.[1] || "");
  let myColor; // your chat colour, looked up ahead so sending never waits
  if (myLogin) person(myLogin).then((p) => (myColor = p.chatColor));

  // ===== Lines ================================================================================

  const lineSel = () => (vodId() ? VOD_LINE : LIVE_LINE);

  function lineChatter(line) {
    if (vodId() && isNewVod(line)) return line.querySelector('[class*="name--"]')?.textContent.trim().toLowerCase() || null;
    if (vodId()) return line.querySelector('[data-a-target="chat-message-username"]')?.dataset.aUser?.toLowerCase() || null;
    return tbcLineChatter(line);
  }

  function lineName(line) {
    if (vodId() && isNewVod(line)) return line.querySelector('[class*="name--"]')?.textContent.trim() || "";
    if (vodId()) return line.querySelector('[data-a-target="chat-message-username"]')?.textContent.trim() || "";
    return tbcLineName(line);
  }

  // A line's words, with emotes as their names (the same on a live line and its VOD comment).
  function lineText(line) {
    // The replay editor's line is time, badges, name, ": ", then the words and emotes.
    const parts = vodId() && isNewVod(line)
      ? [...line.childNodes].slice([...line.childNodes].indexOf(line.querySelector(':scope > [class*="separator--"]')) + 1 || line.childNodes.length)
      : vodId()
      ? [...line.querySelectorAll(".video-chat__message")]
      : tbcLineBodies(line);
    let text = "";
    const walk = (node) => {
      if (node.nodeType === 3) text += node.textContent;
      else if (node.tagName === "IMG") text += node.alt || "";
      else if (!node.classList?.contains("tbc-notes") && !node.classList?.contains("tbc-cnotes")) node.childNodes.forEach(walk);
    };
    parts.forEach(walk);
    if (vodId()) text = text.replace(/^\s*:\s*/, ""); // the ": " after the name
    return text.replace(/\s+/g, " ").trim();
  }

  // A VOD comment's time in the video, in seconds, from its "1:00:16".
  function lineTime(line) {
    const m = line.querySelector('.vod-message__header, :scope > [class*="time--"]')?.textContent.match(/(?:(\d+):)?(\d+):(\d\d)/);
    return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : null;
  }

  // Where a line's bubbles go: inside it on live chat (on its row if Twitch drew a box round
  // it: settings.js), in its row on a VOD (the comment itself is laid out in columns).
  const hostOf = (line) => (vodId() ? line.closest("li") || line : tbcLineHost(line));

  // ===== Notes ================================================================================

  let notes = []; // this channel's (or this VOD's) notes, oldest first
  let notesHad = ""; // the chat (as notesFor) whose notes have been answered once
  let caughtUp = 0; // live: when the relay's line last came back and notes were asked for again
  let settled = 0; // live: when chat has had its time to fill in (SETTLE_MS)
  let notesFor = null; // what they're for: "live:<channel>" or "vod:<id>"

  // The lines on screen by who said what: "chatter\ntext" -> [lines], oldest first.
  function lineIndex() {
    if (!vodId()) document.dispatchEvent(new Event("tbc-chat-times")); // each line's moment (chattime-page.js)
    const index = new Map();
    index.timed = []; // live: the lines whose moment is known, oldest first
    for (const l of document.querySelectorAll(lineSel())) {
      const key = `${lineChatter(l)}\n${lineText(l)}`;
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(l);
      if (!vodId() && sentAt(l) && !l.closest(REPLY_BOX)) index.timed.push(l);
    }
    return index;
  }

  // The best line on screen for a note, or null.
  function bestLine(n, index = lineIndex()) {
    // A VOD: a note on someone's comment goes on that comment. A line of its own (Secret Chat,
    // something said to the streamer) goes where it was sent, by its moment in the video: it
    // went only by the words of the comment before it, and a Secret Chat line whose comment
    // couldn't be found again never came back at all (the owner, 2026-12-25).
    if (vodId()) return isBar(n) ? lineBefore(n) || saidOn(n, index) : saidOn(n, index);
    const said = saidOn(n, index);
    if (!isBar(n)) return said;
    // Live, a line of its own goes where it was sent: after the last line from before that
    // moment, so a refresh puts it back in the same place (the owner, 2026-12-23: they went by the
    // words of the line before alone, and jumped around). The line it was sent after, if
    // that's within a few seconds of it: messages cross on the way.
    const before = lineBeforeLive(n, index);
    if (!before) return said && !sentAt(said) ? said : null; // (no times here: 7TV's chat)
    return said && sentAt(said) && sentAt(before) - sentAt(said) < 10000 ? said : before;
  }
  const sentAt = (line) => Number(line.dataset.tbcAt) || 0;
  function lineBeforeLive(n, index) {
    for (let i = index.timed.length - 1; i >= 0; i--) if (sentAt(index.timed[i]) <= n.at) return index.timed[i];
    return null;
  }
  // On a VOD, something said to the streamer whose chat line isn't there to find (it was sent
  // from the side panel, or the line is gone): the last comment before that moment, once the
  // video has got there.
  function lineBefore(n) {
    if (!vod) return null;
    const at = (n.at - vod.start) / 1000;
    const now = document.querySelector("video")?.currentTime;
    if (now != null && now < at) return null;
    let best = null;
    for (const l of document.querySelectorAll(VOD_LINE)) {
      const t = lineTime(l);
      if (t != null && t <= at) best = l;
    }
    return best;
  }
  function saidOn(n, index) {
    const lines = index.get(`${n.chatter}\n${n.text}`) || [];
    if (!lines.length) return null;
    if (!vodId()) {
      // The same words can be said twice: the last time before the note was written.
      const timed = lines.filter(sentAt);
      if (!timed.length) return lines[lines.length - 1]; // the newest one
      return timed.filter((l) => sentAt(l) <= n.at + CROSSED_MS).pop() || null;
    }
    if (!vod) return null;
    const at = (n.at - vod.start) / 1000;
    let best = null;
    let gap = Infinity;
    for (const l of lines) {
      const t = lineTime(l);
      if (t == null || t > at + VOD_AFTER_S || t < at - VOD_BEFORE_S) continue;
      if (Math.abs(at - t) < gap) [best, gap] = [l, Math.abs(at - t)];
    }
    return best;
  }

  // plain: with no reply arrow (the dashboard's chat of a past broadcast draws these too).
  function bubble(n, plain) {
    const b = document.createElement("div");
    b.className = "tbc-note";
    b.dataset.tbcNote = n.id;
    if (plain) b.dataset.tbcPlain = "1";
    const pic = document.createElement("span");
    pic.className = "tbc-note__pic";
    pic.textContent = (n.from[0] || "?").toUpperCase();
    // An iPhone-style text bubble: the writer's picture and name inside it at the top,
    // the note, and the time tucked in the bottom corner. Someone else's sits on the left
    // with its tail bottom-left; yours on the right in brighter blue, tail bottom-right.
    // (Secret Chat and Just-me notes are their own line instead: see barsOf.)
    const mine = n.private || n.from === circle.me;
    if (mine) b.classList.add("tbc-note--mine");
    // The bubble is in the writer's Twitch name color (sent with the note, or looked up),
    // with dark text on a light color so it stays readable.
    const paint = (c) => {
      if (!/^#[0-9a-f]{6}$/i.test(c || "")) return false;
      // White words, unless the color itself is light (yellow, spring green, pale
      // colors): only then dark words, so mid colors like blue or purple stay white.
      const rgb = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
      const [r, g, bl] = rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      const light = 0.2126 * r + 0.7152 * g + 0.0722 * bl > 0.4;
      b.style.setProperty("--note-c", c);
      b.classList.toggle("tbc-note--light", light);
      return true;
    };
    // A Just-me note keeps its own quiet slate color (styles.css), whatever your name color.
    // From one of the channel's VIPs (the relay marks it): Twitch's VIP pink, whoever they are
    // (the owner, 2026-12-24).
    if (n.vip) b.classList.add("tbc-note--vip");
    const painted = n.private || paint(n.vip ? "#e005b9" : n.color);
    const main = document.createElement("div");
    main.className = "tbc-note__main";
    const name = document.createElement("b");
    name.className = "tbc-note__who";
    name.textContent = n.from;
    const body = document.createElement("span");
    body.className = "tbc-note__body";
    body.textContent = n.body;
    const when = document.createElement("span");
    when.className = "tbc-note__when";
    when.textContent = new Date(n.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    when.title = new Date(n.at).toLocaleString();
    if (mine) name.textContent = "You";
    const head = document.createElement("span");
    head.className = "tbc-note__head";
    head.append(pic, name);
    // From Secret Chat (modtalk.js): the Connections icon by the name, so it's clear
    // it's for your connections (the streamer can't see it). A Just-me note gets a lock.
    if (n.secret || n.private) {
      b.classList.add(n.private ? "tbc-note--private" : "tbc-note--connections");
      const badge = document.createElement("span");
      badge.className = "tbc-note__badge";
      badge.title = n.private ? "Just you: this note stays on this computer" : "Secret Chat: only your connections see this, never the streamer";
      badge.innerHTML = n.private ? LOCK_ICON : CONNECTIONS_ICON;
      head.append(badge);
    }
    // From the stream's log (VOD only): or the group feed: a question, message or info message between a
    // mod and the streamer, back where it was sent, saying what it was, and how it ended.
    const extra = [];
    if (n.kind) {
      b.classList.add("tbc-note--log", `tbc-note--${n.kind}`);
      if (n.feed) b.classList.add("tbc-note--feed");
      const toMe = n.to === circle.me;
      const toWho = n.to?.startsWith("#") ? (n.to === "#everyone" ? "everyone" : n.to.slice(1)) : toMe ? "you" : n.to;
      const tag = document.createElement("span");
      tag.className = "tbc-note__tag";
      const what = (n.vip ? { ask: "VIP question", info: "VIP message", say: "VIP message" } : { ask: "Question", info: "Mod message", say: "Message" })[n.kind] || (n.kind === "love" ? "!vanish" : "");
      tag.textContent = mine || n.from === n.channel || toMe ? `${what} to ${toWho}` : what;
      // Its kind's icon in front, as in the box mods send from: the question mark, Info's bolt
      // (amber), !vanish's little devil (pink, softly glowing) (the owner, 2026-12-20).
      const KIND_ICON = {
        ask: '<path d="M7 7.2a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 1.8v.7" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2"/><circle cx="10" cy="15.6" r="1.3" fill="currentColor"/>',
        info: '<path d="M11 2 4 11.5h5L8 18l7-9.5h-5z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/>',
        love: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="M5.2 7.6 4 3.2l3.6 2.4M14.8 7.6 16 3.2l-3.6 2.4"/><circle cx="10" cy="11.2" r="6"/><path d="M6.9 9.3l2.1 1.1M13.1 9.3 11 10.4"/><path d="M7.1 13.1q2.9 2.7 5.8 0"/></g>',
      };
      if (KIND_ICON[n.kind]) {
        const icon = document.createElement("span");
        icon.className = `tbc-note__kind tbc-note__kind--${n.kind}`;
        icon.innerHTML = `<svg viewBox="0 0 20 20" width="13" height="13" aria-hidden="true">${KIND_ICON[n.kind]}</svg>`;
        head.append(icon);
      }
      tag.title = tag.textContent;
      head.append(tag);
      const SAID = { t: "♥ Loved", y: "✓ Yes", n: "✕ No", m: "? Maybe" };
      const answers = Object.entries(n.answers || {}).map(([who, a]) => `${who === circle.me ? "You" : who}: ${a.code === "c" || a.code === "x" ? a.text : SAID[a.code] || a.text || "answered"}`);
      if (answers.length) {
        const ans = document.createElement("span");
        ans.className = "tbc-note__answer";
        ans.textContent = `→ ${answers.join(" · ")}`;
        extra.push(ans);
        const pics = [...new Set(Object.values(n.answers).map((a) => a.code))].map(answerPic).filter(Boolean);
        if (pics.length) {
          const row = document.createElement("span");
          row.className = "tbc-note__anspics";
          row.append(...pics);
          extra.push(row);
        }
      } else if (n.passed?.length || n.seen?.length) {
        const ans = document.createElement("span");
        ans.className = "tbc-note__answer tbc-note__answer--quiet";
        ans.textContent = n.passed?.length ? "Saw it, no answer needed" : `Seen by ${n.seen.map((w) => (w === circle.me ? "you" : w)).join(", ")}`;
        extra.push(ans);
      }
      // Anyone who sees it can react, to a question too (the owner, 2026-12-27).
      if (n.feed) extra.push(reactions(n, mine), ...othersReacted(n, mine));
    }
    // Secret Chat: react instead of replying (the owner, 2026-12-27). Only once the relay keeps them.
    if (n.secret && !n.private && !n.kind && (n.reacts || circle.features?.includes("secretReacts"))) extra.push(reactions(n, mine, circle.features?.includes("secretReacts")), ...othersReacted(n, mine));
    main.append(head, body, ...extra, when);
    b.append(main);
    // A reply: what it answers, small, above its words ("↩ name: their words").
    if (n.re) {
      b.classList.add("tbc-note--reply");
      const quote = document.createElement("span");
      quote.className = "tbc-note__quote";
      quote.textContent = `↩ ${n.reFrom === circle.me ? "You" : n.reFrom || "a note"}${n.reBody ? `: ${n.reBody}` : ""}`;
      main.insertBefore(quote, body);
    }
    // Anyone who can see a note (a Secret Chat message, a note on a line, or a reply to
    // either) can reply to it. Not a Just-me note, or one from the stream's log.
    // Something said to the streamer (a question, message or quick info) can be replied to
    // as well, by the mods and the streamer alike (the owner, 2026-12-20).
    if (!plain && !n.private && (!n.kind || (n.feed && IN_CHAT.includes(n.kind)))) {
      const r = document.createElement("button");
      r.type = "button";
      r.className = "tbc-note__reply";
      r.title = "Reply";
      r.setAttribute("aria-label", "Reply");
      r.textContent = "↩";
      r.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openReply(n, b);
      });
      b.append(r);
    }
    // A question that's been answered or seen stays, so only take back what still can be.
    if (mine && !(n.feed && n.kind !== "info" && (n.answers || n.passed?.length || n.seen?.length))) {
      const x = document.createElement("button");
      x.type = "button";
      x.className = "tbc-note__x";
      x.title = "Take back this note";
      x.setAttribute("aria-label", "Take back this note");
      x.textContent = "×";
      x.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (n.private) forgetPrivate(n.id);
        else send({ t: "unnote", id: n.id, channel: n.channel, at: n.at });
      });
      b.append(x);
    }
    person(n.from).then((p) => {
      if (p.displayName && !mine) name.textContent = p.displayName;
      if (!painted) paint(p.chatColor);
      if (!p.profileImageURL) return;
      const img = document.createElement("img");
      img.className = "tbc-note__pic";
      img.src = p.profileImageURL;
      img.alt = "";
      pic.replaceWith(img);
    });
    return b;
  }

  // The dashboard's chat of a past broadcast (dashboard.js) puts these in at their moment.
  window.tbcNoteBubble = (n) => bubble(n, true);

  // Reactions on an info message: who gave which, and a button to give yours (the streamer's
  // own four). One each; a click on yours takes it back.
  const ANSWER_PIC = { t: "answer-thanks.png", y: "answer-yes.gif", n: "answer-no.gif", m: "answer-maybe.gif", a: "react-agree.png", l: "react-laugh.png", f: "react-flirty.png", w: "react-notes.png", b: "react-bad.png" };
  // The streamer's answer pictures, as in their dock, large beside the small mark (the owner, 2026-12-23).
  // (size: "sm" for anyone's but the streamer's, "pick" in the four to choose from.)
  function answerPic(code, size) {
    if (!ANSWER_PIC[code]) return null;
    const img = document.createElement("img");
    img.className = `tbc-note__anspic${size ? ` tbc-note__anspic--${size}` : ""}`;
    img.alt = "";
    try {
      img.src = chrome.runtime.getURL(`icons/${ANSWER_PIC[code]}`);
    } catch {
      return null; // the extension was reloaded under this page
    }
    return img;
  }
  const REACTS = [["t", "♥", "Loved"], ["y", "✓", "Yes"], ["n", "✕", "No"], ["m", "?", "Maybe"]];
  // The mods' own five, on what's said to the streamer (the owner, 2026-12-27): not the streamer's pictures.
  const MOD_REACTS = [["a", "", "Agree"], ["l", "", "Laughing"], ["f", "", "Flirty"], ["w", "", "Taking notes"], ["b", "", "Something bad"]];
  let picking = ""; // the one whose four are open to pick from
  function reactions(n, mine, can = true) {
    const row = document.createElement("span");
    row.className = "tbc-note__rx";
    const one = (code, words, title, cls, run, pic) => {
      const r = document.createElement("button");
      r.type = "button";
      r.className = `tbc-note__rxb tbc-note__rxb--${code}${cls}`;
      r.textContent = words;
      if (pic) {
        r.classList.add("tbc-note__rxb--pic");
        r.append(pic);
      }
      r.title = title;
      r.setAttribute("aria-label", title);
      r.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        run();
      });
      row.append(r);
    };
    const my = n.reacts?.[circle.me];
    const give = (code) => {
      picking = "";
      send({ t: "react", channel: n.channel, at: n.at, id: n.id, code });
      redrawNote(n);
    };
    for (const [code, mark, label] of REACTS) {
      // Only the streamer's own gets the picture; everyone else's is a small line (othersReacted).
      if (n.reacts?.[n.channel] === code) one(code, mark, `${label}: ${n.channel === circle.me ? "you" : n.channel}`, my === code ? " tbc-note__rxb--mine" : "", () => !mine && give(my === code ? "" : code), answerPic(code));
    }
    if (mine || !can) return row;
    // Mods: their five emotes right there, one click, no "React" (the owner, 2026-12-27). Only once
    // the relay keeps them; the streamer, and Secret Chat, still have the four behind "React".
    if (n.feed && n.channel !== circle.me && circle.features?.includes("modReacts")) {
      if (!my) for (const [code, , label] of MOD_REACTS) {
        const pic = answerPic(code, "pick");
        one(code, pic ? "" : label, label, " tbc-note__rxb--pick", () => give(code), pic);
      }
      return row;
    }
    if (picking === n.id) {
      // The four to pick from are the pictures themselves, no marks (the owner, 2026-12-27).
      for (const [code, mark, label] of REACTS) {
        if (my === code) continue;
        const pic = answerPic(code, "pick");
        one(code, pic ? "" : mark, label, " tbc-note__rxb--pick", () => give(code), pic);
      }
    } else if (!my) {
      one("add", "React", `React to what ${n.from} said`, "", () => {
        picking = n.id;
        redrawNote(n);
      });
    }
    return row;
  }
  // What mods and anyone else but the streamer gave: a small line each at the bottom, the
  // picture small and who gave it (the owner, 2026-12-26: the streamer's response is the big one;
  // 12-27: the picture, not a mark and words). A click on the line with yours in it takes
  // yours back.
  const REACTED = { t: "liked it", y: "said yes", n: "said no", m: "said maybe", a: "agreed", l: "laughed", f: "flirted", w: "took notes", b: "said something's bad" };
  function othersReacted(n, mine) {
    return [...REACTS, ...MOD_REACTS].flatMap(([code, mark, label]) => {
      const who = Object.keys(n.reacts || {}).filter((w) => w !== n.channel && n.reacts[w] === code);
      if (!who.length) return [];
      const yours = !mine && who.includes(circle.me);
      const line = document.createElement(yours ? "button" : "span");
      line.className = "tbc-note__by";
      const names = who.map((w) => (w === circle.me ? "You" : w)).sort((a, b) => (b === "You") - (a === "You"));
      const write = () => {
        const some = names.length > 3 ? [...names.slice(0, 2), `${names.length - 2} others`] : names;
        const said = some.length > 1 ? `${some.slice(0, -1).join(", ")} and ${some.at(-1)}` : some[0];
        const pic = answerPic(code, "sm");
        line.replaceChildren(...(pic ? [pic, said] : [`${mark} ${said} ${REACTED[code]}`.trim()]));
        line.title = `${label}: ${names.join(", ")}${yours ? " (click to take yours back)" : ""}`;
        line.setAttribute("aria-label", `${names.join(", ")} ${REACTED[code]}${yours ? " (click to take yours back)" : ""}`);
      };
      write();
      names.forEach((w, i) => w !== "You" && person(w).then((p) => {
        if (!p.displayName) return;
        names[i] = p.displayName;
        write();
      }));
      if (yours) {
        line.type = "button";
        line.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          send({ t: "react", channel: n.channel, at: n.at, id: n.id, code: "" });
        });
      }
      return [line];
    });
  }
  // Draw one again where it is (answered, seen, or a reaction).
  function redrawNote(n) {
    const old = document.querySelector(`[data-tbc-note="${CSS.escape(n.id)}"]`);
    if (!old) return;
    const b = bubble(n, !!old.dataset.tbcPlain);
    b.dataset.tbcRoot = old.dataset.tbcRoot || n.id;
    keepDown(old, () => old.replaceWith(b)); // an answer makes it taller
  }

  // The box of bubbles under a line, replies to it (made if asked). Above Secret Chat
  // lines, which come after it in chat rather than answering it (the owner, 2026-12-20: was above).
  function stackOf(line, make) {
    const host = hostOf(line);
    let stack = host.querySelector(":scope > .tbc-notes");
    if (!stack && make) {
      stack = document.createElement("div");
      stack.className = "tbc-notes";
      host.insertBefore(stack, host.querySelector(":scope > .tbc-cnotes"));
      if (host === line || vodId()) host.classList.add("tbc-noted"); // the comment it's about, lit faintly
    }
    return stack;
  }

  // Secret Chat and Just-me notes aren't about anyone's message: each is its own line
  // in chat, a rounded bar with no tail, just after the line that was newest when it was
  // written (that's what keeps it in its place in chat, and in the VOD's chat replay).
  // That line isn't lit up, since it's not a reply to it.
  // One sent with no chat line to go by (a quiet chat, or your own) carries its writer's own
  // name and words instead: a line of its own too.
  const noLine = (n) => !!n.text && n.chatter === n.from && String(n.body || "").startsWith(n.text);
  const isBar = (n) => !!(n.secret || n.private || n.kind || n.feedRe || noLine(n));
  // Where those go in a chat with no lines at all (nobody's streaming, just people talking):
  // at the end of the empty chat.
  const CHAT_LIST = '[data-test-selector="chat-scrollable-area__message-container"], .chat-scrollable-area__message-container';
  function barsAlone() {
    const list = document.querySelector(CHAT_LIST);
    let bars = list?.querySelector(":scope > .tbc-cnotes");
    if (list && !bars) {
      bars = document.createElement("div");
      bars.className = "tbc-cnotes";
      list.append(bars);
    }
    return bars;
  }
  function barsOf(line, make, fresh) {
    // One that just came in goes below a raid or the like that came after that line.
    const host = (fresh && !vodId() && tbcRowsAfter(line).pop()) || hostOf(line);
    let bars = host.querySelector(":scope > .tbc-cnotes");
    if (!bars && make) {
      bars = document.createElement("div");
      bars.className = "tbc-cnotes";
      host.append(bars);
      keepOutOfLight(host, bars);
    }
    return bars;
  }

  // Connections lines sit inside the line they came after, but they aren't replies to it, so
  // when that line is lit (it has replies) the light stops just above them (the owner, 2026-12-20:
  // unrelated lines were getting tied into the replies' lit area). styles.css reads --tbc-cn-cut.
  const cutWatch = typeof ResizeObserver === "function" ? new ResizeObserver((all) => all.forEach((e) => setCut(e.target.parentElement))) : null;
  function setCut(host) {
    const bars = host?.querySelector(":scope > .tbc-cnotes");
    if (!bars) return host?.style.removeProperty("--tbc-cn-cut");
    const cut = host.getBoundingClientRect().bottom - bars.getBoundingClientRect().top + 3;
    host.style.setProperty("--tbc-cn-cut", `${Math.max(0, Math.round(cut))}px`);
  }
  function keepOutOfLight(host, bars) {
    setCut(host);
    cutWatch?.observe(bars);
  }

  // Put a note on its line (moving it if a better one turned up), if it's on screen.
  function place(n, fresh, index, placed) {
    if (!chatReady()) {
      if (fresh && isBar(n)) n.loose = true; // (never dropped, as below)
      return; // placeAll puts it in, once chat is
    }
    const old = placed ? placed.get(n.id) : document.querySelector(`[data-tbc-note="${CSS.escape(n.id)}"]`);
    // Live, once chat has filled in, one that's in chat stays where it is.
    if (old && !vodId() && (n.stay || Date.now() > settled)) return;
    if (fresh) n.stay = true;
    let line = bestLine(n, index);
    // A Secret Chat line that just came in, live, whose chat message isn't in this chat
    // (you opened chat after it, it was deleted, emotes read differently here, Mod View vs
    // normal chat): it used to be dropped without a word. Now it goes under the newest line
    // here instead, so it's never lost (the owner, 12-14: mod-to-mod lines weren't coming through).
    if (fresh && !line && isBar(n) && !vodId()) n.loose = true;
    let alone = false; // no chat lines here to put it under
    // It then stays with that line, and goes when chat lets that line go, like any other note
    // (it used to jump back under the newest line each time).
    if (!line && n.loose && !vodId()) {
      if (n.looseOn) {
        const same = (index || lineIndex()).get(n.looseOn) || [];
        line = (n.looseAt ? same.find((l) => sentAt(l) === n.looseAt) : same[same.length - 1]) || null;
      } else if (!old) {
        // From before this page opened (n.early): at the top of what's here, not the bottom.
        const here = [...document.querySelectorAll(LIVE_LINE)].filter(lineChatter); // not Twitch's "New" line
        line = (n.early ? here[0] : here.pop()) || null;
        if (line) {
          n.looseOn = `${lineChatter(line)}\n${lineText(line)}`;
          n.looseAt = sentAt(line);
        }
        alone = !line;
      }
    }
    // A reply whose note is on screen goes right under it (and its replies so far), wherever
    // that is: a reply to something said to the streamer, for one, sits by that line.
    const parentEl = n.re && document.querySelector(`[data-tbc-note="${CSS.escape(n.re)}"]`);
    if (parentEl?.parentElement && parentEl !== old) {
      if (old && old.parentElement === parentEl.parentElement) return;
      if (old) unstack(old);
      return putInThread(n, parentEl.parentElement, fresh);
    }
    if (alone && barsAlone()) return putInThread(n, barsAlone(), fresh);
    if (!line) return;
    if (old && (hostOf(line).contains(old) || (!vodId() && tbcRowsAfter(line).some((r) => r.contains(old))))) return;
    if (old) unstack(old);
    putInThread(n, isBar(n) ? barsOf(line, true, fresh) : stackOf(line, true), fresh);
  }
  // Do something that makes chat longer. If you were at the bottom, you still are after it, so
  // the newest stays in view, as with a new chat line; scrolled up to read, nothing moves.
  function keepDown(at, does) {
    let s = at?.parentElement;
    while (s && !(s.scrollHeight > s.clientHeight && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
    const down = s && s.scrollHeight - s.scrollTop - s.clientHeight < 40;
    does();
    if (down) s.scrollTop = s.scrollHeight;
  }
  function putInThread(n, stack, fresh) {
    const b = bubble(n);
    if (fresh) b.classList.add("tbc-note--new");
    const box = stack.querySelector(":scope > .tbc-notebox");
    // A reply goes just after what it answers (and the replies already under it), in that
    // note's thread; anything else at the end.
    const parent = n.re && stack.querySelector(`:scope > [data-tbc-note="${CSS.escape(n.re)}"]`);
    const root = parent ? parent.dataset.tbcRoot || n.re : n.id;
    b.dataset.tbcRoot = root;
    const thread = parent ? [...stack.querySelectorAll(`:scope > [data-tbc-root="${CSS.escape(root)}"]`)].filter((x) => x !== b && !x.classList.contains("tbc-notebox")) : [];
    const after = thread[thread.length - 1];
    const put = () => stack.insertBefore(b, after ? after.nextSibling : box || null);
    fresh ? keepDown(stack, put) : put();
  }

  // The box to reply to a note, just under it in its stack. The reply goes to the same
  // people (a Secret Chat message's reply is secret too) and sits on the same line.
  function openReply(n, b) {
    closeBox();
    const stack = b.parentElement;
    if (!stack || !canNote()) return;
    const box = document.createElement("form");
    box.className = "tbc-notebox tbc-notebox--reply";
    const input = document.createElement("textarea");
    input.rows = 1;
    input.maxLength = MAX_BODY;
    input.placeholder = `Reply to ${b.querySelector(".tbc-note__who")?.textContent || n.from}`;
    const go = document.createElement("button");
    go.type = "submit";
    go.className = "tbc-notebox__send";
    go.title = "Send reply";
    go.setAttribute("aria-label", "Send reply");
    go.textContent = "Send";
    box.append(input, go);
    // Under the note and its replies so far.
    const root = b.dataset.tbcRoot || n.id;
    const thread = [...stack.querySelectorAll(`:scope > [data-tbc-root="${CSS.escape(root)}"]`)];
    const last = thread[thread.length - 1] || b;
    keepDown(stack, () => stack.insertBefore(box, last.nextSibling));
    input.focus();
    input.addEventListener("input", () => {
      input.style.height = "auto";
      input.style.height = `${Math.min(input.scrollHeight, 90)}px`;
    });
    input.addEventListener("keydown", (e) => {
      e.stopPropagation(); // keep Twitch's own shortcuts out of it
      if (e.key === "Escape") closeBox();
      else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        box.requestSubmit();
      }
    });
    box.addEventListener("submit", (e) => {
      e.preventDefault();
      const body = input.value.replace(/\s+/g, " ").trim();
      if (!body) return input.focus();
      // To something said to the streamer (or a reply to it): the relay sends it to the
      // streamer and all their mods, on that thing's line.
      if (n.feed || n.feedRe) {
        send({ t: "note", channel: n.channel, chatter: n.chatter, chatterName: n.chatterName, text: n.text, body, color: myColor, re: n.feed ? n.id : n.re, reAt: n.feed ? n.at : n.reAt });
        return closeBox();
      }
      send({
        t: "note", channel: n.channel, chatter: n.chatter, chatterName: n.chatterName, text: n.text, body, color: myColor,
        ...(n.secret ? { secret: true } : {}),
        re: n.id, reFrom: n.from, reBody: String(n.body || "").slice(0, 80),
        at: vodId() ? n.at + 1 : undefined, // on a VOD, the same moment as what it answers
      });
      closeBox();
    });
  }

  function unstack(b) {
    const stack = b.parentElement;
    b.remove();
    if (stack && !stack.childElementCount) {
      if (stack.classList.contains("tbc-notes")) stack.parentElement?.classList.remove("tbc-noted");
      stack.remove();
    }
  }

  const recent = (n) => n.at > Date.now() - EARLIER_MS;

  // Chat was cleared: ours go with it, and don't come back in this chat (the owner, 2026-12-27:
  // they were left hanging there). And with no lines to go by, one goes once it's old.
  let hadLines = false;
  let noLinesSince = 0;
  let clearedAt = 0;
  function letGo() {
    if (vodId() || !waitDone || !document.querySelector(CHAT_LIST)) return void (noLinesSince = 0);
    if (document.querySelector(LIVE_LINE)) {
      hadLines = true;
      noLinesSince = 0;
    } else if (hadLines && Date.now() - (noLinesSince ||= Date.now()) >= CLEARED_MS) {
      clearedAt = noLinesSince;
      hadLines = false;
      noLinesSince = 0;
      for (const n of notes.filter((x) => x.at <= clearedAt)) dropNote(n.id);
    }
    for (const b of document.querySelectorAll(`:is(${CHAT_LIST}) > .tbc-cnotes > [data-tbc-note]`)) {
      const n = notes.find((x) => x.id === b.dataset.tbcNote);
      if (n && n.at < Date.now() - ALONE_MS) dropNote(n.id);
    }
  }

  // Take a note off the screen and out of the list.
  function dropNote(id) {
    notes = notes.filter((n) => n.id !== id);
    const b = document.querySelector(`[data-tbc-note="${CSS.escape(id)}"]`);
    if (b) unstack(b);
  }

  // Notes to add to this channel's (or VOD's): fresh ones slide in, the rest just appear.
  function addNotes(list, fresh) {
    const known = new Set(notes.map((n) => n.id));
    const add = list.filter((n) => n?.id && !known.has(n.id));
    if (!add.length) return;
    notes = [...notes, ...add].sort((a, b) => a.at - b.at);
    if (fresh) for (const n of add) place(n, true);
    else placeAll();
  }

  // ----- Live: chat first, then what's ours -----
  // Nothing of ours goes in until Twitch has put in the chat from before you came. Before, a
  // Secret Chat line could be sitting in an empty chat for seconds, or push the lines around
  // as they came (the owner, 2026-12-23). An empty chat (nobody has said anything) waits a little
  // after Twitch's welcome line; nothing waits longer than READY_MAX_MS.
  const READY_LINES = 10;
  const READY_QUIET_MS = 3000;
  const READY_MAX_MS = 8000;
  const READY_MOVED_MS = 2500; // you went to another channel without a new page: the old chat is still there at first
  let waitFrom = 0; // when this channel's chat was opened
  let waitSeen = 0; // when its first line (or the welcome) was there
  let waitDone = true;
  let waitTimer = 0;
  let waitFor = []; // what to do once it's in
  let firstChat = true;
  function chatReady() {
    if (waitDone || vodId()) return true;
    const now = Date.now();
    const lines = document.querySelectorAll(LIVE_LINE).length;
    if (!waitSeen && (lines || document.querySelector('[data-a-target="chat-welcome-message"]'))) waitSeen = now;
    if (now - waitFrom < (firstChat ? 0 : READY_MOVED_MS)) return false;
    waitDone = lines >= READY_LINES || (!!waitSeen && now - waitSeen >= READY_QUIET_MS) || now - waitFrom >= READY_MAX_MS;
    return waitDone;
  }
  function startWait() {
    if (waitFrom) firstChat = false;
    waitFrom = Date.now();
    waitSeen = 0;
    waitDone = false;
    waitFor = [];
    clearTimeout(waitTimer);
    const look = () => {
      if (!chatReady()) return void (waitTimer = setTimeout(look, 150));
      const list = waitFor;
      waitFor = [];
      for (const fn of list) fn();
      placeAll();
    };
    waitTimer = setTimeout(look, 150);
  }
  const onceReady = (fn) => (chatReady() && !waitFor.length ? fn() : waitFor.push(fn));

  // This runs three times a second for as long as chat is changing, and on a channel with notes
  // (the ones you mod, mostly) it read every line in chat each time, with its moment, to have
  // them ready: the extra weight a mod's chat carried (the owner, 2026-12-25: channels he mods were
  // slower). Now the lines are only read when a note needs a line found (lazyIndex), and live,
  // once chat has filled in, the pass on the clock (`idle`) is skipped when nothing it goes by
  // has changed: the same newest line, the same number of lines, of notes, and of notes that
  // are in chat. A pass asked for by name (notes came in, or were let loose) always runs.
  function lazyIndex() {
    let made = null;
    const index = () => (made ||= lineIndex());
    return { get: (key) => index().get(key), get timed() { return index().timed; } };
  }
  let passWas = null; // what the last pass went by: [newest line, lines, notes, notes in chat]
  function placeAll(idle = false) {
    if (!notes.length || !canNote() || !chatReady()) return;
    const bubbles = document.querySelectorAll("[data-tbc-note]");
    if (!vodId() && Date.now() > settled + 1000) {
      const lines = document.querySelectorAll(lineSel());
      const now = [lines[lines.length - 1] || null, lines.length, notes.length, bubbles.length];
      if (idle && passWas && now.every((x, i) => x === passWas[i])) return;
      passWas = now;
    } else passWas = null;
    const index = lazyIndex();
    const placed = new Map([...bubbles].map((b) => [b.dataset.tbcNote, b]));
    for (const n of notes) place(n, false, index, placed);
    // (What this pass put in is counted next time, so one more pass follows it, and finds nothing to do.)
  }

  function vodEnd() {
    const len = document.querySelector("video")?.duration;
    return vod.start + (isFinite(len) && len > 0 ? len * 1000 + 60000 : 48 * 60 * 60 * 1000);
  }

  function askNotes() {
    if (!canNote()) return;
    const v = vodId();
    if (v) {
      if (!vod || notesFor === `vod:${v}`) return;
      notesFor = `vod:${v}`;
      notes = [];
      // log: the stream's questions, messages and info too (the relay's Stream log).
      send({ t: "notes", channel: vod.channel, from: vod.start, to: vodEnd(), log: true });
    } else {
      const c = liveChannel();
      if (!c || notesFor === `live:${c}`) return;
      notesFor = `live:${c}`;
      notes = [];
      settled = Date.now() + SETTLE_MS;
      startWait();
      send({ t: "notes", channel: c, from: Date.now() - LIVE_LOOKBACK_MS, to: Date.now() });
    }
    feedAsked = "";
    askFeed();
    loadPrivate();
  }

  // ===== What's said to the streamer (the relay's group feed) =================================

  window.TBC_FEED_IN_CHAT = true; // modtalk.js leaves these lines to this
  const IN_CHAT = ["ask", "say", "info"]; // the rest of the feed is only in the mods' panel
  const EARLIER_MAX = 20; // how many from before you opened chat go at the top, when their line isn't here
  let feedAsked = "";
  const askedMe = new Set(); // the streamer's questions to you: modtalk.js shows those, with the answer buttons
  function askFeed() {
    const c = liveChannel();
    // On a channel you're not connected with, there can still be Mod messages from your
    // own connections (a relay with "secretMessage" hands those over, and nothing else).
    if (!c || feedAsked === c || !circle.features?.includes("feed") || (c !== circle.me && !circle.mutual.includes(c) && !circle.features.includes("secretMessage"))) return;
    feedAsked = c;
    send({ t: "feedGet", channel: c });
  }
  function feedHere(n) {
    if (!IN_CHAT.includes(n?.kind) || askedMe.has(n.id)) return false;
    return vodId() ? !!vod && notesFor === `vod:${vod.id}` && n.channel === vod.channel && n.at >= vod.start && n.at <= vodEnd() : n.channel === liveChannel() && notesFor === `live:${n.channel}`;
  }
  function gotFeed(n) {
    if (!feedHere(n)) return;
    const old = notes.find((x) => x.id === n.id);
    if (old) {
      for (const k of ["answers", "seen", "passed", "reacts"]) delete old[k];
      Object.assign(old, n);
      return redrawNote(old);
    }
    if (!vodId() && n.at <= clearedAt) return;
    notes.push(n);
    place(n, !!vodId() || recent(n)); // (an old one somebody just reacted to isn't new)
  }
  function gotFeedList(m) {
    if (vodId() || m.channel !== liveChannel() || notesFor !== `live:${m.channel}`) return;
    const ids = new Set(m.list.map((n) => n.id));
    for (const n of notes.filter((x) => x.feed && !ids.has(x.id) && x.at < Date.now() - 10000)) dropNote(n.id); // taken back meanwhile
    const add = [];
    for (const n of m.list.filter((x) => feedHere(x) && x.at > clearedAt).slice(-200)) notes.some((x) => x.id === n.id) ? gotFeed(n) : add.push(n);
    if (!add.length) return;
    notes = [...notes, ...add].sort((a, b) => a.at - b.at);
    // Once chat has filled in its last lines: the newest ones whose own line isn't here go at
    // the top, so they're still in chat.
    const want = notesFor;
    onceReady(() => {
      if (notesFor !== want) return;
      const index = lineIndex();
      for (const n of add.slice(-EARLIER_MAX)) if (recent(n) && !bestLine(n, index)) n.loose = n.early = true;
      placeAll();
    });
  }

  // ===== Just-me notes ========================================================================
  // Written with "Just me" in Secret Chat before 2026-12-20, when that choice was taken
  // out (Secret Chat always posts to chat now); old ones still show. Kept only in
  // this browser, under "privateNotes", and never sent to the relay, so nobody else can
  // ever see them. Drawn here like the rest, as their own line, and back in the VOD's chat
  // replay the same way. modtalk.js keeps them 60 days, like the relay keeps notes.

  // The ones for this live channel (its last few hours) or this VOD.
  function privateHere(list) {
    if (!Array.isArray(list)) return [];
    if (vodId()) return vod ? list.filter((n) => n.channel === vod.channel && n.at >= vod.start && n.at <= vodEnd()) : [];
    const c = liveChannel();
    return c ? list.filter((n) => n.channel === c && n.at > Date.now() - LIVE_LOOKBACK_MS) : [];
  }
  function loadPrivate() {
    if (!tbcAlive()) return;
    const want = notesFor;
    chrome.storage.local.get(PRIVATE_KEY, (d) => {
      if (notesFor === want) addNotes(privateHere(d?.[PRIVATE_KEY]), false);
    });
  }
  function forgetPrivate(id) {
    if (!tbcAlive()) return;
    chrome.storage.local.get(PRIVATE_KEY, (d) => {
      const list = Array.isArray(d?.[PRIVATE_KEY]) ? d[PRIVATE_KEY] : [];
      chrome.storage.local.set({ [PRIVATE_KEY]: list.filter((n) => n.id !== id) });
    });
  }
  // Saved or taken back (here, or in another Twitch tab): in or out of chat at once.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[PRIVATE_KEY] || !notesFor) return;
    const now = Array.isArray(changes[PRIVATE_KEY].newValue) ? changes[PRIVATE_KEY].newValue : [];
    const ids = new Set(now.map((n) => n.id));
    for (const n of notes.filter((x) => x.private && !ids.has(x.id))) dropNote(n.id);
    addNotes(privateHere(now), true);
  });

  // ===== The relay, through background.js =====================================================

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

  function send(m) {
    if (!port) return toast("Refresh Twitch and try again");
    port.postMessage(m);
  }

  function heard(m) {
    if (m.t === "signedOut") {
      signedOutNote();
    } else if (m.t === "people") {
      if (m.me) document.querySelector(".tbc-signedout")?.remove();
      circle = { me: m.me, mutual: m.mutual || [], features: m.features || [] };
      // (Only when it changed: this comes in over and over, in every chat that's open, and each
      // save woke every page's listeners and the backup copy.)
      const keep = JSON.stringify({ me: circle.me, mutual: circle.mutual });
      if (keep !== circleKept) {
        circleKept = keep;
        chrome.storage.local.set({ notesCircle: JSON.parse(keep) });
      }
      tick();
      if (notesFor) askFeed();
    } else if (m.t === "hubUp") {
      feedAsked = ""; // back after a drop: anything said meanwhile
      if (notesFor) askFeed();
      // Secret Chat and notes too: one posted while the line was down never came (the owner, 12-27:
      // his own Secret Chat line was in the list but not in chat).
      const c = !vodId() && liveChannel();
      if (c && notesFor === `live:${c}`) {
        if (notesHad === notesFor) caughtUp = Date.now(); // (not the first answer: those from before you came go at the top)
        send({ t: "notes", channel: c, from: Date.now() - LIVE_LOOKBACK_MS, to: Date.now() });
      }
    } else if (m.t === "q") {
      if (m.q?.to === circle.me && !vodId() && m.q.from === liveChannel()) askedMe.add(m.q.group || m.q.id);
    } else if (m.t === "feed") {
      gotFeed(m.n);
    } else if (m.t === "feedList") {
      gotFeedList(m);
    } else if (m.t === "unfeed") {
      dropNote(m.id);
    } else if (m.t === "notes") {
      const want = vodId() ? vod && `vod:${vod.id}` : `live:${liveChannel()}`;
      if (m.channel !== channel() || notesFor !== want) return;
      // Only the answer to what this chat asked: every Twitch tab and every chat in the
      // dashboard hears every answer, and a past broadcast's notes don't belong in live chat.
      if (vodId() ? !m.log || m.from !== vod?.start : !!m.log) return;
      const known = new Set(notes.map((n) => n.id));
      const again = notesHad === want;
      notesHad = want;
      const added = m.list.filter((n) => !known.has(n.id) && (vodId() || n.at > clearedAt));
      // Missed while the line was down: under the newest line, as if it had just come in.
      if (!vodId() && again && Date.now() - caughtUp < 30000) for (const n of added) if (isBar(n) && !n.kind) n.loose = true;
      notes = [...notes, ...added].sort((a, b) => a.at - b.at);
      if (vodId()) placeAll();
      // Once chat has filled in: Secret Chat from before you came, in a chat with
      // no lines at all, or with no line of its own to look for. (As the group feed does.)
      else onceReady(() => {
        if (notesFor !== want) return;
        const empty = ![...document.querySelectorAll(LIVE_LINE)].some(lineChatter);
        const index = lineIndex();
        for (const n of notes.filter((x) => isBar(x) && recent(x) && !x.kind && !x.loose && (empty || noLine(x)) && !bestLine(x, index)).slice(-EARLIER_MAX)) n.loose = n.early = true;
        placeAll();
      });
    } else if (m.t === "note") {
      const n = m.n;
      const old = notes.find((x) => x.id === n.id);
      if (old) {
        // A Secret Chat line somebody reacted to: the same line, drawn again.
        if (old.secret && n.secret) {
          delete old.reacts;
          Object.assign(old, n);
          redrawNote(old);
        }
        return;
      }
      // Live: this channel's. A VOD: this broadcast's (someone noting a comment on it).
      const mine = vodId() ? vod && notesFor === `vod:${vod.id}` && n.channel === vod.channel && n.at >= vod.start && n.at <= vodEnd() : n.channel === liveChannel();
      if (!mine) return;
      notes.push(n);
      place(n, true);
    } else if (m.t === "unnote") {
      dropNote(m.id);
    } else if (m.t === "needSignin") {
      toast("Click the StreamSpace button and sign in first");
    }
  }

  // StreamSpace's sign-in here is gone (it ran out), so Secret Chat can't come in.
  // Said once a page, only to someone who was signed in before (notesCircle is kept once
  // the relay has said who you are), and it stays until you sign in again or close it.
  let signedOutClosed = false;
  function signedOutNote() {
    if (signedOutClosed || document.querySelector(".tbc-signedout")) return;
    chrome.storage.local.get("notesCircle", (d) => {
      if (!d?.notesCircle || signedOutClosed || document.querySelector(".tbc-signedout")) return;
      const t = document.createElement("div");
      t.className = "tbc-signedout";
      t.setAttribute("role", "status");
      const words = document.createElement("span");
      words.textContent = "Your StreamSpace sign-in ran out, so Secret Chat can't show here. Click the StreamSpace button to sign in again.";
      const x = document.createElement("button");
      x.type = "button";
      x.className = "tbc-signedout__x";
      x.setAttribute("aria-label", "Close");
      x.textContent = "×";
      x.addEventListener("click", () => {
        signedOutClosed = true;
        t.remove();
      });
      t.append(words, x);
      document.body.append(t);
    });
  }

  function toast(text) {
    document.querySelector(".tbc-flagtoast")?.remove();
    const t = document.createElement("div");
    t.className = "tbc-flagtoast";
    t.textContent = text;
    document.body.append(t);
    setTimeout(() => t.remove(), 4000);
  }

  // ===== The dot and the box ==================================================================

  const dot = document.createElement("button");
  dot.type = "button";
  dot.className = "tbc-notedot";
  dot.title = "Note this for the mods";
  dot.setAttribute("aria-label", "Note this for the mods");
  dot.innerHTML = BUBBLE_ICON;

  let hoverLine = null;
  let hoverTimer = 0;
  let dotLine = null;

  // VOD chat: the dot hangs half outside the line's left edge, over the edge of the chat,
  // like in live chat, without pushing the chat over. VOD lines have almost no room on their
  // left and the chat list cuts off anything sticking out, so the dot is position: fixed
  // (that escapes the cut-off) and placed from the line's spot on screen. Fixed is measured
  // from the nearest ancestor with a transform (Twitch slides the right column with one),
  // or the window.
  function fixedBase(el) {
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.transform !== "none" || cs.filter !== "none" || cs.perspective !== "none" ||
        /transform|filter/.test(cs.willChange) || /paint|layout|strict|content/.test(cs.contain)) {
        return a.getBoundingClientRect();
      }
    }
    return { left: 0, top: 0 };
  }
  function placeVodDot(line) {
    const r = line.getBoundingClientRect();
    const base = fixedBase(line);
    dot.style.left = `${r.left - base.left - 12}px`;
    dot.style.top = `${r.top - base.top + 2}px`;
  }
  function showDot(line) {
    line.classList.add("tbc-notehost");
    dot.classList.remove("tbc-notedot--live");
    dot.classList.add("tbc-notedot--vod");
    placeVodDot(line);
    if (dot.parentElement !== line) line.append(dot);
    dotLine = line;
    dot.classList.remove("tbc-notedot--quick");
    void dot.offsetWidth; // placed first, so it pops in rather than sliding over
    dot.classList.add("tbc-notedot--on");
  }

  function hideDot(quick) {
    clearTimeout(hoverTimer);
    dot.classList.toggle("tbc-notedot--quick", !!quick);
    dot.classList.remove("tbc-notedot--on");
    dotLine?.classList.remove("tbc-notehost");
    dotLine = null;
    hoverLine = null;
  }

  // It shows as soon as the pointer is on a line and goes when it leaves, at the same
  // moments Twitch shows and hides its reply button.
  let pointer = { x: -1, y: -1 };
  // Live chat: the dot is in the little stack on chat's edge while a line is pointed at, with
  // StreamSpace's flag (tbcLineDock, settings.js).
  document.addEventListener("mouseover", (e) => {
    if (vodId() || !canNote()) return;
    const line = e.target.closest?.(LIVE_LINE);
    if (!line || e.target.closest(".tbc-notes, .tbc-cnotes") || tbcLineDock.lineOf(dot) === line) return;
    if (line.closest(REPLY_BOX)) return; // the "Replying to" box above the chat box
    dot.classList.remove("tbc-notedot--vod");
    dot.classList.add("tbc-notedot--live");
    dot.style.left = dot.style.top = "";
    line.classList.add("tbc-notehost");
    tbcLineDock.add(line, dot); // on chat's edge, with the flag (settings.js)
  }, { passive: true });
  document.addEventListener("mousemove", (e) => {
    pointer = { x: e.clientX, y: e.clientY };
    if (!vodId()) return; // live chat: the stylesheet shows the dot (above)
    if (e.target === dot || dot.contains(e.target)) return clearTimeout(hoverTimer);
    const line = e.target.closest?.(lineSel()) || null;
    const ok = line && canNote() && !e.target.closest(".tbc-notes, .tbc-cnotes");
    const r = ok && line.getBoundingClientRect();
    const near = ok && e.clientX >= r.left + r.width * NEAR_RIGHT;
    if (!near) {
      if (dotLine || hoverLine) hideDot();
      return;
    }
    if (line === dotLine || line === hoverLine) return;
    hideDot();
    hoverLine = line;
    hoverTimer = setTimeout(() => hoverLine === line && line.isConnected && showDot(line), HOVER_MS);
  }, { passive: true });
  // New chat moving lines along: the dot rides with its line while the pointer is still
  // on it; once the line has moved out from under the pointer, it goes at once. A line
  // sliding under a still pointer gets nothing until the mouse moves.
  function stillUnder() {
    if (!dotLine && !hoverLine) return;
    const el = document.elementFromPoint(pointer.x, pointer.y);
    const line = el?.closest?.(lineSel());
    if (el !== dot && !dot.contains(el) && line !== (dotLine || hoverLine)) hideDot(true);
    else if (dotLine && dot.classList.contains("tbc-notedot--vod")) placeVodDot(dotLine); // ride along with the line
  }
  document.addEventListener("scroll", stillUnder, { capture: true, passive: true });
  tbcWatch(stillUnder, 100);
  // Live chat lines get room on their left for the dot (styles.css) while it can show.
  tbcWatch(() => document.documentElement.classList.toggle("tbc-noting", !vodId() && canNote()), 1000);

  dot.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const line = dotLine || tbcLineDock.lineOf(dot);
    if (line) openBox(line);
    hideDot();
  });

  function openBox(line) {
    document.querySelector(".tbc-notebox")?.closest(".tbc-notes") && closeBox();
    const chatter = lineChatter(line);
    const text = lineText(line);
    const c = channel();
    // On a VOD, the note belongs to the comment's moment in the stream.
    const t = vodId() ? lineTime(line) : null;
    if (!chatter || !text || !c || (vodId() && (!vod || t == null))) return;
    const at = vodId() ? vod.start + t * 1000 : undefined;
    const stack = stackOf(line, true);
    const box = document.createElement("form");
    box.className = "tbc-notebox";
    const input = document.createElement("textarea");
    input.rows = 1;
    input.maxLength = MAX_BODY;
    input.placeholder = `Note about ${lineName(line) || chatter}'s message`;
    const go = document.createElement("button");
    go.type = "submit";
    go.className = "tbc-notebox__send";
    go.title = "Send to the mods";
    go.setAttribute("aria-label", "Send to the mods");
    go.textContent = "Send";
    box.append(input, go);
    stack.append(box);
    input.focus();
    const grow = () => {
      input.style.height = "auto";
      input.style.height = `${Math.min(input.scrollHeight, 90)}px`;
    };
    input.addEventListener("input", grow);
    input.addEventListener("keydown", (e) => {
      e.stopPropagation(); // keep Twitch's own shortcuts out of it
      if (e.key === "Escape") closeBox();
      else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        box.requestSubmit();
      }
    });
    box.addEventListener("submit", (e) => {
      e.preventDefault();
      const body = input.value.replace(/\s+/g, " ").trim();
      if (!body) return input.focus();
      send({ t: "note", channel: c, chatter, chatterName: lineName(line), text, body, color: myColor, at });
      closeBox();
    });
  }

  function closeBox() {
    const box = document.querySelector(".tbc-notebox");
    if (box) unstack(box);
  }

  document.addEventListener("mousedown", (e) => {
    const box = document.querySelector(".tbc-notebox");
    if (box && !box.contains(e.target) && !box.querySelector("textarea").value.trim()) closeBox();
  });

  // ===== Keeping up ===========================================================================

  let lastPlace = tbcPath();
  function tick() {
    if (tbcPath() !== lastPlace) {
      lastPlace = tbcPath();
      notes = [];
      notesFor = null;
      hadLines = false;
      noLinesSince = clearedAt = 0;
      closeBox();
      hideDot();
      document.querySelectorAll(".tbc-notes").forEach((s) => (s.parentElement?.classList.remove("tbc-noted"), s.remove()));
      document.querySelectorAll(".tbc-cnotes").forEach((s) => s.remove());
    }
    loadVod();
    if (!canNote()) return hideDot();
    askNotes();
    letGo();
  }

  tbcWatch(() => placeAll(true), 300); // new lines, and chat replay as the VOD plays
  setInterval(tick, 1000); // Twitch changes page without loading a new one
  connect();
  tick();
});
