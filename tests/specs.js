// The automatic tests. Each one starts on an empty pretend relay (see helpers.js), with
// real dock panels and pretend people, and checks one thing people rely on.
// Add a test: a new entry here, named the way you'd say what should happen.
//
// person(login): a pretend person on a raw relay connection (fast, no page).
// panel(login, "obs" | "ext"): the real dock, as the streamer's OBS dock or a mod's side panel.
// A person and a panel can share a login: the person then sees everything that panel does.

// The streamer and mod1, added to each other, with the streamer's OBS dock and mod1's side
// panel open, plus a pretend "watcher" on each login to see what the relay says.
async function streamerAndMod(h) {
  const streamerWatch = h.person("streamer");
  const modWatch = h.person("mod1");
  await h.friends(streamerWatch, modWatch);
  const streamer = await h.panel("streamer", "obs");
  const mod = await h.panel("mod1", "ext");
  await h.until(() => streamer.$("#quickTo option[value='mod1']"), "the dock to list mod1");
  await h.until(() => mod.$(".panel.mod .modfeed"), "the side panel's Mod section");
  return { streamer, mod, streamerWatch, modWatch };
}

const noErrors = (...panels) => {
  const errors = panels.flatMap((p) => p.errors);
  if (errors.length) throw new Error(`page errors: ${errors.join("; ")}`);
};

// With the allow list on, as on the real relay: "tom" is the owner.
const withAllowList = (fn) => Object.assign(fn, { relaySettings: { OWNER_LOGIN: "tom" } });
async function makeInvite(p) {
  await p.ready;
  p.send({ t: "invite" });
  return (await p.next("invite")).code;
}

export const tests = {
  async "the streamer's chat dock shows this stream's numbers above chat: watching now big with the average beside it, and subs, bits and follows as they come in, with gifts and resubs on hover, and the list up top stars what is in the row, or hides it"(h) {
    const streamer = await h.panel("streamer", "obs");
    const tally = await h.until(() => streamer.$(".tally:not([hidden])"), "the numbers above chat");
    const sw = streamer.$(".tally-btn");
    sw.click(); // the list of every number: follows is only in there until it's starred
    const pick = (key) => streamer.$(`.picks:not([hidden]) [data-key="${key}"]`);
    const num = (key) => (streamer.$(`.tally__item--${key} .tally__num`) || pick(key).querySelector(".picks__num")).textContent;
    h.check(Number(num("avg")) > 0, "the average should be a number once the first check is in");
    h.check(Number(num("now")) > 0 && streamer.$(".tally__item").classList.contains("tally__item--now"), "watching now should come first");
    h.check(parseFloat(streamer.win.getComputedStyle(streamer.$(".tally__item--now .tally__num")).fontSize) > parseFloat(streamer.win.getComputedStyle(streamer.$(".tally__item--avg .tally__num")).fontSize), "watching now should be bigger than the average");
    h.check(num("subs") === "0" && num("bits") === "0" && num("follows") === "0", "a new stream starts from nothing");
    streamer.win.__streamStat("bits", 350);
    streamer.win.__streamStat("subs", 1);
    streamer.win.__streamStat("subs", 1, "resubs");
    streamer.win.__streamStat("subs", 3, "gifts");
    streamer.win.__streamStat("follows", 1);
    await h.until(() => num("bits") === "350" && num("subs") === "5" && num("follows") === "1", "bits, subs and a follow to be counted");
    h.check(streamer.$(".tally__item--subs").dataset.tip === "1 new · 1 resub · 3 gifts", "hovering Subs should say how many were new, resubs and gifts");
    h.check(tally.nextElementSibling?.id === "live", "the numbers should sit right above chat");
    // Every number is in the list; the row has the starred ones, in the list's order.
    const inRow = () => streamer.$$(".tally .tally__item").map((i) => i.className.match(/tally__item--(\w+)/)[1]).join();
    h.check(streamer.$$(".picks__row").map((x) => x.dataset.key).join() === "now,avg,peak,ad,adruns,up,chatters,subs,bits,pay,follows,raids", "every number in the list");
    h.check(inRow() === "now,avg,ad,subs,bits", `the row as it always was, until something's picked (got ${inRow()})`);
    h.check(pick("pay").textContent === "Earnings~$18", `5 subs at half of $5.99, and 350 bits (got ${pick("pay").textContent})`);
    pick("pay").focus();
    pick("pay").click();
    pick("follows").click();
    pick("avg").click();
    h.check(inRow() === "now,ad,subs,bits,pay,follows" && num("pay") === "~$18", `starred ones in, unstarred out (got ${inRow()})`);
    pick("peak").click();
    const word = (key) => streamer.$(`.tally__item--${key} .tally__label`).textContent;
    h.check(word("pay") === "Earnings" && word("peak") === "Peak", "short words in the row, for room");
    pick("peak").click();
    h.check(pick("pay").getAttribute("aria-pressed") === "true" && pick("avg").getAttribute("aria-pressed") === "false" && streamer.doc.activeElement === pick("pay"), "the stars say so, and keep the focus");
    h.check(JSON.parse(streamer.win.localStorage.getItem("tallyStars")).join() === "now,ad,subs,bits,pay,follows", "remembered on this computer");
    h.check(!/pay/i.test(JSON.stringify(streamer.win.__tallyShare())), "no money in what the mods get");
    const row = streamer.$(".tally").getBoundingClientRect();
    h.check(streamer.$$(".tally .tally__item").every((i) => i.getBoundingClientRect().right <= streamer.$(".tally__report").getBoundingClientRect().left && i.getBoundingClientRect().bottom <= row.bottom + 1), "they all fit, clear of the report button");
    // The row can still be hidden whole; it keeps counting meanwhile.
    streamer.$(".picks__hide").click();
    h.check(streamer.$(".tally").hidden && pick("bits"), "the row hidden, the list still there");
    streamer.win.__streamStat("bits", 50);
    streamer.$(".picks__hide").click();
    h.check(!streamer.$(".tally").hidden && num("bits") === "400", "the row back, still counted");
    streamer.$("#settingsBtn").click();
    const labels = await h.until(() => streamer.$$(".set__label").length && streamer.$$(".set__label").map((l) => l.textContent), "Settings");
    h.check(!labels.some((l) => /numbers above chat/i.test(l)), "no second switch for the row in Settings");
    const earn = [...streamer.$$(".set__row")].find((x) => /estimated earnings/.test(x.textContent));
    earn.click();
    h.check(earn.querySelector("input").disabled && earn.querySelector("input").checked && /still testing/.test(earn.nextElementSibling.textContent), "mods seeing the earnings: grayed out, on, and says why");
    streamer.$("#settingsBtn").click();
    streamer.$("#live").click();
    h.check(streamer.$(".picks").hidden && sw.getAttribute("aria-expanded") === "false", "a click outside closes the list");
    streamer.win.__streamStat("bits", -50 + 0); // (nothing: only positive amounts count)
    // The stream dropping and coming back (a new stream, to Twitch) carries the count on;
    // only one that starts two hours or more after the last was live starts from nothing.
    const now = Date.now(), before = { stream: "a", since: now - 3600000, lastLive: now - 10 * 60000, sum: 700, n: 10, peak: 80, now: 70, subs: 4, resubs: 1, gifts: 2, bits: 400, follows: 3 };
    const back = streamer.win.__tallyFor(before, "b", now);
    h.check(back.stream === "b" && back.subs === 4 && back.bits === 400 && back.sum === 700, "back ten minutes later, the count should carry on");
    const later = streamer.win.__tallyFor({ ...before, lastLive: now - 121 * 60000 }, "b", now);
    h.check(later.stream === "b" && later.subs === 0 && later.bits === 0 && later.n === 0, "two hours offline, the next stream should start from nothing");
    // Measured to when the new stream began, not when this dock first saw it.
    const iso = (ms) => new Date(ms).toISOString();
    h.check(streamer.win.__tallyFor({ ...before, lastLive: now - 150 * 60000 }, iso(now - 60 * 60000), now).subs === 4, "back 90 minutes after going offline (dock opened later): carried on");
    h.check(streamer.win.__tallyFor({ ...before, lastLive: now - 4 * 3600000 }, iso(now - 60 * 60000), now).subs === 0, "back three hours after going offline: from nothing");
    h.check(JSON.parse(streamer.win.localStorage.getItem("streamTally")).bits === 400, "the count should survive a reload (kept on this computer)");
    noErrors(streamer);
  },
  async "the streamer's send bar is folded away until a mod up top is tapped; it drops down set to them, and tapping again folds it; the sword does the same for every active mod"(h) {
    await h.friends(h.person("streamer"), h.person("mod1"));
    const streamer = await h.panel("streamer", "obs", "mods=mod1");
    const mod = await h.panel("mod1", "ext");
    await h.until(() => streamer.$("#quickTo option[value='mod1']"), "the dock to list mod1");
    const shown = (id) => streamer.$(`#${id}`).getBoundingClientRect().height > 0;
    if (shown("quickAsk") || shown("quick")) throw new Error("the send bar shows before any mod is tapped");
    const modDot = () => streamer.$$("#dots .dot").find((d) => d.title.startsWith("mod1"));
    (await h.until(modDot, "mod1 up top")).click();
    await h.until(() => shown("quickAsk") && streamer.$("#quickTo").value === "mod1", "the bar to drop down, set to mod1");
    await h.until(() => streamer.$("#dots .dot--picked"), "mod1 ringed as picked");
    modDot().click();
    await h.until(() => !shown("quickAsk"), "the bar to fold back up");
    await h.until(() => streamer.$("#quickTo option[value='~online-mods']"), "the streamer's mod list to load");
    streamer.$(".dots__label--sword").click();
    await h.until(() => shown("quickAsk") && streamer.$("#quickTo").value === "~online-mods", "the sword to drop the bar down, set to Online mods");
    h.check(streamer.$(".dots__label--sword").dataset.tip === "Message Active Mods", "the sword's tooltip should say Message Active Mods");
    streamer.$(".dots__label--sword").click();
    await h.until(() => !shown("quickAsk"), "the sword to fold the bar back up");
    noErrors(streamer, mod);
  },
  async "the streamer's OBS dock and a mod's side panel both load and sign in"(h) {
    const { streamer, mod } = await streamerAndMod(h);
    noErrors(streamer, mod);
  },

  async "a mod asks, the question shows on the streamer's dock, and their Yes goes back"(h) {
    const { streamer, mod, modWatch } = await streamerAndMod(h);
    modWatch.send({ t: "ask", to: "streamer", text: "Can I run the poll now?", options: ["t", "y", "n"] });
    await h.until(() => streamer.has("Can I run the poll now?"), "the question on the streamer's dock");
    const yes = await h.until(() => streamer.$(".pill--answer.answer--y"), "a Yes button on the dock");
    yes.click();
    await h.until(() => Object.values(modWatch.questions).some((q) => q.text === "Can I run the poll now?" && q.answer?.code === "y"), "the relay to have the answer");
    await h.until(() => mod.$$(".modfeed__item").some((x) => x.textContent.includes("Can I run the poll now?") && /Yes/.test(x.querySelector(".modfeed__answer")?.textContent || "")), "Yes under the question in the mod's This stream feed");
    await h.until(() => !streamer.hasOnTop("Can I run the poll now?"), "the question to leave the streamer's bar");
    // The group feed keeps the line, with the answer, for every mod to follow.
    await h.until(() => mod.$$(".sv__row--talked").some((x) => x.textContent.includes("Can I run the poll now?") && x.textContent.includes("answered: Yes")), "the answered question to stay in the mod's Group feed");
    h.check(mod.$(".sv__title")?.textContent === "Group feed", "the feed is called Group feed");
    noErrors(streamer, mod);
  },

  async "Mod: no ask box; this stream's comments under the streamer's feed, ones over 30 minutes folded away; then DMs"(h) {
    const { mod, modWatch } = await streamerAndMod(h);
    h.check(!mod.$(".panel.mod .send__bar"), "no ask box in the Mod section");
    h.check(!mod.$(".panel.mod .log__head"), "no History in the Mod section");
    h.check(mod.$(".panel.mod .sv") && mod.$(".panel.mod .sv").compareDocumentPosition(mod.$(".panel.mod .modfeed")) & Node.DOCUMENT_POSITION_FOLLOWING, "the comments under the streamer's feed");
    // A question to the streamer, a note on a chat line now, and one from 40 minutes ago.
    modWatch.send({ t: "ask", to: "streamer", text: "Timeout the spammer?", options: ["t", "y", "n"] });
    modWatch.send({ t: "note", channel: "streamer", chatter: "sunchaser", chatterName: "SunChaser", text: "o7 everyone", body: "Keep an eye on this one" });
    modWatch.send({ t: "note", channel: "streamer", chatter: "bigdog15", chatterName: "BigDog15", text: "first!", body: "An old note", at: Date.now() - 40 * 60 * 1000 });
    const item = (text) => mod.$$(".modfeed__list:not(.modfeed__list--earlier) .modfeed__item").find((x) => x.textContent.includes(text));
    await h.until(() => item("Timeout the spammer?") && /Waiting for/.test(item("Timeout the spammer?").textContent), "the question in the feed, waiting");
    await h.until(() => item("Keep an eye on this one") && /SunChaser/.test(item("Keep an eye on this one").textContent), "the note in the feed, with its chat line");
    const fold = await h.until(() => mod.$(".modfeed__fold"), "Earlier this stream, for the old note");
    h.check(/Earlier this stream · 1/.test(fold.textContent) && !item("An old note"), "the old note folded away");
    fold.click();
    await h.until(() => mod.$$(".modfeed__list--earlier .modfeed__item").some((x) => x.textContent.includes("An old note")), "the old note there to look back at");
    // DMs: the streamer, under the comments.
    const dm = await h.until(() => mod.$(".moddms .moddms__row--streamer"), "the streamer under Active mods");
    dm.click();
    await h.until(() => mod.$(".chat--dm"), "the DMs with the streamer");
    noErrors(mod);
  },

  async "Active mods: connected mods first, ringed by how long ago they chatted, the quiet ones grayed; mods in chat you aren't connected with underneath"(h) {
    const { mod, modWatch } = await streamerAndMod(h);
    const chatty = h.person("mod2");
    const quiet = h.person("mod3");
    await h.friends(modWatch, chatty);
    await h.friends(modWatch, quiet);
    chatty.send({ t: "modfor", list: ["streamer"] });
    quiet.send({ t: "modfor", list: ["streamer"] });
    // What the extension's chatmods.js says: mod2 chatted 2 minutes ago, a stranger 15.
    const now = Date.now();
    mod.win.postMessage({ t: "ext-chatmods", channel: "streamer", mods: { mod2: now - 2 * 60000, stranger9: now - 15 * 60000 } }, location.origin);
    await h.until(() => mod.$(".moddms .moddms__row--stranger"), "the stranger under Active mods");
    const label = mod.$(".moddms > .mod__label")?.textContent;
    h.check(/Active mods/i.test(label), `the heading says Active mods (it says ${label})`);
    const rows = () => mod.$$(".moddms__row").map((r) => r.querySelector(".moddms__name").textContent);
    await h.until(() => rows().includes("mod3"), "mod3 listed even though they haven't chatted");
    h.check(JSON.stringify(rows()) === JSON.stringify(["streamer", "mod2", "mod3", "stranger9"]), `streamer, then connected mods (in chat first), then the stranger: ${rows()}`);
    const row = (n) => mod.$$(".moddms__row").find((r) => r.querySelector(".moddms__name").textContent === n);
    h.check(row("mod2").querySelector(".moddms__face--5") && !row("mod2").classList.contains("moddms__row--away"), "mod2 has a green ring");
    h.check(row("mod3").classList.contains("moddms__row--away") && !row("mod3").querySelector(".moddms__face--ring"), "mod3 grayed, no ring");
    h.check(row("stranger9").querySelector(".moddms__face--20"), "the stranger has a yellow ring");
    // The same people as pictures under the streamer's numbers: ringed the same, mod3 (online,
    // not chatting) grayed, and a click opens what their row below opens.
    const faces = () => mod.$$(".modsrow__mod");
    h.check(faces().length === 3 && faces().every((f) => !/streamer/.test(f.title.split(" ")[0])), `mod2, mod3 and the stranger, not the streamer: ${faces().map((f) => f.title)}`);
    h.check(faces()[0].querySelector(".moddms__face--5") && faces()[1].classList.contains("moddms__row--away") && faces()[2].querySelector(".moddms__face--20"), "the same rings as below");
    h.check(mod.$(".modsrow").offsetHeight <= 20 && new Set(faces().map((f) => f.offsetTop)).size === 1 && faces()[0].getBoundingClientRect().left + 18 > faces()[1].getBoundingClientRect().left, "one slim line, the pictures overlapping");
    // The bar: the StreamSpace mark on Mod, the plain sword on Mod tools, both white on green,
    // and solid, so nothing moving behind it can make it blink.
    const css = (q) => mod.win.getComputedStyle(mod.$(q));
    h.check(mod.$("#modBtn .mark-ico") && css("#modBtn").color === "rgb(238, 246, 255)", "the StreamSpace mark in white");
    h.check(css(".bar").backdropFilter === "none" && /linear-gradient/.test(css(".bar").backgroundImage) && !/rgba/.test(css(".bar").backgroundImage), "the bar should be solid");
    h.check(mod.$("#toolsBtn .sword-ico") && !mod.$("#toolsBtn .tools-ico"), "the plain sword on Mod tools, no gear");
    h.check(!/find ?my ?friends/i.test(mod.$(".moddms").innerText + mod.$$(".moddms__row").map((r) => r.title).join(" ")), "nothing mentions FindMyFriends");
    faces()[0].click();
    await h.until(() => !mod.$(".panel.mod"), "a mod's picture opening their chat or page");
    noErrors(mod);
  },

  async "the streamer asks from the bar and the mod's OK goes back"(h) {
    const { streamer, mod, streamerWatch } = await streamerAndMod(h);
    h.typeAndSend(streamer.$("#quickText"), "Can you post the Discord link?");
    await h.until(() => mod.has("Can you post the Discord link?"), "the question in the mod's panel");
    (await h.until(() => mod.$(".answer--o"), "an OK button in the mod's panel")).click();
    await h.until(() => Object.values(streamerWatch.questions).some((q) => q.text === "Can you post the Discord link?" && q.answer?.code === "o"), "the streamer to get OK");
    noErrors(streamer, mod);
  },

  async "the streamer's dock shows what's come in one big card at a time, with arrows to step through"(h) {
    const { streamer, mod, modWatch } = await streamerAndMod(h);
    modWatch.send({ t: "ask", to: "streamer", text: "First question?", options: ["t", "y", "n"] });
    await h.until(() => streamer.has("First question?"), "the first question on the dock");
    modWatch.send({ t: "ask", to: "streamer", text: "Second question?", options: ["t", "y", "n"] });
    await h.until(() => streamer.$(".slot__count")?.textContent.endsWith("/2"), "two cards in the slot");
    h.check(streamer.$$(".slot .peek--on").length === 2, "each question should be its own card");
    h.check(streamer.$(".slotwrap--many .slot__arrow--next"), "arrows should show with more than one");
    const before = streamer.$(".slot__count").textContent;
    streamer.$(".slot__arrow--next").click();
    await h.until(() => streamer.$(".slot__count").textContent !== before, "the arrow to step to the other card");
    noErrors(streamer, mod);
  },

  async "a typed reply reaches the person who asked"(h) {
    const a = h.person("streamer");
    const b = h.person("mod1");
    await h.friends(a, b);
    a.send({ t: "ask", to: "mod1", text: "Who just raided?", options: ["y", "n"] });
    const { q } = await b.next("q", (m) => m.q.text === "Who just raided?");
    b.send({ t: "answer", id: q.id, code: "c", text: "It was Lump" });
    await a.next("q", (m) => m.q.id === q.id && m.q.answer?.text === "It was Lump");
  },

  async "dismissing a question tells the asker and clears it from the dock"(h) {
    const { streamer, modWatch } = await streamerAndMod(h);
    modWatch.send({ t: "ask", to: "streamer", text: "Timeout the spammer?", options: ["y", "n"] });
    await h.until(() => streamer.has("Timeout the spammer?"), "the question on the dock");
    (await h.until(() => streamer.$(".peek__dismiss, .qcard__dismiss"), "a dismiss button")).click();
    await h.until(() => Object.values(modWatch.questions).some((q) => q.text === "Timeout the spammer?" && q.dismissed), "the asker to hear it was dismissed");
    await h.until(() => !streamer.hasOnTop("Timeout the spammer?"), "the dock to clear it");
  },

  async "a plain message has no answer buttons and can be marked seen"(h) {
    const a = h.person("mod1");
    const b = h.person("streamer");
    await h.friends(a, b);
    a.send({ t: "ask", to: "streamer", text: "Mic is a little quiet", note: true });
    const { q } = await b.next("q", (m) => m.q.text === "Mic is a little quiet");
    h.check(q.note, "it should arrive as a message, not a question");
    b.send({ t: "seen", id: q.id });
    await a.next("q", (m) => m.q.id === q.id && m.q.seenAt);
  },

  async "co-stream: the message box asks who it's for with pictures, and each of the two gets only what's theirs"(h) {
    const s = h.person("streamer"), m2 = h.person("mak"), mod = h.person("mod1");
    await h.friends(s, mod);
    await h.friends(m2, mod);
    mod.send({ t: "modfor", list: ["streamer", "mak"] });
    const p = await h.panel("mod1", "ext", "&modfor=streamer,mak&view=quick&part=messenger");
    const tell = (on, people) => p.win.postMessage({ t: "ext-costream", on, people }, location.origin);
    await h.until(() => p.$('[data-key="qk"]'), "the message box");
    h.check(!p.$(".co"), "no pictures while co-stream is off");
    tell(true, ["streamer", "mak"]);
    const faces = await h.until(() => p.$$(".co__face").length === 3 && p.$$(".co__face"), "the three choices");
    h.check(faces[2].querySelectorAll(".co__pic").length === 2, "both is the two pictures");
    h.check(!p.$(".co__face--on"), "nobody picked to begin with");
    const send = async (text) => {
      h.typeAndSend(p.$('[data-key="qk"]'), text);
      await h.wait(400);
    };
    const got = (who, text) => Object.values(who.questions).filter((q) => q.text === text).length + who.got.filter((x) => x.t === "flash" && x.f.text === text).length;
    await send("for nobody?");
    h.check(!got(s, "for nobody?") && !got(m2, "for nobody?"), "nothing goes until someone is picked");
    h.check(p.$('[data-key="qk"]').value === "for nobody?", "and the words stay");
    p.$$(".co__face")[1].click();
    await send("just mak?");
    h.check(got(m2, "just mak?") === 1 && !got(s, "just mak?"), "one of them only");
    p.$$(".co__face")[0].click();
    await send("just streamer?");
    h.check(got(s, "just streamer?") === 1 && !got(m2, "just streamer?"), "the other only");
    p.$$(".co__face")[2].click();
    await send("both of you?");
    h.check(got(s, "both of you?") === 1 && got(m2, "both of you?") === 1, "both, one copy each");
    p.$(".qk__kind--info").click();
    await send("raid coming");
    h.check(got(s, "raid coming") === 1 && got(m2, "raid coming") === 1, "a Mod message to both too");
    // The switch in the dashboard's bottom bar moves the pictures too.
    p.win.postMessage({ t: "ext-costream", on: true, people: ["streamer", "mak"], pick: "mak" }, location.origin);
    await h.until(() => p.$$(".co__face")[1].classList.contains("co__face--on"), "the pictures following the switch");
    await send("by the switch");
    h.check(got(m2, "by the switch") === 1 && !got(s, "by the switch"), "and that's who it goes to");
    tell(true, ["streamer", "stranger"]);
    await h.until(() => !p.$(".co"), "no pictures when one of them isn't a connection");
    tell(false, ["streamer", "mak"]);
    await h.wait(100);
    h.check(!p.$(".co") && p.$('[data-key="qk"]'), "off: the box as it was");
  },

  async "on Twitch's plain chat, the streamer's dock shows what comes in as cards over the chat; on custom chat it doesn't"(h) {
    const s = h.person("streamer2"), mod = h.person("mod1");
    await h.friends(s, mod);
    const d = await h.panel("streamer2", "obs"); // (only the pretend "streamer" has custom chat's sign-in)
    const seen = (text) => [...d.doc.querySelectorAll(".slotwrap .peek, .slotwrap .qflash")].some((e) => e.textContent.includes(text) && e.getBoundingClientRect().height > 20 && d.win.getComputedStyle(e).visibility !== "hidden");
    await h.until(() => d.doc.body.classList.contains("plain-chat"), "Twitch's plain chat");
    h.check(d.$(".slotwrap").getBoundingClientRect().height === 0, "no strip while nothing's there");
    mod.send({ t: "ask", id: "plainq", to: "streamer2", text: "Can I run the poll?", options: [{ code: "yes", label: "Yes" }] });
    await h.until(() => seen("Can I run the poll?"), "the question to show");
    mod.send({ t: "flash", kind: "info", to: "streamer2", text: "Raid coming in about five minutes, get the overlay ready and switch to the starting scene, then say hi to everyone" });
    await h.until(() => seen("say hi to everyone"), "the Mod message to show");
    const body = d.$(".slotwrap .qflash__body");
    h.check(body.scrollHeight <= body.clientHeight + 2, "all of its words are readable");
    mod.send({ t: "flash", kind: "love", to: "streamer2", text: "psst" });
    await h.until(() => seen("psst"), "the !vanish note to show");
    // Answered from its card, it goes, and the mod has the answer.
    d.$(".slotwrap .peek .pill--answer").click();
    await h.until(() => Object.values(mod.questions).some((q) => q.text === "Can I run the poll?" && q.answer), "the answer to reach the mod");
    await h.until(() => !seen("Can I run the poll?"), "the answered question to go");
    // Custom chat: in chat, as ever, with no strip.
    const own = h.person("streamer");
    await h.friends(own, mod);
    const o = await h.panel("streamer", "obs");
    mod.send({ t: "flash", kind: "info", to: "streamer", text: "In chat" });
    await h.until(() => o.$(".oc-mod") && o.has("In chat"), "the line in custom chat");
    h.check(!o.doc.body.classList.contains("plain-chat") && o.$(".slotwrap").getBoundingClientRect().height === 0, "no strip on custom chat");
  },

  async "a secret chat note reaches the writer's network and the channel's mods, never the streamer"(h) {
    const mod = h.person("mod1");
    const other = h.person("mod2");
    const streamer = h.person("streamer");
    await h.friends(mod, streamer);
    await h.friends(other, streamer);
    await h.mods(streamer, mod, other);
    h.check((mod.state.features || []).includes("secretNotes"), "the relay should say it can do secret notes");
    mod.send({ t: "note", channel: "streamer", chatter: "viewer1", chatterName: "Viewer1", text: "hello chat", body: "Watch this one, they were banned last week", secret: true });
    const { n } = await other.next("note", (m) => m.n.body.startsWith("Watch this one"));
    h.check(n.secret, "it should arrive marked secret");
    await h.until(() => mod.seen("note", (m) => m.n.id === n.id), "the writer to get it back too");
    mod.send({ t: "note", channel: "streamer", chatter: "viewer1", chatterName: "Viewer1", text: "hello chat", body: "A normal note" });
    await streamer.next("note", (m) => m.n.body === "A normal note");
    h.check(!streamer.seen("note", (m) => m.n.id === n.id), "the streamer should never get the secret note");
    streamer.send({ t: "notes", channel: "streamer", from: Date.now() - 60000, to: Date.now() + 5000 });
    const { list } = await streamer.next("notes");
    h.check(list.length === 1 && list[0].body === "A normal note", `the streamer's catch-up should leave the secret note out, got: ${list.map((x) => x.body)}`);
  },

  async "a Secret Chat reply reaches everyone who got the first message, and nobody else"(h) {
    const [alex, cat, mak, pal, streamer] = ["alex", "cat", "mak", "catspal", "streamer"].map((l) => h.person(l));
    await h.friends(alex, cat);
    await h.friends(alex, mak);
    await h.friends(alex, streamer);
    await h.friends(cat, pal); // mak and cat aren't connected; catspal only knows cat
    await h.friends(cat, streamer);
    // (Several people get the same thing at the same moment, so look at all they've had.)
    const gets = (p, t, match) => h.until(() => p.seen(t, match), `${p.login} to get that ${t}`);
    const say = (p, body, more) => p.send({ t: "note", secret: true, channel: "streamer", chatter: "viewer1", chatterName: "Viewer1", text: "hello chat", body, ...more });
    say(alex, "Hey Cat. Hey Mak.");
    const { n: first } = await gets(cat, "note", (m) => m.n.body === "Hey Cat. Hey Mak.");
    await gets(mak, "note", (m) => m.n.id === first.id);
    // As the extensions out there send it: the id, and their own idea of the quote.
    say(cat, "sah dudes", { re: first.id, reFrom: "alex", reBody: "made up" });
    const { n: second } = await gets(mak, "note", (m) => m.n.body === "sah dudes");
    h.check(second.secret && second.reFrom === "alex" && second.reBody === "Hey Cat. Hey Mak.", "it quotes what was really said");
    await gets(alex, "note", (m) => m.n.id === second.id);
    // A reply to the reply stays with the same people; so does a reaction. Even unmarked, it's secret.
    say(mak, "hi Cat", { re: second.id, reFrom: "cat", reBody: "", secret: false });
    const { n: third } = await gets(cat, "note", (m) => m.n.body === "hi Cat");
    h.check(third.secret, "a reply to a Secret Chat line is always secret");
    await gets(alex, "note", (m) => m.n.id === third.id);
    mak.send({ t: "react", channel: "streamer", at: second.at, id: second.id, code: "t" });
    await gets(cat, "note", (m) => m.n.id === second.id && m.n.reacts?.mak === "t");
    // Someone who never got it can't answer it, nor can the streamer.
    say(pal, "let me in", { re: first.id });
    await pal.next("error");
    say(streamer, "what's this", { re: first.id });
    await streamer.next("error");
    // A new message of Cat's still goes by Cat's own connections.
    say(cat, "just my own");
    await gets(pal, "note", (m) => m.n.body === "just my own");
    await gets(alex, "note", (m) => m.n.body === "just my own");
    h.check(!mak.seen("note", (m) => m.n.body === "just my own"), "a new message doesn't reach someone the writer isn't connected with");
    // Coming back later gives each the same.
    const back = async (p) => {
      p.send({ t: "notes", channel: "streamer", from: Date.now() - 60000, to: Date.now() + 5000 });
      return (await p.next("notes")).list.map((x) => x.body).sort().join("|");
    };
    h.check((await back(mak)) === "Hey Cat. Hey Mak.|hi Cat|sah dudes", "Mak's catch-up has the whole conversation");
    h.check((await back(pal)) === "just my own", "Cat's other connection gets none of it");
    h.check((await back(streamer)) === "", "the streamer gets nothing");
    h.check(!pal.seen("note", (m) => m.n.body !== "just my own") && !streamer.seen("note", () => true), "nothing went to them live either");
    // The first message taken back: no more replies to it.
    alex.send({ t: "unnote", channel: "streamer", at: first.at, id: first.id });
    await gets(cat, "unnote", (m) => m.id === first.id);
    say(cat, "too late", { re: first.id });
    await cat.next("error");
    h.check(!pal.seen("note", (m) => m.n.body === "too late"), "a late reply doesn't spill to the replier's connections");
  },

  async "a Secret Chat line can be reacted to by anyone who sees it, never by the streamer"(h) {
    const mod = h.person("mod1");
    const other = h.person("mod2");
    const streamer = h.person("streamer");
    await h.friends(mod, streamer);
    await h.friends(other, streamer);
    await h.mods(streamer, mod, other);
    h.check((mod.state.features || []).includes("secretReacts"), "the relay should say it keeps reactions on Secret Chat");
    mod.send({ t: "note", channel: "streamer", chatter: "mod1", chatterName: "mod1", text: "brb five", body: "brb five", secret: true });
    const { n } = await other.next("note", (m) => m.n.body === "brb five");
    other.send({ t: "react", channel: "streamer", at: n.at, id: n.id, code: "t" });
    const got = await mod.next("note", (m) => m.n.id === n.id && m.n.reacts?.mod2 === "t");
    h.check(got.n.secret && got.n.body === "brb five", "the writer sees the reaction on the same line");
    await h.until(() => other.seen("note", (m) => m.n.id === n.id && m.n.reacts?.mod2 === "t"), "whoever reacted to get it back too");
    streamer.send({ t: "react", channel: "streamer", at: n.at, id: n.id, code: "y" });
    await streamer.next("error");
    other.send({ t: "react", channel: "streamer", at: n.at, id: n.id, code: "" });
    const back = await mod.next("note", (m) => m.n.id === n.id && !m.n.reacts?.mod2);
    h.check(!back.n.reacts?.streamer, "the streamer's try left nothing on it");
    h.check(!streamer.seen("note", (m) => m.n.id === n.id), "the streamer never gets the line, reacted to or not");
    mod.send({ t: "notes", channel: "streamer", from: Date.now() - 60000, to: Date.now() + 5000 });
    other.send({ t: "react", channel: "streamer", at: n.at, id: n.id, code: "m" });
    await mod.next("note", (m) => m.n.id === n.id && m.n.reacts?.mod2 === "m");
  },

  async "a mod can nudge a waiting question, and it climbs a level"(h) {
    const mod = h.person("mod1");
    const streamer = h.person("streamer");
    await h.friends(mod, streamer);
    mod.send({ t: "ask", to: "streamer", text: "Raid them after this game?", options: ["y", "n"] });
    const { q } = await streamer.next("q", (m) => m.q.text === "Raid them after this game?");
    mod.send({ t: "nudge", id: q.id });
    await streamer.next("q", (m) => m.q.id === q.id && m.q.nudges === 1);
  },

  async "the panic protocol rings, flashes and shows its card through Do Not Disturb; a question and a nudge still wait quietly"(h) {
    const { streamer, streamerWatch, modWatch } = await streamerAndMod(h);
    let notes = 0;
    const proto = streamer.win.AudioContext.prototype, real = proto.createOscillator;
    proto.createOscillator = function () {
      notes++;
      return real.call(this);
    };
    const glow = () => streamer.$(".glow")?.className || "";
    const seen = (sel) => [...streamer.$$(sel)].some((e) => e.getClientRects().length);
    streamer.$("#dndBtn").click();
    streamer.$$(".dnd-menu__item")[1].click();
    await h.until(() => streamer.doc.body.classList.contains("dnd"), "Do Not Disturb on");
    modWatch.send({ t: "ask", to: "streamer", text: "Song name?", options: ["y", "n"] });
    const { q } = await streamerWatch.next("q", (m) => m.q.text === "Song name?");
    modWatch.send({ t: "nudge", id: q.id });
    await streamerWatch.next("q", (m) => m.q.id === q.id && m.q.nudges === 1);
    await h.wait(1300);
    h.check(notes === 0 && glow() === "glow", `a question and a nudge wait quietly, got ${notes} notes, "${glow()}"`);
    modWatch.send({ t: "ask", to: "streamer", text: "Your address is on screen", options: ["y", "n"] });
    const { q: p } = await streamerWatch.next("q", (m) => m.q.text === "Your address is on screen");
    modWatch.send({ t: "nudge", id: p.id, warn: true });
    await h.until(() => notes >= 12 && /glow--5/.test(glow()), "the panic's bells and the red flash");
    // (The chat dock keeps the cards hidden: there the question is a line in the chat.)
    await h.until(() => streamer.$(".peek")?.textContent.includes("Your address is on screen"), "its card");
    await h.until(() => [...streamer.$$(".oc-line")].some((l) => l.textContent.includes("Your address is on screen") && l.getClientRects().length), "its line in chat");
    h.check(![...streamer.$$(".peek")].some((c) => c.textContent.includes("Song name?")), "the other question keeps waiting");
    h.check(streamer.doc.body.classList.contains("dnd"), "Do Not Disturb stays on");
    h.check(seen(".stopalert"), "Stop is there");
    streamer.$(".stopalert").click();
    h.check(glow() === "glow" && !seen(".stopalert"), "Stop ends the flashing");
    const before = notes;
    await h.wait(1300);
    h.check(notes === before && glow() === "glow", "and it stays stopped");
    proto.createOscillator = real;
    noErrors(streamer);
  },

  async "quick info from a mod shows on the streamer's bar"(h) {
    const { streamer, modWatch } = await streamerAndMod(h);
    modWatch.send({ t: "flash", kind: "info", to: "streamer", text: "Ad break in 2 min" });
    await h.until(() => streamer.has("Ad break in 2 min"), "the quick info on the bar");
    noErrors(streamer);
  },

  async "info has the question's four reactions (the heart says Loved), doesn't have to be answered, never times out on the streamer's panel, and stays in the VOD"(h) {
    const { streamer, streamerWatch, modWatch } = await streamerAndMod(h);
    await h.until(() => streamer.$(".oc-line"), "custom chat to start");
    modWatch.send({ t: "ask", to: "streamer", text: "Raid after?", options: ["t", "y", "n", "m"] });
    const side = await h.panel("streamer", "ext");
    await h.wait(300);
    modWatch.send({ t: "flash", kind: "info", to: "streamer", text: "Ads in two" });
    const line = (k) => streamer.$(`.oc-mod--${k}:not(.oc-mod--stuck)`);
    const labels = (k) => [...line(k).querySelectorAll(".oc-mod__act")].map((b) => b.getAttribute("aria-label")).filter((l) => l !== "Dismiss").join();
    await h.until(() => line("info")?.querySelector(".oc-mod__act") && line("ask")?.querySelector(".oc-mod__act"), "buttons on both");
    h.check(labels("info") === "Loved,Yes,No,Maybe" && labels("ask") === labels("info"), `the same four on both, got ${labels("info")} and ${labels("ask")}`);
    h.check(/\binfo\b/i.test(line("info").querySelector(".oc-mod__tag").textContent) && !/quick/i.test(line("info").textContent), "it's called info");
    // The streamer's other panel: the pop-up has them too, and no clock takes it away.
    const chip = await h.until(() => side.$(".qflash--info"), "the pop-up on the streamer's side panel");
    h.check(chip.querySelectorAll(".qflash__rx button").length === 4, "the four reactions on the pop-up");
    chip.querySelector(".qflash__rx .answer--t").click();
    await modWatch.next("feed", (m) => m.n.body === "Ads in two" && m.n.reacts?.streamer === "t");
    await h.until(() => !line("info").querySelector(".oc-mod__acts--rx") && line("info").querySelector(".oc-mod__rxb--mine")?.title.startsWith("Loved"), "Loved on the line in chat");
    streamerWatch.send({ t: "notes", channel: "streamer", from: Date.now() - 60000, to: Date.now() + 1000, log: true });
    const { list } = await streamerWatch.next("notes");
    h.check(list.some((n) => n.kind === "info" && n.body === "Ads in two" && n.reacts?.streamer === "t") && list.some((n) => n.kind === "ask"), "both in the VOD, with the reaction");
    noErrors(streamer, side);
  },

  async "a question, message or quick info can be replied to by the streamer (in OBS chat) and by any mod (in the group feed), and the streamer and every mod see the replies"(h) {
    const { streamer, mod, streamerWatch, modWatch } = await streamerAndMod(h);
    const cat = h.person("mod2");
    await h.friends(streamerWatch, cat);
    await h.mods(streamerWatch, cat);
    await h.until(() => streamer.$(".oc-line"), "custom chat to start");
    modWatch.send({ t: "flash", kind: "info", to: "streamer", text: "Ads in two" });
    const info = await h.until(() => streamer.$(".oc-mod--info:not(.oc-mod--stuck)"), "the info line in the streamer's chat");
    // The streamer replies from their chat.
    (await h.until(() => info.querySelector(".oc-mod__replybtn"), "a Reply button on it")).click();
    const box = await h.until(() => streamer.$(".oc-modreply"), "the reply box under it");
    h.check(box.previousElementSibling === info, "the box is right under the line");
    box.querySelector("textarea").value = "thanks, running them now";
    box.querySelector("button").click();
    const { n } = await cat.next("note", (m) => m.n.body === "thanks, running them now");
    h.check(n.feedRe && n.reFrom === "mod1" && n.reBody === "Ads in two", "another mod gets the streamer's reply, saying what it answers");
    const theirs = await h.until(() => streamer.$$(".oc-mod--reply").find((l) => l.textContent.includes("thanks, running them now")), "the reply under the line in the streamer's chat");
    h.check(theirs.dataset.replyTo && info.nextElementSibling === theirs, "the reply sits right under the info line");
    const row = await h.until(() => mod.$$(".sv__row").find((r) => r.querySelector(".sv__text")?.textContent === "Ads in two"), "the info in mod1's group feed");
    await h.until(() => row.nextElementSibling?.classList.contains("sv__reply") && row.nextElementSibling.textContent.includes("thanks, running them now"), "the streamer's reply under it in the group feed");
    // A mod replies from the group feed.
    row.querySelector(".sv__replybtn").click();
    const fbox = await h.until(() => mod.$(".sv__replybox"), "the reply box in the feed");
    fbox.querySelector("textarea").value = "nice";
    fbox.querySelector("button").click();
    await cat.next("note", (m) => m.n.body === "nice" && m.n.feedRe && m.n.from === "mod1");
    await h.until(() => streamer.$$(".oc-mod--reply").some((l) => l.textContent.includes("nice")), "mod1's reply in the streamer's chat");
    h.check(!streamer.$$(".oc-notebub").length, "replies aren't drawn as notes on some chat line");
    // Someone who isn't one of the streamer's people never gets one.
    const other = h.person("stranger");
    await other.ready;
    h.check(!other.got.some((m) => m.t === "note"), "a stranger must not get the replies");
    noErrors(streamer, mod);
  },

  async "relay: a reply to something that's then taken back stays, without the words it quoted"(h) {
    const s = h.person("streamer"), m = h.person("mod1"), c = h.person("mod2");
    await h.friends(s, m);
    await h.friends(s, c);
    await h.mods(s, m, c);
    s.send({ t: "roles", streamer: true, mod: false });
    await h.until(() => s.state?.roles?.streamer, "the streamer's role");
    m.send({ t: "flash", kind: "info", to: "streamer", text: "secret plan words" });
    const { n } = await c.next("feed", (x) => x.n.body === "secret plan words");
    c.send({ t: "note", channel: "streamer", re: n.id, reAt: n.at, body: "good idea" });
    const r = await s.next("note", (x) => x.n.body === "good idea");
    h.check(r.n.feedRe && r.n.reBody === "secret plan words" && !r.n.text.includes("secret plan"), "quoted once, and not copied anywhere else");
    m.send({ t: "unnote", channel: "streamer", id: n.id, at: n.at });
    await s.next("unfeed", (x) => x.id === n.id);
    await h.wait(200);
    s.send({ t: "notes", channel: "streamer", from: Date.now() - 60000, to: Date.now() });
    const { list } = await s.next("notes", (x) => x.channel === "streamer");
    h.check(list.some((x) => x.body === "good idea"), "the reply is still there");
    h.check(!JSON.stringify(list).includes("secret plan"), "the taken-back words are nowhere in it");
  },

  async "only a question hangs at the top of chat, for 13 seconds; info and a !vanish note are gone from the top after a second and a half"(h) {
    const { streamer, modWatch } = await streamerAndMod(h);
    await h.until(() => streamer.$(".oc-line"), "custom chat to start");
    modWatch.send({ t: "ask", to: "streamer", text: "Raid after?", options: ["t", "y", "n", "m"] });
    modWatch.send({ t: "flash", kind: "info", to: "streamer", text: "Ad in 2" });
    modWatch.send({ t: "flash", kind: "love", to: "streamer", text: "You're doing great" });
    const line = (k) => streamer.$(`.oc-mod--${k}:not(.oc-mod--stuck)`);
    await h.until(() => line("ask") && line("love") && line("info"), "all three lines in chat");
    // A question mark for the question and just the bolt for info, no words beside them.
    const worded = (k) => getComputedStyle(line(k).querySelector(".oc-mod__tag")).position !== "absolute";
    h.check(line("ask").querySelector(".oc-mod__kind svg") && !worded("ask"), "the question wears a question mark, not the word");
    h.check(line("info").querySelector(".oc-mod__kind svg") && !worded("info"), "info wears just its bolt, not the word");
    await h.wait(400);
    for (let i = 0; i < 60; i++) h.pretendTwitch.say(`chatter${i % 5}`, `filler line ${i} to push things up`);
    const stuck = (k) => streamer.$(`.oc-stuck .oc-mod--${k}`);
    await h.until(() => stuck("ask"), "the question at the top once scrolled up");
    const at = Date.now();
    await h.wait(2500);
    h.check(!stuck("info") && !stuck("love"), "info and the !vanish note should be off the top after a second and a half");
    h.check(stuck("ask"), "the question should still be at the top");
    h.check(line("info") && line("love"), "their lines should still be in chat");
    await h.wait(Math.max(0, at + 10000 - Date.now()));
    h.check(stuck("ask"), "the question should still be at the top 10 seconds in");
    await h.wait(Math.max(0, at + 14500 - Date.now()));
    h.check(!stuck("ask"), "the question should be off the top after 13 seconds");
    h.check(line("ask")?.querySelector(".oc-mod__act"), "and still in chat with its answer buttons");
    noErrors(streamer);
  },

  async "questions and quick info sent in a channel's chat come back in its VOD for the streamer and every mod, even ones x'd off a screen, and so do !vanish notes"(h) {
    const s = h.person("streamer");
    const m = h.person("mod1");
    const cat = h.person("mod2");
    await h.friends(s, m);
    await h.friends(s, cat);
    await h.mods(s, m, cat);
    const t0 = Date.now() - 1000;
    const where = { channel: "streamer", anchor: { chatter: "viewer1", chatterName: "Viewer1", text: "gg that was close" } };
    m.send({ t: "ask", to: "streamer", text: "Raid after this?", options: ["t", "y", "n", "m"], ...where });
    const { q: q1 } = await s.next("q", (x) => x.q.text === "Raid after this?");
    m.send({ t: "ask", to: "streamer", text: "Drop this one?", options: ["t", "y", "n", "m"], ...where });
    const { q: q2 } = await s.next("q", (x) => x.q.text === "Drop this one?");
    m.send({ t: "flash", kind: "info", to: "streamer", text: "Ad in 2", ...where });
    await s.next("flash", (x) => x.f.text === "Ad in 2");
    m.send({ t: "flash", kind: "love", to: "streamer", text: "ur great", ...where });
    await s.next("flash", (x) => x.f.text === "ur great");
    s.send({ t: "answer", id: q1.id, code: "y" });
    await m.next("q", (x) => x.q.id === q1.id && x.q.answer);
    s.send({ t: "dismiss", id: q2.id });
    await m.next("q", (x) => x.q.id === q2.id && x.q.dismissed);
    const log = async (p, asks = true) => {
      p.send({ t: "notes", channel: "streamer", from: t0, to: Date.now() + 1000, ...(asks ? { log: true } : {}) });
      return (await p.next("notes")).list;
    };
    const list = await log(s);
    h.check(list.map((n) => n.body).sort().join() === "Ad in 2,Drop this one?,Raid after this?,ur great", `the VOD should have both questions, the info and the !vanish note, got: ${list.map((n) => n.body).join(", ")}`);
    const raid = list.find((n) => n.body === "Raid after this?");
    h.check(raid.kind === "ask" && raid.answers?.streamer?.code === "y" && raid.chatter === "viewer1" && raid.text === "gg that was close", "the question keeps its answer and its moment in chat");
    h.check((await log(m)).length === 4 && (await log(cat)).length === 4, "the mod who sent them and every other mod see them too");
    h.check((await log(s, false)).length === 0, "a page that doesn't ask for the log (an older one) gets none of it");
    s.send({ t: "unlog", id: list.find((n) => n.kind === "info").fid });
    await h.wait(200);
    h.check((await log(m)).some((n) => n.kind === "info"), "the streamer's X on an info message leaves it in the VOD");
    m.send({ t: "unflash", id: list.find((n) => n.kind === "info").fid });
    await h.wait(200);
    h.check(!(await log(s)).some((n) => n.kind === "info"), "its sender taking it back takes it out of the VOD");
    const van = list.find((n) => n.kind === "love");
    h.check(van.chatter === "viewer1" && van.text === "gg that was close", "the !vanish note is on its own moment in chat");
    m.send({ t: "unnote", id: van.id, channel: "streamer", at: van.at });
    await h.wait(200);
    h.check(!(await log(s)).some((n) => n.kind === "love"), "its sender can take the !vanish note out of the VOD too");
  },

  async "the group feed is near the top of Mod, and has everything every mod says to the streamer, marked Question or Mod message, with the streamer's OBS closed, and no limit on questions"(h) {
    const s = h.person("streamer"), alex = h.person("mod1"), cat = h.person("mod2");
    await h.friends(s, alex);
    await h.friends(s, cat);
    s.send({ t: "roles", streamer: true, mod: false });
    const panel = await h.panel("mod1", "ext");
    await h.until(() => panel.$(".panel.mod .sv__title"), "the group feed");
    const order = [...panel.$(".panel.mod").children].slice(0, 4).map((n) => n.classList[0]);
    h.check(order.join() === "mod__head,tally,modsrow,mod__talk", `the streamer's name, their numbers, the other mods, then the feed (got ${order})`);
    h.check(panel.$(".mod__talk").firstElementChild.classList.contains("sv"), "the feed is first in its small box");
    // Cat's and Alex's aren't connected with each other: they still see all of it.
    for (let i = 1; i <= 14; i++) cat.send({ t: "ask", to: "streamer", text: `Cat question ${i}`, options: ["t", "y", "n", "m"] });
    cat.send({ t: "flash", kind: "info", to: "streamer", text: "Cat says ads in 2" });
    cat.send({ t: "flash", kind: "love", to: "streamer", text: "Cat says hi" });
    const row = (text) => panel.$$(".sv__row").find((r) => r.querySelector(".sv__text")?.textContent === text);
    await h.until(() => row("Cat question 1") && row("Cat question 14") && row("Cat says ads in 2") && row("Cat says hi"), "all of Cat's in Alex's feed");
    h.check(row("Cat question 14").querySelector(".sv__kind").textContent === "Question" && row("Cat question 14").querySelector(".sv__who").textContent === "mod2", "a question says so, and who asked");
    h.check(row("Cat says ads in 2").querySelector(".sv__kind").textContent === "Mod message", "a Mod message says so");
    h.check(!cat.got.some((m) => m.t === "error"), "no limit on questions");
    h.check(Object.values(s.questions).filter((q) => q.from === "mod2").length === 14, "every question reached the streamer");
    // Reactions: one each, everyone sees them.
    h.check(!row("Cat says ads in 2").querySelector(".sv__rxadd"), "a mod has no React button");
    h.check([...row("Cat says ads in 2").querySelectorAll(".sv__rxb--pick")].map((x) => x.title).join() === "Agree,Laughing,Flirty,Taking notes,Something bad", "the mods' five emotes are right there");
    row("Cat says ads in 2").querySelector(".sv__rxb--pick.answer--w").click();
    const { n } = await cat.next("feed", (m) => m.n.reacts?.mod1 === "w");
    h.check(n.body === "Cat says ads in 2", "Cat sees the reaction");
    s.send({ t: "react", channel: "streamer", at: n.at, id: n.id, code: "y" });
    await h.until(() => row("Cat says ads in 2").querySelectorAll(".sv__rxb").length === 2, "the streamer's reaction beside it");
    // Someone who isn't one of the streamer's people gets none of it.
    const other = h.person("stranger");
    await other.ready;
    other.send({ t: "feedGet", channel: "streamer" });
    await h.wait(250);
    h.check(!other.got.some((m) => m.t === "feedList" || m.t === "feed"), "a stranger must not see the feed");
    noErrors(panel);
  },

  async "the mod team's room: the streamer, their mods and only the VIPs let in; nobody else, and it ends the moment someone is out"(h) {
    const s = h.person("streamer"), m = h.person("mod1"), wife = h.person("vip1"), cat = h.person("vip2"), pal = h.person("friend"), out = h.person("stranger");
    for (const p of [m, wife, cat, pal]) await h.friends(s, p);
    await h.friends(m, pal); // connected with a mod and with the streamer: still not in it
    await out.ready;
    s.send({ t: "mods", list: ["mod1"] });
    s.send({ t: "vips", list: ["vip1", "vip2"] });
    const inIt = (p) => !!p.state?.connections?.find((c) => c.login === "streamer")?.team;
    await h.until(() => inIt(m) && wife.state.connections.some((c) => c.vip), "the mod to be in it");
    h.check(!inIt(wife) && !inIt(cat) && !inIt(pal), "a VIP isn't in it until the streamer lets them in");
    h.check(s.state.features.includes("team"), "the relay says it has the room");
    // Only one of your own VIPs can be let in, and only by you.
    s.send({ t: "teamVip", login: "friend", on: true });
    m.send({ t: "teamVip", login: "vip2", on: true });
    await h.wait(150);
    h.check(!inIt(pal) && !inIt(cat) && !s.state.teamVips.length, "not a friend, and not by a mod");
    s.send({ t: "teamVip", login: "vip1", on: true });
    await h.until(() => inIt(wife) && s.state.teamVips.join() === "vip1", "the VIP let in");
    h.check(!inIt(cat), "the other VIP isn't");
    m.send({ t: "teamSay", channel: "streamer", text: "hello team" });
    const got = (p, text) => p.got.some((x) => x.t === "team" && x.m.text === text);
    await h.until(() => got(m, "hello team") && got(wife, "hello team") && got(s, "hello team"), "all three to have it");
    for (const p of [wife, s]) p.send({ t: "teamSay", channel: "streamer", text: `hi from ${p.login}` });
    await h.until(() => got(m, "hi from vip1") && got(m, "hi from streamer"), "the VIP and the streamer to write there");
    // Everyone else: nothing, whatever they ask or try.
    for (const p of [cat, pal, out]) {
      p.send({ t: "teamGet", channel: "streamer" });
      p.send({ t: "teamSay", channel: "streamer", text: "let me in" });
      p.send({ t: "say", owner: "%streamer", text: "let me in" });
      p.send({ t: "feedGet", channel: "streamer" });
      const no = await h.until(() => p.seen("teamList"), "an answer");
      h.check(no.out && !no.list.length && !no.who.length, `${p.login} is told nothing`);
    }
    await h.wait(200);
    for (const p of [cat, pal, out]) h.check(!/hello team|hi from/.test(JSON.stringify(p.got)), `${p.login} never gets a word of it`);
    h.check(!got(m, "let me in"), "and can't write there");
    m.send({ t: "teamGet", channel: "streamer" });
    const list = await h.until(() => m.seen("teamList"), "what's been said");
    h.check(list.list.map((x) => x.text).sort().join() === "hello team,hi from streamer,hi from vip1", "it's kept");
    h.check(list.who.map((w) => w.login).sort().join() === "mod1,streamer,vip1" && list.who.find((w) => w.login === "vip1").vip, "and says who's in it");
    // Quiet: never a room's message, a pop-up, a question or a line in the group feed.
    h.check(!s.got.some((x) => ["msg", "flash", "feed", "q", "note"].includes(x.t)), "the streamer gets no other kind of message about it");
    // Out again: a VIP taken out, one who stops being a VIP, a mod who stops being a mod.
    s.send({ t: "teamVip", login: "vip1", on: false });
    await h.until(() => !inIt(wife), "the VIP taken out");
    s.send({ t: "teamVip", login: "vip2", on: true });
    await h.until(() => inIt(cat), "the other one in");
    s.send({ t: "vips", list: ["vip1"] });
    await h.until(() => !inIt(cat) && !s.state.teamVips.length, "no longer a VIP: out");
    s.send({ t: "vips", list: ["vip1", "vip2"] });
    await h.until(() => cat.state.connections.some((c) => c.vip), "a VIP again");
    h.check(!inIt(cat), "but not let in again by itself");
    s.send({ t: "mods", list: [] });
    await h.until(() => !inIt(m), "no longer a mod: out");
    s.send({ t: "teamSay", channel: "streamer", text: "just me now" });
    await h.until(() => got(s, "just me now"), "the streamer's line");
    h.check(![m, wife, cat].some((p) => got(p, "just me now")), "nobody who's out hears it");
    // The streamer deletes their data: the room goes with it.
    s.send({ t: "forget", confirm: "streamer" });
    await h.until(() => s.seen("forgotten"), "the data deleted");
    const again = h.person("streamer");
    await again.ready;
    again.send({ t: "teamGet", channel: "streamer" });
    h.check(!(await h.until(() => again.seen("teamList"), "the empty room")).list.length, "nothing is left of it");
  },

  async "the streamer's dock and the mod team's room: they let a VIP in and read and write there, and a new message shows nothing and makes no sound"(h) {
    const s = h.person("streamer"), m = h.person("mod1"), v = h.person("vip1");
    await h.friends(s, m);
    await h.friends(s, v);
    const dock = await h.panel("streamer", "obs", "mods=mod1&vips=vip1,vip2");
    await h.until(() => m.state.connections.find((c) => c.login === "streamer")?.team, "the mod to be in the room");
    await h.wait(400);
    // Closed: count what changes on screen, and any sound, while the mod writes there.
    let sounds = 0;
    for (const C of [dock.win.AudioContext, dock.win.webkitAudioContext].filter(Boolean)) for (const k of ["createOscillator", "createBufferSource"]) {
      const was = C.prototype[k];
      C.prototype[k] = function (...a) { sounds++; return was.apply(this, a); };
    }
    const play = dock.win.HTMLMediaElement.prototype.play;
    dock.win.HTMLMediaElement.prototype.play = function () { sounds++; return play.call(this); };
    const flat = () => dock.doc.body.className + dock.$$(".pill__count, .msgs__count, .bar-btn__dot, .oc-mod, .peek").map((e) => e.outerHTML).join();
    const before = flat();
    m.send({ t: "teamSay", channel: "streamer", text: "@streamer quiet words" });
    await h.until(() => s.got.some((x) => x.t === "team"), "it to reach the streamer's line");
    await h.wait(600);
    h.check(!dock.has("quiet words") && flat() === before, "nothing shows on the dock");
    h.check(!sounds, "and no sound, even with their name in it");
    // Open it.
    dock.$("#peopleBtn").click();
    const row = await h.until(() => dock.$$(".msgs__row").find((r) => r.querySelector(".msgs__name")?.textContent === "Mod team"), "the Mod team row in Connections");
    h.check(!row.querySelector(".msgs__count") && !/quiet words/.test(row.textContent), "no count and no preview on the row");
    row.click();
    await h.until(() => dock.$(".team__log")?.textContent.includes("quiet words"), "what was said, once it's open");
    h.typeAndSend(dock.$('[data-key="team"]'), "thanks team");
    await h.until(() => m.got.some((x) => x.t === "team" && x.m.text === "thanks team"), "the streamer's words to reach the mod");
    const sw = (l) => dock.$$(".team__vip").find((r) => r.textContent.includes(l)).querySelector("input");
    h.check(!sw("vip1").checked && sw("vip2").disabled, "VIPs start out; one who isn't connected can't be let in");
    sw("vip1").click();
    await h.until(() => v.state.connections.find((c) => c.login === "streamer")?.team && sw("vip1").checked, "the VIP let in");
    sw("vip1").click();
    await h.until(() => !v.state.connections.find((c) => c.login === "streamer")?.team && !sw("vip1").checked, "and taken out");
    h.check(!sounds, "still not a sound");
    noErrors(dock);
  },

  async "one of the streamer's VIPs messages them like a mod does: called a VIP message or VIP question, in VIP pink, for the streamer and every mod; a mod's own stays a Mod message"(h) {
    const s = h.person("streamer"), m = h.person("mod1"), v = h.person("vip1");
    await h.friends(s, m);
    await h.friends(s, v);
    s.send({ t: "roles", streamer: true, mod: false });
    // The streamer's dock has the VIP list from Twitch (?vips=) and tells the relay.
    const dock = await h.panel("streamer", "obs", "mods=mod1&vips=vip1");
    await h.until(() => v.state?.connections?.some((c) => c.login === "streamer" && c.vip), "the VIP's own pages learn they're a VIP there");
    h.check(!m.state.connections.some((c) => c.vip), "a mod isn't marked a VIP");
    h.check(!("vips" in m.state) && !m.state.connections.some((c) => "vips" in c), "the list itself is never shared");
    const mod = await h.panel("mod1", "ext");
    const vip = await h.panel("vip1", "ext", "modfor=");
    const box = await h.until(() => vip.$(".mod__send .qk__kinds"), "the VIP's message box to the streamer");
    await h.until(() => [...box.isConnected ? box.querySelectorAll(".qk__kind") : vip.$$(".mod__send .qk__kind")].map((b) => b.textContent).join() === "VIP question,VIP message,!vanish", "its kinds are a VIP's");
    h.check((await h.until(() => mod.$(".mod__send .qk__kinds"), "the mod's box")) && mod.$$(".mod__send .qk__kind").map((b) => b.textContent).join() === "Question,Mod message,!vanish", "a mod's box is unchanged");
    v.send({ t: "flash", kind: "info", to: "streamer", text: "Your cam froze" });
    v.send({ t: "ask", to: "streamer", text: "Want me to clip that?", options: ["t", "y", "n", "m"] });
    m.send({ t: "flash", kind: "info", to: "streamer", text: "Raid in five" });
    const row = (text) => mod.$$(".sv__row").find((r) => r.querySelector(".sv__text")?.textContent === text);
    await h.until(() => row("Your cam froze") && row("Want me to clip that?") && row("Raid in five"), "all three in the mod's group feed");
    h.check(row("Your cam froze").querySelector(".sv__kind").textContent === "VIP message" && row("Your cam froze").classList.contains("sv__row--vip"), "the VIP's message says so");
    h.check(row("Want me to clip that?").querySelector(".sv__kind").textContent === "VIP question", "the VIP's question says so");
    h.check(row("Raid in five").querySelector(".sv__kind").textContent === "Mod message" && !row("Raid in five").classList.contains("sv__row--vip"), "a mod's is still a Mod message");
    h.check(row("Your cam froze").style.getPropertyValue("--nc") === "#e005b9", "in Twitch's VIP pink");
    // In the streamer's own chat in OBS.
    const line = (text) => dock.$$(".oc-mod").find((l) => l.querySelector(".oc-mod__text")?.textContent === text);
    await h.until(() => line("Your cam froze") && line("Want me to clip that?") && line("Raid in five"), "all three in the streamer's chat");
    h.check(line("Your cam froze").classList.contains("oc-mod--vip") && line("Your cam froze").querySelector(".oc-mod__tag").textContent === "VIP message", "the streamer sees it's a VIP message");
    h.check(line("Your cam froze").style.getPropertyValue("--mc") === "#e005b9", "pink there too");
    h.check(line("Want me to clip that?").querySelector(".oc-mod__tag").textContent === "VIP question", "and a VIP question");
    h.check(!line("Raid in five").classList.contains("oc-mod--vip"), "the mod's isn't");
    // A VIP gets none of the mod's things.
    v.send({ t: "toolsGet", owner: "streamer" });
    await h.wait(250);
    h.check(!v.got.some((x) => x.t === "tools" && x.owner === "streamer" && x.tools), "no Mod tools for a VIP");
    noErrors(mod);
    noErrors(vip);
    noErrors(dock);
  },

  async "right under the group feed on Mod is a message box to the streamer, with Question, Mod message and !vanish, and what's typed survives new messages"(h) {
    const { streamerWatch, mod, modWatch } = await streamerAndMod(h);
    const box = await h.until(() => mod.$(".panel.mod > .mod__talk > .mod__send"), "the message box");
    h.check(box.previousElementSibling === mod.$(".mod__talk > .sv"), "directly under the feed");
    const around = mod.$(".panel.mod").getBoundingClientRect(), small = mod.$(".mod__talk").getBoundingClientRect();
    h.check(small.left >= around.left + 8 && small.right <= around.right - 8, "the two in a small box of their own, set in from what's around it");
    h.check([...box.querySelectorAll(".qk__kind")].map((b) => b.textContent).join() === "Question,Mod message,!vanish", "the three to switch between");
    for (const [kind, text, got] of [["info", "Raid incoming", "flash"], ["love", "you rule", "flash"], ["ask", "Run the poll?", "q"]]) {
      mod.$(`.mod__send .qk__kind--${kind}`).click();
      await h.until(() => mod.$(`.mod__send .qk__bar--${kind}`), `${kind} picked`);
      h.typeAndSend(mod.$(".mod__send .qk__input"), text);
      await streamerWatch.next(got, (m) => (got === "q" ? m.q.text === text : m.f.text === text && m.f.kind === kind));
      await h.until(() => !mod.$(".mod__send .qk__input").value, "the box empty again");
    }
    const input = mod.$(".mod__send .qk__input");
    input.value = "half typed";
    input.dispatchEvent(new input.ownerDocument.defaultView.Event("input", { bubbles: true }));
    modWatch.send({ t: "flash", kind: "info", to: "streamer", text: "another one" });
    await h.until(() => mod.$(".sv")?.textContent.includes("another one"), "the new message in the feed");
    h.check(mod.$(".mod__send .qk__input").value === "half typed", "what was being typed is still there");
    noErrors(mod);
  },

  async "message boxes grow with the words instead of running off to the right: Enter sends once, Shift+Enter doesn't, and they go back to one line"(h) {
    const { streamerWatch, streamer: dock, mod } = await streamerAndMod(h);
    const long = "a longer message that needs more than one line ".repeat(4).trim();
    const type = (box, text) => {
      box.focus();
      box.value = text;
      box.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const enter = (box, more) => box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...more }));
    const box = await h.until(() => mod.$(".mod__send .qk__input"), "the message box");
    const one = await h.until(() => box.offsetHeight, "the box on the page");
    type(box, long);
    h.check(box.offsetHeight > one + 10 && box.scrollWidth <= box.clientWidth, `taller, nothing off to the right: ${one} to ${box.offsetHeight}`);
    h.check(box.closest("form").getBoundingClientRect().bottom >= box.getBoundingClientRect().bottom, "the bar around it grew too");
    enter(box, { shiftKey: true });
    h.check(box.value === long, "Shift+Enter doesn't send");
    enter(box);
    await streamerWatch.next("q", (m) => m.q.text === long);
    await h.until(() => !mod.$(".mod__send .qk__input").value && mod.$(".mod__send .qk__input").offsetHeight === one, "empty and one line again");
    const chat = await h.until(() => dock.$(".oc-input"), "the chat box in OBS");
    const was = chat.offsetHeight;
    type(chat, long);
    h.check(chat.offsetHeight > was + 10, `the OBS chat box grows: ${was} to ${chat.offsetHeight}`);
    chat.value = "";
    h.check(chat.offsetHeight === was, "and shrinks when it's emptied");
    noErrors(dock);
    noErrors(mod);
  },

  async "what mods said stays in the streamer's chat through a reload, with reactions, and what came while OBS was closed is there too"(h) {
    const s = h.person("streamer"), mod = h.person("mod1");
    await h.friends(s, mod);
    s.send({ t: "roles", streamer: true, mod: false });
    await h.wait(50);
    s.close();
    mod.send({ t: "flash", kind: "info", to: "streamer", text: "Sent while away" });
    h.check((await mod.next("flashed")).kept, "it's kept");
    let dock = await h.panel("streamer", "obs");
    const lines = (d, text) => d.$$(".oc-mod--info:not(.oc-mod--stuck)").filter((l) => l.textContent.includes(text));
    await h.until(() => lines(dock, "Sent while away").length === 1, "what came while the dock was closed");
    mod.send({ t: "flash", kind: "info", to: "streamer", text: "Sent live" });
    const live = await h.until(() => lines(dock, "Sent live")[0], "one sent live");
    (await h.until(() => live.querySelector(".oc-mod__acts--rx .oc-mod__act--t"), "the question's buttons on it")).click();
    await mod.next("feed", (m) => m.n.body === "Sent live" && m.n.reacts?.streamer === "t");
    await h.until(() => live.querySelector(".oc-mod__rxb--mine") && !live.querySelector(".oc-mod__acts--rx"), "their reaction on the line");
    noErrors(dock);
    const again = await h.panel("streamer", "obs");
    await h.until(() => lines(again, "Sent live").length === 1 && lines(again, "Sent while away").length === 1 && lines(again, "Sent live")[0].querySelector(".oc-mod__rxb--mine"), "both lines back after a reload, with the reaction");
    const order = again.$$(".oc-mod--info").map((l) => /while away/.test(l.textContent));
    h.check(order[0] === true, "in the order they were sent");
    noErrors(again);
  },

  async "in Twitch chat, a mod sees what every other mod says to the streamer, marked Question or Mod message, with reactions; it's there after a reload, and in the VOD's chat replay"(h) {
    const s = h.person("streamer"), mod = h.person("mod1"), cat = h.person("mod2");
    await h.friends(s, mod);
    await h.friends(s, cat);
    await h.mods(s, mod, cat);
    s.send({ t: "roles", streamer: true, mod: false });
    let tw = await h.panel("mod1", "twitch");
    const bar = (text) => tw.$$(".tbc-note").filter((b) => b.querySelector(".tbc-note__body")?.textContent === text);
    const tag = (text) => bar(text)[0].querySelector(".tbc-note__tag").textContent;
    h.pretendTwitch.say("viewer1", "hello chat");
    await h.until(() => tw.$$(".chat-line__message").length, "a line of chat");
    const start = Date.now() - 60000;
    await h.until(() => tw.$(".tbc-mthead__btn--talk"), "StreamSpace to know the channel");
    cat.send({ t: "ask", to: "streamer", text: "Cat wants a poll?", options: ["t", "y", "n", "m"] });
    cat.send({ t: "flash", kind: "info", to: "streamer", text: "Cat says ads soon" });
    await h.until(() => bar("Cat wants a poll?").length === 1 && bar("Cat says ads soon").length === 1, "both of Cat's in the mod's chat");
    h.check(tag("Cat wants a poll?") === "Question" && tag("Cat says ads soon") === "Mod message", "each says what it is");
    const { n } = await (async () => {
      // A mod has five emotes of their own on it, one click, no "React".
      const picks = [...bar("Cat says ads soon")[0].querySelectorAll(".tbc-note__rxb--pick")];
      h.check(picks.length === 5 && !bar("Cat says ads soon")[0].querySelector(".tbc-note__rxb--add"), "five emotes, no React button");
      picks.find((b) => b.title === "Agree").click();
      return cat.next("feed", (m) => m.n.reacts?.mod1 === "a");
    })();
    h.check(n.kind === "info", "the reaction goes to everyone");
    await h.until(() => bar("Cat says ads soon")[0].querySelector("button.tbc-note__by"), "the reaction on the line");
    const q = await h.until(() => Object.values(s.questions).find((x) => x.text === "Cat wants a poll?"), "the question at the streamer");
    s.send({ t: "answer", id: q.id, code: "y" });
    await h.until(() => /Yes/.test(bar("Cat wants a poll?")[0].querySelector(".tbc-note__answer")?.textContent || ""), "the answer under it");
    // Mine isn't drawn twice (here and by the chat box's own).
    mod.send({ t: "flash", kind: "info", to: "streamer", text: "Mine" });
    await h.until(() => bar("Mine").length === 1, "my own in chat");
    h.check(!tw.$$(".tbc-mt-bubble").some((b) => /Mine/.test(b.textContent)), "only once");
    noErrors(tw);
    // A reload: their chat lines may be gone, they aren't.
    tw.close();
    tw = await h.panel("mod1", "twitch");
    h.pretendTwitch.say("viewer2", "a later line");
    await h.until(() => bar("Cat wants a poll?").length === 1 && bar("Cat says ads soon").length === 1 && bar("Mine").length === 1, "all three back after a reload");
    h.check(/Yes/.test(bar("Cat wants a poll?")[0].textContent) && bar("Cat says ads soon")[0].querySelector("button.tbc-note__by"), "with the answer and the reaction");
    // The VOD: each comes back once the replay gets to its moment, even sent with no chat line.
    tw.win.TWITCH_VOD = { channel: "streamer", start };
    tw.$("#lines").replaceChildren();
    tw.win.history.replaceState(null, "", "/videos/123");
    const comment = (time, who, words) => {
      const li = tw.doc.createElement("li");
      li.innerHTML = `<div class="vod-message"><div class="vod-message__header">${time}</div><span data-a-target="chat-message-username" data-a-user="${who}">${who}</span><span class="video-chat__message">: ${words}</span></div>`;
      tw.$("#lines").append(li);
      return li;
    };
    comment("0:05", "viewer1", "first");
    const before = comment("0:50", "viewer1", "hello chat");
    comment("9:00", "viewer1", "much later");
    await h.until(() => bar("Cat wants a poll?").length === 1 && bar("Cat says ads soon").length === 1 && bar("Mine").length === 1, "all three in the VOD's chat replay", 8000);
    h.check(["Cat wants a poll?", "Cat says ads soon", "Mine"].every((t) => before.contains(bar(t)[0])), "on the comment just before they were sent");
    h.check(tag("Cat says ads soon") === "Mod message" && bar("Cat says ads soon")[0].querySelector("button.tbc-note__by"), "still marked, with its reaction");
    noErrors(tw);
  },

  async "a mod can DM their streamer, only the two of them see it, and closed DMs turn it away"(h) {
    const s = h.person("streamer"), mod = h.person("mod1"), pal = h.person("mod2");
    await h.friends(s, mod);
    await h.friends(s, pal);
    await h.friends(mod, pal);
    const streamer = await h.panel("streamer", "obs", "mods=mod1,mod2");
    await h.until(() => streamer.$("#dots .dot"), "the dock to say who its mods are");
    await h.wait(400);
    mod.send({ t: "say", owner: "@mod1+streamer", text: "psst" });
    await s.next("msg", (m) => m.m.text === "psst");
    await h.wait(300);
    h.check(!pal.got.some((m) => JSON.stringify(m).includes("psst")), "another mod must not see it");
    s.send({ t: "dms", on: false });
    await h.until(() => mod.state?.connections.find((c) => c.login === "streamer")?.dms === false, "mod1 to see the streamer's DMs closed");
    mod.send({ t: "say", owner: "@mod1+streamer", text: "anyone home" });
    await h.until(() => mod.got.some((m) => m.t === "error" && /DMs closed/.test(m.why)), "mod1 to be told");
    h.check(!s.got.some((m) => JSON.stringify(m).includes("anyone home")), "nothing reaches closed DMs");
    s.send({ t: "dms", on: true });
    await h.until(() => mod.state?.connections.find((c) => c.login === "streamer")?.dms === true, "open again");
  },

  async "relay: what a streamer's VIP sends is marked as a VIP's, a mod's isn't, the list is never shared, and DMs still work and close"(h) {
    const s = h.person("streamer"), m = h.person("mod1"), v = h.person("vip1");
    await h.friends(s, m);
    await h.friends(s, v);
    s.send({ t: "mods", list: ["mod1"] });
    s.send({ t: "vips", list: ["vip1", "mod1"] });
    await h.until(() => v.state?.connections.some((c) => c.login === "streamer" && c.vip), "the VIP to learn it about themselves");
    h.check(["profiles", "vips"].every((f) => v.state.features.includes(f)), "profiles and VIP marking are both on");
    h.check(!m.state.connections.some((c) => c.vip) && !JSON.stringify(m.state).includes("vip1"), "a mod isn't a VIP, and never sees the list");
    v.send({ t: "flash", kind: "info", to: "streamer", text: "from the vip" });
    await s.next("flash", (x) => x.f.text === "from the vip" && x.f.vip === true);
    m.send({ t: "flash", kind: "info", to: "streamer", text: "from the mod" });
    await s.next("flash", (x) => x.f.text === "from the mod" && !x.f.vip);
    v.send({ t: "ask", to: "streamer", text: "vip asks", options: ["t", "y", "n"] });
    await h.until(() => Object.values(s.questions).some((q) => q.text === "vip asks" && q.vip === true), "the VIP's question, marked");
    v.send({ t: "say", owner: "@streamer+vip1", text: "just us" });
    await s.next("msg", (x) => x.m.text === "just us");
    await h.wait(200);
    h.check(!m.got.some((x) => JSON.stringify(x).includes("just us")), "a mod must not see a VIP's DM");
    s.send({ t: "dms", on: false });
    await h.until(() => v.state.connections.find((c) => c.login === "streamer")?.dms === false, "the VIP to see DMs closed");
    s.send({ t: "vips", list: [] });
    await h.until(() => !v.state.connections.some((c) => c.vip), "no longer a VIP once off the list");
  },

  async "a click on a name in Connections opens their profile: roles, DMs, who they mod for, connections and their own Top 8; the bubble opens the chat"(h) {
    const a = h.person("mod1"), b = h.person("mod2"), c = h.person("mod3"), s = h.person("streamer"), x = h.person("mod4");
    await h.friends(a, b);
    await h.friends(b, c);
    await h.friends(b, s);
    b.send({ t: "roles", streamer: true, mod: true, main: "mod" });
    b.send({ t: "modfor", list: ["streamer", "streamer2"] });
    b.send({ t: "top8", picks: ["streamer", "mod1"], out: ["mod3"] });
    await h.until(() => b.state?.top8?.picks?.length === 2, "mod2's Top 8 to be kept");
    // Only their connections can look.
    x.send({ t: "profile", login: "mod2" });
    const no = await x.next("profile", (m) => m.login === "mod2");
    h.check(no.count === null && !no.top.length, "someone who isn't connected learns nothing");
    const p = await h.panel("mod1", "ext", "view=people&solo=1");
    (await h.until(() => p.$$("button").find((e) => e.title === "mod2's profile"), "mod2's name in the list")).click();
    await h.until(() => p.$(".prof .fspace__friend"), "mod2's profile with their Top 8");
    h.check(p.$(".prof .myspace__name").textContent === "mod2", "it's mod2's");
    h.check(p.$$(".prof .myspace__role--yes").map((e) => e.textContent).join() === "Streamer,Mod,Open", "streamer, mod, and DMs open");
    h.check(p.$$(".prof .myspace__chan").map((e) => e.dataset.tip).join() === "streamer,streamer2", "who they mod for");
    h.check(p.$(".prof .myspace__value--count").textContent === "3", "three connections");
    h.check(p.$$(".prof .fspace__name").map((e) => e.textContent).join() === "streamer,mod1", "their Top 8, as they picked it");
    b.send({ t: "dms", on: false });
    await h.until(() => p.$(".prof__msg")?.disabled, "Message to switch off when they close their DMs");
    b.send({ t: "dms", on: true });
    (await h.until(() => p.$(".prof__msg:not(:disabled)"), "Message again")).click();
    h.typeAndSend(await h.until(() => p.$(".chat .ask__input"), "the chat"), "hi from your profile");
    await b.next("msg", (m) => m.m.text === "hi from your profile");
  },

  async "a question sent while OBS is closed is waiting when the dock opens"(h) {
    const mod = h.person("mod1");
    const streamer = h.person("streamer");
    await h.friends(mod, streamer);
    streamer.close(); // OBS closed: the streamer isn't connected at all
    await h.wait(100);
    mod.send({ t: "ask", to: "streamer", text: "Should I start the giveaway?", options: ["y", "n"] });
    await h.wait(300);
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.has("Should I start the giveaway?"), "the waiting question on the dock");
  },

  async "taking a question back removes it from the streamer's dock"(h) {
    const { streamer, modWatch } = await streamerAndMod(h);
    modWatch.send({ t: "ask", to: "streamer", text: "Want me to clip that?", options: ["y", "n"] });
    const q = await h.until(() => Object.values(modWatch.questions).find((x) => x.text === "Want me to clip that?"), "the relay to keep the question");
    await h.until(() => streamer.has("Want me to clip that?"), "the question on the dock");
    modWatch.send({ t: "withdraw", id: q.id });
    await h.until(() => !streamer.hasOnTop("Want me to clip that?"), "the dock to drop it");
  },

  async "a private chat message reaches only the other person"(h) {
    const a = h.person("streamer");
    const b = h.person("mod1");
    const c = h.person("mod2");
    await h.friends(a, b);
    await h.friends(a, c);
    a.send({ t: "say", owner: "@mod1+streamer", text: "thanks for tonight" });
    await b.next("msg", (m) => m.m.text === "thanks for tonight");
    await h.wait(300);
    h.check(!c.seen("msg", (m) => m.m.text === "thanks for tonight"), "mod2 shouldn't see mod1's private chat");
  },

  async "Messages calls each group chat by its group's name, and lists who's online first"(h) {
    const streamer = h.person("streamer");
    const mod1 = h.person("mod1");
    const mod2 = h.person("mod2");
    const mod3 = h.person("mod3");
    await h.friends(streamer, mod1);
    await h.friends(mod1, mod2);
    await h.friends(mod1, mod3);
    // The streamer's group chat for their "Mod squad", with mod1 in it.
    streamer.send({ t: "tag", tag: "Mod squad", login: "mod1", on: true });
    await streamer.next("state", (m) => m.tags?.["Mod squad"]?.includes("mod1"));
    streamer.send({ t: "room", tag: "Mod squad" });
    await mod1.next("state", (m) => (m.rooms || []).some((r) => !r.direct && r.tag === "Mod squad"));
    mod3.close(); // mod3 goes offline
    await mod1.next("state", (m) => m.connections?.some((c) => c.login === "mod3" && !c.online));

    const panel = await h.panel("mod1", "ext");
    (await h.until(() => panel.$("#msgBtn:not([hidden])"), "the Messages button")).click();
    const group = await h.until(() => panel.$$(".msgs__groups .msgs__name").find((n) => n.textContent.includes("Mod squad")), "the Mod squad group chat, listed under Groups");
    h.check(!panel.$(".modchat"), "no chat opens on top of Messages");
    h.check(!/room/i.test(panel.$("#main").innerText), "Messages shouldn't say 'room' anywhere");
    const online = panel.$$(".msgs__facename").map((n) => n.textContent);
    h.check(online.includes("mod2") && online.includes("streamer") && !online.includes("mod3"), `Online now should be streamer and mod2, got: ${online}`);
    const direct = [...panel.$(".msgs__list:not(.msgs__groups)").querySelectorAll(".msgs__name")].map((n) => n.firstChild.textContent);
    h.check(direct.length === 3 && direct.at(-1) === "mod3", `offline mod3 should come last in Direct messages, got: ${direct}`);

    // Connections: the people (online first) come before groups and adding people.
    panel.$("#peopleBtn").click();
    const first = await h.until(() => panel.$(".cx .cx__section .cx__label"), "the first section in Connections");
    h.check(first.textContent === "Online · 2", `Connections should open with who's online, got: ${first.textContent}`);
    h.check(first.compareDocumentPosition(panel.$(".cx__add")) & Node.DOCUMENT_POSITION_FOLLOWING, "Add people should come after the people");
    noErrors(panel);
  },

  async "someone connected with the streamer and with a mod, but not a mod there (a VIP, say), never gets what mods say to the streamer: live, on a reload, in the feed, on the VOD or in the live view; only their own"(h) {
    const s = h.person("streamer"), m = h.person("mod1"), m2 = h.person("mod2"), cat = h.person("vip1");
    await h.friends(s, m);
    await h.friends(s, m2);
    await h.friends(s, cat);
    await h.friends(m, cat);
    s.send({ t: "roles", streamer: true, mod: false });
    await h.mods(s, m, m2);
    const start = Date.now() - 1000;
    // Everything a mod can say or do there, and what the streamer says back to a mod.
    const round = async (tag) => {
      const w = (x) => `${tag} ${x}`;
      m.send({ t: "flash", kind: "info", to: "streamer", text: w("private info") });
      m.send({ t: "flash", kind: "love", to: "streamer", text: w("private vanish") });
      m.send({ t: "ask", to: "streamer", text: w("private question"), options: ["y", "n"] });
      m.send({ t: "ask", to: "streamer", text: w("private message"), note: true });
      m.send({ t: "flash", kind: "chat", channel: "streamer", chatter: "viewer1", chatterName: "Viewer1", text: w("private flag") });
      m.send({ t: "note", channel: "streamer", chatter: "viewer1", chatterName: "Viewer1", text: "hello", body: w("private note") });
      m.send({ t: "pnote", channel: "streamer", chatter: "vip1", text: w("private person note") });
      s.send({ t: "ask", to: "mod1", text: w("private from the streamer"), options: ["y", "n"] });
      const q = await h.until(() => Object.values(s.questions).find((x) => x.text === w("private question")), "the question");
      s.send({ t: "answer", id: q.id, code: "c", text: w("private answer") });
      const { n } = m2.seen("feed", (x) => x.n.body === w("private info")) || (await m2.next("feed", (x) => x.n.body === w("private info")));
      s.send({ t: "note", channel: "streamer", re: n.id, reAt: n.at, body: w("private reply") });
      s.send({ t: "view", v: { glow: 3, chat: "livechat", waiting: [{ id: "a", from: "mod1", text: w("private waiting"), stage: 3 }, { id: "b", from: "vip1", text: "cat waiting", stage: 1 }], answers: [{ id: "c", to: "mod1", text: w("private asked"), said: "x", code: "y" }], talked: [{ id: "d", from: "mod1", text: w("private talked") }], notes: [{ id: "e", kind: "info", from: "mod1", text: w("private shown") }] } });
      // The other mod gets every one of them.
      for (const x of ["info", "vanish", "question", "message", "flag", "note", "person note", "from the streamer", "answer", "reply", "waiting", "asked", "talked", "shown"]) await h.until(() => JSON.stringify(m2.got).includes(w(`private ${x}`)), `the other mod to get the ${x} (${tag})`);
    };
    // Before the streamer's dock has sent its mod list (each mod's own sign-in decides), and after.
    await round("first");
    s.send({ t: "mods", list: ["mod1", "mod2"] });
    s.send({ t: "vips", list: ["vip1"] });
    await h.until(() => cat.state.connections.some((c) => c.vip), "Cat to be a VIP");
    await round("second");
    // Cat's own part still works both ways.
    cat.send({ t: "flash", kind: "info", to: "streamer", text: "cat says hi" });
    cat.send({ t: "ask", to: "streamer", text: "cat asks", options: ["y", "n"] });
    await h.until(() => ["cat says hi", "cat asks"].every((x) => [m, m2, cat].every((p) => p.seen("feed", (f) => f.n.body === x))), "Cat's own in her feed and the mods'");
    const cq = await h.until(() => Object.values(s.questions).find((x) => x.text === "cat asks"), "Cat's question");
    s.send({ t: "answer", id: cq.id, code: "y" });
    await h.until(() => cat.questions[cq.id]?.answer?.code === "y", "Cat to get her answer");
    const hi = cat.seen("feed", (f) => f.n.body === "cat says hi").n;
    s.send({ t: "note", channel: "streamer", re: hi.id, reAt: hi.at, body: "hi cat" });
    await h.until(() => cat.seen("note", (x) => x.n.body === "hi cat"), "Cat to get the reply to her");
    s.send({ t: "ask", to: "vip1", text: "streamer asks cat", options: ["y", "n"] });
    await h.until(() => cat.seen("feed", (f) => f.n.body === "streamer asks cat"), "Cat to see what's said to her");
    h.check(cat.seen("view", (x) => x.v?.waiting?.length)?.v.waiting.map((q) => q.text).join() === "cat waiting", "of the live view, only her own question");
    // Asking for it, and coming back later on a fresh page.
    const asks = async (p) => {
      p.send({ t: "feedGet", channel: "streamer" });
      p.send({ t: "notes", channel: "streamer", from: start, to: Date.now() + 1000, log: true });
      p.send({ t: "pnotes", channel: "streamer" });
      await h.until(() => ["feedList", "notes", "pnotes"].every((t) => p.seen(t)), `${p.login}'s lists`);
    };
    await asks(cat);
    await asks(m2);
    h.check(JSON.stringify(m2.seen("feedList")).includes("first private info") && JSON.stringify(m2.seen("notes")).includes("second private note"), "a mod's lists have all of it");
    const again = h.person("vip1");
    await again.ready;
    await asks(again);
    const info = m2.seen("feed", (x) => x.n.body === "second private info").n;
    again.send({ t: "react", channel: "streamer", at: info.at, id: info.id, code: "y" });
    await again.next("error");
    for (const p of [cat, again]) {
      const leak = p.got.find((x) => JSON.stringify(x).includes("private"));
      h.check(!leak, `Cat must never get this: ${JSON.stringify(leak)?.slice(0, 300)}`);
    }
    // Taken off the mod list: saying they mod there isn't enough any more.
    s.send({ t: "mods", list: ["mod1"] });
    await h.wait(100);
    const seen = m2.got.length;
    m.send({ t: "flash", kind: "info", to: "streamer", text: "after mod2 left" });
    await h.until(() => m.seen("feed", (x) => x.n.body === "after mod2 left"), "it to go out");
    await h.wait(150);
    h.check(!JSON.stringify(m2.got.slice(seen)).includes("after mod2 left"), "someone no longer a mod gets nothing new");
  },

  async "a question or message to a whole group reaches everyone in it and nobody else, and only those online when it's for the online ones; an answer comes back"(h) {
    const s = h.person("streamer"), a = h.person("mod1"), b = h.person("mod2"), out = h.person("vip1");
    for (const p of [a, b, out]) await h.friends(s, p);
    s.send({ t: "roles", streamer: true, mod: false });
    await h.mods(s, a, b);
    for (const login of ["mod1", "mod2"]) s.send({ t: "tag", tag: "Your mods", login, on: true });
    await h.until(() => s.state.tags["Your mods"]?.length === 2, "the group");
    const got = (p, text) => Object.values(p.questions).find((q) => q.text === text);
    s.send({ t: "ask", to: "#Your mods", text: "Raid or play on?", options: ["y", "n"] });
    await h.until(() => got(a, "Raid or play on?") && got(b, "Raid or play on?"), "both in the group to get the question");
    h.check(got(a, "Raid or play on?").group === got(b, "Raid or play on?").group && got(a, "Raid or play on?").toTag === "Your mods", "as one question to the group");
    a.send({ t: "answer", id: got(a, "Raid or play on?").id, code: "y" });
    await h.until(() => Object.values(s.questions).some((q) => q.text === "Raid or play on?" && q.to === "mod1" && q.answer?.code === "y"), "the answer to come back");
    s.send({ t: "ask", to: "#Your mods", text: "Thanks all", note: true });
    await h.until(() => got(a, "Thanks all") && got(b, "Thanks all"), "both to get the message");
    b.close();
    await h.until(() => s.state.connections.find((c) => c.login === "mod2")?.online === false, "mod2 to go offline");
    s.send({ t: "ask", to: "#Your mods", text: "Anyone here now?", options: ["y", "n"], online: true });
    await h.until(() => got(a, "Anyone here now?"), "the online one to get it");
    h.check(Object.values(s.questions).filter((q) => q.text === "Anyone here now?").length === 1, "and only them");
    s.send({ t: "ask", to: "*", text: "Everyone?", options: ["y", "n"] });
    await h.until(() => got(a, "Everyone?") && got(out, "Everyone?"), "everyone to get one for everyone");
    await h.wait(150);
    h.check(["Raid or play on?", "Thanks all", "Anyone here now?"].every((t) => !JSON.stringify(out.got).includes(t)), "someone outside the group gets none of the group's");
    h.check(!s.got.some((m) => m.t === "error"), `no errors (got ${JSON.stringify(s.got.find((m) => m.t === "error"))})`);
  },

  async "a Mod message (what was Info) is seen by the streamer and their mods, never its sender's connections; there's no mod-only chat any more"(h) {
    const streamer = h.person("streamer"), mod1 = h.person("mod1"), mod2 = h.person("mod2"), friend = h.person("friend"), stranger = h.person("stranger");
    await h.friends(streamer, mod1);
    await h.friends(streamer, mod2);
    await h.friends(mod1, friend); // mod1's connection, not the streamer's
    await stranger.ready;
    streamer.send({ t: "roles", streamer: true, mod: false }); // so the relay knows whose feed it belongs in
    streamer.send({ t: "mods", list: ["mod1", "mod2"] });
    await h.wait(300);
    h.check(!mod1.state.features.includes("crewChat") && !mod1.state.features.includes("modChatStart") && mod1.state.features.includes("secretMessage"), "the relay offers Mod messages, and no mod-only chats");
    mod1.send({ t: "flash", kind: "info", to: "streamer", text: "raid in five" });
    const has = (p, text) => p.got.some((m) => m.t === "feed" && m.n.body === text);
    await h.until(() => has(streamer, "raid in five") && has(mod2, "raid in five"), "the streamer and the other mod to get it");
    // A question stays with the streamer and their mods.
    mod1.send({ t: "ask", to: "streamer", text: "poll now?", options: ["t", "y", "n", "m"] });
    await h.until(() => JSON.stringify(mod2.got).includes("poll now?"), "the other mod to get the question");
    await h.wait(300);
    h.check(!JSON.stringify(friend.got).includes("poll now?"), "a question isn't for the sender's connections");
    h.check(!JSON.stringify(friend.got).includes("raid in five"), "nor is a Mod message");
    h.check(!JSON.stringify(stranger.got).includes("raid in five"), "someone connected with none of them gets nothing");
    // Coming to that chat later: nothing there for the sender's connection either.
    friend.send({ t: "feedGet", channel: "streamer" });
    stranger.send({ t: "feedGet", channel: "streamer" });
    await h.wait(250);
    h.check(!stranger.got.some((m) => m.t === "feedList" || m.t === "feed"), "and a stranger gets no answer at all");
    h.check(!friend.got.some((m) => m.t === "feedList" || m.t === "feed"), "nor does the sender's connection");
    // The old mod-only chats aren't in Messages.
    const panel = await h.panel("mod1", "ext");
    (await h.until(() => panel.$("#msgBtn:not([hidden])"), "the Messages button")).click();
    await h.until(() => panel.$$(".msgs__sechead").some((s) => /Direct messages/.test(s.textContent)), "Messages");
    await h.wait(300);
    h.check(!panel.$(".modchat") && !panel.$(".crew"), "Messages has no Mod chat and no Secret chat");
    h.check(!/Mod chat|Secret chat/.test(panel.$("#main").innerText), "and doesn't name them");
    const own = await h.panel("streamer", "ext");
    (await h.until(() => own.$("#msgBtn:not([hidden])"), "the streamer's Messages button")).click();
    await h.until(() => own.$$(".msgs__sechead").some((s) => /Direct messages/.test(s.textContent)), "the streamer's Messages");
    await h.wait(300);
    h.check(!own.$(".modchat") && !/Mod chat/.test(own.$("#main").innerText), "nor does the streamer's");
    noErrors(panel, own);
  },

  "Connections opens on your profile and your Top 8: the owner always first, then your first seven connections in order": withAllowList(async (h) => {
    const tom = h.person("tom");
    await tom.ready;
    const mods = Array.from({ length: 8 }, (_, i) => `mod${i + 1}`);
    for (const l of ["streamer", ...mods]) tom.send({ t: "allow", login: l, on: true });
    await tom.next("state", (m) => (m.allowed || []).length >= 9);
    const streamer = h.person("streamer");
    for (const l of mods) await h.friends(streamer, h.person(l));
    const panel = await h.panel("streamer", "ext");
    (await h.until(() => panel.$("#peopleBtn:not([hidden])"), "the Connections button")).click();
    await h.until(() => panel.$$(".fspace__friend").length === 8, "eight people in the Top 8");
    h.check(panel.$(".myspace__name")?.textContent === "streamer", "the profile at the top should be yours");
    h.check(/Online Now!/.test(panel.$(".myspace__status")?.textContent || ""), "your profile should say Online Now!");
    h.check(!/online since/i.test(panel.$(".myspace").innerText), "your profile shouldn't say when you came online");
    const top = panel.$$(".fspace__name").map((n) => n.textContent);
    h.check(top.join() === ["tom", ...mods.slice(0, 7)].join(), `the Top 8 should be the owner, then mod1 to mod7 in the order added, got: ${top}`);
    h.check(streamer.connectedTo("tom"), "the owner should still be one of your connections");
    (await h.until(() => panel.$$(".fspace__all").find((b) => b.textContent === "Edit"), "the Edit button")).click();
    await h.until(() => panel.$(".fspace--editing"), "editing the Top 8");
    h.check(panel.$$(".fspace__friend").length === 8 && panel.$$(".fspace__x").length === 7, "everyone but the owner can be taken out of your Top 8");
    h.check(!panel.$$(".fspace__free").length, "a full Top 8 has no free spots");
    h.check(panel.$(".myspace").compareDocumentPosition(panel.$(".cx__section")) & Node.DOCUMENT_POSITION_FOLLOWING, "everyone you're connected with should be under it");
    panel.$("#msgBtn").click();
    await h.until(() => panel.$$(".msgs__sechead").some((s) => /Direct messages/.test(s.textContent)), "Messages");
    h.check(!panel.$(".myspace"), "the profile is no longer in Messages");
    noErrors(panel);
  }),

  async "joining asks streamer, mod, both or neither; both picks mostly-mod; the profile changes it and connections see it"(h) {
    const friend = h.person("mod2");
    const meWatch = h.person("mod1");
    await h.friends(friend, meWatch);
    const panel = await h.panel("mod1", "ext", "askroles");
    await h.until(() => panel.$(".roles__choice[data-role='both']"), "the welcome question");
    h.check(panel.$(".roles .agree__go").disabled, "Continue waits for a choice");
    panel.$(".roles__choice[data-role='both']").click();
    await h.until(() => panel.$(".roles__mostly:not([hidden])"), "Mostly known as, for both");
    h.check(panel.$(".roles__main[aria-pressed='true']")?.dataset.main === "mod", "mod is the default main role");
    panel.$(".roles .agree__go").click();
    await h.until(() => !panel.$(".roles"), "the question to close");
    await h.until(() => friend.state?.connections?.find((c) => c.login === "mod1")?.roles?.main === "mod", "mod2 to see mod1 as mainly a mod");
    h.check(friend.state.connections.find((c) => c.login === "mod1").roles.streamer, "and as a streamer too");
    (await h.until(() => panel.$("#peopleBtn:not([hidden])"), "the Connections button")).click();
    const streamerChip = await h.until(() => panel.$(".myspace__role[data-role='streamer'][aria-pressed='true']"), "Streamer on, on the profile");
    h.check(panel.$(".myspace__known")?.textContent === "Mod", "Known for: Mod");
    streamerChip.click();
    await h.until(() => friend.state?.connections?.find((c) => c.login === "mod1")?.roles?.streamer === false, "turning Streamer off to reach the relay");
    await h.until(() => !panel.$(".myspace__known"), "Known for to go once you're only a mod");
    noErrors(panel);
  },

  async "DM chime: the extension's quiet listener hears DMs (with your status) without making you look online; the side panel reports unread DMs and has the switch"(h) {
    const mod1 = h.person("mod1");
    const mod2 = h.person("mod2");
    await h.friends(mod1, mod2);
    mod1.send({ t: "status", status: "idle" });
    await h.until(() => mod2.state?.connections?.find((c) => c.login === "mod1")?.idle, "mod2 to see mod1 idle");
    mod1.close();
    await h.until(() => mod2.state?.connections?.find((c) => c.login === "mod1")?.online === false, "mod1 to go offline");
    const ear = h.listener("mod1");
    await h.until(() => ear.got.find((m) => m.t === "listening"), "the listener to be let in");
    h.check(ear.got[0].status === "idle", "the listener should hear your status");
    await h.wait(300);
    h.check(mod2.state.connections.find((c) => c.login === "mod1").online === false, "a listener mustn't make you show as online");
    mod2.send({ t: "say", owner: "@mod1+mod2", text: "you there?" });
    const dm = await h.until(() => ear.got.find((m) => m.t === "dm"), "the listener to hear the DM");
    h.check(dm.from === "mod2" && dm.owner === "@mod1+mod2" && dm.status === "idle" && dm.at > 0, "dm carries who, which room, when, and your status");
    h.check(!dm.text, "the listener doesn't need the words");
    mod2.send({ t: "say", owner: "mod2", text: "not a DM" });
    await h.wait(200);
    h.check(ear.got.filter((m) => m.t === "dm").length === 1, "only direct messages reach the listener");
    ear.send({ t: "status", status: "online" });
    await h.wait(200);
    h.check(mod2.state.connections.find((c) => c.login === "mod1").online === false, "a listener can't change anything");

    // The side panel tells the extension how many DMs are unread, and shows the switch once it answers.
    const told = [];
    const hear = (e) => String(e.data?.t).startsWith("ext-dm") && told.push(e.data);
    addEventListener("message", hear);
    try {
      const panel = await h.panel("mod1", "ext");
      await h.until(() => told.find((m) => m.t === "ext-dmchime-get"), "the panel to ask about the chime");
      await h.until(() => told.find((m) => m.t === "ext-dms" && m.unread === 1), "the panel to report one unread DM");
      panel.win.postMessage({ t: "ext-dmchime", on: true }, "*");
      (await h.until(() => panel.$("#peopleBtn:not([hidden])"), "the Connections button")).click();
      const sw = await h.until(() => panel.$(".myspace__chime"), "the DM chime switch on the profile");
      h.check(sw.getAttribute("aria-pressed") === "true" && sw.textContent === "On", "the chime starts on");
      sw.click();
      await h.until(() => told.find((m) => m.t === "ext-dmchime-set" && m.on === false), "silencing to reach the extension");
      noErrors(panel);
    } finally {
      removeEventListener("message", hear);
    }
  },

  async "groups live in Messages, not Connections: make one, open its page, start its group chat"(h) {
    const mod1 = h.person("mod1");
    const mod2 = h.person("mod2");
    const mod3 = h.person("mod3");
    await h.friends(mod1, mod2);
    await h.friends(mod1, mod3);
    const panel = await h.panel("mod1", "ext");
    (await h.until(() => panel.$("#peopleBtn:not([hidden])"), "the Connections button")).click();
    await h.until(() => panel.$(".cx .cx__section"), "Connections");
    h.check(!panel.$(".cx__group, .cx__groupsec, .people__plus, .tagchip") && !/Groups/i.test(panel.$("#main").innerText), "the side panel's Connections shouldn't have groups in it");

    // Messages: + New, a name, tick mod2, Make group.
    (await h.until(() => panel.$("#msgBtn:not([hidden])"), "the Messages button")).click();
    (await h.until(() => panel.$$(".msgs__new").find((b) => b.textContent === "+ New"), "+ New in Messages")).click();
    const name = await h.until(() => panel.$('[data-key="new-group"]'), "the new group's name box");
    name.value = "Night crew";
    name.dispatchEvent(new Event("input"));
    panel.$$(".msgs__pickrow").find((r) => r.textContent.includes("mod2")).click();
    (await h.until(() => panel.$(".msgs__make"), "Make group")).click();
    await h.until(() => mod1.state?.tags?.["Night crew"]?.includes("mod2"), "the relay to have the Night crew group");

    // Its page, as a list: start its group chat, Ask everyone, who's in it.
    const title = await h.until(() => panel.$(".grp .dm__name"), "the group's page");
    h.check(title.textContent === "Night crew", `the group's page should be Night crew, got: ${title.textContent}`);
    const acts = panel.$$(".grp__acts .msgs__row");
    h.check(acts.some((r) => r.textContent.includes("Ask everyone")), "the group's page should have Ask everyone");
    const start = acts.find((r) => r.textContent.includes("Start a group chat"));
    h.check(start, "the group's page should offer to start its group chat");
    start.click();
    await h.until(() => (mod2.state?.rooms || []).some((r) => !r.direct && r.owner === "mod1" && r.tag === "Night crew"), "mod2 to be in the Night crew group chat");
    h.check(!(mod3.state?.rooms || []).some((r) => !r.direct && r.owner === "mod1"), "mod3 isn't in Night crew, so shouldn't be in its chat");
    await h.until(() => panel.$(".dm__head--link"), "the group chat's top, which opens the group's page");

    // Back in Messages, the group's row opens its chat now.
    panel.$("#msgBtn").click();
    (await h.until(() => panel.$$(".msgs__groups .msgs__row").find((r) => r.textContent.includes("Night crew")), "Night crew in Messages")).click();
    await h.until(() => panel.$(".chat__form"), "the Night crew group chat");
    noErrors(panel);
  },

  async "the side panel's top bar stays on your streamers, who show in purple; a group chat can leave Messages and come back"(h) {
    const streamer = h.person("streamer");
    const mod1 = h.person("mod1");
    await h.friends(streamer, mod1);
    streamer.send({ t: "tag", tag: "Mod squad", login: "mod1", on: true });
    await streamer.next("state", (m) => m.tags?.["Mod squad"]?.includes("mod1"));
    streamer.send({ t: "room", tag: "Mod squad" });
    await h.until(() => (mod1.state?.rooms || []).some((r) => !r.direct && r.tag === "Mod squad"), "mod1 to be in the Mod squad group chat");

    const panel = await h.panel("mod1", "ext", "&modfor=streamer");
    (await h.until(() => panel.$("#msgBtn:not([hidden])"), "the Messages button")).click();
    await h.until(() => panel.$(".msgs__face"), "Online now");
    h.check(panel.$("#dots.dots--mod"), "in Messages, the top bar should still be your streamers");
    const face = panel.$$(".msgs__face").find((b) => b.textContent.includes("streamer"));
    h.check(face?.classList.contains("rel--streamer") && face.querySelector(".rank--live"), "your streamer's face should be purple, with the camera");

    // The top of the group chat opens its page. Remove from Messages: gone, with Show hidden to bring it back.
    (await h.until(() => panel.$$(".msgs__groups .msgs__row").find((r) => r.textContent.includes("Mod squad")), "Mod squad under Groups")).click();
    const top = await h.until(() => panel.$(".dm__head--link"), "the top of the group chat");
    h.check(top.textContent.includes("Mod squad"), "called by its name");
    top.click();
    const remove = await h.until(() => panel.$$(".grp__ends .msgs__row").find((r) => r.textContent.includes("Remove from Messages")), "Remove from Messages on its page");
    remove.click();
    const show = await h.until(() => panel.$$(".msgs__groups .msgs__row").find((r) => r.textContent.includes("Show hidden")), "Show hidden in Groups");
    h.check(!panel.$$(".msgs__groups .msgs__name").some((n) => n.textContent === "Mod squad"), "Mod squad should be out of Messages");
    show.click();
    await h.until(() => panel.$$(".msgs__groups .msgs__name").some((n) => n.textContent === "Mod squad"), "Mod squad back in Messages");
    noErrors(panel);
  },

  async "someone who's only added one way can't ask yet, and shows as a request"(h) {
    const stranger = h.person("viewer9");
    const streamer = h.person("streamer");
    await Promise.all([stranger.ready, streamer.ready]);
    stranger.send({ t: "connect", login: "streamer" });
    await streamer.next("state", (m) => (m.requests || []).includes("viewer9"));
    stranger.send({ t: "ask", to: "streamer", text: "hello?", options: ["y"] });
    await stranger.next("error");
    h.check(!streamer.seen("q", (m) => m.q.text === "hello?"), "the streamer shouldn't get a question from someone they haven't added");
  },

  // ----- Invite links -----------------------------------------------------------------------

  async "opening an invite link and signing in connects both people at once"(h) {
    const streamer = h.person("streamer");
    const code = await makeInvite(streamer);
    const newMod = await h.panel("newmod", "page", `invite=${code}`);
    await h.until(() => newMod.has("You're connected to streamer!"), "the welcome on the new mod's page");
    await h.until(() => streamer.connectedTo("newmod"), "the streamer to have newmod, both ways");
    await h.until(() => streamer.seen("invited", (m) => m.login === "newmod"), "the streamer to hear the link was used");
    h.check(!newMod.win.location.search.includes("invite="), "the link's code should leave the address once used");
    noErrors(newMod);
  },

  async "Connections makes an invite link to copy"(h) {
    const dock = await h.panel("streamer", "ext");
    (await h.until(() => dock.$("#peopleBtn:not([hidden])"), "the Connections button")).click();
    (await h.until(() => dock.$(".cx__invitego"), "the invite button")).click();
    const field = await h.until(() => dock.$(".cx__invitelink"), "the invite link");
    h.check(/\?invite=[a-z2-9]{10}$/.test(field.value), `odd invite link: ${field.value}`);
    noErrors(dock);
  },

  async "an invite link works only once, and not on yourself"(h) {
    const streamer = h.person("streamer");
    const code = await makeInvite(streamer);
    streamer.send({ t: "redeem", code });
    const own = await streamer.next("error", (m) => m.why === "invite");
    h.check(/your own/.test(own.detail), `expected the "own link" message, got: ${own.detail}`);
    const first = h.person("mod1");
    await first.ready;
    first.send({ t: "redeem", code });
    await first.next("redeemed", (m) => m.from === "streamer");
    const second = h.person("mod2");
    await second.ready;
    second.send({ t: "redeem", code });
    const used = await second.next("error", (m) => m.why === "invite");
    h.check(/already been used/.test(used.detail), `expected "already been used", got: ${used.detail}`);
    h.check(!streamer.connectedTo("mod2"), "mod2 shouldn't be connected");
  },

  "with the allow list on, someone invited waits for the owner, then the link still works": withAllowList(async (h) => {
    const tom = h.person("tom");
    await tom.ready;
    tom.send({ t: "allow", login: "streamer", on: true });
    await tom.next("state", (m) => (m.allowed || []).some((a) => (a.login || a) === "streamer"));
    const streamer = h.person("streamer");
    const code = await makeInvite(streamer);
    const turnedAway = h.person("newbie", { invite: code });
    await h.until(() => turnedAway.closedWith === 4003, "newbie to be turned away (not on the allow list)");
    await h.until(() => (tom.state.asking || []).some((a) => a.login === "newbie" && a.by === "streamer"), "the owner to see newbie, invited by streamer");
    tom.send({ t: "allow", login: "newbie", on: true });
    const newbie = h.person("newbie", { invite: code });
    await newbie.ready;
    newbie.send({ t: "redeem", code });
    await newbie.next("redeemed");
    await h.until(() => streamer.connectedTo("newbie"), "streamer and newbie to be connected");
  }),

  "an invite link can't go past a full Top 8": withAllowList(async (h) => {
    const tom = h.person("tom");
    await tom.ready;
    const logins = ["streamer", "late", ...Array.from({ length: 8 }, (_, i) => `mod${i + 1}`)];
    for (const l of logins) tom.send({ t: "allow", login: l, on: true });
    await tom.next("state", (m) => (m.allowed || []).length >= logins.length);
    const streamer = h.person("streamer");
    const mods = Array.from({ length: 8 }, (_, i) => h.person(`mod${i + 1}`));
    for (const m of mods) await h.friends(streamer, m);
    const code = await makeInvite(streamer);
    const late = h.person("late");
    await late.ready;
    late.send({ t: "redeem", code });
    const full = await late.next("error", (m) => m.why === "invite");
    h.check(/full/.test(full.detail), `expected a "list is full" message, got: ${full.detail}`);
    h.check(!streamer.connectedTo("late"), "late shouldn't be connected past the Top 8");
  }),

  // ----- Who may use Mod tools ---------------------------------------------------------------

  async "Mod tools' picture only goes to people the streamer's own Twitch mod list names"(h) {
    const streamer = h.person("streamer"), mod = h.person("mod1"), friend = h.person("friend");
    await h.friends(streamer, mod);
    await h.friends(streamer, friend);
    streamer.send({ t: "mods", list: ["mod1"] });
    streamer.send({ t: "tools", s: { reds: [], modes: {} } });
    // Both say they mod there; only mod1 is on the streamer's list.
    mod.send({ t: "modfor", list: ["streamer"] });
    friend.send({ t: "modfor", list: ["streamer"] });
    await h.wait(300);
    mod.send({ t: "toolsGet", owner: "streamer" });
    await mod.next("tools");
    friend.send({ t: "toolsGet", owner: "streamer" });
    friend.send({ t: "tool", to: "streamer", id: "t1", a: "clear" });
    const said = await friend.next("toolDone");
    h.check(said.ok === false, "a connection who isn't a mod shouldn't get Mod tools to run");
    await h.wait(300);
    h.check(!friend.seen("tools"), "a connection who isn't a mod shouldn't see the Mod tools picture");
    h.check(!streamer.seen("tool"), "the streamer's dock shouldn't even hear the request");
  },

  async "relay: each stream's numbers are kept for its past broadcast, only for the streamer's mods, and go with Delete my data"(h) {
    const [streamer, mod, friend] = [h.person("streamer"), h.person("mod1"), h.person("mod2")];
    await h.friends(streamer, mod);
    await h.friends(streamer, friend);
    streamer.send({ t: "mods", list: ["mod1"] });
    mod.send({ t: "modfor", list: ["streamer"] });
    friend.send({ t: "modfor", list: ["streamer"] });
    await h.wait(300);
    const DAY = 86400000, now = Date.now(), began = (days) => now - days * DAY;
    const sent = (days, subs) => streamer.send({ t: "stats", s: { live: true, now: 50, avg: 40, peak: 60, subs, bits: 100, follows: 1, stream: new Date(began(days)).toISOString(), at: began(days) + 3600000 } });
    sent(70, 7); // longer ago than Twitch keeps a past broadcast
    sent(3, 1);
    sent(3, 2); // the same stream, further on: its last numbers count
    sent(1, 5);
    await h.wait(300);
    const ask = async (at) => {
      mod.send({ t: "statsAt", owner: "streamer", at });
      return (await mod.next("statsPast")).s;
    };
    const older = await ask(began(3) + 20000); // Twitch's own start for the video is a little off
    h.check(older?.subs === 2 && older.live === false && older.now === 0, `the older stream's last numbers: ${JSON.stringify(older)}`);
    h.check((await ask(began(1)))?.subs === 5, "the latest stream's numbers");
    h.check((await ask(began(2))) === null, "nothing for a stream that wasn't counted");
    h.check((await ask(began(70))) === null, "nothing past 60 days");
    friend.send({ t: "statsAt", owner: "streamer", at: began(3) });
    await h.wait(300);
    h.check(!friend.seen("statsPast"), "a connection who isn't a mod shouldn't get them");
    // Deleted, then back and connected again: nothing left.
    streamer.send({ t: "forget", confirm: "streamer" });
    await h.until(() => streamer.closedWith === 4005, "the streamer to be signed out");
    const back = h.person("streamer");
    await h.friends(back, mod);
    back.send({ t: "mods", list: ["mod1"] });
    mod.send({ t: "modfor", list: ["streamer"] });
    await h.wait(300);
    h.check((await ask(began(3))) === null, "Delete my data takes the past streams' numbers too");
  },

  // ----- Delete my data ----------------------------------------------------------------------

  async "Delete my data wipes everything the relay holds about someone and signs them out"(h) {
    const { streamer, mod, streamerWatch, modWatch } = await streamerAndMod(h);
    // Something of mod1's in each direction: a question, a message in the private chat, a note.
    modWatch.send({ t: "ask", to: "streamer", text: "Raid after this?" });
    await streamerWatch.next("q");
    const pal = h.person("mod2");
    await h.friends(pal, modWatch);
    pal.send({ t: "say", owner: "@mod1+mod2", text: "ok" });
    await modWatch.next("msg");
    modWatch.send({ t: "note", channel: "streamer", chatter: "viewer1", chatterName: "Viewer1", text: "hello", body: "keep an eye" });
    await streamerWatch.next("note");
    // The wrong name does nothing.
    modWatch.send({ t: "forget", confirm: "streamer" });
    await modWatch.next("error");
    h.check(streamerWatch.state.connections.some((c) => c.login === "mod1"), "the wrong name shouldn't delete anything");
    // From the side panel: Settings, Delete my data, type the name.
    (await h.until(() => mod.$("#settingsBtn"), "the Settings button")).click();
    (await h.until(() => mod.$(".set__forget"), "Delete my data in Settings")).click();
    const name = await h.until(() => mod.$(".forget__name"), "the confirm box");
    name.value = "nope";
    name.form.requestSubmit();
    await h.until(() => mod.has("That doesn't match"), "the wrong-name note");
    name.value = "mod1";
    name.form.requestSubmit();
    await h.until(() => mod.has("Your data was deleted"), "the signed-out screen");
    await h.until(() => modWatch.closedWith === 4005, "mod1's other page to be signed out");
    await h.until(() => !streamerWatch.state.connections.some((c) => c.login === "mod1"), "the streamer to stop seeing mod1");
    h.check(!Object.values(streamerWatch.state.questions || []).some((q) => q.from === "mod1"), "mod1's question should be gone");
    streamerWatch.send({ t: "notes", channel: "streamer", from: Date.now() - 600000, to: Date.now() });
    const { list } = await streamerWatch.next("notes");
    h.check(!list.some((n) => n.from === "mod1"), "mod1's chat note should be gone");
    // Coming back starts from nothing.
    const again = h.person("mod1");
    await again.ready;
    await h.until(() => again.state, "mod1's fresh state");
    h.check(!again.state.connections.length && !(again.state.questions || []).length, `mod1 should start fresh: ${JSON.stringify(again.state.connections)}`);
    noErrors(streamer, mod);
  },

  // ----- Feedback and problem reports -------------------------------------------------------

  "feedback sent from Settings reaches the owner, and only the owner": withAllowList(async (h) => {
    const tom = h.person("tom");
    await tom.ready;
    tom.send({ t: "allow", login: "streamer", on: true });
    await tom.next("state", (m) => (m.allowed || []).some((a) => (a.login || a) === "streamer"));
    const dock = await h.panel("streamer", "ext");
    // Signed in first: Send feedback is only in Settings once you are.
    await h.until(() => dock.$("#peopleBtn:not([hidden])"), "the panel to sign in");
    (await h.until(() => dock.$("#settingsBtn"), "the Settings button")).click();
    (await h.until(() => dock.$(".set__feedback"), "Send feedback in Settings")).click();
    const box = await h.until(() => dock.$(".feedback__text"), "the feedback box");
    box.value = "The nudge sound is too quiet";
    box.form.requestSubmit();
    await h.until(() => dock.has("Thanks!"), "the thank-you");
    await h.until(() => tom.state.reports === 1, "the owner to see 1 new report");
    tom.send({ t: "reports" });
    const { feedback } = await tom.next("reports");
    h.check(feedback[0]?.text === "The nudge sound is too quiet" && feedback[0]?.from === "streamer", `unexpected feedback: ${JSON.stringify(feedback[0])}`);
    // Someone else asking for the reports gets nothing.
    const streamer = h.person("streamer");
    await streamer.ready;
    streamer.send({ t: "reports" });
    await h.wait(400);
    h.check(!streamer.seen("reports"), "only the owner should get the reports");
    // And the owner's own Connections shows it.
    const tomsPanel = await h.panel("tom", "ext");
    (await h.until(() => tomsPanel.$("#peopleBtn:not([hidden])"), "the owner's Connections button")).click();
    (await h.until(() => tomsPanel.$(".cx__reports .cx__allowhead"), "the Feedback & problems card")).click();
    await h.until(() => tomsPanel.has("The nudge sound is too quiet"), "the feedback in the owner's panel");
    noErrors(dock, tomsPanel);
  }),

  "a tester request from the website reaches the owner's log, and only the owner": withAllowList(async (h) => {
    const tom = h.person("tom");
    await tom.ready;
    tom.send({ t: "allow", login: "streamer", on: true });
    await tom.next("state", (m) => (m.allowed || []).some((a) => (a.login || a) === "streamer"));
    const streamer = h.person("streamer");
    await streamer.ready;
    const ok = await h.relayPost("/api/join", { name: "@INeverDie", role: "Stream and mod" });
    h.check(ok.status === 200, `the request should be saved (got ${ok.status})`);
    const bad = await h.relayPost("/api/join", { name: "x", role: "Hacker" });
    h.check(bad.status === 400, "a made-up role should be turned away");
    const elsewhere = await h.relayPost("/api/join", { name: "x", role: "Mod only" }, "https://example.com");
    h.check(elsewhere.status === 403, "a request from another website should be turned away");
    await h.until(() => tom.state.reports === 1, "the owner to see 1 new item");
    tom.send({ t: "reports" });
    const { joins } = await tom.next("reports");
    h.check(joins.length === 1 && joins[0].name === "INeverDie" && joins[0].role === "Stream and mod", "the owner should get the request, @ taken off");
    streamer.send({ t: "reports" });
    await new Promise((r) => setTimeout(r, 300));
    h.check(!streamer.seen("reports"), "only the owner should get the requests");
    const tomsPanel = await h.panel("tom", "ext");
    (await h.until(() => tomsPanel.$("#peopleBtn:not([hidden])"), "the owner's Connections button")).click();
    (await h.until(() => tomsPanel.$(".cx__reports .cx__allowhead"), "the Testers, feedback & problems card")).click();
    await h.until(() => tomsPanel.has("INeverDie · Stream and mod"), "the request in the owner's panel");
    noErrors(tomsPanel);
  }),

  "an error in the dock is reported to the owner once, without what anyone typed": withAllowList(async (h) => {
    const tom = h.person("tom");
    await tom.ready;
    tom.send({ t: "allow", login: "streamer", on: true });
    await tom.next("state", (m) => (m.allowed || []).some((a) => (a.login || a) === "streamer"));
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.$("#peopleBtn:not([hidden])"), "the dock to sign in");
    await h.wait(300);
    const boom = () => dock.win.dispatchEvent(new dock.win.ErrorEvent("error", { message: "TypeError: test boom", filename: "https://example.com/dock.js?v=341", lineno: 12, colno: 34 }));
    boom();
    boom(); // the same error again: reported once
    dock.win.dispatchEvent(new dock.win.ErrorEvent("error", { message: "someone else's script", filename: "https://example.com/other.js", lineno: 1, colno: 1 }));
    await h.until(() => tom.state.reports >= 1, "the owner to see a new problem");
    tom.send({ t: "reports" });
    const { oops } = await tom.next("reports");
    h.check(oops.length === 1, `expected 1 kind of problem, got ${oops.length}: ${JSON.stringify(oops)}`);
    h.check(oops[0].msg === "TypeError: test boom" && oops[0].where === "dock.js:12:34" && oops[0].count === 1 && oops[0].logins.join() === "streamer", `unexpected report: ${JSON.stringify(oops[0])}`);
  }),

  // ----- Custom chat ------------------------------------------------------------------------

  async "a raid card shows who and how many first, then followers, connection, their bio, in common, and since when it counted"(h) {
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.$(".oc-line"), "custom chat to start");
    await h.wait(500);
    const { from, count } = h.pretendTwitch.raid();
    const card = await h.until(() => dock.$(".oc-notice--raid"), "the raid card");
    h.check(card.querySelector(".oc-raid__name")?.textContent === from, "the raider's name");
    h.check(card.querySelector(".oc-raid__count b")?.textContent === count.toLocaleString(), "the raider count, big");
    await h.until(() => /12\.4K followers/.test(card.querySelector(".oc-raid__sub")?.textContent || ""), "the follower count under the name");
    h.check(/Minecraft/.test(card.querySelector(".oc-raid__sub").textContent), "what they stream, under the name");
    const labels = [...card.querySelectorAll(".oc-raid__label")].map((l) => l.textContent);
    h.check(labels.join().startsWith("Connection,In common"), `sections in order, got: ${labels.join(", ")}`);
    h.check(card.querySelector(".oc-raid__top .oc-raid__title")?.textContent === "Raid", "RAID across the top, above the picture");
    h.check(/Affiliate/.test(card.querySelector(".oc-raid__kind")?.textContent || ""), "affiliate beside the name");
    h.check(/Mutual follow/.test(card.textContent) && card.querySelector(".oc-raid__rel--mutual img.oc-raid__face"), "a mutual follow, with the raider's small picture");
    h.check(/On Twitch/.test(card.textContent), "how long they've been on Twitch");
    h.check(/frog castle/.test(card.querySelector(".oc-raid__now")?.textContent || ""), "what they were streaming");
    h.check(/Raided you 2×/.test(card.textContent) && card.textContent.includes("Chatted here · 14 messages"), "connection: follows, raided and chatted before");
    h.check(/Raids and chat counted since .+, while custom chat was open\./.test(card.querySelector(".oc-raid__note")?.textContent || ""), "the card should say since when raids and chat were counted");
    const parts = [...card.querySelector(".oc-raid__about").children].map((c) => c.className);
    h.check(/^oc-raid__sec,oc-raid__now,oc-raid__bio,oc-raid__sec,(oc-raid__sec oc-raid__known,)?oc-raid__note oc-raid__note--foot$/.test(parts.join()), `connection, what they were streaming, bio, in common, people you know, then the counted-since note last, got: ${parts.join(", ")}`);
    noErrors(dock);
  },

  async "once a raid card scrolls away, a slim line at the top of chat says who raided, opens the whole card on a click until it is closed, and goes by itself after 15 seconds"(h) {
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.$(".oc-line"), "custom chat to start");
    await h.wait(300);
    const push = () => { for (let i = 0; i < 40; i++) h.pretendTwitch.chat(`Talker${i}`, `line ${i} of a busy chat`); };
    const { from, count } = h.pretendTwitch.raid();
    const card = await h.until(() => dock.$(".oc-list .oc-notice--raid"), "the raid card");
    await h.until(() => /12\.4K followers/.test(card.textContent), "the card filled in");
    h.check(!dock.$(".oc-raidline"), "no line while the card can be seen");
    push();
    const row = await h.until(() => dock.$(".oc-raidline"), "the slim line once the card has scrolled away");
    h.check(row.querySelector(".oc-raidline__words").textContent === `${from} · ${count.toLocaleString()} ${count === 1 ? "raider" : "raiders"}`, `who and how many (got ${row.textContent})`);
    h.check(row.offsetHeight <= 28, `as slim as the folded ad timer (got ${row.offsetHeight})`);
    h.check(dock.win.getComputedStyle(row.querySelector(".oc-raidline__left")).animationDuration === "15s", "15 seconds");
    row.querySelector(".oc-raidline__open").click();
    h.check(/12\.4K followers/.test(row.textContent) && /Mutual follow/.test(row.textContent) && !row.querySelector(".oc-raidline__left"), "the whole card, with no clock on it");
    row.querySelector(".oc-raidline__x").click();
    await h.until(() => !dock.$(".oc-raidline"), "closed");
    push();
    await h.wait(300);
    h.check(!dock.$(".oc-raidline"), "it doesn't come back");
    // Another, left alone: it goes by itself (the clock run fast).
    const real = dock.win.setTimeout;
    dock.win.setTimeout = (fn, ms, ...a) => real.call(dock.win, fn, ms === 15000 ? 400 : ms, ...a);
    h.pretendTwitch.raid();
    await h.until(() => dock.$$(".oc-list .oc-notice--raid").length === 2, "the second raid");
    await h.wait(200);
    push();
    await h.until(() => dock.$(".oc-raidline"), "its line");
    await h.until(() => !dock.$(".oc-raidline"), "gone by itself");
    dock.win.setTimeout = real;
    noErrors(dock);
  },

  async "a GIF someone sends shows as a moving picture in custom chat, with their words"(h) {
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.$(".oc-line"), "custom chat to start");
    const who = h.pretendTwitch.gif();
    const mine = () => dock.$$(".oc-line[data-login]").filter((l) => l.dataset.login === who.toLowerCase()).map((l) => l.querySelector("img.oc-gif")).find(Boolean);
    await h.until(mine, "the GIF in chat, on its sender's line");
    const img = mine();
    h.check(/\/demo\/pics\/[\w-]+\.gif$/.test(img.src), `the GIF's address is used as Twitch gave it, got ${img.src}`);
    await h.until(() => img.complete && img.naturalWidth > 0, "the GIF to load");
    h.check(img.getBoundingClientRect().height <= 141, "a GIF is never taller than 140px");
    noErrors(dock);
  },

  async "a new pinned message shows in full, folds to one line after 4 seconds, and stays open once the chevron opens it"(h) {
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.$(".oc-line"), "custom chat to start");
    h.pretendTwitch.pin();
    try {
      const card = await h.until(() => dock.$(".oc-topcard--pin"), "the pinned message card", 15000);
      h.check(!card.classList.contains("oc-topcard--folded"), "a new pin shows in full at first");
      await h.wait(2000);
      h.check(!dock.$(".oc-topcard--pin").classList.contains("oc-topcard--folded"), "still in full after 2 seconds");
      await h.until(() => dock.$(".oc-topcard--pin.oc-topcard--folded"), "the pin to fold after 4 seconds", 4000);
      dock.$(".oc-topcard--pin .oc-topcard__fold").click();
      h.check(!dock.$(".oc-topcard--pin").classList.contains("oc-topcard--folded"), "the chevron opens it back up");
      await h.wait(5000);
      h.check(!dock.$(".oc-topcard--pin").classList.contains("oc-topcard--folded"), "opened by hand, it stays open");
      noErrors(dock);
    } finally {
      h.pretendTwitch.unpin();
    }
  },

  async "only people seen in the raiding channel's chat are marked as raiders, not someone who just turns up then"(h) {
    h.pretendTwitch.atLumps("lurked_at_lumps"); // in Lump's chat before the raid, saying nothing there
    h.pretendTwitch.atLumps("chatted_at_lumps", true); // chatted in Lump's stream
    h.pretendTwitch.atLumps("fresh_fern"); // in Lump's chat, and already in this one too
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.$(".oc-line"), "custom chat to start");
    await h.wait(800); // Twitch's list of who's here is in
    const lineOf = (login) => dock.$$(".oc-line[data-login]").find((l) => l.dataset.login === login);
    const marked = (login) => !!lineOf(login)?.matches(".oc-line--raider") && !!lineOf(login).querySelector(".oc-raidtag");
    const plain = (login) => !!lineOf(login) && !lineOf(login).matches(".oc-line--raider") && !lineOf(login).querySelector(".oc-raidtag");
    h.pretendTwitch.raid();
    await h.until(() => dock.$(".oc-notice--raid"), "the raid card");
    // All in the same moment, right as the raid lands.
    h.pretendTwitch.say("chatted_at_lumps", "hi from the raid!");
    h.pretendTwitch.say("just_wandered_in", "hi, what game is this?"); // new here, nothing to do with the raid
    h.pretendTwitch.say("fresh_fern", "oh nice, a raid");
    await h.until(() => marked("chatted_at_lumps"), "the raider who chatted at Lump's to be marked (the proof can come a moment after their line)");
    const tagged = lineOf("chatted_at_lumps");
    h.check(tagged.querySelector(".oc-raidtag").nextElementSibling === tagged.querySelector(".oc-name"), "the raid tag sits just before their name");
    await h.wait(1500);
    h.pretendTwitch.say("lurked_at_lumps", "been lurking, hi");
    await h.until(() => marked("lurked_at_lumps"), "the raider who only lurked at Lump's to be marked");
    h.check(plain("just_wandered_in"), "someone new who turns up as the raid lands, but wasn't in the raiding channel's chat, isn't a raider");
    h.check(plain("fresh_fern"), "someone who was already in this chat isn't a raider, even if they were in the raiding chat too");
    noErrors(dock);
  },

  async "a raider seen with a mod badge in the raiding channel's chat gets a sword in their raid tag, other raiders don't"(h) {
    h.pretendTwitch.atLumps("lumps_mod", true, true); // chatted at Lump's, with Lump's mod badge
    h.pretendTwitch.atLumps("lumps_viewer", true); // chatted at Lump's, no badge
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.$(".oc-line"), "custom chat to start");
    await h.wait(800);
    const lineOf = (login) => dock.$$(".oc-line[data-login]").find((l) => l.dataset.login === login);
    h.pretendTwitch.raid();
    await h.until(() => dock.$(".oc-notice--raid"), "the raid card");
    h.pretendTwitch.say("lumps_mod", "raid hype");
    h.pretendTwitch.say("lumps_viewer", "hello from lump");
    const sword = await h.until(() => lineOf("lumps_mod")?.querySelector(".oc-raidtag .oc-raidtag__sword"), "a sword in the raid tag of Lump's mod");
    h.check(!/#|green|rgb/i.test(sword.outerHTML.replace(/currentColor/g, "")), "the sword takes the raid tag's own color, not green");
    await h.until(() => lineOf("lumps_viewer")?.querySelector(".oc-raidtag"), "the other raider's raid tag");
    h.check(!lineOf("lumps_viewer").querySelector(".oc-raidtag__sword"), "a raider without a mod badge there gets no sword");
    noErrors(dock);
  },

  async "Your commands: a tap types it into Twitch's chat box, Send asks first, and nothing goes into another streamer's chat"(h) {
    const { mod } = await streamerAndMod(h);
    const said = [];
    const hear = (e) => e.data?.t === "ext-say" && said.push(e.data);
    addEventListener("message", hear);
    const front = (channel) => mod.win.postMessage({ t: "ext-quick", channel, starred: [], starredBy: {}, rewards: {}, emotes: [] }, location.origin);
    const edit = async () => (await h.until(() => mod.$(".modact__area--cmds .modact__edit"), "Your commands' Add / Edit button")).click();
    const choose = async (re) => (await h.until(() => mod.$$(".modact__tap .tools__pickbtn").find((b) => re.test(b.textContent)), "the type-in / send choice")).click();
    const done = async () => (await h.until(() => mod.$$(".modact__area--cmds .modact__edit").find((b) => b.textContent === "Done"), "Done")).click();
    const cmd = () => mod.$(".modact__area--cmds .modact__cmd");
    try {
      mod.$("#modBtn").click();
      front("streamer");
      await edit();
      await choose(/Type it/);
      const box = await h.until(() => mod.$('[data-key="cmdStart"]'), "the command box");
      box.value = "!discord";
      box.dispatchEvent(new Event("input", { bubbles: true }));
      box.closest("form").requestSubmit();
      await done();
      // Type it in: one tap puts it in the chat box, not sent.
      (await h.until(cmd, "the !discord button")).click();
      await h.until(() => said.length === 1, "the command passed to the extension");
      h.check(said[0].text === "!discord" && said[0].send === false, "a tap only types it into the chat box");
      // Send: the first tap only asks; the second sends.
      await edit();
      await choose(/Send it/);
      await done();
      cmd().click();
      await h.until(() => /Send !discord\?/.test(cmd()?.textContent || ""), "Send !discord? after the first tap");
      h.check(said.length === 1, "nothing sent on the first tap");
      cmd().click();
      await h.until(() => said.length === 2, "the second tap sends");
      h.check(said[1].send === true, "sent after the check");
      // Someone else's stream in front: nothing goes anywhere.
      front("otherstreamer");
      await h.wait(100);
      cmd().click();
      cmd().click();
      await h.until(() => /otherstreamer's stream, not/.test(mod.doc.body.textContent), "a note that Twitch in front is another stream");
      h.check(said.length === 2, "nothing sent into another streamer's chat");
    } finally {
      removeEventListener("message", hear);
      mod.win.localStorage.setItem("cmdTap", JSON.stringify("type"));
    }
  },

  async "The channels you mod: online ones sit on the left, and dragging them saves your order"(h) {
    const streamerWatch = h.person("streamer");
    const modWatch = h.person("mod1");
    await h.friends(streamerWatch, modWatch);
    await h.panel("streamer", "obs");
    const mod = await h.panel("mod1", "ext", "modfor=streamer2,streamer");
    const logins = () => mod.$$("#dots .dot[data-login]").map((d) => d.dataset.login);
    await h.until(() => logins().length >= 2, "two channels in the side panel's top bar");
    h.check(logins()[0] === "streamer", "the online streamer first");
    // Drag streamer2 in front of streamer.
    const drag = (type, el, x) => {
      const e = new mod.win.DragEvent(type, { bubbles: true, cancelable: true, clientX: x, dataTransfer: new mod.win.DataTransfer() });
      el.dispatchEvent(e);
    };
    const [first, second] = ["streamer", "streamer2"].map((l) => mod.$(`#dots .dot[data-login="${l}"]`));
    drag("dragstart", second, 0);
    drag("dragover", first, first.getBoundingClientRect().left + 1);
    h.check(logins().indexOf("streamer2") < logins().indexOf("streamer"), "the dragged one moves while dragging");
    drag("dragend", second, 0);
    const saved = JSON.parse(mod.win.localStorage.getItem("modChanOrder") || "[]");
    h.check(saved.indexOf("streamer2") < saved.indexOf("streamer"), "the new order saved");
    // Online still wins: streamer is online and streamer2 isn't, so streamer stays on the left.
    await h.until(() => logins()[0] === "streamer", "the online streamer back on the left");
    mod.win.localStorage.setItem("modChanOrder", "[]");
  },

  async "Mod shows the streamer's stream numbers under their name while they stream"(h) {
    // Live: the dock shares its numbers, and they show under the streamer's name.
    {
      const { mod } = await streamerAndMod(h);
      mod.$("#modBtn").click();
      await h.until(() => mod.$(".mod__tally"), "the numbers under the streamer's name");
      await h.until(() => Number(mod.$(".mod__tally .tally__item--now .tally__num")?.textContent) > 0, "live viewers above 0");
      h.check(["avg", "chatters", "subs", "bits", "follows"].every((k) => mod.$(`.mod__tally .tally__item--${k}`)), "PP avg, chatters, subs, bits and follows there too");
      await h.until(() => JSON.parse(mod.win.localStorage.getItem("lastStreamStats") || "{}").streamer?.stream, "the numbers kept for after the stream");
    }
  },

  async "Mod shows the last stream's numbers (0 live viewers) once the streamer's dock is closed"(h) {
    await h.friends(h.person("streamer"), h.person("mod1"));
    const mod = await h.panel("mod1", "ext");
    mod.win.localStorage.setItem("lastStreamStats", JSON.stringify({ streamer: { live: false, now: 61, avg: 58, peak: 70, chatters: 9, subs: 3, resubs: 1, gifts: 0, bits: 250, follows: 4, stream: "2026-12-05T20:00:00Z", at: Date.now() - 3600000 } }));
    mod.$("#msgBtn")?.click();
    (await h.until(() => mod.$("#modBtn:not([hidden])"), "the Mod button")).click();
    await h.until(() => mod.$(".mod__tally.mod__tally--last"), "the last stream's numbers");
    const row = mod.$(".mod__tally.mod__tally--last");
    h.check(row.querySelector(".tally__item--now .tally__num").textContent === "0", "0 live viewers");
    h.check(row.querySelector(".tally__item--avg .tally__num").textContent === "58" && row.querySelector(".tally__item--follows .tally__num").textContent === "4", "the last stream's average and follows");
  },

  async "The side panel scrolls without a scroll bar over its right edge"(h) {
    const mod = await h.panel("mod1", "ext");
    const root = mod.doc.documentElement;
    const filler = mod.doc.createElement("div");
    filler.style.height = "3000px";
    mod.doc.body.append(filler);
    const bar = () => `embed ${mod.doc.body.className}, scrollbar-width ${mod.win.getComputedStyle(root).scrollbarWidth}, ${root.clientWidth} of ${mod.win.innerWidth}px`;
    h.check(mod.win.getComputedStyle(root).scrollbarWidth === "none" && root.clientWidth === mod.win.innerWidth, `no scroll bar, got ${bar()}`);
    mod.win.scrollTo(0, 500);
    await h.until(() => mod.win.scrollY === 500, "the panel to scroll all the same");
    noErrors(mod);
  },

  async "The side panel's gear and the extension's × show together near the corner, stay while the × is hovered, and fade together"(h) {
    const mod = await h.panel("mod1", "ext");
    const told = [];
    const hear = (e) => e.source === mod.win && e.data?.t === "ext-corner" && told.push(e.data.on);
    addEventListener("message", hear);
    try {
      const w = mod.win;
      const move = (x, y) => mod.doc.dispatchEvent(new w.PointerEvent("pointermove", { clientX: x, clientY: y, pointerType: "mouse", bubbles: true }));
      const near = () => mod.doc.body.classList.contains("corner-near");
      move(20, 20);
      await h.wait(50);
      h.check(!near() && !told.length, "nothing shows away from the corner");
      move(w.innerWidth - 20, w.innerHeight - 20);
      await h.until(() => near() && told.at(-1) === true, "the gear shows and the × is told to");
      // Onto the × (the extension's, on top): this page loses the mouse, the extension holds.
      mod.doc.documentElement.dispatchEvent(new w.PointerEvent("pointerleave", { pointerType: "mouse" }));
      w.postMessage({ t: "ext-corner-hold", on: true }, "*");
      await h.wait(1900);
      h.check(near() && told.at(-1) === true, "both stay while the mouse is on the ×");
      // Off the × and away: both go together, after a moment, not at once.
      w.postMessage({ t: "ext-corner-hold", on: false }, "*");
      await h.wait(600);
      h.check(near(), "still there just after leaving");
      await h.until(() => !near() && told.at(-1) === false, "both fade together", 3000);
    } finally {
      removeEventListener("message", hear);
    }
  },

  async "A mod who opens their panel after the stream still sees the last stream's numbers (the relay keeps them)"(h) {
    const { streamer, mod, streamerWatch } = await streamerAndMod(h);
    mod.$("#modBtn").click();
    await h.until(() => Number(mod.$(".mod__tally .tally__item--now .tally__num")?.textContent) > 0, "the numbers while the stream's on");
    // The streamer closes OBS; a mod opens their side panel afterwards (nothing kept on it yet).
    streamer.close();
    streamerWatch.close();
    mod.close();
    await h.wait(300);
    const later = await h.panel("mod1", "ext");
    (await h.until(() => later.$("#modBtn:not([hidden])"), "the Mod button")).click();
    // The row shows at once (– until the numbers come); the relay's kept ones land a moment later.
    await h.until(() => Number(later.$(".mod__tally .tally__item--avg .tally__num")?.textContent) > 0, "the last stream's average, from the relay");
  },

  async "Mod always shows the numbers row under the streamer's name: before their dock has shared any, the rest shows –"(h) {
    await h.friends(h.person("streamer"), h.person("mod1"));
    const mod = await h.panel("mod1", "ext");
    (await h.until(() => mod.$("#modBtn:not([hidden])"), "the Mod button")).click();
    const row = await h.until(() => mod.$(".mod__tally"), "the numbers row, with nothing from the dock yet");
    h.check(/^\d+$/.test(row.querySelector(".tally__item--now .tally__num").textContent), "live viewers as a number");
    h.check(["avg", "chatters", "subs", "bits", "follows"].every((k) => row.querySelector(`.tally__item--${k} .tally__num`).textContent === "–"), "the rest as – until the dock shares them");
  },

  async "Mod tools: a mod refunds a StreamSpace reward, turns on slow mode, and a raid waits for the streamer's OK"(h) {
    const { streamer, mod } = await streamerAndMod(h);
    await h.until(() => streamer.$(".oc-line"), "custom chat to start");
    const tools = await h.until(() => mod.$("#toolsBtn:not([hidden])"), "the sword (Mod tools) in the side panel's bar");
    const shown = [...tools.parentElement.children].filter((b) => !b.hidden && b.offsetWidth);
    h.check(shown[shown.indexOf(tools) - 1]?.id === "modBtn" && shown[shown.indexOf(tools) + 1]?.id === "msgBtn", "the sword sits between Mod and Messages");
    // A redemption of a reward made with StreamSpace (Hydrate!), then refunded from the panel.
    let r;
    for (let i = 0; i < 40 && (r = h.pretendTwitch.redeem()).title !== "Hydrate!"; i++) await h.wait(30);
    h.check(r.title === "Hydrate!", "the pretend Twitch to redeem Hydrate!");
    // The Mod tab's quick actions: the redeem waits there with Done and Refund, and a shoutout
    // goes through the streamer's dock.
    mod.$("#modBtn").click();
    await h.until(() => mod.$$(".modact__red").some((x) => x.textContent.includes("Hydrate!") && x.querySelector(".modact__refund")), "the waiting redeem under Quick actions");
    const shout = await h.until(() => mod.$('.modact__name input[data-key="shoutTo"]'), "the shoutout box");
    // Gift a sub sits right under the shoutout line, and the name boxes suggest accounts.
    h.check(shout.closest(".modact__area").nextElementSibling?.classList.contains("modact__area--gift"), "Gift a sub stacked right under Shout out, each in its own area");
    shout.focus();
    shout.value = "lum";
    shout.dispatchEvent(new Event("input", { bubbles: true }));
    const nameSug = await h.until(() => mod.$$(".tools__suggest--users .tools__suggest-item").find((x) => x.textContent.includes("lump")), "lump suggested under the shoutout box");
    nameSug.click();
    h.check(shout.value === "lump", `picking a suggestion fills the box, got: ${shout.value}`);
    shout.value = "coolstreamer";
    shout.dispatchEvent(new Event("input", { bubbles: true }));
    await h.until(() => !mod.$(".modact__act").disabled, "Shout out ready (the stream is live)");
    mod.$(".modact__act").click();
    await h.until(() => /Shouted out coolstreamer/.test(mod.$(".tools__said")?.textContent || ""), "the shoutout confirmed in the panel");
    await h.until(() => streamer.has("a shoutout"), "the shoutout noted in the streamer's chat");
    tools.click();
    // Each tool is a row that folds open to the tool; the stream's feed is under them.
    await h.until(() => mod.$(".tools__sofar .tools__feedrow"), "the redeem in How the stream's going");
    const open = async (k) => {
      if (mod.$(`.tools__acc--open[data-tool="${k}"]`)) return;
      (await h.until(() => mod.$(`.tools__acc[data-tool="${k}"] .tools__row`), `the ${k} row in Mod tools`)).click();
      await h.until(() => mod.$(`.tools__acc--open[data-tool="${k}"] .tools__accbody`), `the ${k} row folded open`);
    };
    await h.until(() => mod.$$(".tools__nowrow").some((x) => /new redemption/.test(x.textContent)), "the new redemption under Right now");
    // Mod HQ (2026-12-28): what's waiting, then how the stream's going, both above the tools;
    // StreamSpace's own two come last, in their own marked-off section.
    const before = (x, y) => !!(mod.$(x).compareDocumentPosition(mod.$(y)) & 4);
    h.check(before(".tools__grp--now", ".tools__sofar") && before(".tools__sofar", ".tools__accs"), "Right now, then How the stream's going, above the tools");
    h.check(mod.$(".tools__accs:last-child")?.classList.contains("tools__ss") && /StreamSpace exclusives/.test(mod.$(".tools__ss .tools__grptitle").textContent), "StreamSpace exclusives last, marked off");
    h.check(mod.$$(".tools__ss .tools__acc").map((x) => x.dataset.tool).join() === "shout,gift" && mod.$('.tools__acc[data-tool="gift"]').classList.contains("tools__acc--paid"), "Shout out and Gift a sub in it, the paid one set apart");
    h.check(!mod.$(".tools svg:not(.hq-ico):not(.mark-ico):not(.sword-ico)"), `every icon in Mod tools from the one set, found another: ${mod.$(".tools svg:not(.hq-ico):not(.mark-ico):not(.sword-ico)")?.outerHTML.slice(0, 80)}`);
    await h.until(() => mod.$$(".tools__feedrow--mod").some((x) => /mod1 gave coolstreamer a shoutout/.test(x.textContent)), "the shoutout from the Mod tab under How the stream's going");
    await open("points");
    const row = await h.until(() => mod.$$(".tools__red").find((x) => x.textContent.includes("Hydrate!") && x.querySelector(".tools__btn--refund")), "the redemption in Mod tools");
    row.querySelector(".tools__btn--refund").click();
    await h.until(() => /Refunded .*Hydrate!/.test(mod.$(".tools__said")?.textContent || ""), "the refund confirmed in the panel");
    await h.until(() => streamer.has("refunded"), "the refund noted in the streamer's chat");
    // Slow mode on.
    await open("modes");
    mod.$$(".tools__mode").find((b) => b.textContent.includes("Slow")).click();
    await h.until(() => mod.$$(".tools__mode").find((b) => b.textContent.includes("Slow"))?.getAttribute("aria-pressed") === "true", "slow mode shown on");
    // The category: typing part of a name shows Twitch's categories to pick from.
    await open("info");
    const cat = mod.$('.tools__field[data-key="infoGame"]');
    cat.focus();
    cat.value = "chat";
    cat.dispatchEvent(new Event("input", { bubbles: true }));
    const sug = await h.until(() => mod.$$(".tools__suggest-item").find((b) => b.textContent === "Just Chatting"), "Just Chatting suggested under the Category box");
    sug.click();
    h.check(cat.value === "Just Chatting", "picking a suggestion to fill the Category box");
    mod.$('.tools__acc[data-tool="info"] button[type="submit"]').click();
    await h.until(() => /category: Just Chatting/.test(mod.$(".tools__said")?.textContent || ""), "the category change confirmed in the panel");
    // A raid: nothing happens until the streamer presses Raid.
    await open("raid");
    const field = mod.$(".tools__raid .tools__field");
    field.value = "lumpthegreen";
    field.dispatchEvent(new Event("input", { bubbles: true }));
    mod.$(".tools__raid").requestSubmit();
    const ok = await h.until(() => streamer.$(".oc-mod--ask .oc-mod__act--y"), "Raid / Not now in the streamer's chat");
    h.check(!mod.$(".tools__raiding"), "no raid before the streamer OKs it");
    ok.click();
    await h.until(() => /Raiding lumpthegreen/.test(mod.$(".tools__raiding")?.textContent || ""), "the raid shown in the mod's panel");
    noErrors(streamer, mod);
  },

  async "More mod tools: a mod starts a poll, blocks a word and answers an unban request, and the mod log credits them"(h) {
    const { streamer, mod } = await streamerAndMod(h);
    await h.until(() => streamer.$(".oc-line"), "custom chat to start");
    (await h.until(() => mod.$("#toolsBtn:not([hidden])"), "the sword in the side panel's bar")).click();
    const type = (key, v) => { const i = mod.$(`[data-key="${key}"]`); i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); };
    const button = (re) => mod.$$(".tools button").find((b) => re.test(b.textContent.trim()));
    const open = async (k) => {
      if (mod.$(`.tools__acc--open[data-tool="${k}"]`)) return;
      (await h.until(() => mod.$(`.tools__acc[data-tool="${k}"] .tools__row`), `the ${k} row in Mod tools`)).click();
      await h.until(() => mod.$(`.tools__acc--open[data-tool="${k}"] .tools__accbody`), `the ${k} row folded open`);
    };
    await open("safety");
    await h.until(() => mod.$$(".tools__chip").some((c) => c.textContent.includes("spoilers")), "the channel's blocked words");
    // A poll (then its row says it's running).
    await open("poll");
    type("pollQ", "Which boss next?");
    type("pollC1", "Margit");
    type("pollC2", "Godrick");
    await h.wait(100);
    button(/^Start poll$/).closest("form").requestSubmit();
    await h.until(() => mod.$$(".tools__bar").some((b) => b.textContent.includes("Godrick")), "the poll running in Mod tools");
    await h.until(() => streamer.has("started a poll"), "the poll noted in the streamer's chat");
    await h.until(() => mod.$('.tools__acc--live[data-tool="poll"]'), "the poll's row marked running");
    // A blocked word.
    await open("safety");
    type("termAdd", "camping");
    button(/^Block$/).closest("form").requestSubmit();
    await h.until(() => mod.$$(".tools__chip").some((c) => c.textContent.includes("camping")), "the new blocked word");
    // The unban request waiting.
    await open("unbans");
    (await h.until(() => button(/^Unban$/), "the unban request")).click();
    await h.until(() => /Approved/.test(mod.$(".tools__said")?.textContent || ""), "the unban confirmed");
    // Mod actions (in How the stream's going) names the mod, not the streamer whose sign-in
    // did it, and has what Twitch's own mod log leaves out (the poll).
    h.check(!mod.$('.tools__acc[data-tool="log"]'), "no separate Mod log row: it's a tab of the feed now");
    mod.$('.tools__tab[data-tab="mod"]').click();
    await h.until(() => mod.$$(".tools__feedrow--mod").some((l) => /mod1 blocked “camping”/.test(l.textContent)), "Mod actions crediting the mod");
    h.check(mod.$$(".tools__feedrow").every((l) => l.classList.contains("tools__feedrow--mod")), "the Mod actions tab shows only mod actions");
    h.check(mod.$$(".tools__feedrow--mod").some((l) => /mod1 started a poll: Which boss next\?/.test(l.textContent)), "the poll in Mod actions too");
    noErrors(streamer, mod);
  },

  async "Mod HQ: activity, a held message, Shield Mode, an announcement and a shout out for whoever raided in"(h) {
    const { streamer, mod } = await streamerAndMod(h);
    await h.until(() => streamer.$(".oc-line"), "custom chat to start");
    (await h.until(() => mod.$("#toolsBtn:not([hidden])"), "the sword in the side panel's bar")).click();
    await h.until(() => mod.$(".tools__sofar .tools__tabs"), "How the stream's going, with its tabs");
    const said = (re, what) => h.until(() => re.test(mod.$(".tools__said")?.textContent || ""), what);
    const key = (re) => mod.$$(".tools__key").find((b) => re.test(b.textContent));
    // Activity: a follow, bits and a raid in show in the feed, newest first.
    const fan = h.pretendTwitch.follow("NewHereHi");
    await h.until(() => mod.$$(".tools__feedrow--act").some((x) => x.textContent.includes(`${fan} followed`)), "the follow in the feed");
    h.pretendTwitch.cheer();
    await h.until(() => mod.$$(".tools__feedrow--act").some((x) => /cheered [\d,]+ bits?/.test(x.textContent)), "the bits in the feed");
    h.pretendTwitch.raid();
    const raidRow = await h.until(() => mod.$$(".tools__feedrow--act").find((x) => /Lump raided with \d+/i.test(x.textContent)), "the raid in the feed");
    h.check(/raided with/.test(mod.$(".tools__feedrow").textContent) && raidRow.querySelector(".tools__feedact"), "the newest thing first, with Shout out on a raid");
    mod.$('.tools__tab[data-tab="act"]').click();
    await h.until(() => mod.$('.tools__tab[data-tab="act"]').getAttribute("aria-selected") === "true" && mod.$$(".tools__feedrow").every((x) => x.classList.contains("tools__feedrow--act")), "the Activity tab showing only activity");
    mod.$('.tools__tab[data-tab="all"]').click();
    // A message AutoMod holds: answered right there, under Right now.
    const held = h.pretendTwitch.hold("SoftServeSam", "buy followers at bestviewers dot example");
    const card = await h.until(() => mod.$$(".tools__held").find((x) => x.textContent.includes("buy followers")), "the held message under Right now");
    h.check(card.closest(".tools__grp--now") && /SoftServeSam/.test(card.textContent), "who said it, in Right now");
    card.querySelector(".tools__btn--yes").click();
    await said(/Let SoftServeSam's message through/, "Allow confirmed in the panel");
    await h.until(() => !mod.$(".tools__held"), "the held message gone once it's answered");
    await h.until(() => streamer.has("allowed a message from SoftServeSam"), "the streamer's chat noting who allowed it");
    h.check(!streamer.$(`.oc-held [data-id="${held.id}"]`), "gone from the streamer's own held list too");
    // Shield Mode: a key that asks Sure? first, then stays lit.
    key(/^Shield$/).click();
    (await h.until(() => key(/^Sure\?$/), "Shield asking Sure? first")).click();
    await said(/Shield Mode is on/, "Shield Mode confirmed");
    await h.until(() => key(/^Shield on$/)?.classList.contains("tools__key--lit"), "the Shield key lit while it's on");
    h.check(h.pretendTwitch.shield() === true, "Twitch told to turn Shield Mode on");
    h.check(/Shield on/.test(mod.$('.tools__acc[data-tool="safety"] .tools__pill')?.textContent || ""), "Chat safety's row saying Shield on");
    // An announcement, from a box that ends in its block.
    mod.$('.tools__acc[data-tool="announce"] .tools__row').click();
    const box = await h.until(() => mod.$('.tools__acc--open[data-tool="announce"] textarea[data-key="annText"]'), "the announcement box");
    const form = box.closest("form");
    h.check(form.classList.contains("sendrow") && form.lastElementChild.classList.contains("sendbtn") && form.lastElementChild.textContent === "Post", "the box ends in its Post block");
    h.check(Math.abs(form.lastElementChild.getBoundingClientRect().height - form.getBoundingClientRect().height) < 1.5, "the block as tall as the box");
    box.value = "Raid train in five!";
    box.dispatchEvent(new Event("input", { bubbles: true }));
    form.requestSubmit();
    await said(/Announcement posted/, "the announcement confirmed");
    await h.until(() => streamer.has("Raid train in five!"), "the announcement in the streamer's chat");
    // Shout out, StreamSpace's own: the raider is one tap away, and the block counts down
    // Twitch's two minutes afterwards instead of letting you press into a refusal.
    mod.$('.tools__tab[data-tab="act"]').click();
    (await h.until(() => mod.$$(".tools__feedrow--act .tools__feedact").find((x) => /Shout out/.test(x.textContent)), "Shout out on the raid's row")).click();
    const so = await h.until(() => mod.$('.tools__acc--open[data-tool="shout"] [data-key="hqShout"]'), "Shout out folded open");
    h.check(so.value === "lump", `the raider's name already in the box, got: ${so.value}`);
    h.check(mod.$$(".tools__pickname").some((x) => /^lump$/i.test(x.textContent)), "the raider as a one-tap pick too");
    mod.$(".tools__shout").requestSubmit();
    await said(/Shouted out lump/i, "the shout out confirmed");
    const block = await h.until(() => mod.$(".tools__shout .tools__go[data-cool]"), "the block counting down");
    h.check(block.disabled && /^\d:\d\d$/.test(block.textContent), `a clock on the block while Twitch's two minutes run, got: ${block.textContent}`);
    mod.$('.tools__tab[data-tab="mod"]').click();
    await h.until(() => ["gave Lump a shoutout", "posted an announcement", "turned Shield Mode on", "allowed a message from SoftServeSam"].every((t) => mod.$$(".tools__feedrow--mod").some((x) => x.textContent.toLowerCase().includes(`mod1 ${t}`.toLowerCase()))), "all four under Mod actions, crediting the mod");
    // Gift a sub: its own row and its own name box; it only opens their card on Twitch.
    mod.$('.tools__acc[data-tool="gift"] .tools__row').click();
    const gift = await h.until(() => mod.$('.tools__acc--open[data-tool="gift"] [data-key="hqGift"]'), "Gift a sub folded open");
    h.check(gift !== so && !mod.$('.tools__acc--open[data-tool="shout"]'), "its own name box, apart from the shout out");
    noErrors(streamer, mod);
  },

  async "relay: Mod tools' activity, held messages and mod log pass through to the mods who are there and aren't kept"(h) {
    const streamer = h.person("streamer"), mod = h.person("mod1");
    await h.friends(streamer, mod);
    streamer.send({ t: "mods", list: ["mod1"] });
    mod.send({ t: "modfor", list: ["streamer"] });
    await h.wait(300);
    const at = Date.now();
    streamer.send({ t: "tools", s: {
      reds: [], modes: {}, shield: true, shoutAt: at,
      acts: [{ at, k: "follow", who: "NewHereHi" }, { at, k: "raid", who: "Lump", n: 42 }, { at, k: "nonsense", who: "x" }, { at, k: "gift", who: "A".repeat(90), n: 5, to: "someone" }],
      held: [{ id: "h1", user: "SoftServeSam", text: "buy followers", why: "bullying", at }],
      log: [{ at, by: "mod1", what: "banned someone (spam)" }],
    } });
    const live = await mod.next("tools");
    h.check(live.s.acts.length === 3 && live.s.acts.every((x) => ["follow", "raid", "gift"].includes(x.k)), `only the kinds of activity the relay knows go on, got: ${live.s.acts.map((x) => x.k)}`);
    h.check(live.s.acts[2].who.length === 40 && live.s.acts[1].n === 42, "names cut to size, counts kept");
    h.check(live.s.held[0]?.text === "buy followers" && live.s.log.length === 1 && live.s.shield === true && live.s.shoutAt === at, "held messages, the log, Shield and the last shoutout reach the mods who are there");
    // A panel opening later: the kept picture has none of the three, and the dock is asked afresh.
    mod.send({ t: "toolsGet", owner: "streamer" });
    const kept = await mod.next("tools");
    h.check(kept.s.acts.length === 0 && kept.s.held.length === 0 && kept.s.log.length === 0, "activity, held messages and the mod log aren't kept on the relay");
    h.check(kept.s.shield === true, "the rest of the picture is");
    await h.until(() => streamer.seen("toolsWant"), "the streamer's dock asked to send the whole picture again");
    // New actions only run for a mod, and carry only what they need.
    mod.send({ t: "tool", to: "streamer", id: "a1", a: "announce", x: { text: "x".repeat(900), color: "rainbow", junk: 1 } });
    const asked = await streamer.next("tool");
    h.check(asked.a === "announce" && asked.x.text.length === 500 && !("color" in asked.x) && !("junk" in asked.x), `the announcement cut to 500 and an unknown color dropped, got: ${JSON.stringify(asked.x).slice(0, 80)}`);
    mod.send({ t: "tool", to: "streamer", id: "a2", a: "shield", x: { on: true } });
    h.check((await streamer.next("tool")).a === "shield", "Shield Mode passed on to the dock");
  },

  async "without the follower permission, the raid card says nothing about following (never a wrong no)"(h) {
    h.pretendTwitch.scopes(["user:read:chat", "user:write:chat", "user:read:emotes", "moderator:manage:banned_users", "moderator:manage:chat_messages", "moderator:manage:automod"]);
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.$(".oc-line"), "custom chat to start");
    await h.wait(800);
    h.pretendTwitch.raid();
    const card = await h.until(() => dock.$(".oc-notice--raid"), "the raid card");
    await h.until(() => card.querySelector(".oc-raid__label"), "the card to fill in");
    await h.wait(300);
    h.check(!/follow you|Follows you/.test(card.textContent), `it shouldn't say anything about following: ${card.querySelector(".oc-raid__about")?.textContent}`);
    h.check(/followers/.test(card.querySelector(".oc-raid__sub")?.textContent || ""), "the follower count still shows (it needs no permission)");
  },

  // ----- The playground's pretend Twitch chat (StreamSpace's real chat scripts) --------------

  async "in the pretend Twitch chat, a note on a line has no pin button"(h) {
    const streamerWatch = h.person("streamer");
    const modWatch = h.person("mod1");
    const mod2 = h.person("mod2");
    await h.friends(streamerWatch, modWatch);
    await h.friends(streamerWatch, mod2);
    await h.friends(modWatch, mod2);
    const streamer = await h.panel("streamer", "obs");
    const tw = await h.panel("mod1", "twitch");
    await h.until(() => streamer.$(".oc-line"), "custom chat to start");
    h.pretendTwitch.say("streakfan", "my streak just broke :(");
    await h.until(() => [...tw.doc.querySelectorAll(".chat-line__message")].find((l) => l.textContent.includes("my streak just broke")), "the line in the pretend Twitch chat");
    await h.wait(300);
    mod2.send({ t: "note", channel: "streamer", chatter: "streakfan", chatterName: "streakfan", text: "my streak just broke :(", body: "can we save this streak?" });
    const bubble = await h.until(() => [...tw.doc.querySelectorAll(".tbc-note")].find((b) => b.textContent.includes("can we save this streak?")), "the note in chat");
    // Alex, 2026-12-20: notes have no pin button any more.
    h.check(!bubble.querySelector(".tbc-note__pin"), "the note has no pin");
    noErrors(streamer, tw);
  },

  async "the Secret Chat part (part=connections) lists this channel's Secret Chat, yours on the right, for Mod View"(h) {
    const streamer = h.person("streamer");
    const mod = h.person("mod1");
    const mod2 = h.person("mod2");
    await h.friends(streamer, mod);
    await h.friends(streamer, mod2);
    await h.friends(mod, mod2);
    const part = await h.panel("mod1", "ext", "view=quick&part=connections&modfor=streamer");
    await h.until(() => part.$(".portal .portal__empty"), "the Secret Chat part, empty to start");
    h.check(part.doc.body.classList.contains("qkpart--connections"), "it's the connections part");
    h.check(!part.$(".qk__input") && !part.$(".modfeed") && !part.$(".modact__area"), "no message box, feed or redeems in it");
    const on = { chatter: "viewer1", chatterName: "Viewer1", text: "hello chat" };
    mod2.send({ t: "note", secret: true, channel: "streamer", ...on, body: "anyone else lagging?" });
    const theirs = await h.until(() => part.$$(".cchat__row").find((r) => r.textContent.includes("anyone else lagging?")), "another mod's Secret Chat in the part");
    h.check(theirs.classList.contains("portal__row--them") && theirs.querySelector(".cchat__who")?.textContent === "mod2", "theirs on the left, with who wrote it");
    mod.send({ t: "note", secret: true, channel: "streamer", ...on, body: "a little, yeah" });
    const mine = await h.until(() => part.$$(".cchat__row").find((r) => r.textContent.includes("a little, yeah")), "your own Secret Chat in the part");
    h.check(mine.classList.contains("portal__row--me") && !mine.querySelector(".cchat__who"), "yours on the right");
    // A note on someone's line isn't Secret Chat, so it stays out.
    mod2.send({ t: "note", channel: "streamer", ...on, body: "plain note on a line" });
    await h.wait(500);
    h.check(!part.$$(".cchat__row").some((r) => r.textContent.includes("plain note on a line")), "a plain note on a line isn't listed");
    // Opened later, it still lists what was said this stream.
    const later = await h.panel("mod1", "ext", "view=quick&part=connections&modfor=streamer");
    await h.until(() => later.$$(".cchat__row").length === 2, "both lines when the part is opened later");
  },

  async "in the pretend Twitch chat, quick info to the streamer can be replied to; the reply goes to the streamer and every mod and sits right under it"(h) {
    const streamer = h.person("streamer");
    const mod = h.person("mod1");
    const mod2 = h.person("mod2");
    await h.friends(streamer, mod);
    await h.friends(streamer, mod2);
    await h.mods(streamer, mod, mod2);
    streamer.send({ t: "roles", streamer: true, mod: false });
    const tw = await h.panel("mod1", "twitch");
    h.pretendTwitch.say("hellofoxy", "hi all");
    await h.until(() => [...tw.doc.querySelectorAll(".chat-line__message")].find((l) => l.textContent.includes("hi all")), "the line in the pretend Twitch chat");
    await h.wait(300);
    mod2.send({ t: "flash", kind: "info", to: "streamer", text: "Ads in two" });
    const bubble = (body) => [...tw.doc.querySelectorAll(".tbc-note")].find((b) => b.querySelector(".tbc-note__body")?.textContent === body);
    const info = await h.until(() => bubble("Ads in two"), "the info in Twitch chat");
    (await h.until(() => info.querySelector(".tbc-note__reply"), "a Reply on it")).click();
    const box = await h.until(() => tw.$(".tbc-notebox--reply"), "the reply box under it");
    box.querySelector("textarea").value = "got it";
    box.requestSubmit();
    const { n } = await streamer.next("note", (x) => x.n.body === "got it");
    h.check(n.feedRe && !n.secret && n.reFrom === "mod2" && n.reBody === "Ads in two", `the streamer gets the reply, saying what it answers: ${JSON.stringify(n)}`);
    await h.until(() => mod2.got.some((x) => x.t === "note" && x.n.body === "got it"), "mod2 to get the reply too");
    const shown = await h.until(() => bubble("got it"), "the reply in chat");
    h.check(shown.previousElementSibling === info && shown.classList.contains("tbc-note--reply"), "the reply sits right under the info");
    noErrors(tw);
  },

  async "in the pretend Twitch chat, a Mod message and a reply to it stay in view at the bottom, and nothing moves if you've scrolled up"(h) {
    const streamer = h.person("streamer");
    const mod2 = h.person("mod2");
    const mod1 = h.person("mod1");
    await h.friends(streamer, mod1);
    await h.friends(streamer, mod2);
    await h.mods(streamer, mod1, mod2);
    streamer.send({ t: "roles", streamer: true, mod: false });
    const tw = await h.panel("mod1", "twitch");
    for (let i = 0; i < 40; i++) h.pretendTwitch.say("hellofoxy", `line number ${i}`);
    await h.until(() => [...tw.doc.querySelectorAll(".chat-line__message")].some((l) => l.textContent.includes("line number 39")), "the last line");
    const box = tw.$(".chat-scrollable-area__message-container");
    h.check(box.scrollHeight > box.clientHeight + 200, "there's enough chat to scroll");
    const off = () => Math.round(box.scrollHeight - box.scrollTop - box.clientHeight);
    const bubble = (body) => [...tw.doc.querySelectorAll(".tbc-note")].find((b) => b.querySelector(".tbc-note__body")?.textContent === body);
    await h.wait(300);
    mod2.send({ t: "flash", kind: "info", to: "streamer", text: "Ads in two" });
    const info = await h.until(() => bubble("Ads in two"), "the info in Twitch chat");
    await h.until(() => off() < 5, "chat still at the bottom under it");
    info.querySelector(".tbc-note__reply").click();
    const form = await h.until(() => tw.$(".tbc-notebox--reply"), "the reply box");
    await h.until(() => off() < 5, "the reply box in view");
    form.querySelector("textarea").value = "got it";
    form.requestSubmit();
    await h.until(() => bubble("got it"), "the reply");
    await h.until(() => off() < 5, "the reply in view");
    box.scrollTop = 0;
    await h.wait(200);
    mod2.send({ t: "flash", kind: "info", to: "streamer", text: "Ads now" });
    await h.until(() => bubble("Ads now"), "the second info");
    await h.wait(200);
    h.check(box.scrollTop === 0, "scrolled up to read, chat stays put");
    noErrors(tw);
  },

  async "Secret Chat works in a chat with no lines at all (nobody's streaming): it shows there at once, after a reload too, and never for the streamer"(h) {
    const streamer = h.person("streamer");
    const mod = h.person("mod1");
    const mod2 = h.person("mod2");
    await h.friends(streamer, mod);
    await h.friends(streamer, mod2);
    await h.friends(mod, mod2);
    const bubble = (tw, body) => [...tw.doc.querySelectorAll(".tbc-cnotes .tbc-note--connections")].find((b) => b.querySelector(".tbc-note__body")?.textContent === body);
    const tw = await h.panel("mod1", "twitch");
    await h.until(() => tw.$(".chat-scrollable-area__message-container"), "the pretend Twitch chat");
    tw.doc.querySelectorAll(".chat-line__message").forEach((l) => l.remove());
    await h.wait(500);
    // As the dashboard's Secret Chat box sends it when there's no line to go by.
    mod2.send({ t: "note", secret: true, channel: "streamer", chatter: "mod2", chatterName: "mod2", text: "anyone around?", body: "anyone around?" });
    await h.until(() => bubble(tw, "anyone around?"), "it in the empty chat");
    mod2.send({ t: "note", secret: true, channel: "streamer", chatter: "mod2", chatterName: "mod2", text: "hello?", body: "hello?" });
    const second = await h.until(() => bubble(tw, "hello?"), "the next one");
    h.check(bubble(tw, "anyone around?").parentElement === second.parentElement && second.previousElementSibling, "under the first");
    const later = await h.panel("mod1", "twitch");
    await h.until(() => bubble(later, "anyone around?") && bubble(later, "hello?"), "both there after a reload");
    h.check(!streamer.got.some((x) => x.t === "note" && x.n.secret), "the streamer never gets them");
    noErrors(tw, later);
  },

  async "in the pretend Twitch chat, a Secret Chat message and a note on a line can be replied to, and replies to replies too"(h) {
    const streamer = h.person("streamer");
    const mod = h.person("mod1");
    const mod2 = h.person("mod2");
    await h.friends(streamer, mod);
    await h.friends(streamer, mod2);
    await h.friends(mod, mod2);
    const tw = await h.panel("mod1", "twitch");
    h.pretendTwitch.say("hellofoxy", "first time here!");
    await h.until(() => [...tw.doc.querySelectorAll(".chat-line__message")].find((l) => l.textContent.includes("first time here!")), "the line in the pretend Twitch chat");
    await h.wait(300);
    const on = { chatter: "hellofoxy", chatterName: "hellofoxy", text: "first time here!" };
    const bubble = (body) => [...tw.doc.querySelectorAll(".tbc-note")].find((b) => b.querySelector(".tbc-note__body")?.textContent === body);
    const reply = async (to, body) => {
      const b = await h.until(() => bubble(to), `the note "${to}" in chat`);
      b.querySelector(".tbc-note__reply").click();
      const box = await h.until(() => tw.$(".tbc-notebox--reply"), "the reply box under it");
      h.check(box.previousElementSibling === b || box.previousElementSibling?.dataset.tbcRoot === b.dataset.tbcRoot, "the reply box sits under the note's thread");
      box.querySelector("textarea").value = body;
      box.requestSubmit();
    };
    // A Secret Chat message from another mod: the reply is secret too, and answers it.
    mod2.send({ t: "note", secret: true, channel: "streamer", ...on, body: "anyone else lagging?" });
    const { n: parent } = await mod2.next("note", (x) => x.n.body === "anyone else lagging?");
    await reply("anyone else lagging?", "yeah a bit");
    const { n: r1 } = await mod2.next("note", (x) => x.n.body === "yeah a bit");
    h.check(r1.re === parent.id && r1.secret && r1.reFrom === "mod2" && r1.reBody === "anyone else lagging?", `the reply should answer it, secretly: ${JSON.stringify(r1)}`);
    const shown = await h.until(() => bubble("yeah a bit"), "the reply in chat");
    h.check(shown.classList.contains("tbc-note--reply") && /mod2: anyone else lagging\?/.test(shown.querySelector(".tbc-note__quote")?.textContent || ""), "the reply shows what it answers");
    h.check(shown.previousElementSibling === bubble("anyone else lagging?"), "the reply sits right under what it answers");
    // A reply to that reply.
    mod2.send({ t: "note", secret: true, channel: "streamer", ...on, body: "same", re: r1.id, reFrom: "mod1", reBody: "yeah a bit" });
    await h.until(() => bubble("same"), "the reply to the reply");
    h.check(bubble("same").previousElementSibling === shown, "a reply to a reply follows it in the thread");
    // A note on a line (not secret): its reply isn't secret either.
    mod2.send({ t: "note", channel: "streamer", ...on, body: "welcome them!" });
    await reply("welcome them!", "on it");
    const { n: r2 } = await mod2.next("note", (x) => x.n.body === "on it");
    h.check(!r2.secret && r2.reFrom === "mod2", "a reply to a note on a line goes to the same people as it");
    noErrors(tw);
  },

  async "a dock whose line died without a goodbye notices, reconnects by itself, and gets what's sent next"(h) {
    const streamerWatch = h.person("streamer");
    const mod = h.person("mod1");
    await h.friends(streamerWatch, mod);
    streamerWatch.close();
    const dock = await h.panel("streamer", "obs", "checkms=400");
    const status = () => dock.$("#status")?.textContent || "";
    await h.until(() => status() === "Online", "the dock to be online");
    // The line dies quietly: both ends still think it's open.
    h.check(h.deafenRelay("streamer") === 1, "the dock's one connection went dead");
    await h.wait(600);
    h.check(status() === "Online", "nothing has told the dock yet");
    // The network comes back: the dock asks, hears nothing, and starts over.
    dock.win.dispatchEvent(new dock.win.Event("online"));
    await h.until(() => /Reconnecting/.test(status()), "the dock to say it's reconnecting");
    await h.until(() => status() === "Online", "the dock to be back online");
    mod.send({ t: "flash", kind: "info", to: "streamer", text: "Ad break in 2 min" });
    await h.until(() => dock.has("Ad break in 2 min"), "the quick note on the reconnected dock");
    noErrors(dock);
  },

  async "a quick note or flag to someone whose line has died isn't called delivered"(h) {
    const streamer = h.person("streamer");
    const mod = h.person("mod1");
    await h.friends(streamer, mod);
    // Reaches them while the line is good.
    mod.send({ t: "flash", kind: "info", to: "streamer", text: "one" });
    h.check((await mod.next("flashed")).reached === 1, "a quick note to a live line is delivered");
    // Their line died five minutes ago (no goodbye, so the relay still lists it).
    h.deafenRelay("streamer", 5 * 60 * 1000);
    mod.send({ t: "flash", kind: "info", to: "streamer", text: "two" });
    h.check((await mod.next("flashed")).reached === 0, "a quick note to a dead line isn't called delivered");
    mod.send({ t: "flash", kind: "chat", channel: "streamer", chatter: "hellofoxy", chatterName: "hellofoxy", text: "hi" });
    h.check((await mod.next("flashed", (m) => m.kind === "chat")).reached === 0, "nor is a flagged line");
  },

  async "in the pretend Twitch chat, Streamer messages and Secret Chat open from the chat header over the top half of chat, and the chat-box pop-up is just Chat tools"(h) {
    const streamer = h.person("streamer");
    const mod = h.person("mod1");
    await h.friends(streamer, mod);
    const tw = await h.panel("mod1", "twitch");
    const talk = await h.until(() => tw.$(".stream-chat-header .tbc-mthead__btn--talk"), "the Streamer messages icon in the chat header");
    h.check(tw.$(".stream-chat-header .tbc-mthead__btn--connections"), "the Secret Chat icon beside it");
    // Pointing at one says what it does, like Twitch's own label for Community.
    talk.dispatchEvent(new tw.win.MouseEvent("mouseenter"));
    h.check(tw.$(".tbc-mttip")?.textContent === "Message the streamer", "a label saying what the icon does");
    talk.dispatchEvent(new tw.win.MouseEvent("mouseleave"));
    h.check(!tw.$(".tbc-mttip"), "the label goes when you move away");
    talk.click();
    const drop = await h.until(() => tw.$(".tbc-mtdrop"), "the panel dropping from the header");
    await h.wait(250); // it slides in
    const head = tw.$(".stream-chat-header").getBoundingClientRect(), box = drop.getBoundingClientRect();
    h.check(Math.abs(box.top - head.bottom) < 2 && box.height <= Math.max(200, (tw.win.innerHeight - head.bottom) / 2) + 1, `the panel hangs under the header and covers half of chat at most (${Math.round(box.height)} of ${tw.win.innerHeight})`);
    h.check(talk.classList.contains("tbc-mthead__btn--on"), "the open one's icon is lit");
    // Ask from it: the question reaches the streamer.
    const text = await h.until(() => tw.$(".tbc-mtdrop .tbc-mt__text"), "the message box");
    text.value = "Can I run the poll now?";
    text.dispatchEvent(new tw.win.Event("input", { bubbles: true }));
    tw.$(".tbc-mtdrop .tbc-mt__go").click();
    await h.until(() => Object.values(streamer.questions).some((q) => q.text === "Can I run the poll now?" && q.from === "mod1"), "the question to reach the streamer");
    // The other icon swaps the panel; the same icon again closes it.
    const conn = tw.$(".tbc-mthead__btn--connections");
    conn.click();
    await h.until(() => tw.$(".tbc-mtdrop--connections") && !tw.$(".tbc-mtdrop--talk"), "Secret Chat in the panel instead");
    // Just its box: no Just me lock, no lines on top explaining it (Alex, 12-20).
    const cdrop = tw.$(".tbc-mtdrop--connections");
    h.check(!cdrop.querySelector(".tbc-mt__pickbtn, .tbc-mt__connhead") && !/Just me|Never the streamer\./.test(cdrop.textContent), "no lock and no explaining line in Secret Chat");
    h.check(cdrop.querySelector(".tbc-mt__text") && /never the streamer/i.test(cdrop.querySelector(".tbc-mt__text").placeholder), "only the box, saying who sees it");
    conn.click();
    await h.until(() => !tw.$(".tbc-mtdrop"), "the same icon to close it");
    // The chat box's pop-up: no tabs now, only Chat tools.
    tw.$(".tbc-phrases-btn").click();
    await h.until(() => tw.$(".tbc-phrases"), "the chat-box pop-up");
    h.check(!tw.$(".tbc-phrases__tab") && /Quick phrases/i.test(tw.$(".tbc-phrases").textContent), "just Chat tools, no tabs");
    noErrors(tw);
  },

  async "Streamer messages in the chat header looks like the side panel: a small group feed resting on the last thing the streamer responded to, that scrolls, then the one-line box with the three kinds under it"(h) {
    const s = h.person("streamer"), mod = h.person("mod1"), cat = h.person("mod2");
    await h.friends(s, mod);
    await h.friends(s, cat);
    await h.mods(s, mod, cat);
    s.send({ t: "roles", streamer: true, mod: false });
    const ask = async (who, text) => {
      who.send({ t: "ask", to: "streamer", text, options: ["t", "y", "n", "m"] });
      return h.until(() => Object.values(s.questions).find((q) => q.text === text), text);
    };
    for (const n of [1, 2, 3]) {
      await ask(cat, `Older ${n}?`);
      await h.wait(5);
    }
    const poll = await ask(cat, "Cat wants a poll?");
    s.send({ t: "answer", id: poll.id, code: "y" });
    await h.wait(5);
    const waiting = await ask(mod, "Still waiting one?");
    const tw = await h.panel("mod1", "twitch");
    (await h.until(() => tw.$(".tbc-mthead__btn--talk"), "the icon")).click();
    const feed = await h.until(() => tw.$(".tbc-mt__line") && tw.$(".tbc-mtdrop .tbc-mt__feed"), "the small feed");
    const row = (text) => tw.$$(".tbc-mt__line").find((r) => r.querySelector(".tbc-mt__linetext")?.textContent === text);
    const inView = (text) => Math.abs(row(text).getBoundingClientRect().top - tw.$(".tbc-mt__feed").getBoundingClientRect().top) < 3;
    h.check(tw.$$(".tbc-mt__line").length === 5, "everyone's lines are in it, not just mine");
    h.check(inView("Cat wants a poll?") && /Yes/.test(row("Cat wants a poll?").textContent), "it opens on the last one answered, with the answer");
    h.check(feed.scrollHeight > feed.clientHeight + 20 && feed.clientHeight < 100, "it's small, and scrolls");
    h.check(/^4 waiting/.test(tw.$(".tbc-mt__feedsays").textContent), "how many are waiting");
    // Box, then the three kinds under it.
    const bar = tw.$(".tbc-mt__bar").getBoundingClientRect(), kinds = tw.$(".tbc-mt__kinds").getBoundingClientRect();
    h.check(feed.getBoundingClientRect().bottom <= bar.top && bar.bottom <= kinds.top, "the feed, then the box, then the kinds");
    h.check(tw.$$(".tbc-mt__kind").map((b) => b.textContent).join() === "Question,Mod message,!vanish", "the three kinds");
    // Scrolled to read back: it stays there when something new comes in.
    feed.dispatchEvent(new tw.win.WheelEvent("wheel", { deltaY: 40 }));
    feed.scrollTop = row("Older 1?").offsetTop;
    await h.wait(60);
    const before = row("Older 1?").getBoundingClientRect().top;
    await ask(cat, "One more?");
    await h.until(() => row("One more?"), "the new line in the feed");
    h.check(Math.abs(row("Older 1?").getBoundingClientRect().top - before) < 3, "reading back isn't interrupted");
    // Closed and opened again: back on the last response, now a different one.
    s.send({ t: "answer", id: waiting.id, code: "t" });
    await h.until(() => /Loved/.test(row("Still waiting one?").textContent), "the answer in the feed");
    tw.$(".tbc-mthead__btn--talk").click();
    tw.$(".tbc-mthead__btn--talk").click();
    await h.until(() => row("Still waiting one?") && inView("Still waiting one?"), "it opens on the newest response");
    // Info from the same box.
    tw.$(".tbc-mt__kind--info").click();
    const text = tw.$(".tbc-mt__text");
    text.value = "Ads in five";
    text.dispatchEvent(new tw.win.Event("input", { bubbles: true }));
    tw.$(".tbc-mt__go").click();
    await h.until(() => row("Ads in five"), "what I sent, in the feed");
    noErrors(tw);
  },

  async "the Stream Manager panel (view=quick) is just your panel: the streamer's on your own channel, Mod on one you mod made for that panel (feed, redeems and the rest over a pinned message box with its three shortcuts), no Messages or Mod tools tabs"(h) {
    const streamer = h.person("streamer");
    const mod = h.person("mod1");
    await h.friends(streamer, mod);
    // Your own channel: the message box to your mods and what's waiting, not Mod.
    const mine = await h.panel("streamer", "ext", "view=quick");
    await h.until(() => mine.$("#main > .cards") && !mine.$("#main > .panel.mod"), "the streamer's own panel");
    h.check(mine.$("#msgBtn").hidden && mine.$("#toolsBtn").hidden, "no Messages or Mod tools tab for the streamer");
    h.check(!mine.$(".ext-gear"), "no settings gear in the panel's corner");
    // A channel you mod: Mod, and a chat opened from it goes back to it.
    const theirs = await h.panel("mod1", "ext", "view=quick&modfor=streamer,streamer2");
    await h.until(() => theirs.$("#main > .panel.mod"), "Mod for the channel you mod");
    h.check(theirs.$("#msgBtn").hidden && theirs.$("#toolsBtn").hidden, "no Messages or Mod tools tab for the mod");
    // Mod here is the short version: the group feed over the message box, with the three
    // kinds of message as shortcuts at the bottom, and nothing else.
    await h.until(() => theirs.$(".qk .qk__foot .qk__input"), "the message box at the bottom");
    h.check([...theirs.doc.querySelectorAll(".qk__kind")].map((b) => b.textContent).join() === "Question,Mod message,!vanish", "the three kinds as shortcuts");
    h.check(!theirs.$(".mod__head") && theirs.doc.body.classList.contains("quick-mod"), "no streamer name or numbers row (Twitch's Stream Manager has those)");
    // Above the box, in order: what's going on (the feed), quick redeems, Tangia (a link out only), then the rest.
    const order = [...theirs.$(".qk__scroll").children].map((c) => c.className.split(" ")[0]);
    h.check(order[0] === "sv" && order.indexOf("qk__tangia") < order.indexOf("modfeed") && order.includes("moddms"), `the feed first, then redeems and Tangia, then this stream and active mods (got ${order.join()})`);
    h.check(theirs.$(".qk__tangia a").href === "https://tangia.co/streamer" && theirs.$(".qk__tangia a").target === "_blank", "Tangia is just a link to the channel's Tangia page");
    // Another channel you mod going live shows as a face that opens its Stream Manager in a new tab.
    h.check(!theirs.$(".qk__live"), "no live row while no other channel you mod is live");
    const other = h.person("streamer2");
    await h.friends(other, mod);
    await h.panel("streamer2", "obs", "mods=mod1");
    const face = await h.until(() => theirs.$(".qk__live .qk__face"), "the other live channel's face");
    h.check(face.href === "https://dashboard.twitch.tv/u/streamer2/stream-manager" && face.target === "_blank", `its face opens its Stream Manager in a new tab (got ${face.href})`);
    h.check(!theirs.$('.qk__live .qk__face[href*="/u/streamer/"]'), "the channel the panel is on isn't in the live row");
    theirs.$(".qk__kind--info").click();
    await h.until(() => theirs.$(".qk__kind--info.qk__kind--on") && theirs.$(".qk__bar--info"), "Quick info picked");
    h.typeAndSend(theirs.$(".qk__input"), "Raid incoming");
    await streamer.next("flash", (m) => m.f.kind === "info" && m.f.text === "Raid incoming" && m.f.from === "mod1");
    theirs.$(".qk__kind--ask").click();
    await h.until(() => theirs.$(".qk__bar--ask"), "Question picked");
    h.typeAndSend(theirs.$(".qk__input"), "Can I run the poll?");
    await h.until(() => Object.values(streamer.questions).some((q) => q.text === "Can I run the poll?" && q.from === "mod1"), "the question to reach the streamer");
  },

  async "the dashboard's modules: part=messenger is the group feed over the message box, and a solo page (view=messages or tools with solo=1) has no bar of tabs"(h) {
    const streamer = h.person("streamer");
    const mod = h.person("mod1");
    await h.friends(streamer, mod);
    const shown = (p, sel) => [...p.doc.querySelectorAll(sel)].some((e) => p.win.getComputedStyle(e).display !== "none" && !e.hidden);
    const m = await h.panel("mod1", "ext", "view=quick&part=messenger&modfor=streamer");
    await h.until(() => m.$("#main > .panel.mod") && m.doc.body.classList.contains("quick-mod") && m.$(".qk .qk__foot .qk__input"), "Mod in the messenger part");
    h.check(m.doc.body.classList.contains("qkpart--messenger") && shown(m, ".qk__foot") && shown(m, ".qk__kinds, .qk__bar"), "the message box shows");
    h.check(!shown(m, ".bar") && !shown(m, ".modfeed") && !shown(m, ".modact__area") && !shown(m, ".qk__tangia") && !shown(m, ".moddms"), "no top bar, redeems, Tangia or active mods in the messenger part");
    h.typeAndSend(m.$(".qk__input"), "Messenger part check");
    await h.until(() => Object.values(streamer.questions).some((q) => q.text === "Messenger part check" && q.from === "mod1"), "a question sent from the messenger part to reach the streamer");
    await h.until(() => shown(m, ".qk__scroll > .sv") && /Messenger part check/.test(m.$(".qk__scroll > .sv").textContent), "the question to show in the feed above the box");
    const tools = await h.panel("mod1", "ext", "view=tools&solo=1&modfor=streamer");
    await h.until(() => tools.$("#main > .panel.tools"), "the Mod tools page on its own");
    h.check(tools.doc.body.classList.contains("solo--tools") && !shown(tools, ".bar"), "Mod tools alone has no bar");
    const conns = await h.panel("mod1", "ext", "view=messages&solo=1&modfor=streamer");
    await h.until(() => conns.$("#main.main--msgs"), "the Messages page on its own");
    h.check(conns.doc.body.classList.contains("solo--messages") && !shown(conns, ".bar"), "Connections alone has no bar");
    // Without solo=1 nothing changes: the side panel keeps its bar, and view=tools alone is ignored.
    const whole = await h.panel("mod1", "ext", "view=tools&modfor=streamer");
    await h.until(() => whole.$("#main > .panel.mod"), "the whole side panel, on Mod");
    h.check(shown(whole, ".bar") && !whole.doc.body.classList.contains("solo"), "the whole side panel keeps its bar");
  },
  async "the dashboard's Connections module is the Connections page on its own (view=people&solo=1), and a chat opened there goes back to Connections"(h) {
    const a = h.person("mod1"), b = h.person("mod2");
    await h.friends(a, b);
    const c = await h.panel("mod1", "ext", "view=people&solo=1");
    await h.until(() => c.$("#main > .panel.cx"), "the Connections page on its own");
    const shown = (sel) => [...c.doc.querySelectorAll(sel)].some((e) => c.win.getComputedStyle(e).display !== "none" && !e.hidden);
    h.check(c.doc.body.classList.contains("solo--people") && !shown(".bar"), "Connections alone has no bar");
    const msg = await h.until(() => c.$$("button").find((x) => x.title === "Message mod2"), "mod2 in the list");
    msg.click();
    const back = await h.until(() => c.$(".chat__back"), "the chat with mod2");
    h.check(back.textContent === "‹ Connections", `the way back should read Connections, not "${back.textContent}"`);
    back.click();
    await h.until(() => c.$("#main > .panel.cx"), "Connections again");
  },
  async "a shared thread: three people who all see each other's words, kept apart from the rooms, and never with a streamer and their mod in it"(h) {
    const a = h.person("mod1"), b = h.person("mod2"), c = h.person("mod3"), d = h.person("mod4");
    await h.friends(a, b);
    await h.friends(a, c);
    await h.friends(a, d);
    const key = "&mod1+mod2+mod3";
    a.send({ t: "say", owner: key, text: "all three of us" });
    await b.next("msg", (m) => m.m.owner === key && m.m.text === "all three of us");
    await h.until(() => c.state?.threads?.some((t) => t.owner === key && t.members.length === 3), "mod3 to have the thread listed");
    h.check(!c.state.rooms.some((r) => r.owner === key), "a thread is never among the rooms");
    // mod2 and mod3 aren't connected to each other: mod1 brought them together, and both can answer.
    c.send({ t: "say", owner: key, text: "hello from three" });
    for (const p of [a, b]) await h.until(() => p.seen("msg", (m) => m.m.text === "hello from three"), `${p.login} to get mod3's answer`);
    await h.wait(300);
    h.check(!d.got.some((m) => JSON.stringify(m).includes("all three of us") || JSON.stringify(m).includes("hello from three")), "someone outside the thread must see none of it");
    // Not in it: turned away.
    d.send({ t: "say", owner: key, text: "let me in" });
    await h.until(() => d.seen("error"), "mod4 to be turned away");
    h.check(!a.got.some((m) => JSON.stringify(m).includes("let me in")), "an outsider can't write in it");
    // Names out of order, or people nobody there is connected with: no thread.
    a.send({ t: "say", owner: "&mod2+mod1+mod3", text: "wrong order" });
    await h.until(() => a.seen("error", (m) => /three to nine/.test(m.why)), "names out of order to be turned away");
    b.send({ t: "say", owner: "&mod2+mod3+mod4", text: "no one links us" });
    await h.until(() => b.seen("error", (m) => /three to nine/.test(m.why)), "a thread nobody links to be turned away");
    // A streamer and their mod: the group feed is where they talk.
    const s = h.person("streamer");
    await h.friends(a, s);
    const dock = await h.panel("streamer", "obs", "mods=mod1");
    await h.until(() => dock.$("#dots .dot"), "the dock to say who its mods are");
    await h.wait(400);
    a.send({ t: "say", owner: "&mod1+mod2+streamer", text: "psst all" });
    await h.until(() => a.seen("error", (m) => /group feed/.test(m.why)), "the mod to be told where to say it");
    h.check(!s.got.some((m) => JSON.stringify(m).includes("psst all")), "nothing of it reaches the streamer");
    // Delete my data takes the thread with it for everyone.
    c.send({ t: "forget", confirm: "mod3" });
    await h.until(() => a.state && !a.state.threads.some((t) => t.owner === key) && !a.state.chat[key], "the thread to go when one of its people deletes their data");
  },
  async "Messenger's box: everyone active by default, tap faces for just them, and it all lands in one shared thread"(h) {
    const a = h.person("mod1"), b = h.person("mod2"), c = h.person("mod3"), d = h.person("mod4");
    await h.friends(a, b);
    await h.friends(a, c);
    await h.friends(a, d);
    const m = await h.panel("mod1", "ext", "view=messages&solo=1");
    await h.until(() => m.$$(".mbox__face").length === 3, "three faces in the box");
    h.check(/Online now · 3/.test(m.$(".mbox .msgs__sechead").textContent), "nobody has talked yet, so it's who's online");
    h.typeAndSend(m.$('[data-key="mbox"]'), "morning all");
    for (const p of [b, c, d]) await h.until(() => p.seen("msg", (x) => x.m.owner === "&mod1+mod2+mod3+mod4" && x.m.text === "morning all"), `${p.login} to get the forum message`);
    await h.until(() => /morning all/.test(m.$(".mbox__log").textContent), "it shows in the box");
    // Tap two faces: just them.
    const face = (l) => m.$$(".mbox__face").find((x) => new RegExp(`\\b${l}\\b`).test(x.title));
    face("mod2").click();
    await h.until(() => face("mod2")?.classList.contains("mbox__face--on"), "mod2 picked");
    face("mod3").click();
    await h.until(() => face("mod3")?.classList.contains("mbox__face--on") && !/morning all/.test(m.$(".mbox__log").textContent), "mod3 picked, and the box on their thread");
    h.typeAndSend(m.$('[data-key="mbox"]'), "just us three");
    await h.until(() => b.seen("msg", (x) => x.m.owner === "&mod1+mod2+mod3" && x.m.text === "just us three"), "mod2 to get the picked thread's message");
    await h.wait(300);
    h.check(!d.got.some((x) => JSON.stringify(x).includes("just us three")), "mod4 wasn't picked and sees none of it");
    // One face: your private chat with them.
    face("mod3").click();
    await h.until(() => !face("mod3")?.classList.contains("mbox__face--on"), "mod3 let go");
    h.typeAndSend(m.$('[data-key="mbox"]'), "only you");
    await h.until(() => b.seen("msg", (x) => x.m.owner === "@mod1+mod2" && x.m.text === "only you"), "mod2 to get the private message");
    // Both threads are listed under the direct messages; Everyone goes back to the forum.
    await h.until(() => m.$$(".msgs__tier--1 .msgs__row").some((r) => /mod2, mod3, mod4/.test(r.textContent)), "the threads listed");
    m.$(".mbox__all").click();
    await h.until(() => /morning all/.test(m.$(".mbox__log").textContent), "the forum again");
    h.check(!m.errors.length, `page errors: ${m.errors.join("; ")}`);
  },
  async "the dashboard's Commands tab: part=chattools is Chat tools alone (your commands, shout out, gift a sub), opened out with no heading"(h) {
    const streamer = h.person("streamer"), mod = h.person("mod1");
    await h.friends(streamer, mod);
    const dock = await h.panel("streamer", "obs", "mods=mod1");
    await h.until(() => dock.$("#dots .dot"), "the dock to say who its mods are");
    const m = await h.panel("mod1", "ext", "view=quick&part=chattools&modfor=streamer");
    await h.until(() => m.$("#main > .panel.mod") && m.doc.body.classList.contains("qkpart--chattools"), "Mod in the chat tools part");
    m.win.postMessage({ t: "ext-quick", channel: "streamer", starred: [], starredBy: {}, rewards: {}, emotes: [] }, location.origin);
    const seen = (sel) => [...m.doc.querySelectorAll(sel)].some((e) => e.offsetParent && e.offsetHeight > 0);
    await h.until(() => seen(".modact__area--cmds") && seen(".modact__area--shout") && seen(".modact__area--gift"), "your commands, shout out and gift a sub to show");
    h.check(!seen(".modfold__toggle") && !seen(".modact__area--pnotes") && !seen(".bar") && !seen(".qk__foot") && !seen(".qk__scroll > .sv"), "nothing else: no heading, notes, top bar, message box or feed");
    h.check(!m.errors.length, `page errors: ${m.errors.join("; ")}`);
  },
  async "the quick panel can show one part of Mod on its own (part=feed, redeems, favorites, messages), for the extension's small panels in Mod View"(h) {
    const streamer = h.person("streamer");
    const mod = h.person("mod1");
    await h.friends(streamer, mod);
    const shown = (p, sel) => [...p.doc.querySelectorAll(sel)].some((e) => p.win.getComputedStyle(e).display !== "none" && !e.hidden && (!e.parentElement.closest(".modact") || p.win.getComputedStyle(e.parentElement.closest(".modact")).display !== "none"));
    // Messages: only the message box (and how the streamer has taken what you sent).
    const msgs = await h.panel("mod1", "ext", "view=quick&part=messages&modfor=streamer");
    await h.until(() => msgs.$(".qk .qk__foot .qk__input"), "the message box in the messages part");
    h.check(msgs.doc.body.classList.contains("qkpart--messages") && shown(msgs, ".qk__foot"), "the message box shows");
    h.check(!shown(msgs, ".sv") && !msgs.$(".modfeed") && !msgs.$(".qk__tangia") && !msgs.$(".modact__area") && !msgs.$(".moddms") && !shown(msgs, ".bar"), "no feed, redeems, Tangia, active mods or top bar in the messages part");
    // It's the portal to the streamer: who they are up top, then just the two of you.
    h.check(msgs.$(".portal .portal__head .portal__name").textContent === "streamer" && msgs.$(".portal__state"), "the streamer's name and whether they see you, at the top");
    h.check(msgs.$(".portal__empty"), "an empty conversation says so");
    h.typeAndSend(msgs.$(".qk__input"), "Part panel check");
    await h.until(() => Object.values(streamer.questions).some((q) => q.text === "Part panel check" && q.from === "mod1"), "a question sent from the messages part to reach the streamer");
    await h.until(() => msgs.$(".portal__row--me .portal__bubble")?.textContent === "Part panel check" && msgs.$(".portal__wait"), "what you asked, on your side of the conversation, waiting");
    // Feed: the group feed, and no message box.
    const feed = await h.panel("mod1", "ext", "view=quick&part=feed&modfor=streamer");
    await h.until(() => feed.$("#main > .panel.mod") && feed.doc.body.classList.contains("quick-mod"), "Mod in the feed part");
    h.check(!shown(feed, ".qk__foot") && !shown(feed, ".modfeed") && !shown(feed, ".modact__area") && !shown(feed, ".bar") && !shown(feed, ".qk__inbox") && !shown(feed, ".moddms") && !shown(feed, ".qk__tangia"), "nothing but the feed in the feed part");
    // Redeems and favorites: only their own area of the redeems block.
    for (const [part, mine, other] of [["redeems", "reds", "stars"], ["favorites", "stars", "reds"]]) {
      const p = await h.panel("mod1", "ext", `view=quick&part=${part}&modfor=streamer`);
      await h.until(() => p.$("#main > .panel.mod") && p.doc.body.classList.contains("quick-mod"), `Mod in the ${part} part`);
      h.check(!shown(p, ".qk__foot") && !shown(p, ".qk__scroll > .sv") && !shown(p, `.modact__area--${other}`) && !shown(p, ".modact__area--cmds") && !shown(p, ".modfeed"), `only ${part} in the ${part} part`);
      if (p.$(`.modact__area--${mine}`)) h.check(shown(p, `.modact__area--${mine}`), `the ${part} area shows`);
    }
    // Redeems lists every reward the extension hands over, favorites first with a star.
    const reds = await h.panel("mod1", "ext", "view=quick&part=redeems&modfor=streamer");
    await h.until(() => reds.$("#main > .panel.mod") && reds.doc.body.classList.contains("quick-mod"), "Mod in the redeems part");
    reds.win.postMessage({ t: "ext-quick", channel: "streamer", starred: ["Hydrate"], starredBy: { streamer: ["Hydrate"] }, emotes: [],
      rewards: { streamer: { icon: "", byTitle: { Hydrate: { cost: 500 } }, all: [{ title: "Posture check", cost: 300 }, { title: "Hydrate", cost: 500 }, { title: "First", cost: 1 }] } } }, "*");
    await h.until(() => reds.doc.querySelectorAll(".modact__area--all .modact__reward").length === 3, "all three redeems as tiles");
    h.check([...reds.doc.querySelectorAll(".modact__area--all .modact__rname")].map((n) => n.textContent).join() === "Hydrate,First,Posture check", "favorites first, then the rest from cheapest up");
    h.check(reds.doc.querySelectorAll(".modact__reward--fav").length === 1 && shown(reds, ".modact__area--all") && !shown(reds, ".modact__area--stars"), "the favorite is marked, and the separate favorites block isn't repeated");
    // Every tile has a star: tapping one further down makes it a favorite and tells the extension.
    const starSaid = [];
    const hearStar = (e) => e.data?.t === "ext-star" && starSaid.push(e.data);
    addEventListener("message", hearStar);
    h.check(reds.doc.querySelectorAll(".modact__rstar").length === 3 && reds.doc.querySelectorAll(".modact__rstar--on").length === 1, "a star on every redeem, lit on the favorite");
    [...reds.doc.querySelectorAll(".modact__rwrap")].find((w) => w.textContent.includes("Posture check")).querySelector(".modact__rstar").click();
    await h.until(() => starSaid.some((m) => m.channel === "streamer" && m.title === "Posture check" && m.on === true), "the extension to be told to star it");
    await h.until(() => [...reds.doc.querySelectorAll(".modact__area--all .modact__rname")].map((n) => n.textContent).join() === "Hydrate,Posture check,First", "the new favorite to move up with the favorites");
    reds.doc.querySelector(".modact__rstar--on").click();
    await h.until(() => starSaid.some((m) => m.title === "Hydrate" && m.on === false), "the extension to be told to unstar one");
    removeEventListener("message", hearStar);
    // A search box over the tiles: every word typed has to be in the name, in any case.
    h.check(shown(reds, ".modact__find"), "a search box over the redeems");
    const typeIn = (v) => {
      const f = reds.$(".modact__find");
      f.focus();
      f.value = v;
      f.dispatchEvent(new reds.win.Event("input", { bubbles: true }));
    };
    const visible = () => [...reds.doc.querySelectorAll(".modact__rwrap")].filter((w) => !w.hidden).map((w) => w.querySelector(".modact__rname").textContent).join();
    typeIn("CHECK post");
    h.check(visible() === "Posture check", "only the redeem with every word in its name");
    typeIn("zzz");
    h.check(visible() === "" && shown(reds, ".modact__findnone"), "nothing matches: it says so");
    typeIn("hyd");
    // A redraw (new redeems from the extension) keeps what's typed, the filter and the typing spot.
    reds.win.postMessage({ t: "ext-quick", channel: "streamer", starred: [], starredBy: { streamer: [] }, emotes: [],
      rewards: { streamer: { icon: "", byTitle: {}, all: [{ title: "Posture check", cost: 300 }, { title: "Hydrate", cost: 500 }, { title: "First", cost: 1 }, { title: "Hydrate twice", cost: 900 }] } } }, "*");
    await h.until(() => reds.doc.querySelectorAll(".modact__rwrap").length === 4, "the redraw with a fourth redeem");
    h.check(reds.$(".modact__find").value === "hyd" && visible() === "Hydrate,Hydrate twice" && reds.doc.activeElement === reds.$(".modact__find"), "a redraw keeps the search, its filter and the typing spot");
    reds.$(".modact__find").dispatchEvent(new reds.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    h.check(reds.$(".modact__find").value === "" && visible().split(",").length === 4 && !shown(reds, ".modact__findnone"), "Esc clears it and every redeem is back");
    // Behind a part panel: only faint stars, no planet, Toms or mark, and no green connection light.
    const sp = reds.$(".space");
    h.check(!sp || ([...sp.children].every((k) => reds.win.getComputedStyle(k).display === "none") && Number(reds.win.getComputedStyle(sp, "::before").opacity) <= 0.35), "only faint stars behind a part panel, no planet or Toms");
    h.check(!reds.$(".conn-glow") || reds.win.getComputedStyle(reds.$(".conn-glow")).display === "none", "no connection glow in a part panel");
    // Nor the alert edge, even with something waiting (it read as a stray orange border).
    const edge = reds.doc.createElement("div");
    edge.className = "glow glow--2";
    reds.doc.body.append(edge);
    h.check(reds.win.getComputedStyle(edge).display === "none", "no orange alert edge round a quick panel");
    edge.remove();
    // On your own channel there's nothing to split: the streamer's panel, whole.
    const own = await h.panel("streamer", "ext", "view=quick&part=feed");
    await h.until(() => own.$("#main > .cards"), "the streamer's own panel, whole, even with a part asked for");
    h.check(shown(own, ".bar"), "the top bar stays on your own channel");
  },

  async "the streamer's place marker: a click between two chat lines puts it there, it drags up and down, and it's still there after more chat and a reload"(h) {
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.$(".oc-line"), "custom chat to start");
    for (let i = 0; i < 8; i++) h.pretendTwitch.say("viewer1", `spot ${i}.`);
    const line = (d, i) => d.$$(".oc-line[data-id]").find((l) => l.textContent.includes(`spot ${i}.`));
    await h.until(() => line(dock, 7), "the lines in chat");
    await h.wait(300);
    const P = (type, y, target) => target.dispatchEvent(new dock.win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, button: 0, clientX: 60, clientY: y }));
    const edge = (i) => line(dock, i).getBoundingClientRect().bottom;
    const under = (d) => d.$(".oc-here")?.previousElementSibling?.textContent.match(/spot \d/)?.[0];
    P("click", edge(3) - 2, line(dock, 3));
    h.check(under(dock) === "spot 3", `between 3 and 4, got under ${under(dock)}`);
    const was = edge(7);
    P("click", edge(4) + 2, line(dock, 5));
    h.check(under(dock) === "spot 4" && dock.$$(".oc-here").length === 1, "the top edge of a line counts as the gap above it, and there's only one marker");
    h.check(Math.abs(edge(7) - was) < 1, "it takes no room in chat");
    const here = dock.$(".oc-here");
    here.parentElement.setPointerCapture = () => {}; // a pretend pointer can't be captured
    P("pointerdown", edge(4), here);
    P("pointermove", edge(1) + 1, here);
    h.check(under(dock) === "spot 1", "dragged up");
    P("pointermove", edge(5) + 1, here);
    h.check(under(dock) === "spot 5", "and down");
    P("lostpointercapture", edge(5), here);
    P("pointermove", edge(1), here);
    h.check(under(dock) === "spot 5", "let go: it stays");
    for (let i = 0; i < 450; i++) h.pretendTwitch.say(`v${i % 5}`, `later ${i}`);
    await h.until(() => dock.$$(".oc-line").some((l) => l.textContent.includes("later 449")), "a lot more chat");
    h.check(under(dock) === "spot 5" && dock.$$(".oc-line").some((l) => l.textContent.includes("later 0")), "still there, with everything said since");
    const kept = JSON.parse(dock.win.localStorage.getItem("ocHere:streamer"));
    h.check(kept.id === line(dock, 5).dataset.id && !("text" in kept), "what's remembered is only which message it's under");
    // A reload: the panels' pretend storage starts fresh, so hand it on, and give chat the
    // history a real one gets back.
    const box = window.SANDBOX, { seed, fetch: get } = box;
    const old = (id, text, ts) => `@id=${id};user-id=9;display-name=Viewer1;tmi-sent-ts=${ts} :viewer1!viewer1@viewer1 PRIVMSG #streamer :${text}`;
    box.seed = (who) => ({ ...seed(who), "ocHere:streamer": JSON.stringify(kept) });
    box.fetch = (url, init) => (String(url?.url || url).includes("/mock/history/streamer") ? Promise.resolve(new Response(JSON.stringify({ messages: [old("a1", "spot 4.", kept.ts - 9), old(kept.id, "spot 5.", kept.ts), old("a3", "spot 6.", kept.ts + 9)] }))) : get(url, init));
    let again;
    try {
      again = await h.panel("streamer", "obs");
      await h.until(() => again.$(".oc-here"), "the marker after a reload");
    } finally {
      Object.assign(box, { seed, fetch: get });
    }
    h.check(under(again) === "spot 5" && /spot 6/.test(again.$(".oc-here").nextElementSibling?.textContent), `back in the same place, got under ${under(again)}`);
    // A second click takes it off: on the line itself (the click that comes with it does nothing more) ...
    const spot = again.$(".oc-here"), five = line(again, 5), Q = (type, y, target) => target.dispatchEvent(new again.win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, button: 0, clientX: 60, clientY: y }));
    const at = () => five.getBoundingClientRect().bottom - 2;
    spot.parentElement.setPointerCapture = () => {};
    h.check(!spot.querySelector("button"), "no × on it");
    Q("pointerdown", at(), spot);
    Q("pointermove", at() + 2, spot);
    Q("pointerup", at(), five.parentElement);
    Q("lostpointercapture", at(), five.parentElement);
    Q("click", at(), five.parentElement);
    h.check(!again.$(".oc-here") && !again.win.localStorage.getItem("ocHere:streamer"), "a click on it takes it off and forgets it");
    await h.wait(80);
    // ... or in the same spot in chat.
    Q("click", at(), five);
    h.check(under(again) === "spot 5", "and on again");
    Q("click", at(), five);
    h.check(!again.$(".oc-here") && !again.win.localStorage.getItem("ocHere:streamer"), "the same spot again takes it off");
    noErrors(dock, again);
  },

  async "keeping your place in Twitch chat: a click on a message puts a line under it, it drags, and its switch turns it off"(h) {
    const tw = await h.panel("mod1", "twitch");
    for (let i = 0; i < 8; i++) h.pretendTwitch.say("viewer1", `place ${i}.`);
    const line = (i) => [...tw.doc.querySelectorAll(".chat-line__message")].find((l) => l.textContent.includes(`place ${i}.`));
    await h.until(() => line(7), "the lines in Twitch chat");
    await h.wait(300);
    const P = (type, y, target) => target.dispatchEvent(new tw.win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, button: 0, clientX: 60, clientY: y }));
    const under = () => tw.$(".tbc-place")?.parentElement.textContent.match(/place \d/)?.[0];
    const edge = (i) => line(i).getBoundingClientRect().bottom;
    const was = line(7).getBoundingClientRect().top - line(0).getBoundingClientRect().top;
    P("click", edge(3) - 4, line(3));
    h.check(under() === "place 3", `under the one clicked, got ${under()}`);
    P("click", edge(5) - 4, line(5));
    h.check(under() === "place 5" && tw.doc.querySelectorAll(".tbc-place").length === 1, "another click moves it");
    h.check(Math.abs(line(7).getBoundingClientRect().top - line(0).getBoundingClientRect().top - was) < 1, "it takes no room in chat");
    P("click", edge(2) - 4, line(2).querySelector('[data-a-target="chat-message-username"]'));
    h.check(under() === "place 5", "a click on a name is left to Twitch");
    P("pointerdown", edge(5), tw.$(".tbc-place"));
    P("pointermove", edge(1) + 1, tw.doc.body);
    h.check(under() === "place 1", `dragged up, got ${under()}`);
    P("pointermove", edge(6) + 1, tw.doc.body);
    P("pointerup", edge(6), tw.doc.body);
    P("pointermove", edge(1), tw.doc.body);
    h.check(under() === "place 6", `dragged down and let go, got ${under()}`);
    // A second click takes it off: on the line (the click that comes with it does nothing more), or on its message.
    h.check(!tw.$(".tbc-place button"), "no × on it");
    P("pointerdown", edge(6), tw.$(".tbc-place"));
    P("pointermove", edge(6) + 2, tw.doc.body);
    P("pointerup", edge(6), tw.doc.body);
    P("click", edge(6), line(6));
    h.check(!tw.$(".tbc-place") && !tw.$(".tbc-placed"), "a click on the line takes it off");
    await h.wait(80);
    P("click", edge(4) - 4, line(4));
    h.check(under() === "place 4", "and on again");
    P("click", edge(4) - 4, line(4));
    h.check(!tw.$(".tbc-place") && !tw.$(".tbc-placed"), "the same message again takes it off");
    h.check(tw.win.eval("tbcFeatures.some((f) => f.key === 'placeline')"), "it has its own switch in Settings");
    // Switched off there, the same script run again (as on a refresh) starts nothing.
    tw.win.eval("tbcOff.push('placeline')");
    const code = await (await tw.win.fetch(tw.doc.querySelector('script[src*="placeline.js"]').src)).text();
    let heard = 0;
    const add = tw.doc.addEventListener;
    tw.doc.addEventListener = (...a) => (heard++, add.apply(tw.doc, a));
    tw.win.eval(code);
    tw.doc.addEventListener = add;
    h.check(!heard, "switched off: it doesn't start");
  },

  async "a flag dings for the streamer; the soft highlight only turns the line light yellow with who did it under it, for everyone, with no sound, and comes off again"(h) {
    const { streamer, modWatch } = await streamerAndMod(h);
    const cat = h.person("mod2");
    const sWatch = h.person("streamer");
    await h.friends(sWatch, cat);
    await h.mods(sWatch, cat);
    let notes = 0;
    const proto = streamer.win.AudioContext.prototype, real = proto.createOscillator;
    proto.createOscillator = function () {
      notes++;
      return real.call(this);
    };
    const tw = await h.panel("mod1", "twitch");
    await h.until(() => streamer.$(".oc-line") && tw.doc.documentElement.classList.contains("tbc-softing"), "both chats up, the highlight on offer");
    h.pretendTwitch.say("hellofoxy", "what a nice thing to say");
    const find = (list) => [...list].find((l) => l.textContent.includes("what a nice thing to say"));
    const line = await h.until(() => find(tw.doc.querySelectorAll(".chat-line__message")), "the line in Twitch chat");
    const theirs = await h.until(() => find(streamer.$$(".oc-line[data-login]")), "the line in the streamer's chat");
    line.dispatchEvent(new tw.win.MouseEvent("mouseover", { bubbles: true }));
    const soft = await h.until(() => tw.$(".tbc-linedock > .tbc-softbtn"), "the highlight button");
    soft.click();
    await cat.next("flash", (m) => m.f.soft && m.f.text === "what a nice thing to say");
    await h.until(() => cat.seen("feed", (m) => m.n.kind === "flag" && m.n.soft), "the highlight in every mod's feed");
    await h.until(() => theirs.classList.contains("oc-line--soft") && line.classList.contains("tbc-soft"), "light yellow in both chats");
    await h.wait(300);
    h.check(notes === 0 && !streamer.$(".qflash--chat") && !theirs.classList.contains("oc-line--flagged"), "quiet: no sound, nothing pinned");
    const tags = () => [line.querySelectorAll(".tbc-flagby"), theirs.querySelectorAll(".oc-flagby")].map((t) => [...t].map((x) => x.textContent).join("|"));
    h.check(tags().every((t) => /^Highlighted by \S+$/.test(t)), `who highlighted it, once, in both chats (${tags().join(" / ")})`);
    soft.click();
    await h.until(() => !theirs.classList.contains("oc-line--soft") && !line.classList.contains("tbc-soft"), "off again in both");
    h.check(tags().every((t) => !t), "and the words with it");
    tw.$(".tbc-linedock > .tbc-flagbtn").click();
    await h.until(() => theirs.classList.contains("oc-line--flagged") && notes === 2, "the flag: lit up, with its two-note ding");
    proto.createOscillator = real;
    noErrors(streamer, tw);
  },

  async "a chat line's buttons are three squares stacked on chat's edge, half over the video, clear of the words, clickable right to their corners, and chat doesn't move"(h) {
    const streamer = h.person("streamer");
    await h.friends(streamer, h.person("mod1"));
    const tw = await h.panel("mod1", "twitch");
    await h.until(() => tw.doc.documentElement.classList.contains("tbc-softing"), "the highlight on offer");
    tw.$(".tw-chat").style.marginLeft = "120px"; // the video's side
    h.pretendTwitch.say("hellofoxy", "line one");
    h.pretendTwitch.say("hellofoxy", "line two");
    const find = (t) => [...tw.doc.querySelectorAll(".chat-line__message")].find((l) => l.textContent.includes(t));
    const line = await h.until(() => find("line two") && find("line one"), "the lines");
    const over = (el) => el.dispatchEvent(new tw.win.MouseEvent("mouseover", { bubbles: true }));
    const words = () => line.querySelector(".chat-author__display-name").getBoundingClientRect().left;
    const was = words();
    over(line);
    await h.until(() => tw.$$(".tbc-linedock > button").length === 3, "the three squares");
    const l = line.getBoundingClientRect(), edge = tw.$(".chat-scrollable-area__message-container").getBoundingClientRect().left;
    const at = (b, x, y) => tw.doc.elementFromPoint(x, y)?.closest("button") === b;
    const stack = [".tbc-notedot", ".tbc-softbtn", ".tbc-flagbtn"].map((c) => tw.$(`.tbc-linedock > ${c}`));
    stack.forEach((b, i) => {
      const r = b.getBoundingClientRect();
      h.check(r.width === 20 && r.height === 18, `${b.className} is 20 by 18 (${r.width} by ${r.height})`);
      h.check(Math.abs(r.left - (edge - 10)) < 1, `${b.className} is half out of chat`);
      h.check(r.right < was - 2, `${b.className} is clear of the words`);
      h.check(!i || r.top >= stack[i - 1].getBoundingClientRect().bottom, `${b.className} is under the one before`);
      h.check(at(b, r.left + 1, r.top + 2) && at(b, r.right - 2, r.bottom - 2), `${b.className} is a button right to its corners`);
      h.check(/^rgb\(/.test(tw.win.getComputedStyle(b).backgroundColor), `${b.className} has a solid background`);
    });
    h.check(words() === was, "chat stays put");
    const strip = tw.$(".tbc-linedock").getBoundingClientRect();
    h.check(strip.top <= l.top + 1 && strip.bottom >= l.bottom - 1, "straight left from anywhere on the line reaches them");
    // On the way over, and on the squares, they stay.
    over(tw.$(".tbc-linedock"));
    h.check(tw.$$(".tbc-linedock > button").length === 3 && line.classList.contains("tbc-linehold"), "they stay while on them");
    tw.$(".tbc-linedock > .tbc-softbtn").click();
    await h.until(() => line.classList.contains("tbc-soft"), "the highlight on its line");
    // The note opens its box on that line; the flag flags it, then takes it off again.
    tw.$(".tbc-linedock > .tbc-notedot").click();
    h.check(line.querySelector(".tbc-notebox"), "the note box on its line");
    tw.$(".tbc-linedock > .tbc-flagbtn").click();
    await h.until(() => line.classList.contains("tbc-flagged") && /Clear/.test(tw.$(".tbc-linedock > .tbc-flagbtn")?.title || ""), "flagged, and the square now clears it");
    h.check(!tw.$(".tbc-linedock > .tbc-softbtn"), "no highlight square on a flagged line");
    tw.$(".tbc-linedock > .tbc-flagbtn").click();
    await h.until(() => !line.classList.contains("tbc-flagged"), "the flag off again");
    const two = find("line two");
    over(two);
    h.check(tw.$$(".tbc-linedock > button").length === 3 && !line.matches(".tbc-linehold") && tw.$(".tbc-linedock").getBoundingClientRect().bottom > line.getBoundingClientRect().bottom + 20, "then they're the next line's");
    over(tw.$(".stream-chat-header"));
    h.check(!tw.$(".tbc-linedock"), "and gone when no line is pointed at");
    // Popout chat: nothing to lean over, so just inside.
    tw.$(".tw-chat").style.marginLeft = "0";
    over(two);
    const inside = tw.$(".tbc-linedock").getBoundingClientRect();
    h.check(inside.left >= 0 && inside.right < two.querySelector(".chat-author__display-name").getBoundingClientRect().left, "in popout chat, inside and still clear of the words");
    noErrors(tw);
  },

  async "in the pretend Twitch chat, StreamSpace's flag reaches the streamer and typing chats as the mod"(h) {
    const streamer = h.person("streamer");
    const mod = h.person("mod1");
    await h.friends(streamer, mod);
    const tw = await h.panel("mod1", "twitch");
    h.pretendTwitch.say("hellofoxy", "is this the right stream?");
    const line = await h.until(() => [...tw.doc.querySelectorAll(".chat-line__message")].find((l) => l.textContent.includes("is this the right stream?")), "the line in the pretend Twitch chat");
    await h.until(() => tw.doc.documentElement.classList.contains("tbc-flagging"), "StreamSpace to offer its flag here");
    line.dispatchEvent(new tw.win.MouseEvent("mouseover", { bubbles: true }));
    (await h.until(() => tw.$(".tbc-linedock > .tbc-flagbtn"), "the flag button on the line")).click();
    await streamer.next("flash", (m) => m.f.kind === "chat" && m.f.chatter === "hellofoxy" && m.f.text === "is this the right stream?" && m.f.from === "mod1");
    await h.until(() => line.classList.contains("tbc-flagged"), "the line to glow in the Twitch chat");
    h.check(!tw.$(".stream-chat-header .tbc-hubbtn") && tw.$(".tbc-phrases-btn"), "the quick phrases button, and no side-panel button in the chat header");
    const input = tw.$('[data-a-target="chat-input"]');
    input.textContent = "on it";
    input.dispatchEvent(new tw.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await h.until(() => [...tw.doc.querySelectorAll('.chat-line__message[data-a-user="mod1"]')].some((l) => l.textContent.includes("on it") && l.textContent.includes("BlazeMod420")), "the mod's own line, as BlazeMod420, boxed");
    h.check(tw.$('.chat-line__message[data-a-user="mod1"] .tbc-me'), "the mod's name boxed (StreamSpace's \"your name\")");
    noErrors(tw);
  },

  async "link previews: in the streamer's chat dock a clip gets a card and a link gets one with its picture blurred (none in the mod's Twitch chat), and deleting the line takes the card away"(h) {
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.$(".oc-line"), "custom chat to start");
    const tw = await h.panel("mod1", "twitch");
    h.pretendTwitch.say("MiloMunch", "CLIPPED IT https://www.twitch.tv/streamer/clip/NattyTwentyRollD20-Xk3vQ9");
    const clipLine = await h.until(() => dock.$$(".oc-line[data-login]").find((l) => l.textContent.includes("CLIPPED IT")), "the clip line in the dock");
    const clip = await h.until(() => clipLine.querySelector(".oc-preview--clip"), "the clip's preview card");
    h.check(clip.querySelector(".oc-preview__title")?.textContent === "NAT 20 ON THE 99 ROLL" && clip.querySelector(".oc-preview__len")?.textContent === "0:28", "the clip's title and length");
    h.check(clip.getAttribute("href") === "https://www.twitch.tv/streamer/clip/NattyTwentyRollD20-Xk3vQ9" && clip.target === "_blank", "the card opens the clip");
    h.check(!clip.querySelector(".oc-preview__pic--hidden"), "a clip's picture is never blurred");
    h.pretendTwitch.say("hellofoxy", "this explains it https://streamspace.tv");
    const linkLine = await h.until(() => dock.$$(".oc-line[data-login]").find((l) => l.textContent.includes("this explains it")), "the link line in the dock");
    const link = await h.until(() => linkLine.querySelector(".oc-preview"), "the link's preview card");
    h.check(link.querySelector(".oc-preview__pic--hidden img") && link.querySelector(".oc-preview__sub")?.textContent === "StreamSpace", "the link's picture blurred until pointed at, and its site");
    const twLine = await h.until(() => [...tw.doc.querySelectorAll(".chat-line__message")].find((l) => l.textContent.includes("this explains it")), "the link line in the mod's Twitch chat");
    await new Promise((r) => setTimeout(r, 300)); // time a card would have needed
    h.check(twLine.querySelector(".link-fragment") && !tw.doc.querySelector(".tbc-linkcard, .oc-preview"), "the link, but no preview, in the mod's Twitch chat");
    (await h.until(() => [...linkLine.querySelectorAll("button")].find((b) => b.title === "Delete this message"), "the line's delete icon")).click();
    await h.until(() => linkLine.classList.contains("oc-line--gone") && !linkLine.querySelector(".oc-preview"), "the card gone with the deleted line");
    noErrors(dock);
    noErrors(tw);
  },

  async "notes on people: a mod right-clicks a name in Twitch chat and leaves a note, it shows above that person's name in the streamer's chat dock, and the mod's × takes it away"(h) {
    const streamerWatch = h.person("streamer");
    const modWatch = h.person("mod1");
    await h.friends(streamerWatch, modWatch);
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.$(".oc-line"), "custom chat to start");
    const tw = await h.panel("mod1", "twitch");
    h.pretendTwitch.say("bowlofmak", "been here since day one");
    const name = await h.until(() => tw.$$('[data-a-target="chat-message-username"]').find((n) => (n.dataset.aUser || n.textContent).toLowerCase() === "bowlofmak"), "bowlofmak's name in the pretend Twitch chat");
    name.dispatchEvent(new tw.win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 20, clientY: 20 }));
    const box = await h.until(() => tw.$(".tbc-people__pnote-box"), "the streamer note box on the right-click card");
    h.check(tw.$$(".tbc-people__label").some((l) => l.textContent === "Note for streamer"), "it says who the note is for");
    box.value = "Stolen Valor Lead Mod";
    box.dispatchEvent(new tw.win.Event("input", { bubbles: true }));
    box.dispatchEvent(new tw.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await h.until(() => tw.$(".tbc-people__pnote-text")?.textContent === "Stolen Valor Lead Mod" && tw.$(".tbc-people__pnote-x") && !tw.$(".tbc-people__pnote-box"), "the note on the card, with its ×, once the relay has it");
    const theirLines = () => dock.$$(".oc-line[data-login]").filter((l) => l.dataset.login === "bowlofmak");
    await h.until(() => theirLines()[0]?.querySelector(".oc-ptag")?.textContent === "Stolen Valor Lead Mod", "the note above bowlofmak's name in the dock");
    const tag = theirLines()[0].querySelector(".oc-ptag");
    h.check(tag.compareDocumentPosition(theirLines()[0].querySelector(".oc-name")) & 4, "the note comes before the name");
    // Their next line wears it too; someone else's doesn't.
    h.pretendTwitch.say("bowlofmak", "trust me");
    h.pretendTwitch.say("hellofoxy", "hi all");
    await h.until(() => theirLines().length === 2 && theirLines().every((l) => l.querySelector(".oc-ptag")), "bowlofmak's new line with the note too");
    await h.until(() => dock.$$(".oc-line[data-login]").some((l) => l.dataset.login === "hellofoxy"), "hellofoxy's line");
    h.check(dock.$$(".oc-line[data-login]").filter((l) => l.dataset.login !== "bowlofmak").every((l) => !l.querySelector(".oc-ptag")), "nobody else wears it");
    // Someone the streamer hasn't added back can't leave one.
    const stranger = h.person("rando");
    await stranger.ready;
    stranger.send({ t: "pnote", channel: "streamer", chatter: "hellofoxy", text: "sneaky" });
    await stranger.next("error");
    // The mod's × takes it away, from the dock and the card.
    tw.$(".tbc-people__pnote-x").click();
    await h.until(() => !dock.$(".oc-ptag"), "the note gone from the dock");
    await h.until(() => tw.$(".tbc-people__pnote-box") && !tw.$(".tbc-people__pnote-text"), "the box back on the card");
    noErrors(dock, tw);
  },

  async "notes on people from the mod's panel: the Mod tab lists every note on that streamer's channel, adds one by name, and the × takes yours back"(h) {
    const { streamer, mod, streamerWatch } = await streamerAndMod(h);
    await h.until(() => streamer.$(".oc-line"), "custom chat to start");
    const area = await h.until(() => mod.$(".modact__area--pnotes"), "Notes on people in the Mod tab");
    h.check(area.previousElementSibling?.classList.contains("modact__area--cmds") || !mod.$(".modact__area--cmds"), "it sits right after Your commands");
    h.check(area.querySelector(".modact__hint") && !area.querySelector(".pnotes__row"), "nothing yet, and a line saying what it's for");
    const type = (key, value) => {
      const i = area.querySelector(`[data-key="${key}"]`);
      i.value = value;
      i.dispatchEvent(new mod.win.Event("input", { bubbles: true }));
    };
    type("pnoteWho", "bowlofmak");
    type("pnoteText", "Stolen Valor Lead Mod");
    area.querySelector(".pnotes__add").requestSubmit();
    const rowOf = (login) => mod.$$(".modact__area--pnotes .pnotes__row").find((r) => r.querySelector(".pnotes__who")?.textContent === login);
    await h.until(() => rowOf("bowlofmak")?.querySelector(".pnotes__text")?.textContent === "Stolen Valor Lead Mod" && rowOf("bowlofmak").querySelector(".pnotes__x"), "the note in the list with its ×");
    h.check(!mod.$('.modact__area--pnotes [data-key="pnoteWho"]').value && !mod.$('.modact__area--pnotes [data-key="pnoteText"]').value, "the boxes empty once it's kept");
    h.pretendTwitch.say("bowlofmak", "trust me");
    await h.until(() => streamer.$$(".oc-line[data-login]").some((l) => l.dataset.login === "bowlofmak" && l.querySelector(".oc-ptag")?.textContent === "Stolen Valor Lead Mod"), "the note above bowlofmak's name in the streamer's dock");
    // Someone else's note shows who wrote it, with no × for this mod.
    streamerWatch.send({ t: "pnote", channel: "streamer", chatter: "hellofoxy", text: "Brings snacks" });
    await h.until(() => rowOf("hellofoxy")?.querySelector(".pnotes__by")?.textContent === "by streamer" && !rowOf("hellofoxy").querySelector(".pnotes__x"), "the streamer's own note, marked as theirs");
    rowOf("bowlofmak").querySelector(".pnotes__x").click();
    await h.until(() => !rowOf("bowlofmak"), "the mod's note gone from the list");
    await h.until(() => !streamer.$$(".oc-line[data-login]").some((l) => l.dataset.login === "bowlofmak" && l.querySelector(".oc-ptag")), "and from the streamer's dock");
    noErrors(streamer, mod);
  },
  async "Chat tools: the Mod tab folds Your commands, Chatter Notes for Streamer, Shout out and Gift a sub into one, under the redeems, and remembers it folded"(h) {
    const { mod } = await streamerAndMod(h);
    const fold = await h.until(() => mod.$(".modact .modfold"), "Chat tools in the Mod tab");
    const inside = () => [...mod.$$(".modfold__body > .modact__area")].map((a) => [...a.classList].find((c) => c.startsWith("modact__area--")).slice(14));
    await h.until(() => inside().includes("pnotes") && inside().includes("shout") && inside().includes("gift"), "notes, shout out and gift a sub inside it");
    const order = inside();
    h.check(order.indexOf("pnotes") < order.indexOf("shout") && order.indexOf("shout") < order.indexOf("gift") && (!order.includes("cmds") || order[0] === "cmds"), `in Alex's order: commands, notes, shout out, gift a sub (${order.join(", ")})`);
    h.check(!mod.$(".modact--low") && !mod.$$(".modact__area").some((a) => /--(cmds|pnotes|shout|gift)\b/.test(a.className) && !a.closest(".modfold")), "none of them left outside it");
    const later = [...mod.$$(".panel.mod > *")];
    h.check(later.indexOf(fold.closest(".modact")) < later.indexOf(mod.$(".panel.mod > .modfeed")), "above the mod feed, where Your commands began");
    mod.$(".modfold__toggle").click();
    await h.until(() => mod.$(".modfold--closed") && !mod.$(".modfold__body"), "it folds away");
    h.check(/Notes/.test(mod.$(".modfold__says")?.textContent) && mod.$(".modfold__toggle").getAttribute("aria-expanded") === "false", "folded, it says what's inside");
    h.check(mod.win.localStorage.getItem("chatToolsOpen") === "false", "and remembers it");
    mod.$(".modfold__toggle").click();
    await h.until(() => mod.$('.modfold__body [data-key="shoutTo"]') && !mod.$(".modfold--closed"), "it opens again");
    noErrors(mod);
  },

  async "a channel you don't mod: the Mod tab shows that channel with your favorite redeems, commands and gift a sub for it, not Beez's, it's never in the top row, and the name row brings you back to it"(h) {
    const streamerWatch = h.person("streamer");
    const modWatch = h.person("mod1");
    await h.friends(streamerWatch, modWatch);
    const mod = await h.panel("mod1", "ext", "watch=randomguy");
    await h.until(() => mod.$("#modBtn"), "the side panel");
    mod.$("#modBtn").click();
    mod.win.postMessage({ t: "ext-quick", channel: "randomguy", starred: ["Hydrate"], starredBy: { randomguy: ["Hydrate"], streamer: ["Posture check"] }, rewards: { randomguy: { icon: "", byTitle: { Hydrate: { cost: 500, color: "#5b9bff", img: "" } } } }, emotes: [] }, location.origin);
    await h.until(() => mod.$(".mod--visit .mod__name")?.textContent === "randomguy", "Mod about randomguy, the stream you're on");
    const favs = () => mod.$$(".modact__area--stars .modact__rname").map((x) => x.textContent);
    await h.until(() => favs().includes("Hydrate"), "randomguy's favorite redeem");
    h.check(!favs().includes("Posture check"), "and not the streamer's");
    h.check(mod.$(".modact__area--cmds") && mod.$(".modact__area--gift"), "your commands and gift a sub for randomguy");
    h.check(!mod.$(".modact__area--shout") && !mod.$(".modact__area--pnotes") && !mod.$(".modfeed"), "no shout out, chatter notes or mod feed where you don't mod");
    // Over to the streamer you mod, then back.
    const mine = await h.until(() => mod.$(".dot--chan"), "the streamer's dot in the bar");
    h.check(!mod.$$(".dot--chan").some((d) => /randomguy/.test(d.title)), "a channel you don't mod isn't in the top row");
    mine.click();
    await h.until(() => !mod.$(".mod--visit") && mod.$(".panel.mod .mod__name")?.textContent === "streamer", "the streamer's Mod tab");
    await h.until(() => mod.$$(".modact__area--stars .modact__rname").some((x) => x.textContent === "Posture check"), "with the streamer's favorite");
    const back = mod.$(".mod__where--back");
    h.check(back?.textContent === "Stream you're on: randomguy" && !mod.$$(".dot--chan").some((d) => /randomguy/.test(d.title)), "the name row says which stream you're on");
    back.click();
    await h.until(() => mod.$(".mod--visit .mod__name")?.textContent === "randomguy" && favs().includes("Hydrate"), "back on randomguy's");
    noErrors(mod);
  },

  async "link previews: in the streamer's chat dock a clip gets a card and a link gets one with its picture blurred (none in the mod's Twitch chat), and deleting the line takes the card away"(h) {
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.$(".oc-line"), "custom chat to start");
    const tw = await h.panel("mod1", "twitch");
    h.pretendTwitch.say("MiloMunch", "CLIPPED IT https://www.twitch.tv/streamer/clip/NattyTwentyRollD20-Xk3vQ9");
    const clipLine = await h.until(() => dock.$$(".oc-line[data-login]").find((l) => l.textContent.includes("CLIPPED IT")), "the clip line in the dock");
    const clip = await h.until(() => clipLine.querySelector(".oc-preview--clip"), "the clip's preview card");
    h.check(clip.querySelector(".oc-preview__title")?.textContent === "NAT 20 ON THE 99 ROLL" && clip.querySelector(".oc-preview__len")?.textContent === "0:28", "the clip's title and length");
    h.check(clip.getAttribute("href") === "https://www.twitch.tv/streamer/clip/NattyTwentyRollD20-Xk3vQ9" && clip.target === "_blank", "the card opens the clip");
    h.check(!clip.querySelector(".oc-preview__pic--hidden"), "a clip's picture is never blurred");
    h.pretendTwitch.say("hellofoxy", "this explains it https://streamspace.tv");
    const linkLine = await h.until(() => dock.$$(".oc-line[data-login]").find((l) => l.textContent.includes("this explains it")), "the link line in the dock");
    const link = await h.until(() => linkLine.querySelector(".oc-preview"), "the link's preview card");
    h.check(link.querySelector(".oc-preview__pic--hidden img") && link.querySelector(".oc-preview__sub")?.textContent === "StreamSpace", "the link's picture blurred until pointed at, and its site");
    const twLine = await h.until(() => [...tw.doc.querySelectorAll(".chat-line__message")].find((l) => l.textContent.includes("this explains it")), "the link line in the mod's Twitch chat");
    await new Promise((r) => setTimeout(r, 300)); // time a card would have needed
    h.check(twLine.querySelector(".link-fragment") && !tw.doc.querySelector(".tbc-linkcard, .oc-preview"), "the link, but no preview, in the mod's Twitch chat");
    (await h.until(() => [...linkLine.querySelectorAll("button")].find((b) => b.title === "Delete this message"), "the line's delete icon")).click();
    await h.until(() => linkLine.classList.contains("oc-line--gone") && !linkLine.querySelector(".oc-preview"), "the card gone with the deleted line");
    noErrors(dock);
    noErrors(tw);
  },

  async "ads three minutes and one minute off: the streamer sees it even with that number (or the whole row) switched off, in the mods' label, and the ad card opens again"(h) {
    try {
      h.pretendTwitch.adSoon(186);
      let dock = await h.panel("streamer", "obs");
      const ad = () => dock.$(".tally:not([hidden]) .tally__item--ad");
      const card = () => dock.$(".twad:not(.oc-pop-out)");
      const fold = async () => { (await h.until(() => card()?.querySelector(".twad__x"), "the ad card")).click(); h.check(card().classList.contains("twad--folded"), "folded away"); };
      await h.until(() => ad()?.classList.contains("tally__item--soon"), "the ad number in its dark green label");
      h.check(dock.win.getComputedStyle(ad()).backgroundColor === "rgb(6, 48, 31)" && ad().textContent.endsWith("until ads"), "the mods' green and words");
      await fold();
      dock.$(".tally-btn").click();
      dock.$('.picks [data-key="ad"]').click();
      h.check(!ad(), "taken out of the row, it's gone for now");
      await h.until(() => ad() && !card().classList.contains("twad--folded"), "three minutes off: the number is there anyway, and the card is open", 9000);
      dock.$('.picks [data-key="ad"]').click();
      dock.win.localStorage.setItem("streamStats", "false");
      dock.win.__streamStat("bits", 1);
      h.check(ad() && dock.$$(".tally .tally__item").length === 1, "the whole row off: only the time until ads");
      dock.win.localStorage.removeItem("streamStats");
      dock.close?.();
      h.pretendTwitch.adSoon(66);
      dock = await h.panel("streamer", "obs");
      await fold();
      await h.until(() => !card().classList.contains("twad--folded"), "one minute off: the card is open again", 9000);
    } finally {
      h.pretendTwitch.adSoon(450);
    }
  },
  async "the magnifier beside the message box looks up a name: recent names first, type to narrow, pick one to see what they said (new messages too), chat itself is left alone, and again closes it"(h) {
    const streamer = h.person("streamer"), mod1 = h.person("mod1");
    await h.friends(streamer, mod1);
    streamer.close();
    mod1.close();
    const dock = await h.panel("streamer", "obs");
    await h.until(() => dock.$(".oc-line") && dock.$(".oc-status")?.textContent === "Custom chat", "custom chat to start");
    h.pretendTwitch.say("MiloMunch", "the blue door is a trap");
    h.pretendTwitch.say("KCTurbo", "no it is not");
    await h.until(() => dock.$$(".oc-line[data-login]").some((l) => l.textContent.includes("no it is not")), "both lines");
    const btn = dock.$('.oc-emotebtn[title="Look up a name and see what they said"]');
    btn.click();
    const names = () => dock.$$(".oc-findlist__item .oc-findlist__name").map((n) => n.textContent);
    h.check(!dock.$(".oc-findbox").hidden && names().includes("KCTurbo"), "nothing typed: it offers who chatted lately");
    const box = dock.$(".oc-findbox__input");
    box.value = "milo";
    box.dispatchEvent(new dock.win.Event("input", { bubbles: true }));
    h.check(names().join() === "MiloMunch", "typing narrows the names");
    dock.$(".oc-findlist__item").click();
    const said = () => dock.$$(".oc-findlist__words").map((w) => w.textContent);
    h.check(dock.$(".oc-findlist__who")?.textContent === "MiloMunch", "their name is on top");
    for (let i = 0; i < 25; i++) h.pretendTwitch.say("MiloMunch", `filler ${i}`);
    await h.until(() => said().includes("filler 24"), "enough messages to scroll");
    const card = dock.$(".oc-findlist"), top = () => dock.$(".oc-findlist__who").getBoundingClientRect().top - card.getBoundingClientRect().top;
    h.check(card.scrollTop > 0 && top() >= 0 && top() < 3, "and stays there while their messages scroll");
    h.check(said().includes("the blue door is a trap") && !said().includes("no it is not"), "their messages, and no one else's");
    h.check(dock.$(".oc-card").hidden && dock.$$(".oc-list > .oc-line").every((l) => dock.win.getComputedStyle(l).display !== "none"), "no name card, and all of chat still shows");
    h.pretendTwitch.say("MiloMunch", "told you so");
    await h.until(() => said().includes("told you so"), "a new message from them joining the list");
    btn.click();
    h.check(dock.$(".oc-findbox").hidden && dock.$(".oc-findlist").hidden, "the magnifier again closes it");
  },
  async "names: everyone's is in their own Twitch color, in the OBS chat and the panels, with no bar or glow beside it, and a long one never runs over the status person"(h) {
    const streamer = h.person("streamer"), mod1 = h.person("mod1");
    await h.friends(streamer, mod1);
    streamer.close();
    mod1.close();
    const dock = await h.panel("streamer", "obs");
    const mod = await h.panel("mod1", "ext");
    await h.until(() => dock.$(".oc-line"), "custom chat to start");
    h.pretendTwitch.say("MiloMunch", "what color am I");
    const line = await h.until(() => dock.$$(".oc-line[data-login]").find((l) => l.textContent.includes("what color am I")), "the chat line");
    const white = (p, node) => p.win.getComputedStyle(node).color === "rgb(238, 246, 255)";
    const name = line.querySelector(".oc-name");
    h.check(name.style.color && !white(dock, name) && dock.win.getComputedStyle(name).backgroundImage === "none", "a chatter's name is in their own color in the streamer's chat, with nothing beside it");
    const owner = await h.until(() => mod.$(".mod__status") && mod.$(".mod__name"), "the streamer's name and status in the mod panel");
    h.check(mod.win.getComputedStyle(owner).color === "rgb(255, 127, 80)", "the streamer's name is in their own color in the mod panel");
    h.check(mod.win.getComputedStyle(owner).backgroundImage === "none", "no bar or glow beside it");
    // A narrow panel with a long name and long words at the right: everything keeps its own room.
    const head = owner.closest(".mod__head");
    head.style.width = "600px";
    owner.textContent = "tallglassofbees";
    const full = owner.getBoundingClientRect().width;
    head.style.width = "250px";
    const status = head.querySelector(".mod__status"), where = head.querySelector(".mod__where");
    where.textContent = "Stream you're on: somebodyelse";
    const box = (n) => n.getBoundingClientRect();
    h.check(box(owner).right <= box(status).left && box(status).right <= box(where).left && box(where).right <= box(head).right + 1, "the name, the status person and the words don't overlap");
    h.check(Math.abs(box(owner).width - full) < 0.01, "the words give way before the name does");
    noErrors(dock);
    noErrors(mod);
  },

  async "the emote picker: the streamer's own on top, then the favorites pinned in the extension, then the rest, and searching leaves out parts with no match"(h) {
    const dock = await h.panel("streamer", "obs");
    const side = await h.panel("streamer", "ext");
    await h.until(() => dock.$(".oc-line") && side.$("#main > *"), "custom chat and the side panel to start");
    dock.$('.oc-emotebtn[title="Emotes"]').click();
    const parts = () => dock.$$(".oc-picker__part").map((p) => [p.querySelector(".oc-picker__title").textContent, ...[...p.querySelectorAll(".oc-picker__emote")].map((b) => b.title)].join(" "));
    const is = (want) => JSON.stringify(parts()) === JSON.stringify(want);
    const pin = (...names) => side.win.postMessage({ t: "ext-quick", channel: "streamer", starred: [], starredBy: {}, rewards: {}, emotes: names.map((name) => ({ name, url: "https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/1.0" })) }, location.origin);
    await h.until(() => is(["streamer's emotes PogChamp LUL", "All emotes Kappa 4Head"]), "the two parts without favorites");
    pin("Kappa", "MyFave");
    await h.until(() => is(["streamer's emotes PogChamp LUL", "Favorites Kappa MyFave", "All emotes Kappa 4Head"]), "the favorites in the middle");
    const search = dock.$(".oc-picker__search");
    search.value = "KAP";
    search.dispatchEvent(new Event("input", { bubbles: true }));
    h.check(is(["Favorites Kappa", "All emotes Kappa"]), `only parts that match: ${parts()}`);
    dock.$(".oc-picker__emote").click();
    h.check(dock.$(".oc-input").value === "Kappa ", "a click puts the emote in the message box");
    pin();
    await h.until(() => is(["All emotes Kappa"]), "the favorites gone once the last is unpinned");
    pin("Kappa");
    await h.until(() => is(["Favorites Kappa", "All emotes Kappa"]), "the favorite back");
    // A dock opened later asks for them.
    dock.win.localStorage.removeItem("favEmotes");
    const later = await h.panel("streamer", "obs");
    await h.until(() => later.$(".oc-line"), "the later dock to start");
    later.$('.oc-emotebtn[title="Emotes"]').click();
    await h.until(() => later.$$(".oc-picker__title").some((t) => t.textContent === "Favorites"), "the later dock to have the favorites");
    noErrors(dock, side, later);
  },

  async "a click on a number above the streamer's chat turns it into a line, remembered, and another click brings it back"(h) {
    const dock = await h.panel("streamer", "obs");
    const item = (p, key) => p.$(`.tally:not([hidden]) .tally__item--${key}`);
    const num = (p, key) => item(p, key)?.querySelector(".tally__num").textContent;
    await h.until(() => Number(num(dock, "now")) > 0, "the numbers above chat");
    item(dock, "now").click();
    item(dock, "subs").click();
    h.check(num(dock, "now") === "—" && num(dock, "subs") === "—" && /^\d/.test(num(dock, "avg")), "only the clicked numbers are lines");
    h.check(!/\d/.test(item(dock, "now").title) && !item(dock, "subs").dataset.tip, "no number in their pop-ups");
    h.check(JSON.parse(dock.win.localStorage.getItem("tallyHid")).join() === "now,subs", "remembered on this computer");
    item(dock, "now").click();
    item(dock, "subs").click();
    h.check(/^\d/.test(num(dock, "now")) && num(dock, "subs") === "0" && item(dock, "subs").dataset.tip, "back to numbers");
    noErrors(dock);
  },

  async "the stream report: a button at the end of the numbers drops a list over chat of who subbed, resubbed, gifted (and to whom), cheered, used Power-ups, followed, and which mods were here; the names stay on this computer"(h) {
    const dock = await h.panel("streamer", "obs", "mods=mod1,mod2");
    await h.until(() => Number(dock.$(".tally__item--now .tally__num")?.textContent) > 0, "the numbers above chat");
    await h.until(() => /Welcome to/.test(dock.$("#live")?.textContent || ""), "custom chat to connect");
    const tw = h.pretendTwitch;
    tw.notice("sub", { who: "NewPal", fields: { sub: { sub_tier: "1000", is_prime: false, duration_months: 1 } } });
    tw.notice("resub", { who: "OldPal", fields: { resub: { cumulative_months: 9, sub_tier: "1000" } } });
    for (const to of ["LuckyOne", "LuckyTwo"]) tw.notice("sub_gift", { who: "GiftGiver", fields: { sub_gift: { recipient_user_name: to, recipient_user_login: to.toLowerCase(), sub_tier: "1000" } } });
    tw.notice("gift_paid_upgrade", { who: "KeptIt", fields: { gift_paid_upgrade: { gifter_is_anonymous: false, gifter_user_name: "KindSoul", gifter_user_login: "kindsoul" } } });
    tw.notice("gift_paid_upgrade", { who: "KeptToo", fields: { gift_paid_upgrade: { gifter_is_anonymous: true } } });
    tw.chat("Cheery", "yay", { bits: 100 });
    tw.chat("Cheery", "again", { bits: 150 });
    tw.follow("Followy");
    tw.follow("Followy"); // following again is still one follower
    tw.follow("Followz");
    tw.power("Powerful", "celebration", 50);
    const raid = tw.raid();
    tw.join("mod1");
    await h.until(() => dock.$(".tally__item--subs .tally__num").textContent === "6", "the six subs counted");
    const btn = dock.$(".tally > .tally__report");
    h.check(btn && btn === dock.$(".tally").lastElementChild, "the report button at the right end of the numbers");
    btn.click();
    const box = await h.until(() => dock.$(".report:not([hidden])"), "the report to drop down");
    const part = (title) => [...box.querySelectorAll(".report__part, .report__group")].find((p) => p.querySelector(".report__head > span, .report__big")?.firstChild?.textContent === title);
    const says = (title) => part(title)?.textContent || "";
    await h.until(() => /Powerful/.test(says("Power-ups")) && /Followy/.test(says("New followers")), "everything in the report");
    h.check(/NewPal/.test(says("New subs")) && !/OldPal/.test(says("New subs")), "new subs: NewPal");
    h.check(/KeptItkept the gift sub from KindSoul/.test(says("New subs")) && /KeptTookept the gift sub from Anonymous/.test(says("New subs")), `gift upgrades: who first gifted it (got ${says("New subs")})`);
    h.check(/OldPal/.test(says("Resubs")), "resubs: OldPal");
    h.check(/GiftGiver.*gave 2.*LuckyOne, LuckyTwo/.test(says("Gift subs")), `gift subs: who gave and who got them (got ${says("Gift subs")})`);
    h.check(/Cheery250 bits/.test(says("People who cheered")) && part("Bits").querySelector(".report__total").textContent === "250", "bits: one line per person, added up");
    h.check(/On-screen celebration/.test(says("Power-ups")) && /50 bits/.test(says("Power-ups")) && !box.querySelector(".report__ask"), "Power-ups: who, which and the bits, with no ask (allowed)");
    h.check(part("New followers").querySelectorAll(".report__name").length === 2, "a follow again isn't listed twice");
    const [n1, n2] = part("New followers").querySelectorAll(".report__name");
    const nameSize = parseFloat(dock.win.getComputedStyle(n1).fontSize), rowSize = parseFloat(dock.win.getComputedStyle(part("Power-ups").querySelector(".report__head")).fontSize);
    h.check(n2.getBoundingClientRect().top >= n1.getBoundingClientRect().bottom - 1 && Math.abs(n2.getBoundingClientRect().left - n1.getBoundingClientRect().left) < 1, "names one under the other, not side by side");
    h.check(nameSize === rowSize + 2, `names 2px bigger than the Power-ups row (name ${nameSize}, row ${rowSize})`);
    h.check(/mod1/.test(says("Mods who came by")) && !/mod2/.test(says("Mods who came by")), "mods in chat: only the mods who were here");
    await h.wait(250); // after it slides in
    h.check(box.getBoundingClientRect().top >= dock.$(".tally").getBoundingClientRect().bottom - 1 && box.getBoundingClientRect().top < dock.$("#live").getBoundingClientRect().top + 40, `dropped down right under the numbers, over chat (box ${box.getBoundingClientRect().top}, numbers ${dock.$(".tally").getBoundingClientRect().bottom}, chat ${dock.$("#live").getBoundingClientRect().top})`);
    await h.until(() => part("Raids in")?.textContent.includes(`${raid.from}${raid.count.toLocaleString()} raider`), `who raided in, and with how many (got ${says("Raids in")})`);
    h.check(part("Raids in").querySelector(".report__total").textContent === "1", "one raid, listed once");
    // A mod who leaves stays on the list: it's everyone who came by, not who's here now.
    tw.part("mod1");
    await h.wait(200);
    tw.follow("Followq"); // draws the list again
    await h.until(() => /Followq/.test(says("New followers")), "the list drawn again");
    h.check(/mod1/.test(says("Mods who came by")), "a mod who left is still listed");
    // The estimated payout: 6 Tier 1 subs at half of $5.99, and 250 bits at a cent.
    const pay = await h.until(() => part("Estimated payout"), "the estimated payout");
    h.check(pay === pay.parentElement.lastElementChild && parseFloat(dock.win.getComputedStyle(pay).borderTopWidth) === 1, "at the very bottom, with a line above it");
    h.check(pay.querySelector(".report__total").textContent === "~$20" && pay.querySelector(".paybadge--partner")?.getAttribute("aria-label") === "Partner", `about $20, with the partner badge (got ${pay.textContent})`);
    h.check(/Subs~\$18/.test(pay.textContent) && /Bits~\$2\.50/.test(pay.textContent) && /70\/30 split~\$28/.test(pay.textContent), `subs, bits and 70/30 (got ${pay.textContent})`);
    tw.notice("sub", { who: "PrimePal", fields: { sub: { sub_tier: "1000", is_prime: true, duration_months: 1 } } });
    tw.notice("resub", { who: "BigPal", fields: { resub: { cumulative_months: 3, sub_tier: "3000" } } });
    await h.until(() => /Subs~\$33/.test(part("Estimated payout").textContent), "Prime at $2.25 and Tier 3 at half of $24.99");
    h.check(!/tiers|pay/i.test(JSON.stringify(dock.win.__tallyShare())), "no money in what's shared");
    // Kept on this computer only: what the relay and the mods get has no names.
    h.check(JSON.parse(dock.win.localStorage.getItem("streamTally")).who.subs[0].name === "NewPal", "the names kept with the numbers, on this computer");
    h.check(!("who" in dock.win.__tallyShare()) && !JSON.stringify(dock.win.__tallyShare()).includes("NewPal"), "no names in what's shared");
    // Escape closes it, and the button has the focus again; so does a click outside.
    dock.win.document.dispatchEvent(new dock.win.KeyboardEvent("keydown", { key: "Escape" }));
    h.check(box.hidden && dock.doc.activeElement === btn && btn.getAttribute("aria-expanded") === "false", "Escape closes it");
    btn.click();
    h.check(!box.hidden, "open again");
    dock.$("#live").click();
    h.check(box.hidden, "a click outside closes it");
    noErrors(dock);
  },

  async "the test site's pretend dock starts with made-up raids, followers, subs and bits, and the counts match the names"(h) {
    const dock = await h.panel("streamer", "obs", "filled");
    await h.until(() => dock.$(".tally__item--subs .tally__num")?.textContent === "13", "the made-up subs");
    dock.$(".tally__report").click();
    const text = dock.$(".report").textContent;
    h.check(/Raids in3CozyCarla42 raidersRetroRandy118 raidersMossyMonk1 raider/.test(text) && /New followers7/.test(text) && /NightOwlNellgave 5/.test(text), `raids, followers and gifts (got ${text})`);
    const t = dock.win.__tallyShare();
    h.check(t.subs === 13 && t.bits === 1900 && t.follows === 7, "the numbers above chat match");
    const plain = await h.panel("streamer", "obs");
    h.check(!/CozyCarla/.test(plain.$(".report")?.textContent || ""), "nothing made up without it");
    noErrors(dock, plain);
  },

  async "the stream report's estimated payout: an affiliate gets the A badge, and someone who's neither gets no estimate"(h) {
    for (const kind of ["affiliate", ""]) {
      const dock = await h.panel("streamer", "obs", `paykind=${kind}`);
      await h.until(() => Number(dock.$(".tally__item--now .tally__num")?.textContent) > 0, "the numbers above chat");
      dock.$(".tally__report").click();
      await h.wait(100);
      h.check(kind ? dock.$(".report .paybadge--affiliate")?.textContent === "A" : !dock.$(".report__group--pay"), kind ? "the A badge" : "no estimate");
      noErrors(dock);
    }
  },

  async "the stream report without the bits permission: Power-ups that show in chat still count, with an Allow to list them all"(h) {
    h.pretendTwitch.scopes(["user:read:chat", "user:write:chat", "user:read:emotes", "moderator:manage:banned_users", "moderator:manage:chat_messages", "moderator:manage:automod"]);
    try {
      const dock = await h.panel("streamer", "obs");
      await h.until(() => Number(dock.$(".tally__item--now .tally__num")?.textContent) > 0, "the numbers above chat");
      await h.until(() => /Welcome to/.test(dock.$("#live")?.textContent || ""), "custom chat to connect");
      await h.wait(300);
      h.pretendTwitch.chat("Sparkly", "look at me", { kind: "power_ups_message_effect" });
      dock.$(".tally__report").click();
      await h.until(() => /Sparkly/.test(dock.$(".report").textContent), "the message effect in the report");
      h.check(/Message effect/.test(dock.$(".report").textContent) && dock.$(".report__ask .report__allow"), "named, with an Allow for the rest");
      noErrors(dock);
    } finally {
      h.pretendTwitch.scopes(null);
    }
  },

  async "a setup kept on your account: off until you start it, only its own things, yours alone, and gone when it's turned off"(h) {
    const ask = (who, body) => h.relayPost("/api/setup", { token: `dev:${who}`, ...body });
    h.check((await ask("mod1", { do: "get" })).body.on === false, "off to begin with");
    h.check((await ask("mod1", { do: "put", rev: 0, keys: { quickPhrases: ["gg"] } })).body.on === false, "nothing is kept without turning it on");
    const first = await ask("mod1", { do: "put", start: true, rev: 0, keys: { quickPhrases: ["gg"], privateNotes: ["x"], "person:bob": { note: "x" }, hubToken: "x" } });
    h.check(first.body.on && first.body.rev === 1, "turned on");
    const got = (await ask("mod1", { do: "get" })).body;
    h.check(JSON.stringify(got.keys) === '{"quickPhrases":["gg"]}', `only what a setup holds: ${JSON.stringify(got.keys)}`);
    h.check((await ask("mod2", { do: "get" })).body.on === false, "nobody else gets it");
    h.check((await ask("mod1", { do: "put", rev: 0, keys: { quickPhrases: [] } })).body.stale === true, "a computer that's behind has to catch up first");
    await ask("mod1", { do: "put", rev: 1, keys: { dmChime: false } });
    h.check(JSON.stringify((await ask("mod1", { do: "get", since: 1, for: "mod1" })).body.keys) === '{"dmChime":false}', "only what's new");
    h.check((await ask("mod1", { do: "put", rev: 2, keys: { quickPhrases: ["x".repeat(100500)] } })).status === 413, "too big is turned away");
    h.check((await h.relayPost("/api/setup", { token: "nonsense", do: "get" })).status === 401, "a bad sign-in is turned away");
    h.check((await h.relayPost("/api/setup", { token: "dev:mod1", do: "get" }, "https://evil.example")).status === 403, "another site is turned away");
    h.check((await ask("mod1", { do: "off" })).body.on === false && (await ask("mod1", { do: "get" })).body.on === false, "off deletes it");
    h.check((await ask("mod1", { do: "put", rev: 2, keys: { dmChime: true } })).body.on === false, "and an old computer can't bring it back");
  },

  async "Delete my data deletes the setup kept on your account"(h) {
    const ask = (who, body) => h.relayPost("/api/setup", { token: `dev:${who}`, ...body });
    for (const who of ["mod1", "mod2"]) await ask(who, { do: "put", start: true, rev: 0, keys: { quickPhrases: ["gg"] } });
    const p = h.person("mod1");
    await p.ready;
    p.send({ t: "forget", confirm: "mod1" });
    await h.until(async () => (await ask("mod1", { do: "get" })).body.on === false, "the setup to be gone");
    h.check((await ask("mod2", { do: "get" })).body.on === true, "someone else's stays");
  },

  async "Settings: the switch for keeping your setup on your account asks the extension, and says when it was saved"(h) {
    const p = await h.panel("mod1", "ext");
    const said = [];
    const listen = (e) => e.source === p.win && String(e.data?.t).startsWith("ext-setup") && said.push(e.data);
    addEventListener("message", listen);
    try {
      const tell = (m) => p.win.postMessage(m, location.origin);
      await h.until(() => p.$(".ext-gear"), "the gear");
      p.$(".ext-gear").click();
      await h.until(() => said.some((m) => m.t === "ext-setup-get"), "the panel to ask the extension");
      tell({ t: "ext-settings", features: [{ key: "emotes", label: "Pinned emotes" }], off: [] });
      await h.until(() => p.$(".xset__keep"), "the settings");
      h.check(!p.$(".xset__setup"), "an extension that says nothing about it: no switch");
      tell({ t: "ext-setup", on: false, at: 0 });
      const box = await h.until(() => p.$(".xset__setup .set__switch"), "the switch");
      h.check(!box.checked && /Notes about people aren't included/.test(p.$(".xset__setupsub").textContent), "off, and it says what goes");
      box.click();
      await h.until(() => said.some((m) => m.t === "ext-setup-set" && m.on === true), "the extension to be asked");
      h.check(p.$(".xset__setup .set__switch").disabled, "waiting");
      tell({ t: "ext-setup", on: true, at: Date.now() });
      await h.until(() => /^Saved today at /.test(p.$(".xset__setupsub").textContent), "when it was saved");
      tell({ t: "ext-setup", on: true, at: 0, why: "signin" });
      await h.until(() => /Sign in again/.test(p.$(".xset__setupsub").textContent), "what's wrong");
      noErrors(p);
    } finally {
      removeEventListener("message", listen);
    }
  },
};
