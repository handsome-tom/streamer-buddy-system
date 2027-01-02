// Streamer Buddy System relay: a Cloudflare Worker with one Durable Object,
// the hub, that every Streamer Buddy System page (the streamer's OBS dock and
// the hub in Twitch Space's side panel) keeps a WebSocket open to.
//
// Signing in: a page's first message is { t: "auth", token } with its Twitch
// sign-in. The hub asks Twitch who that is (id.twitch.tv/oauth2/validate) and
// only accepts sign-ins made for our own Twitch app, so who sent something
// always comes from Twitch, never from the message.
//
// Allow list: when OWNER_LOGIN is set (wrangler.toml), only the owner and the people on
// the owner's allow list can sign in; anyone else is told so and turned away (close code
// 4003). Everyone on the list is connected to the owner both ways, automatically, as
// their first connection (MySpace's Tom), and that connection can't be removed by either
// side: taking someone off the allow list is what ends it (and signs them out). The
// first time the list is needed it starts with everyone who already has an account, so
// switching it on locks nobody out.
//
// Top 8: with an owner, everyone else can add up to 8 people (the owner doesn't count,
// like Tom). A 9th is refused with error "topeight" and the dock shows Tom saying so; the
// owner can give someone more from the allow list (limit). Requests from others still
// arrive; adding one back counts.
//
// Asking to join: anyone turned away is remembered (newest MAX_ASKS) so the owner sees
// them on the allow list with Allow and Dismiss. Allowing someone clears their ask.
//
// Kept as "allow": { logins: [login], added: { login: at }, limits: { login: n },
// asks: { login: { at, first, tries } } }.
// Without OWNER_LOGIN (the demo, local testing) anyone can sign in, as before.
//
// Invite links: anyone can make a link (invite) that connects whoever opens it and signs in
// to them, both ways at once, so they can ask each other straight away instead of each
// adding the other by name. A link works once, for a week; up to MAX_OPEN_INVITES unused at
// a time. Top 8 still counts on both sides. With an owner, the person invited still needs to
// be on the allow list: if they aren't, their ask to join says who invited them ("by"), and
// their page keeps the link and uses it once they're allowed. Kept as "inv:<code>":
// { from, at, used: { by, at } | null }, and each person's codes as their user's "invites".
//
// Feedback and problem reports: anyone signed in can send feedback (a few lines), and pages
// report their own errors: what broke and where in the code, never anything anyone typed.
// Feedback is kept as "fb:<time>" (newest MAX_REPORTS); errors as "oops:<hash>", one per
// kind of error, counting how often and for whom, until a month after it last happened.
// Only the owner can read them (reports), and the owner's state says how many are new.
//
// Tester agreements: before a tester uses StreamSpace (the tester extension, or the test site),
// they agree to the tester agreement (tester-agreement.html) and their page sends POST
// /api/agree { name, where, version, build }. The name is the Twitch name they typed, not a
// sign-in, so it's a record of who said they agreed, not proof. Kept as "agree:<time>" (newest
// MAX_AGREEMENTS) with the time and a rough place (Cloudflare's country), and shown to the owner
// with the feedback (reports).
//
// Tester requests: the website's "How do I get it?" part asks someone which they are (stream
// only, mod only, just a viewer, stream and mod) and their Twitch name; when they click "Message
// me on Discord" the page sends POST /api/join { name, role } first, so the owner has a log of
// who asked and what they bring, even before the Discord message arrives. Kept as
// "join:<time>" (newest MAX_JOINS), shown to the owner with the agreements.
//
// Connections: each person's list of who they've added. Two people can ask
// each other only once both have added each other ("mutual"); until then the
// other side sees the request. Whether someone's online is only shared
// between mutual connections.
//
// Questions: { id, from, to, text, at, options, answer: { code, text, at } | null,
// dismissed, seenAt, group, nudges, nudgedAt, warns, warnedAt }. Asking everyone ("to": "*") makes one copy per
// mutual connection, sharing a group id; asking a tag ("#Mods") does the same
// for the people in it. toTag says who it went to ("everyone", or the tag).
//
// Rooms: each person (usually a streamer) can have one chat room, open to one
// of their tags (e.g. Mods): they and the mutual connections in that tag can
// talk there. Messages are kept a week (the last 50 come with the state).
//
// Private chats: any two mutual connections also have a chat only they can see,
// whoever they are (two streamers, say). It works like a room whose owner is
// "@alice+bob", the two logins sorted; a login can't contain "@", so it can't
// clash with a room. It ends if either of them removes the other. Anyone you're connected with
// both ways can write to you, streamers and their mods included, unless you've closed your DMs
// (dms { on: false }): then say is refused, and what was said before stays readable. (From
// 2026-12-18 to 2026-12-24 it was shut between a streamer and their mods; Alex opened it.)
//
// Profiles: someone you're connected with both ways can open your profile: your status, roles
// and the channels you mod (they get those with the connection), and, asked for when they
// open it, how many connections you have and your Top 8. Your Top 8 is kept as what you
// picked and took out ({ picks, out }); it starts as your first eight connections.
//
// Flashes: quick things for the streamer's bar. "info" is Info (it pops up until it's
// reacted to or cleared, and stays in chat and the group feed; sent while they're away, it's there when
// they're back), "love" a !vanish note (30 seconds on screen, only to people online; kept in the feed and the VOD), both to a
// person, tag or everyone. "chat" flags a line of
// Twitch chat in a channel: its owner gets it in their bar, and that channel's
// mods get it so the line can glow in their chat, in the colour of whoever flagged it. With soft: true it's a highlight: the line just turns a light
// yellow for the same people, with no sound and nothing pinned.
//
// Stats: Twitch keeps no viewer history and keeps subs private, so a streamer's
// own panel sends its numbers here while it's open: a sample a minute, and
// events as they happen. Only your own panel can write your stats. They're
// recorded from then on, and shared with your mutual connections only if you
// switch sharing on. Daily viewer figures are kept 40 days.
//
// Tags: each person's own labels for their connections ({ "Mods": [logins] }),
// e.g. Mods, Lead mods, Tech; only they see them. options are the answer buttons the asker chose: any of
// the six standard ones by letter (y n m s o t) and their own, as "+label"; a
// typed reply ("c") is always allowed. A question without options (from before
// options) offers the six standard ones. Answering with your own option is
// code "x" with its label as the text. Only the person asked can answer or dismiss; only the
// asker can mark the answer seen. Kept a week, and waiting here for anyone
// who's offline, so nothing's lost while OBS is closed.
//
// Plain messages: a question with note: true is something said, not asked. It
// has no answer buttons; the person it went to can mark it seen (the sender hears)
// or type a reply.
//
// Group feed: everything said to a streamer is shared with their mods (channelMods: the streamer
// and the people Twitch lists as their mods; being connected isn't enough, Alex 2026-12-26), kept
// here and not on the streamer's dock, so it's complete whether or not OBS is open. Anyone else,
// a VIP say, sees only what they sent, what was said to them, and the replies to those. The one thing outside it is a
// direct message, which only its two people see. See Group feed below.
//
// Status: what your connections see you as: "modding" (the default: online and ready to
// mod; connections get modding: true), "online" (online, not modding), "idle", or
// "offline" (shown as offline even while connected; things still reach you). Kept
// on your account, so it stays until you change it. The relay also keeps when you came
// online and when you were last online (closing your last page, or going Offline), and
// your mutual connections get them as each connection's "since" and "last".
//
// Messages from a page:
//   auth { token, invite }  connect { login }        disconnect { login }
//   invite {}               make an invite link; answered with invite { code, expires }
//   redeem { code }         use someone's invite link; answered with redeemed { from }
//   feedback { text }       feedback for the owner; answered with thanks {}
//   oops { msg, where, mode, build }  an error on this page (what broke and where)
//   reports {}              the owner only: answered with reports { feedback, oops }
//   forget { confirm }      delete everything the relay holds about you (confirm: your own
//                           login); answered with forgotten {}, then you're signed out. See
//                           Delete my data below
//   ask { to, text, options, note, online }  answer { id, code, text }  dismiss { id }
//     (online, with "*" or a "#tag": only those online right now)
//   withdraw { id }         take back your own question or message before it's answered
//   nudge { id, warn }      remind them of your unanswered question (up to 3; warn: past the
//                           limits, as a warning; see nudge())
//   status { status }       "online", "modding", "idle" or "offline"
//   roles { streamer, mod, main }  what you are: a streamer, a mod, both or neither (asked
//                           when you first join, changeable on your profile); main, for both:
//                           which you're mostly known for, "mod" (the default) or "streamer". Kept on your account; you
//                           get it back as state's "roles" (null until you've said), and your
//                           mutual connections get it as each connection's "roles"
//   dms { on }              open or close your DMs (open until you say); your mutual connections
//                           get it as each connection's "dms"
//   top8 { picks, out }     your Top 8: who you put in it, in order, and who you took out
//   profile { login }       a mutual connection's profile; answered with profile { login,
//                           count, top } (count null: you're not connected both ways)
//   tag { login, tag, on }  put a connection in (or out of) one of your tags
//   room { tag }            open your chat room to one of your tags (null closes it)
//   say { owner, text }     post in someone's room (yours: owner is you), or in a shared
//                           thread ("&ann+bo+cy": see threadMembers)
//   unflash { id }          clear a pinned flagged line, for everyone who has it; or take
//                           back your own quick note or !vanish (while it's still showing)
//   note { channel, chatter, chatterName, text, body, color, at }  a note on a line of a channel's
//                           chat (at: a VOD comment's moment, ms); see Chat notes below
//   notes { channel, from, to }  a VOD's notes (ms, its start and end); answered with notes { list }
//   unnote { id, channel, at }  take back your own note
//   pnote { channel, chatter, text }  a note about someone in a channel's chat, shown above their
//                           name in the streamer's chat dock; see Notes on people below
//   unpnote { channel, chatter, from }  take one back (yours; the streamer: any on their channel)
//   pnotes { channel }      a channel's notes on people; answered with pnotes { channel, list }
//   flash { kind, to, text, chatter, color, channel }  something quick that
//                           shows for a moment; see Flashes below
//   statsShare { on }       share your stream stats with your connections
//   sample { s }            your panel's latest numbers; see Stats below
//   statEvent { kind, n, who, viewers }  a sub, gift, cheer, follow or raid
//   view { v }              what your OBS dock shows now (null: stop sharing); see Streamer View below
//   favsGet {} / favs { list }  your favorite emotes [{ name, url }], asked for by your OBS dock
//                           and given by your side panel; passed to your own pages, never kept
//   seen { id }
//   statsAt { owner, at }   a past stream's numbers (at: when it began, ms), for a channel you
//                           mod; answered with statsPast
//   feedGet { channel }     a streamer's group feed; answered with feedList { channel, list }
//   react { channel, at, id, code }  react to something in it: "t" "y" "n" "m", a
//                           mod's "a" "l" "f" "w" "b", or "" to take
//                           yours back
//   allow { login, on }     the owner only: put someone on (or take them off) the allow list
//   allow { login, limit }  the owner only: how many people they can add (8 to 100)
//   mods { list }           your own channel's mods (from your own Twitch sign-in): once you've
//                           said, only they can use Mod tools on your channel or see its picture
//   teamGet { channel }     a channel's mod team room: answered with teamList { channel, list, who }
//                           (or out: true for anyone who isn't in it)
//   teamSay { channel, text }  say something there; everyone in it gets team { channel, m }
//   teamVip { login, on }   let one of your VIPs into your mod team's room, or take them out
//   vips { list }           your own channel's VIPs (from your own Twitch sign-in): what one of
//                           them sends you is marked as a VIP's (vip: true). Never shared as a
//                           list; each of them only learns it about themselves (connections' "vip")
//   modfor { list }         the channels you mod (from your own Twitch sign-in), so your mutual
//                           connections' panels can show who mods a stream they're on
// Messages to a page:
//   state { me, status, since, connections, requests, tags, questions, rooms, chat, statsOn, stats }   (on sign-in, and whenever
//                                                       connections or who's online change)
//   q { q }                 a question that's new or changed
//   msg { m }               a new chat message { id, owner, from, text, at }
//   flash { f }             a flash { id, kind, from, to, text, chatter, color, channel, at };
//                           a flagged line also has chatterName, chatterColor, emotes { name: picture }
//   unflash { id }          a pinned flagged line was cleared
//   note { n }              a new chat note { id, channel, chatter, chatterName, text, from, body, at, color }
//   pnote { n }             a note on a person, new or changed { channel, chatter, from, text, at }
//   unpnote { channel, chatter, from }  one taken back
//   notes { channel, from, to, list }  a VOD's chat notes
//   unnote { id }           a chat note was taken back
//   flashed { kind, reached, kept }  how many people yours reached (kept: it's in the group feed)
//   feed { n }              something new or changed in a group feed (n.id, n.channel)
//   unfeed { channel, id }  something in it was taken back
//   stats { owner, s }      someone's worked-out stats changed
//   statsPast { owner, at, s }  the numbers of the stream that began at `at` (s null: none kept)
//   view { owner, v }       what a connection's OBS dock shows now (v null: it closed)
//   invite { code, expires } your new invite link's code
//   redeemed { from }       you used from's invite: you're connected both ways
//   invited { login }       someone used your invite link
//   thanks {}               your feedback arrived
//   forgotten {}            your data is deleted; the line closes next (code 4005)
//   reports { feedback, oops } the owner's feedback and problem reports, newest first
//   error { why }           why "invite" has detail: what was wrong with the link
// A plain "ping" gets "pong" without waking the hub (keeps idle pages cheap).
//
// DM listener: the extension's background (no page open) signs in with auth { token, listen: true }.
// That connection doesn't count as being online (nobody sees you come on), gets nothing but
// listening { status } and, for each direct message someone sends you, dm { owner, from, at, status }
// (status: yours right now, so it can stay quiet while you're idle or invisible).
//
// Streamer View: a streamer's OBS dock sends a summary of what it shows whenever that
// changes: { glow, waiting, answers, notes, chat, dnd }. It's kept as "v:<login>" while that
// dock is connected and goes to their mutual connections (state's "views", and "view"
// as it changes), unless they've set themselves to Offline. When the last dock that sent
// one closes, it's dropped and connections get v: null.

//
// Setups: "Keep my setup on my account" (Alex, 2026-12-30). Off unless someone turns it on. The
// extension then keeps a copy of their pins, phrases, switches and module layout here, so they
// come along to another computer they sign in on (its setupsync.js). See Setups below.

import { lookup } from "./lookup.js";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const TOP_EIGHT = 8; // people anyone but the owner can add, unless the owner gives them more
const MAX_LIMIT = 100;
const MAX_ASKS = 50; // people turned away, kept for the owner to allow
const MAX_MODS = 1000; // a channel's own mods, as its streamer's dock tells the relay (see setMods)
const PUBLIC_POSTS_PER_HOUR = 6; // tester agreements and requests from one address (see publicLimit)
const PUBLIC_POSTS_ALL_PER_HOUR = 200; // and from everyone together
const DOWNLOAD_TRIES_PER_HOUR = 10; // wrong keys for the testers' download from one address (see download)
const MAX_MOD_FOR = 300; // channels someone mods, as shared with their connections
const MAX_LEN = 200;
const INVITE_MS = 7 * 24 * 60 * 60 * 1000; // how long an invite link works
const MAX_OPEN_INVITES = 20; // unused invite links one person can have at a time
const INVITE_LETTERS = "abcdefghjkmnpqrstuvwxyz23456789"; // no 0/o, 1/l/i: easy to read out
const INVITE_RE = /^[a-hj-km-np-z2-9]{10}$/;
const MAX_REPORTS = 300; // feedback kept, and kinds of error kept
const MAX_AGREEMENTS = 2000; // tester agreements kept
const MAX_JOINS = 2000; // tester requests kept
const JOIN_ROLES = ["Stream only", "Mod only", "Just a viewer", "Stream and mod"];
const AGREE_ORIGINS = /^(https:\/\/([a-z0-9-]+\.)?streamspace\.tv|https:\/\/handsome-tom\.github\.io|chrome-extension:\/\/[a-p]{32}|http:\/\/localhost(:\d+)?)$/; // the dock still runs on github.io too
const MAX_FEEDBACK_LEN = 1500;
const OOPS_KEEP_MS = 30 * 24 * 60 * 60 * 1000;
const OOPS_PER_HOUR = 20; // error reports one person's pages can send an hour
const hashOf = (text) => {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return h.toString(36);
};
const inviteCode = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => INVITE_LETTERS[b % INVITE_LETTERS.length]).join("");
const MAX_FLAGGED_LEN = 500; // a whole Twitch chat message
const PIN_MS = 5 * 60 * 1000;
const SENT_FLASH_MS = 3 * 60 * 1000; // how long a quick note or !vanish can be taken back
const MAX_PIN_EMOTES = 30;
const MAX_FAV_EMOTES = 40;
const TOOL_ACTIONS = ["refund", "fulfill", "raid", "unraid", "mode", "snooze", // what a mod may ask the streamer's dock to do
  "clear", "term", "automod", "unbanreq", "poll", "endpoll", "pred", "predlock", "predwin", "predcancel", "info", "vip", "clip", "marker", "commercial", "shoutout",
  "held", "shield", "announce"]; // a message AutoMod is holding (allow or deny), Shield Mode, an announcement
const ACT_KINDS = ["follow", "sub", "resub", "gift", "bits", "raid", "hype", "hypeend"]; // Mod tools' Activity
const ANNOUNCE_COLORS = ["primary", "blue", "green", "orange", "purple"];
const TOOL_MODES = ["slow", "followers", "emote", "sub", "unique"];
const MAX_TOOL_REDEMPTIONS = 25;
const EMOTE_HOSTS = ["static-cdn.jtvnw.net", "cdn.betterttv.net", "cdn.frankerfacez.com", "cdn.7tv.app"];
const STANDARD = ["y", "n", "m", "s", "o", "t"];
const ALWAYS_ANSWERS = ["t", "y", "n", "m"]; // answerable on any question (dock.js STREAMER_ANSWERS)
const MAX_OPTIONS = 8;
const MAX_OPTION_LEN = 30;
const MAX_TAGS = 12;
const MAX_TAG_LEN = 20;
const MAX_SAY_LEN = 500;
const MAX_SAYS_PER_MINUTE = 20;
const CHAT_BACKLOG = 50;
const MAX_THREAD = 9; // people in a shared thread, you included (see threadMembers)
const MAX_LOVE_LEN = 80;
const MAX_FLASHES_PER_MINUTE = 20;
const STALE_MS = 100 * 1000; // a page that used to ping and hasn't for this long has a dead line (see fresh)
const STAT_DAYS_KEPT = 40;
const MAX_VIEW_ITEMS = 12;
const MAX_NUDGES = 3;
const NUDGE_GAP_MS = 15 * 1000;
const WARN_GAP_MS = 30 * 1000;
const SAME_STREAM_MS = 5 * 60 * 1000; // a past broadcast and its stream begin this close together
const NOTE_MS = 60 * 24 * 60 * 60 * 1000; // chat notes: as long as Twitch keeps a VOD at most
const MAX_NOTE_LEN = 300;
// What this relay can do that older ones couldn't, so the extension only offers what works.
// Someone's roles as pages get them (without when they were set), or null until they've said.
const rolesOut = (u) => (u?.roles ? { streamer: !!u.roles.streamer, mod: !!u.roles.mod, main: u.roles.main || "" } : null);
// "secretMessage" (Alex, 2026-12-22): what was Info, now called a Mod message. Seen by the streamer
// and their mods only: from 12-22 to 12-26 its sender's connections got it too, which showed mods'
// messages to people who don't mod there. The mod-only
// chats are gone with it: "crewChat" and "modChatStart" are no longer offered, so panels from
// before stop showing them. What was written in them stays as hidden as it was.
const RELAY_FEATURES = ["secretNotes", "noteReplies", "roles", "dmListen", "personNotes", "feed", "softFlag", "modRoom", "secretMessage", "threads", "profiles", "vips", "secretReacts", "modReacts", "team", "setups", "secretThread"];
const MODS_ROOM = "Your mods"; // the group the dock fills from Twitch's own mod list (dock.js, AUTO_GROUPS)
const FEED_MS = 12 * 60 * 60 * 1000; // how far back a group feed goes
const MAX_FEED_SENT = 1000; // the newest ones, if it's ever more than that
const REACTIONS = ["t", "y", "n", "m", "a", "l", "f", "w", "b"]; // the streamer's four, then the mods' five (agree, laughing, flirty, taking notes, something bad)
const MAX_NOTES_PER_MINUTE = 20;
const MAX_NOTES_SENT = 1000; // to one VOD
const MAX_PERSON_NOTE_LEN = 60; // a short line above a name
const MAX_PERSON_NOTES = 300; // on one channel
// The only things a setup can hold, by the names the extension saves them under. Anything else
// is dropped here, whatever a page sends: no notes about people, sign-ins, streaks, markers or
// which streams were up. (The extension has the same list: setupsync.js, SETUP_KEYS.)
const SETUP_KEYS = ["pinnedEmotes", "pinnedChannels", "emoteNavOrder", "freqChannelLayout", "quickPhrases", "highlightWords", "starredRewards",
  "featuresOff", "featuresShy", "modsEverywhereSet", "favModules", "modPanel", "modBarOrder", "dmChime", "streakSaverMode"];
const MAX_SETUP = 100_000; // letters, for one person's whole setup
const SETUP_KEEP_MS = 365 * 24 * 60 * 60 * 1000; // deleted once no computer has asked for it in this long
const SETUP_ASKS_PER_HOUR = 240; // from one person

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/ws") {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
      return env.HUB.get(env.HUB.idFromName("hub")).fetch(req);
    }
    if (url.pathname === "/api/agree" || url.pathname === "/api/join" || url.pathname === "/api/download" || url.pathname === "/api/setup") return env.HUB.get(env.HUB.idFromName("hub")).fetch(req); // tester agreements and requests
    if (url.pathname.startsWith("/api/")) return lookup(req, env, url); // StreamSpace's public lookups (lookup.js)
    return new Response("Streamer Buddy System relay", { headers: { "content-type": "text/plain" } });
  },
};

// The people in one of someone's groups. Only a real list counts: a group named
// "constructor" or "toString" finds nothing instead of one of Object's built-ins.
const group = (tags, name) => (tags && Object.hasOwn(tags, name) && Array.isArray(tags[name]) ? tags[name] : []);

export class Hub {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(req) {
    if (new URL(req.url).pathname === "/api/agree") return this.agree(req);
    if (new URL(req.url).pathname === "/api/join") return this.join(req);
    if (new URL(req.url).pathname === "/api/download") return this.download(req);
    if (new URL(req.url).pathname === "/api/setup") return this.setup(req);
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({});
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    const who = ws.deserializeAttachment() || {};
    if (m.t === "auth") {
      // Anything going wrong while signing in (Twitch not answering, say) ends the line with
      // "try again", so the page reconnects instead of waiting on a line that never signs in.
      return this.auth(ws, m.token, m.invite, m.listen === true).catch(() => {
        try {
          ws.close(1013, "try again");
        } catch {}
      });
    }
    if (!who.login) return this.send(ws, { t: "error", why: "Not signed in" });
    if (who.listen) return; // a DM listener only listens
    try {
      if (m.t === "connect") await this.setConnection(who.login, m.login, true);
      else if (m.t === "disconnect") await this.setConnection(who.login, m.login, false);
      else if (m.t === "ask") await this.ask(ws, who, m);
      else if (m.t === "status") await this.setStatus(who.login, m);
      else if (m.t === "roles") await this.setRoles(who.login, m);
      else if (m.t === "dms") await this.setDms(who.login, m);
      else if (m.t === "top8") await this.setTopEight(who.login, m);
      else if (m.t === "profile") await this.profile(ws, who, m);
      else if (m.t === "tag") await this.setTag(who.login, m);
      else if (m.t === "room") await this.setRoom(who.login, m);
      else if (m.t === "modChatStart") await this.modChatStart(ws, who, m);
      else if (m.t === "say") await this.say(ws, who, m);
      else if (m.t === "crewGet") await this.crewGet(ws, who, m);
      else if (m.t === "teamGet") await this.teamGet(ws, who, m);
      else if (m.t === "teamSay") await this.teamSay(ws, who, m);
      else if (m.t === "teamVip") await this.teamVip(ws, who, m);
      else if (m.t === "flash") await this.flash(ws, who, m);
      else if (m.t === "unflash") await this.unflash(who, m);
      else if (m.t === "note") await this.note(ws, who, m);
      else if (m.t === "notes") await this.notes(ws, who, m);
      else if (m.t === "unlog") await this.unlog(who, m);
      else if (m.t === "feedGet") await this.feedGet(ws, who, m);
      else if (m.t === "react") await this.react(ws, who, m);
      else if (m.t === "unnote") await this.unnote(ws, who, m);
      else if (m.t === "pnote") await this.personNote(ws, who, m);
      else if (m.t === "unpnote") await this.unPersonNote(ws, who, m);
      else if (m.t === "pnotes") await this.personNotes(ws, who, m);
      else if (m.t === "statsShare") await this.statsShare(who.login, m);
      else if (m.t === "sample") await this.sample(who.login, m.s);
      else if (m.t === "statEvent") await this.statEvent(who.login, m);
      else if (m.t === "view") await this.setView(ws, who, m.v);
      else if (m.t === "tool") await this.tool(ws, who, m);
      else if (m.t === "toolDone") await this.toolDone(who, m);
      else if (m.t === "tools") await this.setTools(who.login, m.s);
      else if (m.t === "toolsGet") await this.toolsGet(ws, who, m.owner);
      else if (m.t === "statsAt") await this.statsAt(ws, who, m);
      else if (m.t === "stats") await this.setStats(who.login, m.s);
      else if (m.t === "favsGet" || m.t === "favs") this.favs(ws, who.login, m);
      else if (m.t === "answer") await this.answer(ws, who, m);
      else if (m.t === "dismiss") await this.update(ws, who, m.id, (q) => q.to === who.login && !q.answer && !q.dismissed, (q) => (q.dismissed = Date.now()));
      // Taking back your own question or message, while it's still waiting.
      else if (m.t === "withdraw") await this.update(ws, who, m.id, (q) => q.from === who.login && !q.answer && !q.dismissed && !q.withdrawn && !(q.note && q.seenAt), (q) => (q.withdrawn = Date.now()));
      // Seen: the asker, of an answer; or the person a plain message went to.
      else if (m.t === "nudge") await this.nudge(ws, who, m.id, !!m.warn);
      else if (m.t === "allow") await this.setAllowed(who.login, m);
      else if (m.t === "modfor") await this.setModFor(who.login, m.list);
      else if (m.t === "mods") await this.setMods(who.login, m.list);
      else if (m.t === "vips") await this.setVips(who.login, m.list);
      else if (m.t === "invite") await this.makeInvite(ws, who);
      else if (m.t === "redeem") await this.redeem(ws, who, m.code);
      else if (m.t === "feedback") await this.feedback(ws, who, m);
      else if (m.t === "oops") await this.oops(who, m);
      else if (m.t === "reports") await this.reports(ws, who);
      else if (m.t === "forget") await this.forget(ws, who, m);
      else if (m.t === "seen") await this.update(ws, who, m.id, (q) => !q.seenAt && ((q.from === who.login && q.answer) || (q.to === who.login && q.note && !q.answer && !q.dismissed)), (q) => (q.seenAt = Date.now()));
    } catch (e) {
      this.send(ws, { t: "error", why: "Something went wrong on the relay" });
    }
  }

  async webSocketClose(ws) {
    await this.left(ws);
  }

  async webSocketError(ws) {
    await this.left(ws);
  }

  // ===== Who's who ===========================================================================

  async auth(ws, token, invite, listen = false) {
    let j = null;
    // Local testing only (`wrangler dev --var DEV_AUTH:1`): "dev:<login>" signs in as anyone.
    // Never set DEV_AUTH on the deployed relay.
    if (this.env.DEV_AUTH === "1" && /^dev:[a-z0-9_]+$/.test(token || "")) {
      j = { login: token.slice(4), user_id: token.slice(4), client_id: this.env.TWITCH_CLIENT_ID };
    } else {
      const r = await fetch("https://id.twitch.tv/oauth2/validate", { headers: { Authorization: `OAuth ${token || ""}` } });
      // Only Twitch saying no (401) is a bad sign-in. Twitch being busy or down (429, 5xx)
      // is "try again": the page keeps its sign-in and reconnects.
      if (!r.ok && r.status !== 401) return ws.close(1013, "Twitch didn't answer");
      j = r.ok ? await r.json() : null;
    }
    if (!j?.login || j.client_id !== this.env.TWITCH_CLIENT_ID) {
      this.send(ws, { t: "error", why: "signin", detail: "Twitch didn't accept that sign-in" });
      return ws.close(4001, "bad sign-in");
    }
    const allow = await this.allowList();
    const owner = this.owner();
    if (allow && j.login !== owner && !allow.logins.includes(j.login)) {
      await this.askToJoin(j.login, await this.inviter(invite));
      this.send(ws, { t: "error", why: "notallowed", owner, asked: true });
      return ws.close(4003, "not on the allow list");
    }
    if (listen) {
      ws.serializeAttachment({ login: j.login, id: j.user_id, listen: true });
      const u = await this.ctx.storage.get(`u:${j.login}`);
      return this.send(ws, { t: "listening", status: u?.status || "modding" });
    }
    const was = this.isOnline(j.login);
    ws.serializeAttachment({ login: j.login, id: j.user_id });
    const user = (await this.ctx.storage.get(`u:${j.login}`)) || { list: [] };
    user.id = j.user_id;
    user.at = Date.now();
    if (!was) user.onlineAt = Date.now(); // came online (first page open)
    await this.ctx.storage.put(`u:${j.login}`, user);
    if (allow && j.login !== owner) await this.linkOwner(j.login, true); // in case it went missing
    await this.sendState(j.login);
    if (!was) await this.tellConnections(j.login);
  }

  // ===== Allow list ==========================================================================

  owner() {
    return String(this.env.OWNER_LOGIN || "").toLowerCase();
  }

  // The allow list, or null when there's no owner (anyone can sign in).
  async allowList() {
    const owner = this.owner();
    if (!owner) return null;
    let a = await this.ctx.storage.get("allow");
    if (!a) {
      // First use: everyone already here stays, connected to the owner.
      const here = Object.keys(await this.users()).filter((l) => l !== owner).sort();
      a = { logins: here, added: Object.fromEntries(here.map((l) => [l, Date.now()])) };
      await this.ctx.storage.put("allow", a);
      for (const l of here) await this.linkOwner(l, true);
    }
    return a;
  }

  // The channels someone mods, as their own panel read them from Twitch. Shared only with
  // their mutual connections (each connection's "modFor" in state).
  async setModFor(login, list) {
    if (!Array.isArray(list)) return;
    const clean = [...new Set(list.map((l) => String(l || "").toLowerCase()).filter((l) => /^[a-z0-9_]{2,25}$/.test(l)))].sort().slice(0, MAX_MOD_FOR);
    const user = (await this.ctx.storage.get(`u:${login}`)) || { list: [] };
    if (JSON.stringify(user.modFor || []) === JSON.stringify(clean)) return;
    const teams = (users, list) => list.filter((c) => modTeam(c, users).includes(login)).join();
    const either = [...new Set([...(user.modFor || []), ...clean])];
    const before = teams(await this.users(), either);
    user.modFor = clean;
    await this.ctx.storage.put(`u:${login}`, user);
    await this.tellConnections(login);
    if (teams(await this.users(), either) !== before) await this.sendState(login); // a mod team's room came or went
  }

  // A channel's own mods, as the streamer's dock read them from Twitch. Never shared: it's
  // only how the relay knows who may use Mod tools there (modsFor), so that isn't left to
  // each mod's own word. Replaced whole every time; gone with the account.
  async setMods(login, list) {
    if (!Array.isArray(list)) return;
    const clean = [...new Set(list.map((l) => String(l || "").toLowerCase()).filter((l) => /^[a-z0-9_]{2,25}$/.test(l)))].sort().slice(0, MAX_MODS);
    const user = (await this.ctx.storage.get(`u:${login}`)) || { list: [] };
    if (JSON.stringify(user.mods || null) === JSON.stringify(clean)) return;
    const before = modTeam(login, await this.users());
    user.mods = clean;
    await this.ctx.storage.put(`u:${login}`, user);
    await this.teamMoved(login, before);
  }

  // A channel's own VIPs, as the streamer's dock read them from Twitch (Alex, 2026-12-24): a VIP
  // who's connected with the streamer talks to them like a mod does, marked as a VIP's, and
  // gets none of the mod's things (modsFor never looks here). Never shared as a list: a VIP's
  // own pages learn it about themselves only. Replaced whole every time; gone with the account.
  async setVips(login, list) {
    if (!Array.isArray(list)) return;
    const clean = [...new Set(list.map((l) => String(l || "").toLowerCase()).filter((l) => /^[a-z0-9_]{2,25}$/.test(l)))].sort().slice(0, MAX_MODS);
    const user = (await this.ctx.storage.get(`u:${login}`)) || { list: [] };
    if (JSON.stringify(user.vips || null) === JSON.stringify(clean)) return;
    user.vips = clean;
    // Someone who isn't a VIP any more isn't let into the mod team's room either, even if they're
    // made a VIP again later: the streamer lets them in afresh.
    const letIn = user.team?.length || 0;
    if (user.team) user.team = user.team.filter((l) => clean.includes(l));
    await this.ctx.storage.put(`u:${login}`, user);
    await this.tellConnections(login);
    if ((user.team?.length || 0) !== letIn) await this.sendState(login);
  }

  limitOf(login, a) {
    return a?.limits?.[login] || TOP_EIGHT;
  }

  // The owner and someone on the list: added to each other's lists (or taken off both).
  async linkOwner(login, on) {
    const owner = this.owner();
    if (!owner || login === owner) return;
    const [uo, ul] = await Promise.all([this.ctx.storage.get(`u:${owner}`), this.ctx.storage.get(`u:${login}`)]);
    const o = uo || { list: [] };
    const u = ul || { list: [] };
    const had = o.list.includes(login) && u.list.includes(owner);
    if (on && had) return;
    o.list = on ? [...new Set([...o.list, login])] : o.list.filter((l) => l !== login);
    u.list = on ? [...new Set([...u.list, owner])] : u.list.filter((l) => l !== owner);
    await this.ctx.storage.put(`u:${owner}`, o);
    await this.ctx.storage.put(`u:${login}`, u);
    await this.tellRoom(owner, [login]);
    await this.tellRoom(login, [owner]);
  }

  // Someone turned away: remembered as asking to join, and the owner's panel hears now.
  // by: who invited them, when they came with an invite link.
  async askToJoin(login, by = "") {
    const a = await this.allowList();
    const was = a.asks?.[login];
    a.asks = { ...a.asks, [login]: { at: Date.now(), first: was?.first || Date.now(), tries: (was?.tries || 0) + 1, ...((by || was?.by) ? { by: by || was.by } : {}) } };
    const all = Object.entries(a.asks).sort((x, y) => y[1].at - x[1].at);
    if (all.length > MAX_ASKS) a.asks = Object.fromEntries(all.slice(0, MAX_ASKS));
    await this.ctx.storage.put("allow", a);
    if (this.isOnline(this.owner())) await this.sendState(this.owner());
  }

  async setAllowed(login, m) {
    const owner = this.owner();
    if (!owner || login !== owner) return;
    const other = String(m.login || "").replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9_]{2,25}$/.test(other) || other === owner) return;
    const a = await this.allowList();
    if (m.dismiss) {
      if (!a.asks?.[other]) return;
      a.asks = { ...a.asks };
      delete a.asks[other];
      await this.ctx.storage.put("allow", a);
      return this.sendState(owner);
    }
    if ("limit" in m) {
      const n = Math.round(Number(m.limit));
      if (!a.logins.includes(other) || !(n >= TOP_EIGHT && n <= MAX_LIMIT)) return;
      a.limits = { ...a.limits };
      if (n === TOP_EIGHT) delete a.limits[other];
      else a.limits[other] = n;
      await this.ctx.storage.put("allow", a);
      await this.sendState(other);
      return this.sendState(owner);
    }
    const on = !!m.on;
    if (on === a.logins.includes(other)) return this.sendState(owner);
    if (on) {
      a.logins = [...a.logins, other].sort();
      a.added = { ...a.added, [other]: Date.now() };
      if (a.asks?.[other]) {
        a.asks = { ...a.asks };
        delete a.asks[other];
      }
    } else {
      a.logins = a.logins.filter((l) => l !== other);
      delete a.added[other];
      if (a.limits) delete a.limits[other];
    }
    await this.ctx.storage.put("allow", a);
    await this.linkOwner(other, on);
    if (!on) {
      // Off the list: signed out now, wherever they are.
      for (const ws of [...this.sockets(other), ...this.listeners(other)]) {
        this.send(ws, { t: "error", why: "notallowed", owner });
        ws.close(4003, "not on the allow list");
      }
    }
    await this.sendState(owner);
  }

  async left(ws) {
    const who = ws.deserializeAttachment() || {};
    if (who.listen) return; // a DM listener was never "online"
    if (who.login && who.viewer && !this.sockets(who.login, ws).some((w) => w.deserializeAttachment()?.viewer)) {
      await this.ctx.storage.delete(`v:${who.login}`);
      if (this.isOnline(who.login, ws)) await this.tellView(who.login, null);
    }
    if (who.login && !this.isOnline(who.login, ws)) {
      // Their last page closed: remember when, for "last online at".
      const user = await this.ctx.storage.get(`u:${who.login}`);
      if (user) {
        if (user.status !== "offline") user.lastOnline = Date.now();
        await this.ctx.storage.put(`u:${who.login}`, user);
      }
      await this.tellConnections(who.login);
    }
  }

  // Someone's pages (DM listeners left out: they aren't pages and don't make you online).
  sockets(login, except) {
    return this.ctx.getWebSockets().filter((w) => {
      if (w === except || w.readyState !== 1) return false;
      const a = w.deserializeAttachment();
      return a?.login === login && !a.listen;
    });
  }

  listeners(login) {
    return this.ctx.getWebSockets().filter((w) => w.readyState === 1 && w.deserializeAttachment()?.listen && w.deserializeAttachment().login === login);
  }

  isOnline(login, except) {
    return this.sockets(login, except).length > 0;
  }

  // Can something sent now actually get to one of their pages? A connection can die
  // without saying goodbye (their computer slept, their Wi-Fi changed), and stays in the
  // list for a long while after. Every page pings at least once a minute, so one that
  // used to ping and hasn't for STALE_MS has a dead line: it doesn't count. A connection
  // that has never pinged can't be judged this way, and counts.
  fresh(ws) {
    const last = this.ctx.getWebSocketAutoResponseTimestamp?.(ws);
    return !last || Date.now() - new Date(last).getTime() < STALE_MS;
  }

  reachable(login) {
    return this.sockets(login).some((w) => this.fresh(w));
  }

  // What connections see: connected, and not set to Offline.
  shownOnline(login, users) {
    return this.isOnline(login) && users[login]?.status !== "offline";
  }

  async setStatus(login, m) {
    if (!["online", "modding", "idle", "offline"].includes(m.status)) return;
    const user = (await this.ctx.storage.get(`u:${login}`)) || { list: [] };
    // Going Offline counts as leaving; coming back from it, as coming online.
    if (m.status === "offline" && user.status !== "offline") user.lastOnline = Date.now();
    if (m.status !== "offline" && user.status === "offline") user.onlineAt = Date.now();
    if (m.status === "modding") delete user.status; // Modding is the default
    else user.status = m.status;
    await this.ctx.storage.put(`u:${login}`, user);
    await this.sendState(login);
    await this.tellConnections(login);
  }

  // What you are (see roles above): two yes/no answers, kept with when you said.
  async setRoles(login, m) {
    const user = (await this.ctx.storage.get(`u:${login}`)) || { list: [] };
    const streamer = m.streamer === true, mod = m.mod === true;
    const main = streamer && mod ? (m.main === "streamer" ? "streamer" : "mod") : streamer ? "streamer" : mod ? "mod" : "";
    user.roles = { streamer, mod, main, at: Date.now() };
    await this.ctx.storage.put(`u:${login}`, user);
    await this.sendState(login);
    await this.tellConnections(login);
  }

  // Your DMs, open or closed. Open is the default, so only "closed" is kept.
  async setDms(login, m) {
    const user = (await this.ctx.storage.get(`u:${login}`)) || { list: [] };
    if (m.on === false) user.dmsClosed = true;
    else delete user.dmsClosed;
    await this.ctx.storage.put(`u:${login}`, user);
    await this.sendState(login);
    await this.tellConnections(login);
  }

  // ===== Profiles ============================================================================

  async setTopEight(login, m) {
    const names = (list, max) => [...new Set((Array.isArray(list) ? list : []).map((l) => String(l || "").toLowerCase()).filter((l) => /^[a-z0-9_]{2,25}$/.test(l) && l !== login))].slice(0, max);
    const user = (await this.ctx.storage.get(`u:${login}`)) || { list: [] };
    const mine = (l) => user.list.includes(l); // only people you've added: nothing else is kept
    user.top8 = { picks: names(m.picks, TOP_EIGHT).filter(mine), out: names(m.out, MAX_LIMIT).filter(mine) };
    await this.ctx.storage.put(`u:${login}`, user);
    await this.sendState(login);
  }

  // Someone's Top 8, worked out as their own page does (dock.js topEightOf): the owner first
  // (everyone's first connection), then who they picked, then their other connections in the
  // order they added them, less anyone they took out.
  topEight(login, users) {
    const u = users[login];
    const friends = (u?.list || []).filter((l) => users[l]?.list.includes(login));
    const owner = this.owner();
    const first = owner && owner !== login && friends.includes(owner) ? [owner] : [];
    const { picks = [], out = [] } = u?.top8 || {};
    const pool = friends.filter((l) => l !== owner);
    const picked = picks.filter((l) => pool.includes(l));
    return { count: friends.length, top: [...first, ...picked, ...pool.filter((l) => !picked.includes(l) && !out.includes(l))].slice(0, TOP_EIGHT) };
  }

  async profile(ws, who, m) {
    const login = String(m.login || "").toLowerCase();
    if (!/^[a-z0-9_]{1,25}$/.test(login)) return;
    if (!(await this.mutual(who.login, login))) return this.send(ws, { t: "profile", login, count: null, top: [] });
    this.send(ws, { t: "profile", login, ...this.topEight(login, await this.users()) });
  }

  send(ws, msg) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {}
  }

  sendTo(login, msg) {
    for (const ws of this.sockets(login)) this.send(ws, msg);
  }

  async users() {
    // No built-ins on this object: a login or group named "constructor" or "__proto__" must
    // find nothing, never Object's own (which once could have stopped every sign-in).
    const out = Object.create(null);
    for (const [k, v] of await this.ctx.storage.list({ prefix: "u:" })) out[k.slice(2)] = v;
    return out;
  }

  async mutual(a, b) {
    const [ua, ub] = await Promise.all([this.ctx.storage.get(`u:${a}`), this.ctx.storage.get(`u:${b}`)]);
    return !!(ua?.list.includes(b) && ub?.list.includes(a));
  }

  // Everything one person's pages need: their connections (and who's online
  // among the mutual ones), requests from people who added them, and the
  // week's questions to or from them.
  async sendState(login) {
    if (!this.isOnline(login)) return;
    const users = await this.users();
    const mine = users[login]?.list || [];
    const connections = mine.map((l) => {
      const mutual = !!users[l]?.list.includes(login);
      const online = mutual && this.shownOnline(l, users);
      // since: when they came online (while they are); last: when they were last online.
      const since = online ? users[l]?.onlineAt || 0 : 0;
      const last = mutual && !online ? users[l]?.lastOnline || 0 : 0;
      // modding: online and ready to mod (their sword is lit).
      // modFor: the channels they mod (mutual connections only). dms: you can message them.
      return { login: l, mutual, online, idle: online && users[l]?.status === "idle", modding: online && !users[l]?.status, since, last, ...(mutual && vipThere(users, l, login) ? { vip: true } : {}), ...(mutual && vipThere(users, login, l) ? { myVip: true } : {}), ...(mutual && modTeam(l, users).includes(login) ? { team: true } : {}), modFor: mutual ? users[l]?.modFor || [] : [], roles: mutual ? rolesOut(users[l]) : null, dms: mutual && !users[l]?.dmsClosed };
    });
    const requests = Object.entries(users).filter(([l, u]) => l !== login && u.list.includes(login) && !mine.includes(l)).map(([l]) => l);
    const questions = [];
    for (const [k, q] of await this.ctx.storage.list({ prefix: "q:" })) {
      if (Date.now() - q.at > WEEK_MS) await this.ctx.storage.delete(k);
      else if (q.from === login || q.to === login) questions.push(q);
    }
    const pins = [];
    for (const [k, f] of await this.ctx.storage.list({ prefix: "p:" })) {
      if (Date.now() - f.at > PIN_MS) await this.ctx.storage.delete(k);
      else if (pinTargets(f, users).includes(login)) pins.push(f);
    }
    const rooms = this.roomsFor(login, users);
    const chat = {};
    for (const r of rooms) chat[r.owner] = await this.recentChat(r.owner);
    // Shared threads go beside the rooms, not among them: pages that don't know them yet
    // would list them as groups.
    const threads = await this.threadsFor(login, users);
    for (const r of threads) chat[r.owner] = await this.recentChat(r.owner);
    const stats = {};
    for (const l of [login, ...connections.filter((c) => c.mutual && users[c.login]?.statsOn).map((c) => c.login)]) {
      const rec = await this.ctx.storage.get(`s:${l}`);
      if (rec) stats[l] = workOut(rec);
    }
    const views = {};
    for (const c of connections) {
      if (!c.online || users[c.login]?.status === "offline" || !this.viewing(c.login)) continue;
      const v = await this.ctx.storage.get(`v:${c.login}`);
      if (v) views[c.login] = viewFor(v, c.login, login, users);
    }
    const owner = this.owner() || null;
    let allowed, asking;
    if (owner && login === owner) {
      const a = await this.allowList();
      // joined: they've signed in at least once.
      // used: how many people they've added (not counting the owner), of limit.
      allowed = a.logins.map((l) => ({ login: l, added: a.added?.[l] || 0, joined: !!users[l]?.at, used: (users[l]?.list || []).filter((x) => x !== owner).length, limit: this.limitOf(l, a) }));
      asking = Object.entries(a.asks || {}).map(([l, x]) => ({ login: l, at: x.at, first: x.first, tries: x.tries, by: x.by || "" })).sort((x, y) => y.at - x.at);
    }
    const limit = owner && login !== owner ? this.limitOf(login, await this.allowList()) : null;
    const reports = owner && login === owner ? (await this.ctx.storage.get("reportsNew")) || 0 : undefined;
    this.sendTo(login, { t: "state", features: RELAY_FEATURES, me: login, owner, allowed, asking, limit, reports, status: users[login]?.status || "modding", roles: rolesOut(users[login]), dms: !users[login]?.dmsClosed, top8: users[login]?.top8 || null, since: users[login]?.onlineAt || 0, connections, requests, tags: users[login]?.tags || {}, teamVips: users[login]?.team || [], questions, pins, rooms, threads, chat, statsOn: !!users[login]?.statsOn, stats, views });
  }

  // A room's latest messages. Anything over a week old is deleted, even if nobody
  // has posted there since.
  async recentChat(owner) {
    const msgs = [...(await this.ctx.storage.list({ prefix: `m:${owner}:`, reverse: true, limit: CHAT_BACKLOG }))];
    const old = msgs.filter(([, v]) => Date.now() - v.at > WEEK_MS).map(([k]) => k);
    if (old.length) await this.ctx.storage.delete(old);
    return msgs.filter(([k]) => !old.includes(k)).map(([, v]) => v).reverse();
  }

  // Who's in an owner's room: them, plus their mutual connections in the
  // room's tag. A private chat is just its two people, while they're mutual.
  members(owner, users) {
    if (owner.startsWith("&")) return this.threadMembers(owner, users);
    if (owner.startsWith("@")) {
      const [a, b] = owner.slice(1).split("+");
      return users[a]?.list.includes(b) && users[b]?.list.includes(a) ? [a, b] : [];
    }
    const o = users[owner];
    if (!o?.room?.tag) return [];
    const tagged = group(o.tags, o.room.tag).filter((l) => o.list.includes(l) && users[l]?.list.includes(owner));
    return [owner, ...tagged];
  }

  // A shared thread (Messenger's box, Alex 2026-12-22): three to nine people who all see what
  // each other says. It has no owner and no list of its own: it's named by who's in it
  // ("&ann+bo+cy", names in order), so the same people always land in the same thread, and
  // nothing is kept about it but when it was last written in ("t:<name>", gone after a week
  // with its messages). It only holds while one of them is connected both ways with every
  // other (whoever brought them together), and never when two of them are a streamer and
  // their mod: those talk in the group feed, where every mod can see it.
  threadMembers(key, users) {
    const logins = key.slice(1).split("+");
    if (logins.length < 3 || logins.length > MAX_THREAD) return [];
    if (logins.some((l, i) => !/^[a-z0-9_]{1,25}$/.test(l) || !users[l] || (i && l <= logins[i - 1]))) return [];
    const both = (a, b) => users[a].list.includes(b) && users[b].list.includes(a);
    if (!logins.some((hub) => logins.every((l) => l === hub || both(hub, l)))) return [];
    for (const a of logins) for (const b of logins) if (a < b && modPair(users, a, b)) return [];
    return logins;
  }
  // The shared threads someone is in, with anything a week quiet dropped on the way.
  async threadsFor(login, users) {
    const out = [];
    for (const [k, v] of await this.ctx.storage.list({ prefix: "t:&" })) {
      const key = k.slice(2);
      if (Date.now() - (v?.at || 0) > WEEK_MS) {
        await this.ctx.storage.delete(k);
        continue;
      }
      const members = this.threadMembers(key, users);
      if (members.includes(login)) out.push({ owner: key, thread: true, members: members.map((l) => ({ login: l, online: this.shownOnline(l, users) })) });
    }
    return out;
  }

  roomsFor(login, users) {
    const online = (members) => members.map((l) => ({ login: l, online: this.shownOnline(l, users) }));
    const groups = Object.keys(users)
      .map((owner) => ({ owner, tag: users[owner].room?.tag, members: this.members(owner, users) }))
      .filter((r) => r.members.includes(login))
      .map((r) => ({ ...r, members: online(r.members) }));
    const direct = (users[login]?.list || [])
      .filter((l) => users[l]?.list.includes(login))
      .map((l) => {
        const owner = `@${[login, l].sort().join("+")}`;
        return { owner, direct: true, with: l, pair: modPair(users, login, l), members: online(this.members(owner, users)) };
      });
    return [...groups, ...direct];
  }

  // A room's members changed (or might have): everyone in it before or after hears.
  async tellRoom(owner, extra = []) {
    const users = await this.users();
    for (const l of new Set([...this.members(owner, users), ...extra, owner])) await this.sendState(l);
  }

  // Someone came online or went away: their mutual connections' pages hear.
  // So do the people in any room they're in (who may not be connected to them).
  async tellConnections(login) {
    const users = await this.users();
    const told = new Set();
    for (const [l, u] of Object.entries(users)) {
      if (u.list.includes(login) && users[login]?.list.includes(l)) told.add(l);
    }
    for (const r of this.roomsFor(login, users)) for (const m of r.members) if (m.login !== login) told.add(m.login);
    for (const l of told) await this.sendState(l);
  }

  // ===== Streamer View =======================================================================

  // Is one of their OBS docks connected and sharing what it shows?
  viewing(login) {
    return this.sockets(login).some((w) => w.deserializeAttachment()?.viewer);
  }

  async setView(ws, who, raw) {
    // null: the streamer switched sharing off in Settings.
    if (raw === null) {
      if (!who.viewer) return;
      ws.serializeAttachment({ ...who, viewer: false });
      if (this.viewing(who.login)) return; // another of their docks still shares
      await this.ctx.storage.delete(`v:${who.login}`);
      return this.tellView(who.login, null);
    }
    const v = cleanView(raw);
    if (!v) return;
    if (!who.viewer) ws.serializeAttachment({ ...who, viewer: true });
    await this.ctx.storage.put(`v:${who.login}`, v);
    await this.tellView(who.login, v);
  }

  // Their mutual connections who are online hear (nothing while they're set to Offline). What's
  // been said to the streamer is in it for their mods only (viewFor).
  async tellView(login, v) {
    const users = await this.users();
    if (users[login]?.status === "offline") v = null;
    for (const l of users[login]?.list || []) {
      if (users[l]?.list.includes(login)) this.sendTo(l, { t: "view", owner: login, v: v && viewFor(v, login, l, users) });
    }
  }

  // ===== Mod tools ===========================================================================
  // A mod asks the streamer's own dock to do something only the streamer's Twitch sign-in may
  // do: start a raid (the streamer OKs it there), refund or complete a channel points
  // redemption, or turn a chat mode on or off. The relay only passes it on, between two mutual
  // connections where the asker's panel says (from Twitch) they mod that channel; the
  // streamer's dock asks Twitch again before doing anything. The dock's answer goes back the
  // same way, and what Mod tools shows (recent redemptions, chat modes, a raid on its way) is
  // kept here for the streamer's mods.

  // Is asker one of owner's mods, as far as the relay can tell? The mod's panel says so
  // (modFor), and once the streamer's dock has sent its own list from Twitch (mods), that
  // has to agree: a connection can't just claim to mod there. (A dock from before "mods"
  // hasn't sent one; then the mod's word stands, as it used to.)
  modsFor(users, owner, asker) {
    const a = users[asker], o = users[owner];
    return !!(a && o && owner !== asker && a.list.includes(owner) && o.list.includes(asker) && (a.modFor || []).includes(owner) && (!Array.isArray(o.mods) || o.mods.includes(asker)));
  }

  async tool(ws, who, m) {
    const to = String(m.to || "").toLowerCase();
    const id = String(m.id || "").slice(0, 40);
    const a = String(m.a || "");
    if (!id || !TOOL_ACTIONS.includes(a)) return;
    const no = (say) => this.send(ws, { t: "toolDone", from: to, id, ok: false, say });
    if (!this.modsFor(await this.users(), to, who.login)) return no(`Mod tools work for channels you mod, with someone you've added and who's added you.`);
    if (!this.reachable(to)) return no(`${to}'s dock isn't open right now, so this can't run.`);
    this.sendTo(to, { t: "tool", from: who.login, id, a, x: cleanToolArgs(m.x) });
  }

  async toolDone(who, m) {
    const to = String(m.to || "").toLowerCase();
    if (!this.modsFor(await this.users(), who.login, to)) return;
    this.sendTo(to, { t: "toolDone", from: who.login, id: String(m.id || "").slice(0, 40), ok: !!m.ok, say: String(m.say || "").slice(0, MAX_LEN * 2) });
  }

  async setTools(login, raw) {
    const s = cleanTools(raw);
    if (!s) return;
    // Kept: the picture a mod's panel opens with. Not kept: who followed, subscribed, cheered
    // or raided, the words of messages AutoMod is holding, and the mod log (who was banned or
    // timed out, and why); those only go to the mods who are there right now (a panel opening
    // later asks the dock afresh, see toolsGet).
    await this.ctx.storage.put(`tl:${login}`, { ...s, acts: [], held: [], log: [] });
    if (s.stats) await this.keepStats(login, s.stats);
    const users = await this.users();
    for (const l of users[login]?.list || []) if (this.modsFor(users, login, l)) this.sendTo(l, { t: "tools", owner: login, s });
  }

  async toolsGet(ws, who, owner) {
    owner = String(owner || "").toLowerCase();
    if (!this.modsFor(await this.users(), owner, who.login)) return;
    const s = this.isOnline(owner) ? (await this.ctx.storage.get(`tl:${owner}`)) || null : null;
    this.send(ws, { t: "tools", owner, s });
    // The parts that aren't kept here (activity, held messages, the mod log): their dock sends them again.
    if (s) this.sendTo(owner, { t: "toolsWant" });
    // Their numbers, even while they're away: the last stream's, kept here.
    const stats = await this.ctx.storage.get(`st:${owner}`);
    if (stats) this.send(ws, { t: "stats", owner, s: stats });
  }

  // The streamer's dock sends its numbers on their own (once a minute while live, and once
  // when it opens), so mods have them even when custom chat isn't running.
  async setStats(login, raw) {
    const s = cleanStats(raw);
    if (!s) return;
    const old = await this.ctx.storage.get(`st:${login}`);
    if (JSON.stringify(old) === JSON.stringify(s)) return;
    await this.keepStats(login, s);
    const users = await this.users();
    for (const l of users[login]?.list || []) if (this.modsFor(users, login, l)) this.sendTo(l, { t: "stats", owner: login, s });
  }

  // The latest numbers are one record, written over as the stream goes. When the next stream's
  // come in, the finished one's are put away under the time it began, so they show again on
  // its past broadcast (Alex, 2026-12-25). Counts only, no names, for as long as Twitch keeps
  // a past broadcast at most (NOTE_MS).
  async keepStats(login, s) {
    const old = await this.ctx.storage.get(`st:${login}`);
    const began = Date.parse(old?.stream);
    if (began > 0 && old.stream !== s.stream) {
      await this.ctx.storage.put(`sh:${login}:${pad13(began)}`, { ...old, live: false, now: 0 });
      await this.dropOldStats(login);
    }
    await this.ctx.storage.put(`st:${login}`, s);
  }
  async dropOldStats(login) {
    const old = await this.ctx.storage.list({ prefix: `sh:${login}:`, end: `sh:${login}:${pad13(Date.now() - NOTE_MS)}`, limit: 100 });
    if (old.size) await this.ctx.storage.delete([...old.keys()]);
  }

  // One past stream's numbers, for its past broadcast: the stream that began nearest to `at`
  // (ms), a few minutes either way. Only for that streamer's mods, as with the latest ones.
  async statsAt(ws, who, m) {
    const owner = String(m.owner || "").toLowerCase();
    const at = Number(m.at) || 0;
    if (!/^[a-z0-9_]{1,25}$/.test(owner) || !(at > 0) || !this.modsFor(await this.users(), owner, who.login)) return;
    await this.dropOldStats(owner);
    const kept = await this.ctx.storage.list({ start: `sh:${owner}:${pad13(at - SAME_STREAM_MS)}`, end: `sh:${owner}:${pad13(at + SAME_STREAM_MS + 1)}`, limit: 50 });
    const off = (s) => Math.abs(Date.parse(s.stream) - at);
    const s = [await this.ctx.storage.get(`st:${owner}`), ...kept.values()].filter((x) => x && off(x) <= SAME_STREAM_MS).sort((a, b) => off(a) - off(b))[0] || null;
    this.send(ws, { t: "statsPast", owner, at, s });
  }

  // Your favorite emotes, from your own side panel in Chrome to your own chat dock in OBS.
  // Passed along to your own pages only, and never stored.
  favs(ws, login, m) {
    const out = m.t === "favsGet" ? { t: "favsGet" } : { t: "favs", list: cleanFavs(m.list) };
    for (const other of this.sockets(login, ws)) this.send(other, out);
  }

  // ===== Feedback and problem reports ========================================================

  async feedback(ws, who, m) {
    const text = String(m.text || "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").trim().slice(0, MAX_FEEDBACK_LEN);
    if (!text) return;
    const at = Date.now();
    await this.ctx.storage.put(`fb:${String(at).padStart(15, "0")}${Math.random().toString(36).slice(2, 6)}`, { from: who.login, text, at, mode: String(m.mode || "").slice(0, 10), build: String(m.build || "").slice(0, 12) });
    const all = await this.ctx.storage.list({ prefix: "fb:" });
    if (all.size > MAX_REPORTS) await this.ctx.storage.delete([...all.keys()].slice(0, all.size - MAX_REPORTS));
    this.send(ws, { t: "thanks" });
    await this.newReport();
  }

  async oops(who, m) {
    const now = Date.now();
    this.oopsRate ||= new Map(); // kept in memory: a rough limit is enough
    const r = this.oopsRate.get(who.login);
    if (r && now - r.from < 3600000 && r.n >= OOPS_PER_HOUR) return;
    this.oopsRate.set(who.login, r && now - r.from < 3600000 ? { from: r.from, n: r.n + 1 } : { from: now, n: 1 });
    const msg = String(m.msg || "").slice(0, 300);
    const where = String(m.where || "").slice(0, 200);
    if (!msg) return;
    const key = `oops:${hashOf(`${msg}|${where}`)}`;
    const was = await this.ctx.storage.get(key);
    const o = was || { msg, where, first: now, count: 0, logins: [] };
    o.count++;
    o.last = now;
    o.mode = String(m.mode || "").slice(0, 10);
    o.build = String(m.build || "").slice(0, 12);
    if (!o.logins.includes(who.login)) o.logins = [...o.logins, who.login].slice(-10);
    await this.ctx.storage.put(key, o);
    // A month after it last happened, an error is forgotten; and only so many kinds are kept.
    const all = [...(await this.ctx.storage.list({ prefix: "oops:" })).entries()];
    const old = all.filter(([, v]) => now - v.last > OOPS_KEEP_MS).map(([k]) => k);
    const extra = all.filter(([, v]) => now - v.last <= OOPS_KEEP_MS).sort((a, b) => a[1].last - b[1].last).slice(0, Math.max(0, all.length - old.length - MAX_REPORTS)).map(([k]) => k);
    if (old.length + extra.length) await this.ctx.storage.delete([...old, ...extra]);
    if (!was) await this.newReport(); // a new kind of error; the same one again isn't news
  }

  async newReport() {
    const owner = this.owner();
    if (!owner) return;
    await this.ctx.storage.put("reportsNew", ((await this.ctx.storage.get("reportsNew")) || 0) + 1);
    if (this.isOnline(owner)) await this.sendState(owner);
  }

  // The two public forms (agree, join) need no sign-in, so anything could post to them: a
  // flood would push real agreements out of the newest MAX_AGREEMENTS. A few an hour from
  // one address, and a ceiling for everyone together. Counted in memory only (the address
  // is never stored), so it starts again when the hub wakes; rough is enough.
  publicLimit(req) {
    const now = Date.now();
    this.publicPosts ||= new Map();
    for (const [k, times] of this.publicPosts) if (!times.some((t) => now - t < 3600000)) this.publicPosts.delete(k);
    const recent = (k) => (this.publicPosts.get(k) || []).filter((t) => now - t < 3600000);
    const ip = req.headers.get("CF-Connecting-IP") || "?";
    const mine = recent(ip), all = recent("*");
    if (mine.length >= PUBLIC_POSTS_PER_HOUR || all.length >= PUBLIC_POSTS_ALL_PER_HOUR) return false;
    this.publicPosts.set(ip, [...mine, now]);
    this.publicPosts.set("*", [...all, now]);
    return true;
  }

  // A tester agreeing to the tester agreement (see "Tester agreements" at the top).
  async agree(req) {
    const origin = req.headers.get("Origin") || "";
    const headers = { "content-type": "application/json", "cache-control": "no-store", vary: "Origin" };
    if (AGREE_ORIGINS.test(origin)) headers["access-control-allow-origin"] = origin;
    const out = (status, body) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
    if (!AGREE_ORIGINS.test(origin)) return out(403, { error: "Not from StreamSpace" });
    if (req.method === "OPTIONS") {
      headers["access-control-allow-methods"] = "POST";
      headers["access-control-allow-headers"] = "content-type";
      return out(204, null);
    }
    if (req.method !== "POST") return out(405, { error: "POST only" });
    if (!this.publicLimit(req)) return out(429, { error: "Too many at once. Try again in a while." });
    let b;
    try {
      b = JSON.parse((await req.text()).slice(0, 2000));
    } catch {
      return out(400, { error: "Not JSON" });
    }
    const clean = (v, n) => String(v || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
    const name = clean(b.name, 40).replace(/^@/, "");
    if (!name) return out(400, { error: "Which name?" });
    const at = Date.now();
    const rec = {
      name,
      where: clean(b.where, 20),
      version: clean(b.version, 20),
      build: clean(b.build, 20),
      at,
      country: clean(req.cf && req.cf.country, 4),
      from: origin.startsWith("chrome-extension:") ? "extension" : origin.replace(/^https?:\/\//, ""),
    };
    await this.ctx.storage.put(`agree:${String(at).padStart(15, "0")}${Math.random().toString(36).slice(2, 6)}`, rec);
    const all = await this.ctx.storage.list({ prefix: "agree:" });
    if (all.size > MAX_AGREEMENTS) await this.ctx.storage.delete([...all.keys()].slice(0, all.size - MAX_AGREEMENTS));
    const owner = this.owner();
    if (owner) {
      await this.ctx.storage.put("reportsNew", ((await this.ctx.storage.get("reportsNew")) || 0) + 1);
      if (this.isOnline(owner)) await this.sendState(owner);
    }
    return out(200, { ok: true, at });
  }

  // The testers' download: the website sends the key a tester typed. With the right key it gets
  // the list of files back ({ key }), then each file itself ({ key, file }). The files live in the
  // relay's own storage (TESTER_FILES: "list" plus "file:<name>", uploaded with
  // relay/put-tester-files.sh), so there is no outside link to share or leak, and no Dropbox name
  // on it. The key is a secret (DOWNLOAD_KEY: npx wrangler@3 secret put ...), never in the code,
  // since the website's code is public. Nothing is stored: not the key tried, not who asked. Ten tries an hour from one
  // address (counted in memory, the address is never saved), apart from the forms' own limit so
  // guessing can't lock the agreement form.
  async download(req) {
    const origin = req.headers.get("Origin") || "";
    const headers = { "content-type": "application/json", "cache-control": "no-store", vary: "Origin" };
    if (AGREE_ORIGINS.test(origin)) headers["access-control-allow-origin"] = origin;
    const out = (status, body) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
    if (!AGREE_ORIGINS.test(origin)) return out(403, { error: "Not from StreamSpace" });
    if (req.method === "OPTIONS") {
      headers["access-control-allow-methods"] = "POST";
      headers["access-control-allow-headers"] = "content-type";
      return out(204, null);
    }
    if (req.method !== "POST") return out(405, { error: "POST only" });
    const key = String(this.env.DOWNLOAD_KEY || "");
    const list = this.env.TESTER_FILES ? await this.env.TESTER_FILES.get("list", "json").catch(() => null) : null;
    if (!key || !Array.isArray(list) || !list.length) return out(503, { error: "The download isn't set up yet." });
    const now = Date.now(), ip = req.headers.get("CF-Connecting-IP") || "?";
    this.keyTries ||= new Map();
    for (const [k, times] of this.keyTries) if (!times.some((t) => now - t < 3600000)) this.keyTries.delete(k);
    const mine = (this.keyTries.get(ip) || []).filter((t) => now - t < 3600000);
    if (mine.length >= DOWNLOAD_TRIES_PER_HOUR) return out(429, { error: "Too many tries. Try again in an hour." });
    this.keyTries.set(ip, [...mine, now]);
    let b;
    try {
      b = JSON.parse((await req.text()).slice(0, 500));
    } catch {
      return out(400, { error: "Not JSON" });
    }
    // Compared as hashes, so how long the check takes says nothing about the key.
    const hash = async (v) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(v || "").trim())));
    const [a, c] = await Promise.all([hash(b.key), hash(key)]);
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ c[i];
    if (diff) return out(403, { error: "That key isn't right." });
    this.keyTries.delete(ip);
    if (b.file == null) {
      // The Chrome Web Store page (unlisted) sits behind the same key, kept in storage as
      // "storeLink" (npx wrangler@3 kv key put --binding TESTER_FILES storeLink "<link>"), never in
      // the website's public code. Only a real Chrome Web Store address is handed out.
      const store = String((await this.env.TESTER_FILES.get("storeLink").catch(() => "")) || "").trim();
      const ok = /^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore)\//.test(store);
      return out(200, { ok: true, files: list.map((f) => ({ name: f.name, size: f.size })), ...(ok ? { store } : {}) });
    }
    const f = list.find((x) => x.name === b.file);
    const bytes = f && (await this.env.TESTER_FILES.get("file:" + f.name, "arrayBuffer"));
    if (!bytes) return out(404, { error: "No such file." });
    headers["content-type"] = f.type || "application/octet-stream";
    headers["content-disposition"] = `attachment; filename="${f.name.replace(/[^\w. -]/g, "")}"`;
    return new Response(bytes, { status: 200, headers });
  }

  // Someone asking to be a tester, from the website (see "Tester requests" at the top).
  async join(req) {
    const origin = req.headers.get("Origin") || "";
    const headers = { "content-type": "application/json", "cache-control": "no-store", vary: "Origin" };
    if (AGREE_ORIGINS.test(origin)) headers["access-control-allow-origin"] = origin;
    const out = (status, body) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
    if (!AGREE_ORIGINS.test(origin)) return out(403, { error: "Not from StreamSpace" });
    if (req.method === "OPTIONS") {
      headers["access-control-allow-methods"] = "POST";
      headers["access-control-allow-headers"] = "content-type";
      return out(204, null);
    }
    if (req.method !== "POST") return out(405, { error: "POST only" });
    if (!this.publicLimit(req)) return out(429, { error: "Too many at once. Try again in a while." });
    let b;
    try {
      b = JSON.parse((await req.text()).slice(0, 2000));
    } catch {
      return out(400, { error: "Not JSON" });
    }
    const clean = (v, n) => String(v || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
    const name = clean(b.name, 40).replace(/^@/, "");
    const role = JOIN_ROLES.includes(b.role) ? b.role : "";
    if (!name || !role) return out(400, { error: "Which name and role?" });
    const at = Date.now();
    const rec = { name, role, at, country: clean(req.cf && req.cf.country, 4), from: origin.replace(/^https?:\/\//, "") };
    await this.ctx.storage.put(`join:${String(at).padStart(15, "0")}${Math.random().toString(36).slice(2, 6)}`, rec);
    const all = await this.ctx.storage.list({ prefix: "join:" });
    if (all.size > MAX_JOINS) await this.ctx.storage.delete([...all.keys()].slice(0, all.size - MAX_JOINS));
    const owner = this.owner();
    if (owner) {
      await this.ctx.storage.put("reportsNew", ((await this.ctx.storage.get("reportsNew")) || 0) + 1);
      if (this.isOnline(owner)) await this.sendState(owner);
    }
    return out(200, { ok: true, at });
  }

  async reports(ws, who) {
    const owner = this.owner();
    if (!owner || who.login !== owner) return;
    const feedback = [...(await this.ctx.storage.list({ prefix: "fb:", reverse: true, limit: 100 })).values()];
    const oops = [...(await this.ctx.storage.list({ prefix: "oops:" })).values()].sort((a, b) => b.last - a.last).slice(0, 100);
    const agreements = [...(await this.ctx.storage.list({ prefix: "agree:", reverse: true, limit: 300 })).values()];
    const joins = [...(await this.ctx.storage.list({ prefix: "join:", reverse: true, limit: 300 })).values()];
    this.send(ws, { t: "reports", feedback, oops, agreements, joins });
    if ((await this.ctx.storage.get("reportsNew")) || 0) {
      await this.ctx.storage.put("reportsNew", 0);
      await this.sendState(owner);
    }
  }

  // ===== Invite links ========================================================================

  async makeInvite(ws, who) {
    const user = (await this.ctx.storage.get(`u:${who.login}`)) || { list: [] };
    const now = Date.now();
    const keep = []; // links still within their week (used or not)
    let open = 0;
    for (const code of user.invites || []) {
      const inv = await this.ctx.storage.get(`inv:${code}`);
      if (inv && now - inv.at < INVITE_MS) {
        keep.push(code);
        if (!inv.used) open++;
      } else await this.ctx.storage.delete(`inv:${code}`);
    }
    if (open >= MAX_OPEN_INVITES) return this.send(ws, { t: "error", why: `You have ${MAX_OPEN_INVITES} invite links nobody has used yet. Each one runs out after a week` });
    let code = inviteCode();
    while (await this.ctx.storage.get(`inv:${code}`)) code = inviteCode();
    await this.ctx.storage.put(`inv:${code}`, { from: who.login, at: now, used: null });
    user.invites = [...keep, code];
    await this.ctx.storage.put(`u:${who.login}`, user);
    this.send(ws, { t: "invite", code, expires: now + INVITE_MS });
  }

  // Who made an invite link, while it can still be used ("" if it can't).
  async inviter(code) {
    code = String(code || "").toLowerCase();
    if (!INVITE_RE.test(code)) return "";
    const inv = await this.ctx.storage.get(`inv:${code}`);
    return inv && !inv.used && Date.now() - inv.at < INVITE_MS ? inv.from : "";
  }

  async redeem(ws, who, code) {
    const fail = (detail) => this.send(ws, { t: "error", why: "invite", detail });
    code = String(code || "").toLowerCase();
    const inv = INVITE_RE.test(code) ? await this.ctx.storage.get(`inv:${code}`) : null;
    if (!inv || Date.now() - inv.at >= INVITE_MS) return fail("That invite link has run out, or isn't quite right. Ask for a new one.");
    if (inv.used) return inv.used.by === who.login ? this.send(ws, { t: "redeemed", from: inv.from }) : fail("That invite link has already been used. Ask for a new one.");
    if (inv.from === who.login) return fail("That's your own invite link. Send it to the person you want to connect with.");
    // Top 8, on both sides, before anything changes.
    const owner = this.owner();
    const a = await this.allowList();
    const [me, them] = await Promise.all([this.ctx.storage.get(`u:${who.login}`), this.ctx.storage.get(`u:${inv.from}`)]);
    const full = (login, u, other) => !!owner && login !== owner && !(u?.list || []).includes(other) && (u?.list || []).filter((l) => l !== owner).length >= this.limitOf(login, a);
    if (full(who.login, me, inv.from)) return this.send(ws, { t: "error", why: "topeight", limit: this.limitOf(who.login, a), owner });
    if (full(inv.from, them, who.login)) return fail(`${inv.from}'s list is full, so they can't add anyone else right now.`);
    inv.used = { by: who.login, at: Date.now() };
    await this.ctx.storage.put(`inv:${code}`, inv);
    await this.setConnection(who.login, inv.from, true);
    await this.setConnection(inv.from, who.login, true);
    this.send(ws, { t: "redeemed", from: inv.from });
    this.sendTo(inv.from, { t: "invited", login: who.login });
  }

  async setConnection(login, other, on) {
    other = String(other || "").toLowerCase();
    if (!/^[a-z0-9_]{2,25}$/.test(other) || other === login) return;
    // The owner is everyone's first connection: only the allow list can end it.
    const owner = this.owner();
    if (!on && owner && (login === owner || other === owner) && (await this.allowList()).logins.includes(login === owner ? other : login)) {
      return this.sendTo(login, { t: "error", why: login === owner ? "Take them off the allow list to remove them" : `${owner} is everyone's first connection` });
    }
    const user = (await this.ctx.storage.get(`u:${login}`)) || { list: [] };
    if (on && owner && login !== owner && !user.list.includes(other)) {
      const limit = this.limitOf(login, await this.allowList());
      if (user.list.filter((l) => l !== owner).length >= limit) return this.sendTo(login, { t: "error", why: "topeight", limit, owner });
    }
    user.list = on ? [...new Set([...user.list, other])] : user.list.filter((l) => l !== other);
    if (!on && user.top8) user.top8 = { picks: user.top8.picks.filter((l) => l !== other), out: user.top8.out.filter((l) => l !== other) };
    await this.ctx.storage.put(`u:${login}`, user);
    await this.tellRoom(login, [other]);
    await this.tellRoom(other, [login]);
  }

  // ===== Setups ==============================================================================

  // Someone's pins, phrases, switches and module layout, kept on their account once they've
  // turned that on. POST /api/setup { token, do, ... } from the extension's background:
  //   get { since, for }        what's changed since that rev (all of it, unless "for" is the
  //                             login it was last asked as): { on, login, rev, at, keys }
  //   put { rev, keys, start }  save these ({ name: value }, null: gone). rev is the one they
  //                             last saw: if another computer has saved since, the answer is
  //                             { stale: true } and nothing is kept, so they get that first.
  //                             start turns it on. Without it nothing is saved for someone who
  //                             has it off, so an old computer can't bring back a deleted setup.
  //   off {}                    turn it off: the copy here is deleted. Each computer keeps its own.
  // Kept as "setup:<Twitch id>" { rev, at, used, keys: { name: { v, rev } } }: by the id and not
  // the name, so whoever takes over an old Twitch name can't get at it.
  async setup(req) {
    const origin = req.headers.get("Origin") || "";
    const headers = { "content-type": "application/json", "cache-control": "no-store", vary: "Origin" };
    const out = (status, body) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
    if (!AGREE_ORIGINS.test(origin)) return out(403, { error: "Not from StreamSpace" });
    headers["access-control-allow-origin"] = origin;
    if (req.method === "OPTIONS") {
      headers["access-control-allow-methods"] = "POST";
      headers["access-control-allow-headers"] = "content-type";
      return out(204, null);
    }
    if (req.method !== "POST") return out(405, { error: "POST only" });
    let b;
    try {
      const text = await req.text();
      if (text.length > MAX_SETUP + 5000) return out(413, { error: "Too much to keep" });
      b = JSON.parse(text);
    } catch {
      return out(400, { error: "Not JSON" });
    }
    if (!b || typeof b !== "object") return out(400, { error: "Not JSON" });
    let who;
    try {
      who = await this.tokenOwner(b.token);
    } catch {
      return out(503, { error: "Twitch didn't answer" });
    }
    if (!who) return out(401, { error: "Sign in again" });
    const allow = await this.allowList();
    if (allow && who.login !== this.owner() && !allow.logins.includes(who.login)) return out(403, { error: "Not on the allow list" });
    const now = Date.now();
    this.setupAsks ||= new Map();
    for (const [k, times] of this.setupAsks) if (!times.some((t) => now - t < 3600000)) this.setupAsks.delete(k);
    const asked = (this.setupAsks.get(who.user_id) || []).filter((t) => now - t < 3600000);
    if (asked.length >= SETUP_ASKS_PER_HOUR) return out(429, { error: "Too many at once. Try again in a while." });
    this.setupAsks.set(who.user_id, [...asked, now]);
    await this.sweepSetups(now);

    const key = `setup:${who.user_id}`;
    const login = who.login;
    if (b.do === "off") {
      await this.ctx.storage.delete(key);
      return out(200, { on: false, login });
    }
    const had = await this.ctx.storage.get(key);
    if (b.do === "get") {
      if (!had) return out(200, { on: false, login });
      if (now - had.used > 24 * 60 * 60 * 1000) await this.ctx.storage.put(key, { ...had, used: now });
      const since = b.for === login && Number.isInteger(b.since) && b.since <= had.rev ? b.since : 0;
      const keys = Object.fromEntries(Object.entries(had.keys).filter(([, x]) => x.rev > since).map(([k, x]) => [k, x.v]));
      return out(200, { on: true, login, rev: had.rev, at: had.at, keys });
    }
    if (b.do !== "put" || !b.keys || typeof b.keys !== "object") return out(400, { error: "What should happen?" });
    if (!had && b.start !== true) return out(200, { on: false, login });
    if (had && b.rev !== had.rev) return out(200, { on: true, login, stale: true });
    const rev = (had?.rev || 0) + 1;
    const keys = { ...had?.keys };
    for (const k of SETUP_KEYS) if (Object.hasOwn(b.keys, k)) keys[k] = { v: b.keys[k] ?? null, rev };
    if (JSON.stringify(keys).length > MAX_SETUP) return out(413, { error: "Too much to keep" });
    await this.ctx.storage.put(key, { rev, at: now, used: now, keys });
    return out(200, { on: true, login, rev, at: now });
  }

  // Whose sign-in this is: { login, user_id }, or null when Twitch says it isn't good (or it
  // isn't StreamSpace's). Throws when Twitch can't say right now.
  async tokenOwner(token) {
    if (this.env.DEV_AUTH === "1" && /^dev:[a-z0-9_]+$/.test(token || "")) return { login: token.slice(4), user_id: token.slice(4) }; // (see auth)
    if (typeof token !== "string" || !token) return null;
    const r = await fetch("https://id.twitch.tv/oauth2/validate", { headers: { Authorization: `OAuth ${token}` } });
    if (!r.ok && r.status !== 401) throw new Error("Twitch didn't answer");
    const j = r.ok ? await r.json() : null;
    return j?.login && j.user_id && j.client_id === this.env.TWITCH_CLIENT_ID ? j : null;
  }

  // Setups nobody has used in a year go. Looked for once a day at most.
  async sweepSetups(now) {
    if (now - (this.setupsSwept || 0) < 24 * 60 * 60 * 1000) return;
    this.setupsSwept = now;
    const old = [...(await this.ctx.storage.list({ prefix: "setup:" }))].filter(([, s]) => now - s.used > SETUP_KEEP_MS).map(([k]) => k);
    for (let i = 0; i < old.length; i += 100) await this.ctx.storage.delete(old.slice(i, i + 100));
  }

  // ===== Delete my data ======================================================================

  // Everything the relay holds about one person, deleted when they ask (forget { confirm:
  // their own login }, so it can't happen by accident): their account (connections, groups,
  // status, roles, room, the channels they mod), their place on everyone else's lists and
  // groups, every question, answer and message they sent or were sent, private chats, what
  // they said in other people's rooms, their chat notes and stream log, flagged lines, invite
  // links, stream stats, Mod tools picture, saved setup, feedback, and their name on problem reports and
  // on the asking-to-join list. Notes on people: the ones they wrote, the ones on their own
  // channel, and the ones about them. Then every page of theirs is signed out.
  // What stays: their place on the allow list (the owner's own list of who may sign in, so
  // they can come back and start fresh) and the tester agreement they typed (the record that
  // they agreed). Those are removed by email.
  async forget(ws, who, m) {
    const login = who.login;
    if (String(m.confirm || "").toLowerCase() !== login) return this.send(ws, { t: "error", why: "Type your Twitch name to confirm" });
    const users = await this.users();
    const mine = users[login] || { list: [] };
    // Whoever's page shows them now hears: connections either way, and the rooms they're in.
    const told = new Set(mine.list);
    for (const r of this.roomsFor(login, users)) for (const x of r.members) told.add(x.login);
    const gone = [`u:${login}`, `s:${login}`, `st:${login}`, `v:${login}`, `tl:${login}`, `setup:${who.id}`, ...(mine.invites || []).map((c) => `inv:${c}`)];
    for (const [l, u] of Object.entries(users)) {
      if (l === login) continue;
      const tagged = Object.values(u.tags || {}).some((t) => Array.isArray(t) && t.includes(login));
      const listed = (u.mods || []).includes(login) || (u.modFor || []).includes(login) || (u.vips || []).includes(login) || (u.team || []).includes(login);
      const topped = !!(u.top8?.picks.includes(login) || u.top8?.out.includes(login));
      if (!u.list.includes(login) && !tagged && !listed && !topped) continue;
      if (topped) u.top8 = { picks: u.top8.picks.filter((x) => x !== login), out: u.top8.out.filter((x) => x !== login) };
      u.list = u.list.filter((x) => x !== login);
      if (u.mods) u.mods = u.mods.filter((x) => x !== login);
      if (u.modFor) u.modFor = u.modFor.filter((x) => x !== login);
      if (u.vips) u.vips = u.vips.filter((x) => x !== login);
      if (u.team) u.team = u.team.filter((x) => x !== login);
      for (const [tag, people] of Object.entries(u.tags || {})) {
        const left = Array.isArray(people) ? people.filter((x) => x !== login) : [];
        if (left.length) u.tags[tag] = left;
        else delete u.tags[tag];
      }
      await this.ctx.storage.put(`u:${l}`, u);
      told.add(l);
    }
    const each = async (prefix, fn) => {
      for (const [k, v] of await this.ctx.storage.list({ prefix })) await fn(k, v);
    };
    await each(`sh:${login}:`, (k) => gone.push(k)); // each past stream's numbers
    await each("q:", (k, q) => (q.from === login || q.to === login) && gone.push(k));
    await each("t:&", (k) => k.slice(3).split("+").includes(login) && gone.push(k)); // the shared threads they were in
    await each("m:", (k, msg) => {
      const owner = k.slice(2, k.indexOf(":", 2));
      const theirs = owner === login || owner === `~${login}` || owner === `%${login}` || ((owner.startsWith("@") || owner.startsWith("&")) && owner.slice(1).split("+").includes(login));
      if (theirs || msg.from === login) gone.push(k);
    });
    const notes = new Set();
    const feedGone = [];
    const eachNote = async (k, n) => {
      if (n.from === login || (n.feed && n.channel === login)) {
        notes.add(k);
        gone.push(k);
        if (n.feed) feedGone.push(n);
      } else if (n.only?.includes(login) || n.to === login || n.reFrom === login || n.root === login || n.seen?.includes(login) || n.passed?.includes(login) || (n.answers && Object.hasOwn(n.answers, login)) || (n.reacts && Object.hasOwn(n.reacts, login))) {
        // Someone else's stream log entry that went to them: it stays theirs, without the
        // name, and without what this person answered, their seen mark or a quote of theirs.
        const answers = n.answers && { ...n.answers };
        if (answers) delete answers[login];
        const reacts = n.reacts && { ...n.reacts };
        if (reacts) delete reacts[login];
        await this.ctx.storage.put(k, {
          ...n,
          ...(n.only ? { only: n.only.filter((x) => x !== login) } : {}),
          ...(n.to === login ? { to: "" } : {}),
          ...(answers ? { answers } : {}),
          ...(reacts ? { reacts } : {}),
          ...(Array.isArray(n.passed) ? { passed: n.passed.filter((x) => x !== login) } : {}),
          ...(Array.isArray(n.seen) ? { seen: n.seen.filter((x) => x !== login) } : {}),
          ...(n.reFrom === login ? { reFrom: "", reBody: "" } : {}),
          ...(n.root === login ? { root: "" } : {}), // (then only whoever wrote the reply has it)
        });
      }
    };
    await each("n:", eachNote);
    await each("g:", eachNote);
    await each("lg:", (k, r) => (r.from === login || notes.has(r.key)) && gone.push(k));
    const personNotesGone = [];
    await each("pn:", (k, n) => {
      if (n.from !== login && n.channel !== login && n.chatter !== login) return;
      gone.push(k);
      personNotesGone.push(n);
    });
    await each("p:", (k, f) => (f.from === login || f.to === login) && gone.push(k));
    await each("f:", (k, f) => f.from === login && gone.push(k));
    await each("fb:", (k, f) => f.from === login && gone.push(k));
    await each("oops:", async (k, o) => {
      if (o.logins?.includes(login)) await this.ctx.storage.put(k, { ...o, logins: o.logins.filter((x) => x !== login) });
    });
    const allow = await this.ctx.storage.get("allow");
    if (allow?.asks?.[login]) {
      delete allow.asks[login];
      await this.ctx.storage.put("allow", allow);
    }
    for (let i = 0; i < gone.length; i += 100) await this.ctx.storage.delete(gone.slice(i, i + 100)); // storage takes 128 keys at a time
    // Signed out everywhere (the DM listener too). Their pages forget the sign-in when they
    // hear "forgotten", so nothing of theirs can come straight back.
    for (const w of this.ctx.getWebSockets()) {
      if (w.deserializeAttachment()?.login !== login) continue;
      w.serializeAttachment({});
      this.send(w, { t: "forgotten" });
      try {
        w.close(4005, "data deleted");
      } catch {}
    }
    told.delete(login);
    for (const n of feedGone) for (const l of noteSeers(n, users)) if (l !== login) this.sendTo(l, { t: "unfeed", channel: n.channel, id: n.id });
    for (const n of personNotesGone) for (const l of new Set([...channelMods(n.channel, users), n.from])) if (l !== login) this.sendTo(l, { t: "unpnote", channel: n.channel, chatter: n.chatter, from: n.from });
    for (const l of told) if (this.isOnline(l)) await this.sendState(l);
    if (this.owner() && this.isOnline(this.owner())) await this.sendState(this.owner());
  }

  async setTag(login, m) {
    const tag = clean(m.tag).slice(0, MAX_TAG_LEN);
    const other = String(m.login || "").toLowerCase();
    if (!tag || !/^[a-z0-9_]{2,25}$/.test(other)) return;
    const user = (await this.ctx.storage.get(`u:${login}`)) || { list: [] };
    const tags = user.tags || {};
    if (!Array.isArray(tags[tag]) && Object.keys(tags).length >= MAX_TAGS) return;
    const members = new Set(group(tags, tag));
    m.on ? members.add(other) : members.delete(other);
    if (members.size) tags[tag] = [...members];
    else delete tags[tag];
    const before = this.members(login, await this.users());
    user.tags = tags;
    await this.ctx.storage.put(`u:${login}`, user);
    if (user.room?.tag === tag) await this.tellRoom(login, [...before, other]);
    else await this.sendState(login);
  }

  async setRoom(login, m) {
    const user = (await this.ctx.storage.get(`u:${login}`)) || { list: [] };
    const before = this.members(login, await this.users());
    const tag = m.tag ? clean(m.tag).slice(0, MAX_TAG_LEN) : "";
    // Ending your mod chat is remembered, so a mod can't start it again behind your back.
    if (!tag && user.room?.tag === MODS_ROOM) user.modChatEnded = true;
    user.room = tag && group(user.tags, tag).length ? { tag } : null;
    if (user.room) delete user.modChatEnded;
    await this.ctx.storage.put(`u:${login}`, user);
    await this.tellRoom(login, before);
  }

  // One of a streamer's mods starts the streamer's mod chat, streamer online or not (Alex,
  // 2026-12-20). Only when the mod is in the streamer's "Your mods" group (filled from Twitch by
  // the streamer's dock) and they've added each other, the streamer has no other room open, and
  // the streamer hasn't ended their mod chat themselves.
  async modChatStart(ws, who, m) {
    const channel = clean(m.channel).slice(0, 25).toLowerCase();
    const users = await this.users();
    const o = users[channel];
    const no = (why) => this.send(ws, { t: "error", why, modChatStart: channel });
    if (!o || channel === who.login) return no("There's no mod chat to start there");
    if (!group(o.tags, MODS_ROOM).includes(who.login) || !o.list.includes(who.login) || !users[who.login]?.list.includes(channel)) {
      return no(`${channel}'s StreamSpace doesn't have you in their mods list yet. It updates the next time they open it`);
    }
    if (o.modChatEnded) return no(`${channel} ended their mod chat. Only they can start it again`);
    if (o.room) return this.sendState(who.login); // already open (or another of their chats is)
    const user = (await this.ctx.storage.get(`u:${channel}`)) || { list: [] };
    user.room = { tag: MODS_ROOM };
    await this.ctx.storage.put(`u:${channel}`, user);
    await this.tellRoom(channel);
  }

  async say(ws, who, m) {
    const owner = String(m.owner || "").toLowerCase();
    const text = String(m.text || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, MAX_SAY_LEN);
    if (!text) return;
    const users = await this.users();
    if (owner.startsWith("~")) return this.crewSay(ws, who, owner, text, users);
    const members = this.members(owner, users);
    if (owner.startsWith("&") && !members.length) {
      const logins = owner.slice(1).split("+");
      const pair = logins.some((a) => logins.some((b) => a < b && users[a] && users[b] && modPair(users, a, b)));
      return this.send(ws, { t: "error", why: pair ? "A thread can't have a streamer and one of their mods in it. Use the group feed, or message them on their own" : "That thread needs three to nine people you're connected with" });
    }
    if (!members.includes(who.login)) return this.send(ws, { t: "error", why: "You're not in that room" });
    if (owner.startsWith("@")) {
      const other = members.find((l) => l !== who.login);
      if (users[other]?.dmsClosed) return this.send(ws, { t: "error", why: `${other} has their DMs closed` });
    }
    this.saidAt ||= {};
    const recent = (this.saidAt[who.login] || []).filter((t) => Date.now() - t < 60000);
    if (recent.length >= MAX_SAYS_PER_MINUTE) return this.send(ws, { t: "error", why: "Slow down a little" });
    this.saidAt[who.login] = [...recent, Date.now()];
    const at = Date.now();
    const msg = { id: `${at.toString(36)}${crypto.randomUUID().slice(0, 4)}`, owner, from: who.login, text, at };
    if (owner.startsWith("&")) {
      // A thread's first words (or its first in a week): everyone in it gets it on their list.
      const isNew = !(await this.ctx.storage.get(`t:${owner}`));
      await this.ctx.storage.put(`t:${owner}`, { at });
      if (isNew) for (const l of members) await this.sendState(l);
    }
    await this.ctx.storage.put(`m:${owner}:${String(at).padStart(15, "0")}:${msg.id}`, msg);
    for (const l of members) this.sendTo(l, { t: "msg", m: msg });
    // A streamer's group chat is said to the streamer too, so it's in their group feed. Their mod
    // chat (the group Twitch fills with their mods) shows there only to the people in it.
    if (!owner.startsWith("@") && !owner.startsWith("&")) await this.feedPut({ id: msg.id, feed: true, kind: "room", channel: owner, from: who.login, to: `#${users[owner].room.tag}`, body: text, at, ...(users[owner].room.tag === MODS_ROOM ? { only: members } : {}) }, users);
    // A direct message: the other person's extension hears, for its chime and toolbar mark.
    if (owner.startsWith("@")) {
      for (const l of members.filter((x) => x !== who.login)) {
        for (const w of this.listeners(l)) this.send(w, { t: "dm", owner, from: who.login, at, status: users[l]?.status || "modding" });
      }
    }
    // A week is plenty: drop older messages in this room.
    const old = [...(await this.ctx.storage.list({ prefix: `m:${owner}:`, limit: 50 }))].filter(([, v]) => at - v.at > WEEK_MS).map(([k]) => k);
    if (old.length) await this.ctx.storage.delete(old);
  }

  // ===== The crew chat =========================================================================
  // Each streamer's mods and connections, talking without the streamer (Alex, 2026-12-20): a
  // room kept as "~<channel>" with the other rooms' messages (a week), said only to the people
  // in it. Never to the streamer, never in their group feed or OBS dock. Who's in it: the
  // channel's mods (from the streamer's own Twitch sign-in) and their mutual connections.
  crew(channel, users) {
    const c = users[channel];
    if (!c) return [];
    const mutual = (c.list || []).filter((l) => users[l]?.list.includes(channel));
    return [...new Set([...mutual, ...(c.mods || []).filter((l) => users[l])])].filter((l) => l !== channel);
  }

  async crewSay(ws, who, owner, text, users) {
    const members = this.crew(owner.slice(1), users);
    if (!members.includes(who.login)) return this.send(ws, { t: "error", why: "You're not in that chat" });
    this.saidAt ||= {};
    const recent = (this.saidAt[who.login] || []).filter((t) => Date.now() - t < 60000);
    if (recent.length >= MAX_SAYS_PER_MINUTE) return this.send(ws, { t: "error", why: "Slow down a little" });
    this.saidAt[who.login] = [...recent, Date.now()];
    const at = Date.now();
    const msg = { id: `${at.toString(36)}${crypto.randomUUID().slice(0, 4)}`, owner, from: who.login, text, at };
    await this.ctx.storage.put(`m:${owner}:${String(at).padStart(15, "0")}:${msg.id}`, msg);
    for (const l of members) this.sendTo(l, { t: "msg", m: msg });
    const old = [...(await this.ctx.storage.list({ prefix: `m:${owner}:`, limit: 50 }))].filter(([, v]) => at - v.at > WEEK_MS).map(([k]) => k);
    if (old.length) await this.ctx.storage.delete(old);
  }

  async crewGet(ws, who, m) {
    const channel = String(m.channel || "").toLowerCase();
    const users = await this.users();
    if (!this.crew(channel, users).includes(who.login)) return this.send(ws, { t: "crewList", channel, list: [], out: true });
    this.send(ws, { t: "crewList", channel, list: await this.recentChat(`~${channel}`) });
  }

  // ===== The mod team's room =====================================================================
  // One room per channel for the streamer's mod team (Alex, 2026-12-28): the streamer, their
  // mods, and the VIPs the streamer has let in one by one (a spouse, say). modTeam below decides,
  // afresh every time, for reading and writing alike. It's quiet: its lines go out as "team",
  // never as a room's "msg", never into the group feed and never to a DM listener, so nothing
  // pops up, counts or chimes for the streamer. Kept a week as "m:%<channel>:…", like any room.
  // ("~<channel>" is the old crew chat, which streamers were promised never to see: not this.)
  async teamSay(ws, who, m) {
    const channel = String(m.channel || "").toLowerCase();
    const text = cleanTo(m.text, MAX_SAY_LEN);
    if (!text) return;
    const members = modTeam(channel, await this.users());
    if (!members.includes(who.login)) return this.send(ws, { t: "error", why: "That room is for the streamer's mod team", team: channel });
    this.saidAt ||= {};
    const recent = (this.saidAt[who.login] || []).filter((t) => Date.now() - t < 60000);
    if (recent.length >= MAX_SAYS_PER_MINUTE) return this.send(ws, { t: "error", why: "Slow down a little", team: channel });
    this.saidAt[who.login] = [...recent, Date.now()];
    const at = Date.now();
    const owner = `%${channel}`;
    const msg = { id: `${at.toString(36)}${crypto.randomUUID().slice(0, 4)}`, from: who.login, text, at };
    await this.ctx.storage.put(`m:${owner}:${String(at).padStart(15, "0")}:${msg.id}`, msg);
    for (const l of members) this.sendTo(l, { t: "team", channel, m: msg });
    const old = [...(await this.ctx.storage.list({ prefix: `m:${owner}:`, limit: 50 }))].filter(([, v]) => at - v.at > WEEK_MS).map(([k]) => k);
    if (old.length) await this.ctx.storage.delete(old);
  }

  // What's been said there, and who's in it. Someone who isn't gets only "out".
  async teamGet(ws, who, m) {
    const channel = String(m.channel || "").toLowerCase();
    const users = await this.users();
    const members = modTeam(channel, users);
    if (!members.includes(who.login)) return this.send(ws, { t: "teamList", channel, list: [], who: [], out: true });
    this.send(ws, { t: "teamList", channel, list: await this.recentChat(`%${channel}`), who: members.map((l) => ({ login: l, ...(l === channel ? { streamer: true } : vipMark(users, channel, l)) })) });
  }

  // The streamer lets one of their VIPs in, or takes them out again. Only their own room, only
  // someone Twitch lists as their VIP.
  async teamVip(ws, who, m) {
    const login = String(m.login || "").toLowerCase();
    const user = (await this.ctx.storage.get(`u:${who.login}`)) || { list: [] };
    if (m.on && !(user.vips || []).includes(login)) return this.send(ws, { t: "error", why: "Only one of your Twitch VIPs can be let in" });
    const before = modTeam(who.login, await this.users());
    user.team = [...new Set([...(user.team || []).filter((l) => l !== login), ...(m.on ? [login] : [])])].sort();
    await this.ctx.storage.put(`u:${who.login}`, user);
    await this.teamMoved(who.login, before);
    await this.sendState(who.login);
  }

  // Whoever came into the room or left it hears, so it shows up or goes away on their pages.
  async teamMoved(channel, before) {
    const after = modTeam(channel, await this.users());
    for (const l of new Set([...before, ...after])) if (before.includes(l) !== after.includes(l)) await this.sendState(l);
  }

  // ===== Stats ===============================================================================

  async statsShare(login, m) {
    const user = (await this.ctx.storage.get(`u:${login}`)) || { list: [] };
    user.statsOn = !!m.on;
    await this.ctx.storage.put(`u:${login}`, user);
    await this.sendState(login);
    await this.tellConnections(login);
  }

  // Tell the owner, and their mutual connections if they share.
  async shareStats(login, rec) {
    const users = await this.users();
    const s = workOut(rec);
    this.sendTo(login, { t: "stats", owner: login, s });
    if (!users[login]?.statsOn) return;
    for (const l of users[login].list) {
      if (users[l]?.list.includes(login)) this.sendTo(l, { t: "stats", owner: login, s });
    }
  }

  async sample(login, raw) {
    if (!raw || typeof raw !== "object") return;
    const rec = (await this.ctx.storage.get(`s:${login}`)) || { days: {}, months: {} };
    const startedAt = short(raw.startedAt, 40);
    const viewers = count(raw.viewers);
    const live = !!raw.live;
    rec.now = {
      live, viewers, startedAt, game: short(raw.game, 80), title: short(raw.title, 140),
      followers: count(raw.followers), subsTotal: raw.subsTotal == null ? null : count(raw.subsTotal),
      adNext: short(raw.adNext, 40), chatMode: short(raw.chatMode, 60), nextStream: short(raw.nextStream, 120),
      clip: raw.clip && { title: short(raw.clip.title, 100), url: /^https:\/\/([a-z0-9-]+\.)*twitch\.tv\//.test(raw.clip.url || "") ? raw.clip.url : "", at: short(raw.clip.at, 40) },
      at: Date.now(),
    };
    if (live) {
      if (rec.stream?.startedAt !== startedAt) rec.stream = { startedAt, subs: 0, gifts: 0, gifters: {}, bits: 0, follows: 0, peak: 0, sum: 0, n: 0 };
      rec.stream.peak = Math.max(rec.stream.peak, viewers);
      rec.stream.sum += viewers;
      rec.stream.n++;
      const day = /^\d{4}-\d{2}-\d{2}$/.test(raw.day || "") ? raw.day : new Date().toISOString().slice(0, 10);
      const d = (rec.days[day] ||= { peak: 0, sum: 0, n: 0 });
      d.peak = Math.max(d.peak, viewers);
      d.sum += viewers;
      d.n++;
      for (const k of Object.keys(rec.days).sort().slice(0, -STAT_DAYS_KEPT)) delete rec.days[k];
    }
    await this.ctx.storage.put(`s:${login}`, rec);
    await this.shareStats(login, rec);
  }

  async statEvent(login, m) {
    const rec = (await this.ctx.storage.get(`s:${login}`)) || { days: {}, months: {} };
    const n = count(m.n) || 1;
    const who = short(m.who, 30);
    const stream = rec.now?.live ? rec.stream : null;
    const month = new Date().toISOString().slice(0, 7);
    const addSubs = () => {
      if (stream) stream.subs += n;
      rec.months[month] = (rec.months[month] || 0) + n;
      for (const k of Object.keys(rec.months).sort().slice(0, -13)) delete rec.months[k];
    };
    if (m.kind === "sub") addSubs();
    else if (m.kind === "gift") {
      addSubs();
      if (stream) {
        stream.gifts += n;
        if (who) stream.gifters[who] = (stream.gifters[who] || 0) + n;
      }
    } else if (m.kind === "bits" && stream) stream.bits += n;
    else if (m.kind === "follow" && stream) stream.follows += 1;
    else if (m.kind === "raidOut") rec.lastRaidOut = { who, viewers: count(m.viewers), at: Date.now() };
    else if (m.kind === "raidIn") rec.lastRaidIn = { who, viewers: count(m.viewers), at: Date.now() };
    else if (m.kind === "hype") rec.hype = m.hype && { level: count(m.hype.level), progress: count(m.hype.progress), goal: count(m.hype.goal), ends: short(m.hype.ends, 40) };
    else return;
    await this.ctx.storage.put(`s:${login}`, rec);
    await this.shareStats(login, rec);
  }

  // ===== Flashes =============================================================================

  async flash(ws, who, m) {
    const kind = m.kind;
    if (!["info", "love", "chat"].includes(kind)) return;
    const text = kind === "chat" ? cleanTo(m.text, MAX_FLAGGED_LEN) : clean(m.text).slice(0, kind === "love" ? MAX_LOVE_LEN : MAX_LEN);
    if (!text) return;
    this.flashedAt ||= {};
    const recent = (this.flashedAt[who.login] || []).filter((t) => Date.now() - t < 60000);
    if (recent.length >= MAX_FLASHES_PER_MINUTE) return this.send(ws, { t: "error", why: "Slow down a little" });
    this.flashedAt[who.login] = [...recent, Date.now()];

    const users = await this.users();
    const mine = users[who.login] || { list: [] };
    const mutual = (l) => mine.list.includes(l) && users[l]?.list.includes(who.login);
    const f = { id: crypto.randomUUID().slice(0, 8), kind, from: who.login, text, at: Date.now() };
    if (/^#[0-9a-f]{6}$/i.test(m.color || "")) f.color = m.color;

    let targets;
    if (kind === "chat") {
      const channel = String(m.channel || "").toLowerCase();
      if (channel !== who.login && !mutual(channel)) return this.send(ws, { t: "error", why: `You and ${channel} need to add each other first` });
      Object.assign(f, { channel, to: channel, chatter: clean(m.chatter).slice(0, 25), chatterName: clean(m.chatterName).slice(0, 50), emotes: cleanEmotes(m.emotes) });
      if (/^#[0-9a-f]{6}$/i.test(m.chatterColor || "")) f.chatterColor = m.chatterColor;
      if (m.soft === true) f.soft = true;
      // Pinned for five minutes, so it's still there after a reload.
      await this.ctx.storage.put(`p:${f.id}`, f);
      for (const l of pinTargets(f, users)) this.sendTo(l, { t: "flash", f });
      await this.feedPut({ id: f.id, feed: true, kind: "flag", channel, from: who.login, to: channel, chatter: f.chatter, chatterName: f.chatterName, text, body: "", at: f.at, ...(f.soft ? { soft: true } : {}), ...(f.color ? { color: f.color } : {}), ...(f.chatterColor ? { chatterColor: f.chatterColor } : {}) }, users);
      return this.send(ws, { t: "flashed", kind, reached: this.reachable(channel) ? 1 : 0, to: channel });
    }

    if (m.to === "*") targets = mine.list.filter(mutual);
    else if (String(m.to || "").startsWith("#")) targets = group(mine.tags, String(m.to).slice(1)).filter(mutual);
    else {
      const to = String(m.to || "").toLowerCase();
      if (!mutual(to)) return this.send(ws, { t: "error", why: `You and ${to} need to add each other first` });
      targets = [to];
    }
    const online = targets.filter((l) => this.reachable(l));
    // In the group feed of whichever streamer it's to (or from). Quick info is kept there even
    // if they're away, so it's waiting for them; a !vanish note only goes if they're here.
    const everyone = m.to === "*" || String(m.to || "").startsWith("#");
    const entries = new Map(); // channel -> what its group feed keeps
    const channelOf = {};
    for (const l of kind === "info" ? targets : online) {
      const ch = this.feedChannel(users, who.login, l, m.channel);
      if (!ch) continue;
      channelOf[l] = ch;
      if (!entries.has(ch)) entries.set(ch, { id: f.id, fid: f.id, feed: true, kind, channel: ch, from: who.login, ...vipMark(users, ch, who.login), to: ch === who.login && everyone ? (m.to === "*" ? "#everyone" : String(m.to).slice(0, 30)) : l, body: text, at: f.at, ...anchorOf(m, ch), ...(f.color ? { color: f.color } : {}) });
    }
    for (const l of online) this.sendTo(l, { t: "flash", f: { ...f, to: l, ...vipMark(users, l, who.login), ...(channelOf[l] ? { feed: channelOf[l] } : {}) } });
    for (const n of entries.values()) await this.feedPut(n, users);
    // Who it went to, so its sender can take it off their screens again. In storage, as the
    // hub sleeps between messages and forgets anything in memory.
    const old = await this.ctx.storage.list({ prefix: "f:" });
    const stale = [...old].filter(([, r]) => Date.now() - r.at > SENT_FLASH_MS).map(([k]) => k);
    if (stale.length) await this.ctx.storage.delete(stale);
    if (online.length) await this.ctx.storage.put(`f:${f.id}`, { from: who.login, to: online, at: f.at });
    const keys = [...entries.values()].map(noteKey);
    // Between two people who aren't a streamer and theirs: only the two of them, as a log.
    const log = kind === "info" && !keys.length && online.length ? logEntry(m, who, "info", text, everyone ? String(m.to) : online[0]) : null;
    if (log) {
      if (f.color) log.color = f.color;
      log.fid = f.id;
      keys.push(noteKey(log));
      await this.ctx.storage.put(noteKey(log), { ...log, only: [who.login, ...online] });
    }
    if (keys.length) {
      await this.ctx.storage.put(`lg:${f.id}`, { key: keys[0], keys, from: who.login, at: f.at });
      const gone = await this.ctx.storage.list({ prefix: "lg:" });
      const staleRefs = [...gone].filter(([, r]) => Date.now() - r.at > NOTE_MS).map(([k]) => k);
      for (let i = 0; i < staleRefs.length; i += 100) await this.ctx.storage.delete(staleRefs.slice(i, i + 100));
    }
    this.send(ws, { t: "flashed", kind, reached: online.length, ...(entries.size ? { kept: true } : {}) });
  }

  // Clearing a pin clears it for everyone who has it; any of them can.
  async unflash(who, m) {
    const key = `p:${String(m.id || "").slice(0, 8)}`;
    const f = await this.ctx.storage.get(key);
    if (!f) {
      // A quick note or !vanish: only its sender can take it back.
      const sentKey = `f:${String(m.id || "").slice(0, 8)}`;
      const r = await this.ctx.storage.get(sentKey);
      if (r && r.from !== who.login) return;
      await this.unlog(who, m, true);
      if (!r) return;
      await this.ctx.storage.delete(sentKey);
      for (const l of r.to) this.sendTo(l, { t: "unflash", id: String(m.id) });
      return;
    }
    const targets = pinTargets(f, await this.users());
    if (!targets.includes(who.login)) return;
    await this.ctx.storage.delete(key);
    for (const l of targets) this.sendTo(l, { t: "unflash", id: f.id });
  }

  // ===== Chat notes ==========================================================================
  // A note on one line of a channel's chat, written while it's live or on a VOD comment.
  // Kept against that moment, so it comes back on the same line in the VOD's chat replay.
  // No list or archive: a VOD asks only for the notes between its start and end.
  // Any channel's chat, not just connected streamers'. The streamer's and their mods' are seen by
  // the streamer and their mods only; anyone else's by their own mutual connections, and by the
  // streamer and their mods when the streamer is one of those (noteSeers).
  // Kept as "n:<channel>:<at>:<id>" and dropped after NOTE_MS.

  async note(ws, who, m) {
    const channel = String(m.channel || "").toLowerCase();
    const body = cleanTo(m.body, MAX_NOTE_LEN);
    let text = cleanTo(m.text, MAX_FLAGGED_LEN);
    let chatter = clean(m.chatter).slice(0, 25).toLowerCase();
    if (!/^[a-z0-9_]{1,25}$/.test(channel) || !body) return;
    // A reply to something in the group feed (a question, message, quick info or !vanish to
    // the streamer): it goes to the same people, the streamer and all their mods, whoever
    // writes it (Alex, 2026-12-20), and sits on the same chat line that did.
    const feedNote = /^[\w-]{1,12}$/.test(String(m.re || "")) && Number(m.reAt) > 0 ? await this.ctx.storage.get(noteKey({ channel, at: Math.floor(Number(m.reAt)), id: String(m.re), kind: "ask" })) : null;
    const reFeed = feedNote?.feed && !feedNote.only && ["ask", "say", "info", "love"].includes(feedNote.kind) && noteSeers(feedNote, await this.users()).includes(who.login) ? feedNote : null;
    if (reFeed) {
      // No chat line to go by: the reply's own words and writer, never a copy of what it
      // answers, which can still be taken back (feedDrop).
      text = text || cleanTo(reFeed.text || body, MAX_FLAGGED_LEN);
      chatter = chatter || reFeed.chatter || who.login;
    }
    if (!text || !chatter) return;
    this.notedAt ||= {};
    const recent = (this.notedAt[who.login] || []).filter((t) => Date.now() - t < 60000);
    if (recent.length >= MAX_NOTES_PER_MINUTE) return this.send(ws, { t: "error", why: "Slow down a little" });
    this.notedAt[who.login] = [...recent, Date.now()];
    // A reply to a Secret Chat line: found by its id (extensions out there don't say when it was).
    const parent = !reFeed && /^[\w-]{1,12}$/.test(String(m.re || "")) ? await this.noteById(channel, String(m.re), m.at) : null;
    const reSecret = parent?.secret && noteSeers(parent, await this.users()).includes(who.login) ? parent : null;
    if (!reSecret && (parent?.secret || (m.secret && m.re && !parent))) return this.send(ws, { t: "error", why: "That message isn't there any more, so your reply wasn't sent" });

    const users = await this.users();
    // A note left on a VOD comment says when that comment was (any time in the last NOTE_MS);
    // a live one is now.
    const now = Date.now();
    const asked = Math.floor(Number(m.at) || 0);
    const at = asked > now - NOTE_MS && asked <= now ? asked : now;
    const n = { id: crypto.randomUUID().slice(0, 8), channel, chatter, chatterName: clean(m.chatterName).slice(0, 50), text, from: who.login, body, at };
    if (/^#[0-9a-f]{6}$/i.test(m.color || "")) n.color = m.color;
    // Secret chat (the extension's chat-box tab): the channel's own streamer never sees it,
    // only the writer's connections and the channel's other people (its mods).
    if (m.secret && who.login !== channel) n.secret = true;
    // A reply to another note (re: its id), with who wrote that one and a little of it, so
    // the reply can show what it answers. It sits on the same line as that note.
    if (/^[\w-]{1,12}$/.test(String(m.re || ""))) {
      n.re = String(m.re);
      n.reFrom = clean(m.reFrom).slice(0, 25).toLowerCase();
      n.reBody = cleanTo(m.reBody, 80);
    }
    if (reFeed) {
      Object.assign(n, { feedRe: true, re: reFeed.id, reAt: reFeed.at, reFrom: reFeed.from, reBody: cleanTo(reFeed.body, 80), reKind: reFeed.kind, ...(reFeed.from === channel ? { reTo: reFeed.to } : {}) });
      delete n.secret;
    }
    // Everyone who got the first message gets every reply to it, and nobody else (Alex,
    // 2026-12-30: Mak saw Alex's line but not Cat's answer). Only whose message started it is
    // kept; noteSeers works out the people from that. The quote is the relay's own copy.
    if (reSecret) Object.assign(n, { secret: true, root: reSecret.root ?? reSecret.from, reFrom: reSecret.from, reBody: cleanTo(reSecret.body, 80) });
    await this.ctx.storage.put(noteKey(n), n);
    // This channel's notes from before NOTE_MS go now.
    const old = await this.ctx.storage.list({ prefix: `n:${channel}:`, end: `n:${channel}:${pad13(now - NOTE_MS)}` });
    if (old.size) await this.ctx.storage.delete([...old.keys()]);
    for (const l of noteSeers(n, users)) this.sendTo(l, { t: "note", n });
  }

  // A channel's notes from one moment to another (ms): a VOD's, or a live channel's
  // last few hours. Only the ones this person can see.
  async notes(ws, who, m) {
    const channel = String(m.channel || "").toLowerCase();
    const from = Number(m.from) || 0;
    const to = Math.min(Number(m.to) || 0, Date.now());
    if (!/^[a-z0-9_]{1,25}$/.test(channel) || !from || to <= from) return;
    const users = await this.users();
    const found = await this.ctx.storage.list({ start: `n:${channel}:${pad13(from)}`, end: `n:${channel}:${pad13(to + 1)}`, limit: MAX_NOTES_SENT });
    const list = [...found.values()].filter((n) => Date.now() - n.at < NOTE_MS && (!n.kind || m.log) && noteSeers(n, users).includes(who.login));
    this.send(ws, { t: "notes", channel, from, to, ...(m.log ? { log: true } : {}), list });
  }

  // A channel's note by its id, from the day before a moment (now, or a VOD comment's).
  async noteById(channel, id, at) {
    const end = Math.min(Math.floor(Number(at) || 0) || Date.now(), Date.now());
    const found = await this.ctx.storage.list({ start: `n:${channel}:${pad13(end - 24 * 60 * 60 * 1000)}`, end: `n:${channel}:${pad13(end + 1)}` });
    for (const n of found.values()) if (n.id === id) return n;
    return null;
  }

  // Only whoever wrote a note can take it back.
  async unnote(ws, who, m) {
    const key = noteKey({ channel: String(m.channel || "").toLowerCase(), at: Number(m.at) || 0, id: String(m.id || "").slice(0, 40) });
    const n = await this.ctx.storage.get(key);
    if (!n || n.from !== who.login) return;
    if (n.feed) return this.feedTakeBack(ws, n, key);
    await this.ctx.storage.delete(key);
    for (const l of noteSeers(n, await this.users())) this.sendTo(l, { t: "unnote", id: n.id });
  }

  // ===== Notes on people =====================================================================
  // A short note about someone in a channel's chat ("Regular since day one"), written by the
  // channel's streamer or one of their mutual connections (right-clicking a name: the
  // extension's people.js). It shows above that person's name in the streamer's chat dock.
  // Kept until it's taken back: by whoever wrote it, by the streamer, or by Delete my data
  // (the writer's, the streamer's, or the person's it's about). One per writer per person
  // per channel; writing again replaces it. Only the streamer and their mods ever get them, and
  // whoever wrote one gets their own. Kept as "pn:<channel>:<chatter>:<writer>".

  async personNote(ws, who, m) {
    const channel = String(m.channel || "").toLowerCase();
    const chatter = String(m.chatter || "").toLowerCase();
    const text = cleanTo(m.text, MAX_PERSON_NOTE_LEN);
    if (!/^[a-z0-9_]{1,25}$/.test(channel) || !/^[a-z0-9_]{1,25}$/.test(chatter) || !text) return;
    const users = await this.users();
    const circle = channelCircle(channel, users);
    if (!circle.includes(who.login)) return this.send(ws, { t: "error", why: `Only ${channel} and the people they've added back can leave notes there` });
    this.notedAt ||= {};
    const recent = (this.notedAt[who.login] || []).filter((t) => Date.now() - t < 60000);
    if (recent.length >= MAX_NOTES_PER_MINUTE) return this.send(ws, { t: "error", why: "Slow down a little" });
    this.notedAt[who.login] = [...recent, Date.now()];
    const key = `pn:${channel}:${chatter}:${who.login}`;
    if (!(await this.ctx.storage.get(key))) {
      const there = await this.ctx.storage.list({ prefix: `pn:${channel}:`, limit: MAX_PERSON_NOTES });
      if (there.size >= MAX_PERSON_NOTES) return this.send(ws, { t: "error", why: `${channel} has ${MAX_PERSON_NOTES} notes on people already: take some back first` });
    }
    const n = { channel, chatter, from: who.login, text, at: Date.now() };
    await this.ctx.storage.put(key, n);
    for (const l of new Set([...channelMods(channel, users), who.login])) this.sendTo(l, { t: "pnote", n });
  }

  // Whoever wrote it can take it back, and so can the streamer whose channel it's on.
  async unPersonNote(ws, who, m) {
    const channel = String(m.channel || "").toLowerCase();
    const chatter = String(m.chatter || "").toLowerCase();
    const from = String(m.from || who.login).toLowerCase();
    if (who.login !== from && who.login !== channel) return;
    const key = `pn:${channel}:${chatter}:${from}`;
    if (!(await this.ctx.storage.get(key))) return;
    await this.ctx.storage.delete(key);
    for (const l of new Set([...channelMods(channel, await this.users()), from])) this.sendTo(l, { t: "unpnote", channel, chatter, from });
  }

  async personNotes(ws, who, m) {
    const channel = String(m.channel || "").toLowerCase();
    if (!/^[a-z0-9_]{1,25}$/.test(channel)) return;
    const all = channelMods(channel, await this.users()).includes(who.login);
    const found = await this.ctx.storage.list({ prefix: `pn:${channel}:`, limit: MAX_PERSON_NOTES });
    this.send(ws, { t: "pnotes", channel, list: [...found.values()].filter((n) => all || n.from === who.login) });
  }

  // ===== Questions ===========================================================================

  // To one person, or to "*": everyone you're mutually connected with, as one
  // copy each sharing a group id (each answers on their own copy).
  async ask(ws, who, m) {
    const text = clean(m.text);
    if (!text) return;
    const tagName = String(m.to || "").startsWith("#") ? String(m.to).slice(1) : null;
    const everyone = m.to === "*" || tagName !== null;
    const users = await this.users();
    let targets;
    if (everyone) {
      const mine = users[who.login] || { list: [] };
      const pool = tagName !== null ? group(mine.tags, tagName) : mine.list;
      targets = pool.filter((l) => mine.list.includes(l) && users[l]?.list.includes(who.login));
      if (!targets.length) return this.send(ws, { t: "error", why: tagName !== null ? `Nobody in ${tagName} can be asked yet` : "Nobody to ask yet: add people under Connections" });
      // "online": only those online right now (shown as online or idle); nothing waits for
      // anyone else. The streamer's "Online mods".
      if (m.online) {
        targets = targets.filter((l) => this.shownOnline(l, users));
        if (!targets.length) return this.send(ws, { t: "error", why: tagName !== null ? `Nobody in ${tagName} is online right now` : "Nobody's online right now" });
      }
    } else {
      const to = String(m.to || "").toLowerCase();
      if (!(await this.mutual(who.login, to))) return this.send(ws, { t: "error", why: `You and ${to} need to add each other first` });
      targets = [to];
    }
    // Ask as many as you like, as often as you like (Alex, 2026-12-18): no limits here.
    const note = !!m.note;
    const groupId = everyone ? crypto.randomUUID().slice(0, 8) : null;
    const options = note ? [] : cleanOptions(m.options);
    const kind = note ? "say" : "ask";
    const at = Date.now();
    const toTag = `#${tagName ?? "everyone"}`;
    const entries = new Map(); // channel -> what its group feed keeps
    const reached = []; // anyone it isn't in a group feed for
    // Between two people who aren't a streamer and theirs, said in a channel's chat (m.channel,
    // and m.anchor: the newest line there then): kept as a log only they see.
    const log = logEntry(m, who, kind, text, everyone ? toTag : targets[0]);
    for (const to of targets) {
      const q = { id: crypto.randomUUID().slice(0, 8), from: who.login, to, text, at, options, answer: null, dismissed: 0, seenAt: 0, ...vipMark(users, to, who.login) };
      if (groupId) Object.assign(q, { group: groupId, toTag: tagName ?? "everyone" });
      if (note) q.note = true;
      const ch = this.feedChannel(users, who.login, to, m.channel);
      if (ch) {
        const all = ch === who.login && groupId;
        if (!entries.has(ch)) entries.set(ch, { id: all ? groupId : q.id, feed: true, kind, channel: ch, from: who.login, ...vipMark(users, ch, who.login), to: all ? toTag : to, body: text, at, ...anchorOf(m, ch) });
        q.log = noteKey(entries.get(ch));
      } else if (log) {
        q.log = noteKey(log);
        reached.push(to);
      }
      await this.ctx.storage.put(`q:${q.id}`, q);
      this.share(q);
    }
    for (const n of entries.values()) await this.feedPut(n, users);
    if (log && reached.length) await this.ctx.storage.put(noteKey(log), { ...log, only: [who.login, ...reached] });
  }

  // Only with one of the question's own options, or a typed reply.
  async answer(ws, who, m) {
    const code = String(m.code || "");
    const text = code === "c" || code === "x" ? clean(m.text) : "";
    const offered = (q) => {
      const options = q.options || STANDARD;
      if (code === "c") return !!text;
      if (ALWAYS_ANSWERS.includes(code)) return true; // heart, yes, no, maybe: the streamer's four
      if (code === "x") return options.includes(`+${text}`);
      return STANDARD.includes(code) && options.includes(code);
    };
    await this.update(ws, who, m.id, (q) => q.to === who.login && !q.answer && !q.dismissed && offered(q), (q) => (q.answer = { code, text, at: Date.now() }));
  }

  // Nudge: the asker reminds them of a question that's still unanswered. Each nudge moves it
  // up a colour on their screen (orange, yellow, white), up to three, at most one every
  // NUDGE_GAP_MS.
  // warn: the asker tapped Nudge over and over (dock.js): it goes red on their screen with
  // a louder beep, past the wait and the three-nudge limit, at most once every WARN_GAP_MS.
  async nudge(ws, who, id, warn = false) {
    const q = await this.ctx.storage.get(`q:${String(id || "")}`);
    if (!q || q.from !== who.login || q.note || q.answer || q.dismissed) return this.send(ws, { t: "error", why: "That question can't be nudged now" });
    if (warn) {
      if (Date.now() - (q.warnedAt || 0) < WARN_GAP_MS) return this.send(ws, { t: "error", why: "A warning was just sent; give them a moment" });
      q.warnedAt = q.nudgedAt = Date.now();
      q.warns = (q.warns || 0) + 1;
      await this.ctx.storage.put(`q:${q.id}`, q);
      this.share(q);
      return q.log && this.logChanged(q);
    }
    if ((q.nudges || 0) >= MAX_NUDGES) return this.send(ws, { t: "error", why: "Already nudged as far as it goes" });
    if (Date.now() - (q.nudgedAt || 0) < NUDGE_GAP_MS) return this.send(ws, { t: "error", why: "Give them a moment before nudging again" });
    q.nudges = (q.nudges || 0) + 1;
    q.nudgedAt = Date.now();
    await this.ctx.storage.put(`q:${q.id}`, q);
    this.share(q);
    if (q.log) await this.logChanged(q);
  }

  // Change a question if this person's allowed to; both sides hear.
  async update(ws, who, id, allowed, change) {
    const q = await this.ctx.storage.get(`q:${String(id || "")}`);
    if (!q || !allowed(q)) return this.send(ws, { t: "error", why: "That question can't be changed now" });
    change(q);
    await this.ctx.storage.put(`q:${q.id}`, q);
    this.share(q);
    if (q.log) await this.logChanged(q);
  }

  // ===== Group feed ==========================================================================
  // Everything said to a streamer, by anyone, for the streamer and all their mods to see (and for
  // anyone else, only their own part of it: noteSeers): questions, messages, quick info, !vanish notes, flagged
  // lines and their group chat, and what the streamer says to their people. Each with its
  // answer, who's seen it and everyone's reactions. Nothing leaves it but by its sender taking
  // it back: not being answered, dismissed, x'd off a screen, or OBS closing.
  //
  // Questions, messages, info and !vanish notes (Alex, 2026-12-20) are also the stream's log: kept in the chat notes' keys
  // ("n:<channel>:<at>:<id>", with a kind), so the VOD's chat replay brings them back on the
  // same moment for whoever could see it (notes { log: true }), and dropped after NOTE_MS
  // like chat notes. They carry the chat line that was newest when they were sent if the page
  // said (anchor). Flags and group chat are only for the feed while the stream
  // is on: kept apart ("g:<channel>:<at>:<id>") and dropped after FEED_MS.
  //
  // Entries from before the group feed (with "only": who they were between) stay between them.

  // Whose group feed something from one person to another belongs in: the streamer's, of the
  // two. "" if neither is one (two mods, say): then it's just between them.
  feedChannel(users, from, to, channel) {
    if (String(channel || "").toLowerCase() === to) return to; // said in their own chat
    if (modsThere(users, to, from)) return to;
    if (modsThere(users, from, to)) return from;
    if (vipThere(users, to, from)) return to; // one of their VIPs: the same feed their mods use
    if (vipThere(users, from, to)) return from;
    for (const l of [to, from]) if (mainlyStreams(users[l])) return l;
    for (const l of [to, from]) if (this.viewing(l)) return l; // their OBS dock is open
    for (const l of [to, from]) if (users[l]?.mods?.length && !mostlyMods(users[l])) return l; // has mods of their own
    return "";
  }

  async feedPut(n, users) {
    await this.ctx.storage.put(noteKey(n), n);
    this.feedTell(n, users);
    const old = [
      ...(await this.ctx.storage.list({ start: `n:${n.channel}:`, end: `n:${n.channel}:${pad13(Date.now() - NOTE_MS)}`, limit: 100 })).keys(),
      ...(await this.ctx.storage.list({ start: `g:${n.channel}:`, end: `g:${n.channel}:${pad13(Date.now() - FEED_MS)}`, limit: 28 })).keys(),
    ];
    if (old.length) await this.ctx.storage.delete(old);
  }

  feedTell(n, users) {
    for (const l of noteSeers(n, users)) this.sendTo(l, { t: "feed", n });
  }

  async feedDrop(n) {
    await this.ctx.storage.delete(noteKey(n));
    // Replies to it stay, without the bit of it they quoted: taken back is taken back.
    for (const [k, r] of await this.ctx.storage.list({ start: `n:${n.channel}:${pad13(n.at)}`, end: `n:${n.channel}:${pad13(Date.now() + 1)}` })) {
      if (r.feedRe && r.re === n.id && r.reBody) await this.ctx.storage.put(k, { ...r, reBody: "" });
    }
    for (const l of noteSeers(n, await this.users())) this.sendTo(l, { t: "unfeed", channel: n.channel, id: n.id });
  }

  // Taken back from chat (the X on your own line there). Never half: what leaves the feed
  // leaves the streamer's screen too, and a question that's been dealt with stays in both.
  async feedTakeBack(ws, n, key) {
    if (["info", "love"].includes(n.kind)) {
      for (const l of noteSeers(n, await this.users())) this.sendTo(l, { t: "unflash", id: n.id });
      return this.feedDrop(n);
    }
    const copies = [...(await this.ctx.storage.list({ prefix: "q:" })).values()].filter((q) => q.log === key);
    if (n.answers || n.passed || n.seen || copies.some((q) => q.answer || q.dismissed)) return this.send(ws, { t: "error", why: "It's been answered or seen already, so it stays" });
    for (const q of copies) {
      q.withdrawn = Date.now();
      await this.ctx.storage.put(`q:${q.id}`, q);
      this.share(q);
    }
    await this.feedDrop(n);
  }

  async feedGet(ws, who, m) {
    const channel = String(m.channel || "").toLowerCase();
    if (!/^[a-z0-9_]{1,25}$/.test(channel)) return;
    const users = await this.users();
    // Anyone may ask; what comes back is only what they're allowed to see (noteSeers): all of
    // it for the streamer and their mods, and for anyone else what they said there or were told.
    const list = [];
    for (const p of ["n", "g"]) {
      const found = await this.ctx.storage.list({ start: `${p}:${channel}:${pad13(Date.now() - FEED_MS)}`, end: `${p}:${channel}:${pad13(Date.now() + 1)}`, reverse: true, limit: MAX_FEED_SENT });
      for (const n of found.values()) if (n.feed && noteSeers(n, users).includes(who.login)) list.push(n);
    }
    if (!list.length && !channelCircle(channel, users).includes(who.login)) return; // not one of theirs, and nothing for them: no answer at all
    list.sort((a, b) => a.at - b.at);
    this.send(ws, { t: "feedList", channel, list: list.slice(-MAX_FEED_SENT) });
  }

  // Anyone who can see it can react, with one reaction each; a new one replaces it.
  async react(ws, who, m) {
    const at = { channel: String(m.channel || "").toLowerCase(), at: Number(m.at) || 0, id: String(m.id || "").slice(0, 40) };
    const n = (await this.ctx.storage.get(noteKey(at))) || (await this.ctx.storage.get(noteKey({ ...at, kind: "flag" })));
    const users = await this.users();
    // Something in the group feed, or a Secret Chat line (Alex, 2026-12-27: react instead of
    // replying). Only by someone who can see it, so never the streamer on a Secret Chat line.
    if (!(n?.feed || n?.secret) || !noteSeers(n, users).includes(who.login)) return this.send(ws, { t: "error", why: "That isn't there any more" });
    n.reacts = { ...(n.reacts || {}) };
    delete n.reacts[who.login];
    if (REACTIONS.includes(m.code)) n.reacts[who.login] = m.code;
    await this.ctx.storage.put(noteKey(n), n);
    if (n.feed) return this.feedTell(n, users);
    for (const l of noteSeers(n, users)) this.sendTo(l, { t: "note", n });
  }

  // A question or message changed: so does what the feed and the VOD say about it.
  async logChanged(q) {
    const n = await this.ctx.storage.get(q.log);
    if (!n) return;
    if (n.feed) {
      if (q.withdrawn) return this.feedDrop(n);
      if (q.dismissed) n.passed = [...new Set([...(n.passed || []), q.to])];
      else if (q.answer) n.answers = { ...(n.answers || {}), [q.to]: { code: q.answer.code, text: q.answer.text || "" } };
      else if (q.seenAt) n.seen = [...new Set([...(n.seen || []), q.to])];
      if (q.nudges || q.warns) n.nudges = Math.max(n.nudges || 0, (q.nudges || 0) + (q.warns || 0));
      await this.ctx.storage.put(q.log, n);
      return this.feedTell(n, await this.users());
    }
    if (q.withdrawn) return this.ctx.storage.delete(q.log);
    if (q.dismissed) n.only = (n.only || []).filter((l) => l !== q.to);
    else if (q.answer) n.answers = { ...(n.answers || {}), [q.to]: { code: q.answer.code, text: q.answer.text || "" } };
    else if (q.seenAt) n.seen = [...new Set([...(n.seen || []), q.to])];
    if ((n.only || []).length <= 1) return this.ctx.storage.delete(q.log);
    await this.ctx.storage.put(q.log, n);
  }

  // A quick info or !vanish note taken back by its sender (back) leaves the group feed and the
  // VOD for everyone. X'd off a screen by whoever it went to, it stays in both; only a log
  // between two people (no feed) loses them.
  async unlog(who, m, back = false) {
    const refKey = `lg:${String(m.id || "").slice(0, 8)}`;
    const ref = await this.ctx.storage.get(refKey);
    if (!ref || (back && ref.from && ref.from !== who.login)) return;
    for (const key of ref.keys || [ref.key]) {
      const n = await this.ctx.storage.get(key);
      if (!n) continue;
      if (n.feed) {
        if (back && n.from === who.login) await this.feedDrop(n);
        continue;
      }
      if (!(n.only || []).includes(who.login)) continue;
      n.only = who.login === n.from ? [] : n.only.filter((l) => l !== who.login);
      if (n.only.length <= 1) await this.ctx.storage.delete([key, refKey]);
      else await this.ctx.storage.put(key, n);
    }
  }

  share(q) {
    this.sendTo(q.from, { t: "q", q });
    this.sendTo(q.to, { t: "q", q });
  }
}

const count = (x) => (Number.isFinite(Number(x)) && Number(x) > 0 ? Math.floor(Number(x)) : 0);
const short = (x, n) => (typeof x === "string" ? clean(x).slice(0, n) : "");

// What people see: the latest numbers, plus averages and highs over time.
function workOut(rec) {
  const now = Date.now();
  const days = Object.entries(rec.days || {});
  const within = (ms) => days.filter(([k]) => now - Date.parse(k) <= ms).map(([, d]) => d);
  const sum = (list) => {
    const n = list.reduce((a, d) => a + d.n, 0);
    return { peak: Math.max(0, ...list.map((d) => d.peak)), avg: n ? Math.round(list.reduce((a, d) => a + d.sum, 0) / n) : 0 };
  };
  const monthKey = new Date(now).toISOString().slice(0, 7);
  const stream = rec.stream;
  const top = stream && Object.entries(stream.gifters || {}).sort((a, b) => b[1] - a[1])[0];
  return {
    now: rec.now || null,
    stream: stream && rec.now?.live ? {
      subs: stream.subs, gifts: stream.gifts, topGifter: top ? { who: top[0], n: top[1] } : null,
      bits: stream.bits, follows: stream.follows, peak: stream.peak, avg: stream.n ? Math.round(stream.sum / stream.n) : 0,
    } : null,
    week: sum(within(7 * 86400000)),
    month: { ...sum(days.filter(([k]) => k.startsWith(monthKey)).map(([, d]) => d)), subs: rec.months?.[monthKey] || 0 },
    lastRaidOut: rec.lastRaidOut || null,
    lastRaidIn: rec.lastRaidIn || null,
    hype: rec.hype || null,
  };
}

// The asker's answer buttons: standard letters and "+label"s, no repeats.
function cleanOptions(list) {
  if (!Array.isArray(list)) return STANDARD;
  const out = [];
  for (const o of list) {
    const v = STANDARD.includes(o) ? o : String(o).startsWith("+") ? `+${clean(String(o).slice(1)).slice(0, MAX_OPTION_LEN)}` : "";
    if (v && v !== "+" && !out.includes(v)) out.push(v);
  }
  return out.slice(0, MAX_OPTIONS);
}

// A stream log entry for something said while watching a channel, or null: needs the
// channel and the newest line in its chat then (m.anchor: chatter, chatterName, text).
function logEntry(m, who, kind, body, to) {
  const channel = String(m.channel || "").toLowerCase();
  const a = m.anchor && typeof m.anchor === "object" ? m.anchor : {};
  const chatter = clean(a.chatter).slice(0, 25).toLowerCase();
  const text = cleanTo(a.text, MAX_FLAGGED_LEN);
  if (!/^[a-z0-9_]{1,25}$/.test(channel) || !chatter || !text) return null;
  return { id: crypto.randomUUID().slice(0, 8), kind, channel, chatter, chatterName: clean(a.chatterName).slice(0, 50), text, from: who.login, to: String(to || "").slice(0, 30), body, at: Date.now() };
}

// Chat notes: kept in time order within each channel, so a VOD can ask for a stretch.
const pad13 = (ms) => String(Math.max(0, Math.floor(ms))).padStart(13, "0");
// "g:" for what only the group feed keeps, for a few hours (see Group feed).
const noteKey = (n) => `${["flag", "room"].includes(n.kind) ? "g" : "n"}:${n.channel}:${pad13(n.at)}:${n.id}`;
// The chat line that was newest when something was said in this channel's chat, if the page said.
function anchorOf(m, channel) {
  const a = String(m.channel || "").toLowerCase() === channel && m.anchor && typeof m.anchor === "object" ? m.anchor : {};
  return { chatter: clean(a.chatter).slice(0, 25).toLowerCase(), chatterName: clean(a.chatterName).slice(0, 50), text: cleanTo(a.text, MAX_FLAGGED_LEN) };
}
// Does `mod` mod `streamer`'s channel, as either of them has said (from Twitch)?
const modsThere = (users, streamer, mod) => !!((users[mod]?.modFor || []).includes(streamer) || (users[streamer]?.mods || []).includes(mod));
// Is `who` one of `streamer`'s VIPs (their dock's list from Twitch) and not one of their mods?
const vipThere = (users, streamer, who) => streamer !== who && !!(users[streamer]?.vips || []).includes(who) && !modsThere(users, streamer, who);
const vipMark = (users, streamer, who) => (vipThere(users, streamer, who) ? { vip: true } : {});
// Someone who says they're a streamer (and not mostly a mod).
const mainlyStreams = (u) => !!(u?.roles?.streamer && (!u.roles.mod || u.roles.main === "streamer"));
// Someone who says they mostly mod (or only do).
const mostlyMods = (u) => !!(u?.roles && (!u.roles.streamer || u.roles.main === "mod"));
// A streamer and one of theirs: they can message each other, but aren't put in a shared thread
// together (see threadMembers).
const modPair = (users, a, b) => modsThere(users, a, b) || modsThere(users, b, a) || vipThere(users, a, b) || vipThere(users, b, a) || mainlyStreams(users[a]) !== mainlyStreams(users[b]);

// Everyone connected with a streamer both ways. That is NOT their mods: friends, VIPs and other
// streamers are in it too, so it never decides who sees what mods say (channelMods does).
function channelCircle(channel, users) {
  const mutuals = (users[channel]?.list || []).filter((l) => users[l]?.list.includes(channel));
  return [channel, ...mutuals];
}

// A streamer and their mods: who everything said to that streamer is for. The streamer's own list
// from Twitch decides once their dock has sent it; until then, whether that person's own Twitch
// sign-in says they mod there. Only people connected with the streamer both ways.
function channelMods(channel, users) {
  const theirs = users[channel]?.mods;
  return channelCircle(channel, users).filter((l) => l === channel || (Array.isArray(theirs) ? theirs.includes(l) : (users[l]?.modFor || []).includes(channel)));
}

// Who's in a channel's mod team room: the streamer and their mods (channelMods), and the VIPs the
// streamer let in, for as long as they're a VIP there and connected with the streamer both ways.
function modTeam(channel, users) {
  const circle = channelCircle(channel, users);
  const vips = (users[channel]?.team || []).filter((l) => circle.includes(l) && (users[channel].vips || []).includes(l));
  return users[channel] ? [...new Set([...channelMods(channel, users), ...vips])] : [];
}

// Who something in a group feed was said to, besides the mods: one person, or everyone or a group
// of the streamer's ("#everyone", "#VIPs").
function saidTo(channel, to, users) {
  if (!String(to || "").startsWith("#")) return to ? [to] : [];
  const circle = channelCircle(channel, users);
  const name = to.slice(1);
  const tags = users[channel]?.tags;
  return name === "everyone" && !group(tags, name).length ? circle : group(tags, name).filter((l) => circle.includes(l));
}

// Who sees a line in a group feed or a note on a chat line. Everything that shows, lists, reacts
// to or takes back one goes through here.
function noteSeers(n, users) {
  const mods = channelMods(n.channel, users);
  const only = (...more) => [...new Set([...mods, n.from, ...more.flat()].filter(Boolean))];
  // A reply in the group feed: also whoever it answers; and the streamer's own, whoever they
  // were talking to.
  if (n.feedRe) return only(n.reFrom, n.from === n.channel ? saidTo(n.channel, n.reTo, users) : []);
  if (n.feed && n.only) return n.only; // the streamer's chat with their mods: just them
  if (n.feed) return only(saidTo(n.channel, n.to, users));
  if (n.kind) return n.only || []; // a log between two people: only them
  if (!n.secret && mods.includes(n.from)) return mods; // the streamer's or a mod's note: theirs only
  // A reply in Secret Chat goes to whoever got the message that started it (root: who wrote that).
  const by = n.secret && typeof n.root === "string" ? n.root : n.from;
  const seers = [n.from, ...(by ? [by] : []), ...(users[by]?.list || []).filter((l) => users[l]?.list.includes(by))];
  if (channelCircle(n.channel, users).includes(by)) seers.push(...mods);
  // A secret note skips the streamer whose chat it's in.
  return [...new Set(seers)].filter((l) => !(n.secret && l === n.channel));
}

// What a streamer's dock shares of its screen, for one of their connections: all of it for their
// mods; for anyone else, of what's been said there, only their own.
function viewFor(v, streamer, login, users) {
  if (channelMods(streamer, users).includes(login)) return v;
  const mine = (list, who) => (list || []).filter((x) => x[who] === login);
  const waiting = mine(v.waiting, "from");
  return { ...v, glow: Math.max(0, ...waiting.map((q) => q.stage || 0)), waiting, answers: mine(v.answers, "to"), talked: mine(v.talked, "from"), notes: mine(v.notes, "from") };
}

function cleanTo(s, max) {
  return String(s || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
}

function clean(s) {
  return cleanTo(s, MAX_LEN);
}

// Who has a flagged line: the channel's owner, their mods, and whoever flagged it.
function pinTargets(f, users) {
  return [...new Set([...channelMods(f.to, users), f.to, f.from])];
}

// A flagged line's emotes, { name: picture }, only from the emote sites.
function cleanEmotes(emotes) {
  const out = {};
  for (const [name, url] of Object.entries(emotes && typeof emotes === "object" ? emotes : {}).slice(0, MAX_PIN_EMOTES)) {
    try {
      const u = new URL(String(url));
      if (u.protocol === "https:" && EMOTE_HOSTS.includes(u.hostname) && name.length <= 50) out[name] = u.href;
    } catch {}
  }
  return out;
}

// Favorite emotes, [{ name, url }], only from the emote sites.
function cleanFavs(list) {
  const out = [];
  for (const e of Array.isArray(list) ? list.slice(0, MAX_FAV_EMOTES) : []) {
    try {
      const u = new URL(String(e?.url));
      const name = clean(e.name).slice(0, 50);
      if (name && u.protocol === "https:" && EMOTE_HOSTS.includes(u.hostname)) out.push({ name, url: u.href });
    } catch {}
  }
  return out;
}

// What a mod's request may carry: a redemption (and its reward), a channel, or a chat mode.
function cleanToolArgs(raw) {
  const x = raw && typeof raw === "object" ? raw : {};
  const id = (v) => String(v ?? "").replace(/[^\w-]/g, "").slice(0, 60);
  const out = { id: id(x.id), rid: id(x.rid) };
  const to = String(x.to || "").toLowerCase().replace(/^@/, "");
  if (/^[a-z0-9_]{2,25}$/.test(to)) out.to = to;
  if (TOOL_MODES.includes(x.k)) out.k = x.k;
  if (typeof x.v === "boolean") out.v = x.v;
  else if (Number.isFinite(x.v)) out.v = Math.max(0, Math.min(129600, Math.round(x.v)));
  // The rest of Mod tools: each kept to its own size.
  const text = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, n);
  const texts = (v, max, n) => (Array.isArray(v) ? v.slice(0, max).map((t) => text(t, n)).filter((t) => t.trim()) : undefined);
  const int = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : undefined);
  if (x.add != null) out.add = text(x.add, 500);
  if (x.remove != null) out.remove = id(x.remove);
  if (x.level != null) out.level = int(x.level, 0, 4);
  if (typeof x.ok === "boolean") out.ok = x.ok;
  if (typeof x.on === "boolean") out.on = x.on;
  if (x.title != null) out.title = text(x.title, 140);
  if (x.game != null) out.game = text(x.game, 100);
  if (x.note != null) out.note = text(x.note, 140);
  if (x.choices) out.choices = texts(x.choices, 5, 25);
  if (x.outcomes) out.outcomes = texts(x.outcomes, 10, 25);
  if (x.dur != null) out.dur = int(x.dur, 15, 1800);
  if (x.window != null) out.window = int(x.window, 30, 1800);
  if (x.length != null) out.length = int(x.length, 30, 180);
  if (x.winner != null) out.winner = id(x.winner);
  const login = String(x.login || "").toLowerCase().replace(/^@/, "");
  if (/^[a-z0-9_]{2,25}$/.test(login)) out.login = login;
  if (x.text != null) out.text = text(x.text, 500); // an announcement
  if (ANNOUNCE_COLORS.includes(x.color)) out.color = x.color;
  return out;
}

// What Mod tools shows, kept to what the panel draws.
function cleanTools(raw) {
  if (!raw || typeof raw !== "object") return null;
  const str = (x, n = MAX_LEN) => String(x ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, n);
  const num = (x) => (Number.isFinite(x) ? x : 0);
  const md = raw.modes && typeof raw.modes === "object" ? raw.modes : {};
  const can = raw.can && typeof raw.can === "object" ? raw.can : {};
  const raidTo = String(raw.raid?.to || "").toLowerCase();
  return {
    reds: (Array.isArray(raw.reds) ? raw.reds : []).slice(0, MAX_TOOL_REDEMPTIONS).map((r) => ({
      id: str(r.id, 60), rid: str(r.rid, 60), title: str(r.title, 60), cost: num(r.cost), user: str(r.user, 40), input: str(r.input), at: num(r.at),
      status: ["unfulfilled", "fulfilled", "canceled"].includes(r.status) ? r.status : "unfulfilled", own: !!r.own,
    })),
    modes: {
      known: !!md.known,
      slow: Math.max(0, Math.min(120, num(md.slow))), // seconds; 0: off
      followers: md.followers === -1 ? -1 : Math.max(0, Math.min(129600, num(md.followers))), // minutes; -1: off
      emote: !!md.emote, sub: !!md.sub, unique: !!md.unique,
    },
    raid: /^[a-z0-9_]{2,25}$/.test(raidTo) ? { to: raidTo, at: num(raw.raid.at), by: str(raw.raid.by, 25) } : null,
    // The next ad break (times in ms, dur in seconds), for the ad countdown and Snooze.
    ad: raw.ad && typeof raw.ad === "object" ? {
      next: num(raw.ad.next), last: num(raw.ad.last), dur: Math.max(0, Math.min(600, num(raw.ad.dur))),
      snoozes: Math.max(0, Math.min(10, num(raw.ad.snoozes))), refresh: num(raw.ad.refresh), preroll: Math.max(0, num(raw.ad.preroll)),
      runs: Math.max(0, Math.min(99, num(raw.ad.runs))), runSecs: Math.max(0, Math.min(36000, num(raw.ad.runSecs))), // ad breaks this stream
    } : null,
    // The rest of Mod tools: the mod log, blocked words, AutoMod's level, unban requests, the
    // poll and prediction running now, the title and category, and whether they're live.
    log: (Array.isArray(raw.log) ? raw.log : []).slice(0, 40).map((l) => ({ at: num(l.at), by: str(l.by, 40), what: str(l.what, 240) })),
    terms: Array.isArray(raw.terms) ? raw.terms.slice(0, 100).map((t) => ({ id: str(t.id, 60), text: str(t.text, 100) })) : null,
    automod: Number.isInteger(raw.automod) && raw.automod >= 0 && raw.automod <= 4 ? raw.automod : null,
    unbans: (Array.isArray(raw.unbans) ? raw.unbans : []).slice(0, 10).map((u) => ({ id: str(u.id, 60), user: str(u.user, 40), text: str(u.text, 300), at: num(u.at) })),
    poll: raw.poll && typeof raw.poll === "object" ? {
      id: str(raw.poll.id, 60), title: str(raw.poll.title, 60), ends: num(raw.poll.ends),
      choices: (Array.isArray(raw.poll.choices) ? raw.poll.choices : []).slice(0, 5).map((c) => ({ title: str(c.title, 25), votes: num(c.votes) })),
    } : null,
    pred: raw.pred && typeof raw.pred === "object" ? {
      id: str(raw.pred.id, 60), title: str(raw.pred.title, 45), status: raw.pred.status === "locked" ? "locked" : "active", locks: num(raw.pred.locks),
      outcomes: (Array.isArray(raw.pred.outcomes) ? raw.pred.outcomes : []).slice(0, 10).map((o) => ({ id: str(o.id, 60), title: str(o.title, 25), users: num(o.users), points: num(o.points) })),
    } : null,
    info: raw.info && typeof raw.info === "object" ? { title: str(raw.info.title, 140), game: str(raw.info.game, 100) } : null,
    live: !!raw.live,
    // Mod tools' top: what's been happening on the channel (who, what, how many), and the
    // messages AutoMod is holding. Passed on to the mods who are there and never kept here
    // (see setTools). Shield Mode on or off, and when the last shoutout went.
    acts: (Array.isArray(raw.acts) ? raw.acts : []).slice(0, 30).filter((a) => a && ACT_KINDS.includes(a.k)).map((a) => ({ at: num(a.at), k: a.k, who: str(a.who, 40), n: Math.max(0, Math.min(1e7, Math.round(num(a.n)))), to: str(a.to, 40) })),
    held: (Array.isArray(raw.held) ? raw.held : []).slice(0, 10).map((h) => ({ id: str(h.id, 60).replace(/[^\w-]/g, ""), user: str(h.user, 40), text: str(h.text, 300), why: str(h.why, 40), at: num(h.at) })).filter((h) => h.id),
    shield: typeof raw.shield === "boolean" ? raw.shield : null,
    shoutAt: num(raw.shoutAt),
    // This stream's numbers (counts only, no names), shown to mods under the streamer's name.
    stats: cleanStats(raw.stats),
    can: {
      points: !!can.points, raid: !!can.raid, modes: !!can.modes, ads: !!can.ads, terms: !!can.terms, automod: !!can.automod, unbans: !!can.unbans,
      polls: !!can.polls, preds: !!can.preds, info: !!can.info, vips: !!can.vips, clips: !!can.clips, commercial: !!can.commercial, log: !!can.log,
      shoutout: !!can.shoutout, shield: !!can.shield, announce: !!can.announce,
    },
    at: Date.now(),
  };
}

// A stream's numbers (counts only, no names): live viewers, average, chatters, subs, bits,
// follows. Mods see them under the streamer's name; the last stream's stay for when they're off.
function cleanStats(raw) {
  if (!raw || typeof raw !== "object") return null;
  const num = (x) => (Number.isFinite(x) && x >= 0 ? Math.min(x, 1e9) : 0);
  const stream = String(raw.stream ?? "").replace(/[^0-9TZ:.+-]/g, "").slice(0, 40);
  if (!stream) return null;
  return {
    live: !!raw.live, now: num(raw.now), avg: num(raw.avg), peak: num(raw.peak), chatters: num(raw.chatters),
    subs: num(raw.subs), resubs: num(raw.resubs), gifts: num(raw.gifts), bits: num(raw.bits), follows: num(raw.follows),
    stream, at: num(raw.at),
  };
}

// A Streamer View summary, kept to what the side panel draws.
function cleanView(raw) {
  if (!raw || typeof raw !== "object") return null;
  const str = (x, n = MAX_LEN) => String(x ?? "").slice(0, n);
  const login = (x) => str(x, 25).toLowerCase().replace(/[^a-z0-9_]/g, "");
  const num = (x) => (Number.isFinite(x) ? x : 0);
  const stage = (x) => (Number.isInteger(x) && x >= 0 && x <= 5 ? x : 0); // 5: a warning
  const color = (x) => (/^#[0-9a-f]{6}$/i.test(x || "") ? x : "");
  const list = (x) => (Array.isArray(x) ? x.slice(0, MAX_VIEW_ITEMS) : []);
  return {
    glow: stage(raw.glow),
    chat: raw.chat === "livechat" ? "livechat" : "dock",
    dnd: num(raw.dnd), // Do Not Disturb until then (0: off)
    leads: list(raw.leads).map(login).filter(Boolean), // who chats with Twitch's lead moderator badge
    mods: (Array.isArray(raw.mods) ? raw.mods.slice(0, 200) : []).map(login).filter(Boolean), // the channel's mods, from Twitch (Mod's list of mods)
    waiting: list(raw.waiting).map((q) => ({
      id: str(q.id, 60), from: login(q.from), text: str(q.text), at: num(q.at), note: !!q.note, stage: stage(q.stage), nudges: stage(q.nudges),
      options: list(q.options).map((o) => str(o, MAX_OPTION_LEN)),
    })),
    answers: list(raw.answers).map((a) => ({
      id: str(a.id, 60), to: login(a.to), text: str(a.text), said: str(a.said), code: /^[ynmsotcx]$/.test(a.code) ? a.code : "c", at: num(a.at),
    })),
    // The group feed: lines already dealt with, kept a while with the answer (the dock picks which).
    talked: list(raw.talked).map((q) => ({
      id: str(q.id, 60), from: login(q.from), text: str(q.text), at: num(q.at), note: !!q.note, said: str(q.said), code: /^[ynmsotcx]$/.test(q.code) ? q.code : "", doneAt: num(q.doneAt),
    })),
    notes: list(raw.notes).map((f) => ({
      id: str(f.id, 60), kind: ["info", "love", "chat", "seen"].includes(f.kind) ? f.kind : "info", from: login(f.from), text: str(f.text, MAX_FLAGGED_LEN),
      chatter: str(f.chatter, 25), chatterColor: color(f.chatterColor), color: color(f.color), at: num(f.at),
    })),
  };
}
