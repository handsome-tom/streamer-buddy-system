// A stand-in for the parts of Chrome's extension API the pop-out panel uses, for the site's
// demo of it: demo/panel.html (the panel) and demo/panel-hub.html (each StreamSpace page inside
// it). Everything is kept in the panel page's memory, shared with the frames inside it, so a
// change made in one shows in the others the way chrome.storage does. Nothing is saved and
// nothing leaves the page. (The extension's own test page has the same thing:
// dev/panel-chrome-stub.js there.)
(() => {
  const root = window.tbcPanelPage ? window : window.parent; // the panel page
  const T = (root.__panel ||= {
    sent: [],
    tab: { id: 1, windowId: 1, url: "https://www.twitch.tv/streamer" },
    marks: [{ id: "m1", t: 754, note: "great clutch" }],
    local: {
      starredRewards: { streamer: ["Hydrate!", "Posture check"] },
      quickPhrases: ["gg everyone, thanks for the stream", "!discord"],
      pinnedChannels: [],
      emoteChannels: {},
      featuresOff: [],
      hubToken: "pretend",
    },
    sync: { pinnedEmotes: [] },
    storageListeners: [],
    tabListeners: [],
    began: Date.now(),
  });
  const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const area = (name) => ({
    get(keys, cb) {
      const all = T[name];
      const list = keys == null ? Object.keys(all) : typeof keys === "string" ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
      const out = {};
      for (const k of list) if (k in all) out[k] = clone(all[k]);
      if (cb) return void setTimeout(() => cb(out), 0);
      return Promise.resolve(out);
    },
    set(items, cb) {
      const changes = {};
      for (const [k, v] of Object.entries(items)) {
        if (JSON.stringify(T[name][k]) === JSON.stringify(v)) continue;
        changes[k] = { oldValue: clone(T[name][k]), newValue: clone(v) };
        T[name][k] = clone(v);
      }
      if (Object.keys(changes).length) setTimeout(() => T.storageListeners.forEach((fn) => fn(changes, name)), 0);
      cb && setTimeout(cb, 0);
      return Promise.resolve();
    },
    remove(key, cb) {
      const changes = {};
      for (const k of [].concat(key)) if (k in T[name]) {
        changes[k] = { oldValue: clone(T[name][k]) };
        delete T[name][k];
      }
      if (Object.keys(changes).length) setTimeout(() => T.storageListeners.forEach((fn) => fn(changes, name)), 0);
      cb && setTimeout(cb, 0);
      return Promise.resolve();
    },
  });
  const pic = (login) => new URL(`pics/${login}.webp`, root.location.href).href;
  const MODS = [{ login: "streamer", name: "RomansEmpireTV", avatar: pic("streamer"), live: true, viewers: 68, game: "Hollow Knight" }];
  // What the Twitch page in front would answer (hub.js and vodmarks.js there).
  const twitchPage = (m) => {
    T.sent.push(clone(m));
    if (m.type === "tbcReward") return { ok: true, say: `"${m.title}" is open on Twitch. Press Redeem there.` };
    if (m.type === "tbcType") return { ok: true, say: "" };
    if (m.type === "tbcSay") return { ok: true, say: m.send === false ? "It's in the chat box. Press Enter to send." : `Sent: ${m.text}` };
    if (m.type === "tbcStream") return { ok: true, stream: { login: "streamer", live: true, title: "Building an empire, one snack break at a time", game: "Hollow Knight", viewers: "68", up: 2820 + Math.round((Date.now() - T.began) / 1000) } };
    if (m.type === "tbcLine") return { ok: true, line: { chatter: "milomunch", chatterName: "MiloMunch", text: "how is the mic so good today" } };
    if (m.type === "tbcPanelMark") {
      let made = "";
      const mark = T.marks.find((k) => k.id === m.id);
      if (m.do === "add") {
        made = "m" + (T.marks.length + 2) + Date.now();
        T.marks.push({ id: made, t: 900 + T.marks.length * 61, note: "" });
      } else if (m.do === "note" && mark) mark.note = String(m.note || "");
      else if (m.do === "nudge" && mark) mark.t += m.by;
      else if (m.do === "remove") T.marks = T.marks.filter((k) => k.id !== m.id);
      return { ready: true, vod: false, jump: true, marks: clone(T.marks), made, channel: "streamer", video: "" };
    }
    return undefined;
  };
  window.chrome = {
    runtime: {
      id: "streamspace-demo",
      lastError: null,
      getURL: (path) => new URL(`dash/ext/${path}`, root.location.href).href,
      sendMessage(msg, cb) {
        const a = msg?.type === "dashMods" ? { mods: clone(MODS) } : msg?.type === "dashFaces" ? { pics: Object.fromEntries((msg.logins || []).filter((l) => /^(streamer|mod1|mod2)$/.test(l)).map((l) => [l, pic(l)])) } : undefined;
        if (cb) setTimeout(() => cb(a), 30);
        return Promise.resolve(a);
      },
      onMessage: { addListener() {} },
      // The line to the relay (background.js): says who you are, and sends a note back once posted.
      connect() {
        const heard = [];
        const tell = (m) => setTimeout(() => heard.forEach((fn) => fn(m)), 60);
        tell({ t: "people", me: "mod1", features: ["secretNotes"], mutual: [], online: [], circle: [] });
        return {
          onMessage: { addListener: (fn) => heard.push(fn) },
          onDisconnect: { addListener() {} },
          postMessage(m) {
            T.sent.push(clone(m));
            if (m.t === "note") tell({ t: "note", n: { ...m, from: "mod1" } });
          },
        };
      },
    },
    storage: { local: area("local"), sync: area("sync"), onChanged: { addListener: (fn) => T.storageListeners.push(fn) } },
    tabs: {
      query: () => Promise.resolve([clone(T.tab)]),
      sendMessage: (id, msg) => new Promise((done) => setTimeout(() => done(twitchPage(msg)), 40)),
      reload() {},
      onActivated: { addListener: (fn) => T.tabListeners.push(() => fn({})) },
      onUpdated: { addListener: (fn) => T.tabListeners.push(() => fn(T.tab.id, { url: T.tab.url })), removeListener() {} },
      onRemoved: { addListener() {} },
    },
    windows: {
      getCurrent: () => Promise.resolve({ id: 1, type: "normal" }),
      getLastFocused: () => Promise.resolve({ id: 1, type: "normal" }),
      create: () => Promise.resolve({ id: 2, tabs: [{ id: 9 }] }),
      remove: () => Promise.resolve(),
      onFocusChanged: { addListener() {} },
    },
    sidePanel: { close: () => Promise.resolve() },
  };

  // The people, by name, as the rest of the demo shows them (play.html, dashboard.html): mod1
  // reads BlazeMod420 and so on, in this page and whatever is added to it later.
  const NAMES = { streamer: "RomansEmpireTV", mod1: "BlazeMod420", mod2: "DrCoolMod67" };
  const rename = (t) => {
    const out = t.replace(/\bmod([12])\b/g, (m) => NAMES[m]).replace("→ streamer", `→ ${NAMES.streamer}`).replace(/\bto streamer\b/g, `to ${NAMES.streamer}`);
    return out.trim() === "streamer" ? out.replace("streamer", NAMES.streamer) : out;
  };
  const SKIP = new Set(["INPUT", "TEXTAREA", "SCRIPT", "STYLE", "SELECT", "OPTION"]);
  function renameNode(n) {
    if (n.nodeType === 3) {
      if (!n.parentElement || SKIP.has(n.parentElement.tagName) || n.parentElement.isContentEditable) return;
      const v = rename(n.nodeValue);
      if (v !== n.nodeValue) n.nodeValue = v;
      return;
    }
    if (n.nodeType !== 1 || SKIP.has(n.tagName)) return;
    for (const a of ["title", "data-tip", "aria-label", "placeholder"]) {
      const v = n.getAttribute(a);
      if (v && rename(v) !== v) n.setAttribute(a, rename(v));
    }
    n.childNodes.forEach(renameNode);
  }
  window.tbcDemoNames = (doc) => {
    if (!doc?.body || doc.__named) return;
    doc.__named = true;
    renameNode(doc.body);
    new MutationObserver((ms) => ms.forEach((m) => (m.type === "childList" ? m.addedNodes.forEach(renameNode) : renameNode(m.target))))
      .observe(doc.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["title", "data-tip", "aria-label", "placeholder"] });
  };
})();
