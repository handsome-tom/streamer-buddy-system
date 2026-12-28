// Makes a Twitch clip out of a past broadcast and gets its link to share, through Twitch's
// official API with your own StreamSpace sign-in (background.js, "twitchClip"). The button is on
// the dashboard's strip (dashboard.js). No video files: Alex, 2026-12-27, "Downloads just suck".
//
//   tbcMakeClip(videoId, from, to, { title, progress, signal }) -> Promise<{ id, url }>
//     from, to    seconds into the broadcast, 5 to 60 seconds apart (Twitch's limits)
//     title       what the clip is called on Twitch (the broadcast's own title without one)
//     progress    called with 0 to 1 as it goes
//     signal      an AbortSignal, to stop waiting (a clip already made stays on Twitch)
//   It fails with an Error whose message is a key of TBC_CLIP_WRONG, or anything else.
//
// This is a real clip: it's on the channel for everyone, like one made with Twitch's own Clip
// button. Twitch allows it for the streamer and the channel's editors only.
const TBC_CLIP_LEAST = 5;
const TBC_CLIP_MOST = 60;
const TBC_CLIP_WRONG = {
  signedOut: "Sign in to StreamSpace first",
  scope: "Twitch needs your OK first", // (shown with the Allow clips button: tbcClipSay)
  account: "That was a different Twitch account. Allow it with the one StreamSpace uses",
  refused: "Twitch said no",                  // (its own words come after: tbcClipWrong)
  late: "Twitch is still making the clip. Its link will be in Clips Manager",
  none: "Twitch couldn't make a clip there",
};

async function tbcMakeClip(vod, from, to, { title = "", progress, signal } = {}) {
  const ask = (msg) => new Promise((ok, no) => {
    try {
      chrome.runtime.sendMessage({ type: "twitchClip", ...msg }, (a) => (chrome.runtime.lastError || !a?.ok ? no(Object.assign(new Error(a?.why || "failed"), { said: a?.said || "", as: a?.as || "" })) : ok(a)));
    } catch (e) {
      no(e);
    }
  });
  const stopped = () => {
    if (signal?.aborted) throw new Error("stopped");
  };
  stopped();
  progress?.(0.05);
  const made = await ask({ do: "make", vod, from, to, title });
  // Twitch takes a few seconds to cut it. (Its limit is 100 asks a minute.)
  for (let i = 0; i < 30; i++) {
    progress?.(Math.min(0.95, 0.15 + i * 0.05));
    await new Promise((r) => setTimeout(r, 2000));
    stopped();
    const { url } = await ask({ do: "get", id: made.id });
    if (url) {
      progress?.(1);
      return { id: made.id, url };
    }
  }
  throw new Error("late");
}

// What to say when it fails, and for how long (0: until something else is said). A no from
// Twitch is passed on in its own words: it has many reasons, and "editors only" was wrong for
// some of them (Alex, 2026-12-27).
function tbcClipWrong(e) {
  const words = TBC_CLIP_WRONG[e.message] || "Twitch didn't answer. Look in Clips Manager before trying again.";
  if (e.message === "failed" && e.said) return [`Twitch couldn't make it: ${e.said}`, 20000]; // (not about who you are, so no button)
  if (e.said) return [`${words}${e.as ? ` to ${e.as}` : ""}: ${e.said}`, 20000];
  return [words, e.message === "scope" ? 0 : 8000];
}

// The words over the clip line (dashboard.js), sometimes with a button after them.
// say(words, ms) puts up what comes next.
//   Allow clips              when Twitch hasn't been asked yet whether StreamSpace may make clips:
//                            opens Twitch's own page for that in a small window (background.js,
//                            "clipAllow"), with no signing out. The clip isn't made by itself
//                            afterward: it's public, so the green arrow is pressed again.
//   Open Twitch's clipper    when Twitch said no to a clip made our way (mostly: you're not an
//                            editor there). Its own Clip button is for everyone, so open() opens
//                            that at the part you picked.
//   Share, Cancel            when share is given: the question before anything goes on Twitch, since
//                            a clip is public at once (Alex, 2026-12-27, after one by accident)
//   Copy link                when there are links: the clips just made, one on each line.
function tbcClipSay(el, words, say, open, links = [], share = null) {
  const now = [words, share ? "?" : "", ...links].join("\n");
  if ((el.dataset.words || "") === now) return;
  el.dataset.words = now;
  el.textContent = words;
  const button = (text, title, onClick) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tbc-dash__clipallow";
    b.textContent = text;
    b.title = title;
    b.addEventListener("pointerdown", (e) => e.stopPropagation()); // not a drag on the line under it
    b.addEventListener("keydown", (e) => e.stopPropagation());
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      onClick(b);
    });
    el.append(" ", b);
  };
  if (share) {
    button("Share", "Put it on Twitch, for everyone to see", () => share(true));
    button("Cancel", "Nothing goes on Twitch", () => share(false));
    el.lastChild.classList.add("tbc-dash__clipallow--no");
    return;
  }
  if (words === TBC_CLIP_WRONG.scope) {
    button("Allow clips", "Opens Twitch, to let StreamSpace make clips for you", async () => {
      say("Waiting for your OK in Twitch's window\u2026");
      const why = await tbcClipAllow().catch(() => "failed");
      if (!why) say("Clips are allowed. Press the green arrow to make yours", 8000);
      else if (why === "no") say(TBC_CLIP_WRONG.scope); // closed or turned down: the button again
      else say(TBC_CLIP_WRONG[why] || "Twitch didn't answer. Try again in a moment", 8000);
    });
  } else if (open && words.startsWith(TBC_CLIP_WRONG.refused)) {
    button("Open Twitch's clipper", "Opens Twitch's own clip window at the part you picked", open);
  }
  if (words && links.length) {
    const text = links.length > 1 ? `Copy ${links.length} links` : "Copy link";
    button(text, "Copies the clip's Twitch link, to share anywhere", async (b) => {
      const done = await navigator.clipboard.writeText(links.join("\n")).then(() => true, () => false);
      b.textContent = done ? "Copied" : "Couldn't copy, try again";
      setTimeout(() => (b.textContent = text), 2000);
    });
  }
}
// Resolves to "" once it's allowed, or why not ("no", "account", "signedOut", "failed").
function tbcClipAllow() {
  return new Promise((ok, no) => {
    let id = "";
    let early = null;
    const heard = (changes, area) => {
      const said = area === "local" && changes.clipAllowed?.newValue;
      if (!said) return;
      if (!id) return void (early = said);
      if (said.id !== id) return;
      chrome.storage.onChanged.removeListener(heard);
      ok(said.why);
    };
    const quit = (err) => (chrome.storage.onChanged.removeListener(heard), no(err));
    try {
      chrome.storage.onChanged.addListener(heard);
      chrome.runtime.sendMessage({ type: "clipAllow" }, (a) => {
        if (chrome.runtime.lastError || !a?.id) return quit(new Error("failed"));
        id = a.id;
        if (early) heard({ clipAllowed: { newValue: early } }, "local");
      });
    } catch (e) {
      quit(e);
    }
  });
}
