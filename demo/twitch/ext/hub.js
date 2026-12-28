// The hub: the StreamSpace button in Twitch's top bar (just right of your
// profile picture; the same in Mod View's top bar). It opens Streamer Buddy System, the separate hub project
// (github.com/handsome-tom/streamer-buddy-system), in Chrome's side panel
// (panel.html: its modules, laid out like the dashboard), like Claude's extension. That's where you and the streamer (and
// anyone else you've connected with) ask each other quick questions, see who's
// online, and see what's been answered and seen.
//
// Wrapped so its names don't clash with the other scripts, and only started if
// it's switched on (settings.js).
whenOn("hub", "Streamer Buddy System (StreamSpace button)", () => {
  if ((window.top !== window && !window.TWITCH_ME)) return;

  // The StreamSpace mark (the speech bubble and the people from the owner's logo), in a soft off-white (styles.css).
  const ICON = '<svg width="20" height="20" viewBox="70 45 760 760" fill="currentColor" aria-hidden="true"><path d="M125,50l-50,125v475h150v100h100l100-100h125l175-175V50H125ZM650,450l-100,100h-150l-100,100v-100h-125V125h475v325Z"/><path d="M429.87,215.86c0-28.14,23-50.96,51.36-50.96s51.36,22.81,51.36,50.96-23,50.97-51.36,50.97-51.36-22.82-51.36-50.97ZM481.22,279.02c-18.07,0-34.54,6.62-47.21,17.5-7.41-20.96-27.47-36.01-51.13-36.01-14.51,0-27.66,5.69-37.38,14.9-4.9-15.1-19.16-26.04-36.02-26.04-20.89,0-37.83,16.8-37.83,37.54h-.12v65.06h56.98v55.55h80.24v67.42h144.73v-124.23c0-39.59-32.35-71.69-72.25-71.69ZM382.89,251.36c21.29,0,38.54-17.12,38.54-38.25s-17.25-38.24-38.54-38.24-38.53,17.12-38.53,38.24c0,21.13,17.26,38.25,38.53,38.25ZM309.49,242.98c14.85,0,26.9-11.94,26.9-26.69s-12.04-26.69-26.9-26.69-26.89,11.94-26.89,26.69c0,14.74,12.04,26.69,26.89,26.69Z"/></svg>';

  // After StreamSpace is reloaded or updated, a Twitch tab that was already open keeps this old
  // copy of the button, which can't reach the extension any more ("Extension context
  // invalidated"), so clicking did nothing until you refreshed. Now it says so and refreshes
  // the page itself, which brings the new copy.
  function alive() {
    try {
      return !!chrome.runtime?.id;
    } catch {
      return false;
    }
  }
  function refreshForUpdate() {
    if (document.querySelector(".tbc-hubnote")) return;
    const note = document.createElement("div");
    note.className = "tbc-hubnote";
    note.setAttribute("role", "status");
    note.textContent = "StreamSpace was updated. Refreshing this page…";
    document.body.append(note);
    setTimeout(() => location.reload(), 900);
  }
  function openHub() {
    if (!alive()) return refreshForUpdate();
    try {
      chrome.runtime.sendMessage({ type: "openHub" }, () => {
        // No answer is normal; an error here means the extension went away mid-click.
        if (chrome.runtime.lastError && !alive()) refreshForUpdate();
      });
    } catch {
      refreshForUpdate();
    }
  }
  globalThis.tbcOpenPanel = openHub; // the StreamSpace logo on the dashboard's right rail (dashboard.js)

  function button(extra) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `tbc-hubbtn ${extra}`;
    b.title = "Streamer Buddy System";
    b.setAttribute("aria-label", "Streamer Buddy System");
    b.innerHTML = ICON;
    b.addEventListener("click", openHub);
    const wrap = document.createElement("div");
    wrap.className = `tbc-hubbtn-wrap ${extra}-wrap`;
    wrap.append(b);
    return wrap;
  }

  function place() {
    // Top bar: just right of your profile picture (signed out: right of the search box).
    const me = document.querySelector('[data-a-target="user-menu-toggle"]');
    const spot = me?.closest(".top-nav__menu > div:last-child > *") || document.querySelector(".top-nav__search-container");
    if (spot && !spot.nextElementSibling?.classList.contains("tbc-hubtop-wrap")) {
      document.querySelector(".tbc-hubtop-wrap")?.remove();
      spot.after(button("tbc-hubtop"));
    }
    // Mod View (twitch.tv/moderator/<channel>) has its own top bar: your picture is the last
    // round button in the group at its right end. The button goes right after it, inside
    // that group, sized like Twitch's buttons there.
    if (!me) {
      const mine = [...document.querySelectorAll(".moderation-view-page > :first-child button")].filter((b) => b.querySelector(".tw-avatar")).pop();
      const mvSpot = mine?.parentElement;
      if (mvSpot && mvSpot.parentElement && !mvSpot.nextElementSibling?.classList.contains("tbc-hubtop-wrap")) {
        document.querySelector(".tbc-hubtop-wrap")?.remove();
        const wrap = button("tbc-hubtop");
        wrap.classList.add("tbc-hubtop-wrap--mv");
        wrap.firstElementChild.classList.add("tbc-hubtop--mv");
        mvSpot.after(wrap);
      }
    }
  }

  // ===== The side panel's Quick actions (hub-panel.js passes them on to this tab) ============
  // "tbcSay": put a line in Twitch's chat box and send it (a command you use a lot, like
  // "!steal name"). Only when the chat box is empty, so nothing half-typed goes out with it.
  // "tbcReward": open one of your starred channel points rewards, ready for you to redeem;
  // the Redeem press stays yours.
  const CHAT_INPUT = '[data-a-target="chat-input"]';
  const SEND = '[data-a-target="chat-send-button"]';
  const REWARDS = ".rewards-list";
  const REWARD = '[class*="rewardListItem--"]';
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function say(text, send) {
    const input = document.querySelector(CHAT_INPUT);
    if (!input) return { ok: false, say: "Open the stream's chat on Twitch first." };
    if (input.textContent.replace(/\uFEFF/g, "").trim()) return { ok: false, say: "There's something typed in Twitch's chat box. Send or clear it first." };
    input.focus();
    const range = document.createRange();
    range.selectNodeContents(input);
    range.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    // As a paste, which is how Twitch's chat box registers text (see phrases.js).
    const data = new DataTransfer();
    data.setData("text/plain", text);
    const paste = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
    input.dispatchEvent(paste);
    if (!paste.defaultPrevented) document.execCommand("insertText", false, text);
    if (send) setTimeout(() => document.querySelector(SEND)?.click(), 150);
    return { ok: true, say: send ? `Sent: ${text}` : "It's in the chat box. Press Enter to send." };
  }
  // "tbcType": put an emote, or one of your preset texts, at the end of what's in the chat
  // box (the pop-out panel's Emotes, and Text and commands, panel.js). Never sent: that stays yours.
  // The same way the dashboard's chats take one (splitframes.js).
  function type(words) {
    const input = document.querySelector(CHAT_INPUT);
    if (!input) return { ok: false, say: "Open the stream's chat on Twitch first." };
    if (input.getAttribute("contenteditable") === "false" || input.disabled) return { ok: false, say: "You can't type in this chat right now." };
    input.focus();
    const had = "value" in input ? input.value : input.textContent.replace(/\uFEFF/g, "");
    const text = `${had && !/\s$/.test(had) ? " " : ""}${words} `;
    if ("value" in input) {
      // (A plain text box, where Twitch still uses one.)
      const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
      set ? set.call(input, had + text) : (input.value = had + text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return { ok: true, say: "" };
    }
    const range = document.createRange();
    range.selectNodeContents(input);
    range.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    const data = new DataTransfer();
    data.setData("text/plain", text);
    const paste = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
    input.dispatchEvent(paste);
    if (!paste.defaultPrevented) document.execCommand("insertText", false, text);
    return { ok: true, say: "" };
  }
  async function openReward(title) {
    const want = title.trim().toLowerCase();
    const titleOf = (item) => (item.querySelector("p[title]")?.getAttribute("title") || item.textContent).trim().toLowerCase();
    const find = () => [...document.querySelectorAll(`${REWARDS} ${REWARD}`)].find((x) => titleOf(x) === want);
    if (!document.querySelector(REWARDS)) document.querySelector('[data-test-selector="community-points-summary"] button')?.click();
    for (let i = 0; i < 30 && !find(); i++) await wait(100);
    const item = find();
    if (!item) return { ok: false, say: `Couldn't find "${title}" in this channel's rewards.` };
    item.scrollIntoView({ block: "center" });
    (item.querySelector("button") || item).click();
    return { ok: true, say: `"${title}" is open on Twitch. Press Redeem there.` };
  }
  // "tbcStream": what this page says about its stream, for the pop-out panel (panel.js): the
  // title, category, viewer count and live clock, as splitframes.js reads them for the dashboard.
  function stream() {
    const login = ((tbcPath().match(/^\/(\w+)\/?$/) || [])[1] || "").toLowerCase();
    if (!login) return null;
    const words = (what) => document.querySelector(`[data-a-target="${what}"]`)?.textContent.trim().slice(0, 200) || "";
    const clock = document.querySelector(".live-time")?.textContent.match(/(\d+):(\d\d):(\d\d)/);
    const viewers = words("animated-channel-viewers-count");
    return { login, live: !!clock, title: words("stream-title"), game: words("stream-game-link"), viewers: /^\d[\d\s.,'’]*[KM]?$/.test(viewers) ? viewers : "", up: clock ? +clock[1] * 3600 + +clock[2] * 60 + +clock[3] : 0 };
  }
  chrome.runtime.onMessage.addListener((m, sender, reply) => {
    if (m?.type === "tbcStream") return void reply({ ok: true, stream: stream() });
    // (The chat here is still the last stream's: nothing for the new one goes into it.)
    if (["tbcSay", "tbcType", "tbcReward", "tbcLine"].includes(m?.type) && tbcAhead()) return void reply({ ok: false, say: TBC_AHEAD_SAY });
    // "tbcLine": the newest line in this page's chat, which a Secret Chat message from the
    // panel keeps its place by (modtalk.js does the same from here).
    if (m?.type === "tbcLine") {
      let line = null;
      try {
        line = tbcNewestLine(document);
      } catch {} // a chat still loading
      return void reply({ ok: true, line });
    }
    if (m?.type === "tbcSay" && typeof m.text === "string" && m.text.trim()) {
      reply(say(m.text.trim().slice(0, 500), m.send !== false));
    } else if (m?.type === "tbcType" && typeof m.text === "string" && m.text.trim()) {
      reply(type(m.text.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 500)));
    } else if (m?.type === "tbcReward" && typeof m.title === "string" && m.title.trim()) {
      openReward(m.title.slice(0, 100)).then(reply);
      return true; // answers once the rewards have opened
    }
  });

  // Twitch rebuilds its top bar as you go.
  place();
  tbcWatch(place, 500);
});
