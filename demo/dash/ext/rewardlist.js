// A channel's rewards (name, cost, color, picture), as Twitch's own channel points menu shows
// them. Whenever that menu is open, by you or for a moment unseen (the watch streak flame reads
// it that way too: streak.js), what it lists is noted down, and the dashboard's Redeems, the
// pop-out panel's and StreamSpace's own pages show it from there. Nothing is asked of Twitch
// besides its own page, and nothing in the menu is ever pressed.
//
// Saved in chrome.storage.local as "rewardsSeen": { channel: { at, icon, items: [{ title, cost,
// color, img }] } }, for a day at most (REWARDS_KEEP_MS) and the last 30 channels. It's public,
// the same for everyone, and says nothing about you: not your points, not what you redeemed.
//
//   tbcRewards(channel)  -> { at, icon, items } or null when it hasn't been seen today
//   tbcSeeRewards()      note down the menu that's open on this page right now
//   tbcReadRewards()     open it unseen, note it down, close it: { ok }. For the dashboard
//                        ({ tbcDashRewards: { id } } to a chat) and the panel ("tbcRewardsRead").
const REWARDS_KEEP_MS = 24 * 60 * 60 * 1000;
const REWARDS_MENU = ".rewards-list";
const REWARDS_BUTTON = '[data-test-selector="community-points-summary"] button';

function tbcRewards(channel) {
  return chrome.storage.local.get("rewardsSeen").then(({ rewardsSeen }) => {
    const had = rewardsSeen?.[channel];
    return had && Date.now() - had.at < REWARDS_KEEP_MS ? had : null;
  });
}

function tbcRewardsChannel() {
  const parts = tbcPath().split("/").filter(Boolean);
  const name = parts[0] === "popout" || parts[0] === "embed" ? parts[1] : parts[0];
  return /^[a-z0-9_]+$/i.test(name || "") && !/^(moderator|videos|directory)$/i.test(name) ? name.toLowerCase() : "";
}

let tbcRewardsSaid = ""; // the last list noted down here, so an open menu isn't written over and over
let tbcRewardsSaidAt = 0;
async function tbcSeeRewards() {
  const list = document.querySelector(REWARDS_MENU);
  const channel = tbcRewardsChannel();
  if (!list || !channel || !tbcAlive()) return false;
  const picture = (img) => (/^https:\/\/[a-z0-9.-]+\.(jtvnw\.net|twitch\.tv)\//.test(img?.src || "") ? img.src : "");
  const all = [...list.querySelectorAll('[class*="rewardListItem--"]')];
  if (!all.length) return false; // still filling in
  let icon = "";
  const items = [];
  for (const item of all) {
    const title = (item.querySelector("p[title]")?.getAttribute("title") || "").trim();
    const cost = item.querySelector('[class*="reward-icon__cost"]');
    icon ||= picture(cost?.querySelector("img"));
    const img = picture(item.querySelector('[class*="reward-icon__image"] img'));
    // Twitch's built-in ones (Highlight My Message...) aren't the channel's own.
    if (!title || img.includes("/automatic-reward-images/")) continue;
    const rgb = (item.querySelector(".reward-icon")?.style.backgroundColor.match(/\d+/g) || []).slice(0, 3);
    items.push({
      title,
      cost: Number((cost?.textContent || "").replace(/\D/g, "")) || 0,
      color: rgb.length === 3 ? "#" + rgb.map((n) => Number(n).toString(16).padStart(2, "0")).join("") : "",
      img,
    });
  }
  items.sort((a, b) => a.cost - b.cost);
  const words = JSON.stringify([channel, icon, items]);
  if (words === tbcRewardsSaid && Date.now() - tbcRewardsSaidAt < 60000) return true;
  tbcRewardsSaid = words;
  tbcRewardsSaidAt = Date.now();
  const { rewardsSeen } = await chrome.storage.local.get("rewardsSeen");
  // The same list as was noted down in the last five minutes: nothing to save. (What shows it
  // takes a list seen in the last ten minutes as today's. The whole day's lists
  // are one saved thing, over 100 KB, and saving it wakes every page and frame the extension
  // is in. It used to be saved again on every look, twice at each change of stream.)
  const had = rewardsSeen?.[channel];
  // (Compared piece by piece: what comes back from storage has its names in another order.)
  const same = (a, b) => a.title === b.title && a.cost === b.cost && a.color === b.color && a.img === b.img;
  if (had && Date.now() - had.at < 300000 && had.icon === icon && Array.isArray(had.items) &&
      had.items.length === items.length && items.every((it, i) => same(it, had.items[i]))) return true;
  const keep = Object.entries({ ...rewardsSeen, [channel]: { at: Date.now(), icon, items } })
    .filter(([, r]) => Date.now() - r.at < REWARDS_KEEP_MS)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, 30);
  await chrome.storage.local.set({ rewardsSeen: Object.fromEntries(keep) });
  return true;
}

// Twitch's own dialogs that are showing (not StreamSpace's: the dashboard is one, over the whole page).
const tbcTwitchDialogs = () => [...document.querySelectorAll('[role="dialog"]')].filter((d) => !d.closest('[class^="tbc-"], [class*=" tbc-"]') && d.getBoundingClientRect().height > 0);
// Did pressing the balances button open something that's still open? Not only the rewards list:
// signed out, Twitch opens a "Get started" card with no list in it, and a list that's slow to
// load isn't there yet either. Both were left open over chat once the read gave up (seen
// 2026-12-27). `had`: the dialogs that were showing before the press.
function tbcRewardsOpen(button, had) {
  if (document.querySelector(REWARDS_MENU) || document.querySelector('[role="dialog"][aria-labelledby="channel-points-reward-center-header"]')) return true;
  if (button?.getAttribute("aria-expanded") === "true") return true;
  return tbcTwitchDialogs().some((d) => !had.has(d) && /rewards|power-ups|channel points/i.test(d.textContent || ""));
}

async function tbcReadRewards() {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const html = document.documentElement;
  if (document.querySelector(REWARDS_MENU)) return { ok: await tbcSeeRewards() };
  const button = document.querySelector(REWARDS_BUTTON);
  // Not while you're typing in chat or have something of Twitch's open: it would get in the way.
  const typing = document.activeElement?.closest?.('[data-a-target="chat-input"], input, textarea');
  // (Twitch's own: the StreamSpace dashboard is a dialog over the whole page.)
  const had = new Set(tbcTwitchDialogs());
  if (!button || typing || had.size || html.classList.contains("tbc-peek")) return { ok: false };
  const focused = document.activeElement;
  html.classList.add("tbc-peek"); // (styles.css keeps the menu out of sight)
  try {
    button.click();
    let ok = false;
    for (let i = 0; i < 30 && !ok; i++) {
      await wait(100);
      ok = await tbcSeeRewards();
    }
    if (tbcRewardsOpen(button, had)) button.click();
    await wait(300);
    return { ok };
  } finally {
    html.classList.remove("tbc-peek");
    if (focused && focused !== document.activeElement) focused.focus?.();
  }
}

// On Twitch's pages (not the extension's own, which only read what was seen).
if (/(^|\.)twitch\.tv$/.test(location.hostname)) {
  tbcWatch(() => void (document.querySelector(REWARDS_MENU) && tbcSeeRewards().catch(() => {})), 250);
  chrome.runtime.onMessage.addListener((m, sender, reply) => {
    if (m?.type !== "tbcRewardsRead" || window.top !== window) return;
    tbcReadRewards().then(reply, () => reply({ ok: false }));
    return true; // answers once it has been read
  });
  window.addEventListener("message", (e) => {
    const d = e.data?.tbcDashRewards;
    if (e.origin !== "https://www.twitch.tv" || window.top === window || e.source !== window.parent || !d) return;
    tbcReadRewards().catch(() => ({ ok: false })).then((r) => e.source.postMessage({ tbcDashRewardsDone: { id: d.id, ok: r.ok } }, e.origin));
  });
}
