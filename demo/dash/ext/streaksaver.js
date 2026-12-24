// Auto Streak Saver. When Twitch's left sidebar shows "Save your Streak" (a
// channel whose watch streak is at risk, linking to one of its VODs), this opens
// that VOD in a separate small window, tucked into the bottom-right corner of your screen
// (nearly half of it off the edge, never brought forward) with its tab muted, sets the
// player to 1% (so Twitch sees it playing with sound), plays it until Twitch
// says the streak has been saved, plays 20 seconds more, and closes. Your
// Twitch tab then shows a pop-up saying it's saved and on which channel. When it
// starts, a "Tom is saving your streak" pop-up shows so you know it heard you.
//
// Three pills above the "Save your Streak" row pick how it behaves:
//   Auto Saver    runs by itself whenever "Save your Streak" appears (and when clicked)
//   Streak Saver  only runs when you click "Save your Streak"
//   Off           does nothing; the row works like normal Twitch
//
// The X on the row means "not this one": it hides that channel's row, stops the
// saver if it's already running on that channel, and Auto Saver leaves it alone.
// It comes back if the streak's length changes, or after a week.
//
// It counts as saved when Twitch says so ("Your … streak … is saved!"). Twitch wants
// a few minutes of the missed stream's VOD actually played (about three and a half when
// timed on 2026-12-07, on a streak of 2). The window is never minimized: a minimized
// window doesn't play at all, and bringing it back made it jump in front of everything.
// If the video hasn't moved for a few seconds, the window is slid fully onto the screen
// (same corner, still not brought forward). That tab is zoomed out to a quarter
// (background.js), so Twitch still lays the page out in full, sidebar and all, inside
// the small window.
// If there's no "saved" after 10 minutes of playing (or 15 on the clock),
// it gives up and your Twitch tab shows a pop-up saying why.
//
// Each run leaves a short log in chrome.storage.local "streakSaverLog" (last 60 lines),
// so a failed run can be looked into.
//
// background.js opens and closes the saver window (pages can't open windows
// without a click) and tells this script, running inside it, that it's the one
// to do the watching. 1% volume uses setOnePercent() from content.js, which runs
// in the same page before this script.
//
// Saved in chrome.storage.local:
//   "streakSaverMode"   "auto" | "manual" | "off" (the pills)
//   "streakSaverState"  { running: { channel, name, at, by } | null, done: { channel: timeMs } }
//   "streakSaverFailed" { channel, at } while the gave-up pop-up is waiting to be seen
//   "streakSaverSaved"  { channel, text, at } while the saved pop-up is waiting to be seen
//   "streakSaverDismissed"  { channel: { label, at } } rows you've X'd
//
// Wrapped so its names don't clash with the other scripts, and only started if
// it's switched on (settings.js).
whenOn("saver", "Streak Saver", () => {
  if ((window.top !== window && !window.tbcDashTest) && !tbcNavFrame) return; // (also in Mod View's channel list: settings.js)

  const ROW = 'a[class*="saveYourStreakSideNavRow"]';
  const AT_RISK = '[role="group"][aria-label="Watch Streaks at risk"]';
  const STORIES = '[class*="storiesLeftNavSection"]';
  const EXTRA_MS = 20 * 1000;              // keep playing this long after it's saved
  const WATCH_LIMIT_S = 10 * 60;           // seconds of video actually played before giving up
  const GIVE_UP_MS = 15 * 60 * 1000;       // or this long on the clock, whichever comes first
  const STUCK_MS = 12 * 1000;              // video not moving this long: bring the window into view
  const ROW_GONE_AFTER_S = 2 * 60;        // the row going away only counts after this much video has played
  const ROW_GONE_CHECKS = 3;               // and once it's been gone this many checks in a row
  const REDO_AFTER_MS = 6 * 60 * 60 * 1000; // don't auto-save the same channel again for this long
  const STALE_MS = 35 * 60 * 1000;         // a "running" note older than this is ignored
  const DISMISS_MS = 7 * 24 * 60 * 60 * 1000; // an X'd row stays hidden this long at most
  const SAVED_RE = /streak[^.!\n]{0,40}\bsaved\b|\bsaved\b[^.!\n]{0,40}streak/i;
  const CHAT = '.video-chat, [class*="chat-scrollable-area"], [class*="chat-room"], .tbc-saver';

  let mode = "auto"; // "auto" | "manual" | "off"
  const MODES = [["auto", "Auto Saver"], ["manual", "Streak Saver"], ["off", "Off"]];
  let isSaver = false; // set once background.js says this tab is the saver window
  let job = {};        // in the saver window: { channel, name } it was opened for
  let dismissed = {};  // rows you've X'd

  function alive() {
    try {
      return !!chrome.runtime?.id;
    } catch {
      return false;
    }
  }

  const getState = (cb) =>
    chrome.storage.local.get(["streakSaverMode", "streakSaverAuto", "streakSaverState", "streakSaverDismissed"], (d) => {
      // Earlier versions had a single on/off pill ("streakSaverAuto").
      mode = d.streakSaverMode || (d.streakSaverAuto === false ? "manual" : "auto");
      dismissed = d.streakSaverDismissed || {};
      cb(d.streakSaverState || { running: null, done: {} });
    });
  const setState = (s) => alive() && chrome.storage.local.set({ streakSaverState: s });

  // Ask background.js for something. Never throws: after the extension is reloaded, or if
  // its background page can't be reached, the answer is simply nothing.
  function send(msg, cb) {
    if (!alive()) return cb?.();
    try {
      chrome.runtime.sendMessage(msg, (r) => {
        void chrome.runtime.lastError;
        cb?.(r);
      });
    } catch {
      cb?.();
    }
  }

  // "Save your Streak, streak of 2 streams on sheikahwolfy" -> sheikahwolfy, plus the VOD link.
  // With Twitch in another language the label is worded differently and the name can't be
  // read from it: the row is then known by its link, and the pop-ups leave the name out.
  function rowInfo(a) {
    const label = a.getAttribute("aria-label") || "";
    const href = a.getAttribute("href") || "";
    const name = (label.match(/\bon (\S+)\s*$/) || [])[1]?.toLowerCase() || "";
    return { channel: name || href, name, url: new URL(href, location.origin).href };
  }

  // The label has the streak's length in it, so a longer streak counts as a new row.
  function isDismissed(a) {
    const d = dismissed[rowInfo(a).channel];
    return !!d && d.label === a.getAttribute("aria-label") && Date.now() - d.at < DISMISS_MS;
  }

  function start(info) {
    getState((s) => {
      // Already on it (a second click, or another tab got there first): just say so.
      if (s.running?.channel === info.channel && Date.now() - s.running.at < GIVE_UP_MS + 60 * 1000) return showStarting(info);
      // Two Twitch tabs can both get here at the same moment. Each leaves its own mark,
      // waits a beat, and only the one whose mark is still there opens the window.
      const by = `${Date.now()}-${Math.random()}`;
      s.running = { channel: info.channel, name: info.name, at: Date.now(), by };
      setState(s);
      showStarting(info);
      setTimeout(() => getState((now) => {
        if (now.running?.by !== by) return;
        // (Where this screen's usable area is, so the window can be tucked into its corner.)
        const sc = window.screen || {};
        const screen = { left: sc.availLeft || 0, top: sc.availTop || 0, width: sc.availWidth || 0, height: sc.availHeight || 0 };
        send({ type: "openStreakSaver", url: info.url, channel: info.channel, name: info.name, screen }, (r) => { // tucked away and muted
          if (r?.ok) return;
          // The browser wouldn't open the window. Say so, and don't keep trying by itself
          // (clicking "Save your Streak" still tries again).
          getState((s2) => {
            if (s2.running?.by === by) s2.running = null;
            s2.done = { ...(s2.done || {}), [info.channel]: Date.now() };
            setState(s2);
          });
          banner({
            key: "blocked",
            title: "Tom couldn't open his window",
            sub: "Your browser didn't let StreamSpace open the small window it watches in. " +
              "Check that it's allowed to open windows, then click \"Save your Streak\" to try again.",
          });
        });
      }), 150 + Math.random() * 250);
    });
  }

  // What Tom shows in your Twitch tabs. Only the latest shows. This one, the note that he's
  // started, sits at the top of the page for a moment; how it went is a small banner in the
  // corner (see banner).
  function popup({ key, title, sub, button, note, closeAfter, onClose }) {
    document.querySelector(".tbc-gaveup")?.remove();
    const box = document.createElement("div");
    box.className = "tbc-gaveup" + (note ? " tbc-gaveup--note" : "");
    box.dataset.key = key;
    box.setAttribute("role", note ? "status" : "alertdialog");
    box.innerHTML =
      `<div class="tbc-gaveup__card">` +
      `<img class="tbc-gaveup__tom" alt="">` +
      `<p class="tbc-gaveup__msg"></p>` +
      `<p class="tbc-gaveup__sub"></p>` +
      `<button type="button" class="tbc-gaveup__ok"></button>` +
      `</div>`;
    if (alive()) box.querySelector(".tbc-gaveup__tom").src = chrome.runtime.getURL("icons/tom128.png");
    box.querySelector(".tbc-gaveup__msg").textContent = title;
    box.querySelector(".tbc-gaveup__sub").textContent = sub;
    box.querySelector(".tbc-gaveup__ok").textContent = button;
    const close = () => {
      if (!box.isConnected) return;
      box.remove();
      document.removeEventListener("keydown", onKey, true);
      onClose?.();
    };
    const onKey = (e) => {
      if (!box.isConnected) return document.removeEventListener("keydown", onKey, true);
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey, true);
    box.querySelector(".tbc-gaveup__ok").addEventListener("click", close);
    box.addEventListener("click", (e) => e.target === box && close()); // click outside the card
    if (closeAfter) setTimeout(() => box.isConnected && box.remove(), closeAfter);
    document.body.append(box);
  }

  // The note that says Tom has started, so you know clicking did something.
  // It closes by itself after a few seconds; the saved / gave-up pop-up replaces it.
  function showStarting(info) {
    popup({
      key: "starting",
      note: true,
      title: "Tom is saving your streak",
      sub: `He's watching ${info.name || "that channel"} for you in a small muted window tucked into the bottom corner of your screen. ` +
        `It stays out of your way and usually takes about 5 minutes. ` +
        `Keep using Twitch as normal; you'll get a pop-up here when it's saved.`,
      button: "Got it",
      closeAfter: 10000,
    });
  }

  // ===== In your normal Twitch tabs ===================================================

  let checking = false;
  let ready = false; // true once we know whether this tab is the saver window
  function maybeAutoSave() {
    if (!ready || isSaver || checking || !alive()) return;
    if (!document.querySelector(ROW)) return;
    checking = true;
    getState((s) => {
      checking = false;
      if (mode !== "auto") return;
      if (s.running && Date.now() - s.running.at < STALE_MS) return; // one at a time
      // The first row that's still worth a try: not dismissed, and not one already tried in
      // the last few hours (a row that gave up used to block every streak under it).
      const a = [...document.querySelectorAll(ROW)].find((r) => {
        if (isDismissed(r)) return false;
        const tried = s.done?.[rowInfo(r).channel];
        return !(tried && Date.now() - tried < REDO_AFTER_MS);
      });
      if (!a) return;
      start(rowInfo(a));
    });
  }

  const MODE_TIPS = {
    auto: "When \"Save your Streak\" shows up, it's watched for you in a small muted window tucked into the corner of your screen",
    manual: "Only runs when you click \"Save your Streak\"",
    off: "Does nothing; \"Save your Streak\" works like normal Twitch",
  };

  function renderPill() {
    if (!ready || isSaver) return;
    // (Found by its English label, or, in other languages, as the group the row sits in.)
    const atRisk = document.querySelector(AT_RISK) || document.querySelector(ROW)?.closest('[role="group"]');
    // Twitch doesn't always show Stories. With neither there, the pills go at the very top of
    // the sidebar (under "For You"), so the setting is always within reach.
    const stories = document.querySelector(STORIES) || document.querySelector(".side-nav .side-nav__title");
    if (!atRisk && !stories) return;
    let bar = document.querySelector(".tbc-ssmode");
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "tbc-ssmode";
      bar.setAttribute("role", "radiogroup");
      bar.setAttribute("aria-label", "Streak Saver");
      for (const [value, label] of MODES) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "tbc-ssmode__opt";
        b.dataset.mode = value;
        b.textContent = label;
        b.title = MODE_TIPS[value];
        b.setAttribute("role", "radio");
        b.addEventListener("click", () => {
          mode = value;
          if (alive()) chrome.storage.local.set({ streakSaverMode: mode });
          renderPill();
          if (mode === "auto") maybeAutoSave();
        });
        bar.append(b);
      }
    }
    // Between Stories and "Save your Streak" (or just under Stories if nothing's at risk).
    if (atRisk) {
      if (bar.nextElementSibling !== atRisk) atRisk.before(bar);
    } else if (bar.previousElementSibling !== stories) {
      stories.after(bar);
    }
    for (const b of bar.children) {
      const on = b.dataset.mode === mode;
      b.classList.toggle("tbc-ssmode__opt--on", on);
      b.setAttribute("aria-checked", on);
    }
  }

  // Each row gets an X, and X'd rows are hidden. Twitch redraws the sidebar now and
  // then, so this runs again whenever it does.
  function renderRows() {
    if (!ready || isSaver) return;
    for (const a of document.querySelectorAll(ROW)) {
      a.toggleAttribute("data-tbc-dismissed", isDismissed(a));
      if (a.querySelector(".tbc-ssx")) continue;
      const x = document.createElement("button");
      x.type = "button";
      x.className = "tbc-ssx";
      x.textContent = "\u00d7";
      x.title = "Don't save this streak";
      x.setAttribute("aria-label", "Don't save this streak");
      a.append(x);
    }
  }

  function dismiss(a) {
    const info = rowInfo(a);
    a.toggleAttribute("data-tbc-dismissed", true);
    getState((s) => {
      const keep = Object.entries(dismissed).filter(([, d]) => Date.now() - d.at < DISMISS_MS);
      dismissed = { ...Object.fromEntries(keep), [info.channel]: { label: a.getAttribute("aria-label"), at: Date.now() } };
      if (alive()) chrome.storage.local.set({ streakSaverDismissed: dismissed });
      if (s.running?.channel === info.channel) {
        s.running = null;
        setState(s);
        send({ type: "stopStreakSaver" });
      }
    });
  }

  // Clicking "Save your Streak" runs the saver instead of switching this tab to the
  // VOD (unless the saver is Off, when it's left to Twitch).
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.(ROW);
    if (!a || isSaver) return;
    if (e.target.closest(".tbc-ssx")) {
      e.preventDefault();
      e.stopPropagation();
      dismiss(a);
      return;
    }
    if (mode === "off") return;
    e.preventDefault();
    e.stopPropagation();
    start(rowInfo(a));
  }, true);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.streakSaverMode) {
      mode = changes.streakSaverMode.newValue || "auto";
      renderPill();
    }
    if (changes.streakSaverDismissed) {
      dismissed = changes.streakSaverDismissed.newValue || {};
      renderRows();
    }
    for (const key of ["streakSaverFailed", "streakSaverSaved"]) {
      if (!changes[key] || isSaver) continue;
      if (changes[key].newValue) showResult(key, changes[key].newValue);
      else document.querySelector(`.tbc-gaveup[data-key="${key}"]`)?.remove(); // dismissed in another tab
    }
  });

  // How it went, saved or not: a small banner in the bottom-left corner, Tom's face and the
  // news, with an × (Alex, 2026-12-20: never a screen that takes over the page). The page around it works as normal. It
  // goes at its ×, in every tab. Left, so it never covers the chat box.
  function banner({ key, title, sub, onClose }) {
    document.querySelector(".tbc-gaveup")?.remove();
    const box = document.createElement("div");
    box.className = "tbc-gaveup tbc-gaveup--corner" + (/^\/popout\//.test(location.pathname) ? " tbc-gaveup--top" : "");
    box.dataset.key = key;
    box.setAttribute("role", "status");
    box.innerHTML =
      `<img class="tbc-gaveup__tom" alt="">` +
      `<p class="tbc-gaveup__msg"><b></b><span></span></p>` +
      `<button type="button" class="tbc-gaveup__x" title="Close" aria-label="Close">×</button>`;
    if (alive()) box.querySelector(".tbc-gaveup__tom").src = chrome.runtime.getURL("icons/tom128.png");
    box.querySelector(".tbc-gaveup__msg b").textContent = title;
    box.querySelector(".tbc-gaveup__msg span").textContent = sub;
    box.querySelector(".tbc-gaveup__x").addEventListener("click", () => {
      box.remove();
      onClose?.();
    });
    document.body.append(box);
  }

  // Shown in your Twitch tabs when the saver is done: saved, or gave up.
  function showResult(key, info) {
    const saved = key === "streakSaverSaved";
    const who = info.name ?? info.channel; // (results saved by older versions only have "channel")
    banner({
      key,
      title: saved ? "Tom saved your streak" : "Twitch be twitching. Tom did his best, but you can take it up with Bezos.",
      sub: saved
        ? (who ? `with ${who}` : "")
        : `Twitch never said your streak${who ? " on " + who : ""} was saved.` + (info.why ? ` ${info.why}` : ""),
      onClose: () => alive() && chrome.storage.local.remove(key),
    });
  }

  // ===== Inside the saver window ======================================================

  function overlay(text) {
    let el = document.querySelector(".tbc-saver");
    if (!el) {
      el = document.createElement("div");
      el.className = "tbc-saver";
      document.body.append(el);
    }
    if (el.textContent !== text) el.textContent = text;
  }

  // Twitch's "Your streak has been saved" message, ignoring chat and our own label.
  // e.g. "Your 2-stream streak with sheikahwolfy is saved!" (Twitch splits it into
  // several pieces, so check whole short elements, not single bits of text).
  // The "Save your Streak" row disappearing from the sidebar also counts, but only when it
  // can be trusted: the sidebar is open in full with its channels in it (in a narrow window
  // Twitch folds the sidebar away, row and all, and that once passed for "saved" a second
  // after the window was made small), a few minutes of video have played, and the row has
  // stayed away several checks in a row.
  // Returns Twitch's message when it shows one, "" when only the row went away,
  // or null while not saved yet.
  let rowSeen = false;
  let rowGone = 0; // checks in a row with the sidebar open and no row
  const sidebarOpen = () => !!document.querySelector(".side-nav--expanded .side-nav-card");
  function savedShown(watched) {
    // (Seen 2026-12-07: a pop-up at the bottom of the page, "snackbar-list__container", reading
    // "Success" + "Your 2-stream streak with jdekae is saved!", up for under 20 seconds, after
    // about three and a half minutes of video. The row went away the same second.)
    let said = null;
    for (const el of document.body.querySelectorAll("div, p, span")) {
      const t = el.textContent;
      if (t.length > 200 || !SAVED_RE.test(t) || el.closest(CHAT)) continue;
      if (said === null || t.length < said.length) said = t; // the innermost piece, without icon labels
    }
    if (said !== null) return said.replace(/\s+/g, " ").trim().replace(/^.*?(?=\bYour\b)/, "");
    if (!sidebarOpen()) {
      rowGone = 0;
      return null;
    }
    if (document.querySelector(ROW)) {
      rowSeen = true;
      rowGone = 0;
    } else if (rowSeen && watched >= ROW_GONE_AFTER_S && ++rowGone >= ROW_GONE_CHECKS) return "";
    return null;
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // A short log of each run (chrome.storage.local "streakSaverLog"), for looking into failures.
  // One line at a time: two lines written in the same moment used to read the same list,
  // and one of them was lost.
  let logChain = Promise.resolve();
  function log(line) {
    if (!alive()) return;
    const entry = `${new Date().toISOString().slice(11, 19)} ${line}`;
    logChain = logChain
      .then(async () => {
        if (!alive()) return;
        const d = await chrome.storage.local.get("streakSaverLog");
        await chrome.storage.local.set({ streakSaverLog: (d.streakSaverLog || []).concat(entry).slice(-60) });
      })
      .catch(() => {});
  }

  let shown = false;   // the window has been slid fully onto the screen (see top of file)
  let mutedOK = false; // muted playback allowed (only while the window is in view)

  async function keepPlaying(video) {
    // Click through "Start watching" / mature-content gates if Twitch shows one.
    document.querySelector('[data-a-target*="mature-accept"], [data-a-target*="start-watching"], [data-a-target="player-overlay-mature-accept"]')?.click();
    if (!video || !video.paused) return "";
    try {
      await video.play();
      return "";
    } catch (e) {
      // No sound allowed without a click (NotAllowedError). Hidden, a muted video gets paused
      // by Chrome anyway, so only fall back to muted once the window is in view. Any other
      // refusal (the player paused it again, say) is just tried again on the next round.
      if (!mutedOK || e?.name !== "NotAllowedError") return e?.name || "blocked";
      video.muted = true;
      try {
        await video.play();
        return "";
      } catch (e2) {
        return e2?.name || "blocked";
      }
    }
  }

  function showWindow(reason) {
    if (shown) return;
    shown = true;
    mutedOK = true;
    log(`sliding the window fully onto the screen: ${reason}`);
    send({ type: "showStreakSaver" }, (r) => {
      // A moment for the page to lay itself out again at its new size.
      setTimeout(() => log(`on screen${r?.wasMinimized ? " (it had been minimized)" : ""}: zoom ${r?.zoom ?? "?"}, page ${innerWidth}x${innerHeight}, sidebar ${sidebarOpen() ? "open" : "folded away"}, row ${document.querySelector(ROW) ? "there" : "not there"}`), 1500);
    });
  }

  async function runSaver() {
    const startedAt = Date.now();
    // The window opens in view these days (tucked into a corner), where a muted video plays too.
    if (job.inView) mutedOK = true;
    log(`started for ${job.name || job.channel || "?"} at ${location.pathname}, zoom ${job.zoom ?? "?"}, page ${innerWidth}x${innerHeight}`);
    overlay("Auto Streak Saver: watching to save your streak…");
    let volumeSet = false;
    let volumeWas = null;     // Twitch's remembered volume before this window set 1%
    let savedText = null;
    let watched = 0;          // seconds of video that actually played
    let lastTime = -1;
    let lastMove = Date.now();
    let lastErr = "";
    let lastNote = 0;
    let why = "";
    while (true) {
      if (!alive()) return;
      const video = document.querySelector("video");
      const controls = document.querySelector(".player-controls__left-control-group");
      // 1% first, so the very first play() asks for sound rather than starting muted.
      if (!volumeSet && controls && typeof setOnePercent === "function") {
        // Twitch remembers the volume for every tab (its own localStorage "volume"), so after a
        // save your next stream opened at 1%. This window's player stays at 1%; the remembered
        // volume is put straight back to what it was.
        try {
          volumeWas = localStorage.getItem("volume");
        } catch {}
        await setOnePercent(controls); // from content.js
        volumeSet = true;
        await wait(400);
      }
      // (Every round, in case Twitch writes its 1% down late.)
      try {
        if (volumeWas !== null && localStorage.getItem("volume") !== volumeWas) localStorage.setItem("volume", volumeWas);
      } catch {}
      if (video && !mutedOK && video.muted) video.muted = false;
      const err = await keepPlaying(video);
      if (err && err !== lastErr) log(`play() refused: ${err}`);
      lastErr = err;
      if (video) {
        const t = video.currentTime;
        if (lastTime >= 0 && t > lastTime && t - lastTime < 30) {
          watched += t - lastTime;
          lastMove = Date.now();
        }
        lastTime = t;
      }
      if (!shown && Date.now() - lastMove > STUCK_MS) {
        showWindow(video ? `video stuck (paused=${video.paused}, muted=${video.muted}, ${lastErr || "no error"})` : "no video on the page");
        lastMove = Date.now();
      }
      if (Date.now() - lastNote > 30000) {
        lastNote = Date.now();
        log(video ? `played ${Math.round(watched)}s, paused=${video.paused}, muted=${video.muted}, volume=${video.volume.toFixed(2)}, shown=${shown}, sidebar=${sidebarOpen() ? "open" : "folded"}, row=${document.querySelector(ROW) ? "there" : "gone"}` : "no video yet");
      }
      overlay(`Auto Streak Saver: watched ${Math.floor(watched / 60)}:${String(Math.floor(watched % 60)).padStart(2, "0")}, waiting for Twitch…`);
      savedText = savedShown(watched);
      if (savedText !== null) {
        log(`saved after ${Math.round(watched)}s played: ${savedText || "(row went away)"}`);
        break;
      }
      if (watched >= WATCH_LIMIT_S || Date.now() - startedAt >= GIVE_UP_MS) {
        why = !video ? "The video never loaded."
          : watched < 60 ? `The video barely played (${Math.round(watched)} seconds); Chrome kept pausing it.`
          : `It played ${Math.round(watched / 60)} minutes and Twitch still didn't count it.`;
        log(`gave up: ${why}`);
        break;
      }
      await wait(2000);
    }
    const saved = savedText !== null;
    // Which channel this window was opened for (background.js says; older ones didn't, so
    // fall back to the one noted as running).
    const mine = await new Promise((r) => getState((s) => r({
      channel: job.channel ?? s.running?.channel,
      name: job.channel != null ? job.name || "" : s.running?.name ?? s.running?.channel ?? "",
    })));
    if (saved) {
      // Tell your Twitch tab straight away; the window keeps playing a little longer.
      if (alive()) chrome.storage.local.set({ streakSaverSaved: { channel: mine.channel, name: mine.name, text: savedText, at: Date.now() } });
      // Keep watching a little longer, as asked, then close. Timed by the clock: a hidden
      // window's timers can run as slowly as once a minute, and counting ticks took far longer.
      const until = Date.now() + EXTRA_MS;
      while (Date.now() < until) {
        overlay(`Streak saved. Closing in ${Math.ceil((until - Date.now()) / 1000)}s…`);
        await keepPlaying(document.querySelector("video"));
        await wait(1000);
      }
    } else {
      // No "saved" in time: tell your Twitch tab, and why.
      overlay("Twitch be twitching. Tom did his best, but you can take it up with Bezos.");
      if (alive()) chrome.storage.local.set({ streakSaverFailed: { channel: mine.channel, name: mine.name, why, at: Date.now() } });
      await wait(3000);
    }
    getState((s) => {
      // Even if Twitch never confirmed it, don't auto-retry this channel for a while
      // (clicking "Save your Streak" still works any time).
      if (mine.channel) s.done = { ...(s.done || {}), [mine.channel]: Date.now() };
      // Another save may have started since (a different channel): leave its note alone.
      if (!s.running || s.running.channel === mine.channel) s.running = null;
      setState(s);
      setTimeout(() => send({ type: "streakSaverDone" }), 300);
    });
  }

  // ===== Start ========================================================================

  send({ type: "amStreakSaver" }, (yes) => {
    isSaver = !!yes;
    if (yes && typeof yes === "object") job = yes;
    ready = true;
    getState(() => {
      if (isSaver) {
        setTimeout(runSaver, 3000); // give the player a moment to load
        return;
      }
      renderPill();
      renderRows();
      maybeAutoSave();
      // A pop-up nobody has dismissed yet (e.g. this tab was reloaded).
      chrome.storage.local.get(["streakSaverFailed", "streakSaverSaved"], (d) => {
        for (const key of ["streakSaverFailed", "streakSaverSaved"]) {
          if (d[key] && Date.now() - d[key].at < 60 * 60 * 1000) showResult(key, d[key]);
        }
      });
    });
  });

  // Twitch builds the sidebar after the page loads and redraws it now and then.
  tbcWatch(() => {
    if (!alive() || isSaver) return;
    renderPill();
    renderRows();
    maybeAutoSave();
  }, 500);
});
