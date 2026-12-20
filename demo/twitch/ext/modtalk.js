// Mod talk: two icons in Twitch's chat header ("Stream Chat"), each dropping a panel over the
// top half of chat (see "In the chat header" near the end). Where a chat has no such header
// (VOD chat) they are instead the first two tabs of the speech-bubble button in the chat box
// (phrases.js draws the tabs; Chat tools, the quick phrases, is the last).
//
// Streamer messages: a mod messages the streamer whose chat this is, the same three ways
// the side panel does:
//   Question    the streamer answers with one tap (heart, yes, no, maybe) or a reply
//   Info  pops up on the streamer's screen and stays in chat; anyone can react
//   !vanish     a short note on their screen for 30 seconds; it stays in the feed and the VOD
//
// It looks like the side panel's Mod tab: a small group feed (everything said to the streamer,
// by every mod, and what came back), resting on the last thing they responded to and
// scrolling from there; then the one-line message box with the three kinds under it
// (Alex, 2026-12-20).
//
// The conversation shows up in Twitch chat itself, as bubbles under the newest chat line
// (like chat notes): what you sent on the right in blue, the streamer's answers and
// anything they send you on the left in their name color. A question from the streamer
// comes with its answer buttons right there. Only you see these bubbles.
//
// Sending only works in the chat of a streamer you're connected with in StreamSpace;
// elsewhere the tab still shows everything, with a note on top saying why it can't send
// yet. In your own chat (your channel, its popout chat, Mod View of your channel) you're
// the streamer, so the same button opens your side of StreamSpace instead: the quick
// panel Twitch's Stream Manager shows (smpanel.js), with the message box to your mods
// and what's waiting on you. So every one of Twitch's mod tools reaches the streamer's
// side when it's yours.
//
// Connections chat: a message only your connections and the channel's mods see, posted as
// its own line in chat, a rounded bar with the Connections icon (chatnotes.js draws it).
// To the relay it's a chat note marked secret, kept against the newest chat line so it
// stays in its place; the relay keeps it from the streamer. Sent only once the relay says
// it can (state's "secretNotes"), so an older relay can never show one to the streamer.
// "Just me" instead keeps it as a note only you see: saved in this browser (chrome.storage
// "privateNotes"), never sent anywhere, drawn the same way with a lock.
// It goes through the same relay connection as flags and notes
// (background.js), so the StreamSpace button has to have been signed in once.
//
// Wrapped so its names don't clash with the other scripts, and only started if it's
// switched on (settings.js).
whenOn("modtalk", "Message the streamer from the chat box", () => {
  if ((window.top !== window && !window.TWITCH_ME)) return;

  const LINE = TBC_CHAT_LINE; // Twitch's chat or 7TV's (settings.js)
  const CHAT_LIST = '[data-test-selector="chat-scrollable-area__message-container"], .chat-scrollable-area__message-container';
  const MODES = {
    ask: {
      label: "Question",
      hint: "They answer with one tap: loved, yes, no or maybe. Every mod sees it.",
      max: 200,
      placeholder: "What do you want to ask?",
      icon: '<path d="M7.5 7.5a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.2 1-1.2 1.8v.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="15" r="1.2" fill="currentColor"/>',
    },
    info: {
      label: "Info",
      hint: "Stays in their chat and in the VOD. They can react, but don't have to. Every mod sees it.",
      max: 200,
      placeholder: "What do they need to know?",
      icon: '<path d="M11.2 2.5 4.5 11h4.6l-.9 6.5L15 9h-4.6z" fill="currentColor"/>',
    },
    love: {
      label: "!vanish",
      hint: "A short note, gone from their screen after 30 seconds. It stays in the VOD, where every mod sees it.",
      max: 80,
      placeholder: "Say something quick",
      // The side panel's !vanish icon: a little devil face (horns, sly brows, grin), like the 😈.
      icon: '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5.2 7.6 4 3.2l3.6 2.4M14.8 7.6 16 3.2l-3.6 2.4"/><circle cx="10" cy="11.2" r="6"/><path d="M6.9 9.3l2.1 1.1M13.1 9.3 11 10.4"/><path d="M7.1 13.1q2.9 2.7 5.8 0"/></g>',
    },
  };
  // The answers a streamer can give, as words.
  const SAID = { t: "♥ Loved", y: "✓ Yes", n: "✕ No", m: "? Maybe", s: "Soon", o: "OK" };
  // What a mod can answer the streamer's questions with, here in chat.
  const REPLIES = [["t", "♥", "Loved"], ["y", "✓", "Yes"], ["n", "✕", "No"], ["m", "?", "Maybe"]];

  let circle = { me: null, mutual: [], online: [], features: [] };
  const questions = new Map(); // id -> question, from the relay
  const shownInChat = new Set(); // "<id>:<what>" already put in chat, so nothing shows twice
  const draft = { mode: "ask", text: "", note: "", noteKind: "" };
  let pending = null; // the info message or !vanish just sent, until the relay says how it went
  // A question or Connections chat line just sent, until the relay sends it back (that's how
  // we know it got there). No echo in a few seconds: it didn't go, and the words come back to
  // the box. It used to say "Asked" or "Posted" the moment it left this page (Alex, 12-14).
  const ECHO_MS = 8000;
  let waitAsk = null; // { text, timer }
  let waitConn = null; // { body, timer }
  // The words put back in the box after that. It can still go a little later (it waited for
  // StreamSpace to reconnect): then they come back out of the box, so they aren't sent twice.
  let lateAsk = null;
  let lateConn = null;
  let pane = null; // the tab's contents while the pop-up shows it
  const people = new Map(); // login -> Promise<{ displayName, avatar }>

  function channelName() {
    const parts = location.pathname.split("/").filter(Boolean);
    const name = (parts[0] === "popout" || parts[0] === "moderator" ? parts[1] : parts[0])?.toLowerCase();
    return name && /^[a-z0-9_]+$/.test(name) ? name : null;
  }
  // The newest line in this chat right now (who said it and what, emotes as their names,
  // the way chatnotes.js reads a line), so the relay can put what you send back on that
  // moment in the VOD's chat replay.
  function anchor() {
    const lines = document.querySelectorAll(LINE);
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i];
      const chatter = tbcLineChatter(line);
      if (!chatter) continue;
      let text = "";
      const walk = (node) => {
        if (node.nodeType === 3) text += node.textContent;
        else if (node.tagName === "IMG") text += node.alt || "";
        else if (!node.classList?.contains("tbc-notes") && !node.classList?.contains("tbc-cnotes")) node.childNodes.forEach(walk);
      };
      tbcLineBodies(line).forEach(walk);
      text = text.replace(/\s+/g, " ").trim();
      if (!text) continue;
      const chatterName = tbcLineName(line);
      return { chatter, chatterName, text };
    }
    return null;
  }
  // Whose chat this is, if you can message them here.
  function streamer() {
    const c = channelName();
    return c && circle.me && c !== circle.me && circle.mutual.includes(c) ? c : null;
  }
  // Your own chat: you're the streamer here, not a mod (see "Your own channel" below).
  const ownChannel = () => !!circle.me && channelName() === circle.me;
  function person(login) {
    if (!people.has(login)) {
      people.set(login, tbcLookup("channels", { logins: login }).then((list) => list[0] || {}).catch(() => ({})));
    }
    return people.get(login);
  }
  const nameOf = (login) => window.TWITCH_SHOWN?.[login] || login;

  // chatnotes.js draws everything said to the streamer, by anyone, as lines in chat (the
  // relay's group feed), so what you send isn't drawn here too.
  const feedInChat = () => !!window.TBC_FEED_IN_CHAT && circle.features.includes("feed");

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
  function send(m) {
    if (!port) {
      say("Refresh Twitch and try again", "bad");
      return false;
    }
    port.postMessage(m);
    return true;
  }

  function heard(m) {
    if (m.t === "feedList") {
      feed = { channel: m.channel, lines: new Map((m.list || []).map((n) => [n.id, n])) };
      return drawFeed();
    }
    if (m.t === "feed" && m.n?.id && m.n.channel === feed.channel) {
      const old = feed.lines.get(m.n.id);
      if (old && responses(m.n) > responses(old)) respondedAt.set(m.n.id, Date.now());
      feed.lines.set(m.n.id, m.n);
      return drawFeed();
    }
    if (m.t === "unfeed") {
      if (feed.lines.delete(m.id)) drawFeed();
      return;
    }
    if (m.t === "hubUp") return pane?.isConnected ? askFeed() : undefined; // back after a drop: anything said meanwhile
    if (m.t === "note" && (waitConn || lateConn) && m.n?.secret && m.n.from === circle.me) { // any line of yours coming back (the relay may tidy its words)
      clearTimeout(waitConn?.timer);
      waitConn = null;
      if (lateConn && connDraft.text === lateConn) connDraft.text = "";
      lateConn = null;
      connDraft.note = "Posted in chat. Only your connections and the mods see it.";
      connDraft.noteKind = "good";
      redraw();
    }
    if (m.t === "people") {
      circle = { me: m.me, mutual: m.mutual || [], online: m.online || [], features: m.features || [] };
      redraw();
    } else if (m.t === "questions") {
      for (const q of m.list || []) questions.set(q.id, q);
      redraw();
    } else if (m.t === "q") {
      gotQuestion(m.q);
    } else if (m.t === "flashed" && (m.kind === "info" || m.kind === "love") && pending) {
      const p = pending;
      pending = null;
      if (m.reached || (m.kept && m.kind === "info")) {
        if (p.kind === "love" || !feedInChat()) toChat({ key: `sent-${Date.now()}`, mine: true, tag: p.kind === "love" ? "!vanish" : "Info", text: p.text, to: p.to });
        say(p.kind === "love" ? "Sent. It's on their screen for 30 seconds." : m.reached ? "Sent. It's on their screen, and it stays in chat." : `Sent. ${nameOf(p.to)} is away right now, so it's waiting for them.`, "good");
        draft.text = "";
      } else {
        say(`${nameOf(p.to)}'s StreamSpace isn't open right now, so it didn't go. !vanish notes don't wait.`, "bad");
      }
      redraw();
    } else if (m.t === "flash" && (m.f?.kind === "info" || m.f?.kind === "love") && m.f.from === channelName()) {
      if (m.f.kind === "love" || !m.f.feed || !feedInChat()) toChat({ key: `f:${m.f.id}`, from: m.f.from, tag: m.f.kind === "love" ? "!vanish" : "Info", text: m.f.text });
    } else if (m.t === "error" && pane) {
      say(m.why, "bad");
      pending = null;
    } else if (m.t === "needSignin" && pane) {
      say("Click the StreamSpace button and sign in first", "bad");
    }
  }

  function gotQuestion(q) {
    const old = questions.get(q.id);
    questions.set(q.id, q);
    if (!old && (waitAsk || lateAsk) && q.from === circle.me) { // any new question of yours coming back
      clearTimeout(waitAsk?.timer);
      waitAsk = null;
      if (lateAsk && draft.text === lateAsk) draft.text = "";
      lateAsk = null;
      draft.note = "Asked. Their answer will show up right here in chat.";
      draft.noteKind = "good";
    }
    const here = channelName();
    if (q.from === circle.me && q.to === here) {
      if (!old && !feedInChat()) toChat({ key: `${q.id}:asked`, mine: true, tag: q.note ? "Message" : "Question", text: q.text, to: q.to });
      if (q.answer && !old?.answer) {
        toChat({ key: `${q.id}:answer`, from: q.to, tag: "Answered", text: q.answer.text || SAID[q.answer.code] || "Answered", about: q.text });
        send({ t: "seen", id: q.id }); // you've seen it here, so the side panel doesn't ask again
      } else if (q.dismissed && !old?.dismissed) {
        toChat({ key: `${q.id}:passed`, from: q.to, tag: "Passed", text: "Saw it, no answer needed", about: q.text, quiet: true });
      }
    } else if (q.to === circle.me && q.from === here && !q.answer && !q.dismissed && !old) {
      toChat({ key: `${q.id}:ask`, from: q.from, tag: q.note ? "Message" : "Asks you", text: q.text, question: q });
    } else if (q.to === circle.me && (q.answer || q.dismissed)) {
      // Answered somewhere (here or the side panel): its buttons become what you said.
      const said = q.answer ? `You answered ${q.answer.text || SAID[q.answer.code] || ""}` : "You passed on this one";
      document.querySelectorAll(`[data-tbc-mtq="${CSS.escape(q.id)}"] .tbc-mt-reply`).forEach((r) => r.replaceChildren(Object.assign(document.createElement("span"), { className: "tbc-mt-reply__done", textContent: said })));
    }
    redraw();
  }

  // ===== Bubbles in chat ======================================================================

  // Under the newest chat line, like a reply; if there's no line yet, at the end of chat.
  function toChat(b) {
    if (shownInChat.has(b.key)) return;
    shownInChat.add(b.key);
    const lines = document.querySelectorAll(LINE);
    const line = [...lines].reverse().find((l) => !l.closest('.chat-input, [class*="chat-input-tray"]'));
    let stack = line?.querySelector(":scope > .tbc-mtstack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "tbc-mtstack";
      if (line) line.append(stack);
      else {
        const list = document.querySelector(CHAT_LIST);
        if (!list) return;
        list.append(stack);
      }
    }
    stack.append(bubble(b));
    // Keep the newest in view, as chat does, unless you've scrolled up to read.
    const scroller = stack.closest(".simplebar-scroll-content, [data-a-target='chat-scroller'] .simplebar-scroll-content") || stack.closest("[class*='scrollable']");
    if (scroller && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 160) scroller.scrollTop = scroller.scrollHeight;
  }

  function bubble(b) {
    const mine = !!b.mine;
    const who = mine ? circle.me : b.from;
    const el = document.createElement("div");
    el.className = `tbc-mt-bubble${mine ? " tbc-mt-bubble--mine" : ""}${b.quiet ? " tbc-mt-bubble--quiet" : ""}`;
    if (b.question) el.dataset.tbcMtq = b.question.id;
    const main = document.createElement("div");
    main.className = "tbc-mt-bubble__main";
    const head = document.createElement("div");
    head.className = "tbc-mt-bubble__head";
    const pic = document.createElement("span");
    pic.className = "tbc-mt-bubble__pic";
    pic.textContent = (nameOf(who) || "?")[0].toUpperCase();
    const name = document.createElement("b");
    name.textContent = mine ? `You → ${nameOf(b.to)}` : nameOf(who);
    const tag = document.createElement("span");
    tag.className = "tbc-mt-bubble__tag";
    tag.textContent = b.tag;
    const when = document.createElement("span");
    when.className = "tbc-mt-bubble__when";
    when.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    head.append(pic, name, tag, when);
    main.append(head);
    if (b.about) {
      const about = document.createElement("div");
      about.className = "tbc-mt-bubble__about";
      about.textContent = `“${b.about}”`;
      main.append(about);
    }
    const text = document.createElement("div");
    text.className = "tbc-mt-bubble__text";
    text.textContent = b.text;
    main.append(text);
    if (b.question) {
      const row = document.createElement("div");
      row.className = "tbc-mt-reply";
      for (const [code, mark, label] of REPLIES) {
        const r = document.createElement("button");
        r.type = "button";
        r.className = `tbc-mt-reply__btn tbc-mt-reply__btn--${code}`;
        r.title = label;
        r.setAttribute("aria-label", label);
        r.textContent = mark;
        r.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!send({ t: "answer", id: b.question.id, code })) return;
          row.replaceChildren(Object.assign(document.createElement("span"), { className: "tbc-mt-reply__done", textContent: `You answered ${SAID[code]}` }));
        });
        row.append(r);
      }
      main.append(row);
    }
    el.append(main);
    person(who).then((p) => {
      if (p.displayName) name.textContent = mine ? `You → ${p.displayName}` : p.displayName;
      if (mine && b.to) person(b.to).then((t) => t.displayName && (name.textContent = `You → ${t.displayName}`));
      if (!p.avatar) return;
      const img = document.createElement("img");
      img.className = "tbc-mt-bubble__pic";
      img.src = p.avatar;
      img.alt = "";
      pic.replaceWith(img);
    });
    return el;
  }

  // ===== The tab (phrases.js asks for it) =====================================================

  function say(text, kind = "") {
    draft.note = text;
    draft.noteKind = kind;
    redraw();
  }
  function redraw() {
    if (pane?.isConnected) fill(pane);
    if (connPane?.isConnected) fillConnections(connPane);
    // The Streamer messages buttons say what they open: on your own channel, your side.
    const label = ownChannel() ? "Your StreamSpace: your mods' messages" : "Streamer messages";
    for (const b of document.querySelectorAll('.tbc-mthead__btn[data-key="talk"]')) b.setAttribute("aria-label", label);
  }

  function sendNow() {
    const to = streamer();
    const text = draft.text.trim();
    if (!text) return;
    if (!to) return say(circle.me ? `You and ${nameOf(channelName() || "this streamer")} need to connect in StreamSpace first` : "Sign in with the StreamSpace button first", "bad");
    const mode = draft.mode;
    const where = { channel: channelName(), anchor: anchor() }; // for the VOD's chat replay
    if (mode === "ask") {
      const sent = text.slice(0, MODES.ask.max);
      if (send({ t: "ask", to, text: sent, ...where })) {
        draft.text = "";
        clearTimeout(waitAsk?.timer);
        lateAsk = null;
        waitAsk = { text: sent, timer: setTimeout(() => {
          waitAsk = null;
          if (!draft.text) draft.text = lateAsk = text;
          say("It didn't go: StreamSpace isn't connected right now. Your words are back in the box. Try again in a moment.", "bad");
        }, ECHO_MS) };
        say("Sending…");
      }
    } else if (send({ t: "flash", kind: mode, to, text: text.slice(0, MODES[mode].max), ...where })) {
      pending = { kind: mode, to, text };
      say("Sending…");
    }
  }

  // ===== The small group feed =================================================================
  // The side panel's Group feed, about one line tall: what everyone has said to this streamer
  // and what came back, newest first. It rests on the last thing the streamer responded to;
  // scroll up for what's still waiting, down for older. Held only while this page is open.
  let feed = { channel: "", lines: new Map() };
  const respondedAt = new Map(); // id -> when a response came in while this page was open
  let feedWanted = ""; // the channel it was last asked for
  let feedAt = null; // where you've scrolled it to: { channel, top, height }; null: resting
  const KINDS = { ask: "Question", info: "Info", say: "Message", love: "!vanish", flag: "Flagged line", room: "Group chat" };
  const REACT_MARKS = { t: "♥", y: "✓", n: "✕", m: "?" };

  // How many ways the streamer has responded to a line: an answer, or a reaction.
  const responses = (n) => (n.answers?.[n.channel] ? 1 : 0) + (n.reacts?.[n.channel] ? 1 : 0);
  const whenResponded = (n) => respondedAt.get(n.id) || questions.get(n.id)?.answer?.at || n.at;

  function askFeed() {
    const c = streamer();
    if (c && circle.features.includes("feed")) send({ t: "feedGet", channel: c });
  }
  function agoWords(t) {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
  }
  function make(tag, cls, text) {
    const e = document.createElement(tag);
    e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function feedRow(n) {
    const me = circle.me;
    const called = (who) => (who === me ? "You" : nameOf(who));
    const answers = Object.entries(n.answers || {});
    const waiting = n.kind === "ask" && n.to === n.channel && !answers.length && !n.passed?.length;
    const row = make("div", `tbc-mt__line tbc-mt__line--${n.kind}`);
    row.dataset.feed = n.id;
    const top = make("div", "tbc-mt__linetop");
    const name = make("b", "", called(n.from));
    if (n.from !== me) {
      if (/^#[0-9a-f]{6}$/i.test(n.color || "")) name.style.color = n.color;
      else window.tbcChatColor?.(n.from).then((c) => c && (name.style.color = c));
    }
    top.append(name, make("span", "tbc-mt__linekind", n.soft ? "Highlighted line" : KINDS[n.kind] || ""));
    if (n.from === n.channel && n.to && n.kind !== "room") top.append(make("span", "tbc-mt__lineto", `to ${n.to === "#everyone" ? "everyone" : n.to === me ? "you" : n.to.replace(/^#/, "")}`));
    top.append(make("span", "tbc-mt__lineago", agoWords(n.at)));
    row.append(top);
    if (n.body) row.append(make("div", "tbc-mt__linetext", n.body));
    if (n.kind === "flag") row.append(make("div", "tbc-mt__linehow", `${n.chatterName || n.chatter || ""}: ${n.text || ""}`));
    for (const [who, a] of answers) row.append(make("div", "tbc-mt__linehow tbc-mt__linehow--answer", `${called(who)}: ${a.text || SAID[a.code] || "Answered"}`));
    if (!answers.length && n.passed?.length) row.append(make("div", "tbc-mt__linehow", "Saw it, no answer needed"));
    else if (!answers.length && n.seen?.length) row.append(make("div", "tbc-mt__linehow", `Seen by ${n.seen.map((w) => (w === me ? "you" : nameOf(w))).join(", ")}`));
    else if (waiting) row.append(make("div", "tbc-mt__linehow", "Waiting"));
    const reacts = Object.entries(n.reacts || {});
    if (reacts.length) row.append(make("div", "tbc-mt__linehow tbc-mt__linehow--answer", reacts.map(([who, code]) => `${REACT_MARKS[code] || ""} ${called(who)}`).join("  ")));
    return row;
  }

  function drawFeed() {
    const box = pane?.isConnected && pane.querySelector(".tbc-mt__feed");
    if (!box) return;
    const c = streamer();
    if (!c || feed.channel !== c) return; // still on its way
    const list = [...feed.lines.values()].sort((a, b) => b.at - a.at);
    const count = list.filter((n) => n.kind === "ask" && n.to === c && !n.answers && !n.passed).length;
    pane.querySelector(".tbc-mt__feedsays").textContent = count ? `${count} waiting` : "Nothing waiting";
    box.replaceChildren(...list.map(feedRow));
    if (!list.length) box.append(make("p", "tbc-mt__feedempty", `Nobody's said anything to ${nameOf(c)} yet.`));
    settleFeed(box, list);
  }
  // Put it where it was: on the lines you were reading, or else on the last response.
  function settleFeed(box, list) {
    if (feedAt && feedAt.channel === feed.channel) box.scrollTop = feedAt.top + (feedAt.top > 4 ? Math.max(0, box.scrollHeight - feedAt.height) : 0);
    else {
      const last = list.filter(responses).sort((a, b) => whenResponded(b) - whenResponded(a))[0];
      const row = last && box.querySelector(`[data-feed="${CSS.escape(last.id)}"]`);
      box.scrollTop = row ? row.offsetTop : 0;
    }
    if (feedAt) feedAt = { channel: feed.channel, top: box.scrollTop, height: box.scrollHeight };
    fadeFeed(box);
  }
  // A soft edge wherever there's more to scroll to.
  function fadeFeed(box) {
    box.classList.toggle("tbc-mt__feed--up", box.scrollTop > 2);
    box.classList.toggle("tbc-mt__feed--down", box.scrollHeight - box.scrollTop - box.clientHeight > 2);
  }
  function feedParts() {
    const head = make("div", "tbc-mt__feedhead");
    head.append(make("b", "", "Group feed"), make("span", "tbc-mt__feedsays"));
    const box = make("div", "tbc-mt__feed");
    box.tabIndex = 0; // the arrow keys scroll it
    box.setAttribute("role", "log");
    box.setAttribute("aria-label", "Everything said to the streamer, newest first");
    // Only your own scrolling counts as reading back, not the feed being put in its place.
    const reading = () => (feedAt = { channel: feed.channel, top: box.scrollTop, height: box.scrollHeight });
    for (const type of ["wheel", "touchmove", "pointerdown", "keydown"]) box.addEventListener(type, reading, { passive: true });
    box.addEventListener("scroll", () => {
      if (feedAt) feedAt = { channel: feed.channel, top: box.scrollTop, height: box.scrollHeight };
      fadeFeed(box);
    }, { passive: true });
    return [head, box];
  }

  // ===== Your own channel: the streamer's side ================================================
  // In your own chat (your channel's page, its popout chat, or Mod View of your channel) you
  // aren't a mod messaging the streamer: you are the streamer. So wherever Streamer messages
  // opens there, it's your side of StreamSpace instead: the same quick panel Twitch's Stream
  // Manager shows on your channel (smpanel.js), with the message box to your mods and what's
  // waiting on you from them. It's the side panel's page (hub.html) asked for its quick
  // version, which picks the streamer's panel on your own channel; sign-in, messages and
  // settings are shared with the side panel. Made once and moved between panels, so it isn't
  // reloaded every time one opens.
  let ownFrame = null;
  function ownPanel() {
    if (ownFrame) return ownFrame;
    ownFrame = document.createElement("iframe");
    ownFrame.className = "tbc-mt__own";
    ownFrame.title = "Your StreamSpace";
    ownFrame.src = chrome.runtime.getURL("hub.html?module=messages");
    return ownFrame;
  }
  function fillOwn(el) {
    pane = el;
    const frame = ownPanel();
    if (!(el.childElementCount === 1 && el.firstElementChild === frame)) {
      el.textContent = "";
      el.className = "tbc-mt tbc-mt--own";
      el.append(frame);
    }
    markOwn();
  }
  // The drop-down holding your side grows to fit it (placeDrop), and is marked so.
  function markOwn() {
    if (!drop || !pane || !drop.contains(pane)) return;
    const own = pane.classList.contains("tbc-mt--own");
    if (drop.classList.contains("tbc-mtdrop--own") === own) return;
    drop.classList.toggle("tbc-mtdrop--own", own);
    placeDrop();
  }

  function fill(el) {
    if (ownChannel()) return fillOwn(el);
    pane = el;
    const focused = el.contains(document.activeElement) && document.activeElement.classList.contains("tbc-mt__text");
    el.textContent = "";
    el.className = "tbc-mt";
    const to = streamer();
    const here = channelName();
    // Can't send here: say why on top, and show everything else anyway.
    if (!to) {
      const notice = document.createElement("div");
      notice.className = "tbc-mt__notice";
      const big = document.createElement("b");
      const small = document.createElement("span");
      if (!circle.me) {
        big.textContent = "Sign in to message the streamer";
        small.textContent = "Click the StreamSpace button at the top of Twitch and sign in once.";
      } else if (here === circle.me) {
        big.textContent = "This is your own channel";
        small.textContent = "Your mods message you from their chat. Your answers go back to them.";
      } else {
        big.textContent = `You and ${nameOf(here || "this streamer")} aren't connected`;
        small.textContent = "Connect in StreamSpace (the StreamSpace button, then Connections) to message them here.";
      }
      notice.append(big, small);
      el.append(notice);
    }
    const target = to || here || "the streamer";

    // Who you're talking to.
    if (to) {
    const who = document.createElement("div");
    who.className = "tbc-mt__who";
    const pic = document.createElement("span");
    pic.className = "tbc-mt__pic";
    pic.textContent = nameOf(to)[0].toUpperCase();
    const words = document.createElement("div");
    words.className = "tbc-mt__words";
    const name = document.createElement("b");
    name.textContent = nameOf(to);
    const on = circle.online.includes(to);
    const state = document.createElement("span");
    state.className = `tbc-mt__state${on ? " tbc-mt__state--on" : ""}`;
    state.textContent = on ? "StreamSpace open · they'll see it now" : "StreamSpace closed · questions wait for them";
    words.append(name, state);
    who.append(pic, words);
    person(to).then((p) => {
      if (p.displayName) name.textContent = p.displayName;
      if (!p.avatar) return;
      const img = document.createElement("img");
      img.className = "tbc-mt__pic";
      img.src = p.avatar;
      img.alt = "";
      pic.replaceWith(img);
    });
    if (on) who.classList.add("tbc-mt__who--on");
    el.append(who);
    }

    if (to && circle.features.includes("feed")) el.append(...feedParts());

    // The message box, then the three kinds under it, as in the side panel.
    const mode = MODES[draft.mode];
    const form = document.createElement("form");
    form.className = `tbc-mt__bar tbc-mt__bar--${draft.mode}`;
    const box = document.createElement("input");
    box.type = "text";
    box.className = "tbc-mt__text";
    box.maxLength = mode.max;
    box.placeholder = mode.placeholder;
    box.setAttribute("aria-label", `${mode.label} to ${nameOf(target)}`);
    box.value = draft.text.slice(0, mode.max);
    box.autocomplete = "off";
    box.spellcheck = true;
    const count = make("span", "tbc-mt__count");
    const go = document.createElement("button");
    go.type = "submit";
    go.className = "tbc-mt__go";
    go.title = `Send to ${nameOf(target)}`;
    go.setAttribute("aria-label", go.title);
    go.innerHTML = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 16V4M5 9l5-5 5 5"/></svg>';
    const sync = () => {
      draft.text = box.value;
      const left = mode.max - box.value.length;
      count.textContent = left <= 20 ? `${left} left` : "";
      go.disabled = !to || !box.value.trim();
    };
    box.addEventListener("input", sync);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      sendNow();
    });
    form.append(box, count, go);
    sync();

    const modes = make("div", "tbc-mt__kinds");
    modes.setAttribute("role", "radiogroup");
    modes.setAttribute("aria-label", "What to send");
    for (const [key, m] of Object.entries(MODES)) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `tbc-mt__kind tbc-mt__kind--${key}${draft.mode === key ? " tbc-mt__kind--on" : ""}`;
      b.title = m.hint;
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(draft.mode === key));
      b.innerHTML = `<svg viewBox="0 0 20 20" width="13" height="13" aria-hidden="true">${m.icon}</svg>`;
      b.append(m.label);
      b.addEventListener("click", () => {
        draft.mode = key;
        draft.note = "";
        fill(el);
        el.querySelector(".tbc-mt__text")?.focus();
      });
      modes.append(b);
    }
    const sendBox = document.createElement("div");
    sendBox.append(form, modes);
    el.append(sendBox);
    if (draft.note) el.append(make("p", `tbc-mt__note${draft.noteKind ? ` tbc-mt__note--${draft.noteKind}` : ""}`, draft.note));
    drawFeed();
    if (to && circle.features.includes("feed") && feed.channel !== to && feedWanted !== to) {
      feedWanted = to;
      askFeed();
    }
    if (focused) {
      const t = el.querySelector(".tbc-mt__text");
      t.focus();
      t.setSelectionRange(t.value.length, t.value.length);
    }
    markOwn();
  }

  // ===== Connections chat ======================================================================

  let connPane = null;
  const connDraft = { who: "all", text: "", note: "", noteKind: "" }; // who: "all" (your connections) or "me" (just you)
  const CONN_MAX = 300; // the relay's longest chat note
  const PRIVATE_KEY = "privateNotes"; // Just-me notes (chatnotes.js draws them)
  const PRIVATE_KEEP_MS = 60 * 24 * 60 * 60 * 1000; // 60 days, as long as the relay keeps notes
  const PRIVATE_MAX = 500;
  // Pixel icons in the side panel's 16×16 style: the streamer (a camera, like Twitch's
  // broadcaster badge) for Streamer messages, a person with a chat bubble for Connections
  // chat, and a lock for Just me.
  const px = (d) => `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
  const STREAMER_SVG = px("M2 3h8v1h-8zM1 4h10v1h-10zM14 4h1v1h-1zM1 5h10v1h-10zM13 5h2v1h-2zM1 6h10v1h-10zM12 6h3v1h-3zM1 7h10v1h-10zM12 7h3v1h-3zM1 8h10v1h-10zM12 8h3v1h-3zM1 9h10v1h-10zM13 9h2v1h-2zM1 10h10v1h-10zM14 10h1v1h-1zM2 11h8v1h-8z");
  const CONNCHAT_SVG = px("M7 1h7v1h-7zM6 2h9v1h-9zM6 3h2v1h-2zM9 3h1v1h-1zM11 3h1v1h-1zM13 3h2v1h-2zM6 4h9v1h-9zM7 5h7v1h-7zM2 6h2v1h-2zM7 6h2v1h-2zM1 7h4v1h-4zM6 7h1v1h-1zM1 8h4v1h-4zM2 9h2v1h-2zM1 11h4v1h-4zM0 12h6v1h-6zM0 13h6v1h-6z");
  const LOCK_SVG = px("M6 2h4v1h-4zM5 3h2v1h-2zM9 3h2v1h-2zM4 4h2v1h-2zM10 4h2v1h-2zM4 5h2v1h-2zM10 5h2v1h-2zM4 6h2v1h-2zM10 6h2v1h-2zM2 7h12v1h-12zM2 8h12v1h-12zM2 9h5v1h-5zM9 9h5v1h-5zM2 10h5v1h-5zM9 10h5v1h-5zM2 11h12v1h-12zM2 12h12v1h-12z");
  const WHO = {
    all: {
      label: "Connections chat",
      icon: CONNCHAT_SVG,
      state: (here) => `Only your connections and ${nameOf(here || "the channel")}'s mods see it. Never the streamer.`,
      placeholder: "Say something only your connections see…",
      verb: "Post",
      keys: "Enter to post",
    },
    me: {
      label: "Just me",
      icon: LOCK_SVG,
      state: () => "Only you see it. It stays on this computer.",
      placeholder: "A note just for you…",
      verb: "Save",
      keys: "Enter to save",
    },
  };

  // The newest chat line with a name and words, to keep the message's place by. Lines with
  // nothing to read (a deleted message, a cheer, a line a chat add-on redrew) are passed over
  // (Bees, 12-16: an unreadable newest line stopped Connections chat from posting at all).
  function newestLine() {
    return [...document.querySelectorAll(LINE)].reverse().find((l) => tbcLineChatter(l) && !l.closest('.chat-input, [class*="chat-input-tray"]') && lineText(l));
  }
  function lineText(line) {
    let text = "";
    const walk = (node) => {
      if (node.nodeType === 3) text += node.textContent;
      else if (node.tagName === "IMG") text += node.alt || "";
      else if (!node.classList?.contains("tbc-notes") && !node.classList?.contains("tbc-cnotes") && !node.classList?.contains("tbc-mtstack")) node.childNodes.forEach(walk);
    };
    tbcLineBodies(line).forEach(walk);
    return text.replace(/\s+/g, " ").trim();
  }

  // A Just-me note: into this browser's storage, where chatnotes.js picks it up and draws it.
  function savePrivate(n) {
    const note = { ...n, id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, from: circle.me, private: true };
    chrome.storage.local.get(PRIVATE_KEY, (d) => {
      const kept = (Array.isArray(d?.[PRIVATE_KEY]) ? d[PRIVATE_KEY] : []).filter((x) => Date.now() - x.at < PRIVATE_KEEP_MS).slice(-(PRIVATE_MAX - 1));
      chrome.storage.local.set({ [PRIVATE_KEY]: [...kept, note] });
    });
  }

  function postConnections() {
    const here = channelName();
    const justMe = connDraft.who === "me";
    const body = connDraft.text.trim().slice(0, CONN_MAX);
    if (!body || !here) return;
    const sayC = (text, kind) => {
      connDraft.note = text;
      connDraft.noteKind = kind;
      redraw();
    };
    if (!circle.me) return sayC("Sign in with the StreamSpace button first", "bad");
    if (!justMe && !circle.features.includes("secretNotes")) return sayC("Connections chat needs a StreamSpace update on the server first. Nothing was sent.", "bad");
    // No chat line to keep its place by (quiet chat, or a chat add-on like 7TV drawing chat its
    // own way): it goes anyway, kept by your own name and words. Nobody's chat has that line,
    // so it shows under the newest line there, as any message that lost its line does.
    const line = newestLine();
    const n = line
      ? { channel: here, chatter: tbcLineChatter(line), chatterName: tbcLineName(line), text: lineText(line), body, at: Date.now() }
      : { channel: here, chatter: circle.me, chatterName: circle.me, text: body, body, at: Date.now() };
    if (justMe) {
      savePrivate(n);
      connDraft.text = "";
      return sayC("Saved in chat. Only you can see it.", "good");
    }
    if (!send({ t: "note", secret: true, ...n })) return;
    connDraft.text = "";
    clearTimeout(waitConn?.timer);
    lateConn = null;
    waitConn = { body, timer: setTimeout(() => {
      waitConn = null;
      if (!connDraft.text) connDraft.text = lateConn = body;
      sayC("It didn't go: StreamSpace isn't connected right now. Your words are back in the box. Try again in a moment.", "bad");
    }, ECHO_MS) };
    sayC("Sending…");
  }

  function fillConnections(el) {
    connPane = el;
    const focused = el.contains(document.activeElement) && document.activeElement.classList.contains("tbc-mt__text");
    el.textContent = "";
    el.className = `tbc-mt tbc-mt--conn tbc-mt--conn-${connDraft.who}`;
    const here = channelName();
    const who = WHO[connDraft.who];
    if (!circle.me) {
      const notice = document.createElement("div");
      notice.className = "tbc-mt__notice";
      notice.append(Object.assign(document.createElement("b"), { textContent: "Sign in to use Connections chat" }), Object.assign(document.createElement("span"), { textContent: "Click the StreamSpace button at the top of Twitch and sign in once." }));
      el.append(notice);
    }
    // One small row: the two choices as round icons (hover for their names), then what the
    // chosen one is and who sees it.
    const top = document.createElement("div");
    top.className = "tbc-mt__connhead";
    const pick = document.createElement("div");
    pick.className = "tbc-mt__pick";
    pick.setAttribute("role", "radiogroup");
    pick.setAttribute("aria-label", "Who sees it");
    for (const [key, w] of Object.entries(WHO)) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `tbc-mt__pickbtn${connDraft.who === key ? " tbc-mt__pickbtn--on" : ""}`;
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(connDraft.who === key));
      b.setAttribute("aria-label", w.label);
      b.title = w.label;
      b.innerHTML = w.icon;
      b.addEventListener("click", () => {
        if (connDraft.who === key) return;
        connDraft.who = key;
        connDraft.note = "";
        fillConnections(el);
        el.querySelector(".tbc-mt__text")?.focus();
      });
      pick.append(b);
    }
    const words = document.createElement("div");
    words.className = "tbc-mt__words";
    words.append(Object.assign(document.createElement("b"), { textContent: who.label }), Object.assign(document.createElement("span"), { className: "tbc-mt__state", textContent: who.state(here) }));
    top.append(pick, words);
    el.append(top);

    const form = document.createElement("form");
    form.className = `tbc-mt__form tbc-mt__form--${connDraft.who === "me" ? "me" : "conn"}`;
    const box = document.createElement("textarea");
    box.className = "tbc-mt__text";
    box.rows = 2;
    box.maxLength = CONN_MAX;
    box.placeholder = who.placeholder;
    box.value = connDraft.text;
    const row = document.createElement("div");
    row.className = "tbc-mt__row";
    const count = document.createElement("span");
    count.className = "tbc-mt__count";
    const keys = document.createElement("span");
    keys.className = "tbc-mt__keys";
    keys.textContent = who.keys;
    const go = document.createElement("button");
    go.type = "submit";
    go.className = "tbc-mt__go";
    go.textContent = who.verb;
    const sync = () => {
      connDraft.text = box.value;
      const left = CONN_MAX - box.value.length;
      count.textContent = left <= 30 ? `${left} left` : "";
      go.disabled = !circle.me || !box.value.trim();
    };
    box.addEventListener("input", sync);
    box.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        postConnections();
      }
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      postConnections();
    });
    row.append(count, keys, go);
    form.append(box, row);
    el.append(form);
    sync();
    if (connDraft.note) {
      const note = document.createElement("p");
      note.className = `tbc-mt__note${connDraft.noteKind ? ` tbc-mt__note--${connDraft.noteKind}` : ""}`;
      note.textContent = connDraft.note;
      el.append(note);
    }
    if (focused) {
      box.focus();
      box.setSelectionRange(box.value.length, box.value.length);
    }
  }

  // ===== In the chat header ====================================================================
  // Streamer messages and Connections chat sit in Twitch's chat header ("Stream Chat") as two
  // icons, just left of Twitch's Community button. Clicking one drops its panel down from the
  // header, over the top half of chat at most, so chat keeps moving underneath while you
  // write. The same icon again, the X or Escape closes it; clicking in chat doesn't.
// Opened and left alone, it goes away by itself after a couple of seconds. Pointing at it
// holds it (the wait starts again when the mouse leaves); once you click or type in it, it
// stays until you close it.
  // Where there's no such header (VOD chat), they stay tabs in the chat-box pop-up (below).
  const HEADER = ".stream-chat-header";
  // Drawn like Twitch's own header icons (the collapse arrow, "Users in Chat"): 20 by 20,
  // plain lines, in a slight blue so they read as StreamSpace's (styles.css). A video camera
  // with a filled heart for Streamer messages (the heart says it's for the streamer, not
  // for streaming); a person with a speech bubble for Connections chat.
  const tw = (shapes) => `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shapes}</svg>`;
  const HEAD = [
    { key: "talk", label: "Streamer messages", title: "Streamer messages: ask the streamer, send info or a !vanish note", tip: () => (ownChannel() ? "Your StreamSpace: your mods' messages" : "Message the streamer"), icon: tw('<rect x="1.5" y="10" width="9" height="7" rx="1.5"/><path d="M10.5 12.2 14.5 10.6v5.8l-4-1.6"/><path d="M15 8.2c-3.3-2.1-4-3.6-4-4.8a2 2 0 0 1 4-.7 2 2 0 0 1 4 .7c0 1.2-.7 2.7-4 4.8z" fill="currentColor" stroke="none"/>'), fill: (el) => fill(el) },
    { key: "connections", label: "Connections chat", title: "Connections chat: talk with your connections and the mods here, where the streamer can't see it, or keep a note just for you", tip: "Chat with your connections", icon: tw('<circle cx="7" cy="8.5" r="2.5"/><path d="M2.5 16.5c0-2.5 2-4.5 4.5-4.5s4.5 2 4.5 4.5"/><path d="M11.5 3h6v5h-3l-2 2V8h-1z"/>'), fill: (el) => fillConnections(el) },
  ];
  let drop = null; // the panel while it's open
  let dropKey = ""; // which of the two it shows
  let dropHeader = null; // the header it hangs from
  const DROP_IDLE_MS = 2500; // an untouched panel closes after this long
  let dropTimer = 0;
  let dropUsed = false; // clicked or typed in: no more closing by itself
  function dropIdleSoon() {
    clearTimeout(dropTimer);
    if (!drop || dropUsed) return;
    const mine = drop;
    dropTimer = setTimeout(() => {
      if (drop !== mine || dropUsed) return;
      if (drop.matches(":hover")) return; // pointerleave starts the wait again
      closeDrop();
    }, DROP_IDLE_MS);
  }
  // Your own side is a frame, so clicks and typing in it can't be seen from here: the page
  // losing the focus to that frame is the sign you've started using it, so it stays.
  window.addEventListener("blur", () => setTimeout(() => {
    if (drop && ownFrame && document.activeElement === ownFrame && drop.contains(ownFrame)) {
      dropUsed = true;
      clearTimeout(dropTimer);
    }
  }, 0));

  // What a button does, in a little label like the one Twitch shows for Community: white,
  // to the button's left, while it's pointed at or has the keyboard. Under it if there's no room.
  let tipEl = null;
  function hideTip() {
    tipEl?.remove();
    tipEl = null;
  }
  function tip(button, text) {
    const show = () => {
      hideTip();
      tipEl = document.createElement("div");
      tipEl.className = "tbc-mttip";
      tipEl.setAttribute("role", "tooltip");
      tipEl.textContent = typeof text === "function" ? text() : text; // (it can depend on whose chat this is)
      document.body.append(tipEl);
      const b = button.getBoundingClientRect(), t = tipEl.getBoundingClientRect();
      let left = b.left - t.width - 10, top = b.top + (b.height - t.height) / 2;
      if (left < 4) {
        left = Math.max(4, Math.min(b.left + (b.width - t.width) / 2, window.innerWidth - t.width - 4));
        top = b.bottom + 6;
      }
      tipEl.style.left = `${Math.round(left)}px`;
      tipEl.style.top = `${Math.round(top)}px`;
    };
    button.addEventListener("mouseenter", show);
    button.addEventListener("focus", () => button.matches(":focus-visible") && show());
    for (const type of ["mouseleave", "blur", "click"]) button.addEventListener(type, hideTip);
  }

  function markHead() {
    for (const b of document.querySelectorAll(".tbc-mthead__btn")) {
      const on = !!drop && b.dataset.key === dropKey;
      b.classList.toggle("tbc-mthead__btn--on", on);
      b.setAttribute("aria-expanded", String(on));
    }
  }

  function closeDrop() {
    clearTimeout(dropTimer);
    if (!drop) return;
    drop.remove();
    drop = dropHeader = null;
    dropKey = "";
    markHead();
  }

  // Under the header, as wide as it, and never more than half of what's below it.
  function placeDrop() {
    if (!drop) return;
    // Your own channel: the panel is a frame (your side of StreamSpace), which has no height
    // of its own, so the drop-down is given one: as tall as it may be, up to a panel's worth.
    const own = drop.classList.contains("tbc-mtdrop--own");
    const OWN_TALL = 560;
    if (!dropHeader?.isConnected) dropHeader = document.querySelector(HEADER);
    const r = dropHeader?.getBoundingClientRect();
    if (!r?.width) return closeDrop();
    const half = Math.max(200, Math.round((window.innerHeight - r.bottom) / 2));
    drop.style.left = `${r.left}px`;
    drop.style.top = `${r.bottom}px`;
    drop.style.width = `${r.width}px`;
    // A mod's panel takes half of chat at most, so chat keeps moving underneath. Your own
    // side needs more room than that (its list and message box), so it may take up to a
    // panel's worth where there is room.
    const tall = own ? Math.max(half, Math.min(OWN_TALL, Math.round(window.innerHeight - r.bottom - 12))) : half;
    drop.style.maxHeight = `${tall}px`;
    drop.style.height = own ? `${tall}px` : "";
  }

  function openDrop(key, header) {
    const which = HEAD.find((h) => h.key === key);
    if (!which) return;
    if (drop && dropKey === key) return closeDrop();
    closeDrop();
    dropKey = key;
    dropHeader = header;
    drop = document.createElement("div");
    drop.className = `tbc-mtdrop tbc-mtdrop--${key}`;
    drop.setAttribute("role", "dialog");
    drop.setAttribute("aria-label", which.label);
    // Typing here isn't for Twitch's keyboard shortcuts.
    for (const type of ["keydown", "keyup", "keypress"]) {
      drop.addEventListener(type, (e) => {
        e.stopPropagation();
        if (type === "keydown" && e.key === "Escape") return closeDrop();
        dropUsed = true;
        clearTimeout(dropTimer);
      });
    }
    dropUsed = false;
    for (const type of ["pointerdown", "input"]) {
      drop.addEventListener(type, () => {
        dropUsed = true;
        clearTimeout(dropTimer);
      });
    }
    drop.addEventListener("pointerenter", () => clearTimeout(dropTimer));
    drop.addEventListener("pointerleave", dropIdleSoon);
    const x = document.createElement("button");
    x.type = "button";
    x.className = "tbc-mtdrop__x";
    x.title = "Close";
    x.setAttribute("aria-label", "Close");
    x.innerHTML = '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    x.addEventListener("click", closeDrop);
    const body = document.createElement("div");
    drop.append(x, body);
    document.body.append(drop);
    feedAt = null; // opens on the last response
    feedWanted = "";
    feed = { channel: "", lines: new Map() }; // asked for again, so it's never an old one
    which.fill(body);
    placeDrop();
    markHead();
    body.querySelector(".tbc-mt__text")?.focus();
    dropIdleSoon();
  }

  function placeHead() {
    const here = !!channelName();
    for (const header of document.querySelectorAll(HEADER)) {
      const have = header.querySelector(".tbc-mthead");
      if (!here) {
        have?.remove();
        continue;
      }
      if (have) continue;
      // Just left of Twitch's Community button (once called "Users in Chat"), in the same
      // group, so they sit and space exactly like it.
      const users = header.querySelector('button[aria-label="Community"], button[aria-label="Users in Chat"]') || [...header.querySelectorAll("button")].pop();
      const spot = users?.parentElement;
      if (!spot || spot === header) continue;
      const wrap = document.createElement("div");
      wrap.className = "tbc-mthead";
      for (const h of HEAD) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `tbc-mthead__btn tbc-mthead__btn--${h.key}`;
        b.dataset.key = h.key;
        b.setAttribute("aria-label", h.label);
        tip(b, h.tip);
        b.setAttribute("aria-expanded", "false");
        b.innerHTML = h.icon;
        b.addEventListener("click", () => openDrop(h.key, header));
        wrap.append(b);
      }
      spot.before(wrap);
      markHead();
    }
    if (drop && !here) closeDrop();
    placeDrop();
  }
  placeHead();
  tbcWatch(placeHead, 500);
  window.addEventListener("resize", placeDrop);

  // The tabs phrases.js puts first in the chat box's pop-up: only where the chat has no
  // header to hold the two icons above.
  window.tbcModTalk = {
    tabs: () =>
      channelName() && !document.querySelector(`${HEADER} .tbc-mthead`)
        ? [
            { key: "talk", label: "Streamer messages", short: "Streamer", title: "Streamer messages: ask the streamer, send info or a !vanish note", icon: STREAMER_SVG, fill, focus: () => pane?.querySelector(".tbc-mt__text")?.focus() },
            { key: "connections", label: "Connections chat", short: "Connections", title: "Connections chat: talk with your connections and the mods here, where the streamer can't see it, or keep a note just for you", icon: CONNCHAT_SVG, fill: fillConnections, focus: () => connPane?.querySelector(".tbc-mt__text")?.focus() },
          ]
        : [],
  };

  connect();
});
