// Public Twitch lookups (pictures, chat colors, who's live, when a VOD started) through
// the Streamer Buddy System relay, which asks Twitch's official API with its own app. Used instead
// of Twitch's private website API. No sign-in is sent: these are public facts.
//
//   tbcLookup("channels", { logins: "a,b" })  -> [{ login, displayName, avatar, live,
//                                                 viewers, game, startedAt, lastLive }]
//   tbcLookup("chatcolor", { login: "a" })     -> { color }
//   tbcLookup("video", { id: "123" })          -> { data: { start, channel } | null }
//
// Times are milliseconds (0 when unknown). Rejects if the relay can't be reached or
// isn't set up; every feature using it carries on without.
const TBC_LOOKUP_URL = "https://streamer-buddy-relay.handsome-tom.workers.dev/api/";

function tbcLookup(what, params) {
  return fetch(TBC_LOOKUP_URL + what + "?" + new URLSearchParams(params), { credentials: "omit" }).then((r) => {
    if (!r.ok) throw new Error(`Lookup answered ${r.status}`);
    return r.json();
  }).then((j) => (what === "channels" ? j.data || [] : j));
}

// Lookups that go to Twitch's official API with your own StreamSpace sign-in (background.js,
// "twitchAsk"), so nothing passes through the relay. Signed out, the relay is asked for the
// same thing instead (it only answers the ones it has).
//
//   tbcTwitch("vods", { login })    -> [{ id, title, at, len, views, thumb, game }]  newest first, 20 at most
//   tbcTwitch("video", { id })      -> { start, channel, name, len } or null
//   tbcTwitch("emotes", { login })  -> [{ name, id }]  follower emotes, then the subscribers'
function tbcTwitch(what, params) {
  return new Promise((done) => {
    try {
      chrome.runtime.sendMessage({ type: "twitchAsk", what, ...params }, (a) => done(chrome.runtime.lastError ? null : a));
    } catch {
      done(null);
    }
  }).then((a) => {
    if (a?.ok) return a.data;
    if (a && !a.signedOut) throw new Error("Twitch didn't answer");
    return tbcLookup(what, params).then((j) => j.data ?? null);
  });
}

// Someone's shown name, picture and chat color (public). {} when it can't be had.
// (Asked once per person per page: flags, chat notes and your own name's color each asked for
// you as every page and every chat of the dashboard started, five requests where two do. One
// that came back empty is asked again after half a minute.)
const tbcPersonAsked = new Map();
function tbcPerson(login) {
  const had = tbcPersonAsked.get(login);
  if (had) return had;
  const asked = Promise.all([
    tbcLookup("channels", { logins: login }).then((l) => l[0] || {}, () => ({})),
    tbcLookup("chatcolor", { login }).then((c) => c.color || "", () => ""),
  ]).then(([u, chatColor]) => ({ displayName: u.displayName || "", profileImageURL: u.avatar || "", chatColor }));
  tbcPersonAsked.set(login, asked);
  asked.then((p) => !p.displayName && !p.chatColor && setTimeout(() => tbcPersonAsked.delete(login), 30000));
  return asked;
}
