// hub.html: Streamer Buddy System's page in a frame, the same page the streamer uses in
// OBS, so both sides always match and it updates itself from GitHub. Each StreamSpace module
// in the pop-out panel (panel.html, panel.js) and in the dashboard (dashboard.js) is this
// page, asked for one part ("?module="). With no module it's the whole of it, as the side
// panel was before it became modules (2026-12-24); the dashboard's StreamSpace button still
// shows it that way.
//
// Signing in: Twitch's sign-in page won't open inside a frame, so when the hub
// asks ("hub-signin"), this opens it in a small window, picks the sign-in out of
// the address Twitch sends that window back to (the hub's own address, after
// "#"), closes the window and hands the sign-in to the hub ("hub-token").
// (dev/panel-harness.html tries the panel without Chrome or the real site: its copy of this
// page sets window.tbcHubTest. Nothing can set it in the real extension.)
const HUB_TEST = window.tbcHubTest || null;
const HUB = HUB_TEST?.home || "https://handsome-tom.github.io/streamer-buddy-system/";
// The hub is moving to streamspace.tv: once it does, GitHub sends the old address on to the
// new one, so the frame (and Twitch's sign-in window) may end up on either. Trust both, and
// talk to whichever one the frame is actually on.
const HUB_HOMES = [HUB, "https://streamspace.tv/"];
const HUB_ORIGINS = HUB_HOMES.map((h) => new URL(h).origin);
let HUB_ORIGIN = new URL(HUB).origin;
const CLIENT_ID = "v6pt264d6puelgyjk5nqbph90j25zz";

// The small X by the gear closes the panel. A side panel page may close itself; where that
// doesn't take (or this is the hub in its own small window), ask Chrome to close the panel.
document.getElementById("close").addEventListener("click", async () => {
  try {
    const win = await chrome.windows.getCurrent();
    if (chrome.sidePanel?.close) return await chrome.sidePanel.close({ windowId: win.id });
  } catch {}
  window.close();
});

// Shown as a panel inside Twitch's Stream Manager (smpanel.js) or as your side of Streamer
// messages in your own chat and Mod View (modtalk.js), both hub.html?module=messages, not in
// Chrome's side panel: the hub's quick version (just the streamer's panel on your own
// channel, or Mod on a channel you mod), and closing is left to that panel's own X.
const MODULE = new URLSearchParams(location.search).get("module");
// In the StreamSpace dashboard (dashboard.js, hub.html?module=dashboard) it's the whole hub,
// as in the side panel, in a column beside chat. There's no Twitch tab address to follow:
// the dashboard says which stream is the main one ("tbcDash"), and only Twitch's own page
// is listened to for that.
// The dashboard's Streamer messages module is the quick version told the same way
// (hub.html?module=messages&dash=1&part=messenger: the group feed with the message box
// under it, nothing else). Its big modules are one page of the hub each, alone, with no
// tabs across the top: Messenger is the Messages page (your direct messages, groups and
// who's online, hub.html?module=messenger&dash=1), Connections is the Connections page
// (your profile, your Top 8 and your people, hub.html?module=connections&dash=1) and Mod
// tools is the Mod tools page (hub.html?module=modtools&dash=1).
const SOLO = MODULE === "messenger" ? "messages" : MODULE === "connections" ? "people" : MODULE === "modtools" ? "tools" : "";
const DASH = MODULE === "dashboard" || ((MODULE === "messages" || !!SOLO) && new URLSearchParams(location.search).get("dash") === "1");
let dashChannel = null; // null until the dashboard has said
if (DASH) {
  addEventListener("message", (e) => {
    if (e.source !== window.parent || e.origin !== "https://www.twitch.tv") return;
    const c = e.data?.tbcDash?.channel;
    if (typeof c !== "string" || !/^[a-z0-9_]{0,25}$/.test(c)) return;
    dashChannel = c;
    tellChannel();
  });
}
// In Mod View a panel can be just one part of it (mvpanel.js): &part=feed, redeems,
// messages or connections. The hub shows only that part.
const PART = /^(feed|redeems|messages|connections|messenger|chattools)$/.test(new URLSearchParams(location.search).get("part") || "") ? new URLSearchParams(location.search).get("part") : "";
if (MODULE) document.getElementById("close").style.display = "none"; // ("hidden" alone doesn't hide it: its own style shows it)

// One of the pop-out panel's modules: this page in a frame on the extension's own panel.html.
const IN_PANEL = window.parent !== window && (location.ancestorOrigins?.[0] === location.origin || !!HUB_TEST?.inPanel);
const frame = document.getElementById("hub");
frame.src = `${HUB}?embed=ext${MODULE === "messages" ? `&view=quick${PART ? `&part=${PART}` : ""}` : SOLO ? `&view=${SOLO}&solo=1` : ""}${HUB_TEST?.extra || ""}`;

// The hub keeps one clock for its gear and this ×, so they show and fade together. It can't
// see the mouse while it's on the ×, so we tell it: hold while on it, let go when it leaves.
const closeBtn = document.getElementById("close");
const holdCorner = (on) => HUB_ORIGIN && frame.contentWindow?.postMessage({ t: "ext-corner-hold", on }, HUB_ORIGIN);
closeBtn.addEventListener("mouseenter", () => holdCorner(true));
closeBtn.addEventListener("mouseleave", () => holdCorner(false));
addEventListener("message", (e) => {
  if (!HUB_ORIGINS.includes(e.origin) || e.source !== frame.contentWindow) return;
  if (HUB_ORIGIN !== e.origin) {
    // The hub turned out to live at another address (the move to streamspace.tv): anything
    // told to the old one never arrived, so say which channel again.
    HUB_ORIGIN = e.origin;
    toldChannel = null;
    setTimeout(tellChannel, 0);
  }
  if (e.data?.t === "hub-signin") signIn();
  // The hub says when the mouse is near its bottom-right corner: the × shows with its gear.
  if (e.data?.t === "ext-corner") {
    closeBtn.classList.add("corner-aware"); // an older hub never says, so its × just stays
    closeBtn.classList.toggle("near", !!e.data.on);
  }
  if (String(e.data?.t).startsWith("ext-")) extSettings(e.data);
  // The hub's sign-in, for flagging chat lines from Twitch's page (background.js).
  if (e.data?.t === "hub-signed-in") {
    if (e.data.token) chrome.storage.local.set({ hubToken: e.data.token });
    else chrome.storage.local.remove("hubToken");
    // A module in the pop-out panel (panel.js): when you sign in or out in this one, the
    // panel is told, so it can bring its other modules along. (Not every time this page
    // loads already signed in: only when it changed here.)
    const now = !!e.data.token;
    if (IN_PANEL && ((now && askedSignIn) || (!now && wasSigned))) window.parent.postMessage({ tbcPanelSigned: now }, location.origin);
    if (now) askedSignIn = false;
    wasSigned = now;
  }
});

let askedSignIn = false; // Twitch's sign-in window was opened from this page
let wasSigned = false;   // this page's StreamSpace was signed in a moment ago
async function signIn() {
  askedSignIn = true;
  const state = crypto.randomUUID();
  // Who you are, plus your channel's mods and the channels you mod (Streamer Buddy System
  // fills its "Your mods" and "Channels I mod" groups from them), plus how many people are in
  // the chat of a channel you mod, for the dashboard (dashboard.js; only the count is ever
  // asked for, never the names). Making clips is added once you've tried to make one
  // (background.js, "clipSignIn"). Nothing else.
  const { clipSignIn } = await chrome.storage.local.get("clipSignIn");
  const q = new URLSearchParams({ response_type: "token", client_id: CLIENT_ID, redirect_uri: HUB, scope: "moderation:read user:read:moderated_channels moderator:read:chatters" + (clipSignIn ? " editor:manage:clips" : ""), state });
  const win = await chrome.windows.create({ url: `https://id.twitch.tv/oauth2/authorize?${q}`, type: "popup", width: 520, height: 760 });
  const tabId = win.tabs[0].id;
  const watch = (id, change) => {
    if (id !== tabId || !HUB_HOMES.some((h) => change.url?.startsWith(h))) return;
    chrome.tabs.onUpdated.removeListener(watch);
    chrome.windows.remove(win.id).catch(() => {});
    const back = new URLSearchParams(new URL(change.url).hash.slice(1));
    if (back.get("state") === state && back.get("access_token")) {
      frame.contentWindow.postMessage({ t: "hub-token", token: back.get("access_token") }, HUB_ORIGIN);
    }
  };
  chrome.tabs.onUpdated.addListener(watch);
}

// Streamer View: the hub shows the streamer whose channel is open in this window's
// Twitch tab, so it's told the channel whenever the tab or its address changes.
// (channelOf and frontTab: fronttab.js, shared with the pop-out panel, panel.js.)
let toldChannel = null;
async function tellChannel() {
  let channel;
  if (DASH) {
    if (dashChannel == null) return;
    channel = dashChannel;
  } else {
    const tab = await frontTab();
    if (!tab?.url) return; // not a Twitch tab (no address shown to us): keep the last one
    channel = channelOf(tab.url);
  }
  if (channel === toldChannel) return;
  toldChannel = channel;
  frame.contentWindow?.postMessage({ t: "hub-channel", channel }, HUB_ORIGIN);
  tellChatMods();
  tellQuick();
}
// Quick actions: your starred channel points rewards for that channel (rewardsearch.js) and
// your pinned emotes (pins.js), so the hub's Mod section can show them as buttons. Both stay
// on this computer; the hub only draws them.
async function tellQuick() {
  const [local, sync] = await Promise.all([chrome.storage.local.get(["starredRewards", "emoteImages"]), chrome.storage.sync.get("pinnedEmotes")]).catch(() => [{}, {}]);
  const images = local.emoteImages || {};
  const emotes = (sync.pinnedEmotes || [])
    .map((p) => ({ name: String(p.name || ""), url: p.id ? `https://static-cdn.jtvnw.net/emoticons/v2/${p.id}/default/dark/1.0` : p.src || images[p.name] || "" }))
    .filter((e) => e.name)
    .slice(0, 40);
  // Every channel's stars, so the hub shows the right ones for whichever stream it's on, not
  // only the one in the Twitch tab in front.
  const all = local.starredRewards || {};
  const starredBy = {};
  for (const [ch, titles] of Object.entries(all).slice(0, 100)) if (Array.isArray(titles)) starredBy[ch] = titles.slice(0, 20);
  const starred = (starredBy[toldChannel] || []);
  // How each starred reward looks on Twitch (picture, color, cost), so the hub can draw it
  // like Twitch's own tile. As Twitch's own menu
  // showed them today (rewardlist.js); a channel whose menu hasn't been seen goes without.
  const rewards = {};
  for (const [ch, titles] of Object.entries(starredBy)) {
    const info = rewardInfo[ch];
    if (!info || Date.now() - info.at > REWARD_INFO_MS) loadRewardInfo(ch);
    if (!info?.byTitle) continue;
    const byTitle = {};
    for (const t of titles) if (info.byTitle[t.trim()]) byTitle[t] = info.byTitle[t.trim()];
    rewards[ch] = { icon: info.icon || "", byTitle };
  }
  // The Redeems panel in Mod View (part=redeems) lists every reward on the channel in front,
  // not only the starred ones: all of what the menu showed, handed over whole for that one channel.
  if (PART === "redeems" && toldChannel) {
    const info = rewardInfo[toldChannel];
    if (!info || Date.now() - info.at > REWARD_INFO_MS) loadRewardInfo(toldChannel);
    if (info?.byTitle) {
      rewards[toldChannel] = { icon: info.icon || "", byTitle: rewards[toldChannel]?.byTitle || {}, all: Object.entries(info.byTitle).slice(0, 150).map(([title, x]) => ({ title, ...x })) };
    }
  }
  frame.contentWindow?.postMessage({ t: "ext-quick", channel: toldChannel || "", starred, starredBy, rewards, emotes }, HUB_ORIGIN);
}
// Co-stream: the two people picked on the dashboard's rail (dashboard.js, "costream"), so the
// message box there asks which of them it's for.
async function tellCo() {
  const { costream } = await chrome.storage.local.get("costream").catch(() => ({}));
  frame.contentWindow?.postMessage({ t: "ext-costream", on: !!costream?.on, people: Array.isArray(costream?.people) ? costream.people : [], pick: costream?.pick || "" }, HUB_ORIGIN);
}
chrome.storage.onChanged.addListener((changes, area) => area === "local" && changes.costream && tellCo());
const REWARD_INFO_MS = 10 * 60 * 1000;
const rewardInfo = {}; // channel -> { at, icon, byTitle: { title: { cost, color, img } } }
async function loadRewardInfo(channel) {
  const old = rewardInfo[channel];
  rewardInfo[channel] = { ...old, at: Date.now() }; // one lookup at a time
  let seen = await tbcRewards(channel).catch(() => null);
  // The channel in front, not seen lately: ask its page to look in the menu, unseen.
  if ((!seen || Date.now() - seen.at > REWARD_INFO_MS) && channel === toldChannel && PART === "redeems" && !DASH) {
    const tab = await frontTab();
    if (tab?.id && channelOf(tab.url || "") === channel) await chrome.tabs.sendMessage(tab.id, { type: "tbcRewardsRead" }).catch(() => {});
    seen = (await tbcRewards(channel).catch(() => null)) || seen;
  }
  if (seen) rewardsShown(channel, seen);
}
function rewardsShown(channel, seen) {
  rewardInfo[channel] = { at: Date.now(), icon: seen.icon || "", byTitle: Object.fromEntries(seen.items.map(({ title, cost, color, img }) => [title, { cost, color, img }])) };
  tellQuick();
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.rewardsSeen) return;
  const was = changes.rewardsSeen.oldValue || {};
  for (const [ch, r] of Object.entries(changes.rewardsSeen.newValue || {})) if (r.at !== was[ch]?.at) rewardsShown(ch, r);
});
chrome.storage.onChanged.addListener((changes, area) => ((area === "local" && changes.starredRewards) || (area === "sync" && changes.pinnedEmotes)) && tellQuick());
// A quick command or a starred reward, pressed in the hub: hand it to the Twitch tab in
// front (hub.js there puts the line in chat, or opens the reward), and say how it went.
async function toTwitchTab(msg) {
  const tell = (m) => frame.contentWindow?.postMessage({ t: "ext-said", ...m }, HUB_ORIGIN);
  // In the dashboard the Twitch page underneath may be a different channel from the main
  // stream, so nothing is typed or opened there.
  // A command goes to the dashboard instead, which puts it in the main stream's own chat box
  // (dashboard.js, "tbcDashSay"). It's only ever typed in there, never sent, whatever was asked.
  if (DASH && msg.type === "tbcSay") {
    window.parent.postMessage({ tbcDashSay: { text: msg.text } }, "https://www.twitch.tv");
    return tell({ ok: true, say: msg.send ? "It's in the chat box. Press Enter there to send it." : "" });
  }
  if (DASH) return tell({ ok: false, say: "Not in the dashboard yet. Use chat here, or go back to Twitch." });
  const tab = await frontTab();
  if (!tab?.id || !channelOf(tab.url || "")) return tell({ ok: false, say: "Open the stream on Twitch in this window first." });
  try {
    const r = await chrome.tabs.sendMessage(tab.id, msg);
    tell(r && typeof r === "object" ? { ok: !!r.ok, say: String(r.say || "") } : { ok: false, say: "Twitch's page didn't answer. Refresh it and try again." });
  } catch {
    tell({ ok: false, say: "Twitch's page didn't answer. Refresh it and try again." });
  }
}
// Active mods: the mods heard chatting in that channel in the last 30 minutes (chatmods.js
// keeps them), so the hub's Mod section can ring the ones in chat and gray out the rest.
async function tellChatMods() {
  if (toldChannel == null) return;
  const { chatMods } = await chrome.storage.local.get("chatMods").catch(() => ({}));
  const mods = (chatMods && chatMods[toldChannel]) || {};
  frame.contentWindow?.postMessage({ t: "ext-chatmods", channel: toldChannel, mods }, HUB_ORIGIN);
}
chrome.storage.onChanged.addListener((changes, area) => area === "local" && changes.chatMods && tellChatMods());
frame.addEventListener("load", () => {
  toldChannel = null;
  tellChannel();
});
chrome.tabs.onActivated.addListener(tellChannel);
chrome.tabs.onUpdated.addListener((id, change) => change.url && tellChannel());
chrome.windows.onFocusChanged.addListener(tellChannel);

// StreamSpace's settings, on the hub's own Settings page (its gear) instead of a toolbar
// menu: the feature switches ("featureList" / "featuresOff", from settings.js), Refresh
// Twitch, and Back up / Restore (backup.js). The hub asks and tells; this keeps them.
async function extSettings(m) {
  const tell = (msg) => frame.contentWindow?.postMessage(msg, HUB_ORIGIN);
  // The DM chime (background.js): the switch on your profile that silences it. (The hub
  // still says how many DMs are unread, "ext-dms"; nothing uses that since the toolbar mark went.)
  if (m.t === "ext-dms") return;
  if (m.t === "ext-quick-get") return tellQuick();
  if (m.t === "ext-costream-get") return tellCo();
  // Picked with the pictures there: the switch in the dashboard's bottom bar goes along.
  if (m.t === "ext-costream-pick" && typeof m.pick === "string") return chrome.storage.local.get("costream").then(({ costream }) => costream?.on && ["both", ...costream.people].includes(m.pick) && chrome.storage.local.set({ costream: { ...costream, pick: m.pick } })).catch(() => {});
  if (m.t === "ext-say" && typeof m.text === "string") return toTwitchTab({ type: "tbcSay", text: m.text.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 500), send: m.send !== false });
  if (m.t === "ext-reward" && typeof m.title === "string") return toTwitchTab({ type: "tbcReward", title: m.title.slice(0, 100) });
  // A redeem's star, tapped in the Redeems panel: the same favorites the star in Twitch's
  // channel points menu keeps (rewardsearch.js, "starredRewards", on this computer). Up to
  // 20 a channel. Saving it sends the new list back (the storage listener above).
  if (m.t === "ext-star" && typeof m.title === "string" && /^[a-z0-9_]{2,25}$/.test(m.channel || "")) {
    const title = m.title.slice(0, 100);
    if (!title.trim()) return;
    const { starredRewards } = await chrome.storage.local.get("starredRewards");
    const all = starredRewards && typeof starredRewards === "object" ? { ...starredRewards } : {};
    const had = Array.isArray(all[m.channel]) ? all[m.channel] : [];
    const next = m.on === false ? had.filter((t) => t !== title) : had.includes(title) || had.length >= 20 ? had : [...had, title];
    if (next.length) all[m.channel] = next;
    else delete all[m.channel];
    return chrome.storage.local.set({ starredRewards: all });
  }
  if (m.t === "ext-dmchime-get") {
    const { dmChime } = await chrome.storage.local.get("dmChime");
    return tell({ t: "ext-dmchime", on: dmChime !== false });
  }
  if (m.t === "ext-dmchime-set") {
    await chrome.storage.local.set({ dmChime: m.on !== false });
    return tell({ t: "ext-dmchime", on: m.on !== false });
  }
  if (m.t === "ext-get") {
    const d = await chrome.storage.local.get(["featureList", "featuresOff"]);
    tell({ t: "ext-settings", features: d.featureList || [], off: d.featuresOff || [] });
  } else if (m.t === "ext-set" && Array.isArray(m.off)) {
    await chrome.storage.local.set({ featuresOff: m.off.filter((k) => typeof k === "string") });
  } else if (m.t === "ext-refresh") {
    for (const tab of await chrome.tabs.query({ url: "*://*.twitch.tv/*" })) chrome.tabs.reload(tab.id);
  } else if (m.t === "ext-backup") {
    const data = await tbcBackupCollect();
    tell({ t: "ext-backup", data, count: Object.keys(data.local).length + Object.keys(data.sync).length });
  } else if (m.t === "ext-restore") {
    try {
      tell({ t: "ext-restored", count: await tbcBackupApply(m.data) });
    } catch (err) {
      tell({ t: "ext-restored", error: err.message });
    }
  }
}
