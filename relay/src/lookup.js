// Public lookups for StreamSpace (the Chrome extension), through Twitch's official API
// (Helix) with this app's own app token, instead of Twitch's private website API.
// Only public facts about channels, never anyone's sign-in:
//
//   GET /api/channels?logins=a,b,c   pictures, names, live or not, viewers, game, when the
//                                    stream started, and (offline) when they were last live
//   GET /api/chatcolor?login=a       someone's chat name color
//   GET /api/video?id=123            when a VOD's broadcast started, and whose it is
//   GET /api/clip?id=Slug            a clip's title, picture, channel, who clipped it, views
//                                    and length (clip previews in the streamer's chat dock)
//   GET /api/link?url=https://...    a web page's title, site, short description and picture
//                                    (link previews in the chat dock; see "Link previews")
//   GET /api/linkimg?u=...&s=...     that picture, passed through this relay
//
// The app token needs a client secret, set once with `npx wrangler@3 secret put
// LOOKUP_CLIENT_SECRET`. If Streamer Buddy's own Twitch app is a Public client (no secret),
// make a second, Confidential app on dev.twitch.tv and also set LOOKUP_CLIENT_ID to its ID.
// Without a secret every lookup answers 503 and StreamSpace just goes without.
//
// Answers are kept in memory for a short while (workers.dev has no shared cache), so many
// people with the same pinned channel cost Twitch one call, not hundreds.

const LOGIN = /^[a-z0-9_]{1,25}$/;
const MAX_LOGINS = 100;
// twitch.tv pages (where the extension's features run), the extension's own pages, the
// streamer's chat dock (streamspace.tv, and github.io where it still runs too; its link
// previews), and this Mac for testing. Not a lock (anything can claim an origin), just keeps
// casual use off.
const ORIGINS = /^(https:\/\/([a-z0-9-]+\.)?twitch\.tv|https:\/\/([a-z0-9-]+\.)?streamspace\.tv|https:\/\/handsome-tom\.github\.io|chrome-extension:\/\/[a-p]{32}|http:\/\/localhost(:\d+)?)$/;
const TTL = { channel: 60e3, lastLive: 30 * 60e3, color: 10 * 60e3, video: 60 * 60e3, clip: 10 * 60e3, link: 60 * 60e3, noLink: 10 * 60e3 };
const CLIP = /^[A-Za-z0-9_-]{1,100}$/;
const MAX_KEPT = 5000;

const kept = new Map(); // key -> { v, until }
let app = null; // { token, until }

function get(key) {
  const k = kept.get(key);
  if (k && k.until > Date.now()) return k;
  kept.delete(key);
  return null;
}

function keep(key, v, ms) {
  if (kept.size >= MAX_KEPT) kept.delete(kept.keys().next().value); // oldest first
  kept.set(key, { v, until: Date.now() + ms });
}

const clientId = (env) => env.LOOKUP_CLIENT_ID || env.TWITCH_CLIENT_ID;

async function appToken(env, fresh) {
  if (!fresh && app && app.until > Date.now()) return app.token;
  if (!env.LOOKUP_CLIENT_SECRET) throw new Unavailable();
  const r = await fetch(`${env.TWITCH_AUTH_URL || "https://id.twitch.tv"}/oauth2/token`, {
    method: "POST",
    body: new URLSearchParams({ client_id: clientId(env), client_secret: env.LOOKUP_CLIENT_SECRET, grant_type: "client_credentials" }),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Unavailable();
  app = { token: j.access_token, until: Date.now() + Math.min((j.expires_in || 3600) * 1000, 30 * 864e5) - 60e3 };
  return app.token;
}

class Unavailable extends Error {}

// One Helix call. pairs: [["login", "a"], ["login", "b"]]. A 401 means the token ran out:
// get a new one and try once more.
async function helix(env, path, pairs) {
  const q = new URLSearchParams(pairs);
  for (let i = 0; i < 2; i++) {
    const r = await fetch(`${env.TWITCH_API_URL || "https://api.twitch.tv/helix"}/${path}?${q}`, {
      headers: { "Client-Id": clientId(env), Authorization: `Bearer ${await appToken(env, i > 0)}` },
    });
    if (r.status === 401 && i === 0) continue;
    if (r.status === 400 || r.status === 404) return [];
    if (!r.ok) throw new Error(`Twitch answered ${r.status}`);
    return (await r.json()).data || [];
  }
  throw new Unavailable();
}

// Helix gives 300x300 pictures; the 70x70 size of the same picture is a tenth the size.
const small = (url) => (url || "").replace(/-300x300\.(png|jpe?g|gif|webp)$/i, "-70x70.$1");

async function users(env, logins) {
  const need = logins.filter((l) => !get(`u:${l}`));
  for (let i = 0; i < need.length; i += MAX_LOGINS) {
    const found = await helix(env, "users", need.slice(i, i + MAX_LOGINS).map((l) => ["login", l]));
    for (const u of found) keep(`u:${u.login}`, { id: u.id, login: u.login, displayName: u.display_name, avatar: small(u.profile_image_url) }, TTL.channel);
    for (const l of need) if (!get(`u:${l}`)) keep(`u:${l}`, null, TTL.channel); // no such channel (renamed, banned)
  }
  return logins.map((l) => get(`u:${l}`)?.v).filter(Boolean);
}

async function lastLive(env, id) {
  const k = get(`l:${id}`);
  if (k) return k.v;
  const [v] = await helix(env, "videos", [["user_id", id], ["type", "archive"], ["first", "1"]]);
  const at = Date.parse(v?.created_at || "") || 0; // 0: they keep no past broadcasts
  keep(`l:${id}`, at, TTL.lastLive);
  return at;
}

async function channels(env, logins) {
  const us = await users(env, logins);
  const key = `s:${us.map((u) => u.id).sort().join(",")}`;
  let live = get(key)?.v;
  if (!live) {
    live = {};
    if (us.length) for (const s of await helix(env, "streams", [...us.map((u) => ["user_id", u.id]), ["first", "100"]])) live[s.user_id] = { viewers: s.viewer_count || 0, game: s.game_name || "", startedAt: Date.parse(s.started_at) || 0 };
    keep(key, live, TTL.channel);
  }
  return Promise.all(
    us.map(async (u) => {
      const s = live[u.id];
      return { login: u.login, displayName: u.displayName, avatar: u.avatar, live: !!s, viewers: s?.viewers || 0, game: s?.game || "", startedAt: s?.startedAt || 0, lastLive: s ? s.startedAt : await lastLive(env, u.id).catch(() => 0) };
    }),
  );
}

async function chatColor(env, login) {
  const [u] = await users(env, [login]);
  if (!u) return { color: "" };
  const k = get(`c:${u.id}`);
  if (k) return k.v;
  const [c] = await helix(env, "chat/color", [["user_id", u.id]]);
  const v = { color: c?.color || "" };
  keep(`c:${u.id}`, v, TTL.color);
  return v;
}

async function video(env, id) {
  const k = get(`v:${id}`);
  if (k) return k.v;
  const [v] = await helix(env, "videos", [["id", id]]);
  const out = v ? { start: Date.parse(v.created_at) || 0, channel: (v.user_login || "").toLowerCase() } : null;
  keep(`v:${id}`, out, TTL.video);
  return out;
}

// A clip, for its preview card in chat. Its picture is on Twitch's own picture servers, which
// the viewer's browser already talks to on Twitch, so it's loaded from there.
async function clip(env, id, self) {
  const k = get(`k:${id}`);
  if (k) return k.v;
  const [c] = await helix(env, "clips", [["id", id]]);
  const out = c ? { id: c.id, title: c.title || "", channel: c.broadcaster_name || "", clipper: c.creator_name || "", views: c.view_count || 0, seconds: Math.round(c.duration || 0), createdAt: Date.parse(c.created_at) || 0, picture: await picture(env, self, c.thumbnail_url) } : null;
  keep(`k:${id}`, out, TTL.clip);
  return out;
}

// ===== Link previews ===============================================================
// When someone posts a link in chat, the streamer's custom chat (ownchat.js, in OBS) shows the
// page's picture, title and site under the line. The page is fetched here, not by the
// streamer's browser: whoever posts a link could otherwise see the streamer's address (a
// "grabber" link). For the same reason the picture comes through this relay too (/api/linkimg), with a
// signature so the relay only passes on pictures it found itself, not anything it's asked to.
// Nothing is logged; the answer (public facts about a public page) is kept in memory for an
// hour so a busy chat costs the site one visit. YouTube links ask YouTube's own oEmbed.

const UA = "Mozilla/5.0 (compatible; StreamSpaceLinkPreview/1.0; +https://streamspace.tv)";
const PAGE_BYTES = 400e3; // the <head> is near the top; never read more than this of a page
const IMAGE_BYTES = 4e6;
const IMAGE_TYPES = /^image\/(jpeg|png|gif|webp|avif)$/;
const FETCH_MS = 5000;
// Twitch's own picture servers: loaded straight from there (the viewer is on Twitch anyway).
const TWITCH_PICTURE = /^https:\/\/([a-z0-9-]+\.)*(jtvnw\.net|twitch\.tv|twitchcdn\.net)\//i;
const YOUTUBE = /^(www\.|m\.|music\.)?(youtube\.com|youtu\.be)$/i;

// Only ordinary public web addresses: http(s), a real host name (not an IP address or this
// machine), no user name or password in it.
function webAddress(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || raw.length > 2000) return null;
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || /^[\d.]+$/.test(h) || h.includes(":") || h.startsWith("[") || /(^|\.)(localhost|local|internal|home|lan)$/.test(h)) return null;
  if (u.port && u.port !== "80" && u.port !== "443") return null;
  u.hash = "";
  return u;
}

async function signing(env) {
  const secret = env.LINK_IMAGE_KEY || env.LOOKUP_CLIENT_SECRET;
  if (!secret) return null;
  return crypto.subtle.importKey("raw", new TextEncoder().encode("linkimg:" + secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}

async function signature(env, u) {
  const key = await signing(env);
  if (!key) return "";
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(u)));
  return btoa(String.fromCharCode(...mac.slice(0, 18))).replace(/\+/g, "-").replace(/\//g, "_");
}

// A picture's address as the viewer's browser should load it: Twitch's own straight from
// Twitch, anything else through this relay. "" if there's none (or no key to sign with).
async function picture(env, self, raw) {
  if (!raw) return "";
  const u = webAddress(raw);
  if (!u) return "";
  const href = u.href;
  if (TWITCH_PICTURE.test(href)) return href.replace(/%\{width\}x%\{height\}|\{width\}x\{height\}/, "480x272");
  const s = await signature(env, href);
  return s ? `${self}/api/linkimg?u=${encodeURIComponent(href)}&s=${s}` : "";
}

function timed() {
  return AbortSignal.timeout ? AbortSignal.timeout(FETCH_MS) : undefined;
}

// Reads at most max bytes of a response, then stops. Returns null if it was bigger and
// whole is true (pictures), or just the start of it if not (pages).
async function upTo(res, max, whole) {
  const reader = res.body?.getReader();
  if (!reader) return new Uint8Array();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.length;
    if (size > max) {
      reader.cancel().catch(() => {});
      if (whole) return null;
      break;
    }
  }
  const out = new Uint8Array(Math.min(size, max));
  let at = 0;
  for (const p of parts) {
    const take = Math.min(p.length, out.length - at);
    out.set(p.subarray(0, take), at);
    at += take;
    if (at >= out.length) break;
  }
  return out;
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };
function unescapeHtml(t) {
  return t.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : "";
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}
const tidy = (t, max) => {
  const s = unescapeHtml(t || "").replace(/\s+/g, " ").trim();
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
};

// The page's <meta> tags (og:, twitter:, description) and <title>, from the top of the HTML.
function pageFacts(html) {
  const end = html.search(/<\/head\s*>/i);
  const head = end > 0 ? html.slice(0, end) : html;
  const meta = {};
  for (const [tag] of head.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = {};
    for (const m of tag.matchAll(/([a-zA-Z:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
    const key = (attrs.property || attrs.name || "").toLowerCase();
    if (key && attrs.content != null && !(key in meta)) meta[key] = attrs.content;
  }
  const title = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "";
  return {
    title: meta["og:title"] || meta["twitter:title"] || title,
    description: meta["og:description"] || meta["twitter:description"] || meta.description || "",
    site: meta["og:site_name"] || "",
    image: meta["og:image:secure_url"] || meta["og:image"] || meta["og:image:url"] || meta["twitter:image"] || meta["twitter:image:src"] || "",
  };
}

const siteName = (u) => u.hostname.replace(/^www\./i, "");
function fileName(u) {
  const last = u.pathname.split("/").pop() || "";
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

async function youtube(env, self, u) {
  const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(u.href)}`, { headers: { "user-agent": UA }, signal: timed() });
  if (!r.ok) return null;
  const j = await r.json().catch(() => null);
  if (!j?.title) return null;
  return { url: u.href, site: "YouTube", title: tidy(j.title, 200), description: tidy(j.author_name, 120), picture: await picture(env, self, j.thumbnail_url) };
}

async function link(env, self, raw) {
  const u = webAddress(raw);
  if (!u) return null;
  const k = get(`p:${u.href}`);
  if (k) return k.v;
  let out = null;
  try {
    if (YOUTUBE.test(u.hostname)) out = await youtube(env, self, u);
    else {
      const r = await fetch(u.href, { headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,image/*;q=0.8" }, redirect: "follow", signal: timed() });
      const type = (r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      const at = webAddress(r.url || u.href) || u;
      if (!r.ok) {
        r.body?.cancel().catch(() => {});
      } else if (IMAGE_TYPES.test(type)) {
        // A link straight to a picture: the picture is the preview.
        r.body?.cancel().catch(() => {});
        out = { url: u.href, site: siteName(at), title: tidy(fileName(at), 120), description: "", picture: await picture(env, self, at.href) };
      } else if (type === "text/html" || type === "application/xhtml+xml") {
        const html = new TextDecoder().decode(await upTo(r, PAGE_BYTES, false));
        const f = pageFacts(html);
        let pic = "";
        try {
          pic = f.image ? await picture(env, self, new URL(unescapeHtml(f.image), at.href).href) : "";
        } catch {}
        const title = tidy(f.title, 200);
        if (title || pic) out = { url: u.href, site: tidy(f.site, 60) || siteName(at), title, description: tidy(f.description, 300), picture: pic };
      } else {
        r.body?.cancel().catch(() => {});
      }
    }
  } catch {
    out = null; // didn't answer in time, or not a web page we can read
  }
  keep(`p:${u.href}`, out, out ? TTL.link : TTL.noLink);
  return out;
}

// /api/linkimg: a picture /api/link found, passed through so the site never sees the viewer.
// Only pictures (no SVG), only up to 4 MB, and only addresses this relay signed.
async function linkImage(env, p) {
  const raw = p.get("u") || "";
  const u = webAddress(raw);
  const s = await signature(env, raw);
  if (!u || !s || s !== (p.get("s") || "")) return new Response("Not a picture this relay found", { status: 403 });
  let r;
  try {
    r = await fetch(u.href, { headers: { "user-agent": UA, accept: "image/avif,image/webp,image/*;q=0.8" }, redirect: "follow", signal: timed() });
  } catch {
    return new Response("The picture didn't load", { status: 502 });
  }
  const type = (r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!r.ok || !IMAGE_TYPES.test(type) || Number(r.headers.get("content-length") || 0) > IMAGE_BYTES) {
    r.body?.cancel().catch(() => {});
    return new Response("Not a picture", { status: 415 });
  }
  const bytes = await upTo(r, IMAGE_BYTES, true);
  if (!bytes) return new Response("Picture too big", { status: 413 });
  return new Response(bytes, { headers: { "content-type": type, "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'", "cross-origin-resource-policy": "cross-origin" } });
}

function answer(origin, status, body) {
  const headers = { "content-type": "application/json", "cache-control": "no-store", vary: "Origin" };
  if (origin && ORIGINS.test(origin)) headers["access-control-allow-origin"] = origin;
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
}

export async function lookup(req, env, url) {
  const origin = req.headers.get("Origin") || "";
  if (origin && !ORIGINS.test(origin)) return answer("", 403, { error: "Not from Twitch or StreamSpace" });
  if (req.method === "OPTIONS") return answer(origin, 204, null);
  if (req.method !== "GET") return answer(origin, 405, { error: "GET only" });
  if (url.pathname === "/api/linkimg") return linkImage(env, url.searchParams); // a picture, for an <img>: no Origin to check
  try {
    const p = url.searchParams;
    if (url.pathname === "/api/channels") {
      const logins = [...new Set((p.get("logins") || "").toLowerCase().split(",").filter((l) => LOGIN.test(l)))].slice(0, MAX_LOGINS);
      return answer(origin, 200, { data: logins.length ? await channels(env, logins) : [] });
    }
    if (url.pathname === "/api/chatcolor") {
      const login = (p.get("login") || "").toLowerCase();
      if (!LOGIN.test(login)) return answer(origin, 400, { error: "Which login?" });
      return answer(origin, 200, await chatColor(env, login));
    }
    if (url.pathname === "/api/video") {
      const id = p.get("id") || "";
      if (!/^\d{1,15}$/.test(id)) return answer(origin, 400, { error: "Which video?" });
      return answer(origin, 200, { data: await video(env, id) });
    }
    if (url.pathname === "/api/clip") {
      const id = p.get("id") || "";
      if (!CLIP.test(id)) return answer(origin, 400, { error: "Which clip?" });
      return answer(origin, 200, { data: await clip(env, id, url.origin) });
    }
    if (url.pathname === "/api/link") {
      return answer(origin, 200, { data: await link(env, url.origin, p.get("url") || "") });
    }
    return answer(origin, 404, { error: "No such lookup" });
  } catch (e) {
    return answer(origin, e instanceof Unavailable ? 503 : 502, { error: e instanceof Unavailable ? "Lookups aren't set up on the relay" : "Twitch didn't answer" });
  }
}
