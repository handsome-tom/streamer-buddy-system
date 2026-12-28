// The pretend Twitch chat's stand-ins, so StreamSpace's real chat scripts (ext/, copied from
// the extension by dev/sync-extension.sh) run here as they do on twitch.tv, for mod1:
//
//   - chrome.storage and chrome.runtime, as the extension has them. The "hub" port does what
//     the extension's background page does: it talks to the relay as mod1 and passes flags,
//     notes and what comes back both ways. The relay is the demo's pretend one (demo/hub.js,
//     in the page around this one), so a flag here glows in the streamer's dock.
//   - twitch.tv's address and "login" cookie: this is the streamer's channel, and you're the
//     mod (BlazeMod420, the name the demo shows for mod1).
//   - The internet: Twitch's website API and the relay's public lookups answer from the
//     pretend Twitch; nothing here leaves the page.
//
// Loaded first, before the extension's scripts.
(() => {
  const EXT = new URL("ext/", location.href).href;
  const ORIGIN = location.origin;
  const sandbox = () => window.parent !== window && window.parent.SANDBOX;
  // (?channel=: another channel's chat, in the dashboard's demo.)
  const other = (new URLSearchParams(location.search).get("channel") || "").toLowerCase();
  window.TWITCH_ME = { login: "mod1", shown: "BlazeMod420", channel: /^\w{2,25}$/.test(other) ? other : "streamer" };
  // In the dashboard's demo this chat is one of the dashboard's (settings.js, tbcDashChat).
  window.TWITCH_DASH = window.parent !== window && !!window.parent.tbcDashTest;
  // What the demo shows instead of its test logins (play.html's NAMES).
  window.TWITCH_SHOWN = { streamer: "RomansEmpireTV", mod1: "BlazeMod420", mod2: "DrCoolMod67" };
  const loginOf = (name) => {
    const n = String(name || "").toLowerCase();
    return Object.keys(window.TWITCH_SHOWN).find((l) => window.TWITCH_SHOWN[l].toLowerCase() === n) || n;
  };

  // ----- twitch.tv -----------------------------------------------------------------------------
  Object.defineProperty(document, "cookie", {
    configurable: true,
    get: () => `login=${window.TWITCH_ME.shown.toLowerCase()}; name=${window.TWITCH_ME.shown}`,
    set: () => {},
  });
  // This page's own files keep loading from here (a <base> is fixed when it's added)...
  const base = document.createElement("base");
  base.href = location.href;
  document.head.prepend(base);
  // ...while the address reads like twitch.tv/<channel>, which is how the scripts know whose chat it is.
  history.replaceState(history.state, "", `/${window.TWITCH_ME.channel}`);

  // ----- chrome.storage ---------------------------------------------------------------------------
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const stores = {
    local: new Map(Object.entries({ hubToken: `dev:${window.TWITCH_ME.login}`, featuresOff: [], myChatColor: "#3fc98e" })),
    sync: new Map(),
  };
  const changeListeners = [];
  const later = (fn) => setTimeout(fn, 0);
  const area = (name) => ({
    get(keys, cb) {
      const m = stores[name];
      let out = {};
      if (keys == null) out = Object.fromEntries([...m].map(([k, v]) => [k, clone(v)]));
      else if (typeof keys === "string") m.has(keys) && (out[keys] = clone(m.get(keys)));
      else if (Array.isArray(keys)) for (const k of keys) m.has(k) && (out[k] = clone(m.get(k)));
      else for (const [k, d] of Object.entries(keys)) out[k] = m.has(k) ? clone(m.get(k)) : d;
      if (cb) later(() => cb(out));
      return Promise.resolve(out);
    },
    set(items, cb) {
      const changes = {};
      for (const [k, v] of Object.entries(items || {})) {
        changes[k] = { oldValue: clone(stores[name].get(k)), newValue: clone(v) };
        stores[name].set(k, clone(v));
      }
      // Active mods (chatmods.js): the demo page hands this to the mod's side panel, the way
      // the extension's side panel does on twitch.tv.
      if (name === "local" && items?.chatMods && parent !== window) parent.postMessage({ t: "demo-chatmods", chatMods: clone(items.chatMods) }, location.origin);
      later(() => {
        changeListeners.forEach((f) => f(changes, name));
        cb?.();
      });
      return Promise.resolve();
    },
    remove(keys, cb) {
      const changes = {};
      for (const k of [].concat(keys)) {
        if (!stores[name].has(k)) continue;
        changes[k] = { oldValue: clone(stores[name].get(k)) };
        stores[name].delete(k);
      }
      later(() => {
        if (Object.keys(changes).length) changeListeners.forEach((f) => f(changes, name));
        cb?.();
      });
      return Promise.resolve();
    },
  });

  // ----- The background page's relay bridge (the "hub" port) -------------------------------------
  const ports = new Set(); // each: (message) => void
  let socket = null;
  let ready = false;
  let people = null;
  let questions = [];
  const waiting = [];
  const toPorts = (m) => ports.forEach((tell) => tell(m));
  if (window.SHOT_QUERY != null) window.SHOT_TELL = toPorts; // shots.html only: sample messages for the tester page pictures
  const tellPeople = () => {
    toPorts({ t: "people", me: people?.me || null, mutual: people?.mutual || [], online: people?.online || [], features: people?.features || [] });
    if (questions.length) toPorts({ t: "questions", list: questions });
  };
  async function relay() {
    if (socket) return;
    let box = sandbox();
    while (!box) {
      await new Promise((r) => setTimeout(r, 100));
      box = sandbox();
    }
    const ws = new box.Socket("wss://sandbox.invalid/ws");
    socket = ws;
    ws.onopen = () => ws.send(JSON.stringify({ t: "auth", token: `dev:${window.TWITCH_ME.login}` }));
    ws.onmessage = (e) => {
      if (e.data === "pong") return;
      const m = JSON.parse(e.data);
      if (m.t === "state") {
        const mutual = (m.connections || []).filter((c) => c.mutual);
        people = { me: m.me, mutual: mutual.map((c) => c.login), online: mutual.filter((c) => c.online).map((c) => c.login), features: Array.isArray(m.features) ? m.features : [] };
        questions = Array.isArray(m.questions) ? m.questions : [];
        tellPeople();
        if (!ready) {
          ready = true;
          for (const w of waiting.splice(0)) ws.send(JSON.stringify(w));
          toPorts({ t: "hubUp" });
        }
      }
      if (m.t === "q" && m.q?.id) questions = [...questions.filter((q) => q.id !== m.q.id), m.q];
      if (["flash", "unflash", "flashed", "error", "note", "notes", "unnote", "q", "pnote", "pnotes", "unpnote", "feed", "feedList", "unfeed"].includes(m.t)) toPorts(m);
    };
    ws.onclose = () => {
      socket = null;
      ready = false;
      setTimeout(relay, 2000);
    };
  }
  function fromPage(m) {
    if (m.t === "unflag") return ready && socket.send(JSON.stringify({ t: "unflash", id: m.id }));
    let out = null;
    if (m.t === "note") out = { t: "note", channel: m.channel, chatter: m.chatter, chatterName: m.chatterName, text: m.text, body: m.body, color: m.color, at: m.at, ...(m.secret ? { secret: true } : {}), ...(m.re ? { re: m.re, reAt: m.reAt, reFrom: m.reFrom, reBody: m.reBody } : {}) };
    else if (m.t === "unnote") out = { t: "unnote", id: m.id, channel: m.channel, at: m.at };
    else if (m.t === "notes") out = { t: "notes", channel: m.channel, from: m.from, to: m.to, ...(m.log ? { log: true } : {}) };
    else if (m.t === "pnote") out = { t: "pnote", channel: m.channel, chatter: m.chatter, text: m.text };
    else if (m.t === "unpnote") out = { t: "unpnote", channel: m.channel, chatter: m.chatter, from: m.from };
    else if (m.t === "pnotes") out = { t: "pnotes", channel: m.channel };
    else if (m.t === "ask") out = { t: "ask", to: m.to, text: m.text, options: ["t", "y", "n", "m"], channel: m.channel, anchor: m.anchor };
    else if (m.t === "flash" && (m.kind === "info" || m.kind === "love")) out = { t: "flash", kind: m.kind, to: m.to, text: m.text, channel: m.channel, anchor: m.anchor };
    else if (m.t === "answer") out = { t: "answer", id: m.id, code: m.code };
    else if (m.t === "seen") out = { t: "seen", id: m.id };
    else if (m.t === "feedGet") out = { t: "feedGet", channel: m.channel };
    else if (m.t === "react") out = { t: "react", channel: m.channel, at: m.at, id: m.id, code: m.code };
    else if (m.t === "flag") out = { t: "flash", kind: "chat", channel: m.channel, chatter: m.chatter, chatterName: m.chatterName, chatterColor: m.chatterColor, emotes: m.emotes, text: m.text, color: m.color, ...(m.soft ? { soft: true } : {}) };
    if (!out) return;
    if (ready) socket.send(JSON.stringify(out));
    else {
      waiting.push(out);
      relay();
    }
  }
  function port(name) {
    const onMessage = [];
    const onDisconnect = [];
    const p = {
      name,
      postMessage: (m) => name === "hub" && later(() => fromPage(clone(m))),
      onMessage: { addListener: (f) => onMessage.push(f), removeListener: () => {} },
      onDisconnect: { addListener: (f) => onDisconnect.push(f), removeListener: () => {} },
      disconnect: () => {},
    };
    if (name === "hub") {
      const tell = (m) => later(() => onMessage.forEach((f) => f(clone(m))));
      ports.add(tell);
      if (people) later(() => tell({ t: "people", me: people.me, mutual: people.mutual, online: people.online || [], features: people.features || [] }));
      if (questions.length) later(() => tell({ t: "questions", list: questions }));
      relay();
    }
    return p;
  }

  // ----- chrome -----------------------------------------------------------------------------------
  // Messages to this tab (chrome.tabs.sendMessage in the real extension): the playground's
  // page posts them here, and the listener's answer goes back to it.
  const tabListeners = [];
  addEventListener("message", (e) => {
    if (e.source !== parent || e.origin !== location.origin || e.data?.t !== "demo-ext") return;
    const reply = (r) => parent.postMessage({ t: "demo-ext-reply", r: clone(r) }, location.origin);
    tabListeners.forEach((f) => f(clone(e.data.msg), {}, reply));
  });
  const chrome = {
    runtime: {
      id: "streamspace-playground",
      lastError: undefined,
      getURL: (p) => EXT + String(p).replace(/^\//, ""),
      sendMessage: (msg, cb) => {
        if (cb) later(() => cb(undefined));
        return Promise.resolve(undefined);
      },
      onMessage: { addListener: (f) => tabListeners.push(f), removeListener: () => {} },
      connect: ({ name } = {}) => port(name),
    },
    storage: {
      local: area("local"),
      sync: area("sync"),
      onChanged: { addListener: (f) => changeListeners.push(f), removeListener: () => {} },
    },
  };
  Object.defineProperty(window, "chrome", { configurable: true, get: () => chrome });

  // ----- The internet: answered by the pretend Twitch ------------------------------------------------
  const realFetch = window.fetch.bind(window);
  const json = (body) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  async function pretendUser(name) {
    const login = loginOf(name);
    const box = sandbox();
    let u = null;
    try {
      u = box ? (await (await box.fetch(`${ORIGIN}/mock/helix/users?id=u-${encodeURIComponent(login)}`)).json()).data?.[0] : null;
    } catch {}
    return {
      login: String(name || "").toLowerCase(),
      displayName: window.TWITCH_SHOWN[login] || u?.display_name || name,
      chatColor: window.TWITCH_COLORS?.[login] || ({ [window.TWITCH_ME.login]: "#3fc98e", mod2: "#ff69b4" }[login] || "#a970ff"),
      profileImageURL: u?.profile_image_url || (window.SHOT_QUERY != null && window.TWITCH_SHOWN[login] ? `${ORIGIN}/demo/pics/${login}.webp` : null), // shots.html has no pretend Twitch behind it
    };
  }
  window.fetch = async (input, init) => {
    const url = String(input?.url || input);
    if (url.startsWith("https://gql.twitch.tv/")) {
      let vars = {};
      try {
        vars = JSON.parse(init?.body || "{}").variables || {};
      } catch {}
      return json({ data: { user: await pretendUser(vars.l || vars.login) } });
    }
    if (/workers\.dev\/api\//.test(url)) {
      const u = new URL(url);
      if (u.pathname.endsWith("/chatcolor")) return json({ color: (await pretendUser(u.searchParams.get("login"))).chatColor });
      if (u.pathname.endsWith("/video")) return json({ data: window.TWITCH_VOD || null }); // the tests pretend one
      if (u.pathname.endsWith("/channels")) { // names and pictures (lookup.js, tbcPerson)
        const list = await Promise.all((u.searchParams.get("logins") || "").split(",").filter(Boolean).map(pretendUser));
        return json({ data: list.map((p) => ({ login: p.login, displayName: p.displayName, avatar: p.profileImageURL })) });
      }
      return json([]);
    }
    if (url.startsWith(ORIGIN) || url.startsWith(EXT) || url.startsWith("/") || url.startsWith("data:")) return realFetch(input, init);
    return json({}); // nothing leaves the page
  };
})();
