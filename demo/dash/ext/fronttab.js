// Which Twitch channel is in the tab in front: shared by the pop-out panel (panel.js) and by
// each StreamSpace page inside it (hub-panel.js), so they always agree on the stream.
const NOT_CHANNELS = /^(directory|videos|settings|search|subscriptions|inventory|wallet|drops|downloads|following|embed|p|u|turbo|messages|login|signup)$/;
function channelOf(url) {
  try {
    const u = new URL(url);
    if (!/(^|\.)twitch\.tv$/.test(u.hostname)) return "";
    const parts = u.pathname.split("/").filter(Boolean);
    // Stream Manager and the rest of the creator dashboard: dashboard.twitch.tv/u/<channel>/...
    if (u.hostname === "dashboard.twitch.tv") return parts[0] === "u" && /^[a-z0-9_]{2,25}$/i.test(parts[1] || "") ? parts[1].toLowerCase() : "";
    const name = (parts[0] === "popout" || parts[0] === "moderator" ? parts[1] : parts[0]) || "";
    return /^[a-z0-9_]{2,25}$/i.test(name) && !NOT_CHANNELS.test(name.toLowerCase()) ? name.toLowerCase() : "";
  } catch {
    return "";
  }
}
// The tab in front of the browser window this panel belongs to. When the hub is in its own
// small window, that's the browser window used last (never the hub's own window).
async function frontTab() {
  try {
    const me = await chrome.windows.getCurrent();
    const win = me.type === "normal" ? me : await chrome.windows.getLastFocused({ windowTypes: ["normal"] });
    const [tab] = await chrome.tabs.query({ active: true, windowId: win.id });
    return tab;
  } catch {
    return undefined;
  }
}
