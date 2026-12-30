// Streamer Buddy System: the hub where a streamer and the people around them
// (mods, regulars) ask each other quick questions. The same page runs as:
//   - the streamer's OBS dock (Docks → Custom Browser Docks), and its pop-out
//     windows (?popout)
//   - the hub in Twitch Space's Chrome side panel (?embed=ext, inside an
//     iframe: sign-in is handed over by the extension, see below)
//   - a phone deck (?deck), added to a home screen like an app: big tiles that
//     send a question, quick info or a !vanish note in one tap, like a Stream
//     Deck. It signs in with Twitch's code sign-in (twitch.tv/activate), since
//     home-screen apps can't always come back from a sign-in page
//   - a chat dock (?livechat, to use in place of OBS's Twitch chat dock): for a
//     streamer who's live, so just the one-row bar on top of Twitch's own embedded
//     chat. It receives everything but only sends messages and questions. The top bar
//     lists all your mods (lead mods first): glowing green while they're online, grayed
//     with a badge while they're not, a broken chain if they're not on Streamer Buddy yet;
//     once they're in the chat this stream, ringed green, orange, yellow, then white by
//     how recently they chatted. ?channel=<name> shows another channel's chat
// Everyone talks through the relay (relay/ in this repo, on Cloudflare): a
// WebSocket that signs in with your Twitch sign-in, keeps connections and the
// week's questions, and says who's online. Questions wait there for anyone
// who's offline.
//
// What's on screen:
//   - the top bar: one profile-picture dot per connection, ring glowing green while
//     they're online, faded until they've added you back. Something waiting
//     from someone makes their dot pulse in their Twitch chat color with a
//     count. Clicking a waiting dot shows the cards (popped out into a window
//     of their own in OBS, which closes itself once nothing's waiting);
//     clicking a quiet dot opens their page: an Ask box for them and the log of
//     everything between you (questions both ways, answers, seen or not), each
//     clearable, or all.
//   - the newest question (or answer to yours, or connection request) right in
//     the bar with its buttons, so an OBS dock kept one row tall works on its
//     own; a bar that short opens Ask and Connections as pop-outs too
//   - the bar's quick strip: fast notes from the Ask box's "Quick info" (2
//     minutes) and "!vanish notes"
//     (30 seconds, fading in and out fuzzily); nothing's stored, so only people
//     online get them
//   - Stats: for each connection, what's public from Twitch (live, viewers,
//     followers, chat mode, next stream, latest clip) plus, if they share, what
//     their own OBS panel records: subs, gifts, bits, follows, raids, ad timing,
//     hype trains and viewer averages and highs (from the day it's switched on)
//   - cards below the bar when there's room: questions to you with six
//     one-tap answers or your own reply; answers to yours with "Mark as seen"
//     (the person who answered sees "✓ Seen", and a notice in the bar); nothing
//     clears by itself
//   - a streamer's one-row bar sends what isn't a question as a plain message: no
//     answer buttons, just "Mark as seen" (the streamer gets the notice) or a reply
//   - in the side panel, a button for how connections see you: online, idle or
//     offline
//
// Connections: two people can ask each other once both have added each other;
// someone who added you shows as a request you can add back.
//
// Updates: index.html loads these files under version.txt; while open it
// checks version.txt every minute and reloads itself when it changes (not
// while you're typing).
//
// Saved in this page's localStorage (OBS keeps it between restarts; inside the
// side panel's iframe it's the iframe's own):
//   "token"    the Twitch sign-in
//   "chatToken"  custom chat's own sign-in (ownchat.js), never sent to the relay
//   "ownChat", "ownChatPicked", "ownChatFailed"  custom chat: on or off, picked Twitch's
//              chat by hand, and when and why it last fell back
//   "ui"       { question id: { closed, waitClosed, cleared, gone } }  what you've
//              closed or cleared here (per device; the relay keeps the rest)
//   "ids", "pics", "colors"  Twitch user ids, profile pictures, chat colors
//   "streamTally"  this stream's numbers for the strip above chat (viewer average, subs,
//              bits, follows), and in "who" the names behind them for the stream report:
//              kept on this computer, replaced by the next stream (one that starts within two
//              hours of the last carries the count on), the names gone after a week anyway
//   "tallyStars"  which of those numbers are in the strip above chat
//   "sound"    whether to make a sound when something arrives (on by default in OBS)
//   "pings"    what's been pinged, so a reload doesn't ping again
//   "lastTo"   who you last sent to, where sending starts from next time
//   "chatBeen-<channel>"  { stream, logins } who's been in the chat this stream
//
// Open with ?demo to try it without signing in. On this Mac, ?dev=<name> signs
// in as anyone against the local test relay.

(() => {
  // Signing in says who you are, and lets Twitch tell this page who your channel's mods are
  // and which channels you mod (for the Your mods / Channels I mod groups). Nothing else.
  const MOD_SCOPES = ["moderation:read", "user:read:moderated_channels"];
  // Who your channel's VIPs are (Alex, 2026-12-24): a VIP you're connected with can message you
  // like a mod, marked as a VIP's. Asked for at sign-in from now on; a sign-in from before
  // just has no VIP list until you sign in again (so it isn't one of MOD_SCOPES, which every
  // sign-in must have for the mod lists to load at all).
  const VIP_SCOPE = "channel:read:vips";
  const SCOPES = [...MOD_SCOPES, VIP_SCOPE].join(" ");
  // What sharing stream stats needs from Twitch (a streamer grants it once).
  const STATS_SCOPES = ["channel:read:subscriptions", "bits:read", "channel:read:ads", "channel:read:hype_train", "moderator:read:followers"];
  const SAMPLE_MS = 60 * 1000;
  const HELIX = "https://api.twitch.tv/helix";
  const MAX_LEN = 200;
  const UPDATE_CHECK_MS = 60 * 1000;
  // Twitch's sign-in sends the page back without its address options (?livechat, &ownchat,
  // &channel=...), so they're kept just before leaving and put back on the way in.
  const RETURN_KEY = "signinReturn";
  const backFromSignin = location.hash.includes("access_token") || /[?&]error=/.test(location.search);
  const params = new URLSearchParams((backFromSignin && localStorage.getItem(RETURN_KEY)) || location.search);
  const DEMO = params.has("demo");
  // The public demo (demo/index.html): the page is inside it, with a pretend relay and a
  // pretend Twitch running in the demo page and storage of its own (demo/sandbox.js), so it
  // behaves like testing on this Mac and never reaches the real relay or anyone's sign-in.
  const SANDBOX = params.has("sandbox") && window.parent !== window && !!window.SANDBOX_RELAY;
  const TESTING = location.hostname === "localhost" || SANDBOX;
  const DEV = TESTING ? params.get("dev") : null;
  // The popped-out window (OBS): its own connection to the relay, same saved data.
  const POPOUT = params.has("popout");
  // Inside Twitch Space's side panel: sign-in comes from the extension.
  const EMBED = params.get("embed") === "ext";
  const DECK = params.has("deck");
  // Twitch only returns to the bare address after a sign-in, so the sign-in's
  // state remembers this was the chat dock.
  const LIVECHAT = !POPOUT && !EMBED && !DECK && (params.has("livechat") || (new URLSearchParams(location.hash.slice(1)).get("state") || params.get("state") || "").endsWith("-livechat"));
  const STREAMER = LIVECHAT || params.has("streamer"); // and the windows it pops out
  // The streamer's OBS panels get the glowing edge and pings (see "Pings" below).
  const PINGS_HERE = !POPOUT && !EMBED && !DECK;

  // An answer picture (see framed below) gets class ans-pic, which draws it bigger.
  const svg =(paths, size = 18) => `<svg viewBox="0 0 20 20" width="${size}" height="${size}"${paths.includes("<image") ? ' class="ans-pic"' : ""} aria-hidden="true">${paths}</svg>`;
  const LINE = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
  // Plain line icons, for places that aren't the streamer's answer (seen ticks, the heart
  // in the feed, the question tile).
  const GLYPH = {
    y: `<path d="M4 10.5l4 4 8-9" ${LINE} stroke-width="2.4"/>`,
    n: `<path d="M5 5l10 10M15 5L5 15" ${LINE} stroke-width="2.4"/>`,
    m: `<path d="M7 7.2a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 1.8v.7" ${LINE} stroke-width="2.2"/><circle cx="10" cy="15.6" r="1.3" fill="currentColor"/>`,
    t: '<path d="M10 17s-6.5-4-6.5-8.6A3.6 3.6 0 0 1 10 6.2a3.6 3.6 0 0 1 6.5 2.2C16.5 13 10 17 10 17z" fill="currentColor"/>',
  };
  // The streamer's four answers are little pictures with rounded corners (no frame).
  // Later: let mods and streamers pick their own pictures per person.
  const framed = (src) => `<image href="${src}" x="0" y="0" width="20" height="20" preserveAspectRatio="xMidYMid slice" style="clip-path:inset(0 round 4px)"/>`;
  const ANSWERS = {
    y: { label: "Yes", icon: framed("icons/answer-yes.gif") },
    n: { label: "No", icon: framed("icons/answer-no.gif") },
    m: { label: "Maybe", icon: framed("icons/answer-maybe.gif") },
    s: { label: "Soon", icon: `<path d="M5 2.5h10M5 17.5h10M6 2.5c0 4 8 4.5 8 7.5s-8 3.5-8 7.5M14 2.5c0 4-8 4.5-8 7.5s8 3.5 8 7.5" ${LINE} stroke-width="1.8"/>` },
    o: { label: "OK", icon: '<path d="M7 9l3-6c1.2 0 2 .8 2 2v3h3.5a1.5 1.5 0 0 1 1.5 1.8l-1.1 6A1.5 1.5 0 0 1 14.4 17H7zM3 9h3v8H3z" fill="currentColor"/>' },
    t: { label: "Loved", icon: framed("icons/answer-thanks.png") }, // Tom with hearts
    a: { label: "Agree", icon: framed("icons/react-agree.png") },
    l: { label: "Laughing", icon: framed("icons/react-laugh.png") },
    f: { label: "Flirty", icon: framed("icons/react-flirty.png") },
    w: { label: "Taking notes", icon: framed("icons/react-notes.png") },
    b: { label: "Something bad", icon: framed("icons/react-bad.png") },
    c: { label: "Replied", icon: `<path d="M3 4h14v9H8l-4 3v-3H3z" ${LINE} stroke-width="1.8"/>` }, // a typed reply
    x: { label: "", icon: `<path d="M3 10.6V4a1 1 0 0 1 1-1h6.6l6.7 6.7a1 1 0 0 1 0 1.4l-5.6 5.6a1 1 0 0 1-1.4 0z" ${LINE} stroke-width="1.7"/><circle cx="7" cy="7" r="1.3" fill="currentColor"/>` }, // one of the asker's own options
  };
  const STANDARD = ["y", "n", "m", "s", "o", "t"];
  // What goes inside an answer button. For the streamer's four (heart, check, X, ?) the
  // plain icon is the button and its picture sits just above it; tapping either answers.
  const answerFace = (code, size) => (STREAMER && GLYPH[code] ? `<span class="ans-emote">${svg(ANSWERS[code].icon, size)}</span>${svg(GLYPH[code], size)}` : svg(ANSWERS[code].icon, size));
  const TAG_ICON = `<svg viewBox="0 0 20 20" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 10.6V4a1 1 0 0 1 1-1h6.6l6.7 6.7a1 1 0 0 1 0 1.4l-5.6 5.6a1 1 0 0 1-1.4 0z"/><circle cx="7" cy="7" r="1.2" fill="currentColor"/></svg>`;
  const PEOPLE_ICON = `<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="7.5" cy="6.5" r="3"/><path d="M2 17c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><circle cx="14" cy="7.5" r="2.4"/><path d="M14.5 12.2c2.2.3 3.8 2 3.8 4.3"/></svg>`;
  // Accounts whose picture gets a bright ring everywhere, so they stand out
  // (Alex's own channel).
  const HIGHLIGHT = { myspacetomofficial: "#3fb2ff" };

  // A question's answer buttons, in the asker's order: { code, label }. The
  // asker's own options are code "x" with their label.
  const optionsOf = (q) => (q.options || STANDARD).map((o) => (o.startsWith("+") ? { code: "x", label: o.slice(1) } : { code: o, label: ANSWERS[o].label }));
  // The streamer's answers, whatever the asker offered: heart, check, X and ? (maybe),
  // heart on the left. Anything else is a typed reply. The relay always accepts these.
  const STREAMER_ANSWERS = ["t", "y", "n", "m"];
  // The mods' own five reactions to what's said to the streamer (Alex, 2026-12-27): not the
  // streamer's pictures. Offered once the relay keeps them ("modReacts").
  const MOD_REACTS = ["a", "l", "f", "w", "b"];
  const answerChoices = (q) => (STREAMER ? STREAMER_ANSWERS.map((code) => ({ code, label: ANSWERS[code].label })) : optionsOf(q));
  // What an answer says: a typed reply or own option's words, else its label.
  const said = (a) => (a.code === "c" || a.code === "x" ? a.text : ANSWERS[a.code].label);

  const main = document.getElementById("main");
  const statusEl = document.getElementById("status");
  const dotsEl = document.getElementById("dots");
  const peekEl = document.getElementById("peek");
  const askBtn = document.getElementById("askBtn");
  const modBtn = document.getElementById("modBtn");
  const peopleBtn = document.getElementById("peopleBtn");
  const presenceBtn = document.getElementById("presenceBtn");
  const quickAsk = document.getElementById("quickAsk");
  const quickEl = document.getElementById("quick");
  const flashesEl = document.getElementById("flashes");
  const pinsEl = document.getElementById("pins");
  const quickTo = document.getElementById("quickTo");
  const quickText = document.getElementById("quickText");
  const askFull = document.getElementById("askFull");
  const statsBtn = document.getElementById("statsBtn");
  const chatBtn = document.getElementById("chatBtn");
  // The old "Back to chat" bubble is gone (every page has its own Close); a cached older
  // index.html may still have it.
  document.getElementById("homeChatBtn")?.remove();
  const dndBtn = document.getElementById("dndBtn");
  // Do Not Disturb's icon: a middle finger, smooth and solid like the bar's other icons (also
  // set here, for a cached older index.html).
  const DND_HAND = '<svg class="bar-ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M9.7 3.4a2.2 2.2 0 0 1 4.4 0v11.4H9.7z"/><path d="M4.9 10.6a2 2 0 0 1 4 0v5h-4zM14.9 10.6a2 2 0 0 1 4 0v5h-4zM19.7 12.1a1.55 1.55 0 0 1 3.1 0v4h-3.1z"/><path d="M4.9 14.2h17.9v1.9c0 3.9-2.9 6.7-6.9 6.7h-3.8c-2.3 0-4.1-.8-5.5-2.5l-4.9-5.6a1.9 1.9 0 0 1 0-2.6c.7-.7 1.7-.7 2.4 0z"/></svg>';
  dndBtn?.querySelector("svg")?.replaceWith(Object.assign(document.createElement("template"), { innerHTML: DND_HAND }).content.firstChild);
  // The streamer's OBS dock wears the Tom Tools look, and its icons are the
  // extension's (Alex, 2026-12-28; dock.css, "The Tom Tools look"). Small spots are thin lines with
  // round ends, here. The bar's buttons are STEP_ICON below: he
  // found the filled-in, shaded pixel art of the dashboard's rail too much on the dock.
  const lineIcon = (d, size = 18) => `<svg class="bar-ico ln" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${d}</svg>`;
  const LN_ICON = {
    list: '<path d="M8.5 6H21M8.5 12H21M8.5 18H21M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>', // the dashboard's button for the list of numbers
    star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>',
  };
  // The middle set: thin outlines whose corners and curves go in very small square steps, on a 24
  // grid. People is the extension's own (its dashboard.js, 2026-12-27); the
  // hand is still the middle finger.
  const STEP_ICON = {
    stats: '<path d="M11 4.5H7.5V6h-2v1.5H4v2H2.5v7H4v2h1.5V20h2v1.5h7V20h2v-1.5H18v-2h1.5V13H11zM14.5 2.5H17V4h2v1.5h1.5v2H22v2h-7.5z"/>',
    hand: '<path d="M10 13V4h1V3h2v1h1v9M10 10.5H9v-1H7v1H6v4M14 10.5h1v-1h2v1h1v3M18 11.5h1v-1h1.5v1h1v5h-1v2h-1V20H18v1h-8v-1H8.5v-1.5H7V17H5.5v-1.5H4V14H3v-2h1v-1h2"/>',
    sliders: '<path d="M3 7.5h9M18 7.5h3M13 4.5h4v1h1v4h-1v1h-4v-1h-1v-4h1zM3 16.5h3M12 16.5h9M7 13.5h4v1h1v4h-1v1H7v-1H6v-4h1z"/>',
    people: '<path d="M8 3.8h3v1h1.5v6H11v1H8v-1H6.5v-6H8zM2 20.5v-2h1V17h1.5v-1H6v-1h7v1h1.5v1H16v1.5h1v2M15.5 3.8H17v1h1.5v6H17v1h-1.5M18.5 15h1v1h1v1.5H22v3"/>',
  };
  const stepIcon = (name) => `<svg class="bar-ico step" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">${STEP_ICON[name]}</svg>`;
  // The ones beside the chat box: filled in, one flat color, small (Alex, 2026-12-28). On a 16
  // grid, one pixel of the drawing to one of the screen.
  const SOLID_ICON = {
    search: 'M4 1h6v1h-6zM2 2h10v1h-10zM2 3h3v1h-3zM9 3h3v1h-3zM1 4h3v1h-3zM10 4h3v1h-3zM1 5h2v1h-2zM11 5h2v1h-2zM1 6h2v1h-2zM11 6h2v1h-2zM1 7h2v1h-2zM11 7h2v1h-2zM1 8h2v1h-2zM11 8h2v1h-2zM1 9h3v1h-3zM10 9h3v1h-3zM2 10h3v1h-3zM9 10h3v1h-3zM2 11h11v1h-11zM4 12h9v1h-9zM11 13h3v1h-3zM12 14h3v1h-3zM13 15h2v1h-2z',
    quick: 'M1 1h14v1h-14zM0 2h16v1h-16zM0 3h16v1h-16zM0 4h4v1h-4zM12 4h4v1h-4zM0 5h16v1h-16zM0 6h16v1h-16zM0 7h4v1h-4zM9 7h7v1h-7zM0 8h16v1h-16zM0 9h16v1h-16zM1 10h14v1h-14zM3 11h4v1h-4zM3 12h3v1h-3zM3 13h2v1h-2z',
    emotes: 'M5 1h6v1h-6zM3 2h10v1h-10zM2 3h12v1h-12zM2 4h12v1h-12zM1 5h3v1h-3zM6 5h4v1h-4zM12 5h3v1h-3zM1 6h3v1h-3zM6 6h4v1h-4zM12 6h3v1h-3zM1 7h14v1h-14zM1 8h3v1h-3zM5 8h6v1h-6zM12 8h3v1h-3zM1 9h3v1h-3zM12 9h3v1h-3zM1 10h4v1h-4zM11 10h4v1h-4zM2 11h12v1h-12zM2 12h12v1h-12zM3 13h10v1h-10zM5 14h6v1h-6z',
  };
  // The dashboard's sword for a stream you mod: its far end is the biggest, so it comes at you.
  const PX_SWORD = '<svg class="bar-ico px" viewBox="0 0 16 16" width="16" height="16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M10 0h6v1h-6zM10 1h6v1h-6zM9 2h7v1h-7zM8 3h8v1h-8zM8 4h8v1h-8zM7 5h9v1h-9zM7 6h7v1h-7zM2 7h2v1h-2zM6 7h7v1h-7zM2 8h9v1h-9zM3 9h6v1h-6zM4 10h4v1h-4zM3 11h5v1h-5zM2 12h3v1h-3zM6 12h3v1h-3zM0 13h4v1h-4zM7 13h2v1h-2zM0 14h3v1h-3zM0 15h3v1h-3z"/><path fill="#eef6ff" fill-opacity=".2" d="M10 0h2v1h-2zM10 1h3v1h-3zM9 2h4v1h-4zM8 3h4v1h-4zM8 4h3v1h-3zM7 5h3v1h-3zM7 6h3v1h-3zM2 7h2v1h-2zM6 7h3v1h-3zM3 8h5v1h-5zM4 9h3v1h-3zM0 13h2v1h-2zM0 14h1v1h-1z"/><path fill="#eef6ff" fill-opacity=".46" d="M12 0h4v1h-4zM13 1h2v1h-2zM13 2h1v1h-1zM12 3h1v1h-1zM11 4h1v1h-1zM10 5h1v1h-1z"/><path fill="#000" fill-opacity=".32" d="M15 1h1v1h-1zM14 2h2v1h-2zM13 3h3v1h-3zM12 4h4v1h-4zM11 5h5v1h-5zM10 6h4v1h-4zM9 7h4v1h-4zM8 8h3v1h-3zM7 9h2v1h-2zM7 10h1v1h-1z"/><path fill="#000" fill-opacity=".52" d="M6 10h1v1h-1zM5 11h3v1h-3zM4 12h1v1h-1zM6 12h3v1h-3zM3 13h1v1h-1zM7 13h2v1h-2zM2 14h1v1h-1zM1 15h2v1h-2z"/></svg>';
  if (LIVECHAT) {
    window.sbsSolidIcon = (name) => `<svg class="solid" viewBox="0 0 16 16" width="16" height="16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="${SOLID_ICON[name]}"/></svg>`; // for ownchat.js
    for (const [id, name] of [["dndBtn", "hand"], ["peopleBtn", "people"], ["settingsBtn", "sliders"]]) {
      document.getElementById(id)?.querySelector("svg")?.replaceWith(Object.assign(document.createElement("template"), { innerHTML: stepIcon(name) }).content.firstChild);
    }
  }
  // Behind the bar's buttons: the mods' corner glow and halftone nebula (the extension's
  // dashboard.js, nebulaStart), in purple and out of the right corner (Alex, 2026-12-28). A grid
  // of 4px cells; each reads how thick the gas is there (layered soft noise, bent by itself,
  // drifting slowly), snapped to a few steps with an ordered dither, and is printed as a dark
  // square with a round dot on it, bigger and brighter where it's thick. dock.css fades it out
  // toward the mods' pictures. Drawn twice a second, like the dashboard's, and not while the dock is hidden.
  function nebulaStart(bar) {
    const W = 300, CELL = 4, COLS = W / CELL, LEVELS = 6, INK = [[24, 12, 56], [84, 40, 160], [145, 70, 255], [205, 180, 255], [58, 58, 190]];
    const sky = Object.assign(document.createElement("div"), { className: "bar__sky", ariaHidden: "true" });
    const canvas = document.createElement("canvas");
    sky.append(canvas);
    bar.append(sky);
    const g = canvas.getContext("2d");
    if (!g) return;
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const hash = (x, y) => {
      const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return n - Math.floor(n);
    };
    const soft = (v) => v * v * (3 - 2 * v);
    const noise = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), tx = soft(x - xi), ty = soft(y - yi);
      return (hash(xi, yi) * (1 - tx) + hash(xi + 1, yi) * tx) * (1 - ty) + (hash(xi, yi + 1) * (1 - tx) + hash(xi + 1, yi + 1) * tx) * ty;
    };
    const fbm = (x, y) => noise(x, y) * 0.53 + noise(x * 2.03 + 17.1, y * 2.03 + 9.2) * 0.27 + noise(x * 4.1 + 3.7, y * 4.1 + 31.4) * 0.13 + noise(x * 8.3 + 51, y * 8.3 + 7) * 0.07;
    const step = (a, b, v) => soft(Math.max(0, Math.min(1, (v - a) / (b - a))));
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const began = performance.now();
    let size = "";
    const paint = () => {
      const rows = Math.ceil(bar.clientHeight / CELL), dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (!rows) return;
      const now = `${rows}@${dpr}`;
      if (now === size && calm.matches) return; // it holds still: once is enough
      if (now !== size) { // the bar wrapped onto a second row, or back
        size = now;
        canvas.width = W * dpr;
        canvas.height = rows * CELL * dpr;
        canvas.style.height = `${rows * CELL}px`;
      }
      const t = calm.matches ? 3 : (performance.now() - began) / 1000 * 0.05;
      g.setTransform(-dpr, 0, 0, dpr, W * dpr, 0); // mirrored: it starts at the right edge
      g.clearRect(0, 0, W, rows * CELL);
      for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < COLS; cx++) {
        const u = cx * 0.056, v = cy * 0.056;
        const qx = fbm(u + t * 0.7, v), qy = fbm(u + 5.2, v + 1.3 - t * 0.5);
        const n = fbm(u + 1.5 * qx + t * 0.4, v + 1.5 * qy - t * 0.25);
        const off = 1 - cx / COLS; // 1 at the right edge ... 0 where it ends
        const d = step(0.52, 0.9, n + 0.1 * off) * Math.min(1, off * 1.7);
        const dither = (BAYER[(cx % 4) + (cy % 4) * 4] + 0.5) / 16;
        const dq = Math.max(0, Math.min(1, Math.floor(d * LEVELS + dither) / LEVELS));
        const x = cx * CELL, y = cy * CELL;
        const mid = mix(INK[1], INK[4], step(0.4, 0.62, fbm(u * 0.45 + 11, v * 0.45 - 3 + t * 0.2)));
        if (dq > 0) {
          g.fillStyle = rgba(mix(INK[0], mid, dq * 0.6), 0.4 + dq * 0.25);
          g.fillRect(x, y, CELL, CELL);
        }
        g.fillStyle = dq === 0 ? rgba(INK[1], 0.16 * off) : rgba(mix(mid, mix(INK[2], INK[3], 0.12), dq * 0.7), 0.5 + dq * 0.2);
        g.beginPath();
        g.arc(x + CELL / 2, y + CELL / 2, (0.12 + 0.46 * Math.sqrt(dq)) * CELL, 0, 6.2832);
        g.fill();
      }
    };
    paint();
    setInterval(() => document.hidden || paint(), 500);
  }
  if (LIVECHAT) nebulaStart(document.querySelector(".bar"));
  const dndLabel = document.getElementById("dndLabel");
  const chatCount = document.getElementById("chatCount");
  // The side panel's bar icons: Pixelarticons (MIT, via All SVG Icons), on a 24-grid of 2px
  // pixels, drawn at 18px so each pixel lands on whole screen pixels on a sharp screen.
  const PX_USER = '<svg viewBox="0 0 24 24" width="18" height="18" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M9 2h6v2H9zm0 8h6v2H9zm6-6h2v6h-2zM7 4h2v6H7zM4 18h2v4H4zm14 0h2v4h-2zM8 14h8v2H8zm-2 2h2v2H6zm10 0h2v2h-2z"/></svg>';
  // Messages tab. Made here if this copy of index.html predates it (a browser can keep an
  // older page for a few minutes after an update, next to the newer dock.js).
  const msgBtn = document.getElementById("msgBtn") || (() => {
    const b = document.createElement("button");
    b.className = "pill pill--icon msg-btn";
    b.id = "msgBtn";
    b.type = "button";
    b.title = b.ariaLabel = "Messages";
    b.hidden = true;
    b.innerHTML = PX_USER + '<span class="pill__count" id="msgCount"></span>';
    document.getElementById("peopleBtn").before(b);
    return b;
  })();
  const msgCount = document.getElementById("msgCount");
  // Mod tools: a broad pixel sword at the Twitch mod badge's angle, its far face a shade darker.
  const BAR_SWORD = '<svg class="sword-ico" viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M11 1h3v1h-3zM10 2h3v1h-3zM9 3h3v1h-3zM8 4h3v1h-3zM7 5h3v1h-3zM6 6h3v1h-3zM2 7h2v1h-2zM5 7h3v1h-3zM3 8h4v1h-4zM4 9h2v1h-2zM4 10h3v1h-3zM3 11h2v1h-2zM6 11h2v1h-2zM1 12h3v1h-3zM7 12h1v1h-1zM1 13h3v1h-3zM2 14h1v1h-1z"/><path fill="currentColor" opacity=".62" d="M14 1h1v1h-1zM13 2h2v1h-2zM12 3h3v1h-3zM11 4h3v1h-3zM10 5h3v1h-3zM9 6h3v1h-3zM8 7h3v1h-3zM7 8h3v1h-3zM6 9h3v1h-3zM7 10h1v1h-1z"/></svg>';
  // Mod's button: the StreamSpace mark, one color (icons/ts-mark-mono.svg, cropped to the mark).
  const SS_MARK = '<svg class="mark-ico" viewBox="50 25 650 750" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M125,50l-50,125v475h150v100h100l100-100h125l175-175V50H125ZM650,450l-100,100h-150l-100,100v-100h-125V125h475v325Z"/><path fill="currentColor" d="M429.87,215.86c0-28.14,23-50.96,51.36-50.96s51.36,22.81,51.36,50.96-23,50.97-51.36,50.97-51.36-22.82-51.36-50.97ZM481.22,279.02c-18.07,0-34.54,6.62-47.21,17.5-7.41-20.96-27.47-36.01-51.13-36.01-14.51,0-27.66,5.69-37.38,14.9-4.9-15.1-19.16-26.04-36.02-26.04-20.89,0-37.83,16.8-37.83,37.54h-.12v65.06h56.98v55.55h80.24v67.42h144.73v-124.23c0-39.59-32.35-71.69-72.25-71.69ZM382.89,251.36c21.29,0,38.54-17.12,38.54-38.25s-17.25-38.24-38.54-38.24-38.53,17.12-38.53,38.24c0,21.13,17.26,38.25,38.53,38.25ZM309.49,242.98c14.85,0,26.9-11.94,26.9-26.69s-12.04-26.69-26.9-26.69-26.89,11.94-26.89,26.69c0,14.74,12.04,26.69,26.89,26.69Z"/></svg>';
  const toolsBtn = document.getElementById("toolsBtn") || (() => {
    const b = document.createElement("button");
    b.className = "pill pill--icon tools-btn";
    b.id = "toolsBtn";
    b.type = "button";
    b.title = b.ariaLabel = "Mod tools";
    b.hidden = true;
    b.innerHTML = BAR_SWORD;
    modBtn.after(b);
    return b;
  })();
  let chatFrom = ""; // "messages" when a chat was opened from Messages (its back button goes there)

  let me = null; // { login, id }

  // ===== Invite links (the relay explains them) ============================================
  // Opening someone's invite link (?invite=…) keeps it on this device until you're signed
  // in (Twitch's sign-in leaves the page), then uses it: you and whoever sent it are added to
  // each other in one go.
  const INVITE_RE = /^[a-hj-km-np-z2-9]{10}$/;
  {
    const code = (params.get("invite") || "").toLowerCase();
    if (INVITE_RE.test(code)) localStorage.setItem("pendingInvite", code);
  }
  const pendingInvite = () => {
    const code = localStorage.getItem("pendingInvite") || "";
    return INVITE_RE.test(code) ? code : "";
  };
  let redeeming = false; // a pending invite has been sent on this connection
  let inviteLink = ""; // the invite link you made last, shown under Connections
  let inviteWait = false;

  // ===== Problem reports and feedback (the relay explains them) ============================
  // An error in this page's own code is reported to the relay: the error and where in the
  // code, never anything anyone typed. Each kind once per page load, and five at most.
  const oopsWaiting = []; // reports made before the relay was there
  const oopsSent = new Set();
  const PAGE_MODE = LIVECHAT ? "obs" : EMBED ? "panel" : "page";
  function reportOops(msg, where) {
    msg = String(msg || "").slice(0, 300);
    where = String(where || "").replace(/https?:\/\/[^/ ]+\//g, "").replace(/\?[^:\s)]*/g, "").trim().slice(0, 200);
    const key = `${msg}|${where}`;
    if (!msg || DEMO || oopsSent.has(key) || oopsSent.size >= 5) return;
    oopsSent.add(key);
    const m = { t: "oops", msg, where, mode: PAGE_MODE, build: window.DOCK_VERSION || "" };
    try {
      if (socket?.readyState === 1 && ready) return void socket.send(JSON.stringify(m));
    } catch {} // an error before the relay part of this file has even run
    oopsWaiting.push(m);
  }
  const ownFile = (f) => /\/(dock|ownchat|config)\.js/.test(String(f || ""));
  addEventListener("error", (e) => ownFile(e.filename) && reportOops(e.message, `${String(e.filename).split("/").pop()}:${e.lineno}:${e.colno}`));
  addEventListener("unhandledrejection", (e) => {
    const stack = String(e.reason?.stack || "");
    const line = stack.split("\n").find((l) => ownFile(l));
    if (line) reportOops(e.reason?.message || e.reason, line.replace(/^\s*at\s+/, ""));
  });
  let reportsNew = 0; // the owner's: feedback and new kinds of error since they last looked
  let reportsOpen = false;
  let reportsData = null;
  // The side panel opens on Mod (the sword): the stream you're on.
  const HOME_VIEW = DECK ? "deck" : EMBED ? "mod" : "cards";
  // The extension's Messages panel in Twitch's Stream Manager asks to start on Messages (?embed=ext&view=messages).
  // The extension's panel in Twitch's Stream Manager (?embed=ext&view=quick) is a quick version
  // of the side panel: only the one panel that fits you on that channel. On your own channel
  // that's the streamer's (the message box to your mods, and what's waiting on you); on a
  // channel you mod it's Mod. No Messages page (profile, Top 8) and no Mod tools tab; chats
  // opened from the panel go back to it.
  const QUICK = EMBED && params.get("view") === "quick";
  // One part of the quick panel's Mod on its own (&part=feed, redeems, favorites or messages):
  // the extension shows each as a separate small panel in Twitch's Mod View. Only what's
  // shown changes (dock.css, body.qkpart--…); the panel works the same underneath.
  // (&part=connections: Secret Chat on this channel, the lines only your connections
  // and the mods see, as a list, for Mod View, where they don't show in Twitch's chat.)
  // (&part=messenger: the StreamSpace dashboard's small Streamer messages module: the group
  // feed with the message box and its three kinds under it, and nothing else.)
  const PART = QUICK && /^(feed|redeems|favorites|messages|connections|messenger|chattools)$/.test(params.get("part") || "") ? params.get("part") : "";
  // One page of the side panel on its own (?embed=ext&view=messages&solo=1, or view=people,
  // or view=tools): the StreamSpace dashboard's big modules. Messenger is the Messages page
  // (your direct messages, groups, who's online), Connections is the Connections page (your
  // profile, your Top 8, your people and everything under them), Mod tools is the Mod tools
  // page. No bar of tabs across the top: the dashboard's rail is how you get to each.
  const SOLO = EMBED && !QUICK && params.get("solo") === "1" && /^(messages|people|tools)$/.test(params.get("view") || "") ? params.get("view") : "";
  let redeemFind = ""; // what's typed in the Redeems part's search box (kept if things redraw)
  const home = () => (QUICK ? (me && tabChannel && tabChannel === me.login ? "cards" : "mod") : HOME_VIEW);
  // Where a chat or a group's page goes back to.
  const msgsHome = () => (QUICK ? home() : EMBED && SOLO !== "people" ? "messages" : "people");
  // What the way back to it is called: the dashboard's Messenger module is the Messages page alone.
  const msgsBack = () => (msgsHome() === "people" ? "‹ Connections" : SOLO === "messages" ? "‹ Messenger" : "‹ Messages");
  let quickFor = ""; // who and which channel the quick panel last picked its panel for
  let view = POPOUT && /^(ask|people|person|chat|stats|group)$/.test(params.get("view")) ? params.get("view") : SOLO ? SOLO : EMBED && params.get("view") === "messages" ? "messages" : HOME_VIEW; // "cards" | "deck" | "ask" | "people" | "person" | "chat" | "stats"
  const drafts = {}; // question id -> reply being typed (kept if things redraw)
  // The Ask box: who to, what's being typed, and what kind ("ask" | "info" | "love").
  // Every question offers the streamer's three answers: heart, check and X.
  const askDraft = { to: (POPOUT && params.get("to")) || "", text: "", note: "", options: ["t", "y", "n"], mode: "ask" };

  // ===== Saved data ========================================================================

  function get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function put(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }

  // From the relay.
  let connections = []; // [{ login, mutual, online }]
  let requests = []; // [login] who added you
  let owner = null; // whose allow list decides who can sign in (everyone's first connection); null: anyone can
  let allowed = null; // the owner's own page only: [{ login, added, joined, used, limit }]
  let asking = []; // the owner's own page only: people turned away, [{ login, at, first, tries }]
  let limit = null; // how many people you can add (your Top 8), when there's an owner
  let tags = {}; // { tag: [logins] } your own groups of connections (Mods, Lead mods, Tech…)
  let myStatus = "modding"; // how connections see you: "modding" (the default) | "online" | "idle" | "offline"
  let mySince = 0; // when you came online (from the relay)
  // Chat: the rooms you're in ({ owner, tag, members: [{ login, online }] }), and a
  // private chat with each mutual connection ({ owner, direct: true, with, members }),
  // and each one's recent messages ({ owner: [{ id, from, text, at }] }).
  let rooms = [];
  let threads = []; // the shared threads you're in ({ owner: "&ann+bo+cy", members }): see Messenger's box
  // Who's live on Twitch (checkLive, at most every 2 minutes each).
  const LIVE_CHECK_MS = 2 * 60 * 1000;
  const liveOf = {}; // login -> { live, at }
  const liveChecking = new Set();
  let chat = {};
  // Stats: what the relay has ({ login: worked-out stats }), whether you share
  // yours, and what Twitch says publicly ({ login: { ..., at } }).
  let stats = {};
  let views = {}; // Streamer View: streamer's login -> what their OBS dock shows (see "Streamer View")
  let statsOn = false;
  const publicStats = {};
  const statsDraft = { who: (POPOUT && params.get("view") === "stats" && params.get("to")) || "" };
  const chatDraft = { owner: (POPOUT && params.get("view") === "chat" && params.get("to")) || "", text: "" };
  const questions = {}; // id -> { id, from, to, text, at, answer, dismissed, seenAt }
  const pending = {}; // id -> true while an answer / seen / dismiss is on its way
  let ready = false; // first state from the relay arrived

  const ui = get("ui", {});
  const ids = get("ids", {});
  const pics = get("pics", {});
  // Testing on localhost: the pretend users get pictures from dev/memes (kept out of git,
  // so only where someone's put them), so a ring glowing round a picture is easy to tell
  // from one that isn't. Never saved.
  if (DEV) {
    for (const who of SANDBOX ? ["streamer", "mod1", "mod2"] : ["streamer", "streamer2", "mod1", "mod2"]) {
      if (pics[who]) continue;
      const url = SANDBOX ? `demo/pics/${who}.webp` : `/dev/memes/${who}.png`;
      fetch(url, { method: "HEAD" }).then((r) => r.ok && ((pics[who] = url), me && render())).catch(() => {});
    }
  }
  const colors = get("colors", {});

  function setUi(id, change) {
    ui[id] = { ...ui[id], ...change };
    for (const k of Object.keys(ui)) if (!questions[k] && ready) delete ui[k]; // the relay forgot it (a week old)
    put("ui", ui);
    render();
  }

  // The questions, as the drawing code wants them: questions to you (inbox)
  // and questions you asked (sent), with what you've closed here.
  let inbox = {};
  let sent = {};
  function derive() {
    inbox = {};
    sent = {};
    for (const q of Object.values(questions)) {
      const u = ui[q.id] || {};
      if (q.to === me?.login) {
        inbox[q.id] = {
          from: q.from, name: q.from, text: q.text, at: q.at, options: q.options, note: q.note, group: q.group, toTag: q.toTag, nudges: q.nudges || 0, warns: q.warns || 0,
          done: !!(q.answer || q.dismissed || q.withdrawn || (q.note && q.seenAt)), answered: q.answer, seenAt: q.seenAt, withdrawn: q.withdrawn,
          sending: !!pending[q.id], cleared: !!u.cleared, gone: !!u.gone,
        };
      } else if (q.from === me?.login) {
        sent[q.id] = {
          to: q.to, text: q.text, at: q.at, note: q.note, seenAt: q.seenAt, group: q.group, toTag: q.toTag, nudges: q.nudges || 0, nudgedAt: q.nudgedAt || 0, warns: q.warns || 0, warnedAt: q.warnedAt || 0, seen: !!u.waitClosed || !!q.dismissed || !!q.withdrawn, withdrawn: q.withdrawn, gone: !!u.gone,
          answer: q.answer && { ...q.answer, acked: q.seenAt ? true : pending[q.id] ? "sending" : false, seen: !!u.closed },
        };
      }
    }
  }

  const trusted = () => connections.map((c) => c.login);
  // Everyone you can ask: "*" for everyone, "#Tag" for one of your tags (with
  // someone askable in it), then each person.
  function targets() {
    const able = connections.filter((c) => c.mutual).map((c) => c.login);
    const tagged = Object.keys(tags).sort().filter((t) => tags[t].some((l) => able.includes(l)));
    return [...(able.length > 1 ? ["*"] : []), ...tagged.map((t) => `#${t}`), ...able];
  }
  function targetLabel(t) {
    const able = connections.filter((c) => c.mutual).map((c) => c.login);
    if (t === "*") return `Everyone (${able.length})`;
    if (t.startsWith("#")) return `${t.slice(1)} (${tags[t.slice(1)].filter((l) => able.includes(l)).length})`;
    return t;
  }
  // Who sending starts with, everywhere (OBS, side panel, pop-outs, phone deck):
  //   1. whoever's stream you're in, if they're a connection (you're most likely their mod);
  //   2. else the last person you talked to (sent to or answered);
  //   3. else the first person.
  // Never a group or Everyone by default, so nothing goes to everyone by accident.
  const isPerson = (t) => t && t !== "*" && !t.startsWith("#");
  // The stream you're in: the channel open beside the side panel, or the chat dock's
  // channel when it's someone else's (in your own stream, it's the last person instead).
  function streamHere() {
    if (EMBED) return watching;
    if (LIVECHAT && me && liveChannel && liveChannel !== me.login) return liveChannel;
    return "";
  }
  function defaultTo() {
    const choices = targets();
    const here = streamHere();
    if (isPerson(here) && choices.includes(here)) return here;
    const last = get("lastTo", "");
    return choices.includes(last) && isPerson(last) ? last : choices.find(isPerson) || choices[0];
  }
  function rememberTo(to) {
    if (!isPerson(to)) return;
    put("lastTo", to);
    if ([...quickTo.options].some((o) => o.value === to)) quickTo.value = to;
  }
  // Walked into someone's stream: sending follows (until you pick someone else).
  function followStream() {
    const here = streamHere();
    if (!me || !isPerson(here) || !targets().includes(here)) return;
    askDraft.to = here;
    deckState.to = here;
    if ([...quickTo.options].some((o) => o.value === here)) quickTo.value = here;
  }
  // What the bar sends: something that reads as a question gets the answer
  // buttons; anything else is a plain message.
  const QUESTION_START = /^(who|what|when|where|why|how|which|can|could|would|should|will|do|does|did|is|are|am|was|were|has|have|had|any|anyone|anybody)\b/i;
  const isQuestion = (text) => text.includes("?") || QUESTION_START.test(text);
  const askOrSay = (text) => (isQuestion(text) ? { options: STANDARD } : { note: true });
  const askedWho = (q) => (q.toTag === "everyone" || !q.toTag ? "everyone" : q.toTag);
  const conn = (login) => connections.find((c) => c.login === login);

  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (tag === "img") e.decoding = "sync"; // pages are rebuilt as things come in: a picture must not blank for a frame
    if (text instanceof Node) e.append(text); // words with a picture in them (answerHint)
    else if (text != null) e.textContent = text;
    return e;
  }

  // The side panel shows the connection glow in its bottom-right corner instead, on
  // every screen (dock.css, .conn-glow).
  const connGlow = EMBED ? document.body.appendChild(el("div", "conn-glow")) : null;
  function setStatus(text, kind) {
    statusEl.textContent = text;
    statusEl.parentElement.title = text; // the glow can't be hovered, so the bar says it
    statusEl.className = `bar__status${kind ? ` bar__status--${kind}` : ""}`;
    if (connGlow) connGlow.className = `conn-glow${text && kind ? ` bar__status--${kind}` : ""}`;
  }

  // A text box that password managers leave alone.
  function textBox(placeholder, value = "", input = el("input")) {
    if (input.tagName === "INPUT") input.type = "text";
    input.placeholder = placeholder;
    input.value = value;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.name = "hub-" + placeholder.toLowerCase().replace(/\W+/g, "-");
    input.setAttribute("data-1p-ignore", "");
    input.setAttribute("data-lpignore", "true");
    input.setAttribute("data-bwignore", "");
    input.setAttribute("data-form-type", "other");
    return input;
  }

  // Every box you write a message in is a text area (Alex, 2026-12-27): one line tall until the
  // words need more, then it grows with them (to about six lines, then it scrolls) instead of
  // running off to the right. Enter sends its form; Shift+Enter starts a new line.
  // The height is worked out here because OBS's own browser can be too old to do it in CSS.
  function growBox(box, enter = true) {
    if (box.tagName !== "TEXTAREA") return box; // an older page for a minute after an update
    box.classList.add("growbox");
    box.rows = 1;
    const fit = () => {
      if (!box.offsetWidth) return;
      const at = box.scrollTop;
      box.style.removeProperty("height"); // back to one line (dock.css), then as tall as the words
      if (box.value && box.scrollHeight > box.clientHeight + 1) box.style.setProperty("height", `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`, "important");
      box.scrollTop = at;
    };
    // Words put in or taken out by the page itself (sent, an emote picked) count too.
    const real = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
    Object.defineProperty(box, "value", { configurable: true, get: () => real.get.call(box), set: (v) => { real.set.call(box, v); fit(); } });
    box.addEventListener("input", fit);
    let wide = 0;
    new ResizeObserver(() => {
      if (box.offsetWidth === wide) return;
      wide = box.offsetWidth; // first on the page, or the dock got wider or narrower
      fit();
    }).observe(box);
    if (enter) box.addEventListener("keydown", (e) => enterSends(e, box));
    return box;
  }
  function enterSends(e, box) {
    if (e.key !== "Enter" || e.shiftKey || e.isComposing || e.defaultPrevented) return;
    e.preventDefault();
    box.form?.requestSubmit();
  }
  Object.assign(window, { sbsGrowBox: growBox, sbsEnterSends: enterSends }); // for ownchat.js
  const messageBox = (placeholder, value) => growBox(textBox(placeholder, value, el("textarea")));
  // Where Send sits under the words (.qk__bar), the strip beside it is part of the box: a click
  // there puts the typing mark in the words.
  function stripTypes(form, input) {
    form.addEventListener("mousedown", (e) => {
      if (e.target !== form) return;
      e.preventDefault();
      input.focus();
    });
  }
  const oneLine = (s) => s.replace(/\s+/g, " ").trim(); // chat is one line, however it was typed

  function bounceTom(space) {
    // A little meteor: the head (spinning) with a faint lunar glow and crater texture, and a
    // faint tail trailing behind whichever way it drifts.
    const tom = el("span", "space__tom");
    const tail = el("span", "space__tail");
    const rock = el("span", "space__rock");
    const face = el("img", "space__face");
    face.src = "icons/tom.png";
    face.alt = "";
    rock.append(face, el("span", "space__craters"));
    tom.append(tail, rock);
    space.append(tom);
    const SIZE = 50; // matches .space__tom
    const SPEED = 22; // pixels a second
    let x = Math.random() * Math.max(0, innerWidth - SIZE);
    let y = Math.random() * Math.max(0, innerHeight - SIZE);
    let dx = Math.random() < 0.5 ? -1 : 1;
    let dy = Math.random() < 0.5 ? -1 : 1;
    const SPIN = 18; // degrees a second; it turns the other way after each bounce
    let turn = 180; // starts upside down
    let spin = Math.random() < 0.5 ? -1 : 1;
    const place = () => {
      tom.style.transform = `translate(${x}px, ${y}px)`;
      rock.style.transform = `rotate(${turn}deg)`;
      tail.style.transform = `rotate(${(Math.atan2(-dy, -dx) * 180) / Math.PI}deg)`; // points back the way it came
    };
    place();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let last = 0;
    const step = (now) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const maxX = Math.max(0, innerWidth - SIZE);
      const maxY = Math.max(0, innerHeight - SIZE);
      x += dx * SPEED * dt;
      y += dy * SPEED * dt;
      turn = (turn + spin * SPIN * dt) % 360;
      if (x <= 0 || x >= maxX) { dx = x <= 0 ? 1 : -1; x = Math.min(Math.max(x, 0), maxX); spin = -spin; }
      if (y <= 0 || y >= maxY) { dy = y <= 0 ? 1 : -1; y = Math.min(Math.max(y, 0), maxY); spin = -spin; }
      place();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ===== Signing in ========================================================================
  // Twitch's implicit sign-in: off to Twitch, back here with the token after "#".
  // In the side panel, Twitch's sign-in page can't open inside the iframe, so
  // the extension does it in a window of its own and hands the token over.

  function signIn() {
    if (DECK) return codeSignIn();
    if (EMBED) return parent.postMessage({ t: "hub-signin" }, "*");
    const state = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + (LIVECHAT ? "-livechat" : "");
    put("signinState", state);
    const q = new URLSearchParams({
      response_type: "token",
      client_id: TWITCH_CLIENT_ID,
      redirect_uri: location.origin + location.pathname,
      scope: get("statsWanted", false) ? [...STATS_SCOPES, ...MOD_SCOPES, VIP_SCOPE].join(" ") : SCOPES,
      state,
    });
    localStorage.setItem(RETURN_KEY, location.search);
    location.href = `https://id.twitch.tv/oauth2/authorize?${q}`;
  }

  // Custom chat's own sign-in, in the chat dock only (see ownchat.js).
  function ownChatSignIn() {
    const state = `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}-ownchat-livechat`;
    put("signinState", state);
    const q = new URLSearchParams({
      response_type: "token",
      client_id: TWITCH_CLIENT_ID,
      redirect_uri: location.origin + location.pathname,
      scope: [...window.OwnChat.SCOPES, ...(window.OwnChat.EXTRA_SCOPES || []), ...(window.OwnChat.TOOL_SCOPES || []), ...(liveChannel === me?.login ? window.OwnChat.REPORT_SCOPES || [] : [])].join(" "), // extras, Mod tools and the report: nice to have, not needed
      state,
    });
    localStorage.setItem(RETURN_KEY, location.search);
    location.href = `https://id.twitch.tv/oauth2/authorize?${q}`;
  }

  // The phone deck: Twitch shows nothing here; you enter a code at
  // twitch.tv/activate (on this phone or anything else) and this waits for it.
  // It comes with a refresh token, so the sign-in renews itself.
  const TWITCH_TOKEN = "https://id.twitch.tv/oauth2/token";
  const form = (o) => ({ method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(o) });

  async function codeSignIn() {
    const scopes = get("statsWanted", false) ? [...STATS_SCOPES, ...MOD_SCOPES, VIP_SCOPE].join(" ") : SCOPES;
    let d;
    try {
      d = await (await fetch("https://id.twitch.tv/oauth2/device", form({ client_id: TWITCH_CLIENT_ID, scopes }))).json();
    } catch {}
    if (!d?.user_code) return showSignedOut("Couldn't reach Twitch. Try again.");
    const box = el("div", "signin");
    const link = el("a", "signin__btn signin__link", "Open twitch.tv/activate");
    link.href = d.verification_uri;
    link.target = "_blank";
    link.rel = "noopener";
    box.append(el("div", "signin__head", "Enter this code on Twitch"), el("div", "signin__code", d.user_code), link, el("p", "signin__sub", "Then come back here. This page signs in by itself."));
    main.replaceChildren(box);
    const stopAt = Date.now() + d.expires_in * 1000;
    const poll = async () => {
      if (Date.now() > stopAt) return showSignedOut("That code ran out. Try again.");
      try {
        const j = await (await fetch(TWITCH_TOKEN, form({ client_id: TWITCH_CLIENT_ID, scopes, device_code: d.device_code, grant_type: "urn:ietf:params:oauth:grant-type:device_code" }))).json();
        if (j.access_token) {
          put("token", j.access_token);
          put("refresh", j.refresh_token);
          return start();
        }
      } catch {}
      setTimeout(poll, (d.interval || 5) * 1000);
    };
    poll();
  }

  // A fresh sign-in from the refresh token, if there is one.
  async function renewSignin() {
    const refresh = get("refresh");
    if (!refresh) return false;
    try {
      const r = await fetch(TWITCH_TOKEN, form({ client_id: TWITCH_CLIENT_ID, grant_type: "refresh_token", refresh_token: refresh }));
      const j = await r.json();
      if (j.access_token) {
        put("token", j.access_token);
        put("refresh", j.refresh_token);
        return true;
      }
      if (r.status === 400 || r.status === 401) localStorage.removeItem("refresh");
    } catch {}
    return false;
  }

  // Back from Twitch: keep the token and clear it out of the address.
  function takeTokenFromAddress() {
    if (!location.hash.includes("access_token") && !location.search.includes("error")) return;
    const h = new URLSearchParams(location.hash.slice(1));
    const said = new URLSearchParams(location.search); // what Twitch put in the address (params is the kept one)
    const state = h.get("state") || said.get("state");
    // Custom chat's sign-in can ban and delete, so it's kept apart from the ordinary one,
    // which is the one that goes to the relay.
    if (state && state === get("signinState") && h.get("access_token")) put(state.endsWith("-ownchat-livechat") ? "chatToken" : "token", h.get("access_token"));
    localStorage.removeItem("signinState");
    // Back to the address it had before signing in (or a plain one if that's gone).
    const back = localStorage.getItem(RETURN_KEY);
    localStorage.removeItem(RETURN_KEY);
    const kept = new URLSearchParams(back || "");
    kept.delete("state");
    kept.delete("error");
    kept.delete("error_description");
    const query = back ? kept.toString().replace(/=(?=&|$)/g, "") : EMBED ? "embed=ext" : LIVECHAT ? "livechat" : "";
    history.replaceState(null, "", location.pathname + (query ? `?${query}` : ""));
    if (said.get("error")) return said.get("error_description") || said.get("error");
  }

  // The extension (our parent page) handing over a sign-in.
  addEventListener("message", fromParent);
  // Anything the extension said before this file was listening (index.html kept it), once
  // the rest of this file has run.
  if (window.EARLY_CATCH) {
    removeEventListener("message", window.EARLY_CATCH);
    const early = window.EARLY_MESSAGES.splice(0);
    setTimeout(() => early.forEach(fromParent), 0);
  }
  function fromParent(e) {
    // StreamSpace's settings, from the extension's side panel (or the demo page).
    if (EMBED && e.source === parent && (String(e.origin).startsWith("chrome-extension://") || (SANDBOX && e.origin === location.origin))) gotExt(e.data);
    if (!EMBED || e.source !== parent || !String(e.origin).startsWith("chrome-extension://")) return;
    if (e.data?.t === "hub-token" && typeof e.data.token === "string") {
      put("token", e.data.token);
      start();
    }
    // The Twitch channel open in the tab beside the panel, for Streamer View.
    if (e.data?.t === "hub-channel") {
      watching = typeof e.data.channel === "string" ? e.data.channel.toLowerCase() : "";
      tabChannel = watching;
      // The Ask box follows the stream you're in (until you pick someone else).
      followStream();
      render();
    }
  }

  // ===== The tester agreement, when you connect to Twitch ===================================
  // StreamSpace is in testing, and the store copy of the extension doesn't ask testers to agree,
  // so the dock does: right after signing in with Twitch, before anything else, it shows the
  // tester agreement (tester-agreement.html) to read through, with a tick box and I agree. That
  // goes to the relay's agreement log (POST /api/agree, the owner sees it in Connections), and
  // this browser remembers it for this Twitch name, so it only asks again when the agreement's
  // version changes. AGREEMENT_VERSION is also in tester-agreement.html, tester-gate.js and the
  // extension's agree.html. Skipped in the demo and the automatic tests (DEV / SANDBOX).
  const AGREEMENT_VERSION = "1";
  const AGREE_URL = location.hostname === "localhost" ? "http://localhost:8788/api/agree" : "https://streamer-buddy-relay.handsome-tom.workers.dev/api/agree";
  function testerAgreement(login) {
    const KEY = "ssTesterAgreedDock";
    try {
      const had = JSON.parse(localStorage.getItem(KEY) || "null");
      if (had && had.v === AGREEMENT_VERSION && had.login === login) return Promise.resolve();
    } catch {}
    return new Promise((done) => {
      const where = EMBED ? "side panel" : LIVECHAT ? "OBS dock" : "dock";
      const box = el("div", "agree");
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      const card = el("form", "agree__card");
      const title = el("h2", "agree__title", "Before you start testing");
      title.id = "agreeTitle";
      box.setAttribute("aria-labelledby", "agreeTitle");
      const lead = el("p", "agree__lead", "StreamSpace is still in testing. Please read the tester agreement. In short: use it, break it, tell us what you think, but don't copy it or share it.");
      const frame = el("iframe", "agree__doc");
      frame.src = "tester-agreement.html?bare";
      frame.title = "StreamSpace tester agreement";
      const own = el("a", "agree__own", "Open the agreement in its own tab");
      own.href = "https://streamspace.tv/agreement";
      own.target = "_blank";
      own.rel = "noopener";
      const tick = el("label", "agree__tick");
      const cb = el("input");
      cb.type = "checkbox";
      tick.append(cb, el("span", null, `I've read the tester agreement and agree to it, as ${login}.`));
      const err = el("p", "agree__err");
      err.setAttribute("aria-live", "polite");
      const go = el("button", "agree__go", "I agree");
      go.type = "submit";
      go.disabled = true;
      const out = el("button", "agree__out", "Not now (sign out)");
      out.type = "button";
      out.addEventListener("click", signOut);
      const row = el("div", "agree__row");
      row.append(go, out);
      cb.addEventListener("change", () => (go.disabled = !cb.checked));
      card.append(title, lead, frame, own, tick, err, row);
      card.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!cb.checked) return;
        go.disabled = true;
        err.textContent = "";
        try {
          const res = await fetch(AGREE_URL, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ name: login, where, version: AGREEMENT_VERSION, build: window.DOCK_VERSION ? `build ${window.DOCK_VERSION}` : "" }),
          });
          if (!res.ok) throw new Error(String(res.status));
          try { localStorage.setItem(KEY, JSON.stringify({ v: AGREEMENT_VERSION, login, at: Date.now() })); } catch {}
          box.remove();
          done();
        } catch {
          err.textContent = "Couldn't reach StreamSpace's server to save that. Check your connection and press I agree again.";
          go.disabled = false;
        }
      });
      box.append(card);
      document.body.append(box);
      cb.focus();
    });
  }

  async function validate() {
    const token = get("token");
    if (!token) return null;
    const r = await fetch("https://id.twitch.tv/oauth2/validate", { headers: { Authorization: `OAuth ${token}` } });
    if (r.status === 401) {
      if (await renewSignin()) return validate();
      localStorage.removeItem("token");
      return null;
    }
    if (!r.ok) throw new Error(`Twitch said ${r.status}`);
    const j = await r.json();
    return { login: j.login, id: j.user_id, scopes: j.scopes || [], expiresAt: j.expires_in ? Date.now() + j.expires_in * 1000 : 0 };
  }

  // Twitch sign-ins run out; a few days before, the bar says so (in red once
  // it has), with a button to sign in again.
  const RENEW_MS = 3 * 24 * 60 * 60 * 1000;
  function signinNote() {
    if (!me?.expiresAt || DEMO || get("refresh")) return ""; // a refresh token renews by itself
    const left = me.expiresAt - Date.now();
    if (left <= 0) return "Twitch sign-in ran out";
    if (left > RENEW_MS) return "";
    const days = Math.max(1, Math.round(left / 86400000));
    return `Twitch sign-in ends in ${days} day${days === 1 ? "" : "s"}`;
  }
  function signinPill() {
    const b = el("button", `pill pill--warn${me.expiresAt <= Date.now() ? " pill--bad" : ""}`, `${signinNote()} · Renew`);
    b.type = "button";
    b.addEventListener("click", signIn);
    return b;
  }

  // In the side panel: Twitch Space keeps its own copy of the sign-in, for
  // flagging chat lines from Twitch's page. Only ever to our own extension page.
  function shareSignin(token) {
    const origin = location.ancestorOrigins?.[0] || "";
    if (EMBED && origin.startsWith("chrome-extension://")) parent.postMessage({ t: "hub-signed-in", token }, origin);
  }

  // stay: don't reload after (the caller shows its own signed-out screen).
  function signOut(opts) {
    const tokens = [get("token"), get("chatToken")].filter(Boolean);
    shareSignin(null);
    localStorage.removeItem("token");
    localStorage.removeItem("refresh");
    localStorage.removeItem("chatToken");
    if (!DEV) {
      for (const token of tokens) {
        fetch("https://id.twitch.tv/oauth2/revoke", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ client_id: TWITCH_CLIENT_ID, token }),
        }).catch(() => {});
      }
    }
    if (opts?.stay !== true) location.reload();
  }

  // ===== Mod groups from Twitch ==========================================================
  // Twitch Space is for streamers and mods alike, so two groups fill themselves in:
  //   "Your mods":       your channel's moderators (when you stream);
  //   "Channels I mod":  the streamers you moderate for (when you mod).
  // They're ordinary groups (tags) underneath, so Message group works as usual; this keeps
  // them matching Twitch for everyone you're connected with. Mods you aren't connected with
  // yet are listed on the group too, with an Add button. Refreshed every 10 minutes.
  const AUTO_GROUPS = { mods: "Your mods", modFor: "Channels I mod" };
  const MOD_LISTS_EVERY_MS = 10 * 60 * 1000;
  let modLists = null; // { mods: [logins], modFor: [logins] } once Twitch has said
  let modListsAt = 0;
  const hasModScopes = () => !!me && MOD_SCOPES.every((sc) => me.scopes?.includes(sc));
  const isAutoGroup = (tag) => Object.values(AUTO_GROUPS).includes(tag);

  async function helixAll(path, pick) {
    const out = [];
    let after = "";
    for (let page = 0; page < 10; page++) {
      const r = await helix(`${path}&first=100${after ? `&after=${encodeURIComponent(after)}` : ""}`);
      if (!r.ok) throw new Error(`Twitch said ${r.status}`);
      const j = await r.json();
      out.push(...(j.data || []).map(pick).filter(Boolean));
      after = j.pagination?.cursor || "";
      if (!after) break;
    }
    return out.map((l) => l.toLowerCase());
  }

  async function loadModLists(force = false) {
    if (!me || (!force && Date.now() - modListsAt < MOD_LISTS_EVERY_MS)) return;
    modListsAt = Date.now();
    // On this Mac and in the demo: pretend lists from the address (?mods=a,b&modfor=c).
    if (TESTING) {
      modLists = { mods: (params.get("mods") || "").split(",").filter(Boolean), modFor: (params.get("modfor") || "").split(",").filter(Boolean), vips: params.has("vips") ? params.get("vips").split(",").filter(Boolean) : null };
    } else {
      if (!me.id || !hasModScopes()) return;
      try {
        const [mods, modFor] = await Promise.all([
          helixAll(`/moderation/moderators?broadcaster_id=${me.id}`, (d) => d.user_login),
          helixAll(`/moderation/channels?user_id=${me.id}`, (d) => d.broadcaster_login),
        ]);
        // Your VIPs: only once your sign-in allows it (null until then: nothing is sent).
        const vips = me.scopes?.includes(VIP_SCOPE) ? await helixAll(`/channels/vips?broadcaster_id=${me.id}`, (d) => d.user_login).catch(() => null) : null;
        modLists = { mods, modFor, vips };
      } catch {
        modListsAt = 0; // try again next time
        return;
      }
    }
    loadPics(); // pictures for the channels you mod too (Mod view's top bar)
    syncModGroups();
    shareModFor();
    shareView(); // your mods' list goes with Streamer View (Mod's list of mods)
    render();
  }

  // The channels you mod go to the relay, for your connections' Mod headers ("who mods
  // this stream"). Sent when it changes, and once on each new connection.
  let modForSent = "";
  let modsSent = "";
  let vipsSent = "";
  function shareVips() {
    if (!modLists?.vips || !relayCan.has("vips")) return;
    const vips = JSON.stringify([...modLists.vips].sort());
    if (vips !== vipsSent && relay({ t: "vips", list: JSON.parse(vips) })) vipsSent = vips;
  }
  function shareModFor() {
    if (!modLists || !ready) return;
    const list = JSON.stringify([...modLists.modFor].sort());
    if (list !== modForSent && relay({ t: "modfor", list: JSON.parse(list) })) modForSent = list;
    shareVips(); // your own VIPs, so what one of them sends you is marked as a VIP's (never shared)
    // Your own mods, so the relay only lets them into Mod tools on your channel (never shared).
    // (Testing pages only have a list when their address gives one, ?mods=.)
    if (TESTING && !params.has("mods")) return;
    const mods = JSON.stringify([...modLists.mods].sort());
    if (mods !== modsSent && relay({ t: "mods", list: JSON.parse(mods) })) modsSent = mods;
  }

  // Keep the two groups matching Twitch, for the people you're connected with.
  const tagSent = new Set(); // "tag|login|on" already asked for, so nothing's sent twice
  function syncModGroups() {
    if (!modLists || !ready) return;
    const known = new Set([...connections.map((c) => c.login)]);
    for (const [key, tag] of Object.entries(AUTO_GROUPS)) {
      const want = new Set(modLists[key].filter((l) => known.has(l)));
      const have = new Set(tags[tag] || []);
      for (const login of want) if (!have.has(login)) sendTag(tag, login, true);
      for (const login of have) if (!want.has(login) && !modLists[key].includes(login)) sendTag(tag, login, false);
    }
    openModChat();
  }
  function sendTag(tag, login, on) {
    const k = `${tag}|${login}|${on}`;
    if (tagSent.has(k)) return;
    tagSent.add(k);
    setTimeout(() => tagSent.delete(k), 60 * 1000);
    relay({ t: "tag", login, tag, on });
  }

  // ===== Twitch API (pictures, colors, checking a name) ===================================

  async function helix(path) {
    const r = await fetch(HELIX + path, { headers: { Authorization: `Bearer ${get("token")}`, "Client-Id": TWITCH_CLIENT_ID } });
    if (r.status === 401) throw new Error("signed out");
    return r;
  }

  function remember(u) {
    ids[u.login] = u.id;
    pics[u.login] = u.profile_image_url;
    put("ids", ids);
    put("pics", pics);
  }

  async function lookUp(login) {
    if (DEV || DEMO) return { login };
    const r = await helix(`/users?login=${encodeURIComponent(login)}`);
    const u = (await r.json()).data?.[0];
    if (!u) return null;
    remember(u);
    return { login: u.login };
  }

  // Pictures for people shown somewhere without one yet (the Mods list): asked for together,
  // once each, a moment after they're first wanted.
  const picWanted = new Set();
  const picAsked = new Set();
  let picTimer = 0;
  function wantPic(login) {
    if (DEV || DEMO || picAsked.has(login)) return;
    picWanted.add(login);
    clearTimeout(picTimer);
    picTimer = setTimeout(async () => {
      const logins = [...picWanted].slice(0, 100);
      picWanted.clear();
      logins.forEach((l) => picAsked.add(l));
      try {
        const r = await helix(`/users?${logins.map((l) => `login=${encodeURIComponent(l)}`).join("&")}`);
        for (const u of (await r.json()).data || []) remember(u);
        render();
      } catch {}
    }, 300);
  }

  // Profile pictures and chat colors for the dots, once per load (people change them).
  let picsFor = "";
  async function loadPics() {
    const logins = [...new Set([me?.login, ...trusted(), ...requests, ...(modLists?.modFor || []), ...(modLists?.mods || [])].filter(Boolean))]; // you too: your color tints your bookmarks
    if (DEV || DEMO || !logins.length || picsFor === logins.join()) return;
    picsFor = logins.join();
    try {
      const r = await helix(`/users?${logins.map((l) => `login=${encodeURIComponent(l)}`).join("&")}`);
      for (const u of (await r.json()).data || []) remember(u);
      const known = logins.filter((l) => ids[l]);
      if (known.length) {
        const c = await helix(`/chat/color?${known.map((l) => `user_id=${ids[l]}`).join("&")}`);
        for (const u of (await c.json()).data || []) colors[u.user_login] = u.color || "";
        put("colors", colors);
      }
      render();
    } catch {}
  }

  // Black or white, whichever reads better on a color.
  function inkOn(hex) {
    const n = parseInt(hex.slice(1), 16);
    const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    return lum > 0.6 ? "#0e0e10" : "#eef6ff";
  }
  // A name color too dark to read on this dark chat (black, near-black navy and the like)
  // is lifted to a lighter shade of the same hue, so the name, a raid's card and its tags
  // never vanish. Ordinary colors, Twitch's deep blue included, are left exactly as they are.
  const legible = (hex) => {
    const lum = (r, g, b) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    let [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    if (lum(r, g, b) >= 0.1) return hex;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const s = !d ? 0 : d / (255 - Math.abs(max + min - 255));
    for (let l = (max + min) / 510; l <= 1 && lum(r, g, b) < 0.5; l += 0.02) {
      const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h % 2) - 1)), m = l - c / 2;
      [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h) % 6].map((v) => Math.round((v + m) * 255));
    }
    return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
  };
  const colorOf = (login) => (/^#[0-9a-f]{6}$/i.test(colors[login] || "") ? legible(colors[login]) : "");
  // Everyone's name is in their own Twitch color, with nothing beside it: no bar or glow
  // (Alex, 2026-12-20). Someone with no color set keeps the panel's normal text color.
  const paintName = (node, color) => {
    if (/^#[0-9a-f]{6}$/i.test(color || "")) node.style.color = legible(color);
    return node;
  };

  // ===== The relay =========================================================================

  let socket = null;
  let retryMs = 1000;
  let pinger = 0;
  // Is the line really open? A connection can die without the browser noticing (the
  // computer slept, the Wi-Fi changed, a router dropped it): it still says "open", and
  // nothing arrives. So: the relay answers every "ping" with "pong", and a line that has
  // said nothing for QUIET_MS (two missed answers and a bit) is dropped and opened again.
  // When the network comes back or the page is looked at again, it's checked right away.
  // ?checkms=<ms> on this Mac shortens the quick check, so the tests don't wait.
  const PING_MS = 30000, QUIET_MS = 75000, CHECK_MS = (TESTING && Number(params.get("checkms"))) || 8000;
  let heard = 0; // how many things the relay has said on this line ("pong" included)
  let heardAt = 0; // and when the last one came
  let downSince = 0; // when the line dropped (0: it's up), to say so louder if it stays down
  let downTimer = 0;

  // The line is gone: say so, and try again (a little longer between tries each time).
  function lineDropped() {
    redeeming = inviteWait = false;
    downSince ||= Date.now();
    setStatus("Reconnecting…", "retry");
    clearTimeout(downTimer);
    // Still down after ten seconds: red, and in plain words, as nothing sent to you shows till it's back.
    downTimer = setTimeout(() => downSince && setStatus("Not connected to StreamSpace. Reconnecting…", "bad"), 10000);
    setTimeout(connect, retryMs);
    retryMs = Math.min(retryMs * 2, 30000);
  }

  // The browser thinks the line is open, but it's dead: let go of it without waiting for
  // a goodbye that will never come.
  function lineDead(ws) {
    if (ws !== socket) return;
    socket = null;
    ws.onclose = ws.onmessage = null;
    try {
      ws.close();
    } catch {}
    retryMs = 1000;
    lineDropped();
  }

  // Ask now, and drop the line if nothing at all comes back in a few seconds.
  function checkLine() {
    const ws = socket;
    if (DEMO || ws?.readyState !== 1) return;
    const before = heard;
    ws.send("ping");
    setTimeout(() => ws === socket && heard === before && lineDead(ws), CHECK_MS);
  }
  window.addEventListener("online", checkLine);
  window.addEventListener("offline", checkLine);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && checkLine());

  function connect() {
    if (!RELAY_URL) return setStatus("Relay not set up yet", "bad");
    if (socket) {
      // Already a line (signing in again while connected): let go of it first, or everything
      // would arrive twice.
      const old = socket;
      socket = null;
      old.onclose = old.onmessage = null;
      try {
        old.close();
      } catch {}
    }
    const ws = new WebSocket(RELAY_URL);
    socket = ws;
    ws.onopen = () => (heardAt = Date.now()) && ws.send(JSON.stringify({ t: "auth", token: DEV ? `dev:${DEV}` : get("token"), ...(pendingInvite() ? { invite: pendingInvite() } : {}) }));
    ws.onmessage = (e) => {
      if (ws !== socket) return;
      heard++;
      heardAt = Date.now();
      if (e.data === "pong") return;
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      retryMs = 1000;
      if (m.t === "state") {
        gotState(m);
        askPersonNotes();
        askFavEmotes();
        useInvite();
        while (oopsWaiting.length && socket?.readyState === 1) socket.send(JSON.stringify(oopsWaiting.shift()));
      }
      else if (m.t === "q") gotQuestion(m.q);
      else if (m.t === "invite") gotInvite(m.code);
      else if (m.t === "redeemed") gotRedeemed(m.from);
      else if (m.t === "invited") gotInvited(m.login);
      else if (m.t === "thanks") feedbackThanks?.();
      else if (m.t === "forgotten") dataDeleted = true; // the line closes next (4005)
      else if (m.t === "reports") {
        reportsData = m;
        render();
      }
      else if (m.t === "msg") gotMessage(m.m);
      else if (m.t === "crewList") gotCrewList(m);
      else if (m.t === "teamList") gotTeamList(m);
      else if (m.t === "team") gotTeam(m);
      else if (m.t === "flash") gotFlash(m.f, true);
      else if (m.t === "unflash") {
        heldFlashes.delete(m.id); // taken back while it waited out Do Not Disturb: it never shows
        (pinLeaving.get(m.id) || flashLeaving.get(m.id))?.();
        ownChat?.unsoft?.(m.id); // a soft highlight taken off
      }
      else if (m.t === "flashed") gotFlashed(m);
      // The group feed (see wantFeed).
      else if (m.t === "feedList") gotFeedList(m.channel, m.list || []);
      else if (m.t === "feed") gotFeed(m.n);
      else if (m.t === "unfeed") dropFeed(m.channel, m.id);
      else if (m.t === "view") gotView(m.owner, m.v);
      else if (m.t === "profile") gotProfile(m);
      else if (m.t === "tool") gotTool(m);
      else if (m.t === "toolDone") gotToolDone(m);
      else if (m.t === "tools") gotTools(m.owner, m.s);
      else if (m.t === "toolsWant") { lastTools = ""; shareTools(toolsRaw); } // a mod's panel just opened: send the whole picture again (activity and held messages aren't kept on the relay)
      else if (m.t === "favsGet") shareFavEmotes();
      else if (m.t === "favs") gotFavEmotes(m.list);
      else if (m.t === "stats") {
        // Two things arrive under this name: a streamer's numbers row (its "stream" is a
        // time, in words) and the older shared stats (worked out, for the Stats view).
        if (typeof m.s?.stream === "string") gotStats(m.owner, m.s);
        else {
          stats[m.owner] = m.s;
          if (view === "stats") render();
        }
      }
      else if (m.t === "note") {
        keepNote(m.n);
        gotNote(m.n);
      } else if (m.t === "notes") {
        (m.list || []).forEach((n) => keepNote(n, true));
        if (view === "mod") render();
        (m.list || []).forEach(gotNote);
      } else if (m.t === "unnote") {
        dropNote(m.id);
        ownChat?.unnote?.(m.id);
      }
      // Notes on people (see wantPersonNotes).
      else if (m.t === "pnotes") gotPersonNotes(m.channel, m.list || [], true);
      else if (m.t === "pnote") gotPersonNotes(m.n?.channel, m.n ? [m.n] : [], false);
      else if (m.t === "unpnote") dropPersonNote(m);
      else if (m.t === "error") gotError(m);
    };
    ws.onclose = (e) => {
      if (ws !== socket) return;
      socket = null;
      if (e.code === 4003) {
        redeeming = inviteWait = false;
        showSignedOut(`StreamSpace is invite-only for now, and you're not on the list yet.${notAllowedBy ? ` Your request to join was sent to ${notAllowedBy}. Once they allow you, sign in again.` : ""}`);
        return;
      }
      if (e.code === 4005 || dataDeleted) {
        // Delete my data went through: forget the sign-in here too, so nothing comes back.
        dataDeleted = false;
        document.querySelector(".top8")?.remove();
        signOut({ stay: true });
        showSignedOut("Your data was deleted and you're signed out. Sign in again any time to start fresh.");
        return;
      }
      if (e.code === 4001) {
        redeeming = inviteWait = false;
        renewSignin().then((ok) => (ok ? connect() : showSignedOut("Your Twitch sign-in ran out. Sign in again.")));
        return;
      }
      lineDropped();
    };
    clearInterval(pinger);
    // Keeps the line open, and notices when it has gone quiet (see QUIET_MS above).
    pinger = setInterval(() => {
      if (socket?.readyState !== 1) return;
      if (Date.now() - heardAt > QUIET_MS) return lineDead(socket);
      socket.send("ping");
    }, PING_MS);
  }

  function relay(msg) {
    if (DEMO) return demoRelay(msg);
    if (socket?.readyState !== 1) {
      setStatus("Not connected; try again in a moment", "bad");
      return false;
    }
    socket.send(JSON.stringify(msg));
    return true;
  }

  function gotState(m) {
    const first = !ready;
    if (first) setTimeout(() => {
      modForSent = ""; // a fresh connection: say it again
      modsSent = "";
      vipsSent = "";
      shareModFor();
      lastTools = "";
      if (ownChat?.tools) shareTools(ownChat.tools.state());
    }, 0);
    if ("owner" in m) owner = m.owner || null;
    allowed = m.allowed || null;
    asking = m.asking || [];
    reportsNew = m.reports || 0;
    limit = m.limit || null;
    connections = m.connections || [];
    requests = m.requests || [];
    tags = m.tags || {};
    setTimeout(() => (modLists ? syncModGroups() : loadModLists()), 0);
    // No mod-only chat any more (Alex, 2026-12-22): a streamer's chat with their mods is left
    // out wherever rooms are listed. Other group chats stay.
    rooms = (m.rooms || []).filter((r) => r.direct || r.tag !== AUTO_GROUPS.mods);
    threads = m.threads || [];
    teamVips = m.teamVips || [];
    teamAsked = false; // a fresh connection: some may have been missed
    // Crew chats ("~<channel>") come on their own (crewList), so a new state keeps them.
    chat = { ...Object.fromEntries(Object.entries(chat).filter(([k]) => k.startsWith("~"))), ...(m.chat || {}) };
    stats = m.stats || {};
    views = m.views || (DEMO ? views : {});
    lastView = ""; // a fresh connection: the relay hears this dock's view again
    statsOn = !!m.statsOn;
    myStatus = m.status || myStatus;
    mySince = m.since || mySince;
    gotRoles(m);
    myDms = m.dms !== false;
    gotTopEight(m);
    collect();
    gotPins(m.pins || []);
    // A fresh picture from the relay: nothing is "on its way" any more. An answer sent into a
    // line that had died never got a reply, and its buttons would have stayed stuck on sending.
    for (const k of Object.keys(pending)) delete pending[k];
    nudging.clear();
    const had = new Set(Object.keys(questions));
    const before = { ...questions };
    for (const k of Object.keys(questions)) delete questions[k];
    for (const q of m.questions || []) {
      questions[q.id] = q;
      noticeSeen(before[q.id], q); // while we were reconnecting
      if (!first && !had.has(q.id)) questionToChat(q);
      else if (!first && before[q.id]) settleInChat(before[q.id], q);
      // The chat dock has no bar for questions any more: ones still waiting on you when it
      // opens go into chat (and stick at the top) too.
      else if (first && LIVECHAT && ownChat && q.to === me.login && !settled(q)) questionToChat(q);
    }
    ready = true;
    relayCan = new Set(m.features || []);
    if (view === "profile") askProfile(profileOf); // it may have changed too
    if (LIVECHAT) wantFeed(me.login);
    downSince = 0;
    clearTimeout(downTimer);
    setStatus("Online", "ok");
    if (first) moveOldList();
    // Back from granting the stats permission: switch sharing on.
    if (first && !statsOn && get("statsAfterSignin", false) && STATS_SCOPES.every((sc) => me.scopes?.includes(sc))) {
      localStorage.removeItem("statsAfterSignin");
      relay({ t: "statsShare", on: true });
    }
    else if (!PINGS_HERE && (m.questions || []).some((q) => !had.has(q.id) && q.to === me.login)) arrived();
    loadPics();
    render();
  }

  // Questions, messages, quick info and !vanish notes between the streamer and their mods
  // also flow into custom chat as lines of their own (ownchat.js modLine), as well as
  // showing at the top as they always have. Answers are added to the line when they come.
  async function toChat(m) {
    if (!LIVECHAT || !ownChat?.modLine) return;
    if (!pics[m.from]) await lookUp(m.from).catch(() => {});
    try {
      ownChat?.modLine({ ...m, pic: pics[m.from] || "", color: m.vip ? VIP_PINK : m.color || colorOf(m.from) });
      dressLine(feeds[me?.login]?.get(m.id));
    } catch {}
  }
  // Only a question hangs at the top of chat, for 13 seconds from when it scrolls up out of
  // sight (Alex, 2026-12-28). One brought back by a reload has had its moment.
  const QUESTION_STICK_MS = 13 * 1000;
  // How a question ended, for its line in chat.
  const settled = (q) => (q.answer ? said(q.answer) : q.dismissed ? "Dismissed" : q.withdrawn ? "Taken back" : q.note && q.seenAt ? "Seen" : "");
  function questionToChat(q) {
    if (q.to !== me.login && q.from !== me.login) return;
    const mine = q.from === me.login;
    // A question to you, still open: its answer buttons (heart, check, X, ?) and a dismiss,
    // on the line in chat. A plain message gets a Seen.
    const open = !mine && !settled(q);
    const actions = !open ? null : q.note
      ? [{ label: "Seen", kind: "seen", html: svg(GLYPH.y, 14) + "<span>Seen</span>", run: () => ack(q.id) }]
      : [...answerChoices(q).map((a) => ({ label: a.label, kind: a.code, html: answerFace(a.code, 14), run: () => answer(q.id, a.code) })),
        { label: "Dismiss", kind: "dismiss", html: svg(`<path d="M6 6l8 8M14 6l-8 8" ${LINE} stroke-width="2"/>`, 12), run: () => dismiss(q.id) }];
    toChat({
      actions,
      stickFor: open && !q.note && Date.now() - (q.at || Date.now()) < 60 * 1000 ? QUESTION_STICK_MS : 0,
      id: q.id,
      kind: mine ? "asked" : q.note ? "say" : "ask",
      from: q.from,
      fromName: mine ? "You" : q.from,
      tag: mine ? (q.note ? "message to" : "question to") : q.vip ? vipKind(q.note ? "say" : "ask") : q.note ? "message" : "question",
      vip: !mine && !!q.vip,
      toName: mine ? q.to : "",
      text: q.text,
      answer: mine || !open ? settled(q) : "",
    });
  }
  function settleInChat(old, q) {
    const was = settled(old);
    const now = settled(q);
    if (now && now !== was) ownChat?.modAnswer?.(q.id, now);
  }

  // ===== The group feed =====================================================================
  // Everything said to a streamer, by anyone, kept by the relay (see Group feed there) and the
  // same for the streamer and everyone they've added: the mod panel's feed shows all of it, and
  // it keeps questions, messages and info in the streamer's custom chat, with
  // everyone's reactions on them, through a reload or a spell with OBS closed.
  let relayCan = new Set(); // what this relay can do (its "features")
  const feeds = {}; // channel -> Map(id -> { id, kind, channel, from, to, body, at, answers, seen, passed, reacts, nudges, ... })
  const feedAsked = new Set(); // channels asked for on this relay connection
  const feedSince = {}; // channel -> { adds: Map, drops: Set }: what came while the list was on its way
  let feedConn = null;
  let feedPick = ""; // the line whose reactions are open to pick from
  function wantFeed(channel) {
    if (!channel || !relayCan.has("feed") || socket?.readyState !== 1 || !ready) return;
    if (channel !== me.login && !conn(channel)?.mutual) return;
    if (feedConn !== socket) {
      feedConn = socket;
      feedAsked.clear();
    }
    if (feedAsked.has(channel)) return;
    feedAsked.add(channel);
    feedSince[channel] = { adds: new Map(), drops: new Set() };
    socket.send(JSON.stringify({ t: "feedGet", channel }));
  }
  function gotFeedList(channel, list) {
    const since = feedSince[channel] || { adds: new Map(), drops: new Set() };
    delete feedSince[channel];
    feeds[channel] = new Map([...list.filter((n) => !since.drops.has(n.id)).map((n) => [n.id, n]), ...since.adds]);
    if (channel === me?.login) fillFeedChat();
    drawStreamerView();
  }
  function gotFeed(n) {
    if (!n?.id || !n.channel) return;
    feedSince[n.channel]?.adds.set(n.id, n);
    (feeds[n.channel] ||= new Map()).set(n.id, n);
    if (n.channel === me?.login) feedToChat(n, false);
    if (n.kind === "info" && n.reacts?.[me?.login]) flashLeaving.get(n.id)?.(); // reacted to on another screen
    drawStreamerView();
  }
  function dropFeed(channel, id) {
    feedSince[channel]?.adds.delete(id);
    feedSince[channel]?.drops.add(id);
    const n = feeds[channel]?.get(id);
    feeds[channel]?.delete(id);
    if (n?.kind === "info" && channel === me?.login) ownChat?.modGone?.(id); // its sender took it back
    drawStreamerView();
  }
  const feedWords = (n) => Object.entries(n.answers || {}).map(([who, a]) => `${n.to?.startsWith("#") ? `${who}: ` : ""}${said(a)}`).join(" · ");
  // Reactions: the streamer's four (loved, yes, no, maybe), one each per person.
  function react(n, code) {
    feedPick = "";
    relay({ t: "react", channel: n.channel, at: n.at, id: n.id, code: n.reacts?.[me.login] === code ? "" : code });
    // Reacting to a message is seeing it: it stops waiting on you.
    const q = questions[n.id];
    if (q?.note && q.to === me.login && !settled(q)) ack(q.id);
  }
  function reactsOf(n) {
    const by = {};
    for (const [who, code] of Object.entries(n.reacts || {})) (by[code] ||= []).push(who);
    return [...STREAMER_ANSWERS, ...MOD_REACTS].filter((code) => by[code]).map((code) => ({
      code, label: ANSWERS[code].label, count: by[code].length, mine: by[code].includes(me.login),
      who: by[code].map((w) => (w === me.login ? "you" : w)).join(", "), html: answerFace(code, 14),
    }));
  }
  // The line's reactions in the streamer's chat, and the four to pick from on what others said
  // (on info they're the same buttons a question has, but nothing waits on them).
  function dressLine(n) {
    // Anyone can reply to a question, message, quick info or !vanish note, the streamer too:
    // the streamer and all their mods see the reply (Alex, 2026-12-20).
    if (n && FEED_REPLY.includes(n.kind)) ownChat?.modReplyOn?.(n.id, (body) => replyToFeed(n, body));
    if (!n || !["say", "info"].includes(n.kind)) return;
    ownChat?.modReacts?.(n.id, reactsOf(n), n.from === me.login || n.reacts?.[me.login] ? [] : STREAMER_ANSWERS.map((code) => ({ code, label: ANSWERS[code].label, html: answerFace(code, 14) })), (code) => react(feeds[me.login]?.get(n.id) || n, code));
  }
  // old: it's from before (this dock just opened, or was cut off), so it goes in its place.
  function feedToChat(n, old) {
    if (!LIVECHAT || !ownChat?.hasMod || !["ask", "say", "info"].includes(n.kind)) return;
    if (ownChat.hasMod(n.id)) return dressLine(n);
    const mine = n.from === me.login;
    if (n.kind !== "info") {
      if (!old) return; // the question itself puts its line in chat
      const q = questions[n.id];
      if (q && !settled(q)) return questionToChat(q);
      if (Object.values(questions).some((x) => x.group === n.id && ownChat.hasMod(x.id))) return;
    } else if (!mine && (heldFlashes.has(n.id) || (old ? dndOn() : seenFlashes.has(n.id)))) return; // Do Not Disturb has it, or it's on its way into chat
    const toName = !mine ? "" : n.to === "#everyone" ? "everyone" : String(n.to || "").replace(/^#/, "");
    toChat({
      id: n.id, kind: mine ? "asked" : n.kind, mine, old, at: n.at, from: n.from, fromName: mine ? "You" : n.from, toName, text: n.body, color: n.color, vip: !!n.vip,
      tag: n.vip ? vipKind(n.kind) : `${{ ask: "question", say: "message", info: "info" }[n.kind]}${mine ? " to" : ""}`,
      answer: n.kind === "info" ? "" : feedWords(n) || (n.passed ? "Dismissed" : n.seen ? "Seen" : ""),
    });
  }
  let feedFillTimer = 0;
  let ownChatAt = 0; // when custom chat started: its older lines go in first (they tell us where these go)
  function fillFeedChat() {
    clearTimeout(feedFillTimer);
    feedFillTimer = setTimeout(() => {
      for (const n of [...(feeds[me?.login]?.values() || [])].sort((a, b) => a.at - b.at)) feedToChat(n, true);
    }, Math.max(50, ownChatAt + 2500 - Date.now()));
  }

  function gotQuestion(q) {
    const old = questions[q.id];
    questions[q.id] = q;
    delete pending[q.id];
    nudging.delete(q.id);
    noticeSeen(old, q);
    if (!old) questionToChat(q);
    else settleInChat(old, q);
    // Something new for you: a question to you, or an answer to yours.
    if ((!old && q.to === me.login && !PINGS_HERE) || (q.from === me.login && q.answer && !old?.answer)) arrived();
    if (!old && q.from === me.login) {
      askDraft.text = "";
      askDraft.note = "";
      if (view === "ask") view = "cards"; // their page shows it in the log
    }
    render();
  }

  // Someone marked your answer or message seen: say so in the bar for a minute,
  // since a one-row dock has no cards to show it on. Their page's history keeps it.
  function noticeSeen(old, q) {
    if (POPOUT || !old || old.seenAt || !q.seenAt) return;
    const what = q.to === me.login && q.answer ? said(q.answer) : q.from === me.login && q.note ? q.text : "";
    if (what) gotFlash({ id: `seen-${q.id}`, kind: "seen", from: q.to === me.login ? q.from : q.to, to: me.login, text: what, at: Date.now() });
  }

  // ===== The quick strip ===================================================================
  // Info stays until you react to it or clear it; !vanish notes remove themselves after 30
  // seconds, fuzzily. They're drawn once and left alone, so redrawing the rest of
  // the page doesn't restart their fade.
  //
  // A flagged chat line is a pin below the bar instead (in the strip if the dock
  // is just the bar): a copy of the line with its emotes, for 5 minutes. The
  // relay keeps it that long, and its X clears it for everyone who has it: the
  // streamer, their connections, and whoever flagged it.
  //
  // In the streamer's chat dock the pin only sticks at the top of the chat for
  // PIN_STICK_MS, and the line itself glows in the chat (custom chat), so it's easy to
  // find again without taking up the top for long.
  const FLASH_MS = { info: 120000 /* only in the chat dock, where its line stays in chat */, chat: 300000, love: 30000, seen: 5000 }; // "Seen" is just a quick tick
  const PIN_STICK_MS = 20 * 1000; // a flag, or a mod pinning their note's line (chatnotes.js)
  const FLASH_STICK_MS = { info: 1500, love: 1500 }; // at the top of chat, once scrolled up: a second and a half (Alex, 2026-12-28)
  const flashMs = (kind) => (kind === "chat" && LIVECHAT ? PIN_STICK_MS : FLASH_MS[kind]);
  const FUZZ_MS = 1400;
  const FLASH_ICONS = {
    info: `<path d="M11 2 4 11.5h5L8 18l7-9.5h-5z" ${LINE} stroke-width="1.7"/>`,
    // !vanish: a little devil face (horns, sly brows, grin), like the 😈.
    love: `<path d="M5.2 7.6 4 3.2l3.6 2.4M14.8 7.6 16 3.2l-3.6 2.4" ${LINE} stroke-width="1.7"/><circle cx="10" cy="11.2" r="6" ${LINE} stroke-width="1.7"/><path d="M6.9 9.3l2.1 1.1M13.1 9.3 11 10.4" ${LINE} stroke-width="1.7"/><path d="M7.1 13.1q2.9 2.7 5.8 0" ${LINE} stroke-width="1.7"/>`,
    chat: `<path d="M3 4h14v9H8l-4 3v-3H3z" ${LINE} stroke-width="1.8"/>`,
    seen: `<path d="M4 10.5l4 4 8-9" ${LINE} stroke-width="2.4"/>`,
  };
  const seenFlashes = new Set();
  const pinLeaving = new Map(); // pinned line's id -> takes it away
  const flashLeaving = new Map(); // a quick note's or !vanish's id -> takes it away (its sender took it back)
  // Do Not Disturb: quick info and !vanish notes wait here, and show (with their full time
  // on screen) once it's over. A "Seen" tick isn't worth waiting for, so it's dropped.
  const heldFlashes = new Map(); // id -> the note
  function releaseFlashes() {
    if (dndOn()) return;
    if (LIVECHAT) fillFeedChat(); // what came in meanwhile and isn't held here
    if (!heldFlashes.size) return;
    const notes = [...heldFlashes.values()];
    heldFlashes.clear();
    for (const f of notes) gotFlash({ ...f, at: Date.now(), released: true });
    if (notes.some((f) => f.kind === "info")) arrived(); // one glow and chime for what waited
  }

  function gotPins(pins) {
    const still = new Set(pins.map((f) => f.id));
    for (const [id, leave] of pinLeaving) if (!still.has(id)) leave(); // cleared while we were away
    pins.forEach(gotFlash);
  }

  // Words, with emote names as their pictures.
  function withEmotes(text, emotes = {}) {
    return text.split(/(\s+)/).map((word) => {
      if (!Object.hasOwn(emotes, word)) return word;
      const img = el("img", "qflash__emote");
      img.src = emotes[word];
      img.alt = img.title = word;
      return img;
    });
  }

  function gotFlash(f, live) {
    const mine = f.to === me.login;
    if ((!mine && f.kind !== "chat") || seenFlashes.has(f.id)) return; // connections get flagged chat too
    if (f.kind === "chat" && f.channel) keepFeed({ id: f.id, kind: "flag", from: f.from, channel: f.channel, chatter: f.chatterName || f.chatter, text: f.text, at: f.at || Date.now(), ...(f.soft ? { soft: true } : {}) });
    if (mine && dndOn() && f.kind !== "chat") {
      if (f.kind !== "seen") heldFlashes.set(f.id, f);
      return;
    }
    seenFlashes.add(f.id);
    // How old it is. One that just arrived on the line is new, whatever this computer's clock
    // says (a clock a few seconds fast once made live notes look old: no sound, no pin).
    const late = live ? 0 : Math.max(0, Date.now() - (f.at || Date.now()));
    if (mine && (f.kind === "info" || f.kind === "love") && (late < 5000 || f.released)) {
      // Once it scrolls up out of sight it sticks at the top of chat for a moment:
      // info and a !vanish note alike, for a second and a half (ownchat.js modLine stickFor).
      toChat({ id: f.id, kind: f.kind, from: f.from, tag: f.kind === "love" ? "!vanish" : f.vip ? "VIP message" : "info", vip: !!f.vip, text: f.text, color: f.color, stickFor: FLASH_STICK_MS[f.kind] });
    }
    // A soft highlight: its line in custom chat turns a light yellow, with who did it under it. No sound,
    // no edge glow, nothing pinned (it's in the group feed too, like a flag).
    if (f.soft) {
      if (LIVECHAT && f.channel === liveChannel) ownChat?.softLine?.({ id: f.id, chatter: f.chatter, text: f.text, from: f.from });
      return;
    }
    if (f.kind === "chat" && LIVECHAT && f.channel === liveChannel) {
      try {
        ownChat?.glowLine?.({ chatter: f.chatter, text: f.text, color: f.color || colorOf(f.from), from: f.from, pic: pics[f.from] || "" });
        if (!pics[f.from]) lookUp(f.from).then(() => pics[f.from] && ownChat?.glowLine?.({ chatter: f.chatter, text: f.text, color: f.color || colorOf(f.from), from: f.from, pic: pics[f.from] })).catch(() => {});
      } catch {}
      if (late > PIN_STICK_MS) return; // brought back by a reload: its moment at the top has passed
    }
    // A love note and a "Seen" come in quietly; not when a reload brings back an old pin.
    if (f.kind !== "love" && f.kind !== "seen" && mine && late < 5000 && !f.released) arrived();
    const chip = el("div", `qflash qflash--${f.kind}`);
    chip.dataset.key = f.id;
    const color = f.vip ? VIP_PINK : f.color || colorOf(f.from);
    if (f.vip) chip.classList.add("qflash--vip");
    if (color && f.kind !== "love" && f.kind !== "seen") chip.style.setProperty("--c", color);
    const icon = el("span", "qflash__icon");
    icon.innerHTML = svg(FLASH_ICONS[f.kind], 15);
    if (f.kind === "chat") flaggerPicture(icon, f.from);
    const body = el("div", "qflash__body");
    body.title = f.kind === "chat" ? `${f.chatter}: ${f.text} (flagged by ${f.from})` : `${f.text} (${f.from})`;
    if (f.kind === "chat") {
      const name = el("b", null, f.chatterName || f.chatter);
      paintName(name, f.chatterColor);
      body.append(name, ": ", ...withEmotes(f.text, f.emotes), el("span", "qflash__who", ` flagged by ${f.from}${mine ? "" : ` in ${f.channel}`}`));
      // Pinned from a mod's note (chatnotes.js): their note on that line, so it's clear why.
      const note = noteOnLine(f.channel, f.chatter, f.text, f.from);
      if (note) body.append(el("span", "qflash__note", `${note.from}: “${note.body}”`));
    } else if (f.kind === "seen") {
      body.title = `Seen by ${f.from}: ${f.text}`;
      body.append(el("b", null, `Seen by ${f.from}`), el("span", "qflash__who", ` ${f.text}`));
    } else if (LIVECHAT) {
      // The chat dock shows these as big as a question: who first, in their color.
      const who = el("b", "qflash__from", f.from);
      paintName(who, colorOf(f.from));
      body.append(who, " ", document.createTextNode(f.text), ...(f.kind === "love" ? [el("span", "qflash__who", "  !vanish")] : f.vip ? [el("span", "qflash__who", "  VIP message")] : []));
    } else {
      body.append(document.createTextNode(f.text), el("span", "qflash__who", ` ${f.from}${f.vip ? " · VIP message" : ""}`));
    }
    if (mine) {
      onScreen.set(f.id, { id: f.id, kind: f.kind, from: f.from, text: f.text, chatter: f.chatterName || f.chatter, chatterColor: f.chatterColor, color, at: f.at || Date.now() });
      shareView();
    }
    const leave = () => {
      if (chip.classList.contains("qflash--leaving")) return;
      chip.classList.add("qflash--leaving");
      pinLeaving.delete(f.id);
      flashLeaving.delete(f.id);
      if (onScreen.delete(f.id)) shareView();
      setTimeout(() => chip.remove(), FUZZ_MS);
    };
    const pinned = f.kind === "chat";
    const clear = () => {
      if (pinned) relay({ t: "unflash", id: f.id });
      else if (f.kind === "info") relay({ t: "unlog", id: f.id }); // x'd out: not in the VOD's replay either
      leave();
    };
    // Info has the question's four reactions, if you want them: one is enough to put it away.
    const feed = f.kind === "info" && mine && !LIVECHAT && f.feed;
    const reacts = feed ? el("span", "qflash__rx") : "";
    for (const code of feed ? STREAMER_ANSWERS : []) {
      const b = el("button", `sv__rxb answer--${code}`);
      b.type = "button";
      b.title = ANSWERS[code].label;
      b.setAttribute("aria-label", b.title);
      b.innerHTML = answerFace(code, 16);
      b.addEventListener("click", () => {
        react(feeds[feed]?.get(f.id) || { id: f.id, channel: feed, at: f.at }, code);
        leave();
      });
      reacts.append(b);
    }
    chip.append(icon, body, reacts, closeButton(clear, pinned ? "Clear this for everyone" : "Clear this"));
    if (pinned) pinLeaving.set(f.id, leave);
    else flashLeaving.set(f.id, leave);
    (pinned && (LIVECHAT || !short()) ? pinsEl : flashesEl).append(chip);
    // On Twitch's plain chat this is the only place info shows, so it stays until it's cleared.
    const end = () => (f.kind === "info" && document.body.classList.contains("plain-chat") ? setTimeout(end, 5000) : leave());
    if (f.kind !== "info" || LIVECHAT) setTimeout(end, Math.max(0, flashMs(f.kind) - FUZZ_MS - Math.max(0, late)));
  }

  // A flagged line's note shows who flagged it, once their picture's known.
  // Chat notes (StreamSpace, chat notes): a mod's note on a line of this channel's chat
  // shows as a bubble above that line in custom chat. Twitch's own chat can't show them.
  async function gotNote(n) {
    if (!n || !LIVECHAT || n.channel !== liveChannel) return;
    if (!pics[n.from]) await lookUp(n.from).catch(() => {});
    // A reply to a question, message or quick info: under that line in chat, not on a chat line.
    if (n.feedRe) {
      try {
        ownChat?.modReply?.({ ...n, pic: pics[n.from] || "", color: n.color || colorOf(n.from) });
      } catch {}
      return;
    }
    try {
      ownChat?.noteLine?.({ ...n, pic: pics[n.from] || "", color: colorOf(n.from) });
    } catch {}
  }
  // Notes on people: a short line above someone's name in custom chat, written by the streamer
  // or one of their mutual connections (the extension: right-click a name; or a mod's panel,
  // under Notes on people). A channel's all come when they're first wanted (custom chat up, or
  // a mod opening that streamer in their panel), and again on each new connection to the
  // relay (ones written while it was away); after that, one at a time as they're written or
  // taken back.
  const pnotesBy = {}; // channel -> { "chatter:writer": { channel, chatter, from, text, at } }
  const pnotesAskedFor = new Set(); // channels asked for on this relay connection
  const pnotesSince = {}; // channel -> { adds: Map(key -> note), drops: Set(key) } since asking (see gotPersonNotes)
  let pnotesConn = null; // ... which is this one
  let pnoteSending = null; // { channel, chatter, at }: a note sent from the panel, until it comes back
  function wantPersonNotes(channel) {
    if (!channel || socket?.readyState !== 1 || !ready) return;
    if (pnotesConn !== socket) {
      pnotesConn = socket;
      pnotesAskedFor.clear();
    }
    if (pnotesAskedFor.has(channel)) return;
    pnotesAskedFor.add(channel);
    pnotesSince[channel] = { adds: new Map(), drops: new Set() };
    socket.send(JSON.stringify({ t: "pnotes", channel }));
  }
  function askPersonNotes() {
    if (LIVECHAT && liveChannel && ownChat) wantPersonNotes(liveChannel);
  }
  // A note written or taken back while the full list was on its way can reach here before
  // the list does, which was made just before it: the list mustn't undo it. So what comes
  // one at a time after asking is kept and laid over the list when it arrives.
  function gotPersonNotes(channel, list, all) {
    if (!channel) return;
    const since = pnotesSince[channel];
    if (all && since) {
      list = [...list.filter((n) => !since.drops.has(`${n.chatter}:${n.from}`) && !since.adds.has(`${n.chatter}:${n.from}`)), ...since.adds.values()];
      delete pnotesSince[channel];
    } else if (since) for (const n of list) {
      since.adds.set(`${n.chatter}:${n.from}`, n);
      since.drops.delete(`${n.chatter}:${n.from}`);
    }
    const keep = all ? {} : { ...(pnotesBy[channel] || {}) };
    for (const n of list) keep[`${n.chatter}:${n.from}`] = n;
    pnotesBy[channel] = keep;
    if (LIVECHAT && channel === liveChannel) {
      if (all) ownChat?.personNotes?.(list);
      else list.forEach((n) => ownChat?.personNote?.(n));
    }
    // The panel's own note came back: it's kept, so the boxes empty.
    if (pnoteSending && pnoteSending.channel === channel && list.some((n) => n.chatter === pnoteSending.chatter && n.from === me?.login)) {
      pnoteSending = null;
      delete toolDrafts.pnoteWho;
      delete toolDrafts.pnoteText;
    }
    if (EMBED) render();
  }
  function dropPersonNote({ channel, chatter, from }) {
    if (pnotesBy[channel]) delete pnotesBy[channel][`${chatter}:${from}`];
    pnotesSince[channel]?.adds.delete(`${chatter}:${from}`);
    pnotesSince[channel]?.drops.add(`${chatter}:${from}`);
    if (LIVECHAT && channel === liveChannel) ownChat?.unPersonNote?.({ chatter, from });
    if (EMBED) render();
  }
  // The notes already on this channel's chat (the last 12 hours), once custom chat is up.
  function askNotes() {
    if (!LIVECHAT || !liveChannel || !ownChat || DEMO || socket?.readyState !== 1) return;
    const now = Date.now();
    socket.send(JSON.stringify({ t: "notes", channel: liveChannel, from: now - 12 * 60 * 60 * 1000, to: now }));
  }

  async function flaggerPicture(icon, login) {
    if (!pics[login]) await lookUp(login).catch(() => {});
    if (!pics[login]) return;
    const pic = el("img", "qflash__pic");
    pic.src = pics[login];
    pic.alt = "";
    icon.replaceChildren(pic);
  }

  function gotFlashed(m) {
    const f = flashesSent.shift();
    const away = !m.reached && m.kept && m.kind === "info"; // it waits in the group feed and their chat
    const they = f?.both ? `${f.to} is` : "They're"; // sent to two (co-stream): say which one
    const note = m.reached ? "" : away ? (f?.both ? `Sent. ${f.to} is away, so it's waiting in the group feed.` : "Sent. They're away right now, so it's waiting for them in the group feed.") : `${they} not online right now, so it didn't go: !vanish notes don't wait.`;
    askDraft.note = f?.both === 2 ? [askDraft.note, note].filter(Boolean).join(" ") : note;
    if (m.reached || away) {
      if (f && (f.kind === "info" || f.kind === "love")) {
        keepFeed({ id: `sent-${Date.now()}`, kind: f.kind, from: me.login, channel: f.to, text: f.text, at: Date.now() });
        if (!m.kept || f.kind === "love") toChat({ id: `sent-${Date.now()}`, kind: f.kind, from: me.login, fromName: "You", tag: `${f.kind === "love" ? "!vanish" : "info"} to`, toName: f.to, text: f.text });
      }
      askDraft.sent = m.kind;
      setTimeout(() => {
        askDraft.sent = "";
        render();
      }, 2500);
    }
    render();
  }

  let flashesSent = []; // what gotFlashed confirms, in the order it went, to add to chat
  // to: one person, or two (co-stream): each gets their own copy, in their own group feed.
  function sendFlash(kind, to, text) {
    const list = [to].flat();
    flashesSent = [];
    askDraft.note = "";
    list.forEach((l, i) => {
      if (!relay({ t: "flash", kind, to: l, text })) return;
      flashesSent.push({ kind, to: l, text, both: list.length > 1 ? i + 1 : 0 });
      askDraft.text = "";
      if (list.length === 1) rememberTo(l);
    });
    render();
  }

  // Can you message them? Anyone you're connected with both ways, unless they've closed their
  // DMs. (A relay from before profiles only says it for a streamer and their mod: "shared".)
  const dmsOpen = (login) => !!conn(login)?.mutual && (relayCan.has("profiles") ? conn(login).dms !== false : !directWith(login)?.shared);
  const directWith = (login) => rooms.find((r) => r.direct && r.with === login);

  // A chat message. Quiet unless it @mentions you (then the edge glows and,
  // if it's on, the chime plays); the chat button counts what you haven't read.
  function gotMessage(msg) {
    (chat[msg.owner] ||= []).push(msg);
    if (chat[msg.owner].length > 200) chat[msg.owner].shift();
    if (view === "chat" && chatRoom() === msg.owner) markRead(msg.owner);
    else if (msg.from !== me.login && mentions(msg.text)) arrived();
    render();
  }

  const mentions = (text) => new RegExp(`@${me.login}\\b`, "i").test(text);
  function markRead(owner) {
    const last = chat[owner]?.at(-1)?.at || 0;
    const read = get("chatRead", {});
    if ((read[owner] || 0) < last) put("chatRead", { ...read, [owner]: last });
  }
  function unread(owner) {
    const since = get("chatRead", {})[owner] || 0;
    return (chat[owner] || []).filter((m) => m.at > since && m.from !== me.login).length;
  }
  // The room on screen: the one picked, else your own, else the first.
  function chatRoom() {
    if (chatDraft.owner === me.login || rooms.some((r) => r.owner === chatDraft.owner)) return chatDraft.owner;
    return (rooms.find((r) => r.owner === me.login) || rooms.find((r) => !r.direct) || rooms.find((r) => chat[r.owner]?.length))?.owner || "";
  }

  let notAllowedBy = ""; // who to ask, when the relay turned this sign-in away

  // Your Top 8 is full: Tom pops up to say so (the relay refused the add).
  function showTopEight(n) {
    document.querySelector(".top8")?.remove();
    const shade = el("div", "top8");
    const box = el("div", "top8__box");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Your Top 8 is full");
    const face = el("img", "top8__tom");
    face.src = "icons/tom.png";
    face.alt = "";
    const close = () => {
      shade.remove();
      removeEventListener("keydown", onKey);
    };
    const onKey = (e) => e.key === "Escape" && close();
    addEventListener("keydown", onKey);
    shade.addEventListener("click", (e) => e.target === shade && close());
    box.append(face, el("div", "top8__head", n === 8 ? "You've filled your Top 8!" : `You've filled all ${n} of your spots!`),
      el("p", "top8__words", "Message MyspaceTomOfficial on Discord, and your list can be extended."));
    // The Discord name, with a button to copy it.
    const tag = el("div", "top8__discord");
    tag.append(el("span", "top8__dlabel", "Discord"), el("b", "top8__dname", TOM_DISCORD_NAME));
    box.append(tag);
    const row = el("div", "top8__btns");
    const copy = el("button", "cx__btn cx__btn--blue", "Copy Discord name");
    copy.type = "button";
    copy.addEventListener("click", () => {
      navigator.clipboard?.writeText(TOM_DISCORD_NAME).then(() => (copy.textContent = "Copied!"), () => (copy.textContent = "Couldn't copy"));
    });
    row.append(copy);
    const ok = el("button", "cx__btn", "OK");
    ok.type = "button";
    ok.addEventListener("click", close);
    row.append(ok);
    box.append(row);
    shade.append(box);
    document.body.append(shade);
    ok.focus();
  }
  function useInvite() {
    const code = pendingInvite();
    if (code && !redeeming && relay({ t: "redeem", code })) redeeming = true;
  }
  function forgetInvite() {
    localStorage.removeItem("pendingInvite");
    redeeming = false;
    const url = new URL(location.href);
    if (url.searchParams.has("invite")) {
      url.searchParams.delete("invite");
      history.replaceState(history.state, "", url);
    }
  }
  function gotRedeemed(from) {
    forgetInvite();
    const where = EMBED || LIVECHAT ? "" : " Mods: keep this next to Twitch with StreamSpace for Chrome. Streamers: add this page to OBS (Docks → Custom Browser Docks).";
    showInviteNote(`You're connected to ${from}!`, `You've both been added, so you can ask each other things right away.${where}`, true);
  }
  function gotInvited(login) {
    setStatus(`${login} used your invite link: you're connected`, "ok");
    setTimeout(() => ready && setStatus("Online", "ok"), 8000);
  }
  function gotInvite(code) {
    inviteWait = false;
    if (!INVITE_RE.test(code || "")) return render();
    inviteLink = `${location.origin}${location.pathname}?invite=${code}`;
    render();
  }
  // Feedback: a few lines to the StreamSpace team, from Settings or Connections.
  let feedbackThanks = null;
  function openFeedback() {
    document.querySelector(".top8")?.remove();
    const shade = el("div", "top8 feedbackbox");
    const box = el("form", "top8__box");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Send feedback");
    const close = () => {
      shade.remove();
      feedbackThanks = null;
      removeEventListener("keydown", onKey);
    };
    const onKey = (e) => e.key === "Escape" && close();
    addEventListener("keydown", onKey);
    shade.addEventListener("click", (e) => e.target === shade && close());
    const text = el("textarea", "feedback__text");
    text.rows = 5;
    text.maxLength = 1500;
    text.placeholder = "What's working, what isn't, or what you wish it did…";
    const note = el("p", "cx__note");
    box.append(el("div", "top8__head", "Send feedback"), el("p", "top8__words", "It goes to the StreamSpace team, with your Twitch name so we can follow up."), text, note);
    const row = el("div", "top8__btns");
    const cancel = el("button", "cx__btn", "Cancel");
    cancel.type = "button";
    cancel.addEventListener("click", close);
    const send = el("button", "cx__btn cx__btn--blue", "Send");
    send.type = "submit";
    row.append(cancel, send);
    box.append(row);
    box.addEventListener("submit", (e) => {
      e.preventDefault();
      const said = text.value.trim();
      if (!said) return void (note.textContent = "Write something first.");
      note.textContent = "";
      if (!relay({ t: "feedback", text: said, mode: PAGE_MODE, build: window.DOCK_VERSION || "" })) return void (note.textContent = "Not connected right now. Try again in a moment.");
      send.disabled = true;
      send.textContent = "Sending…";
      feedbackThanks = () => {
        box.replaceChildren(el("div", "top8__head", "Thanks!"), el("p", "top8__words", "We read every one."));
        setTimeout(close, 2500);
      };
    });
    shade.append(box);
    document.body.append(shade);
    text.focus();
  }

  // Delete my data: everything the relay holds about you, gone, after typing your own name.
  let dataDeleted = false;
  function openForget() {
    if (!me) return;
    document.querySelector(".top8")?.remove();
    const shade = el("div", "top8 feedbackbox forgetbox");
    const box = el("form", "top8__box");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Delete my data");
    const close = () => {
      shade.remove();
      removeEventListener("keydown", onKey);
    };
    const onKey = (e) => e.key === "Escape" && close();
    addEventListener("keydown", onKey);
    shade.addEventListener("click", (e) => e.target === shade && close());
    const name = el("input", "feedback__text forget__name");
    name.type = "text";
    name.autocomplete = "off";
    name.spellcheck = false;
    name.placeholder = me.login;
    name.setAttribute("aria-label", "Your Twitch name");
    const note = el("p", "cx__note");
    const ask = el("p", "top8__words forget__ask", `Type ${me.login} to confirm.`);
    // The name as the box shows it also counts (the demo shows its pretend people's stage names).
    const shown = () => (ask.textContent.match(/^Type (\S+) to confirm\.$/)?.[1] || "").toLowerCase();
    box.append(
      el("div", "top8__head", "Delete my data"),
      el("p", "top8__words", "This deletes everything StreamSpace's server holds about you: your connections and groups, every message and question you sent or got, your chat notes, your stream stats, and your saved setup. Your connections will no longer see you. It can't be undone."),
      el("p", "top8__words", "You'll be signed out. If you were let in as a tester, you can sign in again and start fresh. What's saved in this browser stays until you clear it."),
      ask, name, note);
    const row = el("div", "top8__btns");
    const cancel = el("button", "cx__btn", "Cancel");
    cancel.type = "button";
    cancel.addEventListener("click", close);
    const go = el("button", "cx__btn cx__btn--bad", "Delete it all");
    go.type = "submit";
    row.append(cancel, go);
    box.append(row);
    box.addEventListener("submit", (e) => {
      e.preventDefault();
      const typed = name.value.trim().replace(/^@/, "").toLowerCase();
      if (typed !== me.login && typed !== shown()) return void (note.textContent = "That doesn't match the name above.");
      note.textContent = "";
      if (!relay({ t: "forget", confirm: me.login })) return void (note.textContent = "Not connected right now. Try again in a moment.");
      go.disabled = true;
      go.textContent = "Deleting…";
    });
    shade.append(box);
    document.body.append(shade);
    name.focus();
  }

  // The invite's result, in the same box as the Top 8 note (Tom says hi when it worked).
  function showInviteNote(head, words, tom = false) {
    document.querySelector(".top8")?.remove();
    const shade = el("div", "top8 invitenote");
    const box = el("div", "top8__box");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", head);
    const close = () => {
      shade.remove();
      removeEventListener("keydown", onKey);
    };
    const onKey = (e) => e.key === "Escape" && close();
    addEventListener("keydown", onKey);
    shade.addEventListener("click", (e) => e.target === shade && close());
    if (tom) {
      const face = el("img", "top8__tom");
      face.src = "icons/tom.png";
      face.alt = "";
      box.append(face);
    }
    box.append(el("div", "top8__head", head), el("p", "top8__words", words));
    const row = el("div", "top8__btns");
    const ok = el("button", "cx__btn cx__btn--blue", "OK");
    ok.type = "button";
    ok.addEventListener("click", close);
    row.append(ok);
    box.append(row);
    shade.append(box);
    document.body.append(shade);
    ok.focus();
  }

  function gotError(m) {
    for (const k of Object.keys(pending)) delete pending[k];
    pnoteSending = null;
    nudging.clear();
    if (m.why === "signin") return; // the socket closing next deals with it
    if (m.why === "notallowed") return void (notAllowedBy = m.owner || ""); // closing next, too
    if (m.why === "invite") {
      forgetInvite();
      return showInviteNote("That invite link didn't work", m.detail || "Ask for a new one.");
    }
    if (m.why === "topeight") {
      if (redeeming) forgetInvite(); // a full list: that link can't be used
      return showTopEight(m.limit || limit || 8);
    }
    inviteWait = false;
    if (m.modChatStart) {
      modStartSaid = { channel: m.modChatStart, why: m.why };
      return render();
    }
    askDraft.note = `${m.why}.`;
    setStatus(m.why, "bad");
    setTimeout(() => ready && setStatus("Online", "ok"), 6000);
    render();
  }

  // Before the relay, the list lived on this page ("trusted"): hand it over once.
  function moveOldList() {
    const old = get("trusted", null);
    if (!old) return;
    for (const login of old) if (!trusted().includes(login)) relay({ t: "connect", login });
    localStorage.removeItem("trusted");
    for (const k of ["inbox", "sent"]) localStorage.removeItem(k);
  }

  // Something arrived: the edge glows, and the chime plays if it's on.
  function arrived() {
    if (dndOn()) return; // Do Not Disturb: it waits, quietly
    // The glow is only for the streamer's OBS dock. In the extension's panels (side panel,
    // popout, Mod View and dashboard modules) it flashed orange on every load, as what's
    // waiting arrives again each time one opens (Alex, 2026-12-22): none there.
    if (!EMBED) {
      document.body.classList.remove("flash");
      void document.body.offsetWidth;
      document.body.classList.add("flash");
    }
    if (DECK) navigator.vibrate?.([80, 40, 80]);
    chime();
  }

  // Sound: on by default in the streamer's OBS panels, which is the point of a ping, and
  // off unless wanted elsewhere. OBS may pick the dock's sound up on stream if it captures
  // desktop audio; the switch is under Connections.
  const soundOn = () => get("sound", PINGS_HERE);
  let audio = null;
  function tones(freqs, gap, peak, length) {
    try {
      audio ||= new AudioContext();
      audio.resume();
      freqs.forEach((freq, i) => {
        const o = audio.createOscillator();
        const g = audio.createGain();
        const t = audio.currentTime + i * gap;
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + length);
        o.connect(g).connect(audio.destination);
        o.start(t);
        o.stop(t + length + 0.05);
      });
    } catch {}
  }
  // The panic protocol's sound: a loud, bright chime, not a siren. Three bell notes rising
  // quickly (C, E, G an octave up), each with a soft metallic overtone and a long ring, then
  // the top note struck again. Clearly louder and fuller than the everyday notes.
  function panicAlarm() {
    try {
      audio ||= new AudioContext();
      audio.resume();
      const now = audio.currentTime, peak = 0.34 * vol();
      const bell = (freq, at, gain, ring) => {
        for (const [mult, part] of [[1, 1], [2.76, 0.28], [5.4, 0.08]]) { // a bell's uneven overtones
          const o = audio.createOscillator(), g = audio.createGain();
          o.type = "sine";
          o.frequency.value = freq * mult;
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(gain * part, at + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, at + ring / mult ** 0.5);
          o.connect(g).connect(audio.destination);
          o.start(at); o.stop(at + ring + 0.05);
        }
      };
      bell(1047, now, peak, 1.2);
      bell(1319, now + 0.12, peak, 1.2);
      bell(1568, now + 0.24, peak, 1.6);
      bell(2093, now + 0.62, peak * 0.8, 1.8);
    } catch {}
  }
  // Volume, from Settings: quiet, normal or loud.
  const VOLUME = { quiet: 0.5, normal: 1, loud: 1.6 };
  const vol = () => VOLUME[get("volume", "normal")] || 1;
  // Two soft notes.
  function chime() {
    if (!POPOUT && soundOn() && !dndOn()) tones([659, 880], 0.14, 0.18 * vol(), 0.35);
  }
  // Something new: one clear note. A reminder (it moved up a color): one softer note,
  // unless reminders are switched off in Settings.
  // A warning: two quick, higher notes, a little louder (even with reminders off).
  function ping(stage) {
    if (!soundOn()) return;
    if (stage === PING_WARN) return panicAlarm(); // even in Do Not Disturb
    if (dndOn()) return;
    if (stage > 1 && !get("reminderBeeps", true)) return;
    tones([988], 0, (stage > 1 ? 0.13 : 0.22) * vol(), 0.22);
  }

  // ===== Pings =============================================================================
  // Someone needs the streamer. The edge of the panel glows (a thin, faint line), over
  // whichever chat is showing. Everything arrives green, with one clear note. If it isn't
  // answered, the person who asked can nudge it (q.nudges): each nudge moves it up a
  // color (orange, yellow, then white) with one softer note and a brief flash of the
  // edge. Nothing climbs by itself. Answering, dismissing or marking it seen stops it.
  // Anything over an hour old when this panel first shows it doesn't ping or glow, unless
  // it's nudged after that.
  //
  // The panic protocol (q.warns: the asker tapped Nudge over and over) is flashing red, past
  // white, with a loud chime (panicAlarm) each time one comes. It's the one thing Do Not
  // Disturb lets through: one that comes while it's on (log.through) rings, flashes and shows
  // its card. One from before it was turned on stays quiet.
  const PING_NAMES = ["", "Green", "Orange", "Yellow", "White", "Red"];
  const PING_TOP = 4;
  const PING_WARN = 5;
  const PING_STALE_MS = 60 * 60 * 1000;
  const stageFor = (q) => (q.warns ? PING_WARN : Math.min(PING_TOP, 1 + (q.nudges || 0)));
  const pingLog = get("pings", {}); // question id -> { stage, stale }, kept so a reload doesn't ping again
  let pingGlow = null;
  let glowNow = 0; // the edge's color right now (0 = no glow), for Streamer View

  // A panic that came during Do Not Disturb and is still waiting.
  const cameThrough = (id) => !!pingLog[id]?.through && !inbox[id].done;

  // Looks at everything waiting; says whether anything moved up.
  function pingCheck() {
    // Not before the relay has said what's waiting, or a reload would look like nothing is.
    if (!PINGS_HERE || !me || !ready) return false;
    const now = Date.now();
    let glow = 0;
    let loudest = 0;
    let fresh = false; // something just arrived (gets the clear note, not the reminder)
    let warned = false; // a new warning (gets the double beep)
    let saveLog = false;
    for (const id of Object.keys(pingLog)) {
      if (inbox[id] && !inbox[id].done) continue;
      delete pingLog[id];
      saveLog = true;
    }
    for (const [id, q] of Object.entries(inbox)) {
      if (q.done || q.sending) continue;
      const stage = stageFor(q);
      if (!pingLog[id]) {
        const stale = now - q.at > PING_STALE_MS;
        pingLog[id] = { stage: stale ? stage : 0, stale }; // an old one counts as already pinged
        saveLog = true;
      }
      const log = pingLog[id];
      if (log.stale && stage <= log.stage) continue;
      log.stale = false; // nudged since: it's live again
      if ((q.warns || 0) > (log.warns || 0)) {
        log.warns = q.warns;
        delete log.hushed; // a new panic tap brings the alert back
        if (dndOn()) log.through = true;
        warned = true;
        loudest = Math.max(loudest, PING_WARN);
        saveLog = true;
      }
      if (stage > log.stage) {
        if (!log.stage) fresh = true;
        log.stage = stage;
        loudest = Math.max(loudest, stage);
        saveLog = true;
      }
      if (dndOn() && !log.through) continue; // it waits, quietly
      if (!(log.hushed && log.stage <= log.hushed)) glow = Math.max(glow, log.stage); // Stop alert pressed: quiet until it climbs again
    }
    if (saveLog) put("pings", pingLog);
    document.body.classList.toggle("dnd-through", Object.keys(inbox).some(cameThrough));
    if (!pingGlow) {
      pingGlow = el("div", "glow");
      pingGlow.setAttribute("aria-hidden", "true");
      document.body.append(pingGlow);
    }
    if (glow !== glowNow) pingGlow.className = glow ? `glow glow--${glow}` : "glow";
    glowNow = glow;
    // Something new (or up a color): glow up now and start the 15-second cycle again,
    // on the edge and behind the message area. See .glow in dock.css.
    if (loudest && glow) {
      pingGlow.style.animation = "none";
      void pingGlow.offsetWidth;
      pingGlow.style.animation = "";
      peekEl.dataset.breath = peekEl.dataset.breath === "1" ? "0" : "1";
    }
    if (loudest) ping(warned ? PING_WARN : fresh ? 1 : loudest);
    alertButton();
    return !!loudest;
  }
  // While the panic alert is going off (the edge flashing red), a small "Stop" in the icon bar
  // (a pulsing red dot and the word). One click stops the flashing and cuts the chime off mid-ring. The question
  // stays in chat to answer; another panic tap from the mod sets it off again.
  let stopBtn = null;
  function alertButton() {
    const on = glowNow === PING_WARN;
    if (on && !stopBtn) {
      stopBtn = el("button", "stopalert");
      stopBtn.type = "button";
      stopBtn.innerHTML = `<span class="stopalert__dot" aria-hidden="true"></span>Stop`;
      stopBtn.title = "Stop the alert: the flashing and the sound. The message stays in chat.";
      stopBtn.setAttribute("aria-label", "Stop the alert");
      stopBtn.addEventListener("click", stopAlert);
      // In the icon bar, just before the first icon showing; no bar (a pop-out): top corner.
      const bar = document.querySelector("header.bar");
      const first = bar && [...bar.querySelectorAll(":scope > .pill")].find((b) => b.offsetParent);
      if (first) first.before(stopBtn);
      else { stopBtn.classList.add("stopalert--float"); document.body.append(stopBtn); }
    }
    if (stopBtn) stopBtn.hidden = !on;
  }
  function stopAlert() {
    for (const [id, q] of Object.entries(inbox)) {
      const log = pingLog[id];
      if (log && !q.done && log.stage) log.hushed = log.stage;
    }
    put("pings", pingLog);
    try { audio?.close(); } catch {}
    audio = null; // the next sound starts fresh
    pingCheck();
    shareView();
  }

  // ===== Streamer View =====================================================================
  // At the top of the side panel: what the streamer's OBS dock is showing right now, so a
  // mod knows what's already in front of them before asking more. The streamer's dock (the
  // full dock or the chat dock, not pop-outs) sends the relay a summary whenever it
  // changes: the edge's glow, everything waiting for them (from anyone, with how far each
  // has glowed), answers to their own questions they haven't marked seen, and the notes and
  // flagged lines in their bar. The relay passes it to their mutual connections and drops
  // it when that dock closes. The side panel shows the streamer whose channel is open in
  // the Twitch tab beside it (the extension says which: "hub-channel"), else the first one
  // sharing, with a picker when there's more than one. It only shows; nothing's answered
  // from here.
  const MAX_VIEW_ITEMS = 12;
  const GROUP_FEED_MS = 6 * 60 * 60 * 1000; // how long a dealt-with line stays in the group feed
  const onScreen = new Map(); // flash id -> the note or flagged line in this dock's bar
  let lastView = "";
  let viewTimer = 0;
  // The channel in the Twitch tab beside the side panel. On this Mac, ?watch=<channel>
  // stands in for the extension saying so (testing without Chrome).
  let watching = (TESTING && params.get("watch")?.toLowerCase()) || "";
  // The same, but never cleared by picking someone by hand: for "On this stream".
  let tabChannel = watching;
  let svPicked = "";

  function viewNow() {
    const stageOf = (id) => (!pingLog[id]?.stale && pingLog[id]?.stage) || 0;
    const waiting = Object.keys(inbox)
      .filter((id) => !inbox[id].done)
      .sort((a, b) => stageOf(b) - stageOf(a) || inbox[b].at - inbox[a].at)
      .slice(0, MAX_VIEW_ITEMS)
      .map((id) => {
        const q = inbox[id];
        return { id, from: q.from, text: q.text, at: q.at, note: !!q.note, stage: stageOf(id), nudges: q.nudges, options: q.note ? [] : optionsOf(q).map((o) => o.label) };
      });
    const answers = Object.keys(sent)
      .filter((id) => sent[id].answer && !sent[id].answer.seen)
      .sort((a, b) => sent[b].answer.at - sent[a].answer.at)
      .slice(0, MAX_VIEW_ITEMS)
      .map((id) => ({ id, to: sent[id].to, text: sent[id].text, said: said(sent[id].answer), code: sent[id].answer.code, at: sent[id].answer.at }));
    const notes = [...onScreen.values()].slice(-MAX_VIEW_ITEMS);
    // The group feed keeps a line after it's dealt with (answered, seen, or dismissed), with
    // the answer, so every mod can follow the conversation. Not the ones taken back, only
    // the last few hours, and only the newest dozen: nothing new is kept anywhere for it.
    const doneAt = (q) => q.answered?.at || q.seenAt || q.at;
    const talked = Object.keys(inbox)
      .filter((id) => inbox[id].done && !inbox[id].withdrawn && Date.now() - doneAt(inbox[id]) < GROUP_FEED_MS)
      .sort((a, b) => doneAt(inbox[b]) - doneAt(inbox[a]))
      .slice(0, MAX_VIEW_ITEMS)
      .map((id) => {
        const q = inbox[id];
        return { id, from: q.from, text: q.text, at: q.at, note: !!q.note, said: q.answered ? said(q.answered) : "", code: q.answered?.code || "", doneAt: doneAt(q) };
      });
    return { glow: glowNow, waiting, answers, notes, talked, chat: LIVECHAT ? "livechat" : "dock", dnd: dndOn() ? get("dndUntil", 0) : 0, leads: get("leads", []), mods: modLists?.mods || [] };
  }

  // The streamer's side: send it when it changes (gathered for a moment, as a burst of
  // things often arrives together).
  function shareView() {
    if (!PINGS_HERE || DEMO || !ready || !me) return;
    clearTimeout(viewTimer);
    viewTimer = setTimeout(() => {
      const v = get("shareView", true) ? viewNow() : null; // switched off in Settings: the relay drops it
      const json = JSON.stringify(v);
      if (json === lastView || socket?.readyState !== 1) return;
      lastView = json;
      socket.send(JSON.stringify({ t: "view", v }));
    }, 400);
  }

  function gotView(owner, v) {
    if (v) views[owner] = v;
    else delete views[owner];
    drawStreamerView();
    // Whether you're an Available mod changed (the Mod button's tooltip and click go by it).
    if (EMBED && (modBtn.classList.contains("mod-btn--live") !== modRinged())) render();
    // The quick panel's row of other live channels: someone went live or stopped.
    else if (QUICK && me && view === "mod" && liveOthers(modOwner()).join() !== qkLive) render();
  }

  // Whose view the panel shows.
  // Lead moderators: Twitch doesn't say who they are anywhere but their chat badge, so the
  // streamer's own chat dock remembers whoever chats with "lead_moderator" in their own
  // channel ("leads", kept here) and shares the list with Streamer View. A lead mod's side
  // panel then shows the hammer in place of the sword. (Twitch lets a lead mod show the
  // plain mod badge instead; then they stay a sword until they chat with the lead one.)
  function noteLead(login, ranks) {
    if (!me || liveChannel !== me.login || !login) return;
    const leads = get("leads", []);
    if (!ranks.includes("lead_moderator") || leads.includes(login)) return;
    put("leads", [...leads, login].slice(-12));
    shareView();
  }
  const SWORD_ICON = `<svg viewBox="-0.5 -0.5 21 21" width="16" height="16" aria-hidden="true">${'<path fill="#eef6ff" fill-rule="evenodd" d="M19.4 0.6 L13.8 1.6 L5.4 12.8 L7.2 14.6 L18.4 6.2 Z M15.4 4.6 L6.75 12.85 L7.15 13.25 Z"/><g stroke="#eef6ff" stroke-linecap="round" fill="none"><path d="M3.5 12.3 L7.7 16.5" stroke-width="1.8"/><path d="M5.6 14.4 L2.4 17.6" stroke-width="1.5"/></g><circle cx="1.5" cy="18.5" r="1.3" fill="#eef6ff"/>'}</svg>`;
  const HAMMER_ICON = `<svg viewBox="-0.5 -0.5 21 21" width="16" height="16" aria-hidden="true">${'<path fill="#eef6ff" stroke="#eef6ff" stroke-width="0.5" stroke-linejoin="round" d="M10.32 1.48 L12.79 3.95 L12.87 5.15 L14.85 7.13 L16.05 7.21 L18.52 9.68 L14.28 13.92 L11.81 11.45 L11.73 10.25 L9.75 8.27 L8.55 8.19 L6.08 5.72 Z"/><path d="M10.18 9.82 L2.68 17.32" stroke="#eef6ff" stroke-width="1.8" stroke-linecap="round" fill="none"/><path d="M14.42 5.58 L15.34 4.66" stroke="#eef6ff" stroke-width="1.7" stroke-linecap="round" fill="none"/>'}</svg>`;
  const isLeadFor = (owner) => !!(me && views[owner]?.leads?.includes(me.login));

  // Whose stream Mod is about: the channel you're watching when they're a connection, else
  // the one picked by hand, else a channel you mod, else whoever shares a view. Your thread
  // with each streamer is the same one wherever you are; flipping streams flips to theirs.
  function modOwner() {
    if (!me) return "";
    const able = connections.filter((c) => c.mutual).map((c) => c.login);
    const modFor = modLists?.modFor || [];
    // On a stream you mod (connected or not) or of a connection: that's who Mod is about.
    if (watching && (able.includes(watching) || modFor.includes(watching))) return watching;
    if (able.includes(svPicked) || modFor.includes(svPicked)) return svPicked;
    const sharing = Object.keys(views).filter((l) => l !== me.login);
    return able.find((l) => modFor.includes(l)) || able.find((l) => sharing.includes(l)) || able[0] || "";
  }

  // The X on your own things in Streamer View: takes it off their dock. It's gone from the
  // list as soon as their dock says so (a moment later).
  function takeBack(send, what) {
    const x = closeButton((e) => {
      e.stopPropagation();
      x.disabled = true;
      x.closest(".sv__row")?.classList.add("sv__row--going");
      send();
    }, `Take back your ${what} (removes it from their dock)`);
    x.classList.add("sv__x");
    return x;
  }

  // The chat page fills exactly the room left below whatever's above it (the bar, Streamer
  // View, the chat dock's own top), so its box to type in always sits at the bottom with
  // no scrolling; the history above takes what's left, newest at the bottom.
  function fitChat() {
    const panel = view === "chat" && main.querySelector(".panel.chat");
    if (!panel) return;
    const log = panel.querySelector(".chat__log");
    const atEnd = !log || log.scrollHeight - log.scrollTop - log.clientHeight < 40 || !log.dataset.fitted;
    let bottom = window.innerHeight; // the side panel: the page is the screen
    let top = panel.getBoundingClientRect().top + window.scrollY;
    if (LIVECHAT) {
      // The chat dock: what opens under the bar is capped (max-height), over Twitch chat.
      const box = main.getBoundingClientRect();
      bottom = box.top + (parseFloat(getComputedStyle(main).maxHeight) || window.innerHeight);
      top = panel.getBoundingClientRect().top + main.scrollTop;
    }
    const pad = parseFloat(getComputedStyle(main).paddingBottom) || 0;
    panel.style.height = `${Math.max(180, Math.floor(bottom - top - pad - 2))}px`;
    if (log) {
      log.dataset.fitted = "1";
      if (atEnd) log.scrollTo(0, 1e9);
    }
  }
  window.addEventListener("resize", fitChat);

  // ===== Do Not Disturb (the streamer's OBS docks) =========================================
  // Clicking the hand offers a choice: for 15 minutes, or until it's clicked off. Meanwhile
  // no sounds, no glowing edge and no message card (except for the panic protocol); things
  // still arrive and wait, and show once it's over. Clicking it while it's on ends it. Connections see it in Streamer View.
  // Kept on this device ("dndUntil": a time, or -1 for until turned off), so every dock on
  // it agrees.
  const DND_MS = 15 * 60 * 1000;
  const DND_FOREVER = -1;
  const dndOn = () => {
    const until = get("dndUntil", 0);
    return until === DND_FOREVER || until > Date.now();
  };
  const dndMenu = document.getElementById("dndMenu");
  function setDnd(until) {
    put("dndUntil", until);
    for (const log of Object.values(pingLog)) log.through = false;
    put("pings", pingLog);
    openDndMenu(false);
    drawDnd();
    pingCheck();
    render();
  }
  function openDndMenu(open) {
    dndMenu.hidden = !open;
    dndBtn.setAttribute("aria-expanded", String(open));
    if (!open) return;
    const pick = (label, sub, until) => {
      const b = el("button", "dnd-menu__item");
      b.type = "button";
      b.setAttribute("role", "menuitem");
      b.append(el("b", null, label), el("span", null, sub));
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        setDnd(until());
      });
      return b;
    };
    dndMenu.replaceChildren(
      el("div", "dnd-menu__head", "Do Not Disturb"),
      pick("For 15 minutes", "Then everything comes back by itself", () => Date.now() + DND_MS),
      pick("Until I turn it off", "Click the hand again to end it", () => DND_FOREVER),
    );
    // Right under the hand (over the message box below it if need be), its right edge
    // lined up with the hand's, kept on screen.
    const bar = dndMenu.offsetParent || document.body;
    const at = dndBtn.getBoundingClientRect();
    const box = bar.getBoundingClientRect();
    const width = dndMenu.offsetWidth;
    dndMenu.style.top = `${at.bottom - box.top + 4}px`;
    dndMenu.style.right = "auto";
    dndMenu.style.left = `${Math.max(4, Math.min(at.right - box.left - width, box.width - width - 4))}px`;
  }
  document.addEventListener("click", (e) => !dndMenu.hidden && !dndMenu.contains(e.target) && openDndMenu(false));
  document.addEventListener("keydown", (e) => e.key === "Escape" && !dndMenu.hidden && openDndMenu(false));
  function drawDnd() {
    const on = dndOn();
    const until = get("dndUntil", 0);
    dndBtn.hidden = !PINGS_HERE || !me;
    document.body.classList.toggle("dnd", on);
    dndBtn.classList.toggle("pill--on", on);
    dndBtn.classList.toggle("dnd-btn--on", on);
    dndBtn.setAttribute("aria-pressed", String(on));
    const left = on && until !== DND_FOREVER ? Math.ceil((until - Date.now()) / 60000) : 0;
    const says = `${on}|${left}`; // runs every second: leave the bar alone unless it changed
    if (dndBtn.dataset.says === says) return;
    dndBtn.dataset.says = says;
    dndLabel.textContent = !on ? "" : left ? `${left}m` : "On";
    dndBtn.title = !on ? "Do Not Disturb" : left ? `Do Not Disturb: ${left} min left. Click to turn it off now` : "Do Not Disturb until you turn it off. Click to turn it off now";
  }
  let dndWas = false;
  setInterval(() => {
    if (!me) return;
    const on = dndOn();
    if (on !== dndWas) {
      dndWas = on;
      render(); // it ended by itself (or another dock changed it): show what waited
      releaseFlashes();
    } else drawDnd();
  }, 1000);
  window.addEventListener("storage", (e) => e.key?.endsWith("dndUntil") && render());

  const svEl = document.getElementById("streamerView");
  // What the group feed has for a streamer, newest first: everything the relay keeps, and the
  // mods' notes on chat lines (the streamer sees those in chat too). With a relay from before
  // it kept one (or the old demo), what their OBS dock last said it was showing.
  function feedOf(owner) {
    let list = [];
    const v = views[owner];
    if (feeds[owner]) list = [...feeds[owner].values()];
    else if (v) {
      const q = (x) => ({ id: x.id, kind: x.note ? "say" : "ask", from: x.from, to: owner, body: x.text, at: x.at, nudges: x.nudges || 0 });
      list = [
        ...v.waiting.map(q),
        ...(v.talked || []).map((x) => ({ ...q(x), ...(x.code ? { answers: { [owner]: { code: x.code, text: x.said } } } : x.note ? { seen: [owner] } : { passed: [owner] }) })),
        ...v.answers.map((x) => ({ id: x.id, kind: "ask", from: owner, to: x.to, body: x.text, at: x.at, answers: { [x.to]: { code: x.code, text: x.said } } })),
        ...v.notes.filter((f) => f.kind !== "seen").map((f) => (f.kind === "chat"
          ? { id: f.id, kind: "flag", from: f.from, to: owner, chatterName: f.chatter, chatterColor: f.chatterColor, text: f.text, at: f.at, color: f.color }
          : { id: f.id, kind: f.kind, from: f.from, to: owner, body: f.text, at: f.at, color: f.color })),
      ];
    }
    const since = Date.now() - FEED_KEEP_MS;
    for (const n of streamNotes[owner]?.values() || []) if (!n.secret && !n.kind && !n.feedRe && n.body && n.at > since) list.push({ id: n.id, kind: "note", from: n.from, body: n.body, chatterName: n.chatterName || n.chatter, text: n.text, at: n.at });
    return list.sort((x, y) => y.at - x.at);
  }
  // What can be replied to in the group feed, and the reply: to the streamer and all their
  // mods, on the same chat line as what it answers (relay: a note with re and reAt).
  const FEED_REPLY = ["ask", "say", "info", "love"];
  function replyToFeed(n, body) {
    relay({ t: "note", channel: n.channel || modOwner() || me.login, re: n.id, reAt: n.at, body, ...(colorOf(me.login) ? { color: colorOf(me.login) } : {}) });
  }
  // The replies to one line of the feed, oldest first.
  const feedRepliesTo = (owner, id) => [...(streamNotes[owner]?.values() || [])].filter((r) => r.feedRe && r.re === id).sort((a, b) => a.at - b.at);
  let feedReplying = ""; // the feed line whose reply box is open
  let feedReplyDraft = "";
  // What each line is, in words. "Question" and "Info" are the two that matter most.
  const FEED_KINDS = { ask: "Question", info: "Mod message", say: "Message", love: "!vanish", flag: "Flagged line", room: "Group chat", note: "Note in chat" };
  // From one of the channel's VIPs (the relay marks it, from the streamer's own VIP list): the
  // same things a mod sends, called a VIP's and in Twitch's VIP pink (Alex, 2026-12-24).
  const VIP_PINK = "#e005b9";
  const vipKind = (kind) => (kind === "ask" ? "VIP question" : kind === "love" ? "!vanish" : "VIP message");
  const feedOpen = (n, owner) => n.kind === "ask" && n.to === owner && !n.answers && !n.passed; // still waiting on the streamer
  // Where the feed is scrolled to, kept through redraws, so reading back isn't interrupted.
  let svScroll = { owner: "", top: 0, height: 0 };
  function drawStreamerView() {
    if (!svEl) return;
    // Shown inside Mod only, for the streamer it's about. Not while Mod shows a channel you're
    // only watching (visitChannel): it's someone else's.
    const owner = EMBED && me && view === "mod" && !visitChannel() && (QUICK || get("svShow", true)) ? modOwner() : "";
    const quick = QUICK && view === "mod"; // the quick panel: the feed is the panel, so it never folds
    svEl.hidden = !owner;
    if (!owner) {
      svEl.className = "sv";
      return svEl.replaceChildren();
    }
    wantFeed(owner);
    const v = views[owner];
    const glow = v?.glow || 0;
    const open = quick || get("svOpen", true);
    svEl.className = `sv${glow ? ` sv--glow sv--${glow}` : ""}${open ? "" : " sv--closed"}`;
    const items = feedOf(owner);

    const head = el("div", "sv__head");
    const toggle = el("button", "sv__toggle");
    toggle.type = "button";
    toggle.title = `Everything said to ${owner}, by everyone, and what ${owner} answered. Every mod sees the same feed. Click to ${open ? "fold it away" : "show it"}`;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.append(el("span", "sv__title", "Group feed"));
    const count = items.filter((n) => feedOpen(n, owner)).length;
    const dndLeft = v?.dnd > Date.now() ? Math.ceil((v.dnd - Date.now()) / 60000) : 0;
    const dnd = v?.dnd === -1 ? "Do Not Disturb" : dndLeft ? `Do Not Disturb · ${dndLeft} min` : "";
    const says = [quick ? "" : owner, dnd, count ? `${count} waiting` : dnd ? "" : "Nothing waiting"].filter(Boolean).join(" · ");
    if (glow) toggle.append(el("span", `peek__ping peek__ping--${glow}`));
    toggle.append(el("span", "sv__says", says));
    toggle.addEventListener("click", () => {
      if (quick) return;
      put("svOpen", !open);
      drawStreamerView();
    });
    head.append(toggle);
    if (!open) {
      svEl.replaceChildren(head);
      return fitChat();
    }

    const body = el("div", "sv__body");
    body.setAttribute("role", "log");
    body.setAttribute("aria-label", `Everything said to ${owner}, newest first`);
    const stages = new Map((v?.waiting || []).map((q) => [q.id, q.stage]));
    // The questions still waiting on the streamer come first, whoever asked, each with its
    // nudge bell if it's yours (Alex, 2026-12-27); then everything else, newest first.
    const asked = items.filter((n) => feedOpen(n, owner));
    const rest = items.filter((n) => !feedOpen(n, owner));
    if (asked.length) body.append(el("div", "sv__sub", `Waiting on ${owner}`));
    for (const n of [...asked, ...rest]) {
      if (asked.length && n === rest[0]) body.append(el("div", "sv__sub", "Everything else"));
      body.append(feedLine(n, owner, stages.get(n.id) || 0));
      for (const r of feedRepliesTo(owner, n.id)) body.append(feedReply(r));
      if (feedReplying === n.id) body.append(feedReplyBox(n, owner));
    }
    if (!items.length) {
      body.append(el("p", "sv__empty", !conn(owner)?.mutual ? `Once you and ${owner} have added each other, everything said to ${owner} shows here.` : `Nobody's said anything to ${owner} yet.`));
    }
    svEl.replaceChildren(head, body);
    // Reading back: stay on the same lines as new ones come in on top.
    if (svScroll.owner === owner && svScroll.top > 8) body.scrollTop = svScroll.top + Math.max(0, body.scrollHeight - svScroll.height);
    svScroll = { owner, top: body.scrollTop, height: body.scrollHeight };
    body.addEventListener("scroll", () => body.isConnected && (svScroll = { owner, top: body.scrollTop, height: body.scrollHeight }), { passive: true });
    fitChat(); // it's above the chat page, so the chat's room changes with it
  }
  // One line of the feed: a mark (how long it's waited, or what it is), who said it and what
  // kind it is on top, the words, how it was taken, and your own actions on the right.
  function feedLine(n, owner, stage) {
    const waiting = feedOpen(n, owner);
    const mine = n.from === me.login;
    const answers = Object.entries(n.answers || {});
    const row = el("div", `sv__row sv__row--k-${n.kind}${n.vip ? " sv__row--vip" : ""}${waiting ? ` sv__row--waiting sv__row--${stage}` : ["ask", "say"].includes(n.kind) && (answers.length || n.seen || n.passed) ? " sv__row--talked" : ""}`);
    row.dataset.feed = n.id;
    let mark;
    if (waiting) mark = el("span", `peek__ping peek__ping--${stage}${stage ? "" : " sv__dot--quiet"} sv__mark`);
    else if (answers.length) {
      const code = answers.at(-1)[1].code;
      mark = el("span", `peek__icon answer--${code} sv__mark`);
      mark.innerHTML = svg((ANSWERS[code] || ANSWERS.c).icon, 13);
    } else {
      mark = el("span", "sv__icon sv__mark");
      mark.innerHTML = svg(FEED_ICONS[n.kind === "room" ? "note" : n.kind] || FEED_ICONS.note, 13);
    }
    const main = el("div", "sv__main");
    const meta = el("div", "sv__meta");
    const name = el("b", "sv__who", mine ? "You" : n.from || "");
    if (!mine) paintName(name, colorOf(n.from));
    if (n.vip) row.style.setProperty("--nc", VIP_PINK);
    else if (colorOf(n.from)) row.style.setProperty("--nc", colorOf(n.from)); // a dark shade of it behind the line
    meta.append(name, el("span", `sv__kind sv__kind--${n.kind}`, n.soft ? "Highlighted line" : n.vip ? vipKind(n.kind) : FEED_KINDS[n.kind] || ""));
    // From the streamer: who to.
    if (n.from === owner && n.to && n.to !== owner && n.kind !== "room") meta.append(el("span", "sv__verb", `to ${n.to === "#everyone" ? "everyone" : n.to === me.login ? "you" : n.to.replace(/^#/, "")}`));
    if (n.at) meta.append(el("span", "sv__ago", ago(n.at)));
    main.append(meta);
    if (n.body) main.append(el("div", "sv__text", n.body));
    if (n.kind === "flag" || n.kind === "note") {
      const line = el("div", "sv__line");
      const who = el("b", null, n.chatterName || n.chatter || "");
      paintName(who, n.chatterColor);
      line.append(who, `: ${n.text}`);
      main.append(line);
    }
    const how = [];
    for (const [who, a] of answers) how.push(`${who === me.login ? "You" : who} answered: ${said(a)}`);
    for (const who of n.passed || []) how.push(`${who === me.login ? "You" : who} saw it, no answer needed`);
    if (n.seen?.length && !answers.length) how.push(`Seen by ${n.seen.map((w) => (w === me.login ? "you" : w)).join(", ")}`);
    if (waiting && n.nudges) how.push(`Nudged ${n.nudges}×`);
    if (how.length) main.append(el("div", "sv__muted sv__extra", how.join(" · ")));
    // How it was answered, as the picture they answered with: the streamer's large, anyone
    // else's small (Alex, 2026-12-27).
    const pics = answers.filter(([, a]) => STREAMER_ANSWERS.includes(a.code));
    if (pics.length) {
      const row = el("div", "sv__anspics");
      for (const [who, a] of pics) {
        const pic = el("span", `sv__anspic${who === owner ? " sv__anspic--big" : ""}`);
        pic.innerHTML = svg(ANSWERS[a.code].icon, who === owner ? 26 : 16);
        pic.title = `${who === me.login ? "You" : who}: ${ANSWERS[a.code].label}`;
        row.append(pic);
      }
      main.append(row);
    }
    if (feeds[owner]?.has(n.id)) main.append(feedReacts(n, mine, owner));
    const acts = el("div", "sv__acts");
    // Your own unanswered question: nudge it from here too. Yours and not dealt with: take it back.
    const q = sent[n.id];
    if (mine && q && waiting) {
      const nb = nudgeButton([n.id]);
      nb.insertAdjacentHTML("beforeend", '<svg class="sv__bell" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>');
      nb.setAttribute("aria-label", nb.textContent.trim() || "Nudge");
      acts.append(nb);
    }
    if (mine && q && ["ask", "say"].includes(n.kind) && !answers.length && !n.passed && !n.seen) acts.append(takeBack(() => relay({ t: "withdraw", id: n.id }), n.kind === "say" ? "message" : "question"));
    else if (mine && n.kind === "info") acts.append(takeBack(() => relay({ t: "unflash", id: n.id }), "info message"));
    if (FEED_REPLY.includes(n.kind) && feeds[owner]?.has(n.id)) {
      const rb = el("button", "sv__replybtn", "Reply");
      rb.type = "button";
      rb.title = `Reply to ${n.from === me.login ? "your own" : n.from}: ${owner} and every mod see it`;
      rb.addEventListener("click", () => {
        feedReplying = feedReplying === n.id ? "" : n.id;
        feedReplyDraft = "";
        drawStreamerView();
      });
      acts.append(rb);
    }
    if (n.color && ["info", "flag"].includes(n.kind) && !n.vip) row.style.setProperty("--c", n.color);
    row.append(mark, main, acts);
    return row;
  }
  // A reply under its line: the writer's name in their color and the words.
  function feedReply(r) {
    const row = el("div", "sv__reply");
    if (colorOf(r.from)) row.style.setProperty("--nc", colorOf(r.from));
    const name = el("b", "sv__who", r.from === me.login ? "You" : r.from);
    if (r.from !== me.login) paintName(name, colorOf(r.from));
    row.append(name, el("span", "sv__replytext", r.body), el("span", "sv__ago", ago(r.at)));
    return row;
  }
  function feedReplyBox(n, owner) {
    const form = el("form", "sv__replybox sendrow");
    const input = growBox(el("textarea", "sv__replyin"));
    input.maxLength = 300;
    input.placeholder = `Reply to ${n.from === me.login ? "your own" : n.from}: ${owner} and every mod see it`;
    input.value = feedReplyDraft;
    const go = el("button", "sv__replygo sendbtn", "Send");
    go.type = "submit";
    form.append(input, go);
    const close = () => {
      feedReplying = feedReplyDraft = "";
      drawStreamerView();
    };
    input.addEventListener("input", () => (feedReplyDraft = input.value));
    input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") close();
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const body = input.value.replace(/\s+/g, " ").trim();
      if (!body) return input.focus();
      replyToFeed({ ...n, channel: owner }, body);
      close();
    });
    // The feed redraws as things come in: the box keeps what's typed and its focus.
    setTimeout(() => {
      if (!input.isConnected || document.activeElement === input) return;
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
    return form;
  }
  // Who reacted with what, and a small button to add yours (on anything but your own).
  // The streamer's own is the large one; everyone else's is small (Alex, 2026-12-27).
  function feedReacts(n, mine, owner) {
    const box = el("div", "sv__rx");
    const face = (r, cls, run) => {
      const b = el("button", `sv__rxb answer--${r.code}${cls}`);
      b.type = "button";
      b.innerHTML = r.html;
      b.addEventListener("click", run);
      return b;
    };
    const theirs = n.reacts?.[owner];
    if (STREAMER_ANSWERS.includes(theirs)) {
      const b = face({ code: theirs, html: answerFace(theirs, 26) }, ` sv__rxb--big${owner === me.login ? " sv__rxb--mine" : ""}`, () => owner === me.login && !mine && react(n, theirs));
      b.title = `${ANSWERS[theirs].label}: ${owner === me.login ? "you" : owner}`;
      b.setAttribute("aria-label", b.title);
      box.append(b);
    }
    const others = { ...n, reacts: Object.fromEntries(Object.entries(n.reacts || {}).filter(([who]) => who !== owner)) };
    for (const r of reactsOf(others)) {
      const b = face(r, r.mine ? " sv__rxb--mine" : "", () => !mine && react(n, r.code));
      if (r.count > 1) b.append(el("span", "sv__rxn", String(r.count)));
      b.title = `${r.label}: ${r.who}`;
      b.setAttribute("aria-label", b.title);
      box.append(b);
    }
    if (mine) return box;
    // Mods: their five emotes right there, one click, no "React" (Alex, 2026-12-27).
    if (owner !== me.login && relayCan.has("modReacts")) {
      if (!n.reacts?.[me.login]) for (const code of MOD_REACTS) {
        const b = face({ code, html: answerFace(code, 20) }, " sv__rxb--pick", () => react(n, code));
        b.title = ANSWERS[code].label;
        b.setAttribute("aria-label", b.title);
        box.append(b);
      }
      return box;
    }
    if (feedPick === n.id) {
      for (const code of STREAMER_ANSWERS.filter((c) => n.reacts?.[me.login] !== c)) {
        const b = face({ code, html: answerFace(code, 14) }, " sv__rxb--pick", () => react(n, code));
        b.title = ANSWERS[code].label;
        b.setAttribute("aria-label", b.title);
        box.append(b);
      }
      return box;
    }
    if (n.reacts?.[me.login]) return box; // one each: a click on yours takes it back
    const add = el("button", "sv__rxadd", "React");
    add.type = "button";
    add.title = `React to what ${n.from} said. Everyone sees it`;
    add.addEventListener("click", () => {
      feedPick = n.id;
      drawStreamerView();
    });
    box.append(add);
    return box;
  }
  // Ages ("2 min ago") move on even when nothing new arrives.
  if (EMBED) setInterval(() => !svEl?.hidden && drawStreamerView(), 30000);

  // ===== Settings ==========================================================================
  // The gear at the top right of the streamer's OBS docks. Each is kept in this page's
  // localStorage, so OBS keeps it between restarts:
  //   "sound"          sound when something arrives (also under Connections)
  //   "volume"         "quiet" | "normal" | "loud"
  //   "reminderBeeps"  the softer note each time something waiting moves up a color
  //   "edgeGlow"       the thin line round the edge
  //   "showQuick"      the quick-questions row (chat dock)
  //   "chatSize"       "small" | "normal" | "large": custom chat's text (chat dock)
  //   "shareView"      send Streamer View to your connections
  //   "modIcons"       ban / time out / delete icons before names in custom chat
  //   "linkPreviews"   a picture and title under clips and links posted in custom chat
  const settingsBtn = document.getElementById("settingsBtn");
  const settingsEl = document.getElementById("settings");
  // The chat dock's bar clips what hangs below it (it's kept to its own rounded glass), so
  // there its two menus live on the page itself, pinned just under the bar.
  if (LIVECHAT) {
    document.body.append(settingsEl, dndMenu);
    settingsEl.classList.add("float-menu");
    dndMenu.classList.add("float-menu");
  }

  // What the switches change on screen, applied on load and on every change.
  function applySettings() {
    document.body.classList.toggle("no-edge", !get("edgeGlow", true));
    document.body.classList.toggle("hide-quick", !get("showQuick", true));
    document.body.classList.toggle("no-modicons", !get("modIcons", true));
    document.body.classList.toggle("no-chatnotes", !get("chatNotes", true));
    document.body.classList.toggle("no-previews", !get("linkPreviews", true));
    document.body.classList.toggle("no-badges", !get("chatBadges", true));
    document.body.classList.toggle("no-events", !get("chatEvents", true));
    document.body.classList.remove("chat-small", "chat-large");
    const size = get("chatSize", "normal");
    if (size !== "normal") document.body.classList.add(`chat-${size}`);
  }

  // A switch row and a choice row, for both Settings lists. `redraw` redraws the list.
  function setSwitch(key, label, fallback, after, redraw) {
    const row = el("label", "set__row");
    const box = el("input", "set__switch");
    box.type = "checkbox";
    box.checked = get(key, fallback);
    box.addEventListener("change", () => {
      put(key, box.checked);
      applySettings();
      after?.(box.checked);
      redraw();
    });
    row.append(el("span", "set__label", label), box);
    return row;
  }
  function setChoice(label, options, now, pick, redraw) {
    const row = el("div", "set__row");
    const group = el("div", "set__seg");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    for (const [value, text] of options) {
      const b = el("button", `set__opt${value === now ? " set__opt--on" : ""}`, text);
      b.type = "button";
      b.setAttribute("aria-pressed", String(value === now));
      b.addEventListener("click", () => {
        pick(value);
        applySettings();
        redraw();
      });
      group.append(b);
    }
    row.append(el("span", "set__label", label), group);
    return row;
  }

  // The mod's side panel: Settings, at the bottom of Connections.
  //   "sound", "volume"  as in OBS        "edgeGlow"  the glow round the edge
  //   "svShow"   Streamer View in Mod     "toolsTab"  the Mod tools button
  function modSettings() {
    const card = el("section", "cx__card set cx__settings");
    card.id = "cxSettings";
    const redraw = () => render();
    card.append(el("div", "cx__label", "Settings"));
    card.append(el("div", "set__head", "This panel"));
    card.append(setSwitch("sound", "Sound when something arrives", PINGS_HERE, (on) => on && ping(1), redraw));
    if (soundOn()) {
      card.append(setChoice("Volume", [["quiet", "Quiet"], ["normal", "Normal"], ["loud", "Loud"]], get("volume", "normal"), (v) => {
        put("volume", v);
        ping(1);
      }, redraw));
    }
    card.append(setSwitch("edgeGlow", "Glow round the edge", true, null, redraw));
    card.append(setSwitch("svShow", "Group feed in the Mod tab", true, null, redraw));
    card.append(setSwitch("toolsTab", "Mod tools button", true, null, redraw));
    card.append(el("div", "set__head", "StreamSpace on Twitch"));
    extSettingsPanel(card);
    return card;
  }

  function drawSettings() {
    const sw = (key, label, fallback, after) => {
      const row = el("label", "set__row");
      const box = el("input", "set__switch");
      box.type = "checkbox";
      box.checked = get(key, fallback);
      box.addEventListener("change", () => {
        put(key, box.checked);
        applySettings();
        after?.(box.checked);
        drawSettings();
      });
      row.append(el("span", "set__label", label), box);
      return row;
    };
    const choice = (label, options, now, pick) => {
      const row = el("div", "set__row");
      const group = el("div", "set__seg");
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", label);
      for (const [value, text] of options) {
        const b = el("button", `set__opt${value === now ? " set__opt--on" : ""}`, text);
        b.type = "button";
        b.setAttribute("aria-pressed", String(value === now));
        b.addEventListener("click", () => {
          pick(value);
          applySettings();
          drawSettings();
        });
        group.append(b);
      }
      row.append(el("span", "set__label", label), group);
      return row;
    };
    const head = (text) => el("div", "set__head", text);

    const parts = [head("Sound")];
    parts.push(sw("sound", "Notification sounds", PINGS_HERE, (on) => on && ping(1)));
    if (soundOn()) {
      parts.push(choice("Volume", [["quiet", "Quiet"], ["normal", "Normal"], ["loud", "Loud"]], get("volume", "normal"), (v) => {
        put("volume", v);
        ping(1); // hear what it sounds like
      }));
      parts.push(sw("reminderBeeps", "Softer reminder while it waits", true, (on) => on && ping(2)));
    }
    parts.push(el("p", "set__note", "If OBS captures your desktop audio, viewers may hear it too."));

    parts.push(head("Screen"));
    parts.push(sw("edgeGlow", LIVECHAT ? "Red edge for a panic" : "Glow round the edge", true)); // the chat dock only lights up red
    if (LIVECHAT) {
      parts.push(sw("showQuick", "Quick questions row", true, () => render()));
      if (get("ownChat", true) && window.OwnChat) {
        const twitch = get("ownChatPicked", "") === "twitch";
        parts.push(choice("Chat", [["own", "Custom"], ["twitch", "Twitch's"]], twitch ? "twitch" : "own", (v) => {
          if (v === "twitch" && !twitch) chooseTwitchChat();
          else if (v === "own" && twitch) backToOwnChat();
        }));
        parts.push(choice("Chat text", [["small", "Small"], ["normal", "Normal"], ["large", "Large"]], get("chatSize", "normal"), (v) => put("chatSize", v)));
        parts.push(sw("modIcons", "Mod icons next to names (ban, time out, delete)", true));
        parts.push(sw("chatBadges", "Twitch badges next to names", true));
        parts.push(sw("firstChatters", "Mark first-time chatters", true));
        parts.push(sw("raiders", "Mark people who came in with a raid", true));
        parts.push(sw("chatEvents", "Subs, gifts, cheers and streaks in chat", true));
        parts.push(sw("chatNotes", "Mods' notes on chat lines", true));
        parts.push(sw("linkPreviews", "Previews for clips and links", true));
      }
    }

    parts.push(head("Mods"));
    parts.push(sw("shareView", "Let mods see your Do Not Disturb and how long questions have waited", true, () => {
      lastView = ""; // send the change straight away
      shareView();
    }));
    parts.push(el("p", "set__note", "It also shows them who your lead mods are. Your other connections can see your Do Not Disturb too."));
    // Mods seeing the earnings estimate: always on while it's being tested, so the switch is
    // only here to show it's coming (Alex, 2026-12-26). Nothing is saved, and nothing reads it.
    if (LIVECHAT) {
      const row = el("label", "set__row set__row--locked");
      const box = el("input", "set__switch");
      box.type = "checkbox";
      box.checked = true;
      box.disabled = true;
      box.setAttribute("aria-describedby", "setEarnNote");
      row.append(el("span", "set__label", "Let mods see your estimated earnings"), box);
      const why = el("p", "set__note", "We're still testing this, so it stays on for now. The choice to turn it off hasn't been added yet.");
      why.id = "setEarnNote";
      parts.push(row, why);
    }
    const fb = el("button", "set__feedback", "Send feedback");
    fb.type = "button";
    fb.addEventListener("click", (e) => {
      e.stopPropagation();
      openSettings(false);
      openFeedback();
    });
    if (me) parts.push(fb);
    const forget = el("button", "panel__signout set__forget", "Delete my data");
    forget.type = "button";
    forget.addEventListener("click", (e) => {
      e.stopPropagation();
      openSettings(false);
      openForget();
    });
    if (me) parts.push(forget);
    const brand = el("div", "set__brand");
    const mark = el("img", "set__brandmark");
    mark.src = "icons/ts-mark.svg";
    mark.alt = "";
    brand.append(mark, el("span", null, "StreamSpace"), el("span", "set__brandbuild", `Build ${window.DOCK_VERSION || "?"}`));
    parts.push(brand);
    settingsEl.replaceChildren(...parts);
  }

  function openSettings(open) {
    settingsEl.hidden = !open;
    if (open && LIVECHAT) {
      const below = Math.round(document.querySelector(".bar").getBoundingClientRect().bottom + 4);
      settingsEl.style.top = `${below}px`;
      settingsEl.style.maxHeight = `${Math.max(160, innerHeight - below - 8)}px`;
    }
    settingsBtn.classList.toggle("pill--on", open);
    settingsBtn.setAttribute("aria-expanded", String(open));
    if (open) drawSettings();
  }
  settingsBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openSettings(settingsEl.hidden);
  });
  // Clicking elsewhere, or Escape, closes it. (Clicks inside stop here: a switch redraws
  // the menu, so by the time the click reaches the page its target is gone.)
  settingsEl.addEventListener("click", (e) => e.stopPropagation());
  document.addEventListener("click", () => !settingsEl.hidden && openSettings(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !settingsEl.hidden) openSettings(false);
  });
  applySettings();

  // ===== Doing things ======================================================================

  const clean = (s) => s.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, MAX_LEN);

  function answer(id, code, reply) {
    if (pending[id]) return;
    if (relay({ t: "answer", id, code, text: reply || "" })) {
      pending[id] = true;
      rememberTo(questions[id]?.from); // answering someone counts as talking to them
      delete drafts[id];
      render();
    }
  }

  function ack(id) {
    if (pending[id]) return;
    if (relay({ t: "seen", id })) {
      pending[id] = true;
      render();
    }
  }

  function dismiss(id) {
    if (relay({ t: "dismiss", id })) {
      pending[id] = true;
      delete drafts[id];
      render();
    }
  }

  function ask(to, question) {
    askDraft.note = "";
    // A streamer's window sends statements plainly too, unless they picked buttons.
    const plain = STREAMER && !isQuestion(question);
    if (relay({ t: "ask", to, text: question, ...(plain ? { note: true } : { options: askDraft.options }) })) rememberTo(to);
  }

  // ===== Pop-outs (OBS) ====================================================================

  // The cards in a window of their own, in front, sized to fit. Null if OBS
  // (or the browser) won't open one. Not from the side panel, which has room.
  let popWin = null;
  // Never for the streamer: everything opens just under the bar instead (see "Inline").
  function popOut(show = "cards", to = "") {
    if (POPOUT) return window;
    if (EMBED || DECK || STREAMER) return null;
    const q = new URLSearchParams({ popout: "", view: show, to });
    if (STREAMER) q.set("streamer", "");
    if (DEMO) q.set("demo", "");
    if (DEV) q.set("dev", DEV);
    popWin = window.open(`${location.pathname}?${q}`, "streamer-buddy-popout", "popup,width=360,height=520");
    popWin?.focus();
    return popWin;
  }

  // Kept to one row: no room below the bar, so Ask and Connections pop out.
  const short = () => !POPOUT && !EMBED && !DECK && (LIVECHAT || innerHeight < 120);

  // Inline (the streamer's chat dock): what would have been a pop-out opens just under the
  // bar, over the top of the chat, with a Close at the top. The bar's own buttons close it
  // too, by pressing them again.
  let showAll = false; // the chat dock's full list of what's waiting, opened from "+2" or a picture
  const INLINE_TITLES = { cards: "Waiting for you", ask: "Ask", people: "Connections", chat: "Chat", stats: "Stats", group: "Group", team: "Mod team" };
  function inlineHead() {
    const head = el("div", "inline__head");
    head.append(el("span", "inline__title", view === "person" ? askDraft.to : INLINE_TITLES[view] || ""));
    const close = el("button", "inline__close", "Close");
    close.type = "button";
    close.addEventListener("click", () => {
      showAll = false;
      view = HOME_VIEW;
      render();
    });
    head.append(close);
    return head;
  }

  // Ask / Connections / someone's page: here, or popped out if the dock is just the bar.
  function show(next, to = "") {
    if (next === "chat" && to) chatDraft.owner = to;
    if (next !== "chat") chatFrom = next === "messages" ? "messages" : "";
    if (next === "stats" && to) statsDraft.who = to;
    if (next === "group") {
      if (to && to !== groupDraft.tag) groupAdding = false;
      groupDraft.owner ||= me?.login || "";
      groupDraft.tag = to || groupDraft.tag;
      groupDeleting = "";
    }
    if (next === "profile") {
      profileOf = to || profileOf;
      askProfile(profileOf);
    }
    if (next === "ask" || next === "person") {
      askDraft.to = to || askDraft.to;
      askDraft.note = "";
    }
    if (next !== "cards" && short() && popOut(next, to)) return;
    showAll = false;
    const was = view;
    view = view === next && next !== "person" && next !== "group" && next !== "profile" ? home() : next;
    render();
    if (view !== was || next === "chat") main.scrollTop = 0; // a new page starts at its top
  }

  // ===== Drawing ===========================================================================

  function render() {
    if (!me) return;
    // The quick panel: the panel that fits you here, picked again when the channel changes.
    if (QUICK && quickFor !== `${me.login}|${tabChannel}`) {
      quickFor = `${me.login}|${tabChannel}`;
      view = home();
    }
    derive();
    pingCheck();
    // Keep typing where it was if things are redrawn under you.
    const typingIn = document.activeElement?.dataset?.key;
    const typedAt = typingIn && document.activeElement.tagName === "TEXTAREA" ? [document.activeElement.value, document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
    const qkTop = main.querySelector(".qk__scroll")?.scrollTop || 0; // the quick panel stays where it was scrolled to
    main.replaceChildren(view === "people" ? peoplePanel() : view === "profile" ? profilePanel(profileOf) : view === "ask" ? askPanel() : view === "person" ? personPanel(askDraft.to) : view === "chat" ? chatPanel() : view === "stats" ? statsPanel() : view === "deck" ? deckPanel() : view === "mod" ? modPanel() : view === "messages" ? messagesPanel() : view === "group" ? groupPanel() : view === "team" ? teamPanel() : view === "extsettings" ? extSettingsPanel() : view === "tools" ? toolsPanel() : cardList());
    main.classList.toggle("main--msgs", view === "messages" || view === "team" || ((view === "chat" || view === "group") && EMBED)); // the dark Messages sheet
    main.classList.toggle("main--tools", view === "tools");
    if (qkTop && main.querySelector(".qk__scroll")) main.querySelector(".qk__scroll").scrollTop = qkTop;
    document.body.classList.toggle("quick-mod", QUICK && view === "mod" && !!modOwner()); // the quick panel's Mod: one screen, feed over the message box // Mod tools: the same dark sheet, a little lighter
    if (LIVECHAT && (view !== "cards" || showAll) && main.firstElementChild?.childElementCount !== 0) main.prepend(inlineHead());
    drawDots();
    drawPeek();
    drawStreamerView();
    fitChat();
    placeModChat();
    placeTeam();
    shareView();
    settingsBtn.hidden = !PINGS_HERE || !me;
    drawDnd();
    if (typingIn) {
      const again = document.querySelector(`[data-key="${typingIn}"]`);
      // Without scrolling (Alex, 2026-12-20): in a page (the website's demo) a plain focus()
      // scrolled the whole page, so the box slid out from under the mouse mid-message.
      again?.focus({ preventScroll: true });
      // The same words: the typing mark stays where it was in them. Else at the end.
      if (typedAt && again?.value === typedAt[0]) again.setSelectionRange(typedAt[1], typedAt[2]);
      else again?.setSelectionRange?.(again.value.length, again.value.length);
    }
    askBtn.classList.toggle("pill--on", DECK ? view === "deck" : view === "ask" || (view === "cards" && !short() && get("askOpen", true)));
    peopleBtn.classList.toggle("pill--badge", requests.length + asking.length > 0);
    const unreadChat = rooms.reduce((sum, r) => sum + unread(r.owner), 0);
    tellDms();
    peopleBtn.title = [requests.length ? `${requests.length} waiting for you to add them back` : "", asking.length ? `${asking.length} asking to join` : "", unreadChat ? `${unreadChat} unread in chat` : ""].filter(Boolean).join(", ");
    peopleBtn.title = peopleBtn.title ? `Connections and chat (${peopleBtn.title})` : "Connections and chat";
    peopleBtn.classList.toggle("pill--on", view === "people" || view === "profile" || view === "chat" || ((view === "group" || view === "team") && !EMBED));
    askBtn.textContent = DECK ? "Deck" : view === "ask" ? "Cancel" : "Ask";
    modBtn.hidden = !EMBED || !me;
    const modLive = modRinged();
    const lead = isLeadFor(modOwner());
    // The StreamSpace mark, white on green whatever your status (your status has its own
    // button at the bar's right end).
    if (!modBtn.querySelector(".mark-ico")) modBtn.innerHTML = SS_MARK;
    modBtn.classList.toggle("mod-btn--live", modLive);
    modBtn.classList.toggle("mod-btn--off", !modLive);
    // The bar's right side: the button for the view you're in is the bigger one.
    modBtn.classList.toggle("bar-btn--here", view === (QUICK ? home() : "mod"));
    peopleBtn.classList.toggle("bar-btn--here", view === "people" || view === "profile" || view === "chat" || ((view === "group" || view === "team") && !EMBED));
    modBtn.dataset.status = myStatus; // its ring takes your status's color (dock.css)
    modBtn.title = modBtn.ariaLabel = `${lead ? "Lead mod" : "Mod"}${modOwner() ? ` · ${modOwner()}` : ""}${modLive ? " · you're an Available mod (ready to mod)" : " · click to become an Available mod"}`;
    drawQuickAsk();
    drawPresence();
    // The ad strip follows the channel Mod is about (mods ask its dock once for its state).
    if (EMBED && me && modOwner() && toolsOf[modOwner()] === undefined) askTools(modOwner());
    drawAd();
    statsBtn.hidden = true; // dropped from the bar (Mod and Connections stay); Stats still runs underneath
    statsBtn.classList.toggle("pill--on", view === "stats");
    // Chat lives in Connections now (a Chat button by each person, rooms at the top), so
    // its own button stays hidden; what's unread shows as a count on Connections.
    chatBtn.hidden = true;
    // The side panel's Messages tab carries the unread count; elsewhere it's on Connections.
    msgBtn.hidden = !EMBED || !me || QUICK;
    toolsBtn.hidden = !EMBED || !me || QUICK || !(modLists?.modFor || []).length || !get("toolsTab", true); // only for people who mod somewhere (and haven't switched it off)
    toolsBtn.classList.toggle("pill--on", view === "tools");
    toolsBtn.classList.toggle("bar-btn--here", view === "tools");
    msgBtn.classList.toggle("pill--on", view === "messages" || (view === "chat" && chatFrom === "messages") || ((view === "group" || view === "team") && EMBED));
    extGear?.classList.toggle("ext-gear--on", view === "people");
    msgCount.textContent = !msgBtn.hidden && unreadChat ? String(unreadChat) : "";
    chatCount.textContent = msgBtn.hidden && unreadChat ? String(unreadChat) : "";
    if (POPOUT) closeWhenDone();
  }

  // The popped-out window goes away a moment after the last thing is dealt with.
  let closing = 0;
  function closeWhenDone() {
    const waiting = Object.values(inbox).some((q) => !q.done) || Object.values(sent).some((q) => q.answer && !q.answer.seen);
    clearTimeout(closing);
    if (ready && !waiting && view === "cards") closing = setTimeout(() => window.close(), 1500);
  }

  // A one-row dock asks right in the bar: who (Everyone, or one person) and a
  // text field; Enter sends with the standard answers. The full Ask window
  // (pick answers, quick questions) is the button beside it.
  // On the streamer's chat dock the bar stays folded away until the streamer taps one of
  // their mods at the top: it drops down, set to that mod. Tapping the same mod again (or
  // Esc in the box) folds it back up.
  let stripFor = "";
  function toggleStrip(login) {
    stripFor = stripFor === login ? "" : login;
    if (stripFor && [...quickTo.options].some((o) => o.value === login)) quickTo.value = login;
    render();
    if (stripFor) quickText.focus();
  }
  function drawQuickAsk() {
    const able = connections.filter((c) => c.mutual).map((c) => c.login);
    const inBar = short() && able.length > 0;
    if (stripFor && stripFor !== ONLINE_MODS && !able.includes(stripFor)) stripFor = "";
    quickAsk.hidden = quickEl.hidden = !inBar || (LIVECHAT && !stripFor);
    document.body.classList.toggle("strip-open", LIVECHAT && !!stripFor);
    askFull.hidden = !inBar || LIVECHAT;
    askBtn.hidden = inBar || !me || EMBED; // the side panel has Mod (the sword) instead
    if (!inBar) return;
    const choices = barTargets();
    const want = choices.includes(quickTo.value) ? quickTo.value : defaultTo();
    const labels = choices.map(targetLabel);
    if ([...quickTo.options].map((o) => o.text).join() !== labels.join()) {
      quickTo.replaceChildren(...choices.map((l, k) => new Option(labels[k], l)));
    }
    quickTo.value = want;
    drawQaPick();
    drawQuick();
  }

  // The bar's "send to" picker: each person (picture, online dot), then Mods (your mods
  // on Twitch, the "Your mods" group), then any lists you've made. No Everyone here.
  // It's a drop-down of our own (a plain <select> can't show pictures); the <select>
  // stays underneath, hidden, holding the choice.
  // Mods comes as two: Online mods (only those online right now; nothing waits for the
  // rest: the relay's "online") and All mods (everyone; offline mods see it when back).
  const MODS_TAG = `#${AUTO_GROUPS.mods}`;
  const ONLINE_MODS = "~online-mods";
  // What to send for a choice: Online mods is the mods group, online only.
  const sendTo = (t) => (t === ONLINE_MODS ? { to: MODS_TAG, online: true } : { to: t });
  function barTargets() {
    const able = connections.filter((c) => c.mutual).map((c) => c.login);
    const lists = Object.keys(tags).filter((t) => t !== AUTO_GROUPS.modFor && tags[t].some((l) => able.includes(l)));
    const mods = lists.includes(AUTO_GROUPS.mods) ? [ONLINE_MODS, MODS_TAG] : [];
    const custom = lists.filter((t) => t !== AUTO_GROUPS.mods).sort().map((t) => `#${t}`);
    return [...able, ...mods, ...custom];
  }
  const inList = (tag) => tags[(tag === ONLINE_MODS ? MODS_TAG : tag).slice(1)].filter((l) => conn(l)?.mutual);
  const isGroup = (t) => t.startsWith("#") || t === ONLINE_MODS;
  const modsOnline = () => inList(MODS_TAG).filter((l) => conn(l).online).length;
  const barLabel = (t) => (t === ONLINE_MODS ? "Online mods" : t === MODS_TAG ? "All mods" : t.startsWith("#") ? t.slice(1) : t);
  const MOD_BADGE = '<svg viewBox="-0.5 -0.5 21 21" width="12" height="12" aria-hidden="true"><path fill="#eef6ff" fill-rule="evenodd" d="M19.4 0.6 L13.8 1.6 L5.4 12.8 L7.2 14.6 L18.4 6.2 Z M15.4 4.6 L6.75 12.85 L7.15 13.25 Z"/><g stroke="#eef6ff" stroke-linecap="round" fill="none"><path d="M3.5 12.3 L7.7 16.5" stroke-width="1.8"/><path d="M5.6 14.4 L2.4 17.6" stroke-width="1.5"/></g><circle cx="1.5" cy="18.5" r="1.3" fill="#eef6ff"/></svg>';
  // A VIP's badge, the mod sword's twin: a white gem (flat top, pointed bottom, facets), on
  // VIP pink (#e005b9) wherever it's shown. Ready for VIP mode; nothing uses it yet.
  const VIP_BADGE = '<svg viewBox="-0.5 -0.5 21 21" width="12" height="12" aria-hidden="true"><path fill="#eef6ff" fill-rule="evenodd" d="M5.5 2.5 H14.5 L19.5 8 L10 19 L0.5 8 Z M7.2 8.8 L10 15.4 L12.8 8.8 Z"/><path d="M0.9 8 H19.1" stroke="#e005b9" stroke-width="1.1" fill="none"/></svg>';
  // The little picture: a person's photo, the mod sword for Mods, a tag for a list.
  function barMark(t) {
    if (!isGroup(t)) {
      // A person: their picture, wearing their badge (sword, hammer, or the camera while
      // they're streaming) when they mod for you, as everywhere else.
      let pic;
      if (pics[t]) {
        pic = el("img", "qa__pic");
        pic.src = pics[t];
        pic.alt = "";
      } else pic = el("span", "qa__pic qa__pic--blank", t.slice(0, 1).toUpperCase());
      const rank = rankBadge(t, true);
      if (!rank) return pic;
      const wrap = el("span", "qa__picwrap");
      wrap.append(pic, rank);
      return wrap;
    }
    const mods = t === MODS_TAG || t === ONLINE_MODS;
    const mark = el("span", `qa__pic ${mods ? "qa__pic--mods" : "qa__pic--list"}${t === ONLINE_MODS ? " qa__pic--live" : ""}`);
    mark.innerHTML = mods ? MOD_BADGE : TAG_ICON;
    return mark;
  }
  const qaPick = el("button", "qa__pick");
  qaPick.type = "button";
  qaPick.title = "Who to send to";
  qaPick.setAttribute("aria-haspopup", "listbox");
  quickTo.before(qaPick);
  quickAsk.classList.add("qa--picker");
  // On the page itself (the chat dock's bar clips what hangs below it), under the button.
  const qaMenu = el("div", "qa__menu float-menu");
  qaMenu.setAttribute("role", "listbox");
  qaMenu.hidden = true;
  document.body.append(qaMenu);
  function drawQaPick() {
    const t = quickTo.value;
    qaPick.replaceChildren(barMark(t), el("span", "qa__who", barLabel(t)), el("span", "ask__caret"));
    if (!isGroup(t) && conn(t)?.online) qaPick.querySelector(".qa__pic")?.classList.add("qa__pic--on");
    if (!qaMenu.hidden) drawQaMenu();
  }
  function drawQaMenu() {
    const items = barTargets().map((t) => {
      const item = el("button", `qa__item${t === quickTo.value ? " qa__item--on" : ""}`);
      item.type = "button";
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(t === quickTo.value));
      const words = el("span", "qa__words");
      words.append(el("span", "qa__name", barLabel(t)));
      if (t === ONLINE_MODS) {
        const on = modsOnline();
        words.append(el("span", "qa__sub", on ? `${on} online now · only they get it` : "No mods online right now"));
        item.disabled = !on;
      } else if (t === MODS_TAG) {
        const n = inList(t).length;
        words.append(el("span", "qa__sub", `${n} ${n === 1 ? "mod" : "mods"} on Twitch · offline ones see it later`));
      } else if (t.startsWith("#")) {
        const people = inList(t);
        const on = people.filter((l) => conn(l).online).length;
        words.append(el("span", "qa__sub", `${people.length} ${people.length === 1 ? "person" : "people"} · ${on} online`));
      }
      item.append(barMark(t), words);
      if (!isGroup(t) && conn(t)?.online) item.append(el("span", `ask__online${conn(t).idle ? " ask__online--idle" : ""}`));
      item.addEventListener("click", (e) => {
        e.stopPropagation();
        quickTo.value = t;
        rememberTo(t);
        if (LIVECHAT && stripFor && !isGroup(t)) stripFor = t; // the picked mod up top follows
        openQaMenu(false);
        drawQaPick();
        drawQuick();
        quickText.focus();
      });
      return item;
    });
    const custom = barTargets().filter((t) => t.startsWith("#") && t !== MODS_TAG);
    const modsAt = items.findIndex((i, k) => barTargets()[k] === ONLINE_MODS);
    if (modsAt > 0) items.splice(modsAt, 0, el("div", "qa__sep"));
    if (!custom.length) items.push(el("div", "qa__hint", "Make your own lists under Connections."));
    qaMenu.replaceChildren(...items);
  }
  function openQaMenu(open) {
    qaMenu.hidden = !open;
    qaPick.setAttribute("aria-expanded", String(open));
    qaPick.classList.toggle("qa__pick--open", open);
    if (!open) return;
    drawQaMenu();
    const at = qaPick.getBoundingClientRect();
    qaMenu.style.top = `${Math.round(at.bottom + 6)}px`;
    qaMenu.style.left = `${Math.round(Math.max(6, at.left))}px`;
  }
  qaPick.addEventListener("click", (e) => {
    e.stopPropagation();
    openQaMenu(qaMenu.hidden);
  });
  qaMenu.addEventListener("click", (e) => e.stopPropagation());
  document.addEventListener("click", () => !qaMenu.hidden && openQaMenu(false));
  document.addEventListener("keydown", (e) => e.key === "Escape" && !qaMenu.hidden && openQaMenu(false));

  // Quick questions beside the bar's Ask field: one tap asks whoever the
  // field's picker is set to. × (on hover) forgets one; + adds one.
  // The questions stay on one line that scrolls sideways (the mouse wheel scrolls it too),
  // so adding one never makes the bar taller.
  quickEl.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || quickEl.scrollWidth <= quickEl.clientWidth) return;
    e.preventDefault();
    quickEl.scrollLeft += e.deltaY;
  }, { passive: false });
  let addingQuick = false;
  // Adding one: the box takes the row's place (the questions come back after), and the row
  // keeps the height it had, so the bar and the chat under it don't jump.
  let quickHeld = 0;
  function startAddingQuick() {
    quickHeld = quickEl.offsetHeight;
    addingQuick = true;
    render();
  }
  function drawQuick() {
    quickEl.classList.toggle("quick--adding", addingQuick);
    quickEl.style.minHeight = addingQuick && quickHeld ? `${quickHeld}px` : "";
    const parts = addingQuick ? [] : presets().map((text) => {
      const sentNow = quickSent === text;
      const b = el("button", `pill pill--quick${sentNow ? " pill--sent" : ""}`);
      b.type = "button";
      b.title = `Send to ${barLabel(quickTo.value || defaultTo())}: ${text}`;
      b.append(el("span", null, sentNow ? "Sent ✓" : text));
      const x = el("span", "pill__x", "×");
      x.title = "Forget this quick question";
      x.addEventListener("click", (e) => {
        e.stopPropagation();
        put("presets", presets().filter((p) => p !== text));
        render();
      });
      if (!sentNow) b.append(x);
      b.addEventListener("click", () => sendQuick(text));
      return b;
    });
    if (addingQuick) {
      const form = el("form", "quick__add");
      const box = textBox("New quick question");
      box.dataset.key = "quick-add";
      box.maxLength = MAX_LEN;
      box.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          addingQuick = false;
          render();
        }
      });
      box.addEventListener("blur", () => setTimeout(() => {
        if (addingQuick && !box.value.trim()) {
          addingQuick = false;
          render();
        }
      }, 150));
      const save = el("button", "quick__save", "Save");
      save.type = "submit";
      const cancel = el("button", "quick__cancel", "Cancel");
      cancel.type = "button";
      cancel.addEventListener("mousedown", (e) => e.preventDefault()); // keep the box's focus
      cancel.addEventListener("click", () => {
        addingQuick = false;
        render();
      });
      form.append(box, save, cancel);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = clean(box.value);
        if (text && !presets().includes(text)) put("presets", [...presets(), text].slice(-MAX_PRESETS));
        addingQuick = false;
        render();
        quickEl.scrollLeft = quickEl.scrollWidth;
      });
      parts.push(form);
      setTimeout(() => box.focus());
    } else if (presets().length < MAX_PRESETS) {
      const add = el("button", "pill pill--icon pill--add", "+");
      add.type = "button";
      add.title = "Add a quick question";
      add.addEventListener("click", startAddingQuick);
      parts.push(add);
    }
    quickEl.replaceChildren(...parts);
  }

  // Side panel only: how your connections see you. The button opens a little menu of the
  // three to pick from.
  const STATUS = {
    modding: { label: "Available mod", says: "Online and ready to mod (the default)." },
    online: { label: "Online", says: "Online, but not modding right now." },
    idle: { label: "Idle", says: "Shown as away for a bit." },
    offline: { label: "Invisible", says: "Others see you as offline. Things still reach you here." },
  };
  const presenceMenu = el("div", "presence__menu");
  presenceMenu.setAttribute("role", "menu");
  presenceMenu.hidden = true;
  presenceBtn.after(presenceMenu);
  function drawPresence() {
    presenceBtn.hidden = !EMBED;
    if (!EMBED) return;
    const now = STATUS[myStatus] || STATUS.modding;
    presenceBtn.className = `presence presence--bar presence--${myStatus}${presenceMenu.hidden ? "" : " presence--open"}`;
    // Just the dot (saves room in the bar); the words are in its tooltip and menu.
    presenceBtn.textContent = "";
    presenceBtn.ariaLabel = now.label;
    presenceBtn.title = `${now.label}${myStatus !== "offline" && mySince ? ` since ${clock(mySince)}` : ""}. ${now.says} Click to change.`;
    presenceBtn.setAttribute("aria-haspopup", "menu");
    presenceBtn.setAttribute("aria-expanded", String(!presenceMenu.hidden));
  }
  function openPresence(open) {
    presenceMenu.hidden = !open;
    if (open) {
      presenceMenu.style.left = `${Math.max(4, Math.min(presenceBtn.offsetLeft, innerWidth - 228))}px`; // under the button
      // Right under the button too, not under the whole bar (in the side panel the bar has
      // two rows, and your status is on the top one).
      presenceMenu.style.top = `${presenceBtn.offsetTop + presenceBtn.offsetHeight + 4}px`;
      presenceMenu.replaceChildren(...Object.entries(STATUS).map(([status, { label, says }]) => {
        const item = el("button", `presence__item${status === myStatus ? " presence__item--on" : ""}`);
        item.type = "button";
        item.setAttribute("role", "menuitemradio");
        item.setAttribute("aria-checked", String(status === myStatus));
        item.append(el("span", `presence presence--${status}`, label), el("span", "presence__says", says));
        item.addEventListener("click", (e) => {
          e.stopPropagation();
          if (status !== myStatus && relay({ t: "status", status })) myStatus = status;
          openPresence(false);
        });
        return item;
      }));
    }
    drawPresence();
  }
  // Clicking elsewhere, or Escape, closes it.
  document.addEventListener("click", (e) => !presenceMenu.hidden && !presenceMenu.contains(e.target) && e.target !== presenceBtn && openPresence(false));
  document.addEventListener("keydown", (e) => e.key === "Escape" && !presenceMenu.hidden && openPresence(false));

  // When you last talked with someone: a question or note either way, an answer either
  // way, or a private message either way. 0 if never (that we know of).
  const TALKED_MS = 5 * 60 * 1000;
  function lastTalked(login) {
    let at = 0;
    for (const q of Object.values(inbox)) if (q.from === login) at = Math.max(at, q.at || 0, q.answered?.at || 0, q.seenAt || 0);
    for (const q of Object.values(sent)) if (q.to === login) at = Math.max(at, q.at || 0, q.answer?.at || 0);
    const direct = directWith(login);
    for (const m of (direct && chat[direct.owner]) || []) at = Math.max(at, m.at || 0);
    return at;
  }
  const talkedLately = (login) => Date.now() - lastTalked(login) < TALKED_MS;
  // One of your mods (from Twitch): their dot wears a small sword.
  const isMyMod = (login) => !!modLists?.mods?.includes(login);
  // One of your lead mods: your chat dock remembers them ("leads"); elsewhere it's in the
  // Streamer View your dock shares.
  const isMyLead = (login) => isMyMod(login) && (get("leads", []).includes(login) || !!(me && views[me.login]?.leads?.includes(login)));
  // Your mod's badge, wherever they show (pictures, names, private chat): the hammer for a
  // lead mod, else the sword, on mod green. corner: tucked on a picture's bottom-right;
  // otherwise it sits next to their name. null for anyone who doesn't mod for you.
  // Live streaming right now (asks Twitch when it's been a while). Someone streaming
  // can't mod for you, so they lose the sword or hammer and the green ring and wear the
  // purple camera instead.
  function streaming(login) {
    // Testing on this Mac (and the public demo): their chat dock being open stands in for live.
    if (TESTING) return views[login]?.chat === "livechat";
    const known = liveOf[login];
    if (!known || Date.now() - known.at > LIVE_CHECK_MS) checkLive(login);
    return !!known?.live;
  }
  const viewerCount = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}K` : String(n));
  const CAM_BADGE = '<svg viewBox="0 0 20 20" width="12" height="12" aria-hidden="true"><rect x="1.5" y="5" width="12" height="10" rx="2.2" fill="#eef6ff"/><path d="M14.5 8.6 L18.5 6.3 V13.7 L14.5 11.4 Z" fill="#eef6ff"/></svg>';
  function liveBadge(corner = false) {
    const b = el("span", `rank rank--live${corner ? " rank--corner" : ""}`);
    b.innerHTML = CAM_BADGE;
    b.title = "Live streaming now";
    return b;
  }
  function rankBadge(login, corner = false) {
    if (!login || !isMyMod(login)) return null;
    if (streaming(login)) return liveBadge(corner);
    const lead = isMyLead(login);
    const b = el("span", `rank rank--${lead ? "lead" : "mod"}${corner ? " rank--corner" : ""}`);
    b.innerHTML = lead ? HAMMER_ICON : MOD_BADGE;
    b.title = lead ? "Your lead mod" : "Your mod";
    return b;
  }
  const withBadge = (node, login) => {
    const b = rankBadge(login);
    if (b) node.append(b);
    return node;
  };

  // The dots: one per connection; glowing green ring while you've talked in the last
  // 5 minutes (not just because they're online), faded until they've added you back;
  // pulsing in their chat color for a question from them, ringed for their answer to
  // yours, with how many. Your mods wear a sword. The streamer's chat dock shows only
  // its mods who are connections and are in the chat.
  let swordTipAt = 0; // when the pointer came onto the sword (0: it isn't on it)
  function drawDots() {
    const modBar = EMBED && !!me; // the side panel's top bar is always your streamers
    dotsEl.classList.toggle("dots--mod", modBar);
    if (modBar) return drawModDots();
    // Your own chat color, for the glow round lines you bookmarked.
    if (me && colorOf(me.login)) document.body.style.setProperty("--my-color", colorOf(me.login));
    const dots = connections.map(({ login, mutual, online, idle }) => {
      const fromThem = Object.values(inbox).filter((q) => q.from === login && !q.done);
      const asks = fromThem.length;
      const answers = Object.values(sent).filter((q) => q.to === login && q.answer && !q.answer.seen).length;
      const direct = directWith(login);
      const said = direct ? unread(direct.owner) : 0; // private messages only count; they don't pulse
      // The chat dock: only people who are or have been in the chat this stream (or
      // have something waiting). Bright while they're there, faded once they leave.
      const light = LIVECHAT && mutual ? liveLight(login) : null;
      // Never been in the chat this stream: no picture. Been and gone: gray. Gone for 30
      // minutes: no picture again (unless something from them is waiting).
      if (light && !light.away) liveSeenNow(login);
      const longGone = light?.away && Date.now() - liveSeenAt(login) > LIVE_GONE_MINUTES * LIGHT_MINUTE;
      // The chat dock lists all your mods (like a mod's Streamers bar lists theirs): the
      // chat's rings while they're in the chat this stream, otherwise a green glow while
      // they're online, grayed with a badge while they're not.
      if (LIVECHAT && !isMyMod(login)) return null;
      const inChat = !!(light && liveWasHere(login) && !longGone);
      const shown = LIVECHAT && !inChat ? null : light;
      const onAir = isMyMod(login) && streaming(login); // can't mod for you right now
      const lit = mutual && !onAir && (LIVECHAT ? !inChat && online && !idle : talkedLately(login));
      const dot = el("button", `dot${asks ? " dot--ask" : answers ? " dot--answer" : ""}${mutual ? "" : " dot--waiting"}${lit ? " dot--online" : ""}${idle ? " dot--idle" : ""}${shown?.ring && !onAir ? ` dot--${shown.ring}` : ""}${shown?.away ? " dot--away" : shown && (!shown.ring || onAir) ? " dot--here" : ""}`);
      // Order for the chat dock: lead mods first, then whoever's online, then by name.
      dot.dataset.order = `${isMyLead(login) ? 0 : 1}${online && !idle ? 0 : 1}${login}`;
      dot.type = "button";
      // The streamer's dock: a mod set to Idle, or not on Streamer Buddy right now (or set to
      // Offline), is grayed out with a white badge, so it's clear to leave them be.
      const resting = LIVECHAT && mutual && (idle || !online) ? (idle ? "idle" : "offline") : "";
      if (resting) dot.classList.add("dot--resting", `dot--resting-${resting}`);
      if (colorOf(login)) {
        dot.style.setProperty("--c", colorOf(login));
        dot.style.setProperty("--ink", inkOn(colorOf(login)));
      }
      if (HIGHLIGHT[login]) {
        dot.style.setProperty("--ring", HIGHLIGHT[login]);
        dot.classList.add("dot--highlight");
      }
      dot.title = !mutual ? `Waiting for ${login} to add you back`
        : asks ? `${login} ${fromThem.every((q) => q.note) ? "sent you a message" : "asked you something"}`
        : answers ? `${login} answered you`
        : said ? `${login} sent you a message`
        : resting === "idle" ? `${login} is idle: they'd like to be left alone for now${shown ? ` (${shown.says})` : ""}`
        : resting ? `${login} is offline in Streamer Buddy${whenWords(conn(login)) ? ` (${whenWords(conn(login))})` : ""}: anything you send waits for them${shown ? ` (${shown.says})` : ""}`
        : shown ? `${login}: ${shown.says}${idle ? ", set to idle" : ""}`
        : `${login}${idle ? " (idle)" : online ? " (online)" : ""}${whenWords(conn(login)) ? ` · ${whenWords(conn(login))}` : ""}`;
      if (pics[login]) {
        const img = el("img");
        img.src = pics[login];
        img.alt = "";
        dot.append(img);
      } else {
        dot.append(el("span", "dot__letter", login[0].toUpperCase()));
      }
      if (resting) {
        const badge = el("span", "dot__rest");
        // Idle: a moon. Offline: a small power symbol.
        badge.innerHTML = resting === "idle"
          ? svg(`<path d="M15.5 12.2A6 6 0 1 1 7.8 4.5a4.7 4.7 0 0 0 7.7 7.7z" ${LINE} stroke-width="2.4"/>`, 9)
          : svg(`<path d="M10 3.5v6" ${LINE} stroke-width="2.6"/><path d="M6.2 6.2a5.6 5.6 0 1 0 7.6 0" ${LINE} stroke-width="2.6"/>`, 9);
        dot.append(badge);
      }
      const rank = rankBadge(login, true);
      if (rank) dot.append(rank);
      if (asks + answers + said) dot.append(el("span", "dot__count", String(asks + answers + said)));
      if (LIVECHAT && stripFor === login) dot.classList.add("dot--picked");
      dot.addEventListener("click", () => {
        if (LIVECHAT && conn(login)?.mutual) return toggleStrip(login);
        if (asks + answers) {
          view = "cards";
          showAll = true;
          popOut();
          render();
        } else if (said) {
          show("chat", direct.owner);
        } else {
          show("person", login);
        }
      });
      return dot;
    });
    // The chat dock: your mods who aren't on Streamer Buddy yet, too, with the broken chain,
    // by the same rule as everyone here: only while they're in the chat, or have been this
    // stream (gray once they've left, gone after LIVE_GONE_MINUTES away).
    if (LIVECHAT && me) {
      const known = new Set(connections.map((c) => c.login));
      for (const login of (modLists?.mods || []).filter((l) => !known.has(l) && l !== me.login)) {
        const light = liveLight(login);
        if (!light.away) liveSeenNow(login);
        const longGone = light.away && Date.now() - liveSeenAt(login) > LIVE_GONE_MINUTES * LIGHT_MINUTE;
        if (!liveWasHere(login) || longGone) continue;
        const dot = el("button", `dot dot--chan dot--absent${light.away ? " dot--off" : " dot--here"}`);
        dot.type = "button";
        if (pics[login]) {
          const img = el("img");
          img.src = pics[login];
          img.alt = "";
          dot.append(img);
        } else dot.append(el("span", "dot__letter", login[0].toUpperCase()));
        const rank = rankBadge(login, true);
        if (rank) dot.append(rank);
        const x = el("span", "dot__unlinked");
        x.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><g fill="none" stroke="#eef6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.2 5.6 L9.6 4.2 a3.3 3.3 0 0 1 4.7 4.7 L12.9 10.3"/><path d="M11.8 14.4 L10.4 15.8 a3.3 3.3 0 0 1 -4.7 -4.7 L7.1 9.7"/><path d="M3.2 3.2 L5 5 M15 15 L16.8 16.8 M2.6 7.4 H4.4 M15.6 12.6 H17.4"/></g></svg>';
        dot.append(x);
        dot.title = `${login} · your mod · ${light.says} · not on Streamer Buddy yet`;
        dot.dataset.order = `2${login}`;
        dots.push(dot);
      }
    }
    const list = dots.filter(Boolean);
    if (LIVECHAT) list.sort((a, b) => a.dataset.order.localeCompare(b.dataset.order));
    // The streamer's twin of the mod side's camera: a faded green sword at the bar's left
    // edge, so it's clear these are your mods.
    dotsEl.classList.toggle("dots--mods", LIVECHAT && list.length > 0);
    if (LIVECHAT && list.length) {
      // Tapping it drops the send bar down set to Online mods (every active mod); again folds it.
      const label = el("button", `dots__label dots__label--sword${stripFor === ONLINE_MODS ? " dots__label--on" : ""}`);
      label.type = "button";
      label.innerHTML = PX_SWORD;
      label.dataset.tip = "Message Active Mods";
      label.ariaLabel = "Message Active Mods";
      label.addEventListener("click", () => toggleStrip(ONLINE_MODS));
      // The tooltip shows for 3.3 seconds per hover. The bar redraws often, so the clock
      // lives out here, not on the element.
      const TIP_MS = 3300;
      const left = swordTipAt ? TIP_MS - (Date.now() - swordTipAt) : TIP_MS;
      label.style.setProperty("--tip-left", `${Math.max(0, left)}ms`);
      label.addEventListener("mouseenter", () => {
        if (swordTipAt) return; // a redraw under the pointer, not a new hover
        swordTipAt = Date.now();
        label.style.setProperty("--tip-left", `${TIP_MS}ms`);
      });
      label.addEventListener("mouseleave", () => (swordTipAt = 0));
      list.unshift(label);
    }
    dotsEl.replaceChildren(...list);
  }

  // The side panel's top bar, on every page: the channels you mod, the ones you're lead mod
  // for first (hammer), then the rest (sword). Online ones glow lavender; offline ones still
  // show, dimmed; the one Mod is about is ringed in mod green. Clicking one opens Mod on them.
  function modChannels() {
    const modFor = modLists?.modFor || [];
    const sharing = Object.keys(views).filter((l) => l !== me.login && isLeadFor(l));
    const all = [...new Set([...modFor, ...sharing])];
    const up = (l) => (streaming(l) ? 2 : conn(l)?.online ? 1 : 0);
    // Anyone online (live, or on StreamSpace) jumps to the left. Within that, and among the
    // offline ones, your own order (drag them about); new ones go after, lead mod first.
    const mine = get("modChanOrder", []);
    const at = (l) => (mine.includes(l) ? mine.indexOf(l) : 1e6);
    return all.sort((a, b) => (up(b) > 0) - (up(a) > 0) || at(a) - at(b) || isLeadFor(b) - isLeadFor(a) || up(b) - up(a) || a.localeCompare(b));
  }
  // Dragging a channel along the bar: the bar holds still while you drag (it redraws often),
  // and where you drop it is saved as your order.
  let chanDrag = "";
  function chanDraggable(dot, login) {
    dot.draggable = true;
    dot.dataset.login = login;
    dot.addEventListener("dragstart", (e) => {
      chanDrag = login;
      dot.classList.add("dot--dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", login);
    });
    dot.addEventListener("dragover", (e) => {
      if (!chanDrag || chanDrag === login) return;
      e.preventDefault();
      const moving = dotsEl.querySelector(`.dot[data-login="${chanDrag}"]`);
      if (!moving) return;
      const r = dot.getBoundingClientRect();
      dotsEl.insertBefore(moving, e.clientX < r.left + r.width / 2 ? dot : dot.nextSibling);
    });
    dot.addEventListener("drop", (e) => e.preventDefault());
    dot.addEventListener("dragend", () => {
      const order = [...dotsEl.querySelectorAll(".dot[data-login]")].map((d) => d.dataset.login);
      put("modChanOrder", [...order, ...get("modChanOrder", []).filter((l) => !order.includes(l))].slice(0, 100));
      chanDrag = "";
      drawModDots();
    });
  }
  function drawModDots() {
    if (chanDrag) return;
    const owner = visitChannel() || modOwner();
    const dots = modChannels().map((login) => {
      const lead = isLeadFor(login);
      const live = streaming(login);
      const on = !!conn(login)?.online; // on StreamSpace: shown plain, not dimmed
      // Lit (the lavender glow) only while they're actually streaming.
      // Not on Streamer Buddy yet (not a connection either way): their Twitch picture with
      // a small broken-chain badge (not linked with you yet).
      const absent = !conn(login) && !requests.includes(login);
      const dot = el("button", `dot dot--chan${login === owner ? " dot--current" : ""}${live ? " dot--on dot--live" : on ? "" : " dot--off"}${absent ? " dot--absent" : ""}`);
      dot.type = "button";
      if (colorOf(login)) dot.style.setProperty("--c", colorOf(login));
      if (pics[login]) {
        const img = el("img");
        img.src = pics[login];
        img.alt = "";
        dot.append(img);
      } else dot.append(el("span", "dot__letter", login[0].toUpperCase()));
      // Every streamer here wears the purple camera. One who also mods for you wears their
      // sword (hammer for your lead mod) beside it: two badges in the corner. Not while
      // they're live, though: streaming, they can't mod for you.
      const pair = el("span", "rank-pair");
      const cam = liveBadge();
      cam.title = live ? "Live streaming now" : "Streamer";
      pair.append(cam);
      if (isMyMod(login) && !live) {
        const theirLead = isMyLead(login);
        const r = el("span", `rank rank--${theirLead ? "lead" : "mod"}`);
        r.innerHTML = theirLead ? HAMMER_ICON : MOD_BADGE;
        r.title = theirLead ? "Also your lead mod" : "Also your mod";
        pair.prepend(r);
      }
      dot.append(pair);
      if (absent) {
        // A small broken chain: not linked with you yet.
        const x = el("span", "dot__unlinked");
        x.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><g fill="none" stroke="#eef6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.2 5.6 L9.6 4.2 a3.3 3.3 0 0 1 4.7 4.7 L12.9 10.3"/><path d="M11.8 14.4 L10.4 15.8 a3.3 3.3 0 0 1 -4.7 -4.7 L7.1 9.7"/><path d="M3.2 3.2 L5 5 M15 15 L16.8 16.8 M2.6 7.4 H4.4 M15.6 12.6 H17.4"/></g></svg>';
        dot.append(x);
      }
      dot.title = `${login} · you're ${lead ? "lead mod" : "a mod"} here${isMyMod(login) ? ` · ${isMyLead(login) ? "your lead mod" : "your mod"} too` : ""} · ${absent ? "not on Streamer Buddy yet" : live ? "live now" : on ? "online" : "offline"}${login === owner ? " (showing)" : ""}`;
      chanDraggable(dot, login);
      dot.addEventListener("click", () => {
        svPicked = login;
        watching = ""; // picked by hand: stop following the tab until it changes channel
        if (view !== "mod") show("mod");
        else render();
      });
      return dot;
    });
    // A small label, so it's clear these are your streamers and not your connections.
    // A faded camera at the bar's left edge: these are your streamers.
    const label = el("span", "dots__label");
    label.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="1.5" y="5" width="12" height="10" rx="2.2" fill="currentColor"/><path d="M14.5 8.6 L18.5 6.3 V13.7 L14.5 11.4 Z" fill="currentColor"/></svg>';
    label.title = "The channels you mod. Click one to see it; drag them to change the order (online ones stay on the left).";
    swapKids(dotsEl, [label, ...dots]);
  }

  // Puts new contents in only when they differ from what's showing. The top bar is frosted
  // glass over the moving stars, and rebuilding it (fresh pictures every time the panel
  // redraws, every second or two) made Chrome drop the whole strip for a frame: it blinked.
  function swapKids(host, kids) {
    const was = [...host.children].map((n) => n.outerHTML).join("");
    if (was === kids.map((n) => n.outerHTML).join("")) return;
    host.replaceChildren(...kids);
  }

  function cardList() {
    const wrap = el("div", "cards");
    if (signinNote()) wrap.append(signinPill());
    // The chat dock: the newest is in the bar; all of them only when asked for ("+2" or a
    // picture), just under the bar.
    if (LIVECHAT && !showAll) return wrap;
    if (!POPOUT && !DECK && !LIVECHAT) wrap.append(composer(null)); // the chat dock sends from its bar
    // Newest first in each list, so something new is at the top where it's seen; what's
    // waiting on you puts warnings and nudged ones above the rest.
    const answers = Object.keys(sent).filter((id) => sent[id].answer && !sent[id].answer.seen).sort((a, b) => sent[b].answer.at - sent[a].answer.at);
    const waiting = Object.keys(sent).filter((id) => !sent[id].answer && !sent[id].seen).sort((a, b) => sent[b].at - sent[a].at);
    const open = Object.keys(inbox).filter((id) => !inbox[id].done).sort((a, b) => stageFor(inbox[b]) - stageFor(inbox[a]) || inbox[b].at - inbox[a].at);
    const replied = Object.keys(inbox).filter((id) => inbox[id].answered && !inbox[id].cleared).sort((a, b) => inbox[b].answered.at - inbox[a].answered.at);
    // "Clear all", as plain text between the Ask box and the lists (the side panel): puts
    // away everything below in one go. Connection requests stay.
    if (EMBED && open.length + answers.length + replied.length + waiting.length) {
      const all = el("button", "cards__clearall", "Clear all");
      all.type = "button";
      all.title = "Clear everything below: questions to you dismissed, messages marked seen, answers put away, and your waiting questions hidden here";
      all.addEventListener("click", () => clearAll({ open, answers, replied, waiting }));
      wrap.append(all);
    }
    for (const login of requests) wrap.append(requestRow(login));
    if (open.length) wrap.append(inboxList(open)); // waiting on you: first
    if (answers.length) wrap.append(answerList(answers));
    if (replied.length) wrap.append(repliedList(replied));
    // One row per question; asking everyone shows as one row.
    const shown = new Set();
    for (const id of waiting) {
      const key = sent[id].group || id;
      if (!shown.has(key)) wrap.append(waitingRow(id));
      shown.add(key);
    }
    // With connections, the dots say it all: nothing here, so the dock can be one row.

    if (LIVECHAT && wrap.childElementCount === (signinNote() ? 1 : 0)) {
      showAll = false; // all dealt with: fold away
      return el("div", "cards");
    }
    return wrap;
  }

  // Clear all: what each line's own X does, for every line at once.
  function clearAll({ open, answers, replied, waiting }) {
    for (const id of open) {
      // A message: they see you've seen it. A question: dismissed without answering.
      if (relay({ t: inbox[id].note ? "seen" : "dismiss", id })) pending[id] = true; // only when it really went
      delete drafts[id];
    }
    for (const id of answers) {
      if (sent[id].answer.acked !== true && !pending[id]) relay({ t: "seen", id });
      ui[id] = { ...ui[id], closed: true };
    }
    for (const id of replied) ui[id] = { ...ui[id], cleared: true };
    for (const id of waiting) {
      const group = sent[id].group;
      for (const [cid, c] of Object.entries(sent)) if (cid === id || (group && c.group === group)) ui[cid] = { ...ui[cid], waitClosed: true };
    }
    replyOpen.clear();
    put("ui", ui);
    render();
  }

  // Someone added you: add them back to connect.
  function requestRow(login) {
    const row = el("div", "waiting request");
    row.append(el("div", "waiting__text", `${login} wants to connect`));
    const add = el("button", "pill pill--on", "Add back");
    add.type = "button";
    add.addEventListener("click", () => relay({ t: "connect", login }));
    row.append(add);
    return row;
  }

  // Questions and messages to you: a slim list like the answers to yours. One line each:
  // who, what they said, and small buttons on the right: their answers for a question
  // (heart, check, X for the streamer), or Seen for a message; a reply button that opens
  // a reply box under the line only when wanted; and × to dismiss. Hovering a line turns
  // it into a glowing pill. (The phone deck keeps the big cards, for thumbs.)
  const replyOpen = new Set(); // question ids with their reply box open
  function inboxList(ids) {
    const list = el("div", "ilist");
    list.setAttribute("role", "list");
    for (const id of ids) list.append(inboxRow(id));
    return list;
  }
  function inboxRow(id) {
    const q = inbox[id];
    const wrap = el("div", "irow__wrap");
    wrap.setAttribute("role", "listitem");
    const row = el("div", `irow irow--${stageFor(q)}${replyOpen.has(id) ? " irow--open" : ""}`);
    const dot = el("span", `peek__ping peek__ping--${stageFor(q)}`);
    dot.title = q.warns ? "Panic protocol: needs you now" : q.nudges ? `Nudged ${q.nudges} time${q.nudges === 1 ? "" : "s"}` : "";
    const who = el("b", "irow__who", q.name);
    paintName(who, colorOf(q.from));
    const text = el("span", "irow__text");
    text.append(who, el("span", "irow__msg", q.text));
    if (q.group) text.append(el("span", "irow__to", ` to ${askedWho(q)}`));
    const acts = el("div", "irow__acts");
    const act = (cls, html, label, onClick) => {
      const b = el("button", `irow__btn ${cls}`);
      b.type = "button";
      b.title = label;
      b.setAttribute("aria-label", label);
      b.disabled = q.sending;
      if (html) b.innerHTML = html;
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        onClick();
      });
      return b;
    };
    if (q.note) {
      const seen = act("irow__btn--seen", svg(GLYPH.y, 14), `Let ${q.name} know you've seen this`, () => ack(id));
      seen.append(el("span", null, q.sending ? "Sending…" : "Seen"));
      acts.append(seen);
    } else {
      for (const { code, label } of answerChoices(q)) {
        const b = act(`answer--${code}${code === "x" ? " irow__btn--own" : ""}`, code === "x" ? "" : answerFace(code, 14), label, () => answer(id, code, code === "x" ? label : ""));
        if (code === "x") b.textContent = label;
        acts.append(b);
      }
    }
    acts.append(
      act(`irow__btn--reply${replyOpen.has(id) ? " irow__btn--on" : ""}`, svg(ANSWERS.c.icon, 14), "Type a reply", () => {
        replyOpen.has(id) ? replyOpen.delete(id) : replyOpen.add(id);
        render();
        if (replyOpen.has(id)) document.querySelector(`[data-key="reply-${id}"]`)?.focus();
      }),
      act("irow__btn--x", "", q.note ? "Dismiss" : "Dismiss without answering", () => dismiss(id)),
    );
    acts.lastChild.textContent = "×";
    row.append(dot, text, acts);
    // Clicking the line itself (not one of its buttons): a message is marked seen, like the
    // answers list; a question opens its reply box.
    row.title = q.note ? `Click to let ${q.name} know you've seen this` : "Click to type a reply, or use the buttons";
    row.addEventListener("click", (e) => {
      if (e.target.closest("button, input, a") || q.sending) return;
      if (q.note) return ack(id);
      replyOpen.add(id);
      render();
      document.querySelector(`[data-key="reply-${id}"]`)?.focus();
    });
    wrap.append(row);
    if (replyOpen.has(id)) {
      const own = el("form", "irow__reply sendrow");
      const input = messageBox(`Reply to ${q.name}…`, drafts[id] || "");
      input.dataset.key = `reply-${id}`;
      input.maxLength = MAX_LEN;
      input.addEventListener("input", () => (drafts[id] = input.value));
      input.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          replyOpen.delete(id);
          render();
        }
      });
      const send = el("button", "irow__send sendbtn");
      send.type = "submit";
      send.title = "Send reply";
      send.setAttribute("aria-label", "Send reply");
      send.disabled = q.sending;
      send.textContent = "Send";
      own.append(input, send);
      own.addEventListener("submit", (e) => {
        e.preventDefault();
        const reply = clean(input.value);
        if (!reply) return;
        replyOpen.delete(id);
        answer(id, "c", reply);
      });
      wrap.append(own);
    }
    return wrap;
  }

  // Your answers to their questions, until you clear them: the same slim line, with ✓ Seen
  // once they've marked it seen. Hover for the pill; click clears it.
  function repliedList(ids) {
    const list = el("div", "alist");
    for (const id of ids) {
      const q = inbox[id];
      const a = ANSWERS[q.answered.code] || ANSWERS.c;
      const row = el("button", "arow arow--mine");
      row.type = "button";
      row.title = `You answered ${q.name} "${said(q.answered)}" to: ${q.text}. Click to clear.`;
      const icon = el("span", `arow__icon answer--${q.answered.code}`);
      icon.innerHTML = svg(a.icon, 15);
      const text = el("span", "arow__text");
      const who = el("b", "arow__who", `You → ${q.name}`);
      text.append(who, el("span", "arow__said", said(q.answered)), el("span", "arow__q", q.text));
      row.append(icon, text, el("span", "arow__ago", q.seenAt ? "✓ Seen" : "Sent"), el("span", "arow__act", "Clear"));
      row.addEventListener("click", () => setUi(id, { cleared: true }));
      list.append(row);
    }
    return list;
  }

  // The phone deck's big card for a question to you.
  function questionCard(id) {
    const q = inbox[id];
    const card = el("div", "qcard");
    card.setAttribute("role", "alertdialog");
    card.append(el("div", "qcard__head", `${q.name} ${q.note ? "says" : "asks"}${q.group ? ` ${q.note ? "to " : ""}${askedWho(q)}` : ""}`), el("div", "qcard__text", q.text));
    const buttons = el("div", "qcard__answers");
    for (const { code, label } of answerChoices(q)) {
      const b = el("button", `qcard__answer answer--${code}${code === "x" ? " qcard__answer--own" : ""}`);
      b.type = "button";
      b.disabled = q.sending;
      if (code !== "x") b.innerHTML = answerFace(code);
      b.append(el("span", null, label));
      b.addEventListener("click", () => answer(id, code, code === "x" ? label : ""));
      buttons.append(b);
    }
    const own = el("form", "qcard__own sendrow");
    const input = messageBox("Or type your own reply", drafts[id] || "");
    input.dataset.key = `reply-${id}`;
    input.maxLength = MAX_LEN;
    input.addEventListener("input", () => (drafts[id] = input.value));
    const send = el("button", "sendbtn", q.sending ? "Sending…" : "Send");
    send.type = "submit";
    send.disabled = q.sending;
    own.append(input, send);
    own.addEventListener("submit", (e) => {
      e.preventDefault();
      const reply = clean(input.value);
      if (reply) answer(id, "c", reply);
    });
    // A plain message: no answer buttons, just say you've seen it (or reply).
    if (q.note) {
      const seen = el("button", "qcard__answer qcard__seen", q.sending ? "Sending…" : "Mark as seen");
      seen.type = "button";
      seen.title = `Let ${q.name} know you've seen this`;
      seen.disabled = q.sending;
      seen.addEventListener("click", () => ack(id));
      buttons.append(seen);
    }
    const x = el("button", "qcard__dismiss", q.note ? "Dismiss" : "Dismiss without answering");
    x.type = "button";
    x.addEventListener("click", () => dismiss(id));
    card.append(buttons, own, x);
    return card;
  }

  // Answers to questions you asked: a slim list, one line each (who, their answer, your
  // question, how long ago), as wide as there's room for. Hovering a line turns it into a
  // glowing pill button; clicking it marks the answer seen (they hear) and clears it.
  function answerList(ids) {
    const list = el("div", "alist");
    list.setAttribute("role", "list");
    for (const id of ids) list.append(answerRow(id));
    return list;
  }
  function answerRow(id) {
    const q = sent[id];
    const a = ANSWERS[q.answer.code] || ANSWERS.c;
    const row = el("button", "arow");
    row.type = "button";
    row.setAttribute("role", "listitem");
    row.title = `${q.to} answered "${said(q.answer)}" to: ${q.text}. Click to mark it seen.`;
    const icon = el("span", `arow__icon answer--${q.answer.code}`);
    icon.innerHTML = svg(a.icon, 15);
    const who = el("b", "arow__who", q.to);
    paintName(who, colorOf(q.to));
    const text = el("span", "arow__text");
    text.append(who, el("span", "arow__said", said(q.answer)), el("span", "arow__q", q.group ? `${q.text} (asked ${askedWho(q)})` : q.text));
    row.append(icon, text, el("span", "arow__ago", ago(q.answer.at)), el("span", "arow__act", q.answer.acked === "sending" ? "Sending…" : "Got it"));
    row.disabled = q.answer.acked === "sending";
    row.addEventListener("click", () => {
      if (q.answer.acked !== true) ack(id);
      setUi(id, { closed: true });
    });
    return row;
  }

  // "Mark as seen" (tells them), "Sending…", or "✓ Seen".
  function seenControl(id, answerInfo, className) {
    if (answerInfo.acked === true) return el("span", "receipt receipt--seen", "✓ Seen");
    const seen = el("button", className, answerInfo.acked === "sending" ? "Sending…" : "Mark as seen");
    seen.type = "button";
    seen.title = "Let them know you've seen this";
    seen.disabled = answerInfo.acked === "sending";
    seen.addEventListener("click", () => ack(id));
    return seen;
  }


  // The bar's message area: what's waiting for you (questions and messages to you, and
  // answers to your questions you haven't marked seen), one at a time, with its answers;
  // or else a connection request. In the streamer's chat dock it's the place to look:
  // boxed, a little larger, in the color of what it shows.
  //
  // More than one: they take turns, a new one every PEEK_TURN_MS, with dots for how many
  // and which (click one to show it). Something new jumps straight in. It holds still
  // while the pointer is over it or you're typing a reply. "See all" opens the full list.
  const PEEK_TURN_MS = 6000;
  let peekMenu = false; // the short list of everything waiting, dropped down from "2 of 5 ▾"
  let peekMenuAt = 0;
  const PEEK_MENU_IDLE_MS = 8000; // left open and not pointed at: it closes, the turns carry on
  let peekId = "";
  let peekSince = 0;
  const peekKnown = new Set();
  // Pointer over it (tracked, as OBS's docks don't always report :hover), or typing a reply.
  let peekHover = false;
  peekEl.addEventListener("pointerenter", () => (peekHover = true));
  peekEl.addEventListener("pointerleave", () => {
    peekHover = false;
    peekSince = Math.max(peekSince, Date.now() - PEEK_TURN_MS + 2000); // a moment before it moves on
  });
  const peekHeld = () => peekMenu || peekHover || peekEl.matches(":hover") || peekEl.contains(document.activeElement) || !!drafts[peekId];
  // Clicking anywhere else closes the short list (and the turns carry on).
  document.addEventListener("click", (e) => {
    if (peekMenu && !peekEl.contains(e.target)) {
      peekMenu = false;
      drawPeek();
    }
  });

  function peekItems() {
    // The most urgent first, so the first one shown is the one causing the glow.
    const stageOf = (id) => (PINGS_HERE && !pingLog[id]?.stale && pingLog[id]?.stage) || 0;
    const open = Object.keys(inbox).filter((id) => !inbox[id].done).sort((a, b) => stageOf(b) - stageOf(a) || inbox[b].at - inbox[a].at);
    const answers = Object.keys(sent).filter((id) => sent[id].answer && !sent[id].answer.seen).sort((a, b) => sent[b].answer.at - sent[a].answer.at);
    // In Do Not Disturb only a panic has a card.
    const panics = dndOn() ? open.filter(cameThrough) : [];
    if (panics.length) return { stageOf, items: panics.map((id) => ({ id, kind: "q" })) };
    return { stageOf, items: [...open.map((id) => ({ id, kind: "q" })), ...answers.map((id) => ({ id, kind: "a" }))] };
  }

  // Every second: time for the next one?
  setInterval(() => {
    if (!me || !peekId || LIVECHAT) return;
    if (peekMenu && !peekHover && Date.now() - peekMenuAt > PEEK_MENU_IDLE_MS) {
      peekMenu = false;
      peekSince = Date.now();
      drawPeek();
    }
    if (peekMenu && peekHover) peekMenuAt = Date.now();
    const { items } = peekItems();
    if (items.length < 2 || Date.now() - peekSince < PEEK_TURN_MS || peekHeld()) return;
    const at = items.findIndex((it) => it.id === peekId);
    peekId = items[(at + 1) % items.length].id;
    peekSince = Date.now();
    drawPeek();
    // A soft slide-in, so the change is noticed.
    peekEl.style.animation = "none";
    void peekEl.offsetWidth;
    peekEl.style.animation = "";
  }, 1000);

  function drawPeek() {
    const { stageOf, items } = peekItems();
    // Something new jumps in (not the ones already there when the page opened).
    const fresh = items.find((it) => !peekKnown.has(it.id));
    const firstLook = !peekKnown.size;
    items.forEach((it) => peekKnown.add(it.id));
    if (fresh && !firstLook && !peekHeld()) {
      peekId = fresh.id;
      peekSince = Date.now();
    }
    if (!items.some((it) => it.id === peekId)) {
      peekId = items[0]?.id || "";
      peekSince = Date.now();
    }
    // The chat dock: each one its own card, side by side in the slot (see "The slot").
    if (LIVECHAT) return drawSlides(items, stageOf);
    const current = items.find((it) => it.id === peekId);
    peekEl.className = "peek";
    const parts = peekParts(current, stageOf, peekEl);
    if (signinNote()) parts.unshift(signinPill());
    // Which one this is, of how many ("2 of 5"): just a label. The arrows either side step
    // through them, and the turns carry on by themselves.
    peekMenu = false;
    if (items.length > 1) {
      const at = items.findIndex((it) => it.id === peekId);
      const pager = el("div", "peek__pager");
      pager.append(el("span", "peek__count", `${at + 1} of ${items.length}`));
      parts.push(pager);
    }
    // The X that clears this one (dismissed, unanswered, or an answer put away): in the
    // chat dock it sits big in the card's top corner, so it's one tap to be rid of it.
    parts.find((p) => p.classList?.contains("x"))?.classList.add("peek__dismiss");
    // More than one: arrows either side to step through them (round and round).
    if (items.length > 1) {
      const at = items.findIndex((it) => it.id === peekId);
      const step = (by, label, glyph) => {
        const b = el("button", `peek__arrow peek__arrow--${by < 0 ? "prev" : "next"}`, glyph);
        b.type = "button";
        b.title = label;
        b.setAttribute("aria-label", label);
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          peekId = items[(at + by + items.length) % items.length].id;
          peekSince = Date.now();
          peekMenu = false;
          drawPeek();
        });
        return b;
      };
      parts.unshift(step(-1, "Previous one", "‹"));
      parts.push(step(1, "Next one", "›"));
      peekEl.classList.add("peek--paged");
    }
    peekEl.replaceChildren(...parts);
  }


  // One card's insides: a question to you (its answers and a reply box), an answer to one
  // of yours, or (nothing else waiting) someone who wants to connect. Its kind and how
  // urgent it is go on `card` as classes.
  function peekParts(current, stageOf, card) {
    const parts = [];
    const who = (login, text) => {
      const name = el("span", "peek__who", text);
      paintName(name, colorOf(login));
      return name;
    };
    if (current?.kind === "q") {
      const id = current.id;
      const q = inbox[id];
      const stage = stageOf(id);
      card.classList.add("peek--on", `peek--${stage || 1}`);
      const line = el("div", "peek__line");
      line.title = q.text;
      if (stage) line.append(el("span", `peek__ping peek__ping--${stage}`));
      line.append(who(q.from, q.name), el("span", "peek__text", q.text));
      const buttons = el("div", "peek__answers");
      for (const { code, label } of answerChoices(q)) {
        const b = el("button", `pill pill--answer answer--${code}${code === "x" ? " pill--own" : ""}`);
        b.type = "button";
        b.title = label;
        b.disabled = q.sending;
        if (code !== "x") b.innerHTML = answerFace(code, 15);
        b.append(el("span", "pill__label", label));
        b.addEventListener("click", () => answer(id, code, code === "x" ? label : ""));
        buttons.append(b);
      }
      const own = el("form", "peek__own");
      const input = messageBox("Reply…", drafts[id] || "");
      input.dataset.key = `peek-${id}`;
      input.maxLength = MAX_LEN;
      input.addEventListener("input", () => (drafts[id] = input.value));
      own.append(input);
      own.addEventListener("submit", (e) => {
        e.preventDefault();
        const reply = clean(input.value);
        if (reply) answer(id, "c", reply);
      });
      if (q.note) {
        const seen = el("button", "pill pill--on", q.sending ? "Sending…" : "Mark as seen");
        seen.type = "button";
        seen.title = `Let ${q.name} know you've seen this`;
        seen.disabled = q.sending;
        seen.addEventListener("click", () => ack(id));
        parts.push(line, seen, own, closeButton(() => dismiss(id), "Dismiss"));
      } else {
        parts.push(line, buttons, own, closeButton(() => dismiss(id), "Dismiss without answering"));
      }
    } else if (current?.kind === "a") {
      const id = current.id;
      const q = sent[id];
      const a = ANSWERS[q.answer.code];
      card.classList.add("peek--on", "peek--answer");
      const line = el("div", "peek__line");
      line.title = q.text;
      const icon = el("span", `peek__icon answer--${q.answer.code}`);
      icon.innerHTML = svg(a.icon, 15);
      line.append(who(q.to, `${q.to} answered`), icon, el("b", "peek__answer", said(q.answer)), el("span", "peek__text peek__text--muted", q.text));
      parts.push(line, seenControl(id, q.answer, "pill"), closeButton(() => setUi(id, { closed: true })));
    } else if (requests.length) {
      const login = requests[0];
      const line = el("div", "peek__line");
      line.append(who(login, login), el("span", "peek__text peek__text--muted", "wants to connect"));
      const add = el("button", "pill pill--on", "Add back");
      add.type = "button";
      add.addEventListener("click", () => relay({ t: "connect", login }));
      parts.push(line, add);
    }
    return parts;
  }

  // The chat dock: every question and answer is its own card in the slot, which shows one
  // at a time and slides sideways between them. The same card is kept for the same one
  // (only its insides are redrawn), so its glow carries on rather than starting over.
  const slideCards = new Map(); // key -> card
  function drawSlides(items, stageOf) {
    peekEl.className = "peek-list";
    const cards = [];
    const card = (key) => {
      const c = slideCards.get(key) || el("div");
      c.className = "peek";
      c.dataset.key = key;
      c.dataset.breath = peekEl.dataset.breath || "0";
      return c;
    };
    for (const it of items) {
      const c = card(it.id);
      const parts = peekParts(it, stageOf, c);
      parts.find((p) => p.classList?.contains("x"))?.classList.add("peek__dismiss");
      c.replaceChildren(...parts);
      cards.push(c);
    }
    slideCards.clear();
    for (const c of cards) slideCards.set(c.dataset.key, c);
    const have = [...peekEl.children];
    if (have.length !== cards.length || cards.some((c, i) => c !== have[i])) peekEl.replaceChildren(...cards);
  }

  // ===== The slot (the streamer's chat dock): what's come in, one big card at a time =====
  // Questions, answers, quick info, !vanish notes and flagged lines each get the slot's
  // whole width, side by side. The arrows either side (or a sideways swipe) step through
  // them, round and round, with "2/5" under the right-hand one; they turn by themselves every
  // SLIDE_TURN_MS unless the pointer's on the slot or you're typing a reply. Something new
  // slides straight in (not while you're on the slot). The slot keeps one height, so the
  // chat under it never moves.
  const SLIDE_TURN_MS = 8000;
  function setUpSlides(slot, wrap) {
    const slides = () => [...slot.querySelectorAll(":scope > .peek-list > *, :scope > .flashes > *, :scope > .pins > *")];
    const keyOf = (s) => s.dataset.key || s.textContent.slice(0, 80);
    const known = new Set();
    let key = ""; // the card showing
    let since = Date.now();
    let hover = false;
    let ours = 0; // when we last scrolled it ourselves (so that isn't taken for a swipe)
    const at = () => Math.round(slot.scrollLeft / Math.max(1, slot.clientWidth));
    // The card showing (or on its way in): by which one it is, not how far it's scrolled.
    const cur = () => {
      const i = slides().map(keyOf).indexOf(key);
      return i >= 0 ? i : at();
    };
    const held = () => hover || slot.contains(document.activeElement) || !!drafts[key];
    const count = el("span", "slot__count");
    const arrow = (by) => {
      const b = el("button", `slot__arrow slot__arrow--${by < 0 ? "prev" : "next"}`, by < 0 ? "‹" : "›");
      b.type = "button";
      b.title = b.ariaLabel = by < 0 ? "Previous one" : "Next one";
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        go(cur() + by);
      });
      return b;
    };
    wrap.append(arrow(-1), arrow(1), count);
    wrap.addEventListener("pointerenter", () => (hover = true));
    wrap.addEventListener("pointerleave", () => {
      hover = false;
      since = Math.max(since, Date.now() - SLIDE_TURN_MS + 2500); // a moment before it moves on
    });
    const mark = (i, n) => {
      wrap.classList.toggle("slotwrap--many", n > 1);
      count.textContent = n > 1 ? `${i + 1}/${n}` : ""; // small, under the right-hand arrow
      count.title = n > 1 ? `${i + 1} of ${n}` : "";
    };
    function go(i, smooth = true) {
      const list = slides();
      if (!list.length) return mark(0, 0);
      i = (i + list.length) % list.length;
      key = keyOf(list[i]);
      since = Date.now();
      ours = Date.now();
      slot.scrollTo({ left: i * slot.clientWidth, behavior: smooth ? "smooth" : "auto" });
      mark(i, list.length);
    }
    // After any change: stay on the same card, or slide to one that's just come in.
    function changed() {
      const keys = slides().map(keyOf);
      const firstLook = !known.size;
      const fresh = keys.filter((k) => !known.has(k));
      for (const k of [...known]) if (!keys.includes(k)) known.delete(k);
      keys.forEach((k) => known.add(k));
      if (fresh.length && !firstLook && !held()) return go(keys.indexOf(fresh.at(-1)));
      const i = keys.indexOf(key);
      if (i < 0) return go(Math.min(at(), keys.length - 1), false);
      if (at() !== i) {
        ours = Date.now();
        slot.scrollTo({ left: i * slot.clientWidth });
      }
      mark(i, keys.length);
    }
    let queued = false;
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      setTimeout(() => {
        queued = false;
        changed();
      }, 30);
    }).observe(slot, { childList: true, subtree: true });
    // A swipe (or a trackpad's sideways scroll): whichever card it settles on is the one.
    let settle = 0;
    slot.addEventListener("scroll", () => {
      clearTimeout(settle);
      settle = setTimeout(() => {
        if (Date.now() - ours < 700) return;
        const list = slides();
        if (!list.length) return;
        key = keyOf(list[Math.min(at(), list.length - 1)]);
        since = Date.now();
        mark(at(), list.length);
      }, 150);
    });
    addEventListener("resize", () => {
      const i = slides().map(keyOf).indexOf(key);
      if (i >= 0) slot.scrollTo({ left: i * slot.clientWidth });
    });
    setInterval(() => {
      if (slides().length < 2 || held() || Date.now() - since < SLIDE_TURN_MS) return;
      go(cur() + 1);
    }, 1000);
  }

  // A question you asked that hasn't been answered yet (for everyone: how
  // many have answered so far).
  function waitingRow(id) {
    const q = sent[id];
    const copies = q.group ? Object.entries(sent).filter(([, c]) => c.group === q.group) : [[id, q]];
    const answered = copies.filter(([, c]) => c.answer).length;
    const seenBy = copies.filter(([, c]) => c.seenAt).length;
    const row = el("div", "waiting");
    const text = el("div", "waiting__text");
    const who = q.note
      ? (q.group ? `Sent to ${askedWho(q)} (${seenBy} of ${copies.length} seen): ` : `Sent to ${q.to}${q.seenAt ? " · ✓ Seen" : ""}: `)
      : q.group ? `Waiting on ${askedWho(q)} (${answered} of ${copies.length} answered): ` : `Waiting on ${q.to}: `;
    text.append(el("span", "waiting__who", who), document.createTextNode(q.text));
    row.append(text);
    const unanswered = copies.filter(([, c]) => !c.answer && !c.seen).map(([cid]) => cid);
    if (!q.note && unanswered.length) row.append(nudgeButton(unanswered));
    row.append(closeButton(() => {
      for (const [cid] of copies) ui[cid] = { ...ui[cid], waitClosed: true };
      setUi(id, {});
    }, "Stop showing this"));
    return row;
  }

  // Nudge: remind them of a question you asked that's still unanswered. On their screen
  // it moves up a color each time: orange, yellow, then white (see "Pings"). For a
  // question to several people, it nudges everyone who hasn't answered.
  //
  // While it can't be nudged (just nudged, or already white), the button still takes
  // taps: WARN_TAPS of them in quick succession sends them a warning, a heads-up that
  // something needs them right now (a mod looking out for the streamer), red on their
  // screen with a loud chime. At most one every WARN_GAP_MS (the relay's limits too).
  const NUDGE_GAP_MS = 15 * 1000;
  const WARN_GAP_MS = 30 * 1000;
  const WARN_TAPS = 6;
  const WARN_WINDOW_MS = 4000;
  const warnTaps = new Map(); // ids key -> [tap times]
  function nudgeButton(ids) {
    const qs = ids.map((id) => sent[id]).filter(Boolean);
    const key = ids.join();
    const nudges = Math.max(0, ...qs.map((q) => q.nudges));
    const warns = Math.max(0, ...qs.map((q) => q.warns));
    const next = Math.min(PING_TOP, nudges + 2); // the color a nudge turns it
    const done = nudges >= PING_TOP - 1;
    const wait = Math.max(0, ...qs.map((q) => q.nudgedAt + NUDGE_GAP_MS - Date.now()));
    const warnWait = Math.max(0, ...qs.map((q) => q.warnedAt + WARN_GAP_MS - Date.now()));
    const canNudge = !done && wait <= 0;
    const taps = (warnTaps.get(key) || []).filter((t) => Date.now() - t < WARN_WINDOW_MS);
    const busy = ids.some((id) => nudging.has(id));
    const color = warns ? PING_WARN : canNudge ? next : done ? PING_TOP : nudges + 1;
    const b = el("button", `nudge nudge--${color}${warns ? " nudge--warned" : ""}${taps.length ? " nudge--arming" : ""}`);
    b.type = "button";
    const label = taps.length ? `Panic protocol: ${WARN_TAPS - taps.length} more` : warns ? "Panic protocol sent" : canNudge ? (nudges ? "Nudge again" : "Nudge") : done ? "Nudged 3×" : "Nudged";
    b.append(el("span", `peek__ping peek__ping--${color}`), el("span", null, label));
    b.disabled = busy || (!canNudge && warnWait > 0);
    b.title = canNudge
      ? `Remind them: it turns ${PING_NAMES[next].toLowerCase()} on their screen, with a soft beep`
      : warnWait > 0 ? "The panic protocol just went to them; give them a moment"
      : `Something needs them right now? Start the panic protocol: tap ${WARN_TAPS} times quickly (flashing red on their screen, with a loud chime)`;
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (canNudge) {
        for (const id of ids) relay({ t: "nudge", id });
        ids.forEach((id) => nudging.add(id));
        warnTaps.delete(key);
        return render();
      }
      // Tapping while it can't be nudged: count towards a warning.
      const now = [...(warnTaps.get(key) || []).filter((t) => Date.now() - t < WARN_WINDOW_MS), Date.now()];
      if (now.length >= WARN_TAPS) {
        warnTaps.delete(key);
        for (const id of ids) relay({ t: "nudge", id, warn: true });
        ids.forEach((id) => nudging.add(id));
      } else {
        warnTaps.set(key, now);
        nudgeRedraw(WARN_WINDOW_MS + 50); // the count runs out if they stop
      }
      render();
    });
    const soonest = [wait, warnWait].filter((ms) => ms > 0);
    if (soonest.length) nudgeRedraw(Math.min(...soonest) + 50);
    return b;
  }
  const nudging = new Set(); // question ids: sent, waiting for the relay to say so
  // One redraw when a Nudge button's wait is up: the soonest asked for, not one per drawing.
  let nudgeTimer = 0, nudgeDue = 0;
  function nudgeRedraw(ms) {
    const due = Date.now() + ms;
    if (nudgeTimer && nudgeDue <= due) return;
    clearTimeout(nudgeTimer);
    nudgeDue = due;
    nudgeTimer = setTimeout(() => {
      nudgeTimer = 0;
      render();
    }, ms);
  }

  function closeButton(onClick, title = "Close") {
    const x = el("button", "x", "×");
    x.type = "button";
    x.title = title;
    x.addEventListener("click", onClick);
    return x;
  }

  let pickerOpen = false; // the Ask box's who-to drop-down
  let modeMenuOpen = false; // the Send box's Ask / Quick info / !vanish pull-down
  document.addEventListener("click", () => {
    if (!modeMenuOpen) return;
    modeMenuOpen = false;
    render();
  });

  // Quick questions: saved on this device; in a one-row bar they're one tap
  // to everyone.
  const MAX_PRESETS = 8;
  const presets = () => get("presets", ["Can you post the Discord link?", "Anyone free to help?"]);
  if (DECK && localStorage.getItem("askOpen") === null) put("askOpen", false);
  let quickSent = ""; // the quick question just sent, shown as "Sent" for a moment

  function sendQuick(text) {
    const to = quickTo.value || defaultTo();
    if (relay({ t: "ask", ...sendTo(to), text, ...askOrSay(text) })) {
      rememberTo(to);
      quickSent = text;
      render();
      setTimeout(() => {
        quickSent = "";
        render();
      }, 2500);
    }
  }

  // A person as a chip: picture (bright ring if highlighted), name, online dot.
  function personChip(login, className) {
    const chip = el("button", className);
    chip.type = "button";
    if (login === "*" || login.startsWith("#")) {
      const icon = el("span", `ask__everyone${login === "*" ? "" : " ask__everyone--tag"}`);
      icon.innerHTML = login === "*" ? PEOPLE_ICON : TAG_ICON;
      chip.append(icon, el("span", "ask__name", targetLabel(login)));
      return chip;
    }
    if (HIGHLIGHT[login]) chip.style.setProperty("--ring", HIGHLIGHT[login]);
    if (pics[login]) {
      const img = el("img");
      img.src = pics[login];
      img.alt = "";
      chip.append(img);
    }
    chip.append(withBadge(el("span", "ask__name", login), login));
    if (conn(login)?.online) chip.append(el("span", `ask__online${conn(login).idle ? " ask__online--idle" : ""}`));
    return chip;
  }

  // Ask one of your connections a question (a pop-out from a one-row bar).
  function askPanel() {
    const panel = el("div", "panel");
    panel.append(composer(null, true));
    return panel;
  }

  // The Ask box, open at the top unless you fold it away (remembered). Pick who (fixed on
  // someone's page), then type: the switch at the left of the typing bar says whether
  // it's a question (answered with heart, check or X, or a typed reply), a quick note, or
  // a !vanish note.
  // bare: no "Send to" line (Mod, where it's always the streamer of the stream you're on).
  function composer(fixedTo, alwaysOpen = false, bare = false) {
    const box = el("section", "ask send");
    const able = connections.filter((c) => c.mutual).map((c) => c.login);
    const open = alwaysOpen || get("askOpen", true);
    const fold = () => {
      put("askOpen", !open);
      render();
    };
    if (!open) {
      const head = el("button", "ask__head send__fold");
      head.type = "button";
      head.append(el("span", "ask__title", fixedTo ? `To ${fixedTo}` : "Send"), el("span", "ask__chev"));
      head.addEventListener("click", fold);
      box.append(head);
      return box;
    }
    if (!fixedTo && !able.length) {
      box.append(el("div", "ask__title", "Send"), el("p", "ask__hint", "Add someone under Connections first. You can ask each other once you've both added each other."));
      return box;
    }

    // The top line: "Send to" and who (a chip that drops down the rest), and the fold.
    const top = el("div", "send__top");
    top.append(el("span", "send__label", "Send to"));
    if (fixedTo) top.append(personChip(fixedTo, "ask__person ask__person--on send__who"));
    else {
      if (!targets().includes(askDraft.to)) askDraft.to = defaultTo();
      const who = el("div", "ask__who send__whowrap");
      const pick = personChip(askDraft.to, "ask__person ask__person--on send__who");
      pick.append(el("span", `ask__caret${pickerOpen ? " ask__caret--open" : ""}`));
      pick.title = "Send to someone else";
      pick.addEventListener("click", () => {
        pickerOpen = !pickerOpen;
        render();
      });
      who.append(pick);
      if (pickerOpen) {
        const list = el("div", "ask__menu");
        for (const login of targets()) {
          const row = personChip(login, `ask__menuitem${login === askDraft.to ? " ask__menuitem--on" : ""}`);
          row.addEventListener("click", () => {
            askDraft.to = login;
            pickerOpen = false;
            render();
          });
          list.append(row);
        }
        if (able.length === 1) list.append(el("div", "ask__menuhint", "Add more people under Connections."));
        who.append(list);
      }
      top.append(who);
    }
    if (!alwaysOpen) {
      const chev = el("button", "send__chev");
      chev.type = "button";
      chev.title = "Fold away";
      chev.setAttribute("aria-label", "Fold away");
      chev.append(el("span", "ask__chev ask__chev--open"));
      chev.addEventListener("click", fold);
      top.append(chev);
    }
    if (!bare) box.append(top);
    else box.classList.add("send--bare");
    const to = () => fixedTo || askDraft.to;

    // What you're sending, as tabs: a question, a quick note, or a !vanish note.
    // A streamer only asks.
    const mode = STREAMER ? "ask" : askDraft.mode;
    const input = messageBox(mode === "love" ? "Say something quick (it won't stick around)" : mode === "info" ? "What do they need to know?" : "What do you want to ask?", askDraft.text);
    input.dataset.key = fixedTo ? `ask-${fixedTo}` : "ask";
    input.classList.add("ask__input", "send__input");
    input.maxLength = mode === "love" ? 80 : MAX_LEN;
    input.addEventListener("input", () => (askDraft.text = input.value));

    const form = el("form", `send__bar send__bar--${mode} sendrow`);
    const send = el("button", "send__go sendbtn");
    send.type = "submit";
    send.title = "Send";
    send.setAttribute("aria-label", "Send");
    send.textContent = "Send";
    // Inside the bar, at its left: what you're sending, as a small pull-down.
    if (!STREAMER) {
      const MODES = [["ask", "Ask"], ["info", "Mod message"], ["love", "!vanish"]];
      const wrap = el("div", "send__modewrap");
      const pickMode = el("button", "send__modepick");
      pickMode.type = "button";
      pickMode.title = "What you're sending";
      pickMode.setAttribute("aria-haspopup", "listbox");
      pickMode.setAttribute("aria-expanded", String(modeMenuOpen));
      pickMode.append(el("span", null, MODES.find(([v]) => v === mode)[1]), el("span", "send__modecaret"));
      pickMode.addEventListener("click", (e) => {
        e.stopPropagation();
        modeMenuOpen = !modeMenuOpen;
        render();
      });
      wrap.append(pickMode);
      if (modeMenuOpen) {
        const menu = el("div", "send__modemenu");
        menu.setAttribute("role", "listbox");
        for (const [value, label] of MODES) {
          const item = el("button", `send__modeitem${value === mode ? " send__modeitem--on" : ""}`, label);
          item.type = "button";
          item.setAttribute("role", "option");
          item.setAttribute("aria-selected", String(value === mode));
          item.addEventListener("click", (e) => {
            e.stopPropagation();
            modeMenuOpen = false;
            askDraft.mode = value;
            askDraft.note = "";
            render();
            document.querySelector(`[data-key="${input.dataset.key}"]`)?.focus();
          });
          menu.append(item);
        }
        wrap.append(menu);
      }
      form.append(wrap);
    }
    form.append(input, send);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const question = clean(input.value);
      if (!question) return;
      if (mode === "ask") ask(to(), question);
      else sendFlash(mode, to(), question);
    });
    box.append(form);

    // Say what happens to it.
    box.append(el("p", "ask__hint", askDraft.sent === mode ? "Sent ✓"
      : mode === "love" ? "Shows on their screen with your name, then disappears after 30 seconds. Every mod sees it in the group feed."
      : mode === "info" ? "For things like incoming raids or minor technical difficulties. Pops up on their screen with your name, then stays in their chat and the group feed, where every mod sees it and anyone can react. If they're away, it waits."
      : "They answer with one tap (loved, yes, no or maybe), or type a reply. What's said to a streamer shows in their group feed, where every mod sees it."));
    if (askDraft.note) box.append(el("p", "ask__note", askDraft.note));
    return box;
  }

  // One person's page: ask them something, and the log of everything between
  // you, newest first. Waiting questions to you show as full cards on top.
  // Mod (the sword, the side panel's first button): everything about the stream you're on.
  // Who it's for follows the Twitch tab (modOwner); the picker switches by hand. Then:
  //   - their feed: what their OBS dock shows right now (Streamer View, drawn in here)
  //   - This stream: notes, flags, questions and quick info on this channel (modFeed)
  //   - Active mods: the streamer and the mods chatting here, opening DMs

  // The sword's ring: only while you're on the stream of someone live right now, and you
  // show as online (so they see you're there). Live comes from Twitch, checked every 2
  // minutes for the stream you're on; testing on this Mac (and the public demo), their
  // chat dock being open stands in for live.
  // The Mod button's ring and green: you're set to Modding.
  function modRinged() {
    return EMBED && myStatus === "modding";
  }
  async function checkLive(login) {
    if (liveChecking.has(login)) return;
    liveChecking.add(login);
    try {
      const r = await helix(`/streams?user_login=${encodeURIComponent(login)}`);
      const stream = r.ok ? (await r.json()).data?.[0] : undefined;
      const live = r.ok ? !!stream : !!liveOf[login]?.live;
      const viewers = r.ok ? stream?.viewer_count || 0 : liveOf[login]?.viewers || 0;
      const was = liveOf[login];
      const started = r.ok ? (stream ? Date.parse(stream.started_at) || 0 : 0) : liveOf[login]?.started || 0;
      liveOf[login] = { live, viewers, started, at: Date.now() };
      if (live !== was?.live || viewers !== was?.viewers) render();
    } catch {
      liveOf[login] = { live: !!liveOf[login]?.live, started: liveOf[login]?.started || 0, at: Date.now() };
    } finally {
      liveChecking.delete(login);
    }
  }
  if (!LIVECHAT) setInterval(() => ready && drawDots(), 30000); // the 5-minute glow fades with time
  // The Mod header's viewer count: the streamer it's about is rechecked every 30 seconds
  // while Mod is showing (Twitch's own count moves about that often), not every 2 minutes.
  const VIEWERS_EVERY_MS = 30 * 1000;
  if (EMBED && !TESTING) setInterval(() => {
    const owner = me && view === "mod" && document.visibilityState === "visible" ? modOwner() : "";
    if (owner && liveOf[owner]?.live) checkLive(owner);
  }, VIEWERS_EVERY_MS);
  if (EMBED) setInterval(() => me && modOwner() && modRinged() !== modBtn.classList.contains("mod-btn--live") && render(), 30000);
  // ===== Ad breaks ==========================================================================
  // The streamer's chat dock knows the channel's next ad break (ownchat.js asks Twitch) and
  // shares it with Mod tools. A few minutes before it, and while it runs, a strip sits at the
  // top with the flagged lines: when, how long, and Snooze (5 minutes, as on Twitch, while
  // snoozes are left). Mods' side panels show the same for the channel Mod is about; their
  // Snooze asks the streamer's dock to do it.
  const AD_SOON_MS = 5 * 60 * 1000;
  const AD_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M1 3h14v1h-14zM1 4h1v8h-1zM14 4h1v8h-1zM1 12h14v1h-14zM4 6h2v1h-2zM3 7h1v3h-1zM6 7h1v3h-1zM4 8h2v1h-2zM9 6h2v1h-2zM9 7h1v2h-1zM11 7h1v2h-1zM9 9h2v1h-2zM5 14h6v1h-6z"/></svg>';
  let myAd = null; // the streamer's chat dock: its own channel's, from ownchat.js
  let adEl = null;
  let adTick = 0;
  let adBusy = false;
  let adNote = null; // { text, ok, at }: what Snooze said, for a few seconds
  let adHidden = 0; // the ad break you closed the strip for
  // × folds the card down to just its progress line (still counting down); tapping the line
  // opens it again. Stays folded into the break itself, until the card goes away.
  let adFolded = false;
  // It also folds itself 5 seconds after it opens (arriving, tapped open, or after a Snooze).
  let adOpenAt = 0;
  // And opens itself again 3 minutes and 1 minute before, in the streamer's own dock, so they
  // see it coming (Alex, 2026-12-28). adMark: which of the two it has opened for, 0 for neither.
  let adMark = 0;
  const AD_MUST_MS = 3 * 60 * 1000;
  const snoozedText = (a) => `${Math.max(0, 3 - Math.min(3, a.snoozes || 0))} of 3 snoozed`;
  const mmss = (ms) => {
    const t = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  };
  function adNow() {
    if (LIVECHAT && me && liveChannel === me.login) return myAd ? { ad: myAd, owner: me.login, mine: true } : null;
    if (EMBED && me) {
      const owner = modOwner();
      const t = owner && toolsOf[owner];
      return t?.ad ? { ad: t.ad, owner, mine: false } : null;
    }
    return null;
  }
  function adSaid(text, ok) {
    adBusy = false;
    adNote = { text, ok, at: Date.now() };
    drawAd();
  }
  // n: how many snoozes to use at once (1 to 3), 5 minutes each.
  async function snoozeNow(info, n = 1) {
    if (adBusy) return;
    adBusy = n;
    adOpenAt = Date.now();
    adNote = null;
    drawAd();
    if (info.mine) {
      const r = await ownChat?.tools?.run("snooze", { v: n }, me.login).catch(() => null);
      adSaid(r?.say || "That didn't work.", !!r?.ok);
    } else sendTool(info.owner, "snooze", { v: n });
  }
  // Drawn like Twitch's own ad timer above chat, so it's clear what it is: a dark card,
  // "Ad break in 2:15", Snooze (as on Twitch) and the snoozes left, and a thin purple bar
  // running down to the break. While it runs: "Ad break in progress" and the time left.
  function drawAd() {
    clearTimeout(adTick);
    const info = adNow();
    const a = info?.ad;
    const now = Date.now();
    const running = !!(a?.last && a.dur && now < a.last + a.dur * 1000);
    const soon = !!(a?.next && a.next > now && a.next - now <= AD_SOON_MS);
    const note = adNote && now - adNote.at < 6000 ? adNote : null;
    const mark = !soon || running || !info.mine ? 0 : a.next - now <= 60000 ? 1 : a.next - now <= AD_MUST_MS ? 3 : 0;
    if (mark && mark !== adMark) {
      adFolded = false;
      adOpenAt = now;
    }
    adMark = mark;
    const home = LIVECHAT ? ownChat?.adSlot : pinsEl;
    if (!home || !info || (!running && !soon && !note) || (!running && a.next === adHidden)) {
      // Going: a little swell, then it shrinks away (dock.css .oc-pop-out), like the chat's cards.
      const gone = adEl;
      if (gone?.isConnected && gone.getClientRects().length && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gone.classList.add("oc-pop-out");
        setTimeout(() => gone.remove(), 460);
      } else gone?.remove();
      adEl = null;
      adFolded = false;
      if (a?.next > now) adTick = setTimeout(drawAd, Math.min(2147483000, Math.max(1000, a.next - now - AD_SOON_MS + 50)));
      return;
    }
    if (!adEl) {
      // Arriving: it grows in like the chat's banners (dock.css .oc-pop), once.
      const fresh = (adEl = el("div", "twad"));
      adOpenAt = now;
      fresh.addEventListener("click", () => {
        if (!adFolded) return;
        adFolded = false;
        adOpenAt = Date.now();
        drawAd();
      });
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        fresh.classList.add("oc-pop");
        setTimeout(() => fresh.classList.remove("oc-pop"), 1600);
      }
    }
    adEl.classList.toggle("twad--run", running);
    const top = el("div", "twad__top");
    const icon = el("span", "twad__icon");
    const pic = el("img", "twad__pic");
    pic.src = "icons/ad-laugh.jpg";
    pic.alt = "";
    icon.append(pic);
    const words = el("div", "twad__words");
    const left = a.snoozes || 0;
    let fill = 0;
    if (running) {
      words.append(el("div", "twad__title", "Ad break in progress"), el("div", "twad__sub", `${mmss(a.last + a.dur * 1000 - now)} remaining${info.mine ? "" : ` · ${info.owner}'s channel`}`));
      fill = (now - a.last) / (a.dur * 1000);
    } else {
      words.append(el("div", "twad__title", soon ? `Ad break in ${mmss(a.next - now)}` : "Ad break"));
      const sub = [snoozedText(a) + (!left && a.refresh ? ` · one back at ${clock(a.refresh)}` : ""), a.dur ? `${mmss(a.dur * 1000)} long` : "", info.mine ? "" : `${info.owner}'s channel`].filter(Boolean).join(" · ");
      words.append(el("div", "twad__sub", sub));
      fill = 1 - Math.max(0, a.next - now) / AD_SOON_MS;
    }
    top.append(icon, words);
    if (soon && !running) {
      const b = el("button", "twad__snooze", adBusy ? "Snoozing…" : "Snooze");
      b.type = "button";
      b.disabled = !!adBusy || !left;
      b.title = left ? "Delay this ad break by 5 minutes" : "No snoozes left";
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        snoozeNow(info);
      });
      top.append(b);
    }
    const x = el("button", "twad__x", "×");
    x.type = "button";
    x.title = x.ariaLabel = "Hide";
    x.addEventListener("click", (e) => {
      e.stopPropagation();
      adFolded = true;
      drawAd();
    });
    top.append(x);
    const bar = el("div", "twad__bar");
    const done = el("div", "twad__fill");
    done.style.width = `${Math.round(Math.min(1, Math.max(0, fill)) * 1000) / 10}%`;
    bar.append(done);
    if (!adFolded && !adBusy && !note && now - adOpenAt >= 5000) adFolded = true;
    adEl.classList.toggle("twad--folded", adFolded);
    adEl.title = adFolded ? (running ? `Ads: ${mmss(a.last + a.dur * 1000 - now)} left · tap to open` : `Ad break in ${mmss(a.next - now)} · tap to open`) : "";
    // Folded: one small line (time left, snoozes used) over the progress bar.
    const slim = el("div", "twad__slim", running ? `Ads · ${mmss(a.last + a.dur * 1000 - now)} left` : `Ad in ${mmss(a.next - now)} · ${snoozedText(a)}`);
    const parts = adFolded ? [slim, bar] : [top, bar];
    if (note) parts.splice(1, 0, el("div", `twad__note${note.ok ? "" : " twad__note--no"}`, note.text));
    adEl.replaceChildren(...parts);
    if (adEl.parentElement !== home) home.prepend(adEl);
    adTick = setTimeout(drawAd, 1000 - (now % 1000) + 20);
  }

  // ===== Mod tools (the side panel's sword) ================================================
  // For the channel Mod is about: its channel points (recent redemptions, refund or mark
  // done, or Twitch's own reward queue), a raid out (the streamer OKs it in their dock), and
  // chat modes. Twitch lets only the channel's own sign-in do these, so each one is a request
  // to the streamer's own chat dock (through the relay), which does it (ownchat.js).
  const toolsOf = {}; // streamer -> what their dock last shared (null: it isn't open)
  const toolsAsked = new Set();
  const toolWait = new Map(); // request id -> { owner, a, x, at }, until their dock answers
  let toolSaid = null; // { owner, text, ok, at }: the last answer, shown for a while
  let raidDraft = "";
  let toolsTimer = 0;
  let lastTools = "";
  function askTools(owner) {
    if (!owner || toolsAsked.has(owner)) return;
    toolsAsked.add(owner);
    relay({ t: "toolsGet", owner });
    setTimeout(() => toolsAsked.delete(owner), 10000);
  }
  // A streamer's numbers, kept on this computer per streamer, for after their stream.
  function keepStats(owner, t) {
    if (!t?.stream) return;
    const kept = get("lastStreamStats", {});
    kept[owner] = t;
    put("lastStreamStats", Object.fromEntries(Object.entries(kept).sort((x, y) => (y[1].at || 0) - (x[1].at || 0)).slice(0, 30)));
  }
  function gotStats(owner, t) {
    if (!/^[a-z0-9_]{2,25}$/.test(String(owner || "")) || typeof t?.stream !== "string" || !t.stream) return;
    keepStats(owner, t);
    if (view === "mod" && owner === modOwner()) render();
  }
  function gotTools(owner, s) {
    toolsOf[owner] = s || null;
    keepStats(owner, s?.stats);
    if (owner === modOwner()) drawAd();
    if ((view === "tools" || view === "mod") && owner === modOwner()) render();
  }
  function sendTool(owner, a, x) {
    const id = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    if (!relay({ t: "tool", to: owner, id, a, x })) return;
    toolWait.set(id, { owner, a, x, at: Date.now() });
    // A raid waits for the streamer (two minutes); anything else, for their dock.
    setTimeout(() => {
      if (!toolWait.delete(id)) return;
      toolSaid = { owner, text: a === "raid" ? `${owner} didn't answer, so there's no raid.` : `${owner}'s dock didn't answer. Is it open in OBS?`, ok: false, at: Date.now() };
      if (view === "tools" || view === "mod") render();
    }, a === "raid" ? 130000 : 15000);
    if (view === "tools" || view === "mod") render();
  }
  function gotToolDone(m) {
    const w = toolWait.get(m.id);
    toolWait.delete(m.id);
    toolSaid = { owner: m.from, text: m.say || (m.ok ? "Done." : "That didn't work."), ok: !!m.ok, at: Date.now() };
    if (w?.a === "snooze") adSaid(m.say || (m.ok ? "Snoozed." : "That didn't work."), !!m.ok);
    if (m.ok && w?.a === "raid") raidDraft = "";
    if (view === "tools" || view === "mod") render();
    setTimeout(() => (view === "tools" || view === "mod") && render(), 15100);
  }
  const waitingOn = (owner, test) => [...toolWait.values()].some((w) => w.owner === owner && test(w));

  // The streamer's own chat dock: share what Mod tools shows with your mods, and do what
  // they ask (Twitch is asked first whether they really mod here).
  let toolsRaw = null; // the last state custom chat gave, so the numbers can go out with it
  function shareTools(s) {
    if (s) toolsRaw = s;
    if (s && me && liveChannel === me.login) {
      myAd = s.ad || null;
      drawAd();
    }
    if (DEMO || !me || liveChannel !== me.login || !s) return;
    clearTimeout(toolsTimer);
    toolsTimer = setTimeout(() => {
      const out = { ...s, stats: tallyShare() };
      const json = JSON.stringify(out);
      if (json === lastTools || socket?.readyState !== 1) return;
      lastTools = json;
      socket.send(JSON.stringify({ t: "tools", s: out }));
    }, 300);
  }
  async function twitchSaysMod(login) {
    if (DEV || DEMO || SANDBOX || !me?.id) return true; // pretend people: the relay's check stands
    try {
      if (!ids[login]) await lookUp(login);
      if (!ids[login]) return true;
      const r = await helix(`/moderation/moderators?broadcaster_id=${me.id}&user_id=${ids[login]}`);
      if (!r.ok) return true; // Twitch can't be asked: the relay's check stands
      return ((await r.json()).data || []).length > 0;
    } catch {
      return true;
    }
  }
  async function gotTool(m) {
    const reply = (ok, say) => relay({ t: "toolDone", to: m.from, id: m.id, ok, say });
    if (!LIVECHAT || !me || liveChannel !== me.login) return; // only the streamer's own chat dock does these
    if (!ownChat?.tools) return reply(false, `${me.login}'s dock is using Twitch's plain chat right now, so Mod tools can't run.`);
    if (!(await twitchSaysMod(m.from))) return reply(false, `Twitch doesn't list ${m.from} as a mod for ${me.login}.`);
    if (m.a === "raid") return askRaid(m, reply);
    const r = await ownChat.tools.run(m.a, m.x || {}, m.from).catch(() => ({ ok: false, say: "Something went wrong in their dock." }));
    reply(r.ok, r.say);
  }
  // A raid waits for the streamer: a card in their chat, like a mod's question, with Raid and
  // Not now. It sticks at the top for the two minutes it waits.
  function askRaid(m, reply) {
    const to = m.x?.to;
    if (!to) return reply(false, "Which channel?");
    const id = `raid-${m.id}`;
    let done = false;
    const finish = (ok, say, text) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      ownChat?.modAnswer?.(id, text);
      reply(ok, say);
    };
    const timer = setTimeout(() => finish(false, `${me.login} didn't answer, so there's no raid.`, "No answer"), 120000);
    toChat({
      id, kind: "ask", from: m.from, fromName: m.from, tag: "wants to raid", toName: "", text: to, answer: "", stickFor: QUESTION_STICK_MS,
      actions: [
        { label: `Raid ${to}`, kind: "y", html: `${svg(GLYPH.y, 14)}<span>Raid</span>`, run: async () => {
          const r = await ownChat.tools.raid(to, m.from).catch(() => ({ ok: false, say: "Something went wrong." }));
          finish(r.ok, r.ok ? `${me.login} OK'd it. ${r.say}` : r.say, r.ok ? `Raiding ${to}` : "Couldn't raid");
        } },
        { label: "Not now", kind: "dismiss", html: svg(`<path d="M6 6l8 8M14 6l-8 8" ${LINE} stroke-width="2"/>`, 12), run: () => finish(false, `${me.login} said not now.`, "Not now") },
      ],
    });
  }

  // ----- Drawing Mod tools -----------------------------------------------------------------
  // The front page: whose channel it is, whether it's live and whether their dock is open;
  // four one-tap actions (clip, marker, ad, clear chat); what's going on right now (a poll
  // running, unban requests waiting, new redemptions); then every tool as a round icon in its
  // own color, in three groups. A tool opens on a page of its own, with a way back (the
  // arrow, Esc, or the sword again). No boxes: round icons, soft glows, spacing.
  const TI = { // line icons, 20×20, drawn like the answer buttons
    gift: `<rect x="3.5" y="8" width="13" height="9" rx="1.5" ${LINE} stroke-width="1.8"/><path d="M2.5 8h15M10 8v9M10 8C8 8 6 7 6 5.3 6 4 7 3.3 8 3.6c1.2.4 2 2.4 2 4.4zm0 0c2 0 4-1 4-2.7 0-1.3-1-2-2-1.7-1.2.4-2 2.4-2 4.4z" ${LINE} stroke-width="1.6"/>`,
    star: `<path d="M10 2.8l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8.1l5-.7z" fill="currentColor"/>`,
    shout: `<path d="M3.5 8v4h3l6 4V4l-6 4z" ${LINE} stroke-width="1.8"/><path d="M15 7.5a3.5 3.5 0 0 1 0 5" ${LINE} stroke-width="1.8"/>`,
    info: `<rect x="2.5" y="5" width="15" height="10.5" rx="2.5" ${LINE} stroke-width="1.8"/><path d="M7 2l3 3 3-3" ${LINE} stroke-width="1.8"/>`,
    poll: `<path d="M4 5h8M4 10h12M4 15h5" ${LINE} stroke-width="2.4"/>`,
    pred: `<circle cx="10" cy="8.5" r="5.5" ${LINE} stroke-width="1.8"/><path d="M5 17.5h10M7.4 14.2l-.9 3.3M12.6 14.2l.9 3.3" ${LINE} stroke-width="1.8"/><path d="M7.6 7.4a2.6 2.6 0 0 1 2-1.8" ${LINE} stroke-width="1.5"/>`,
    raid: `<path d="M17.5 2.5L2.5 8.6l5.8 2.6 2.6 5.8z" ${LINE} stroke-width="1.8"/><path d="M8.3 11.2l9.2-8.7" ${LINE} stroke-width="1.6"/>`,
    modes: `<path d="M3 6h7.5M14.5 6H17M3 14h2.5M9.5 14H17" ${LINE} stroke-width="1.8"/><circle cx="12.5" cy="6" r="2" ${LINE} stroke-width="1.8"/><circle cx="7.5" cy="14" r="2" ${LINE} stroke-width="1.8"/>`,
    safety: `<path d="M10 2.5l6 2.3v4.7c0 3.9-2.6 6.8-6 8-3.4-1.2-6-4.1-6-8V4.8z" ${LINE} stroke-width="1.8"/><path d="M7.3 10.2l1.9 1.9 3.7-3.9" ${LINE} stroke-width="1.8"/>`,
    log: `<path d="M8 5.5h9M8 10h9M8 14.5h6" ${LINE} stroke-width="1.8"/><circle cx="4" cy="5.5" r="1.2" fill="currentColor"/><circle cx="4" cy="10" r="1.2" fill="currentColor"/><circle cx="4" cy="14.5" r="1.2" fill="currentColor"/>`,
    points: `<circle cx="10" cy="10" r="7.2" ${LINE} stroke-width="1.8"/><path d="M10 5.8l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="currentColor"/>`,
    vips: `<path d="M5.5 3h9l3.5 4.5L10 17 2 7.5z" ${LINE} stroke-width="1.7"/><path d="M2.4 7.5h15.2M8 3.2L7 7.5l3 9 3-9-1-4.3" ${LINE} stroke-width="1.3"/>`,
    unbans: `<rect x="3.5" y="9" width="13" height="8.5" rx="2.2" ${LINE} stroke-width="1.8"/><path d="M6.8 9V6.4a3.2 3.2 0 0 1 6.1-1.4" ${LINE} stroke-width="1.8"/><circle cx="10" cy="13.2" r="1.2" fill="currentColor"/>`,
    clip: `<rect x="2.5" y="8" width="15" height="9" rx="2" ${LINE} stroke-width="1.8"/><path d="M2.8 8l13.6-3.6M6.6 7l1.6-3.3M11 5.8l1.6-3.3" ${LINE} stroke-width="1.6"/>`,
    marker: `<path d="M5 17.5V3h10.5l-2.6 3.9 2.6 3.9H5" ${LINE} stroke-width="1.8"/>`,
    ad: `<path d="M3 8v4h2.8l6.2 4.2V3.8L5.8 8z" ${LINE} stroke-width="1.8"/><path d="M14.8 7.2a3.6 3.6 0 0 1 0 5.6M16.8 5a6.6 6.6 0 0 1 0 10" ${LINE} stroke-width="1.6"/>`,
    clear: `<path d="M4.5 3.5h11A1.5 1.5 0 0 1 17 5v7a1.5 1.5 0 0 1-1.5 1.5H9.5L5.5 17v-3.5h-1A1.5 1.5 0 0 1 3 12V5a1.5 1.5 0 0 1 1.5-1.5z" ${LINE} stroke-width="1.7"/><path d="M8 6.6l4 4M12 6.6l-4 4" ${LINE} stroke-width="1.7"/>`,
    back: `<path d="M12.5 4l-6 6 6 6" ${LINE} stroke-width="2.2"/>`,
    next: `<path d="M7.5 4l6 6-6 6" ${LINE} stroke-width="2.2"/>`,
    out: `<path d="M8.5 4H5.5A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16h9a1.5 1.5 0 0 0 1.5-1.5v-3M11.5 4H16v4.5M16 4l-7 7" ${LINE} stroke-width="1.7"/>`,
    lock: `<rect x="4.5" y="9" width="11" height="8" rx="2" ${LINE} stroke-width="1.8"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9" ${LINE} stroke-width="1.8"/>`,
    warn: `<path d="M10 5.5v5.5" ${LINE} stroke-width="2.4"/><circle cx="10" cy="14.6" r="1.4" fill="currentColor"/>`,
    plus: `<path d="M10 4.5v11M4.5 10h11" ${LINE} stroke-width="2.2"/>`,
  };
  // ===== Mod tools' own icons (Alex, 2026-12-28: "none of the icons match") ================
  // One set for the whole panel, in one color: the middle set, thin outlines whose corners
  // and curves go in small square steps on a 24 grid, like the streamer's dock (STEP_ICON) and
  // the dashboard's 12-27 icons (heart, star, flame, people, sword, chat and the scissors are
  // its own drawings). Tiny marks (an arrow, a tick, a cross) are plain thin lines.
  const HQ_CHAT = "M4 3h16v1h1v12h-1v1H9.5v1.5H8V20H6v-3H4v-1H3V4h1z";
  const HQ_RING = "M12 3 L15.75 3 L15.75 4.5 L17.25 4.5 L17.25 6 L18.75 6 L18.75 7.5 L21 7.5 L21 16.5 L18.75 16.5 L18.75 18 L17.25 18 L17.25 19.5 L15.75 19.5 L15.75 21 L12 21 L8.25 21 L8.25 19.5 L6.75 19.5 L6.75 18 L5.25 18 L5.25 16.5 L3 16.5 L3 7.5 L5.25 7.5 L5.25 6 L6.75 6 L6.75 4.5 L8.25 4.5 L8.25 3 L12 3z";
  const HQ_SHIELD = "M10.5 2.5h3V4h3v1.5h3V12H18v3h-1.5v1.5H15V18h-1.5v3h-3v-3H9v-1.5H7.5V15H6v-3H4.5V5.5h3V4h3z";
  const HQ_ICON = {
    // Stream
    info: '<path d="M3 7h18v1h1v11h-1v1H3v-1H2V8h1zM8 3l4 4 4-4"/>', // a TV with its aerial
    poll: '<path d="M3.5 4.5h10V8h-10zM3.5 10.25h17v3.5h-17zM3.5 16h7v3.5h-7z"/>',
    pred: '<path d="M9.5 3h5v1.5H16V6h1.5v1.5H19v5h-1.5V14H16v1.5h-1.5V17h-5v-1.5H8V14H6.5v-1.5H5v-5h1.5V6H8V4.5h1.5zM6.5 21h11M9 17.5V21M15 17.5V21M9.5 9V7.5H11"/>', // a crystal ball
    raid: '<path d="M3 12h15.5M12.5 6H14v1.5h1.5V9H17v1.5h1.5v3H17V15h-1.5v1.5H14V18h-1.5"/>',
    // Chat
    modes: '<path d="M3 7h8.5M15.5 7H21M3 17h3.5M10.5 17H21M11.5 5h4v4h-4zM6.5 15h4v4h-4z"/>',
    safety: `<path d="${HQ_SHIELD}M8.5 10.5V12H10v1.5h1.5V12H13v-1.5h1.5V9H16"/>`,
    shield: `<path d="${HQ_SHIELD}"/>`,
    announce: `<path d="${HQ_CHAT}M12 6v4.5M12 13v.5"/>`,
    held: `<path d="${HQ_CHAT}M10 7v6M14 7v6"/>`,
    clear: `<path d="${HQ_CHAT}M9.5 7.5l5 5M14.5 7.5l-5 5"/>`,
    // Viewers
    points: `<path d="${HQ_RING}M11 9.5h2V11h1.5v2H13v1.5h-2V13H9.5v-2H11z"/>`,
    vips: '<path d="M7.5 5.5h9V7H18v1.5h1.5v3H18V13h-1.5v1.5H15V16h-1.5v3h-3v-3H9v-1.5H7.5V13H6v-1.5H4.5v-3H6V7h1.5zM4.5 10h15"/>', // a gem
    unbans: '<path d="M5 11h14v9.5H5zM8 11V6.5h1.5V5H11V3.5h3V5h1.5v1.5H17V8M11.25 14.5h1.5V17h-1.5z"/>', // a lock left open
    lock: '<path d="M5 11h14v9.5H5zM8 11V6.5h1.5V5H11V3.5h2V5h1.5v1.5H16V11"/>',
    // The keys and the ads strip
    clip: '<path d="M3 3L9 3L9 9L3 9zM3 15L9 15L9 21L3 21zM20.5 4 8.1 15.9M14.5 14.5l6 5.5M8.1 8.1 12 12"/>',
    marker: '<path d="M6 21.5V3h12.5v1.5H17V6h-1.5v2H17v1.5h1.5V11H6"/>',
    ad: '<path d="M3 5h18v1h1v12h-1v1H3v-1H2V6h1zM10 8.5v7h1.5v-1H13v-1h1.5v-3H13v-1h-1.5v-1z"/>', // a screen with a play mark
    // StreamSpace's own
    shout: '<path d="M3 9.5h4V8h2V6.5h2V5h2.5v14H11v-1.5H9V16H7v-1.5H3zM17 9.5v5M20 7v10"/>', // a megaphone
    gift: '<path d="M3.5 8.5h17V12h-1v8.5h-15V12h-1zM12 8.5v12M12 8.5H8.5V7H7V4.5h1.5v-1H10V5h1v1.5h1zM12 8.5h3.5V7H17V4.5h-1.5v-1H14V5h-1v1.5h-1z"/>',
    // What happened (the feed)
    sword: '<path d="M19.5 9L19.5 10.5L18 10.5L18 12L15 12L15 13.5L13.5 13.5L13.5 15L15 15L15 19.5L12 19.5L12 16.5L10.5 16.5L10.5 18L7.5 18L7.5 21L6 21L6 22.5L1.5 22.5L1.5 18L4.5 18L4.5 16.5L7.5 16.5L7.5 15L6 15L6 13.5L4.5 13.5L4.5 12L3 12L3 9L6 9L6 10.5L7.5 10.5L7.5 12L9 12L9 9L10.5 9L10.5 7.5L12 7.5L12 4.5L13.5 4.5L13.5 3L15 3L15 1.5L22.5 1.5L22.5 9z"/>',
    heart: '<path d="M7 4h3v1h1v1h2V5h1V4h3v1h2v1h1v2h1v3h-1v2h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-2v-1h-1v-1H9v-1H8v-1H7v-1H6v-1H5v-1H4v-2H3V8h1V6h1V5h2z"/>',
    star: '<path d="M10.5 4.5L13.5 4.5L13.5 7.5L15 7.5L15 9L21 9L21 10.5L19.5 10.5L19.5 12L18 12L18 13.5L16.5 13.5L16.5 18L18 18L18 21L16.5 21L16.5 19.5L15 19.5L15 18L9 18L9 19.5L7.5 19.5L7.5 21L6 21L6 18L7.5 18L7.5 13.5L6 13.5L6 12L4.5 12L4.5 10.5L3 10.5L3 9L9 9L9 7.5L10.5 7.5z"/>',
    bits: '<path d="M11 3h2v1.5h1V6h1v1.5h1V9h1v1.5h1V12h1v3h-1.5v1.5H16V18h-1.5v1.5h-5V18H8v-1.5H6.5V15H5v-3h1v-1.5h1V9h1V7.5h1V6h1V4.5h1z"/>',
    people: '<path d="M8 3.8h3v1h1.5v6H11v1H8v-1H6.5v-6H8zM2 20.5v-2h1V17h1.5v-1H6v-1h7v1h1.5v1H16v1.5h1v2M15.5 3.8H17v1h1.5v6H17v1h-1.5M18.5 15h1v1h1v1.5H22v3"/>',
    flame: '<path d="M10.5 3L13.5 3L13.5 4.5L15 4.5L15 7.5L16.5 7.5L16.5 10.5L18 10.5L18 12L19.5 12L19.5 18L18 18L18 19.5L16.5 19.5L16.5 21L7.5 21L7.5 19.5L6 19.5L6 18L4.5 18L4.5 12L6 12L6 10.5L7.5 10.5L7.5 12L10.5 12z"/>',
    // Small marks: plain thin lines
    next: '<path d="M9 5.5l6.5 6.5L9 18.5"/>',
    out: '<path d="M10 5H5v14h14v-5M14 4h6v6M20 4l-9 9"/>',
    warn: '<path d="M12 5v8.5M12 17v1"/>',
    tick: '<path d="M5 12.5 10 17.5 19.5 7"/>',
  };
  const hqi = (name, size = 18) => `<svg class="hq-ico" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${HQ_ICON[name] || ""}</svg>`;
  let hqOn = false; // true while Mod tools is being drawn: its buttons take their icons from HQ_ICON
  // Every tool: its row's name, its group and one line on what it's for (the row's tip);
  // `can` is the permission (from the streamer's dock) it needs. One accent for all of them
  // (dock.css): only what's live, what's a warning and what's paid has a color of its own.
  const SS_GROUP = "StreamSpace";
  const TOOL_DEFS = [
    { k: "info", name: "Stream info", grp: "Stream", can: "info", say: () => "Title and category, and a marker with a note.", make: streamTools },
    { k: "poll", name: "Poll", grp: "Stream", can: "polls", say: () => "Ask chat a question. Votes come in live.", make: pollTools },
    { k: "pred", name: "Prediction", grp: "Stream", can: "preds", say: () => "Chat bets channel points on what happens next.", make: predTools },
    { k: "raid", name: "Raid", grp: "Stream", can: "raid", say: (o) => `Send everyone watching to another channel. ${o} OKs it first.`, make: raidTools },
    { k: "modes", name: "Chat modes", grp: "Chat", can: "modes", say: () => "Slow mode, followers only, emote only and more.", make: modeTools },
    { k: "safety", name: "Chat safety", grp: "Chat", can: "automod", say: () => "Shield Mode, AutoMod and blocked words.", make: safetyTools },
    { k: "announce", name: "Announcement", grp: "Chat", can: "announce", say: () => "A highlighted message in chat.", make: announceTools },
    { k: "points", name: "Channel points", grp: "Viewers", can: "points", say: () => "Recent redemptions: refund them or mark them done.", make: pointsTools },
    { k: "vips", name: "VIPs", grp: "Viewers", can: "vips", say: () => "Give someone VIP, or take it away.", make: vipTools },
    { k: "unbans", name: "Unban requests", grp: "Viewers", can: "unbans", say: () => "People asking to be let back into chat.", make: unbanTools },
    { k: "shout", name: "Shout out", grp: SS_GROUP, can: "shoutout", say: () => "Send a Twitch shout out, with whoever raided in one tap away.", make: shoutTools },
    { k: "gift", name: "Gift a sub", grp: SS_GROUP, paid: true, say: () => "Open someone's card on Twitch to gift them a sub.", make: giftTools },
  ];
  const TOOL_GROUPS = ["Stream", "Chat", "Viewers", SS_GROUP];
  const toolDef = (k) => TOOL_DEFS.find((t) => t.k === k);
  let toolsPage = ""; // "" every row folded, else the open tool's k (one open at a time)
  let toolsPageAt = 0; // when it opened (it drops down once, not on every redraw)
  function openTool(k) {
    // Keep the row that was tapped exactly where it is on screen, even when another row
    // above it folds away, so nothing jumps. Only a row that's off screen (opened from
    // Happening now) is brought into view.
    const tapped = k || toolsPage;
    const head = () => main.querySelector(`.tools__acc[data-tool="${tapped}"] .tools__row`);
    const before = head()?.getBoundingClientRect().top;
    toolsPage = k;
    toolsPageAt = Date.now();
    toolSure = null;
    render();
    const h = head();
    if (!h) return;
    const after = h.getBoundingClientRect().top;
    if (before != null && before >= 0 && before < window.innerHeight) window.scrollBy(0, after - before);
    else if (k) h.scrollIntoView({ block: "start" });
  }
  // Esc folds the open tool back up.
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && view === "tools" && toolsPage && !e.defaultPrevented) openTool("");
  });
  // Time left on a poll or prediction counts down on its own, without redrawing the panel.
  setInterval(() => {
    if (view !== "tools") return;
    for (const t of main.querySelectorAll(".tools [data-ends]")) t.textContent = leftOf(Number(t.dataset.ends));
    for (const t of main.querySelectorAll(".tools [data-adto]")) t.textContent = adClock(Number(t.dataset.adto) - Date.now());
    // Shout out's two minutes: the block counts down, then it's ready again.
    const cool = main.querySelector(".tools [data-cool]");
    if (cool) {
      const left = Number(cool.dataset.cool) - Date.now();
      if (left <= 0) render();
      else cool.textContent = adClock(left);
    }
    for (const f of main.querySelectorAll(".tools [data-adfill]")) {
      const [a, b] = f.dataset.adfill.split("-").map(Number);
      f.style.width = `${Math.round(Math.min(1, Math.max(0, (Date.now() - a) / (b - a))) * 1000) / 10}%`;
    }
  }, 1000);

  // A button: its words, and maybe an icon before them. Busy, it shows a little spinner and
  // can't be pressed again until the dock answers.
  function tbtn(label, cls, run, o = {}) {
    const b = el("button", `tools__btn${cls ? ` ${cls}` : ""}`);
    b.type = o.submit ? "submit" : "button";
    if (o.icon) {
      const i = el("span", "tools__btnico");
      i.innerHTML = hqOn && HQ_ICON[o.icon] ? hqi(o.icon, o.size || 16) : svg(TI[o.icon], o.size || 16);
      b.append(i);
    }
    b.append(el("span", "tools__btnlabel", label));
    if (o.busy) {
      b.classList.add("tools__btn--busy");
      b.setAttribute("aria-busy", "true");
    }
    if (o.title) b.title = o.title;
    if (o.off || o.busy) b.disabled = true;
    if (run) b.addEventListener("click", run);
    return b;
  }
  const row = (cls, ...kids) => {
    const r = el("div", `tools__row${cls ? ` ${cls}` : ""}`);
    r.append(...kids.filter(Boolean));
    return r;
  };
  // A part of a tool's page: a small heading, then what's in it.
  const block = (label, ...kids) => {
    const b = el("div", "tools__block");
    if (label) b.append(el("h3", "tools__label", label));
    b.append(...kids.filter(Boolean));
    return b;
  };
  const disk = (def, size = "") => {
    const d = el("span", `tools__disk${size ? ` tools__disk--${size}` : ""}`);
    d.innerHTML = svg(TI[def.k], size === "sm" ? 16 : size === "lg" ? 24 : 22);
    return d;
  };
  // What's typed in Mod tools' boxes, kept while the panel redraws (data-key keeps the focus).
  const toolDrafts = {};
  let toolSure = null; // { key, at }: a button pressed once that wants a second press
  function draftInput(key, placeholder, max, start = "") {
    const i = el("input", "tools__field");
    i.placeholder = placeholder;
    i.value = toolDrafts[key] ?? start;
    i.dataset.key = key;
    i.autocomplete = "off";
    i.spellcheck = false;
    if (max) i.maxLength = max;
    i.addEventListener("input", () => (toolDrafts[key] = i.value));
    return i;
  }
  // Picking one of a few (how long a poll runs, an ad's length): tap a chip, no drop-down.
  function toolChips(key, options, def, label) {
    const box = el("div", "tools__pick");
    box.setAttribute("role", "radiogroup");
    if (label) box.setAttribute("aria-label", label);
    const cur = toolDrafts[key] ?? def;
    for (const [v, text] of options) {
      const b = el("button", "tools__pickbtn", text);
      b.type = "button";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(v === cur));
      b.addEventListener("click", () => {
        toolDrafts[key] = v;
        for (const x of box.children) x.setAttribute("aria-checked", String(x === b));
      });
      box.append(b);
    }
    return box;
  }
  const busyTool = (owner, a) => waitingOn(owner, (w) => w.a === a);
  const toolNo = (owner, text) => { toolSaid = { owner, text, ok: false, at: Date.now() }; render(); };
  // The dock's answer to the last thing asked of it, as a toast at the panel's bottom.
  function toolToast(owner) {
    if (!toolSaid || toolSaid.owner !== owner || Date.now() - toolSaid.at >= 15000) return null;
    const t = el("div", `tools__said${toolSaid.ok ? "" : " tools__said--no"}${Date.now() - toolSaid.at < 400 ? " tools__said--new" : ""}`);
    t.setAttribute("role", "status");
    const i = el("span", "tools__saidico");
    i.innerHTML = hqOn ? hqi(toolSaid.ok ? "tick" : "warn", 13) : svg(toolSaid.ok ? GLYPH.y : TI.warn, 13);
    t.append(i, el("span", "tools__saidtext", toolSaid.text));
    return t;
  }
  // A button that asks "Sure?" first (clearing chat, running an ad): press it again within 4 seconds.
  function sureButton(owner, key, label, sure, cls, run, o = {}) {
    const armed = toolSure?.key === key && Date.now() - toolSure.at < 4000;
    return tbtn(armed ? sure : label, `${cls}${armed ? " tools__btn--sure" : ""}`, () => {
      if (armed) { toolSure = null; run(); return; }
      toolSure = { key, at: Date.now() };
      render();
      setTimeout(() => toolSure?.key === key && Date.now() - toolSure.at >= 4000 && ((toolSure = null), render()), 4100);
    }, { ...o, title: armed ? "Press again to go ahead" : o.title });
  }
  const leftOf = (t) => { const s2 = Math.max(0, Math.round((t - Date.now()) / 1000)); return s2 >= 60 ? `${Math.floor(s2 / 60)}m ${s2 % 60}s left` : `${s2}s left`; };
  const timeLeft = (t) => {
    const x = el("span", "tools__left", leftOf(t));
    x.dataset.ends = String(t);
    return x;
  };
  const AD_LENS = [["30", "30s"], ["60", "1 min"], ["90", "90s"], ["120", "2 min"], ["180", "3 min"]];
  const adLen = () => Number(toolDrafts.adLen || 60);
  const adLenWords = () => ({ 30: "30s", 60: "1 min", 90: "90s", 120: "2 min", 180: "3 min" })[adLen()];

  // What a tool's icon says under it on the front page (and on its page's top right).
  function toolStatus(k, s, owner) {
    if (!s) return {};
    const m = s.modes || {};
    switch (k) {
      case "info": return s.live ? { text: "Live", live: true } : { text: "Offline" };
      case "poll": return s.poll ? { text: "Running", live: true } : {};
      case "pred": return s.pred ? { text: s.pred.status === "locked" ? "Locked" : "Running", live: true } : {};
      case "raid": return s.raid ? { text: "Raiding", live: true } : busyTool(owner, "raid") ? { text: "Asking…", live: true } : {};
      case "modes": { const on = [m.slow > 0, m.followers >= 0, m.emote, m.sub, m.unique].filter(Boolean).length; return on ? { text: `${on} on` } : {}; }
      case "safety": return s.shield ? { text: "Shield on", live: true } : s.automod != null ? { text: s.automod ? `AutoMod ${s.automod}` : "AutoMod off" } : {};
      case "shout": return (s.shoutAt || 0) + SHOUT_COOL_MS > Date.now() ? { text: "Cooling down" } : {};
      case "points": { const n = (s.reds || []).filter((r) => r.status === "unfulfilled").length; return n ? { text: `${n} new`, count: n } : {}; }
      case "unbans": return s.unbans?.length ? { text: `${s.unbans.length} waiting`, count: s.unbans.length } : {};
      default: return {};
    }
  }
  // What's going on right now that a mod may want to see or do something about.
  function happening(owner, s) {
    const out = [];
    if (!s) return out;
    const lead = (list, n) => { const top = [...list].sort((a, b) => n(b) - n(a))[0]; return top && n(top) > 0 ? top : null; };
    if (s.raid) out.push({ k: "raid", title: `Raiding ${s.raid.to}`, sub: [s.raid.by ? `Asked by ${s.raid.by}` : "On its way"] });
    else if (busyTool(owner, "raid")) out.push({ k: "raid", title: "A raid is waiting for an OK", sub: [`${owner} gets Raid / Not now in their dock`] });
    if (s.poll) {
      const top = lead(s.poll.choices, (c) => c.votes);
      out.push({ k: "poll", title: s.poll.title, sub: [top ? `${top.title} leads · ` : "Poll · ", timeLeft(s.poll.ends)] });
    }
    if (s.pred) {
      const top = lead(s.pred.outcomes, (o) => o.points);
      out.push({ k: "pred", title: s.pred.title, sub: s.pred.status === "locked" ? ["Locked: pick the winner"] : [top ? `${top.title} leads · ` : "Prediction · ", timeLeft(s.pred.locks)] });
    }
    const unbans = s.unbans || [];
    if (unbans.length) out.push({ k: "unbans", title: `${unbans.length} unban request${unbans.length > 1 ? "s" : ""}`, sub: [unbans.slice(0, 3).map((u) => u.user).join(", ")] });
    const fresh = (s.reds || []).filter((r) => r.status === "unfulfilled");
    if (fresh.length) out.push({ k: "points", title: `${fresh.length} new redemption${fresh.length > 1 ? "s" : ""}`, sub: [[...new Set(fresh.map((r) => r.title))].slice(0, 3).join(", ")] });
    return out;
  }

  function toolsPanel() {
    const owner = modOwner();
    const panel = el("div", "panel tools");
    const able = !!owner && (modLists?.modFor || []).includes(owner);
    if (!able || !conn(owner)?.mutual) {
      panel.append(toolsEmpty(...(!owner ? ["No stream yet", "Open a stream you mod for, and its tools show up here."]
        : !able ? [`You don't mod for ${owner}`, "Mod tools are for channels you mod. Open one of those streams."]
        : [`Add ${owner} first`, `Mod tools work once you and ${owner} have added each other.`])));
      return panel;
    }
    if (!(owner in toolsOf)) askTools(owner);
    // undefined: not heard yet; null: their dock isn't open. The relay doesn't say when a dock
    // closes, but it does say when they go offline, and then nothing here can run.
    const s = toolsOf[owner] && conn(owner)?.online === false ? null : toolsOf[owner];
    hqOn = true;
    try {
      panel.append(toolsHome(owner, s));
      const toast = toolToast(owner);
      if (toast) panel.append(toast);
    } finally {
      hqOn = false;
    }
    return panel;
  }
  function toolsEmpty(title, text) {
    const box = el("div", "tools__empty");
    const d = el("span", "tools__disk tools__disk--lg tools__disk--quiet");
    d.innerHTML = BAR_SWORD;
    box.append(d, el("h2", "tools__emptytitle", title), el("p", "tools__emptysay", text));
    return box;
  }
  // Their dock: open (all good), closed (nothing can run), or not heard from yet.
  function toolsNotice(s, owner) {
    if (s) return null;
    const n = el("div", `tools__notice${s === null ? " tools__notice--closed" : ""}`);
    n.setAttribute("role", "status");
    const words = el("div", "tools__noticewords");
    words.append(
      el("b", "", s === null ? `${owner}'s dock is closed` : `Reaching ${owner}'s dock…`),
      el("span", "", s === null ? "Mod tools run through the streamer's chat dock in OBS. Once it's open, everything here is ready." : "Asking what's going on in their channel."),
    );
    n.append(el("span", "tools__noticedot"), words);
    return n;
  }

  // ===== How the stream's going: one feed of what mods did, what happened on the channel
  // (follows, subs, gifted subs, bits, raids in, hype trains) and what chat redeemed, newest
  // first, from what the streamer's dock has seen since it opened. Tabs narrow it to one kind.
  // It shows the newest six; "Show all" opens the rest. (Alex, 2026-12-28: this and the mod
  // actions go at the top. It took the Mod log row's place.)
  const FEED_TABS = [["all", "All"], ["mod", "Mod actions"], ["act", "Activity"], ["red", "Redeems"]];
  const FEED_SHORT = 6;
  let feedTab = FEED_TABS.some(([k]) => k === get("toolsFeedTab", "all")) ? get("toolsFeedTab", "all") : "all";
  let feedWhole = false; // "Show all" pressed
  const ACT_ICON = { follow: "heart", sub: "star", resub: "star", gift: "gift", bits: "bits", raid: "people", hype: "flame", hypeend: "flame" };
  const ACT_SAY = {
    follow: () => "followed",
    sub: () => "subscribed",
    resub: (a) => `resubscribed${a.n > 1 ? ` (${a.n} months)` : ""}`,
    gift: (a) => (a.to ? `gifted a sub to ${a.to}` : `gifted ${a.n || 1} sub${a.n === 1 ? "" : "s"}`),
    bits: (a) => `cheered ${a.n.toLocaleString()} bit${a.n === 1 ? "" : "s"}`,
    raid: (a) => `raided with ${a.n.toLocaleString()}`,
    hype: () => "A Hype Train started",
    hypeend: (a) => `The Hype Train ended at level ${a.n || 1}`,
  };
  function streamSoFar(owner, s) {
    const sec = el("section", "tools__grp tools__sofar");
    sec.append(el("h3", "tools__grptitle", "How the stream's going"));
    if (!s) {
      sec.append(quiet(s === null ? `Mod actions, activity and redeems show here while ${owner}'s dock is open.` : "Checking…"));
      return sec;
    }
    const all = [
      ...(s.log || []).map((l) => ({ at: l.at, tab: "mod", icon: "sword", who: l.by, text: l.what })),
      ...(s.acts || []).map((a) => ({ at: a.at, tab: "act", icon: ACT_ICON[a.k] || "star", who: a.who, text: ACT_SAY[a.k]?.(a) || "", raider: a.k === "raid" ? a.who : "" })),
      ...(s.reds || []).map((r) => ({ at: r.at, tab: "red", icon: "points", who: r.user, text: `redeemed ${r.title}`, more: r.input, open: "points", state: r.status === "unfulfilled" ? "" : r.status === "canceled" ? "Refunded" : "Done" })),
    ].sort((a, b) => b.at - a.at);
    const tabs = el("div", "tools__tabs");
    tabs.setAttribute("role", "tablist");
    for (const [k, label] of FEED_TABS) {
      const n = k === "all" ? all.length : all.filter((x) => x.tab === k).length;
      const b = el("button", "tools__tab");
      b.type = "button";
      b.dataset.tab = k;
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(k === feedTab));
      b.append(el("span", "", label));
      if (n) b.append(el("b", "tools__tabnum", n > 99 ? "99+" : String(n)));
      b.addEventListener("click", () => {
        feedTab = k;
        feedWhole = false;
        put("toolsFeedTab", k);
        render();
      });
      tabs.append(b);
    }
    sec.append(tabs);
    const items = feedTab === "all" ? all : all.filter((x) => x.tab === feedTab);
    if (!items.length) {
      sec.append(quiet({
        all: "Quiet so far. What mods do, follows, subs, bits, raids and redeems show up here as they happen.",
        mod: "No mod actions yet. Bans, timeouts, deletes and mode changes show here, from every mod.",
        act: "No activity yet. Follows, subs, gifted subs, bits, raids and hype trains show here.",
        red: "No redeems yet.",
      }[feedTab]));
      return sec;
    }
    const list = el("ol", "tools__feed");
    for (const x of items.slice(0, feedWhole ? 60 : FEED_SHORT)) {
      const li = el("li", `tools__feedrow tools__feedrow--${x.tab}`);
      const ico = el("span", "tools__feedico");
      ico.innerHTML = hqi(x.icon, 15);
      const words = el("span", "tools__feedwords");
      if (x.who) {
        const who = el("b", "tools__feedwho", x.who);
        paintName(who, colorOf(x.who));
        words.append(who, document.createTextNode(` ${x.text}`));
      } else words.append(document.createTextNode(x.text));
      if (x.more) words.append(el("span", "tools__feedmore", ` “${x.more}”`));
      if (x.state) words.append(el("span", "tools__feedstate", ` · ${x.state}`));
      li.append(ico, words);
      // Someone who raided in: their name goes straight into Shout out, ready to send.
      if (x.raider && /^[a-z0-9_]{2,25}$/i.test(x.raider)) {
        const so = el("button", "tools__feedact", "Shout out");
        so.type = "button";
        so.title = `Put ${x.raider} in Shout out, ready to send`;
        so.addEventListener("click", () => {
          toolDrafts.hqShout = x.raider.toLowerCase();
          openTool("shout");
        });
        li.append(so);
      }
      if (x.open) {
        const go = el("button", "tools__feedact", "Open");
        go.type = "button";
        go.title = `Open ${toolDef(x.open).name}`;
        go.addEventListener("click", () => openTool(x.open));
        if (!x.state) li.append(go); // one still waiting: refund it or mark it done there
      }
      li.append(el("span", "tools__ago", agoShort(x.at)));
      list.append(li);
    }
    sec.append(list);
    if (items.length > FEED_SHORT) {
      const more = el("button", "tools__more", feedWhole ? "Show fewer" : `Show all ${Math.min(items.length, 60)}`);
      more.type = "button";
      more.addEventListener("click", () => {
        feedWhole = !feedWhole;
        render();
      });
      sec.append(more);
    }
    return sec;
  }

  // ===== Right now: what's waiting on a mod. A message AutoMod is holding is answered right
  // here (Allow or Deny); the rest open their tool.
  function rightNow(owner, s) {
    if (!s) return null;
    const rows = [];
    for (const h of s.held || []) {
      const item = el("div", "tools__held");
      item.dataset.id = h.id;
      const top = el("div", "tools__heldtop");
      const ico = el("span", "tools__nowico");
      ico.innerHTML = hqi("held", 16);
      top.append(ico, el("span", "tools__heldwhy", `AutoMod is holding a message${h.why && !/^automod$/i.test(h.why) ? ` (${h.why})` : ""}`), el("span", "tools__ago", agoShort(h.at)));
      const who = el("b", "tools__heldwho", h.user);
      paintName(who, colorOf(h.user));
      const words = el("div", "tools__heldwords");
      words.append(who, document.createTextNode(`: ${h.text}`));
      const busy = waitingOn(owner, (w) => w.a === "held" && w.x?.id === h.id);
      const acts = el("div", "tools__heldacts");
      acts.append(
        tbtn("Allow", "tools__btn--sm tools__btn--yes", () => sendTool(owner, "held", { id: h.id, ok: true }), { busy, title: "Let it through into chat" }),
        tbtn("Deny", "tools__btn--sm", () => sendTool(owner, "held", { id: h.id, ok: false }), { off: busy, title: "Keep it out of chat" }),
      );
      item.append(top, words, acts);
      rows.push(item);
    }
    for (const h of happening(owner, s)) {
      const def = toolDef(h.k);
      const b = el("button", "tools__nowrow");
      b.type = "button";
      const ico = el("span", "tools__nowico");
      ico.innerHTML = hqi(h.k, 16);
      const w = el("span", "tools__nowwords");
      const sub = el("span", "tools__nowsub");
      sub.append(...h.sub);
      w.append(el("span", "tools__nowtitle", h.title), sub);
      const go = el("span", "tools__nowgo");
      go.innerHTML = hqi("next", 13);
      b.append(ico, w, go);
      b.title = `Open ${def.name}`;
      b.addEventListener("click", () => openTool(h.k));
      rows.push(b);
    }
    if (!rows.length) return null;
    const sec = el("section", "tools__grp tools__grp--now");
    sec.append(el("h3", "tools__grptitle", "Right now"), ...rows);
    return sec;
  }

  // ===== The ads strip, above the one-tap keys =========================================

  // All about the channel's ads: when the next break is and how long it'll be, how many have
  // run this stream (and for how long in all), snoozes and pre-roll-free time, and Run now
  // with a length. The numbers come from the streamer's dock (ownchat.js asks Twitch).
  const adClock = (ms) => {
    const t = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = String(t % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`;
  };
  const adSpan = (sec) => {
    sec = Math.round(sec || 0);
    if (sec < 60) return `${sec}s`;
    const m = Math.floor(sec / 60), r = sec % 60;
    return r ? `${m} min ${r}s` : `${m} min`;
  };
  // Whether the Run ad fold in the Ads strip is open (kept across redraws).
  let adsRunOpen = false;
  function adsStrip(owner, s) {
    const box = el("section", "tools__ads");
    const head = el("div", "tools__adshead");
    const ico = el("span", "tools__adsico");
    ico.innerHTML = hqi("ad", 15);
    head.append(ico, el("span", "tools__adstitle", "Ads"));
    box.append(head);
    if (!s) {
      box.append(el("p", "tools__adsquiet", s === null ? `Ad times show here once ${owner}'s dock is open.` : "Checking…"));
      return box;
    }
    const a = s.ad, now = Date.now(), live = !!s.live;
    const running = !!(a?.last && a.dur && now < a.last + a.dur * 1000);
    // The big line: running now, or the next one's countdown and length.
    const main = el("div", "tools__adsmain");
    const big = el("div", "tools__adsbig");
    const sub = [];
    let bar = null;
    if (running) {
      const end = a.last + a.dur * 1000;
      const t = el("b", "tools__adsnum", adClock(end - now));
      t.dataset.adto = String(end);
      big.append(el("span", "", "Ad break running · "), t, el("span", "", " left"));
      sub.push(`${adSpan(a.dur)} break`);
      bar = [a.last, end];
    } else if (a?.next > now) {
      const t = el("b", "tools__adsnum", adClock(a.next - now));
      t.dataset.adto = String(a.next);
      big.append(el("span", "", "Next ad in "), t);
      if (a.dur) sub.push(`${adSpan(a.dur)} long`);
      if (a.last) bar = [a.last + a.dur * 1000, a.next];
    } else if (!live) big.append(el("span", "", "Offline"));
    else if (!a) big.append(el("span", "", "Next ad: not shared yet"));
    else big.append(el("span", "", "No ad scheduled"));
    main.append(big);
    if (a && !running) sub.push(a.snoozes ? `${a.snoozes} snooze${a.snoozes === 1 ? "" : "s"} left` : a.refresh > now ? `no snoozes until ${clock(a.refresh)}` : "no snoozes left");
    if (a?.preroll > 0) sub.push(`pre-rolls off for ${adSpan(a.preroll)}`);
    if (!a && live) sub.push(`${owner} hasn't let Twitch share ad times yet (their dock asks once)`);
    if (!live) sub.push(`ad times show while ${owner} is live`);
    // This stream so far (how many, how long in all, when the last one was) sits on the same line.
    const subLine = el("div", "tools__adssub");
    if (sub.length) subLine.append(el("span", "", sub.join(" · ")));
    if (a && live) {
      const runs = a.runs || 0;
      const stat = (n, label) => { const x = el("span", "tools__adsstat"); x.append(el("b", "", n), el("span", "", label)); return x; };
      subLine.append(stat(String(runs), runs === 1 ? "ad run" : "ads run"), stat(runs ? adSpan(a.runSecs) : "0s", "of ads"));
      if (a.last) subLine.append(stat(running ? "now" : agoShort(a.last), running ? "last one" : "since the last"));
    }
    if (subLine.childNodes.length) main.append(subLine);
    box.append(main);
    if (bar) {
      const track = el("div", "tools__adsbar");
      const fill = el("div", `tools__adsfill${running ? " tools__adsfill--run" : ""}`);
      fill.dataset.adfill = `${bar[0]}-${bar[1]}`;
      fill.style.width = `${Math.round(Math.min(1, Math.max(0, (now - bar[0]) / (bar[1] - bar[0]))) * 1000) / 10}%`;
      track.append(fill);
      box.append(track);
    }
    // Run one now: a caret on the far right of the title row folds down the lengths and Run now
    // (it asks Sure? first).
    const fold = el("button", "tools__adsfold");
    fold.type = "button";
    fold.setAttribute("aria-expanded", String(adsRunOpen));
    fold.title = adsRunOpen ? "Hide Run ad" : "Run an ad break";
    fold.append(el("span", "", "Run ad"), el("span", `ask__caret${adsRunOpen ? " ask__caret--open" : ""}`));
    head.append(fold);
    const run = el("div", "tools__adsrun");
    run.hidden = !adsRunOpen;
    fold.addEventListener("click", () => {
      adsRunOpen = !adsRunOpen;
      run.hidden = !adsRunOpen;
      fold.setAttribute("aria-expanded", String(adsRunOpen));
      fold.title = adsRunOpen ? "Hide Run ad" : "Run an ad break";
      fold.lastChild.classList.toggle("ask__caret--open", adsRunOpen);
    });
    run.append(
      toolChips("adLen", AD_LENS, "60", "Ad length"),
      sureButton(owner, "adstrip", "Run now", "Sure?", "tools__adsgo", () => sendTool(owner, "commercial", { length: adLen() }), { icon: "ad", size: 13, busy: busyTool(owner, "commercial"), off: !live || running, title: !live ? `Ads work while ${owner} is live` : running ? "An ad break is running now" : "Start an ad break now, this long" }),
    );
    box.append(run);
    return box;
  }

  // The page, top to bottom (Alex, 2026-12-28: "mod HQ for what's going on and what you need
  // to do quickly"): whose channel and what's on; the stream's numbers; what's waiting on a
  // mod right now; how the stream's going (mod actions, activity, redeems); ads and the
  // one-tap keys; every tool as a row that folds open; then StreamSpace's own two.
  function toolsHome(owner, s) {
    const home = el("div", "tools__home");
    // Whose tools: their picture (a red ring while live), their name, how long they've been
    // live and whether their dock is open. Live viewers are in the numbers row, once.
    const head = el("header", "tools__head");
    const live = s ? !!s.live : streaming(owner);
    const face = el("span", `tools__face${live ? " tools__face--live" : ""}`);
    if (pics[owner]) {
      const img = el("img", "tools__pic");
      img.src = pics[owner];
      img.alt = "";
      face.append(img);
    } else face.append(el("span", "tools__pic tools__pic--letter", owner[0].toUpperCase()));
    const words = el("div", "tools__headwords");
    const name = el("div", "tools__for", owner);
    paintName(name, colorOf(owner));
    const states = el("div", "tools__states");
    const began = liveOf[owner]?.started;
    const mins = live && began ? Math.max(0, Math.round((Date.now() - began) / 60000)) : 0;
    const up = !mins ? "" : mins >= 60 ? ` · ${Math.floor(mins / 60)}h ${mins % 60}m` : ` · ${mins}m`;
    states.append(
      el("span", `tools__state${live ? " tools__state--live" : ""}`, live ? `Live${up}` : "Offline"),
      el("span", `tools__state${s ? " tools__state--on" : s === null ? " tools__state--off" : ""}`, s ? "Dock open" : s === null ? "Dock closed" : "Checking…"),
    );
    states.firstChild.title = live ? `${owner} is live` : `${owner} isn't live`;
    states.lastChild.title = s ? `${owner}'s chat dock is open, so these work` : `These work while ${owner}'s chat dock is open in OBS`;
    words.append(name, states);
    const eyebrow = el("div", "tools__eyebrow");
    const sword = el("span", "tools__sword");
    sword.innerHTML = BAR_SWORD;
    eyebrow.append(sword, el("span", "", "Mod tools"));
    head.append(face, words, eyebrow);
    home.append(head);
    // What's on: the category and the title, one quiet line. A click opens Stream info.
    if (s?.info && (s.info.game || s.info.title)) {
      const on = el("button", "tools__onair");
      on.type = "button";
      on.title = "Change the title or category";
      if (s.info.game) on.append(el("b", "tools__onairgame", s.info.game));
      if (s.info.title) on.append(el("span", "tools__onairtitle", s.info.title));
      on.addEventListener("click", () => openTool("info"));
      home.append(on);
    }
    const notice = toolsNotice(s, owner);
    if (notice) home.append(notice);
    // The stream's numbers, the same row the streamer has above their chat.
    const nums = modStats(owner);
    nums.classList.add("tools__nums");
    home.append(nums);

    const now = rightNow(owner, s);
    if (now) home.append(now);
    home.append(streamSoFar(owner, s));

    // One tap (two where it's hard to take back): what a mod reaches for mid-stream. Run ad is
    // in the Ads strip above them.
    const off = !s?.live;
    const shield = !!s?.shield;
    const quick = el("div", "tools__quick");
    quick.append(
      tbtn("Clip", "tools__key", () => sendTool(owner, "clip", {}), { icon: "clip", size: 18, busy: busyTool(owner, "clip"), off: !s || off, title: off ? `Clips work while ${owner} is live` : "Clip the last 30 seconds" }),
      tbtn("Marker", "tools__key", () => sendTool(owner, "marker", { note: "" }), { icon: "marker", size: 18, busy: busyTool(owner, "marker"), off: !s || off, title: off ? `Markers work while ${owner} is live` : "Mark this moment in the past broadcast, so it's easy to find later" }),
      sureButton(owner, "shield", shield ? "Shield on" : "Shield", "Sure?", `tools__key${shield ? " tools__key--lit" : ""}`, () => sendTool(owner, "shield", { on: !shield }), { icon: "shield", size: 18, busy: busyTool(owner, "shield"), off: !s, title: shield ? "Shield Mode is on. Press twice to turn it off." : `Shield Mode: lock chat down fast, the way ${owner} set it up on Twitch. Press twice.` }),
      sureButton(owner, "clear", "Clear chat", "Sure?", "tools__key", () => sendTool(owner, "clear", {}), { icon: "clear", size: 18, busy: busyTool(owner, "clear"), off: !s, title: "Wipe every message in chat. Press twice." }),
    );
    home.append(adsStrip(owner, s), quick);

    // Every tool as a full-width row, in Stream / Chat / Viewers groups. Tap a row and the
    // tool drops down under it; tap again (or Esc) to fold it back up. One open at a time.
    // StreamSpace's own (shout out, gift a sub) are a group of their own at the end, marked
    // off with the StreamSpace mark; Gift a sub keeps its own color and its own name box.
    for (const g of TOOL_GROUPS) {
      const ours = g === SS_GROUP;
      const grp = el("section", `tools__grp tools__accs${ours ? " tools__ss" : ""}`);
      const title = el("h3", "tools__grptitle");
      if (ours) {
        const m = el("span", "tools__ssmark");
        m.innerHTML = SS_MARK;
        title.append(m, el("span", "", "StreamSpace exclusives"));
      } else title.textContent = g;
      grp.append(title);
      for (const def of TOOL_DEFS.filter((t) => t.grp === g)) grp.append(toolRow(def, owner, s));
      home.append(grp);
    }
    return home;
  }

  // One tool's row: its icon, name and what's going on, folding open to the tool itself.
  function toolRow(def, owner, s) {
    const open = toolsPage === def.k;
    const st = toolStatus(def.k, s, owner);
    const acc = el("div", `tools__acc${open ? " tools__acc--open" : ""}${st.live ? " tools__acc--live" : ""}${def.paid ? " tools__acc--paid" : ""}`);
    acc.dataset.tool = def.k;
    const head = el("button", "tools__row");
    head.type = "button";
    head.setAttribute("aria-expanded", String(open));
    head.title = open ? `Fold ${def.name} away` : `${def.name}: ${def.say(owner)}`;
    const ico = el("span", "tools__padico");
    ico.innerHTML = hqi(def.k, 18);
    head.append(ico, el("span", "tools__rowname", def.name));
    if (st.count) head.append(el("span", "tools__rowcount", st.count > 9 ? "9+" : String(st.count)));
    else if (st.text) head.append(el("span", `tools__pill${st.live ? " tools__pill--live" : ""}`, st.text));
    const chev = el("span", "tools__chev");
    chev.innerHTML = hqi("next", 13);
    head.append(chev);
    head.addEventListener("click", () => openTool(open ? "" : def.k));
    acc.append(head);
    if (!open) return acc;
    // It drops open once. A redraw part way through (the dock answering) picks the
    // animation up where it was instead of starting it again.
    const since = Date.now() - toolsPageAt;
    const body = el("div", `tools__accbody${since < 300 ? " tools__accbody--new" : ""}`);
    if (since < 300) {
      body.style.animationDelay = `-${since}ms`;
      body.addEventListener("animationend", (e) => e.target === body && body.classList.remove("tools__accbody--new"));
    }
    const inner = el("div", "tools__accin");
    body.append(inner);
    if (s && s.can && def.can && s.can[def.can] === false) {
      const hint = el("p", "tools__hint");
      const i = el("span", "tools__hintico");
      i.innerHTML = hqi("lock", 14);
      hint.append(i, document.createTextNode(`${owner} hasn't allowed this one yet. Trying it asks them to, in their dock.`));
      inner.append(hint);
    }
    inner.append(def.make(owner, s));
    acc.append(body);
    return acc;
  }
  const toolBody = () => el("div", "tools__body");
  const quiet = (text) => el("p", "tools__none", text);
  // A box that ends in what it does: the field, then a block as tall as the box with the word
  // on it, flush right, all of it a button (the Send block, Alex 2026-12-24). No loose buttons
  // under a box.
  function sendRow(cls, field, label, o = {}) {
    const form = el("form", `tools__send sendrow${cls ? ` ${cls}` : ""}`);
    const go = el("button", `sendbtn tools__go${o.busy ? " tools__go--busy" : ""}`, label);
    go.type = "submit";
    if (o.title) go.title = o.title;
    if (o.busy) go.setAttribute("aria-busy", "true");
    go.disabled = !!(o.off || o.busy);
    form.append(field, go);
    return form;
  }
  // A Twitch name box: the @, then the box, with Twitch's suggestions under it as you type.
  function atBox(key, placeholder) {
    const at = el("label", "tools__at");
    const i = draftInput(key, placeholder, 25);
    i.setAttribute("aria-label", placeholder);
    at.append(el("span", "tools__atsign", "@"), categoryPicker(i, null, searchUsers, "users"));
    return at;
  }
  const draftName = (key) => {
    const name = String(toolDrafts[key] || "").trim().replace(/^@/, "").toLowerCase();
    return /^[a-z0-9_]{2,25}$/.test(name) ? name : "";
  };

  function streamTools(owner, s) {
    const body = toolBody();
    const off = !s?.live;
    const info = s?.info || {};
    // Changed and now showing: the boxes go back to following what's on Twitch.
    if (toolDrafts.infoTitle === info.title) delete toolDrafts.infoTitle;
    if (toolDrafts.infoGame === info.game) delete toolDrafts.infoGame;
    // Title and category: the boxes start with what it says now; Save sends what changed.
    const form = el("form", "tools__block tools__stack");
    const title = draftInput("infoTitle", "Stream title", 140, info.title || "");
    const game = draftInput("infoGame", "Category, like Just Chatting", 100, info.game || "");
    const busy = busyTool(owner, "info");
    const save = tbtn("Save changes", "tools__btn--main", null, { submit: true, busy, off: !s });
    const changed = () => (!!title.value.trim() && title.value.trim() !== (info.title || "")) || (!!game.value.trim() && game.value.trim() !== (info.game || ""));
    const sync = () => (save.disabled = !s || busy || !changed());
    title.addEventListener("input", sync);
    game.addEventListener("input", sync);
    sync();
    form.append(el("h3", "tools__label", "Title"), title, el("h3", "tools__label", "Category"), categoryPicker(game, sync), save);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const x = {};
      const t = title.value.trim(), g = game.value.trim();
      if (t && t !== (info.title || "")) x.title = t;
      if (g && g !== (info.game || "")) x.game = g;
      if (!x.title && !x.game) return toolNo(owner, "Change the title or category first.");
      sendTool(owner, "info", x);
    });
    body.append(form);
    // A marker with a note (the Marker key up top drops a bare one). Clips and ads have their
    // own key and strip up top, so they aren't here a second time.
    const mark = sendRow("", draftInput("markNote", "What just happened", 140), "Mark", { busy: busyTool(owner, "marker"), off: !s || off, title: off ? `Markers work while ${owner} is live` : "Mark this moment in the past broadcast, with this note" });
    mark.addEventListener("submit", (e) => {
      e.preventDefault();
      sendTool(owner, "marker", { note: toolDrafts.markNote || "" });
      toolDrafts.markNote = "";
    });
    body.append(block("Marker with a note", mark));
    return body;
  }

  // Category suggestions from Twitch under the Category box, as you type (Twitch's category
  // search, with your own sign-in: any signed-in account may search). Each shows its box art;
  // click one (or arrow down to it and press Enter) to fill the box with its exact name. The
  // streamer's side then picks that exact category (ownchat.js). The playground and the
  // automatic tests have no real sign-in, so they search a short built-in list instead.
  const PRETEND_CATEGORIES = ["Just Chatting", "Art", "Music", "Baldur's Gate 3", "Minecraft", "Fortnite", "Grand Theft Auto V", "League of Legends", "Valorant", "The Sims 4", "Stardew Valley", "Hollow Knight: Silksong", "Software and Game Development", "Talk Shows & Podcasts", "Games + Demos", "I'm Only Sleeping"];
  const categoryCache = new Map(); // query -> [{ id, name, art }]
  async function searchCategories(q) {
    const key = q.toLowerCase();
    if (categoryCache.has(key)) return categoryCache.get(key);
    let list;
    if (DEV || DEMO || SANDBOX) {
      list = PRETEND_CATEGORIES.filter((n) => n.toLowerCase().includes(key)).slice(0, 8).map((name) => ({ id: name, name, art: "" }));
    } else {
      const r = await helix(`/search/categories?query=${encodeURIComponent(q)}&first=8`);
      if (!r.ok) throw new Error("search failed");
      list = ((await r.json()).data || []).map((g) => ({ id: g.id, name: g.name, art: (g.box_art_url || "").replace("{width}", "52").replace("{height}", "70").replace(/-\d+x\d+(\.\w+)$/, "-52x70$1") }));
    }
    categoryCache.set(key, list);
    if (categoryCache.size > 80) categoryCache.delete(categoryCache.keys().next().value);
    return list;
  }
  // Name suggestions from Twitch under a name box, as you type: the account with exactly that
  // name (Twitch's users) first, then Twitch's channel search, each with its picture. Asked
  // straight from this browser with your own sign-in; nothing goes through the relay and
  // nothing is kept past this page. Picking one fills the box with the exact login.
  const PRETEND_USERS = ["tallglassofwasps", "techbuddy", "romansempiretv", "blazemod420", "lump", "dampeyes", "oh_manny", "sunchaser", "newviewer42", "streamer", "mod1", "mod2", "mod3"];
  const userCache = new Map(); // what was typed -> [{ name, label, art, sub }]
  async function searchUsers(typed) {
    const q = String(typed || "").trim().replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9_]{2,25}$/.test(q)) return [];
    if (userCache.has(q)) return userCache.get(q);
    let list = [];
    if (DEV || DEMO || SANDBOX) {
      list = PRETEND_USERS.filter((n) => n.includes(q)).map((name) => ({ name, label: name, art: "" }));
    } else {
      const [exact, found] = await Promise.all([
        helix(`/users?login=${encodeURIComponent(q)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        helix(`/search/channels?query=${encodeURIComponent(q)}&first=10`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (!exact && !found) throw new Error("search failed");
      for (const u of exact?.data || []) list.push({ name: u.login, label: u.display_name || u.login, art: u.profile_image_url || "" });
      for (const c of found?.data || []) list.push({ name: c.broadcaster_login, label: c.display_name || c.broadcaster_login, art: c.thumbnail_url || "", sub: c.is_live ? "Live" : "" });
    }
    // The live mark from the channel search wins over the plain exact match; one row each.
    const seen = new Map();
    for (const u of list) if (u.name && (!seen.has(u.name) || u.sub)) seen.set(u.name, { ...seen.get(u.name), ...u });
    const rank = (u) => (u.name === q ? 0 : u.name.startsWith(q) ? 1 : 2);
    list = [...seen.values()].sort((a, b) => rank(a) - rank(b)).slice(0, 8);
    userCache.set(q, list);
    if (userCache.size > 80) userCache.delete(userCache.keys().next().value);
    return list;
  }
  function categoryPicker(input, onPick, search = searchCategories, kind = "") {
    const wrap = el("div", "tools__suggestwrap");
    const menu = el("div", `tools__suggest${kind ? ` tools__suggest--${kind}` : ""}`);
    menu.setAttribute("role", "listbox");
    menu.hidden = true;
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    wrap.append(input, menu);
    let items = [];
    let at = -1;
    let timer = 0;
    let asked = "";
    const close = () => { menu.hidden = true; at = -1; input.setAttribute("aria-expanded", "false"); };
    const light = () => [...menu.children].forEach((c, i) => c.classList.toggle("tools__suggest-item--on", i === at));
    const pick = (g) => {
      input.value = g.name;
      toolDrafts[input.dataset.key] = g.name;
      close();
      onPick?.();
    };
    const draw = () => {
      menu.textContent = "";
      at = -1;
      for (const g of items) {
        const b = el("button", "tools__suggest-item");
        b.type = "button";
        b.setAttribute("role", "option");
        const art = el("span", "tools__suggest-art");
        if (g.art) {
          const img = el("img");
          img.alt = "";
          img.loading = "lazy";
          img.src = g.art;
          art.append(img);
        }
        b.append(art, el("span", "tools__suggest-name", g.label || g.name));
        if (g.sub) b.append(el("span", "tools__suggest-sub", g.sub));
        b.addEventListener("mousedown", (e) => e.preventDefault()); // keep the box's focus
        b.addEventListener("click", () => pick(g));
        menu.append(b);
      }
      menu.hidden = !items.length;
      input.setAttribute("aria-expanded", String(!menu.hidden));
    };
    const ask = () => {
      const q = input.value.trim();
      clearTimeout(timer);
      if (q.length < 2) { items = []; return close(); }
      timer = setTimeout(async () => {
        asked = q;
        let list = [];
        try { list = await search(q); } catch {}
        if (asked !== q || input.value.trim() !== q || document.activeElement !== input) return;
        // Already exactly what's typed, and the only one: nothing to suggest.
        items = list.length === 1 && list[0].name === q && !kind ? [] : list;
        draw();
      }, 220);
    };
    input.addEventListener("input", ask);
    input.addEventListener("focus", ask);
    input.addEventListener("blur", () => setTimeout(close, 120));
    input.addEventListener("keydown", (e) => {
      if (menu.hidden || !items.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        // -1 is the box itself; past either end wraps round through it.
        if (e.key === "ArrowDown") at = at + 1 >= items.length ? -1 : at + 1;
        else at = at - 1 < -1 ? items.length - 1 : at - 1;
        light();
      } else if (e.key === "Enter" && at >= 0) {
        e.preventDefault(); // pick it, don't save yet
        pick(items[at]);
      } else if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    });
    return wrap;
  }

  // Up to five boxes for a poll's choices or a prediction's outcomes: the next one shows once
  // the last is filled in.
  function choiceInputs(prefix, max, word) {
    const box = el("div", "tools__stack tools__stack--tight");
    for (let i = 1; i <= max; i++) {
      if (i > 2 && !(toolDrafts[`${prefix}${i - 1}`] || "").trim()) break;
      const inp = draftInput(`${prefix}${i}`, i > 2 ? `${word} ${i} (optional)` : `${word} ${i}`, 25);
      if (i >= 2) inp.addEventListener("input", () => { const shown = box.childElementCount; if (inp.value.trim() && i === shown && i < max) render(); });
      box.append(inp);
    }
    return box;
  }
  const choicesOf = (prefix, max) => Array.from({ length: max }, (_, i) => (toolDrafts[`${prefix}${i + 1}`] || "").trim()).filter(Boolean);
  const clearDrafts = (...keys) => keys.forEach((k) => Object.keys(toolDrafts).filter((d) => d.startsWith(k)).forEach((d) => delete toolDrafts[d]));
  // Results as bars: the one ahead is lit.
  function resultBars(items, count, label, extra) {
    const total = items.reduce((n, x) => n + count(x), 0);
    const best = Math.max(0, ...items.map(count));
    const list = el("div", "tools__bars");
    for (const x of items) {
      const pct = total ? Math.round((count(x) / total) * 100) : 0;
      const bar = el("div", `tools__bar${total && count(x) === best ? " tools__bar--lead" : ""}`);
      bar.style.setProperty("--pct", `${pct}%`);
      const words = el("span", "tools__barwords");
      words.append(el("span", "tools__barname", x.title), el("span", "tools__barnum", label(x, pct)));
      bar.append(words);
      const more = extra?.(x);
      if (more) bar.append(more);
      list.append(bar);
    }
    return list;
  }

  function pollTools(owner, s) {
    const body = toolBody();
    const p = s?.poll;
    if (p) {
      const total = p.choices.reduce((n, c) => n + c.votes, 0);
      const end = tbtn("End poll", "tools__btn--warn", () => sendTool(owner, "endpoll", { id: p.id }), { busy: busyTool(owner, "endpoll") });
      body.append(block("Running now",
        el("p", "tools__q", p.title),
        resultBars(p.choices, (c) => c.votes, (c, pct) => `${pct}% · ${c.votes}`),
        row("tools__row--foot", el("span", "tools__meta", `${total} vote${total === 1 ? "" : "s"} · `), timeLeft(p.ends), end),
      ));
      return body;
    }
    const form = el("form", "tools__block tools__stack");
    const go = tbtn("Start poll", "tools__btn--main", null, { submit: true, busy: busyTool(owner, "poll"), off: !s });
    form.append(
      el("h3", "tools__label", "Question"), draftInput("pollQ", "Ask chat something", 60),
      el("h3", "tools__label", "Choices"), choiceInputs("pollC", 5, "Choice"),
      el("h3", "tools__label", "How long it runs"), toolChips("pollDur", [["60", "1 min"], ["120", "2 min"], ["300", "5 min"], ["600", "10 min"]], "120", "How long it runs"),
      go,
    );
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = (toolDrafts.pollQ || "").trim(), choices = choicesOf("pollC", 5);
      if (!title || choices.length < 2) return toolNo(owner, "A poll needs a question and at least 2 choices.");
      sendTool(owner, "poll", { title, choices, dur: Number(toolDrafts.pollDur || 120) });
      clearDrafts("pollQ", "pollC");
    });
    body.append(form);
    return body;
  }

  function predTools(owner, s) {
    const body = toolBody();
    const p = s?.pred;
    if (p) {
      const locked = p.status === "locked";
      const pts = p.outcomes.reduce((n, o) => n + o.points, 0);
      const bars = resultBars(p.outcomes, (o) => o.points, (o, pct) => `${pct}% · ${o.points.toLocaleString()} pts · ${o.users} ${o.users === 1 ? "person" : "people"}`, (o) =>
        tbtn("Winner", "tools__btn--refund tools__btn--sm", () => sendTool(owner, "predwin", { id: p.id, winner: o.id }), { busy: busyTool(owner, "predwin"), title: `${o.title} wins: points go to everyone who picked it` }));
      const foot = row("tools__row--foot", el("span", "tools__meta", `${pts.toLocaleString()} pts in · `), locked ? el("span", "tools__left", "Locked") : timeLeft(p.locks));
      if (!locked) foot.append(tbtn("Lock", "", () => sendTool(owner, "predlock", { id: p.id }), { icon: "lock", busy: busyTool(owner, "predlock"), title: "No more points in" }));
      foot.append(sureButton(owner, "predcancel", "Cancel", "Sure? Points back", "tools__btn--warn", () => sendTool(owner, "predcancel", { id: p.id }), { busy: busyTool(owner, "predcancel"), title: "Cancel it: everyone gets their points back" }));
      body.append(block(locked ? "Locked: pick the winner" : "Running now", el("p", "tools__q", p.title), bars, foot));
      return body;
    }
    const form = el("form", "tools__block tools__stack");
    const go = tbtn("Start prediction", "tools__btn--main", null, { submit: true, busy: busyTool(owner, "pred"), off: !s });
    form.append(
      el("h3", "tools__label", "Question"), draftInput("predQ", "Like: Do we beat the boss?", 45),
      el("h3", "tools__label", "Outcomes"), choiceInputs("predO", 5, "Outcome"),
      el("h3", "tools__label", "Time to put points in"), toolChips("predWin", [["60", "1 min"], ["120", "2 min"], ["300", "5 min"], ["600", "10 min"]], "120", "How long people can put points in"),
      go,
    );
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = (toolDrafts.predQ || "").trim(), outcomes = choicesOf("predO", 5);
      if (!title || outcomes.length < 2) return toolNo(owner, "A prediction needs a question and at least 2 outcomes.");
      sendTool(owner, "pred", { title, outcomes, window: Number(toolDrafts.predWin || 120) });
      clearDrafts("predQ", "predO");
    });
    body.append(form);
    return body;
  }

  function raidTools(owner, s) {
    const body = toolBody();
    if (s?.raid) {
      const now = el("div", "tools__raiding");
      const words = el("div", "tools__raidwords");
      words.append(el("span", "tools__raidto", `Raiding ${s.raid.to}`), el("span", "tools__meta", s.raid.by ? `Asked by ${s.raid.by}` : "On its way"));
      now.append(words, tbtn("Call it off", "tools__btn--warn", () => sendTool(owner, "unraid", {}), { busy: busyTool(owner, "unraid") }));
      body.append(now);
      return body;
    }
    const waiting = busyTool(owner, "raid");
    const at = el("label", "tools__at");
    const input = el("input", "tools__field");
    input.placeholder = "Channel to raid";
    input.value = raidDraft;
    input.dataset.key = "raidTo";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.disabled = waiting;
    input.setAttribute("aria-label", "Channel to raid");
    input.addEventListener("input", () => (raidDraft = input.value));
    at.append(el("span", "tools__atsign", "@"), categoryPicker(input, () => (raidDraft = input.value), searchUsers, "users"));
    const form = sendRow("tools__raid", at, waiting ? "Asking…" : "Ask", { busy: waiting, off: !s, title: `${owner} gets Raid / Not now in their dock` });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const to = input.value.trim().replace(/^@/, "").toLowerCase();
      if (!/^[a-z0-9_]{2,25}$/.test(to)) return toolNo(owner, "That doesn't look like a Twitch channel name.");
      sendTool(owner, "raid", { to });
    });
    body.append(form, quiet(waiting ? `${owner} has a Raid / Not now card in their dock. It waits two minutes for them.` : `${owner} gets Raid / Not now in their dock. Nothing happens unless they say Raid.`));
    return body;
  }

  function modeTools(owner, s) {
    const body = toolBody();
    const m = s?.modes || {};
    const list = el("div", "tools__modes");
    const MODES = [
      ["slow", "Slow mode", m.slow > 0, m.slow > 0 ? `One message every ${m.slow}s` : "One message every 30 seconds", (on) => (on ? 30 : 0)],
      ["followers", "Followers only", m.followers >= 0, m.followers > 0 ? `Followed for ${m.followers}+ minutes` : m.followers === 0 ? "Any follower can chat" : "Followed for 10+ minutes", (on) => (on ? 10 : false)],
      ["emote", "Emote only", m.emote, "Messages can only be emotes"],
      ["sub", "Subscribers only", m.sub, "Only subs can chat"],
      ["unique", "Unique chat", m.unique, "No repeating the same message"],
    ];
    for (const [k, label, on, detail, value] of MODES) {
      const b = el("button", `tools__mode${on ? " tools__mode--on" : ""}`);
      b.type = "button";
      b.setAttribute("aria-pressed", String(!!on));
      const words = el("span", "tools__modewords");
      words.append(el("span", "tools__modename", label), el("small", "tools__modedetail", detail));
      const busy = waitingOn(owner, (w) => w.a === "mode" && w.x?.k === k);
      b.append(words, el("span", `tools__switch${busy ? " tools__switch--busy" : ""}`));
      b.disabled = !s || busy;
      b.addEventListener("click", () => sendTool(owner, "mode", { k, v: value ? value(!on) : !on }));
      list.append(b);
    }
    body.append(list);
    return body;
  }

  function safetyTools(owner, s) {
    const body = toolBody();
    // Shield Mode: Twitch's emergency switch. What it does (chat limits, banning the words
    // they picked) is the streamer's own setup on Twitch; this turns it on or off.
    const shield = !!s?.shield;
    const shieldBusy = busyTool(owner, "shield");
    const sw = el("button", `tools__mode${shield ? " tools__mode--on" : ""}`);
    sw.type = "button";
    sw.dataset.mode = "shield";
    sw.setAttribute("aria-pressed", String(shield));
    const sww = el("span", "tools__modewords");
    sww.append(el("span", "tools__modename", "Shield Mode"), el("small", "tools__modedetail", shield ? `On: chat is locked down the way ${owner} set it up` : `Locks chat down fast, the way ${owner} set it up on Twitch`));
    sw.append(sww, el("span", `tools__switch${shieldBusy ? " tools__switch--busy" : ""}`));
    sw.disabled = !s || shieldBusy;
    sw.addEventListener("click", () => sendTool(owner, "shield", { on: !shield }));
    const modes = el("div", "tools__modes");
    modes.append(sw);
    body.append(modes);
    // AutoMod's level: off, then 1 (least filtering) to 4 (most).
    const LEVELS = ["Off: nothing is held back", "Level 1: a little filtering", "Level 2: some filtering", "Level 3: more filtering", "Level 4: the most filtering"];
    const seg = el("div", "tools__seg");
    ["Off", "1", "2", "3", "4"].forEach((label, lv) => {
      const b = tbtn(label, s?.automod === lv ? "tools__segon" : "", () => sendTool(owner, "automod", { level: lv }), { off: !s || busyTool(owner, "automod"), title: LEVELS[lv] });
      b.setAttribute("aria-pressed", String(s?.automod === lv));
      seg.append(b);
    });
    const say = s?.automod != null ? LEVELS[s.automod] : s?.can?.automod ? "Set up by category on Twitch. Picking a level here replaces that." : "Holds risky messages back until a mod OKs them.";
    body.append(block("AutoMod", seg, el("p", "tools__segsay", say)));
    // Blocked words: AutoMod holds any message with one.
    const terms = s?.terms || [];
    const words = terms.length ? el("div", "tools__chips") : quiet(s?.terms ? "No blocked words yet." : "Their blocked words show here.");
    for (const t of terms.slice(0, 40)) {
      const chip = el("span", "tools__chip", t.text);
      const x = tbtn("×", "tools__chipx", () => sendTool(owner, "term", { remove: t.id }), { off: busyTool(owner, "term"), title: `Unblock “${t.text}”` });
      x.setAttribute("aria-label", `Unblock ${t.text}`);
      chip.append(x);
      words.append(chip);
    }
    const form = sendRow("", draftInput("termAdd", "Word or phrase to block", 500), "Block", { busy: busyTool(owner, "term"), off: !s });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = (toolDrafts.termAdd || "").trim();
      if (text.length < 2) return toolNo(owner, "Type at least 2 characters.");
      toolDrafts.termAdd = "";
      sendTool(owner, "term", { add: text });
    });
    body.append(block("Blocked words", words, form));
    // (Clear chat is a key at the top, so it isn't here a second time.)
    return body;
  }

  // An announcement: a highlighted message in chat, in one of Twitch's colors.
  function announceTools(owner, s) {
    const body = toolBody();
    const box = el("textarea", "tools__field tools__area");
    box.placeholder = "Announce something to chat";
    box.maxLength = 500;
    box.value = toolDrafts.annText || "";
    box.dataset.key = "annText";
    box.setAttribute("aria-label", "Announcement");
    box.addEventListener("input", () => (toolDrafts.annText = box.value));
    growBox(box);
    const form = sendRow("", box, "Post", { busy: busyTool(owner, "announce"), off: !s, title: "Post it in chat as an announcement" });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = (toolDrafts.annText || "").trim();
      if (!text) return toolNo(owner, "Type the announcement first.");
      toolDrafts.annText = "";
      sendTool(owner, "announce", { text, color: toolDrafts.annColor || "primary" });
    });
    body.append(form, toolChips("annColor", [["primary", "Channel color"], ["blue", "Blue"], ["green", "Green"], ["orange", "Orange"], ["purple", "Purple"]], "primary", "Announcement color"));
    return body;
  }

  // ----- StreamSpace's own two ---------------------------------------------------------------
  // Shout out: a channel's name, ending in the block that sends it. Whoever raided in this
  // stream is one tap away (it fills the box), and after one goes the block counts down
  // Twitch's two minutes instead of letting you press into a refusal.
  const SHOUT_COOL_MS = 2 * 60 * 1000;
  function shoutTools(owner, s) {
    const body = toolBody();
    const off = !s?.live;
    const ready = (s?.shoutAt || 0) + SHOUT_COOL_MS;
    const cooling = ready > Date.now();
    const raiders = [...new Map((s?.acts || []).filter((a) => a.k === "raid" && /^[a-z0-9_]{2,25}$/i.test(a.who)).map((a) => [a.who.toLowerCase(), a])).values()].slice(0, 4);
    if (raiders.length) {
      const picks = el("div", "tools__picks");
      picks.append(el("span", "tools__pickslabel", "Raided in"));
      for (const r of raiders) {
        const b = el("button", "tools__pickname", r.who);
        b.type = "button";
        b.title = `${r.who} raided with ${r.n.toLocaleString()}. Puts their name in the box.`;
        paintName(b, colorOf(r.who));
        b.addEventListener("click", () => {
          toolDrafts.hqShout = r.who.toLowerCase();
          render();
          main.querySelector('[data-key="hqShout"]')?.focus();
        });
        picks.append(b);
      }
      body.append(picks);
    }
    const form = sendRow("tools__shout", atBox("hqShout", "Channel to shout out"), cooling ? adClock(ready - Date.now()) : "Shout out", {
      busy: busyTool(owner, "shoutout"), off: !s || off || cooling,
      title: !s ? `Works while ${owner}'s chat dock is open in OBS` : off ? `Shout outs work while ${owner} is live` : cooling ? "Twitch allows one shout out every 2 minutes" : "Send a Twitch shout out to that channel",
    });
    if (cooling) form.lastChild.dataset.cool = String(ready);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = draftName("hqShout");
      if (!name) return toolNo(owner, "Type the channel's name first.");
      delete toolDrafts.hqShout;
      sendTool(owner, "shoutout", { to: name });
    });
    body.append(form);
    if (s && off) body.append(quiet(`Shout outs work while ${owner} is live.`));
    return body;
  }
  // Gift a sub: its own row, its own color and its own name box, so it's never mixed up with
  // the free shout out. It only opens their card on Twitch; the Gift press and the paying
  // happen there. (No "costs money" label: Alex found that childish.)
  function giftTools(owner) {
    const body = toolBody();
    const form = sendRow("tools__gift", atBox("hqGift", "Who gets the sub"), "Gift…", { title: `Open their card on Twitch to gift them a sub to ${owner}. You press Gift and pay there.` });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = draftName("hqGift");
      if (!name) return toolNo(owner, "Type who gets the sub first.");
      if (DEV || DEMO || SANDBOX) return toolNo(owner, `On Twitch, this opens ${name}'s card, with Gift a Sub on it.`);
      window.open(`https://www.twitch.tv/popout/${encodeURIComponent(owner)}/viewercard/${encodeURIComponent(name)}`, "_blank", "popup,width=380,height=620,noopener");
    });
    body.append(form);
    return body;
  }

  function pointsTools(owner, s) {
    const body = toolBody();
    const queue = el("a", "tools__link");
    queue.href = `https://www.twitch.tv/popout/${encodeURIComponent(owner)}/reward-queue`;
    queue.target = "_blank";
    queue.rel = "noopener";
    queue.title = "Twitch's own reward queue: refund or complete any redemption there";
    const qi = el("span", "tools__btnico");
    qi.innerHTML = hqi("out", 13);
    queue.append(el("span", "", "Open Twitch's reward queue"), qi);
    const reds = s?.reds || [];
    if (!reds.length) {
      body.append(quiet(s ? "No redemptions since their dock opened." : "Recent redemptions show here while their dock is open."), queue);
      return body;
    }
    const list = el("div", "tools__reds");
    for (const r of reds.slice(0, 10)) {
      const item = el("div", `tools__red tools__red--${r.status}`);
      const top = el("div", "tools__redtop");
      top.append(el("span", "tools__reward", r.title), el("span", "tools__cost", `${r.cost.toLocaleString()} pts`));
      const who = el("div", "tools__redwho");
      const name = el("b", "tools__who", r.user);
      paintName(name, colorOf(r.user));
      who.append(name, el("span", "tools__ago", ` · ${agoShort(r.at)}${agoShort(r.at) === "now" ? "" : " ago"}`));
      item.append(top, who);
      if (r.input) item.append(el("div", "tools__input", `“${r.input}”`));
      const acts = el("div", "tools__redacts");
      if (r.status !== "unfulfilled") acts.append(el("span", `tools__status${r.status === "canceled" ? " tools__status--back" : ""}`, r.status === "canceled" ? "Refunded" : "Done"));
      // Refunds work for rewards made with StreamSpace; until their dock knows (no permission
      // yet), try, and pressing it asks the streamer for the OK.
      else if (r.own || !s.can?.points) {
        const busy = waitingOn(owner, (w) => w.x?.id === r.id);
        acts.append(
          tbtn("Refund", "tools__btn--refund tools__btn--sm", () => sendTool(owner, "refund", { id: r.id, rid: r.rid }), { busy, title: `Give ${r.user} their ${r.cost.toLocaleString()} points back` }),
          tbtn("Done", "tools__btn--sm", () => sendTool(owner, "fulfill", { id: r.id, rid: r.rid }), { off: busy, title: "Mark it done" }),
        );
      } else acts.append(el("span", "tools__status", "Made on Twitch: use the reward queue"));
      item.append(acts);
      list.append(item);
    }
    body.append(list, queue);
    return body;
  }

  function vipTools(owner, s) {
    const body = toolBody();
    const busy = busyTool(owner, "vip");
    const send = (on) => {
      const login = draftName("vipName");
      if (!login) return toolNo(owner, "That doesn't look like a Twitch name.");
      toolDrafts.vipName = "";
      sendTool(owner, "vip", { login, on });
    };
    const form = sendRow("", atBox("vipName", "Their Twitch name"), "Make VIP", { busy, off: !s });
    form.addEventListener("submit", (e) => { e.preventDefault(); send(true); });
    const take = el("button", "tools__textbtn", "Take their VIP away instead");
    take.type = "button";
    take.disabled = !s || busy;
    take.addEventListener("click", () => send(false));
    body.append(form, take);
    return body;
  }

  function unbanTools(owner, s) {
    const body = toolBody();
    const list = s?.unbans || [];
    if (!list.length) {
      body.append(quiet(s ? "None waiting. Nice." : "Unban requests show here while their dock is open."));
      return body;
    }
    const box = el("div", "tools__reds");
    for (const u of list) {
      const item = el("div", "tools__red");
      const top = el("div", "tools__redtop");
      const name = el("b", "tools__reward", u.user);
      paintName(name, colorOf(u.user));
      top.append(name, el("span", "tools__ago", `${agoShort(u.at)}${agoShort(u.at) === "now" ? "" : " ago"}`));
      item.append(top);
      item.append(el("div", "tools__input", u.text ? `“${u.text}”` : "No message"));
      const busy = waitingOn(owner, (w) => w.a === "unbanreq" && w.x?.id === u.id);
      const acts = el("div", "tools__redacts");
      acts.append(
        tbtn("Unban", "tools__btn--refund tools__btn--sm", () => sendTool(owner, "unbanreq", { id: u.id, ok: true }), { busy, title: `Let ${u.user} back into chat` }),
        tbtn("Deny", "tools__btn--sm", () => sendTool(owner, "unbanreq", { id: u.id, ok: false }), { off: busy, title: "Keep them banned" }),
      );
      item.append(acts);
      box.append(item);
    }
    body.append(box);
    return body;
  }

  // ===== Mod: this stream's comments, then DMs ==============================================
  // Under the streamer's feed: everything said on this stream between the mods and to the
  // streamer, newest first: notes on its chat lines (Secret Chat ones too), flagged
  // lines, and your questions, messages, quick info and !vanish to them, with their answers.
  // A question from them that's waiting for you sits on top, with its buttons. After 30
  // minutes a comment folds into "Earlier this stream", still there to look back at. Then
  // DMs: the streamer, and their mods who are online now.
  const FEED_FRESH_MS = 30 * 60 * 1000;
  const FEED_KEEP_MS = 12 * 60 * 60 * 1000;
  const streamNotes = {}; // channel -> Map(id -> chat note), from the relay
  const notesAsked = {}; // channel -> when its notes were last asked for
  // Flags and your quick notes, kept here (the relay lets them go after a few minutes).
  let feedLocal = get("modFeed", []).filter((x) => Date.now() - x.at < FEED_KEEP_MS);
  let feedEarlierOpen = false; // "Earlier this stream" starts folded
  let feedTimer = 0; // folds a comment away when it turns 30 minutes old
  // Active mods: the mods heard chatting in the open channel in the last 30 minutes,
  // { channel, mods: { login: timeMs } }, from the extension (chatmods.js, via the side panel)
  // or the demo page's pretend chat. Empty until one of them says.
  let chatMods = { channel: "", mods: {}, heard: false };
  let ringTimer = 0; // recolors the rings as the minutes go by
  function keepNote(n, quiet = false) {
    if (!n?.channel || !n.id) return;
    const m = (streamNotes[n.channel] ||= new Map());
    m.set(n.id, n);
    if (m.size > 300) m.delete(m.keys().next().value);
    if (!quiet && view === "mod" && modOwner() === n.channel) render();
  }
  // The newest note on a chat line (by who said it and what), preferring one by `by`.
  function noteOnLine(channel, chatter, text, by) {
    const notes = [...(streamNotes[channel]?.values() || [])].filter((n) => n.body && !n.secret && n.chatter === chatter && (n.text === text || String(text || "").startsWith(String(n.text || "").slice(0, 40))));
    return notes.filter((n) => n.from === by).at(-1) || notes.at(-1) || null;
  }
  function dropNote(id) {
    let gone = false;
    for (const m of Object.values(streamNotes)) gone = m.delete(id) || gone;
    if (gone && view === "mod") render();
  }
  function keepFeed(x) {
    if (feedLocal.some((y) => y.id === x.id)) return;
    feedLocal = [...feedLocal.filter((y) => Date.now() - y.at < FEED_KEEP_MS), x].slice(-80);
    put("modFeed", feedLocal);
  }
  // This stream: since it went live (Twitch says when), else the last 12 hours.
  function streamSince(owner) {
    const st = liveOf[owner]?.started || 0;
    return st && Date.now() - st < FEED_KEEP_MS ? st : Date.now() - FEED_KEEP_MS;
  }
  function askStreamNotes(owner) {
    if (!owner || DEMO || socket?.readyState !== 1 || Date.now() - (notesAsked[owner] || 0) < 5 * 60 * 1000) return;
    notesAsked[owner] = Date.now();
    socket.send(JSON.stringify({ t: "notes", channel: owner, from: streamSince(owner), to: Date.now() }));
  }
  function feedItems(owner) {
    const since = streamSince(owner);
    const items = [];
    for (const n of streamNotes[owner]?.values() || []) {
      if (n.at >= since) items.push({ id: `n-${n.id}`, at: n.at, who: n.from, kind: n.secret ? "secret" : "note", text: n.body, line: { chatter: n.chatterName || n.chatter, text: n.text } });
    }
    for (const x of feedLocal) {
      if (x.channel !== owner || x.at < since) continue;
      items.push(x.kind === "flag" ? { id: x.id, at: x.at, who: x.from, kind: "flag", soft: x.soft, line: { chatter: x.chatter, text: x.text } } : { id: x.id, at: x.at, who: x.from, kind: x.kind, text: x.text });
    }
    for (const q of Object.values(questions)) {
      if (q.at < since || q.withdrawn) continue;
      const out = q.from === me.login && q.to === owner, back = q.from === owner && q.to === me.login;
      if (!out && !back) continue;
      if (back && inbox[q.id] && !inbox[q.id].done) continue; // waiting for you: on top, with its buttons
      items.push({ id: `q-${q.id}`, at: q.at, who: q.from, kind: q.note ? "msg" : "ask", out, text: q.text, answer: q.answer, seen: !!q.seenAt });
    }
    return items.sort((a, b) => b.at - a.at);
  }
  const FEED_ICONS = {
    note: `<path d="M4.5 3.5h11A1.5 1.5 0 0 1 17 5v7a1.5 1.5 0 0 1-1.5 1.5H9.5L5.5 17v-3.5h-1A1.5 1.5 0 0 1 3 12V5a1.5 1.5 0 0 1 1.5-1.5z" ${LINE} stroke-width="1.8"/>`,
    secret: `<rect x="4.5" y="9" width="11" height="8" rx="2" ${LINE} stroke-width="1.8"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9" ${LINE} stroke-width="1.8"/>`,
    flag: `<path d="M5 17.5V3h10.5l-2.6 3.9 2.6 3.9H5" ${LINE} stroke-width="1.8"/>`,
    ask: `<path d="M7 7.2a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 1.8v.7" ${LINE} stroke-width="2"/><circle cx="10" cy="15.6" r="1.2" fill="currentColor"/>`,
    msg: `<path d="M3 10l14-6.5-5 14-2.4-5.6z" ${LINE} stroke-width="1.8"/>`,
    info: `<circle cx="10" cy="10" r="7" ${LINE} stroke-width="1.8"/><path d="M10 9v4.5" ${LINE} stroke-width="2"/><circle cx="10" cy="6.3" r="1.1" fill="currentColor"/>`,
    love: GLYPH.t,
  };
  function feedTag(x, owner) {
    switch (x.kind) {
      case "note": return "note in chat";
      case "secret": return "Secret Chat";
      case "flag": return `${x.soft ? "highlighted" : "flagged"} for ${owner}`;
      case "ask": return x.out ? `asked ${owner}` : "asked you";
      case "msg": return x.out ? `to ${owner}` : "to you";
      case "info": return `info message to ${owner}`;
      case "love": return `!vanish to ${owner}`;
      default: return "";
    }
  }
  function feedRow(x, owner) {
    const row = el("div", `modfeed__item modfeed__item--${x.kind}`);
    const face = el("span", "modfeed__face");
    if (pics[x.who]) {
      const img = el("img", "modfeed__pic");
      img.src = pics[x.who];
      img.alt = "";
      face.append(img);
    } else {
      face.append(el("span", "modfeed__pic modfeed__pic--letter", (x.who || "?")[0].toUpperCase()));
      wantPic(x.who);
    }
    const kind = el("span", "modfeed__kind");
    kind.innerHTML = svg(FEED_ICONS[x.kind] || FEED_ICONS.note, 10);
    face.append(kind);
    const body = el("div", "modfeed__body");
    const top = el("div", "modfeed__top");
    const name = el("span", "modfeed__who", x.who === me.login ? "You" : x.who);
    if (x.who !== me.login) paintName(name, colorOf(x.who));
    top.append(name, el("span", "modfeed__tag", feedTag(x, owner)), el("span", "modfeed__ago", ago(x.at)));
    body.append(top);
    if (x.text) body.append(el("div", "modfeed__text", x.text));
    if (x.line) {
      const line = el("div", "modfeed__line");
      line.append(el("b", "", x.line.chatter || "chat"), document.createTextNode(` ${x.line.text}`));
      body.append(line);
    }
    // What came back: their answer (or yours), or that it's been seen.
    if (x.answer) {
      const a = el("div", `modfeed__answer answer--${x.answer.code}`);
      const i = el("span", "modfeed__answericon");
      i.innerHTML = svg((ANSWERS[x.answer.code] || ANSWERS.c).icon, 11);
      a.append(i, el("span", "", `${x.out ? owner : "You"}: ${said(x.answer)}`));
      body.append(a);
    } else if (x.out && x.kind === "ask") body.append(el("div", "modfeed__wait", x.seen ? `${owner} has seen it` : `Waiting for ${owner}`));
    else if (x.out && x.kind === "msg" && x.seen) body.append(el("div", "modfeed__wait", "Seen"));
    row.append(face, body);
    return row;
  }
  function modFeed(owner) {
    const sec = el("section", "modfeed");
    const items = feedItems(owner);
    const fresh = items.filter((x) => Date.now() - x.at < FEED_FRESH_MS);
    const earlier = items.filter((x) => Date.now() - x.at >= FEED_FRESH_MS);
    const waiting = Object.keys(inbox).filter((id) => inbox[id].from === owner && !inbox[id].done).sort((a, b) => stageFor(inbox[b]) - stageFor(inbox[a]) || inbox[b].at - inbox[a].at);
    const head = el("div", "modfeed__head");
    head.append(el("span", "mod__label", streaming(owner) ? "This stream" : "Lately"));
    if (items.length) head.append(el("span", "modfeed__count", `${items.length} comment${items.length === 1 ? "" : "s"}`));
    sec.append(head);
    if (waiting.length) sec.append(el("div", "modfeed__sub", `${owner} is waiting for your answer`), inboxList(waiting));
    if (!items.length && !waiting.length) sec.append(el("p", "modfeed__none", `Nothing yet. Notes on chat lines, flags, and what you send ${owner} show up here as the stream goes.`));
    const list = el("div", "modfeed__list");
    for (const x of fresh) list.append(feedRow(x, owner));
    if (fresh.length) sec.append(list);
    else if (earlier.length) sec.append(el("p", "modfeed__none", "Nothing in the last 30 minutes."));
    if (earlier.length) {
      const fold = el("button", "modfeed__fold");
      fold.type = "button";
      fold.setAttribute("aria-expanded", String(feedEarlierOpen));
      fold.append(el("span", "modfeed__chev"), el("span", "", `Earlier this stream · ${earlier.length}`));
      fold.title = feedEarlierOpen ? "Fold these away" : "Look back at comments from more than 30 minutes ago";
      fold.addEventListener("click", () => {
        feedEarlierOpen = !feedEarlierOpen;
        render();
      });
      sec.append(fold);
      if (feedEarlierOpen) {
        const old = el("div", "modfeed__list modfeed__list--earlier");
        for (const x of earlier) old.append(feedRow(x, owner));
        sec.append(old);
      }
    }
    // Redraw when the next comment turns 30 minutes old, so it folds away on its own.
    clearTimeout(feedTimer);
    if (fresh.length) {
      const next = Math.min(...fresh.map((x) => x.at)) + FEED_FRESH_MS - Date.now();
      feedTimer = setTimeout(() => view === "mod" && render(), Math.max(1000, next + 50));
    }
    return sec;
  }
  // Active mods: the streamer, then the mods you're connected with, then mods in this chat
  // you aren't connected with. A ring around each picture says how long ago they last
  // chatted here (green within 5 minutes, orange 10, yellow 20, white up to 30); a mod who
  // hasn't chatted in 30 minutes is grayed out. Without the extension saying who's chatting
  // (an older one, or OBS), StreamSpace's online status stands in.
  function chattedAt(owner, login) {
    if (!chatMods.heard || chatMods.channel !== owner) return 0;
    const at = Number(chatMods.mods[login]) || 0;
    return Date.now() - at < 30 * 60000 ? at : 0;
  }
  function ringOf(at) {
    const min = (Date.now() - at) / 60000;
    return min <= 5 ? "5" : min <= 10 ? "10" : min <= 20 ? "20" : "old";
  }
  function activeMods(owner) {
    const knows = chatMods.heard && chatMods.channel === owner; // the extension says who's chatting here
    const here = (c) => (knows ? !!chattedAt(owner, c.login) : !!c.online);
    const mods = connections
      .filter((x) => x.mutual && x.login !== owner && x.login !== me?.login && (x.modFor || []).includes(owner) && (knows || x.online))
      .sort((a, b) => Number(here(b)) - Number(here(a)) || chattedAt(owner, b.login) - chattedAt(owner, a.login) || a.login.localeCompare(b.login));
    const connected = new Set([owner, me?.login, ...connections.filter((x) => x.mutual).map((x) => x.login)]);
    const strangers = knows
      ? Object.keys(chatMods.mods)
          .filter((login) => !connected.has(login) && chattedAt(owner, login))
          .sort((a, b) => chattedAt(owner, b) - chattedAt(owner, a))
      : [];
    return { knows, here, mods, strangers };
  }
  // Someone's picture, ringed by how lately they chatted here (at: 0 for no ring).
  function modFace(login, at) {
    const f = el("span", `moddms__face${at ? ` moddms__face--ring moddms__face--${ringOf(at)}` : ""}`);
    if (pics[login]) {
      const img = el("img", "moddms__pic");
      img.src = pics[login];
      img.alt = "";
      f.append(img);
    } else {
      f.append(el("span", "moddms__pic moddms__pic--letter", login[0].toUpperCase()));
      wantPic(login);
    }
    return f;
  }
  const modStatus = (c) => (!c.online ? "off" : c.idle ? "idle" : c.modding ? "modding" : "on");
  const chatWords = (at) => (at ? `chatted ${agoShort(at) === "now" ? "just now" : `${agoShort(at)} ago`}` : "not in chat right now");
  // The other mods on right now, under the streamer's numbers: just their pictures, with the
  // same ring, status dot, unread count and click as their rows under Active mods below.
  function modsRow(owner) {
    const { knows, here, mods, strangers } = activeMods(owner);
    const sec = el("section", "modsrow");
    const on = mods.filter((c) => c.online || here(c));
    sec.append(el("span", "mod__label", "Mods on now"));
    if (!on.length && !strangers.length) {
      sec.append(el("span", "modsrow__none", "Just you"));
      return sec;
    }
    const faces = el("div", "modsrow__faces");
    const add = (login, at, cls, title, go, n = 0) => {
      const b = el("button", `modsrow__mod moddms__row--${cls}`);
      b.type = "button";
      b.title = title;
      b.setAttribute("aria-label", title);
      const f = modFace(login, at);
      if (cls !== "stranger") f.append(el("span", "moddms__dot"));
      if (n) f.append(el("span", "moddms__count", n > 9 ? "9+" : String(n)));
      b.append(f);
      b.style.zIndex = 60 - faces.childElementCount; // they overlap: the first on top
      b.addEventListener("click", go);
      faces.append(b);
    };
    for (const c of on) {
      const direct = directWith(c.login), at = chattedAt(owner, c.login), n = direct ? unread(direct.owner) : 0;
      add(c.login, at, `${modStatus(c)}${here(c) ? "" : " moddms__row--away"}`, `${c.login}${knows ? ` · ${chatWords(at)}` : ""}${n ? ` · ${n} unread` : ""}`, () => (direct ? show("chat", direct.owner) : show("person", c.login)), n);
    }
    for (const login of strangers) add(login, chattedAt(owner, login), "stranger", `${login} · ${chatWords(chattedAt(owner, login))} · not connected with you yet`, () => show("person", login));
    sec.append(faces);
    return sec;
  }
  function modDms(owner) {
    const { knows, here, mods, strangers } = activeMods(owner);
    const sec = el("section", "moddms");
    sec.append(el("div", "mod__label", "Active mods"));
    const people = [...(conn(owner)?.mutual ? [conn(owner)] : []), ...mods];
    if (!people.length && !strangers.length) {
      sec.append(el("p", "modfeed__none", knows ? `No mods have chatted here in the last 30 minutes.` : `None of ${owner}'s other mods are online right now.`));
      return sec;
    }
    for (const c of people) {
      const streamer = c.login === owner;
      const at = streamer ? 0 : chattedAt(owner, c.login);
      const away = !streamer && !here(c);
      const direct = directWith(c.login);
      const last = direct && chat[direct.owner]?.at(-1);
      const n = direct ? unread(direct.owner) : 0;
      const st = modStatus(c);
      const row = el("button", `moddms__row moddms__row--${st}${streamer ? " moddms__row--streamer" : ""}${n ? " moddms__row--new" : ""}${away ? " moddms__row--away" : ""}`);
      row.type = "button";
      const f = modFace(c.login, at);
      f.append(el("span", "moddms__dot"));
      const words = el("span", "moddms__words");
      const top = el("span", "moddms__top");
      const name = el("span", "moddms__name", c.login);
      paintName(name, colorOf(c.login));
      top.append(name, el("span", "moddms__role", streamer ? "Streamer" : st === "modding" ? "Available mod" : st === "idle" ? "idle" : st === "off" ? "offline" : "online"));
      words.append(top, el("span", "moddms__last", last ? `${last.from === me.login ? "You: " : ""}${last.text}` : direct && !dmsOpen(c.login) ? "DMs closed" : `Say something to ${streamer ? "them" : c.login}`));
      const side = el("span", "moddms__side");
      if (last) side.append(el("span", "moddms__ago", agoShort(last.at)));
      if (n) side.append(el("span", "moddms__count", n > 9 ? "9+" : String(n)));
      row.append(f, words, side);
      row.title = `${direct ? `Your messages with ${c.login}, only the two of you see them` : `${c.login}'s page`}${streamer || !knows ? "" : ` · ${chatWords(at)}`}`;
      row.addEventListener("click", () => (direct ? show("chat", direct.owner) : show("person", c.login)));
      sec.append(row);
    }
    if (strangers.length) {
      sec.append(el("div", "moddms__sub", "In chat, not connected with you"));
      for (const login of strangers) {
        const at = chattedAt(owner, login);
        const row = el("button", "moddms__row moddms__row--stranger");
        row.type = "button";
        const words = el("span", "moddms__words");
        const top = el("span", "moddms__top");
        const name = el("span", "moddms__name", login);
        paintName(name, colorOf(login));
        top.append(name, el("span", "moddms__role", "Mod"));
        words.append(top, el("span", "moddms__last", `Chatted ${agoShort(at) === "now" ? "just now" : `${agoShort(at)} ago`}`));
        row.append(modFace(login, at), words, el("span", "moddms__side"));
        row.title = `${login} mods here and isn't connected with you in StreamSpace yet · ${chatWords(at)}`;
        row.addEventListener("click", () => show("person", login));
        sec.append(row);
      }
    }
    // Recolor the rings (and gray out anyone past 30 minutes) as time goes by.
    clearTimeout(ringTimer);
    if (knows) ringTimer = setTimeout(() => view === "mod" && render(), 60000);
    return sec;
  }

  // Quick actions on the stream you're modding. One name box feeds everything that needs a
  // name: a shoutout (through the streamer's dock, like Mod tools), gifting them a sub (opens
  // their card on Twitch, where the Gift a Sub button is; paying stays yours), and your own
  // commands. Under it: your commands (quick buttons, each a line you send a lot, like
  // "!discord"), your starred channel points rewards for this
  // channel, and the redeems still waiting, each with Done and Refund.
  // Commands and starred rewards need the extension (it types in Twitch's chat for you and
  // keeps your stars); `quick` is null until it answers, and then those parts don't show.
  let quick = null; // { channel, starred: [titles], emotes: [{ name, url }] } from the extension
  let quickEditing = false;
  // Your commands are kept per channel ({ channel: [commands] }), since every stream has its
  // own. The one list from before goes to the first channel you open, once.
  function quickCmds(owner) {
    const all = get("quickCmdsBy", {});
    const old = get("quickCmds", null);
    if (Array.isArray(old)) {
      if (!all[owner]) all[owner] = old;
      put("quickCmdsBy", all);
      try { localStorage.removeItem("quickCmds"); } catch {}
    }
    return (all[owner] || []).filter((c) => c && typeof c.start === "string");
  }
  function putQuickCmds(owner, list) {
    const all = get("quickCmdsBy", {});
    if (list.length) all[owner] = list.slice(0, 12);
    else delete all[owner];
    put("quickCmdsBy", all);
  }
  // A command is just a line, like "!discord". (Older saved ones may have an end part too.)
  const cmdLine = (c) => [c.start, c.end].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  // What tapping a command does: "type" puts it in Twitch's chat box for you to send with
  // Enter (the default, so nothing goes out by accident); "send" sends it, but only after a
  // second tap on "Send?" within 4 seconds.
  const cmdTap = () => (get("cmdTap", "type") === "send" ? "send" : "type");
  let cmdSure = null; // { owner, i, at } while a command waits for its second tap

  // A reward as a tile like Twitch's own: its color and picture, its cost, the name under it.
  // A click opens it on Twitch, ready to redeem. fav: it's one of your favorites.
  function rewardTile(title, info, look, fav) {
    const b = el("button", `modact__reward${fav ? " modact__reward--fav" : ""}`);
    b.type = "button";
    const tile = el("span", "modact__rtile");
    if (info.color) tile.style.setProperty("--rc", info.color);
    if (info.img) {
      const img = el("img", "modact__rimg");
      img.src = info.img;
      img.alt = "";
      tile.append(img);
    } else {
      const star = el("span", "modact__star");
      star.innerHTML = svg(TI.star, 22);
      tile.append(star);
    }
    if (info.cost) {
      const cost = el("span", "modact__rcost");
      if (look.icon) {
        const pi = el("img", "modact__rpts");
        pi.src = look.icon;
        pi.alt = "";
        cost.append(pi);
      }
      cost.append(el("span", "", info.cost.toLocaleString()));
      tile.append(cost);
    }
    b.append(tile, el("span", "modact__rname", title));
    b.title = `Open “${title}” on Twitch, ready to redeem`;
    b.addEventListener("click", () => toExt({ t: "ext-reward", title }));
    return b;
  }
  function modActions(owner) {
    if (!EMBED || !owner) return null;
    // Modding here (you mod them, and you've added each other): all of it. Anywhere else (a
    // connection you don't mod, or a channel you're only watching, Alex 12-16): your own
    // things for that channel: favorite redeems, your commands, gift a sub, and chatter
    // notes with a connection. Shout out and redeems need the mod's tools, so not there.
    const modHere = (modLists?.modFor || []).includes(owner) && !!conn(owner)?.mutual;
    if (modHere && !(owner in toolsOf)) askTools(owner);
    const s = !modHere ? null : toolsOf[owner] && conn(owner)?.online === false ? null : toolsOf[owner];
    const sec = el("section", "modact");
    const off = !s?.live;
    // Each part has its own name box, so a name typed for one never goes to another.
    const nameIn = (key) => String(toolDrafts[key] || "").trim().replace(/^@/, "");
    const needName = (key, say) => {
      const name = nameIn(key).toLowerCase();
      if (/^[a-z0-9_]{2,25}$/.test(name)) return name;
      toolNo(owner, say);
      document.querySelector(`[data-key="${key}"]`)?.focus();
      return "";
    };
    const nameBox = (key, placeholder, label) => {
      const at = el("label", "tools__at modact__name");
      const i = draftInput(key, placeholder, 25);
      i.setAttribute("aria-label", label);
      at.append(el("span", "tools__atsign", "@"), categoryPicker(i, null, searchUsers, "users"));
      return at;
    };

    // Each area is broken off from the next: its own block with a fading line above it and
    // a small lamp in its own color beside its name, so you always know which one you're in.
    // Alex's order (2026-12-09): redeems sit above the mod feed. Since 12-16, Your commands,
    // Chatter Notes for Streamer, Shout out and Gift a sub fold into one (Chat tools) right
    // under the redeems, where Your commands began (see the end).
    const areas = {};
    let into = sec;
    const area = (kind) => {
      into = areas[kind] = el("div", `modact__area modact__area--${kind}`);
    };
    // ----- Shout out (free): a channel's name and the button, on one line. Only where you mod.
    if (modHere) {
    area("shout");
    {
      const head = el("div", "modact__subhead");
      head.append(el("span", "modact__sub", "Shout out"));
      into.append(head);
    }
    const who = el("form", "modact__line");
    const go = tbtn("Shout out", "modact__act", null, { submit: true, icon: "shout", size: 15, busy: busyTool(owner, "shoutout"), off: !s || off, title: !s ? `Works while ${owner}'s chat dock is open in OBS` : off ? `Shoutouts work while ${owner} is live` : "Send a Twitch shoutout to that channel. Free." });
    go.style.setProperty("--c", "#5b9bff");
    who.append(nameBox("shoutTo", "Channel to shout out", "Channel to shout out"), go);
    who.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = needName("shoutTo", "Type the channel's name first.");
      if (!name) return;
      delete toolDrafts.shoutTo;
      sendTool(owner, "shoutout", { to: name });
    });
    into.append(who);
    }

    // ----- Gift a sub: stacked right under the shoutout (Alex, 2026-12-06), still in its own
    // gold area with its own name box, so it's never mixed up with the free shoutout. It only opens their card on Twitch; the Gift press and
    // the paying happen there. (No "costs money" label: Alex found that childish.)
    const giftPart = () => {
      const part = el("div", "modact__paid");
      const head = el("div", "modact__subhead");
      head.append(el("span", "modact__sub", "Gift a sub"));
      const form = el("form", "modact__line");
      const gift = tbtn("Gift…", "modact__act", null, { submit: true, icon: "gift", size: 15, title: `Open their card on Twitch to gift them a sub to ${owner}. You press Gift and pay there.` });
      gift.style.setProperty("--c", "#a970ff");
      form.append(nameBox("giftTo", "Who gets the sub", "Who gets the gifted sub"), gift);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = needName("giftTo", "Type who gets the sub first.");
        if (!name) return;
        if (DEV || DEMO || SANDBOX) return toolNo(owner, `On Twitch, this opens ${name}'s card, with Gift a Sub on it.`);
        window.open(`https://www.twitch.tv/popout/${encodeURIComponent(owner)}/viewercard/${encodeURIComponent(name)}`, "_blank", "popup,width=380,height=620,noopener");
      });
      part.append(head, form);
      return part;
    };
    area("gift");
    into.append(giftPart());

    // ----- Your commands.
    if (quick) area("cmds");
    if (quick) {
      const cmds = quickCmds(owner);
      const head = el("div", "modact__subhead");
      head.append(el("span", "modact__sub", "Your commands"));
      const edit = el("button", "modact__edit", quickEditing ? "Done" : cmds.length ? "Edit" : "Add");
      edit.type = "button";
      edit.title = quickEditing ? "Done changing your commands" : "Add or remove commands";
      edit.addEventListener("click", () => { quickEditing = !quickEditing; render(); });
      head.append(edit);
      into.append(head);
      // Each command is a button. Tapping it types it into Twitch's chat box, or (if you chose
      // Send) sends it after a second tap on "Send?". Either way only into this channel's chat:
      // if Twitch in front is someone else's stream, nothing goes there.
      const sending = cmdTap() === "send";
      const row = el("div", "modact__cmds modact__cmds--under");
      cmds.forEach((c, i) => {
        const line = cmdLine(c);
        const armed = !quickEditing && sending && cmdSure?.owner === owner && cmdSure.i === i && Date.now() - cmdSure.at < 4000;
        const b = el("button", `modact__cmd${quickEditing ? " modact__cmd--edit" : ""}${armed ? " modact__cmd--sure" : ""}`);
        b.type = "button";
        b.append(el("span", "modact__cmdstart", armed ? `Send ${line}?` : line));
        if (quickEditing) b.append(el("span", "modact__x", "×"));
        b.title = quickEditing ? `Remove ${line}` : armed ? `Tap again to send “${line}” in ${owner}'s chat` : sending ? `Send “${line}” in ${owner}'s chat (asks first)` : `Put “${line}” in ${owner}'s chat box, ready to send with Enter`;
        b.addEventListener("click", () => {
          if (quickEditing) return (putQuickCmds(owner, cmds.filter((_, j) => j !== i)), render());
          const front = quick?.channel || "";
          if (front !== owner.toLowerCase()) {
            cmdSure = null;
            return toolNo(owner, front ? `Twitch in front is ${front}'s stream, not ${owner}'s. Switch to ${owner}'s stream to use their commands.` : `Open ${owner}'s stream on Twitch first.`);
          }
          if (!sending) return toExt({ t: "ext-say", text: line, send: false });
          if (!armed) {
            cmdSure = { owner, i, at: Date.now() };
            render();
            setTimeout(() => cmdSure?.owner === owner && cmdSure.i === i && Date.now() - cmdSure.at >= 4000 && ((cmdSure = null), render()), 4100);
            return;
          }
          cmdSure = null;
          render();
          toExt({ t: "ext-say", text: line, send: true });
        });
        row.append(b);
      });
      if (cmds.length) into.append(row);
      else if (!quickEditing) into.append(el("p", "modact__hint", `Quick buttons for ${owner}'s commands, like !discord. Each stream keeps its own. A tap puts it in Twitch's chat box for you to send.`));
      if (quickEditing) {
        // Type it in, or send it (with a Send? check first).
        const pick = el("div", "tools__pick modact__tap");
        pick.setAttribute("role", "radiogroup");
        pick.setAttribute("aria-label", "When you tap a command");
        for (const [v, text] of [["type", "Type it in chat box"], ["send", "Send it (asks first)"]]) {
          const b = el("button", "tools__pickbtn", text);
          b.type = "button";
          b.setAttribute("role", "radio");
          b.setAttribute("aria-checked", String(cmdTap() === v));
          b.addEventListener("click", () => { put("cmdTap", v); cmdSure = null; render(); });
          pick.append(b);
        }
        into.append(el("p", "modact__hint modact__taplabel", "When you tap a command:"), pick);
        const form = el("form", "modact__add");
        const cmd = draftInput("cmdStart", "A command, like !discord", 120);
        form.append(cmd, tbtn("Add", "tools__btn--sm modact__save", null, { submit: true }));
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const line = cmd.value.replace(/\s+/g, " ").trim();
          if (!line) return toolNo(owner, "Type a command first, like !discord.");
          putQuickCmds(owner, [...cmds, { start: line }]);
          delete toolDrafts.cmdStart;
          render();
        });
        into.append(form);
      }

      area("stars");
      // ----- Your starred rewards on this channel.
      const stars = quick.starredBy?.[owner] || (quick.channel === owner ? quick.starred : []) || [];
      const sh = el("div", "modact__subhead");
      sh.append(el("span", "modact__sub", "Favorite redeems"));
      into.append(sh);
      if (stars.length) {
        // Tiles like Twitch's own rewards: the reward's color and picture, its cost, the name under it.
        const look = quick.rewards?.[owner] || {};
        const row2 = el("div", "modact__rewards");
        for (const title of stars) row2.append(rewardTile(title, look.byTitle?.[title] || {}, look));
        into.append(row2);
      } else into.append(el("p", "modact__hint", `Star a reward in ${owner}'s channel points menu on Twitch and it shows here.`));
    }

    // ----- Redeems still waiting.
    const waiting = (s?.reds || []).filter((r) => r.status === "unfulfilled");
    if (waiting.length) {
      area("reds");
      const wh = el("div", "modact__subhead");
      wh.append(el("span", "modact__sub", `Waiting redeems · ${waiting.length}`));
      into.append(wh);
      const list = el("div", "modact__reds");
      for (const r of waiting.slice(0, 3)) {
        const row = el("div", "modact__red");
        const words = el("div", "modact__redwords");
        const name = el("b", "modact__redwho", r.user);
        paintName(name, colorOf(r.user));
        const line = el("div", "modact__redline");
        line.append(name, document.createTextNode(` redeemed ${r.title}`));
        words.append(line);
        if (r.input) words.append(el("div", "modact__input", `“${r.input}”`));
        row.append(words);
        const btns = el("div", "modact__btns");
        if (r.own || !s.can?.points) {
          const busy = waitingOn(owner, (w) => w.x?.id === r.id);
          btns.append(
            tbtn("Done", "tools__btn--sm", () => sendTool(owner, "fulfill", { id: r.id, rid: r.rid }), { busy, title: "Mark it done" }),
            tbtn("Refund", "tools__btn--sm modact__refund", () => sendTool(owner, "refund", { id: r.id, rid: r.rid }), { off: busy, title: `Give ${r.user} their ${r.cost.toLocaleString()} points back` }),
          );
        } else {
          const q = el("a", "modact__queue", "Reward queue");
          q.href = `https://www.twitch.tv/popout/${encodeURIComponent(owner)}/reward-queue`;
          q.target = "_blank";
          q.rel = "noopener";
          q.title = "Made on Twitch: refund or complete it in Twitch's reward queue";
          btns.append(q);
        }
        row.append(btns);
        list.append(row);
      }
      into.append(list);
      if (waiting.length > 3) {
        const more = el("button", "modact__more", `${waiting.length - 3} more waiting`);
        more.type = "button";
        more.addEventListener("click", () => { toolsPage = "points"; toolsPageAt = Date.now(); show("tools"); });
        into.append(more);
      }
    }
    // ----- The Redeems part on its own (&part=redeems): every reward on the channel, your
    // favorites first, then the rest from cheapest up. Every tile has a star in its corner:
    // gold on a favorite, faint on the rest. A tap makes it a favorite (it moves to the top)
    // or takes it back. Favorites are kept by the extension, on this computer, the same ones
    // the star in Twitch's channel points menu sets (ext-star; up to 20 a channel).
    // A search box over the tiles narrows them as you type: every word has to be in the
    // redeem's name (Esc clears it). It hides tiles in place, so typing never redraws the panel.
    if (PART === "redeems" && quick) {
      area("all");
      const look = quick.rewards?.[owner] || {};
      const favs = (quick.starredBy?.[owner] || (quick.channel === owner ? quick.starred : []) || []).filter((t, i, list) => list.indexOf(t) === i);
      const rest = (look.all || []).filter((r) => r && r.title && !favs.includes(r.title)).sort((x, y) => (x.cost || 0) - (y.cost || 0));
      if (favs.length || rest.length) {
        const grid = el("div", "modact__rewards modact__rewards--all");
        const full = favs.length >= 20;
        const starred = (title, info, fav) => {
          const wrap = el("div", "modact__rwrap");
          const star = el("button", `modact__rstar${fav ? " modact__rstar--on" : ""}`);
          star.type = "button";
          star.innerHTML = svg(TI.star, 12);
          star.setAttribute("aria-pressed", String(fav));
          star.disabled = !fav && full;
          star.title = fav ? `Take “${title}” out of your favorites` : full ? "You have 20 favorites here, which is the most. Take one out first." : `Make “${title}” a favorite: it moves to the top`;
          star.setAttribute("aria-label", star.title);
          star.addEventListener("click", () => {
            // Shown at once; the extension saves it and sends the list back.
            quick.starredBy = { ...quick.starredBy, [owner]: fav ? favs.filter((t) => t !== title) : [...favs, title] };
            toExt({ t: "ext-star", channel: owner, title, on: !fav });
            render();
          });
          wrap.append(rewardTile(title, info, look, fav), star);
          wrap.dataset.find = title.toLowerCase();
          return wrap;
        };
        for (const title of favs) grid.append(starred(title, look.byTitle?.[title] || (look.all || []).find((r) => r.title === title) || {}, true));
        for (const r of rest) grid.append(starred(r.title, r, false));
        const findWrap = el("label", "tools__at modact__findwrap");
        const glass = el("span", "tools__atsign modact__findicon");
        glass.innerHTML = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="8.5" cy="8.5" r="5.5"/><path d="M12.6 12.6L17 17"/></svg>';
        const find = el("input", "tools__field modact__find");
        find.type = "search";
        find.placeholder = "Search redeems";
        find.autocomplete = "off";
        find.spellcheck = false;
        find.maxLength = 80;
        find.value = redeemFind;
        find.dataset.key = "redeemfind";
        find.setAttribute("aria-label", `Search ${owner}'s redeems`);
        const none = el("p", "modact__hint modact__findnone");
        const narrow = () => {
          const words = redeemFind.toLowerCase().split(/\s+/).filter(Boolean);
          let hits = 0;
          for (const w of grid.children) {
            w.hidden = !words.every((x) => w.dataset.find.includes(x));
            if (!w.hidden) hits++;
          }
          none.hidden = hits > 0;
          none.textContent = `No redeems with “${redeemFind.trim()}” in the name.`;
        };
        find.addEventListener("input", () => {
          redeemFind = find.value;
          narrow();
        });
        find.addEventListener("keydown", (e) => {
          if (e.key !== "Escape" || !find.value) return;
          e.preventDefault();
          find.value = redeemFind = "";
          narrow();
        });
        findWrap.append(glass, find);
        narrow();
        into.append(findWrap, grid, none);
      }
      if (!rest.length) into.append(el("p", "modact__hint", favs.length ? `Only your favorites so far. The rest of ${owner}'s redeems show here once they've loaded (the extension needs its latest update).` : `${owner}'s redeems show here once they've loaded. Tap a redeem's star and it goes to the top.`));
    }
    // ----- Chatter Notes for Streamer (Alex, 12-16; his name for notes on people): every note on this channel, shown the way the
    // streamer sees it in their chat in OBS (the note in gold just above the name), and who
    // wrote it. Add one by name here, or right-click a name in Twitch chat (the extension).
    // The × on your own takes it back; writing another on the same person replaces yours.
    // Only the streamer and their mods see them all; anyone else they've added back sees just their own.
    if (conn(owner)?.mutual) {
      area("pnotes");
      wantPersonNotes(owner);
      const notes = Object.values(pnotesBy[owner] || {}).sort((a, b) => a.chatter.localeCompare(b.chatter) || a.at - b.at);
      const head = el("div", "modact__subhead");
      head.append(el("span", "modact__sub", notes.length ? `Chatter Notes for Streamer · ${notes.length}` : "Chatter Notes for Streamer"));
      into.append(head);
      if (notes.length) {
        const list = el("div", "pnotes");
        for (const n of notes) {
          const row = el("div", "pnotes__row");
          const words = el("div", "pnotes__words");
          const who = el("span", "pnotes__who", n.chatter);
          paintName(who, colorOf(n.chatter));
          words.append(el("span", "pnotes__text", n.text), who);
          row.append(words);
          if (n.from !== me.login) row.append(el("span", "pnotes__by", `by ${n.from}`));
          else {
            const x = el("button", "pnotes__x", "×");
            x.type = "button";
            x.title = `Take back your note on ${n.chatter}`;
            x.setAttribute("aria-label", x.title);
            x.addEventListener("click", () => {
              x.disabled = true;
              relay({ t: "unpnote", channel: owner, chatter: n.chatter, from: n.from });
            });
            row.append(x);
          }
          list.append(row);
        }
        into.append(list);
      } else into.append(el("p", "modact__hint", `A short note about someone, shown above their name in ${owner}'s chat in OBS. Only ${owner} and their mods see it.`));
      const form = el("form", "modact__add pnotes__add");
      const text = draftInput("pnoteText", "Seems sketchy", 60);
      text.setAttribute("aria-label", "The note");
      const sending = !!pnoteSending && pnoteSending.channel === owner;
      form.append(nameBox("pnoteWho", "Who it's about", "Who the note is about"), text, tbtn("Add", "tools__btn--sm modact__save", null, { submit: true, busy: sending, title: `Show it above their name in ${owner}'s chat` }));
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = needName("pnoteWho", "Type who the note is about first.");
        if (!name) return;
        const words = String(toolDrafts.pnoteText || "").replace(/\s+/g, " ").trim();
        if (!words) {
          document.querySelector('[data-key="pnoteText"]')?.focus();
          return toolNo(owner, "Type the note first.");
        }
        if (!relay({ t: "pnote", channel: owner, chatter: name, text: words })) return;
        const sent = (pnoteSending = { channel: owner, chatter: name, at: Date.now() });
        // Nothing back in 8 seconds: say so, and the boxes keep what was typed.
        setTimeout(() => pnoteSending === sent && ((pnoteSending = null), toolNo(owner, "That note didn't go through. Try again.")), 8000);
        render();
      });
      into.append(form);
    }
    for (const k of ["all", "stars", "reds"]) if (areas[k]) sec.append(areas[k]);
    // ----- Chat tools (Alex, 12-16): Your commands, Chatter Notes for Streamer, Shout out and
    // Gift a sub in one fold, right under the redeems. Its heading folds it away or opens it;
    // the panel remembers which. Folded, the heading says what's inside. Gift a sub keeps its
    // own area, color and name box (never mixed with the free ones).
    const inFold = ["cmds", "pnotes", "shout", "gift"].filter((k) => areas[k]);
    if (inFold.length) {
      const open = PART === "chattools" || get("chatToolsOpen", true); // the dashboard's Commands tab is Chat tools alone: always open, no heading
      const fold = el("div", `modfold${open ? "" : " modfold--closed"}`);
      const toggle = el("button", "sv__toggle modfold__toggle");
      toggle.type = "button";
      toggle.title = open ? "Fold Chat tools away" : "Show Chat tools";
      toggle.setAttribute("aria-expanded", String(open));
      toggle.append(el("span", "modfold__title", "Chat tools"));
      const names = { cmds: "Commands", pnotes: "Notes", shout: "Shout out", gift: "Gift sub" };
      if (!open) toggle.append(el("span", "sv__says modfold__says", inFold.map((k) => names[k]).join(" · ")));
      toggle.addEventListener("click", () => {
        put("chatToolsOpen", !open);
        render();
      });
      fold.append(toggle);
      if (open) {
        const body = el("div", "modfold__body");
        for (const k of inFold) body.append(areas[k]);
        fold.append(body);
      }
      sec.append(fold);
    }
    return { top: sec.childNodes.length ? sec : null, low: null };
  }
  // How the streamer's taken what you've sent them this stream: a chip per kind of answer
  // (Yes ×2, a heart), how many are still waiting, and the latest one in words.
  function modReacts(owner) {
    const since = streamSince(owner);
    const mine = Object.values(questions).filter((q) => q.from === me.login && q.to === owner && q.at >= since && !q.withdrawn);
    if (!mine.length) return null;
    const sec = el("section", "modreact");
    sec.append(el("div", "mod__label", `How ${owner} answered you`));
    const chips = el("div", "modreact__chips");
    const by = {};
    for (const q of mine) if (q.answer) by[q.answer.code] = (by[q.answer.code] || 0) + 1;
    for (const code of [...STANDARD, "c", "x"]) {
      if (!by[code]) continue;
      const c = el("span", `modreact__chip answer--${code}`);
      const i = el("span", "modreact__ico");
      i.innerHTML = svg(ANSWERS[code].icon, 12);
      c.append(i, el("span", "", `${ANSWERS[code].label || "Picked"}${by[code] > 1 ? ` ×${by[code]}` : ""}`));
      chips.append(c);
    }
    const open = mine.filter((q) => !q.answer);
    const seen = open.filter((q) => q.seenAt).length, waiting = open.length - seen;
    if (seen) chips.append(el("span", "modreact__chip modreact__chip--quiet", `Seen${seen > 1 ? ` ×${seen}` : ""}`));
    if (waiting) chips.append(el("span", "modreact__chip modreact__chip--quiet", `Waiting${waiting > 1 ? ` ×${waiting}` : ""}`));
    sec.append(chips);
    const last = mine.filter((q) => q.answer).sort((a, b) => (b.answer.at || b.at) - (a.answer.at || a.at))[0];
    if (last) {
      const line = el("p", "modreact__last");
      line.append(el("b", "", said(last.answer)), document.createTextNode(` to “${last.text}” · ${ago(last.answer.at || last.at)}`));
      sec.append(line);
    }
    return sec;
  }

  // The streamer's numbers under their name, the same row they see above their chat. Live:
  // this stream so far. Offline: the last stream's, with 0 live viewers. The row is always
  // there: until the streamer's dock has shared numbers (or while they're live on a stream it
  // hasn't counted), live viewers come from Twitch and the rest show "–".
  function modStats(owner) {
    const a = toolsOf[owner]?.stats, b = get("lastStreamStats", {})[owner];
    let t = a && b ? ((a.at || 0) >= (b.at || 0) ? a : b) : a || b;
    if (!t?.stream) t = null;
    const onAir = streaming(owner);
    if (t && onAir && !t.live) t = null; // a new stream the dock hasn't counted: last stream's numbers would mislead
    // The same once Twitch says when this stream began: numbers from a stream that ended two
    // hours or more before it are last stream's, whatever they say (her dock may have closed
    // while they still said live).
    const began = liveOf[owner]?.started;
    if (t && onAir && began && Date.parse(t.stream) !== began && !tallyCarries(t.at, new Date(began).toISOString())) t = null;
    const live = onAir && !!t?.live;
    const zero = { avg: 0, peak: 0, chatters: 0, subs: 0, resubs: 0, gifts: 0, bits: 0, follows: 0 };
    const shown = { ...zero, ...(t || {}), now: live ? t.now || 0 : onAir ? liveOf[owner]?.viewers || 0 : 0 };
    const row = el("div", `tally mod__tally${live || (onAir && !t) ? "" : " mod__tally--last"}`);
    row.append(...tallyItems(shown));
    if (!t) {
      // Only Twitch's live count is known: the rest waits for the streamer's dock.
      for (const it of row.querySelectorAll(".tally__item:not(.tally__item--now)")) {
        it.querySelector(".tally__num").textContent = "–";
        it.classList.remove("tally__item--there");
        it.removeAttribute("data-tip");
        it.title = `Comes from ${owner}'s OBS dock once it's open on StreamSpace`;
      }
    }
    row.title = !t ? `Live viewers from Twitch. The rest shows once ${owner}'s OBS dock has been open on StreamSpace's latest version.`
      : live ? `${owner}'s stream so far`
      : `${owner}'s last stream${t.at ? ` (ended ${new Date(t.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })})` : ""}`;
    return row;
  }
  // ----- A channel you're watching that Mod isn't about: not yours, not one you mod, not a
  // connection (Alex, 12-16: "be on somebody random's channel that I don't know and be able
  // to favorite theirs and have it show up in the sidebar"). Mod shows that channel with your
  // own things for it (see modActions). It's never in the bar above, which is only the channels
  // you mod (Alex, 2026-12-20); from one of those, the name row brings you back (backHere).
  function visitChannel() {
    if (!EMBED || QUICK || !me || !watching || watching === me.login) return "";
    return modOwner() === watching ? "" : watching;
  }
  // Showing one of your streamers while you're on a channel you don't mod: the name row says
  // which stream you're on, and clicking it goes back to that one.
  function backHere() {
    if (!EMBED || QUICK || !me || !tabChannel || tabChannel === me.login || modChannels().includes(tabChannel)) return null;
    const here = tabChannel;
    const b = el("button", "mod__where mod__where--back", `Stream you're on: ${here}`);
    b.type = "button";
    b.title = `Show ${here} here`;
    b.addEventListener("click", () => {
      watching = here;
      svPicked = "";
      render();
    });
    return b;
  }
  function visitPanel(ch) {
    wantPic(ch);
    const panel = el("div", "panel mod mod--visit");
    const head = el("div", "mod__head");
    const link = el("a", "mod__link");
    link.href = `https://www.twitch.tv/${encodeURIComponent(ch)}`;
    link.target = "_blank";
    link.rel = "noopener";
    link.title = `Open twitch.tv/${ch}`;
    if (pics[ch]) {
      const img = el("img", "mod__pic");
      img.src = pics[ch];
      img.alt = "";
      link.append(img);
    }
    const name = el("span", "mod__name", ch);
    paintName(name, colorOf(ch));
    link.append(name);
    head.append(link, el("span", "mod__where mod__where--here", "On this stream"));
    panel.append(head);
    const acts = modActions(ch);
    if (acts?.top) panel.append(acts.top);
    const toast = toolToast(ch);
    if (toast) panel.append(toast);
    return panel;
  }
  function modPanel() {
    const visit = visitChannel();
    if (visit) return visitPanel(visit);
    const owner = modOwner();
    const panel = el("div", "panel mod");
    if (!owner) {
      panel.append(el("p", "panel__sub", "Open a stream you mod for. Once you and the streamer have added each other, the group feed and your messages with them show up here."));
      if (coOn()) panel.append(coBox());
      panel.append(cardList());
      return panel;
    }
    if (QUICK) return quickMod(owner);
    // On their stream you're locked to them: their photo and name, no picker. Off it (no
    // streamer here who's a connection), pick whose.
    const locked = !!tabChannel && tabChannel === owner;
    const head = el("div", "mod__head");
    // Their picture and name are a link to their Twitch channel (a new tab).
    const link = el("a", "mod__link");
    link.href = `https://www.twitch.tv/${encodeURIComponent(owner)}`;
    link.target = "_blank";
    link.rel = "noopener";
    link.title = `Open twitch.tv/${owner}`;
    if (pics[owner]) {
      // No ring: their status shows as the little pixel person beside their name.
      const img = el("img", "mod__pic");
      img.src = pics[owner];
      img.alt = "";
      link.append(img);
    }
    const able = connections.filter((c) => c.mutual).map((c) => c.login);
    const modFor = modLists?.modFor || [];
    const choices = [...able.filter((l) => modFor.includes(l)), ...able.filter((l) => !modFor.includes(l))];
    // The top bar picks among the channels you mod; the drop-down is only for when Twitch
    // hasn't said of any.
    if (!locked && choices.length > 1 && !modChannels().length) {
      const pick = el("select", "mod__pick");
      pick.title = "Whose stream";
      pick.replaceChildren(...choices.map((l) => new Option(l, l)));
      pick.value = owner;
      pick.addEventListener("change", () => {
        svPicked = pick.value;
        watching = ""; // picked by hand: stop following the tab until it changes channel
        render();
      });
      head.append(pick);
    } else {
      const name = el("span", "mod__name", owner);
      paintName(name, colorOf(owner));
      link.append(name);
    }
    if (link.childNodes.length) head.prepend(link);
    const c = conn(owner);
    // Their status, as the same pixel person (with a sword for Available mod) as yours.
    if (c?.mutual) {
      const status = !c.online ? "offline" : c.idle ? "idle" : c.modding ? "modding" : "online";
      const mark = el("span", `presence presence--${status} mod__status`);
      mark.title = `${owner}: ${status === "offline" ? "offline in StreamSpace" : STATUS[status].label}`;
      mark.setAttribute("aria-label", mark.title);
      head.append(mark);
    }
    // (Live viewers aren't repeated here: they're in the numbers row below, beside the average.)
    head.append((!locked && backHere()) || el("span", `mod__where${locked ? " mod__where--here" : ""}`, locked ? "On this stream" : c?.online ? "online" : "Not the stream you're on"));
    panel.append(head);
    const stats = modStats(owner);
    if (stats) panel.append(stats);
    panel.append(modsRow(owner));
    // Then the group feed (Alex, 2026-12-20: the streamer's name and numbers go above it, the
    // other mods between), drawn by drawStreamerView after this is on the page.
    // The two share one small box, set in from everything around it (Alex, 2026-12-20).
    const talk = el("div", "mod__talk");
    talk.append(svEl);
    panel.append(talk);
    // Right under it: the message box straight to the streamer.
    if (c?.mutual || coOn()) {
      const box = el("div", "mod__send");
      box.append(...streamerBox(owner));
      talk.append(box);
    }

    // Then the rest: this stream's comments, then DMs with their mods online now.
    askStreamNotes(owner);
    const acts = modActions(owner), reacts = modReacts(owner);
    if (acts?.top) panel.append(acts.top);
    if (reacts) panel.append(reacts);
    panel.append(modFeed(owner), modDms(owner));

    const others = Object.keys(inbox).filter((id) => inbox[id].from !== owner && !inbox[id].done).sort((a, b) => inbox[b].at - inbox[a].at);
    if (others.length) {
      panel.append(el("div", "mod__label", "Waiting from others"), inboxList(others));
    }
    if (acts?.low) panel.append(acts.low);
    const toast = toolToast(owner);
    if (toast) panel.append(toast);
    return panel;
  }

  // Mod in the quick panel (a panel in Twitch's Stream Manager, short or tall). This is where
  // messaging the streamer mainly happens, so it carries what Twitch's own mod panels don't:
  //   - at the top, what's going on: the group feed (everyone talking to the streamer, and
  //     their answers), then anything waiting on you
  //   - quick redeems: your favorite rewards on this channel and the redeems still waiting
  //   - your commands for this channel
  //   - how the streamer has taken what you sent, this stream's notes and flags, and the
  //     active mods (their DMs)
  // That part scrolls. Pinned under it, always in view: the message box to the streamer, with
  // the three kinds of message as shortcuts under it (Question, Quick info, !vanish). A
  // shortcut picks the kind (the box takes its color); Enter sends.
  // Left out because Twitch's Stream Manager already has them: the stream's numbers,
  // shoutouts and gifting a sub.
  const QUICK_KINDS = [
    ["ask", "Question", "They answer with one tap (loved, yes, no or maybe), or type a reply. Every mod sees it in the group feed.", () => GLYPH.m, "What do you want to ask?"],
    ["info", "Mod message", "A message in chat that only StreamSpace people see: the streamer and every mod. It pops up on the streamer's screen with your name, then stays in chat and the group feed, where anyone can react.", () => FLASH_ICONS.info, "Say something to the streamer and mods"],
    ["love", "!vanish", "A short note, gone from their screen after 30 seconds. It stays in the group feed and the VOD, where every mod sees it.", () => FLASH_ICONS.love, "Say something quick"],
  ];
  // Tangia (tangia.co: sounds, TTS, media share a viewer pays to set off on stream). Tangia has
  // no public way for another tool to list or set off a channel's interactions, and its terms
  // forbid scripts and browser plug-ins doing so, so this is only a link: the channel's own
  // Tangia page, in a new tab, where picking and paying stay yours. It's paid, so it has its
  // own area and color, apart from the free redeems.
  function tangiaArea(owner) {
    const sec = el("section", "modact qk__tangia");
    const area = el("div", "modact__area modact__area--tangia");
    const head = el("div", "modact__subhead");
    head.append(el("span", "modact__sub", "Tangia"));
    const link = el("a", "qk__link", `Open ${owner}'s Tangia`);
    link.href = `https://tangia.co/${encodeURIComponent(owner)}`;
    link.target = "_blank";
    link.rel = "noopener";
    link.title = `Open tangia.co/${owner} in a new tab. You pick and pay there. (Shows nothing if ${owner} doesn't use Tangia.)`;
    area.append(head, link);
    sec.append(area);
    return sec;
  }
  // The other channels you mod that are live right now: their faces, to see at a glance.
  // A click opens that channel in a new tab: its Stream Manager where you're a mod (so the
  // panel is there too), otherwise its Twitch page. Nothing shows while none are live.
  let qkLive = ""; // who the row last showed, so it's redrawn when that changes
  const liveOthers = (owner) => modChannels().filter((l) => l !== owner && l !== me.login && streaming(l));
  function liveRow(owner) {
    const modFor = modLists?.modFor || [];
    const live = liveOthers(owner);
    qkLive = live.join();
    if (!live.length) return null;
    const sec = el("section", "qk__live");
    sec.append(el("div", "mod__label", `Live now · ${live.length === 1 ? "another channel you mod" : "other channels you mod"}`));
    const row = el("div", "qk__faces");
    for (const login of live) {
      const mod = modFor.includes(login);
      const a = el("a", "qk__face");
      a.href = mod ? `https://dashboard.twitch.tv/u/${encodeURIComponent(login)}/stream-manager` : `https://www.twitch.tv/${encodeURIComponent(login)}`;
      a.target = "_blank";
      a.rel = "noopener";
      a.title = mod ? `${login} is live. Open their Stream Manager in a new tab.` : `${login} is live. Open their stream in a new tab.`;
      if (colorOf(login)) a.style.setProperty("--c", colorOf(login));
      if (pics[login]) {
        const img = el("img", "qk__facepic");
        img.src = pics[login];
        img.alt = "";
        a.append(img);
      } else a.append(el("span", "qk__facepic qk__facepic--letter", login[0].toUpperCase()));
      a.append(el("span", "qk__facename", login));
      row.append(a);
    }
    sec.append(row);
    return sec;
  }
  // The Messages to the streamer part on its own (&part=messages): your portal to the
  // streamer. Who they are and whether they can see you right now at the top; then only
  // what's between the two of you this stream, as a conversation (what you asked on the
  // right with how they answered under it, what they've asked you on the left with its
  // answer buttons), newest at the bottom; then the message box. Nothing else.
  function portalTop(owner) {
    const c = conn(owner);
    const head = el("div", "portal__head");
    const face = pics[owner] ? el("img", "portal__pic") : el("span", "portal__pic portal__pic--letter", owner[0].toUpperCase());
    if (pics[owner]) {
      face.src = pics[owner];
      face.alt = "";
    }
    const live = streaming(owner);
    if (live) face.classList.add("portal__pic--live");
    const who = el("div", "portal__who");
    const name = el("b", "portal__name", owner);
    paintName(name, colorOf(owner));
    const there = !!c?.online;
    const state = el("span", `portal__state${there ? " portal__state--there" : ""}`, `${live ? "Live" : "Offline"} · ${there ? "sees your messages now" : "StreamSpace closed, messages wait"}`);
    state.title = there ? `${owner} has StreamSpace open: what you send shows on their screen.` : `${owner} doesn't have StreamSpace open right now. Questions and info wait for them; !vanish notes don't.`;
    who.append(name, state);
    head.append(face, who);

    const since = streamSince(owner);
    const rows = [];
    for (const q of Object.values(questions)) {
      if (q.from !== me.login || q.to !== owner || q.at < since || q.withdrawn) continue;
      const row = el("div", "portal__row portal__row--me");
      row.append(el("div", "portal__bubble", q.text));
      const meta = el("div", "portal__meta");
      if (q.answer) {
        const a = el("span", `portal__answer answer--${q.answer.code}`);
        const i = el("span", "modreact__ico");
        i.innerHTML = svg(ANSWERS[q.answer.code]?.icon || "", 12);
        a.append(i, el("span", "", said(q.answer)));
        meta.append(a);
      } else meta.append(el("span", "portal__wait", q.seenAt ? "Seen" : "Waiting"));
      meta.append(el("span", "portal__ago", ago((q.answer && q.answer.at) || q.at)));
      row.append(meta);
      rows.push([q.at, row]);
    }
    for (const id of Object.keys(inbox)) {
      if (inbox[id].from !== owner || inbox[id].done) continue;
      const row = el("div", "portal__row portal__row--them");
      row.append(inboxRow(id));
      rows.push([inbox[id].at, row]);
    }
    // (Drawn bottom-up, so it opens on the newest and stays there as more comes in.)
    const thread = el("div", "qk__scroll portal__thread");
    thread.setAttribute("role", "log");
    thread.setAttribute("aria-label", `You and ${owner}, this stream`);
    if (rows.length) thread.append(...rows.sort((a, b) => b[0] - a[0]).map((r) => r[1]));
    else thread.append(el("p", "portal__empty", `Nothing between you and ${owner} yet this stream. Ask a question, send info, or drop a !vanish note below.`));
    return [head, thread];
  }
  // Secret Chat on this channel this stream (the relay's chat notes marked secret: only
  // the writer's connections and the channel's mods get them, never the streamer), newest at
  // the bottom like Messages. Yours on the right. Read only: they're written in Twitch's chat
  // box, which keeps each next to the chat line it was written under.
  function connectionsThread(owner) {
    const since = streamSince(owner);
    const list = [...(streamNotes[owner]?.values() || [])].filter((n) => n.secret && n.body && n.at >= since).sort((a, b) => b.at - a.at);
    const thread = el("div", "qk__scroll portal__thread");
    thread.setAttribute("role", "log");
    thread.setAttribute("aria-label", `Secret Chat in ${owner}'s chat, this stream`);
    for (const n of list) {
      const mine = n.from === me?.login;
      const row = el("div", `portal__row portal__row--${mine ? "me" : "them"} cchat__row`);
      if (!mine) {
        const who = el("b", "cchat__who", n.from);
        paintName(who, colorOf(n.from));
        row.append(who);
      }
      row.append(el("div", `portal__bubble${mine ? "" : " cchat__bubble--them"}`, n.body));
      const meta = el("div", "portal__meta");
      meta.append(el("span", "portal__ago", ago(n.at)));
      row.append(meta);
      thread.append(row);
    }
    if (!list.length) thread.append(el("p", "portal__empty", `No Secret Chat in ${owner}'s chat yet this stream. Only your connections see these, never ${owner}.`));
    return thread;
  }
  function quickMod(owner) {
    const panel = el("div", `panel mod qk${PART === "messages" ? " portal" : ""}`);
    let scroll = el("div", "qk__scroll");
    if (PART === "connections") {
      askStreamNotes(owner);
      panel.classList.add("portal");
      panel.append(connectionsThread(owner));
      const foot = el("div", "qk__foot");
      foot.append(el("p", "qk__note", "Write one in the chat box's Secret Chat tab."));
      panel.append(foot);
      return panel;
    }
    if (PART === "messages") {
      const [head, thread] = portalTop(owner);
      panel.append(head);
      scroll = thread;
    } else {
      scroll.append(svEl);
      const open = Object.keys(inbox).filter((id) => !inbox[id].done).sort((a, b) => inbox[b].at - inbox[a].at);
      if (open.length) {
        const waiting = inboxList(open);
        waiting.classList.add("qk__inbox");
        scroll.append(waiting);
      }
      askStreamNotes(owner);
      const acts = modActions(owner), reacts = modReacts(owner);
      if (acts?.top) scroll.append(acts.top);
      // A redeems panel with nothing to draw says why, so it's never just blank.
      const need = PART === "redeems" ? ".modact__area--all, .modact__area--reds" : PART === "favorites" ? ".modact__area--stars" : "";
      if (need && !acts?.top?.querySelector(need)) scroll.append(el("p", "modact__hint qk__parthint", `${owner}'s redeems show here on a stream you mod, once you and ${owner} have added each other.`));
      scroll.append(tangiaArea(owner));
      const live = liveRow(owner);
      if (live) scroll.append(live);
      if (reacts) scroll.append(reacts);
      scroll.append(modFeed(owner), modDms(owner));
    }
    const foot = el("div", "qk__foot");
    const toast = toolToast(owner);
    if (toast) foot.append(toast);
    panel.append(scroll, foot);
    if (!conn(owner)?.mutual && !coOn()) {
      foot.append(el("p", "qk__note", `Once you and ${owner} have added each other (the Connections button up top), you can message them from here.`));
      return panel;
    }
    foot.append(...streamerBox(owner));
    return panel;
  }
  // The message box to the streamer, and the three kinds under it (Question, Info, !vanish).
  // In the quick panel, and right under the group feed on Mod (Alex, 2026-12-20).
  // ----- Co-stream (Alex, 2026-12-28): two of your connections streaming together, picked with
  // the co-stream button on the dashboard's rail (the extension keeps who, "ext-costream").
  // While it's on, the message box asks who it's for with just their pictures: one, the other,
  // or the two overlapping for both. Nobody is picked to begin with, so nothing goes to the
  // wrong one. Both means one copy each: each of them, and their mods, sees only their own.
  let co = null; // { people: [login, login], pick: "" | login | "both" }
  function gotCo(m) {
    const people = m.on && Array.isArray(m.people) ? [...new Set(m.people.map((l) => String(l).toLowerCase()).filter((l) => /^[a-z0-9_]{1,25}$/.test(l)))] : [];
    const same = people.join() === (co?.people.join() || "");
    // The switch in the dashboard's bottom bar is the same choice as the pictures here.
    const pick = ["both", ...people].includes(m.pick) ? m.pick : "";
    if (same && (!co || m.pick === undefined || pick === co.pick)) return;
    co = people.length === 2 ? { people, pick } : null;
    askDraft.note = "";
    if (me) render();
  }
  const coOn = () => !!co && co.people.every((l) => conn(l)?.mutual);
  const coTo = () => (co.pick === "both" ? co.people : co.pick ? [co.pick] : []);
  function coFaces() {
    const row = el("div", "co");
    row.setAttribute("role", "radiogroup");
    row.setAttribute("aria-label", "Who to send to");
    for (const [value, who] of [...co.people.map((l) => [l, [l]]), ["both", co.people]]) {
      const b = el("button", `co__face${who.length > 1 ? " co__face--both" : ""}${co.pick === value ? " co__face--on" : ""}`);
      b.type = "button";
      b.title = who.length > 1 ? `Send to both: ${who.join(" and ")}` : `Send to ${who[0]}`;
      b.setAttribute("role", "radio");
      b.setAttribute("aria-label", b.title);
      b.setAttribute("aria-checked", String(co.pick === value));
      for (const l of who) {
        const pic = el("span", "co__pic");
        if (pics[l]) {
          const img = el("img");
          img.src = pics[l];
          img.alt = "";
          pic.append(img);
        } else pic.append(l[0].toUpperCase());
        b.append(pic);
      }
      b.addEventListener("click", () => {
        co.pick = value;
        toExt({ t: "ext-costream-pick", pick: value });
        askDraft.note = "";
        render();
        document.querySelector('[data-key="qk"]')?.focus();
      });
      row.append(b);
    }
    return row;
  }

  // The same box on its own, where there's no streamer's page around it (Messenger).
  function coBox() {
    const box = el("div", "mod__send co__box");
    box.append(...streamerBox(""));
    return box;
  }

  function streamerBox(owner) {
    const both = coOn();
    const to = both ? coTo() : [owner];
    if (both) owner = to.length ? to.join(" and ") : "one of them, or both";
    const mode = QUICK_KINDS.some(([v]) => v === askDraft.mode) ? askDraft.mode : "ask";
    // One of their VIPs, not a mod: the same three kinds, called a VIP's (the relay marks them).
    const vip = to.length > 0 && to.every((l) => conn(l)?.vip);
    const kinds3 = !vip ? QUICK_KINDS : QUICK_KINDS.map((k) => (k[0] === "info" ? ["info", "VIP message", `A message to ${owner} from you as one of their VIPs. It pops up on their screen with your name, in VIP pink, then stays in chat and the group feed, where their mods see it too.`, k[3], k[4]] : k[0] === "ask" ? ["ask", "VIP question", "They answer with one tap (loved, yes, no or maybe), or type a reply. Their mods see it in the group feed too.", k[3], k[4]] : k));
    const kind = kinds3.find(([v]) => v === mode);
    const input = messageBox(kind[4], askDraft.text);
    input.dataset.key = "qk";
    input.classList.add("qk__input");
    input.maxLength = mode === "love" ? 80 : MAX_LEN;
    input.setAttribute("aria-label", `${kind[1]} to ${owner}`);
    input.addEventListener("input", () => (askDraft.text = input.value));
    const form = el("form", `qk__bar qk__bar--${mode}${vip ? " qk__bar--vip" : ""} sendrow`);
    const send = el("button", "send__go qk__go sendbtn");
    send.type = "submit";
    send.title = `Send to ${owner}`;
    send.setAttribute("aria-label", send.title);
    send.textContent = "Send";
    form.append(input, send);
    stripTypes(form, input);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = clean(input.value);
      if (!text) return;
      if (!to.length) {
        askDraft.note = "Pick who it's for first.";
        return render();
      }
      if (mode === "ask") to.forEach((l) => ask(l, text));
      else sendFlash(mode, to, text);
    });
    const kinds = el("div", "qk__kinds");
    kinds.setAttribute("role", "radiogroup");
    kinds.setAttribute("aria-label", `What you're sending ${owner}`);
    if (vip) kinds.classList.add("qk__kinds--vip");
    for (const [value, label, tip, icon] of kinds3) {
      const b = el("button", `qk__kind qk__kind--${value}${value === mode ? " qk__kind--on" : ""}`);
      b.type = "button";
      b.title = tip;
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(value === mode));
      b.innerHTML = svg(icon(), 13);
      b.append(el("span", null, label));
      b.addEventListener("click", () => {
        askDraft.mode = value;
        askDraft.note = "";
        render();
        document.querySelector('[data-key="qk"]')?.focus();
      });
      kinds.append(b);
    }
    const said = askDraft.note || (askDraft.sent === mode ? "Sent ✓" : "");
    if (said) kinds.append(el("span", `qk__said${askDraft.note ? " qk__said--note" : ""}`, said));
    return both ? [coFaces(), form, kinds] : [form, kinds];
  }

  // inMod: just the private-chat button, what's waiting and the history (Mod has the rest).
  function personPanel(login, inMod = false) {
    const c = conn(login) || { login, mutual: false, online: false };
    const panel = el("div", "panel person");
    const head = el("div", "person__head");
    if (pics[login]) {
      const img = el("img", "person__pic");
      img.src = pics[login];
      img.alt = "";
      head.append(img);
    }
    const name = withBadge(el("span", "person__name", login), login);
    paintName(name, colorOf(login));
    head.append(name, el("span", `person__state${c.idle ? " person__state--idle" : c.online ? " person__state--on" : ""}`, !c.mutual ? "hasn't added you yet" : c.idle ? `idle${c.since ? ` · online since ${clock(c.since)}` : ""}` : whenWords(c) || (c.online ? "online" : "offline")));
    if (!inMod) panel.append(head);
    if (c.mutual && !inMod) panel.append(composer(login));
    const direct = directWith(login);
    if (direct) {
      const n = unread(direct.owner);
      // Their picture and name (in the pixel font, like names elsewhere), with "Direct message"
      // underneath, so it's clear who the private chat is with.
      const talk = el("button", "pill person__chat person__chat--dm");
      if (pics[login]) {
        const img = el("img", "person__chat-pic");
        img.src = pics[login];
        img.alt = "";
        talk.append(img);
      } else talk.append(el("span", "person__chat-pic person__chat-pic--letter", login[0].toUpperCase()));
      const words = el("span", "person__chat-words");
      words.append(el("span", "person__chat-name", login), el("span", "person__chat-sub", "Direct message"));
      talk.append(words);
      talk.type = "button";
      talk.title = !dmsOpen(login) ? `${login} has their DMs closed` : `A chat only you and ${login} can see`;
      if (n) talk.append(el("span", "pill__count", String(n)));
      talk.addEventListener("click", () => show("chat", direct.owner));
      panel.append(talk);
    }

    const fromThem = Object.keys(inbox).filter((id) => inbox[id].from === login && !inbox[id].done).sort((a, b) => stageFor(inbox[b]) - stageFor(inbox[a]) || inbox[b].at - inbox[a].at);
    if (fromThem.length) panel.append(inboxList(fromThem));

    if (!inMod) panel.append(...historyParts(login));
    return panel;
  }

  // History with someone: everything finished or waiting on them, newest first. In Mod it
  // sits under Their feed and folds away the same way ("histOpen").
  function historyParts(login, foldable = false) {
    const parts = [];
    const rows = [
      ...Object.entries(inbox).filter(([, q]) => q.from === login && q.done && !q.gone).map(([id, q]) => ({ id, q, mine: false })),
      ...Object.entries(sent).filter(([, q]) => q.to === login && !q.gone).map(([id, q]) => ({ id, q, mine: true })),
    ].sort((a, b) => b.q.at - a.q.at);
    const open = !foldable || get("histOpen", true);
    const logHead = el("div", `log__head${foldable ? " log__head--fold" : ""}`);
    if (foldable) {
      const toggle = el("button", "sv__toggle log__toggle");
      toggle.type = "button";
      toggle.title = open ? "Fold History away" : "Show History";
      toggle.setAttribute("aria-expanded", String(open));
      toggle.append(el("span", "sv__title", "History"), el("span", "sv__says", rows.length ? `${rows.length} so far` : "Nothing yet"));
      toggle.addEventListener("click", () => {
        put("histOpen", !open);
        render();
      });
      logHead.classList.toggle("log__head--closed", !open);
      logHead.append(toggle);
    } else logHead.append(el("span", null, "History"));
    if (rows.length && open) {
      const all = el("button", "pill", "Clear all");
      all.type = "button";
      all.addEventListener("click", () => {
        for (const { id } of rows) ui[id] = { ...ui[id], gone: true };
        setUi(rows[0].id, {});
      });
      logHead.append(all);
    }
    parts.push(logHead);
    if (!open) return parts;
    if (!rows.length && !foldable) parts.push(el("p", "panel__sub", "Nothing yet."));
    for (const { id, q, mine } of rows) parts.push(logRow(id, q, mine, login));
    return parts;
  }

  // One line of history: who asked what, what came back, and if it was seen.
  function logRow(id, q, mine, login) {
    const row = el("div", "log__row");
    const body = el("div", "log__body");
    const verb = q.note ? "said" : "asked";
    body.append(el("div", "log__who", `${mine ? `You ${verb}` : `${login} ${verb}`} · ${ago(q.at)}`), el("div", "log__q", q.text));
    const out = el("div", "log__a");
    const reply = mine ? q.answer : q.answered;
    if (reply) {
      const a = ANSWERS[reply.code];
      const icon = el("span", `log__icon answer--${reply.code}`);
      icon.innerHTML = svg(a.icon, 13);
      out.append(icon, el("b", null, said(reply)));
      // Seen: on their answer, that you marked it; on yours, that they did.
      if (mine) out.append(seenControl(id, reply, "pill"));
      else out.append(el("span", `receipt${q.seenAt ? " receipt--seen" : ""}`, q.seenAt ? "✓ Seen" : "Not seen yet"));
    } else if (q.note) {
      out.append(el("span", `receipt${q.seenAt ? " receipt--seen" : ""}`, q.seenAt ? "✓ Seen" : q.withdrawn ? "Taken back" : q.dismissed ? "Dismissed" : "Not seen yet"));
    } else {
      out.append(el("span", "receipt", q.withdrawn ? "Taken back" : mine ? (q.seen ? "Dismissed" : "Waiting for their answer") : "Dismissed"));
    }
    body.append(out);
    row.append(body, closeButton(() => setUi(id, { gone: true }), "Clear from history"));
    return row;
  }

  // "online since 9:05 PM", "last online at 9:05 PM" (or "yesterday at…", "3 d ago").
  const clock = (t) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  function whenWords(c) {
    if (c?.online && c.since) return `online since ${clock(c.since)}`;
    if (!c?.online && c?.last) {
      const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(c.last).setHours(0, 0, 0, 0)) / 86400000);
      return days <= 0 ? `last online at ${clock(c.last)}` : days === 1 ? `last online yesterday at ${clock(c.last)}` : `last online ${ago(c.last)}`;
    }
    return "";
  }
  function ago(t) {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return "just now";
    if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60);
    return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
  }

  // Chat: one room per streamer, open to one of their tags, plus a private chat
  // between any two connections (opened from their page; listed once it's been
  // used). Pick one, read and post; a room's owner picks the tag or closes it.
  // @name pings someone.
  // ===== StreamSpace's settings (side panel only) =========================================
  // The Chrome extension's switches, Refresh Twitch, and Back up / Restore, on a page of
  // their own here (the gear in the bottom-right corner). The extension keeps them, so this
  // asks its side panel page (hub-panel.js) over postMessage and tells it what changes.
  let ext = null; // { features: [{ key, label }], off: [keys] } once the extension answers
  let extAskedAt = 0;
  let extChanged = false;
  let extNote = "";
  let extSetup = null; // "Keep my setup on my account": { on, at, why, busy }, once the extension answers
  const toExt = (m) => parent.postMessage(m, "*");
  // The DM chime (the extension's background plays it, panel open or not, and puts a little
  // message mark on its toolbar icon). This tells it how many DMs are unread and up to when
  // you've read, so the mark goes once you've read them. dmChime: the extension's switch
  // (null until it answers; older extensions don't, and then there's no switch).
  let dmChime = null;
  let dmsTold = "";
  function tellDms() {
    if (!EMBED || !me || !rooms.length) return;
    const directs = rooms.filter((r) => r.direct);
    const n = directs.reduce((sum, r) => sum + unread(r.owner), 0);
    const upTo = n ? 0 : Math.max(0, ...directs.map((r) => chat[r.owner]?.at(-1)?.at || 0));
    const said = `${n}:${upTo}`;
    if (said === dmsTold) return;
    dmsTold = said;
    toExt({ t: "ext-dms", unread: n, upTo });
  }
  if (EMBED) toExt({ t: "ext-dmchime-get" });
  if (EMBED) toExt({ t: "ext-quick-get" });
  if (EMBED) toExt({ t: "ext-costream-get" });
  // Your favorite emotes (pinned in Twitch's emote picker with the extension) live in Chrome,
  // which OBS can't see. So your own side panel hands them to your own chat dock through the
  // relay, which only passes them on and keeps nothing; the dock remembers them on this computer.
  const cleanFavs = (list) => (Array.isArray(list) ? list : []).filter((e) => e && typeof e.name === "string" && e.name && /^https:\/\//.test(e.url || "")).slice(0, 40).map((e) => ({ name: e.name.slice(0, 50), url: e.url }));
  let favEmotes = cleanFavs(get("favEmotes", []));
  let favsAsked = null; // the line they were asked for on, so it's once per connection
  function askFavEmotes() {
    if (!liveChannel || favsAsked === socket || socket?.readyState !== 1) return;
    favsAsked = socket;
    socket.send(JSON.stringify({ t: "favsGet" }));
  }
  // emptied: the last favorite was just taken off (otherwise none means "don't know any here").
  function shareFavEmotes(emptied = false) {
    if (!EMBED || !quick || (!quick.emotes.length && !emptied) || socket?.readyState !== 1) return;
    socket.send(JSON.stringify({ t: "favs", list: quick.emotes }));
  }
  function gotFavEmotes(list) {
    if (!liveChannel) return;
    favEmotes = cleanFavs(list);
    put("favEmotes", favEmotes);
    ownChat?.redrawPicker?.();
  }
  function gotExt(m) {
    if (m?.t === "ext-costream") return gotCo(m);
    if (m?.t === "ext-dmchime") {
      dmChime = m.on !== false;
      if (view === "messages") render();
      return;
    }
    if (m?.t === "ext-quick") {
      const favsBefore = quick ? JSON.stringify(quick.emotes) : "[]";
      quick = {
        channel: String(m.channel || "").toLowerCase(),
        starred: (Array.isArray(m.starred) ? m.starred : []).filter((t) => typeof t === "string").slice(0, 20),
        // How each starred reward looks on Twitch: { channel: { icon, byTitle: { title: { cost, color, img } } } }.
        rewards: Object.fromEntries(Object.entries(m.rewards && typeof m.rewards === "object" ? m.rewards : {}).slice(0, 100).map(([ch, r]) => [String(ch).toLowerCase(), {
          icon: /^https:\/\//.test(r?.icon || "") ? r.icon : "",
          byTitle: Object.fromEntries(Object.entries(r?.byTitle && typeof r.byTitle === "object" ? r.byTitle : {}).slice(0, 20).map(([t, x]) => [t, { cost: Number(x?.cost) || 0, color: /^#[0-9a-f]{6}$/i.test(x?.color || "") ? x.color : "", img: /^https:\/\//.test(x?.img || "") ? x.img : "" }])),
          // Every reward on the channel (newer extension), for the Redeems part: [{ title, cost, color, img }].
          all: (Array.isArray(r?.all) ? r.all : []).slice(0, 150).filter((x) => x && typeof x.title === "string" && x.title.trim()).map((x) => ({ title: x.title.slice(0, 80), cost: Number(x.cost) || 0, color: /^#[0-9a-f]{6}$/i.test(x.color || "") ? x.color : "", img: /^https:\/\//.test(x.img || "") ? x.img : "" })),
        }])),
        // Every channel's stars (newer extension), so the stream shown needn't be the tab in front.
        starredBy: Object.fromEntries(Object.entries(m.starredBy && typeof m.starredBy === "object" ? m.starredBy : {}).slice(0, 100).map(([ch, t]) => [String(ch).toLowerCase(), (Array.isArray(t) ? t : []).filter((x) => typeof x === "string").slice(0, 20)])),
        emotes: (Array.isArray(m.emotes) ? m.emotes : []).filter((e) => e && typeof e.name === "string").map((e) => ({ name: e.name, url: /^https:\/\//.test(e.url || "") ? e.url : "" })).slice(0, 40),
      };
      if (JSON.stringify(quick.emotes) !== favsBefore) shareFavEmotes(true);
      if (view === "mod") render();
      return;
    }
    if (m?.t === "ext-said") {
      toolSaid = { owner: modOwner(), text: String(m.say || (m.ok ? "Done." : "That didn't work.")).slice(0, 300), ok: !!m.ok, at: Date.now() };
      if (view === "mod" || view === "tools") render();
      setTimeout(() => (view === "mod" || view === "tools") && render(), 15100);
      return;
    }
    if (m?.t === "ext-chatmods") {
      if (!m.mods || typeof m.mods !== "object") return;
      chatMods = { channel: String(m.channel || "").toLowerCase(), mods: m.mods, heard: true };
      if (view === "mod") render();
      return;
    }
    if (m?.t === "ext-setup") extSetup = { on: !!m.on, at: Number(m.at) || 0, why: String(m.why || ""), busy: false };
    else if (m?.t === "ext-settings") ext = { features: m.features || [], off: m.off || [] };
    else if (m?.t === "ext-backup" && m.data) {
      const blob = new Blob([JSON.stringify(m.data, null, 1)], { type: "application/json" });
      const a = el("a");
      a.href = URL.createObjectURL(blob);
      a.download = `StreamSpace backup ${String(m.data.saved || "").slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      extNote = `Saved ${m.count} thing${m.count === 1 ? "" : "s"} to ${a.download} in your downloads.`;
    } else if (m?.t === "ext-restored") {
      extNote = m.error ? `That isn't a StreamSpace backup (${m.error}).` : `Restored ${m.count} thing${m.count === 1 ? "" : "s"}.`;
      if (!m.error) extChanged = true;
    } else return;
    if (view === "people") render();
  }
  // The extension's part of Settings, at the bottom of Connections (side panel only).
  function extSettingsPanel(panel = el("div", "xset")) {
    if (!ext) {
      if (!extAskedAt) {
        extAskedAt = Date.now();
        toExt({ t: "ext-get" });
        toExt({ t: "ext-setup-get" });
        setTimeout(() => view === "people" && !ext && render(), 1500);
      }
      panel.append(el("p", "panel__sub", Date.now() - extAskedAt < 1400 ? "Loading…" : "Update StreamSpace (the Chrome extension) to change its settings here."));
      return panel;
    }
    const list = el("div", "xset__list");
    if (!ext.features.length) list.append(el("p", "panel__sub", "Open or refresh a Twitch tab once, then the switches show here."));
    for (const { key, label } of ext.features) {
      const row = el("label", "set__row");
      const box = el("input", "set__switch");
      box.type = "checkbox";
      box.checked = !ext.off.includes(key);
      box.addEventListener("change", () => {
        ext.off = box.checked ? ext.off.filter((k) => k !== key) : [...ext.off, key];
        toExt({ t: "ext-set", off: ext.off });
        extChanged = true;
        render();
      });
      row.append(el("span", "set__label", label), box);
      list.append(row);
    }
    panel.append(list);
    const foot = el("div", "xset__foot");
    foot.append(el("span", "panel__sub", extChanged ? "Refresh Twitch to apply." : "Changes apply when you refresh Twitch."));
    if (extChanged) {
      const go = el("button", "pill xset__go", "Refresh Twitch");
      go.type = "button";
      go.addEventListener("click", () => {
        toExt({ t: "ext-refresh" });
        extChanged = false;
        render();
      });
      foot.append(go);
    }
    panel.append(foot);
    panel.append(el("div", "set__head", "Your saved things"));
    const keep = el("div", "xset__keep");
    const backup = el("button", "pill", "Back up");
    backup.type = "button";
    backup.addEventListener("click", () => toExt({ t: "ext-backup" }));
    const file = el("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.hidden = true;
    file.addEventListener("change", async () => {
      const f = file.files[0];
      file.value = "";
      if (!f) return;
      try {
        toExt({ t: "ext-restore", data: JSON.parse(await f.text()) });
      } catch (e) {
        extNote = `That isn't a StreamSpace backup (${e.message}).`;
        render();
      }
    });
    const restore = el("button", "pill", "Restore");
    restore.type = "button";
    restore.addEventListener("click", () => file.click());
    keep.append(backup, restore, file);
    // Kept on your account, so it's there on your next computer (the extension's setupsync.js
    // does the work). Only once the extension answers about it and the relay can keep one.
    if (extSetup && me && relayCan.has("setups")) {
      const row = el("label", "set__row xset__setup");
      const box = el("input", "set__switch");
      box.type = "checkbox";
      box.checked = extSetup.on;
      box.disabled = extSetup.busy;
      box.addEventListener("change", () => {
        extSetup = { ...extSetup, on: box.checked, why: "", busy: true };
        toExt({ t: "ext-setup-set", on: box.checked });
        render();
      });
      row.append(el("span", "set__label", "Keep my setup on my account"), box);
      const trouble = {
        offline: "Couldn't reach StreamSpace just now. It tries again by itself.",
        busy: "Couldn't save just now. It tries again by itself.",
        signin: "Your sign-in ran out. Sign in again to keep it saved.",
        signedOut: "Sign in to StreamSpace to use this.",
        full: "Your setup is too big to save. Take out some phrases or pins.",
        none: "StreamSpace's server can't do this yet.",
      }[extSetup.why];
      const saved = extSetup.at ? `Saved ${new Date(extSetup.at).toDateString() === new Date().toDateString() ? "today" : new Date(extSetup.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })} at ${new Date(extSetup.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}. ` : "";
      const words = extSetup.busy ? (extSetup.on ? "Saving…" : "Deleting the saved copy…") : trouble || (extSetup.on
        ? `${saved}Sign in on another computer and it's there. Turning this off deletes the saved copy.`
        : "Your pins, favorite rewards, phrases, highlight words, switches and module layout, on any computer you sign in on. Notes about people aren't included.");
      panel.append(row, el("p", "panel__sub xset__setupsub", words));
    }
    panel.append(keep, el("p", "panel__sub", extNote || "Phrases, notes, pins, markers and more, to a file."));
    return panel;
  }
  // The gear, in the bottom-right corner over the connection glow.
  // (Not in the quick panel in Twitch's Stream Manager: nothing sits in its bottom-right corner.
  // Settings are still at the bottom of Connections there.)
  const extGear = EMBED && !QUICK ? document.body.appendChild(el("button", "ext-gear")) : null;
  if (extGear) {
    extGear.type = "button";
    extGear.title = extGear.ariaLabel = "Settings";
    extGear.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor" shape-rendering="crispEdges"><path d="M6 1h4v1h-4zM2 2h2v1h-2zM6 2h4v1h-4zM12 2h2v1h-2zM2 3h12v1h-12zM3 4h10v1h-10zM3 5h10v1h-10zM1 6h5v1h-5zM10 6h5v1h-5zM1 7h5v1h-5zM10 7h5v1h-5zM1 8h5v1h-5zM10 8h5v1h-5zM1 9h5v1h-5zM10 9h5v1h-5zM3 10h10v1h-10zM3 11h10v1h-10zM2 12h12v1h-12zM2 13h2v1h-2zM6 13h4v1h-4zM12 13h2v1h-2zM6 14h4v1h-4z"/></svg>';
    // Settings live at the bottom of Connections: the gear goes straight there.
    extGear.addEventListener("click", () => {
      ext = null; // fresh each time
      extSetup = null;
      extAskedAt = 0;
      extNote = "";
      if (view !== "people") show("people");
      else render();
      document.getElementById("cxSettings")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    // The gear and the extension's × beside it show together, only while the mouse is near
    // the bottom-right corner, so they never sit over what's on the panel. This page keeps the
    // one clock for both: leaving the corner, both fade out together 1.5 s later. The × is
    // the extension's, on top of this page, so while the mouse is on it the extension says
    // "ext-corner-hold" and both stay. The extension shows its × on "ext-corner".
    const CORNER_W = 120, CORNER_H = 80, CORNER_LINGER_MS = 1500;
    let cornerOn = false, cornerOff = 0, cornerHeld = false;
    const cornerSet = (on) => {
      if (on === cornerOn) return;
      cornerOn = on;
      document.body.classList.toggle("corner-near", on);
      toExt({ t: "ext-corner", on });
    };
    const corner = (on) => {
      clearTimeout(cornerOff);
      if (on || cornerHeld) return cornerSet(true);
      if (cornerOn) cornerOff = setTimeout(() => cornerHeld || cornerSet(false), CORNER_LINGER_MS);
    };
    document.addEventListener("pointermove", (e) => corner(e.pointerType !== "mouse" || (innerWidth - e.clientX < CORNER_W && innerHeight - e.clientY < CORNER_H)));
    document.documentElement.addEventListener("pointerleave", () => corner(false));
    addEventListener("message", (e) => {
      if (e.source !== parent || e.data?.t !== "ext-corner-hold") return;
      cornerHeld = !!e.data.on;
      corner(cornerHeld);
    });
    // Keyboard: tabbing onto the gear shows it too.
    extGear.addEventListener("focus", () => corner(true));
    extGear.addEventListener("blur", () => corner(false));
  }

  // Messages (the side panel's honey tab), laid out like a messaging app, top to bottom:
  //   Online now: the people you can message who are on right now, one tap from a chat;
  //   Groups: your groups (Mods, Lead mods, Tech…) and the group chats you're in, each by its
  //     group's name. One opens its chat, or (no chat yet) its page, where you start one;
  //   Direct messages: one per connection. Anything unread first, then whoever's online,
  //     then everyone else; the newest conversation first within each.
  // Every list here is the same kind of list: a picture, a name, a quieter line under it.
  // "now", "5m", "2h", "3d": when something was said, short enough for a list.
  function agoShort(t) {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return "now";
    if (m < 60) return `${m}m`;
    const h = Math.round(m / 60);
    return h < 24 ? `${h}h` : `${Math.round(h / 24)}d`;
  }
  // Someone's name in its own little box, so it can be swapped or colored on its own.
  const nameBit = (login, cls = null) => el("span", cls, login);
  // "on", "idle" or "off": how someone is right now.
  const stateOf = (login) => {
    const c = conn(login);
    return c?.online ? (c.idle ? "idle" : "on") : "off";
  };
  const STATE_ORDER = { on: 0, idle: 1, off: 2 };
  const lastAtOf = (r) => (r ? chat[r.owner]?.at(-1)?.at || 0 : 0);
  // Someone's picture, ringed green (online) or amber (idle).
  function ringedPic(login) {
    const pic = personPic(login);
    pic.classList.add(`cx__pic--${stateOf(login)}`);
    return pic;
  }
  // Who someone is to you, on their picture: the purple camera for your streamer (a channel
  // you mod), the sword for your mod (hammer for a lead mod), both side by side for both.
  function roleBadges(login) {
    const streamer = !!modLists?.modFor?.includes(login) || isLeadFor(login);
    const mine = isMyMod(login);
    if (!streamer && !mine) return null;
    const live = streaming(login);
    const pair = el("span", "rank-pair");
    if (streamer || live) {
      const cam = liveBadge();
      cam.title = live ? "Live streaming now" : "Your streamer";
      pair.append(cam);
    }
    if (mine && !live) {
      const lead = isMyLead(login);
      const r = el("span", `rank rank--${lead ? "lead" : "mod"}`);
      r.innerHTML = lead ? HAMMER_ICON : MOD_BADGE;
      r.title = lead ? "Your lead mod" : "Your mod";
      pair.prepend(r);
    }
    return pair;
  }
  // How someone relates to you, as the color of their part of Messages (their unread count,
  // their private chat): purple for your streamer, green for your mod, else the usual orange.
  // Their name keeps their Twitch chat color. Both your streamer and your mod: purple.
  function relClass(login) {
    if (modLists?.modFor?.includes(login) || isLeadFor(login)) return "rel--streamer";
    if (isMyMod(login)) return "rel--mod";
    return "";
  }
  // How someone is, in words: online, idle, or when they were last on.
  function seenWords(login) {
    const state = stateOf(login);
    return el("span", `msgs__seen msgs__seen--${state}`, state === "on" ? "online" : state === "idle" ? "idle" : whenWords(conn(login) || {}) || "offline");
  }
  // A section's heading: small honey capitals, with an optional button on the right.
  function msgsHead(text, extra = null) {
    const h = el("div", "msgs__sechead");
    h.append(el("span", "msgs__label", text));
    if (extra) h.append(extra);
    return h;
  }
  // One line in a list: a picture, a name line (with when it last moved), a quieter line
  // under it, and what's unread. Clickable unless it has nothing to do (then a plain row);
  // `end` puts a small control after it (a ×, an Add), beside the row rather than inside it.
  function listRow({ pic, name, sub = "", at = 0, count = 0, onClick = null, end = null, cls = "" }) {
    const row = el(onClick ? "button" : "div", `msgs__row${onClick ? "" : " msgs__row--static"}${count ? " msgs__row--new" : ""}${cls ? ` ${cls}` : ""}`);
    if (onClick) {
      row.type = "button";
      row.addEventListener("click", onClick);
    }
    const words = el("span", "msgs__words");
    const top = el("span", "msgs__nameline");
    top.append(...[].concat(name));
    if (at) top.append(el("span", "msgs__ago", agoShort(at)));
    const bottom = el("span", "msgs__lastline");
    const said = el("span", "msgs__last");
    said.append(...[].concat(sub));
    bottom.append(said);
    if (count) bottom.append(el("span", "msgs__count", String(count)));
    words.append(top, bottom);
    row.append(pic, words);
    if (!end) return row;
    const item = el("div", "msgs__item");
    item.append(row, end);
    return item;
  }
  // A conversation's quiet line: the last thing said ("You: …", or who said it in a group).
  function lastSaid(r, quiet) {
    const last = chat[r.owner]?.at(-1);
    if (!last) return quiet;
    if (last.from === me.login) return ["You: ", last.text];
    if (!r.direct) return [nameBit(last.from), ": ", last.text];
    return last.text;
  }
  // A round icon in place of a picture, for things you can do on a group's page.
  function rowIcon(glyph, quiet = false) {
    const i = el("span", `msgs__icon${quiet ? " msgs__icon--quiet" : ""}`);
    if (glyph === "chat") i.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor" shape-rendering="crispEdges"><path d="M2 2h12v1h-12zM1 3h14v7h-14zM2 10h12v1h-12zM4 11h3v1h-3zM4 12h2v1h-2zM4 13h1v1h-1z"/></svg>';
    else i.textContent = glyph;
    return i;
  }
  // Open a chat from Messages (or a group's page): its back button leads to Messages.
  function openChat(owner) {
    chatFrom = EMBED && SOLO !== "people" ? "messages" : ""; // the dashboard's Connections module has no Messages page to go back to
    show("chat", owner);
  }

  // ----- Groups ------------------------------------------------------------------------------
  // Your groups: the two Twitch fills first (when Twitch lists anyone for them), then your
  // own, A to Z. Only you see your groups; a group chat is how the people in one talk.
  let newGroup = null; // the New group form ({ name, picked }) while it's open
  const groupDraft = { tag: (POPOUT && params.get("view") === "group" && params.get("to")) || "", owner: "" };
  let groupAdding = false; // a group's page: the "add people" list is open
  let groupDeleting = ""; // a group's page: Delete pressed once (press again to delete)
  function groupNames() {
    const auto = Object.entries(AUTO_GROUPS).filter(([key, tag]) => tags[tag] || modLists?.[key]?.length).map(([, tag]) => tag);
    return [...auto, ...Object.keys(tags).filter((t) => !isAutoGroup(t)).sort()];
  }
  // Who's in a group, and (for a Twitch one) who Twitch lists that isn't connected here yet.
  function groupPeople(g) {
    const autoKey = Object.keys(AUTO_GROUPS).find((k) => AUTO_GROUPS[k] === g) || null;
    const members = tags[g] || [];
    const known = new Set(connections.map((c) => c.login));
    const notYet = autoKey && modLists ? (modLists[autoKey] || []).filter((l) => !known.has(l) && l !== me.login && !requests.includes(l)) : [];
    return { autoKey, members, notYet };
  }
  // A group's picture: up to three of its people, online first, overlapping.
  function groupStack(logins, tag) {
    const pic = el("span", "msgs__stack");
    const faces = [...logins].sort((a, b) => STATE_ORDER[stateOf(a)] - STATE_ORDER[stateOf(b)]).slice(0, 3);
    for (const l of faces) pic.append(personPic(l));
    if (!faces.length) pic.append(el("span", "people__pic msgs__grouppic", (tag || "?")[0].toUpperCase()));
    return pic;
  }
  const peopleWords = (n, on) => `${n} ${n === 1 ? "person" : "people"} · ${on} online`;
  // A group's page: yours (by its name), or a group chat someone else started (by whose).
  function openGroupPage(owner, tag) {
    groupDraft.owner = owner;
    show("group", tag);
  }
  // Taken out of Messages: a Twitch group (it can't be deleted: it follows Twitch), or a
  // group chat someone else started (only they can take you out). { key: when }; it comes
  // back when someone writes in it after that, or with Show hidden. Kept in this browser.
  const hiddenKey = () => `hiddenGroups:${me?.login || ""}`;
  const hiddenGroups = () => get(hiddenKey(), {});
  function hideGroup(key, at) {
    put(hiddenKey(), { ...hiddenGroups(), [key]: at || 0 });
    show(msgsHome());
  }

  // The Groups list (Messages; in the OBS dock, which has no Messages, Connections): each
  // of your groups, and each group chat someone started for a group you're in. Anything
  // unread first, then the ones with a chat going (newest first), then the rest in order.
  function groupsSection(panel, head = msgsHead) {
    const names = groupNames();
    const mine = rooms.find((r) => !r.direct && r.owner === me.login);
    const items = names.map((g, i) => ({ g, room: mine?.tag === g ? mine : null, own: true, i }));
    if (mine && !names.includes(mine.tag)) items.push({ g: mine.tag, room: mine, own: true, i: items.length });
    for (const r of rooms.filter((r) => !r.direct && r.owner !== me.login)) items.push({ g: r.tag, room: r, own: false, i: items.length });
    const rank = (x) => (x.room && unread(x.room.owner) ? 0 : x.room ? 1 : 2);
    items.sort((a, b) => rank(a) - rank(b) || lastAtOf(b.room) - lastAtOf(a.room) || a.i - b.i);
    const hidden = hiddenGroups();
    const keyOf = (x) => (x.own ? `t:${x.g}` : `r:${x.room.owner}`);
    const isHidden = (x) => keyOf(x) in hidden && lastAtOf(x.room) <= hidden[keyOf(x)];
    const tucked = items.filter(isHidden);
    const onTop = null; // (a group chat used to open at the top of Messages; with no mod chat there, they're all listed here)
    const shown = items.filter((x) => !isHidden(x) && !(onTop && x.room === onTop));

    let start = null;
    if (connections.length) {
      start = el("button", `msgs__new${newGroup ? " msgs__new--on" : ""}`, newGroup ? "Cancel" : "+ New");
      start.type = "button";
      start.title = newGroup ? "Don't make a group" : "Make a group (Mods, Lead mods, Tech…)";
      start.addEventListener("click", () => {
        newGroup = newGroup ? null : { name: "", picked: [] };
        render();
        if (newGroup) document.querySelector('[data-key="new-group"]')?.focus();
      });
    }
    panel.append(head(shown.length ? `Groups · ${shown.length}` : "Groups", start));
    if (newGroup) panel.append(newGroupForm());

    const list = el("div", "msgs__list msgs__groups");
    if (relayCan.has("team") && SOLO !== "messages" && (modLists?.mods?.length || teamVips.length)) list.append(teamRow());
    for (const { g, room, own } of shown) {
      const auto = own && isAutoGroup(g);
      const name = [el("span", "msgs__name", own ? g || "Group chat" : groupTitle(room))];
      if (auto) name.push(el("span", "msgs__by", "from Twitch"));
      if (!own) {
        const by = el("span", "msgs__by");
        by.append("by ", nameBit(room.owner));
        name.push(by);
      }
      let people, count;
      if (own && !room) {
        const { members, notYet } = groupPeople(g);
        people = members;
        count = members.length + notYet.length;
      } else {
        people = room.members.map((m) => m.login).filter((l) => l !== me.login);
        count = people.length;
      }
      const quiet = peopleWords(count, people.filter((l) => (room ? room.members.find((m) => m.login === l)?.online : stateOf(l) !== "off")).length);
      const row = listRow({
        pic: groupStack(people, g),
        name,
        sub: room ? lastSaid(room, quiet) : quiet,
        at: lastAtOf(room),
        count: room ? unread(room.owner) : 0,
        onClick: () => (room ? openChat(room.owner) : openGroupPage(me.login, g)),
        end: (() => {
          const more = el("button", "msgs__x msgs__more", "⋯");
          more.type = "button";
          more.title = more.ariaLabel = own && !auto ? `${g}: who's in it, or delete it` : `${g}: who's in it, or remove it from Messages`;
          more.addEventListener("click", () => openGroupPage(own ? me.login : room.owner, g));
          return more;
        })(),
      });
      row.querySelector(".msgs__row").title = room ? `Open the ${g} group chat` : `${g}: who's in it, and start its group chat`;
      list.append(row);
    }
    if (tucked.length) {
      list.append(listRow({
        pic: rowIcon("+", true),
        name: el("span", "msgs__name", `Show hidden · ${tucked.length}`),
        sub: tucked.map((x) => x.g).join(", "),
        onClick: () => {
          put(hiddenKey(), {});
          render();
        },
        cls: "msgs__row--quiet",
      }));
    }
    // Not allowed to see Twitch's mod lists yet (signed in before this asked): one row.
    if (!TESTING && me && !hasModScopes()) {
      list.append(listRow({ pic: rowIcon("+"), name: el("span", "msgs__name", "Fill in your mods from Twitch"), sub: "Allow it on Twitch, and Your mods and Channels I mod fill themselves in", onClick: signIn }));
    }
    if (!list.childElementCount && !newGroup) {
      list.append(el("p", "msgs__empty", connections.length ? "No groups yet. Press + New to make one (Mods, Lead mods, Tech…), then chat with everyone in it at once. Only you see your groups." : "Once you have connections, you can put them in groups (Mods, Lead mods, Tech…) and chat with a whole group at once."));
    }
    if (list.childElementCount) panel.append(list);
  }

  // ----- Your mod team's room -----------------------------------------------------------------
  // The sword over a chat on your mods' dashboards (Alex, 2026-12-28): your mods, and
  // the VIPs you let in here, talking in one room you can read and write in too. For the streamer
  // it is silent: nothing on screen and no sound when someone writes there (Alex, same day). So
  // its words come on their own ("team", never "msg"), and there's no count, dot, glow or preview
  // anywhere for them: they show on this page, once you open it.
  const TEAM_ICON = `<svg class="team-ico" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">${HQ_ICON.sword}</svg>`; // the plain sword outline
  let teamVips = []; // the VIPs you've let in
  let teamMsgs = null; // what's been said (null until the relay has answered)
  let teamAsked = false;
  const teamDraft = { text: "" };
  let teamScroll = { top: 0, end: true };
  function gotTeamList(m) {
    if (m.channel !== me?.login) return; // another streamer's room is for the dashboard
    teamMsgs = m.list || [];
    if (view === "team") render();
  }
  function gotTeam(m) {
    if (m.channel !== me?.login || !teamMsgs || !m.m) return;
    teamMsgs = [...teamMsgs, m.m].slice(-200);
    if (view === "team") render();
  }
  function teamRow() {
    const pic = el("span", "msgs__icon");
    pic.innerHTML = TEAM_ICON;
    const row = listRow({ pic, name: el("span", "msgs__name", "Mod team"), sub: teamVips.length ? `Your mods and ${teamVips.length} VIP${teamVips.length === 1 ? "" : "s"} you let in` : "A quiet room for you and your mods", onClick: () => show("team") });
    row.title = "Your mod team's room, and which VIPs are let in";
    return row;
  }
  function teamPanel() {
    if (!teamAsked && socket?.readyState === 1 && ready) {
      teamAsked = true;
      socket.send(JSON.stringify({ t: "teamGet", channel: me.login }));
    }
    const panel = el("div", "panel msgs chat chat--dm team");
    const back = el("button", "chat__back", EMBED ? msgsBack() : "‹ Connections");
    back.type = "button";
    back.addEventListener("click", () => show(EMBED ? msgsHome() : "people"));
    const top = el("div", "dm__head");
    const pic = el("span", "msgs__icon");
    pic.innerHTML = TEAM_ICON;
    const words = el("div", "dm__who");
    words.append(el("span", "dm__name", "Mod team"), el("span", "dm__state", "You, your mods and the VIPs you let in"));
    top.append(pic, words);

    const log = chatLog({ owner: "team", said: teamMsgs || [], quiet: teamMsgs ? "Nothing yet." : "Getting what's been said…" });
    log.classList.add("team__log");
    log.addEventListener("scroll", () => log.isConnected && (teamScroll = { top: log.scrollTop, end: log.scrollHeight - log.scrollTop - log.clientHeight < 40 }), { passive: true });
    const form = chatForm({ hint: "Message your mod team…", send: (text) => relay({ t: "teamSay", channel: me.login, text }) }, teamDraft, "team");
    panel.append(back, top, log, form, el("p", "team__note", "New messages here never pop up or make a sound for you. Kept for a week."));

    // Which of your VIPs are in. Twitch's own list; each one stays out until you let them in.
    const list = el("div", "msgs__list team__vips");
    const vips = modLists?.vips;
    const all = [...new Set([...(vips || []), ...teamVips])].filter((l) => l !== me.login && !(modLists?.mods || []).includes(l)).sort();
    panel.append(msgsHead("VIPs you let in"));
    for (const login of all) {
      const here = !!conn(login)?.mutual;
      const row = el("label", `msgs__row team__vip${here ? "" : " msgs__row--off"}`);
      const said = el("span", "msgs__words");
      const name = el("span", "msgs__name msgs__name--user", login);
      paintName(name, colorOf(login));
      said.append(name, el("span", "msgs__last", here ? (teamVips.includes(login) ? "In the room" : "Not in the room") : "Not connected with you on StreamSpace"));
      const box = el("input", "set__switch");
      box.type = "checkbox";
      box.checked = teamVips.includes(login);
      box.disabled = !here && !box.checked;
      box.setAttribute("aria-label", `Let ${login} into the mod team's room`);
      box.addEventListener("change", () => {
        if (!relay({ t: "teamVip", login, on: box.checked })) box.checked = !box.checked;
      });
      row.append(personPic(login), said, box);
      list.append(row);
    }
    if (!TESTING && !me.scopes?.includes(VIP_SCOPE)) list.append(listRow({ pic: rowIcon("+"), name: el("span", "msgs__name", "Show my VIPs"), sub: "Sign in with Twitch again and allow it to list your VIPs", onClick: signIn }));
    else if (!all.length) list.append(el("p", "msgs__empty", vips ? "You have no VIPs on Twitch yet." : "Getting your VIPs from Twitch…"));
    panel.append(list);
    return panel;
  }
  function placeTeam() {
    const log = view === "team" && main.querySelector(".team__log");
    if (log) log.scrollTop = teamScroll.end ? log.scrollHeight : teamScroll.top;
  }

  // New group: a name, then tick who's in it (the same list as everywhere else).
  function newGroupForm() {
    const form = el("form", "msgs__list msgs__newgroup");
    const name = textBox("Name it (Mods, Lead mods, Tech…)", newGroup.name);
    name.dataset.key = "new-group";
    name.maxLength = 20;
    name.className = "msgs__newname";
    name.addEventListener("input", () => (newGroup.name = name.value));
    form.append(name, el("div", "msgs__sublabel", "Who's in it"));
    const people = [...connections].sort((a, b) => STATE_ORDER[stateOf(a.login)] - STATE_ORDER[stateOf(b.login)] || a.login.localeCompare(b.login));
    for (const { login } of people) {
      const on = newGroup.picked.includes(login);
      const row = listRow({
        pic: ringedPic(login),
        name: el("span", "msgs__name msgs__name--user", login),
        sub: seenWords(login),
        onClick: () => {
          newGroup.picked = on ? newGroup.picked.filter((l) => l !== login) : [...newGroup.picked, login];
          render();
        },
        cls: `msgs__pickrow${on ? " msgs__pickrow--on" : ""}`,
      });
      row.setAttribute("aria-pressed", String(on));
      row.append(el("span", `msgs__check${on ? " msgs__check--on" : ""}`, on ? "✓" : ""));
      form.append(row);
    }
    const make = el("button", "msgs__make", newGroup.picked.length ? `Make group · ${newGroup.picked.length}` : "Make group");
    make.type = "submit";
    const words = el("p", "msgs__note");
    form.append(make, words);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const tag = clean(name.value).slice(0, 20);
      if (!tag) return void (words.textContent = "Give the group a name.");
      if (!newGroup.picked.length) return void (words.textContent = "Tick at least one person.");
      for (const login of newGroup.picked) relay({ t: "tag", login, tag, on: true });
      tags[tag] = [...new Set([...(tags[tag] || []), ...newGroup.picked])]; // until the relay says so
      newGroup = null;
      openGroupPage(me.login, tag);
    });
    return form;
  }

  // A group's page: who's in it, its group chat, one Ask to everyone; for your own groups,
  // adding and taking people out, and deleting it. All as lists, one thing per row.
  function groupPanel() {
    if (groupDraft.owner && groupDraft.owner !== me.login) return roomPage(groupDraft.owner);
    const g = groupDraft.tag;
    if (!groupNames().includes(g)) {
      // Gone (deleted, or Twitch stopped listing anyone): back to where groups are listed.
      view = msgsHome();
      return view === "messages" ? messagesPanel() : view === "people" ? peoplePanel() : view === "mod" ? modPanel() : cardList();
    }
    const panel = el("div", "panel msgs grp");
    const back = el("button", "chat__back", QUICK ? "‹ Back" : msgsBack());
    back.type = "button";
    back.addEventListener("click", () => show(msgsHome()));
    panel.append(back);
    const { autoKey, members, notYet } = groupPeople(g);
    const count = members.length + notYet.length;
    const onNow = members.filter((l) => stateOf(l) !== "off").length;

    const top = el("div", "dm__head");
    const who = el("div", "dm__who");
    who.append(el("span", "dm__name", g), el("span", "dm__state", `${peopleWords(count, onNow)}${autoKey ? " · from Twitch" : ""}`));
    top.append(groupStack(members, g), who);
    panel.append(top);

    // Its group chat, and one Ask to everyone.
    const mine = rooms.find((r) => !r.direct && r.owner === me.login);
    const room = mine?.tag === g ? mine : null;
    const reach = members.filter((l) => conn(l)?.mutual);
    const acts = el("div", "msgs__list grp__acts");
    if (room) {
      acts.append(listRow({ pic: rowIcon("chat"), name: el("span", "msgs__name", "Group chat"), sub: lastSaid(room, "Everyone in it talks together here"), at: lastAtOf(room), count: unread(room.owner), onClick: () => openChat(me.login) }));
    } else {
      const start = () => {
        relay({ t: "room", tag: g });
        openChat(me.login);
      };
      acts.append(listRow({ pic: rowIcon("chat"), name: el("span", "msgs__name", mine ? "Move your group chat here" : "Start a group chat"), sub: mine ? `It's for ${mine.tag} now. Moving it lets everyone in ${g} talk together instead.` : `Everyone in ${g} talks together in one chat`, onClick: start }));
    }
    acts.append(listRow({
      pic: rowIcon("?"),
      name: el("span", "msgs__name", "Ask everyone"),
      sub: reach.length > 1 ? `One question to all ${reach.length}. Each answers on their own.` : reach.length ? ["One question, to ", nameBit(reach[0])] : "Nobody in it has added you back yet",
      onClick: reach.length ? () => show("ask", `#${g}`) : null,
      cls: reach.length ? "" : "msgs__row--off",
    }));
    panel.append(acts);

    // Who's in it: online first. Your own groups: × takes someone out, + New adds people.
    let addBtn = null;
    const outside = connections.filter((c) => !members.includes(c.login));
    if (!autoKey && outside.length) {
      addBtn = el("button", `msgs__new${groupAdding ? " msgs__new--on" : ""}`, groupAdding ? "Done" : "+ Add");
      addBtn.type = "button";
      addBtn.title = groupAdding ? "Done adding people" : `Add people to ${g}`;
      addBtn.addEventListener("click", () => {
        groupAdding = !groupAdding;
        render();
      });
    }
    panel.append(msgsHead(`People · ${count}`, addBtn));
    if (groupAdding && !autoKey && outside.length) {
      const add = el("div", "msgs__list msgs__adding");
      add.append(el("div", "msgs__sublabel", `Add to ${g}`));
      for (const { login } of [...outside].sort((a, b) => STATE_ORDER[stateOf(a.login)] - STATE_ORDER[stateOf(b.login)] || a.login.localeCompare(b.login))) {
        const row = listRow({
          pic: ringedPic(login),
          name: el("span", "msgs__name msgs__name--user", login),
          sub: seenWords(login),
          onClick: () => {
            relay({ t: "tag", login, tag: g, on: true });
            tags[g] = [...new Set([...(tags[g] || []), login])]; // until the relay says so
            render();
          },
          cls: "msgs__pickrow",
        });
        row.title = `Add ${login} to ${g}`;
        row.append(el("span", "msgs__check", "+"));
        add.append(row);
      }
      panel.append(add);
    }
    const list = el("div", "msgs__list");
    for (const login of [...members].sort((a, b) => STATE_ORDER[stateOf(a)] - STATE_ORDER[stateOf(b)] || a.localeCompare(b))) {
      const direct = directWith(login);
      const name = withBadge(el("span", "msgs__name msgs__name--user", login), login);
      paintName(name, colorOf(login));
      let end = null;
      if (!autoKey) {
        end = el("button", "msgs__x", "×");
        end.type = "button";
        end.title = end.ariaLabel = `Take ${login} out of ${g}`;
        end.addEventListener("click", () => relay({ t: "tag", login, tag: g, on: false }));
      }
      const row = listRow({ pic: ringedPic(login), name, sub: conn(login)?.mutual === false ? "hasn't added you back yet" : seenWords(login), onClick: direct ? () => openChat(direct.owner) : null, end });
      if (direct) (row.querySelector(".msgs__row") || row).title = `Message ${login}`;
      list.append(row);
    }
    // From Twitch, but not connected here yet: Add sends them a request.
    for (const login of notYet) {
      const add = el("button", "msgs__new", "Add");
      add.type = "button";
      add.title = `Ask ${login} to connect`;
      add.addEventListener("click", async () => {
        add.disabled = true;
        add.textContent = "Asked";
        const user = TESTING ? { login } : await lookUp(login).catch(() => null);
        if (user) relay({ t: "connect", login: user.login });
      });
      const pic = personPic(login);
      pic.classList.add("msgs__pic--away");
      list.append(listRow({ pic, name: el("span", "msgs__name msgs__name--user", login), sub: "not connected here yet", end: add }));
    }
    if (!list.childElementCount) list.append(el("p", "msgs__empty", "Nobody in it yet."));
    panel.append(list);

    // The end of things: close its chat; delete the group (your own ones).
    const ends = el("div", "msgs__list grp__ends");
    if (room) {
      ends.append(listRow({ pic: rowIcon("×", true), name: el("span", "msgs__name", "End group chat"), sub: "Closes it for everyone in it", onClick: () => relay({ t: "room", tag: null }), cls: "msgs__row--danger" }));
    }
    if (!autoKey) {
      const sure = groupDeleting === g;
      ends.append(listRow({
        pic: rowIcon("−", true),
        name: el("span", "msgs__name", sure ? `Press again to delete ${g}` : "Delete group"),
        sub: room ? "Takes everyone out and ends its group chat" : "Takes everyone out. Only you see your groups, so nobody's told.",
        onClick: () => {
          if (!sure) {
            groupDeleting = g;
            return render();
          }
          groupDeleting = "";
          if (room) relay({ t: "room", tag: null });
          for (const login of members) relay({ t: "tag", login, tag: g, on: false });
          delete tags[g]; // until the relay says so
          show(msgsHome());
        },
        cls: "msgs__row--danger",
      }));
    } else {
      // A Twitch group follows Twitch's own list, so it can't be deleted; it can leave Messages.
      ends.append(listRow({
        pic: rowIcon("−", true),
        name: el("span", "msgs__name", "Remove from Messages"),
        sub: "It follows Twitch's own list, so it can't be deleted. Ask everyone still works, and Show hidden brings it back.",
        onClick: () => hideGroup(`t:${g}`, lastAtOf(room)),
        cls: "msgs__row--danger",
      }));
    }
    if (ends.childElementCount) panel.append(ends);
    return panel;
  }

  // A group chat someone else started, for a group of theirs you're in: who's in it, its
  // chat, and taking it out of Messages (only they can take you out of the group itself).
  function roomPage(owner) {
    const room = rooms.find((r) => !r.direct && r.owner === owner);
    if (!room) {
      view = msgsHome();
      return view === "messages" ? messagesPanel() : view === "people" ? peoplePanel() : view === "mod" ? modPanel() : cardList();
    }
    const panel = el("div", "panel msgs grp");
    const back = el("button", "chat__back", QUICK ? "‹ Back" : msgsBack());
    back.type = "button";
    back.addEventListener("click", () => show(msgsHome()));
    panel.append(back);
    const others = room.members.filter((m) => m.login !== me.login);
    const top = el("div", "dm__head");
    const who = el("div", "dm__who");
    const state = el("span", "dm__state");
    state.append("by ", nameBit(owner), ` · ${peopleWords(others.length, others.filter((m) => m.online).length)}`);
    who.append(el("span", "dm__name", room.owner === me.login ? room.tag || "Group chat" : groupTitle(room)), state);
    top.append(groupStack(others.map((m) => m.login), room.tag), who);
    panel.append(top);

    const acts = el("div", "msgs__list grp__acts");
    acts.append(listRow({ pic: rowIcon("chat"), name: el("span", "msgs__name", "Group chat"), sub: lastSaid(room, "Everyone in it talks together here"), at: lastAtOf(room), count: unread(owner), onClick: () => openChat(owner) }));
    panel.append(acts);

    panel.append(msgsHead(`People · ${others.length}`));
    const list = el("div", "msgs__list");
    for (const m of [...others].sort((a, b) => (b.login === owner) - (a.login === owner) || b.online - a.online || a.login.localeCompare(b.login))) {
      const direct = directWith(m.login);
      const name = [el("span", "msgs__name msgs__name--user", m.login)];
      paintName(name[0], colorOf(m.login));
      if (m.login === owner) name.push(el("span", "msgs__by", "started it"));
      const pic = personPic(m.login);
      pic.classList.add(`cx__pic--${m.online ? (conn(m.login)?.idle ? "idle" : "on") : "off"}`);
      list.append(listRow({ pic, name, sub: m.online ? "online" : "offline", onClick: direct ? () => openChat(direct.owner) : null }));
    }
    panel.append(list);

    const ends = el("div", "msgs__list grp__ends");
    const sub = el("span");
    sub.append("Hides it here until someone writes in it again. Only ", nameBit(owner), " can take you out of the group.");
    ends.append(listRow({ pic: rowIcon("−", true), name: el("span", "msgs__name", "Remove from Messages"), sub, onClick: () => hideGroup(`r:${owner}`, lastAtOf(room)), cls: "msgs__row--danger" }));
    panel.append(ends);
    return panel;
  }

  // The top of Connections, modeled on MySpace's 2008 front page, in the dark: hard-edged boxes,
  // each under a MySpace-blue header bar, square framed pictures, bold blue links.
  //   Your profile: your name in the bar, your picture, and how your connections see you
  //     ("Online Now!", with the sword while you're an Available mod); a click on it
  //     changes it. The channels you mod for are little square pictures, each saying whose
  //     it is when you point at it.
  //   Your Friend Space: your Top 8, your first eight connections in the order you added
  //     them (the relay keeps them in that order), the eight spots your sign-in comes
  //     with. Everyone else is in the lists under it, as before.
  // ===== What you are: a streamer, a mod, both or neither ====================================
  // Asked once, straight after you first join (before anything is classed wrong), and
  // changeable any time on your profile in Connections. Someone who's both picks which they're
  // mainly known for: mod by default, since plenty of people mod every day and only stream
  // now and then. Kept on your account by the relay (state's "roles"; your connections get
  // theirs, ready for VIP notes later), and on this computer too, so a relay that can't keep
  // it yet still doesn't ask twice. The demo and playground never ask (?askroles makes them).
  let myRoles = null; // { streamer, mod, main } once you've said
  let rolesAsking = false;
  const rolesKey = () => `roles:${me.login}`;
  function cleanRoles(r) {
    if (!r || typeof r !== "object") return null;
    const streamer = !!r.streamer, mod = !!r.mod;
    return { streamer, mod, main: streamer && mod ? (r.main === "streamer" ? "streamer" : "mod") : streamer ? "streamer" : mod ? "mod" : "" };
  }
  function gotRoles(m) {
    if (!me) return;
    const local = cleanRoles(get(rolesKey(), null));
    const relayKeeps = (m.features || []).includes("roles");
    myRoles = cleanRoles(m.roles) || local;
    if (myRoles) put(rolesKey(), myRoles);
    // Said on this computer before the relay could keep it: tell it now.
    if (relayKeeps && !m.roles && local) setTimeout(() => relay({ t: "roles", ...local }), 0);
    if (!myRoles && !rolesAsking && (!(DEMO || SANDBOX) || params.has("askroles"))) setTimeout(askRoles, 0);
  }
  function setRoles(r) {
    myRoles = cleanRoles(r);
    put(rolesKey(), myRoles);
    relay({ t: "roles", ...myRoles });
    render();
  }
  // How your roles read, in a few words: "Mod · streams too", "Streamer", "Viewer".
  function rolesSay(r) {
    if (!r) return "";
    if (r.streamer && r.mod) return r.main === "streamer" ? "Streamer · mods too" : "Mod · streams too";
    return r.streamer ? "Streamer" : r.mod ? "Mod" : "Viewer";
  }
  // The first-time question: four big choices; Both opens "Mostly known as" (Mod first).
  function askRoles() {
    if (myRoles || rolesAsking || document.querySelector(".roles")) return;
    rolesAsking = true;
    const CHOICES = [
      { key: "streamer", label: "Streamer", says: "I stream on Twitch", r: { streamer: true, mod: false } },
      { key: "mod", label: "Mod", says: "I mod for someone's channel", r: { streamer: false, mod: true } },
      { key: "both", label: "Both", says: "I mod and I stream", r: { streamer: true, mod: true } },
      { key: "neither", label: "Neither", says: "I'm here to watch and chat", r: { streamer: false, mod: false } },
    ];
    let pick = null;
    let main = "mod";
    const box = el("div", "agree roles");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "rolesTitle");
    const card = el("form", "roles__card");
    const title = el("h2", "agree__title", "Welcome! Which are you?");
    title.id = "rolesTitle";
    const lead = el("p", "agree__lead", "So StreamSpace shows you the right things. You can change this any time on your profile.");
    const list = el("div", "roles__choices");
    const buttons = CHOICES.map((c) => {
      const b = el("button", "roles__choice");
      b.type = "button";
      b.dataset.role = c.key;
      b.setAttribute("aria-pressed", "false");
      b.append(el("span", "roles__label", c.label), el("span", "roles__says", c.says));
      b.addEventListener("click", () => {
        pick = c;
        buttons.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        mostly.hidden = c.key !== "both";
        go.disabled = false;
      });
      list.append(b);
      return b;
    });
    const mostly = el("div", "roles__mostly");
    mostly.hidden = true;
    mostly.append(el("span", "roles__q", "Mostly known as:"));
    const mains = ["mod", "streamer"].map((k) => {
      const b = el("button", "roles__main", k === "mod" ? "Mod" : "Streamer");
      b.type = "button";
      b.dataset.main = k;
      b.setAttribute("aria-pressed", String(k === main));
      b.addEventListener("click", () => {
        main = k;
        mains.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      });
      mostly.append(b);
      return b;
    });
    const go = el("button", "agree__go", "Continue");
    go.type = "submit";
    go.disabled = true;
    card.append(title, lead, list, mostly, go);
    card.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!pick) return;
      box.remove();
      rolesAsking = false;
      setRoles({ ...pick.r, main });
    });
    box.append(card);
    document.body.append(box);
    buttons[0].focus();
  }
  // On your profile: "I am" with Streamer and Mod switches; with both on, "Known for".
  function rolesLine() {
    const r = myRoles || { streamer: false, mod: false, main: "" };
    const line = el("div", "myspace__fact myspace__fact--roles");
    const chips = el("span", "myspace__roles");
    for (const k of ["streamer", "mod"]) {
      const b = el("button", "myspace__role", k === "mod" ? "Mod" : "Streamer");
      b.type = "button";
      b.dataset.role = k;
      b.setAttribute("aria-pressed", String(!!r[k]));
      b.title = r[k] ? `Tap if you're not a ${k}` : `Tap if you're a ${k}`;
      b.addEventListener("click", () => setRoles({ ...r, [k]: !r[k] }));
      chips.append(b);
    }
    line.append(el("span", "myspace__label", "I am"), chips);
    const parts = [line];
    if (r.streamer && r.mod) {
      const known = el("div", "myspace__fact myspace__fact--roles");
      const sw = el("button", "myspace__known", r.main === "streamer" ? "Streamer" : "Mod");
      sw.type = "button";
      sw.title = "What you're mostly known for. Tap to switch.";
      sw.addEventListener("click", () => setRoles({ ...r, main: r.main === "streamer" ? "mod" : "streamer" }));
      known.append(el("span", "myspace__label", "Known for"), sw);
      parts.push(known);
    }
    // Your DMs: open to everyone you're connected with, or closed.
    if (relayCan.has("profiles")) {
      const dmLine = el("div", "myspace__fact myspace__fact--roles");
      const sw = el("button", "myspace__role myspace__dms", myDms ? "Open" : "Closed");
      sw.type = "button";
      sw.setAttribute("aria-pressed", String(myDms));
      sw.title = myDms ? "Anyone you're connected with can message you. Tap to close your DMs." : "Nobody can message you. Tap to open your DMs to your connections.";
      sw.addEventListener("click", () => setDms(!myDms));
      dmLine.append(el("span", "myspace__label", "DMs"), sw);
      parts.push(dmLine);
    }
    // The DM chime switch (side panel only, once the extension says it can).
    if (EMBED && dmChime !== null) {
      const chimeLine = el("div", "myspace__fact myspace__fact--roles");
      const sw = el("button", "myspace__role myspace__chime", dmChime ? "On" : "Off");
      sw.type = "button";
      sw.setAttribute("aria-pressed", String(dmChime));
      sw.title = dmChime ? "A chime when someone DMs you (not while you're idle or invisible). Tap to silence it." : "Silenced. Tap to hear a chime when someone DMs you.";
      sw.addEventListener("click", () => {
        dmChime = !dmChime;
        toExt({ t: "ext-dmchime-set", on: dmChime });
        render();
      });
      chimeLine.append(el("span", "myspace__label", "DM chime"), sw);
      parts.push(chimeLine);
    }
    return parts;
  }
  const MYSPACE_STATUS = {
    modding: { says: "Online Now!", more: "Available mod" },
    online: { says: "Online Now!", more: "" },
    idle: { says: "Idle", more: "Away for a bit" },
    offline: { says: "Invisible", more: "Others see you as offline" },
  };
  const TOP_EIGHT = 8;
  const MOD_FOR_SHOWN = 6; // channels you mod, as pictures; past that a "+n"
  // A picture (or first letter) with its name in a tooltip that shows as soon as you
  // point at it (or tab to it).
  function tipPic(login, cls) {
    const pic = el("span", cls);
    pic.tabIndex = 0;
    pic.setAttribute("role", "img");
    pic.ariaLabel = login;
    pic.dataset.tip = login;
    if (pics[login]) {
      const img = el("img");
      img.src = pics[login];
      img.alt = "";
      pic.append(img);
    } else pic.append(el("span", "myspace__chanletter", login[0].toUpperCase()));
    return pic;
  }
  // Your Twitch banner (the wide picture across the top of your channel page), shown behind
  // your profile in Messages. Twitch's official API doesn't give banners out, so this asks
  // Twitch's own website API (the one twitch.tv itself uses, as the extension does for flags
  // and notes) with no sign-in. Kept for 6 hours; if Twitch says no, changes it, or you have
  // no banner, the profile just keeps its blue fade.
  const BANNER_MS = 6 * 60 * 60 * 1000;
  let bannerAsked = false;
  // Answers with the banner's address, "" for none, or null when Twitch said no.
  async function askBanner(login) {
    try {
      const r = await fetch("https://gql.twitch.tv/gql", {
        method: "POST",
        headers: { "Client-Id": "kimne78kx3ncx6brgo4mv6wki5h1ko" },
        body: JSON.stringify({ query: "query($l:String!){ user(login:$l){ bannerImageURL } }", variables: { l: login } }),
      });
      const j = r.ok ? await r.json() : null;
      if (!j?.data) return null;
      const url = j.data.user?.bannerImageURL || "";
      return /^https:\/\/[\w.-]+\.(jtvnw\.net|twitch\.tv)\//.test(url) ? url : "";
    } catch {
      return null;
    }
  }
  function myBanner() {
    const saved = get("banner", null);
    const mine = saved?.login === me.login ? saved : null;
    if (!bannerAsked && !DEV && !DEMO && (!mine || Date.now() - mine.at > BANNER_MS)) {
      bannerAsked = true;
      askBanner(me.login).then((url) => {
        if (url === null) return; // Twitch said no: try again next time the page opens
        put("banner", { login: me.login, url, at: Date.now() });
        if (url !== (mine?.url || "") && view === "people") render();
      });
    }
    return mine?.url || "";
  }
  // Someone else's, behind their profile: asked once when you open it, never saved.
  const banners = {};
  function bannerOf(login) {
    if (!(login in banners) && !DEV && !DEMO) {
      banners[login] = "";
      askBanner(login).then((url) => {
        if (url === null) return void delete banners[login];
        banners[login] = url;
        if (url && view === "profile" && profileOf === login) render();
      });
    }
    return banners[login] || "";
  }
  // From your profile down to everyone you're connected with (or to adding someone).
  const toPeople = (where = ".cx__section") => (main.querySelector(where) || main.querySelector(".cx__add"))?.scrollIntoView({ behavior: "smooth", block: "start" });
  // Pieces of a profile, the same on yours and on anyone else's.
  function addBanner(wrap, url) {
    if (!url) return;
    const banner = el("div", "myspace__banner");
    banner.style.backgroundImage = `url("${url}")`;
    wrap.classList.add("myspace--banner");
    wrap.append(banner);
  }
  function bigPic(login) {
    const pic = el("div", "myspace__pic");
    if (pics[login]) {
      const img = el("img");
      img.src = pics[login];
      img.alt = "";
      pic.append(img);
    } else pic.append(el("span", "myspace__letter", login[0].toUpperCase()));
    return pic;
  }
  function modForLine(modFor) {
    const line = el("div", "myspace__fact myspace__fact--chans");
    const chans = el("span", "myspace__chans");
    for (const l of modFor.slice(0, MOD_FOR_SHOWN)) chans.append(tipPic(l, "myspace__chan"));
    if (modFor.length > MOD_FOR_SHOWN) {
      const more = el("span", "myspace__chan myspace__chan--more", `+${modFor.length - MOD_FOR_SHOWN}`);
      more.tabIndex = 0;
      more.dataset.tip = modFor.length - MOD_FOR_SHOWN > 4 ? `${modFor.slice(MOD_FOR_SHOWN, MOD_FOR_SHOWN + 4).join(", ")} and more` : modFor.slice(MOD_FOR_SHOWN).join(", ");
      more.ariaLabel = more.dataset.tip;
      chans.append(more);
    }
    if (!modFor.length) chans.append(el("span", "myspace__none", "Nobody yet"));
    line.append(el("span", "myspace__label", "Mod for"), chans);
    return line;
  }

  // ----- Someone else's profile (Alex, 2026-12-24) ---------------------------------------------
  // Click a name on Connections: their picture and how they are, whether they're a streamer, a
  // mod or both, whether their DMs are open, who they mod for, how many connections they have
  // and their Top 8. The last two are asked from the relay when you open it, and it only
  // answers for people you're connected with both ways. Nothing of it is saved here.
  let profileOf = "";
  let myDms = true; // are yours open?
  const profiles = {}; // login -> { count, top }
  function askProfile(login) {
    if (login && ready && relayCan.has("profiles") && socket?.readyState === 1) relay({ t: "profile", login });
  }
  function gotProfile(m) {
    const was = JSON.stringify(profiles[m.login]);
    profiles[m.login] = { count: m.count, top: m.top || [] };
    if (view === "profile" && profileOf === m.login && JSON.stringify(profiles[m.login]) !== was) render();
  }
  function setDms(on) {
    if (!relay({ t: "dms", on })) return;
    myDms = on;
    render();
  }
  function profilePanel(login) {
    const panel = el("div", "panel cx prof");
    const back = el("button", "chat__back", "‹ Connections");
    back.type = "button";
    back.addEventListener("click", () => show("people"));
    panel.append(back);
    const c = conn(login);
    if (!c?.mutual) {
      panel.append(el("p", "cx__hint", c ? `You'll see ${login}'s profile once they've added you back.` : `You and ${login} aren't connected any more.`));
      return panel;
    }
    if (!pics[login]) wantPic(login);
    const has = profiles[login];
    const state = c.idle ? "idle" : c.online ? (c.modding ? "modding" : "online") : "offline";
    const wrap = el("section", `myspace myspace--${state} myspace--theirs`);
    addBanner(wrap, bannerOf(login));

    const card = el("div", "myspace__card");
    const about = el("div", "myspace__about");
    const name = el("h2", "myspace__name", login);
    paintName(name, colorOf(login));
    const status = el("div", "myspace__status");
    const says = state === "offline" ? { says: "Offline", more: c.last ? whenWords(c) : "" } : MYSPACE_STATUS[state];
    status.append(el("span", `presence presence--${state}`, says.says));
    if (says.more) status.append(el("span", "myspace__more", says.more));
    about.append(name, status);
    card.append(bigPic(login), about);

    // What they've said they are. If they never have, what Twitch's mod lists show.
    const modFor = (c.modFor || []).filter((l) => l !== login);
    modFor.forEach((l) => pics[l] || wantPic(l));
    const is = c.roles || { streamer: !!modLists?.modFor?.includes(login), mod: modFor.length > 0 };
    const fact = (label, ...value) => {
      const line = el("div", "myspace__fact myspace__fact--roles");
      line.append(el("span", "myspace__label", label), ...value);
      return line;
    };
    const chip = (text, on, role = "") => {
      const b = el("span", `myspace__role myspace__role--is${on ? " myspace__role--yes" : ""}`, text);
      if (role) b.dataset.role = role;
      return b;
    };
    const chips = el("span", "myspace__roles");
    for (const [role, text] of [["streamer", "Streamer"], ["mod", "Mod"]]) {
      const b = chip(text, is[role], role);
      b.title = is[role] ? `${login} is a ${role}` : `${login} isn't a ${role}`;
      chips.append(b);
    }
    const open = dmsOpen(login);
    const dm = chip(open ? "Open" : "Closed", open, "dms");
    dm.title = open ? `You can message ${login}` : `${login} isn't taking messages`;
    const count = el("div", "myspace__fact");
    count.append(el("span", "myspace__label", "Connections"), el("span", "myspace__value myspace__value--count", has?.count == null ? "–" : String(has.count)));
    const facts = el("div", "myspace__facts");
    facts.append(fact("Is a", chips), fact("DMs", dm), modForLine(modFor), count);

    const direct = directWith(login);
    const go = el("button", "cx__btn cx__btn--blue prof__msg", open ? `Message ${login}` : "DMs closed");
    go.type = "button";
    go.disabled = !open || !direct;
    const n = direct ? unread(direct.owner) : 0;
    if (n) go.append(el("span", "people__unread", String(n)));
    go.addEventListener("click", () => openChat(direct.owner));

    // Their Top 8. Someone in it you're connected with too shows how they are, and opens their
    // profile; anyone else is just their picture and name.
    const top = el("div", "fspace");
    const eight = has?.top || [];
    for (const l of eight) {
      const mine = conn(l)?.mutual;
      if (!pics[l]) wantPic(l);
      const b = el(mine ? "button" : "span", `fspace__friend${mine ? ` ${relClass(l)}` : " fspace__friend--still"}`);
      if (mine) {
        b.type = "button";
        b.addEventListener("click", () => show("profile", l));
      }
      b.title = l === me.login ? `${l} (you)` : l;
      const face = mine ? ringedPic(l) : personPic(l);
      const label = el("span", "fspace__name", l);
      paintName(label, colorOf(l));
      b.append(face, label);
      top.append(b);
    }
    for (let i = eight.length; i < TOP_EIGHT; i++) {
      const free = el("span", "fspace__spot");
      free.append(el("span", "fspace__free"));
      top.append(free);
    }
    wrap.append(card, facts, go, msgsHead("Top 8"), top);
    panel.append(wrap);
    return panel;
  }
  function mySpace() {
    const login = me.login;
    const wrap = el("section", `myspace myspace--${myStatus}`);
    addBanner(wrap, myBanner());

    // ----- Your profile: your picture, round, its ring your status's color; beside it your
    // name, how you're showing, the channels you mod for and your connections count.
    const card = el("div", "myspace__card");
    const pic = bigPic(login);
    const about = el("div", "myspace__about");
    about.append(el("h2", "myspace__name", login));
    const now = MYSPACE_STATUS[myStatus] || MYSPACE_STATUS.modding;
    const status = el("button", "myspace__status");
    status.type = "button";
    status.title = "Change how your connections see you";
    status.append(el("span", `presence presence--${myStatus}`, now.says));
    if (now.more) status.append(el("span", "myspace__more", now.more));
    status.addEventListener("click", (e) => {
      e.stopPropagation(); // or the click that opens it would close it again
      openPresence(presenceMenu.hidden);
    });
    about.append(status);
    // Under the picture and name: the facts, two across, each a small label over its value,
    // so the block lines up with the picture's left edge and the panel's right.
    const facts = el("div", "myspace__facts");
    facts.append(...rolesLine());
    // The channels you mod for: their round pictures, names on hover.
    const modFor = (modLists?.modFor || []).filter((l) => l !== login);
    if (modFor.length) facts.append(modForLine(modFor));
    const friends = connections.filter((c) => c.mutual);
    const count = el("div", "myspace__fact");
    count.append(el("span", "myspace__label", "Connections"), el("span", "myspace__value", String(friends.length)));
    count.classList.add("myspace__fact--count");
    count.title = "All your connections";
    count.addEventListener("click", () => toPeople());
    facts.append(count);
    card.append(pic, about);

    // ----- Your Top 8: round pictures with names under them, like Online now. You pick who's
    // in it (Edit: × takes someone out, + on a free spot puts one of your other connections
    // in); it starts as your first eight connections, and new connections fill free spots
    // unless you've taken them out. Taking someone out of your Top 8 doesn't disconnect them.
    // The owner (everyone's first connection, as Tom was on MySpace) is always first in
    // everyone else's Top 8 and can't be taken out; the other seven spots are yours to pick.
    // (Connections still counts the owner in none of your eight connection spots.)
    const pool = friends.filter((c) => c.login !== owner);
    const tom = login !== owner ? friends.find((c) => c.login === owner) : null;
    const picked = topEightOf(pool, TOP_EIGHT - (tom ? 1 : 0));
    const shown = tom ? [tom, ...picked] : picked;
    const head = el("span", "fspace__btns");
    if (pool.length) {
      const edit = el("button", "fspace__all", topEditing ? "Done" : "Edit");
      edit.type = "button";
      edit.title = topEditing ? "Done changing your Top 8" : "Pick who's in your Top 8";
      edit.addEventListener("click", () => {
        topEditing = !topEditing;
        topAdding = false;
        render();
      });
      const all = el("button", "fspace__all", "View all");
      all.type = "button";
      all.title = "All your connections";
      all.addEventListener("click", () => toPeople());
      head.append(edit, all);
    }
    const top = el("div", `fspace${topEditing ? " fspace--editing" : ""}`);
    for (const c of shown) {
      const b = el("button", `fspace__friend ${relClass(c.login)}`);
      b.type = "button";
      const state = stateOf(c.login);
      const fixed = c === tom; // the owner: always there
      b.title = topEditing ? (fixed ? `${c.login} is always in your Top 8` : `Take ${c.login} out of your Top 8 (you stay connected)`) : `${c.login} (${state === "on" ? "online" : state === "idle" ? "idle" : "offline"})`;
      const face = ringedPic(c.login); // green ring online, amber idle, dimmed when off
      const badges = roleBadges(c.login);
      if (badges) face.append(badges);
      const direct = directWith(c.login);
      const n = direct ? unread(direct.owner) : 0;
      if (n && !topEditing) face.append(el("span", "msgs__facecount", String(n)));
      if (topEditing && !fixed) face.append(el("span", "fspace__x", "×"));
      const name = nameBit(c.login, "fspace__name");
      paintName(name, colorOf(c.login));
      b.append(face, name);
      b.addEventListener("click", () => {
        if (topEditing) return fixed ? null : setTopEight(picked.map((x) => x.login).filter((l) => l !== c.login), c.login);
        show("profile", c.login);
      });
      top.append(b);
    }
    // The spots still free: faint round shadows, so it reads as eight. While editing, each
    // is a + that lists your connections not in your Top 8 (or offers to invite someone).
    for (let i = shown.length; i < TOP_EIGHT; i++) {
      const free = el(topEditing ? "button" : "span", "fspace__spot");
      const ring = el("span", "fspace__free");
      if (topEditing) {
        free.type = "button";
        free.title = "Put someone in your Top 8";
        ring.textContent = "+";
        free.addEventListener("click", () => {
          topAdding = !topAdding;
          render();
        });
      }
      free.append(ring);
      top.append(free);
    }
    const parts = [card, facts, msgsHead("Top 8", head), top];
    if (topEditing && topAdding) {
      const pick = el("div", "fspace__pick");
      const others = pool.filter((c) => !shown.some((x) => x.login === c.login));
      for (const c of others) {
        const b = el("button", "fspace__pickrow");
        b.type = "button";
        b.title = `Put ${c.login} in your Top 8`;
        const name = el("span", "fspace__pickname", c.login);
        paintName(name, colorOf(c.login));
        b.append(ringedPic(c.login), name);
        b.addEventListener("click", () => {
          topAdding = false;
          setTopEight([...picked.map((x) => x.login), c.login]);
        });
        pick.append(b);
      }
      if (!others.length) pick.append(el("p", "fspace__picknone", "Everyone you're connected with is already in your Top 8."));
      const invite = el("button", "fspace__all fspace__invite", "Connect with someone new »");
      invite.type = "button";
      invite.addEventListener("click", () => toPeople(".cx__add"));
      pick.append(invite);
      parts.push(pick);
    }
    wrap.append(...parts);
    return wrap;
  }
  // Who's in your Top 8, in order: the ones you put there (still connected), then any other
  // connections you haven't taken out, up to eight. The relay keeps it, so it's the same
  // everywhere you're signed in and on your profile when a connection opens it. (Also on this
  // computer, for a relay from before it could; what was picked then is told to it once.)
  let topEditing = false;
  let topAdding = false;
  const topKey = () => `topEight:${me.login}`;
  const topSaved = () => get(topKey(), null) || { picks: [], out: [] };
  function gotTopEight(m) {
    if (!(m.features || []).includes("profiles")) return;
    if (m.top8) put(topKey(), { picks: m.top8.picks || [], out: m.top8.out || [] });
    else if (get(topKey(), null)) setTimeout(() => relay({ t: "top8", ...topSaved() }), 0);
  }
  function topEightOf(pool, room = TOP_EIGHT) {
    const saved = topSaved();
    const byLogin = new Map(pool.map((c) => [c.login, c]));
    const picks = saved.picks.filter((l) => byLogin.has(l));
    const rest = pool.filter((c) => !picks.includes(c.login) && !saved.out.includes(c.login)).map((c) => c.login);
    return [...picks, ...rest].slice(0, room).map((l) => byLogin.get(l));
  }
  function setTopEight(picks, takenOut = null) {
    const saved = topSaved();
    let out = saved.out.filter((l) => !picks.includes(l));
    if (takenOut && !out.includes(takenOut)) out.push(takenOut);
    put(topKey(), { picks: picks.slice(0, TOP_EIGHT), out });
    if (relayCan.has("profiles")) relay({ t: "top8", ...topSaved() });
    render();
  }

  // ----- The mod chat --------------------------------------------------------------------------
  // Messages opens on it: the streamer and all their mods, talking where nobody else can see.
  // It's the streamer's group chat for "Your mods" (or, if they already have one for a group
  // of their own with you in it, that one). It's quiet on the streamer's side, like any group
  // chat: a sound only when someone @mentions them.
  const modDraft = { text: "", owner: "" };
  let modScroll = { owner: "", top: 0, end: true }; // where it's scrolled to, kept through redraws
  // Whose: your own on your own channel (or when you mod for nobody), else the streamer Mod is about.
  function modChatOwner() {
    if (watching === me.login) return me.login;
    const owner = modOwner();
    const theirs = owner && ((modLists?.modFor || []).includes(owner) || rooms.some((r) => !r.direct && r.owner === owner));
    return theirs || !myModsHere().length ? owner || me.login : me.login;
  }
  const myModsHere = () => (tags[AUTO_GROUPS.mods] || []).filter((l) => conn(l)?.mutual);
  const groupKey = (r) => (r.owner === me.login ? `t:${r.tag}` : `r:${r.owner}`); // as in hiddenGroups
  const isTucked = (r) => groupKey(r) in hiddenGroups() && lastAtOf(r) <= hiddenGroups()[groupKey(r)];
  const groupTitle = (r) => (r.tag === AUTO_GROUPS.mods ? "Mod chat" : r.tag || "Group chat");
  function modChatRoom() {
    const owner = modChatOwner();
    return rooms.find((r) => !r.direct && r.owner === owner) || null;
  }
  // Your mods' chat opens by itself, once, when a mod of yours is connected. If you end it, it
  // stays ended (Messages has a button to start it again).
  function openModChat() {
    return; // (gone, with the Mod chat itself: see modChatSection)
    const key = `modChatOpened:${me.login}`;
    if (rooms.some((r) => !r.direct && r.owner === me.login)) return void (get(key, false) || put(key, true));
    if (get(key, false) || !myModsHere().length) return;
    if (relay({ t: "room", tag: AUTO_GROUPS.mods })) put(key, true);
  }
  let modStartSaid = null; // why the relay wouldn't start a streamer's mod chat for you
  function modChatSection() {
    // Mod chat and the Secret chat under it are gone (Alex, 2026-12-22): no mod-only chat.
    // What used to be said there is a Mod message now, which the streamer, the mods and
    // your connections all see, in chat.
    return null;
    const owner = modChatOwner();
    const mine = owner === me.login;
    const room = modChatRoom();
    if (room && isTucked(room)) return null; // you took it out of Messages
    const sec = el("section", `modchat chat chat--dm${mine ? "" : " rel--streamer"}`);
    const top = el(room ? "button" : "div", `dm__head${room ? " dm__head--link" : ""}`);
    const words = el("div", "dm__who");
    const state = el("span", "dm__state");
    words.append(el("span", "dm__name", room ? groupTitle(room) : "Mod chat"), state);
    if (!room) {
      top.append(personPic(owner), words);
      sec.append(top);
      state.textContent = mine ? "You and your mods" : `${owner} and their mods`;
      const says = mine
        ? myModsHere().length
          ? "Not open right now."
          : "Opens once one of your Twitch mods is connected with you here."
        : !conn(owner)?.mutual
          ? `Once you and ${owner} have added each other, you can talk with them and their other mods here.`
          : relayCan.has("modChatStart")
            ? `Nobody has started it yet. Start it and it's ready for you, ${owner} and their other mods, even while ${owner} is offline.`
            : `Starts when ${owner} next opens StreamSpace. Nothing to do until then.`;
      sec.append(el("p", "modchat__none", says));
      // Any of the streamer's mods can start it too, streamer online or not (Alex, 2026-12-20).
      const theirMod = !mine && conn(owner)?.mutual && relayCan.has("modChatStart");
      if ((mine && myModsHere().length) || theirMod) {
        const start = el("button", "msgs__new", "Start the mod chat");
        start.type = "button";
        start.addEventListener("click", () => {
          modStartSaid = null;
          relay(mine ? { t: "room", tag: AUTO_GROUPS.mods } : { t: "modChatStart", channel: owner });
        });
        sec.append(start);
      }
      if (theirMod && modStartSaid?.channel === owner) sec.append(el("p", "modchat__none", `${modStartSaid.why}.`));
      const crew = crewBox(owner);
      if (crew) sec.append(crew);
      return sec;
    }
    const others = room.members.filter((m) => m.login !== me.login);
    top.type = "button";
    top.title = "Who's in it, and more";
    top.addEventListener("click", () => openGroupPage(room.owner, room.tag));
    state.textContent = `${mine ? "Yours" : owner} · ${peopleWords(others.length, others.filter((m) => m.online).length)}`;
    top.append(groupStack(others.map((m) => m.login), room.tag), words, el("span", "msgs__chev", "›"));
    // Who can read it, said plainly. (A relay from before "modRoom" also shows it in the group
    // feed, which everyone the streamer is connected with can see.)
    const only = room.tag !== AUTO_GROUPS.mods || !relayCan.has("modRoom") ? `Never shows in Twitch chat. It's also in ${mine ? "your" : `${owner}'s`} group feed.` : `Only ${mine ? "you and your mods" : `${owner} and their mods`} can see this. Never in Twitch chat.`;
    const log = chatLog(room);
    if (modDraft.owner !== owner) Object.assign(modDraft, { owner, text: "" });
    sec.append(top, log, chatForm(room, modDraft, "modchat"), el("p", "modchat__who", only));
    log.addEventListener("scroll", () => log.isConnected && (modScroll = { owner, top: log.scrollTop, end: log.scrollHeight - log.scrollTop - log.clientHeight < 40 }), { passive: true });
    markRead(owner);
    const crew = crewBox(owner);
    if (crew) sec.append(crew);
    return sec;
  }

  // ----- The crew chat, under the mod chat ------------------------------------------------------
  // A streamer's mods and connections, talking without the streamer (Alex, 2026-12-20): leave a
  // line any time, streamer live or not. It never reaches the streamer: not their Messages, not
  // the group feed, not the OBS dock. In the same sunken box as the Mod panel's feed and message
  // box. Not on your own channel (it's the one chat about you that you never see).
  const crewDraft = { text: "", owner: "" };
  const crewAsked = new Set();
  let crewConn = null;
  let crewScroll = { owner: "", top: 0, end: true };
  const crewOut = new Set(); // channels the relay said you're not in
  function wantCrew(channel) {
    if (!relayCan.has("crewChat") || socket?.readyState !== 1 || !ready) return;
    if (crewConn !== socket) {
      crewConn = socket;
      crewAsked.clear();
    }
    if (crewAsked.has(channel)) return;
    crewAsked.add(channel);
    socket.send(JSON.stringify({ t: "crewGet", channel }));
  }
  function gotCrewList(m) {
    const channel = String(m.channel || "");
    if (m.out) crewOut.add(channel);
    else crewOut.delete(channel);
    chat[`~${channel}`] = m.list || [];
    render();
  }
  function crewBox(owner) {
    if (!owner || owner === me.login || DEMO) return null;
    if (!conn(owner)?.mutual && !(modLists?.modFor || []).includes(owner)) return null;
    if (!relayCan.has("crewChat") || crewOut.has(owner)) return null;
    wantCrew(owner);
    // Drawn the same as the Mod panel's group feed and message box (Alex, 2026-12-20): a small
    // feed of what the others said, newest on top, then the flat box with its send button.
    // Green all through, so it never looks like the streamer's.
    const room = { owner: `~${owner}` };
    const box = el("div", "mod__talk crew");
    const feed = el("section", "sv crew__feed");
    const head = el("div", "sv__head");
    head.append(el("span", "sv__title", "Secret chat"), el("span", "sv__says", `Mods + connections · ${owner} never sees it`));
    const log = el("div", "sv__body crew__log");
    log.setAttribute("role", "log");
    log.setAttribute("aria-label", "The secret chat, newest first");
    const msgs = chat[room.owner] || [];
    if (!msgs.length) log.append(el("p", "sv__empty", "Nothing yet. Leave the other mods a note."));
    const icon = '<svg viewBox="0 0 20 20" width="13" height="13" aria-hidden="true"><path d="M4.5 3.5h11A1.5 1.5 0 0 1 17 5v7a1.5 1.5 0 0 1-1.5 1.5H9.5L5.5 17v-3.5h-1A1.5 1.5 0 0 1 3 12V5a1.5 1.5 0 0 1 1.5-1.5z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>';
    for (const m of [...msgs].reverse()) {
      const row = el("div", `sv__row sv__row--k-crew${m.from === me.login ? " crew__row--mine" : ""}`);
      const mark = el("span", "sv__icon sv__mark");
      mark.innerHTML = icon;
      const who = el("b", "sv__who", m.from);
      paintName(who, colorOf(m.from));
      if (colorOf(m.from)) row.style.setProperty("--nc", colorOf(m.from));
      const meta = el("div", "sv__meta");
      meta.append(who, el("span", "sv__ago", ago(m.at)));
      const main = el("div", "sv__main");
      main.append(meta, el("div", "sv__text", m.text));
      row.append(mark, main);
      log.append(row);
    }
    feed.append(head, log);
    if (crewDraft.owner !== owner) Object.assign(crewDraft, { owner, text: "" });
    const input = messageBox("Message the mods and connections…", crewDraft.text);
    input.classList.add("qk__input");
    input.dataset.key = "crew";
    input.maxLength = 500;
    input.setAttribute("aria-label", `Secret chat about ${owner}`);
    input.addEventListener("input", () => (crewDraft.text = input.value));
    const form = el("form", "qk__bar crew__bar sendrow");
    const go = el("button", "send__go qk__go sendbtn");
    go.type = "submit";
    go.title = "Send to the secret chat";
    go.setAttribute("aria-label", go.title);
    go.textContent = "Send";
    form.append(input, go);
    stripTypes(form, input);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = oneLine(input.value);
      if (text && relay({ t: "say", owner: room.owner, text })) {
        crewDraft.text = "";
        input.value = "";
      }
    });
    const send = el("div", "mod__send");
    send.append(form);
    box.append(feed, send);
    log.addEventListener("scroll", () => log.isConnected && (crewScroll = { owner, top: log.scrollTop, end: log.scrollTop < 40 }), { passive: true });
    return box;
  }
  // After it's on the page: at the newest line, unless you've scrolled up to read back.
  function placeModChat() {
    if (view !== "messages") return;
    const log = main.querySelector(".modchat > .chat__log");
    if (log) log.scrollTop = modScroll.owner === modChatOwner() && !modScroll.end ? modScroll.top : log.scrollHeight;
    const box = main.querySelector(".mbox__log"); // Messenger's box rests on the newest words unless you scrolled up
    if (box) box.scrollTop = boxScroll.key === box.dataset.room && !boxScroll.end ? boxScroll.top : box.scrollHeight;
    const crew = main.querySelector(".crew .crew__log"); // newest on top: stays at the top unless you scrolled down
    if (crew) crew.scrollTop = crewScroll.owner === modChatOwner() && !crewScroll.end ? crewScroll.top : 0;
  }

  // ----- Messenger's box (the dashboard's Messenger module; Alex, 2026-12-22) -----------------
  // At the top of Messenger: the people who are around and have been talking in the last few
  // minutes (or, when nobody has, whoever's online), as a row of faces over one chat box.
  // Leave the faces alone and it's a forum: everyone there sees what you write and what each
  // other answers. Tap the ones you want and it's just you and them. Either way it's one
  // shared thread, kept by the relay under the names in it (a week, like any chat); with one
  // person it's simply your private chat with them. A streamer and their own mods aren't
  // offered to each other here: they talk in the group feed, where every mod can see it.
  const BOX_ACTIVE_MS = 10 * 60 * 1000;
  const THREAD_OTHERS = 8; // the relay's limit is nine people, you included
  const boxPicked = new Set();
  const boxDraft = { text: "" };
  let boxScroll = { key: "", top: 0, end: true };
  const threadOthers = (r) => r.members.map((m) => m.login).filter((l) => l !== me.login);
  const threadKey = (others) => `&${[me.login, ...others].sort().join("+")}`;
  function activeBox(directs) {
    const can = directs.filter((r) => !r.shared && !r.pair && dmsOpen(r.with));
    const dmOf = (l) => can.find((r) => r.with === l);
    // When you and someone last talked: the newest words in your private chat or in a thread
    // you share, whoever said them (so the people you just wrote to stay in the box).
    const heard = (l) => Math.max(0, lastAtOf(dmOf(l)), ...threads.filter((t) => threadOthers(t).includes(l)).map(lastAtOf));
    const known = new Set([...can.map((r) => r.with), ...threads.flatMap(threadOthers)]);
    for (const l of [...boxPicked]) if (!known.has(l)) boxPicked.delete(l);
    const on = can.map((r) => r.with).filter((l) => stateOf(l) !== "off");
    const active = on.filter((l) => Date.now() - heard(l) < BOX_ACTIVE_MS);
    const byHeard = (a, b) => heard(b) - heard(a) || a.localeCompare(b);
    const around = (active.length ? active : on).sort(byHeard).slice(0, THREAD_OTHERS);
    const faces = [...around, ...[...boxPicked].filter((l) => !around.includes(l))];
    const to = boxPicked.size ? [...boxPicked].sort() : around;
    const room = !to.length ? null : to.length === 1 && dmOf(to[0]) ? dmOf(to[0]) : { owner: threadKey(to), thread: true };

    const box = el("div", "mbox");
    box.append(msgsHead(faces.length ? `${active.length ? "Active now" : "Online now"} · ${faces.length}` : "Active now"));
    if (!faces.length) {
      box.append(el("p", "mbox__none", "Nobody's around right now. When someone you're connected with comes on, you can talk here."));
      return box;
    }
    const strip = el("div", "msgs__online mbox__faces");
    for (const l of faces) {
      const picked = boxPicked.has(l);
      const b = el("button", `msgs__face mbox__face ${relClass(l)}${picked ? " mbox__face--on" : ""}`);
      b.type = "button";
      b.setAttribute("aria-pressed", String(picked));
      const full = !picked && boxPicked.size >= THREAD_OTHERS;
      b.disabled = full;
      b.title = picked ? `Leave ${l} out` : full ? `A thread holds ${THREAD_OTHERS} people and you` : `Talk to ${l}${boxPicked.size ? " too" : " only"}`;
      const pic = ringedPic(l);
      const badges = roleBadges(l);
      if (badges) pic.append(badges);
      const face = nameBit(l, "msgs__facename");
      paintName(face, colorOf(l));
      b.append(pic, face);
      b.addEventListener("click", () => {
        if (picked) boxPicked.delete(l);
        else boxPicked.add(l);
        boxDraft.text = main.querySelector('[data-key="mbox"]')?.value ?? boxDraft.text;
        render();
        main.querySelector('[data-key="mbox"]')?.focus();
      });
      strip.append(b);
    }
    const whom = el("div", "mbox__whom");
    if (boxPicked.size) {
      whom.append(el("span", null, to.length === 1 ? `Just you and ${to[0]}` : `Just you and ${to.length} people`));
      const all = el("button", "mbox__all", "Everyone");
      all.type = "button";
      all.title = "Back to everyone here";
      all.addEventListener("click", () => {
        boxPicked.clear();
        render();
      });
      whom.append(all);
    } else whom.append(el("span", null, to.length === 1 ? `Just you and ${to[0]} for now` : "Everyone here sees it. Tap people to talk to just them."));
    const log = chatLog(room);
    log.classList.add("mbox__log");
    log.dataset.room = room.owner;
    log.addEventListener("scroll", () => log.isConnected && (boxScroll = { key: room.owner, top: log.scrollTop, end: log.scrollHeight - log.scrollTop - log.clientHeight < 40 }), { passive: true });
    if (chat[room.owner]?.length) markRead(room.owner); // it's on screen
    const hint = to.length === 1 ? `Message ${to[0]}…` : boxPicked.size ? `Message these ${to.length}…` : "Message everyone here…";
    box.append(strip, whom, log, chatForm({ ...room, hint }, boxDraft, "mbox"));
    return box;
  }
  // The shared threads you're in, listed under your direct messages: one opens in the box.
  function threadRows() {
    return [...threads].sort((a, b) => lastAtOf(b) - lastAtOf(a)).map((t) => {
      const others = threadOthers(t);
      const name = el("span", "msgs__name", others.join(", "));
      const row = listRow({
        pic: groupStack(others, "#"),
        name,
        sub: lastSaid(t, peopleWords(others.length, t.members.filter((m) => m.online && m.login !== me.login).length)),
        at: lastAtOf(t),
        count: unread(t.owner),
        onClick: () => {
          boxPicked.clear();
          for (const l of others) boxPicked.add(l);
          render();
          main.querySelector(".mbox")?.scrollIntoView({ block: "start" });
          main.querySelector('[data-key="mbox"]')?.focus();
        },
      });
      row.title = `Open the thread with ${others.join(", ")}`;
      return row;
    });
  }

  // Messages: what you and the others say to each other. The mod chat first, then your direct
  // messages, your other groups, and who's online now. (Your profile and Top 8 are on top of
  // Connections.)
  function messagesPanel() {
    const panel = el("div", "panel msgs");
    if (coOn()) panel.append(coBox()); // co-streaming: the two of them, first
    const modChat = modChatSection();
    if (modChat) panel.append(modChat);
    const directs = rooms.filter((r) => r.direct);
    const boxed = SOLO === "messages" && relayCan.has("threads"); // the dashboard's Messenger
    if (boxed) panel.append(activeBox(directs));

    // Under the mod chat, what matters most comes first and biggest, and each part after it
    // steps in and gets quieter: your direct messages (unread ones on top), then groups, then
    // who's online now.
    const tier = (n) => {
      const t = el("div", `msgs__tier msgs__tier--${n}`);
      panel.append(t);
      return t;
    };

    // ----- Direct messages
    const rank = (r) => (unread(r.owner) ? 0 : STATE_ORDER[stateOf(r.with)] + 1);
    const dms = [...directs].sort((a, b) => rank(a) - rank(b) || lastAtOf(b) - lastAtOf(a) || a.with.localeCompare(b.with));
    const first = tier(1);
    first.append(msgsHead(dms.length ? `Direct messages · ${dms.length}` : "Direct messages"));
    const dList = el("div", "msgs__list");
    for (const r of dms) {
      const name = el("span", "msgs__name msgs__name--user", r.with);
      paintName(name, colorOf(r.with));
      const pic = ringedPic(r.with);
      const badges = roleBadges(r.with); // on the picture, as in Online now
      if (badges) pic.append(badges);
      dList.append(listRow({ pic, name, sub: lastSaid(r, seenWords(r.with)), at: lastAtOf(r), count: unread(r.owner), onClick: () => openChat(r.owner), cls: relClass(r.with) }));
    }
    if (!dms.length) {
      const empty = el("div", "msgs__empty");
      const go = el("button", "msgs__new", "Open Connections");
      go.type = "button";
      go.addEventListener("click", () => show("people"));
      empty.append(el("p", null, "Once you and someone have added each other in Connections, your private chat with them is here."));
      if (!SOLO) empty.append(go); // the dashboard's Messenger is this page alone: Connections is its own button on the rail
      dList.append(empty);
    }
    if (boxed) dList.append(...threadRows());
    first.append(dList);

    // ----- Groups
    groupsSection(tier(2));

    // ----- Online now: a row of faces, green ringed (amber when idle); tap one to message them.
    const here = directs.filter((r) => stateOf(r.with) !== "off").sort((a, b) => (stateOf(a.with) === "idle") - (stateOf(b.with) === "idle") || a.with.localeCompare(b.with));
    if (here.length) {
      const strip = el("div", "msgs__online");
      for (const r of here) {
        const state = stateOf(r.with);
        const b = el("button", `msgs__face ${relClass(r.with)}`);
        b.type = "button";
        b.title = `Message ${r.with} (${state === "idle" ? "idle" : "online"})`;
        const pic = ringedPic(r.with);
        const badges = roleBadges(r.with);
        if (badges) pic.append(badges);
        const n = unread(r.owner);
        if (n) pic.append(el("span", "msgs__facecount", String(n)));
        const face = nameBit(r.with, "msgs__facename");
        paintName(face, colorOf(r.with));
        b.append(pic, face);
        b.addEventListener("click", () => openChat(r.owner));
        strip.append(b);
      }
      tier(3).append(msgsHead(`Online now · ${here.length}`), strip);
    }

    return panel;
  }

  // "Today", "Yesterday", or the date: the soft divider between days in a chat.
  function dayWords(t) {
    const d = new Date(t).setHours(0, 0, 0, 0), today = new Date().setHours(0, 0, 0, 0);
    return d === today ? "Today" : today - d === 86400000 ? "Yesterday" : new Date(t).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  }
  // What's been said in a chat, oldest first, and the box to say something in it.
  function chatLog(room) {
    const log = el("div", "chat__log");
    const msgs = room.said || chat[room.owner] || []; // said: the mod team's room, which isn't among the chats
    if (!msgs.length) log.append(el("p", "panel__sub chat__empty", room.quiet || (room.direct ? `No messages yet. Say hi to ${room.with}.` : "No messages yet. Say hi.")));
    let lastDay = "";
    // A run: the same person again within 5 minutes, the same day. Like a messaging app, their
    // name shows once at the top of a run and the time once at the bottom.
    const sameRun = (x, y) => !!(x && y && x.from === y.from && y.at - x.at < 5 * 60000 && new Date(x.at).toDateString() === new Date(y.at).toDateString());
    for (const [i, m] of msgs.entries()) {
      const day = new Date(m.at).toDateString();
      if (day !== lastDay && (lastDay || EMBED)) log.append(el("div", "chat__day", EMBED ? dayWords(m.at) : new Date(m.at).toLocaleDateString()));
      lastDay = day;
      const line = el("div", `chat__msg${m.from === me.login ? " chat__msg--mine" : " chat__msg--theirs"}${mentions(m.text) && m.from !== me.login ? " chat__msg--mention" : ""}${room.direct ? " chat__msg--direct" : ""}${sameRun(msgs[i - 1], m) ? " chat__msg--cont" : ""}${sameRun(m, msgs[i + 1]) ? " chat__msg--more" : ""}`);
      const name = withBadge(el("span", "chat__from", m.from), m.from);
      paintName(name, colorOf(m.from));
      line.append(name, el("span", "chat__time", new Date(m.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })), el("div", "chat__text", m.text));
      log.append(line);
    }
    return log;
  }
  // draft: what's typed so far. Each place to type keeps its own, so words meant for one
  // person are never left sitting in the box of a group.
  function chatForm(room, draft = chatDraft, key = "chat") {
    const form = el("form", "ask__form chat__form sendrow");
    const input = messageBox(room.hint || (room.direct ? `Message ${room.with}…` : room.tag === AUTO_GROUPS.mods ? `Message ${room.owner === me.login ? "your mods" : `${room.owner} and the mods`}…` : `Message ${room.tag || "the group"}…`), draft.text);
    input.classList.add("ask__input");
    input.dataset.key = key;
    input.maxLength = 500;
    input.addEventListener("input", () => (draft.text = input.value));
    const send = el("button", "ask__send sendbtn");
    send.type = "submit";
    send.title = "Send";
    send.textContent = "Send";
    form.append(input, send);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = oneLine(input.value);
      if (text && (room.send ? room.send(text) : relay({ t: "say", owner: room.owner, text }))) {
        draft.text = "";
        input.value = "";
      }
    });
    return form;
  }
  function chatPanel() {
    const panel = el("div", "panel chat");
    // Back to Messages when opened from there (or a group's page), else Connections.
    const fromMessages = chatFrom === "messages";
    const back = el("button", "chat__back", QUICK ? "‹ Back" : fromMessages ? msgsBack() : "‹ Connections");
    back.type = "button";
    back.addEventListener("click", () => show(QUICK || fromMessages ? msgsHome() : "people")); // the quick panel: always back to it
    panel.append(back);
    const owner = chatRoom();
    const room = rooms.find((r) => r.owner === owner);
    const mine = rooms.find((r) => r.owner === me.login);

    const listed = rooms.filter((r) => !r.direct || r.owner === owner || chat[r.owner]?.length);
    const canOpen = !mine && Object.keys(tags).length;
    // The side panel picks chats from Messages, so no row of room pills there.
    if (!EMBED && listed.length + (canOpen ? 1 : 0) > 1) {
      const pick = el("div", "chat__rooms");
      if (canOpen) {
        const b = el("button", `pill${owner === me.login ? " pill--on" : ""}`, "+ Group chat");
        b.type = "button";
        b.addEventListener("click", () => {
          chatDraft.owner = me.login;
          render();
        });
        pick.append(b);
      }
      for (const r of listed) {
        const n = unread(r.owner);
        const b = el("button", `pill${r.owner === owner ? " pill--on" : ""}`, r.direct ? r.with : r.tag || "Group chat");
        b.type = "button";
        if (n) b.append(el("span", "pill__count", String(n)));
        b.addEventListener("click", () => {
          chatDraft.owner = r.owner;
          render();
        });
        pick.append(b);
      }
      panel.append(pick);
    }

    if (!room) {
      panel.append(el("div", "panel__head", owner === me.login ? "Start a group chat" : "Chat"));
      const names = Object.keys(tags).sort();
      if (!names.length) {
        panel.append(el("p", "panel__sub", "To talk privately with someone, message them from Connections. To talk with a whole group at once, make a group in Connections (like Mods) and start its group chat."));
        return panel;
      }
      panel.append(el("p", "panel__sub", "Pick one of your groups. Everyone in it can talk to each other here, and you can read along (it stays quiet for you unless someone @mentions you)."));
      panel.append(roomPicker(null, "Start group chat"));
      return panel;
    }

    panel.classList.toggle("chat--dm", EMBED);
    if (room.direct && relClass(room.with)) panel.classList.add(relClass(room.with)); // their color: purple, green or orange
    if (EMBED) {
      // The side panel: who you're talking to, big, with their status, then a soft divider.
      const top = el("div", "dm__head");
      if (room.direct) {
        const c = conn(room.with) || {};
        const words = el("div", "dm__who");
        const name = withBadge(el("span", "dm__name dm__name--user", room.with), room.with);
        paintName(name, colorOf(room.with));
        words.append(name, el("span", `dm__state${c.online ? " dm__state--on" : ""}`, whenWords(c) || (c.online ? "online" : "offline")));
        top.append(personPic(room.with), words);
      } else {
        const stack = el("span", "msgs__stack");
        for (const m of room.members.filter((m) => m.login !== me.login).slice(0, 3)) stack.append(personPic(m.login));
        const words = el("div", "dm__who");
        const state = el("span", "dm__state");
        if (room.owner === me.login) state.append("Your group chat");
        else state.append(el("span", null, room.owner), "'s group chat");
        const others = room.members.filter((m) => m.login !== me.login);
        state.append(` · ${peopleWords(others.length, others.filter((m) => m.online).length)}`);
        words.append(el("span", "dm__name", room.owner === me.login ? room.tag || "Group chat" : groupTitle(room)), state);
        top.append(stack, words);
      }
      // A group chat: its top opens the group's page (who's in it; end, delete or remove it).
      if (!room.direct && (room.owner !== me.login || groupNames().includes(room.tag))) {
        const link = el("button", "dm__head dm__head--link");
        link.type = "button";
        link.title = `${room.tag}: who's in it, and more`;
        link.append(...top.childNodes, el("span", "msgs__chev", "›"));
        link.addEventListener("click", () => openGroupPage(room.owner, room.tag));
        panel.append(link);
      } else panel.append(top);
    }
    const head = el("div", "chat__head");
    if (EMBED) head.hidden = true;
    const titleText = room.direct ? `Private chat · only you and ${room.with}` : room.owner === me.login ? `${room.tag} · your group chat` : `${room.tag} · ${room.owner}'s group chat`;
    if (!room.direct && (room.owner !== me.login || groupNames().includes(room.tag))) {
      const title = el("button", "chat__title chat__title--link", `${titleText} ›`);
      title.type = "button";
      title.title = `${room.tag}: who's in it, and more`;
      title.addEventListener("click", () => openGroupPage(room.owner, room.tag));
      head.append(title);
    } else head.append(el("span", "chat__title", titleText));
    const who = el("span", "chat__who");
    for (const m of room.members.filter((m) => !room.direct || m.login !== me.login)) {
      const dot = withBadge(el("span", `chat__member${m.online ? " chat__member--on" : ""}`, m.login), m.login);
      paintName(dot, colorOf(m.login));
      who.append(dot);
    }
    head.append(who);
    panel.append(head);

    const log = chatLog(room);
    panel.append(log);
    markRead(owner);

    if (room.direct && !dmsOpen(room.with)) {
      const shut = el("div", "chat__shared");
      shut.append(el("p", "panel__sub", `${room.with} has their DMs closed.`));
      panel.append(shut);
      return panel;
    }
    const form = chatForm(room);
    const input = form.querySelector(".ask__input");
    panel.append(form);
    if (room.direct && !myDms) panel.append(el("p", "panel__sub", `Your DMs are closed, so ${room.with} can't answer you here.`));
    if (!room.direct) panel.append(el("p", "panel__sub", `What's said here also shows in ${room.owner === me.login ? "your" : `${room.owner}'s`} group feed.`));
    // Ready to type, without scrolling the page down to the box (the top says where you are).
    setTimeout(() => document.activeElement === document.body && input.focus({ preventScroll: true }));

    return panel;
  }

  // The owner's room settings: which tag it's open to, or close it.
  function roomPicker(current, label) {
    const row = el("form", "chat__settings");
    row.append(el("span", "chat__label", current ? "For" : "Group"));
    const pick = el("select", "panel__select");
    for (const t of Object.keys(tags).sort()) pick.append(new Option(`${t} (${tags[t].length})`, t, false, t === current));
    const go = el("button", "pill pill--on", label);
    go.type = "submit";
    row.append(pick, go);
    row.addEventListener("submit", (e) => {
      e.preventDefault();
      relay({ t: "room", tag: pick.value });
    });
    if (current) {
      const close = el("button", "pill", "End group chat");
      close.type = "button";
      close.addEventListener("click", () => relay({ t: "room", tag: null }));
      row.append(close);
    }
    return row;
  }

  // Connections: who you can ask and who can ask you, once both have added
  // each other; requests from people who've added you. One screen, top to bottom —
  //   anyone waiting on you (added you, or asking to join);
  //   your people: online first, then idle, then offline, then those who haven't added
  //     you back. Clicking a name opens your chat with them;
  //   adding people (by name, or an invite link), first instead while you have nobody.
  // Groups live in Messages (the side panel); the OBS dock has no Messages, so there
  // they're listed here, after your people, the same way.
  function peoplePanel() {
    const panel = el("div", "panel cx");

    // ----- The top: your profile and your Top 8 (side panel); the brand in the OBS docks
    if (EMBED) panel.append(mySpace());
    else {
      const head = el("div", "cx__head");
      const mark = el("img", "cx__mark");
      mark.src = "icons/ts-mark.svg";
      mark.alt = "";
      const titles = el("div", "cx__titles");
      titles.append(el("div", "cx__title", "Connections"), el("div", "cx__by", "StreamSpace · Streamer Buddy System"));
      head.append(mark, titles);
      panel.append(head);
    }

    // ----- Add someone, and requests
    const addCard = el("section", "cx__card cx__add");
    const form = el("form", "cx__addbar");
    const input = textBox("Add someone by Twitch name");
    input.className = "cx__addinput";
    const add = el("button", "cx__addgo", "Add");
    add.type = "submit";
    const note = el("p", "cx__note");
    form.append(input, add);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const login = input.value.trim().replace(/^@/, "").toLowerCase();
      if (!/^[a-z0-9_]{2,25}$/.test(login)) return void (note.textContent = "That isn't a Twitch username.");
      if (trusted().includes(login)) return void (note.textContent = `${login} is already on your list.`);
      add.disabled = true;
      note.textContent = "";
      const user = await lookUp(login).catch(() => null);
      add.disabled = false;
      if (!user) return void (note.textContent = `Couldn't find ${login} on Twitch.`);
      input.value = "";
      input.blur();
      relay({ t: "connect", login: user.login });
    });
    addCard.append(el("div", "cx__label cx__addlabel", "Add people"), form, note);
    // People who've added you and are waiting for you to add them back: first on the page.
    const reqCard = requests.length ? el("section", "cx__card cx__requests") : null;
    if (reqCard) {
      reqCard.append(el("div", "cx__label", `Wants to connect · ${requests.length}`));
      for (const login of requests) {
        const row = el("div", "cx__request");
        const back = el("button", "cx__btn cx__btn--blue", "Add back");
        back.type = "button";
        back.addEventListener("click", () => relay({ t: "connect", login }));
        row.append(personPic(login), el("span", "cx__reqname", login), el("span", "cx__reqsays", "added you"), back);
        reqCard.append(row);
      }
    }
    addCard.append(el("p", "cx__hint", "You can reach each other once you've both added each other."));
    // Or send a link: whoever opens it and signs in is added to you both ways at once.
    const invite = el("div", "cx__invite");
    invite.append(el("div", "cx__label", "Or send an invite link"), el("p", "cx__hint", "When they open it and sign in with Twitch, you're added to each other in one go. Each link works once, for a week."));
    if (inviteLink) {
      const row = el("div", "cx__inviterow");
      const field = el("input", "cx__invitelink");
      field.readOnly = true;
      field.value = inviteLink;
      field.setAttribute("aria-label", "Your invite link");
      field.addEventListener("focus", () => field.select());
      const copy = el("button", "cx__btn", "Copy");
      copy.type = "button";
      copy.addEventListener("click", () => {
        const fallback = () => {
          field.select();
          copy.textContent = "Press Ctrl+C";
        };
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(inviteLink).then(() => (copy.textContent = "Copied!"), fallback);
        else fallback();
      });
      row.append(field, copy);
      invite.append(row);
    }
    const make = el("button", "cx__btn cx__btn--blue cx__invitego", inviteWait ? "Making a link…" : inviteLink ? "Make another link" : "Make an invite link");
    make.type = "button";
    make.disabled = inviteWait;
    make.addEventListener("click", () => {
      if (relay({ t: "invite" })) {
        inviteWait = true;
        render();
      }
    });
    invite.append(make);
    addCard.append(invite);
    if (limit) {
      const used = connections.filter((c) => c.login !== owner).length;
      addCard.append(el("p", `cx__spots${used >= limit ? " cx__spots--full" : ""}`, limit === 8 ? `Top 8 · ${used} of 8 spots used` : `${used} of ${limit} spots used`));
    }
    // Anything waiting on you first. Then your people, online first, and your groups.
    // Adding people comes after them, once you have some (before that, it's first).
    if (reqCard) panel.append(reqCard);
    const asked = !!(allowed && asking.length);
    if (asked) panel.append(allowCard());
    if (!connections.length) panel.append(addCard);

    // ----- Your people: online, then idle, then offline, then those who haven't added you back
    const order = (c) => (!c.mutual ? 3 : c.idle ? 1 : c.online ? 0 : 2);
    const sorted = [...connections].sort((x, y) => order(x) - order(y) || x.login.localeCompare(y.login));
    const SECTIONS = [["Online", 0], ["Idle", 1], ["Offline", 2], ["Waiting for them to add you", 3]];
    for (const [label, k] of SECTIONS) {
      const people = sorted.filter((c) => order(c) === k);
      if (!people.length) continue;
      const sec = el("section", "cx__section");
      const h = el("div", "cx__sechead");
      h.append(el("span", `cx__label cx__label--${k === 0 ? "on" : k === 1 ? "idle" : "off"}`, `${label} · ${people.length}`));
      sec.append(h);
      const list = el("div", "cx__list");
      for (const c of people) personRow(list, c);
      sec.append(list);
      panel.append(sec);
    }
    if (!connections.length && !requests.length) panel.append(el("p", "cx__hint cx__empty", "Nobody yet. Add someone above."));


    // ----- Groups: in Messages in the side panel; here in the OBS dock, which has no Messages.
    if (!EMBED) {
      const groupsEl = el("section", "cx__section cx__groupsec");
      groupsSection(groupsEl, (text, extra) => {
        const h = el("div", "cx__sechead");
        h.append(el("span", "cx__label", text));
        if (extra) h.append(extra);
        return h;
      });
      panel.append(groupsEl);
    }
    if (connections.length) panel.append(addCard);
    if (allowed && !asked) panel.append(allowCard());
    if (me && owner && me.login === owner) panel.append(reportsCard());

    // ----- Settings (side panel): this panel's switches, then StreamSpace's on Twitch
    if (EMBED) panel.append(modSettings());

    // ----- Bottom: sound (OBS; the side panel has it under Settings), sign out, build
    const foot = el("div", "cx__foot");
    const sound = el("label", "panel__check");
    const box = el("input");
    box.type = "checkbox";
    box.checked = soundOn();
    box.addEventListener("change", () => {
      put("sound", box.checked);
      if (box.checked) chime();
    });
    sound.append(box, document.createTextNode(" Sound when something arrives"));
    const out = el("button", "panel__signout", `Sign out of ${me.login}`);
    out.type = "button";
    out.addEventListener("click", signOut);
    const fb = el("button", "panel__signout cx__feedback", "Send feedback");
    fb.type = "button";
    fb.addEventListener("click", openFeedback);
    const forget = el("button", "panel__signout cx__forget", "Delete my data");
    forget.type = "button";
    forget.addEventListener("click", openForget);
    // The side panel has this on your profile.
    const dms = el("label", "panel__check");
    const dmBox = el("input");
    dmBox.type = "checkbox";
    dmBox.checked = myDms;
    dmBox.addEventListener("change", () => setDms(dmBox.checked));
    dms.append(dmBox, document.createTextNode(" My connections can DM me"));
    foot.append(...(EMBED ? [] : relayCan.has("profiles") ? [sound, dms] : [sound]), fb, out, forget, el("p", "cx__build", `Build ${window.DOCK_VERSION || "?"}`));
    panel.append(foot);
    return panel;
  }

  // A picture (or first letter) for someone.
  function personPic(login) {
    const pic = el("span", "people__pic");
    if (pics[login]) {
      const img = el("img");
      img.src = pics[login];
      img.alt = "";
      pic.append(img);
    } else pic.append(el("span", "dot__letter", login[0].toUpperCase()));
    const rank = rankBadge(login, true);
    if (rank) pic.append(rank);
    return pic;
  }

  // One person in the list: picture, name and how they are (a button for your private
  // chat), their groups, + to pin them into one, and × to remove them.
  // ----- The allow list (the owner's Connections only) ----------------------------------
  // Who can use StreamSpace's buddy system at all. Adding someone connects them to you
  // straight away (you're their first connection); taking them off signs them out.
  let allowOpen = false;
  let allowOff = ""; // asked "are you sure?" about taking this one off
  // The tester agreement log, saved as a .csv file: one row per agreement, newest first.
  function saveAgreements(list) {
    const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [["Twitch name", "Agreed (your time)", "Agreed (UTC)", "Where", "Agreement version", "Build", "Country"]];
    for (const g of list) {
      const at = new Date(g.at);
      rows.push([g.name, at.toLocaleString(), at.toISOString(), g.where || "extension", g.version, g.build, g.country]);
    }
    const blob = new Blob([rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" });
    const a = el("a");
    a.href = URL.createObjectURL(blob);
    a.download = `StreamSpace tester agreements ${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  // The tester request log (from the website's "How do I get it?"), saved as a .csv file.
  function saveJoins(list) {
    const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [["Twitch name", "Which one", "Asked (your time)", "Asked (UTC)", "Country"]];
    for (const j of list) {
      const at = new Date(j.at);
      rows.push([j.name, j.role, at.toLocaleString(), at.toISOString(), j.country]);
    }
    const blob = new Blob([rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" });
    const a = el("a");
    a.href = URL.createObjectURL(blob);
    a.download = `StreamSpace tester requests ${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  // The owner's feedback and problem reports (only the owner's page gets them).
  function reportsCard() {
    const card = el("section", "cx__card cx__reports");
    const head = el("button", "cx__allowhead");
    head.type = "button";
    head.append(el("span", "cx__label", "Testers, feedback & problems"), el("span", "cx__allowtoggle", reportsOpen ? "Hide" : "Show"));
    if (reportsNew) head.querySelector(".cx__label").after(el("span", "cx__askcount", `${reportsNew} new`));
    head.addEventListener("click", () => {
      reportsOpen = !reportsOpen;
      if (reportsOpen) relay({ t: "reports" });
      render();
    });
    card.append(head);
    if (!reportsOpen) return card;
    if (!reportsData) return card.append(el("p", "cx__hint", "Loading…")), card;
    const { feedback = [], oops = [], agreements = [], joins = [] } = reportsData;
    // Who asked to test, and which one they are (stream only, mod only, viewer, stream and mod).
    const joinHead = el("div", "cx__label cx__agreedhead", `Tester requests · ${joins.length}`);
    if (joins.length) {
      const save = el("button", "cx__savelog", "Save a copy");
      save.type = "button";
      save.title = "Download every tester request here as a spreadsheet file";
      save.addEventListener("click", () => saveJoins(joins));
      joinHead.append(save);
    }
    card.append(joinHead);
    if (!joins.length) card.append(el("p", "cx__hint", "No one has asked yet."));
    for (const j of joins) {
      const row = el("div", "rep");
      const when = new Date(j.at).toLocaleString([], { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
      row.append(el("div", "rep__text", `${j.name} · ${j.role}`), el("div", "rep__who", `${when}${j.country ? ` · ${j.country}` : ""}`));
      card.append(row);
    }
    const agreedHead = el("div", "cx__label cx__agreedhead", `Tester agreements · ${agreements.length}`);
    if (agreements.length) {
      // The log as a spreadsheet file (opens in Numbers, Excel or Google Sheets), to keep a copy.
      const save = el("button", "cx__savelog", "Save a copy");
      save.type = "button";
      save.title = "Download every agreement here as a spreadsheet file";
      save.addEventListener("click", () => saveAgreements(agreements));
      agreedHead.append(save);
    }
    card.append(agreedHead);
    if (!agreements.length) card.append(el("p", "cx__hint", "No one has agreed yet."));
    for (const g of agreements) {
      const row = el("div", "rep");
      const when = new Date(g.at).toLocaleString([], { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
      row.append(el("div", "rep__text", g.name), el("div", "rep__who", `${when} · ${g.where || "extension"} · agreement ${g.version || "?"}${g.build ? ` · ${g.build}` : ""}${g.country ? ` · ${g.country}` : ""}`));
      card.append(row);
    }
    card.append(el("div", "cx__label", `Feedback · ${feedback.length}`));
    if (!feedback.length) card.append(el("p", "cx__hint", "None yet."));
    for (const f of feedback) {
      const row = el("div", "rep");
      row.append(el("div", "rep__who", `${f.from} · ${ago(f.at)}${f.mode ? ` · ${f.mode}` : ""}`), el("div", "rep__text", f.text));
      card.append(row);
    }
    card.append(el("div", "cx__label", `Problems · ${oops.length}`));
    if (!oops.length) card.append(el("p", "cx__hint", "Nothing has broken lately."));
    for (const o of oops) {
      const row = el("div", "rep rep--oops");
      row.append(el("div", "rep__text", o.msg), el("div", "rep__who", `${o.where || "?"} · ${o.count}× · last ${ago(o.last)} · build ${o.build || "?"} · ${o.logins.join(", ")}`));
      card.append(row);
    }
    return card;
  }

  function allowCard() {
    const card = el("section", "cx__card cx__allowlist");
    const head = el("button", "cx__sechead cx__allowhead");
    head.type = "button";
    head.setAttribute("aria-expanded", String(allowOpen));
    head.append(el("span", "cx__label", `Allow list · ${allowed.length}`), el("span", "cx__allowtoggle", allowOpen ? "Hide" : "Show"));
    if (asking.length) head.querySelector(".cx__label").after(el("span", "cx__askcount", `${asking.length} asking`));
    head.addEventListener("click", () => {
      allowOpen = !allowOpen;
      allowOff = "";
      render();
    });
    card.append(head);
    card.append(el("p", "cx__hint", "Only people on this list can sign in. Everyone you add is connected to you automatically."));
    // People who tried to sign in and were turned away: shown even with the list hidden.
    if (asking.length) {
      const asks = el("div", "cx__list cx__asks");
      asks.append(el("div", "cx__label cx__askslabel", `Asking to join · ${asking.length}`));
      for (const q of asking) {
        const row = el("div", "people__row cx__row cx__allowrow cx__askrow");
        const who = el("div", "people__who");
        const words = el("span", "people__words");
        const name = el("span", "people__name", q.login);
        paintName(name, colorOf(q.login));
        words.append(name, el("span", "people__state", `tried ${ago(q.at)}${q.tries > 1 ? ` · ${q.tries} times` : ""}${q.by ? ` · invited by ${q.by}` : ""}`));
        who.append(personPic(q.login), words);
        const yes = el("button", "cx__btn cx__btn--blue", "Allow");
        yes.type = "button";
        yes.title = `Let ${q.login} sign in, connected to you`;
        yes.addEventListener("click", () => {
          yes.disabled = true;
          relay({ t: "allow", login: q.login, on: true });
        });
        const no = el("button", "cx__btn", "Dismiss");
        no.type = "button";
        no.title = `Clear ${q.login}'s request (they can ask again by signing in)`;
        no.addEventListener("click", () => {
          no.disabled = true;
          relay({ t: "allow", login: q.login, dismiss: true });
        });
        row.append(who, el("span", "cx__askgap"), yes, no);
        asks.append(row);
      }
      card.append(asks);
    }
    if (!allowOpen) return card;

    const form = el("form", "cx__addbar");
    const input = textBox("Allow someone by Twitch name");
    input.className = "cx__addinput";
    input.dataset.key = "allow-add";
    const go = el("button", "cx__addgo", "Allow");
    go.type = "submit";
    const note = el("p", "cx__note");
    form.append(input, go);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const login = input.value.trim().replace(/^@/, "").toLowerCase();
      if (!/^[a-z0-9_]{2,25}$/.test(login)) return void (note.textContent = "That isn't a Twitch username.");
      if (login === me.login) return void (note.textContent = "That's you: you're always allowed.");
      if (allowed.some((a) => a.login === login)) return void (note.textContent = `${login} is already on the list.`);
      go.disabled = true;
      note.textContent = "";
      const user = await lookUp(login).catch(() => null);
      go.disabled = false;
      if (!user) return void (note.textContent = `Couldn't find ${login} on Twitch.`);
      input.value = "";
      relay({ t: "allow", login: user.login, on: true });
    });
    card.append(form, note);

    const list = el("div", "cx__list");
    const newest = [...allowed].sort((a, b) => (b.added || 0) - (a.added || 0));
    for (const a of newest) {
      const row = el("div", "people__row cx__row cx__allowrow");
      const who = el("div", "people__who");
      const words = el("span", "people__words");
      const name = el("span", "people__name", a.login);
      paintName(name, colorOf(a.login));
      words.append(name, el("span", "people__state", a.joined ? "signed up" : "hasn't signed in yet"));
      who.append(personPic(a.login), words);
      row.append(who);
      // Their spots: how many people they've added, of how many they can.
      const spots = el("div", "cx__spotset");
      const step = (by, label, title) => {
        const b = el("button", "cx__spotbtn", label);
        b.type = "button";
        b.title = title;
        b.disabled = a.limit + by < 8 || a.limit + by > 100;
        b.addEventListener("click", () => relay({ t: "allow", login: a.login, limit: a.limit + by }));
        return b;
      };
      spots.append(step(-4, "−", `${a.login} gets 4 fewer spots`), el("span", `cx__spotn${a.used >= a.limit ? " cx__spotn--full" : ""}`, `${a.used}/${a.limit}`), step(4, "+", `Give ${a.login} 4 more spots`));
      spots.title = `${a.login} has added ${a.used} of ${a.limit} people`;
      row.append(spots);
      if (allowOff === a.login) {
        const yes = el("button", "cx__btn cx__btn--bad", "Take off");
        yes.type = "button";
        yes.title = `${a.login} is signed out and can't sign in again`;
        yes.addEventListener("click", () => {
          allowOff = "";
          relay({ t: "allow", login: a.login, on: false });
        });
        const no = el("button", "cx__btn", "Keep");
        no.type = "button";
        no.addEventListener("click", () => {
          allowOff = "";
          render();
        });
        row.append(yes, no);
      } else {
        row.append(closeButton(() => {
          allowOff = a.login;
          render();
        }, `Take ${a.login} off the allow list`));
      }
      list.append(row);
    }
    if (!allowed.length) list.append(el("p", "cx__hint", "Nobody yet. Add someone above."));
    card.append(list);
    return card;
  }

  function personRow(list, { login, mutual, online, idle }) {
    const row = el("div", "people__row cx__row");
    const direct = directWith(login);
    const who = el(direct ? "button" : "div", `people__who${direct ? " people__who--chat" : ""}`);
    // In the side panel and the dashboard the name opens their profile, and the speech bubble
    // beside it your chat with them. The OBS docks have no profiles: the row is the chat.
    const open = dmsOpen(login);
    if (direct) {
      who.type = "button";
      who.title = EMBED ? `${login}'s profile` : `Message ${login}`;
      who.addEventListener("click", () => (EMBED ? show("profile", login) : show("chat", direct.owner)));
    }
    const pic = personPic(login);
    pic.classList.add(`cx__pic${!mutual ? "" : idle ? "--idle" : online ? "--on" : "--off"}`);
    const name = el("span", "people__name", login);
    paintName(name, colorOf(login));
    const words = el("span", "people__words");
    words.append(name, el("span", `people__state${online && !idle ? " people__state--on" : ""}`, !mutual ? "hasn't added you yet" : idle ? "idle" : online ? "online" : "offline"));
    who.append(pic, words);
    const n = direct ? unread(direct.owner) : 0;
    let bubble = null; // the side panel's: a button of its own
    if (EMBED && direct) {
      bubble = el("button", `people__dm${n ? " people__dm--new" : ""}`);
      bubble.type = "button";
      bubble.disabled = !open && !n; // something unread can still be read
      bubble.title = open ? `Message ${login}` : `${login} has their DMs closed`;
      bubble.ariaLabel = n ? `Message ${login}, ${n} unread` : bubble.title;
      bubble.addEventListener("click", () => openChat(direct.owner));
    }
    if (n) (bubble || who).append(el("span", "people__unread", String(n)));
    else if (direct) {
      // A speech bubble: your chat with them.
      const go = el("span", "people__go");
      go.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="currentColor" shape-rendering="crispEdges"><path d="M2 2h12v1h-12zM1 3h14v7h-14zM2 10h12v1h-12zM4 11h3v1h-3zM4 12h2v1h-2zM4 13h1v1h-1z"/></svg>';
      (bubble || who).append(go);
    }
    row.append(who);
    if (bubble) row.append(bubble);
    // The owner and the people on their allow list stay connected: only the list ends it.
    const fixed = login === owner || (me?.login === owner && allowed?.some((a) => a.login === login));
    if (login === owner) words.append(el("span", "people__first", "Your first connection"));
    if (!fixed) row.append(closeButton(() => relay({ t: "disconnect", login }), `Remove ${login}`));
    list.append(row);
  }

  function showSignedOut(message) {
    me = null;
    ready = false; // nothing keeps redrawing a signed-in panel that's gone
    socket?.close();
    socket = null;
    askBtn.hidden = modBtn.hidden = msgBtn.hidden = peopleBtn.hidden = dndBtn.hidden = quickAsk.hidden = askFull.hidden = chatBtn.hidden = statsBtn.hidden = true;
    dotsEl.replaceChildren();
    const again = el("button", "pill pill--warn pill--bad", message ? "Signed out · Sign in with Twitch" : "Sign in with Twitch");
    again.type = "button";
    again.addEventListener("click", signIn);
    peekEl.replaceChildren(again);
    setStatus("");
    const box = el("div", "signin");
    const mark = el("img", "signin__mark");
    mark.src = "icons/ts-mark.svg";
    mark.alt = "";
    box.append(mark, el("div", "signin__head", "Streamer Buddy System"), el("p", "signin__sub", "Quick questions between you and the people you've connected with."), el("p", "signin__by", "Part of StreamSpace"));
    if (message) box.append(el("p", "signin__error", message));
    if (pendingInvite()) box.append(el("p", "signin__sub signin__invite", "You've been sent an invite link. Sign in with Twitch and you'll be connected to whoever sent it."));
    const b = el("button", "signin__btn", "Sign in with Twitch");
    b.type = "button";
    b.addEventListener("click", signIn);
    box.append(b);
    main.replaceChildren(box);
  }

  function showMessage(head, sub) {
    const box = el("div", "signin");
    box.append(el("div", "signin__head", head), el("p", "signin__sub", sub));
    main.replaceChildren(box);
  }

  // ===== The phone deck ====================================================================
  // Big tiles, each one tap: a question, quick info or a !vanish note to whoever's
  // picked at the top. "Edit" adds and removes tiles (saved on this phone).

  const DECK_TILES = [
    { kind: "ask", text: "Can you post the Discord link?" },
    { kind: "ask", text: "Anyone free to help?" },
    { kind: "info", text: "Your mic is muted" },
    { kind: "info", text: "Game audio is loud" },
    { kind: "info", text: "Stream is lagging" },
    { kind: "info", text: "Check chat" },
    { kind: "love", text: "You've got this" },
    { kind: "love", text: "Looking good today" },
  ];
  const DECK_KINDS = { ask: "Question", info: "Mod message", love: "!vanish note" };
  const deckTiles = () => get("deckTiles", DECK_TILES);
  const deckState = { editing: false, sent: -1, kind: "info", text: "", to: "" }; // to: picked here, this visit

  function sendTile(tile, i, to) {
    const sentOk = tile.kind === "ask"
      ? relay({ t: "ask", to, text: tile.text, options: STANDARD })
      : relay({ t: "flash", kind: tile.kind, to, text: tile.text });
    if (!sentOk) return;
    rememberTo(to);
    deckState.to = to;
    navigator.vibrate?.(30);
    deckState.sent = i;
    render();
    setTimeout(() => {
      if (deckState.sent === i) deckState.sent = -1;
      render();
    }, 1500);
  }

  function deckPanel() {
    const panel = el("div", "deckp");
    const choices = targets();
    if (!choices.length) {
      panel.append(el("p", "panel__sub", "Nobody to send to yet. Add people with the two-people icon; you can reach each other once you've both added each other."));
      return panel;
    }

    // Who gets it.
    const to = choices.includes(deckState.to) ? deckState.to : defaultTo();
    const who = el("label", "deckp__who");
    who.append(el("span", null, "To"));
    const pick = el("select");
    for (const t of choices) pick.append(new Option(targetLabel(t), t, false, t === to));
    pick.addEventListener("change", () => (deckState.to = pick.value));
    const edit = el("button", `pill${deckState.editing ? " pill--on" : ""}`, deckState.editing ? "Done" : "Edit");
    edit.type = "button";
    edit.addEventListener("click", () => {
      deckState.editing = !deckState.editing;
      render();
    });
    who.append(pick, edit);
    panel.append(who);

    // Anything waiting on you comes first.
    const answers = Object.keys(sent).filter((id) => sent[id].answer && !sent[id].answer.seen);
    const open = Object.keys(inbox).filter((id) => !inbox[id].done);
    for (const id of open) panel.append(questionCard(id));
    if (answers.length) panel.append(answerList(answers));
    for (const login of requests) panel.append(requestRow(login));

    // The tiles.
    const grid = el("div", "deckp__grid");
    deckTiles().forEach((tile, i) => {
      const b = el("button", `tile tile--${tile.kind}${deckState.sent === i ? " tile--sent" : ""}`);
      b.type = "button";
      const icon = el("span", "tile__icon");
      icon.innerHTML = svg(tile.kind === "ask" ? GLYPH.m : FLASH_ICONS[tile.kind], 20);
      b.append(icon, el("span", "tile__text", deckState.sent === i ? "Sent ✓" : tile.text));
      b.addEventListener("click", () => {
        if (deckState.editing) return;
        sendTile(tile, i, pick.value);
      });
      if (deckState.editing) {
        const x = el("span", "tile__x", "×");
        x.addEventListener("click", () => {
          put("deckTiles", deckTiles().filter((_, k) => k !== i));
          render();
        });
        b.append(x);
      }
      grid.append(b);
    });
    panel.append(grid);

    // Adding a tile.
    if (deckState.editing) {
      const add = el("form", "deckp__add");
      const kind = el("select");
      for (const [k, label] of Object.entries(DECK_KINDS)) kind.append(new Option(label, k, false, k === deckState.kind));
      kind.addEventListener("change", () => (deckState.kind = kind.value));
      const text = textBox("What the tile sends", deckState.text);
      text.dataset.key = "deck-add";
      text.maxLength = 80;
      text.addEventListener("input", () => (deckState.text = text.value));
      const go = el("button", "pill pill--on", "Add");
      go.type = "submit";
      add.append(kind, text, go);
      add.addEventListener("submit", (e) => {
        e.preventDefault();
        const words = clean(text.value);
        if (!words) return;
        put("deckTiles", [...deckTiles(), { kind: kind.value, text: words }]);
        deckState.text = "";
        render();
      });
      panel.append(add);
      panel.append(el("p", "panel__sub", "Tiles are saved on this phone. Questions offer the six standard answers."));
    }
    if (askDraft.note) panel.append(el("p", "ask__note", askDraft.note));

    // Type something once, without a tile.
    panel.append(composer(null));
    return panel;
  }

  // ===== Stats: what's public ==============================================================
  // Anyone signed in can read these for any channel.

  async function fetchPublic(id) {
    const out = { at: Date.now() };
    const json = async (path) => (await helix(path)).json();
    const [streams, followers, chatSet, schedule, clips] = await Promise.allSettled([
      json(`/streams?user_id=${id}`),
      json(`/channels/followers?broadcaster_id=${id}&first=1`),
      json(`/chat/settings?broadcaster_id=${id}`),
      json(`/schedule?broadcaster_id=${id}&first=1`),
      json(`/clips?broadcaster_id=${id}&first=20&started_at=${new Date(Date.now() - 30 * 86400000).toISOString()}`),
    ]);
    const st = streams.value?.data?.[0];
    Object.assign(out, { live: !!st, viewers: st?.viewer_count || 0, startedAt: st?.started_at || "", game: st?.game_name || "", title: st?.title || "" });
    if (followers.value?.total != null) out.followers = followers.value.total;
    const c = chatSet.value?.data?.[0];
    if (c) {
      const modes = [];
      if (c.slow_mode) modes.push(`Slow (${c.slow_mode_wait_time}s)`);
      if (c.follower_mode) modes.push("Followers only");
      if (c.subscriber_mode) modes.push("Subs only");
      if (c.emote_mode) modes.push("Emotes only");
      out.chatMode = modes.join(", ") || "Normal";
    }
    const seg = schedule.value?.data?.segments?.[0];
    if (seg) out.nextStream = `${seg.start_time}|${seg.title || ""}`;
    const clip = (clips.value?.data || []).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    if (clip) out.clip = { title: clip.title, url: clip.url, at: clip.created_at };
    return out;
  }

  // ===== Stats: the streamer's own panel collects =========================================
  // Only the OBS dock itself (not pop-outs or the side panel, so nothing's
  // counted twice), once sharing is on and Twitch has granted the permission.

  let collecting = false;
  function collect() {
    if (collecting || !statsOn || POPOUT || EMBED || DEV || DEMO || !me?.id) return;
    if (!STATS_SCOPES.every((sc) => me.scopes?.includes(sc))) return;
    collecting = true;
    takeSample();
    setInterval(takeSample, SAMPLE_MS);
    listenForEvents();
  }

  async function takeSample() {
    if (!me) return;
    try {
      const s = await fetchPublic(me.id);
      const subs = await (await helix(`/subscriptions?broadcaster_id=${me.id}&first=1`)).json();
      if (subs.total != null) s.subsTotal = subs.total;
      const ads = await (await helix(`/channels/ads?broadcaster_id=${me.id}`)).json();
      s.adNext = ads.data?.[0]?.next_ad_at || "";
      const d = new Date();
      s.day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      relay({ t: "sample", s });
    } catch {}
  }

  // Twitch's live events for their channel; the relay does the adding up.
  let eventSocket = null;
  function listenForEvents(url = "wss://eventsub.wss.twitch.tv/ws", isReconnect = false) {
    const ws = new WebSocket(url);
    if (!eventSocket) eventSocket = ws;
    let quiet = 0;
    const feed = (sec = 10) => {
      clearTimeout(quiet);
      quiet = setTimeout(() => ws.close(), (sec + 10) * 1000); // Twitch went quiet
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      const type = m.metadata?.message_type;
      feed();
      if (type === "session_welcome") {
        feed(m.payload.session.keepalive_timeout_seconds || 10);
        const old = eventSocket;
        eventSocket = ws;
        if (isReconnect && old !== ws) old?.close(); // subscriptions carry over
        else subscribeEvents(m.payload.session.id);
      } else if (type === "session_reconnect") {
        listenForEvents(m.payload.session.reconnect_url, true);
      } else if (type === "notification") {
        gotEvent(m.metadata.subscription_type, m.payload.event);
      }
    };
    ws.onclose = () => {
      clearTimeout(quiet);
      if (ws !== eventSocket) return; // an old one being swapped out
      eventSocket = null;
      if (me) setTimeout(() => listenForEvents(), 5000);
    };
  }

  async function subscribeEvents(session) {
    const id = me.id;
    const wanted = [
      ["channel.subscribe", "1", { broadcaster_user_id: id }],
      ["channel.subscription.message", "1", { broadcaster_user_id: id }],
      ["channel.subscription.gift", "1", { broadcaster_user_id: id }],
      ["channel.cheer", "1", { broadcaster_user_id: id }],
      ["channel.follow", "2", { broadcaster_user_id: id, moderator_user_id: id }],
      ["channel.raid", "1", { from_broadcaster_user_id: id }],
      ["channel.raid", "1", { to_broadcaster_user_id: id }],
      ["channel.hype_train.begin", "2", { broadcaster_user_id: id }],
      ["channel.hype_train.progress", "2", { broadcaster_user_id: id }],
      ["channel.hype_train.end", "2", { broadcaster_user_id: id }],
    ];
    for (const [type, version, condition] of wanted) {
      fetch(`${HELIX}/eventsub/subscriptions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${get("token")}`, "Client-Id": TWITCH_CLIENT_ID, "Content-Type": "application/json" },
        body: JSON.stringify({ type, version, condition, transport: { method: "websocket", session_id: session } }),
      }).catch(() => {});
    }
  }

  function gotEvent(type, ev) {
    const send = (m) => relay({ t: "statEvent", ...m });
    if (type === "channel.subscribe") {
      if (!ev.is_gift) send({ kind: "sub", n: 1 }); // a gifted sub is counted by its gift
    } else if (type === "channel.subscription.message") send({ kind: "sub", n: 1 });
    else if (type === "channel.subscription.gift") send({ kind: "gift", n: ev.total, who: ev.is_anonymous ? "Anonymous" : ev.user_name });
    else if (type === "channel.cheer") send({ kind: "bits", n: ev.bits });
    else if (type === "channel.follow") send({ kind: "follow", n: 1 });
    else if (type === "channel.raid") {
      if (ev.from_broadcaster_user_id === me.id) send({ kind: "raidOut", who: ev.to_broadcaster_user_name, viewers: ev.viewers });
      else send({ kind: "raidIn", who: ev.from_broadcaster_user_name, viewers: ev.viewers });
    } else if (type === "channel.hype_train.end") send({ kind: "hype", hype: null });
    else if (type.startsWith("channel.hype_train")) send({ kind: "hype", hype: { level: ev.level, progress: ev.progress, goal: ev.goal, ends: ev.expires_at } });
  }

  // ===== Stats: the tab ====================================================================

  // Whose stats: the one picked, else someone sharing, else the first connection, else you.
  function statsWho() {
    const people = statsPeople();
    if (people.includes(statsDraft.who)) return statsDraft.who;
    return people.find((l) => l !== me.login && stats[l]) || people.find((l) => l !== me.login) || people[0];
  }
  const statsPeople = () => [...connections.filter((c) => c.mutual).map((c) => c.login), me.login];

  // Twitch's public numbers for whoever's showing, at most once a minute.
  const fetchingPublic = {};
  async function refreshPublic(login) {
    if (DEMO || DEV || fetchingPublic[login] || Date.now() - (publicStats[login]?.at || 0) < SAMPLE_MS) return;
    const id = login === me.login ? me.id : ids[login];
    if (!id) return;
    fetchingPublic[login] = true;
    try {
      publicStats[login] = await fetchPublic(id);
      if (view === "stats") render();
    } catch {}
    fetchingPublic[login] = false;
  }
  setInterval(() => {
    if (view === "stats" && me) render(); // keeps the clocks moving
  }, 30000);

  const num = (n) => (n == null ? "–" : Number(n).toLocaleString());
  function untilWhen(iso) {
    const ms = Date.parse(iso) - Date.now();
    if (!iso || Number.isNaN(ms)) return "";
    if (ms <= 0) return "now";
    const m = Math.round(ms / 60000);
    if (m < 60) return `in ${m} min`;
    const h = Math.round(m / 60);
    return h < 48 ? `in ${h} h` : `in ${Math.round(h / 24)} days`;
  }
  function uptime(iso) {
    const m = Math.floor((Date.now() - Date.parse(iso)) / 60000);
    return Number.isNaN(m) ? "" : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
  }

  function statsPanel() {
    const panel = el("div", "panel stats");
    const who = statsWho();
    statsDraft.who = who;
    refreshPublic(who);
    const shared = stats[who];
    const pub = publicStats[who] || {};
    // Newest of what Twitch says now and what their panel last sent.
    const now = { ...(shared?.now || {}), ...(pub.at && pub.at > (shared?.now?.at || 0) ? pub : {}) };

    // Everyone you can see, to switch between.
    const people = el("div", "stats__people");
    for (const login of statsPeople()) {
      const chip = personChip(login, `ask__person${login === who ? " ask__person--on" : ""}`);
      if (login === me.login) chip.querySelector(".ask__name").textContent = "You";
      chip.addEventListener("click", () => {
        statsDraft.who = login;
        render();
      });
      people.append(chip);
    }
    panel.append(people);

    // Now.
    const head = el("div", "stats__now");
    head.append(el("span", `stats__live${now.live ? " stats__live--on" : ""}`, now.live ? "LIVE" : "Offline"));
    if (now.live) head.append(el("span", "stats__big", `${num(now.viewers)} watching`), el("span", "stats__muted", uptime(now.startedAt)));
    panel.append(head);
    if (now.live && (now.game || now.title)) panel.append(el("div", "stats__title", [now.game, now.title].filter(Boolean).join(" · ")));

    const grid = (title, rows) => {
      const shown = rows.filter(([, v]) => v !== "" && v != null);
      if (!shown.length) return;
      panel.append(el("div", "ask__label", title));
      const box = el("div", "stats__grid");
      for (const [label, value, link] of shown) {
        const cell = el("div", "stats__cell");
        const v = link ? el("a", "stats__value", value) : el("div", "stats__value", value);
        if (link) {
          v.href = link;
          v.target = "_blank";
          v.rel = "noopener";
        }
        cell.append(v, el("div", "stats__label", label));
        box.append(cell);
      }
      panel.append(box);
    };

    const st = shared?.stream;
    if (st) {
      grid("This stream", [
        ["Subs", num(st.subs)],
        ["Gift subs", num(st.gifts)],
        ["Top gifter", st.topGifter ? `${st.topGifter.who} (${st.topGifter.n})` : "–"],
        ["Bits", num(st.bits)],
        ["New followers", num(st.follows)],
        ["Average viewers", num(st.avg)],
        ["Highest viewers", num(st.peak)],
      ]);
    }
    if (shared) {
      grid("Records", [
        ["Highest this week", num(shared.week?.peak)],
        ["Average this week", num(shared.week?.avg)],
        ["Highest this month", num(shared.month?.peak)],
        ["Average this month", num(shared.month?.avg)],
        ["Subs this month", num(shared.month?.subs)],
        ["Active subs", now.subsTotal == null ? "" : num(now.subsTotal)],
      ]);
      grid("Raids", [
        ["Last raided", shared.lastRaidOut ? `${shared.lastRaidOut.who} (${num(shared.lastRaidOut.viewers)})` : "–"],
        ["Last raided by", shared.lastRaidIn ? `${shared.lastRaidIn.who} (${num(shared.lastRaidIn.viewers)})` : "–"],
      ]);
    }
    const [nextAt, nextTitle] = (now.nextStream || "").split("|");
    grid("Channel", [
      ["Followers", now.followers == null ? "" : num(now.followers)],
      ["Chat mode", now.chatMode || ""],
      ["Next ad", now.live && now.adNext ? untilWhen(now.adNext) : ""],
      ["Hype train", shared?.hype ? `Level ${shared.hype.level} (${num(shared.hype.progress)} / ${num(shared.hype.goal)})` : ""],
      ["Next stream", nextAt ? `${untilWhen(nextAt)}${nextTitle ? `: ${nextTitle}` : ""}` : ""],
      ["Latest clip", now.clip?.url ? now.clip.title || "Watch" : "", now.clip?.url],
    ]);

    if (who !== me.login && !shared) {
      panel.append(el("p", "panel__sub", `${who} hasn't switched on sharing, so this is what's public. Subs, raids, bits and viewer records need them to share from their OBS panel.`));
    } else if (shared?.now?.at) {
      panel.append(el("p", "panel__sub", `Their panel last reported ${ago(shared.now.at)}. Records start from when sharing was switched on.`));
    }
    if (who === me.login) panel.append(shareControl());
    return panel;
  }

  // Your own stats: the switch to record and share them.
  function shareControl() {
    const box = el("div", "stats__share");
    const granted = STATS_SCOPES.every((sc) => me.scopes?.includes(sc));
    if (EMBED) {
      box.append(el("p", "panel__sub", "Streamers switch on sharing from their OBS panel, which does the recording while they're live."));
      return box;
    }
    box.append(el("div", "panel__head", "Share my stream stats"));
    box.append(el("p", "panel__sub", "While this panel is open, it records your viewers, subs, gifts, bits, follows and raids, and shows them to the people you're connected with."));
    if (!granted && !DEMO && !DEV) {
      const b = el("button", "pill pill--on", "Turn on (sign in once more)");
      b.type = "button";
      b.addEventListener("click", () => {
        put("statsWanted", true);
        put("statsAfterSignin", true);
        signIn();
      });
      box.append(b);
      return box;
    }
    const b = el("button", `pill${statsOn ? "" : " pill--on"}`, statsOn ? "Stop sharing" : "Share with my connections");
    b.type = "button";
    b.addEventListener("click", () => {
      relay({ t: "statsShare", on: !statsOn });
      if (DEMO) {
        statsOn = !statsOn;
        render();
      }
    });
    box.append(b);
    return box;
  }

  // ===== Twitch chat (?livechat) ===========================================================
  // Twitch's own chat, embedded as it is, below the top section. A page can't
  // reach inside it, so nothing here changes it; flagged lines pin above it.
  //
  // Who's in chat, for the pictures in the bar, comes from Twitch's public chat
  // connection, as an anonymous viewer: who says something, and who's there. Twitch
  // reports arrivals within about a minute in small chats; a very big chat (xQc's,
  // when tried) reported none, so only people chatting light up there. It doesn't
  // always say when someone leaves, so a fresh connection takes attendance every few
  // minutes: Twitch reports everyone there to a newcomer.
  const LIVE_RECHECK_MS = DEV && params.has("recheck") ? Number(params.get("recheck")) : 3 * 60 * 1000; // ?recheck=<ms> for testing
  const LIVE_ATTENDANCE_MS = (DEV && params.has("mock") ? 3 : 90) * 1000; // the pretend Twitch answers at once
  // Twitch's public chat, or the pretend one (dev/mock-twitch.js) on this Mac.
  // (The pretend one is told which channel, when it isn't this chat's own: a raiding channel's.)
  const IRC_URL = (other) => (TESTING && params.has("mock") ? `ws://${location.host}/mock/irc${other ? `?channel=${encodeURIComponent(other)}` : ""}` : "wss://irc-ws.chat.twitch.tv:443");
  let liveChannel = "";
  const liveChatters = new Set(); // logins Twitch says are in the chat
  const inChat = new Set(); // everyone, connection or not (memory only): which mods were here, for the report
  let liveSaid = {}; // connection's login -> when they last chatted here (saved, for restarts)
  let liveListed = false; // attendance named people here, so it can be trusted over who chatted
  const liveLeft = new Set(); // Twitch said they left, and they haven't been back
  let liveBeen = { stream: "", logins: [] }; // who's been in the chat this stream (saved, for restarts)

  // Their light, while they're in the chat: a ring for how recently they chatted, green
  // within 5 minutes, then orange (10), yellow (20) and white (30); after that, or if they
  // haven't chatted, no ring, just their picture lit up. Not in the chat: gray, no ring.
  // Until attendance has named people (it never does in very big chats), chatting in
  // the last 30 minutes counts as being there. ?lightms=<ms> on this Mac counts a
  // "minute" as that long, for testing.
  const LIGHT_MINUTE = (TESTING && Number(params.get("lightms"))) || 60 * 1000;
  function liveLight(login) {
    const min = liveSaid[login] ? (Date.now() - liveSaid[login]) / LIGHT_MINUTE : Infinity;
    const here = liveChatters.has(login) || (!liveListed && !liveLeft.has(login) && min <= 30);
    const chatted = min === Infinity ? "" : `chatted ${Math.max(1, Math.round(min))} min ago`;
    if (!here) return { ring: "", away: true, says: `not in chat${chatted && `, ${chatted}`}` };
    const ring = min <= 5 ? "light5" : min <= 10 ? "light10" : min <= 20 ? "light20" : min <= 30 ? "light30" : "";
    return { ring, away: false, says: chatted ? `in chat, ${chatted}` : "in chat, lurking" };
  }

  // When they were last in the chat (saved with the stream's list, for restarts). After
  // LIVE_GONE_MINUTES away, their picture leaves the bar.
  const LIVE_GONE_MINUTES = 30;
  function liveSeenNow(login) {
    liveBeen.seen ||= {};
    const before = liveBeen.seen[login] || 0;
    liveBeen.seen[login] = Date.now();
    if (Date.now() - before > 60 * 1000) put(`chatBeen-${liveChannel}`, liveBeen); // not on every redraw
  }
  const liveSeenAt = (login) => Math.max(liveBeen.seen?.[login] || 0, liveSaid[login] || 0);

  // Are they, or have they been, in the chat this stream?
  function liveWasHere(login) {
    if (liveChatters.has(login) && !liveBeen.logins.includes(login)) {
      liveBeen.logins.push(login);
      put(`chatBeen-${liveChannel}`, liveBeen);
    }
    return liveBeen.logins.includes(login);
  }

  // A new stream starts the list again, with whoever's in the chat right now.
  // Between streams it's left alone. (?stream=<anything> pretends, on this Mac.)
  async function liveCheckStream() {
    let started = DEV ? params.get("stream") : "";
    if (!DEV && !DEMO) {
      try {
        started = (await (await helix(`/streams?user_login=${liveChannel}`)).json()).data?.[0]?.started_at;
      } catch {
        return;
      }
    }
    if (!started || started === liveBeen.stream) return;
    liveBeen = { stream: started, logins: [] };
    put(`chatBeen-${liveChannel}`, liveBeen);
    liveSaid = {};
    put(`chatSaid-${liveChannel}`, liveSaid);
    liveLeft.clear();
    drawDots();
  }

  function liveJoin(ws) {
    // Tags too: they say which messages are someone's first in the channel (custom chat
    // marks those, like Twitch does for mods).
    ws.send("CAP REQ :twitch.tv/membership twitch.tv/tags");
    ws.send("PASS SCHMOOPIIE");
    ws.send(`NICK justinfan${Math.floor(Math.random() * 90000) + 10000}`);
    ws.send(`JOIN #${liveChannel}`);
  }

  function liveRecheck() {
    const ws = new WebSocket(IRC_URL());
    const there = new Set();
    ws.onopen = () => liveJoin(ws);
    ws.onmessage = (e) => {
      for (const line of e.data.split("\r\n")) {
        if (line.startsWith("PING")) ws.send("PONG :tmi.twitch.tv");
        const login = line.match(/^(?:@\S+ )?:(\w+)!\S+ JOIN /)?.[1];
        if (login) there.add(login);
      }
    };
    setTimeout(() => {
      ws.close();
      // Twitch always reports us joining, so empty means this connection failed.
      if (there.size) {
        liveListed = there.size > 1;
        liveChatters.clear();
        there.forEach((login) => liveChatters.add(login));
        // Chatted in the last moments: here, whatever the list has caught up with.
        for (const [login, at] of Object.entries(liveSaid)) if (Date.now() - at < LIVE_ATTENDANCE_MS) liveChatters.add(login);
        drawDots();
      }
      setTimeout(liveRecheck, LIVE_RECHECK_MS);
    }, LIVE_ATTENDANCE_MS);
  }

  function liveListen() {
    const ws = new WebSocket(IRC_URL());
    ws.onopen = () => {
      liveChatters.clear();
      inChat.clear();
      liveJoin(ws);
    };
    ws.onmessage = (e) => {
      let changed = false;
      for (const line of e.data.split("\r\n")) {
        if (line.startsWith("PING")) ws.send("PONG :tmi.twitch.tv");
        else if (line.includes(" RECONNECT")) ws.close();
        const names = line.match(/ 353 \S+ = #\S+ :(.*)$/)?.[1];
        if (names) {
          for (const login of names.split(" ")) {
            liveChatters.add(login);
            inChat.add(login);
            try {
              ownChat?.here(login); // custom chat tells raiders from people already here
            } catch {}
          }
          changed = true;
        }
        const [, tags, login, what] = line.match(/^(?:@(\S+) )?:(\w+)!\S+ (JOIN|PART|PRIVMSG) /) || [];
        if (what === "PART") inChat.delete(login);
        else if (login) {
          inChat.add(login);
          reportHere(login);
        }
        if (what === "JOIN") {
          try {
            ownChat?.here(login);
          } catch {}
        }
        if (what === "PRIVMSG") {
          if (tallyEl) chatHeard.set(login, Date.now()); // for "active chatters" above chat (memory only; only where the numbers strip is)
          try {
            ownChat?.ircSaw(login); // lets custom chat check it isn't missing messages
            if (tags && /(^|;)first-msg=1(;|$)/.test(tags)) ownChat?.firstChat(tags.match(/(?:^|;)id=([^;]+)/)?.[1]);
          } catch {}
        }
        if (!login || !trusted().includes(login)) continue;
        changed = true;
        if (what === "JOIN") {
          liveChatters.add(login);
          liveLeft.delete(login);
        } else if (what === "PART") {
          liveChatters.delete(login);
          liveLeft.add(login);
        } else {
          liveChatters.add(login);
          liveLeft.delete(login);
          liveSaid[login] = Date.now();
          put(`chatSaid-${liveChannel}`, liveSaid);
        }
      }
      if (changed) drawDots();
    };
    ws.onclose = () => setTimeout(liveListen, 5000);
  }

  // ----- Which chat shows -----------------------------------------------------------------
  // Twitch's own chat unless custom chat (ownchat.js) is switched on and working. Add
  // &ownchat to the address to switch it on, &ownchat=off to switch it off. Whatever goes
  // wrong with custom chat ends in chatFallback, which needs nothing but this page: it
  // shuts custom chat down and puts Twitch's chat in its place. This file also watches
  // custom chat from outside, in case its own checks are what's broken.
  const OWNCHAT_START_MS = 15 * 1000; // must be connected by then
  const OWNCHAT_SILENCE_MS = 30 * 1000; // ownchat.js gives up at 20, so this is the backstop
  const OWNCHAT_RETRY_AFTER_MS = 30 * 60 * 1000; // if it failed this recently, don't start on it
  const MOCK = TESTING && params.has("mock"); // dev/mock-twitch.js
  let ownChat = null;
  let ownChatWatch = 0;
  let ownChatStartTimer = 0;
  let chatTurn = 0; // anything still waiting from an earlier attempt is ignored

  const chatToken = () => get("chatToken", "");
  // lookup: the relay's clip and link lookups, for link previews in custom chat (ownchat.js).
  const LOOKUP_URL = location.hostname === "localhost" ? "http://localhost:8788/api" : "https://streamer-buddy-relay.handsome-tom.workers.dev/api";
  const chatUrls = () => (MOCK
    ? { helix: `${location.origin}/mock/helix`, eventsub: `ws://${location.host}/mock/ws`, validate: `${location.origin}/mock/validate`, history: `${location.origin}/mock/history`, lookup: `${location.origin}/mock/lookup`, otherEmotes: false, irc: IRC_URL }
    : { helix: HELIX, eventsub: "wss://eventsub.wss.twitch.tv/ws", validate: "https://id.twitch.tv/oauth2/validate", history: "https://recent-messages.robotty.de/api/v2/recent-messages", lookup: LOOKUP_URL, otherEmotes: true, irc: IRC_URL });

  // The two chats are two layers in the chat area, each made once and then kept: custom
  // chat, and Twitch's own (its embedded chat). Switching between them only changes which
  // one shows, so neither loses what it had. Twitch's is loaded in the background as soon
  // as the dock opens (unless it's the pretend Twitch), so it already has everything since
  // then the first time it's needed, even if custom chat fails.
  let ownLayer = null;
  let twitchLayer = null;
  let twitchStrip = null;
  function chatLayers() {
    if (ownLayer) return;
    const box = document.getElementById("live");
    ownLayer = el("div", "live__layer live__layer--own");
    twitchLayer = el("div", "live__layer live__layer--twitch live__layer--off");
    twitchStrip = el("div", "live__stripSlot");
    twitchLayer.append(twitchStrip);
    box.replaceChildren(ownLayer, twitchLayer);
  }
  function twitchFrame() {
    chatLayers();
    if (twitchLayer.querySelector(".live__frame")) return;
    const frame = el("iframe", "live__frame");
    frame.title = `${liveChannel}'s Twitch chat`;
    frame.src = `https://www.twitch.tv/embed/${liveChannel}/chat?parent=${encodeURIComponent(location.hostname)}&darkpopout`;
    twitchLayer.append(frame);
  }
  function showLayer(which) {
    chatLayers();
    // On Twitch's plain chat, what comes in has no lines in chat to be, so the slot over the
    // chat shows it instead (dock.css, "No notification bar in the chat dock").
    document.body.classList.toggle("plain-chat", which === "twitch");
    const peekOn = which === "own" && !!twitchLayer.querySelector(".live__frame") && params.get("peek") !== "off";
    ownLayer.classList.toggle("live__layer--off", which !== "own");
    twitchLayer.classList.toggle("live__layer--off", which !== "twitch" && !peekOn);
    peek(peekOn);
  }
  // The peephole (2026-12-09): under custom chat's box, a thin slice of Twitch's own chat,
  // just its bottom row (bits and channel points), because Twitch doesn't give apps those
  // numbers. It's the same Twitch chat that waits in the background, clipped, so cheering
  // and redeeming work exactly as on Twitch. Clicking into it opens it out over the chat
  // area, so Twitch's menus have room; it folds back when the mouse leaves. (?peek=off: none.)
  let peekReady = false;
  let peekTimer = 0;
  function peek(on) {
    const box = document.getElementById("live");
    box.classList.toggle("live--peek", on);
    twitchLayer.classList.toggle("live__layer--peek", on);
    if (!on) return peekOpen(false);
    if (peekReady) return;
    peekReady = true;
    const size = () => box.style.setProperty("--liveH", `${box.clientHeight}px`);
    new ResizeObserver(size).observe(box);
    size();
    // A click inside Twitch's frame takes the focus from this page: that's the only sign.
    window.addEventListener("blur", () => setTimeout(() => {
      if (document.activeElement?.classList.contains("live__frame") && twitchLayer.classList.contains("live__layer--peek")) peekOpen(true);
    }, 0));
    twitchLayer.addEventListener("mouseenter", () => clearTimeout(peekTimer));
    twitchLayer.addEventListener("mouseleave", () => {
      clearTimeout(peekTimer);
      peekTimer = setTimeout(() => peekOpen(false), 700);
    });
  }
  function peekOpen(open) {
    if (!twitchLayer) return;
    twitchLayer.classList.toggle("live__layer--open", open);
    // Folded: the focus comes back here, so the next click in it opens it again.
    if (!open && document.activeElement?.classList.contains("live__frame")) document.activeElement.blur();
  }
  function showTwitchChat(strip) {
    twitchFrame();
    twitchStrip.replaceChildren(...(strip ? [chatStrip(strip)] : []));
    showLayer("twitch");
  }

  // The slim line above Twitch's chat, when there's something to say about custom chat.
  function chatStrip({ text, unsent, label, run, big, head, other }) {
    // Custom chat not OK'd yet: a card that can't be missed, not the slim line.
    if (big) {
      const card = el("div", "live__card");
      const go = el("button", "live__cardBtn", label);
      go.type = "button";
      go.addEventListener("click", run);
      card.append(el("div", "live__cardHead", head), el("p", "live__cardText", text), go);
      if (other) {
        const no = el("button", "live__stripBtn live__cardOther", other.label);
        no.type = "button";
        no.addEventListener("click", other.run);
        card.append(no);
      }
      return card;
    }
    const strip = el("div", "live__strip");
    const words = el("span", "live__stripText", text);
    words.title = text;
    strip.append(words);
    if (unsent) strip.append(el("span", "live__stripUnsent", `Not sent: ${unsent}`));
    const go = el("button", "live__stripBtn", label);
    go.type = "button";
    go.addEventListener("click", run);
    strip.append(go);
    return strip;
  }

  function stopOwnChat() {
    chatTurn++;
    clearInterval(ownChatWatch);
    clearTimeout(ownChatStartTimer);
    let draft = "";
    try {
      draft = ownChat?.stop() || "";
    } catch {}
    ownChat = null;
    return draft;
  }

  const tryOwnChatAgain = () => {
    localStorage.removeItem("ownChatFailed");
    put("ownChatPicked", "");
    chatBegin();
  };

  function chatFallback(reason) {
    const unsent = stopOwnChat();
    put("ownChatFailed", { at: Date.now(), reason });
    showTwitchChat({ text: `Switched to Twitch's chat because ${reason}.`, unsent, label: "Try custom chat again", run: tryOwnChatAgain });
  }

  // The streamer picked Twitch's chat, and that's remembered until they pick otherwise.
  // Custom chat carries on underneath (out of sight), so going back to it loses nothing.
  function chooseTwitchChat() {
    put("ownChatPicked", "twitch");
    showTwitchChat({ text: "Using Twitch's chat.", label: "Use custom chat", run: backToOwnChat });
    if (settingsEl && !settingsEl.hidden) drawSettings();
  }
  // Back to custom chat: straight back to it, as it was, if it's still running; otherwise
  // it starts again (with the last 50 messages).
  function backToOwnChat() {
    put("ownChatPicked", "");
    if (ownChat) {
      showLayer("own");
      if (settingsEl && !settingsEl.hidden) drawSettings();
    } else tryOwnChatAgain();
  }

  // Custom chat's sign-in, checked before anything depends on it.
  async function chatSigninProblem() {
    const token = chatToken();
    if (!token) return "needs";
    const r = await fetch(chatUrls().validate, { headers: { Authorization: `OAuth ${token}` } });
    if (r.status === 401) {
      localStorage.removeItem("chatToken");
      return "needs";
    }
    if (!r.ok) throw new Error(`Twitch said ${r.status}`);
    const j = await r.json();
    const mine = MOCK || j.user_id === me.id;
    return mine && window.OwnChat.SCOPES.every((s) => (j.scopes || []).includes(s)) ? "" : "needs";
  }

  async function chatBegin() {
    stopOwnChat();
    const turn = chatTurn;
    try {
      if (params.get("ownchat") === "off") put("ownChat", false);
      else if (params.has("ownchat")) put("ownChat", true);
      if (!get("ownChat", true)) return showTwitchChat();
      if (!window.OwnChat) return showTwitchChat({ text: "Custom chat didn't load, so this is Twitch's chat.", label: "Reload", run: () => location.reload() });
      if (get("ownChatPicked", "") === "twitch") return showTwitchChat({ text: "Using Twitch's chat.", label: "Use custom chat", run: backToOwnChat });
      const failed = get("ownChatFailed", null);
      if (failed && Date.now() - failed.at < OWNCHAT_RETRY_AFTER_MS) {
        return showTwitchChat({ text: `Using Twitch's chat because ${failed.reason} earlier.`, label: "Try custom chat again", run: tryOwnChatAgain });
      }
      ownChatStartTimer = setTimeout(() => turn === chatTurn && !ownChat?.ready && chatFallback("custom chat took too long to connect"), OWNCHAT_START_MS);
      const problem = await chatSigninProblem();
      if (turn !== chatTurn) return;
      if (problem) {
        clearTimeout(ownChatStartTimer);
        return showTwitchChat({ big: true, head: "Turn on custom chat", text: "This is Twitch's plain chat. Custom chat needs your OK on Twitch once.", label: "Sign in with Twitch", run: ownChatSignIn,
          other: { label: "Keep Twitch's chat", run: chooseTwitchChat } });
      }
      chatLayers();
      ownLayer.replaceChildren();
      showLayer("own");
      ownChat = window.OwnChat.start({
        box: ownLayer,
        me: MOCK ? { ...me, id: me.id || "1" } : me,
        channel: liveChannel,
        channelId: liveChannel === me.login ? (me.id || (MOCK ? "1" : "")) : "",
        token: chatToken,
        clientId: TWITCH_CLIENT_ID,
        urls: chatUrls(),
        isConnection: (login) => trusted().includes(login),
        onFail: (reason) => turn === chatTurn && chatFallback(reason),
        onChoose: chooseTwitchChat,
        onSignIn: ownChatSignIn, // to add a permission it would like (EXTRA_SCOPES)
        onBadges: noteLead,
        onTools: shareTools, // what Mod tools shows, for your mods' side panels
        favEmotes: () => favEmotes, // pinned in the extension, for the emote picker
        onStat: streamStat, // a sub, bits or a follow, for the numbers above chat
        onPower: (who, what, n) => reportAdd("powers", who, n, { what }), // a Power-up, for the stream report
        onRaid: (who, n) => (reportAdd("raids", who, n), drawTally("raids")), // someone raided in, and with how many
        onHere: reportHere, // who's in the chat: the report lists the mods
        setting: get, // the gear's switches (first-time chatters, raiders)
        pretend: SANDBOX, // the public demo: links to Twitch say what they'd do instead
      });
      // Questions already waiting on you go into the new chat (oldest first).
      for (const q of Object.values(questions).sort((x, y) => (x.at || 0) - (y.at || 0))) if (q.to === me.login && !settled(q)) questionToChat(q);
      if (location.hostname === "localhost") window.__ownChat = ownChat;
      ownChatAt = Date.now();
      fillFeedChat();
      setTimeout(askNotes, 2000); // after the first lines are in, so the notes find them
      pnotesAskedFor.delete(liveChannel); // a new custom chat: ask again
      askPersonNotes();
      for (const login of liveChatters) ownChat.here?.(login); // who was already here
      let lastTick = Date.now();
      ownChatWatch = setInterval(() => {
        try {
          const now = Date.now();
          const slept = now - lastTick > 20000;
          lastTick = now;
          if (slept) return;
          if (ownChat?.ready) clearTimeout(ownChatStartTimer);
          if (ownChat?.ready && now - ownChat.lastOk > OWNCHAT_SILENCE_MS) chatFallback("the connection to Twitch stopped");
        } catch {
          chatFallback("custom chat stopped responding");
        }
      }, 5000);
    } catch (err) {
      console.warn("Custom chat:", err);
      if (turn === chatTurn) chatFallback("custom chat couldn't start");
    }
  }

  // ===== This stream, at a glance ===========================================================
  // The streamer's own chat dock: a slim line of numbers between the mods up top and chat.
  // Watching now, big, with this stream's average beside it, smaller (green once it reaches
  // the 75 that Twitch's Path to Partner asks of a stream: 6 streams a month that each
  // average 75, two months running), then the subs, bits and follows that came in this
  // stream. Hovering Subs says how many were new, resubs and gifts. All of it is counted here and kept
  // on this computer only ("streamTally"): nothing is sent to the relay. The average is
  // Twitch's viewer count read every 15 seconds while this dock is open, so it's close to, not
  // the same as, Twitch's own Stream Summary (which also leaves out front page and embeds).
  const PARTNER_AVG = 75;
  const TALLY_EVERY_MS = 15 * 1000;
  // The stream dropping for a while (a crash, the internet, a restart) doesn't start the
  // count again: Twitch calls what comes back a new stream, but within two hours of last
  // being live it's carried on. Only after two hours offline does the next one start from 0.
  const TALLY_KEEP_MS = 2 * 60 * 60 * 1000;
  const TALLY_PRETEND = TESTING || DEMO; // no real Twitch: a made-up stream hovering near the goal
  let tally = null; // { stream, since, sum, n, peak, now, subs, bits, follows }
  let tallyLive = false;
  let tallyEl = null;
  let tallyBtn = null; // up top, beside Do Not Disturb: the list of every number, to star the ones in the row
  const TALLY_ICON = LIVECHAT ? stepIcon("stats") : '<svg class="bar-ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><rect x="2.8" y="12.6" width="5" height="8.6" rx="1.7"/><rect x="9.5" y="7.8" width="5" height="13.4" rx="1.7"/><rect x="16.2" y="2.8" width="5" height="18.4" rx="1.7"/></svg>';
  // The count to carry on with, now that Twitch says this stream is live.
  function tallyFor(t, stream, now = Date.now()) {
    if (t.stream === stream) return t;
    if (!t.stream) return { ...t, stream, since: now }; // counted in the moment before the first check
    return tallyCarries(t.lastLive, stream, now) ? { ...t, stream } : newTally(stream);
  }
  // Back within two hours of last being live? Measured to when Twitch says the new stream
  // started, so a dock opened late into it still carries the count on (or doesn't) rightly.
  function tallyCarries(lastLive, stream, now = Date.now()) {
    const began = Date.parse(stream);
    return (Number.isFinite(began) ? began : now) - (lastLive || 0) < TALLY_KEEP_MS;
  }
  const tallyKept = () => !!tally?.stream && Date.now() - (tally.lastLive || 0) < TALLY_KEEP_MS;
  const newTally = (stream) => ({ stream, since: Date.now(), sum: 0, n: 0, peak: 0, now: 0, subs: 0, resubs: 0, gifts: 0, bits: 0, follows: 0 });

  // Active chatters: everyone who's said something in chat in the last 10 minutes. Kept in
  // memory only (login -> when they last spoke), never saved or sent anywhere.
  const ACTIVE_MS = 10 * 60000;
  const chatHeard = new Map();
  function activeChatters() {
    if (TALLY_PRETEND) return Math.round(14 + 4 * Math.sin(Date.now() / 150000));
    const cut = Date.now() - ACTIVE_MS;
    for (const [login, at] of chatHeard) if (at < cut) chatHeard.delete(login);
    return chatHeard.size;
  }
  function tallyStart() {
    if (tallyEl || !LIVECHAT || !me || liveChannel !== me.login) return;
    tally = get("streamTally", null);
    if (!tally || typeof tally !== "object") tally = newTally("");
    if (SANDBOX && params.has("filled") && !tally.who) tally = pretendTally();
    // The report's names aren't kept around: a week after the stream they're gone, next stream or not.
    if (tally.who && Date.now() - (tally.lastLive || 0) > REPORT_KEEP_MS) {
      delete tally.who;
      put("streamTally", tally);
    }
    tallyEl = el("div", "tally tally--own");
    tallyEl.hidden = true;
    document.getElementById("live").before(tallyEl);
    // The button up top drops down every number there is; the starred ones are in the row.
    tallyBtn = el("button", "pill pill--icon tally-btn");
    tallyBtn.type = "button";
    tallyBtn.innerHTML = TALLY_ICON;
    tallyBtn.title = "This stream's numbers: star the ones you want above chat";
    tallyBtn.setAttribute("aria-label", tallyBtn.title);
    tallyBtn.setAttribute("aria-expanded", "false");
    tallyBtn.setAttribute("aria-controls", "streamNumbers");
    tallyBtn.addEventListener("click", () => openPicks(!picksEl || picksEl.hidden));
    dndBtn.before(tallyBtn);
    tallySample();
    setInterval(tallySample, TALLY_EVERY_MS);
    loadPayKind(); // whether an estimated payout is one of the numbers
    if (TESTING) Object.assign(window, { __streamStat: streamStat, __tallyFor: tallyFor, __tallyCarries: tallyCarries, __tallyShare: tallyShare });
  }

  // The test site's pretend dock (demo/play.html adds &filled there): a stream that's been going a
  // while, so the numbers and the stream report have something in them. Only ever inside the
  // demo's sandbox, never in a real dock. The counts match the names.
  function pretendTally() {
    const p = (name, color, more) => ({ id: `u-${name}`, login: name.toLowerCase(), name, color, n: 1, ...more });
    const who = {
      subs: [p("MapleFox", "#ff7f50"), p("QuietComet", "#5cb3ff"), p("Biscuit_Tin", "#daa520", { from: "NightOwlNell" })],
      resubs: [p("OldManRiver", "#2e8b57"), p("TacoTuesday", "#ff69b4"), p("PixelPenny", "#b388ff"), p("SirNapsALot", "#00c8af")],
      gifts: ["SunnySideUp", "GrumbleBee", "LostInMaps", "ToastGhost", "MidnightMoss"].map((to) => p("NightOwlNell", "#ffb347", { to })).concat(p("CaptainWaffles", "#1e90ff", { to: "TinyTuba" })),
      bits: [p("CaptainWaffles", "#1e90ff", { n: 1500 }), p("PixelPenny", "#b388ff", { n: 300 }), p("GrumbleBee", "#9acd32", { n: 100 })],
      powers: [p("ToastGhost", "#ff6b6b", { n: 50, what: "On-screen celebration" }), p("MapleFox", "#ff7f50", { n: 30, what: "Gigantify an emote" })],
      raids: [p("CozyCarla", "#ff69b4", { n: 42 }), p("RetroRandy", "#5cb3ff", { n: 118 }), p("MossyMonk", "#9acd32", { n: 1 })],
      follows: [["LostInMaps", "#00c8af"], ["TinyTuba", "#ff7f50"], ["BreezyBea", "#b388ff"], ["DustyDisc", "#daa520"], ["OrbitOtter", "#5cb3ff"], ["SaltyPretzel", "#ff6b6b"], ["MellowMango", "#ffb347"]].map(([n, c]) => p(n, c)),
    };
    return {
      ...newTally(new Date(Date.now() - 134 * 60000).toISOString()), since: Date.now() - 134 * 60000, lastLive: Date.now(), sum: 73 * 536, n: 536, peak: 131,
      subs: who.subs.length + who.resubs.length + who.gifts.length, resubs: who.resubs.length, gifts: who.gifts.length,
      bits: who.bits.reduce((sum, b) => sum + b.n, 0), follows: who.follows.length, tiers: { prime: 1 }, who,
    };
  }

  async function tallySample() {
    let stream = "", viewers = 0;
    if (TALLY_PRETEND) {
      stream = tally.stream || new Date(Date.now() - 47 * 60000).toISOString();
      viewers = Math.round(73 + 8 * Math.sin(Date.now() / 200000) + 3 * Math.random());
    } else {
      try {
        const r = await helix(`/streams?user_id=${me.id}`);
        if (!r.ok) return; // Twitch didn't answer: leave the numbers as they are
        const s = (await r.json()).data?.[0];
        stream = s?.started_at || "";
        viewers = s?.viewer_count || 0;
      } catch {
        return;
      }
    }
    tallyLive = !!stream;
    if (stream) {
      tally = tallyFor(tally, stream);
      tally.lastLive = Date.now();
      tally.sum += viewers;
      tally.n += 1;
      tally.now = viewers;
      tally.peak = Math.max(tally.peak, viewers);
      tally.chatters = activeChatters();
      for (const login of modLists?.mods || []) if (inChat.has(login)) reportHere(login);
      put("streamTally", tally);
    }
    drawTally();
    if (toolsRaw) shareTools(toolsRaw);
    shareStats();
  }
  // The numbers on their own, for mods (the relay keeps the last ones for after the stream).
  let lastStatsSent = "";
  function shareStats() {
    const t = tallyShare();
    if (!t || DEMO || socket?.readyState !== 1) return;
    const json = JSON.stringify(t);
    if (json === lastStatsSent) return;
    lastStatsSent = json;
    socket.send(JSON.stringify({ t: "stats", s: t }));
  }

  // From custom chat (ownchat.js): "subs" | "bits" | "follows", and how many.
  function streamStat(kind, n, part, who) {
    if (!tally || !(kind in tally) || !(n > 0) || (!tallyLive && !tallyKept())) return; // not while offline (a short break still counts)
    tally[kind] += n;
    if (part === "resubs" || part === "gifts") tally[part] = (tally[part] || 0) + n; // which of the subs were resubs or gifts
    if (kind === "subs" && SUB_USD[who?.tier]) ((tally.tiers ||= {})[who.tier] = (tally.tiers[who.tier] || 0) + n); // Prime, Tier 2 and Tier 3 pay differently
    if (who) reportAdd(kind === "subs" ? part || "subs" : kind, who, n);
    put("streamTally", tally);
    drawTally(kind);
    if (toolsRaw) shareTools(toolsRaw);
    shareStats();
  }

  function drawTally(bumped) {
    if (!tallyEl) return;
    const off = !get("streamStats", true); // offline: the last stream's numbers, 0 live viewers
    tallyMust = !!tallyAdSay().must; // ads are close: their time shows whatever's switched off
    tallyEl.hidden = off && !tallyMust;
    tallyEl.classList.toggle("tally--adonly", off && tallyMust);
    if (!reportBtn) startReport();
    if (off) openReport(false);
    const items = ownItems(bumped);
    // Only the numbers are drawn again: the report's button stays put, so it keeps the focus.
    tallyEl.querySelectorAll(".tally__item").forEach((it) => it.remove());
    const stars = off ? [] : tallyStars();
    reportBtn.before(...items.filter((it) => stars.includes(tallyKey(it)) || (tallyMust && tallyKey(it) === "ad")));
    items.forEach((it) => !(tallyMust && tallyKey(it) === "ad") && tallyHideable(it));
    drawPicks(items);
    if (!reportEl.hidden) placeReport(); // after the row's final height
  }

  // ----- Every number, and which are in the row (Alex, 2026-12-26) ----------------------------
  // The button with the bars drops down all of them, each with a star: the starred ones are in
  // the row above chat, always in this order. Kept on this computer ("tallyStars").
  const TALLY_STARS = ["now", "avg", "ad", "subs", "bits"]; // the row before anyone's picked
  const TALLY_NAMES = { now: "Viewers", avg: "Average viewers", peak: "Peak viewers", ad: "Next ad", adruns: "Ads run", up: "Live for", chatters: "Active chatters", subs: "Subs", bits: "Bits", pay: "Earnings", follows: "New followers", raids: "Raids in" };
  const tallyStars = () => { const l = get("tallyStars", TALLY_STARS); return Array.isArray(l) ? l : TALLY_STARS; };
  const tallyKey = (it) => it.className.match(/tally__item--(\w+)/)[1];
  function ownItems(bumped) {
    const mins = Math.max(1, Math.round((Date.now() - tally.since) / 60000));
    const late = tally.since - Date.parse(tally.stream) > 5 * 60000; // the dock opened after the stream began
    // Never counted a stream yet (a fresh dock, offline): all zeros.
    const t = tallyShare() || { live: false, now: 0, avg: 0, peak: 0, subs: 0, resubs: 0, gifts: 0, bits: 0, follows: 0 };
    t.chatters = activeChatters();
    return tallyItems(t, bumped, `read every 15 seconds ${late ? `since this dock opened (${mins} min ago)` : "since the stream began"}`, true);
  }
  let picksEl = null, picksList = null;
  function startPicks() {
    picksEl = el("div", "report picks");
    picksEl.id = "streamNumbers";
    picksEl.hidden = true;
    picksEl.setAttribute("role", "dialog");
    picksEl.setAttribute("aria-label", "This stream's numbers");
    const head = el("div", "report__top");
    const x = el("button", "report__x", "×");
    x.type = "button";
    x.setAttribute("aria-label", "Close");
    x.addEventListener("click", () => openPicks(false, true));
    head.append(el("b", "report__title", "This stream's numbers"), x);
    picksList = el("div", "report__list");
    picksEl.append(head, el("div", "report__note picks__how", "Starred ones show above chat."), picksList);
    document.body.append(picksEl);
    document.addEventListener("click", (e) => !picksEl.hidden && !e.composedPath().some((n) => n === picksEl || n === tallyBtn) && openPicks(false));
    document.addEventListener("keydown", (e) => e.key === "Escape" && !picksEl.hidden && openPicks(false, true));
    new ResizeObserver(() => !picksEl.hidden && placePicks()).observe(document.body);
  }
  // Under the row, so it's in view while you pick; under the button when the row's hidden.
  function placePicks() {
    picksEl.style.top = `${Math.round(tallyEl.hidden ? tallyBtn.getBoundingClientRect().bottom + 6 : tallyEl.getBoundingClientRect().bottom)}px`;
  }
  function openPicks(open, focus) {
    if (!picksEl) startPicks();
    if (picksEl.hidden === !open) return;
    picksEl.hidden = !open;
    tallyBtn.classList.toggle("pill--on", open);
    tallyBtn.setAttribute("aria-expanded", String(open));
    if (open) {
      loadPayKind();
      drawTally();
      picksList.scrollTop = 0;
    } else if (focus) tallyBtn.focus();
  }
  function drawPicks(items) {
    if (!picksEl || picksEl.hidden) return;
    const stars = tallyStars();
    items.forEach((it, i) => {
      const key = tallyKey(it);
      let row = picksList.querySelector(`[data-key="${key}"]`);
      if (!row) {
        // Made once and filled in after, so a star keeps the focus while the numbers move.
        row = el("button", "picks__row");
        row.type = "button";
        row.dataset.key = key;
        const star = el("span", "picks__star");
        star.innerHTML = lineIcon(LN_ICON.star, 16);
        row.append(star, el("span", "picks__name", TALLY_NAMES[key]), el("span", "picks__num"));
        row.addEventListener("click", () => {
          const now = tallyStars();
          put("tallyStars", now.includes(key) ? now.filter((k) => k !== key) : [...now, key]);
          if (!now.includes(key)) put("streamStats", true); // starring one with the row hidden brings the row back
          drawTally();
        });
      }
      if (picksList.children[i] !== row) picksList.insertBefore(row, picksList.children[i] || null);
      const on = stars.includes(key);
      row.setAttribute("aria-pressed", String(on));
      row.title = on ? "Take it off the row above chat" : "Show it in the row above chat";
      row.querySelector(".picks__num").textContent = it.querySelector(".tally__num").textContent;
    });
    // The one tap that hides the whole row, for when the numbers are too much.
    let hide = picksList.querySelector(".picks__hide");
    if (!hide) {
      hide = el("button", "picks__hide");
      hide.type = "button";
      hide.addEventListener("click", () => {
        put("streamStats", !get("streamStats", true));
        drawTally();
      });
      picksList.append(hide);
    }
    hide.textContent = tallyEl.hidden ? "Show the row above chat" : "Hide the row above chat";
    placePicks();
  }

  // ----- The stream report -----------------------------------------------------------------
  // The button at the right end of the numbers drops a list down over the top of chat, for
  // the thank-yous at the end of a stream: who subbed, gifted (and to whom), cheered, used
  // Power-ups, raided in, followed, and which mods were here. The names live in tally.who, so they carry
  // on and start over with the numbers. They stay on this computer: tallyShare() (what the
  // relay and the mods get) picks its fields one by one and never includes them.
  const REPORT_KEEP_MS = 7 * 24 * 60 * 60 * 1000;
  const REPORT_MAX = 2000; // per list, so a huge stream can't fill the browser's storage
  const REPORT_ICON = LIVECHAT ? lineIcon(LN_ICON.list, 17) : '<svg class="bar-ico" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M7 2.5h10A2.5 2.5 0 0 1 19.5 5v14a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 19V5A2.5 2.5 0 0 1 7 2.5Zm1.6 4.2a1.1 1.1 0 0 0 0 2.2h6.8a1.1 1.1 0 0 0 0-2.2Zm0 4.2a1.1 1.1 0 0 0 0 2.2h6.8a1.1 1.1 0 0 0 0-2.2Zm0 4.2a1.1 1.1 0 0 0 0 2.2h3.8a1.1 1.1 0 0 0 0-2.2Z"/></svg>';
  let reportBtn = null, reportEl = null, reportList = null;
  const reportColors = {}; // user id -> chat color, for people whose event didn't say (memory only)

  // One thing someone did. Bits add up per person, and follows and mods are listed once.
  function reportAdd(list, who, n = 1, more) {
    if (!tally || !who?.name || (!tallyLive && !tallyKept())) return;
    const all = ((tally.who ||= {})[list] ||= []);
    const key = who.login || who.name;
    const had = ["bits", "follows", "mods"].includes(list) && all.find((p) => (p.login || p.name) === key);
    if (had) {
      if (list !== "bits") return;
      had.n += n;
    } else if (all.length < REPORT_MAX) {
      const p = { id: who.id, login: who.login, name: who.name, color: who.color, n, ...more };
      if (who.to) p.to = who.to;
      if (who.from) p.from = who.from; // a gift sub they're now paying for themselves: who gave it
      all.push(p);
    }
    put("streamTally", tally);
    if (reportEl && !reportEl.hidden) drawReport();
  }
  // Someone's in the chat: kept only if they're one of your mods, and only while you're live.
  function reportHere(login, name) {
    if (!tallyLive || !modLists?.mods?.includes(login)) return;
    const had = tally?.who?.mods?.find((p) => p.login === login);
    if (!had) reportAdd("mods", { id: ids[login], login, name: name || login });
    else if (name) had.name = name; // Twitch's full list has their name as they write it
  }

  // ----- About how much the stream has made (Alex, 2026-12-25) -----
  // The same estimate and badges the mods' side has (settings.js in the extension), but here the
  // sub events say which subs were Prime, Tier 2 or Tier 3, so those are counted as what they are.
  // Partner or affiliate doesn't settle the split: both start at half, and either can be on 60 or
  // 70 percent through Twitch's Plus Program, which Twitch doesn't tell us. US web prices. Worked
  // out here from the counts in tally; nothing about money is sent to the relay or the mods.
  const TIER1_USD = 5.99;
  const SUB_USD = { 2000: 9.99, 3000: 24.99, prime: 2.25 }; // Prime: about what the streamer gets, whatever the split
  const BIT_USD = 0.01;
  let payKind = null; // "partner" | "affiliate" | "" (neither: can't earn) once Twitch has said
  async function loadPayKind() {
    if (payKind !== null) return;
    if (TALLY_PRETEND) payKind = params.get("paykind") ?? "partner"; // ?paykind=affiliate to see the other
    else {
      try {
        const r = await helix(`/users?id=${encodeURIComponent(me.id)}`);
        if (!r.ok) return; // asked again the next time the report opens
        payKind = (await r.json()).data?.[0]?.broadcaster_type || "";
      } catch {
        return;
      }
    }
    if (reportEl && !reportEl.hidden) drawReport();
    drawTally();
  }
  function payout(share) {
    const tiers = tally?.tiers || {};
    const other = Object.keys(SUB_USD).reduce((sum, k) => sum + (tiers[k] || 0), 0);
    const subs = Math.max(0, (tally?.subs || 0) - other) * TIER1_USD * share
      + ((tiers[2000] || 0) * SUB_USD[2000] + (tiers[3000] || 0) * SUB_USD[3000]) * share + (tiers.prime || 0) * SUB_USD.prime;
    const bits = (tally?.bits || 0) * BIT_USD;
    return { subs, bits, all: subs + bits };
  }
  const usd = (n) => `~$${n > 0 && n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString("en-US")}`;
  // Purple with a check for a partner, like Twitch's own; a box with an A for an affiliate.
  function payBadge() {
    const name = payKind === "partner" ? "Partner" : "Affiliate";
    const b = el("span", `paybadge paybadge--${payKind}`, payKind === "partner" ? "" : "A");
    if (payKind === "partner") b.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><g fill="#9146ff"><rect x="2.4" y="2.4" width="11.2" height="11.2" rx="2"/><rect x="2.4" y="2.4" width="11.2" height="11.2" rx="2" transform="rotate(45 8 8)"/></g><path d="M4.9 8.2 7.1 10.4 11.2 6" fill="none" stroke="#eef6ff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    b.setAttribute("role", "img");
    b.setAttribute("aria-label", name);
    b.title = `Twitch ${name}`;
    return b;
  }

  function startReport() {
    reportBtn = el("button", "tally__report");
    reportBtn.type = "button";
    reportBtn.innerHTML = REPORT_ICON;
    reportBtn.title = "Stream report: who subbed, gifted, cheered, raided and followed";
    reportBtn.setAttribute("aria-label", "Stream report");
    reportBtn.setAttribute("aria-expanded", "false");
    reportBtn.setAttribute("aria-controls", "streamReport");
    tallyEl.append(reportBtn);
    reportEl = el("div", "report");
    reportEl.id = "streamReport";
    reportEl.hidden = true;
    reportEl.setAttribute("role", "dialog");
    reportEl.setAttribute("aria-label", "Stream report");
    const head = el("div", "report__top");
    const x = el("button", "report__x", "×");
    x.type = "button";
    x.setAttribute("aria-label", "Close");
    x.addEventListener("click", () => openReport(false, true));
    head.append(el("b", "report__title", "Stream report"), x);
    reportList = el("div", "report__list");
    reportList.tabIndex = 0; // the arrow keys scroll it
    reportEl.append(head, reportList);
    document.body.append(reportEl);
    reportBtn.addEventListener("click", () => openReport(reportEl.hidden));
    document.addEventListener("click", (e) => !reportEl.hidden && !e.composedPath().some((n) => n === reportEl || n === reportBtn) && openReport(false));
    document.addEventListener("keydown", (e) => e.key === "Escape" && !reportEl.hidden && openReport(false, true));
    // Anything above it can change height (the mods up top, a pinned message): it follows.
    new ResizeObserver(() => !reportEl.hidden && placeReport()).observe(document.body);
  }
  // Right under the numbers, over the top of chat, its right edge near the dock's.
  function placeReport() {
    reportEl.style.top = `${Math.round(tallyEl.getBoundingClientRect().bottom)}px`;
  }
  function openReport(open, focus) {
    if (!reportEl || reportEl.hidden === !open) return;
    reportEl.hidden = !open;
    reportBtn.setAttribute("aria-expanded", String(open));
    if (open) {
      placeReport();
      drawReport();
      reportList.scrollTop = 0;
      reportPaint();
      loadPayKind();
    } else if (focus) reportBtn.focus();
  }
  function drawReport() {
    placeReport();
    const who = tally?.who || {};
    const of = (list) => who[list] || [];
    const person = (p) => paintName(el("b", "report__name", p.name), p.color || reportColors[p.id] || colors[p.login]);
    const part = (title, count, ...rows) => {
      const box = el("div", `report__part${count ? "" : " report__part--none"}`);
      const head = el("div", "report__head");
      head.append(el("span", null, title), el("span", "report__count", count.toLocaleString()));
      box.append(head, ...rows);
      return box;
    };
    const names = (list) => {
      const row = el("div", "report__names");
      row.append(...list.map(person));
      return list.length ? [row] : [];
    };
    const line = (p, says, under) => {
      const row = el("div", "report__row");
      row.append(person(p), el("span", "report__says", says));
      if (under) row.append(el("div", "report__under", under));
      return row;
    };
    // Everything one person did in a list, together, the most first.
    const byPerson = (list) => {
      const groups = new Map();
      for (const p of list) {
        const key = p.login || p.name;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(p);
      }
      return [...groups.values()].sort((a, b) => b.length - a.length);
    };
    const bits = (n) => `${n.toLocaleString()} ${n === 1 ? "bit" : "bits"}`;
    const group = (title, total, ...parts) => {
      const box = el("section", "report__group");
      const head = el("h3", "report__big");
      head.append(title, el("span", "report__total", total));
      box.append(head, ...parts);
      return box;
    };
    const subs = of("subs"), resubs = of("resubs"), gifts = of("gifts"), powers = of("powers");
    const cheers = [...of("bits")].sort((a, b) => b.n - a.n);
    const powerRows = byPerson(powers).map((l) => {
      const what = new Map();
      for (const p of l) what.set(p.what, (what.get(p.what) || 0) + 1);
      const spent = l.reduce((sum, p) => sum + p.n, 0);
      return line(l[0], spent ? bits(spent) : "", [...what].map(([w, n]) => (n > 1 ? `${w} ×${n}` : w)).join(", "));
    });
    if (ownChat && !ownChat.powersOn) {
      const ask = el("div", "report__ask", "Some Power-ups don't show in chat. Twitch needs your OK once to list them all. ");
      const ok = el("button", "report__allow", "Allow");
      ok.type = "button";
      ok.addEventListener("click", ownChatSignIn);
      ask.append(ok);
      powerRows.push(ask);
    }
    // The money, last, with a line above it: its own area (Alex, 2026-12-26). Only for affiliates and partners: no one else is paid.
    const pay = [];
    if (payKind === "partner" || payKind === "affiliate") {
      const half = payout(0.5);
      const money = (title, n) => {
        const box = el("div", "report__part");
        const head = el("div", "report__head");
        head.append(el("span", null, title), el("span", "report__count", usd(n)));
        box.append(head);
        return box;
      };
      const box = group("Estimated payout", usd(half.all), money("Subs", half.subs), money("Bits", half.bits), money("Total if you're on a 70/30 split", payout(0.7).all),
        el("div", "report__note", "A rough guess on the usual 50/50 split, at US prices, before taxes and fees. Ads, tips and Power-ups aren't in it."));
      box.classList.add("report__group--pay");
      box.querySelector(".report__total").append(payBadge());
      pay.push(box);
    }
    const at = reportList.scrollTop;
    reportList.replaceChildren(
      group("Subs", (subs.length + resubs.length + gifts.length).toLocaleString(),
        part("New subs", subs.length, ...names(subs.filter((p) => !p.from)), ...subs.filter((p) => p.from).map((p) => line(p, "", `kept the gift sub from ${p.from}`))),
        part("Resubs", resubs.length, ...names(resubs)),
        part("Gift subs", gifts.length, ...byPerson(gifts).map((l) => line(l[0], `gave ${l.length}`, `to ${l.map((p) => p.to || "someone").join(", ")}`)))),
      group("Bits", cheers.reduce((sum, p) => sum + p.n, 0).toLocaleString(),
        part("People who cheered", cheers.length, ...cheers.map((p) => line(p, bits(p.n)))),
        part("Power-ups", powers.length, ...powerRows)),
      // Everyone who raided in, in the order they came, and with how many.
      group("Raids in", of("raids").length.toLocaleString(), ...of("raids").map((p) => line(p, `${p.n.toLocaleString()} ${p.n === 1 ? "raider" : "raiders"}`))),
      group("New followers", of("follows").length.toLocaleString(), ...names(of("follows"))),
      // Every mod who was here at any point, still here or not: once listed they stay (Alex, 2026-12-25).
      group("Mods who came by", of("mods").length.toLocaleString(), ...names(of("mods"))),
      ...pay);
    reportList.scrollTop = at;
  }
  // Names in their own Twitch color, like everywhere else: follows and Power-ups arrive
  // without one, so Twitch is asked when the report opens.
  async function reportPaint() {
    if (DEV || DEMO) return;
    const want = [...new Set(Object.values(tally?.who || {}).flat().filter((p) => p.id && !p.color && !(p.id in reportColors) && !colors[p.login]).map((p) => p.id))];
    for (let i = 0; i < want.length; i += 100) {
      try {
        const r = await helix(`/chat/color?${want.slice(i, i + 100).map((id) => `user_id=${encodeURIComponent(id)}`).join("&")}`);
        if (!r.ok) return;
        for (const u of (await r.json()).data || []) reportColors[u.user_id] = u.color || "";
      } catch {
        return;
      }
    }
    if (want.length && !reportEl.hidden) drawReport();
  }

  // Like the viewer count on Twitch: a click on a number turns it into a line, another brings
  // it back. Only in this dock, and remembered on this computer ("tallyHid"); it still counts.
  function tallyHideable(it) {
    const key = tallyKey(it);
    const name = [...it.querySelectorAll(".tally__label--stack > span")].map((w) => w.textContent).join(" ") || it.querySelector(".tally__label").textContent;
    const hid = get("tallyHid", []).includes(key);
    if (hid) {
      it.classList.add("tally__item--hid");
      it.classList.remove("tally__item--there", "tally__item--bump");
      it.querySelector(".tally__num").textContent = "—";
      it.title = `${name}: hidden. Click to show it again.`; // and no number in the pop-ups either
      delete it.dataset.tip;
    } else if (it.title) it.title += `${/[.?!]$/.test(it.title) ? "" : "."} Click to hide it.`;
    it.tabIndex = 0;
    it.setAttribute("role", "button");
    it.setAttribute("aria-pressed", String(hid));
    const flip = () => {
      const list = get("tallyHid", []);
      put("tallyHid", list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);
      drawTally();
    };
    it.addEventListener("click", flip);
    it.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      flip();
      tallyEl.querySelector(`.tally__item--${key}`)?.focus();
    });
  }
  // This stream's numbers, as one small summary: drawn above the streamer's chat, and shared
  // with their mods (counts only, nobody's name), who see it under the streamer's name.
  function tallyShare() {
    if (!tally?.stream) return null;
    const live = tallyLive || tallyKept();
    return {
      live, now: tallyLive ? tally.now : 0, avg: tally.n ? Math.round(tally.sum / tally.n) : 0, peak: tally.peak,
      chatters: tally.chatters || 0, subs: tally.subs, resubs: tally.resubs || 0, gifts: tally.gifts || 0, bits: tally.bits, follows: tally.follows,
      stream: tally.stream, at: tally.lastLive || 0,
    };
  }
  // The row of numbers: live viewers, avg, next ad (streamer's own row), chatters | subs, bits, follows.
  // The time until the next ad break (or what's left of one running), from Twitch through the
  // streamer's own dock (myAd). Counts down on its own every second. From five minutes off it
  // looks like the mods' (the dashboard's top bar): on dark green, then the ad green while they
  // run. From three minutes off until they've run (must) it shows even if it's switched off:
  // not starred, clicked away, or the whole row hidden.
  function tallyAdSay() {
    const a = myAd, now = Date.now();
    if (a?.last && a.dur && now < a.last + a.dur * 1000) return { num: adClock(a.last + a.dur * 1000 - now), label: "of ads left", soon: true, run: true, must: true, title: `Ad break running: ${adClock(a.last + a.dur * 1000 - now)} left` };
    const soon = a?.next > now && a.next - now <= AD_SOON_MS;
    if (a?.next > now) return { num: adClock(a.next - now), label: soon ? "until ads" : "Next ad", soon, must: a.next - now <= AD_MUST_MS, title: `Next ad break in ${adClock(a.next - now)}${a.dur ? `, ${adSpan(a.dur)} long` : ""}` };
    if (a?.next && now - a.next < 60000) return { num: "0:00", label: "until ads", soon: true, must: true, title: "Ads are about to start" };
    return { num: "–", label: "Next ad", title: a ? "No ad break scheduled right now" : "The next ad break shows here once Twitch shares it (and while you're live)" };
  }
  function tallyAdItem(item) {
    const x = tallyAdSay();
    const it = item("ad", x.label, x.num, x.title);
    it.classList.toggle("tally__item--soon", !!x.soon);
    it.classList.toggle("tally__item--adson", !!x.run);
    return it;
  }
  let tallyMust = false; // what the row was last drawn with
  setInterval(() => {
    if (!tallyEl || !tally) return;
    const x = tallyAdSay();
    if (!!x.must !== tallyMust) return drawTally();
    if (!x.must && get("tallyHid", []).includes("ad")) return;
    const it = tallyEl.querySelector(".tally__item--ad");
    if (it) {
      it.querySelector(".tally__num").textContent = x.num;
      it.querySelector(".tally__label").textContent = x.label;
      it.title = x.must ? x.title : `${x.title}. Click to hide it.`;
      it.classList.toggle("tally__item--soon", !!x.soon);
      it.classList.toggle("tally__item--adson", !!x.run);
    }
    const num = picksEl && !picksEl.hidden && picksList.querySelector('[data-key="ad"] .picks__num');
    if (num) num.textContent = x.num;
  }, 1000);
  function tallyItems(t, bumped, avgHow = "read every 15 seconds", own) {
    // own: the streamer's own dock, which has every number (they star the ones in the row).
    // A label given as ["Live", "viewers"] stacks its words, one above the other.
    const item = (key, label, value, title) => {
      const it = el("span", `tally__item tally__item--${key}${bumped === key ? " tally__item--bump" : ""}`);
      if (title) it.title = title;
      const words = el("span", `tally__label${Array.isArray(label) ? " tally__label--stack" : ""}`);
      if (Array.isArray(label)) words.append(...label.map((w) => el("span", null, w)));
      else words.textContent = label;
      it.append(el("b", "tally__num", value), words);
      return it;
    };
    // Watching now, big; this stream's average beside it, smaller (green once it's at 75).
    const avgItem = item("avg", "Avg", viewerCount(t.avg),
      `Average viewers this stream: ${t.avg}, ${avgHow}. Highest: ${t.peak}. Twitch's Path to Partner asks for 6 streams a month that each average ${PARTNER_AVG}. Twitch's Stream Summary has the official number.`);
    avgItem.classList.toggle("tally__item--there", t.avg >= PARTNER_AVG);
    // Subs: hovering pops up how many were new, resubs and gifts.
    const subsItem = item("subs", "Subs", viewerCount(t.subs));
    subsItem.dataset.tip = `${Math.max(0, t.subs - t.gifts - t.resubs)} new · ${t.resubs} ${t.resubs === 1 ? "resub" : "resubs"} · ${t.gifts} ${t.gifts === 1 ? "gift" : "gifts"}`;
    subsItem.tabIndex = 0;
    const nowItem = item("now", "Viewers", viewerCount(t.now), `Watching right now: ${t.now}`);
    const chatItem = item("chatters", "Chatters", viewerCount(t.chatters), "Active chatters: people who've said something in chat in the last 10 minutes");
    const bitsItem = item("bits", "Bits", viewerCount(t.bits), `Bits cheered this stream: ${t.bits.toLocaleString()}`);
    const followItem = item("follows", "Follows", viewerCount(t.follows), "New followers this stream");
    if (!own) return [nowItem, avgItem, chatItem, subsItem, bitsItem, followItem];
    const start = tallyLive && tally?.stream ? Date.parse(tally.stream) : 0;
    const up = start ? Math.max(0, Math.floor((Date.now() - start) / 60000)) : 0;
    const a = myAd, raids = tally?.who?.raids?.length || 0;
    return [
      nowItem,
      avgItem,
      item("peak", "Peak", t.peak ? viewerCount(t.peak) : "–", "The most watching at once this stream"),
      tallyAdItem(item),
      item("adruns", a?.runs === 1 ? "Ad run" : "Ads run", a ? String(a.runs || 0) : "–", a ? `Ad breaks this stream${a.runSecs ? `: ${adSpan(a.runSecs)} in all` : ""}` : "Shows once Twitch shares your ad times"),
      item("up", "Live for", start ? (up >= 60 ? `${Math.floor(up / 60)}h ${up % 60}m` : `${up}m`) : "–", "How long this stream has been live"),
      chatItem,
      subsItem,
      bitsItem,
      // The same estimate as the stream report's. Only affiliates and partners are paid.
      ...(payKind ? [item("pay", "Earnings", usd(payout(0.5).all), "A rough guess at what this stream's subs and bits pay, on the usual 50/50 split. The stream report has the rest")] : []),
      followItem,
      item("raids", raids === 1 ? "Raid" : "Raids", String(raids), "Raids that came in this stream"),
    ];
  }

  function liveStart() {
    if (liveChannel) return;
    const wanted = (params.get("channel") || me.login).toLowerCase();
    if (!/^[a-z0-9_]+$/.test(wanted)) return;
    liveChannel = wanted;
    tallyStart();
    followStream();
    document.getElementById("live").hidden = false;
    chatLayers();
    if (!MOCK && get("ownChat", true)) twitchFrame(); // ready in the background, with history
    chatBegin();
    liveSaid = get(`chatSaid-${wanted}`, {});
    liveBeen = get(`chatBeen-${wanted}`, liveBeen);
    setInterval(drawDots, Math.min(30 * 1000, LIGHT_MINUTE / 2)); // lights change with time
    if (DEMO) {
      // Here and chatting; here and lurking; came and left; never came (not shown).
      connections.push({ login: "leftearly", mutual: true, online: false }, { login: "nevercame", mutual: true, online: false });
      liveChatters.add("tallglassofwasps").add("techbuddy");
      liveSaid.tallglassofwasps = Date.now() - 2 * 60000;
      liveSaid.leftearly = Date.now() - 7 * 60000;
      liveBeen.logins = ["leftearly"];
      liveListed = true;
    } else {
      liveListen();
      setTimeout(liveRecheck, LIVE_RECHECK_MS);
      liveCheckStream();
      setInterval(liveCheckStream, 5 * 60 * 1000);
    }
    render();
  }

  // ===== Updates ===========================================================================
  // A newer version on GitHub: reload, unless something's being typed.

  // The ?t= gets past GitHub's 10-minute copy. Only a half-typed message holds the
  // reload back (in OBS the chat box keeps focus all stream, so focus alone can't),
  // and then it tries again every few seconds until the box is empty.
  let updateWaiting = false;
  // The site's version number, or "" when it didn't answer properly (an error page isn't a version).
  async function latestVersion() {
    try {
      const r = await fetch(`version.txt?t=${Date.now()}`, { cache: "no-store" });
      const v = r.ok ? (await r.text()).trim() : "";
      return /^[\w.-]{1,24}$/.test(v) ? v : "";
    } catch {
      return "";
    }
  }
  async function checkForUpdate() {
    if (DEMO || !window.DOCK_VERSION) return;
    try {
      if (!updateWaiting) {
        const v = await latestVersion();
        if (!v || v === window.DOCK_VERSION) return;
        updateWaiting = true;
        // GitHub can serve the new version.txt a minute or so before the new dock.js; reloading
        // at once would keep the old file for 10 minutes under the new number. Wait first.
        return void setTimeout(checkForUpdate, 2 * 60 * 1000);
      }
      const typing = [...document.querySelectorAll("input:not([type]), input[type=text], input[type=search], textarea")].some((i) => i.value.trim());
      if (typing) return void setTimeout(checkForUpdate, 5000);
      // Look once more before reloading: only when the site answers, and still says newer.
      const v = await latestVersion();
      if (!v) return void setTimeout(checkForUpdate, 30000); // site not answering: a reload now could leave an error page
      if (v === window.DOCK_VERSION) return void (updateWaiting = false);
      location.reload();
    } catch {}
  }

  // ===== Demo ==============================================================================
  // ?demo: a pretend relay, so the cards can be tried without signing in.

  function demoRelay(m) {
    const now = Date.now();
    const q = questions[m.id];
    if (m.t === "status") {
      myStatus = m.status;
      render();
    } else if (m.t === "ask") gotQuestion({ id: `d${now}`, from: me.login, to: m.to, text: m.text, at: now, options: m.options, note: m.note, answer: null, dismissed: 0, seenAt: 0 });
    else if (m.t === "answer" && q) gotQuestion({ ...q, answer: { code: m.code, text: m.text, at: now } });
    else if (m.t === "dismiss" && q) gotQuestion({ ...q, dismissed: now });
    else if (m.t === "withdraw" && q) gotQuestion({ ...q, withdrawn: now });
    else if (m.t === "seen" && q) gotQuestion({ ...q, seenAt: now });
    else if (m.t === "nudge" && q && m.warn) gotQuestion({ ...q, warns: (q.warns || 0) + 1, warnedAt: now, nudgedAt: now });
    else if (m.t === "nudge" && q) gotQuestion({ ...q, nudges: Math.min(3, (q.nudges || 0) + 1), nudgedAt: now });
    else if (m.t === "connect") gotState({ connections: [...connections, { login: m.login, mutual: requests.includes(m.login), online: false }], requests: requests.filter((l) => l !== m.login), tags, questions: Object.values(questions) });
    else if (m.t === "disconnect") gotState({ connections: connections.filter((c) => c.login !== m.login), requests, tags, questions: Object.values(questions) });
    else if (m.t === "flash") {
      gotFlash({ id: `f${now}`, kind: m.kind, from: "tallglassofwasps", to: me.login, text: m.text, at: now });
      gotFlashed({ kind: m.kind, reached: 1 });
    } else if (m.t === "say") gotMessage({ id: `d${now}`, owner: m.owner, from: me.login, text: m.text, at: now });
    else if (m.t === "tag") {
      const next = { ...tags, [m.tag]: [...new Set([...(tags[m.tag] || []), m.login])].filter((l) => m.on || l !== m.login) };
      if (!next[m.tag].length) delete next[m.tag];
      gotState({ connections, requests, tags: next, questions: Object.values(questions) });
    }
    return true;
  }

  function startDemo() {
    me = { login: "you" };
    const now = Date.now();
    gotState({
      connections: [{ login: "tallglassofwasps", mutual: true, online: true }, { login: "techbuddy", mutual: true, online: false }],
      requests: ["somemod"],
      tags: { Mods: ["tallglassofwasps"], Tech: ["techbuddy"] },
      rooms: [
        { owner: "you", tag: "Mods", members: [{ login: "you", online: true }, { login: "tallglassofwasps", online: true }] },
        { owner: "@tallglassofwasps+you", direct: true, with: "tallglassofwasps", members: [{ login: "tallglassofwasps", online: true }, { login: "you", online: true }] },
        { owner: "@techbuddy+you", direct: true, with: "techbuddy", members: [{ login: "techbuddy", online: false }, { login: "you", online: true }] },
      ],
      statsOn: true,
      stats: {
        tallglassofwasps: {
          now: { live: true, viewers: 212, startedAt: new Date(now - 7380000).toISOString(), game: "Baldur's Gate 3", title: "Act 3 tonight", followers: 18432, subsTotal: 311, adNext: new Date(now - 7380000 + 7380000 + 840000).toISOString(), chatMode: "Followers only", nextStream: `${new Date(now + 90000000).toISOString()}|Friday chill`, clip: { title: "The barrel incident", url: "https://clips.twitch.tv/demo", at: "" }, at: now - 20000 },
          stream: { subs: 14, gifts: 10, topGifter: { who: "TallGlassOfWasps", n: 5 }, bits: 1250, follows: 37, avg: 188, peak: 241 },
          week: { peak: 302, avg: 176 }, month: { peak: 340, avg: 169, subs: 96 },
          lastRaidOut: { who: "OH_MANNY", viewers: 198, at: now - 90000000 }, lastRaidIn: { who: "dampeyes", viewers: 41, at: now - 3000000 },
          hype: { level: 2, progress: 640, goal: 1200, ends: "" },
        },
      },
      // Streamer View (side panel): what tallglassofwasps's OBS dock is showing.
      views: {
        tallglassofwasps: {
          glow: 3,
          chat: "livechat",
          waiting: [
            { id: "v1", from: "techbuddy", text: "Mic is peaking, can you turn it down?", at: now - 250000, note: false, stage: 3, top: 4, options: ["Yes", "No", "Soon"] },
            { id: "v2", from: "you", text: "Poll is ready when you are", at: now - 70000, note: true, stage: 1, top: 1, options: [] },
          ],
          answers: [{ id: "v3", to: "techbuddy", text: "Can you fix the overlay?", said: "Soon", code: "s", at: now - 40000 }],
          notes: [
            { id: "v4", kind: "chat", from: "you", text: "is this the speedrun category?", chatter: "NewViewer42", chatterColor: "#1e90ff", at: now - 30000 },
            { id: "v5", kind: "info", from: "techbuddy", text: "Raid incoming from dampeyes", at: now - 20000 },
          ],
          talked: [
            { id: "v6", from: "techbuddy", text: "Should we start the giveaway?", at: now - 900000, note: false, said: "Yes", code: "y", doneAt: now - 840000 },
            { id: "v7", from: "you", text: "BRB in two minutes", at: now - 1500000, note: true, said: "", code: "", doneAt: now - 1450000 },
          ],
        },
      },
      chat: { you: [{ id: "c1", owner: "you", from: "tallglassofwasps", text: "Raid target after this game?", at: now - 300000 }, { id: "c2", owner: "you", from: "tallglassofwasps", text: "@you also the poll is ready", at: now - 60000 }] },
      questions: [
        { id: "demo01", from: "tallglassofwasps", to: "you", text: "Can I clip that last play for TikTok?", at: now, answer: null, dismissed: 0, seenAt: 0 },
        { id: "demo02", from: "you", to: "tallglassofwasps", text: "Can you mod tonight?", at: now - 60000, answer: { code: "y", text: "", at: now }, dismissed: 0, seenAt: 0 },
        { id: "demo03", from: "tallglassofwasps", to: "you", text: "Is the raid still on?", at: now - 120000, answer: { code: "s", text: "", at: now - 90000 }, dismissed: 0, seenAt: now - 30000 },
      ],
    });
    setStatus("Demo", "wait");
  }

  // ===== Start =============================================================================

  peopleBtn.addEventListener("click", () => show("people"));
  dndBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openSettings(false);
    if (dndOn()) setDnd(0); // on: off it goes
    else openDndMenu(dndMenu.hidden); // off: how long?
  });
  chatBtn.addEventListener("click", () => show("chat", chatRoom()));
  statsBtn.addEventListener("click", () => show("stats", statsWho()));
  msgBtn.addEventListener("click", () => show("messages"));
  toolsBtn.addEventListener("click", () => {
    if (view === "tools" && toolsPage) return openTool(""); // a tool open: fold it back up
    if (view !== "tools") askTools(modOwner());
    show("tools");
  });
  quickAsk.addEventListener("submit", (e) => {
    e.preventDefault();
    const question = clean(quickText.value);
    if (!question || !relay({ t: "ask", ...sendTo(quickTo.value), text: question, ...askOrSay(question) })) return;
    rememberTo(quickTo.value);
    quickText.value = "";
    quickText.placeholder = "Sent ✓";
    setTimeout(() => (quickText.placeholder = "Message…"), 2500);
  });
  presenceBtn.addEventListener("click", () => openPresence(presenceMenu.hidden));
  // Sent from a popped-out window: the bar's picker follows.
  addEventListener("storage", (e) => {
    if (e.key === "lastTo" && me) rememberTo(get("lastTo", ""));
  });
  askFull.addEventListener("click", () => show("ask", quickTo.value));
  quickTo.addEventListener("change", drawQuick);
  growBox(quickText);
  quickText.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && LIVECHAT && stripFor) toggleStrip(stripFor);
  });
  // The dock being resized can change it between one row and full.
  addEventListener("resize", () => me && render());
  modBtn.addEventListener("click", (e) => {
    view = QUICK ? home() : "mod";
    render();
    main.scrollTop = 0;
    if (view !== "mod") return; // the quick panel on your own channel: back to your panel, nothing else
    // Not an Available mod yet: clicking Mod makes you one.
    // Other statuses are on the little person button beside it.
    if (modBtn.classList.contains("mod-btn--off") && relay({ t: "status", status: "modding" })) {
      myStatus = "modding";
      render();
    }
  });
  askBtn.addEventListener("click", () => {
    if (DECK) {
      view = "deck";
      return render();
    }
    if (short()) return show("ask");
    put("askOpen", true);
    view = "cards";
    render();
    document.querySelector('[data-key="ask"]')?.focus();
  });

  // A phone puts pages to sleep: reconnect as soon as it's back.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && me && !DEMO && !socket) connect();
  });

  let started = false;
  let updatesOn = false;
  async function start() {
    // Updates are checked from the start, signed in or not.
    if (!updatesOn) {
      updatesOn = true;
      setInterval(() => !updateWaiting && checkForUpdate(), UPDATE_CHECK_MS);
    }
    if (DECK) document.body.classList.add("deck");
    // The space backdrop (as on the demo site), behind everything: the streamer's chat dock
    // too, with its chat as dark glass over it (dock.css, "The streamer's chat dock in space").
    if (!document.getElementById("space")) {
      const space = el("div", "space");
      space.id = "space";
      space.setAttribute("aria-hidden", "true");
      space.append(el("div", "space__mark"));
      // The mod side panel: Tom's head, upside down, drifting edge to edge like an old DVD
      // logo, so faint it's barely there.
      if (EMBED) bounceTom(space);
      space.append(el("div", "space__pixels")); // retro pixel stars (dock.css)
      document.body.prepend(space);
      document.body.classList.add("has-space");
    }
    if (POPOUT) document.body.classList.add("popout");
    if (EMBED) document.body.classList.add("embed");
    if (QUICK) document.body.classList.add("quick");
    if (PART) document.body.classList.add("qkpart", `qkpart--${PART}`);
    if (SOLO) document.body.classList.add("solo", `solo--${SOLO}`);
    if (LIVECHAT) document.body.classList.add("livechat");
    // The chat dock keeps one size: everything that comes in (the newest question or
    // answer, quick info, !vanish notes, flagged lines) shows in one fixed-height slot under
    // the bar, scrolling if there's more than fits, and pages opened from the bar
    // (Connections, Stats, the full list) lie over the chat. The chat never moves.
    if (LIVECHAT && !document.getElementById("slot")) {
      const slot = el("section", "slot");
      slot.id = "slot";
      slot.setAttribute("aria-label", "What's come in");
      slot.append(el("div", "slot__empty"), peekEl, flashesEl, pinsEl);
      const wrap = el("div", "slotwrap");
      wrap.append(slot);
      document.querySelector(".bar").after(wrap);
      setUpSlides(slot, wrap);
      // Pages from the bar sit just under the slot, over the chat (dock.css, --under).
      const under = () => document.body.style.setProperty("--under", `${Math.round(slot.getBoundingClientRect().bottom)}px`);
      under();
      const sized = new ResizeObserver(under);
      sized.observe(document.querySelector(".bar"));
      sized.observe(slot); // it comes and goes on Twitch's plain chat
      addEventListener("resize", under);
    }
    if (DEMO) {
      askBtn.hidden = peopleBtn.hidden = false;
      startDemo();
      if (LIVECHAT) liveStart();
      if (PINGS_HERE) setInterval(() => pingCheck() && render(), 1000);
      return;
    }
    if (!TWITCH_CLIENT_ID) return showMessage("Not set up yet", "Put the Twitch app's Client ID in config.js.");
    let error = "";
    // On this Mac only: ?agreetest=<name> shows the tester agreement screen (no Twitch needed).
    if (TESTING && params.has("agreetest")) await testerAgreement(params.get("agreetest") || "tester");
    if (DEV) {
      // ?expires=<minutes> pretends the sign-in runs out then (testing the warning).
      me = { login: DEV.toLowerCase(), expiresAt: params.has("expires") ? Date.now() + Number(params.get("expires")) * 60000 : 0 };
    } else {
      error = takeTokenFromAddress();
      try {
        me = await validate();
      } catch {
        setTimeout(start, 15000);
        return showMessage("Can't reach Twitch", "Trying again in a few seconds.");
      }
    }
    if (!me) return showSignedOut(error ? `Twitch said: ${error}` : "");
    if (!DEV && !SANDBOX) await testerAgreement(me.login);
    askBtn.hidden = peopleBtn.hidden = false;
    shareSignin(get("token"));
    setStatus("Connecting…", "wait");
    render();
    connect();
    if (LIVECHAT) liveStart();
    if (started) return;
    started = true;
    // Twitch asks apps to re-check the sign-in every hour.
    setInterval(async () => {
      if (!me || DEV) return;
      const now = await validate().catch(() => me);
      if (!now) return showSignedOut("Your Twitch sign-in ran out. Sign in again.");
      me.expiresAt = now.expiresAt;
      render();
    }, 60 * 60 * 1000);
    if (PINGS_HERE) setInterval(() => pingCheck() && render(), 1000);
  }

  start();
})();
