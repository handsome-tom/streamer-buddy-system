// Link previews in chat. When someone posts a Twitch clip, a small card under their line
// shows the clip's picture, title, channel, views and length, like Twitch's own clip cards.
// Any other link gets the page's picture, title and site (a "featured image" preview).
//
// Everything is asked through the Streamer Buddy System relay (lookup.js), never fetched by
// this browser: whoever posts a link could otherwise see the address of every StreamSpace
// viewer in that chat. Clips come from Twitch's official API; pages are read by the relay,
// and their pictures pass through it too. Clip pictures load from Twitch as usual.
//
// Link pictures (not clips) stay blurred until you point at them, since anyone can post any
// link. Other twitch.tv links (channels, videos) get no card: Twitch only gives the relay
// its generic "Twitch" page for those. One card per line, for the first link that has one.
// If a mod deletes the line (the link is gone), its card goes too.
//
// Nothing is saved; answers are kept in memory on this page only.
whenOn("linkcards", "Previews for clips and links in chat", () => {
  if ((window.top !== window && !window.TWITCH_ME)) return; // Twitch's own embeds

  const LINE = ".chat-line__message";
  const CLIP = /^https?:\/\/(?:(?:www\.|m\.)?twitch\.tv\/(?:[a-z0-9_]{2,25}\/)?clip\/|clips\.twitch\.tv\/(?:embed\?clip=)?)([A-Za-z0-9_-]{3,100})(?:[/?#&]|$)/i;
  const TWITCH = /^https?:\/\/([a-z0-9-]+\.)*twitch\.tv(\/|$)/i;
  const asked = new Map(); // "clip:Slug" or "link:url" -> Promise<facts | null>

  function ask(kind, key) {
    const k = kind + ":" + key;
    if (!asked.has(k)) {
      const p = tbcLookup(kind, kind === "clip" ? { id: key } : { url: key }).then((j) => j.data || null, () => null);
      asked.set(k, p);
      if (asked.size > 500) asked.delete(asked.keys().next().value);
    }
    return asked.get(k);
  }

  // The links in a line's message (not the name, badges or reply header).
  function links(line) {
    const body = line.querySelector('[data-a-target="chat-line-message-body"]') || line;
    return [...body.querySelectorAll("a[href]")].filter((a) => /^https?:/i.test(a.href) && !a.closest(".tbc-linkcard"));
  }

  // Which link to preview: the first clip if there is one, else the first link that isn't
  // another Twitch page.
  function pick(line) {
    const all = links(line);
    for (const a of all) {
      const m = a.href.match(CLIP);
      if (m) return { a, kind: "clip", key: m[1] };
    }
    const a = all.find((x) => !TWITCH.test(x.href));
    return a ? { a, kind: "link", key: a.href } : null;
  }

  const twitchCard = (line) => line.querySelector('[class*="chat-card"], [class*="ChatCard"], [data-test-selector*="chat-card"]');

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  const views = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e4 ? Math.round(n / 1e3) + "K" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(n)) + (n === 1 ? " view" : " views");
  const length = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  function card(href, f, kind) {
    const c = el("a", "tbc-linkcard" + (kind === "clip" ? " tbc-linkcard--clip" : ""));
    c.href = href;
    c.target = "_blank";
    c.rel = "noopener noreferrer";
    c.dataset.tbcFor = href;
    if (f.picture) {
      const pic = el("span", "tbc-linkcard__pic");
      const img = el("img");
      img.alt = "";
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      img.src = f.picture;
      img.addEventListener("error", () => pic.remove());
      pic.append(img);
      // A link's picture (anyone can post any link): blurred until pointed at.
      if (kind !== "clip") pic.classList.add("tbc-linkcard__pic--hidden");
      if (kind === "clip" && f.seconds) pic.append(el("span", "tbc-linkcard__len", length(f.seconds)));
      c.append(pic);
    }
    const text = el("span", "tbc-linkcard__text");
    text.append(el("span", "tbc-linkcard__title", f.title || (kind === "clip" ? "Clip" : f.site)));
    if (kind === "clip") {
      text.append(el("span", "tbc-linkcard__sub", [f.channel, views(f.views || 0)].filter(Boolean).join(" · ")));
      if (f.clipper) text.append(el("span", "tbc-linkcard__sub", `Clipped by ${f.clipper}`));
    } else {
      if (f.description) text.append(el("span", "tbc-linkcard__desc", f.description));
      text.append(el("span", "tbc-linkcard__sub", f.site));
    }
    c.append(text);
    return c;
  }

  // Chat's scrolling box, to stay at the bottom when a card makes a line taller.
  function scroller(n) {
    for (let p = n.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY;
      if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) return p;
    }
    return null;
  }

  async function look(line) {
    if (line.dataset.tbcLinkSeen) return;
    line.dataset.tbcLinkSeen = "1";
    const p = pick(line);
    if (!p || twitchCard(line)) return;
    const f = await ask(p.kind, p.key);
    if (!f || !line.isConnected || line.querySelector(".tbc-linkcard") || twitchCard(line) || !links(line).some((a) => a.href === p.a.href)) return;
    const box = scroller(line);
    const atBottom = box && box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    line.append(card(p.a.href, f, p.kind));
    if (atBottom) box.scrollTop = box.scrollHeight;
  }

  // A card whose link has gone (a mod deleted the message) or that Twitch now shows its own
  // card for goes away too.
  function tidy() {
    for (const c of document.querySelectorAll(".tbc-linkcard")) {
      const line = c.closest(LINE);
      if (!line || twitchCard(line) || !links(line).some((a) => a.href === c.dataset.tbcFor)) c.remove();
    }
  }

  tbcWatch((records) => {
    if (!records) {
      document.querySelectorAll(LINE).forEach(look);
    } else {
      for (const r of records) {
        for (const n of r.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.matches(LINE)) look(n);
          else n.querySelectorAll?.(LINE).forEach(look);
          const up = n.closest?.(LINE);
          if (up && !up.dataset.tbcLinkSeen) look(up);
        }
      }
    }
    tidy();
  }, 150);
  document.querySelectorAll(LINE).forEach(look);
});
