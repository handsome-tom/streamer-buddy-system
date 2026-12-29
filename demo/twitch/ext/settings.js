// Feature switches. The side panel's Settings page (its gear; the hub asks
// hub-panel.js) lists the bigger features, each with an on/off switch; a
// feature that's switched off doesn't start at all, from the next time Twitch loads.
//
// This loads before the other scripts. Each of them starts through
// whenOn(key, label, start), which also puts it on the list, and the list is
// saved for that page, so it only shows the features this copy has.
//
// Saved in chrome.storage.local:
//   "featuresOff"  [key]              features switched off (everything else is on)
//   "featureList"  [{ key, label }]   the features this copy has, for the pop-up
//   "featuresShy"  [key]              features that start switched off, once they've been put in featuresOff
//   "tbcInstalled" ms                 when this install first ran on Twitch (see the end)

const tbcFeatures = []; // [{ key, label }], in the order the scripts load
let tbcOff = null;      // keys switched off, once loaded
const tbcWaiting = [];
const tbcShy = [];      // keys that start switched off (whenOn's last argument)
let tbcShyKnown = [];   // the ones that have been put in featuresOff once, so now it's up to you
// A feature that starts switched off, seen here for the first time: off, until you turn it on.
// (Also asked by whenOn, for a script that loads after the saved settings came back.)
function tbcShyOff() {
  const shy = tbcShy.filter((k) => !tbcShyKnown.includes(k));
  if (!shy.length) return;
  tbcShyKnown = [...tbcShyKnown, ...shy];
  tbcOff = [...new Set([...tbcOff, ...shy])];
  if ((window.top === window || !!window.TWITCH_ME)) chrome.storage.local.set({ featuresOff: tbcOff, featuresShy: tbcShyKnown });
}
// Features that used to start switched off and now start on. A copy that had put one in
// featuresOff by itself switches it on, once; after that the switch is yours again.
const TBC_NOW_ON = ["ownplayer"]; // real ads (the owner, 2026-12-27)
function tbcShyOn() {
  const now = TBC_NOW_ON.filter((k) => tbcShyKnown.includes(k));
  if (!now.length) return;
  tbcShyKnown = tbcShyKnown.filter((k) => !now.includes(k));
  tbcOff = tbcOff.filter((k) => !now.includes(k));
  if ((window.top === window || !!window.TWITCH_ME)) chrome.storage.local.set({ featuresOff: tbcOff, featuresShy: tbcShyKnown });
}

// The tester copy (build-tester.py sets TBC_TESTER to true) keeps every feature off until the
// tester has agreed to the tester agreement (agree.html saves "testerAgreed" { v, name, at }).
// Until then, Twitch shows a small bar that opens it. Agreeing turns everything on, no reload.
const TBC_TESTER = false;
const TBC_AGREEMENT = "1"; // also in agree.js; a new number asks everyone again
const tbcAgreed = (a) => !TBC_TESTER || (!!a && a.v === TBC_AGREEMENT);

chrome.storage.local.get(["featuresOff", "featureList", "featuresShy", "testerAgreed"], (d) => {
  tbcOff = d.featuresOff || [];
  tbcShyKnown = d.featuresShy || [];
  tbcShyOn();
  tbcShyOff();
  if (tbcAgreed(d.testerAgreed)) tbcWaiting.splice(0).forEach((go) => go());
  else tbcAwaitAgreement();
  // Every script has registered by now (they all run before this answer comes back).
  if ((window.top === window || !!window.TWITCH_ME) && JSON.stringify(d.featureList) !== JSON.stringify(tbcFeatures)) {
    chrome.storage.local.set({ featureList: tbcFeatures });
  }
});

let tbcStarting = ""; // label of the feature starting right now, to name its page watchers

// Mod View's channel list (modlayout.js) is your Following page in a hidden frame, cropped to
// its sidebar. The sidebar extras (pinned channels, Streak Saver, ...) run there too, so the
// list looks like your normal sidebar; everything else keeps to the top page. The frame is
// named "tbc-navframe" and opened with ?tbcnav=1 (manifest's entry for it).
const tbcNavFrame = (window.top !== window && !window.TWITCH_ME) && (window.name === "tbc-navframe" || /[?&]tbcnav=1\b/.test(location.search));

// A chat inside the StreamSpace dashboard (dashboard.js): Twitch's pop-out chat in a frame,
// opened with ?tbcdash=1. The chat line buttons (flag.js, chatnotes.js) run there as they do
// in a chat on Twitch's own page; nothing else of the top page's does.
const tbcDashChat = !!window.TWITCH_DASH || ((window.top !== window && !window.TWITCH_ME) && /^\/popout\/[^/]+\/chat\/?$/.test(location.pathname) && /[?&]tbcdash=1\b/.test(location.search));

// Which page Twitch is really on. With the dashboard up the address changes the moment you pick
// a stream, and Twitch's own page underneath goes there up to 20 seconds later (dashboard.js,
// addressFollows, which leaves { shown, real } on the page). Until then the chat, the numbers and
// the buttons in that page are still the last channel's, so whatever says which channel they
// belong to asks here, never the address itself.
function tbcPath() {
  try {
    const u = JSON.parse(document.documentElement.dataset.tbcUnder || "null");
    if (u && u.shown === location.pathname && typeof u.real === "string") return u.real; // (another address since: Twitch moved by itself)
  } catch {}
  return location.pathname;
}
// The address is ahead of Twitch's page. Asked by what would type or mark something there: the
// page is sent on its way now, and it's for you to try again.
function tbcAhead() {
  if (tbcPath() === location.pathname) return false;
  document.dispatchEvent(new Event("tbc-under-now"));
  return true;
}
const TBC_AHEAD_SAY = "Twitch is still changing to this stream. Try again in a few seconds.";

function whenOn(key, label, start, startsOff = false) {
  if (startsOff && !tbcShy.includes(key)) {
    tbcShy.push(key);
    if (tbcOff) tbcShyOff();
  }
  if (!tbcFeatures.some((f) => f.key === key)) tbcFeatures.push({ key, label });
  const go = () => {
    if (tbcOff.includes(key)) return;
    // Every feature starts in the same go, so one that fails must not stop the
    // ones after it (that used to leave later features missing until a reload).
    tbcStarting = label;
    try {
      start();
    } catch (e) {
      console.error(`[StreamSpace] ${label} failed to start:`, e);
    } finally {
      tbcStarting = "";
    }
  };
  tbcOff && tbcReady ? go() : tbcWaiting.push(go);
}

let tbcReady = true; // false while the tester agreement is waiting (the tester copy)

function tbcAwaitAgreement() {
  tbcReady = false;
  let bar = null;
  if ((window.top === window || !!window.TWITCH_ME) && location.hostname === "www.twitch.tv") {
    bar = document.createElement("div");
    bar.className = "tbc-agreebar";
    bar.setAttribute("role", "status");
    bar.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;display:flex;gap:14px;align-items:center;" +
      "padding:10px 10px 10px 18px;border-radius:999px;background:#1f1f2b;color:#eef6ff;font:14px/1.3 system-ui,-apple-system,'Segoe UI',sans-serif;" +
      "box-shadow:0 12px 40px rgba(0,0,0,.55),0 0 0 1px rgba(156,124,244,.35)";
    const text = document.createElement("span");
    text.textContent = "StreamSpace is off until you agree to the tester agreement.";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Read and agree";
    btn.style.cssText = "border:0;border-radius:999px;padding:8px 16px;background:#9c7cf4;color:#eef6ff;font:600 14px/1 system-ui,-apple-system,'Segoe UI',sans-serif;cursor:pointer";
    btn.addEventListener("click", () => tbcAlive() && chrome.runtime.sendMessage({ type: "openAgreement" }));
    bar.append(text, btn);
    (document.body || document.documentElement).append(bar);
  }
  chrome.storage.onChanged.addListener(function on(changes, area) {
    if (area !== "local" || !changes.testerAgreed || !tbcAgreed(changes.testerAgreed.newValue)) return;
    chrome.storage.onChanged.removeListener(on);
    bar?.remove();
    tbcReady = true;
    tbcWaiting.splice(0).forEach((go) => go());
  });
}

// ===== One page watcher for every script =====================================
// Twitch changes the page constantly: every chat line, every hover. Instead of
// each script watching the whole page itself (and running on every change), they
// all register here with tbcWatch(fn, every): there's one MutationObserver, and
// each fn runs at most once per `every` ms, after the page has been busy, with
// the changes gathered since its last run (or null when there were too many to
// keep). `every` of 0 runs fn inside the observer itself, before the browser
// draws (myname.js needs that so lines don't shift when they get boxed).
//
// After the extension is reloaded, the copy still running in already-open tabs
// loses chrome.* ("Extension context invalidated"); the watcher then stops.
const tbcWatchers = []; // { fn, every, due, records, full }
let tbcObserver = null;
const TBC_KEEP_RECORDS = 400;

// A filled-in pixel icon from a drawing in text: # is filled in, o is filled in faintly. Every
// separate piece is shaded by itself like the dashboard's hammer: a light half at the top left,
// a dark half at the bottom right, and a darker edge along the dark half; or it's one flat color,
// for small spots, where the shading only muddles it. It takes the text color.
function tbcPx(art, flat) {
  const rows = art.trim().split("\n").map((r) => r.trim());
  const w = rows[0].length, h = rows.length;
  const at = (x, y) => rows[y]?.[x];
  const seen = new Set(), tones = { "#": ["", "", ""], o: ["", "", ""] };
  rows.forEach((row, y0) => [...row].forEach((c, x0) => {
    if (!tones[c] || seen.has(`${x0},${y0}`)) return;
    const piece = [[x0, y0]];
    seen.add(`${x0},${y0}`);
    for (const [x, y] of piece) { // (it grows as it goes)
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (at(a, b) !== c || seen.has(`${a},${b}`)) continue;
        seen.add(`${a},${b}`);
        piece.push([a, b]);
      }
    }
    const mid = (i) => (Math.min(...piece.map((p) => p[i])) + Math.max(...piece.map((p) => p[i]))) / 2;
    const split = mid(0) + mid(1);
    for (const [x, y] of piece) tones[c][x + y <= split ? 0 : at(x + 1, y) === c && at(x, y + 1) === c ? 1 : 2] += `M${x} ${y}h1v1h-1z`;
  }));
  const draw = ([a, b, c]) => `<path d="${a + b + c}"/>` + (flat ? "" : `<path fill="#000" fill-opacity=".3" d="${b}"/><path fill="#000" fill-opacity=".48" d="${c}"/>`);
  const faint = tones.o.join("") ? `<g opacity=".45">${draw(tones.o)}</g>` : "";
  return `<svg class="tbc-px tbc-px--${w}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">${draw(tones["#"])}${faint}</svg>`;
}
// A small icon in thin lines, on a 24 grid. The line is as thick on the screen at every size.
function tbcThin(inner, size) {
  return `<svg class="tbc-thin tbc-thin--${size}" viewBox="0 0 24 24" width="${size}" height="${size}" style="fill:var(--thin-fill,none);stroke:currentColor;stroke-width:${(1.3 * 24 / size).toFixed(2)};stroke-linecap:round;stroke-linejoin:round" aria-hidden="true">${inner}</svg>`;
}
// The rounded font (Quicksand, SIL Open Font License, fonts/quicksand-OFL.txt), for the small
// things we draw on Twitch's own page: loaded once, under our own name so it can't clash.
function tbcRoundFont() {
  if (document.getElementById("tbc-roundfont-page")) return;
  try {
    const f = document.createElement("style");
    f.id = "tbc-roundfont-page";
    f.textContent = `@font-face { font-family: "TBC Quicksand"; font-weight: 300 700; font-display: swap; src: url("${chrome.runtime.getURL("fonts/quicksand.woff2")}") format("woff2"); }`;
    document.head.append(f);
  } catch {} // the extension was reloaded under this page
}
// The clippers' rewind and fast-forward arrows: two for 5 seconds, three for 10 (the owner, 2026-12-28).
function tbcArrows(by) {
  const at = Math.abs(by) === 10 ? [2.5, 9.5, 16.5] : [6, 13];
  const d = at.map((x) => (by > 0 ? `M${x} 6.5l5.5 5.5-5.5 5.5` : `M${x + 5.5} 6.5l-5.5 5.5 5.5 5.5`)).join("");
  return tbcThin(`<path d="${d}"/>`, 13);
}

function tbcAlive() {
  try {
    return !!chrome.runtime?.id;
  } catch {
    return false;
  }
}

// Each run is guarded: a watcher that throws is reported in the console (at most
// once a minute) and keeps being called, and it never stops the other watchers.
// One that takes long is reported too, so lag can be traced to a feature.
// Changes made only by our own scripts (tbc- elements and tbc- classes) don't
// wake anyone, so the features can't keep re-running each other in a loop.
// In a tab you're not looking at, watchers run at most every 2 s.
const TBC_SLOW_MS = 50;
const TBC_HIDDEN_EVERY = 2000;

function tbcRun(w, got) {
  const t0 = performance.now();
  try {
    w.fn(got);
  } catch (e) {
    if (Date.now() - w.errAt > 60000) {
      w.errAt = Date.now();
      console.error(`[StreamSpace] ${w.label} hit an error (it keeps running):`, e);
    }
  }
  const took = performance.now() - t0;
  if (took > TBC_SLOW_MS && Date.now() - w.slowAt > 30000) {
    w.slowAt = Date.now();
    // (debug, not warn: Chrome lists every warning of an extension on its Errors page, each
    // different number as a new line, so these filled it with things that weren't errors.
    // They still show in the console with "Verbose" switched on.)
    console.debug(`[StreamSpace] ${w.label} took ${Math.round(took)} ms`);
  }
}

const tbcOwnClass = (c) => c.startsWith("tbc-");
function tbcOwnNode(n) {
  return n.nodeType !== Node.ELEMENT_NODE ? n.nodeType === Node.TEXT_NODE : [...n.classList].some(tbcOwnClass);
}
// True when a change was made by us: a tbc- class switched, or tbc- things added
// to or removed from one of our own elements.
function tbcOwnChange(r) {
  if (r.type === "attributes") {
    const was = new Set((r.oldValue || "").split(/\s+/).filter(Boolean));
    const now = new Set((r.target.getAttribute?.("class") || "").split(/\s+/).filter(Boolean));
    for (const c of was) if (!now.has(c) && !tbcOwnClass(c)) return false;
    for (const c of now) if (!was.has(c) && !tbcOwnClass(c)) return false;
    return true;
  }
  if (r.target.nodeType !== Node.ELEMENT_NODE || ![...r.target.classList].some(tbcOwnClass)) {
    // Inside a Twitch element: ours only if everything that came and went is an element of ours.
    for (const n of r.addedNodes) if (n.nodeType !== Node.ELEMENT_NODE || !tbcOwnNode(n)) return false;
    for (const n of r.removedNodes) if (n.nodeType !== Node.ELEMENT_NODE || !tbcOwnNode(n)) return false;
    return true;
  }
  for (const n of r.addedNodes) if (!tbcOwnNode(n)) return false;
  for (const n of r.removedNodes) if (!tbcOwnNode(n)) return false;
  return true;
}

// A chat the dashboard keeps loaded out of sight (the last few you left, and its spare one):
// its watchers run as in a tab you're not looking at.
function tbcResting() {
  try {
    return tbcDashChat && !!window.frameElement?.closest(".tbc-dash__panel--resting");
  } catch {
    return false;
  }
}

function tbcSchedule(w) {
  if (w.due) return;
  w.due = setTimeout(() => {
    w.due = 0;
    const got = w.full || !w.wants ? null : w.records;
    w.records = [];
    w.full = false;
    if (tbcAlive()) tbcRun(w, got);
  }, document.hidden || tbcResting() ? Math.max(w.every, TBC_HIDDEN_EVERY) : w.every);
}

// Some of what's saved, picked by name: cb({ name: value }). Reading everything (get(null)) is
// well over half a megabyte with the emote and rewards lists, and several scripts did it as each
// page, stream and chat started. Chrome 130 on can list the names alone; before that it's read whole.
function tbcStored(pick, cb) {
  const all = () => chrome.storage.local.get(null, (d) => cb(Object.fromEntries(Object.entries(d || {}).filter(([k]) => pick(k)))));
  if (typeof chrome.storage.local.getKeys !== "function") return all();
  try {
    chrome.storage.local.getKeys((keys) => {
      if (chrome.runtime.lastError || !Array.isArray(keys)) return all();
      chrome.storage.local.get(keys.filter(pick), (d) => cb(d || {}));
    });
  } catch {
    all();
  }
}

function tbcWatch(fn, every = 250) {
  const w = { fn, every, due: 0, records: [], full: false, wants: fn.length > 0, errAt: 0, slowAt: 0,
    label: tbcStarting || `page watcher ${tbcWatchers.length + 1}` };
  tbcWatchers.push(w);
  if (tbcObserver) return;
  tbcObserver = new MutationObserver((all) => {
    if (!tbcAlive()) return tbcObserver.disconnect();
    const records = all.filter((r) => !tbcOwnChange(r));
    if (!records.length) return;
    for (const w of tbcWatchers) {
      if (!w.every) {
        tbcRun(w, records);
        continue;
      }
      // (Only for a watcher that reads them: most just look at the page again. Kept for all
      // of them, every change was copied twenty times over and held on to what had left the page.)
      if (w.wants && !w.full) {
        if (w.records.length + records.length > TBC_KEEP_RECORDS) {
          w.full = true;
          w.records = [];
        } else {
          for (const r of records) w.records.push(r);
        }
      }
      tbcSchedule(w);
    }
  });
  tbcObserver.observe(document.documentElement, {
    childList: true, subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true,
  });
}

// ===== Keeping what you've saved across reinstalls (backup.js) ===============
// www.twitch.tv's own localStorage holds a copy of your saved things, so they
// outlive the extension: a fresh install (no "tbcInstalled" mark yet) takes the
// copy back the first time Twitch loads. After that, every change is copied over
// again a moment later. Only in the page itself, not the player or embed frames.
if ((window.top === window || !!window.TWITCH_ME) && location.hostname === "www.twitch.tv") {
  let tbcMirrorDue = 0;
  const tbcMirror = () => {
    clearTimeout(tbcMirrorDue);
    tbcMirrorDue = setTimeout(async () => {
      if (!tbcAlive()) return;
      try {
        localStorage.setItem(TBC_BACKUP_KEY, JSON.stringify(await tbcBackupCollect()));
      } catch {} // the site's storage is full or blocked; the pop-up's Back up still works
    }, 5000);
  };
  chrome.storage.local.get("tbcInstalled", async (d) => {
    if (!d.tbcInstalled) {
      try {
        const copy = JSON.parse(localStorage.getItem(TBC_BACKUP_KEY) || "null");
        if (copy) await tbcBackupApply(copy);
      } catch {}
      if (tbcAlive()) chrome.storage.local.set({ tbcInstalled: Date.now() });
    }
    tbcMirror();
    chrome.storage.onChanged.addListener((changes) => {
      if (Object.keys(changes).some((k) => !tbcBackupSkips(k))) tbcMirror();
    });
  });
}

// ===== Chat lines, Twitch's own or 7TV's ======================================================
// 7TV (a chat add-on many mods use) hides Twitch's chat and draws its own: each line is a
// .seventv-message, the name is shown as text only (no login on it), and the words sit in
// .seventv-chat-message-body with emotes as pictures named like the emote, as on Twitch.
// Chat notes and Secret Chat read lines through these, so they work in both.
// ===== About how much a stream has made (dashboard.js, mvnumbers.js) ====================
// An estimate from the counts the streamer's dock shares, before taxes and fees (the owner,
// 2026-12-24). `type` is what Twitch says the channel is: "affiliate", "partner", or "" for
// neither, who can't earn. It doesn't settle the split: both start at half, and either can be on
// 60 or 70 percent through Twitch's Plus Program, which Twitch doesn't tell anyone else. So the
// number is the half, and the words on it give the 70.
// The counts don't say which subs were Prime (a flat rate, about $2.25 in the US) or a higher
// tier, or where a subscriber lives, so each one is taken as a US Tier 1. Ads aren't in it.
const TBC_SUB_USD = 5.99; // a Tier 1 sub on the web in the US
const TBC_BIT_USD = 0.01; // what the streamer gets for a bit, whatever the split
// null: nothing to show. Otherwise [the number, the words on it, the badge after it].
function tbcStreamCash(t, type) {
  if (!t || !["affiliate", "partner"].includes(type)) return null;
  const subs = Math.max(0, Number(t.subs) || 0), bits = Math.max(0, Number(t.bits) || 0);
  const at = (share) => subs * TBC_SUB_USD * share + bits * TBC_BIT_USD;
  const usd = (n) => "$" + (n > 0 && n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString("en-US"));
  const badge = type === "partner" ? "Partner" : "Affiliate";
  return ["~" + usd(at(0.5)), `A rough estimate for a Twitch ${badge} on the usual 50/50 split: ${subs.toLocaleString("en-US")} ${subs === 1 ? "sub" : "subs"} at about $3 each, plus ${bits.toLocaleString("en-US")} bits at 1 cent each. On a 70/30 split it would be ${usd(at(0.7))}. Counts every sub as a US Tier 1; ads and tips aren't in it.`, badge];
}

// The badge after the money (the owner, 2026-12-24): a purple one with a check, like Twitch's own
// partner badge, or a box with an A for an affiliate. The word is there for screen readers.
function tbcCashBadge(badge) {
  const el = document.createElement("span");
  el.className = `tbc-cashbadge tbc-cashbadge--${badge.toLowerCase()}`;
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", badge);
  if (badge === "Partner") el.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><g fill="#9146ff"><rect x="2.4" y="2.4" width="11.2" height="11.2" rx="2"/><rect x="2.4" y="2.4" width="11.2" height="11.2" rx="2" transform="rotate(45 8 8)"/></g><path d="M4.9 8.2 7.1 10.4 11.2 6" fill="none" stroke="#eef6ff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  else el.textContent = "A";
  return el;
}

const TBC_CHAT_LINE = ".chat-line__message, .seventv-message";

// Who wrote a live chat line (their login), or null for a line with no one (a sub notice...).
function tbcLineChatter(line) {
  const tw = line.querySelector('[data-a-target="chat-message-username"]')?.dataset.aUser || line.dataset?.aUser;
  if (tw) return tw.toLowerCase();
  const shown = line.querySelector(".seventv-chat-user-username")?.textContent.replace(/\s+/g, " ").trim();
  if (!shown) return null;
  // A name in another script shows as "名前 (login)"; any other name is the login itself.
  const login = (shown.match(/\(([A-Za-z0-9_]{1,25})\)$/)?.[1] || shown.replace(/^@/, "")).toLowerCase();
  return /^[a-z0-9_]{1,25}$/.test(login) ? login : null;
}

// The name as chat shows it.
function tbcLineName(line) {
  const tw = line.querySelector('[data-a-target="chat-message-username"]');
  if (tw) return tw.textContent.trim();
  return line.querySelector(".seventv-chat-user-username")?.textContent.replace(/\s*\([A-Za-z0-9_]+\)\s*$/, "").trim() || "";
}

// The parts of a live chat line that hold its words.
function tbcLineBodies(line) {
  return [...line.querySelectorAll('[data-a-target="chat-line-message-body"], .seventv-chat-message-body')];
}

// The newest line in a chat with a name and words: { chatter, chatterName, text } (emotes as
// their names), or null. What's posted in Secret Chat keeps its place by it. Lines with nothing
// to read (deleted, a cheer, one a chat add-on redrew) are passed over.
function tbcNewestLine(doc) {
  for (const line of [...(doc?.querySelectorAll(TBC_CHAT_LINE) || [])].reverse()) {
    const chatter = tbcLineChatter(line);
    if (!chatter || line.closest('.chat-input, [class*="chat-input-tray"]')) continue;
    let text = "";
    const walk = (node) => {
      if (node.nodeType === 3) text += node.textContent;
      else if (node.tagName === "IMG") text += node.alt || "";
      else if (!["tbc-notes", "tbc-cnotes", "tbc-mtstack"].some((c) => node.classList?.contains(c))) node.childNodes.forEach(walk);
    };
    tbcLineBodies(line).forEach(walk);
    text = text.replace(/\s+/g, " ").trim();
    if (text) return { chatter, chatterName: tbcLineName(line), text };
  }
  return null;
}

// ===== Twitch's own boxes around a chat line ==================================================
// A first-time chatter, an announcement, a sub or a watch streak with words: Twitch draws a box
// with the chat line inside it, often as a bit of running text (.chat-line--inline), not a block.
// Anything of ours put in there stretches Twitch's box and breaks into pieces. So our things go
// on the row that holds the box, above or below it, and a highlight goes round the whole box.
// A raid, or a sub without words, is a row with no chat line in it at all.

// The row of Twitch's list a line is in, or null (7TV's chat, or a line on its own).
function tbcLineRow(line) {
  const list = line.matches(".seventv-message") ? null : tbcLineDock.list(line);
  if (!list) return null;
  let row = line;
  while (row.parentElement !== list) row = row.parentElement;
  return row === line ? null : row;
}

// Twitch's box around a line, or null for an ordinary line.
function tbcLineBox(line) {
  let el = tbcLineRow(line);
  while (el && el !== line) {
    // Without ours: theirs can have one of our classes added, but it's never the first.
    const kids = [...el.children].filter((k) => !/^tbc-/.test(k.getAttribute("class") || ""));
    if (kids.length !== 1) return el;
    el = kids[0];
  }
  return null;
}

// Where our notes and marks for a line go: in the line, or on the row if Twitch boxed it.
const tbcLineHost = (line) => (tbcLineBox(line) ? tbcLineRow(line) : line);

// The rows right after a line with nobody's chat in them (a raid, a sub without words, the
// "New" line): something said now goes below these, not between them and the line.
function tbcRowsAfter(line) {
  const rows = [];
  for (let r = tbcLineRow(line)?.nextElementSibling; r; r = r.nextElementSibling) {
    const l = r.matches(TBC_CHAT_LINE) ? r : r.querySelector(TBC_CHAT_LINE);
    if (l && tbcLineChatter(l)) break;
    if (r.childElementCount && !r.matches('[class^="tbc-"]')) rows.push(r);
  }
  return rows;
}

// ===== The buttons beside the chat line you're pointing at =====================================
// flag.js's flag and highlight and chatnotes.js's note: three squares stacked on chat's left
// edge, half over the video and half in the gap Twitch leaves left of the words (the owner,
// 2026-12-20, drew the spot). Chat cuts off whatever leaves it, so the stack sits on the page
// itself, centered on its line and riding along with it. It's at least as tall as the line,
// so going straight left from anywhere on the line gets there. Where chat starts at the
// window's edge (popout chat), it sits just inside instead, as wide as the gap.
// In the dashboard's chats it's all inside: the pointed-at line slides over (splitframes.js), so
// the stack fits between chat's edge and the gray box Twitch draws round that line, touching the
// box and never over it (the owner, 2026-12-26, drew it).
const tbcLineDock = {
  OUT: tbcDashChat ? 0 : 10, // how far it leans out of chat
  TALL: 56, // three 18px squares, 1px apart
  line: null,
  host: null,
  list: (line) => line.closest('.chat-scrollable-area__message-container, [data-test-selector="chat-scrollable-area__message-container"]'),
  box(line) {
    return this.list(line)?.closest(".scrollable-area, .simplebar-scroll-content")?.getBoundingClientRect();
  },
  edge(line) {
    if (tbcDashChat && this.list(line)) return this.list(line).getBoundingClientRect().left; // (the line itself has moved over)
    const left = line.getBoundingClientRect().left;
    return Math.min(left, this.list(line)?.getBoundingClientRect().left ?? left);
  },
  add(line, button) {
    if (!this.host) this.start();
    if (this.line !== line) {
      this.hide();
      this.line = line;
      if (tbcDashChat) this.over(line);
    }
    if (button.parentElement !== this.host) this.host.append(button);
    if (!this.host.isConnected) document.body.append(this.host);
    this.ride();
  },
  // The line a button is for right now.
  lineOf(button) {
    return this.host && button.parentElement === this.host ? this.line : null;
  },
  hide() {
    this.line?.classList.remove("tbc-linehold", "tbc-lineover");
    this.row?.classList.remove("tbc-rowover");
    this.row = null;
    this.line = null;
    this.host?.replaceChildren();
    this.host?.remove();
  },
  // Moves the line over to make room; back in place when the buttons go (hide).
  over(line) {
    const box = tbcLineBox(line);
    if (!box) return line.classList.add("tbc-lineover");
    this.row = tbcLineRow(line);
    this.row.style.setProperty("--tbc-over", `${Math.max(0, 16 - (box.getBoundingClientRect().left - this.row.getBoundingClientRect().left))}px`);
    this.row.classList.add("tbc-rowover");
  },
  // Goes where its line goes, and only while the line is in view.
  ride() {
    if (!this.line) return;
    if (!this.line.isConnected) return this.hide();
    const r = this.line.getBoundingClientRect();
    const box = this.box(this.line);
    if (box && (r.top < box.top - 8 || r.top + 24 > box.bottom)) return this.hide();
    const edge = this.edge(this.line);
    const out = edge >= this.OUT;
    const tall = Math.max(r.height, this.TALL);
    let top = r.top + (r.height - tall) / 2;
    if (box) top = Math.max(box.top, Math.min(top, box.bottom - tall));
    this.host.classList.toggle("tbc-linedock--in", !out);
    this.host.style.left = `${out ? edge - this.OUT : edge}px`;
    this.host.style.top = `${top}px`;
    this.host.style.height = `${tall}px`;
  },
  start() {
    this.host = document.createElement("div");
    this.host.className = tbcDashChat ? "tbc-linedock tbc-linedock--dash" : "tbc-linedock";
    document.addEventListener("mouseover", (e) => {
      if (!this.line) return;
      const on = this.host.contains(e.target);
      this.line.classList.toggle("tbc-linehold", on);
      // Anywhere on the line's row counts, so a watch streak or sub box's heading keeps them up.
      if (!on && !(tbcLineRow(this.line) || this.line).contains(e.target)) this.hide();
    });
    document.documentElement.addEventListener("mouseleave", () => this.hide());
    document.addEventListener("scroll", () => this.ride(), { capture: true, passive: true });
    window.addEventListener("resize", () => this.ride());
    tbcWatch(() => this.ride(), 100); // new chat moving the lines along
  },
};
