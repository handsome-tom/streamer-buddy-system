// Custom chat for the chat dock (?livechat&ownchat): Twitch chat drawn by this page
// instead of Twitch's embedded chat, so it can do things of its own.
//
// Everything here is allowed to fail. dock.js shows Twitch's own chat the moment this
// file reports a problem through host.onFail, doesn't load, or goes quiet, so this
// file's one duty when something's wrong is to say so rather than limp along:
//   - it can't connect, or Twitch refuses a part it needs
//   - nothing's come from Twitch for 20 seconds (it pings every 10)
//   - the connection looks fine but messages stopped (compared with the anonymous chat
//     connection dock.js already keeps: see ircSaw)
//   - the sign-in ended or was withdrawn
//   - sending fails twice in a row, or the code here keeps hitting errors
//
// Messages are other people's words: they only ever go in as text, never as HTML.
//
// It has its own Twitch sign-in ("chatToken"), which can ban and delete. That one never
// goes to the relay; the relay only ever sees the ordinary sign-in.

(() => {
  const SCOPES = ["user:read:chat", "user:write:chat", "user:read:emotes", "moderator:manage:banned_users", "moderator:manage:chat_messages", "moderator:manage:automod"];
  const SILENCE_MS = 20 * 1000; // nothing at all from Twitch for this long: give up
  const KEEPALIVE_S = 10;
  const IRC_LAG_MS = 20 * 1000; // the other connection saw chat this long ago, this one didn't
  const MAX_LINES = 400;
  const MAX_LINES_PAUSED = 1500;
  const FLUSH_MS = 100; // busy chats draw in small batches
  const HOVER_HOLD_MS = 3000; // the chat holds still this long after you grab its scrollbar or click a line
  const ERRORS_ALLOWED = 3; // in a minute
  const RAIDER_MS = 15 * 60 * 1000; // how long raiders' lines are marked after a raid
  const RAID_CHATTED_MS = 12 * 60 * 60 * 1000; // chatted in the raiding channel this recently: one of theirs
  const RAID_LOOK_MS = 90 * 1000; // how long Twitch takes to name everyone in the raiding channel's chat
  // Asked for at sign-in but not needed: Twitch's full list of who's in the chat, which
  // makes telling raiders from people already here exact even in big chats.
  // followers: "Following since" on a name's card; warnings: Warn, and seeing others' warns;
  // hype train, polls and predictions: their cards at the top (your own channel only).
  const EXTRA_SCOPES = ["moderator:read:chatters", "moderator:read:followers", "moderator:manage:warnings", "channel:read:hype_train", "channel:read:polls", "channel:read:predictions", "user:manage:whispers", "channel:read:redemptions", "user:read:follows"]; // redemptions: your own channel only; follows: "Mutual follow" on a raid card // whispers: Whisper on a name's card
  // Mod tools (the side panel's sword): what the streamer's mods may ask this dock to do with
  // the streamer's sign-in. Asked for at sign-in, but nothing else waits on them.
  const TOOL_SCOPES = ["channel:manage:redemptions", "channel:manage:raids", "moderator:manage:chat_settings", "channel:read:ads", "channel:manage:ads", // ads: the next ad break, and Snooze
    // More Mod tools: blocked terms, AutoMod's level, unban requests, polls, predictions, the
    // title and category, VIPs, clips and markers, an ad now; and the mod log (Twitch's
    // channel.moderate events, which also need to read who's a mod and who's a VIP).
    "moderator:manage:blocked_terms", "moderator:manage:automod_settings", "moderator:manage:unban_requests", "moderator:read:moderators", "moderator:read:vips",
    "channel:manage:polls", "channel:manage:predictions", "channel:manage:broadcast", "channel:manage:vips", "clips:edit", "channel:edit:commercial",
    "moderator:manage:shoutouts", // a shoutout from the side panel
    "moderator:manage:shield_mode", "moderator:manage:announcements"]; // Shield Mode and an announcement, from Mod tools
  // Only asked for on the streamer's own channel, and nothing nags for it: who used which
  // Power-up, for the stream report (dock.js). Without it, the ones that show in chat still count.
  const REPORT_SCOPES = ["bits:read"];
  const CHATTERS_EVERY_MS = 60 * 1000;
  const PIN_LENGTHS = [["1 minute", 60], ["5 minutes", 300], ["10 minutes", 600], ["30 minutes", 1800], ["Until the stream ends", 0]];
  const TIMEOUTS = [["1m", 60], ["10m", 600], ["1h", 3600], ["24h", 86400]];
  // Twitch's chat commands don't run through the API, and could post as plain text, so
  // anything that looks like one is stopped here. Dots are how some people type them.
  const DOT_COMMANDS = /^\.(me|ban|unban|timeout|untimeout|clear|slow|slowoff|followers|followersoff|subscribers|subscribersoff|emoteonly|emoteonlyoff|uniquechat|uniquechatoff|mod|unmod|vip|unvip|raid|unraid|host|unhost|w|color|announce|shoutout|delete|commercial|marker|warn|pin|block|unblock)(\s|$)/i;

  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function button(className, text, onClick, title) {
    const b = el("button", className, text);
    b.type = "button";
    if (title) b.title = title;
    b.addEventListener("click", onClick);
    return b;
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
  const safeColor = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? legible(c) : "");

  // Little line icons for the message tools and the bookmark counter.
  // Line icons: Lucide (lucide.dev, ISC license), the same set throughout.
  const ICON = {
    bookmark: '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/>',
    search: '<circle cx="11" cy="11" r="8"/> <path d="m21 21-4.3-4.3"/>',
    emotes: '<circle cx="12" cy="12" r="10"/> <path d="M8 14s1.5 2 4 2 4-2 4-2"/> <path d="M9 9h.01"/> <path d="M15 9h.01"/>',
    quick: '<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/> <path d="M7 11h10"/> <path d="M7 15h6"/> <path d="M7 7h8"/>',
    reply: '<path d="M20 18v-2a4 4 0 0 0-4-4H4"/> <path d="m9 17-5-5 5-5"/>',
    trash: '<path d="M10 11v6"/> <path d="M14 11v6"/> <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/> <path d="M3 6h18"/> <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    ban: '<circle cx="12" cy="12" r="10"/> <path d="M4.929 4.929 19.07 19.071"/>',
    clock: '<circle cx="12" cy="12" r="10"/> <path d="M12 6v6l4 2"/>',
    warn: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/> <path d="M12 9v4"/> <path d="M12 17h.01"/>',
    calendar: '<path d="M8 2v3"/> <path d="M16 2v3"/> <rect x="3" y="3" width="18" height="18" rx="2"/> <path d="M3 9h18"/>',
    heart: '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
    gift: '<path d="M12 7v14"/> <path d="M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/> <path d="M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5"/> <rect x="3" y="7" width="18" height="4" rx="1"/>',
    popout: '<path d="M15 3h6v6"/> <path d="M10 14 21 3"/> <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    more: '<circle cx="12" cy="12" r="1"/> <circle cx="12" cy="5" r="1"/> <circle cx="12" cy="19" r="1"/>',
    info: '<circle cx="12" cy="12" r="10"/> <path d="M12 16v-4"/> <path d="M12 8h.01"/>',
    flame: '<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/>',
    star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
    giftfill: '<path d="M12 7v14"/> <path d="M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/> <path d="M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5"/> <rect x="3" y="7" width="18" height="4" rx="1"/>',
    gem: '<path d="M10.5 3 8 9l4 13 4-13-2.5-6"/> <path d="M17 3a2 2 0 0 1 1.6.8l3 4a2 2 0 0 1 .013 2.382l-7.99 10.986a2 2 0 0 1-3.247 0l-7.99-10.986A2 2 0 0 1 2.4 7.8l2.998-3.997A2 2 0 0 1 7 3z"/> <path d="M2 9h20"/>',
    crown: '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/> <path d="M5 21h14"/>',
    heartfill: '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
    chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/> <path d="M18 17V9"/> <path d="M13 17V5"/> <path d="M8 17v-3"/>',
    pinline: '<path d="M12 17v5"/> <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
    megaphone: '<path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/> <path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"/> <path d="M8 6v8"/>',
    sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/> <path d="M20 3v4"/> <path d="M22 5h-4"/>',
    quick: '<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/> <path d="M7 11h10"/> <path d="M7 15h6"/> <path d="M7 7h8"/>',
    pin: '<path d="M12 17v5"/> <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
  };
  // Solid glyphs for the event banners' round badges, in the same style as the dock's sword,
  // hammer and camera: white shapes, filled, on a disc in the kind's color.
  const GLYPH = {
    flame: '<path d="M12 2c1 3.6 4.6 5.6 4.6 9.6 0 .9-.2 1.7-.6 2.4.9-.5 1.6-1.3 2-2.2.9 1.2 1.4 2.6 1.4 4.1C19.4 20 16.1 22 12 22s-7.4-2-7.4-6.1c0-3 2-4.7 3.3-6.4C9.5 7.6 10.6 5.3 12 2z"/>',
    star: '<path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z"/>',
    crown: '<path d="M3 7.5l4.6 3.8L12 4l4.4 7.3L21 7.5l-2.1 9.5H5.1z"/><rect x="5" y="18.6" width="14" height="2.4" rx="1.2"/>',
    giftfill: '<rect x="2.8" y="8" width="8.4" height="4" rx="1"/><rect x="12.8" y="8" width="8.4" height="4" rx="1"/><rect x="4" y="13.4" width="7.2" height="7.8" rx="1.4"/><rect x="12.8" y="13.4" width="7.2" height="7.8" rx="1.4"/><path d="M11.4 7.4C9.8 4.2 6 3.6 5.8 5.8 5.6 7.6 8.6 7.9 11.4 7.4zM12.6 7.4c1.6-3.2 5.4-3.8 5.6-1.6.2 1.8-2.8 2.1-5.6 1.6z"/>',
    gem: '<path d="M7 3.2h10l4.8 5.6L12 21.2 2.2 8.8z"/><path d="M2.6 9h18.8" stroke="rgba(0,0,0,0.28)" stroke-width="1.2"/><path d="M8.6 3.6L12 21M15.4 3.6L12 21" stroke="rgba(0,0,0,0.18)" stroke-width="1"/>',
    heartfill: '<path d="M12 20.6l-1.3-1.2C5.6 14.8 2.4 11.9 2.4 8.4 2.4 5.6 4.6 3.4 7.4 3.4c1.6 0 3.1.7 4.6 2.1 1.5-1.4 3-2.1 4.6-2.1 2.8 0 5 2.2 5 5 0 3.5-3.2 6.4-8.3 11z"/>',
    sparkles: '<path d="M10.5 3l1.9 5.6L18 10.5l-5.6 1.9-1.9 5.6-1.9-5.6L3 10.5l5.6-1.9z"/><path d="M18.5 13.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"/>',
    megaphone: '<path d="M3 10.2c0-1 .8-1.8 1.8-1.8H8l8.6-4.6c.7-.4 1.4.1 1.4.9v14.6c0 .8-.7 1.3-1.4.9L8 15.6H4.8c-1 0-1.8-.8-1.8-1.8z"/><path d="M8.2 16.2l1.5 4.2c.2.6-.2 1.1-.8 1.1H7.6c-.4 0-.8-.3-.9-.7l-1.3-4.6z"/><rect x="19.6" y="10" width="2.4" height="4" rx="1.2"/>',
    // The text box's two buttons, solid, with the details cut out of the shape.
    smile: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM8.4 7.7a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2zM15.6 7.7a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2zM6.8 13.4h10.4a5.3 5.3 0 0 1-10.4 0z"/>',
    bubble: '<path fill-rule="evenodd" d="M5 3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-6.2l-4.2 3.6c-.6.5-1.6.1-1.6-.8V18H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM7.5 7.2a1 1 0 0 0 0 2h9a1 1 0 0 0 0-2zM7.5 11.6a1 1 0 0 0 0 2h5.5a1 1 0 0 0 0-2z"/>',
    raid: '<path d="M3 11.2L20.6 3.4c.6-.3 1.2.3.9.9L13.8 21c-.3.7-1.3.6-1.5-.1l-1.9-6.4-6.4-1.9c-.7-.2-.8-1.2-.1-1.5z"/>',
  };
  // 8-bit outline versions of the event icons (made from the line icons above on a 16-pixel
  // grid), to match the StreamSpace site: outlined, pixelated, drawn in the event's color.
  // The bits gem, the same everywhere bits show (cheers, bits badges): a faceted purple gem,
  // a point on top, wide in the middle, four facets from dark to light.
  const gem = (h) => `<svg class="oc-gem" viewBox="0 0 20 24" width="${Math.round(h * 20 / 24)}" height="${h}" aria-hidden="true"><path d="M10 0 0 16 10 8.8z" fill="#7b2cf0"/><path d="M10 0 10 8.8 20 16z" fill="#a47ef4"/><path d="M0 16 10 8.8 10 24z" fill="#a78bf8"/><path d="M10 8.8 20 16 10 24z" fill="#cbbcfd"/></svg>`;
  const PIXEL = {
    flame: "M6 2h3v1h-3zM6 3h3v1h-3zM6 4h1v1h-1zM8 4h2v1h-2zM6 5h1v1h-1zM9 5h2v1h-2zM6 6h2v1h-2zM10 6h2v1h-2zM6 7h2v1h-2zM11 7h2v1h-2zM3 8h2v1h-2zM6 8h2v1h-2zM12 8h1v1h-1zM3 9h4v1h-4zM12 9h1v1h-1zM3 10h1v1h-1zM12 10h1v1h-1zM3 11h1v1h-1zM12 11h1v1h-1zM3 12h2v1h-2zM11 12h2v1h-2zM4 13h2v1h-2zM10 13h2v1h-2zM5 14h6v1h-6z",
    star: "M7 1h2v1h-2zM6 2h4v1h-4zM6 3h4v1h-4zM5 4h2v1h-2zM9 4h2v1h-2zM1 5h5v1h-5zM10 5h5v1h-5zM1 6h2v1h-2zM13 6h2v1h-2zM1 7h2v1h-2zM13 7h2v1h-2zM2 8h2v1h-2zM12 8h2v1h-2zM3 9h2v1h-2zM11 9h2v1h-2zM4 10h1v1h-1zM11 10h1v1h-1zM3 11h2v1h-2zM11 11h2v1h-2zM3 12h2v1h-2zM6 12h4v1h-4zM11 12h2v1h-2zM3 13h4v1h-4zM9 13h4v1h-4zM3 14h2v1h-2zM11 14h2v1h-2z",
    crown: "M7 1h2v1h-2zM7 2h2v1h-2zM1 3h2v1h-2zM6 3h4v1h-4zM13 3h2v1h-2zM1 4h3v1h-3zM6 4h1v1h-1zM9 4h1v1h-1zM12 4h3v1h-3zM1 5h6v1h-6zM9 5h6v1h-6zM1 6h2v1h-2zM4 6h2v1h-2zM10 6h2v1h-2zM13 6h2v1h-2zM2 7h1v1h-1zM13 7h1v1h-1zM2 8h1v1h-1zM13 8h1v1h-1zM2 9h2v1h-2zM12 9h2v1h-2zM2 10h2v1h-2zM12 10h2v1h-2zM3 11h10v1h-10zM3 13h10v1h-10zM3 14h10v1h-10z",
    giftfill: "M3 1h4v1h-4zM9 1h4v1h-4zM3 2h1v1h-1zM6 2h4v1h-4zM12 2h1v1h-1zM3 3h1v1h-1zM7 3h2v1h-2zM12 3h1v1h-1zM2 4h12v1h-12zM1 5h2v1h-2zM7 5h2v1h-2zM13 5h2v1h-2zM1 6h2v1h-2zM7 6h2v1h-2zM13 6h2v1h-2zM2 7h12v1h-12zM2 8h1v1h-1zM7 8h2v1h-2zM13 8h1v1h-1zM2 9h1v1h-1zM7 9h2v1h-2zM13 9h1v1h-1zM2 10h1v1h-1zM7 10h2v1h-2zM13 10h1v1h-1zM2 11h1v1h-1zM7 11h2v1h-2zM13 11h1v1h-1zM2 12h1v1h-1zM7 12h2v1h-2zM13 12h1v1h-1zM2 13h12v1h-12zM3 14h10v1h-10z",
    gem: "M4 1h8v1h-8zM3 2h10v1h-10zM2 3h2v1h-2zM6 3h1v1h-1zM9 3h1v1h-1zM12 3h2v1h-2zM1 4h2v1h-2zM5 4h2v1h-2zM9 4h2v1h-2zM13 4h2v1h-2zM1 5h14v1h-14zM1 6h14v1h-14zM1 7h2v1h-2zM5 7h2v1h-2zM9 7h2v1h-2zM13 7h2v1h-2zM2 8h2v1h-2zM5 8h2v1h-2zM9 8h2v1h-2zM12 8h2v1h-2zM3 9h1v1h-1zM6 9h1v1h-1zM9 9h1v1h-1zM12 9h1v1h-1zM3 10h2v1h-2zM6 10h4v1h-4zM11 10h2v1h-2zM4 11h8v1h-8zM5 12h6v1h-6zM6 13h4v1h-4zM6 14h4v1h-4z",
    heartfill: "M3 2h4v1h-4zM9 2h4v1h-4zM2 3h3v1h-3zM6 3h4v1h-4zM12 3h2v1h-2zM1 4h2v1h-2zM7 4h2v1h-2zM13 4h2v1h-2zM1 5h1v1h-1zM14 5h1v1h-1zM1 6h1v1h-1zM14 6h1v1h-1zM1 7h1v1h-1zM14 7h1v1h-1zM1 8h2v1h-2zM13 8h2v1h-2zM2 9h2v1h-2zM12 9h2v1h-2zM3 10h2v1h-2zM11 10h2v1h-2zM4 11h2v1h-2zM10 11h2v1h-2zM5 12h2v1h-2zM9 12h2v1h-2zM6 13h4v1h-4zM7 14h2v1h-2z",
    sparkles: "M7 1h2v1h-2zM13 1h1v1h-1zM7 2h2v1h-2zM12 2h2v1h-2zM6 3h4v1h-4zM11 3h4v1h-4zM6 4h4v1h-4zM13 4h1v1h-1zM6 5h1v1h-1zM9 5h1v1h-1zM3 6h4v1h-4zM9 6h4v1h-4zM1 7h4v1h-4zM11 7h4v1h-4zM1 8h4v1h-4zM11 8h4v1h-4zM3 9h4v1h-4zM9 9h4v1h-4zM6 10h1v1h-1zM9 10h1v1h-1zM6 11h4v1h-4zM6 12h4v1h-4zM7 13h2v1h-2zM7 14h2v1h-2z",
    megaphone: "M13 1h1v1h-1zM11 2h4v1h-4zM2 3h10v1h-10zM13 3h2v1h-2zM1 4h9v1h-9zM13 4h2v1h-2zM1 5h2v1h-2zM5 5h1v1h-1zM13 5h2v1h-2zM1 6h2v1h-2zM5 6h1v1h-1zM13 6h2v1h-2zM1 7h2v1h-2zM5 7h1v1h-1zM13 7h2v1h-2zM1 8h2v1h-2zM4 8h2v1h-2zM13 8h2v1h-2zM2 9h10v1h-10zM13 9h2v1h-2zM3 10h2v1h-2zM6 10h2v1h-2zM10 10h5v1h-5zM4 11h1v1h-1zM6 11h2v1h-2zM12 11h2v1h-2zM4 12h2v1h-2zM7 12h2v1h-2zM4 13h2v1h-2zM7 13h2v1h-2zM5 14h3v1h-3z",
    pin: "M4 1h8v1h-8zM3 2h2v1h-2zM11 2h2v1h-2zM3 3h3v1h-3zM10 3h3v1h-3zM4 4h3v1h-3zM9 4h3v1h-3zM5 5h2v1h-2zM9 5h2v1h-2zM5 6h2v1h-2zM9 6h2v1h-2zM5 7h2v1h-2zM9 7h2v1h-2zM4 8h2v1h-2zM10 8h2v1h-2zM3 9h2v1h-2zM11 9h2v1h-2zM3 10h1v1h-1zM12 10h1v1h-1zM3 11h10v1h-10zM7 12h2v1h-2zM7 13h2v1h-2zM7 14h2v1h-2z",
    chart: "M1 2h2v1h-2zM1 3h2v1h-2zM8 3h1v1h-1zM1 4h2v1h-2zM8 4h1v1h-1zM1 5h2v1h-2zM8 5h1v1h-1zM1 6h2v1h-2zM8 6h1v1h-1zM11 6h2v1h-2zM1 7h2v1h-2zM8 7h1v1h-1zM11 7h2v1h-2zM1 8h2v1h-2zM8 8h1v1h-1zM11 8h2v1h-2zM1 9h2v1h-2zM5 9h1v1h-1zM8 9h1v1h-1zM11 9h2v1h-2zM1 10h2v1h-2zM5 10h1v1h-1zM8 10h1v1h-1zM11 10h2v1h-2zM1 11h2v1h-2zM5 11h1v1h-1zM8 11h1v1h-1zM11 11h2v1h-2zM1 12h2v1h-2zM1 13h13v1h-13zM2 14h12v1h-12z",
    raid: "M12 1h3v1h-3zM9 2h6v1h-6zM6 3h9v1h-9zM3 4h5v1h-5zM10 4h4v1h-4zM1 5h4v1h-4zM9 5h5v1h-5zM1 6h3v1h-3zM8 6h3v1h-3zM12 6h2v1h-2zM3 7h7v1h-7zM12 7h1v1h-1zM5 8h4v1h-4zM11 8h2v1h-2zM7 9h2v1h-2zM11 9h2v1h-2zM7 10h2v1h-2zM11 10h1v1h-1zM8 11h1v1h-1zM10 11h2v1h-2zM8 12h4v1h-4zM9 13h2v1h-2zM9 14h2v1h-2z",
  };
  const pixel = (name, size = 18) =>
    PIXEL[name] ? `<svg viewBox="0 0 16 16" width="${size}" height="${size}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${PIXEL[name]}"/></svg>` : glyph(name, size);
  // White or dark words, whichever reads better on a color ("#rrggbb").
  const inkFor = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#18181b" : "#eef6ff";
  };
  // A note bubble's words: white, unless the name color itself is light (yellow, spring
  // green, pale colors). Only then dark, so mid colors like blue or purple stay white.
  const noteInk = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#18181b" : "#eef6ff";
  };
  // A color white words read on (Alex, 2026-12-20): the color itself when white already
  // reads on it, otherwise the same color darkened step by step until it does (4.5:1).
  const underWhite = (hex) => {
    let [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const lum = () => {
      const [R, G, B] = [r, g, b].map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * R + 0.7152 * G + 0.0722 * B;
    };
    for (let i = 0; i < 40 && 1.05 / (lum() + 0.05) < 4.5; i++) [r, g, b] = [r, g, b].map((v) => Math.round(v * 0.92));
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  };
  const glyph = (name, size = 18) =>
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="currentColor">${GLYPH[name] || ICON[name]}</svg>`;
  const icon = (name, size = 15) =>
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;
  // Twitch's channel-points mark, for redemptions and highlighted messages.
  const POINTS = '<svg viewBox="0 0 20 20" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M10 2a8 8 0 1 0 8 8h-2.5A5.5 5.5 0 1 1 10 4.5z"/><path fill="currentColor" d="M12 3.3a7 7 0 0 1 4.7 4.7H12z"/></svg>';
  function iconButton(className, name, onClick, title) {
    const b = button(className, "", onClick, title);
    b.innerHTML = icon(name);
    b.setAttribute("aria-label", title);
    return b;
  }

  function start(host) {
    const { me, channel, urls } = host;
    const setting = (key) => (host.setting ? host.setting(key, true) !== false : true); // the gear's switches, on unless switched off
    let stopped = false;
    let failed = false;
    let ready = false;
    let lastOk = Date.now();
    let lastTick = Date.now();
    let broadcasterId = host.channelId || "";
    let isMod = channel === me.login;
    let socket = null;
    let moving = false; // Twitch asked us to move to a new connection, and it's on its way
    let retryTimer = 0;
    let everConnected = false;
    let lostAt = 0;
    let sendFailures = 0;
    let errors = [];
    let replyTo = null;
    const timers = [];

    // ----- What's on screen ------------------------------------------------------------
    const root = el("div", `oc${isMod ? " oc--mod" : ""}`);
    const bar = el("div", "oc-bar");
    const statusEl = el("span", "oc-status oc-status--wait", "Connecting…");
    const twitchBtn = button("oc-link", "Use Twitch chat", () => host.onChoose?.(), "Switch to Twitch's own chat");
    const marksBtn = button("oc-marks", "", () => openFind("marks"), "Your bookmarks: pick one to jump back to it");
    marksBtn.hidden = true;
    // Find in chat: the magnifier beside the message box opens this box right above it (Alex,
    // 2026-12-28; it was a tiny one in the bar on top).
    const findForm = el("form", "oc-findbox");
    findForm.hidden = true;
    const findInput = el("input", "oc-findbox__input");
    Object.assign(findInput, { type: "search", maxLength: 60, placeholder: "Find a name or words", autocomplete: "off", spellcheck: false, name: "sbs-chat-find" });
    findInput.setAttribute("data-1p-ignore", "");
    findInput.setAttribute("data-lpignore", "true");
    const findCount = el("span", "oc-findbox__count");
    findForm.append(findInput, findCount, button("oc-findbox__close", "×", () => closeFind(), "Stop finding: show all of chat"));
    bar.append(statusEl, marksBtn, twitchBtn);
    const heldEl = el("div", "oc-held");
    heldEl.hidden = true;
    const listWrap = el("div", "oc-listwrap");
    const list = el("div", "oc-list");
    const moreBtn = button("oc-more", "More messages below", () => {
      follow = true;
      holdUntil = 0;
      toBottom();
    });
    moreBtn.hidden = true;
    const moreText = el("span", "oc-more__text"); // only the words take clicks, not the fade round them
    moreBtn.replaceChildren(moreText);
    const card = el("div", "oc-card");
    card.hidden = true;
    const findList = el("div", "oc-findlist"); // names matching what's typed in the find box
    findList.hidden = true;
    listWrap.append(list, moreBtn, findList, card);
    const noteEl = el("div", "oc-note");
    noteEl.hidden = true;
    const replyEl = el("div", "oc-replying");
    replyEl.hidden = true;
    const picker = el("div", "oc-picker");
    picker.hidden = true;
    const composer = el("form", "oc-send");
    const input = window.sbsGrowBox(el("textarea", "oc-input"), false); // grows with the words (dock.js); Enter is below
    Object.assign(input, { maxLength: 500, placeholder: "Send a message", autocomplete: "off", spellcheck: true, name: "sbs-chat-message" });
    input.setAttribute("data-1p-ignore", "");
    input.setAttribute("data-lpignore", "true");
    // The buttons beside the box: small and filled in (dock.js, SOLID_ICON), or
    // thin lines where that isn't drawn (Alex, 2026-12-28).
    const boxButton = (name, onClick, title) => {
      const b = button("oc-emotebtn", "", onClick, title);
      b.innerHTML = window.sbsSolidIcon?.(name) || icon(name, 20);
      b.setAttribute("aria-label", title);
      return b;
    };
    const pickBtn = boxButton("emotes", () => togglePicker(), "Emotes");
    // Quick messages: things the streamer types a lot (commands, the Discord link, !so @),
    // saved here and put in the box with one click (see "Quick messages" below).
    const qmBtn = boxButton("quick", () => toggleQuick(), "Quick messages: commands, links and things you type a lot");
    const findBtn = boxButton("search", () => (finding ? closeFind() : openFind()), "Find what someone said");
    const qmPanel = el("div", "oc-qm");
    qmPanel.hidden = true;
    composer.append(input, findBtn, qmBtn, pickBtn);
    // Names to pick while typing @, like Twitch's own chat box (see "@ names" below).
    const mentionEl = el("div", "oc-mention");
    mentionEl.hidden = true;
    // Twitch's cards at the top of chat: the pinned message, gift bombs, hype trains, polls
    // and predictions (see "Top of chat" below).
    const topEl = el("div", "oc-top");
    topEl.hidden = true;
    // Warn takes a reason, which the person sees: asked for here, above the message box.
    const warnEl = el("form", "oc-warnbox");
    warnEl.hidden = true;
    // Mods' questions still waiting, once they've scrolled up out of sight (modLine below).
    const stuckEl = el("div", "oc-stuck");
    stuckEl.hidden = true;
    // The ad break timer (dock.js draws it, like Twitch's): above everything else in the chat.
    const adSlot = el("div", "oc-adslot");
    // A raid whose card has scrolled away: one slim line, for a moment (raidGone below).
    const raidSlot = el("div", "oc-raidslot");
    root.append(bar, adSlot, raidSlot, heldEl, topEl, stuckEl, listWrap, findForm, noteEl, warnEl, replyEl, picker, qmPanel, mentionEl, composer);
    host.box.append(root);

    function setStatus(text, kind) {
      statusEl.textContent = text;
      statusEl.className = `oc-status oc-status--${kind}`;
    }

    let noteTimer = 0;
    function note(text, ms = 6000) {
      noteEl.textContent = text;
      noteEl.hidden = false;
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => (noteEl.hidden = true), ms);
    }

    // ----- Failing over ----------------------------------------------------------------
    function fail(reason) {
      if (failed || stopped) return;
      failed = true;
      try {
        host.onFail(reason);
      } catch {}
    }

    // One odd message shouldn't lose the chat, but repeated errors mean the code here is
    // wrong about something, so hand over.
    function codeError(err) {
      console.warn("Custom chat:", err);
      const now = Date.now();
      errors = errors.filter((t) => now - t < 60000);
      errors.push(now);
      if (errors.length >= ERRORS_ALLOWED) fail("it kept hitting errors");
    }
    const onPageError = (e) => {
      if (String(e.filename || "").includes("ownchat.js")) codeError(e.message);
    };
    addEventListener("error", onPageError);

    // ----- Talking to Twitch -----------------------------------------------------------
    async function api(path, options = {}) {
      const r = await fetch(urls.helix + path, {
        ...options,
        headers: { Authorization: `Bearer ${host.token()}`, "Client-Id": host.clientId, ...(options.body ? { "Content-Type": "application/json" } : {}) },
      });
      // A moment later, so whoever asked can first put back what was being sent (a typed
      // message was lost when the switch to Twitch chat happened in the middle of sending).
      if (r.status === 401) setTimeout(() => fail("the Twitch sign-in ended"), 0);
      return r;
    }

    async function why(r, fallback) {
      try {
        return (await r.json()).message || fallback;
      } catch {
        return fallback;
      }
    }

    // ----- Connection ------------------------------------------------------------------
    function connect(url, swapping) {
      if (stopped) return;
      let ws;
      try {
        ws = new WebSocket(url);
      } catch (err) {
        return fail("it couldn't reach Twitch");
      }
      const old = socket;
      if (swapping) moving = true;
      else socket = ws;
      ws.onmessage = (e) => {
        if (stopped) return;
        let m;
        try {
          m = JSON.parse(e.data);
        } catch (err) {
          return codeError(err);
        }
        const type = m.metadata?.message_type;
        if (type === "session_welcome") {
          if (swapping) {
            // Twitch moved us: the new connection already has everything, so drop the old.
            socket = ws;
            swapping = false;
            moving = false;
            lastOk = Date.now();
            if (old) {
              old.onclose = null;
              old.close();
            }
          } else {
            lastOk = Date.now();
            subscribe(m.payload.session.id);
          }
          return;
        }
        if (ws !== socket) return;
        lastOk = Date.now();
        if (type === "session_reconnect") connect(m.payload.session.reconnect_url, true);
        else if (type === "revocation") fail("Twitch withdrew permission");
        else if (type === "notification") {
          try {
            gotEvent(m.payload.subscription.type, m.payload.event);
          } catch (err) {
            codeError(err);
          }
        }
      };
      ws.onclose = () => {
        if (stopped) return;
        if (swapping) moving = false; // the new connection failed before it started
        else if (ws !== socket || moving) return; // the old one can close before the new one says hello
        setStatus("Reconnecting…", "retry");
        lostAt = lostAt || Date.now();
        clearTimeout(retryTimer);
        // The watchdog below decides when this has gone on too long.
        retryTimer = setTimeout(() => connect(`${urls.eventsub}?keepalive_timeout_seconds=${KEEPALIVE_S}`), 2000);
      };
    }

    async function subscribe(session) {
      const asMe = { broadcaster_user_id: broadcasterId, user_id: me.id };
      const asMod = { broadcaster_user_id: broadcasterId, moderator_user_id: me.id };
      const chat = ["channel.chat.message", "channel.chat.notification", "channel.chat.clear", "channel.chat.clear_user_messages", "channel.chat.message_delete"];
      const add = async (type, version, condition) => {
        const r = await api("/eventsub/subscriptions", { method: "POST", body: JSON.stringify({ type, version, condition, transport: { method: "websocket", session_id: session } }) });
        return r.ok || r.status === 409; // 409: already there
      };
      try {
        const got = await Promise.all(chat.map((type) => add(type, "1", asMe)));
        if (got.includes(false)) return fail("Twitch refused a chat connection");
        // AutoMod holds are the part that could go missing silently, so on your own
        // channel not getting them means this chat isn't safe to rely on. On someone
        // else's, being refused just means you aren't a mod there.
        const mod = await Promise.all(["automod.message.hold", "automod.message.update"].map((type) => add(type, "2", asMod)));
        if (mod.includes(false)) {
          if (channel === me.login) return fail("Twitch refused AutoMod holds");
          isMod = false;
        } else isMod = true;
      } catch (err) {
        return fail("it couldn't reach Twitch");
      }
      // Nice to have, so a refusal (a permission not given, or not your channel) is fine.
      const extra = async (type, versions, condition) => {
        for (const version of versions) {
          try {
            const r = await fetch(urls.helix + "/eventsub/subscriptions", {
              method: "POST",
              headers: { Authorization: `Bearer ${host.token()}`, "Client-Id": host.clientId, "Content-Type": "application/json" },
              body: JSON.stringify({ type, version, condition, transport: { method: "websocket", session_id: session } }),
            });
            if (r.ok || r.status === 409) return true;
          } catch {}
        }
        return false;
      };
      if (isMod) ["channel.warning.send", "channel.warning.acknowledge"].forEach((type) => extra(type, ["1"], asMod));
      if (channel === me.login) {
        const own = { broadcaster_user_id: broadcasterId };
        ["channel.hype_train.begin", "channel.hype_train.progress", "channel.hype_train.end"].forEach((type) => extra(type, ["2", "1"], own));
        extra("channel.channel_points_custom_reward_redemption.add", ["1"], own).then((ok) => (redemptionsOn = ok));
        extra("channel.channel_points_custom_reward_redemption.update", ["1"], own); // refunded or done elsewhere (Mod tools)
        extra("channel.chat_settings.update", ["1"], asMe); // chat modes (Mod tools)
        extra("channel.raid", ["1"], { from_broadcaster_user_id: broadcasterId }); // a raid out went (Mod tools)
        extra("channel.ad_break.begin", ["1"], own); // an ad break started (the ad timer)
        extra("channel.follow", ["2"], asMod); // a new follow: the dock's stream numbers and report
        extra("channel.bits.use", ["1"], own).then((ok) => (powersOn = ok)); // Power-ups, for the report
        extra("channel.moderate", ["2"], asMod); // the mod log (Mod tools)
        ["channel.shield_mode.begin", "channel.shield_mode.end"].forEach((type) => extra(type, ["1"], asMod)); // Shield Mode going on or off (Mod tools)
        extra("channel.channel_points_automatic_reward_redemption.add", ["2", "1"], own);
        ["channel.poll.begin", "channel.poll.progress", "channel.poll.end", "channel.prediction.begin", "channel.prediction.progress", "channel.prediction.lock", "channel.prediction.end"].forEach((type) => extra(type, ["1"], own));
      }
      if (stopped || failed) return;
      if (everConnected && lostAt) {
        const secs = Math.round((Date.now() - lostAt) / 1000);
        addSystem(`Reconnected. Messages from the last ${Math.max(1, secs)} seconds may be missing.`);
      }
      // First connect: say so in the chat, as Twitch's own chat does, so a quiet chat
      // doesn't look like it's still loading.
      if (!everConnected) addSystem(`Welcome to ${channel}'s chat room!`);
      lostAt = 0;
      everConnected = true;
      ready = true;
      root.classList.toggle("oc--mod", isMod); // the mod icons before names
      setStatus(isMod ? "Custom chat" : "Custom chat (not a mod here)", "ok");
      checkPin();
    }

    // Is this connection really getting chat? dock.js keeps a separate anonymous
    // connection, and tells us who it saw talk. If several people's lines show there and
    // nothing's arrived here, messages have stopped even though the connection looks fine.
    // It takes a few people, because Twitch can hide some people (like anyone you've
    // blocked) from this connection on purpose.
    const ircWaiting = []; // { login, at }
    const seenHere = new Map(); // login -> { n: lines this connection saw first, at: when }
    let lastHere = Date.now();
    function ircSaw(login) {
      if (!ready) return;
      // Counted, not just marked: two lines from one person seen here first are two lines,
      // or the second would look missing and could switch chat over for no reason.
      const s = seenHere.get(login);
      if (s && Date.now() - s.at < 60000) {
        if (--s.n <= 0) seenHere.delete(login);
        return;
      }
      if (s) seenHere.delete(login);
      ircWaiting.push({ login, at: Date.now() });
    }
    function sawHere(login) {
      lastHere = Date.now();
      const i = ircWaiting.findIndex((w) => w.login === login);
      if (i >= 0) ircWaiting.splice(i, 1);
      else {
        seenHere.set(login, { n: Math.min((seenHere.get(login)?.n || 0) + 1, 50), at: Date.now() });
        if (seenHere.size > 5000) seenHere.clear();
      }
    }

    timers.push(setInterval(() => {
      const now = Date.now();
      // A long gap between ticks means the computer slept; that isn't chat failing.
      if (now - lastTick > 20000) {
        lastOk = now;
        lastHere = now;
        ircWaiting.length = 0;
      }
      lastTick = now;
      if (now - lastOk > SILENCE_MS) return fail("the connection to Twitch stopped");
      while (ircWaiting.length && now - ircWaiting[0].at > 120000) ircWaiting.shift();
      const late = ircWaiting.filter((w) => now - w.at > IRC_LAG_MS);
      if (late.length >= 3 && new Set(late.map((w) => w.login)).size >= 2 && now - lastHere > IRC_LAG_MS) fail("messages stopped arriving");
    }, 2000));

    // Twitch asks apps to check their sign-in hourly.
    timers.push(setInterval(async () => {
      try {
        const r = await fetch(urls.validate, { headers: { Authorization: `OAuth ${host.token()}` } });
        if (r.status === 401) fail("the Twitch sign-in ended");
      } catch {}
    }, 60 * 60 * 1000));

    // ----- Emotes and badges -----------------------------------------------------------
    const badges = new Map(); // "set/version" -> { url, title }
    const otherEmotes = new Map(); // name -> picture (7TV, BTTV, FFZ)
    const myEmotes = new Map(); // name -> picture (what you can send)
    const channelEmotes = new Set(); // names of the ones that belong to this channel

    const twitchEmoteUrl = (e) => `https://static-cdn.jtvnw.net/emoticons/v2/${encodeURIComponent(e.id)}/${(e.format || []).includes("animated") ? "animated" : "static"}/dark/1.0`;

    async function loadBadges() {
      for (const path of ["/chat/badges/global", `/chat/badges?broadcaster_id=${broadcasterId}`]) {
        try {
          const j = await (await api(path)).json();
          for (const set of j.data || []) for (const v of set.versions || []) badges.set(`${set.set_id}/${v.id}`, { url: v.image_url_1x, big: v.image_url_2x, huge: v.image_url_4x, title: v.title || set.set_id });
        } catch {}
      }
    }

    // Each one is a service of its own and any can be down: the emote then just reads as
    // its name, the same as it does without them.
    async function loadOtherEmotes() {
      if (!urls.otherEmotes) return;
      let ofChannel = false; // the everyone-has-them sets first, then this channel's own
      const add = (name, url) => {
        if (!name) return;
        otherEmotes.set(name, url);
        if (ofChannel) channelEmotes.add(name);
      };
      const seven = (set) => (set?.emotes || []).forEach((e) => add(e.name, `https://cdn.7tv.app/emote/${encodeURIComponent(e.id)}/1x.webp`));
      const bttv = (list) => (list || []).forEach((e) => add(e.code, `https://cdn.betterttv.net/emote/${encodeURIComponent(e.id)}/1x`));
      // FFZ: the biggest copy each emote has (not all have bigger ones), shrunk to fit.
      const ffz = (sets) => Object.values(sets || {}).forEach((s) => (s.emoticons || []).forEach((e) => {
        const size = ["4", "2"].find((k) => e.urls?.[k]) || "1";
        add(e.name, `https://cdn.frankerfacez.com/emote/${encodeURIComponent(e.id)}/${size}`);
      }));
      const load = (url, use) => fetch(url).then((r) => (r.ok ? r.json() : null)).then((j) => j && use(j)).catch(() => {});
      await Promise.all([
        load(`https://7tv.io/v3/emote-sets/global`, seven),
        load(`https://api.betterttv.net/3/cached/emotes/global`, bttv),
        load(`https://api.frankerfacez.com/v1/set/global`, (j) => ffz(j.sets)),
      ]);
      ofChannel = true;
      await Promise.all([
        load(`https://7tv.io/v3/users/twitch/${broadcasterId}`, (j) => seven(j.emote_set)),
        load(`https://api.betterttv.net/3/cached/users/twitch/${broadcasterId}`, (j) => {
          bttv(j.channelEmotes);
          bttv(j.sharedEmotes);
        }),
        load(`https://api.frankerfacez.com/v1/room/id/${broadcasterId}`, (j) => ffz(j.sets)),
      ]);
      redrawPicker();
    }

    async function loadMyEmotes() {
      let after = "";
      try {
        for (let page = 0; page < 10; page++) {
          const j = await (await api(`/chat/emotes/user?user_id=${me.id}&broadcaster_id=${broadcasterId}${after ? `&after=${encodeURIComponent(after)}` : ""}`)).json();
          for (const e of j.data || []) {
            myEmotes.set(e.name, twitchEmoteUrl(e));
            if (e.owner_id && e.owner_id === broadcasterId) channelEmotes.add(e.name);
          }
          after = j.pagination?.cursor;
          if (!after) break;
        }
      } catch {}
      redrawPicker();
    }

    // Every emote service has bigger copies: the screen picks the sharpest it needs (a Mac's
    // screen shows twice the pixels), and giant emotes take the biggest.
    function sharper(url) {
      const u = String(url);
      const swap = (re, sizes) => (re.test(u) ? sizes.map(([to, x]) => `${u.replace(re, to)} ${x}x`) : []);
      const list = [
        ...swap(/\/1\.0$/, [["/2.0", 2], ["/3.0", 3]]), // Twitch
        ...swap(/\/1x\.webp$/, [["/2x.webp", 2], ["/4x.webp", 4]]), // 7TV
        ...swap(/(betterttv\.net\/emote\/[^/]+)\/1x$/, [["$1/2x", 2], ["$1/3x", 3]]), // BTTV
      ];
      return { srcset: list.join(", "), biggest: list.length ? list[list.length - 1].replace(/ \d+x$/, "") : u };
    }
    function picture(url, name) {
      const img = el("img", "oc-emote");
      img.src = url;
      const sharp = sharper(url);
      if (sharp.srcset) img.srcset = `${url} 1x, ${sharp.srcset}`;
      img.dataset.biggest = sharp.biggest;
      img.alt = name;
      img.title = name;
      img.loading = "lazy";
      return img;
    }

    // Plain words, with other services' emotes as pictures and web addresses as links.
    function drawWords(into, text) {
      let plain = "";
      const flush = () => {
        if (plain) into.append(plain);
        plain = "";
      };
      for (const part of String(text).split(/(\s+)/)) {
        if (otherEmotes.has(part)) {
          flush();
          into.append(picture(otherEmotes.get(part), part));
        } else if (/^https?:\/\/\S+$/i.test(part)) {
          flush();
          const a = el("a", "oc-url", part);
          a.href = part;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          into.append(a);
        } else plain += part;
      }
      flush();
    }

    function drawMessage(into, fragments, text) {
      const parts = fragments?.length ? fragments : [{ type: "text", text }];
      for (const f of parts) {
        if (f.type === "emote" && f.emote?.id) into.append(picture(twitchEmoteUrl(f.emote), f.text));
        else if (f.type === "mention") into.append(el("span", `oc-at${f.mention?.user_login === me.login ? " oc-at--me" : ""}`, f.text));
        else if (f.type === "cheermote") into.append(el("span", "oc-cheer", f.text));
        // A GIF (Twitch, July 2026: Tier 2 and 3 subs can send them): the moving picture
        // itself, from the address Twitch gives, untouched, as Twitch asks.
        else if (f.type === "gif" && (/^https:\/\//i.test(f.gif?.url || "") || String(f.gif?.url || "").startsWith(`${location.origin}/`))) {
          const img = el("img", "oc-gif");
          img.src = f.gif.url;
          img.alt = f.text || "GIF";
          img.title = f.text || "GIF";
          img.loading = "lazy";
          img.referrerPolicy = "no-referrer";
          // If it won't load, say what it was instead of leaving a broken picture.
          img.onerror = () => img.replaceWith(el("span", "oc-gif-gone", f.text ? `GIF: ${f.text}` : "GIF"));
          into.append(img);
        } else drawWords(into, f.text);
      }
    }

    // ----- Link previews ---------------------------------------------------------------
    // When someone posts a Twitch clip, a small card under their line shows the clip's
    // picture, title, channel, views and length, like Twitch's own clip cards. Any other
    // link gets the page's picture (its "featured image"), title and site. Click a card to
    // open it, as with the link itself.
    //
    // Everything is asked through the relay (relay/src/lookup.js), never fetched by this
    // page: whoever posts a link could otherwise see the streamer's address. Clips come from
    // Twitch's official API; pages are read by the relay, and their pictures pass through it
    // too. A clip's picture loads from Twitch, like every other Twitch picture here.
    //
    // A link's picture (not a clip's) stays blurred until pointed at: anyone can post any
    // link, and this dock might be on screen. Other twitch.tv links (channels, videos) get no
    // card: the relay only gets Twitch's generic "Twitch" page for those. One card per line,
    // for the first link that has one; a deleted line loses its card. Nothing is saved:
    // answers are kept in memory while the dock is open. The gear's "linkPreviews" switch
    // turns them off.
    const CLIP_LINK = /^https?:\/\/(?:(?:www\.|m\.)?twitch\.tv\/(?:[a-z0-9_]{2,25}\/)?clip\/|clips\.twitch\.tv\/(?:embed\?clip=)?)([A-Za-z0-9_-]{3,100})(?:[/?#&]|$)/i;
    const TWITCH_LINK = /^https?:\/\/([a-z0-9-]+\.)*twitch\.tv(\/|$)/i;
    const previewsAsked = new Map(); // "clip:Slug" or "link:url" -> Promise<facts | null>
    function askPreview(kind, key) {
      const k = `${kind}:${key}`;
      if (!previewsAsked.has(k)) {
        const q = kind === "clip" ? `id=${encodeURIComponent(key)}` : `url=${encodeURIComponent(key)}`;
        const p = urls.lookup
          ? fetch(`${urls.lookup}/${kind}?${q}`, { credentials: "omit", referrerPolicy: "no-referrer" }).then((r) => (r.ok ? r.json() : {})).then((j) => j?.data || null, () => null)
          : Promise.resolve(null);
        previewsAsked.set(k, p);
        if (previewsAsked.size > 500) previewsAsked.delete(previewsAsked.keys().next().value);
      }
      return previewsAsked.get(k);
    }
    const viewsText = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e4 ? Math.round(n / 1e3) + "K" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(n)) + (n === 1 ? " view" : " views");
    const clipLength = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    function previewCard(href, f, kind) {
      const c = el("a", `oc-preview${kind === "clip" ? " oc-preview--clip" : ""}`);
      c.href = href;
      c.target = "_blank";
      c.rel = "noopener noreferrer";
      c.referrerPolicy = "no-referrer";
      c.title = href;
      // The public demo: its links are pretend, so say what it would do.
      if (host.pretend) c.addEventListener("click", (e) => {
        e.preventDefault();
        note(`In the real chat this opens the ${kind === "clip" ? "clip" : "page"} in your browser.`);
      });
      if (f.picture) {
        const pic = el("span", "oc-preview__pic");
        const img = el("img");
        img.alt = "";
        img.referrerPolicy = "no-referrer";
        img.src = f.picture;
        img.addEventListener("error", () => pic.remove());
        pic.append(img);
        if (kind !== "clip") pic.classList.add("oc-preview__pic--hidden");
        if (kind === "clip" && f.seconds) pic.append(el("span", "oc-preview__len", clipLength(f.seconds)));
        c.append(pic);
      }
      const text = el("span", "oc-preview__text");
      text.append(el("span", "oc-preview__title", f.title || (kind === "clip" ? "Clip" : f.site || "Link")));
      if (kind === "clip") {
        text.append(el("span", "oc-preview__sub", [f.channel, viewsText(f.views || 0)].filter(Boolean).join(" · ")));
        if (f.clipper) text.append(el("span", "oc-preview__sub", `Clipped by ${f.clipper}`));
      } else {
        if (f.description) text.append(el("span", "oc-preview__desc", f.description));
        text.append(el("span", "oc-preview__sub", f.site || ""));
      }
      c.append(text);
      return c;
    }
    // Which link to preview: the first clip if there is one, else the first link that isn't
    // another Twitch page.
    async function addPreview(line, body) {
      if (!setting("linkPreviews")) return;
      const all = [...body.querySelectorAll("a.oc-url")].map((a) => a.href).filter((h) => /^https?:/i.test(h));
      let kind = "", key = "", href = "";
      for (const h of all) {
        const m = h.match(CLIP_LINK);
        if (m) {
          [kind, key, href] = ["clip", m[1], h];
          break;
        }
      }
      if (!kind) {
        href = all.find((h) => !TWITCH_LINK.test(h)) || "";
        if (!href) return;
        [kind, key] = ["link", href];
      }
      const f = await askPreview(kind, key);
      if (!f || stopped || line.querySelector(".oc-preview") || line.classList.contains("oc-line--gone")) return;
      line.append(previewCard(href, f, kind));
      if (line.isConnected && !held()) toBottom(); // the line just got taller
    }

    // ----- The list --------------------------------------------------------------------
    const byId = new Map(); // message id -> its line
    const known = new Set(); // Twitch can repeat itself, around reconnects especially
    let queue = [];
    let follow = true; // staying at the newest message
    let holdUntil = 0; // the mouse is over the chat
    let newCount = 0; // lines that came in while chat was paused
    let lastTop = 0;

    const held = () => !follow || Date.now() < holdUntil;
    // The button over the bottom of chat, like Twitch's: shows while you're scrolled up
    // (or new lines came in while the mouse held chat still), with how many are new.
    // The box under chat growing or shrinking: the newest line stays in sight.
    new ResizeObserver(() => !held() && toBottom()).observe(listWrap);
    function drawMore() {
      const show = !follow || (held() && newCount > 0);
      moreBtn.hidden = !show;
      if (show) moreText.textContent = newCount ? `\u25BC ${newCount > 99 ? "99+" : newCount} new ${newCount === 1 ? "message" : "messages"}` : "Chat paused \u00B7 back to newest";
    }
    function toBottom() {
      list.scrollTop = list.scrollHeight;
      lastTop = list.scrollTop;
      newCount = 0;
      moreBtn.hidden = true;
    }
    // Pausing works like Twitch: any scroll up pauses chat right away (so the next batch of
    // lines can't yank you back down mid-scroll), and scrolling back to the bottom resumes it.
    list.addEventListener("scroll", () => {
      const gap = list.scrollHeight - list.scrollTop - list.clientHeight;
      const goingUp = list.scrollTop < lastTop - 1;
      lastTop = list.scrollTop;
      if (goingUp && gap > 2) follow = false;
      else if (gap < 40) follow = true;
      if (follow && Date.now() >= holdUntil) {
        newCount = 0;
      }
      drawMore();
    }, { passive: true });
    // The wheel says "up" before the smooth scroll has moved anything, so pause on it now.
    list.addEventListener("wheel", (e) => {
      if (e.deltaY < 0 && list.scrollTop > 0) {
        follow = false;
        drawMore();
      }
    }, { passive: true });
    // Grabbing the scrollbar or clicking a line holds it still a moment. Just pointing at
    // the chat doesn't: like Twitch, at the bottom it keeps hugging the newest message.
    list.addEventListener("pointerdown", () => {
      holdUntil = Date.now() + HOVER_HOLD_MS;
    }, { passive: true });
    // An emote or badge loading makes its line taller: stay on the newest one.
    list.addEventListener("load", () => {
      if (!held()) toBottom();
    }, true);

    // Pop-ups arriving (dock.css "Pop-ups, one family"): a banner wears .oc-pop while it
    // animates in, then it comes off, so the chat being shown again (after Settings, Messages
    // or Twitch's chat) doesn't replay every banner in it. Leaving, a card swells a touch and
    // shrinks away before it's taken out.
    const POP_MS = 1600;
    const POPS = /\b(oc-event|oc-notice|oc-cheerline|oc-redeem|oc-line--highlight|oc-giftline|oc-mod|oc-line--first)\b/;
    const stillMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    function popIn(node, cls = "oc-pop", ms = POP_MS) {
      if (!node || stillMotion()) return;
      node.classList.add(cls);
      setTimeout(() => node.classList.remove(cls), ms);
    }
    function popOut(node, done) {
      if (!node?.isConnected || stillMotion() || !node.getClientRects().length) {
        node?.remove();
        return done?.();
      }
      node.classList.add("oc-pop-out");
      setTimeout(() => {
        node.remove();
        done?.();
      }, 460);
    }
    function flushLines() {
      if (queue.length) {
        const batch = document.createDocumentFragment();
        for (const line of queue) {
          if (finding) matchLine(line);
          line.dataset.ts ||= Date.now();
          if (POPS.test(line.className)) popIn(line);
          batch.append(line);
        }
        list.append(batch);
        if (held()) newCount += queue.length;
        queue = [];
      }
      // Old lines go, but not what mods said to you (that stays for the whole stream) or your
      // place marker. While there's a marker more are kept, so what came after it is there.
      let extra = list.childElementCount - list.querySelectorAll(":scope > :is(.oc-mod, .oc-here)").length - (held() || hereEl.isConnected ? MAX_LINES_PAUSED : MAX_LINES);
      while (extra-- > 0) {
        const first = list.querySelector(":scope > :not(.oc-mod, .oc-here)");
        if (first.dataset.id) byId.delete(first.dataset.id);
        first.remove();
      }
      if (!held()) toBottom();
      else drawMore();
    }

    // ----- Bookmarks and "where I was" -------------------------------------------------
    // Bookmark a message for later with its 🔖 button (shown on hover); again to take it
    // off. The 🔖 count in the bar opens the Bookmarks tab of the find menu, to jump back.
    //
    // One click in chat puts an orange line between the two messages nearest the click, right
    // across the chat: where you were, for when you step away (Alex, 2026-12-20). Click
    // somewhere else and it moves there, or drag it up and down. Its × takes it off. It's
    // remembered on this computer, so it's back in the same place after a reload.
    const marks = []; // bookmarked message ids, oldest first
    const HERE_KEPT_MS = 12 * 60 * 60 * 1000;
    const hereKey = () => `ocHere:${channel}`;
    const hereEl = el("div", "oc-here");
    hereEl.setAttribute("role", "separator");
    hereEl.setAttribute("aria-label", "Where you were. Drag it up or down to move it");
    hereEl.title = "Where you were. Drag it up or down to move it";
    hereEl.append(button("oc-here__x", "\u00D7", () => {
      hereEl.remove();
      try {
        localStorage.removeItem(hereKey());
      } catch {}
    }, "Take the marker off"));
    // The gap nearest this height on screen: the line it comes after, or null for the very top.
    function lineAbove(y) {
      for (let l = list.lastElementChild; l; l = l.previousElementSibling) {
        if (l === hereEl) continue;
        const r = l.getBoundingClientRect();
        if (r.height && r.top + r.height / 2 < y) return l;
      }
      return null;
    }
    function placeHere(above) {
      if (hereEl.isConnected && hereEl.previousElementSibling === above) return;
      above ? above.after(hereEl) : list.prepend(hereEl);
    }
    // Kept as the message above it (its id, and when it was said for if it's gone by then).
    function saveHere() {
      let l = hereEl.previousElementSibling;
      while (l && !l.dataset.id) l = l.previousElementSibling;
      const next = hereEl.nextElementSibling;
      try {
        localStorage.setItem(hereKey(), JSON.stringify({ id: l?.dataset.id || "", ts: Number(l?.dataset.ts) || (Number(next?.dataset.ts) || Date.now()) - 1, at: Date.now() }));
      } catch {}
    }
    function restoreHere() {
      if (hereEl.isConnected) return; // put somewhere already
      let was = null;
      try {
        was = JSON.parse(localStorage.getItem(hereKey()));
      } catch {}
      if (!was) return;
      if (!(Date.now() - was.at < HERE_KEPT_MS)) return localStorage.removeItem(hereKey()); // an old stream's
      const above = was.id && byId.get(was.id);
      if (above?.parentElement === list) return placeHere(above);
      const next = [...list.children].find((l) => Number(l.dataset.ts) > was.ts);
      next ? next.before(hereEl) : list.append(hereEl);
    }
    // Dragging: it follows the pointer from gap to gap, and chat scrolls along at either end.
    hereEl.addEventListener("pointerdown", (e) => {
      if (e.button || e.target.closest("button")) return;
      e.preventDefault();
      let y = e.clientY;
      list.setPointerCapture(e.pointerId); // the list, not the line: moving an element drops its hold
      hereEl.classList.add("oc-here--moving");
      const step = setInterval(() => {
        holdUntil = Date.now() + HOVER_HOLD_MS; // chat holds still meanwhile
        const box = list.getBoundingClientRect();
        const by = y < box.top + 24 ? -12 : y > box.bottom - 24 ? 12 : 0;
        if (!by) return;
        list.scrollTop += by;
        placeHere(lineAbove(y));
      }, 40);
      const move = (ev) => {
        y = ev.clientY;
        holdUntil = Date.now() + HOVER_HOLD_MS;
        placeHere(lineAbove(y));
      };
      const done = () => {
        clearInterval(step);
        list.removeEventListener("pointermove", move);
        list.removeEventListener("lostpointercapture", done);
        hereEl.classList.remove("oc-here--moving");
        saveHere();
      };
      list.addEventListener("pointermove", move);
      list.addEventListener("lostpointercapture", done); // let go, or the pointer was taken away
    });
    function drawMarks() {
      const n = marks.filter((id) => byId.has(id)).length;
      marksBtn.hidden = !n;
      marksBtn.innerHTML = `${icon("bookmark", 12)}<span>${n}</span>`;
    }
    function toggleMark(line) {
      const id = line?.dataset.id;
      if (!id) return;
      const at = marks.indexOf(id);
      if (at >= 0) marks.splice(at, 1);
      else marks.push(id);
      line.classList.toggle("oc-line--marked", at < 0);
      drawMarks();
      if (finding && findTab === "marks") drawFindList(findQuery());
    }
    // Scrolls chat to a line and flashes it (a bookmark, or one picked in the find menu).
    function jumpTo(line) {
      follow = false;
      holdUntil = Date.now() + HOVER_HOLD_MS;
      list.scrollTop += line.getBoundingClientRect().top - list.getBoundingClientRect().top - 8;
      line.classList.remove("oc-line--flash");
      void line.offsetWidth;
      line.classList.add("oc-line--flash");
      drawMore();
    }
    list.addEventListener("click", (e) => {
      if (e.target.closest("button, a, input, .oc-tools, .oc-here")) return;
      if (String(getSelection?.() || "")) return; // selecting text, not marking a place
      placeHere(lineAbove(e.clientY));
      saveHere();
    });
    timers.push(setInterval(flushLines, FLUSH_MS));

    // ----- Find in chat ----------------------------------------------------------------
    // The magnifier in the bar turns it into a box: type part of a name, or some words.
    // Chat shows only the lines that match (by name or by words), and matching names are
    // offered underneath; picking one shows only that person's lines and opens their name
    // card. × or Esc shows all of chat again.
    //
    // Chat only keeps its last few hundred lines, so each person's last lines are kept here
    // too, for their name card. Only since this chat opened: Twitch doesn't give older chat.
    const SAID_KEPT = 50; // lines kept per person
    const PEOPLE_KEPT = 3000; // people remembered, the ones who spoke longest ago go first
    const chatters = new Map(); // uid -> { uid, login, name, color, count, said: [{ id, text, at, gone }], last }
    function remember(line, m) {
      if (!m.userId) return;
      let p = chatters.get(m.userId);
      if (p) chatters.delete(m.userId); // put back below, so the map runs from longest ago to latest
      else p = { uid: m.userId, count: 0, said: [] };
      Object.assign(p, { login: m.login, name: m.name, color: m.color, last: line });
      p.count++;
      p.said.push({ id: m.id, text: m.text || "", at: Date.now() });
      if (p.said.length > SAID_KEPT) p.said.shift();
      chatters.set(m.userId, p);
      if (chatters.size > PEOPLE_KEPT) chatters.delete(chatters.keys().next().value);
    }

    let finding = null; // while the box is open: {} nothing typed, { words }, or { uid } one person
    let findPicked = -1;
    const lower = (t) => String(t || "").toLowerCase();
    function matchLine(line) {
      let hit = false;
      if (line.dataset.uid) {
        if (finding.uid) hit = line.dataset.uid === finding.uid;
        else if (finding.words) hit = [line.dataset.login, line.dataset.name, line.dataset.text].some((t) => lower(t).includes(finding.words));
      }
      line.classList.toggle("oc-line--found", hit);
      return hit;
    }
    function applyFind() {
      const on = !!(finding.uid || finding.words);
      let n = 0;
      for (const line of list.children) if (matchLine(line)) n++;
      list.classList.toggle("oc-list--finding", on);
      findCount.textContent = on ? (n ? `${n} ${n === 1 ? "line" : "lines"}` : "none here") : "";
      follow = true;
      holdUntil = 0;
      toBottom();
    }
    function nameMatches(q) {
      const all = [...chatters.values()].reverse(); // who spoke latest first
      const has = (p, how) => how(lower(p.login)) || how(lower(p.name));
      const starts = all.filter((p) => has(p, (t) => t.startsWith(q)));
      const inside = all.filter((p) => !starts.includes(p) && has(p, (t) => t.includes(q)));
      return [...starts, ...inside].slice(0, 6);
    }
    // The menu under the box has three tabs: Names (who matches what's typed), Messages
    // (lines with those words in them, newest first) and Bookmarks (lines you bookmarked,
    // newest first, narrowed by what's typed). Pick a name to see only them; pick a line to
    // jump to it in chat.
    let findTab = "names";
    let findTabAuto = false; // the tab was picked for you, not clicked: typing may change it
    const findQuery = () => lower(findInput.value.trim().replace(/^@/, ""));
    function markedLines(q) {
      return marks.map((id) => byId.get(id)).filter(Boolean).reverse()
        .filter((l) => !q || [l.dataset.login, l.dataset.name, l.dataset.text].some((t) => lower(t).includes(q)));
    }
    const WORDS_SHOWN = 50;
    function wordLines(q) {
      if (!q) return [];
      const out = [];
      for (let l = list.lastElementChild; l && out.length < WORDS_SHOWN; l = l.previousElementSibling) {
        if (l.dataset.uid && lower(l.dataset.text).includes(q)) out.push(l);
      }
      return out;
    }
    // While typing, show whichever tab has something, names first, unless you picked one.
    function autoTab(q) {
      if (!q) return;
      const count = { names: nameMatches(q).length, words: wordLines(q).length, marks: markedLines(q).length };
      if (!findTabAuto && count[findTab]) return;
      findTab = count.names ? "names" : count.words ? "words" : count.marks ? "marks" : "names";
      findTabAuto = true;
    }
    // The words with what was searched for marked, as text only (they're other people's).
    function marked(text, q) {
      const span = el("span", "oc-findlist__text");
      const at = q ? lower(text).indexOf(q) : -1;
      if (at < 0) {
        span.textContent = text;
        return span;
      }
      // Long lines start a little before the match, so it shows.
      const from = at > 24 ? at - 18 : 0;
      span.append((from ? "…" : "") + text.slice(from, at), el("mark", "oc-findlist__hit", text.slice(at, at + q.length)), text.slice(at + q.length));
      return span;
    }
    function drawFindList(q) {
      findList.replaceChildren();
      findPicked = -1;
      const names = nameMatches(q); // nothing typed: whoever spoke latest
      const words = wordLines(q);
      const saved = markedLines(q);
      const anyMarks = marks.some((id) => byId.has(id));
      if (!q && findTabAuto) findTab = "names"; // the words were cleared
      findList.hidden = false;

      const tabs = el("div", "oc-findlist__tabs");
      const tab = (key, label, n) => {
        const t = button(`oc-findlist__tab${findTab === key ? " oc-findlist__tab--on" : ""}`, "", () => {
          findTab = key;
          findTabAuto = false;
          drawFindList(findQuery());
          findInput.focus();
        });
        if (key === "marks") t.innerHTML = icon("bookmark", 11);
        t.append(el("span", "", label), el("span", "oc-findlist__tabn", String(n)));
        t.addEventListener("mousedown", (e) => e.preventDefault());
        tabs.append(t);
      };
      tab("names", "Names", names.length);
      tab("words", "Messages", words.length >= WORDS_SHOWN ? `${WORDS_SHOWN}+` : words.length);
      tab("marks", "Bookmarks", saved.length);
      findList.append(tabs);

      const item = (title, onPick) => {
        const b = button("oc-findlist__item", "", onPick, title);
        b.addEventListener("mousedown", (e) => e.preventDefault()); // the box keeps its focus
        findList.append(b);
        return b;
      };
      const nameEl = (name, color) => {
        const who = el("span", "oc-findlist__name", name);
        const c = safeColor(color);
        if (c) who.style.color = c;
        return who;
      };
      if (findTab === "names") {
        for (const p of names) {
          const b = item(`Show only ${p.name}'s lines, and their name card`, () => pickPerson(p));
          b.append(nameEl(p.name, p.color), el("span", "oc-findlist__n", `${p.count > 999 ? "999+" : p.count} ${p.count === 1 ? "message" : "messages"}`));
          b.person = p;
        }
        if (!names.length) findList.append(el("div", "oc-findlist__empty", q ? "No one by that name has chatted since this opened" : "No one has chatted yet"));
      } else {
        const lines = findTab === "words" ? words : saved;
        for (const l of lines) {
          const b = item(findTab === "words" ? "Jump to this line in chat" : "Jump back to this line in chat", () => {
            closeFind();
            jumpTo(l);
          });
          b.classList.add("oc-findlist__item--line");
          b.append(nameEl(l.dataset.name, l.dataset.color), marked(l.dataset.text || "", findTab === "words" ? q : ""));
          b.line = l;
        }
        if (findTab === "words") {
          if (!words.length) findList.append(el("div", "oc-findlist__empty", q ? "No messages with that in them (chat keeps its last few hundred lines)" : "Type some words"));
        } else if (!saved.length) findList.append(el("div", "oc-findlist__empty", anyMarks ? "No bookmarks match" : "Nothing bookmarked yet: hover a line and click its bookmark"));
      }
    }
    function pickPerson(p) {
      finding = { uid: p.uid };
      findInput.value = p.name;
      findList.hidden = true;
      applyFind();
      openCard(p.last, true);
    }
    function openFind(tabName) {
      if (!finding) {
        finding = {};
        picker.hidden = qmPanel.hidden = true;
        findBtn.classList.add("oc-emotebtn--on");
        findForm.hidden = false;
      }
      findTab = tabName || "names";
      findTabAuto = false;
      drawFindList(findQuery());
      findInput.focus();
    }
    function closeFind() {
      if (!finding) return;
      finding = null;
      findBtn.classList.remove("oc-emotebtn--on");
      findForm.hidden = true;
      findList.hidden = true;
      findInput.value = "";
      findCount.textContent = "";
      list.classList.remove("oc-list--finding");
      for (const line of list.querySelectorAll(".oc-line--found")) line.classList.remove("oc-line--found");
      follow = true;
      holdUntil = 0;
      toBottom();
    }
    findInput.addEventListener("input", () => {
      const q = findQuery();
      finding = q ? { words: q } : {};
      autoTab(q);
      applyFind();
      drawFindList(q);
    });
    findInput.addEventListener("keydown", (e) => {
      const items = [...findList.querySelectorAll(".oc-findlist__item")];
      if (e.key === "Escape") {
        e.preventDefault();
        closeFind();
      } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !findList.hidden && items.length) {
        e.preventDefault();
        findPicked = (findPicked + (e.key === "ArrowDown" ? 1 : -1) + items.length + 1) % (items.length + 1) - 1;
        items.forEach((b, i) => b.classList.toggle("oc-findlist__item--on", i === findPicked));
      }
    });
    findForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const items = [...findList.querySelectorAll(".oc-findlist__item")];
      const q = finding?.words;
      const line = items[findPicked]?.line;
      if (line) {
        closeFind();
        return jumpTo(line);
      }
      if (findTab !== "names") return;
      // Enter: the name picked with the arrows, else a name typed in full, else the only match.
      const p = items[findPicked]?.person || (q && items.map((b) => b.person).find((x) => lower(x.login) === q || lower(x.name) === q)) || (items.length === 1 && items[0].person);
      if (p) pickPerson(p);
    });

    function addLine(line) {
      queue.push(line);
    }
    // Reactions on a mod's message (the group feed, dock.js): who's given which, and, until
    // you've reacted, the four to pick from. A click on yours takes it back.
    function drawReacts(line, m) {
      const rx = line?.querySelector(".oc-mod__rx");
      if (!rx || !m.rx) return;
      const { given, run } = m.rx;
      let { pick } = m.rx;
      const one = (r, cls) => {
        const b = button(`oc-mod__rxb oc-mod__rxb--${r.code}${cls}`, "", (e) => {
          e?.stopPropagation?.();
          run(r.code);
        }, r.who ? `${r.label}: ${r.who}` : r.label);
        b.innerHTML = r.html;
        if (r.count > 1) b.append(el("span", "oc-mod__rxn", String(r.count)));
        b.setAttribute("aria-label", b.title);
        return b;
      };
      // On info: the same buttons a question has, at the line's end. Optional: nothing waits on
      // them, and the line stays in chat either way.
      line.querySelector(":scope > .oc-mod__acts--rx")?.remove();
      if (m.kind === "info" && pick.length) {
        const acts = el("span", "oc-mod__acts oc-mod__acts--rx");
        for (const r of pick) {
          const b = button(`oc-mod__act oc-mod__act--${r.code}`, "", () => {
            run(r.code);
            unstick(m.id);
          }, r.label);
          b.innerHTML = r.html;
          b.setAttribute("aria-label", r.label);
          acts.append(b);
        }
        line.querySelector(".oc-mod__body").after(acts);
        pick = [];
      }
      rx.replaceChildren(...given.map((r) => one(r, ` oc-mod__rxb--given${r.mine ? " oc-mod__rxb--mine" : ""}`)), ...pick.filter((p) => !given.some((g) => g.code === p.code)).map((r) => one(r, " oc-mod__rxb--pick")));
      rx.hidden = !rx.childElementCount;
    }
    const modLines = new Map(); // a mod's question or note's id -> { m, line, copy } (modLine below)
    // Replies that came before the line they answer (the dock just opened): drawn once it's here.
    const modRepliesWaiting = new Map();
    // The streamer's box to reply to one of those lines, just under it and its replies.
    function openModReply(id) {
      const rec = modLines.get(id);
      list.querySelector(".oc-modreply")?.remove();
      if (!rec?.send) return;
      const form = el("form", "oc-line oc-modreply sendrow");
      const input = window.sbsGrowBox(el("textarea", "oc-modreply__in"));
      input.maxLength = 300;
      input.placeholder = `Reply to ${rec.m.fromName || rec.m.from}: the mods all see it`;
      const go = el("button", "oc-modreply__go sendbtn", "Send");
      go.type = "submit";
      form.append(input, go);
      input.addEventListener("keydown", (e) => {
        e.stopPropagation();
        if (e.key === "Escape") form.remove();
      });
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const body = input.value.replace(/\s+/g, " ").trim();
        if (!body) return input.focus();
        rec.send(body);
        form.remove();
      });
      let after = rec.line;
      while (after.nextElementSibling?.dataset.replyTo === id) after = after.nextElementSibling;
      after.after(form);
      input.focus();
    }
    function drawModReply(n) {
      if (!n?.re || !n.id) return;
      if (list.querySelector(`.oc-mod[data-mod="${CSS.escape(`r-${n.id}`)}"]`)) return;
      const rec = modLines.get(n.re);
      if (!rec) {
        modRepliesWaiting.set(n.id, n); // its line isn't here yet
        if (modRepliesWaiting.size > 200) modRepliesWaiting.delete(modRepliesWaiting.keys().next().value);
        return;
      }
      modRepliesWaiting.delete(n.id);
      const line = buildModLine({ id: `r-${n.id}`, kind: "reply", from: n.from, fromName: n.fromName, pic: n.pic, color: n.color, tag: "", text: n.body, mine: n.from === me.login });
      line.dataset.replyTo = n.re;
      line.dataset.ts = n.at || Date.now();
      let after = rec.line;
      while (after.nextElementSibling?.dataset.replyTo === n.re) after = after.nextElementSibling;
      after.after(line);
      if (!held()) toBottom();
    }
    function buildModLine(m, copy = false) {
      const line = el("div", `oc-line oc-mod oc-mod--${m.kind}${m.vip ? " oc-mod--vip" : ""}${copy ? " oc-mod--stuck" : ""}`);
      line.dataset.mod = m.id;
      if (m.color) line.style.setProperty("--mc", m.color);
      // A text-message bubble in the mod's color (dock.css): white or dark words, whichever reads
      // better on it, and the streamer's own on the right.
      // A bright color (a vivid green, yellow, pink...) is toned down instead: a softer, more
      // see-through version of it, so it doesn't shout. White words on that.
      const mc = m.color || "#3fc98e"; // no color given: the green dock.css falls back to
      if (/^#[0-9a-f]{6}$/i.test(mc)) {
        const lin = [1, 3, 5].map((i) => parseInt(mc.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        if (0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2] > 0.22) line.classList.add("oc-mod--bright");
        else if (noteInk(mc) !== "#eef6ff") line.classList.add("oc-mod--light");
      }
      if (m.kind === "asked" || m.mine || String(m.id || "").startsWith("sent-")) line.classList.add("oc-mod--mine");
      const pic = el("span", "oc-mod__pic");
      if (m.pic) {
        const img = el("img");
        img.src = m.pic;
        img.alt = "";
        pic.append(img);
      } else pic.textContent = String(m.fromName || m.from || "?").slice(0, 1).toUpperCase();
      const body = el("span", "oc-mod__body");
      // A question wears a question mark and info just its lightning bolt, in place of the
      // words (Alex, 2026-12-28); a !vanish note its little smiling devil beside its tag.
      const KIND_ICONS = {
        ask: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2"><path d="M5.6 6.6a4.4 4.4 0 1 1 6.9 3.6c-1.6 1.1-2.5 2-2.5 3.6"/><path d="M10 17.7v.1"/></g>',
        info: '<path d="M11 2 4 11.5h5L8 18l7-9.5h-5z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/>',
        love: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="M5.2 7.6 4 3.2l3.6 2.4M14.8 7.6 16 3.2l-3.6 2.4"/><circle cx="10" cy="11.2" r="6"/><path d="M6.9 9.3l2.1 1.1M13.1 9.3 11 10.4"/><path d="M7.1 13.1q2.9 2.7 5.8 0"/></g>',
      };
      const kindIcon = KIND_ICONS[m.kind] && !String(m.id || "").startsWith("sent-") ? el("span", "oc-mod__kind") : null;
      if (kindIcon) kindIcon.innerHTML = `<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">${KIND_ICONS[m.kind]}</svg>`;
      // The icon says it by itself: the word stays only for screen readers.
      const wordless = kindIcon && (m.tag === "question" || m.tag === "info");
      if (wordless) kindIcon.title = m.tag === "info" ? "Info" : "Question";
      body.append(el("b", "oc-mod__who", m.fromName || m.from), " ", ...(kindIcon ? [kindIcon] : []), el("span", `oc-mod__tag${wordless ? " oc-mod__tag--hid" : ""}`, m.tag || ""), " ");
      if (m.toName) body.append(el("b", "oc-mod__to", m.toName), " ");
      body.append(el("span", "oc-mod__text", m.text || ""));
      const ans = el("span", "oc-mod__answer");
      ans.hidden = true;
      body.append(ans);
      const rx = el("span", "oc-mod__rx");
      rx.hidden = true;
      body.append(rx);
      line.append(pic, body);
      drawReacts(line, m);
      if (m.actions?.length) {
        const acts = el("span", "oc-mod__acts");
        for (const a of m.actions) {
          const b = button(`oc-mod__act${a.kind ? ` oc-mod__act--${a.kind}` : ""}`, "", () => {
            for (const x of document.querySelectorAll(`.oc-mod[data-mod="${CSS.escape(m.id)}"] .oc-mod__act`)) x.disabled = true;
            a.run();
          }, a.label);
          b.innerHTML = a.html || "";
          if (!a.html) b.textContent = a.label;
          b.setAttribute("aria-label", a.label);
          acts.append(b);
        }
        line.append(acts);
      }
      // A stuck quick info or !vanish note: Seen lets it go back to being an ordinary line that
      // scrolls up with chat; × just takes it off the top. Either way it stays in the
      // stream log (nothing is sent: only this chat changes).
      if (copy && m.stickFor > 0 && !m.actions?.length) {
        const acts = el("span", "oc-mod__acts");
        const seen = button("oc-mod__act oc-mod__act--seen", "", () => seenStuck(m.id), "Seen: stop keeping it at the top");
        seen.innerHTML = '<svg viewBox="0 0 20 20" width="13" height="13" aria-hidden="true"><path d="m4 10.5 4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Seen</span>';
        seen.setAttribute("aria-label", "Seen");
        const x = button("oc-mod__act oc-mod__act--dismiss", "", () => hideStuck(m.id), "Take it off the top (it stays in chat)");
        x.innerHTML = '<svg viewBox="0 0 20 20" width="12" height="12" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
        x.setAttribute("aria-label", "Close");
        acts.append(seen, x);
        line.append(acts);
      }
      // The stuck copy at the top: a click on its words jumps to the line in chat.
      if (copy) body.addEventListener("click", () => modLines.get(m.id)?.line.scrollIntoView({ block: "center", behavior: "smooth" }));
      return line;
    }
    // Seen: it stops sticking and carries on up chat like any other line, marked Seen.
    function seenStuck(id) {
      const rec = modLines.get(id);
      if (!rec) return;
      unstick(id);
      const ans = rec.line.querySelector(".oc-mod__answer");
      if (ans) {
        ans.textContent = "✓ Seen";
        ans.hidden = false;
      }
    }
    // ×: off the top. Its line stays in chat (Alex, 2026-12-18: messages don't disappear).
    function hideStuck(id) {
      unstick(id);
    }
    function settleMod(id, text) {
      const rec = modLines.get(id);
      if (!rec) return;
      rec.m.answer = text || rec.m.answer || "";
      rec.m.actions = null;
      for (const line of [rec.line, rec.copy]) {
        if (!line) continue;
        line.querySelector(".oc-mod__acts")?.remove();
        line.classList.add("oc-mod--done");
        const ans = line.querySelector(".oc-mod__answer");
        if (ans && text) {
          ans.textContent = `→ ${text}`;
          ans.hidden = false;
        }
      }
      unstick(id);
    }
    // A question waiting on you that has scrolled up out of sight hangs at the top of chat for
    // its m.stickFor (13 seconds); info and !vanish notes only for a second and a half.
    const stickies = new Map(); // id -> { until, above }
    const stickWatch = new IntersectionObserver((seen) => {
      for (const e of seen) {
        const id = e.target.dataset.mod;
        const st = stickies.get(id);
        if (!st || !e.target.isConnected || !e.boundingClientRect.height) continue;
        st.above = !e.isIntersecting && e.boundingClientRect.bottom <= (e.rootBounds?.top ?? 0) + 1;
        // Their time at the top starts when they first stick.
        if (st.above && st.stickFor && !st.stuckAt) {
          st.stuckAt = Date.now();
          st.until = st.stuckAt + st.stickFor;
          setTimeout(drawStuck, st.stickFor + 50);
        }
      }
      drawStuck();
    }, { root: list });
    function unstick(id) {
      const rec = modLines.get(id);
      if (rec?.line) stickWatch.unobserve(rec.line);
      if (rec) rec.copy = null;
      if (stickies.delete(id)) drawStuck();
    }
    // Highlighted (flagged) lines: once one scrolls up out of sight, a copy of it hangs at the
    // top of chat for FLAG_STICK_MS, just as a notice; the line itself scrolls on up with
    // chat. Once only: after its few seconds it doesn't stick again.
    const FLAG_STICK_MS = 5000;
    const flagStick = new Map(); // the line in chat -> { above, stuckAt, copy }
    const flagWatch = new IntersectionObserver((seen) => {
      for (const e of seen) {
        const st = flagStick.get(e.target);
        if (!st || !e.target.isConnected || !e.boundingClientRect.height) continue;
        st.above = !e.isIntersecting && e.boundingClientRect.bottom <= (e.rootBounds?.top ?? 0) + 1;
        if (st.above && !st.stuckAt) {
          st.stuckAt = Date.now();
          setTimeout(drawStuck, FLAG_STICK_MS + 50);
        }
      }
      drawStuck();
    }, { root: list });
    function flagCopy(line) {
      const copy = line.cloneNode(true);
      copy.querySelectorAll(".oc-notes, button, .oc-flagpic").forEach((x) => x.remove());
      copy.removeAttribute("id");
      for (const k of Object.keys(copy.dataset)) delete copy.dataset[k];
      copy.classList.add("oc-flagstuck");
      copy.classList.remove("oc-line--noted", "oc-line--marked");
      copy.addEventListener("click", () => line.scrollIntoView({ block: "center", behavior: "smooth" }));
      return copy;
    }
    function drawStuck() {
      const now = Date.now();
      for (const [id, st] of [...stickies]) if (now > st.until || !modLines.get(id)?.line.isConnected) unstick(id);
      for (const [line, st] of [...flagStick]) {
        if (line.isConnected && !(st.stuckAt && now > st.stuckAt + FLAG_STICK_MS)) continue;
        flagWatch.unobserve(line);
        flagStick.delete(line);
      }
      const shown = [...stickies].filter(([, st]) => st.above).map(([id]) => {
        const rec = modLines.get(id);
        rec.copy ||= buildModLine(rec.m, true);
        return rec.copy;
      });
      for (const [line, st] of flagStick) if (st.above && st.stuckAt) shown.push((st.copy ||= flagCopy(line)));
      // Only when what's stuck changes, so they don't flicker.
      if (shown.length !== stuckEl.children.length || shown.some((c, i) => stuckEl.children[i] !== c)) stuckEl.replaceChildren(...shown);
      stuckEl.hidden = !shown.length;
    }
    timers.push(setInterval(() => stickies.size && drawStuck(), 5000));

    // ----- Chat notes ------------------------------------------------------------------
    // Mods' notes on lines of chat (noteLine below). Found by who said it and what they said.
    const notes = new Map(); // id -> note, until it's on its line or gives up waiting
    const NOTE_WAIT_MS = 30 * 1000;
    function placeNote(n) {
      if (list.querySelector(`.oc-notebub[data-id="${CSS.escape(n.id)}"]`)) return true;
      const login = String(n.chatter || "").toLowerCase();
      const line = [...list.querySelectorAll(".oc-line[data-login]")].reverse().find((l) => l.dataset.login === login && (l.dataset.text === n.text || l.dataset.text.startsWith(n.text || "") || (n.text || "").startsWith(l.dataset.text)));
      if (!line) {
        n.waitSince ||= Date.now();
        if (Date.now() - n.waitSince > NOTE_WAIT_MS) notes.delete(n.id);
        return false;
      }
      notes.delete(n.id);
      let stack = line.querySelector(":scope > .oc-notes");
      if (!stack) {
        stack = el("div", "oc-notes");
        line.prepend(stack);
      }
      const mine = n.from === me.login;
      const b = el("div", `oc-notebub${mine ? " oc-notebub--mine" : ""}`);
      b.dataset.id = n.id;
      // In the writer's Twitch name color (sent with the note, or from their lines here),
      // with dark text on a light color.
      const c = safeColor(n.color) || nameColor(n.from);
      if (c) {
        b.style.setProperty("--note-c", c);
        if (noteInk(c) !== "#eef6ff") b.classList.add("oc-notebub--light");
      }
      const pic = el("span", "oc-notebub__pic");
      if (n.pic) {
        const img = el("img");
        img.src = n.pic;
        img.alt = "";
        pic.append(img);
      } else pic.textContent = (n.fromName || n.from || "?").slice(0, 1).toUpperCase();
      const main = el("div", "oc-notebub__main");
      const who = el("b", "oc-notebub__who", mine ? "You" : n.fromName || n.from);
      const time = el("small", "oc-notebub__time", new Date(n.at || Date.now()).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
      const head = el("span", "oc-notebub__head");
      head.append(pic, who);
      main.append(head, el("span", "oc-notebub__body", n.body), time); // iPhone-style: picture and name inside
      b.append(main);
      b.title = `${n.fromName || n.from}'s note on ${n.chatterName || n.chatter}'s message`;
      stack.append(b);
      line.classList.add("oc-line--noted");
      // The whole block (notes and the message) takes the newest note writer's color, so it
      // reads as one: the note is about this line.
      if (c) line.style.setProperty("--note-line", c);
      return true;
    }
    timers.push(setInterval(() => notes.forEach(placeNote), 1000));

    function addSystem(text, action) {
      const line = el("div", "oc-line oc-system", text);
      if (action) line.append(" ", button("oc-link", action.label, action.run));
      addLine(line);
      return line;
    }

    // A /me line ("/me waves") reaches us wrapped in Twitch's old ACTION marker:
    // "\u0001ACTION waves\u0001". Take the marker off and show it in italics, the way Twitch does.
    const ACTION_RE = /^\u0001ACTION ?/;
    function unwrapAction(m) {
      if (!ACTION_RE.test(m.text || "")) return m;
      const strip = (t) => t.replace(ACTION_RE, "").replace(/\u0001$/, "");
      const fragments = (m.fragments || []).map((f) => ({ ...f })).filter((f, i, all) => {
        if (f.type !== "text" && f.type !== undefined) return true;
        if (i === 0) f.text = (f.text || "").replace(ACTION_RE, "");
        if (i === all.length - 1) f.text = (f.text || "").replace(/\u0001$/, "");
        return f.text !== "";
      });
      return { ...m, text: strip(m.text), fragments, me: true };
    }
    function chatLine(m) {
      m = unwrapAction(m);
      const line = el("div", "oc-line");
      line.dataset.id = m.id;
      line.dataset.uid = m.userId;
      line.dataset.login = m.login;
      line.dataset.name = m.name;
      line.dataset.text = m.text || "";
      const ranks = (m.badges || []).map((b) => b.set_id);
      const sub = (m.badges || []).find((b) => b.set_id === "subscriber" || b.set_id === "founder");
      if (sub) {
        line.dataset.sub = sub.info || "1"; // months, as Twitch's badge says
        // The badge's version says the tier: 2000s for tier 2, 3000s for tier 3.
        const v = Number(sub.id) || 0;
        line.dataset.tier = v >= 3000 ? "3" : v >= 2000 ? "2" : "1";
      }
      if (m.color) line.dataset.color = m.color;
      if (ranks.includes("broadcaster") || ranks.includes("moderator") || ranks.includes("lead_moderator")) line.dataset.staff = "1";
      host.onBadges?.(m.login, ranks); // the dock notes lead moderators (the hammer in their panel)
      if (host.isConnection(m.login)) line.classList.add("oc-line--connection");
      if (m.history) line.classList.add("oc-line--old");
      // How Twitch dressed the message up: a channel-points highlight, a gigantified emote.
      // A highlighted message, like Twitch's: a label on top, then the message on a solid
      // block of color.
      if (m.kind === "channel_points_highlighted" || m.kind === "power_ups_message_effect") {
        line.classList.add("oc-line--highlight");
        const hl = el("div", "oc-hl__head");
        hl.innerHTML = POINTS;
        hl.append(m.kind === "power_ups_message_effect" ? "Message effect" : "Highlighted their message");
        line.append(hl);
      }
      if (m.kind === "power_ups_gigantified_emote") line.classList.add("oc-line--giant");
      if (m.reply) {
        const r = el("div", "oc-replied");
        r.textContent = `Replying to @${m.reply.parent_user_name}: ${m.reply.parent_message_body}`;
        line.append(r);
      }
      if (m.fromChannel) line.append(el("span", "oc-shared", m.fromChannel));
      for (const b of m.badges || []) {
        const badge = badges.get(`${b.set_id}/${b.id}`);
        if (!badge) continue;
        const img = el("img", "oc-badge");
        img.src = badge.url;
        if (badge.big) img.srcset = `${badge.url} 1x, ${badge.big} 2x${badge.huge ? `, ${badge.huge} 4x` : ""}`;
        if (badge.big) img.dataset.big = badge.big; // sharper, for the name card
        if (badge.huge) img.dataset.huge = badge.huge;
        img.alt = badge.title;
        img.title = badge.title;
        line.append(img);
      }
      // Mod icons, like Twitch's, before the name: ban, time out (10 minutes) and delete.
      // Only where you can use them (shown while you're a mod here; see .oc--mod), and not
      // on your own lines or other mods'. Settings can hide them ("modIcons").
      if (m.login !== me.login && !line.dataset.staff) line.append(modIcons(line));
      const who = button("oc-name", m.name, () => openCard(line));
      const color = safeColor(m.color);
      if (color) who.style.color = color;
      const body = el("span", m.me ? "oc-body oc-body--me" : "oc-body");
      try {
        drawMessage(body, m.fragments, m.text);
        // A gigantified emote is shown three times the size: use the biggest copy.
        if (m.kind === "power_ups_gigantified_emote") {
          body.querySelectorAll("img.oc-emote").forEach((img) => {
            img.srcset = "";
            img.src = img.dataset.biggest || img.src;
          });
        }
      } catch (err) {
        body.textContent = m.text;
        codeError(err);
      }
      // A cheer is a block of its own, like Twitch's: the gem and the amount big on top, the
      // message under it. Always the same pink-purple (not Twitch's color-by-size gems); the
      // bigger the cheer, the more room it takes, and the biggest glow.
      if (m.bits) {
        const n = Number(m.bits) || 0;
        const tier = n >= 10000 ? 5 : n >= 5000 ? 4 : n >= 1000 ? 3 : n >= 100 ? 2 : 1;
        line.classList.add("oc-cheerline", `oc-cheerline--t${tier}`);
        line.style.setProperty("--s", sizeBy(n, 25000).toFixed(2)); // room it takes, as for subs
        const head = el("div", "oc-cheerline__head");
        const gemEl = el("span", "oc-cheerline__gem");
        gemEl.innerHTML = gem(22);
        head.append(gemEl, el("b", "oc-cheerline__value", n.toLocaleString()), el("span", "oc-cheerline__what", n === 1 ? "bit" : "bits"));
        line.prepend(head);
      }
      // Twitch only tells the channel owner which reward it was.
      if (m.reward) line.append(el("span", "oc-reward", "Redeemed"), " ");
      line.append(who, ": ", body);
      addPreview(line, body).catch((err) => console.warn("Link preview:", err)); // never a reason to drop custom chat
      const raid =!line.dataset.staff && m.login !== me.login && setting("raiders") && raidOf(m.login, m.history);
      if (raid) tagRaider(line, raid);
      personTags(line);
      byId.set(m.id, line);
      remember(line, m);
      // Someone's first message in this channel, as Twitch marks it for mods. Twitch's
      // public chat says so (dock.js passes it on, see firstChat), and it can arrive before
      // or after the line itself.
      if (m.first || m.kind === "user_intro" || firstIds.delete(m.id)) markFirst(line, m.kind === "user_intro");
      // A /me line from a bot or a mod gets a box like Twitch's: a header ("Bot" for a real bot
      // account, "Moderator" for a person who's a mod, with the mod badge if they wear it), a
      // green line above and below.
      const mod = ranks.includes("moderator") || ranks.includes("lead_moderator");
      const bot = isBot(m.login, ranks);
      if (m.me && (bot || mod)) {
        line.classList.add("oc-line--botme");
        const head = el("div", "oc-botme__head");
        const badge = mod && (badges.get("moderator/1") || badges.get("lead_moderator/1"));
        if (badge) {
          const img = el("img", "oc-badge");
          img.src = badge.url;
          img.alt = "";
          head.append(img);
        }
        head.append(bot ? "Bot" : "Moderator");
        line.prepend(head);
      }
      return line;
    }
    // Chat bots: the well-known ones, Twitch's bot badge, or a name ending in "bot" or "bots".
    const BOTS = new Set(["streamelements", "nightbot", "moobot", "fossabot", "streamlabs", "wizebot", "botrixoficial", "sery_bot", "soundalerts", "pokemoncommunitygame", "kofistreambot", "commanderroot", "streamlootsbot", "blerp", "own3d", "frostytoolsdotcom", "tangiabot"]);
    const isBot = (login, ranks) => BOTS.has(String(login).toLowerCase()) || ranks.includes("bot-badge") || /bots?$/i.test(login || "");

    // Notes on people (the relay's, through dock.js): a short line just above someone's name on
    // each of their lines ("Regular since day one"), written by the streamer or one of their
    // mutual connections from the extension (right-click a name). Above the name means under
    // anything else on top of the line (notes on it, First-time chatter, a reply's quote).
    const personNotes = new Map(); // login -> Map(writer -> { chatter, from, text, at })
    const ABOVE_NAME = ".oc-botme__head, .oc-notes, .oc-firsttag, .oc-cheerline__head, .oc-hl__head, .oc-replied, .oc-ptag";
    function personTags(line) {
      line.querySelectorAll(":scope > .oc-ptag").forEach((t) => t.remove());
      const theirs = personNotes.get(line.dataset.login);
      if (!theirs?.size) return;
      const at = [...line.children].find((c) => !c.matches(ABOVE_NAME)) || null;
      for (const n of [...theirs.values()].sort((a, b) => a.at - b.at)) {
        const tag = el("div", "oc-ptag", n.text);
        tag.title = `Note from ${n.from}`;
        line.insertBefore(tag, at);
      }
    }
    // Lines still waiting to go on the page (the next frame, or while chat is paused) too.
    function retag(login) {
      for (const line of [...list.querySelectorAll(".oc-line[data-login]"), ...queue]) if (line.dataset?.login && (!login || line.dataset.login === login)) personTags(line);
    }
    function keepPersonNote(n) {
      const login = String(n?.chatter || "").toLowerCase();
      if (!login || !n.from || !n.text) return "";
      if (!personNotes.has(login)) personNotes.set(login, new Map());
      personNotes.get(login).set(n.from, { chatter: login, from: n.from, text: String(n.text), at: n.at || 0 });
      return login;
    }

    const firstIds = new Set(); // first messages Twitch told us about before they arrived
    function markFirst(line, intro) {
      if (line.classList.contains("oc-line--first") || !setting("firstChatters")) return;
      line.classList.add("oc-line--first");
      line.prepend(el("div", "oc-firsttag", intro ? "First-time chatter, introducing themselves" : "First-time chatter"));
    }

    // A removed line stops showing its words (this dock might be on screen), with a way
    // for a mod to look.
    function hideLine(line) {
      if (line.classList.contains("oc-line--gone")) return;
      line.classList.add("oc-line--gone");
      const kept = chatters.get(line.dataset.uid)?.said.find((x) => x.id === line.dataset.id);
      if (kept) kept.gone = true;
      line.querySelector(".oc-preview")?.remove(); // a deleted link's preview goes with it
      const body = line.querySelector(".oc-body");
      if (!body) return;
      body.hidden = true;
      // Like Twitch's: "message deleted <click to show>"; shown, the words are struck
      // through, with "(Deleted by …)" once Twitch says who (channel.moderate, own channel).
      const gone = el("span", "oc-gone");
      const what = el("span", "oc-gone__what", "message deleted ");
      const by = el("span", "oc-gone__by");
      const show = button("oc-gone__show", "<click to show>", () => {
        body.hidden = !body.hidden;
        what.hidden = !body.hidden;
        show.textContent = body.hidden ? "<click to show>" : "hide";
        line.classList.toggle("oc-line--peek", !body.hidden);
      }, "Show what they said");
      gone.append(what, by, show);
      line.append(gone);
      deletedBy(line);
    }
    // Who deleted which message: channel.moderate can arrive before or after the delete.
    const delBy = new Map(); // message id -> mod's name
    function deletedBy(line, id, name) {
      if (id) {
        delBy.set(id, name);
        if (delBy.size > 200) delBy.delete(delBy.keys().next().value);
      }
      line = line || byId.get(id);
      const who = line && delBy.get(line.dataset.id);
      const by = line?.querySelector(".oc-gone__by");
      if (who && by) by.textContent = `(Deleted by ${who}) `;
    }

    // ----- Channel points --------------------------------------------------------------
    // Every redemption, on your own channel (Twitch only tells the channel owner).
    let redemptionsOn = false; // Twitch agreed to send them (so typed ones aren't shown twice)
    const AUTO_REWARDS = {
      single_message_bypass_sub_mode: "Send a message in sub-only mode",
      random_sub_emote_unlock: "Unlock a random sub emote",
      chosen_sub_emote_unlock: "Choose an emote to unlock",
      chosen_modified_sub_emote_unlock: "Modify a single emote",
      celebration: "On-screen celebration",
    };
    // Laid out like Twitch's: one plain line, "name redeemed Reward (points)", in the
    // chat's own font; when they typed something, their words underneath, as big as chat.
    const nameColor = (name) => safeColor([...list.querySelectorAll(".oc-line[data-login]")].reverse().find((l) => l.dataset.login === String(name || "").toLowerCase())?.dataset.color);
    function redemptionLine(name, title, cost, words) {
      const line = el("div", `oc-line oc-redeem${words ? " oc-redeem--words" : ""}`);
      const head = el("div", "oc-redeem__head");
      const mark = el("span", "oc-redeem__mark");
      mark.innerHTML = POINTS;
      const who = el("b", "oc-redeem__who", name);
      const color = nameColor(name);
      if (color) who.style.color = color;
      head.append(mark, who, " redeemed ", el("b", "oc-redeem__title", title));
      if (cost) {
        const c = el("span", "oc-redeem__cost");
        c.innerHTML = POINTS;
        c.append(Number(cost).toLocaleString());
        head.append(" ", c);
      }
      line.append(head);
      if (words) line.append(el("div", "oc-redeem__words", words));
      return line;
    }

    // ----- Mod tools ---------------------------------------------------------------------
    // On your own channel, your mods' side panels can ask this dock (through the relay and
    // dock.js) to refund or complete a channel points redemption, turn a chat mode on or off,
    // or start a raid once you OK it. Twitch lets only the channel's own sign-in do these,
    // and refunds only for rewards made with StreamSpace (the rest: Twitch's reward queue).
    const toolReds = []; // recent custom-reward redemptions, newest first
    const ownRewards = new Set(); // rewards this app made: the only ones Twitch lets it refund
    let chatModes = { known: false };
    let raidOut = null; // { to, at, by }: a raid on its way
    let raidTimer = 0;
    let toolsAsked = false; // the "allow Mod tools" line in chat, once
    const canTool = (scope) => granted.includes(scope);
    const modLog = []; // { at, by, what }, newest first: every mod action on the channel (channel.moderate)
    let blockedTerms = null; // [{ id, text }], or null until Twitch says
    let automodLevel = null; // 0 (off) to 4 (strictest); null: unknown or set up by category on Twitch
    let unbanReqs = []; // [{ id, user, text, at }], waiting
    let pollNow = null; // { id, title, choices: [{ title, votes }], ends }: the poll running now
    let predNow = null; // { id, title, status, outcomes: [{ id, title, users, points }], locks }
    let chanInfo = null; // { title, game }
    let isLive = false;
    // For Mod tools' top: what's been happening on the channel (follows, subs, gifted subs,
    // bits, raids in, hype trains), newest first, and the messages AutoMod is holding. Both
    // live on this page only, and the relay passes them to your mods without keeping them.
    const acts = []; // { at, k, who, n, to }
    const heldList = []; // { id, user, text, why, at }
    let shieldOn = null; // Shield Mode: true, false, or null until Twitch says
    let shoutAt = 0; // when the last shoutout went (Twitch allows one every 2 minutes)
    function act(k, who, n = 0, to = "") {
      if (channel !== me.login) return;
      acts.unshift({ at: Date.now(), k, who: String(who || "").slice(0, 40), n: Number(n) || 0, to: String(to || "").slice(0, 40) });
      acts.splice(30);
      toolsChanged();
    }
    const unhold = (id) => {
      const i = heldList.findIndex((h) => h.id === id);
      if (i >= 0) { heldList.splice(i, 1); toolsChanged(); }
    };
    let streamStart = 0; // when this stream went live (ms), so the ad count starts over each stream
    // The ad breaks this stream ({ at, dur }), counted from Twitch's ad start event and the
    // schedule's "last ad" time. Kept on this computer so a dock reload doesn't lose them.
    let adRuns = [];
    try { const k = JSON.parse(localStorage.getItem("adRuns") || "null"); if (k && Array.isArray(k.runs)) { adRuns = k.runs.slice(-60); streamStart = Number(k.start) || 0; } } catch {}
    const keepAdRuns = () => { try { localStorage.setItem("adRuns", JSON.stringify({ start: streamStart, runs: adRuns })); } catch {} };
    function noteAdRun(at, dur) {
      if (!at || (streamStart && at < streamStart - 60000)) return;
      const same = adRuns.find((r) => Math.abs(r.at - at) < 90000);
      if (same) { if (dur && !same.dur) { same.dur = dur; keepAdRuns(); } return; }
      adRuns.push({ at, dur: dur || 0 });
      adRuns = adRuns.slice(-60);
      keepAdRuns();
    }
    const adWithRuns = () => ads && { ...ads, runs: adRuns.length, runSecs: adRuns.reduce((t, r) => t + (r.dur || 0), 0) };
    const toolsState = () => ({
      reds: toolReds.slice(0, 20), modes: chatModes, raid: raidOut, ad: adWithRuns(),
      log: modLog.slice(0, 25), terms: blockedTerms, automod: automodLevel, unbans: unbanReqs.slice(0, 10), poll: pollNow, pred: predNow, info: chanInfo, live: isLive,
      acts: acts.slice(0, 30), held: heldList.slice(0, 10), shield: shieldOn, shoutAt,
      can: {
        points: canTool("channel:manage:redemptions"), raid: canTool("channel:manage:raids"), modes: canTool("moderator:manage:chat_settings"), ads: canTool("channel:manage:ads"),
        terms: canTool("moderator:manage:blocked_terms"), automod: canTool("moderator:manage:automod_settings"), unbans: canTool("moderator:manage:unban_requests"),
        polls: canTool("channel:manage:polls"), preds: canTool("channel:manage:predictions"), info: canTool("channel:manage:broadcast"), vips: canTool("channel:manage:vips"),
        shoutout: canTool("moderator:manage:shoutouts"), clips: canTool("clips:edit"), commercial: canTool("channel:edit:commercial"), log: canTool("moderator:read:moderators") && canTool("moderator:read:vips"),
        shield: canTool("moderator:manage:shield_mode"), announce: canTool("moderator:manage:announcements"),
      },
    });
    const toolsChanged = () => channel === me.login && host.onTools?.(toolsState());
    // Not api(): a refusal here (a permission not given yet) mustn't end the chat.
    const call = (path, init = {}) => fetch(urls.helix + path, { ...init, headers: { Authorization: `Bearer ${host.token()}`, "Client-Id": host.clientId, ...(init.body ? { "Content-Type": "application/json" } : {}) } });
    // Twitch says chat modes two ways: the chat settings call and the EventSub event.
    const modesFrom = (d) => ({
      known: true,
      slow: d.slow_mode ? Number(d.slow_mode_wait_time ?? d.slow_mode_wait_time_seconds) || 30 : 0,
      followers: d.follower_mode ? Number(d.follower_mode_duration ?? d.follower_mode_duration_minutes) || 0 : -1,
      emote: !!d.emote_mode, sub: !!d.subscriber_mode, unique: !!d.unique_chat_mode,
    });
    // ----- Ad breaks ------------------------------------------------------------------------
    // Your next ad break, from Twitch (your own channel only): when, how long, and how many
    // snoozes are left. Asked about once a minute, and again just after an ad's due, so the
    // countdown (dock.js draws it, for you and your mods) stays right.
    let ads = null; // { next, last, dur, snoozes, refresh, preroll }: times in ms, dur in seconds
    let infoAt = 0; // when the title, category and live status were last asked about
    let adTimer = 0;
    let adsAsked = false;
    const when = (v) => {
      if (v === null || v === undefined || v === "") return 0;
      const n = Number(v);
      if (Number.isFinite(n)) return n > 1e12 ? n : n * 1000;
      return Date.parse(v) || 0;
    };
    const adsFrom = (d, was = {}) => ({
      next: "next_ad_at" in d ? when(d.next_ad_at) : was.next || 0,
      last: "last_ad_at" in d ? when(d.last_ad_at) : was.last || 0,
      dur: "duration" in d ? Number(d.duration) || 0 : was.dur || 0,
      snoozes: "snooze_count" in d ? Number(d.snooze_count) || 0 : was.snoozes || 0,
      refresh: "snooze_refresh_at" in d ? when(d.snooze_refresh_at) : was.refresh || 0,
      preroll: "preroll_free_time" in d ? Number(d.preroll_free_time) || 0 : was.preroll || 0,
    });
    async function loadAds() {
      clearTimeout(adTimer);
      if (channel !== me.login || stopped) return;
      if (!canTool("channel:read:ads") && !canTool("channel:manage:ads")) {
        // Once per sign-in: the button to allow it (it's part of Mod tools' permission).
        let seen = false;
        try { seen = localStorage.getItem("adsAsked") === "1"; } catch {}
        if (!adsAsked && !seen && host.onSignIn) {
          adsAsked = true;
          try { localStorage.setItem("adsAsked", "1"); } catch {}
          addSystem("See your next ad break here, with a countdown and Snooze (your mods too). Twitch needs your OK once.", { label: "Allow", run: () => host.onSignIn() });
        }
        return;
      }
      try {
        const r = await call(`/channels/ads?broadcaster_id=${encodeURIComponent(broadcasterId)}`);
        if (r.ok) {
          ads = adsFrom((await r.json()).data?.[0] || {});
          if (ads.last) noteAdRun(ads.last, ads.dur);
          toolsChanged();
        }
      } catch {}
      if (Date.now() - infoAt > 55000) { infoAt = Date.now(); loadInfo().then(toolsChanged); } // live yet? (clips, markers, ads)
      let wait = host.pretend ? 3000 : 60000; // the demo: often, so its Ad break button shows at once
      const now = Date.now();
      if (ads?.next > now) wait = Math.min(wait, Math.max(3000, ads.next - now + 3000));
      if (ads?.last && ads.last + ads.dur * 1000 > now) wait = Math.min(wait, Math.max(3000, ads.last + ads.dur * 1000 - now + 3000));
      if (!stopped) adTimer = setTimeout(loadAds, wait);
    }
    // want: how many snoozes to use at once (1 to 3); Twitch takes them one at a time, 5 minutes each.
    async function snoozeAd(by, want = 1) {
      const no = needsOK("channel:manage:ads", "ad snoozing");
      if (no) return no;
      if (ads && !ads.snoozes) return { ok: false, say: "No snoozes left right now. Twitch gives another one back over time." };
      const n = Math.max(1, Math.min(3, Math.round(Number(want) || 1), ads ? ads.snoozes : 3));
      let done = 0;
      let fail = "";
      for (; done < n; done++) {
        const r = await call(`/channels/ads/schedule/snooze?broadcaster_id=${encodeURIComponent(broadcasterId)}`, { method: "POST" });
        if (!r.ok) { fail = await why(r, "Twitch didn't snooze the ad."); break; }
        try { ads = adsFrom((await r.json()).data?.[0] || {}, ads || {}); } catch {}
      }
      if (!done) return { ok: false, say: fail };
      toolsChanged();
      setTimeout(loadAds, 2000);
      const mins = `${done * 5} minutes`;
      if (by !== me.login) addSystem(`${by} snoozed the next ad break by ${mins}.`);
      return { ok: true, say: `The next ad break is snoozed by ${mins}.${done < n ? ` Only ${done} of ${n} snoozes went through.` : ""}` };
    }

    async function loadTools() {
      if (channel !== me.login || stopped) return;
      loadAds();
      try {
        const r = await call(`/chat/settings?broadcaster_id=${encodeURIComponent(broadcasterId)}`);
        if (r.ok) chatModes = modesFrom((await r.json()).data?.[0] || {});
      } catch {}
      if (canTool("channel:manage:redemptions") || canTool("channel:read:redemptions")) {
        try {
          const r = await call(`/channel_points/custom_rewards?broadcaster_id=${encodeURIComponent(broadcasterId)}&only_manageable_rewards=true`);
          if (r.ok) for (const w of (await r.json()).data || []) ownRewards.add(w.id);
          for (const red of toolReds) red.own = ownRewards.has(red.rid);
        } catch {}
      }
      await Promise.all([loadTerms(), loadAutomod(), loadUnbans(), loadPollPred(), loadInfo(), loadShield()]);
      toolsChanged();
    }
    const asModQ = () => `broadcaster_id=${encodeURIComponent(broadcasterId)}&moderator_id=${encodeURIComponent(me.id)}`;
    async function loadShield() {
      if (!canTool("moderator:manage:shield_mode")) return;
      try {
        const r = await call(`/moderation/shield_mode?${asModQ()}`);
        if (r.ok) shieldOn = !!(await r.json()).data?.[0]?.is_active;
      } catch {}
    }
    async function loadTerms() {
      if (!canTool("moderator:manage:blocked_terms")) return;
      try {
        const r = await call(`/moderation/blocked_terms?${asModQ()}&first=100`);
        if (r.ok) blockedTerms = ((await r.json()).data || []).map((t) => ({ id: t.id, text: t.text }));
      } catch {}
    }
    async function loadAutomod() {
      if (!canTool("moderator:manage:automod_settings")) return;
      try {
        const r = await call(`/moderation/automod/settings?${asModQ()}`);
        if (r.ok) {
          const lv = (await r.json()).data?.[0]?.overall_level;
          automodLevel = typeof lv === "number" ? lv : null;
        }
      } catch {}
    }
    async function loadUnbans() {
      if (!canTool("moderator:manage:unban_requests")) return;
      try {
        const r = await call(`/moderation/unban_requests?${asModQ()}&status=pending&first=10`);
        if (r.ok) unbanReqs = ((await r.json()).data || []).map((u) => ({ id: u.id, user: u.user_name || u.user_login, text: u.text || "", at: Date.parse(u.created_at) || Date.now() }));
      } catch {}
    }
    async function loadPollPred() {
      const b = encodeURIComponent(broadcasterId);
      if (canTool("channel:manage:polls") || canTool("channel:read:polls")) {
        try {
          const r = await call(`/polls?broadcaster_id=${b}&first=1`);
          if (r.ok) {
            const p = (await r.json()).data?.[0];
            pollNow = p && p.status === "ACTIVE"
              ? { id: p.id, title: p.title, choices: (p.choices || []).map((c) => ({ title: c.title, votes: Number(c.votes) || 0 })), ends: (Date.parse(p.started_at) || Date.now()) + (Number(p.duration) || 0) * 1000 }
              : null;
          }
        } catch {}
      }
      if (canTool("channel:manage:predictions") || canTool("channel:read:predictions")) {
        try {
          const r = await call(`/predictions?broadcaster_id=${b}&first=1`);
          if (r.ok) {
            const p = (await r.json()).data?.[0];
            predNow = p && (p.status === "ACTIVE" || p.status === "LOCKED")
              ? { id: p.id, title: p.title, status: p.status.toLowerCase(), outcomes: (p.outcomes || []).map((o) => ({ id: o.id, title: o.title, users: Number(o.users) || 0, points: Number(o.channel_points) || 0 })), locks: (Date.parse(p.created_at) || Date.now()) + (Number(p.prediction_window) || 0) * 1000 }
              : null;
          }
        } catch {}
      }
    }
    let pollPredTimer = 0;
    const pollPredSoon = () => { clearTimeout(pollPredTimer); pollPredTimer = setTimeout(async () => { await loadPollPred(); toolsChanged(); }, 800); };
    async function loadInfo() {
      const b = encodeURIComponent(broadcasterId);
      try {
        const r = await call(`/channels?broadcaster_id=${b}`);
        if (r.ok) { const c = (await r.json()).data?.[0]; if (c) chanInfo = { title: c.title || "", game: c.game_name || "" }; }
      } catch {}
      try {
        const r = await call(`/streams?user_id=${b}&first=1`);
        if (r.ok) {
          const st = ((await r.json()).data || [])[0];
          isLive = !!st;
          const start = st ? Date.parse(st.started_at) || 0 : 0;
          if (start && start !== streamStart) { // a new stream: count its ads from zero
            streamStart = start;
            adRuns = adRuns.filter((x) => x.at >= start - 60000);
            keepAdRuns();
          }
        }
      } catch {}
    }
    // The mod log: what every mod (and the streamer) does on the channel, in plain words.
    function logMod(e) {
      const o = e[e.action] || e[String(e.action).replace(/_/g, "")] || {};
      const who = o.user_name || o.user_login || "someone";
      const mins = (t) => { const m = Math.round((Date.parse(t) - Date.now()) / 60000); return m >= 60 ? ` for ${Math.round(m / 60)}h` : m > 0 ? ` for ${m}m` : ""; };
      const terms = (e.automod_terms?.terms || []).map((t) => `“${t}”`).join(", ");
      const req = e.unban_request || {};
      const W = {
        ban: () => `banned ${who}${o.reason ? ` (${o.reason})` : ""}`,
        timeout: () => `timed out ${who}${mins(o.expires_at)}${o.reason ? ` (${o.reason})` : ""}`,
        unban: () => `unbanned ${who}`, untimeout: () => `took ${who}'s timeout off`,
        delete: () => `deleted ${who}'s message${o.message_body ? `: “${String(o.message_body).slice(0, 60)}”` : ""}`,
        clear: () => "cleared the chat", warn: () => `warned ${who}${o.reason ? ` (${o.reason})` : ""}`,
        vip: () => `made ${who} a VIP`, unvip: () => `took VIP off ${who}`, mod: () => `made ${who} a mod`, unmod: () => `took mod off ${who}`,
        add_blocked_term: () => `blocked ${terms || "a term"}`, remove_blocked_term: () => `unblocked ${terms || "a term"}`,
        add_permitted_term: () => `allowed ${terms || "a term"}`, remove_permitted_term: () => `stopped allowing ${terms || "a term"}`,
        approve_unban_request: () => `approved ${req.user_name || "an"} unban request`, deny_unban_request: () => `denied ${req.user_name || "an"} unban request`,
        slow: () => `turned on slow mode${e.slow?.wait_time_seconds ? ` (${e.slow.wait_time_seconds}s)` : ""}`, slowoff: () => "turned off slow mode",
        followers: () => "turned on followers-only chat", followersoff: () => "turned off followers-only chat",
        subscribers: () => "turned on subscriber-only chat", subscribersoff: () => "turned off subscriber-only chat",
        emoteonly: () => "turned on emote-only chat", emoteonlyoff: () => "turned off emote-only chat",
        uniquechat: () => "turned on unique chat", uniquechatoff: () => "turned off unique chat",
        raid: () => `started a raid to ${who}`, unraid: () => "called off the raid",
      };
      let what = (W[e.action] || (() => String(e.action || "did something").replace(/_/g, " ")))();
      if (what.endsWith(" an unban request") === false) what = what.replace(/ (\S+) unban request$/, (m, n) => ` ${n}'s unban request`);
      let modBy = e.moderator_user_name || e.moderator_user_login || "A mod";
      if (String(e.moderator_user_login || "").toLowerCase() === me.login && toolBy && Date.now() - toolBy.at < 8000 && toolBy.by && toolBy.by !== me.login) modBy = toolBy.by;
      modLog.unshift({ at: Date.now(), by: modBy, what });
      modLog.splice(40);
      if (/blocked|allowed|term/.test(e.action)) loadTerms().then(toolsChanged);
      if (/unban_request/.test(e.action)) loadUnbans().then(toolsChanged);
      toolsChanged();
    }
    function toolRedeemed(e) {
      toolReds.unshift({
        id: e.id, rid: e.reward?.id || "", title: e.reward?.title || "a reward", cost: Number(e.reward?.cost) || 0, user: e.user_name || e.user_login || "Someone",
        input: e.user_input || "", at: Date.parse(e.redeemed_at) || Date.now(), status: String(e.status || "unfulfilled").toLowerCase(), own: ownRewards.has(e.reward?.id),
      });
      toolReds.splice(20);
      toolsChanged();
    }
    // A permission Mod tools needs and this sign-in hasn't got: say so in chat once, with the
    // button to give it, and tell the mod why it didn't happen.
    function needsOK(scope, what) {
      if (canTool(scope)) return null;
      if (!toolsAsked && host.onSignIn) {
        toolsAsked = true;
        addSystem("Your mods want to use Mod tools (raids, polls, chat modes, blocked words and more). Twitch needs your OK once.", { label: "Allow", run: () => host.onSignIn() });
      }
      return { ok: false, say: `${me.login} needs to allow ${what} once. They've been asked in their chat.` };
    }
    // Who asked for the last Mod tools action: Twitch logs it as the streamer (their sign-in
    // did it), so the mod log credits the mod who asked instead.
    let toolBy = null;
    async function runTool(a, x, by) {
      if (channel !== me.login) return { ok: false, say: "Only the streamer's own chat dock can do that." };
      toolBy = { by, at: Date.now() };
      if (a === "refund" || a === "fulfill") {
        const no = needsOK("channel:manage:redemptions", "channel point refunds");
        if (no) return no;
        const red = toolReds.find((r) => r.id === x.id);
        const what = red ? `${red.user}'s ${red.title}` : "that redemption";
        const q = new URLSearchParams({ broadcaster_id: broadcasterId, reward_id: x.rid || red?.rid || "", id: x.id || "" });
        const r = await call(`/channel_points/custom_rewards/redemptions?${q}`, { method: "PATCH", body: JSON.stringify({ status: a === "refund" ? "CANCELED" : "FULFILLED" }) });
        if (r.ok) {
          if (red) red.status = a === "refund" ? "canceled" : "fulfilled";
          toolsChanged();
          addSystem(`${by} ${a === "refund" ? "refunded" : "completed"} ${what}${a === "refund" && red?.cost ? ` (${red.cost.toLocaleString()} points back)` : ""}.`);
          return { ok: true, say: a === "refund" ? `Refunded ${what}${red?.cost ? `: ${red.cost.toLocaleString()} points back` : ""}.` : `Marked ${what} as done.` };
        }
        if (r.status === 403 || r.status === 404) return { ok: false, say: `Twitch only lets StreamSpace ${a === "refund" ? "refund" : "complete"} rewards made with StreamSpace. Use Twitch's reward queue for this one.` };
        if (r.status === 400) return { ok: false, say: `${what} was already refunded or completed.` };
        return { ok: false, say: await why(r, "Twitch didn't accept that.") };
      }
      if (a === "mode") {
        const no = needsOK("moderator:manage:chat_settings", "chat modes");
        if (no) return no;
        const NAMES = { slow: "Slow mode", followers: "Followers-only chat", emote: "Emote-only chat", sub: "Subscriber-only chat", unique: "Unique chat" };
        let body, on;
        if (x.k === "slow") {
          on = x.v === true || x.v > 0;
          body = { slow_mode: on, ...(on ? { slow_mode_wait_time: typeof x.v === "number" ? Math.max(3, Math.min(120, x.v)) : 30 } : {}) };
        } else if (x.k === "followers") {
          on = x.v !== false;
          body = { follower_mode: on, ...(on ? { follower_mode_duration: typeof x.v === "number" ? x.v : 10 } : {}) };
        } else if (NAMES[x.k]) {
          on = !!x.v;
          body = { [{ emote: "emote_mode", sub: "subscriber_mode", unique: "unique_chat_mode" }[x.k]]: on };
        } else return { ok: false, say: "That isn't a chat mode." };
        const r = await call(`/chat/settings?broadcaster_id=${encodeURIComponent(broadcasterId)}&moderator_id=${encodeURIComponent(me.id)}`, { method: "PATCH", body: JSON.stringify(body) });
        if (!r.ok) return { ok: false, say: await why(r, "Twitch didn't change the chat mode.") };
        try { chatModes = modesFrom((await r.json()).data?.[0] || {}); } catch {}
        toolsChanged();
        addSystem(`${by} turned ${NAMES[x.k].toLowerCase()} ${on ? "on" : "off"}.`);
        return { ok: true, say: `${NAMES[x.k]} is ${on ? "on" : "off"}.` };
      }
      if (a === "snooze") return snoozeAd(by, x?.v);
      const b = encodeURIComponent(broadcasterId);
      // Twitch's own mod log (channel.moderate) doesn't carry these, so the dock's log takes them
      // straight from here: every mod then sees them under Mod actions in Mod tools.
      const OWN_LOG = ["automod", "poll", "endpoll", "pred", "predlock", "predwin", "predcancel", "info", "shoutout", "held", "shield", "announce", "clip", "marker", "commercial"];
      const done = (say, chatSay, logSay) => {
        const line = chatSay || logSay;
        if (line && OWN_LOG.includes(a)) {
          modLog.unshift({ at: Date.now(), by, what: line.replace(`${by} `, "").replace(/\.$/, "") });
          modLog.splice(40);
        }
        toolsChanged();
        if (chatSay) addSystem(chatSay);
        return { ok: true, say };
      };
      const clean = (v, max) => String(v || "").replace(/\s+/g, " ").trim().slice(0, max);
      const userId = async (login) => { try { return (await (await call(`/users?login=${encodeURIComponent(login)}`)).json()).data?.[0] || null; } catch { return null; } };
      if (a === "clear") {
        const no = needsOK("moderator:manage:chat_messages", "clearing chat");
        if (no) return no;
        const r = await call(`/moderation/chat?${asModQ()}`, { method: "DELETE" });
        if (!r.ok) return { ok: false, say: await why(r, "Twitch didn't clear the chat.") };
        return done("Chat cleared.", `${by} cleared the chat.`);
      }
      if (a === "term") {
        const no = needsOK("moderator:manage:blocked_terms", "blocked terms");
        if (no) return no;
        if (x.add) {
          const text = clean(x.add, 500);
          if (text.length < 2) return { ok: false, say: "A blocked term needs at least 2 characters." };
          const r = await call(`/moderation/blocked_terms?${asModQ()}`, { method: "POST", body: JSON.stringify({ text }) });
          if (!r.ok) return { ok: false, say: await why(r, "Twitch didn't block that.") };
          try { const t = (await r.json()).data?.[0]; if (t) blockedTerms = [{ id: t.id, text: t.text }, ...(blockedTerms || []).filter((x2) => x2.id !== t.id)]; } catch {}
          return done(`“${text}” is blocked now.`, `${by} blocked the term “${text}”.`);
        }
        if (x.remove) {
          const r = await call(`/moderation/blocked_terms?${asModQ()}&id=${encodeURIComponent(x.remove)}`, { method: "DELETE" });
          if (!r.ok) return { ok: false, say: await why(r, "Twitch didn't unblock that.") };
          const t = (blockedTerms || []).find((x2) => x2.id === x.remove);
          blockedTerms = (blockedTerms || []).filter((x2) => x2.id !== x.remove);
          return done(`${t ? `“${t.text}”` : "That term"} isn't blocked anymore.`, `${by} unblocked ${t ? `“${t.text}”` : "a term"}.`);
        }
        return { ok: false, say: "Which term?" };
      }
      if (a === "automod") {
        const no = needsOK("moderator:manage:automod_settings", "AutoMod's level");
        if (no) return no;
        const level = Math.max(0, Math.min(4, Math.round(Number(x.level))));
        if (!Number.isFinite(level)) return { ok: false, say: "Pick a level from 0 to 4." };
        const r = await call(`/moderation/automod/settings?${asModQ()}`, { method: "PUT", body: JSON.stringify({ overall_level: level }) });
        if (!r.ok) return { ok: false, say: await why(r, "Twitch didn't change AutoMod.") };
        automodLevel = level;
        const NAME = ["off", "level 1 (less filtering)", "level 2", "level 3", "level 4 (most filtering)"][level];
        return done(`AutoMod is ${NAME}.`, `${by} set AutoMod to ${NAME}.`);
      }
      if (a === "unbanreq") {
        const no = needsOK("moderator:manage:unban_requests", "unban requests");
        if (no) return no;
        const req = unbanReqs.find((u) => u.id === x.id);
        const status = x.ok ? "approved" : "denied";
        const r = await call(`/moderation/unban_requests?${asModQ()}&unban_request_id=${encodeURIComponent(x.id || "")}&status=${status}`, { method: "PATCH" });
        if (!r.ok) return { ok: false, say: await why(r, "Twitch didn't answer that unban request.") };
        unbanReqs = unbanReqs.filter((u) => u.id !== x.id);
        const name = req?.user || "their";
        return done(`${x.ok ? "Approved" : "Denied"} ${req ? `${name}'s` : "the"} unban request.`, `${by} ${status} ${req ? `${name}'s` : "an"} unban request.`);
      }
      if (a === "poll") {
        const no = needsOK("channel:manage:polls", "polls");
        if (no) return no;
        const title = clean(x.title, 60);
        const choices = (x.choices || []).map((c) => clean(c, 25)).filter(Boolean).slice(0, 5);
        const duration = Math.max(15, Math.min(1800, Math.round(Number(x.dur) || 120)));
        if (!title || choices.length < 2) return { ok: false, say: "A poll needs a question and at least 2 choices." };
        const r = await call("/polls", { method: "POST", body: JSON.stringify({ broadcaster_id: broadcasterId, title, choices: choices.map((t) => ({ title: t })), duration }) });
        if (!r.ok) return { ok: false, say: await why(r, "Twitch didn't start the poll.") };
        await loadPollPred();
        return done(`Poll started: ${title}`, `${by} started a poll: ${title}`);
      }
      if (a === "endpoll") {
        const no = needsOK("channel:manage:polls", "polls");
        if (no) return no;
        const r = await call("/polls", { method: "PATCH", body: JSON.stringify({ broadcaster_id: broadcasterId, id: x.id || pollNow?.id, status: "TERMINATED" }) });
        if (!r.ok) return { ok: false, say: await why(r, "Twitch didn't end the poll.") };
        pollNow = null;
        pollPredSoon();
        return done("Poll ended.", `${by} ended the poll.`);
      }
      if (a === "pred") {
        const no = needsOK("channel:manage:predictions", "predictions");
        if (no) return no;
        const title = clean(x.title, 45);
        const outcomes = (x.outcomes || []).map((c) => clean(c, 25)).filter(Boolean).slice(0, 10);
        const win = Math.max(30, Math.min(1800, Math.round(Number(x.window) || 120)));
        if (!title || outcomes.length < 2) return { ok: false, say: "A prediction needs a question and at least 2 outcomes." };
        const r = await call("/predictions", { method: "POST", body: JSON.stringify({ broadcaster_id: broadcasterId, title, outcomes: outcomes.map((t) => ({ title: t })), prediction_window: win }) });
        if (!r.ok) return { ok: false, say: await why(r, "Twitch didn't start the prediction.") };
        await loadPollPred();
        return done(`Prediction started: ${title}`, `${by} started a prediction: ${title}`);
      }
      if (a === "predlock" || a === "predwin" || a === "predcancel") {
        const no = needsOK("channel:manage:predictions", "predictions");
        if (no) return no;
        const id = x.id || predNow?.id;
        const body = { broadcaster_id: broadcasterId, id, status: a === "predlock" ? "LOCKED" : a === "predwin" ? "RESOLVED" : "CANCELED", ...(a === "predwin" ? { winning_outcome_id: x.winner } : {}) };
        const r = await call("/predictions", { method: "PATCH", body: JSON.stringify(body) });
        if (!r.ok) return { ok: false, say: await why(r, "Twitch didn't change the prediction.") };
        const winner = predNow?.outcomes.find((o) => o.id === x.winner)?.title;
        await loadPollPred();
        if (a === "predlock") return done("Prediction locked: no more points in.", `${by} locked the prediction.`);
        if (a === "predwin") return done(`${winner || "That outcome"} wins the prediction.`, `${by} picked the winner: ${winner || "an outcome"}.`);
        return done("Prediction canceled: everyone got their points back.", `${by} canceled the prediction (points back).`);
      }
      if (a === "info") {
        const no = needsOK("channel:manage:broadcast", "the title and category");
        if (no) return no;
        const body = {};
        let gameName = "";
        if (x.title != null) {
          body.title = clean(x.title, 140);
          if (!body.title) return { ok: false, say: "The title can't be empty." };
        }
        if (x.game) {
          let g = null;
          // The exact name if Twitch has it (a mod picked it from the suggestions), else the top match.
          try {
            const want = clean(x.game, 100);
            const list = (await (await call(`/search/categories?query=${encodeURIComponent(want)}&first=10`)).json()).data || [];
            g = list.find((c) => c.name.toLowerCase() === want.toLowerCase()) || list[0];
          } catch {}
          if (!g) return { ok: false, say: `Twitch doesn't have a category like “${x.game}”.` };
          body.game_id = g.id;
          gameName = g.name;
        }
        if (!Object.keys(body).length) return { ok: false, say: "Nothing to change." };
        const r = await call(`/channels?broadcaster_id=${b}`, { method: "PATCH", body: JSON.stringify(body) });
        if (!r.ok) return { ok: false, say: await why(r, "Twitch didn't change the stream info.") };
        chanInfo = { title: body.title ?? chanInfo?.title ?? "", game: gameName || chanInfo?.game || "" };
        const said = [body.title ? `title: ${body.title}` : "", gameName ? `category: ${gameName}` : ""].filter(Boolean).join(", ");
        return done(`Changed the ${said}.`, `${by} changed the ${said}.`);
      }
      if (a === "vip") {
        const no = needsOK("channel:manage:vips", "VIPs");
        if (no) return no;
        const login = clean(x.login, 25).replace(/^@/, "").toLowerCase();
        const u = await userId(login);
        if (!u) return { ok: false, say: `Twitch doesn't know anyone called ${login}.` };
        const r = await call(`/channels/vips?broadcaster_id=${b}&user_id=${encodeURIComponent(u.id)}`, { method: x.on ? "POST" : "DELETE" });
        if (!r.ok) {
          if (r.status === 422) return { ok: false, say: x.on ? `${u.display_name} is already a VIP (or a mod).` : `${u.display_name} isn't a VIP.` };
          if (r.status === 409) return { ok: false, say: "No VIP spots left. Twitch gives more as the channel grows." };
          return { ok: false, say: await why(r, "Twitch didn't change that VIP.") };
        }
        return done(x.on ? `${u.display_name} is a VIP now.` : `${u.display_name} isn't a VIP anymore.`, `${by} ${x.on ? "made" : "took VIP off"} ${u.display_name}${x.on ? " a VIP" : ""}.`);
      }
      if (a === "shoutout") {
        const no = needsOK("moderator:manage:shoutouts", "shoutouts");
        if (no) return no;
        if (!x.to) return { ok: false, say: "Who should get the shoutout?" };
        const u = await userId(x.to);
        if (!u) return { ok: false, say: `Twitch doesn't know ${x.to}.` };
        const r = await call(`/chat/shoutouts?from_broadcaster_id=${b}&to_broadcaster_id=${encodeURIComponent(u.id)}&moderator_id=${encodeURIComponent(me.id)}`, { method: "POST" });
        if (!r.ok) return { ok: false, say: r.status === 429 ? "Twitch allows one shoutout every 2 minutes, and the same channel once an hour. Try again in a bit." : r.status === 400 ? "Shoutouts only work while the stream is live with someone watching." : await why(r, "Twitch didn't send the shoutout.") };
        shoutAt = Date.now();
        return done(`Shouted out ${u.display_name}.`, `${by} gave ${u.display_name} a shoutout.`);
      }
      // A message AutoMod is holding: let it through, or keep it out.
      if (a === "held") {
        const h = heldList.find((m) => m.id === x.id);
        if (!h) return { ok: false, say: "That message isn't waiting anymore." };
        const r = await call("/moderation/automod/message", { method: "POST", body: JSON.stringify({ user_id: me.id, msg_id: h.id, action: x.ok ? "ALLOW" : "DENY" }) });
        if (!r.ok && r.status !== 400 && r.status !== 404) return { ok: false, say: await why(r, "Twitch didn't accept that.") };
        heldEl.querySelector(`[data-id="${CSS.escape(h.id)}"]`)?.remove();
        heldEl.hidden = !heldEl.childElementCount;
        unhold(h.id);
        if (!r.ok) return { ok: false, say: "Someone already dealt with that message." };
        return done(x.ok ? `Let ${h.user}'s message through.` : `Kept ${h.user}'s message out.`, `${by} ${x.ok ? "allowed" : "denied"} a message from ${h.user} that AutoMod held.`);
      }
      if (a === "shield") {
        const no = needsOK("moderator:manage:shield_mode", "Shield Mode");
        if (no) return no;
        const r = await call(`/moderation/shield_mode?${asModQ()}`, { method: "PUT", body: JSON.stringify({ is_active: !!x.on }) });
        if (!r.ok) return { ok: false, say: await why(r, "Twitch didn't change Shield Mode.") };
        shieldOn = !!x.on;
        return done(`Shield Mode is ${x.on ? "on" : "off"}.`, `${by} turned Shield Mode ${x.on ? "on" : "off"}.`);
      }
      if (a === "announce") {
        const no = needsOK("moderator:manage:announcements", "announcements");
        if (no) return no;
        const message = clean(x.text, 500);
        if (!message) return { ok: false, say: "Type the announcement first." };
        const color = ["blue", "green", "orange", "purple"].includes(x.color) ? x.color : "primary";
        const r = await call(`/chat/announcements?${asModQ()}`, { method: "POST", body: JSON.stringify({ message, color }) });
        if (!r.ok) return { ok: false, say: await why(r, "Twitch didn't post the announcement.") };
        return done("Announcement posted in chat.", "", `${by} posted an announcement.`);
      }
      if (a === "clip") {
        const no = needsOK("clips:edit", "clips");
        if (no) return no;
        const r = await call(`/clips?broadcaster_id=${b}`, { method: "POST" });
        if (!r.ok) return { ok: false, say: r.status === 404 ? "Clips only work while the stream is live." : await why(r, "Twitch didn't make a clip.") };
        let id = "";
        try { id = (await r.json()).data?.[0]?.id || ""; } catch {}
        return done(`Clip made: the last 30 seconds.${id ? ` clips.twitch.tv/${id}` : ""}`, `${by} made a clip of the last 30 seconds.`);
      }
      if (a === "marker") {
        const no = needsOK("channel:manage:broadcast", "stream markers");
        if (no) return no;
        const description = clean(x.note, 140);
        const r = await call("/streams/markers", { method: "POST", body: JSON.stringify({ user_id: broadcasterId, ...(description ? { description } : {}) }) });
        if (!r.ok) return { ok: false, say: r.status === 404 ? "Markers only work while the stream is live (with past broadcasts turned on)." : await why(r, "Twitch didn't add a marker.") };
        return done(`Marker added${description ? `: ${description}` : ""}. It shows in the past broadcast.`, `${by} dropped a stream marker${description ? `: ${description}` : ""}.`);
      }
      if (a === "commercial") {
        const no = needsOK("channel:edit:commercial", "running an ad");
        if (no) return no;
        const length = [30, 60, 90, 120, 150, 180].includes(Number(x.length)) ? Number(x.length) : 60;
        const r = await call("/channels/commercial", { method: "POST", body: JSON.stringify({ broadcaster_id: broadcasterId, length }) });
        if (!r.ok) return { ok: false, say: r.status === 404 ? "Ads only run while the stream is live." : await why(r, "Twitch didn't run an ad.") };
        let msg = "";
        try { msg = (await r.json()).data?.[0]?.message || ""; } catch {}
        setTimeout(loadAds, 2000);
        return done(`Running a ${length}-second ad now.${msg ? ` ${msg}` : ""}`, `${by} ran a ${length}-second ad.`);
      }
      if (a === "unraid") {
        const no = needsOK("channel:manage:raids", "raids");
        if (no) return no;
        const r = await call(`/raids?broadcaster_id=${encodeURIComponent(broadcasterId)}`, { method: "DELETE" });
        if (!r.ok && r.status !== 404) return { ok: false, say: await why(r, "Twitch didn't call off the raid.") };
        const to = raidOut?.to;
        raidOut = null;
        clearTimeout(raidTimer);
        toolsChanged();
        if (to) addSystem(`${by} called off the raid to ${to}.`);
        return { ok: true, say: to ? `The raid to ${to} is called off.` : "No raid was on its way." };
      }
      return { ok: false, say: "This dock doesn't know how to do that." };
    }
    // A raid, once the streamer has OK'd it (dock.js asks them in chat).
    async function startRaid(to, by) {
      toolBy = { by, at: Date.now() };
      const no = needsOK("channel:manage:raids", "raids");
      if (no) return no;
      if (raidOut) return { ok: false, say: `A raid to ${raidOut.to} is already on its way.` };
      let target = "";
      try { target = (await (await call(`/users?login=${encodeURIComponent(to)}`)).json()).data?.[0]?.id || ""; } catch {}
      if (!target) return { ok: false, say: `Twitch doesn't know a channel called ${to}.` };
      const r = await call(`/raids?from_broadcaster_id=${encodeURIComponent(broadcasterId)}&to_broadcaster_id=${encodeURIComponent(target)}`, { method: "POST" });
      if (!r.ok) return { ok: false, say: r.status === 409 ? "A raid is already on its way." : await why(r, `Twitch wouldn't start a raid to ${to}.`) };
      raidOut = { to, at: Date.now(), by };
      clearTimeout(raidTimer);
      raidTimer = setTimeout(() => { raidOut = null; toolsChanged(); }, 3 * 60 * 1000); // in case Twitch never says it went
      toolsChanged();
      addSystem(`Raiding ${to}${by ? ` (asked by ${by})` : ""}. It goes in about 90 seconds, or press Raid Now on Twitch.`);
      return { ok: true, say: `Raiding ${to}: it goes in about 90 seconds.` };
    }

    // ----- Who came with a raid ---------------------------------------------------------
    // Twitch's own chat highlights raiders, but doesn't tell apps who they are: a raid
    // notice only says which channel and how many. Guessing from who turns up around then
    // marks people who have nothing to do with the raid, so a line is only marked with
    // proof: its chatter wasn't in this chat before the raid, and was seen in the raiding
    // channel's chat (seeThere(): who Twitch's public chat says is in it as the raid
    // lands, and who chatted there lately). Their lines are marked for RAIDER_MS. No
    // proof, no mark: a raider nobody saw over there goes unmarked, rather than someone
    // who only happened to arrive then being marked.
    const raids = []; // { at, from, login, pic, color, present: who was here before it, theirs: who was seen in their chat }
    const firstSpoke = new Map(); // login -> when this page first saw them chat
    const presentNow = new Set(); // everyone Twitch has said is here
    // Twitch says they're here, as of `at` (a list is as of when it was asked for).
    function noteHere(login, at = Date.now()) {
      login = String(login || "").toLowerCase();
      if (!login || presentNow.has(login)) return;
      presentNow.add(login);
      for (const r of raids) if (at < r.at) r.present.add(login); // a list asked for before the raid, answered after it
    }
    function raidOf(login, old) {
      if (!firstSpoke.has(login)) firstSpoke.set(login, old ? 0 : Date.now());
      const first = firstSpoke.get(login);
      const now = Date.now();
      for (let i = raids.length - 1; i >= 0; i--) {
        const r = raids[i];
        if (now - r.at > RAIDER_MS) break;
        if (first < r.at || r.present.has(login)) continue; // here before this raid (maybe with an earlier one)
        if (r.theirs.has(login)) return r;
      }
      return null;
    }
    function tagRaider(line, raid) {
      line.classList.add("oc-line--raider");
      if (raid.color) {
        // In the raiding streamer's name color, with words that stay readable on it.
        line.style.setProperty("--raid", raid.color);
        line.style.setProperty("--raid-ink", inkFor(raid.color));
        line.style.setProperty("--raid-tag", underWhite(raid.color));
      }
      const tag = el("span", "oc-raidtag", "raid");
      tag.title = `Came in with ${raid.from}'s raid (they were in ${raid.from}'s chat, and not in this one before it)`;
      if (raid.mods.has(line.dataset.login)) swordTag(tag, raid);
      if (raid.pic) {
        // The raiding streamer's picture, small, so it's clear whose raid they came with.
        const pic = el("img", "oc-raidtag__pic");
        pic.src = raid.pic;
        pic.alt = "";
        tag.prepend(pic);
      }
      line.querySelector(".oc-name")?.before(tag, " ");
      raidKnown(line, raid);
    }
    // People in the raid you already know (Alex, 2026-12-20): raiders who follow you or have
    // chatted here before, as small pictures on the raid card, up to 8, then "+N". (Twitch
    // doesn't let an app see who the raider follows, so this is who you both have.)
    function raidKnown(line, raid) {
      const uid = line.dataset.uid, card = raid.card;
      if (!uid || !card || (raid.known ||= new Set()).has(uid)) return;
      raid.known.add(uid);
      const c = memory().chat[uid];
      const chattedBefore = !!c && c[0] < raid.at - 1000;
      aboutPerson(uid).then((a) => {
        if (!chattedBefore && !a.follow) return;
        let sec = card.about.querySelector(".oc-raid__known");
        if (!sec) {
          sec = el("div", "oc-raid__sec oc-raid__known");
          sec.append(el("div", "oc-raid__label", "People you know in this raid"), el("div", "oc-raid__faces"));
          card.about.insertBefore(sec, card.about.querySelector(".oc-raid__note--foot"));
          card.about.hidden = false;
        }
        const faces = sec.querySelector(".oc-raid__faces");
        const name = a.user?.display_name || line.dataset.name || line.dataset.login;
        const why = chattedBefore ? "has chatted here before" : "follows you";
        const shown = faces.querySelectorAll(".oc-raid__face").length;
        if (shown >= 8) {
          const more = faces.querySelector(".oc-raid__more") || faces.appendChild(el("span", "oc-raid__more"));
          more.dataset.n = String((Number(more.dataset.n) || 0) + 1);
          more.textContent = `+${more.dataset.n}`;
          return;
        }
        const face = el("img", "oc-raid__face");
        face.src = (a.user?.profile_image_url || raid.pic || "").replace("%{width}", "70").replace("%{height}", "70");
        face.alt = name;
        face.title = `${name} ${why}`;
        faces.append(face);
      }).catch(() => {});
    }
    // One of the raiding streamer's mods: a sword in their raid tag, in the tag's own colors
    // (not green; Alex, 12-14). Only with proof: Twitch's mod badge on their lines in the
    // raiding channel's chat (its history, or what's said there as the raid lands). No
    // badge seen, no sword, the same rule as the raid tag itself.
    const RAID_SWORD = '<svg class="oc-raidtag__sword" viewBox="0 0 16 16" width="11" height="11" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M11 1h3v1h-3zM10 2h3v1h-3zM9 3h3v1h-3zM8 4h3v1h-3zM7 5h3v1h-3zM6 6h3v1h-3zM2 7h2v1h-2zM5 7h3v1h-3zM3 8h4v1h-4zM4 9h2v1h-2zM4 10h3v1h-3zM3 11h2v1h-2zM6 11h2v1h-2zM1 12h3v1h-3zM7 12h1v1h-1zM1 13h3v1h-3zM2 14h1v1h-1z"/><path fill="currentColor" opacity=".62" d="M14 1h1v1h-1zM13 2h2v1h-2zM12 3h3v1h-3zM11 4h3v1h-3zM10 5h3v1h-3zM9 6h3v1h-3zM8 7h3v1h-3zM7 8h3v1h-3zM6 9h3v1h-3zM7 10h1v1h-1z"/></svg>';
    function swordTag(tag, raid) {
      if (tag.querySelector(".oc-raidtag__sword")) return;
      tag.insertAdjacentHTML("beforeend", RAID_SWORD);
      tag.title = `${raid.from}'s mod. Came in with ${raid.from}'s raid (they were in ${raid.from}'s chat with a mod badge, and not in this one before it)`;
    }
    function markRaidMods(r) {
      for (const line of list.querySelectorAll(".oc-line--raider[data-login]")) {
        const tag = line.querySelector(".oc-raidtag");
        if (tag && r.mods.has(line.dataset.login) && raidOf(line.dataset.login) === r) swordTag(tag, r);
      }
    }
    // Proof can arrive a moment after someone's first line: mark what's already on screen.
    function markRaiders() {
      if (!setting("raiders")) return;
      for (const line of list.querySelectorAll(".oc-line[data-login]:not(.oc-line--raider)")) {
        const login = line.dataset.login;
        if (line.dataset.staff || login === me.login || !firstSpoke.has(login)) continue;
        const raid = raidOf(login);
        if (raid) tagRaider(line, raid);
      }
    }
    // Who was in the raiding channel's chat. Two looks, both public and neither signed in:
    // the names Twitch's public chat gives for that channel as the raid lands, and who
    // chatted there in the last RAID_CHATTED_MS (the same history service this chat's own
    // old lines come from).
    function seeThere(r) {
      const found = (logins) => {
        let fresh = false;
        for (const l of logins) {
          const login = String(l || "").toLowerCase();
          if (!login || login.startsWith("justinfan") || r.theirs.has(login)) continue;
          r.theirs.add(login);
          fresh = true;
        }
        if (fresh) markRaiders();
      };
      // Their mods: lines over there carrying Twitch's mod badge (the streamer's own don't count).
      const modsFrom = (raws) => {
        let fresh = false;
        for (const raw of raws) {
          const m = /^@(\S+) :(\w+)!\S+ PRIVMSG /.exec(raw);
          const login = m?.[2].toLowerCase();
          if (!login || login === r.login || r.mods.has(login)) continue;
          if (!/(?:^|;)mod=1(?:;|$)/.test(m[1]) && !/(?:^|;)badges=(?:[^;]*,)?moderator\//.test(m[1])) continue;
          r.mods.add(login);
          fresh = true;
        }
        if (fresh) markRaidMods(r);
      };
      found([r.login]); // the raiding streamer, coming along
      if (urls.history) {
        fetch(`${urls.history}/${encodeURIComponent(r.login)}?limit=800`).then((x) => x.json()).then((j) => {
          const since = r.at - RAID_CHATTED_MS;
          found((j.messages || []).map((raw) => {
            const m = /^@(\S+) :(\w+)!\S+ PRIVMSG /.exec(raw);
            const sent = Number(/(?:^|;)(?:tmi-sent-ts|rm-received-ts)=(\d+)/.exec(m?.[1] || "")?.[1]);
            return m && !(sent < since) ? m[2] : "";
          }));
          modsFrom(j.messages || []);
        }).catch(() => {});
      }
      if (urls.irc) {
        try {
          const ws = new WebSocket(urls.irc(r.login));
          ws.onopen = () => {
            ws.send("CAP REQ :twitch.tv/membership twitch.tv/tags"); // tags: who has a mod badge there
            ws.send(`NICK justinfan${Math.floor(Math.random() * 90000) + 10000}`);
            ws.send(`JOIN #${r.login}`);
          };
          ws.onmessage = (e) => {
            const names = [];
            for (const line of String(e.data).split("\r\n")) {
              if (line.startsWith("PING")) ws.send("PONG :tmi.twitch.tv");
              const listed = / 353 \S+ = #\S+ :(.*)$/.exec(line)?.[1];
              if (listed) names.push(...listed.split(" "));
              const joined = /^:(\w+)!\S+ JOIN /.exec(line)?.[1];
              if (joined) names.push(joined);
            }
            found(names);
            modsFrom(String(e.data).split("\r\n"));
          };
          ws.onerror = () => {};
          timers.push(setTimeout(() => ws.close(), RAID_LOOK_MS));
        } catch {}
      }
    }
    // Twitch's full list, when this sign-in allows it (a mod's list of everyone here). Kept
    // fresh in the background, so at a raid the list from just before it is ready.
    let canListChatters = false;
    let powersOn = false; // Twitch tells us about every Power-up (REPORT_SCOPES)
    const POWERS = { message_effect: "Message effect", gigantify_an_emote: "Giant emote", celebration: "On-screen celebration" };
    let granted = []; // the permissions this sign-in has (from Twitch's validate)
    async function listChatters() {
      if (!canListChatters || !isMod || stopped) return;
      const asked = Date.now();
      try {
        let cursor = "";
        for (let page = 0; page < 20; page++) {
          // Not api(): a refusal here mustn't count as the sign-in ending.
          const r = await fetch(`${urls.helix}/chat/chatters?${modQuery()}&first=1000${cursor ? `&after=${encodeURIComponent(cursor)}` : ""}`, {
            headers: { Authorization: `Bearer ${host.token()}`, "Client-Id": host.clientId },
          });
          if (!r.ok) return;
          const j = await r.json();
          for (const c of j.data || []) {
            noteHere(c.user_login, asked);
            host.onHere?.(c.user_login, c.user_name); // the report's list of mods who were here
          }
          cursor = j.pagination?.cursor || "";
          if (!cursor) return;
        }
      } catch {}
    }
    (async () => {
      try {
        const r = await fetch(urls.validate, { headers: { Authorization: `OAuth ${host.token()}` } });
        if (!r.ok) return;
        const scopes = (await r.json()).scopes || [];
        granted = scopes;
        canListChatters = scopes.includes("moderator:read:chatters"); // whatever else is missing
        const hasExtras = EXTRA_SCOPES.every((sc) => scopes.includes(sc));
        // Your own channel, and this sign-in is missing any Mod tools permission: say so every
        // time the chat opens, with the button, until it's allowed. No waiting for a mod to
        // try a tool first. (One line covers it all, so the ad-break and mod-tools asks stay quiet.)
        const toolsMissing = channel === me.login && TOOL_SCOPES.some((sc) => !scopes.includes(sc));
        if (toolsMissing && host.onSignIn) {
          toolsAsked = adsAsked = true;
          addSystem("New Mod tools are ready for your mods (raids, polls, chat modes, ad breaks and more). Twitch needs your OK once.", { label: "Allow", run: () => host.onSignIn() });
        }
        loadTools();
        if (canListChatters) {
          listChatters();
          timers.push(setInterval(listChatters, CHATTERS_EVERY_MS));
        }
        if (!hasExtras && host.onSignIn && !toolsMissing) { // the Mod tools Allow above signs in for these too
          addSystem("Sign in once more to turn on the rest of custom chat: warn, whispers, follow dates, mutual follows, spotting raiders, and (on your own channel) channel points, hype trains, polls and predictions.", { label: "Sign in", run: () => host.onSignIn() });
        }
      } catch {}
    })();

    // Once a raid's card has scrolled up out of sight, a line the size of the folded ad timer
    // hangs at the top of chat for 15 seconds, so the raider isn't lost in a busy chat (Alex,
    // 2026-12-26). A click opens the whole card there, and that stays until it's closed.
    const RAID_LINE_MS = 15 * 1000;
    const raidWatch = new IntersectionObserver((entries) => {
      for (const e of entries) {
        // Above the chat's top edge, not below it, and not just the chat being hidden.
        if (e.isIntersecting || !list.clientHeight || !e.boundingClientRect.height || e.boundingClientRect.bottom > list.getBoundingClientRect().top + 1) continue;
        raidWatch.unobserve(e.target);
        raidGone(e.target);
      }
    }, { root: list });
    function raidGone(card) {
      const row = el("div", "oc-raidline");
      for (const p of ["--raid", "--raid-ink", "--raid-tag"]) row.style.setProperty(p, card.style.getPropertyValue(p));
      const who = card.querySelector(".oc-raid__name").textContent;
      const n = card.querySelector(".oc-raid__count").textContent.replace(/(\d)(\D*)$/, "$1 $2");
      const open = button("oc-raidline__open", "", () => {
        clearTimeout(gone);
        // The card as it is now, with everything that's been filled in since it came.
        const full = card.cloneNode(true);
        full.classList.remove("oc-pop");
        for (const k of Object.keys(full.dataset)) delete full.dataset[k];
        row.classList.add("oc-raidline--open");
        row.replaceChildren(full, x);
      }, `${who}'s raid: click to see who they are`);
      open.append(el("b", "oc-raidline__tag", "Raid"), el("span", "oc-raidline__words", `${who} · ${n}`));
      const x = button("oc-raidline__x", "×", () => {
        clearTimeout(gone);
        popOut(row);
      }, "Hide this");
      x.setAttribute("aria-label", "Hide this");
      const left = el("div", "oc-raidline__left"); // runs down with the 15 seconds
      left.style.animationDuration = `${RAID_LINE_MS}ms`;
      row.append(open, x, left);
      const gone = setTimeout(() => popOut(row), RAID_LINE_MS);
      raidSlot.append(row);
      popIn(row);
    }

    function gotRaid(from, login, pic, color) {
      const r = { at: Date.now(), from, login: String(login || from).toLowerCase(), pic, color, present: new Set(presentNow), theirs: new Set(), mods: new Set() };
      raids.push(r);
      if (raids.length > 20) raids.shift();
      if (setting("raiders")) seeThere(r);
      return r;
    }

    // Twitch's chat notices: raids, subs and gifts, cheers' badges, announcements, and the
    // same from the other channels in a shared chat ("shared_chat_" in front).
    const SUB_NOTICES = ["sub", "resub", "sub_gift", "community_sub_gift", "gift_paid_upgrade", "prime_paid_upgrade", "pay_it_forward"];
    const ANNOUNCE_COLORS = { BLUE: "#00b5f0", GREEN: "#00db84", ORANGE: "#ff9a1f", PURPLE: "#a970ff" };
    const tierName = (t, prime) => (prime ? "Prime" : t === "3000" ? "Tier 3" : t === "2000" ? "Tier 2" : "Tier 1");
    const plural = (n, one, many) => `${Number(n).toLocaleString()} ${Number(n) === 1 ? one : many}`;
    // How much room an event takes in chat, 0 (small) to 1 (huge): the bigger it is, the
    // bigger it's drawn (dock.css --s). Counted on a log scale, so 10,000 bits is big
    // without 100 bits being a speck.
    const sizeBy = (n, top) => Math.max(0, Math.min(1, Math.log10(Math.max(1, Number(n) || 1)) / Math.log10(top)));
    function eventSize(kind, e) {
      // Subs and resubs are always the plain one-sub size, whatever the months or tier, so
      // they never grow to look like gift bombs.
      if (kind === "sub" || kind === "resub") return 0;
      if (kind === "community_sub_gift") return sizeBy(e.community_sub_gift?.total, 100) * 0.85 + 0.15;
      if (kind === "watch_streak") return sizeBy(Number(e.watch_streak?.streak) || Number(String(e.system_message || "").match(/(\d[\d,]*)\s+consecutive/i)?.[1]?.replace(/,/g, "")), 300) * 0.8;
      if (kind === "bits_badge_tier") return sizeBy(e.bits_badge_tier?.tier, 1000000);
      if (kind === "charity_donation") {
        const a = e.charity_donation?.amount;
        return a ? sizeBy(a.value / 10 ** (a.decimal_places ?? 2), 1000) : 0.3;
      }
      return 0.15;
    }
    // How a notice is drawn: { icon, tone, value (big), what, label (a small tag), who (the smaller line) }.
    function eventLook(kind, e) {
      const name = e.chatter_is_anonymous ? "Anonymous" : e.chatter_user_name || "Someone";
      const sys = e.system_message || "";
      if (kind === "watch_streak") {
        const n = Number(e.watch_streak?.streak) || Number(sys.match(/(\d[\d,]*)\s+consecutive/i)?.[1]?.replace(/,/g, "")) || 0;
        return { icon: "flame", tone: "streak", value: n ? Number(n).toLocaleString() : "", what: "stream watch streak", who: `${name} watched ${n ? plural(n, "stream", "streams") : "streams"} in a row` };
      }
      if (kind === "sub") {
        const s2 = e.sub || {};
        const months = s2.duration_months > 1 ? ` for ${s2.duration_months} months` : "";
        // Twitch's "sub" is someone subscribing for the first time (coming back is "resub"):
        // a new supporter, so it's made a little more of (oc-event--first: a bigger icon that
        // pops in with a few sparkles, and a shine across the card).
        return { icon: s2.is_prime ? "crown" : "star", tone: "sub", first: true, value: "", what: `New ${tierName(s2.sub_tier, s2.is_prime)} sub`, label: "First-time sub", who: `${name} subscribed for the first time${months}` };
      }
      if (kind === "resub") {
        const r = e.resub || {};
        const months = r.cumulative_months || Number(sys.match(/(\d+) months/)?.[1]) || 0;
        const streak = r.streak_months > 1 ? ` · ${r.streak_months}-month streak` : "";
        return { icon: r.is_prime ? "crown" : "star", tone: "sub", value: months ? String(months) : "", what: months ? `${months === 1 ? "month" : "months"} subscribed` : "Resubscribed", label: months ? "Resub" : "", who: `${name} · ${tierName(r.sub_tier, r.is_prime)}${streak}` };
      }
      if (kind === "sub_gift") {
        const g = e.sub_gift || {};
        const total = g.cumulative_total ? ` · ${plural(g.cumulative_total, "gift", "gifts")} in this channel` : "";
        return { icon: "giftfill", tone: "gift", value: "", what: `Gifted a ${tierName(g.sub_tier)} sub to ${g.recipient_user_name || "someone"}`, who: `${name}${total}`, gifter: name };
      }
      if (kind === "community_sub_gift") {
        const g = e.community_sub_gift || {};
        const total = g.cumulative_total ? ` · ${plural(g.cumulative_total, "gift", "gifts")} in this channel` : "";
        return { icon: "giftfill", tone: "gift", value: String(g.total || ""), what: `${tierName(g.sub_tier)} gift ${g.total === 1 ? "sub" : "subs"}`, who: `${name} is gifting to the community${total}`, gifter: name };
      }
      if (kind === "gift_paid_upgrade" || kind === "prime_paid_upgrade") {
        return { icon: "star", tone: "sub", value: "", what: "Kept their sub going", who: sys || `${name} upgraded their sub` };
      }
      if (kind === "pay_it_forward") return { icon: "giftfill", tone: "gift", value: "", what: "Paid it forward", who: sys || name };
      if (kind === "bits_badge_tier") {
        const tier = e.bits_badge_tier?.tier || Number(sys.match(/(\d[\d,]*) bits/i)?.[1]?.replace(/,/g, "")) || 0;
        // A badge unlocked, not bits arriving: "Bits badge unlocked" is the headline, the tier
        // a small tag ("10,000 bits"), in the cheers' pink-purple, and who unlocked it bold.
        return { icon: "gem", tone: "badge", value: "", what: "Bits badge unlocked", label: tier ? `${Number(tier).toLocaleString()} bits` : "", who: name, gifter: name };
      }
      if (kind === "charity_donation") {
        const c = e.charity_donation || {};
        const a = c.amount;
        const money = a ? (a.value / 10 ** (a.decimal_places ?? a.decimal_place ?? 2)).toLocaleString(undefined, { style: "currency", currency: a.currency || "USD" }) : "";
        return { icon: "heartfill", tone: "charity", value: money, what: "donated", who: `${name}${c.charity_name ? ` to ${c.charity_name}` : ""}` };
      }
      return null;
    }

    // ----- Memory of your own channel: who has chatted here and who has raided you -----
    // Kept on this computer only (this page's storage), per channel, counted from the day it
    // starts. The raid card uses it: "Raided you before", "Chatted here 14 times".
    // chat: user id -> [first seen, last seen, messages, login]; raids: user id -> [times, last, viewers]
    let mem = null;
    let memTimer = 0;
    const memKey = () => `ocMemory:${broadcasterId || channel}`;
    function memory() {
      if (mem) return mem;
      try { mem = JSON.parse(localStorage.getItem(memKey())) || {}; } catch { mem = {}; }
      mem.chat ||= {};
      mem.raids ||= {};
      mem.since ||= Date.now();
      return mem;
    }
    function memSave() {
      clearTimeout(memTimer);
      memTimer = setTimeout(() => {
        const m = memory();
        const ids = Object.keys(m.chat);
        if (ids.length > 4000) for (const id of ids.sort((a, b) => m.chat[a][1] - m.chat[b][1]).slice(0, ids.length - 4000)) delete m.chat[id];
        try { localStorage.setItem(memKey(), JSON.stringify(m)); } catch {}
      }, 3000);
    }
    function memChat(uid, login) {
      if (!uid) return;
      const m = memory(), now = Date.now(), c = m.chat[uid];
      m.chat[uid] = c ? [c[0], now, c[2] + 1, login || c[3]] : [now, now, 1, login || ""];
      memSave();
    }
    // Before counting this raid, what we knew; then count it.
    function memRaid(uid, viewers) {
      const m = memory();
      const before = { raid: m.raids[uid] ? [...m.raids[uid]] : null, chat: m.chat[uid] ? [...m.chat[uid]] : null, since: m.since };
      const r = m.raids[uid];
      m.raids[uid] = [(r?.[0] || 0) + 1, Date.now(), viewers || 0];
      memSave();
      return before;
    }

    // ----- A raider, at a glance (the raid card's "about them") -----
    let myChannelInfo = null;
    async function myChannel() {
      if (myChannelInfo && Date.now() - myChannelInfo.at < 10 * 60 * 1000) return myChannelInfo.c;
      const c = (await quiet(`/channels?broadcaster_id=${broadcasterId}`))?.data?.[0] || null;
      myChannelInfo = { at: Date.now(), c };
      return c;
    }
    // A bio, simplified: no links, emails, emoji or "Discord: … | Business: …" bits, just the
    // first sentence or two, kept short.
    function simpleBio(text) {
      if (!text) return "";
      const parts = String(text).split(/\s*[|•·\n]+\s*/).filter((p) => !/(discord|business|e-?mail|contact|inquir|twitter|tiktok|instagram|youtube|x\.com|socials?|merch|donat|tips?:|sponsor)/i.test(p));
      let t = parts.join(". ")
        .replace(/https?:\/\/\S+/gi, "").replace(/\b\S+\.(gg|com|tv|net|org|io|ly|me|co)\/\S*/gi, "").replace(/\S+@\S+\.\S+/g, "")
        .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, "").replace(/\s+/g, " ").replace(/\s+([.,!?])/g, "$1").replace(/([.!?]){2,}/g, "$1").trim();
      const sentences = t.match(/[^.!?]+[.!?]?/g) || [];
      let out = "";
      for (const sn of sentences) {
        if (out && (out + sn).length > 120) break;
        out += sn;
      }
      out = out.trim() || t;
      return out.length > 130 ? `${out.slice(0, 127).replace(/\s+\S*$/, "")}…` : out;
    }
    // How many follow a channel: Twitch gives anyone signed in the total (not the list).
    async function followerCount(uid) {
      const f = await quiet(`/channels/followers?broadcaster_id=${encodeURIComponent(uid)}&first=1`);
      return typeof f?.total === "number" ? f.total : null;
    }
    // 950, 1.2K, 12.4K, 124K, 1.2M (the exact number is in the tooltip).
    const compact = (n) => (n < 1000 ? String(n) : n < 999500 ? `${(n / 1000).toFixed(n < 1e5 ? 1 : 0).replace(/\.0$/, "")}K` : `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`);

    // The raid card, filled in a moment after it shows, in order of what a streamer needs:
    // how big they are and what they stream (under the name), then your connection (do they
    // follow you, have they raided or chatted here before), then their bio, then what you have
    // in common, and last, small, since when raids and chat have been counted. (Twitch only lets an app see the follows of whoever is signed in, so channels you
    // both follow can't be shown.)
    async function raidAbout(uid, card, before) {
      // Do you follow them back? Only on your own channel, with permission to see your follows.
      const youFollow = channel === me.login && granted.includes("user:read:follows")
        ? quiet(`/channels/followed?user_id=${me.id}&broadcaster_id=${encodeURIComponent(uid)}`).then((f) => (f ? !!f.data?.[0] : null))
        : Promise.resolve(null);
      const [a, mine, followers, back] = await Promise.all([aboutPerson(uid), myChannel(), followerCount(uid), youFollow]);
      const theirs = a.channel || {};
      const same = (x, y) => x && y && String(x).toLowerCase() === String(y).toLowerCase();

      // Under the name: followers, and what they stream.
      const sub = [];
      if (followers !== null) sub.push(`${compact(followers)} ${followers === 1 ? "follower" : "followers"}`);
      if (theirs.game_name) sub.push(theirs.game_name);
      // Partner or affiliate, beside the name.
      const kind = a.user?.broadcaster_type;
      if (kind === "partner" || kind === "affiliate") card.name.after(el("span", `oc-raid__kind oc-raid__kind--${kind}`, kind === "partner" ? "Partner" : "Affiliate"));
      if (sub.length) {
        card.sub.replaceChildren(...sub.flatMap((t, i) => (i ? [el("span", "oc-raid__dot", "·"), el("span", null, t)] : [el("span", null, t)])));
        if (followers !== null) card.sub.firstChild.title = `${followers.toLocaleString()} ${followers === 1 ? "follower" : "followers"}`;
        card.sub.hidden = false;
      }
      // Follow them back (Alex, 2026-12-20): "Following" if you already do. Twitch lets no app
      // follow for you, so Follow opens their channel in a new tab, where Twitch's own Follow
      // button is.
      if (back) card.sub.after(el("span", "oc-raid__follow oc-raid__follow--on", "Following"));
      else {
        const f = el("a", "oc-raid__follow", "Follow");
        f.href = card.name.href;
        f.target = "_blank";
        f.rel = "noopener noreferrer";
        card.sub.after(f);
      }

      // You two: good news in green, firsts quietly.
      const you = [];
      const row = (good, strong, rest = "") => {
        const r = el("div", `oc-raid__rel${good ? " oc-raid__rel--yes" : ""}`);
        r.append(el("b", null, strong));
        if (rest) r.append(el("span", "oc-raid__when", ` · ${rest}`));
        return r;
      };
      const ago = (t) => (Date.now() - t < 86400000 ? "today" : `${howLong(t)} ago`);
      // From Twitch: do they follow you (left out when this sign-in can't see follows).
      if (a.follow && back) {
        // Mutual follow: their picture, small, beside it.
        const r = row(true, "Mutual follow", `they followed you ${howLong(a.follow.followed_at)} ago`);
        const face = el("img", "oc-raid__face oc-raid__face--inline");
        face.src = card.pic || "";
        face.alt = "";
        r.prepend(face);
        r.classList.add("oc-raid__rel--mutual");
        you.push(r);
      } else if (a.follow) you.push(row(true, "Follows you", howLong(a.follow.followed_at)));
      else if (a.follow === false) you.push(row(false, "Doesn't follow you yet"));
      // From this computer's memory of the channel: only what custom chat saw while it was
      // open, from the day it started remembering (Twitch keeps no raid or chat history for
      // apps), so the card says since when.
      if (before) {
        you.push(before.raid ? row(true, `Raided you ${before.raid[0]}×`, `last ${ago(before.raid[1])}`) : row(false, "No raids from them before"));
        you.push(before.chat ? row(true, "Chatted here", `${plural(before.chat[2], "message", "messages")} · last ${ago(before.chat[1])}`) : row(false, "Hasn't chatted here"));
      }
      // How long they've been on Twitch.
      if (a.user?.created_at) you.push(row(false, "On Twitch", `${howLong(a.user.created_at)}`));
      if (you.length) {
        const sec = el("div", "oc-raid__sec");
        sec.append(el("div", "oc-raid__label", "Connection"), ...you);
        card.about.append(sec);
      }
      // What they were streaming just now, in their own title.
      if (theirs.title) {
        const now = el("div", "oc-raid__now");
        now.append(el("span", "oc-raid__nowlabel", "Was streaming"), el("span", "oc-raid__nowtitle", theirs.title));
        card.about.append(now);
      }

      // Their bio, in their words, before what you have in common.
      const bio = simpleBio(a.user?.description);
      if (bio) card.about.append(el("div", "oc-raid__bio", bio));

      // In common: the same game, and tags you share.
      const common = [];
      if (same(theirs.game_name, mine?.game_name)) common.push(`Also streams ${theirs.game_name}`);
      const myTags = new Set((mine?.tags || []).map((x) => String(x).toLowerCase()));
      common.push(...(theirs.tags || []).filter((x) => myTags.has(String(x).toLowerCase())).slice(0, 3));
      if (common.length) {
        const sec = el("div", "oc-raid__sec");
        const chips = el("div", "oc-raid__facts");
        for (const c of common) chips.append(el("span", "oc-raid__fact", c));
        sec.append(el("div", "oc-raid__label", "In common"), chips);
        card.about.append(sec);
      }

      // Last, small: since when this computer has been counting raids and chat.
      if (you.length && before?.since) card.about.append(el("div", "oc-raid__note oc-raid__note--foot", `Raids and chat counted since ${longDate(before.since)}, while custom chat was open.`));
      card.about.hidden = !card.about.childElementCount;
      if (!card.about.hidden) popIn(card.about, "oc-pop-late", 700);
    }

    function noticeLine(e) {
      const kind = String(e.notice_type || "").replace(/^shared_chat_/, "");
      const what = SUB_NOTICES.includes(kind) ? "sub" : kind === "bits_badge_tier" || kind === "charity_donation" ? "gold" : kind;
      const line = el("div", `oc-line oc-notice oc-notice--${what}`);
      const fromChannel = e.source_broadcaster_user_id && e.source_broadcaster_user_id !== broadcasterId ? e.source_broadcaster_user_name : "";
      if (kind === "raid" && e.raid) {
        // Who's raiding, with how many, their picture, and a quick welcome.
        const r = e.raid;
        const raidColor = safeColor(e.color);
        if (raidColor) {
          line.style.setProperty("--raid", raidColor);
          line.style.setProperty("--raid-ink", inkFor(raidColor)); // white or dark, whichever reads
          line.style.setProperty("--raid-tag", underWhite(raidColor)); // the color, dark enough for white words
        }
        const raidPic = r.profile_image_url ? r.profile_image_url.replace("%{width}", "70").replace("%{height}", "70") : "";
        const raidRec = fromChannel ? null : gotRaid(r.user_name || r.user_login, r.user_login, raidPic, raidColor);
        const head = el("div", "oc-raid");
        // The raider's picture, plain: RAID across the top says what it is, so no badge on
        // its corner (Alex, 2026-12-20).
        const picWrap = el("span", "oc-raid__picwrap");
        if (r.profile_image_url) {
          const pic = el("img", "oc-raid__pic");
          pic.src = raidPic;
          pic.alt = "";
          picWrap.append(pic);
        }
        head.append(picWrap);
        // Who, and how many: the name (with followers and what they stream under it, once
        // Twitch answers) and the raider count, big, on the right.
        const words = el("div", "oc-raid__words");
        const name = el("a", "oc-raid__name", r.user_name || r.user_login);
        name.href = `https://www.twitch.tv/${encodeURIComponent(r.user_login || "")}`;
        name.target = "_blank";
        name.rel = "noopener noreferrer";
        const n = Number(r.viewer_count) || 0;
        const sub = el("div", "oc-raid__sub");
        sub.hidden = true;
        words.append(name, sub);
        const count = el("div", "oc-raid__count");
        count.append(el("b", null, n.toLocaleString()), el("span", null, n === 1 ? "raider" : "raiders"));
        head.append(words, count);
        line.setAttribute("aria-label", `${r.user_name || r.user_login} is raiding with ${n.toLocaleString()} ${n === 1 ? "viewer" : "viewers"}`);
        // "RAID" across the top, above the picture (Alex, 2026-12-20).
        const top = el("div", "oc-raid__top");
        const topIcon = el("span", "oc-raid__topicon");
        topIcon.innerHTML = glyph("raid", 11);
        top.append(topIcon, el("span", "oc-raid__title", fromChannel ? `Raid · to ${fromChannel}` : "Raid"));
        line.append(top, head);
        // About them, filled in a moment later from Twitch and this channel's memory.
        if (r.user_id && !fromChannel) {
          const about = el("div", "oc-raid__about");
          about.hidden = true;
          line.append(about);
          if (raidRec) raidRec.card = { about, line };
          raidWatch.observe(line);
          raidAbout(r.user_id, { sub, about, name, pic: raidPic }, memRaid(r.user_id, n));
        }
        return line;
      }
      if (kind === "community_sub_gift" && e.community_sub_gift) giftCard(e);
      // The single gifts that make up a gift bomb: Twitch's chat folds them into the bomb's
      // line, and its card at the top counts them.
      if (kind === "sub_gift" && e.sub_gift?.community_gift_id) {
        giftLanded(e.sub_gift.community_gift_id, e.sub_gift.recipient_user_name);
        return null;
      }
      // Watch streaks, subs, gifts, bits badges and charity: an icon on the left and the
      // number that matters big and bold, then who and the rest, like Twitch's.
      const ev = eventLook(kind, e);
      if (ev) {
        line.classList.add("oc-event", `oc-event--${ev.tone}`);
        line.style.setProperty("--s", eventSize(kind, e).toFixed(2));
        const art = el("span", "oc-event__icon");
        art.innerHTML = ev.icon === "gem" ? gem(24) : pixel(ev.icon, 20);
        if (ev.first) {
          line.classList.add("oc-event--first");
          for (let i = 0; i < 4; i++) art.append(el("i", `oc-spark oc-spark--${i}`));
        }
        const words = el("div", "oc-event__words");
        if (fromChannel) words.append(el("span", "oc-shared", fromChannel));
        const big = el("div", "oc-event__big");
        if (ev.value) big.append(el("span", "oc-event__value", ev.value), " ");
        big.append(el("span", "oc-event__what", ev.what));
        words.append(big);
        // A small tag under the big line when the number alone doesn't say what it is (Resub).
        if (ev.label) words.append(el("div", "oc-event__label", ev.label));
        const whoLine = el("div", "oc-event__who");
        // Whoever subscribed or gave (subs, resubs, gifts, upgrades, bits badges, donations)
        // stands out: their name bold and white, the rest as before. They gave you money.
        const giver = ev.gifter || (e.chatter_is_anonymous ? "Anonymous" : e.chatter_user_name || "");
        if (giver && ev.who.startsWith(giver)) whoLine.append(el("b", "oc-event__gifter", giver), ev.who.slice(giver.length));
        else whoLine.textContent = ev.who;
        words.append(whoLine);
        if (e.message?.text) {
          const body = el("div", "oc-body oc-event__msg");
          drawMessage(body, e.message.fragments, e.message.text);
          words.append(body);
        }
        line.append(art, words);
        // A gift bomb lists everyone who got one, filling in as the gifts land (Twitch's
        // chat does the same).
        if (kind === "community_sub_gift" && e.community_sub_gift?.id) {
          line.classList.add("oc-event--bomb");
          // Who got one stacks underneath, a line each (giftLine).
          const count = el("div", "oc-giftees__count");
          line.append(count);
          const g = gifts.get(e.community_sub_gift.id) || { landed: 0, names: [] };
          gifts.set(e.community_sub_gift.id, Object.assign(g, { count, total: e.community_sub_gift.total }));
          drawGiftCount(g);
        }
        return line;
      }
      if (kind === "announcement") {
        const c = ANNOUNCE_COLORS[String(e.announcement?.color || "").toUpperCase()];
        if (c) line.style.setProperty("--twitch-color", c);
        const art = el("span", "oc-event__icon");
        art.innerHTML = pixel("megaphone", 18);
        const box = el("div", "oc-event__words");
        box.append(el("div", "oc-notice__head", `${e.chatter_user_name || "A moderator"} · Announcement`));
        if (e.message?.text) {
          const body = el("div", "oc-body");
          drawMessage(body, e.message.fragments, e.message.text);
          box.append(body);
        }
        line.append(art, box);
        return line;
      } else {
        if (fromChannel) line.append(el("span", "oc-shared", fromChannel));
        line.append(el("div", "oc-notice__head", e.system_message || kind.replace(/_/g, " ") || "Notice"));
      }
      if (e.message?.text) {
        const body = el("div", "oc-body");
        drawMessage(body, e.message.fragments, e.message.text);
        line.append(body);
      }
      return line;
    }

    // Who a chat event is from, for the stream report's names (dock.js).
    const whoDid = (e) => (e.chatter_is_anonymous ? { name: "Anonymous" } : { id: e.chatter_user_id, login: e.chatter_user_login, name: e.chatter_user_name, color: e.color });
    // Someone keeping a sub they were gifted: who first gifted it (the report thanks them too).
    const giftFrom = (e) => {
      const g = e.gift_paid_upgrade;
      if (e.notice_type !== "gift_paid_upgrade" || !g) return "";
      return g.gifter_is_anonymous ? "Anonymous" : g.gifter_user_name || "";
    };
    // What kind of sub it was, for the estimated payout: "prime", or its tier ("1000", "2000", "3000").
    const subTier = (e) => {
      const s = e[e.notice_type] || {};
      return s.is_prime ? "prime" : String(s.sub_tier || "1000");
    };
    function gotEvent(type, e) {
      if (type === "channel.chat.message") {
        sawHere(e.chatter_user_login);
        if (!e.source_broadcaster_user_id || e.source_broadcaster_user_id === broadcasterId) memChat(e.chatter_user_id, e.chatter_user_login);
        // A reward someone typed into. On your own channel the redemption itself says so
        // (with the reward's name and their words), so its chat copy isn't shown twice.
        if (e.channel_points_custom_reward_id && channel === me.login && redemptionsOn) return;
        if (known.has(e.message_id)) return;
        known.add(e.message_id);
        if (known.size > 5000) known.clear();
        if (e.cheer?.bits && !(e.source_broadcaster_user_id && e.source_broadcaster_user_id !== broadcasterId)) {
          host.onStat?.("bits", Number(e.cheer.bits) || 0, "", whoDid(e)); // the dock's stream numbers
          act("bits", whoDid(e).name, Number(e.cheer.bits) || 0);
        }
        // A Power-up that shows on the message, when Twitch isn't telling us about them all.
        const power = { power_ups_message_effect: "message_effect", power_ups_gigantified_emote: "gigantify_an_emote" }[e.message_type];
        if (power && !powersOn) host.onPower?.(whoDid(e), POWERS[power], 0);
        addLine(chatLine({
          id: e.message_id,
          userId: e.chatter_user_id,
          login: e.chatter_user_login,
          name: e.chatter_user_name,
          color: e.color,
          badges: e.badges,
          fragments: e.message?.fragments,
          text: e.message?.text || "",
          reply: e.reply,
          kind: e.message_type,
          reward: !!e.channel_points_custom_reward_id,
          bits: e.cheer?.bits || 0,
          fromChannel: e.source_broadcaster_user_id && e.source_broadcaster_user_id !== broadcasterId ? e.source_broadcaster_user_name : "",
        }));
      } else if (type === "channel.chat.notification") {
        if (known.has(e.message_id)) return;
        known.add(e.message_id);
        // The dock's stream numbers: each new sub, resub and gifted sub once (a batch of gifts
        // arrives as one sub_gift per person, so the batch's own notice isn't counted too).
        if (["sub", "resub", "sub_gift", "gift_paid_upgrade", "prime_paid_upgrade"].includes(e.notice_type)) host.onStat?.("subs", 1, e.notice_type === "resub" ? "resubs" : e.notice_type === "sub_gift" ? "gifts" : "", { ...whoDid(e), to: e.sub_gift?.recipient_user_name || "", from: giftFrom(e), tier: subTier(e) });
        // Someone raiding in, for the stream report ("raid" is only ever this channel's own; a
        // raid into another channel in a shared chat comes as "shared_chat_raid").
        if (e.notice_type === "raid" && e.raid) host.onRaid?.({ id: e.raid.user_id, login: e.raid.user_login, name: e.raid.user_name || e.raid.user_login, color: e.color }, Number(e.raid.viewer_count) || 0);
        // Mod tools' Activity: one line each. A batch of gifts is its own notice (the one
        // sub_gift per person that follows it isn't listed again).
        if (e.notice_type === "raid" && e.raid) act("raid", e.raid.user_login || e.raid.user_name, Number(e.raid.viewer_count) || 0);
        else if (e.notice_type === "sub" || e.notice_type === "prime_paid_upgrade" || e.notice_type === "gift_paid_upgrade") act("sub", whoDid(e).name);
        else if (e.notice_type === "resub") act("resub", whoDid(e).name, Number(e.resub?.cumulative_months) || 0);
        else if (e.notice_type === "community_sub_gift") act("gift", whoDid(e).name, Number(e.community_sub_gift?.total) || 1);
        else if (e.notice_type === "sub_gift" && !e.sub_gift?.community_gift_id) act("gift", whoDid(e).name, 1, e.sub_gift?.recipient_user_name || "");
        const line = noticeLine(e);
        if (line) addLine(line);
      } else if (type === "channel.chat.message_delete") {
        flushLines();
        const line = byId.get(e.message_id);
        if (line) hideLine(line);
        if (line?.dataset.uid) modCount(line.dataset.uid, "deletes");
      } else if (type === "channel.chat.clear_user_messages") {
        flushLines();
        list.querySelectorAll(`[data-uid="${CSS.escape(e.target_user_id)}"]`).forEach(hideLine);
        // A ban or time-out. Yours already says so (with Undo); someone else's says so here,
        // so lines don't just vanish. Twitch doesn't say which it was, or who did it.
        const mine = myBans.get(e.target_user_id);
        myBans.delete(e.target_user_id);
        if (!(mine && Date.now() - mine < 15000)) {
          addSystem(`${e.target_user_name || "Someone"} was banned or timed out, so their messages were removed.`);
          modCount(e.target_user_id, "removed");
        }
      } else if (type === "channel.chat.clear") {
        flushLines();
        list.querySelectorAll(".oc-line[data-id]").forEach(hideLine);
        addSystem("Chat was cleared by a moderator.");
      } else if (type === "channel.channel_points_custom_reward_redemption.add") {
        addLine(redemptionLine(e.user_name, e.reward?.title || "a reward", e.reward?.cost, e.user_input));
        toolRedeemed(e);
      } else if (type === "channel.channel_points_custom_reward_redemption.update") {
        const red = toolReds.find((r) => r.id === e.id);
        if (red) {
          red.status = String(e.status || red.status).toLowerCase();
          toolsChanged();
        }
      } else if (type === "channel.chat_settings.update") {
        chatModes = modesFrom(e);
        toolsChanged();
      } else if (type === "channel.ad_break.begin") {
        // Started (on time, run by hand, or by Twitch): the timer shows it running straight away.
        ads = { ...(ads || adsFrom({})), last: when(e.started_at) || Date.now(), dur: Number(e.duration_seconds) || ads?.dur || 0 };
        noteAdRun(ads.last, Number(e.duration_seconds) || 0);
        toolsChanged();
        setTimeout(loadAds, 5000);
      } else if (type === "channel.raid") {
        if (raidOut) addSystem(`Raided ${e.to_broadcaster_user_name || raidOut.to} with ${Number(e.viewers) || 0} ${Number(e.viewers) === 1 ? "viewer" : "viewers"}.`);
        raidOut = null;
        clearTimeout(raidTimer);
        toolsChanged();
      } else if (type === "channel.channel_points_automatic_reward_redemption.add") {
        const kind = e.reward?.type || "";
        // Highlights, effects and giant emotes already show on the message itself.
        if (!["send_highlighted_message", "message_effect", "gigantify_an_emote"].includes(kind)) {
          addLine(redemptionLine(e.user_name, AUTO_REWARDS[kind] || kind.replace(/_/g, " ") || "a reward", e.reward?.channel_points ?? e.reward?.cost, e.message?.text || e.user_input));
        }
      } else if (type === "channel.follow") {
        host.onStat?.("follows", 1, "", { id: e.user_id, login: e.user_login, name: e.user_name });
        act("follow", e.user_name || e.user_login);
      } else if (type === "channel.shield_mode.begin" || type === "channel.shield_mode.end") {
        shieldOn = type.endsWith("begin");
        toolsChanged();
      }
      else if (type === "channel.bits.use") {
        // Cheers come through chat already; this is for Power-ups, Twitch's and the streamer's own.
        if (e.type === "power_up" || e.type === "custom_power_up") host.onPower?.({ id: e.user_id, login: e.user_login, name: e.user_name }, e.custom_power_up?.title || POWERS[e.power_up?.type] || "Power-up", Number(e.bits) || 0);
      }
      else if (type.startsWith("channel.hype_train.")) {
        const stage = type.split(".").pop();
        hypeCard(stage, e);
        if (stage === "begin") act("hype", "", 1);
        else if (stage === "end") act("hypeend", "", Number(e.level) || 1);
      }
      else if (type.startsWith("channel.poll.")) { pollCard(type.split(".").pop(), e); if (channel === me.login) pollPredSoon(); }
      else if (type.startsWith("channel.prediction.")) { predictionCard(type.split(".").pop(), e); if (channel === me.login) pollPredSoon(); }
      else if (type === "channel.moderate") {
        if (e.action === "delete" && e.delete?.message_id) deletedBy(null, e.delete.message_id, e.moderator_user_name || e.moderator_user_login);
        logMod(e);
      }
      else if (type === "channel.warning.send") {
        const mine = myWarns.get(e.user_id);
        myWarns.delete(e.user_id);
        if (!(mine && Date.now() - mine < 15000)) addSystem(`${e.moderator_user_name || "A moderator"} warned ${e.user_name}${e.reason ? `: ${e.reason}` : "."}`);
      } else if (type === "channel.warning.acknowledge") addSystem(`${e.user_name} read the warning and can chat again.`);
      else if (type === "automod.message.hold") gotHold(e);
      else if (type === "automod.message.update") {
        const row = heldEl.querySelector(`[data-id="${CSS.escape(e.message_id)}"]`);
        if (row) row.remove();
        heldEl.hidden = !heldEl.childElementCount;
        unhold(e.message_id);
      }
    }

    // ----- AutoMod ---------------------------------------------------------------------
    function gotHold(e) {
      const row = el("div", "oc-hold");
      row.dataset.id = e.message_id;
      const reason = e.reason === "blocked_term" ? "blocked term" : e.automod?.category || "AutoMod";
      const body = el("div", "oc-hold__text");
      body.append(el("b", "", e.user_name), ": ");
      const words = el("span");
      drawMessage(words, e.message?.fragments, e.message?.text || "");
      body.append(words, el("span", "oc-hold__why", ` (${reason})`));
      if (channel === me.login && !heldList.some((h) => h.id === e.message_id)) { // your mods see it waiting too (Mod tools)
        heldList.unshift({ id: e.message_id, user: e.user_name || e.user_login || "Someone", text: String(e.message?.text || "").slice(0, 300), why: reason, at: Date.now() });
        heldList.splice(10);
        toolsChanged();
      }
      const decide = (action) => async () => {
        try {
          const r = await api("/moderation/automod/message", { method: "POST", body: JSON.stringify({ user_id: me.id, msg_id: e.message_id, action }) });
          if (r.ok) {
            row.remove();
            heldEl.hidden = !heldEl.childElementCount;
            unhold(e.message_id);
          } else note(await why(r, "Twitch didn't accept that."));
        } catch {
          note("Couldn't reach Twitch. Try again.");
        }
      };
      row.append(body, button("oc-act oc-act--good", "Allow", decide("ALLOW")), button("oc-act oc-act--bad", "Deny", decide("DENY")));
      heldEl.append(row);
      heldEl.hidden = false;
    }

    // ----- Mod actions -----------------------------------------------------------------
    const modQuery = () => `broadcaster_id=${broadcasterId}&moderator_id=${me.id}`;

    async function deleteMessage(line) {
      try {
        const r = await api(`/moderation/chat?${modQuery()}&message_id=${encodeURIComponent(line.dataset.id)}`, { method: "DELETE" });
        if (r.ok) hideLine(line);
        else note(await why(r, "Twitch wouldn't delete that."));
      } catch {
        note("Couldn't reach Twitch. Try again.");
      }
    }

    async function unban(id, name) {
      try {
        const r = await api(`/moderation/bans?${modQuery()}&user_id=${encodeURIComponent(id)}`, { method: "DELETE" });
        if (r.ok) addSystem(`${name} can chat again.`);
        else note(await why(r, `Twitch wouldn't lift that for ${name}.`));
        return r.ok;
      } catch {
        note("Couldn't reach Twitch. Try again.");
        return false;
      }
    }

    const myBans = new Map(); // user id -> when you banned or timed them out here
    async function ban(id, name, seconds) {
      // Noted before asking: Twitch can report the removal before it answers.
      myBans.set(id, Date.now());
      try {
        const r = await api(`/moderation/bans?${modQuery()}`, { method: "POST", body: JSON.stringify({ data: { user_id: id, ...(seconds ? { duration: seconds } : {}) } }) });
        if (!r.ok) {
          myBans.delete(id);
          note(await why(r, `Twitch wouldn't do that to ${name}.`));
          return false;
        }
        modCount(id, seconds ? "timeouts" : "bans");
        addSystem(seconds ? `You timed out ${name}.` : `You banned ${name}.`, { label: "Undo", run: () => unban(id, name) });
        return true;
      } catch {
        myBans.delete(id);
        note("Couldn't reach Twitch. Try again.");
        return false;
      }
    }

    // ----- Warn ------------------------------------------------------------------------
    // Like Twitch's: they see the reason and can't chat until they've read it.
    const myWarns = new Map(); // user id -> when you warned them
    function askWarn(uid, name) {
      warnEl.replaceChildren();
      const reason = window.sbsGrowBox(el("textarea", "oc-input oc-warnbox__reason"));
      Object.assign(reason, { maxLength: 500, placeholder: `Why? ${name} will see this`, autocomplete: "off" });
      const go = el("button", "oc-act oc-act--bad", "Warn");
      go.type = "submit";
      warnEl.append(el("div", "oc-warnbox__head", `Warn ${name}`), reason, go, button("oc-act", "Cancel", () => (warnEl.hidden = true)));
      warnEl.onsubmit = async (ev) => {
        ev.preventDefault();
        const said = reason.value.replace(/\s+/g, " ").trim();
        if (!said) return reason.focus();
        go.disabled = true;
        myWarns.set(uid, Date.now());
        try {
          // Not api(): a missing permission here mustn't count as the sign-in ending.
          const r = await fetch(`${urls.helix}/moderation/warnings?${modQuery()}`, {
            method: "POST",
            headers: { Authorization: `Bearer ${host.token()}`, "Client-Id": host.clientId, "Content-Type": "application/json" },
            body: JSON.stringify({ data: { user_id: uid, reason: said } }),
          });
          if (r.ok) {
            warnEl.hidden = true;
            addSystem(`You warned ${name}: ${said}`);
          } else if ((r.status === 401 || r.status === 403) && host.onSignIn) {
            myWarns.delete(uid);
            warnEl.hidden = true;
            addSystem("Warning someone needs one more OK from Twitch.", { label: "Sign in", run: () => host.onSignIn() });
          } else {
            myWarns.delete(uid);
            note(await why(r, `Twitch wouldn't warn ${name}.`));
          }
        } catch {
          myWarns.delete(uid);
          note("Couldn't reach Twitch. Try again.");
        }
        go.disabled = false;
      };
      warnEl.hidden = false;
      reason.focus({ preventScroll: true });
    }

    // ----- Top of chat -----------------------------------------------------------------
    // Twitch's cards above the messages: the pinned message (for mods), a gift bomb while
    // its gifts land, and on your own channel the hype train, polls and predictions. Each
    // can be closed; ones with a clock count down.
    const tops = new Map(); // key -> card
    function topCard(key, kind, ms) {
      let c = tops.get(key);
      if (!c) {
        c = el("div", `oc-topcard oc-topcard--${kind}`);
        tops.set(key, c);
        // It grows in; its insides rise in only on this first drawing (an update redraws them,
        // and they shouldn't keep popping as a gift bomb or hype train counts up).
        popIn(c);
        c.classList.add("oc-pop-kids");
        if (kind === "pin") topEl.prepend(c); // the pinned message stays first, as on Twitch
        else topEl.append(c);
      } else c.classList.remove("oc-pop-kids");
      clearTimeout(c._gone);
      if (ms) c._gone = setTimeout(() => dropTop(key), ms);
      c.replaceChildren();
      topEl.hidden = false;
      return c;
    }
    function dropTop(key) {
      const c = tops.get(key);
      if (!c) return;
      clearTimeout(c._gone);
      tops.delete(key);
      popOut(c, () => (topEl.hidden = !tops.size));
    }
    function topHead(c, key, label, until, onClose, iconName) {
      const head = el("div", "oc-topcard__head");
      if (iconName) {
        const art = el("span", "oc-topcard__pin");
        art.innerHTML = pixel(iconName, 16);
        head.append(art);
      }
      head.append(el("span", "oc-topcard__label", label));
      if (until) {
        const t = el("span", "oc-topcard__time");
        t.dataset.until = String(new Date(until).getTime());
        head.append(t);
      }
      head.append(button("oc-topcard__x", "×", () => {
        onClose?.();
        dropTop(key);
      }, "Hide this"));
      c.append(head);
    }
    const clockText = (ms) => {
      const s = Math.max(0, Math.round(ms / 1000));
      return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    };
    timers.push(setInterval(() => {
      for (const t of topEl.querySelectorAll("[data-until]")) t.textContent = clockText(Number(t.dataset.until) - Date.now());
    }, 1000));
    function meter(c, share, color) {
      const b = el("div", "oc-topbar");
      const fill = el("div", "oc-topbar__fill");
      fill.style.width = `${Math.max(0, Math.min(100, share * 100)).toFixed(1)}%`;
      if (color) fill.style.background = color;
      b.append(fill);
      c.append(b);
      return b;
    }

    // The pinned message: Twitch only tells mods, and has no event for it, so it's looked
    // up every so often. Its card has what Twitch's has: a chevron to fold it to one line,
    // and for mods a ⋯ menu to change how long it stays pinned or unpin it (plus jump to
    // the message). The × hides it on this screen only.
    let pinHidden = "";
    let pinFolded = false;
    let pinDrawn = ""; // what's on the card, so the 10-second check doesn't redraw it (and close its menu)
    // A new pin shows in full, then folds to one line after a few seconds so it doesn't cover
    // chat, even with the pointer on it (Alex, 2026-12-17). Only its open ⋯ menu holds it;
    // opening it back up with the chevron keeps it open.
    const PIN_FOLD_MS = 4000;
    let pinSeen = "";
    let pinFoldTimer = 0;
    function autoFoldPin(id) {
      clearTimeout(pinFoldTimer);
      pinFoldTimer = setTimeout(() => {
        if (stopped || pinSeen !== id || pinFolded) return;
        const c = topEl.querySelector(".oc-topcard--pin");
        if (!c) return;
        if (c.querySelector(".oc-pinopts:not([hidden])")) return autoFoldPin(id); // only an open menu holds it
        setPinFolded(c, true);
      }, PIN_FOLD_MS);
    }
    function setPinFolded(c, on) {
      pinFolded = on;
      c.classList.toggle("oc-topcard--folded", on);
      const fold = c.querySelector(".oc-topcard__fold");
      if (fold) fold.title = fold.ariaLabel = on ? "Show all of it" : "Fold to one line";
    }
    async function checkPin() {
      if (!isMod || stopped) return;
      const j = await quiet(`/chat/pins?${modQuery()}`);
      if (!j) return;
      const p = j.data?.[0];
      if (!p || p.message_id === pinHidden) {
        if (!p) {
          dropTop("pin");
          pinDrawn = "";
        }
        return;
      }
      const drawn = `${p.message_id}|${p.ends_at || ""}|${p.pinned_by_user_name || ""}`;
      if (drawn === pinDrawn && tops.has("pin")) return;
      pinDrawn = drawn;
      drawPin(p);
    }
    function drawPin(p) {
      if (p.message_id !== pinSeen) {
        pinSeen = p.message_id;
        pinFolded = false;
        autoFoldPin(p.message_id);
      }
      const c = topCard("pin", "pin");
      c.classList.toggle("oc-topcard--folded", pinFolded);
      topHead(c, "pin", `Pinned by ${p.pinned_by_user_name || "a moderator"}`, p.ends_at, () => {
        pinHidden = p.message_id;
        pinDrawn = "";
      }, "pin");
      const head = c.querySelector(".oc-topcard__head");
      const x = head.querySelector(".oc-topcard__x");
      // Fold to one line, or open it back up.
      const fold = button("oc-topcard__fold", "", () => {
        clearTimeout(pinFoldTimer); // their choice now: no folding it behind their back
        setPinFolded(c, !pinFolded);
      }, pinFolded ? "Show all of it" : "Fold to one line");
      fold.innerHTML = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      head.insertBefore(fold, x);
      // A mod's options: change how long, unpin, jump to it.
      if (isMod) {
        const menu = el("div", "oc-pinopts");
        menu.hidden = true;
        const more = iconButton("oc-topcard__more", "more", () => {
          menu.hidden = !menu.hidden;
        }, "Pin options");
        head.insertBefore(more, x);
        const left = p.ends_at ? new Date(p.ends_at).getTime() - Date.now() : 0;
        menu.append(el("div", "oc-pinopts__cap", "Keep it pinned for"));
        for (const [label, seconds] of PIN_LENGTHS) {
          const on = seconds ? Math.abs(left - seconds * 1000) < 15000 : !p.ends_at;
          const b = button(`oc-pinopts__item${on ? " oc-pinopts__item--on" : ""}`, label, () => {
            menu.hidden = true;
            repin(p.message_id, seconds);
          }, seconds ? `Pinned for ${label} from now` : "Pinned until the stream ends");
          menu.append(b);
        }
        menu.append(el("div", "oc-pinopts__sep"));
        const line = byId.get(p.message_id);
        if (line?.isConnected) menu.append(button("oc-pinopts__item", "Jump to the message", () => {
          menu.hidden = true;
          jumpTo(line);
        }));
        menu.append(button("oc-pinopts__item oc-pinopts__item--danger", "Unpin", () => {
          menu.hidden = true;
          unpin(p.message_id);
        }, "Unpin it for everyone"));
        c.append(menu);
      }
      const body = el("div", "oc-topcard__body oc-topcard__pinned");
      // Their name opens their card, as on Twitch, when a line of theirs is in chat.
      const theirs = [...list.querySelectorAll(".oc-line[data-uid]")].reverse().find((l) => l.dataset.uid === p.sender_user_id);
      const sender = theirs ? button("oc-topcard__sender", p.sender_user_name, () => openCard(theirs)) : el("b", "oc-topcard__sender", p.sender_user_name);
      const color = safeColor(theirs?.dataset.color);
      if (color) sender.style.color = color;
      body.append(sender, ": ");
      const words = el("span");
      drawMessage(words, p.message?.fragments, p.message?.text || "");
      body.append(words);
      c.append(body);
    }
    timers.push(setInterval(checkPin, 10 * 1000));

    // A gift bomb: the gifter, how many, and how many have landed so far.
    const gifts = new Map(); // community gift id -> { total, landed, names, from }
    function giftCard(e) {
      const g = e.community_sub_gift;
      const from = e.chatter_is_anonymous ? "Anonymous" : e.chatter_user_name;
      const known = gifts.get(g.id) || { landed: 0, names: [] };
      Object.assign(known, { total: g.total, from });
      gifts.set(g.id, known);
      drawGift(g.id);
    }
    function giftLanded(id, name) {
      const g = gifts.get(id) || { landed: 0, names: [], total: 0, from: "" };
      g.landed++;
      if (name) {
        g.names.push(name);
        // Each gift is a line of its own, stacked under the bomb like Twitch's chat does,
        // so twenty gifts look like twenty.
        addLine(giftLine(g.from, name, g.landed));
      }
      gifts.set(id, g);
      drawGiftCount(g);
      if (g.total && g.from) drawGift(id);
    }
    function giftLine(from, name, n) {
      const line = el("div", "oc-line oc-giftline");
      const art = el("span", "oc-giftline__icon");
      art.innerHTML = icon("giftfill", 13);
      const words = el("span", "oc-giftline__words");
      if (from) words.append(el("b", "oc-giftline__from", from), " gifted a sub to ");
      else words.append("A sub went to ");
      words.append(el("b", "oc-giftline__to", name));
      line.append(art, words, el("span", "oc-giftline__n", `#${n}`));
      return line;
    }
    function drawGiftCount(g) {
      if (g.count) g.count.textContent = `${Math.min(g.landed, g.total || g.landed)} of ${g.total || "?"} gifted${g.landed < g.total ? "…" : ""}`;
    }
    function drawGift(id) {
      const g = gifts.get(id);
      const key = `gift-${id}`;
      const c = topCard(key, "gift", 45 * 1000);
      topHead(c, key, `${g.from} is gifting ${g.total} ${g.total === 1 ? "sub" : "subs"}!`, null, null, "giftfill");
      // The gifter's name in white, so who gave them stands out.
      const giftLabel = c.querySelector(".oc-topcard__label");
      if (giftLabel && g.from) {
        giftLabel.textContent = "";
        giftLabel.append(el("b", "oc-topcard__gifter", g.from), ` is gifting ${g.total} ${g.total === 1 ? "sub" : "subs"}!`);
      }
      meter(c, g.total ? g.landed / g.total : 0);
      const last = g.names.slice(-3).join(", ");
      c.append(el("div", "oc-topcard__note", `${Math.min(g.landed, g.total)} of ${g.total} given${last ? ` · ${last}` : ""}`));
    }

    // Hype train (your channel): level, how close the next one is, and time left.
    function hypeCard(stage, e) {
      if (stage === "end") {
        const c = topCard("hype", "hype", 30 * 1000);
        topHead(c, "hype", `Hype Train over: level ${e.level}`, null, null, "flame");
        c.append(el("div", "oc-topcard__note", `Thanks to everyone who helped${e.total ? ` (${Number(e.total).toLocaleString()} points)` : ""}!`));
        return;
      }
      const c = topCard("hype", "hype");
      topHead(c, "hype", `Hype Train · Level ${e.level || 1}`, e.expires_at, null, "flame");
      meter(c, e.goal ? (e.progress || 0) / e.goal : 0);
      const top = (e.top_contributions || []).slice(0, 3).map((t) => t.user_name).filter(Boolean);
      c.append(el("div", "oc-topcard__note", `${Number(e.progress || 0).toLocaleString()} of ${Number(e.goal || 0).toLocaleString()} to level ${(e.level || 1) + 1}${top.length ? ` · top: ${top.join(", ")}` : ""}`));
    }

    // A poll (your channel): the choices and how the votes are going.
    function pollCard(stage, e) {
      const key = `poll-${e.id}`;
      if (stage === "end" && e.status === "archived") return dropTop(key);
      const done = stage === "end";
      const c = topCard(key, "poll", done ? 30 * 1000 : 0);
      topHead(c, key, `${done ? "Poll ended" : "Poll"}: ${e.title}`, done ? null : e.ends_at, null, "chart");
      const choices = e.choices || [];
      const total = choices.reduce((n, ch) => n + (ch.votes || 0), 0);
      const best = Math.max(...choices.map((ch) => ch.votes || 0));
      for (const ch of choices) {
        const row = el("div", `oc-topcard__choice${done && total && ch.votes === best ? " oc-topcard__choice--won" : ""}`);
        const share = total ? (ch.votes || 0) / total : 0;
        row.append(el("span", "", ch.title), el("span", "oc-topcard__num", `${Math.round(share * 100)}% (${ch.votes || 0})`));
        c.append(row);
        meter(c, share);
      }
    }

    // A prediction (your channel): the two (or more) sides, points on each, and the result.
    const SIDE_COLORS = { blue: "#387aff", pink: "#f5009b" };
    function predictionCard(stage, e) {
      const key = `pred-${e.id}`;
      if (stage === "end" && e.status === "canceled") {
        const c = topCard(key, "pred", 15 * 1000);
        topHead(c, key, `Prediction canceled: ${e.title}`, null, null, "star");
        return;
      }
      const done = stage === "end";
      const c = topCard(key, "pred", done ? 45 * 1000 : 0);
      const status = done ? "Prediction over" : stage === "lock" ? "Prediction locked" : "Prediction";
      topHead(c, key, `${status}: ${e.title}`, !done && stage !== "lock" ? e.locks_at : null, null, "star");
      const outcomes = e.outcomes || [];
      const total = outcomes.reduce((n, o) => n + (o.channel_points || 0), 0);
      for (const o of outcomes) {
        const won = done && o.id === e.winning_outcome_id;
        const row = el("div", `oc-topcard__choice${won ? " oc-topcard__choice--won" : ""}`);
        const share = total ? (o.channel_points || 0) / total : 0;
        row.append(el("span", "", `${won ? "🏆 " : ""}${o.title}`), el("span", "oc-topcard__num", `${Math.round(share * 100)}% · ${Number(o.channel_points || 0).toLocaleString()} pts · ${o.users || 0} ${o.users === 1 ? "person" : "people"}`));
        c.append(row);
        meter(c, share, SIDE_COLORS[o.color]);
      }
    }

    function modIcons(line) {
      const box = el("span", "oc-modicons");
      const { uid, name } = line.dataset;
      // A ban takes a second click within 3 seconds (the chat moves under the mouse);
      // a timeout and a delete are one click, and a ban or timeout can be undone.
      const banBtn = iconButton("oc-modicon oc-modicon--ban", "ban", async () => {
        if (!banBtn.dataset.sure) {
          banBtn.dataset.sure = "1";
          banBtn.classList.add("oc-modicon--sure");
          banBtn.title = `Click again to ban ${name}`;
          setTimeout(() => {
            delete banBtn.dataset.sure;
            banBtn.classList.remove("oc-modicon--sure");
            banBtn.title = `Ban ${name}`;
          }, 3000);
          return;
        }
        delete banBtn.dataset.sure;
        banBtn.classList.remove("oc-modicon--sure");
        await ban(uid, name);
      }, `Ban ${name}`);
      box.append(
        banBtn,
        iconButton("oc-modicon", "clock", () => ban(uid, name, 600), `Time out ${name} for 10 minutes`),
        iconButton("oc-modicon oc-modicon--warn", "warn", () => askWarn(uid, name), `Warn ${name}`),
        iconButton("oc-modicon", "trash", () => deleteMessage(line), "Delete this message"),
      );
      return box;
    }

    // ----- A chatter's card, like Twitch's when you click a name -----------------------
    // Their picture and name, badges, when the account was made, how long they've
    // followed and been subscribed, their bio, what they've said here, and (for mods) the
    // timeout and ban buttons. Twitch's details load in a moment; they're kept a while.
    const people = new Map(); // user id -> { at, user, follow, channel }
    async function quiet(path) {
      // Not api(): a refusal here (say, a permission this sign-in doesn't have) mustn't
      // count as the sign-in ending.
      try {
        const r = await fetch(urls.helix + path, { headers: { Authorization: `Bearer ${host.token()}`, "Client-Id": host.clientId } });
        return r.ok ? await r.json() : null;
      } catch {
        return null;
      }
    }
    async function aboutPerson(uid) {
      const known = people.get(uid);
      if (known && Date.now() - known.at < 5 * 60 * 1000) return known;
      const [u, f, c] = await Promise.all([
        quiet(`/users?id=${encodeURIComponent(uid)}`),
        quiet(`/channels/followers?broadcaster_id=${broadcasterId}&user_id=${encodeURIComponent(uid)}`),
        quiet(`/channels?broadcaster_id=${encodeURIComponent(uid)}`),
      ]);
      // Twitch answers a follow check it won't allow (no permission, or not a mod here) with an
      // empty list rather than an error, so an empty list only means "not following" when this
      // sign-in may see follows: its own channel or one it mods, with moderator:read:followers.
      // Otherwise it's unknown (null) and nothing is said either way.
      const canSeeFollows = granted.includes("moderator:read:followers") && (isMod || channel === me.login);
      const follow = f?.data?.[0] || (f && canSeeFollows ? false : null);
      const about = { at: Date.now(), user: u?.data?.[0] || null, follow, channel: c?.data?.[0] || null };
      people.set(uid, about);
      return about;
    }
    const longDate = (t) => new Date(t).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    function howLong(t) {
      const days = Math.floor((Date.now() - new Date(t)) / 86400000);
      if (days < 1) return "today";
      if (days < 31) return `${days} ${days === 1 ? "day" : "days"}`;
      const months = Math.floor(days / 30.44);
      if (months < 12) return `${months} ${months === 1 ? "month" : "months"}`;
      const years = Math.floor(months / 12);
      const rest = months % 12;
      return `${years} ${years === 1 ? "year" : "years"}${rest ? `, ${rest} ${rest === 1 ? "month" : "months"}` : ""}`;
    }

    // Mod actions on someone since this chat opened: Twitch's card counts bans, time-outs
    // and deletes (all time; Twitch doesn't share that). Other mods' bans and time-outs
    // arrive without saying which, so they're counted apart.
    const actions = new Map(); // user id -> { bans, timeouts, deletes, removed }
    function modCount(uid, kind) {
      if (!uid) return;
      const a = actions.get(uid) || { bans: 0, timeouts: 0, deletes: 0, removed: 0 };
      a[kind]++;
      actions.set(uid, a);
    }
    const iconEl = (name, className = "oc-card__icon") => {
      const i = el("span", className);
      i.innerHTML = icon(name, 15);
      return i;
    };
    const plainDate = (t) => new Date(t).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });

    // Laid out like Twitch's: picture and name, when they joined Twitch, followed and
    // subscribed; their badges; Gift a Sub, Follow and Whisper; the mod buttons; and how
    // many messages and mod actions. Following and gifting can't be done by an app (Twitch
    // doesn't allow it), so those open the right Twitch page.
    function openCard(line, showSaid) {
      const { uid, name, login, staff, sub, tier, color } = line.dataset;
      card.replaceChildren();
      card.dataset.uid = uid;
      const self = login === me.login;

      const tools = el("div", "oc-card__tools");
      const open = el("a", "oc-card__tool");
      open.href = `https://www.twitch.tv/${encodeURIComponent(login)}`;
      open.target = "_blank";
      open.rel = "noopener noreferrer";
      open.title = `Open ${name}'s channel on Twitch`;
      open.innerHTML = icon("popout", 16);
      tools.append(open, button("oc-card__tool oc-card__close", "×", () => (card.hidden = true), "Close"));

      const head = el("div", "oc-card__head");
      const pic = el("img", "oc-card__pic");
      pic.alt = "";
      pic.hidden = true;
      const blank = iconEl("info", "oc-card__nopic");
      const who = el("div", "oc-card__who");
      const profile = el("a", "oc-card__name", name);
      profile.href = open.href;
      profile.target = "_blank";
      profile.rel = "noopener noreferrer";
      const c = safeColor(color);
      if (c) profile.style.color = c;
      const facts = el("div", "oc-card__facts");
      const fact = (iconName, text) => {
        const f = el("div", "oc-card__fact");
        f.append(iconEl(iconName), el("span", "", text));
        facts.append(f);
        return f;
      };
      const created = fact("calendar", "Account created …");
      const follows = fact("heart", "Following …");
      follows.hidden = self;
      if (sub) fact("gift", `Tier ${tier || "1"} - Subbed for ${sub} ${sub === "1" ? "Month" : "Months"}`);
      who.append(profile, facts);
      head.append(pic, blank, who);
      card.append(tools, head);

      // Flags custom chat adds: first time here, came with a raid.
      const flags = el("div", "oc-card__flags");
      if (line.classList.contains("oc-line--first")) flags.append(el("span", "oc-card__flag oc-card__flag--first", "First-time chatter"));
      if (line.classList.contains("oc-line--raider")) {
        const raid = line.querySelector(".oc-raidtag");
        flags.append(el("span", "oc-card__flag oc-card__flag--raid", raid?.title.replace(/ \(.*\)$/, "") || "Came with a raid"));
      }
      if (flags.childElementCount) card.append(flags);

      // Badges: the ones they wear in this chat (Twitch doesn't tell apps their whole set).
      const worn = [...line.querySelectorAll(".oc-badge")];
      if (worn.length) {
        card.append(el("div", "oc-card__section", "Badges"));
        const row = el("div", "oc-card__badges");
        worn.forEach((b) => {
          const big = b.cloneNode();
          big.className = "oc-card__badge";
          if (b.dataset.big) {
            big.src = b.dataset.big;
            big.srcset = `${b.dataset.big} 1x${b.dataset.huge ? `, ${b.dataset.huge} 2x` : ""}`;
          }
          row.append(big);
        });
        card.append(row);
      }

      // Gift a Sub, Follow, Whisper.
      if (!self) {
        const acts = el("div", "oc-card__acts");
        const goTo = (url, what) => () => {
          if (host.pretend) return note(`In the real chat this opens Twitch ${what}.`);
          window.open(url, "_blank", "noopener");
        };
        const gift = button("oc-card__btn oc-card__btn--gift", "", goTo(`https://www.twitch.tv/subs/${encodeURIComponent(channel)}`, "so you can gift a sub"), `Gift ${name} a sub (opens Twitch's sub page for this channel)`);
        gift.append(iconEl("gift"), " Gift a Sub");
        const follow = button("oc-card__btn oc-card__btn--main", "Follow", goTo(open.href, `to ${name}'s channel, to follow them`), `Follow ${name} (opens their channel on Twitch)`);
        const whisper = button("oc-card__btn oc-card__btn--main", "Whisper", () => toggleWhisper(), `Send ${name} a private whisper`);
        const more = button("oc-card__btn oc-card__btn--more", "", () => (said.hidden = !said.hidden), "Their recent messages");
        more.innerHTML = icon("more", 16);
        acts.append(gift, follow, whisper, more);
        card.append(acts);

        const box = el("form", "oc-card__whisper sendrow");
        box.hidden = true;
        const text = el("textarea", "oc-input oc-card__whispertext");
        Object.assign(text, { rows: 2, maxLength: 500, placeholder: `Whisper to ${name}` });
        const send = el("button", "oc-act oc-act--good sendbtn", "Send");
        send.type = "submit";
        box.append(text, send);
        card.append(box);
        function toggleWhisper() {
          box.hidden = !box.hidden;
          if (!box.hidden) text.focus({ preventScroll: true });
        }
        box.addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const words = text.value.trim();
          if (!words) return;
          send.disabled = true;
          try {
            // Not api(): a missing permission here mustn't count as the sign-in ending.
            const r = await fetch(`${urls.helix}/whispers?from_user_id=${me.id}&to_user_id=${encodeURIComponent(uid)}`, {
              method: "POST",
              headers: { Authorization: `Bearer ${host.token()}`, "Client-Id": host.clientId, "Content-Type": "application/json" },
              body: JSON.stringify({ message: words }),
            });
            if (r.ok) {
              text.value = "";
              box.hidden = true;
              note(`Whispered to ${name}.`);
            } else if (r.status === 401 && host.onSignIn) {
              addSystem("Whispering needs one more OK from Twitch.", { label: "Sign in", run: () => host.onSignIn() });
            } else note(await why(r, `Twitch wouldn't send that whisper (it needs a verified phone number on your account).`));
          } catch {
            note("Couldn't reach Twitch. Try again.");
          }
          send.disabled = false;
        });
      }

      // The mod buttons: ban (twice), time out (10 minutes, or pick a length), warn.
      const canMod = isMod && !self && !(staff && channel !== me.login);
      if (canMod) {
        const row = el("div", "oc-card__mod");
        const banBtn = iconButton("oc-card__modbtn oc-card__modbtn--ban", "ban", async () => {
          if (banBtn.dataset.sure) {
            if (await ban(uid, name)) card.hidden = true;
            return;
          }
          banBtn.dataset.sure = "1";
          banBtn.classList.add("oc-modicon--sure");
          banBtn.title = `Click again to ban ${name}`;
          setTimeout(() => {
            delete banBtn.dataset.sure;
            banBtn.classList.remove("oc-modicon--sure");
            banBtn.title = `Ban ${name}`;
          }, 3000);
        }, `Ban ${name}`);
        const lengths = el("div", "oc-card__lengths");
        lengths.hidden = true;
        for (const [label, seconds] of TIMEOUTS) {
          lengths.append(button("oc-act", label, async () => {
            if (await ban(uid, name, seconds)) card.hidden = true;
          }, `Time out for ${label}`));
        }
        lengths.append(button("oc-act", "Unban", async () => {
          if (await unban(uid, name)) card.hidden = true;
        }, `Lift a ban or time-out on ${name}`));
        const timeoutBtn = iconButton("oc-card__modbtn", "clock", () => (lengths.hidden = !lengths.hidden), `Time out ${name} (pick how long)`);
        const warnBtn = iconButton("oc-card__modbtn oc-card__modbtn--warn", "warn", () => {
          card.hidden = true;
          askWarn(uid, name);
        }, `Warn ${name}: they must read it before they can chat again`);
        row.append(banBtn, timeoutBtn, warnBtn);
        card.append(row, lengths);
      }

      // Messages and mod actions, counted since this chat opened. Their lines come from what's
      // kept for each person (see "Find in chat"), so they're there after chat moves on.
      const person = chatters.get(uid);
      const count = person?.count || 0;
      const theirs = person?.said || [];
      const a = actions.get(uid) || { bans: 0, timeouts: 0, deletes: 0, removed: 0 };
      const stats = el("div", "oc-card__stats");
      const stat = (value, label, title) => {
        const st = el("div", "oc-card__stat");
        st.title = title;
        st.append(el("b", "", value), el("span", "", label));
        stats.append(st);
        return st;
      };
      const msgs = stat(count > 999 ? "999+" : String(count), "Messages", "Messages from them since this chat opened (click to see them)");
      msgs.classList.add("oc-card__stat--click");
      msgs.addEventListener("click", () => (said.hidden = !said.hidden));
      stat(`${a.bans}/${a.timeouts}/${a.deletes}`, "Mod Actions", `Bans / time-outs / deletes since this chat opened${a.removed ? `, and ${a.removed} ban or time-out by another mod (Twitch doesn't say which)` : ""}`);
      card.append(stats);

      const said = el("div", "oc-card__said");
      said.hidden = !showSaid;
      if (count > theirs.length) said.append(el("div", "oc-card__msg oc-card__msg--note", `Their last ${theirs.length} of ${count.toLocaleString()}`));
      for (const x of theirs) {
        const row = el("div", `oc-card__msg${x.gone ? " oc-card__msg--gone" : ""}`);
        row.append(el("span", "oc-card__when", new Date(x.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })), el("span", "", x.text));
        said.append(row);
      }
      if (!theirs.length) said.append(el("div", "oc-card__msg oc-card__msg--gone", "Nothing yet"));
      card.append(said);

      aboutPerson(uid).then(({ user, follow }) => {
        if (card.dataset.uid !== uid) return; // another card opened since
        if (user?.profile_image_url) {
          pic.src = user.profile_image_url;
          pic.hidden = false;
          blank.hidden = true;
        }
        created.lastChild.textContent = user?.created_at ? `Account Created ${plainDate(user.created_at)}` : "Account created: Twitch didn't say";
        if (follow) follows.lastChild.textContent = `Following Since ${plainDate(follow.followed_at)}`;
        else if (follow === false) follows.lastChild.textContent = "Not following";
        else follows.hidden = true; // not a mod here, or that permission isn't given yet
      });
      card.hidden = false;
    }

    // One set of line buttons, moved to whichever line the mouse is on.
    const tools = el("div", "oc-tools");
    let toolsLine = null;
    // Like Twitch's: pin (mods) and reply, plus a bookmark. Deleting is the bin before the
    // name (the mod icons), as on Twitch.
    const pinMenu = el("div", "oc-pinmenu");
    pinMenu.hidden = true;
    pinMenu.append(el("div", "oc-pinmenu__head", "Pin for"));
    for (const [label, seconds] of PIN_LENGTHS) {
      pinMenu.append(button("oc-pinmenu__item", label, () => {
        pinMenu.hidden = true;
        if (toolsLine) pinLine(toolsLine, seconds);
      }));
    }
    tools.append(
      iconButton("oc-tool oc-tool--mark", "bookmark", () => toolsLine && (toggleMark(toolsLine), drawToolMark()), "Bookmark for later"),
      iconButton("oc-tool oc-tool--pin", "pinline", () => (pinMenu.hidden = !pinMenu.hidden), "Pin this message"),
      iconButton("oc-tool", "reply", () => toolsLine && startReply(toolsLine), "Reply"),
      pinMenu,
    );
    list.addEventListener("mouseover", (e) => {
      const line = e.target.closest?.(".oc-line[data-id]");
      if (!line || line === toolsLine || line.classList.contains("oc-line--gone")) return;
      toolsLine = line;
      pinMenu.hidden = true;
      tools.querySelector(".oc-tool--pin").hidden = !isMod;
      drawToolMark();
      line.append(tools);
    });

    // Pinning: for as long as you pick (Twitch allows up to 30 minutes), or until the
    // stream ends. Unpinning is on the pinned card.
    async function pinLine(line, seconds) {
      const q = `${modQuery()}&message_id=${encodeURIComponent(line.dataset.id)}${seconds ? `&duration_seconds=${seconds}` : ""}`;
      try {
        const r = await fetch(`${urls.helix}/chat/pins?${q}`, { method: "PUT", headers: { Authorization: `Bearer ${host.token()}`, "Client-Id": host.clientId } });
        if (r.ok) {
          pinHidden = "";
          checkPin();
        } else note(await why(r, "Twitch wouldn't pin that."));
      } catch {
        note("Couldn't reach Twitch. Try again.");
      }
    }
    // A new length for what's pinned: Twitch takes the same pin again with the new time.
    async function repin(id, seconds) {
      const q = `${modQuery()}&message_id=${encodeURIComponent(id)}${seconds ? `&duration_seconds=${seconds}` : ""}`;
      try {
        const r = await fetch(`${urls.helix}/chat/pins?${q}`, { method: "PUT", headers: { Authorization: `Bearer ${host.token()}`, "Client-Id": host.clientId } });
        if (r.ok) {
          pinDrawn = "";
          checkPin();
        } else note(await why(r, "Twitch wouldn't change that pin."));
      } catch {
        note("Couldn't reach Twitch. Try again.");
      }
    }
    async function unpin(id) {
      try {
        const r = await fetch(`${urls.helix}/chat/pins?${modQuery()}&message_id=${encodeURIComponent(id)}`, { method: "DELETE", headers: { Authorization: `Bearer ${host.token()}`, "Client-Id": host.clientId } });
        if (r.ok) {
          dropTop("pin");
          pinDrawn = "";
        } else note(await why(r, "Twitch wouldn't unpin that."));
      } catch {
        note("Couldn't reach Twitch. Try again.");
      }
    }

    // The bookmark tool: filled in on a bookmarked message.
    function drawToolMark() {
      const b = tools.querySelector(".oc-tool--mark");
      const on = !!toolsLine?.classList.contains("oc-line--marked");
      b.classList.toggle("oc-tool--on", on);
      b.title = on ? "Take the bookmark off" : "Bookmark for later";
      b.setAttribute("aria-label", b.title);
    }

    function startReply(line) {
      replyTo = line.dataset.id;
      replyEl.replaceChildren(`Replying to @${line.dataset.name} `, button("oc-link", "Cancel", cancelReply));
      replyEl.hidden = false;
      input.focus();
    }
    function cancelReply() {
      replyTo = null;
      replyEl.hidden = true;
    }

    // ----- Sending ---------------------------------------------------------------------
    // Sending trouble that isn't about the message itself. Twice in a row means sending
    // is broken, and a streamer needs to be able to talk.
    function sendTrouble(text) {
      note(text);
      if (++sendFailures >= 2) fail("sending messages stopped working");
    }

    // Typed commands, like Twitch's own chat box: run through Twitch's API (the same calls
    // Mod tools makes), using only permissions this sign-in already asks for. Anything
    // Twitch doesn't let apps do (/me, /announce, /mod, /color...) is stopped, not sent.
    const CHAT_MODES = { slow: ["slow", true], slowoff: ["slow", false], followers: ["followers", true], followersoff: ["followers", false], subscribers: ["sub", true], subscribersoff: ["sub", false], emoteonly: ["emote", true], emoteonlyoff: ["emote", false], uniquechat: ["unique", true], uniquechatoff: ["unique", false] };
    const NEEDS_NAME = ["ban", "unban", "timeout", "untimeout", "shoutout", "vip", "unvip", "raid", "warn", "w", "whisper"];
    // "10", "10m", "1h", "2d", "1w", "3mo" -> minutes (followers-only's wait), Twitch's units.
    function minutesOf(s) {
      const m = /^(\d+)\s*(mo|m|h|d|w)?$/i.exec(s || "");
      if (!m) return null;
      return Math.min(129600, Number(m[1]) * { mo: 43200, m: 1, h: 60, d: 1440, w: 10080 }[(m[2] || "m").toLowerCase()]);
    }
    async function tool(a, x) {
      let res;
      try {
        res = await runTool(a, x, me.login);
      } catch {
        res = { ok: false, say: "Couldn't reach Twitch. Try again." };
      }
      if (!res.ok) note(/needs to allow/.test(res.say) ? "Twitch needs your OK for that once: press Allow in the chat. Nothing was sent." : res.say);
      return res.ok;
    }

    async function command(text) {
      const [word, target, arg] = text.slice(1).trim().split(/\s+/);
      const cmd = (word || "").toLowerCase();
      const rest = text.slice(1).trim().split(/\s+/).slice(2).join(" ");
      const known = ["ban", "unban", "timeout", "untimeout", "clear", "shoutout", "vip", "unvip", "raid", "unraid", "marker", "commercial", "warn", "w", "whisper", ...Object.keys(CHAT_MODES)];
      if (!known.includes(cmd)) {
        note(`Twitch doesn't let apps run ${text[0]}${cmd || "that"}, so nothing was sent. "Use Twitch chat" above can.`);
        return false;
      }
      if (!isMod && cmd !== "w" && cmd !== "whisper") {
        note("You aren't a mod here, so nothing was sent.");
        return false;
      }
      if (CHAT_MODES[cmd]) {
        const [k, on] = CHAT_MODES[cmd];
        let v = on;
        if (on && target && k === "slow") v = Number(target) || true;
        if (on && target && k === "followers") v = minutesOf(target) ?? true;
        return tool("mode", { k, v });
      }
      if (cmd === "clear") return tool("clear", {});
      if (cmd === "unraid") return tool("unraid", {});
      if (cmd === "marker") return tool("marker", { note: text.slice(1).trim().split(/\s+/).slice(1).join(" ") });
      if (cmd === "commercial") return tool("commercial", { length: Number(target) || 30 });
      const login = (target || "").replace(/^@/, "").toLowerCase();
      if (NEEDS_NAME.includes(cmd) && !/^\w+$/.test(login)) {
        note(`Type a name after ${text[0]}${cmd}. Nothing was sent.`);
        return false;
      }
      if (cmd === "shoutout") return tool("shoutout", { to: login });
      if (cmd === "vip" || cmd === "unvip") return tool("vip", { login, on: cmd === "vip" });
      if (cmd === "raid") {
        let res;
        try {
          res = await startRaid(login, "");
        } catch {
          res = { ok: false, say: "Couldn't reach Twitch. Try again." };
        }
        if (!res.ok) note(/needs to allow/.test(res.say) ? "Twitch needs your OK for raids once: press Allow in the chat." : res.say);
        return res.ok;
      }
      let user;
      try {
        user = (await (await api(`/users?login=${encodeURIComponent(login)}`)).json()).data?.[0];
      } catch {}
      if (!user) {
        note(`Couldn't find ${login}. Nothing was sent.`);
        return false;
      }
      if (cmd === "warn") {
        // The warn box, with the reason filled in if it was typed: the person sees it.
        askWarn(user.id, user.display_name);
        const reason = warnEl.querySelector(".oc-warnbox__reason");
        if (reason && rest) reason.value = rest;
        return true;
      }
      if (cmd === "w" || cmd === "whisper") {
        if (!rest) {
          note(`Type a message after the name. Nothing was sent.`);
          return false;
        }
        if (!granted.includes("user:manage:whispers")) {
          note(`Whispers need one more OK from Twitch. "Use Twitch chat" above can whisper now.`);
          return false;
        }
        try {
          // Not api(): a refused whisper mustn't count as the sign-in ending.
          const r = await fetch(`${urls.helix}/whispers?from_user_id=${me.id}&to_user_id=${encodeURIComponent(user.id)}`, {
            method: "POST",
            headers: { Authorization: `Bearer ${host.token()}`, "Client-Id": host.clientId, "Content-Type": "application/json" },
            body: JSON.stringify({ message: rest }),
          });
          if (!r.ok) {
            note(await why(r, `Twitch didn't send that whisper to ${user.display_name}.`));
            return false;
          }
          addSystem(`You whispered ${user.display_name}: ${rest}`);
          return true;
        } catch {
          note("Couldn't reach Twitch. Try again.");
          return false;
        }
      }
      if (cmd === "unban" || cmd === "untimeout") return unban(user.id, user.display_name);
      if (cmd === "ban") return ban(user.id, user.display_name);
      const seconds = Number(arg) || 600;
      return ban(user.id, user.display_name, seconds);
    }

    async function send() {
      const text = input.value.replace(/\s*\n\s*/g, " ").trim(); // chat has no new lines
      if (!text) return;
      if (text[0] === "/" || DOT_COMMANDS.test(text)) {
        // Out of the box at once, like a message, so the next thing can be typed; back in
        // if it didn't work (and nothing new has been typed), to fix and try again.
        input.value = "";
        if (!(await command(text)) && !input.value) input.value = text;
        return;
      }
      const sending = input.value;
      input.value = "";
      const repliedTo = replyTo;
      cancelReply();
      const putBack = () => {
        if (!input.value) input.value = sending;
      };
      try {
        const r = await api("/chat/messages", {
          method: "POST",
          body: JSON.stringify({ broadcaster_id: broadcasterId, sender_id: me.id, message: text, ...(repliedTo ? { reply_parent_message_id: repliedTo } : {}) }),
        });
        if (r.status === 401) return putBack();
        if (r.status >= 500 || r.status === 403) {
          putBack();
          return sendTrouble(await why(r, "Twitch didn't take that message."));
        }
        if (!r.ok) {
          putBack();
          return note(await why(r, "Twitch didn't take that message."));
        }
        sendFailures = 0;
        const sent = (await r.json()).data?.[0];
        if (sent && !sent.is_sent) {
          if (sent.drop_reason?.code !== "automod_held") putBack();
          note(sent.drop_reason?.message || "Twitch didn't send that message.");
        }
      } catch {
        putBack();
        sendTrouble("Couldn't reach Twitch. Your message is still in the box.");
      }
    }

    composer.addEventListener("submit", (e) => {
      e.preventDefault();
      send();
    });

    // ----- @ names -----------------------------------------------------------------------
    // Typing @ shows who's been chatting whose name starts that way, latest first, like
    // Twitch: click one, or arrow to it and press Enter or Tab. Esc closes the list.
    let mentionList = [];
    let mentionAt = 0;
    function mentionWord() {
      const upto = input.value.slice(0, input.selectionStart ?? input.value.length);
      return /(?:^|\s)@(\w*)$/.exec(upto)?.[1] ?? null;
    }
    function drawMention() {
      const q = mentionWord();
      mentionList = q == null ? [] : nameMatches(lower(q));
      if (!mentionList.length) return void (mentionEl.hidden = true);
      mentionAt = Math.min(mentionAt, mentionList.length - 1);
      mentionEl.replaceChildren(...mentionList.map((p, i) => {
        const b = button(`oc-mention__name${i === mentionAt ? " oc-mention__name--on" : ""}`, p.name, () => pickMention(p));
        b.addEventListener("mousedown", (e) => e.preventDefault()); // keep the box's focus
        return b;
      }));
      mentionEl.hidden = false;
    }
    function pickMention(p) {
      const pos = input.selectionStart ?? input.value.length;
      const before = input.value.slice(0, pos).replace(/@\w*$/, `@${p.name} `);
      input.value = before + input.value.slice(pos).replace(/^\s+/, "");
      input.setSelectionRange(before.length, before.length);
      mentionEl.hidden = true;
      input.focus();
    }
    input.addEventListener("input", () => {
      mentionAt = 0;
      drawMention();
    });
    input.addEventListener("blur", () => (mentionEl.hidden = true));
    composer.addEventListener("submit", () => (mentionEl.hidden = true));

    // Tab finishes an emote or a name that's been in the chat.
    let tabbing = null;
    input.addEventListener("keydown", (e) => {
      if (!mentionEl.hidden && mentionList.length) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          mentionAt = (mentionAt + (e.key === "ArrowDown" ? 1 : mentionList.length - 1)) % mentionList.length;
          return drawMention();
        }
        // Enter on a name that's already typed out in full sends, rather than picking it again.
        const typedInFull = lower(mentionList[mentionAt].name) === lower(mentionWord()) || lower(mentionList[mentionAt].login) === lower(mentionWord());
        if (e.key === "Enter" && typedInFull) mentionEl.hidden = true;
        else if (e.key === "Enter" || e.key === "Tab") {
          e.preventDefault();
          tabbing = null;
          return pickMention(mentionList[mentionAt]);
        }
        if (e.key === "Escape") return void (mentionEl.hidden = true);
      }
      if (e.key === "Escape") cancelReply();
      if (e.key !== "Tab") {
        tabbing = null;
        return;
      }
      e.preventDefault();
      if (!tabbing) {
        const word = input.value.split(/\s/).pop();
        if (!word) return;
        const start = word.replace(/^@/, "").toLowerCase();
        const names = [...list.querySelectorAll(".oc-line[data-name]")].map((l) => `@${l.dataset.name}`);
        const options = [...new Set([...myEmotes.keys(), ...otherEmotes.keys(), ...names])].filter((n) => n.replace(/^@/, "").toLowerCase().startsWith(start));
        if (!options.length) return;
        tabbing = { before: input.value.slice(0, input.value.length - word.length), options, at: -1 };
      }
      tabbing.at = (tabbing.at + 1) % tabbing.options.length;
      input.value = `${tabbing.before}${tabbing.options[tabbing.at]} `;
    });
    input.addEventListener("keydown", (e) => window.sbsEnterSends(e, input)); // after the names, which can use Enter

    // ----- Emote picker ----------------------------------------------------------------
    // Laid out like the picker in Twitch's chat with the extension: the streamer's own emotes
    // on top, then your favorites (the ones pinned in the extension, see gotFavEmotes in
    // dock.js), then everything else. Searching keeps the same order and leaves out any part
    // with nothing that matches.
    let pickerSearch = null;
    let pickerGrid = null;
    function emoteButton(name, url) {
      const b = button("oc-picker__emote", "", () => {
        input.value = `${input.value}${input.value && !input.value.endsWith(" ") ? " " : ""}${name} `;
        input.focus();
      }, name);
      b.setAttribute("aria-label", name);
      const img = picture(url, name);
      // The picture is gone (a favorite that was remade or removed): its name still works.
      img.addEventListener("error", () => b.replaceChildren(name), { once: true });
      b.append(img);
      return b;
    }
    function redrawPicker() {
      if (!pickerGrid || picker.hidden) return;
      const q = pickerSearch.value.trim().toLowerCase();
      const all = [...new Map([...otherEmotes, ...myEmotes])];
      const favorites = (host.favEmotes?.() || []).map((e) => [e.name, myEmotes.get(e.name) || otherEmotes.get(e.name) || e.url]);
      const parts = [
        [`${channel}'s emotes`, all.filter(([name]) => channelEmotes.has(name))],
        ["Favorites", favorites],
        ["All emotes", all.filter(([name]) => !channelEmotes.has(name))],
      ].map(([title, list]) => [title, list.filter(([name, url]) => url && name.toLowerCase().includes(q))]).filter(([, list]) => list.length);
      const at = pickerGrid.scrollTop;
      pickerGrid.replaceChildren(...parts.map(([title, list]) => {
        const part = el("section", "oc-picker__part");
        const row = el("div", "oc-picker__row");
        row.append(...list.map(([name, url]) => emoteButton(name, url)));
        part.append(el("div", "oc-picker__title", title), row);
        return part;
      }));
      if (!parts.length) pickerGrid.append(el("div", "oc-picker__none", "No emotes found"));
      pickerGrid.scrollTop = at;
    }
    function togglePicker() {
      picker.hidden = !picker.hidden;
      if (picker.hidden) return;
      closeFind();
      qmPanel.hidden = true;
      if (!pickerGrid) {
        pickerSearch = el("input", "oc-picker__search");
        Object.assign(pickerSearch, { type: "search", placeholder: "Search for emotes", autocomplete: "off", spellcheck: false, name: "sbs-emote-search" });
        pickerSearch.setAttribute("data-1p-ignore", "");
        pickerSearch.setAttribute("data-lpignore", "true");
        pickerGrid = el("div", "oc-picker__grid");
        pickerSearch.addEventListener("input", () => {
          pickerGrid.scrollTop = 0;
          redrawPicker();
        });
        picker.append(pickerSearch, pickerGrid);
      }
      pickerSearch.value = "";
      pickerGrid.scrollTop = 0;
      redrawPicker();
      pickerSearch.focus(); // ready to type, like Twitch's
    }

    // ----- Quick messages --------------------------------------------------------------
    // The speech bubble beside the emote button opens a list of things the streamer types a
    // lot: chat commands (!discord, !so @), links, a welcome. Clicking one puts it in the
    // message box where the cursor is; nothing sends until Enter, so "!so @" waits for a name.
    // Add new ones in the box at the bottom, × takes one away. Kept on this computer
    // ("quickMessages" in this page's storage), like the extension's quick phrases.
    const QM_KEY = "quickMessages";
    const QM_MAX = 40;
    let qmList = null;
    function qmLoad() {
      if (qmList) return qmList;
      try { qmList = JSON.parse(localStorage.getItem(QM_KEY)); } catch {}
      if (!Array.isArray(qmList)) qmList = ["!discord", "!so @"]; // first time: two examples
      qmList = qmList.filter((t) => typeof t === "string" && t.trim()).slice(0, QM_MAX);
      return qmList;
    }
    function qmSave() {
      try { localStorage.setItem(QM_KEY, JSON.stringify(qmList)); } catch {}
    }
    function qmInsert(text) {
      const v = input.value;
      const at = input.selectionStart ?? v.length;
      const end = input.selectionEnd ?? at;
      const before = v.slice(0, at);
      const after = v.slice(end);
      const lead = before && !/\s$/.test(before) ? " " : "";
      const trail = after && !/^\s/.test(after) ? " " : "";
      input.value = `${before}${lead}${text}${trail}${after}`.slice(0, input.maxLength);
      const caret = Math.min(input.value.length, before.length + lead.length + text.length);
      qmPanel.hidden = true;
      input.focus();
      input.setSelectionRange(caret, caret);
    }
    function drawQuick() {
      const items = qmLoad();
      const listEl = el("div", "oc-qm__list");
      items.forEach((text, i) => {
        const row = el("div", "oc-qm__row");
        const use = button("oc-qm__use", text, () => qmInsert(text), "Put this in the message box");
        const del = button("oc-qm__del", "×", () => {
          qmList.splice(i, 1);
          qmSave();
          drawQuick();
        }, "Remove this quick message");
        row.append(use, del);
        listEl.append(row);
      });
      if (!items.length) listEl.append(el("div", "oc-picker__none", "No quick messages yet. Add one below."));
      const add = el("form", "oc-qm__add");
      const box = window.sbsGrowBox(el("textarea", "oc-qm__input"));
      Object.assign(box, { maxLength: 500, placeholder: "+ Add a command, link or message", autocomplete: "off", spellcheck: true, name: "sbs-quick-add" });
      box.setAttribute("data-1p-ignore", "");
      box.setAttribute("data-lpignore", "true");
      add.append(box);
      add.addEventListener("submit", (e) => {
        e.preventDefault();
        const t = box.value.replace(/\s*\n\s*/g, " ").trim();
        if (!t) return;
        if (!qmList.includes(t)) qmList.push(t);
        qmList = qmList.slice(-QM_MAX);
        qmSave();
        drawQuick();
        qmPanel.querySelector(".oc-qm__input")?.focus();
      });
      box.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          qmPanel.hidden = true;
          input.focus();
        }
      });
      const hint = el("div", "oc-qm__hint", "Click one to put it in the box. It sends when you press Enter.");
      qmPanel.replaceChildren(hint, listEl, add);
    }
    function toggleQuick() {
      qmPanel.hidden = !qmPanel.hidden;
      if (qmPanel.hidden) return;
      closeFind();
      picker.hidden = true;
      drawQuick();
    }

    // ----- Chat from before this page opened -------------------------------------------
    // Twitch only sends new messages, so this comes from a free service other chat apps
    // use too. If it's down, chat just starts empty.
    function historyLine(raw) {
      const match = raw.match(/^@(\S+) :(\w+)!\S+ PRIVMSG #\S+ :(.*)$/);
      if (!match) return null;
      const tags = Object.fromEntries(match[1].split(";").map((t) => {
        const i = t.indexOf("=");
        return [t.slice(0, i), t.slice(i + 1)];
      }));
      if (tags["rm-deleted"] === "1" || !tags.id) return null;
      const text = match[3];
      // Where the emotes are: "25:0-4,12-16/1902:6-10", counted in whole characters.
      const chars = [...text];
      const spots = [];
      for (const part of (tags.emotes || "").split("/").filter(Boolean)) {
        const [id, ranges] = part.split(":");
        for (const r of (ranges || "").split(",")) {
          const [from, to] = r.split("-").map(Number);
          if (Number.isInteger(from) && Number.isInteger(to)) spots.push({ id, from, to });
        }
      }
      spots.sort((a, b) => a.from - b.from);
      const fragments = [];
      let at = 0;
      for (const s of spots) {
        if (s.from > at) fragments.push({ type: "text", text: chars.slice(at, s.from).join("") });
        fragments.push({ type: "emote", text: chars.slice(s.from, s.to + 1).join(""), emote: { id: s.id } });
        at = s.to + 1;
      }
      if (at < chars.length) fragments.push({ type: "text", text: chars.slice(at).join("") });
      const months = (tags["badge-info"] || "").match(/(?:^|,)(?:subscriber|founder)\/(\d+)/)?.[1];
      const badgeList = (tags.badges || "").split(",").filter(Boolean).map((b) => {
        const [set_id, id] = b.split("/");
        return { set_id, id, info: set_id === "subscriber" || set_id === "founder" ? months : undefined };
      });
      known.add(tags.id);
      const line = chatLine({
        id: tags.id,
        userId: tags["user-id"] || "",
        login: match[2],
        name: (tags["display-name"] || match[2]).replace(/\\s/g, " "),
        color: tags.color,
        badges: badgeList,
        fragments,
        text,
        history: true,
        first: tags["first-msg"] === "1",
        bits: Number(tags.bits) || 0,
      });
      if (line && Number(tags["tmi-sent-ts"])) line.dataset.ts = tags["tmi-sent-ts"];
      return line;
    }

    async function loadHistory() {
      if (!urls.history) return restoreHere();
      try {
        const j = await (await fetch(`${urls.history}/${encodeURIComponent(channel)}?limit=50`)).json();
        const lines = [];
        for (const raw of j.messages || []) {
          const id = raw.match(/(?:^@|;)id=([^;]+)/)?.[1];
          if (id && known.has(id)) continue;
          const line = historyLine(raw);
          if (line) lines.push(line);
        }
        if (!lines.length || stopped) return;
        const batch = document.createDocumentFragment();
        lines.forEach((l) => batch.append(l));
        list.prepend(batch);
        if (!held()) toBottom();
      } catch {}
      finally {
        restoreHere();
      }
    }

    // ----- Off we go -------------------------------------------------------------------
    (async () => {
      if (!broadcasterId) {
        try {
          broadcasterId = (await (await api(`/users?login=${encodeURIComponent(channel)}`)).json()).data?.[0]?.id || "";
        } catch {}
        if (!broadcasterId) return fail("it couldn't find the channel");
      }
      connect(`${urls.eventsub}?keepalive_timeout_seconds=${KEEPALIVE_S}`);
      // Pictures first where possible, but chat never waits for them.
      await Promise.all([loadBadges(), loadOtherEmotes()]);
      loadHistory();
      loadMyEmotes();
      timers.push(setInterval(loadOtherEmotes, 15 * 60 * 1000));
    })().catch(codeError);

    return {
      get ready() {
        return ready;
      },
      get lastOk() {
        return lastOk;
      },
      get powersOn() {
        return powersOn;
      },
      ircSaw,
      // Who Twitch's public chat says is in the chat (dock.js): for telling raiders apart.
      here(login) {
        noteHere(login);
      },
      // Twitch's public chat marked this message as someone's first here (dock.js).
      firstChat(id) {
        if (!id) return;
        const line = byId.get(id);
        if (line) return markFirst(line);
        firstIds.add(id);
        if (firstIds.size > 200) firstIds.delete(firstIds.values().next().value);
      },
      // A mod flagged this chatter's line (dock.js): it glows in their color from now on.
      // The newest line from them that matches; says whether it found one.
      // With who flagged it (from): a small "Highlighted by …" under the message (2026-12-05:
      // words instead of their picture). When it scrolls up out of sight, a copy hangs at the
      // top of chat for a few seconds (flagStick), while the line itself carries on up.
      glowLine({ chatter, text, color, from }) {
        const login = String(chatter || "").toLowerCase();
        const lines = [...list.querySelectorAll(".oc-line[data-login]")].filter((l) => l.dataset.login === login);
        const line = lines.reverse().find((l) => !text || l.dataset.text === text || text.startsWith(l.dataset.text) || l.dataset.text.startsWith(text)) || null;
        if (!line) return false;
        if (color) line.style.setProperty("--flag", color);
        line.classList.add("oc-line--flagged");
        if (from) line.title = `Highlighted by ${from}`;
        line.querySelector(":scope > .oc-flagby")?.remove();
        if (from) line.append(el("span", "oc-flagby", `Highlighted by ${from}`));
        if (!flagStick.has(line)) {
          flagStick.set(line, { above: false, stuckAt: 0, copy: null });
          flagWatch.observe(line);
        } else {
          const st = flagStick.get(line);
          if (st && !st.stuckAt) st.copy = null; // drawn afresh with the new words
        }
        return true;
      },
      // A mod highlighted this line softly (dock.js): a light yellow behind it, and who
      // did it in small words under it, like a flag's.
      softLine({ id, chatter, text, from }) {
        const login = String(chatter || "").toLowerCase();
        const line = [...list.querySelectorAll(".oc-line[data-login]")].reverse().find((l) => l.dataset.login === login && (!text || l.dataset.text === text || text.startsWith(l.dataset.text) || l.dataset.text.startsWith(text)));
        if (!line) return false;
        line.classList.add("oc-line--soft");
        line.dataset.soft = id;
        if (from && !line.classList.contains("oc-line--flagged")) {
          line.title = `Highlighted by ${from}`;
          line.querySelector(":scope > .oc-flagby")?.remove();
          line.append(el("span", "oc-flagby", `Highlighted by ${from}`));
        }
        return true;
      },
      unsoft(id) {
        const line = list.querySelector(`.oc-line[data-soft="${CSS.escape(String(id))}"]`);
        if (!line) return;
        line.classList.remove("oc-line--soft");
        delete line.dataset.soft;
        if (line.classList.contains("oc-line--flagged")) return; // the words are the flag's now
        line.title = "";
        line.querySelector(":scope > .oc-flagby")?.remove();
      },
      // Notes on people (see personTags): all of this channel's, then one at a time.
      personNotes(all) {
        personNotes.clear();
        for (const n of all || []) keepPersonNote(n);
        retag();
      },
      personNote(n) {
        const login = keepPersonNote(n);
        if (login) retag(login);
      },
      unPersonNote({ chatter, from }) {
        const login = String(chatter || "").toLowerCase();
        personNotes.get(login)?.delete(from);
        if (!personNotes.get(login)?.size) personNotes.delete(login);
        retag(login);
      },
      // A mod's chat note (StreamSpace's chat notes, from the relay through dock.js): a
      // text-message bubble above the line it's about, with their picture. Notes that come
      // before their line is drawn wait a little for it. Says whether it found the line.
      noteLine(n) {
        if (!n?.id) return false;
        notes.set(n.id, n);
        return placeNote(n);
      },
      unnote(id) {
        notes.delete(id);
        const b = list.querySelector(`.oc-notebub[data-id="${CSS.escape(String(id))}"]`);
        const stack = b?.parentElement;
        b?.remove();
        if (stack && !stack.children.length) {
          stack.closest(".oc-line")?.classList.remove("oc-line--noted");
          stack.remove();
        }
      },
      // StreamSpace between the streamer and their mods (dock.js): questions, messages,
      // quick info and !vanish notes flow into chat as lines of their own. The mod's
      // picture, their name in their color, what kind it is, and the words. A question
      // to you carries its answer buttons; once it scrolls up out of sight it hangs at
      // the top of chat for m.stickFor (13 seconds), or until it's answered.
      modLine(m) {
        if (!m?.id || modLines.has(m.id)) return false;
        const line = buildModLine(m);
        modLines.set(m.id, { m, line, copy: null });
        if (modLines.size > 1000) {
          const [oldId] = modLines.keys();
          unstick(oldId);
          modLines.delete(oldId);
        }
        if (m.at) line.dataset.ts = m.at;
        // From earlier (the dock was closed or reloaded): back in its place, by the clock.
        const next = m.old && [...list.children].find((l) => Number(l.dataset.ts) > m.at);
        if (next) {
          next.before(line);
          if (!held()) toBottom();
        } else addLine(line);
        for (const r of [...modRepliesWaiting.values()]) if (r.re === m.id) drawModReply(r);
        if (m.answer) settleMod(m.id, m.answer);
        else if ((m.actions?.length && m.stickUntil > Date.now()) || m.stickFor > 0) {
          // It sticks for m.stickFor once it scrolls up; if chat is so slow it never does
          // within 10 minutes, it's let go.
          stickies.set(m.id, m.stickFor > 0
            ? { until: Date.now() + 10 * 60 * 1000, stickFor: m.stickFor, stuckAt: 0, above: false }
            : { until: m.stickUntil, above: false });
          setTimeout(() => modLines.get(m.id) && stickies.has(m.id) && stickWatch.observe(line), 300);
        }
        return true;
      },
      // Answered, seen, dismissed or taken back: the words go on the line, the buttons go,
      // and it stops sticking.
      modAnswer(id, text) {
        settleMod(id, text);
      },
      hasMod: (id) => modLines.has(id),
      // The reactions on one of those lines: given [{ code, label, html, count, who, mine }],
      // pick (the ones to choose from) and what choosing one does.
      modReacts(id, given, pick, run) {
        const rec = modLines.get(id);
        if (!rec) return;
        rec.m.rx = { given, pick, run };
        drawReacts(rec.line, rec.m);
        drawReacts(rec.copy, rec.m);
      },
      // Replies to one of those lines (Alex, 2026-12-20: the mods and the streamer alike can
      // reply to a question, message or quick info). The streamer's Reply button on the line,
      // and each reply drawn just under it (and the replies before it), in the writer's color.
      modReplyOn(id, send) {
        const rec = modLines.get(id);
        if (!rec) return;
        rec.send = send;
        if (rec.line.querySelector(":scope > .oc-mod__replybtn")) return;
        const b = button("oc-mod__replybtn", "", (e) => {
          e?.stopPropagation?.();
          openModReply(id);
        }, "Reply: the mods all see it");
        b.innerHTML = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M8 5 3 10l5 5M3.5 10H12a5 5 0 0 1 5 5v1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        b.setAttribute("aria-label", "Reply");
        rec.line.append(b);
      },
      modReply: (n) => drawModReply(n),
      // Taken back by whoever sent it.
      modGone(id) {
        const rec = modLines.get(id);
        if (!rec) return;
        unstick(id);
        modLines.delete(id);
        queue = queue.filter((l) => l !== rec.line);
        rec.line.remove();
      },
      // Mod tools (dock.js): what Mod tools shows, a mod's request, and a raid once OK'd.
      tools: { state: toolsState, run: runTool, raid: startRaid },
      redrawPicker, // your favorites changed
      adSlot, // where dock.js puts the ad break timer
      // Closes everything and hands back anything typed but not sent.
      stop() {
        stopped = true;
        clearTimeout(adTimer);
        timers.forEach(clearInterval);
        clearTimeout(retryTimer);
        clearTimeout(noteTimer);
        removeEventListener("error", onPageError);
        if (socket) {
          socket.onclose = null;
          socket.onmessage = null;
          try {
            socket.close();
          } catch {}
        }
        const draft = input.value.trim();
        root.remove();
        return draft;
      },
    };
  }

  window.OwnChat = { SCOPES, EXTRA_SCOPES, TOOL_SCOPES, REPORT_SCOPES, start };
})();
