// The StreamSpace dashboard: a watching page for mods and for people who hang out on
// Twitch with other people. A "StreamSpace" button sits in Twitch's top bar, next to
// Following and Browse. It opens a page of our own over Twitch:
//
// - one big main stream. It starts on the channel you were watching; otherwise the one
//   you had up last time if it's live, otherwise your first pinned channel that's live;
// For the channels you mod, the number of people in chat shows beside the viewers (asked by
// background.js with the hub's sign-in; Twitch only tells a channel's mods).
//
// - the bar across the top: a sword, then the pictures of the channels you mod (online ones on
//   the left, drag to reorder; click one to make it the main stream). No switch to your featured
//   channels any more (the owner, 2026-12-27). The glow in the bar's left corner says where you are:
//   blue, a pixel nebula in halftone dots with pixel stars and a comet over it, on any stream; green on one you mod; pink on
//   one you're a VIP in. The sword is soft gray and points down; on a stream you mod it's green,
//   points up to the right, and spins on its own line for the first 2.5 seconds. The bar is nearly
//   black. Its icons, like all the dashboard's, are filled-in pixel art (ART). While the main stream is one you mod, the streamer's numbers from their OBS dock are
//   there (viewers, average, chatters, follows, subs, bits, about how much that made), at its right
//   end, with a scroll button that lists every number and stars the ones in the bar, then its other mods' pictures, ringed by how lately they chatted there.
// - a strip of pictures down the left edge, like Twitch's own sidebar when it's folded:
//   your pinned channels (pinchannels.js), live ones first, and under them the other
//   channels you follow that are live (read off Twitch's own sidebar, which is still there
//   underneath), then the ones that are offline. At its top are the streak things from that sidebar: the Streak Saver's switch
//   and the "Save your Streak" rows (streaksaver.js still does the saving), and a live
//   channel's watch streak shows on it. The list scrolls. Hover one for its name, with two small
//   icons beside it for a live one: open it as the main stream, or in the side panel. Click a
//   live one to make it the main stream, an offline one for its past broadcasts. The
//   arrow at its top opens it out into a full list like Twitch's sidebar (picture, name,
//   game, viewers) and folds it back; which way you left it is remembered. Opened out, three
//   icons beside each name open it as the main stream, in the side panel or in a new tab, and a
//   volume slider at the top is the master volume: how loud whatever you switch to is, with a
//   mute for everything (setHouse). Right-click a
//   picture there, or in the bar along the top, to open that channel as the main stream, in the
//   side panel or in a new tab. The switch beside the StreamSpace logo
//   goes back to regular Twitch, on the same channel; Twitch's own top bar has the same switch in
//   the same spot (the owner, 2026-12-25);
// - the side panel, the column left of chat, is for more streams, small (the owner, 2026-12-29): its
//   button on the right rail, or in the bottom bar, pulls it out. Up to four play in there, and
//   under them is the list of who you can add: your pinned channels, then the other live ones
//   you follow. A small video has a name bar with its buttons: beside the main stream, make it
//   the main stream, switch the chat to it (again: back to the main one's), close. Drag the line
//   under it to make it bigger or smaller, the panel's edge for all of them, one onto another to
//   trade places. Dragging it onto the main stream (or its layout button) swaps the two: the one
//   that becomes the main stream plays with sound; the one that moves aside goes mute;
// - chat on the right, as panels like Mod View's: each stream's chat button opens or closes
//   its chat, a panel closes, moves by its name bar and resizes. Its name bar has the
//   channel's picture, name and live viewers, and with more than one stream on screen an arrow
//   by the name that switches it to another one's chat, small ones too. The chat button on the right rail closes the
//   main stream's chat and brings it back. With one chat open
//   it follows the main stream;
// - a bar along the bottom, under the main stream and the side panel: a button that pauses
//   or plays the main stream (double-click it for every stream) and, with side streams up,
//   each stream on screen right beside it: its picture (click to pause or play that one), its
//   name (click for its channel page), a mute button and its volume slider. At the far right is Secret Chat:
//   a small box that pops up and posts a line in the main stream's chat for your connections.
//   The streamer never sees it. It's the same thing as Secret Chat in Twitch's chat header
//   (modtalk.js), and chatnotes.js draws it in the chat. Left of it is Whispers: your regular
//   Twitch Whispers, Twitch's own list and conversations, brought up over the dashboard,
//   with how many you haven't read. Right of it, only while the main stream's streamer is one
//   you're connected with, is Streamer messages: the same feed and message box as the module,
//   popped up over the bar for a quick word.
// - the main stream's numbers (who, what they're playing, how many are watching, how many
//   are in chat if you mod there, how long they've been live) sit inside its card, at the
//   left of Twitch's row of buttons (follow, subscribe, the pin) under the video.
// - a side stream is only its picture. Click anywhere on it to pause or play it. Hover it for
//   a big pause/play button and, beside it, a sound button that's also a volume knob: click to
//   mute or unmute, drag up or down (or scroll) to turn it up or down.
//
// Every live stream is its own Twitch channel page trimmed to the video, a past broadcast is
// Twitch's embeddable player, and every chat is Twitch's own, so you stay signed in, can chat
// anywhere, and watching counts toward channel points and streaks (Twitch pays points for only
// two streams at a time; no mark says which, the owner, 2026-12-23). They're never moved in the page once made (a moved frame reloads):
// swapping and reordering only changes where each one is drawn. The page's own video is
// paused while the dashboard is up. The address gets "#streamspace", so a refresh keeps the
// dashboard and the browser's Back button leaves it.
//
// - click an offline channel on the left strip and its most recent past broadcast plays as the
//   main stream, nothing else. The right of its row, where a live one says "Quick view", says
//   "Library": a list of its past broadcasts slides out beside the strip (so does a double-click
//   on a pinned one that's live). A row in there works like a channel's: click it and it plays
//   as the main stream, its right part is the small video above the name, and a quiet icon is
//   Twitch in a new tab (the owner, 2026-12-27).
//   A channel on screen that isn't live plays its most recent past broadcast instead of
//   Twitch's "offline" card (not for the first two minutes after a stream ends). When a stream
//   raids out, the channel it raided takes its place (the owner, 2026-12-24). A past broadcast keeps its channel's chat, and
//   sits in a spot like any stream: drag or double-click it to the main
//   spot, turn it up or down, pause it. The list is a public lookup from Twitch by channel
//   name (the same way the reward search asks); nothing about you is sent, and it isn't kept.
// - a slim rail down the far right edge, with the StreamSpace logo at its very bottom: it
//   opens the pop-out panel (panel.html) in Chrome's side panel, the same one the toolbar
//   icon opens (the owner, 2026-12-26).
//
// - the right rail's coin pulls out Redeems, another module: the
//   main stream's channel points rewards, the ones you starred (the star in Twitch's
//   rewards menu, rewardsearch.js, "starredRewards") at the top, then the rest. Click one
//   (tiles like Twitch's own rewards menu, with a search box at the top). Click one
//   and it opens in that stream's chat, ready for you: the Redeem press stays yours
//   (splitframes.js, inside the chat, opens it). The star on a row pins or unpins it. The
//   list is a public lookup from Twitch by channel name, kept ten minutes in memory.
//
// - the modules (Redeems, Emotes, Messenger and the rest, on the right rail) all open in one
//   column to the right of chat, one above the other (the owner, 2026-12-29; the small ones were in
//   the side panel before). The star on a module's bar makes it a favorite: those come first on
//   the rail, and they're the same favorites in Chrome's side panel (the owner, 2026-12-26). Drag a
//   module's name bar to reorder it, its top edge to trade height, its arrow to fold it; with
//   more open than fits, the column scrolls.
//
// - Emotes (the smiling face on the rail) is a small module: your favorites
//   (the ones you pinned in Twitch's emote picker), then your pinned channels (each folded shut),
//   then the stream you're on, then every other channel you have emotes from. Click one and
//   it goes in the main stream's chat box; sending stays yours.
// - Text and commands (the box with the typing mark) is another, with a tab for each: your
//   saved texts, and your chat commands with shout out and gift a sub. (These three were tabs
//   of one module, Interactions, until the owner had them split up, 2026-12-24.)
// - Streamer messages (the speech bubble on the rail) is a small module too: the group feed
//   with the message box under it (Question, Mod message, !vanish).
// - Secret Chat is one as well, only as tall as its box. While it's on screen the button in the
//   bottom bar goes to it instead of popping up a second box (the owner, 2026-12-26).
// - Connections (the two people), Mod tools (the sword) and Messenger are whole pages, so they
//   get more of the column's height and only one of the three is open at a
//   time. Connections is the StreamSpace panel's Messages page (your profile and everything
//   under it); Mod tools is its Mod tools page, for the main stream, and only there while
//   the main stream is a channel you mod.
// - a featured past broadcast has a strip under its video for moving through it exactly, like
//   Twitch's clip editor: the whole broadcast with your
//   bookmarks as small marks, and under it a close-up line you drag (the owner, 2026-12-23). Its
//   Clip button lets you drag across parts of it and make each a Twitch clip (2026-12-26).
// - Bookmarks (the bookmark on the rail) is a small module: for each stream on screen, a
//   button that marks this moment and the list of what you've marked, each with a note you
//   can type, − and + to move it, and × to delete it. Click a time to jump there (a past
//   broadcast, or a live stream Twitch lets you rewind). The bookmark on the main stream's
//   bar marks it without the module; side streams have none (the owner, 2026-12-23). They're the same marks as on Twitch itself: vodmarks.js runs
//   inside each stream and does the marking and saving; this only asks it and shows them.
// - the chats have the line buttons they have on Twitch's own page: note (reply), highlight
//   and flag (flag.js and chatnotes.js run inside them, see tbcDashChat in settings.js).
//
// - while a past broadcast is on screen, its channel's chat bar has three small buttons: replay
//   (what was said at that point of the broadcast, moving along with the video) and live (the
//   channel's chat right now), and between them StreamSpace: everything said through StreamSpace
//   during that broadcast in one list, start to end, wherever the video is (the owner, 2026-12-25). One you clicked (an offline channel on the left strip,
//   or one in its list) starts on replay; any other starts on live (the owner, 2026-12-23). The replay is read from
//   Twitch's own replay chat on the broadcast's page here, kept in memory while it's up, never saved.
//
// Saved in chrome.storage.local: "dashState" { main, side: [a, b, ...], mods, modW, rtab, rowH, sideW, sideH, sideOpen, theater, theaterSide, railOpen, railTheater, railBack, rrailShut, chatW, master, house, houseMute,
// vods: { "vod:<id>": { login, title, at, len } } for the past broadcasts on screen },
// replay: [the ones showing their own chat], said: [the ones showing only StreamSpace's lines] }, only on this computer.
//
// "dashLast" { row, mods, quick, faces, live, title, stats, ad } is only for a steady start: what the bars
// showed last time, so they open that way instead of moving as each piece comes in (see
// keepLast). Only on this computer too, left out of backups, and gone when you sign out.
//
// Wrapped so its names don't clash with the other scripts, and only started if it's
// switched on (settings.js). dev/dashboard-harness.html tries it without Twitch: it sets
// window.tbcDashTest to swap the players and chats for stand-ins.
whenOn("dashboard", "StreamSpace dashboard", () => {
  const test = window.tbcDashTest;
  if ((window.top !== window && !window.tbcDashTest) || (location.hostname !== "www.twitch.tv" && !test)) return;

  // The main stream in this page's own player instead of a frame, so ads show (ownplayer.js).
  // Null unless it's switched on in Settings; then a tile it plays for has `tbcOwn`.
  const OWN = window.tbcOwnPlayer || null;
  const HASH = "#streamspace";
  const REFRESH_MS = 2 * 60 * 1000;
  // The StreamSpace mark (as on the hub button, hub.js).
  const MARK = '<svg viewBox="70 45 760 760" fill="currentColor" aria-hidden="true"><path d="M125,50l-50,125v475h150v100h100l100-100h125l175-175V50H125ZM650,450l-100,100h-150l-100,100v-100h-125V125h475v325Z"/><path d="M429.87,215.86c0-28.14,23-50.96,51.36-50.96s51.36,22.81,51.36,50.96-23,50.97-51.36,50.97-51.36-22.82-51.36-50.97ZM481.22,279.02c-18.07,0-34.54,6.62-47.21,17.5-7.41-20.96-27.47-36.01-51.13-36.01-14.51,0-27.66,5.69-37.38,14.9-4.9-15.1-19.16-26.04-36.02-26.04-20.89,0-37.83,16.8-37.83,37.54h-.12v65.06h56.98v55.55h80.24v67.42h144.73v-124.23c0-39.59-32.35-71.69-72.25-71.69ZM382.89,251.36c21.29,0,38.54-17.12,38.54-38.25s-17.25-38.24-38.54-38.24-38.53,17.12-38.53,38.24c0,21.13,17.26,38.25,38.53,38.25ZM309.49,242.98c14.85,0,26.9-11.94,26.9-26.69s-12.04-26.69-26.9-26.69-26.89,11.94-26.89,26.69c0,14.74,12.04,26.69,26.89,26.69Z"/></svg>';
  // The name in the logo's own letters, all lowercase (the owner, 2026-12-22): the shapes from
  // icons/lockup-white.svg, without the mark.
  const WORD = '<svg class="tbc-word" viewBox="834 147 3031 459" fill="currentColor" aria-hidden="true"><defs><clipPath id="tbcw-r3"><rect x="2037.6" y="277.0" width="155.0" height="300"/><rect x="2111.8" y="230" width="48.2" height="80"/><circle cx="2160.0" cy="277.0" r="32.6"/></clipPath><clipPath id="tbcw-m6a"><rect x="2037.6" y="277.0" width="300" height="300"/><rect x="2111.8" y="230" width="300" height="300"/></clipPath><clipPath id="tbcw-m6b"><rect x="2099.7999999999997" y="300" width="300" height="300"/><rect x="2111.7999999999997" y="230" width="300" height="300"/></clipPath></defs><path transform="translate(-1492.0 0)" d="M2549.09,424.13c0,17.98-4.38,33.38-13.13,46.19-8.75,12.81-21.68,22.52-38.79,29.12-17.11,6.6-37.92,9.91-62.42,9.91s-43.44-3.58-60.15-10.74c-16.71-7.16-29.04-16.11-37-26.85-7.96-10.74-11.93-21.52-11.93-32.34,0-7.16,2.54-13.29,7.64-18.38,5.09-5.09,11.54-7.64,19.33-7.64,6.84,0,12.09,1.67,15.75,5.01,3.66,3.34,7.16,8.04,10.5,14.08,6.68,11.62,14.68,20.29,23.99,26.02s22,8.59,38.07,8.59c13.05,0,23.75-2.9,32.1-8.71,8.35-5.81,12.53-12.45,12.53-19.93,0-11.46-4.34-19.81-13.01-25.06-8.67-5.25-22.96-10.26-42.84-15.04-22.44-5.57-40.7-11.42-54.78-17.54-14.08-6.12-25.34-14.2-33.78-24.23-8.44-10.02-12.65-22.35-12.65-37,0-13.05,3.9-25.38,11.7-37,7.79-11.61,19.29-20.89,34.49-27.81,15.19-6.92,33.54-10.38,55.02-10.38,16.87,0,32.02,1.75,45.47,5.25,13.45,3.5,24.66,8.2,33.66,14.08,8.99,5.89,15.83,12.41,20.53,19.57,4.69,7.16,7.04,14.16,7.04,21,0,7.48-2.51,13.61-7.52,18.38-5.01,4.77-12.14,7.16-21.36,7.16-6.68,0-12.38-1.91-17.07-5.73-4.7-3.82-10.07-9.55-16.11-17.19-4.93-6.36-10.74-11.46-17.42-15.28s-15.75-5.73-27.21-5.73-21.56,2.51-29.36,7.52c-7.8,5.01-11.7,11.26-11.7,18.74,0,6.84,2.86,12.45,8.59,16.83,5.73,4.38,13.45,8,23.15,10.86,9.7,2.86,23.07,6.37,40.1,10.5,20.21,4.93,36.72,10.82,49.53,17.66,12.81,6.84,22.52,14.92,29.12,24.23,6.6,9.31,9.91,19.93,9.91,31.87Z"/><path transform="translate(261.4 0)" d="M863.96,250.12h7.16v-39.15c0-10.5.28-18.74.84-24.7.56-5.97,2.11-11.1,4.65-15.4,2.54-4.45,6.21-8.07,10.98-10.86,4.77-2.78,10.1-4.18,15.99-4.18,8.27,0,15.75,3.1,22.44,9.31,4.45,4.14,7.28,9.19,8.47,15.16s1.79,14.44,1.79,25.42v44.4h23.87c9.23,0,16.27,2.19,21.12,6.56,4.85,4.38,7.28,9.99,7.28,16.83,0,8.75-3.46,14.88-10.38,18.38-6.92,3.5-16.83,5.25-29.72,5.25h-12.17v119.82c0,10.19.36,18.02,1.07,23.51.72,5.49,2.62,9.95,5.73,13.37,3.1,3.42,8.15,5.13,15.16,5.13,3.82,0,8.99-.68,15.52-2.03,6.52-1.35,11.61-2.03,15.28-2.03,5.25,0,9.98,2.11,14.2,6.33,4.21,4.22,6.33,9.43,6.33,15.63,0,10.5-5.73,18.54-17.19,24.11s-27.93,8.35-49.41,8.35c-20.37,0-35.8-3.42-46.31-10.26-10.5-6.84-17.39-16.31-20.65-28.4-3.26-12.09-4.89-28.24-4.89-48.45v-125.07h-8.59c-9.39,0-16.55-2.23-21.48-6.68-4.93-4.45-7.4-10.1-7.4-16.95s2.58-12.45,7.76-16.83c5.17-4.37,12.69-6.56,22.56-6.56Z"/><g transform="translate(-733.6 0)"><path d="M2107.75,187.11v96.67c8.27-9.55,16.35-17.1,24.23-22.68,7.88-5.57,16.59-9.75,26.14-12.53,9.55-2.78,19.81-4.18,30.79-4.18,16.55,0,31.23,3.5,44.04,10.5,12.81,7,22.87,17.19,30.19,30.55,4.61,7.8,7.72,16.51,9.31,26.14,1.59,9.63,2.39,20.73,2.39,33.3v124.84c0,13.05-2.98,22.91-8.95,29.6-5.97,6.68-13.88,10.02-23.75,10.02-21.48,0-32.22-13.21-32.22-39.62v-110.04c0-20.84-3.1-36.88-9.31-48.1s-17.98-16.83-35.33-16.83c-11.62,0-22.08,3.3-31.39,9.91-9.31,6.6-16.27,15.63-20.89,27.09-3.5,9.71-5.25,26.97-5.25,51.8v86.17c0,12.89-2.91,22.72-8.71,29.48-5.81,6.76-13.89,10.14-24.23,10.14-21.48,0-32.22-13.21-32.22-39.62V187.11c0-13.21,2.82-23.11,8.47-29.72,5.65-6.6,13.56-9.91,23.75-9.91s18.42,3.34,24.23,10.03c5.81,6.68,8.71,16.55,8.71,29.6Z" clip-path="url(#tbcw-r3)"/><circle cx="2075.2" cy="277.0" r="32.6"/></g><path transform="translate(-1970.2 0)" d="M3643.28,392.86h-127.46c.16,14.8,3.14,27.85,8.95,39.14,5.81,11.3,13.52,19.81,23.15,25.54,9.63,5.73,20.25,8.59,31.87,8.59,7.79,0,14.92-.91,21.36-2.74,6.44-1.83,12.69-4.69,18.74-8.59,6.04-3.9,11.61-8.07,16.71-12.53,5.09-4.45,11.7-10.5,19.81-18.14,3.34-2.86,8.12-4.3,14.32-4.3,6.68,0,12.09,1.83,16.23,5.49,4.14,3.66,6.21,8.83,6.21,15.51,0,5.89-2.31,12.77-6.92,20.65-4.62,7.88-11.58,15.44-20.88,22.68-9.31,7.24-21,13.25-35.09,18.02s-30.28,7.16-48.57,7.16c-41.85,0-74.39-11.93-97.62-35.8-23.24-23.87-34.85-56.25-34.85-97.15,0-19.25,2.86-37.12,8.59-53.59,5.73-16.47,14.08-30.59,25.06-42.37,10.98-11.77,24.5-20.8,40.58-27.09,16.07-6.28,33.89-9.43,53.47-9.43,25.46,0,47.3,5.37,65.52,16.11,18.22,10.74,31.87,24.63,40.94,41.65,9.07,17.03,13.61,34.37,13.61,52.03,0,16.39-4.7,27.01-14.08,31.87-9.39,4.86-22.6,7.28-39.62,7.28ZM3515.82,355.86h118.15c-1.59-22.28-7.6-38.94-18.02-50.01-10.42-11.06-24.15-16.59-41.17-16.59s-29.56,5.61-39.98,16.83c-10.42,11.22-16.75,27.81-18.98,49.77Z"/><path transform="translate(-1121.1 0)" d="M3064.67,472.58c-15.75,12.25-30.99,21.44-45.71,27.57-14.72,6.12-31.23,9.19-49.53,9.19-16.71,0-31.39-3.3-44.04-9.91s-22.4-15.55-29.24-26.85c-6.84-11.3-10.26-23.55-10.26-36.76,0-17.82,5.65-33.02,16.95-45.59,11.3-12.57,26.81-21,46.54-25.3,4.14-.96,14.4-3.1,30.79-6.44,16.39-3.34,30.43-6.4,42.13-9.19,11.7-2.78,24.38-6.17,38.07-10.14-.8-17.19-4.26-29.8-10.38-37.83-6.13-8.03-18.82-12.05-38.07-12.05-16.55,0-29,2.31-37.36,6.92-8.35,4.62-15.51,11.54-21.48,20.77-5.97,9.23-10.18,15.32-12.65,18.26-2.47,2.95-7.76,4.42-15.87,4.42-7.32,0-13.65-2.35-18.98-7.04-5.33-4.69-8-10.7-8-18.02,0-11.46,4.06-22.59,12.17-33.42,8.12-10.82,20.77-19.73,37.95-26.73,17.19-7,38.59-10.5,64.21-10.5,28.64,0,51.16,3.38,67.55,10.14,16.39,6.77,27.96,17.47,34.73,32.1,6.76,14.64,10.14,34.05,10.14,58.24,0,15.28-.04,28.25-.12,38.91-.08,10.66-.2,22.52-.36,35.57,0,12.25,2.03,25.03,6.09,38.31,4.06,13.29,6.09,21.84,6.09,25.66,0,6.68-3.14,12.77-9.43,18.26-6.29,5.49-13.41,8.23-21.36,8.23-6.68,0-13.29-3.14-19.81-9.43-6.53-6.28-13.45-15.4-20.77-27.33ZM3060.38,378.3c-9.55,3.5-23.43,7.2-41.65,11.1-18.22,3.9-30.83,6.77-37.83,8.59-7,1.83-13.69,5.41-20.05,10.74-6.37,5.33-9.55,12.77-9.55,22.32s3.74,18.26,11.22,25.18c7.48,6.92,17.26,10.38,29.36,10.38,12.89,0,24.78-2.82,35.68-8.47,10.9-5.65,18.89-12.93,23.99-21.84,5.89-9.86,8.83-26.1,8.83-48.69v-9.31Z"/><g transform="translate(10.3 0)"><path d="M2107.75,187.11v96.67c8.27-9.55,16.35-17.1,24.23-22.68,7.88-5.57,16.59-9.75,26.14-12.53,9.55-2.78,19.81-4.18,30.79-4.18,16.55,0,31.23,3.5,44.04,10.5,12.81,7,22.87,17.19,30.19,30.55,4.61,7.8,7.72,16.51,9.31,26.14,1.59,9.63,2.39,20.73,2.39,33.3v124.84c0,13.05-2.98,22.91-8.95,29.6-5.97,6.68-13.88,10.02-23.75,10.02-21.48,0-32.22-13.21-32.22-39.62v-110.04c0-20.84-3.1-36.88-9.31-48.1s-17.98-16.83-35.33-16.83c-11.62,0-22.08,3.3-31.39,9.91-9.31,6.6-16.27,15.63-20.89,27.09-3.5,9.71-5.25,26.97-5.25,51.8v86.17c0,12.89-2.91,22.72-8.71,29.48-5.81,6.76-13.89,10.14-24.23,10.14-21.48,0-32.22-13.21-32.22-39.62V187.11c0-13.21,2.82-23.11,8.47-29.72,5.65-6.6,13.56-9.91,23.75-9.91s18.42,3.34,24.23,10.03c5.81,6.68,8.71,16.55,8.71,29.6Z" clip-path="url(#tbcw-m6a)"/><circle cx="2075.2" cy="277.0" r="32.6"/></g><g transform="translate(177.3 0)"><path d="M2107.75,187.11v96.67c8.27-9.55,16.35-17.1,24.23-22.68,7.88-5.57,16.59-9.75,26.14-12.53,9.55-2.78,19.81-4.18,30.79-4.18,16.55,0,31.23,3.5,44.04,10.5,12.81,7,22.87,17.19,30.19,30.55,4.61,7.8,7.72,16.51,9.31,26.14,1.59,9.63,2.39,20.73,2.39,33.3v124.84c0,13.05-2.98,22.91-8.95,29.6-5.97,6.68-13.88,10.02-23.75,10.02-21.48,0-32.22-13.21-32.22-39.62v-110.04c0-20.84-3.1-36.88-9.31-48.1s-17.98-16.83-35.33-16.83c-11.62,0-22.08,3.3-31.39,9.91-9.31,6.6-16.27,15.63-20.89,27.09-3.5,9.71-5.25,26.97-5.25,51.8v86.17c0,12.89-2.91,22.72-8.71,29.48-5.81,6.76-13.89,10.14-24.23,10.14-21.48,0-32.22-13.21-32.22-39.62V187.11c0-13.21,2.82-23.11,8.47-29.72,5.65-6.6,13.56-9.91,23.75-9.91s18.42,3.34,24.23,10.03c5.81,6.68,8.71,16.55,8.71,29.6Z" clip-path="url(#tbcw-m6b)"/></g><path transform="translate(164.4 0)" d="M2549.09,424.13c0,17.98-4.38,33.38-13.13,46.19-8.75,12.81-21.68,22.52-38.79,29.12-17.11,6.6-37.92,9.91-62.42,9.91s-43.44-3.58-60.15-10.74c-16.71-7.16-29.04-16.11-37-26.85-7.96-10.74-11.93-21.52-11.93-32.34,0-7.16,2.54-13.29,7.64-18.38,5.09-5.09,11.54-7.64,19.33-7.64,6.84,0,12.09,1.67,15.75,5.01,3.66,3.34,7.16,8.04,10.5,14.08,6.68,11.62,14.68,20.29,23.99,26.02s22,8.59,38.07,8.59c13.05,0,23.75-2.9,32.1-8.71,8.35-5.81,12.53-12.45,12.53-19.93,0-11.46-4.34-19.81-13.01-25.06-8.67-5.25-22.96-10.26-42.84-15.04-22.44-5.57-40.7-11.42-54.78-17.54-14.08-6.12-25.34-14.2-33.78-24.23-8.44-10.02-12.65-22.35-12.65-37,0-13.05,3.9-25.38,11.7-37,7.79-11.61,19.29-20.89,34.49-27.81,15.19-6.92,33.54-10.38,55.02-10.38,16.87,0,32.02,1.75,45.47,5.25,13.45,3.5,24.66,8.2,33.66,14.08,8.99,5.89,15.83,12.41,20.53,19.57,4.69,7.16,7.04,14.16,7.04,21,0,7.48-2.51,13.61-7.52,18.38-5.01,4.77-12.14,7.16-21.36,7.16-6.68,0-12.38-1.91-17.07-5.73-4.7-3.82-10.07-9.55-16.11-17.19-4.93-6.36-10.74-11.46-17.42-15.28s-15.75-5.73-27.21-5.73-21.56,2.51-29.36,7.52c-7.8,5.01-11.7,11.26-11.7,18.74,0,6.84,2.86,12.45,8.59,16.83,5.73,4.38,13.45,8,23.15,10.86,9.7,2.86,23.07,6.37,40.1,10.5,20.21,4.93,36.72,10.82,49.53,17.66,12.81,6.84,22.52,14.92,29.12,24.23,6.6,9.31,9.91,19.93,9.91,31.87Z"/><path transform="translate(158.5 0)" d="M2654.6,280.92v7.88c12.25-15.12,24.98-26.21,38.19-33.3,13.21-7.08,28.17-10.62,44.87-10.62,20.05,0,38.51,5.17,55.38,15.51,16.87,10.35,30.19,25.46,39.98,45.35,9.79,19.89,14.68,43.44,14.68,70.65,0,20.05-2.83,38.47-8.47,55.26-5.65,16.79-13.41,30.87-23.27,42.25-9.87,11.38-21.52,20.13-34.97,26.26-13.45,6.12-27.89,9.19-43.32,9.19-18.62,0-34.25-3.74-46.9-11.22-12.65-7.48-24.7-18.46-36.16-32.94v97.86c0,28.64-10.42,42.96-31.27,42.96-12.26,0-20.37-3.7-24.35-11.1-3.98-7.4-5.97-18.18-5.97-32.34v-281.18c0-12.41,2.7-21.68,8.12-27.81,5.41-6.12,12.81-9.19,22.2-9.19s16.75,3.14,22.56,9.43c5.81,6.29,8.71,15.32,8.71,27.09ZM2782.3,375.68c0-17.19-2.62-31.94-7.88-44.28-5.25-12.33-12.53-21.8-21.84-28.4-9.31-6.6-19.61-9.91-30.91-9.91-17.98,0-33.14,7.08-45.47,21.24-12.33,14.16-18.5,35.01-18.5,62.54,0,25.94,6.12,46.11,18.38,60.51,12.25,14.4,27.45,21.6,45.59,21.6,10.82,0,20.84-3.14,30.08-9.43,9.23-6.29,16.63-15.71,22.2-28.29,5.57-12.57,8.35-27.77,8.35-45.59Z"/><path transform="translate(158.3 0)" d="M3064.67,472.58c-15.75,12.25-30.99,21.44-45.71,27.57-14.72,6.12-31.23,9.19-49.53,9.19-16.71,0-31.39-3.3-44.04-9.91s-22.4-15.55-29.24-26.85c-6.84-11.3-10.26-23.55-10.26-36.76,0-17.82,5.65-33.02,16.95-45.59,11.3-12.57,26.81-21,46.54-25.3,4.14-.96,14.4-3.1,30.79-6.44,16.39-3.34,30.43-6.4,42.13-9.19,11.7-2.78,24.38-6.17,38.07-10.14-.8-17.19-4.26-29.8-10.38-37.83-6.13-8.03-18.82-12.05-38.07-12.05-16.55,0-29,2.31-37.36,6.92-8.35,4.62-15.51,11.54-21.48,20.77-5.97,9.23-10.18,15.32-12.65,18.26-2.47,2.95-7.76,4.42-15.87,4.42-7.32,0-13.65-2.35-18.98-7.04-5.33-4.69-8-10.7-8-18.02,0-11.46,4.06-22.59,12.17-33.42,8.12-10.82,20.77-19.73,37.95-26.73,17.19-7,38.59-10.5,64.21-10.5,28.64,0,51.16,3.38,67.55,10.14,16.39,6.77,27.96,17.47,34.73,32.1,6.76,14.64,10.14,34.05,10.14,58.24,0,15.28-.04,28.25-.12,38.91-.08,10.66-.2,22.52-.36,35.57,0,12.25,2.03,25.03,6.09,38.31,4.06,13.29,6.09,21.84,6.09,25.66,0,6.68-3.14,12.77-9.43,18.26-6.29,5.49-13.41,8.23-21.36,8.23-6.68,0-13.29-3.14-19.81-9.43-6.53-6.28-13.45-15.4-20.77-27.33ZM3060.38,378.3c-9.55,3.5-23.43,7.2-41.65,11.1-18.22,3.9-30.83,6.77-37.83,8.59-7,1.83-13.69,5.41-20.05,10.74-6.37,5.33-9.55,12.77-9.55,22.32s3.74,18.26,11.22,25.18c7.48,6.92,17.26,10.38,29.36,10.38,12.89,0,24.78-2.82,35.68-8.47,10.9-5.65,18.89-12.93,23.99-21.84,5.89-9.86,8.83-26.1,8.83-48.69v-9.31Z"/><path transform="translate(1589.0 0)" d="M1989.61,428.66c0,8.12-2.43,16.79-7.28,26.02-4.86,9.23-12.25,18.02-22.2,26.38-9.95,8.35-22.48,15.08-37.59,20.17-15.12,5.09-32.15,7.64-51.08,7.64-40.26,0-71.69-11.73-94.28-35.21-22.6-23.47-33.89-54.94-33.89-94.4,0-26.73,5.17-50.36,15.51-70.89,10.34-20.53,25.3-36.4,44.87-47.62,19.57-11.22,42.96-16.83,70.17-16.83,16.87,0,32.34,2.47,46.43,7.4,14.08,4.93,26.02,11.3,35.8,19.1,9.79,7.8,17.26,16.11,22.44,24.94,5.17,8.83,7.76,17.07,7.76,24.7s-2.91,14.4-8.71,19.81c-5.81,5.41-12.85,8.12-21.12,8.12-5.41,0-9.91-1.39-13.49-4.18-3.58-2.78-7.6-7.28-12.05-13.49-7.96-12.09-16.27-21.16-24.94-27.21-8.67-6.05-19.69-9.07-33.06-9.07-19.26,0-34.77,7.52-46.54,22.56-11.78,15.04-17.66,35.61-17.66,61.7,0,12.26,1.51,23.51,4.54,33.78,3.02,10.26,7.4,19.02,13.13,26.26,5.73,7.24,12.65,12.73,20.77,16.47,8.12,3.74,17.03,5.61,26.73,5.61,13.05,0,24.23-3.02,33.54-9.07,9.31-6.04,17.54-15.28,24.71-27.69,3.98-7.32,8.27-13.05,12.89-17.19,4.61-4.14,10.26-6.21,16.95-6.21,7.96,0,14.56,3.02,19.81,9.07,5.25,6.05,7.88,12.49,7.88,19.33Z"/><path transform="translate(167.5 0)" d="M3643.28,392.86h-127.46c.16,14.8,3.14,27.85,8.95,39.14,5.81,11.3,13.52,19.81,23.15,25.54,9.63,5.73,20.25,8.59,31.87,8.59,7.79,0,14.92-.91,21.36-2.74,6.44-1.83,12.69-4.69,18.74-8.59,6.04-3.9,11.61-8.07,16.71-12.53,5.09-4.45,11.7-10.5,19.81-18.14,3.34-2.86,8.12-4.3,14.32-4.3,6.68,0,12.09,1.83,16.23,5.49,4.14,3.66,6.21,8.83,6.21,15.51,0,5.89-2.31,12.77-6.92,20.65-4.62,7.88-11.58,15.44-20.88,22.68-9.31,7.24-21,13.25-35.09,18.02s-30.28,7.16-48.57,7.16c-41.85,0-74.39-11.93-97.62-35.8-23.24-23.87-34.85-56.25-34.85-97.15,0-19.25,2.86-37.12,8.59-53.59,5.73-16.47,14.08-30.59,25.06-42.37,10.98-11.77,24.5-20.8,40.58-27.09,16.07-6.28,33.89-9.43,53.47-9.43,25.46,0,47.3,5.37,65.52,16.11,18.22,10.74,31.87,24.63,40.94,41.65,9.07,17.03,13.61,34.37,13.61,52.03,0,16.39-4.7,27.01-14.08,31.87-9.39,4.86-22.6,7.28-39.62,7.28ZM3515.82,355.86h118.15c-1.59-22.28-7.6-38.94-18.02-50.01-10.42-11.06-24.15-16.59-41.17-16.59s-29.56,5.61-39.98,16.83c-10.42,11.22-16.75,27.81-18.98,49.77Z"/></svg>';
  // Each copy gets shape names of its own. With shared ones, a copy borrows its r and m from the
  // first copy on the page, and loses them when that one is hidden (Real ads hides Twitch's bar).
  let wordCopies = 0;
  const word = () => { const n = ++wordCopies; return WORD.replace(/tbcw-(r3|m6a|m6b)/g, `tbcw-$1-${n}`); };
  // The icons, in two sets (the owner, 2026-12-28).
  // - Large: filled-in pixel art, shaded light to dark like the top bar's sword and hammer. The
  //   right rail, the messages in the bottom bar, the headings in the channel list, and whatever
  //   else shows up large. Drawn in ART: # is filled in, o is filled in faintly. One pixel of the
  //   drawing is one of the screen (styles.css, .tbc-px--18). tbcPx (settings.js) makes the
  //   picture, the first time it's asked for.
  // - Small: thin lines, in THIN below. The bottom bar's view buttons, chat headers, stream
  //   buttons, the clipper and every small spot.
  const ICON = {
    // A graffiti tag over the lead mod's hammer, for one person (see tomRules).
    tomRules: '<svg viewBox="-3 -3 142 31" aria-hidden="true" fill="none" stroke-linejoin="round" stroke-linecap="square"><defs><linearGradient id="tbc-tomrules" x1="0" y1="0" x2="0" y2="24" gradientUnits="userSpaceOnUse"><stop offset=".15" stop-color="#fff36b"/><stop offset=".55" stop-color="#ff9a3d"/><stop offset="1" stop-color="#ff3d8b"/></linearGradient></defs><path stroke="#000" stroke-width="9" d="M1 4L16 1.5M9 3L7 20M25 4L18.5 8L19 17.5L27 18L29.5 8ZM34 20L35.5 3L41 12.5L47.5 2L49 20M61 20.5L62 3L71 4L70 11L62 12.5L73 21M78 2.5L78 16L82.5 19.5L88 15.5L89 1.5M95 1.5L94 18.5L103.5 18M118 1.5L108.5 3.5L108.5 19.5L119 18M108.5 11L116 10M133.5 2.5L124 4L124 10L132 12L131.5 18.5L121.5 20"/><path stroke="url(#tbc-tomrules)" stroke-width="4.6" d="M1 4L16 1.5M9 3L7 20M25 4L18.5 8L19 17.5L27 18L29.5 8ZM34 20L35.5 3L41 12.5L47.5 2L49 20M61 20.5L62 3L71 4L70 11L62 12.5L73 21M78 2.5L78 16L82.5 19.5L88 15.5L89 1.5M95 1.5L94 18.5L103.5 18M118 1.5L108.5 3.5L108.5 19.5L119 18M108.5 11L116 10M133.5 2.5L124 4L124 10L132 12L131.5 18.5L121.5 20"/><path stroke="#ff3d8b" stroke-width="1.8" stroke-linecap="round" d="M7 20v5.5M49 20v4M94.5 19v6.5M131 19v4.5"/></svg>',
    // The top bar's own sword and hammer: filled-in pixel art on a 16 grid, split down the middle
    // (light half, dark half) and biggest at the far end, so they come at you like Twitch's mod
    // sword (the owner, 2026-12-27). They take the text color; swordDown is for where you don't mod.
    pxSword: '<svg class="tbc-px" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M10 0h6v1h-6zM10 1h6v1h-6zM9 2h7v1h-7zM8 3h8v1h-8zM8 4h8v1h-8zM7 5h9v1h-9zM7 6h7v1h-7zM2 7h2v1h-2zM6 7h7v1h-7zM2 8h9v1h-9zM3 9h6v1h-6zM4 10h4v1h-4zM3 11h5v1h-5zM2 12h3v1h-3zM6 12h3v1h-3zM0 13h4v1h-4zM7 13h2v1h-2zM0 14h3v1h-3zM0 15h3v1h-3z"/><path fill="#eef6ff" fill-opacity=".2" d="M10 0h2v1h-2zM10 1h3v1h-3zM9 2h4v1h-4zM8 3h4v1h-4zM8 4h3v1h-3zM7 5h3v1h-3zM7 6h3v1h-3zM2 7h2v1h-2zM6 7h3v1h-3zM3 8h5v1h-5zM4 9h3v1h-3zM0 13h2v1h-2zM0 14h1v1h-1z"/><path fill="#eef6ff" fill-opacity=".46" d="M12 0h4v1h-4zM13 1h2v1h-2zM13 2h1v1h-1zM12 3h1v1h-1zM11 4h1v1h-1zM10 5h1v1h-1z"/><path fill="#000" fill-opacity=".32" d="M15 1h1v1h-1zM14 2h2v1h-2zM13 3h3v1h-3zM12 4h4v1h-4zM11 5h5v1h-5zM10 6h4v1h-4zM9 7h4v1h-4zM8 8h3v1h-3zM7 9h2v1h-2zM7 10h1v1h-1z"/><path fill="#000" fill-opacity=".52" d="M6 10h1v1h-1zM5 11h3v1h-3zM4 12h1v1h-1zM6 12h3v1h-3zM3 13h1v1h-1zM7 13h2v1h-2zM2 14h1v1h-1zM1 15h2v1h-2z"/></svg>',
    pxSwordDown: '<svg class="tbc-px" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M6 0h4v1h-4zM6 1h4v1h-4zM7 2h2v1h-2zM7 3h2v1h-2zM3 4h10v1h-10zM3 5h10v1h-10zM6 6h4v1h-4zM6 7h4v1h-4zM6 8h4v1h-4zM6 9h4v1h-4zM5 10h6v1h-6zM5 11h6v1h-6zM5 12h6v1h-6zM5 13h6v1h-6zM6 14h4v1h-4zM7 15h2v1h-2z"/><path fill="#eef6ff" fill-opacity=".2" d="M6 0h2v1h-2zM6 1h2v1h-2zM3 4h5v1h-5zM6 6h2v1h-2zM6 7h2v1h-2zM6 8h2v1h-2zM6 9h2v1h-2zM5 10h3v1h-3zM5 11h3v1h-3zM5 12h3v1h-3z"/><path fill="#eef6ff" fill-opacity=".46" d="M5 13h3v1h-3zM6 14h2v1h-2zM7 15h1v1h-1z"/><path fill="#000" fill-opacity=".32" d="M8 6h2v1h-2zM8 7h2v1h-2zM8 8h2v1h-2zM8 9h2v1h-2zM8 10h3v1h-3zM8 11h3v1h-3zM8 12h3v1h-3zM8 13h3v1h-3zM8 14h2v1h-2zM8 15h1v1h-1z"/><path fill="#000" fill-opacity=".52" d="M8 0h2v1h-2zM8 1h2v1h-2zM8 2h1v1h-1zM8 3h1v1h-1zM8 4h5v1h-5zM8 5h5v1h-5z"/></svg>',
    pxHammer: '<svg class="tbc-px" viewBox="0 0 18 18" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M6 1h3v1h-3zM5 2h4v1h-4zM4 3h5v1h-5zM3 4h8v1h-8zM3 5h8v1h-8zM3 6h9v1h-9zM6 7h8v1h-8zM6 8h8v1h-8zM6 9h11v1h-11zM5 10h12v1h-12zM4 11h13v1h-13zM3 12h5v1h-5zM11 12h5v1h-5zM2 13h5v1h-5zM11 13h4v1h-4zM2 14h4v1h-4zM11 14h3v1h-3zM1 15h4v1h-4zM0 16h3v1h-3zM0 17h2v1h-2z"/><path fill="#eef6ff" fill-opacity=".2" d="M6 1h1v1h-1zM5 2h3v1h-3zM4 3h4v1h-4zM3 4h4v1h-4zM3 5h3v1h-3zM8 5h2v1h-2zM3 6h2v1h-2zM7 6h4v1h-4zM6 7h4v1h-4zM12 7h2v1h-2zM6 8h4v1h-4zM13 8h1v1h-1zM8 9h1v1h-1zM15 9h2v1h-2zM5 10h1v1h-1zM16 10h1v1h-1zM4 11h2v1h-2zM3 12h2v1h-2zM2 13h2v1h-2zM2 14h1v1h-1zM1 15h1v1h-1zM0 16h1v1h-1z"/><path fill="#eef6ff" fill-opacity=".46" d="M7 1h2v1h-2zM8 2h1v1h-1zM9 4h2v1h-2zM10 5h1v1h-1zM11 6h1v1h-1zM10 7h1v1h-1z"/><path fill="#000" fill-opacity=".32" d="M11 7h1v1h-1zM10 8h3v1h-3zM9 9h4v1h-4zM9 10h3v1h-3zM14 10h2v1h-2zM9 11h2v1h-2zM13 11h4v1h-4zM12 12h4v1h-4zM11 13h4v1h-4zM11 14h3v1h-3z"/><path fill="#000" fill-opacity=".52" d="M8 3h1v1h-1zM7 4h2v1h-2zM6 5h2v1h-2zM5 6h2v1h-2zM6 9h2v1h-2zM13 9h2v1h-2zM6 10h3v1h-3zM12 10h2v1h-2zM7 11h2v1h-2zM11 11h2v1h-2zM6 12h2v1h-2zM11 12h1v1h-1zM5 13h2v1h-2zM4 14h2v1h-2zM3 15h2v1h-2zM2 16h1v1h-1zM1 17h1v1h-1z"/></svg>',
    twitch: '<svg class="tbc-ln tbc-dash__twitch" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h16v10.5l-4 4h-4L8.5 21v-3.5H4zM11 7.5V12M15.5 7.5V12"/></svg>',
  };
  const ART = {
    sides: `
      ..................
      ..................
      .#########..####..
      ###########.######
      ###########.######
      ###########.######
      ###########.######
      ###########..####.
      ###########.......
      ###########..####.
      ###########.######
      ###########.######
      ###########.######
      ###########.######
      .#########...####.
      ..................
      ..................
      ..................`,
    lines: `
      ..................
      .################.
      ##################
      ##################
      ####..........####
      ####..........####
      ##################
      ##################
      ####......########
      ####......########
      ##################
      ##################
      .################.
      ...#####..........
      ...####...........
      ...###............
      ...##.............
      ..................`,
    points: `
      .....########.....
      ...############...
      ..##############..
      .################.
      .########....####.
      #########....#####
      ###########...####
      ############..####
      ############..####
      ############..####
      ##################
      ##################
      ##################
      .################.
      .################.
      ..##############..
      ...############...
      .....########.....`,
    smile: `
      .....########.....
      ...############...
      ..##############..
      .################.
      .################.
      ####..######..####
      ####..######..####
      ####..######..####
      ##################
      ##################
      ###..########..###
      ###...######...###
      ####..........####
      .####........####.
      .################.
      ..##############..
      ...############...
      .....########.....`,
    prompt: `
      ..................
      .################.
      ##################
      ##################
      ###..#############
      ###...############
      ####...###########
      #####...##########
      #####...##########
      ####...###########
      ###...############
      ###..####......###
      #########......###
      ##################
      ##################
      .################.
      ..................
      ..................`,
    mark: `
      ...############...
      ...############...
      ...############...
      ...############...
      ...############...
      ...############...
      ...############...
      ...############...
      ...############...
      ...############...
      ...############...
      ...############...
      ...############...
      ...#####..#####...
      ...####....####...
      ...###......###...
      ...##........##...
      ...#..........#...`,
    streamer: `
      ..................
      ..................
      .############.....
      ##############....
      ##############..##
      ##############.###
      ##..##..##..######
      ##..##..##..######
      ##############.###
      ##############..##
      ##############....
      .############.....
      ..#####...........
      ..####............
      ..###.............
      ..##..............
      ..................
      ..................`,
    secret: `
      ..................
      .################.
      ##################
      #######....#######
      ######.####.######
      ######.####.######
      #####........#####
      #####...##...#####
      #####...##...#####
      #####........#####
      ##################
      ##################
      .################.
      ...#####..........
      ...####...........
      ...###............
      ...##.............
      ..................`,
    team: `
      ..................
      .################.
      ###########....###
      ##########.....###
      #########.....####
      ########.....#####
      ####..#.....######
      ####...#...#######
      #####...#.########
      ######...#########
      ####...#..########
      ####..###..#######
      .################.
      ...#####..........
      ...####...........
      ...###............
      ...##.............
      ..................`,
    forum: `
      ..................
      .###########......
      #############.....
      #############.....
      #############.###.
      #############.####
      #############.####
      #############.####
      .###########..####
      ..####.......#####
      ..###..###########
      ..##..############
      ......############
      .......##########.
      ............####..
      .............###..
      ..............##..
      ..................`,
    people: `
      ..................
      ...####....###....
      ..######...####...
      ..######...#####..
      ..######...#####..
      ..######...#####..
      ..######...####...
      ...####....###....
      ..................
      ..######...###....
      .########...####..
      ##########..#####.
      ##########...#####
      ##########...#####
      ##########...#####
      ##########...#####
      ..................
      ..................`,
    costream: `
      ..................
      ..................
      ..................
      ....####...###....
      ..########..####..
      .###....###.#####.
      .###....###..####.
      ####....####.#####
      ####....####.#####
      ############.#####
      ###......###.#####
      .#........#..####.
      .#........#.#####.
      ..########..####..
      ....####...###....
      ..................
      ..................
      ..................`,
    whisper: `
      ..................
      ..................
      ..................
      .################.
      ##################
      .################.
      ...############...
      ##...########...##
      ####...####...####
      ######......######
      ########..########
      ##################
      ##################
      ##################
      .################.
      ..................
      ..................
      ..................`,
    flame: `
      ........##........
      ........###.......
      ........####......
      .......#####......
      ......#######.....
      .....#########....
      .....#########....
      ..##.##########...
      .####.#########...
      .###############..
      ################..
      ################..
      ######..########..
      .####....######...
      .####....######...
      ..####..######....
      ...##########.....
      .....######.......`,
    // The viewers: a nod to MySpace's "Online Now" (the owner, 2026-12-28). Its waves are added below.
    watchingF: `
      ......................
      .........####.........
      ........######........
      .......########.......
      .......########.......
      .......########.......
      ........######........
      .........####.........
      ......................
      .......########.......
      ......##########......
      ......##########......
      ......##########......
      ......##########......
      ......##########......
      .......########.......`,
    pin: `
      ..########..
      ..########..
      ...######...
      ...######...
      ...######...
      ..########..
      .##########.
      .##########.
      .....##.....
      .....##.....
      .....##.....
      .....##.....`,
    heart: `
      ............
      .###...###..
      #####.#####.
      ###########.
      ###########.
      ###########.
      .#########..
      ..#######...
      ...#####....
      ....###.....
      .....#......
      ............`,
    moon: `
      ...####.....
      ..####......
      .####.......
      ####........
      ####........
      ####........
      #####......#
      ######...###
      .##########.
      .##########.
      ..########..
      ....####....`,
    star: `
      .....##.....
      .....##.....
      ....####....
      ....####....
      ############
      .##########.
      ..########..
      ..########..
      ..########..
      .####..####.
      .###....###.
      .#........#.`,
  };
  for (const k of Object.keys(ART)) {
    let made = "";
    Object.defineProperty(ICON, k, { get: () => (made ||= tbcPx(ART[k], k.endsWith("F"))) });
  }
  // The small ones: ordinary icons in thin lines (the owner, 2026-12-28; they were flat pixel art, and
  // too chunky). Names ending in F are 16 px, in S 13 px. tbcThin is in settings.js.
  const THIN = {
    findF: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/>',
    pauseF: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
    playF: '<path d="M7.5 5v14L19 12z"/>',
    clipF: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
    saveF: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    aheadF: '<path d="m5 6 6 6-6 6M13 6l6 6-6 6"/>',
    soundOnF: '<path d="M11 5 6.5 8.8H3v6.4h3.5L11 19z"/><path d="M15 9a4.5 4.5 0 0 1 0 6M18.3 6a9 9 0 0 1 0 12"/>',
    soundLowF: '<path d="M11 5 6.5 8.8H3v6.4h3.5L11 19z"/><path d="M15 9a4.5 4.5 0 0 1 0 6"/>',
    soundOffF: '<path d="M11 5 6.5 8.8H3v6.4h3.5L11 19z"/><path d="m21 9.5-5 5M16 9.5l5 5"/>',
    mainS: '<rect x="2" y="4.5" width="13" height="15" rx="2.5"/><rect x="18" y="4.5" width="4" height="6" rx="1.2"/><rect x="18" y="13.5" width="4" height="6" rx="1.2"/>',
    twoS: '<rect x="2" y="5" width="8.5" height="14" rx="2.2"/><rect x="13.5" y="5" width="8.5" height="14" rx="2.2"/>',
    chatS: '<path d="M5 4h14a2.5 2.5 0 0 1 2.5 2.5V14a2.5 2.5 0 0 1-2.5 2.5h-7L7.5 20.5v-4H5A2.5 2.5 0 0 1 2.5 14V6.5A2.5 2.5 0 0 1 5 4z"/>',
    panelS: '<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M14.5 4v16"/>',
    miniS: '<rect x="2.5" y="3.5" width="19" height="12" rx="2.5"/><path d="M4 20h11"/>',
    tabS: '<path d="M14.5 3.5H20.5V9.5M20.5 3.5 11.5 12.5M18 14v4.5a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2H10"/>',
    replayS: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5"/>',
    soundOnS: '<path d="M11 5 6.5 8.8H3v6.4h3.5L11 19z"/><path d="M15 9a4.5 4.5 0 0 1 0 6M18.3 6a9 9 0 0 1 0 12"/>',
    soundLowS: '<path d="M11 5 6.5 8.8H3v6.4h3.5L11 19z"/><path d="M15 9a4.5 4.5 0 0 1 0 6"/>',
    soundOffS: '<path d="M11 5 6.5 8.8H3v6.4h3.5L11 19z"/><path d="m21 9.5-5 5M16 9.5l5 5"/>',
    starS: '<path d="m12 2.8 2.85 5.8 6.35.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3L2.8 9.5l6.35-.9z"/>',
    markS: '<path d="M18 20.5 12 16.5l-6 4V5.5A2 2 0 0 1 8 3.5h8a2 2 0 0 1 2 2z"/>',
    editS: '<path d="m4 20 1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19zM14 6.5l3.5 3.5"/>',
    pointsS: '<circle cx="12" cy="12" r="9"/><path d="M12 7a5 5 0 0 1 5 5"/>',
    clockS: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    pauseS: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
    playS: '<path d="M7.5 5v14L19 12z"/>',
    foldS: '<path d="m6 9 6 6 6-6"/>',
    arrowS: '<path d="M5 5v14M10.5 6.5 16 12l-5.5 5.5"/>',
    backS: '<path d="M20 12H4.5M11 5.5 4.5 12l6.5 6.5"/>',
    theaterS: '<rect x="2" y="3.5" width="20" height="12.5" rx="2.5"/><path d="M2.5 20.5h19"/>',
    streamerF: '<path d="M4.5 4H13a2.5 2.5 0 0 1 2.5 2.5v8A2.5 2.5 0 0 1 13 17h-2.5L6 21v-4H4.5A2.5 2.5 0 0 1 2 14.5v-8A2.5 2.5 0 0 1 4.5 4z"/><path d="m15.5 9 6-3.5v10l-6-3.5"/>', // a camera that's a chat bubble, its tail level with the lock's
    secretF: '<path d="M5 3.5h14A2.5 2.5 0 0 1 21.5 6v9a2.5 2.5 0 0 1-2.5 2.5h-7L7.5 21v-3.5H5A2.5 2.5 0 0 1 2.5 15V6A2.5 2.5 0 0 1 5 3.5z"/><rect x="8.5" y="9.8" width="7" height="4.7" rx="1.2"/><path d="M10 9.8V8.5a2 2 0 0 1 4 0v1.3"/>',
    markF: '<path d="M18 20.5 12 16.5l-6 4V5.5A2 2 0 0 1 8 3.5h8a2 2 0 0 1 2 2z"/>',
    peopleF: '<circle cx="9.5" cy="8" r="4"/><path d="M17 20.5a7.5 7.5 0 0 0-15 0M16 4.3a4 4 0 0 1 0 7.4M18.5 14.3a7.5 7.5 0 0 1 3.5 6.2"/>',
    replayF: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5"/>',
    onairF: '<circle cx="12" cy="12" r="2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/>',
    scrollF: '<path d="M8.5 6H21M8.5 12H21M8.5 18H21M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    swordF: '<path d="M16.5 1.8h5.7v5.7L12 16.6 7.4 12zM3.6 9.4l11 11M8.8 15.2l-4.6 4.6M2 18l4 4"/>', // the big sword's own shape (pxSword: a broad blade over a crossguard), in outline (the owner, 2026-12-29)
  };
  ICON.teamF = tbcThin(THIN.swordF, 16); // the mod team's room: the sword in outline (the owner, 2026-12-29)
  for (const [k, d] of Object.entries(THIN)) ICON[k] = tbcThin(d, k.endsWith("F") ? 16 : 13);
  // The streak's flame is filled: it's a color, not a button.
  ICON.flameS = '<svg class="tbc-flame" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>';
  // The waves out of the viewer's head, in the person's own baby blue (.tbc-dash__watchicon).
  ICON.watching = ICON.watchingF.replace("</svg>", '<path fill="currentColor" d="M4 2h2v1h-2zM16 2h2v1h-2zM3 3h2v1h-2zM17 3h2v1h-2zM3 4h2v1h-2zM17 4h2v1h-2zM3 5h2v1h-2zM17 5h2v1h-2zM4 6h2v1h-2zM16 6h2v1h-2z"/><path fill="currentColor" d="M2 0h2v1h-2zM18 0h2v1h-2zM1 1h2v1h-2zM19 1h2v1h-2zM0 2h2v1h-2zM20 2h2v1h-2zM0 3h2v1h-2zM20 3h2v1h-2zM0 4h2v1h-2zM20 4h2v1h-2zM0 5h2v1h-2zM20 5h2v1h-2zM0 6h2v1h-2zM20 6h2v1h-2zM1 7h2v1h-2zM19 7h2v1h-2zM2 8h2v1h-2zM18 8h2v1h-2z"/></svg>');
  // The rail's own two are the top bar's (the sword's 16 grid in the middle of this one).
  ICON.railSword = ICON.pxSword.replace('class="tbc-px" viewBox="0 0 16 16"', 'class="tbc-px tbc-px--18" viewBox="-1 -1 18 18"');
  ICON.railHammer = ICON.pxHammer.replace('class="tbc-px"', 'class="tbc-px tbc-px--18"');

  // "big" says from its first moment that it's the main stream, so its video starts at the
  // size and place it keeps (told only once its page had loaded, it started out filling the
  // whole spot and then jumped).
  const playerUrl = (login, muted, big) => test ? test.player(login, muted, big, big && paired())
    // A past broadcast is its ordinary page too, so the main one has Twitch's row of buttons.
    : isVod(login) ? `https://www.twitch.tv/videos/${encodeURIComponent(login.slice(4))}?tbcdash=1&marks=1${muted ? "&quiet=1" : ""}${big ? "&big=1" : ""}${big && paired() ? "&snug=1" : ""}`
    // A live stream is its ordinary channel page, trimmed to the video (splitframes.js):
    // Twitch gives no channel points or watch streaks for its embeddable player (measured
    // 2026-12-22), and does for this. "quiet" starts it silent; "marks" has bookmarks run in it.
    : `https://www.twitch.tv/${encodeURIComponent(login)}?tbcdash=1&marks=1${muted ? "&quiet=1" : ""}${big ? "&big=1" : ""}${big && paired() ? "&snug=1" : ""}`;
  const chatUrl = (login) => test ? test.chat(login)
    // Twitch's pop-out chat, not its embeddable one: the embeddable chat locks its message
    // box whenever the channel is offline. "tbcdash=1" is how the manifest knows to run our
    // chat-frame scripts in it (and not twice in a pop-out chat you open yourself).
    : `https://www.twitch.tv/popout/${encodeURIComponent(login)}/chat?popout=&tbcdash=1`;

  let pins = [];     // [{ login, name, avatar }], your pinned channels in your order
  let follows = [];  // [{ login, name, avatar, viewers, game }], the other channels you follow that are live
  let offs = [];     // [{ login, name, avatar }], the ones that aren't
  let streaks = {};  // login -> your watch streak there, where Twitch's sidebar shows one
  const sideStreak = {}; // login -> { n, gone }: the last streak Twitch's sidebar showed for a live channel, and since when it shows none
  const watches = {}; // login -> what streak.js keeps of the stream you're watching there ("watch:<login>")
  const streakUp = new Map(); // login -> when its streak went up, while that's being shown under its name
  let saving = null; // { channel, at }, the streak being saved now (streaksaver.js)
  let risks = [];    // [{ href, label, name, length, avatar }], its "Save your Streak" rows
  let info = {};     // login -> { live, viewers, game, startedAt }
  let chatters = {}; // login -> how many are in chat, for the channels you mod (background.js)
  let chatNeed = ""; // "scope": signed in to the hub before chatter counts were asked for
  let looked = false; // has the live check answered yet (this time the dashboard is open)
  let modded = [];   // [{ login, name, avatar, type, live, viewers, game }], the channels you mod (background.js)
  let modsKnown = false; // has that list come in yet
  let seen = {};     // what the bars showed last time ("dashLast", see keepLast)
  let infoAt = 0;    // when the live check last answered
  let chatKnown = false;   // have the chatter counts come in yet
  let peopleKnown = false; // has StreamSpace said who your people are yet
  let openedAt = 0;  // when the dashboard was opened
  let modOrder = []; // your own order for them, from dragging ("modBarOrder")
  let favMods = [];  // your favorite modules ("favModules", shared with Chrome's side panel)
  const cleanMods = (list) => [...new Set((Array.isArray(list) ? list : []).filter((k) => typeof k === "string" && k))];
  let modHeard = {}; // channel -> { login: time }, the mods who chatted there lately (chatmods.js)
  let root = null;   // the dashboard, while it's up
  let saved = {};    // what's saved: the streams that are up, kept as you change them
  let last = {};     // what was up last time, as it was when the dashboard opened
  let pushed = false; // did opening add a step to the browser's history
  let resumeVideo = false;
  let stopped = new Set(); // the streams that were paused when you closed the dashboard: they come back paused
  let timer = 0;
  let S = null;      // what's on screen: see fresh()
  const tiles = new Map();  // login -> its stream (name bar + player)
  const panels = new Map(); // login -> its chat panel (and a module's name -> its panel)
  const REDEEMS = "#redeems"; // the Redeems panel's name in S (never a channel's name)
  const EMOTES = "#emotes"; // and Emotes
  const TEXTS = "#texts"; // and Text and commands
  const MARKS = "#marks"; // and Bookmarks
  const MSGS = "#messages"; // and Streamer messages'
  const SECRET = "#secret"; // and Secret Chat (it's a button in the bottom bar too)
  const TEAM = "#team"; // and the mod team's room (the owner, 2026-12-29), as in a chat's bar
  const MSGR = "#messenger"; // Messenger: your direct messages, groups and who's online
  const CONNS = "#connections"; // Connections: your profile, your Top 8 and your people
  const MODTOOLS = "#modtools"; // and Mod tools
  const MAX_SIDE = 4; // each one is a whole Twitch player, so not without end
  const marksOn = !tbcOff?.includes("vodmarks"); // bookmarks can be switched off in Settings
  const TOOLS = [REDEEMS, EMOTES, TEXTS, ...(marksOn ? [MARKS] : []), MSGS, TEAM, SECRET, MSGR, CONNS, MODTOOLS];
  // They all open in one column to the right of chat, one above the other (the owner, 2026-12-29).
  // These three are whole pages: only one of them at a time, and it gets more of the height.
  const BIG = [MSGR, CONNS, MODTOOLS];
  const isBig = (c) => BIG.includes(c);
  const isTool = (c) => c[0] === "#"; // a panel that isn't a chat
  // The modules that are a page of the StreamSpace panel (hub.html, hub-panel.js inside it):
  // what each is called, and which page it asks for.
  const HUBS = {
    [MSGS]: { name: "Streamer messages", title: "Streamer messages", page: "hub.html?module=messages&dash=1&part=messenger", test: "messages" },
    [MSGR]: { name: "Messenger", title: "Messenger", page: "hub.html?module=messenger&dash=1", test: "messenger" },
    [CONNS]: { name: "Connections", title: "Connections", page: "hub.html?module=connections&dash=1", test: "connections" },
    [MODTOOLS]: { name: "Mod tools", title: "Mod tools", page: "hub.html?module=modtools&dash=1", test: "modtools" },
  };

  // S.two: a second featured stream, beside the main one at the same size (the owner, 2026-12-23).
  // Normally there's none. One of the two has the sound; a button on each switches it over, and the switch
  // between them (earSwitch) also plays both.
  // S.pair: "Two at once" (the owner, 2026-12-24; how Cat mods, with two browser windows): the two
  // sit side by side and each one's chat is right under its own video, not in the chat column.
  // Two streams side by side are always shown that way (the owner, 2026-12-25), however the second got there.
  // pairW: the first one's share of the width (0: half each).
  // barFold: with two up, the bottom bar is folded down to a thin strip (the owner, 2026-12-25).
  const fresh = () => ({
    main: null, two: null, pair: false, pairW: 0, barFold: false, faces: "friends", stars: null, side: [], mods: [], sideOpen: false, theater: false, theaterSide: false, railOpen: false, railTheater: false, railBack: false, rrailShut: false, // railTheater, railBack: see railForTheater; mods: the modules that are open, right of chat, top to bottom; sideOpen: the side panel, with the small videos in it, is out; railOpen: the left strip opened out into a list; rrailShut: the right rail folded away
    chatOpen: [], chatFold: new Set(), chatFlex: {}, chatW: 340,
    modW: 0, rtab: "text", // modW: how wide the modules' column is (0: as wide as chat); rtab: which tab of Text and commands is in front ("text" or "commands")
    sideW: 0, sideH: {}, rowH: {}, // sideW: the side panel's share of the stream area's width (0: the usual size); sideH: channel -> how tall you made its small video (none: as tall as the panel is wide enough for); rowH: how tall the modules are against each other (none: the usual size)
    house: 1, houseMute: false, mainSet: null, // house: the master volume, 0.01 to 1: how loud any stream you switch to is; houseMute: everything silent, that one too; mainSet: the volume that gave the main stream (null: it came on with Twitch's own)
    vol: {}, master: 0.8, pausedAll: false, pausedMain: false, // vol: login -> 0 to 1, where its slider is; master: the main stream's last volume
    blank: new Set(), // offline channels opened from the mod bar: an empty screen with their chat, no player
    replay: new Set(), // the past broadcasts whose own chat is showing instead of the live one
    said: new Set(), // the chats showing Streamer messages instead: a past broadcast's, or a live channel's (wins over replay)
    secretView: new Set(), // and the ones showing Secret Chat
    teamView: new Set(), // and the ones showing the mod team's room
    paused: new Set(), volWas: {}, // paused: the side streams you paused one by one; volWas: login -> how loud it was before you muted it
  });

  // A past broadcast on screen goes by "vod:<its id>" wherever a stream goes by its channel's
  // name (S.main, S.side, tiles); vodMeta says whose it is and what it's called.
  let vodMeta = {};
  const isVod = (key) => typeof key === "string" && key.startsWith("vod:");
  const chanOf = (key) => (isVod(key) ? vodMeta[key]?.login || "" : key);
  const nameOf = (key) => {
    const login = chanOf(key);
    return (pins.find((p) => p.login === login) || follows.find((f) => f.login === login) || offs.find((f) => f.login === login))?.name || info[login]?.name || modded.find((m) => m.login === login)?.name || login;
  };
  // Can be watched right now: a live channel, or any past broadcast.
  const isLive = (login) => isVod(login) || !!info[login]?.live || follows.some((f) => f.login === login);
  // A channel's picture is gray unless it's live right now, past broadcast playing or not
  // (the owner, 2026-12-23). One we haven't looked up keeps its color: it may well be live.
  const grayPic = (img, key) => {
    const c = chanOf(key);
    img.classList.toggle("tbc-dash__pic--off", looked && !isLive(c) && (!!info[c] || offs.some((f) => f.login === c)));
  };
  const day = (at) => (at ? new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "");
  const long = (secs) => (secs >= 3600 ? `${Math.floor(secs / 3600)}h ${Math.floor((secs % 3600) / 60)}m` : `${Math.max(1, Math.round(secs / 60))}m`);
  const streams = () => [S.main, S.two, ...S.side].filter(Boolean);
  const featured = (login) => !!login && (login === S.main || login === S.two);
  // S.side: the small videos, in the side panel left of chat (the owner, 2026-12-29; from 12-25 they
  // sat in the channel list). With the panel tucked away they're silent, but still playing.
  const tucked = (login) => !S.sideOpen && S.side.includes(login);
  const shown = () => streams().filter((k) => !tucked(k));
  // The side panel is on screen.
  const sideOn = () => S.sideOpen && (!!S.main || S.side.length > 0);
  const toolOn = (c) => S.mods.includes(c);
  // Your favorite modules (the star on a module's bar): first on the rail. Kept in "favModules" by the names Chrome's side panel uses (panel.js), which
  // has the same modules and the same stars.
  const FAVABLE = TOOLS;
  const favOn = (c) => favMods.includes(c.slice(1));
  function favToggle(c) {
    favMods = favOn(c) ? favMods.filter((k) => k !== c.slice(1)) : [...favMods, c.slice(1)];
    if (tbcAlive()) chrome.storage.local.set({ favModules: favMods });
    draw();
  }
  function favStar(c, name) {
    const b = iconButton("tbc-dash__favbtn", ICON.starS, "");
    b.dataset.fav = c;
    b.dataset.name = name;
    b.addEventListener("click", () => favToggle(c));
    return b;
  }
  // A rail button: open its module, at the bottom of the modules' column, or close it.
  function toolToggle(c) {
    if (toolOn(c)) return toolClose(c);
    S.mods = [...S.mods.filter((k) => !(isBig(c) && isBig(k))), c];
    S.chatFold.delete(c);
    draw();
    showRow(c);
  }
  function toolClose(c) {
    S.mods = S.mods.filter((k) => k !== c);
    draw();
  }
  // The modules' buttons on the rail: your favorites first, under a small star, then the rest.
  const RAILBTN = { [REDEEMS]: "redeembtn", [EMOTES]: "emotesbtn", [TEXTS]: "textsbtn", [MARKS]: "marksbtn", [MSGS]: "msgsbtn", [TEAM]: "teambtn", [SECRET]: "railsecret", [MSGR]: "msgrbtn", [CONNS]: "connsbtn", [MODTOOLS]: "toolsbtn" };
  const CHATTY = [MSGS, TEAM, SECRET, MSGR, CONNS, MODTOOLS]; // the rail from the chats on
  function drawFavs() {
    const here = FAVABLE.filter((c) => (c !== MODTOOLS || modHere()) && (c !== TEAM || teamHere()));
    const favs = here.filter(favOn), rest = here.filter((c) => !favOn(c));
    const btn = (c) => root.querySelector(".tbc-dash__" + RAILBTN[c]);
    const star = root.querySelector(".tbc-dash__favmark"), line = root.querySelector(".tbc-dash__favline");
    star.hidden = !favs.length;
    line.hidden = !favs.length || !rest.length;
    // The live chat's button heads the other chats (the owner, 2026-12-29; it was at the top).
    const cut = rest.findIndex((c) => CHATTY.includes(c));
    const from = cut < 0 ? rest.length : cut;
    let at = root.querySelector(".tbc-dash__sidebtn");
    for (const el of [star, ...favs.map(btn), line, ...rest.slice(0, from).map(btn), root.querySelector(".tbc-dash__railchat"), ...rest.slice(from).map(btn)]) {
      if (at.nextElementSibling !== el) at.after(el);
      at = el;
    }
    for (const b of root.querySelectorAll(".tbc-dash__panel .tbc-dash__favbtn")) starLook(b);
  }
  function starLook(b) {
    const on = favOn(b.dataset.fav);
    b.title = on ? `Take ${b.dataset.name} off your favorites` : `Make ${b.dataset.name} a favorite`;
    b.setAttribute("aria-label", b.title);
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("tbc-dash__star--on", on);
  }
  // The rail's chat button, the main stream's live chat: close it, or bring it back to the top
  // of the chat column. With another of its chats in front (whichChat), the live one comes
  // to the front first.
  const liveFront = (c) => ![S.replay, S.said, S.teamView, S.secretView].some((set) => set.has(viewKey(c)));
  function railChatToggle() {
    const c = chanOf(S.main || "");
    if (!c) return;
    if (S.chatOpen.includes(c) && !liveFront(c)) return liveChat(c);
    if (S.chatOpen.includes(c)) S.chatOpen = S.chatOpen.filter((k) => k !== c);
    else {
      S.chatOpen = [c, ...S.chatOpen];
      S.chatFold.delete(c);
      for (const set of [S.replay, S.said, S.teamView, S.secretView]) set.delete(viewKey(c));
    }
    draw();
  }
  function sideToggle() {
    if (!S.main && !S.side.length) return;
    S.sideOpen = !S.sideOpen;
    S.theaterSide = false; // popped in or out by hand: leaving theater mode keeps it that way
    draw();
    apply(true);
  }
  // Theater mode: only the main stream, as big as it goes (fitSlim). With the side panel out
  // it's the usual view, and putting the panel away goes back to theater mode if that's where
  // you were (the owner, 2026-12-23), so S.theater stays on meanwhile. Turning it on puts the panel
  // away, and turning it off brings that back. A second main stream ends it (draw).
  const inTheater = () => S.theater && !S.sideOpen && !S.two && !S.pair;
  function theaterToggle() {
    if (!S.main || S.two) return;
    S.pair = false; // (it was waiting for a second stream)
    if (inTheater()) {
      S.theater = false;
      if (S.theaterSide) return sideToggle();
    } else {
      S.theater = true;
      S.theaterSide = S.sideOpen;
      S.sideOpen = false;
    }
    draw();
    apply(true);
  }
  // The channel list on the left folds down to pictures when theater mode comes on, and comes
  // back out after if it was out before (the owner, 2026-12-24). Only at the switch: in between, its
  // arrow opens and folds it as always. railTheater: which way it was last set for (saved, so a
  // refresh leaves the list as you had it); railBack: it was out before theater mode.
  function railForTheater() {
    if (!looked || S.railTheater === inTheater()) return; // (before the first live check the side panel isn't back yet)
    S.railTheater = !S.railTheater;
    if (S.railTheater) {
      S.railBack = S.railOpen;
      S.railOpen = false;
    } else {
      S.railOpen ||= S.railBack;
      S.railBack = false;
    }
  }
  // (The second featured stream is drawn as a main one too: styles.css, tbc-dash--two.)
  const slotOf = (login) => (featured(login) ? "main" : S.side.includes(login) ? "s" + S.side.indexOf(login) : "");
  const mixOn = () => (!!S.main && !!S.two) || (S.sideOpen && S.side.length > 0);

  // Two at once. With only one stream up, the second spot waits for the next channel you
  // click on the left (pairWait), the way the big spot does after you pull its stream aside.
  const paired = () => !!S?.pair && !!S.main;
  const pairWait = () => paired() && !S.two;
  // A chat that's drawn under its own stream.
  const under = (c) => paired() && !!c && !isTool(c) && (c === chanOf(S.main) || c === chanOf(S.two || ""));
  // Both of their chats are open, each one's once.
  function pairChats() {
    for (const k of [S.main, S.two]) {
      const c = chanOf(k || "");
      if (c && !S.chatOpen.includes(c)) S.chatOpen = [...S.chatOpen, c];
    }
  }
  // The bottom bar's button. On: the first small video moves up beside the main one, or the
  // second spot waits for you to pick. Off: back to one stream, and the second goes to the top of
  // the side panel, like any stream that steps aside.
  function pairToggle() {
    if (!S?.main) return;
    if (paired()) {
      if (S.two) return dropTwo(true);
      S.pair = false;
    } else {
      S.pair = true;
      S.theater = S.theaterSide = false;
      pairChats();
      if (!S.two && S.side.length) return setTwo(S.side[0]);
    }
    draw();
    apply(true);
  }

  // Two at once: the bottom bar folds down to a thin strip, and the streams and their chats get
  // its height. The strip brings it back. With one stream up the bar is always whole.
  const barFolded = () => paired() && S.barFold;
  function barFoldToggle() {
    S.barFold = !S.barFold;
    if (S.barFold) secret.open = quickOpen = false; // they pop up over the bar (what you typed stays)
    draw();
    root.querySelector(".tbc-dash__foldbtn")?.focus(); // (drawn again: the keyboard stays on it)
  }

  // The channel whose page you're on, if it's a channel's own page.
  const currentChannel = () => channelAt(tbcPath()); // the channel Twitch's own page is on (settings.js)
  function channelAt(path) {
    const parts = path.split("/").filter(Boolean);
    return parts.length === 1 && /^[a-z0-9_]+$/i.test(parts[0]) &&
      !/^(directory|videos|settings|search|subscriptions|inventory|wallet|drops|downloads|following|popout|embed|moderator)$/i.test(parts[0])
      ? parts[0].toLowerCase()
      : null;
  }

  // How long a stream has been live: "2h 14m".
  function uptime(startedAt) {
    const mins = Math.floor((Date.now() - startedAt) / 60000);
    if (!startedAt || mins < 0) return "";
    return mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
  }

  // The same as Twitch writes it: "2:14:09".
  function liveClock(startedAt) {
    const s = Math.floor((Date.now() - startedAt) / 1000);
    if (!startedAt || s < 0) return "";
    const two = (n) => String(n).padStart(2, "0");
    return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
  }

  function viewers(n) {
    if (typeof n === "string" && !/^\d+$/.test(n)) return n; // already short, like "1.2K"
    n = Number(n) || 0;
    return n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "") + "K" : String(n);
  }

  function make(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  // The rounded font, Quicksand, and the streamers' names' own, Plus Jakarta Sans (both SIL Open
  // Font License, their -OFL.txt files are beside them in fonts/), loaded once and under our own name, as phrases.js does with its own.
  function roundFont() {
    if (document.getElementById("tbc-roundfont")) return;
    try {
      const f = make("style");
      f.id = "tbc-roundfont";
      f.textContent = `@font-face { font-family: "TBC Quicksand"; font-weight: 300 700; font-display: swap; src: url("${chrome.runtime.getURL("fonts/quicksand.woff2")}") format("woff2"); }
@font-face { font-family: "TBC Jakarta"; font-weight: 200 800; font-display: swap; src: url("${chrome.runtime.getURL("fonts/plus-jakarta-sans.woff2")}") format("woff2"); }`;
      document.head.append(f);
    } catch {} // the extension was reloaded under this page
  }
  function iconButton(cls, icon, title) {
    const b = make("button", `tbc-dash__ibtn ${cls}`);
    b.type = "button";
    b.innerHTML = icon;
    b.title = title;
    b.setAttribute("aria-label", title);
    return b;
  }

  // While something is being dragged, the players and chats mustn't swallow the mouse.
  function dragging(on) {
    root?.classList.toggle("tbc-dash--dragging", on);
  }

  function save() {
    // Not before the first live check: until then last time's streams aren't back yet, and
    // saving would forget them.
    if (!tbcAlive() || !S || !looked) return;
    const was = savedWas;
    saved = { main: S.main, two: S.two, pair: S.pair, pairW: S.pairW, barFold: S.barFold, faces: S.faces, stars: S.stars, vips2: [...vips].slice(0, 200), leads2: [...leads].slice(0, 200), side: [...S.side], mods: [...S.mods], rowH: S.rowH, sideH: S.sideH, sideOpen: S.sideOpen, theater: S.theater, theaterSide: S.theaterSide, railOpen: S.railOpen, railTheater: S.railTheater, railBack: S.railBack, rrailShut: S.rrailShut, house: S.house, houseMute: S.houseMute, sideW: S.sideW, modW: S.modW, rtab: S.rtab, chatW: S.chatW, master: S.master, vods: Object.fromEntries(streams().filter(isVod).map((k) => [k, vodMeta[k]])), replay: [...S.replay], said: [...S.said], secretView: [...S.secretView], teamView: [...S.teamView] };
    // (Only when something changed: this runs with every redraw, and each save woke the
    // listeners of every page and frame the extension is in.)
    savedWas = JSON.stringify(saved);
    if (savedWas !== was) chrome.storage.local.set({ dashState: saved });
  }
  let savedWas = "";

  // ===== The switch between Twitch and StreamSpace =====================================
  // Twitch's logo on the left, a thin line, the StreamSpace logo on the right (stars behind
  // it under the mouse); no panel behind them (the owner, 2026-12-26). It's in the same spot in Twitch's top bar and
  // in the dashboard's. In Twitch's bar the left half is Twitch's own logo, still its Home link.
  // makeSwitch is the right half; "on" is StreamSpace being up.
  function makeSwitch(cls, on) {
    const b = make("button", cls + " tbc-flip__ss");
    b.type = "button";
    b.setAttribute("aria-label", "StreamSpace");
    setSwitch(b, on);
    b.innerHTML = MARK + '<span class="tbc-flip__sky" aria-hidden="true"><i></i></span>'; // (the stars and comet under the mouse)
    return b;
  }
  function setSwitch(b, on) {
    if (!b) return;
    b.setAttribute("aria-pressed", String(on));
    b.title = on ? "You're on StreamSpace" : "Switch to StreamSpace";
  }
  // You've just gone over to the other side: the logo of the one you're on now pops out, the
  // way Twitch's own does under the mouse (up and to the right, with a solid side behind it),
  // and settles back (the owner, 2026-12-26).
  function logoPop(svg, side) {
    if (!svg || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const at = (d, scale, more) => ({
      transform: `translate(${d}px, ${-d}px) scale(${scale})`,
      filter: Array(3).fill(`drop-shadow(${-d / 3}px ${d / 3}px 0 ${side})`).join(" "),
      ...more,
    });
    svg.animate([
      at(0, 0.8, { easing: "cubic-bezier(0.2, 0.9, 0.3, 1.3)" }),
      at(3, 1.15, { offset: 0.3 }),
      at(3, 1.15, { offset: 0.6, easing: "ease-in-out" }),
      at(0, 1),
    ], { duration: 750, delay: 60, fill: "backwards" }); // (the delay: a dashboard coming up keeps the page busy for a moment)
  }
  const popSpace = () => logoPop(root?.querySelector(".tbc-dash__brand > svg"), "#1b4288");
  const popTwitch = () => logoPop(document.querySelector('[data-a-target="home-link"]:has(+ .tbc-dashbtn) svg'), "#7a3ff2");

  function placeButton() {
    forgetUnder();
    // The left group of the top bar: Twitch's logo, then ours, then Following and Browse.
    const spot = document.querySelector(".top-nav__menu > div:first-child");
    if (!spot) return;
    let b = document.querySelector(".tbc-dashbtn");
    if (b && b.parentElement === spot) return;
    b?.remove();
    b = makeSwitch("tbc-dashbtn", !!root);
    b.insertAdjacentHTML("beforeend", word());
    b.addEventListener("click", open);
    const home = spot.querySelector(':scope > [data-a-target="home-link"]');
    home ? home.after(b) : spot.append(b);
  }

  // ===== The channels you follow that are live =========================================
  // Read off Twitch's own sidebar (Followed Channels), which is still in the page under the
  // dashboard: no extra question to Twitch. Your pinned ones are left out. Its "Save your
  // Streak" rows and watch streaks are read at the same time.

  const FOLLOWED = '.side-nav-section[aria-label="Followed Channels"]';
  // Twitch writes the number twice in there, once to show and once to be read aloud:
  // "Live2828 viewers" is 28, "Live3.1K3.1K viewers" is 3.1K.
  function sideViewers(status) {
    const n = (status.match(/\d[\d.,KkMm]*/) || [""])[0];
    const half = n.length / 2;
    return n.length % 2 === 0 && n.slice(0, half) === n.slice(half) ? n.slice(0, half) : n;
  }
  const RISK = 'a[class*="saveYourStreakSideNavRow"]'; // as in streaksaver.js
  const SAVER = ".tbc-ssmode__opt"; // the Streak Saver's switch, put there by streaksaver.js
  function readFollows() {
    const out = [];
    offs = [];
    streaks = {};
    risks = [...document.querySelectorAll(`${RISK}:not([data-tbc-dismissed])`)].map((a) => {
      const label = a.getAttribute("aria-label") || "";
      return { href: a.getAttribute("href") || "", label, name: (label.match(/\bon (\S+)\s*$/) || [])[1] || "", length: (label.match(/streak of (\d+)/i) || [])[1] || "", avatar: a.querySelector("img")?.src || "" };
    });
    for (const a of document.querySelectorAll(`${FOLLOWED} a[href^="/"]`)) {
      const login = a.getAttribute("href").slice(1).toLowerCase();
      if (!/^[a-z0-9_]+$/.test(login)) continue;
      const streak = [...a.querySelectorAll("p")].map((p) => (p.textContent.match(/^Watch Streak (\d+)/) || [])[1]).find(Boolean);
      if (streak) streaks[login] = streak;
      if (a.querySelector('[class*="--offline"]')) delete sideStreak[login];
      else if (streak) sideStreak[login] = { n: Number(streak), gone: 0 };
      else if (a.querySelector('[data-a-target="side-nav-title"]')) (sideStreak[login] ||= { n: 0, gone: 0 }).gone ||= Date.now(); // (folded, it has neither)
      if (out.some((f) => f.login === login) || offs.some((f) => f.login === login) || pins.some((p) => p.login === login)) continue;
      const status = a.querySelector('[data-a-target="side-nav-live-status"]')?.textContent.trim() || "";
      const img = a.querySelector("img");
      if (a.querySelector('[class*="--offline"]') || /^offline$/i.test(status)) {
        offs.push({ login, name: a.querySelector('[data-a-target="side-nav-title"]')?.textContent.trim() || img?.alt || login, avatar: img?.src || "" });
        continue;
      }
      out.push({
        login,
        name: a.querySelector('[data-a-target="side-nav-title"]')?.textContent.trim() || img?.alt || login,
        avatar: img?.src || "",
        viewers: sideViewers(status),
        // The game or category: the line under the name (seen on real Twitch 2026-12-22; it
        // carries no data-a-target of its own, the older one is kept in case it comes back).
        game: a.querySelector('.side-nav-card__metadata p, [data-a-target="side-nav-game-title"]')?.textContent.trim() || "",
      });
    }
    // Twitch's list stops at 100: the rest of the channels you follow, offline (endlessfollows.js).
    for (const f of tbcOff?.includes("endlessfollows") || typeof tbcRestOfFollows !== "function" ? [] : tbcRestOfFollows()) {
      if (!pins.some((p) => p.login === f.login)) offs.push({ login: f.login, name: f.name, avatar: f.img });
    }
    return out;
  }
  // Twitch's sidebar lists this channel as live right now (a pinned one too, which readFollows leaves out).
  const sideLive = (login) => [...document.querySelectorAll(`${FOLLOWED} a[href^="/"]`)].some((a) =>
    a.getAttribute("href").slice(1).toLowerCase() === login && !a.querySelector('[class*="--offline"]')
    && !/^offline$/i.test(a.querySelector('[data-a-target="side-nav-live-status"]')?.textContent.trim() || ""));
  // Twitch keeps its sidebar current; keep in step with it while the dashboard is up.
  function watchFollows() {
    if (!root) return;
    const strip = JSON.stringify([offs, streaks, risks]);
    const now = readFollows();
    if (showMore() && !sideOff() && Date.now() - offAsked > 2000) {
      offAsked = Date.now();
      showMore().click(); // more people have come online than Twitch's list was showing
    }
    streaksMoved();
    if (JSON.stringify(now) !== JSON.stringify(follows)) {
      follows = now;
      drawSoon(); // (a viewer number in Twitch's sidebar: no hurry, and several are one)
    } else if (JSON.stringify([offs, streaks, risks]) !== strip) drawRail();
  }

  // Twitch's sidebar only lists a handful of channels until you press its Show More, and
  // folded it has neither that button nor the streak rows. So while the dashboard is over it,
  // open it out and press Show More until everyone who's live is there (Twitch lists them
  // first); the offline ones load as you scroll down to them (moreOff). On the way out, put it
  // back as it was.
  const SIDE_ARROW = '[data-a-target="side-nav-arrow"]';
  const UNFOLDED = "tbcDashSidebar"; // in sessionStorage: it was folded before (survives a refresh)
  const pausing = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const showMore = () => document.querySelector(`${FOLLOWED} [data-a-target="side-nav-show-more-button"]`);
  const sideOff = () => document.querySelector(`${FOLLOWED} a[href^="/"] [class*="--offline"]`);
  let listing = 0; // counts openings and closings, so an older run stops
  async function sidebarOut() {
    const me = ++listing;
    let misses = 0;
    let asked = false;
    for (let i = 0; i < 80 && misses < 12; i++) {
      if (me !== listing || !root) return;
      if (document.querySelector(".side-nav--collapsed")) {
        if (asked) misses++; // pressed already: a window too narrow for it, or still opening
        else {
          asked = true;
          sessionStorage[UNFOLDED] = "1";
          document.querySelector(SIDE_ARROW)?.click();
        }
        await pausing(700);
        continue;
      }
      const more = showMore();
      if (more && !sideOff()) more.click();
      else if (document.querySelector(`${FOLLOWED} a`)) break; // that's everyone who's live
      else misses++; // still loading
      await pausing(600);
    }
    if (me === listing) watchFollows();
  }
  async function sidebarBack() {
    const me = ++listing;
    // (Not with the endless list on, endlessfollows.js: it would open it straight out again.)
    for (let i = 0; i < 80 && me === listing && tbcOff?.includes("endlessfollows"); i++) {
      const less = document.querySelector(`${FOLLOWED} [data-a-target="side-nav-show-less-button"]`);
      if (!less) break;
      less.click();
      await pausing(120);
    }
    if (me !== listing || !sessionStorage[UNFOLDED]) return;
    delete sessionStorage[UNFOLDED];
    if (document.querySelector(".side-nav--expanded")) document.querySelector(SIDE_ARROW)?.click();
  }

  // Twitch's own "Save your Streak" row for one of ours.
  const riskRow = (k) => [...document.querySelectorAll(RISK)].find((a) => a.getAttribute("href") === k.href && (a.getAttribute("aria-label") || "") === k.label);
  // The one Tom is saving right now, going by the Streak Saver's own note of it (which it names
  // by channel, or by link where the name can't be read). A note over 16 minutes old is a dead run.
  const isSaving = (k) => !!saving && saving.channel === (k.name.toLowerCase() || k.href) && Date.now() - saving.at < 16 * 60 * 1000;
  // Pressed: the Streak Saver takes it from here, as if you'd clicked Twitch's row. With it
  // off, that click would walk the page underneath away, so the broadcast plays here instead.
  function saveStreak(k) {
    const mode = document.querySelector(`${SAVER}--on`)?.dataset.mode;
    if (mode && mode !== "off") return riskRow(k)?.click();
    const id = (k.href.match(/\/videos\/(\d+)/) || [])[1];
    if (id) playVod(k.name.toLowerCase(), { id, title: "Save your Streak", at: 0, len: 0 }, false);
  }

  // ===== Opening and closing ===========================================================

  // The channel's page you were left on when the dashboard closed. Coming straight back from it
  // brings back the stream you were watching, not that page's channel: you never picked it
  // again, and after a raid it can be a stranger's (the owner, 2026-12-23: it kept popping up). Going
  // to any other page forgets it. In sessionStorage, so a refresh in between doesn't matter.
  const UNDER = "tbcDashUnder";
  const leftOn = () => !!sessionStorage[UNDER] && sessionStorage[UNDER] === currentChannel();
  function forgetUnder() {
    if (!root && sessionStorage[UNDER] && !leftOn()) delete sessionStorage[UNDER];
  }

  // ----- The address follows the main stream -----
  // The Twitch page under the dashboard used to stay wherever you opened it (or wherever a raid
  // walked it to): hours later the address still named a channel you'd left long ago (the owner,
  // 2026-12-24). Now that page goes to the channel in the main spot, a few seconds after you
  // settle on it, through Twitch's own in-page navigation (no reload, nothing here restarts).
  // That is the arrangement measured to earn points: the channel's own page underneath, paused,
  // and the stream's page in the main spot doing the watching. Twitch dropping "#streamspace"
  // (it does on a raid) is put right too, so a refresh comes back here.
  // (Twenty seconds, not three: the page underneath going to a channel is a whole channel page
  // drawn on the same thread, and at three seconds it landed in the middle of your next
  // click when you were going through channels, seen on real Twitch 2026-12-25. Closing the
  // dashboard still goes there at once.)
  const FOLLOW_MS = 20000; // clicking through channels doesn't load each one underneath
  // The address itself doesn't wait (the owner, 2026-12-27: flipping between streams it was wrong the
  // whole time): it changes with the main stream, and until Twitch's page follows, tbcPath
  // (settings.js) tells everything here which channel that page is really on.
  const follow = { want: "", since: 0, tries: 0, next: 0, wentAt: 0, shown: 0 }; // wentAt: when the page underneath was last sent somewhere
  let moved = false; // the address was changed from here: closing stays on it instead of going back
  const fake = test && !test.router; // (test pages: a pretend address, unless they say they have a pretend of Twitch's router)
  document.addEventListener("tbc-under-now", () => setTimeout(addressFollows, 0, true));
  function addressFollows(now = false) {
    if (!root || !S || (fake && !test.go)) return;
    const want = chanOf(S.main || "");
    if (!want) return;
    if (want !== follow.want) Object.assign(follow, { want, since: Date.now(), tries: 0, next: 0, shown: 0 });
    if ((fake ? test.at() : currentChannel()) === want) {
      follow.tries = 0;
      if (!fake && tbcPath() !== location.pathname) history.replaceState(history.state, "", tbcPath() + HASH); // back on it before Twitch's page had left
      if (!fake) delete document.documentElement.dataset.tbcUnder;
      if (!fake && location.hash !== HASH) history.replaceState(history.state, "", location.pathname + location.search + HASH);
      return;
    }
    // (Three times at most for one stream: Twitch putting its own back isn't fought over.)
    const address = "/" + encodeURIComponent(want);
    if (!fake && (location.pathname !== address || location.hash !== HASH) && follow.shown < 3) {
      follow.shown++;
      moved = true;
      const real = tbcPath();
      history.replaceState(history.state, "", address + HASH);
      document.documentElement.dataset.tbcUnder = JSON.stringify({ shown: location.pathname, real });
    }
    // Twice at most, ten seconds apart, until it gets there or you pick another: an address
    // Twitch sends somewhere else must not be asked for every second.
    // (Where the page itself plays the main stream, ownplayer.js, it goes there at once.)
    if (follow.tries >= 2 || (!now && ((!ownUp() && Date.now() - follow.since < FOLLOW_MS) || Date.now() < follow.next))) return;
    follow.tries++;
    follow.next = Date.now() + 10000;
    follow.wentAt = Date.now();
    moved = true;
    if (fake) return test.go(want);
    delete document.documentElement.dataset.tbcUnder;
    history.replaceState(history.state, "", address + HASH);
    dispatchEvent(new PopStateEvent("popstate", { state: history.state })); // Twitch's router reads the address again
  }

  function open() {
    if (root) return;
    if (location.hash !== HASH) {
      history.pushState(history.state, "", HASH);
      pushed = true;
    }
    show(leftOn());
  }

  function close() {
    addressFollows(true); // you land on the channel you were watching
    if (location.hash === HASH) {
      if (pushed && !moved) {
        history.back(); // the popstate that follows hides it
        // (Unless Back went to one of the streams' pages instead: a page in here that loaded a
        // second time is a step in the browser's history too, and Back undid that one and
        // left the dashboard up, on the channel before; seen on the test page, 2026-12-25.
        // Then it's closed from here, and thrown away: its pages aren't where they were.)
        const was = root;
        setTimeout(() => {
          if (!root || root !== was || location.hash !== HASH) return;
          history.replaceState(history.state, "", location.pathname + location.search);
          hide(true);
        }, 400);
        return;
      }
      history.replaceState(history.state, "", location.pathname + location.search);
    }
    hide();
  }

  // `again`: you're coming back to it (a refresh, the browser's Forward, or the button right
  // after closing it), not opening it from a channel's page you went to.
  function show(again) {
    document.documentElement.classList.remove("tbc-soon"); // (early.js)
    if (root) return;
    if (parked) return wake(again);
    moved = false;
    S = fresh();
    if (saved.chatW) S.chatW = saved.chatW;
    if (saved.sideW > 0 && saved.sideW < 1) S.sideW = saved.sideW;
    if (saved.pairW >= 0.3 && saved.pairW <= 0.7) S.pairW = saved.pairW;
    S.barFold = !!saved.barFold;
    for (const [k, v] of Object.entries(saved.rowH || {})) if (v > 0) S.rowH[k] = v;
    // The modules. (Before 12-29 they were in three places: the side panel, among the chats, and
    // the big ones in a column of their own. The side panel's come back only if it was out.)
    const older = "big" in saved;
    for (const c of [...(older && !saved.sideOpen ? [] : saved.mods || []), ...(saved.col || []), ...(saved.big || [])]) {
      if (TOOLS.includes(c) && !toolOn(c) && !(isBig(c) && S.mods.some(isBig))) S.mods.push(c);
    }
    for (const [k, v] of Object.entries(saved.sideH || {})) if (v > 0) S.sideH[k] = v;
    const modW = saved.modW ?? saved.bigW;
    if (modW >= 260 && modW <= 640) S.modW = modW;
    if (saved.rtab === "commands") S.rtab = saved.rtab;
    redeemSay = "";
    if (typeof saved.master === "number") S.master = saved.master;
    if (saved.faces === "mods") S.faces = "mods";
    if (Array.isArray(saved.stars)) S.stars = saved.stars; // the numbers in the bar (null: never picked)
    S.theater = !!saved.theater;
    S.theaterSide = !!saved.theaterSide;
    S.railOpen = !!saved.railOpen;
    S.railTheater = !!saved.railTheater;
    S.railBack = !!saved.railBack;
    // The master volume. (Before 12-29 it was three buttons: full, low or no sound.)
    const house = saved.house ?? { full: 1, low: 0.25, off: S.master }[saved.startSound];
    if (house > 0 && house <= 1) S.house = house;
    S.houseMute = saved.houseMute ?? saved.startSound === "off";
    S.rrailShut = !!saved.rrailShut;
    vodMeta = { ...(saved.vods || {}) };
    if (Array.isArray(saved.replay)) S.replay = new Set(saved.replay.filter((k) => isVod(k) && vodMeta[k]));
    if (Array.isArray(saved.leads2)) for (const l of saved.leads2) if (typeof l === "string") leads.add(l);
    if (Array.isArray(saved.vips2)) for (const l of saved.vips2) if (typeof l === "string") vips.add(l); // ("2": the first list was wrong, it counted other people's badges) // where you were a VIP last time; each page says again
    if (Array.isArray(saved.said)) S.said = new Set(saved.said.filter((k) => isVod(k) && vodMeta[k]));
    if (Array.isArray(saved.secretView)) S.secretView = new Set(saved.secretView.filter((k) => isVod(k) && vodMeta[k]));
    if (Array.isArray(saved.teamView)) S.teamView = new Set(saved.teamView.filter((k) => isVod(k) && vodMeta[k]));
    vodFor = null;
    looked = false;
    openedAt = Date.now();
    last = saved;
    tbcStored((k) => k.startsWith("watch:"), (d) => {
      for (const [k, v] of Object.entries(d || {})) if (k.startsWith("watch:") && v) watches[k.slice(6)] = v;
      if (root) drawRail();
    });
    follows = readFollows();
    // On a channel's page its title is right there: no need to wait for the player to say it.
    const said = document.querySelector('[data-a-target="stream-title"]')?.textContent.trim();
    if (said && currentChannel()) seen.title = { login: currentChannel(), title: said };
    build();
    // Paused on Twitch's own page: it opens paused here too.
    const own = document.querySelector("video");
    const ownPaused = !!own && own.paused && !own.ended && own.readyState >= 2 && own.currentTime > 0;
    // Coming back: the main stream you had, whatever page is underneath (Twitch walks that page
    // along when its channel raids someone, so its address can be a stranger's; the owner, 2026-12-23).
    // Opened on a channel's page: that's the one you came to watch. Otherwise it waits for the live check.
    const had = again && last.main && (!isVod(last.main) || vodMeta[last.main]) ? last.main : null;
    // Opened from a page that's nobody's channel: last time's main stream, when Twitch's own
    // list on this page already says it's live. No empty "Finding who's live" screen first,
    // with everything jumping into place after it (seen on real Twitch, 2026-12-23).
    // (Or this page's own live check said so in the last ten minutes.)
    const known = !had && !currentChannel() && last.main && !isVod(last.main) && (sideLive(last.main) || (info[last.main]?.live && Date.now() - infoAt < 10 * 60 * 1000)) ? last.main : null;
    const here = had || currentChannel() || known;
    // The stream you were watching on this page goes on playing, picture and sound, until its
    // own page in here has it (see "The page's own video carries the stream over").
    if (!OWN && here && here === currentChannel() && canCarry(own)) carry = { video: own, login: here };
    // Pause the page's own player underneath so it isn't heard too (and see stillUnder).
    resumeVideo = false;
    if (!OWN) for (const v of document.querySelectorAll("video")) stillUnder({ target: v });
    if (here) {
      setMain(here);
      if (carry && !carry.el) carryNot();
      if (here === currentChannel() && own?.readyState >= 2 ? ownPaused : stopped.has(here)) {
        S.pausedMain = true;
        draw();
      }
    } else {
      carryNot();
      draw();
    }
    if (OWN) for (const v of document.querySelectorAll("video")) stillUnder({ target: v }); // (unless it has the main stream)
    setSwitch(document.querySelector(".tbc-dashbtn"), true);
    popSpace();
    refresh();
    secretConnect(); // the line to StreamSpace: the mod bar's numbers and who's on
    sidebarOut();
    setTimeout(() => {
      // No numbers from the streamer's dock by then: ask once more, and show the dashes meanwhile.
      // (On real Twitch the first ask can go unanswered, and the dock only sends them once a minute.)
      if (root && !freshStats.has(chanOf(S.main || ""))) statsAsked = "";
      drawModBar();
    }, NUMBERS_MS + 100);
    clocksOn();
  }
  // What ticks while the dashboard is up (stopped in hide).
  function clocksOn() {
    // On a clock: 1 turning to 2 only changes the words on the page, which tbcWatch doesn't see.
    whisperClock = setInterval(countWhispers, 1000);
    modClock = setInterval(drawModBar, 15000); // the mods' rings change color as time passes
    tickClock = setInterval(tickClocks, 1000);
    timer = setInterval(() => document.visibilityState === "visible" && refresh(), REFRESH_MS);
    spareClock = setInterval(spareChatLook, 2000);
  }

  // ----- The page's own video carries the stream over -----
  // Opening the dashboard on a channel's page used to stop the stream you were watching and
  // load it again in here: a few seconds of a still picture and no sound, every time (the owner,
  // 2026-12-25: getting in and out felt clunky). Now that page's own video plays on underneath,
  // sound and all, and its picture shows in the main spot (mirrorOf; tried on real Twitch at
  // 1080p). The
  // stream's own page loads silent behind it, and once that one is really playing the two
  // trade: the page underneath is paused, and the one in here gets the sound.
  const CARRY_MAX = 15000; // however slow the stream's own page is, it has the spot by then
  let carry = null; // { video, login, el, t, at, clock, from }
  const carrying = (login) => !!carry && carry.login === login;
  const canCarry = (v) => !!v && !v.paused && !v.ended && v.readyState >= 2 && v.videoWidth > 0 && !document.hidden;
  // What `from` is showing, in an element of its own, for as long as it's on the page. Two
  // layers. Underneath, the video drawn onto a canvas with every frame of the screen: that has
  // its first picture before it's on the page at all. Over it, a moment later, a second video
  // the browser feeds from the first (captureStream): that one takes a fifth of a second to
  // show anything (measured on the test page), but keeps up while this page is busy loading
  // the streams, which the drawing can't (16 pictures a second on real Twitch, 2026-12-25).
  // Once it has a picture the drawing stops.
  function mirrorOf(from, cls) {
    try {
      if (!from.videoWidth) return null;
      const el = make("div", cls);
      el.setAttribute("aria-hidden", "true");
      const pic = make("canvas");
      [pic.width, pic.height] = [from.videoWidth, from.videoHeight];
      const g = pic.getContext("2d", { alpha: false });
      const paint = () => {
        if (el.tbcOff || el.tbcLive) return;
        try {
          g.drawImage(from, 0, 0, pic.width, pic.height);
        } catch {}
        el.tbcLoop = requestAnimationFrame(paint);
      };
      paint();
      el.append(pic);
      try {
        const tracks = from.captureStream().getVideoTracks();
        if (tracks.length) {
          const v = make("video");
          v.muted = true;
          v.autoplay = true;
          v.playsInline = true;
          v.disablePictureInPicture = true;
          v.tabIndex = -1;
          v.srcObject = new MediaStream(tracks);
          v.requestVideoFrameCallback?.(() => (el.tbcLive = true));
          el.append(v);
          v.play().catch(() => {});
        }
      } catch {} // (the drawing alone, then)
      return el;
    } catch {
      return null;
    }
  }
  function mirrorOff(el, ms) {
    if (!el) return;
    el.classList.add("tbc-dash__still--gone");
    setTimeout(() => {
      el.tbcOff = true;
      cancelAnimationFrame(el.tbcLoop);
      const v = el.querySelector("video");
      if (v) v.srcObject = null;
      el.remove();
    }, ms);
  }
  // A video inside a stream's page (the same site, so it can be looked at), or null.
  function videoIn(t) {
    try {
      return t.querySelector(".tbc-dash__player").contentDocument.querySelector("video");
    } catch {
      return null;
    }
  }
  function carryStart(t, frame) {
    const c = carry;
    c.el = mirrorOf(c.video, "tbc-dash__still tbc-dash__carry");
    if (!c.el) return carryNot(); // the browser won't
    frame.after(c.el);
    c.t = t;
    c.at = Date.now();
    c.clock = setInterval(carryLook, 100);
    return true;
  }
  // It can't be carried after all: the page's own video is paused like any other time.
  function carryNot() {
    const c = carry;
    carry = null;
    if (c && !c.video.paused) {
      resumeVideo = true; // it goes on when the dashboard closes
      c.video.pause();
    }
    return false;
  }
  // Its own page has the stream: its video is going, and has been for a moment. (A page that
  // was waiting, paused, shows its old picture first and then jumps to now.)
  function carried(c) {
    if (!c.t.tbcPageAt || !pageUp(c.t)) return false;
    const v = videoIn(c.t);
    if (!v) return true; // (a page with no video at all)
    if (v.paused || v.readyState < 3) return !!(c.from = null);
    c.from ??= v.currentTime;
    return Math.abs(v.currentTime - c.from) > 0.25;
  }
  function carryLook() {
    const c = carry;
    if (!c) return;
    if (!root || !S) return carryEnd(true);
    const here = S.main === c.login && c.t.isConnected && tiles.get(c.login) === c.t;
    if (here && !carried(c) && Date.now() - c.at < CARRY_MAX && !c.video.paused && !c.video.ended) return;
    carryEnd(false);
  }
  // `on`: the page's own video goes on playing (the dashboard closed while it had the stream).
  function carryEnd(on) {
    const c = carry;
    if (!c) return;
    carry = null;
    clearInterval(c.clock);
    // The sound goes over to its page in here, which was silent till now: as loud as the
    // sliders say, or as it was on the page underneath.
    if (S && c.t && tiles.get(c.login) === c.t) {
      if (S.main === c.login && !mixOn() && S.mainSet === null) {
        const own = c.video.muted ? 0 : c.video.volume;
        S.vol[c.login] = own;
        if (own) S.master = own;
      }
      tell(c.login, { volume: tucked(c.login) ? 0 : volOf(c.login) });
    }
    if (!on && !c.video.paused) {
      resumeVideo = true; // it goes on when the dashboard closes
      c.video.pause();
    }
    mirrorOff(c.el, 400);
  }

  // The page's own player stays paused for as long as the dashboard is up. Coming back from
  // another page it often hasn't started yet when the dashboard opens, and Twitch starts it
  // again by itself (after an ad, a raid, a dropped connection): a second stream you could hear
  // but not see or turn down (the owner, 2026-12-23). The streams in the dashboard are pages of
  // their own, so this never touches those.
  function stillUnder(e) {
    const v = e.target;
    if (!root || ownUp() || !(v instanceof HTMLVideoElement) || root.contains(v) || v.paused || v === carry?.video || v.closest(".tbc-dashleave")) return;
    resumeVideo = true; // it goes on when the dashboard closes
    v.pause();
  }
  for (const type of ["play", "playing"]) document.addEventListener(type, stillUnder, true);

  // `gone`: thrown away at once, not kept for a few minutes (park).
  function hide(gone = false) {
    if (!root) return;
    carryEnd(true); // the page's own video still had the stream: it just plays on
    stopped = new Set(streams().filter(pausedOf));
    if (stopped.has(currentChannel())) resumeVideo = false; // paused here: Twitch's own page doesn't start it
    clearInterval(timer);
    clearInterval(modClock);
    clearInterval(tickClock);
    clearInterval(spareClock);
    quietSince = 0;
    // Shut what was popped up; the rest stays as it is for a few minutes (park).
    closeMarked();
    secret.open = false;
    coShut();
    editShut();
    quickOpen = false;
    chatMenuShut?.();
    dropKept();
    if (ownUp()) resumeVideo = false; // it just plays on, or stays paused, as it is
    const p = gone !== true && canPark() ? park() : null;
    OWN?.drop();
    if (!p) root.remove();
    root = null;
    setSwitch(document.querySelector(".tbc-dashbtn"), false);
    popTwitch();
    sessionStorage[UNDER] = currentChannel() || "";
    sidebarBack();
    S = null;
    subCardShut();
    viewShut();
    numsShut();
    subSync(); // stops listening
    pushed = false;
    clearTimeout(pagesTimer);
    whispersAway();
    modDrag = "";
    sliding = false;
    clearTimeout(pauseTimer);
    pauseTimer = 0;
    pinWho = "";
    if (!p) forget();
    else p.started = !!resumeVideo; // Twitch's own player is set going again (or was left as it was)
    if (resumeVideo) document.querySelector("video")?.play().catch(() => {});
  }
  // What's kept of a dashboard that's gone for good.
  function forget() {
    offBuilt = "";
    offRows = [];
    tiles.clear();
    panels.clear();
    resting.clear();
    waiting.clear();
    markState.clear();
    markFresh = "";
    mixWas = false;
    switched = "";
    modBarWas = "";
    statsAsked = "";
    hubTold = new WeakMap();
    vodPlay = "";
    ended.clear();
  }

  // ----- Closed, but still there for a few minutes -----
  // Closing the dashboard used to throw every stream and chat away, and opening it again loaded
  // them all from nothing: seconds, each way, even to look at something on Twitch and come
  // straight back (the owner, 2026-12-25). Now a closed dashboard waits out of sight for a few
  // minutes with everything still loaded: its streams paused and silent (so nothing is watched,
  // counted or heard), its chats as they were. Open it again in that time and it's simply
  // back, playing on. After that, or when the page goes, it's thrown away as before.
  // While it waits, everything else here takes the dashboard for closed: `root` and `S` are
  // empty, and only wake() and unpark() know where it is.
  const PARK_MS = 3 * 60 * 1000;
  let parked = null; // { root, S, timer, leave, started }
  const canPark = () => !!S && streams().length > 0 && tbcAlive();
  function park() {
    const p = { root, S, timer: 0, leave: null };
    const keep = leaveStart(p); // the main stream plays on for a moment: see below
    for (const k of streams()) if (k !== keep && !tiles.get(k)?.tbcOwn) tell(k, { paused: true });
    root.classList.add("tbc-dash--parked");
    root.inert = true;
    parked = p;
    p.timer = setTimeout(() => parked === p && unpark(), PARK_MS);
    return p;
  }
  // Its time is up: gone, the way a closed dashboard always was.
  function unpark() {
    const p = parked;
    if (!p) return;
    parked = null;
    clearTimeout(p.timer);
    leaveEnd(p, false);
    p.root.remove();
    forget();
  }
  addEventListener("pagehide", unpark);
  // Back within its time: as it was, and playing on.
  function wake(again) {
    const p = parked;
    parked = null;
    clearTimeout(p.timer);
    const going = !!p.leave; // its main stream never stopped (the picture you left with was still up)
    leaveEnd(p, true);
    root = p.root;
    S = p.S;
    root.classList.remove("tbc-dash--parked");
    root.inert = false;
    setSwitch(root.querySelector(".tbc-dash__brand"), true); // (put to Twitch as you left)
    setSwitch(document.querySelector(".tbc-dashbtn"), true);
    popSpace();
    moved = false;
    last = saved;
    follows = readFollows();
    const at = currentChannel();
    const said = document.querySelector('[data-a-target="stream-title"]')?.textContent.trim();
    if (said && at) seen.title = { login: at, title: said };
    const own = [...document.querySelectorAll("video")].find((v) => !root.contains(v) && !v.closest(".tbc-dashleave"));
    const ownSet = !!own && !own.ended && own.readyState >= 2 && own.currentTime > 0;
    const ownPaused = ownSet && own.paused;
    // Opened from a channel's page you went to meanwhile: that's the one you came to watch,
    // as when it opens from nothing (show). Otherwise the streams you had.
    const here = !again && at && at !== chanOf(S.main || "") ? at : "";
    const same = !here && !!at && at === S.main; // Twitch's own page is on the main stream
    // That page's video, if it's going, carries the stream while the one in here starts again.
    if (!OWN && !going && (here || same) && canCarry(own)) carry = { video: own, login: here || S.main };
    resumeVideo = false;
    if (!here && ownUp()) ownTake(tiles.get(S.main), S.main);
    if (!OWN) for (const v of document.querySelectorAll("video")) stillUnder({ target: v });
    // Set going on Twitch's own page meanwhile, or paused there: the same in here. (One that
    // was never started there says nothing: it was paused when the dashboard first opened.)
    if (same && !going && ownSet && (!ownPaused || p.started || ownUp())) S.pausedMain = ownPaused;
    if (here) {
      setMain(here); // (its page: the old main stream's, turned)
      if (ownPaused) S.pausedMain = true;
    } else if (carry) {
      const t = tiles.get(carry.login);
      if (t) carryStart(t, t.querySelector(".tbc-dash__player"));
    }
    if (carry && !carry.el) carryNot();
    if (OWN) for (const v of document.querySelectorAll("video")) stillUnder({ target: v });
    for (const [k, t] of tiles) {
      if (!t.tbcPageAt) {
        if (!S.blank.has(k)) waiting.add(k); // it never got to load: now
      } else tell(k, pausedOf(k) ? { paused: true } : { paused: false, go: true, ...(carrying(k) ? { volume: 0 } : {}) });
    }
    whisperRoom = new ResizeObserver(placeWhispers);
    whisperRoom.observe(root.querySelector(".tbc-dash__left"));
    statsAsked = ""; // the streamer's numbers: ask again
    draw();
    drawSecret(); // (shut as you left)
    drawQuick();
    startPages();
    refresh();
    secretConnect();
    sidebarOut();
    clocksOn();
  }

  // ----- Leaving: the picture stays until Twitch's own page has it -----
  // The other way round from opening (see "The page's own video carries the stream over"): the
  // page underneath was paused all the while, and takes a second or so to catch up to now.
  // Until it's playing, the main stream goes on in here, sound and all, and its picture lies
  // over Twitch's player, exactly where that one's video is. Only when the page underneath is
  // on the same channel and is meant to play; anything else closes the plain way.
  const LEAVE_MAX = 5000;
  function leaveStart(p) {
    try {
      const key = S.main;
      const t = key && !isVod(key) && tiles.get(key);
      if (t?.tbcOwn) return ""; // it was Twitch's own page all along
      const from = t && videoIn(t);
      const under = [...document.querySelectorAll("video")].find((v) => !root.contains(v));
      if (!from || !under || !resumeVideo || from.paused || from.readyState < 2 || pausedOf(key) || document.hidden) return "";
      if (currentChannel() !== key || Date.now() - follow.wentAt < 3000) return ""; // (the page underneath is on its way somewhere else)
      const fits = (r) => r.width >= 160 && r.height >= 90 && r.bottom > 60 && r.top < innerHeight - 60 && r.right > 60 && r.left < innerWidth - 60;
      const place = (el) => {
        const r = under.getBoundingClientRect();
        if (fits(r)) el.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
        return fits(r);
      };
      if (!fits(under.getBoundingClientRect())) return "";
      const el = mirrorOf(from, "tbc-dashleave");
      if (!el) return "";
      place(el);
      document.body.append(el);
      const began = Date.now();
      let seenAt = null;
      const clock = setInterval(() => {
        // Twitch's own page has it: its video is going, and has been for a moment.
        const up = !under.paused && under.readyState >= 3;
        if (up) seenAt ??= under.currentTime;
        else seenAt = null;
        if ((up && Math.abs(under.currentTime - seenAt) > 0.15) || Date.now() - began > LEAVE_MAX || !under.isConnected || !place(el)) leaveEnd(p, false);
      }, 50);
      p.leave = { el, clock, frame: t.querySelector(".tbc-dash__player") };
      return key;
    } catch {
      return "";
    }
  }
  // `back`: the dashboard is opening again, so its stream just plays on.
  function leaveEnd(p, back) {
    const l = p.leave;
    if (!l) return;
    p.leave = null;
    clearInterval(l.clock);
    mirrorOff(l.el, 250);
    if (!back) tellFrame(l.frame, { paused: true });
  }

  // ===== Who's live ====================================================================

  // (The first look also asks about the streams that were up last time: they were only brought
  // back if Twitch's sidebar happened to list them already, so a refresh dropped the side
  // streams of anyone further down it, and then forgot them. The same question isn't sent
  // twice at once: opening on a channel's page asked it twice. And no answer at all is asked
  // again before anything is decided on it: it used to count as "everyone is offline".)
  let asking = "", askingAt = 0, lookTries = 0;
  function refresh() {
    if (!tbcAlive() || !root) return;
    const before = looked ? [] : [last.main, last.two, ...(Array.isArray(last.side) ? last.side : [])].filter((k) => typeof k === "string" && k && !isTool(k)).map(chanOf);
    const logins = [...new Set([...pins.map((p) => p.login), ...streams().map(chanOf), ...before])].filter(Boolean);
    const key = logins.join(",");
    if (key && key === asking && Date.now() - askingAt < 10000) return; // already on its way
    sweepRest();
    askMods();
    if (!logins.length) {
      const first = !looked;
      looked = true;
      if (first && S) choose();
      return draw();
    }
    asking = key;
    askingAt = Date.now();
    let failed = false;
    tbcLookup("channels", { logins: key })
      .then((found) => {
        lookTries = 0;
        for (const u of found) info[u.login] = { live: u.live, viewers: u.viewers, game: u.game, startedAt: u.startedAt, avatar: u.avatar, name: u.displayName };
        infoAt = Date.now();
        for (const l of Object.keys(twSays)) asShown(l);
      })
      .catch(() => {
        failed = true;
      })
      .finally(() => {
        if (asking === key) asking = "";
        if (!root) return;
        if (failed && !looked && lookTries++ < 3) return void setTimeout(refresh, 1500);
        const first = !looked;
        looked = true;
        if (first) choose();
        const swapped = offlineToVod();
        draw();
        if (swapped) apply(); // a stream that changed places takes that place's volume
        if (pinNext && S) openPin(pinNext);
        askChatters();
      });
  }

  // What Twitch's own page says for the streams that are up (splitframes.js, each second): its
  // viewer count and clock win over the looked-up ones, which can be minutes behind.
  const twSays = {}; // login -> { viewers, startedAt, at }
  function asShown(login) {
    const s = twSays[login];
    const i = info[login];
    if (!s || Date.now() - s.at > 15000 || !i?.live) return false;
    let changed = false;
    if (s.viewers != null && s.viewers !== i.viewers) {
      i.viewers = s.viewers;
      changed = true;
    }
    for (const k of ["title", "game"]) if (s[k] && s[k] !== i[k]) {
      i[k] = s[k];
      changed = true;
    }
    if (Math.abs(s.startedAt - i.startedAt) > 1500) i.startedAt = s.startedAt; // (a second's wobble isn't news)
    return changed;
  }
  window.addEventListener("message", (e) => {
    const m = e.data?.tbcSplitLive;
    if (!root || !S || !m || typeof m.up !== "number") return;
    const k = streams().find((x) => tiles.get(x)?.querySelector(".tbc-dash__player")?.contentWindow === e.source);
    if (!k || k !== m.login) return; // (after a raid the page is another channel's)
    const kept = edited.get(k); // just edited: Twitch's page takes a few seconds to follow
    if (kept && (Date.now() > kept.until || ["title", "game"].every((x) => !kept.x[x] || kept.x[x] === m[x]))) edited.delete(k);
    const now = edited.get(k)?.x || {};
    const together = m.together === true, was = !!twSays[k]?.together;
    twSays[k] = { together, title: now.title || String(m.title || ""), game: now.game || String(m.game || ""), viewers: typeof m.viewers === "number" ? m.viewers : null, startedAt: Date.now() - m.up * 1000, at: Date.now() };
    if (asShown(k) || together !== was) drawSoon(); // (each stream's page reports every second)
  });

  // ----- Each stream's viewers, on a Stream Together -----
  // Twitch's count there is everyone's together. The mouse on it (or a click) shows how many
  // each stream has, as on Twitch (the owner, 2026-12-27): that stream's page reads Twitch's own list
  // (together.js), again every few seconds while the card is up.
  const VIEWS_MS = 5000;
  let viewCard = null, viewTimer = 0, viewAsk = 0; // viewCard.tbcFor: whose
  let viewList = { login: "", at: 0, list: null };
  const viewBtn = () => root?.querySelector(".tbc-dash__viewsbtn");
  const viewKeep = () => clearTimeout(viewTimer);
  const viewLeave = () => {
    clearTimeout(viewTimer);
    viewTimer = setTimeout(viewShut, 250);
  };
  const viewOut = (e) => {
    if (e.type === "keydown" ? e.key === "Escape" : !e.target.closest?.(".tbc-dash__viewcard, .tbc-dash__viewsbtn")) viewShut();
  };
  function viewShut() {
    clearTimeout(viewTimer);
    clearInterval(viewAsk);
    for (const type of ["pointerdown", "keydown"]) window.removeEventListener(type, viewOut, true);
    viewCard?.remove();
    viewCard = null;
  }
  function viewOpen(login) {
    viewKeep();
    if (viewCard?.tbcFor === login) return;
    viewShut();
    viewCard = make("div", "tbc-dash__subcard tbc-dash__viewcard");
    viewCard.tbcFor = login;
    viewCard.addEventListener("mouseenter", viewKeep);
    viewCard.addEventListener("mouseleave", viewLeave);
    for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, viewOut, true);
    root.append(viewCard);
    if (viewList.login !== login || Date.now() - viewList.at > 60000) viewList = { login, at: 0, list: null };
    tell(login, { views: true });
    viewAsk = setInterval(() => tell(login, { views: true }), VIEWS_MS);
    viewDraw();
  }
  function viewDraw() {
    if (!viewCard) return;
    const b = viewBtn(), r = b?.getBoundingClientRect();
    if (!r?.width || b.dataset.login !== viewCard.tbcFor) return viewShut(); // another stream, or not together any more
    const { at, list } = viewList;
    viewCard.hidden = !at; // Twitch's list is on its way
    if (!at) return;
    const head = make("div", "tbc-dash__viewrow tbc-dash__viewhead");
    head.append(make("span", "tbc-dash__viewname", "Total viewers"), make("b", "", b.querySelector("b").textContent));
    viewCard.replaceChildren(head);
    for (const x of list || []) {
      const row = make("div", "tbc-dash__viewrow");
      const pic = make("img", "tbc-dash__viewpic");
      pic.alt = "";
      if (x.pic) pic.src = x.pic;
      row.append(pic, make("span", "tbc-dash__viewname", x.name || x.login), make("i", "tbc-dash__livedot"), make("b", "", x.viewers || "–"));
      viewCard.append(row);
    }
    if (!list) viewCard.append(make("div", "tbc-dash__submissed", "Twitch didn't say how many each stream has."));
    viewCard.style.left = Math.max(8, Math.min(r.left + r.width / 2 - viewCard.offsetWidth / 2, innerWidth - viewCard.offsetWidth - 8)) + "px";
    viewCard.style.top = Math.max(8, r.top - viewCard.offsetHeight - 8) + "px";
  }
  window.addEventListener("message", (e) => {
    const m = e.data?.tbcSplitViews;
    if (!root || !S || !m || viewCard?.tbcFor !== m.login) return;
    if (tiles.get(m.login)?.querySelector(".tbc-dash__player")?.contentWindow !== e.source) return;
    const list = Array.isArray(m.list) ? m.list.filter((x) => x && typeof x.login === "string" && typeof x.viewers === "string").slice(0, 12).map((x) => ({ login: x.login, name: String(x.name || ""), viewers: x.viewers, pic: String(x.pic || "") })) : null;
    if (!list && viewList.list) return; // (missed once: the last ones stay)
    viewList = { login: m.login, at: Date.now(), list };
    viewDraw();
  });
  // The clock beside the numbers ticks like Twitch's.
  function tickClocks() {
    // (One of these failing mustn't stop the others, each second, for as long as it lasts.)
    for (const step of [streaksTick, tickAds, followRaids, endLook, ownLook, addressFollows]) {
      try {
        step();
      } catch (e) {
        console.debug("[StreamSpace] dashboard clock", e);
      }
    }
    for (const b of root?.querySelectorAll("[data-since]") || []) {
      const t = liveClock(Number(info[b.dataset.since]?.startedAt));
      if (t && b.textContent !== t) b.textContent = t;
    }
  }

  // How many are in chat, for the live channels here that you mod. Every channel's name goes
  // to our own background script only; it asks Twitch about the ones you mod.
  function askChatters() {
    if (!tbcAlive() || !root) return;
    const logins = [...new Set([...pins.map((p) => p.login), ...follows.map((f) => f.login), ...streams()])].filter((l) => !isVod(l) && isLive(l));
    if (!logins.length) return;
    try {
      chrome.runtime.sendMessage({ type: "dashChatters", logins }, (a) => {
        if (chrome.runtime.lastError || !a || !root) return;
        const was = JSON.stringify([chatters, chatNeed, chatKnown]);
        chatKnown = true;
        chatters = a.counts || {};
        chatNeed = a.need || "";
        if (JSON.stringify([chatters, chatNeed, chatKnown]) !== was) draw();
      });
    } catch {}
  }
  const chatting = (login) => (login in chatters ? `${viewers(chatters[login])} in chat` : "");

  // Once the first live check is in: guess the main stream if there isn't one yet, and bring
  // back the side streams from last time that are live now.
  function choose() {
    if (!S.main) {
      const guess = last.main && (!isVod(last.main) || vodMeta[last.main]) && isLive(last.main) ? last.main : (pins.find((p) => isLive(p.login)) || follows[0])?.login;
      if (guess) {
        S.main = guess;
        S.pausedMain = stopped.has(guess);
        S.chatOpen = chanOf(guess) ? [chanOf(guess)] : [];
        if (S.houseMute) S.vol[guess] = S.mainSet = 0; // still muted from last time
      }
    }
    if (!S.main) return;
    const two = last.two;
    if (two && !isTool(two) && (!isVod(two) || vodMeta[two]) && isLive(two) && two !== S.main) S.two = two;
    if (S.two) { // two at once, as last time (not with only one of them live: that's the usual view)
      S.pair = true;
      pairChats();
    }
    for (const login of last.side || []) {
      if (!login || isTool(login) || S.side.length >= MAX_SIDE) continue;
      if ((!isVod(login) || vodMeta[login]) && isLive(login) && !streams().includes(login)) S.side.push(login);
    }
    for (const k of streams()) if (k !== S.main && stopped.has(k)) S.paused.add(k); // paused when you closed it
    // (Before 12-29 the small videos were in the channel list: the panel comes out for them.)
    if (!S.sideOpen) S.sideOpen = "big" in last ? S.side.length > 0 : !!last.sideOpen;
  }

  // ===== Changing what's on screen =====================================================

  // `vol`: how loud it starts. Without it, at the master volume (setHouse), so going from one
  // stream to the next never jumps (the owner, 2026-12-29). null: as loud as the one before.
  // `still`: it's paused and stays so (it only got the spot to itself, you didn't pick it).
  const startVol = () => (S?.houseMute ? 0 : S?.house ?? 1);
  function setMain(login, vol = startVol(), still = false) {
    if (!S || login === S.main) return;
    const old = S.main;
    const i = S.side.indexOf(login);
    const wasTwo = login === S.two; // the second featured stream: the two trade places
    const swap = i >= 0 || wasTwo;
    // The stream you bring forward is the one you want to hear: it plays, and the one that moves
    // aside goes mute (the owner, 2026-12-22).
    const vOld = (old && volOf(old)) || (old && !swap ? 0 : S.master);
    if (i >= 0) old ? (S.side[i] = old) : S.side.splice(i, 1); // a side stream: the two swap places
    if (wasTwo) S.two = old;
    S.main = login;
    if (still && S.pausedAll) {
      // every stream stays paused
    } else if (swap && S.pausedAll) { // everything was paused: only this one plays again
      for (const k of streams()) if (k !== login) S.paused.add(k);
      S.pausedAll = false;
    } else if (swap && old && S.pausedMain) S.paused.add(old); // paused before, paused still
    S.pausedMain = still;
    redeemSay = ""; // what Redeems last said was about the old main stream
    redeemFind = "";
    const findBox = root?.querySelector(".tbc-dash__redeemfind");
    if (findBox) findBox.value = "";
    S.vol[login] = vol ?? vOld;
    S.mainSet = vol ?? null;
    if (vol) S.master = vol;
    const hush = vol && S.two && volOf(S.two) ? S.two : null; // two featured streams: only one has the sound
    if (hush) S.vol[hush] = 0;
    if (old) swap ? (S.vol[old] = 0) : delete S.vol[old];
    if (!isVod(login) && !info[login]) refresh(); // not a pinned channel: ask for its game and numbers now
    // One chat open and it was the main stream's: it follows. None yet: open the new one's.
    const chats = S.chatOpen.filter((c) => !isTool(c));
    // (A past broadcast goes with its channel's chat.)
    const now = chanOf(login);
    const was = chanOf(old || S.aside?.key || ""); // (the big spot was empty: the one that was pulled out of it)
    if (!now || now === was) {
      // same chat either way
    } else if (!chats.length && !old && !S.aside?.noChat) S.chatOpen = [now, ...S.chatOpen];
    else if ((chats.length === 1 && chats[0] === was) || (paired() && chats.includes(was) && !chats.includes(now))) { // (two at once: the chat under it)
      if (S.chatFlex[was]) S.chatFlex[now] = S.chatFlex[was];
      S.chatOpen = S.chatOpen.map((c) => (c === was ? now : c));
    }
    S.aside = null;
    roleLook(); // the bar's color first, before the rest is drawn
    addressFollows(); // and the address with it
    draw();
    apply();
    // Also with the side panel tucked away, where apply() leaves the main stream alone.
    if (swap) for (const k of [login, old]) if (k) tell(k, { ...level(k), go: k === login && !still });
    if (hush) tell(hush, level(hush));
  }

  // The main stream was pulled over to the side panel (the owner, 2026-12-24): it goes to the top of
  // the panel, silent like every stream that steps aside, and the big spot stays empty until
  // you click a channel on the left (or bring a small video forward). With two featured, the
  // other one has the big spot to itself.
  function stepAside(login) {
    if (!S || !login) return;
    if (login === S.main && S.two) setMain(S.two, null, pausedOf(S.two)); // the two trade places first
    if (login === S.two) return dropTwo(true);
    if (login !== S.main) return;
    S.aside = { key: login, noChat: !S.chatOpen.some((c) => !isTool(c)) }; // whose chat the next one takes over (setMain)
    S.main = null;
    S.side = [login, ...S.side].slice(0, MAX_SIDE);
    S.sideOpen = true;
    S.theaterSide = false;
    if (S.pausedMain) S.paused.add(login);
    S.pausedMain = false;
    S.vol[login] = 0;
    draw();
    apply(true);
    tell(login, level(login));
    showRow(login);
  }

  // A second featured stream, beside the main one (the owner, 2026-12-23). It starts silent: the
  // main stream keeps the sound until you switch it (hear). One that was there before goes to
  // the side panel, in the place the new one came from if it came from there.
  // Two side by side is always "Two at once", each chat under its own video (the owner, 2026-12-25).
  function setTwo(login) {
    if (S && !S.main) return setMain(login); // nothing to sit beside: it takes the empty spot
    if (!S || login === S.main || login === S.two) return;
    const i = S.side.indexOf(login);
    const old = S.two;
    if (i >= 0) old ? (S.side[i] = old) : S.side.splice(i, 1);
    else if (old) delete S.vol[old];
    if (old && volOf(old)) S.vol[S.main] = volOf(S.main) || S.master; // it had the sound: back to the main stream
    if (old && i >= 0) S.vol[old] = 0;
    S.two = login;
    S.pair = true;
    // Its chat goes under it, and the chat of the one it replaced goes.
    if (old && chanOf(old) !== chanOf(S.main)) S.chatOpen = S.chatOpen.filter((c) => c !== chanOf(old));
    pairChats();
    S.vol[login] = 0;
    if (S.pausedAll) S.paused.add(login);
    if (!isVod(login) && !info[login]) refresh();
    draw();
    apply();
    for (const k of streams()) if (!tucked(k)) tell(k, level(k));
  }
  // Back to one featured stream. `keep`: the second one moves to the top of the side panel
  // (silent, like every stream that steps aside); otherwise it closes.
  function dropTwo(keep) {
    const login = S?.two;
    if (!login) return;
    const loud = volOf(login) > 0;
    S.two = null;
    if (S.pair) { // that ends two at once: the chat that was under it closes, the main one's goes back to its column
      S.pair = false;
      if (chanOf(login) !== chanOf(S.main)) S.chatOpen = S.chatOpen.filter((c) => c !== chanOf(login));
    }
    if (keep) {
      S.side = [login, ...S.side].slice(0, MAX_SIDE);
      S.vol[login] = 0;
      S.sideOpen = true;
    } else delete S.vol[login];
    if (loud || !volOf(S.main)) S.vol[S.main] = volOf(S.main) || S.master; // the sound goes back to the main stream
    draw();
    apply(true);
    tell(S.main, level(S.main));
  }
  // Two featured streams: this one gets the sound, as loud as the other was, and the other
  // goes silent (as the old split screen's sound switch did).
  function hear(login) {
    if (!S?.two || !featured(login)) return;
    const other = login === S.main ? S.two : S.main;
    const v = volOf(login) || volOf(other) || S.volWas[login] || S.master || 0.5;
    setVol(other, 0);
    setVol(login, v);
    save();
    tiles.get(login)?.querySelector(".tbc-dash__hearbtn")?.focus(); // the bar was drawn again
  }

  // The switch between two featured streams, on the line between their videos (the old split
  // screen's, back on 2026-12-25 for the owner): only the left one, both, only the right one. It
  // comes up as the mouse gets near it (styles.css, .tbc-dash__earzone).
  const EAR_LINE = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
  const EAR_SPEAKER = `<path d="M1 6h3l4-4v12l-4-4H1z" fill="currentColor"/><path d="M10.5 5.5q2 2.5 0 5" ${EAR_LINE}/>`;
  const earRight = (x) => `<g transform="translate(${x} 0)">${EAR_SPEAKER}</g>`;
  const earLeft = `<g transform="translate(12 0) scale(-1 1)">${EAR_SPEAKER}</g>`;
  const EARS = {
    left: `<path d="M11 8H2M5.5 4.5 2 8l3.5 3.5" ${EAR_LINE}/>${earRight(15)}`,
    both: `${earLeft}<path d="M15 2v12" ${EAR_LINE}/>${earRight(18)}`,
    right: `${earLeft}<path d="M19 8h9M24.5 4.5 28 8l-3.5 3.5" ${EAR_LINE}/>`,
  };
  function earSwitch() {
    const box = make("div", "tbc-dash__ears");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "Which stream you hear");
    for (const [mode, icon] of Object.entries(EARS)) {
      const b = make("button", "tbc-dash__ear");
      b.type = "button";
      b.dataset.mode = mode;
      b.innerHTML = `<svg viewBox="0 0 30 16" aria-hidden="true">${icon}</svg>`;
      b.addEventListener("click", () => hearSide(mode));
      box.append(b);
    }
    return box;
  }
  // Each one comes back as loud as it last was; one you haven't heard yet, as loud as the other.
  function hearSide(mode) {
    if (!S?.main || !S.two) return;
    const now = volOf(S.main) || volOf(S.two) || S.master || 0.5;
    const want = [[S.main, mode !== "right"], [S.two, mode !== "left"]].map(([k, on]) => [k, on ? volOf(k) || S.volWas[k] || now : 0]);
    for (const [k, v] of want) {
      if (volOf(k)) S.volWas[k] = volOf(k);
      setVol(k, v);
    }
    save();
  }
  function drawEars() {
    const box = root?.querySelector(".tbc-dash__ears");
    if (!box || !S.main || !S.two) return;
    const a = volOf(S.main) > 0, b = volOf(S.two) > 0;
    const now = a && b ? "both" : a ? "left" : b ? "right" : "";
    const said = { left: `Only hear ${nameOf(S.main)}`, both: "Hear both streams", right: `Only hear ${nameOf(S.two)}` };
    for (const x of box.children) {
      x.classList.toggle("tbc-dash__ear--on", x.dataset.mode === now);
      x.title = said[x.dataset.mode];
      x.setAttribute("aria-label", x.title);
      x.setAttribute("aria-pressed", String(x.dataset.mode === now));
    }
  }

  // Another small video. Full: it takes the place of the one that came last.
  function addSide(login) {
    if (!S || streams().includes(login)) return;
    S.side = [...S.side.slice(0, MAX_SIDE - 1), login];
    if (!isVod(login) && !info[login]) refresh();
    draw();
    apply();
  }

  // Picked from the side panel's list, or the right part of a channel's row on the left: its
  // video comes up in the side panel, which opens for it.
  function addStream(login) {
    if (!S.main) setMain(login);
    else if (pairWait()) setTwo(login); // two at once, and the second spot is waiting
    else {
      const opened = !S.sideOpen;
      S.sideOpen = true;
      addSide(login);
      if (opened) apply(true);
      showRow(login);
    }
    lastStream(login);
  }
  // And the same button again: the small video closes.
  function dropSide(login) {
    S.side = S.side.filter((k) => k !== login && !(isVod(k) && !isLive(login) && chanOf(k) === login));
    draw();
    apply();
  }
  // Just opened, and it's offline: its last stream plays (now, or as soon as Twitch has said
  // which that is). One we haven't looked up yet waits for that (refresh).
  function lastStream(login) {
    if (info[login] && offlineToVod()) {
      draw();
      apply();
    }
  }

  // A pinned channel was clicked: their stream, or their last broadcast when they're offline.
  // Clicked before we know which it is, it waits for that (refresh): an offline channel's own
  // page plays whoever they recommend (the owner, 2026-12-24).
  let pinNext = "";
  function openPin(login) {
    pinNext = "";
    if (!looked && !sideLive(login)) pinNext = login;
    else if (!looked || isLive(login)) pick(login);
    else playLast(login);
  }

  function pick(login) {
    if (looked && !isLive(login)) return;
    if (pairWait() && login !== S.main) return setTwo(login); // two at once: it fills the waiting spot
    setMain(login);
  }

  // ===== Building it ===================================================================

  function build() {
    roundFont();
    root = make("div", "tbc-dash");
    offShown = OFF_STEP;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", "StreamSpace dashboard");
    root.addEventListener("contextmenu", openMenu);

    const bar = make("div", "tbc-dash__bar");
    // The switch: its Twitch half goes back to regular Twitch, like the button in the other corner
    // (the owner, 2026-12-23).
    const flip = make("div", "tbc-flip");
    const brand = makeSwitch("tbc-dash__brand", true);
    const from = make("button", "tbc-flip__tw");
    from.type = "button";
    from.innerHTML = ICON.twitch;
    from.title = "Switch to standard Twitch";
    from.setAttribute("aria-label", "Switch to standard Twitch");
    from.addEventListener("click", () => {
      setSwitch(brand, false);
      close();
    });
    flip.append(from, brand);
    const words = make("span", "tbc-dash__words");
    words.innerHTML = word();
    // TOM TOOLS under the name (the owner, 2026-12-22) is only there on a stream you mod: that's where
    // you have the extra abilities. Anywhere else it's the StreamSpace logo by itself. Going
    // between the two, the letters hop in one after another, or drop away, and the name gives
    // a little bounce (the owner, 2026-12-27; styles.css does it, off tbc-dash--modding).
    const tom = make("small", "tbc-dash__tomtools");
    tom.setAttribute("aria-label", "Tom Tools");
    [..."TOM TOOLS"].forEach((ch, i) => {
      const l = make("span", "", ch === " " ? "\u00a0" : ch);
      l.setAttribute("aria-hidden", "true");
      l.style.setProperty("--i", String(i));
      tom.append(l);
    });
    words.append(tom);
    brand.append(words);
    const back = make("button", "tbc-dash__back");
    back.type = "button";
    // Small, in the corner: Twitch's mark is the button, with a little arrow pointing back.
    back.innerHTML = ICON.backS + ICON.twitch;
    back.title = "Back to Twitch";
    back.setAttribute("aria-label", "Back to Twitch");
    back.addEventListener("click", close);
    // Behind the two logos in the bar's left corner: pixel art stars and a little pixel comet
    // (the owner, 2026-12-27). Only looked at, never clicked. (The space clouds that showed under
    // the mouse are gone, the same day.)
    const sky = make("span", "tbc-dash__sky");
    sky.setAttribute("aria-hidden", "true");
    sky.innerHTML = `<span class="tbc-dash__skybits">${pixelSky()}<i class="tbc-dash__skycomet"></i></span>`;
    // The stars and the comet are only a hello: six seconds after the dashboard opens they
    // fade away and are gone, and the nebula is left by itself (the owner, 2026-12-27).
    const bits = sky.querySelector(".tbc-dash__skybits");
    setTimeout(() => bits.classList.add("tbc-dash__skybits--gone"), 6000);
    setTimeout(() => bits.remove(), 7600);
    const neb = make("canvas", "tbc-dash__skyneb");
    sky.prepend(neb); // under the stars
    nebulaStart(neb);
    bar.append(sky, flip, make("div", "tbc-dash__modbar"), back);

    const body = make("div", "tbc-dash__body");
    const stage = make("div", "tbc-dash__stage");
    const none = make("div", "tbc-dash__none");
    stage.append(none);
    stage.append(make("div", "tbc-dash__drop", "Drop here to make it the main stream"), make("div", "tbc-dash__swap", "Drop here to swap places"));
    // The side panel's own bar, with the button that pops the panel in and out.
    const sidebar = make("div", "tbc-dash__sidebar");
    sidebar.append(make("span", "tbc-dash__name", "Side panel"), sidePop());
    stage.append(sidebar, make("div", "tbc-dash__dock", "Drop it in the side panel"), make("div", "tbc-dash__addlist")); // (the main stream pulled over: dragAside; who you can add: drawPicks)
    // The gaps between the streams are handles: drag the one beside the main stream for a
    // wider or narrower side panel (its streams keep their shape). Under each small video is one
    // for that video alone (tileGrip). A double-click is back to the usual size.
    const wGrip = make("div", "tbc-dash__sgrip tbc-dash__sgrip--w");
    wGrip.title = "Drag to resize the side panel. Double-click for the usual size.";
    stageGrip(wGrip, stage, (e, r) => (S.sideW = Math.min(0.6, Math.max(0.15, (r.left + stage.clientWidth - 10 - e.clientX) / stage.clientWidth))), () => (S.sideW = 0));
    stage.append(wGrip);
    // Two at once: the second spot while it waits for a stream, and the gap between the two
    // (drag it to give one of them more of the width).
    const second = make("div", "tbc-dash__second", "Click a channel on the left to watch it here, with its chat underneath.");
    second.hidden = true;
    const pGrip = make("div", "tbc-dash__sgrip tbc-dash__sgrip--pair");
    pGrip.title = "Drag to make one stream bigger and the other smaller. Double-click for the same size.";
    stageGrip(pGrip, stage, (e, r) => {
      const W = r.width - 20 - (sideOn() ? sidebar.offsetWidth + 10 : 0);
      S.pairW = Math.min(0.7, Math.max(0.3, (e.clientX - r.left - 10) / Math.max(1, W)));
      sizeTwo();
    }, () => {
      S.pairW = 0;
      sizeTwo();
    });
    stage.append(second, make("div", "tbc-dash__earzone"), pGrip, earSwitch());
    const room = new ResizeObserver(() => { // two featured streams and the side panel's videos fit themselves to the room
      sizeStage();
      sizeTwo();
    });
    room.observe(stage);
    room.observe(sidebar);
    const vodBox = make("div", "tbc-dash__vods");
    vodBox.hidden = true;

    const chatcol = make("div", "tbc-dash__chatcol");
    const grip = make("div", "tbc-dash__colgrip");
    grip.title = "Drag to make chat wider or narrower";
    colGrip(grip, chatcol, "chatW", 260, 640);
    chatcol.append(grip, make("div", "tbc-dash__panels"));
    // The modules' column, to the right of the chats: as wide as chat until you drag it.
    const modcol = make("div", "tbc-dash__modcol");
    const modGrip = make("div", "tbc-dash__colgrip");
    modGrip.title = "Drag to make the modules wider or narrower";
    colGrip(modGrip, modcol, "modW", 260, 640);
    modcol.append(modGrip, make("div", "tbc-dash__panels tbc-dash__modpanels"));

    // The rail down the far right edge. At its very bottom, the StreamSpace logo: it opens the
    // pop-out panel (panel.html) in Chrome's side panel, as the toolbar icon does (the owner,
    // 2026-12-26; it used to open the old StreamSpace panel in here).
    const rrail = make("div", "tbc-dash__rrail");
    const hubBtn = make("button", "tbc-dash__hubbtn tbc-dash__spacebtn");
    hubBtn.type = "button";
    hubBtn.innerHTML = MARK;
    hubBtn.title = "Open the StreamSpace pop-out panel";
    hubBtn.setAttribute("aria-label", hubBtn.title);
    hubBtn.addEventListener("click", () => {
      if (globalThis.tbcOpenPanel) return tbcOpenPanel(); // (hub.js; not there if its button is switched off)
      try {
        chrome.runtime.sendMessage({ type: "openHub" }, () => void chrome.runtime.lastError);
      } catch {} // the extension was reloaded under this page
    });
    // The main stream's live chat, with the other chats (drawFavs puts it there).
    const chatBtn = make("button", "tbc-dash__hubbtn tbc-dash__railchat");
    chatBtn.type = "button";
    chatBtn.innerHTML = ICON.lines;
    chatBtn.addEventListener("click", railChatToggle);
    // At the top: pull out (or tuck away) the side panel.
    const side = make("button", "tbc-dash__hubbtn tbc-dash__sidebtn");
    side.type = "button";
    side.innerHTML = ICON.sides;
    side.addEventListener("click", sideToggle);
    // And your redeems.
    const redeem = make("button", "tbc-dash__hubbtn tbc-dash__redeembtn");
    redeem.type = "button";
    redeem.innerHTML = ICON.points;
    redeem.addEventListener("click", () => {
      toolToggle(REDEEMS);
    });
    // Your emotes, and your saved texts and commands, each a module of its own (the owner, 2026-12-24).
    const emotes = make("button", "tbc-dash__hubbtn tbc-dash__emotesbtn");
    emotes.type = "button";
    emotes.innerHTML = ICON.smile;
    emotes.addEventListener("click", () => toolToggle(EMOTES));
    const textsBtn = make("button", "tbc-dash__hubbtn tbc-dash__textsbtn");
    textsBtn.type = "button";
    textsBtn.innerHTML = ICON.prompt;
    textsBtn.addEventListener("click", () => toolToggle(TEXTS));
    // Your bookmarks on the streams that are up.
    const marks = make("button", "tbc-dash__hubbtn tbc-dash__marksbtn");
    marks.type = "button";
    marks.hidden = !marksOn;
    marks.innerHTML = ICON.mark;
    marks.addEventListener("click", () => {
      toolToggle(MARKS);
    });
    // And Streamer messages: your messages with the main stream's streamer and mods.
    const msgs = make("button", "tbc-dash__hubbtn tbc-dash__msgsbtn");
    msgs.type = "button";
    msgs.innerHTML = ICON.streamer;
    msgs.addEventListener("click", () => {
      toolToggle(MSGS);
    });
    // And the mod team's room, where you're in it: a sword in a speech bubble (the owner, 2026-12-29).
    const teamBtn = make("button", "tbc-dash__hubbtn tbc-dash__teambtn");
    teamBtn.type = "button";
    teamBtn.innerHTML = ICON.team;
    teamBtn.addEventListener("click", () => toolToggle(TEAM));
    // And Secret Chat, the same box as the bottom bar's (the owner, 2026-12-26).
    const secretBtn = make("button", "tbc-dash__hubbtn tbc-dash__railsecret");
    secretBtn.type = "button";
    secretBtn.innerHTML = ICON.secret;
    secretBtn.addEventListener("click", () => {
      toolToggle(SECRET);
    });
    // The arrow at its top folds the rail away to a thin strip, and brings it back.
    const rfold = iconButton("tbc-dash__rrailfold", ICON.arrowS, "");
    rfold.addEventListener("click", () => {
      S.rrailShut = !S.rrailShut;
      draw();
    });
    // And the big ones: Messenger (your direct messages, groups and who's online),
    // Connections (your profile, your Top 8 and your people) and Mod tools.
    const msgr = make("button", "tbc-dash__hubbtn tbc-dash__msgrbtn");
    msgr.type = "button";
    msgr.innerHTML = ICON.forum;
    msgr.addEventListener("click", () => {
      toolToggle(MSGR);
    });
    const conns = make("button", "tbc-dash__hubbtn tbc-dash__connsbtn");
    conns.type = "button";
    conns.innerHTML = ICON.people;
    conns.addEventListener("click", () => {
      toolToggle(CONNS);
    });
    const modtools = make("button", "tbc-dash__hubbtn tbc-dash__toolsbtn");
    modtools.type = "button";
    modtools.innerHTML = ICON.railSword;
    modtools.addEventListener("click", () => {
      toolToggle(MODTOOLS);
    });
    // Co-stream (the owner, 2026-12-28): pick two of your connections who are streaming together.
    const coBtn = make("button", "tbc-dash__hubbtn tbc-dash__cobtn");
    coBtn.type = "button";
    coBtn.innerHTML = ICON.costream;
    coBtn.setAttribute("aria-haspopup", "dialog");
    coBtn.addEventListener("click", () => (coCard ? coShut() : coOpen()));
    const favMark = make("div", "tbc-dash__railmark tbc-dash__railmark--line tbc-dash__favmark"); // over your favorites (drawFavs puts the buttons in order)
    favMark.innerHTML = ICON.star;
    favMark.title = "Your favorite modules";
    rrail.append(rfold, side, favMark, make("div", "tbc-dash__favline"), redeem, emotes, textsBtn, marks, chatBtn, msgs, teamBtn, secretBtn, msgr, conns, modtools, coBtn, hubBtn);

    const rail = make("div", "tbc-dash__rail");
    rail.setAttribute("aria-label", "Your channels");
    const tip = make("div", "tbc-dash__tip");
    tip.hidden = true;
    // Hover a picture: its name, and what they're playing to how many. A live one also gets
    // the small video button, and every one the new tab button, as beside the names when the
    // list is opened out (the owner, 2026-12-25). The card stays a moment when the mouse leaves the
    // strip, so you can get to them.
    let tipTimer = 0;
    const tipKeep = () => clearTimeout(tipTimer);
    const tipLeave = () => {
      clearTimeout(tipTimer);
      tipTimer = setTimeout(() => (tip.hidden = true), 250);
    };
    rail.addEventListener("mouseover", (e) => {
      // (Opened out, the right part of a row is another button, over the channel's own.)
      const b = e.target.closest(".tbc-dash__pin") || e.target.closest(".tbc-dash__pinrow")?.querySelector(".tbc-dash__pin");
      if (!b && S.railOpen) tip.hidden = true;
      if (!b || root.querySelector(".tbc-dash__openmenu")) return;
      tipKeep();
      const login = b.dataset.login;
      const live = b.classList.contains("tbc-dash__pin--live");
      const r = b.getBoundingClientRect();
      const text = make("div", "tbc-dash__tiptext");
      if (S.railOpen) { // opened out, the names are already there: only a live one's streak
        if (!live) return void (tip.hidden = true);
        if (!tip.hidden && tip.dataset.login === login) return; // (its card may have another script's line on it by now)
        tip.dataset.login = login;
        tip.hidden = false;
        text.append(streakLine(login));
        tip.replaceChildren(text);
        tip.style.left = r.right + 8 + "px";
        tip.style.top = r.top + r.height / 2 + "px";
        return;
      }
      delete tip.dataset.login;
      text.append(make("b", "tbc-dash__nm", b.dataset.name), make("span", "", b.dataset.tip ?? b.dataset.sub));
      if (live) text.append(streakLine(login));
      tip.replaceChildren(text);
      const go = (icon, title, open) => {
        const t = iconButton("tbc-dash__tipbtn", icon, title);
        t.addEventListener("click", () => {
          tip.hidden = true;
          open();
        });
        tip.append(t);
      };
      if (login) for (const w of waysToOpen(login)) if (!w.done && (w.tab || w.library || isLive(login))) go(w.icon, `${w.text}: ${b.dataset.name}`, w.go);
      tip.style.left = r.right + 8 + "px";
      tip.style.top = r.top + r.height / 2 + "px";
      tip.hidden = false;
    });
    rail.addEventListener("mouseleave", tipLeave);
    tip.addEventListener("mouseenter", tipKeep);
    tip.addEventListener("mouseleave", tipLeave);
    rail.addEventListener("scroll", () => (tip.hidden = true), true); // (the list in it is what scrolls)

    // The streams, with the bar under them.
    const left = make("div", "tbc-dash__left");
    const stats = make("div", "tbc-dash__stats");
    barTips(stats);
    left.append(stage, stats, secretBox(), quickBox());
    body.append(rail, left, chatcol, modcol, rrail);
    const list = make("div", "tbc-dash__raillist");
    list.addEventListener("scroll", moreOff, { passive: true });
    rail.append(list);
    root.append(bar, body, tip, vodBox);
    document.body.append(root);
    whisperRoom = new ResizeObserver(placeWhispers);
    whisperRoom.observe(left);
  }

  function chatToggle(login) {
    const c = chanOf(login); // a past broadcast: its channel's chat
    if (!c) return;
    S.chatOpen = S.chatOpen.includes(c) ? S.chatOpen.filter((x) => x !== c) : [...S.chatOpen, c];
    draw();
  }

  // A stream's own chat button. A small video's switches the chat to that stream's, and pressed
  // again goes back to the main stream's (the owner, 2026-12-29). On a big stream, and with two at once
  // (where each has its chat under it), it shows or hides that stream's chat.
  const chatGoes = (login) => !featured(login) && !paired(); // it switches
  function chatTo(login) {
    const c = chanOf(login), main = chanOf(S.main || "");
    if (!c) return;
    if (!chatGoes(login)) return chatToggle(login);
    if (S.chatOpen.includes(c)) return main && main !== c && !S.chatOpen.includes(main) ? chatSwitch(c, main) : chatToggle(login);
    if (S.chatOpen.length) return chatSwitch(S.chatOpen.includes(main) ? main : S.chatOpen[0], c);
    S.chatOpen = [c];
    switched = c;
    draw();
  }

  // The button that pops the side panel in and out: on its own bar, and on the main stream's
  // while two are featured (with one, it's in the bottom bar: drawStats).
  function sidePop() {
    const b = iconButton("tbc-dash__sidepop", ICON.panelS, "");
    b.addEventListener("click", sideToggle);
    return b;
  }

  // One stream: its name bar and Twitch's player. Made once and never moved.
  // `lent`: its page isn't loaded from nothing, it gets one that's already open (adopt).
  function tile(login, lent = false) {
    const t = make("div", "tbc-dash__tile");
    t.dataset.login = login;
    const head = make("div", "tbc-dash__head");
    const main = iconButton("tbc-dash__mainbtn", ICON.mainS, `Make ${nameOf(login)} the main stream`);
    main.addEventListener("click", () => setMain(login));
    const chat = iconButton("tbc-dash__chatbtn", ICON.chatS, "");
    chat.addEventListener("click", () => chatTo(login));
    const x = make("button", "tbc-dash__x", "×");
    x.type = "button";
    x.title = `Close ${nameOf(login)}`;
    const close = () => {
      if (login === S.two) return dropTwo(false);
      S.side = S.side.filter((s) => s !== login);
      draw();
      apply();
    };
    x.addEventListener("click", close);
    // Beside the main stream as a second featured one, and back again; and, while two are
    // featured, which of them you hear.
    const two = iconButton("tbc-dash__twobtn", ICON.twoS, "");
    two.addEventListener("click", () => (login === S.two ? dropTwo(true) : setTwo(login)));
    const ear = iconButton("tbc-dash__hearbtn", SOUND_S.off, "");
    ear.addEventListener("click", () => hear(login));
    head.append(make("span", "tbc-dash__name tbc-dash__nm", nameOf(login)), titleLine("tbc-dash__headtitle"), make("span", "tbc-dash__sub"), editButton(login), ear, two, main, chat, sidePop(), x); // chat, then the side panel button (the owner, 2026-12-22); no bookmark (the owner, 2026-12-23): it's on the player and in the rail

    const frame = playerFrame();
    // Only the main stream starts with sound.
    if (!S.blank.has(login) && !lent) waiting.add(login); // its page starts in its turn (startPages)
    // A see-through sheet over a side stream's whole picture (a player is Twitch's own page,
    // so the mouse can't be followed over it). Click anywhere on it to pause or play that
    // stream; grab it to drag the stream. Hovering shows a big pause/play button and the
    // stream's sound button.
    const grab = make("div", "tbc-dash__grab");
    grab.title = `Click to pause or play ${nameOf(login)}. Drag it onto the main stream (or double-click it) to make it the main stream.`;
    const play = make("button", "tbc-dash__play");
    play.type = "button";
    const ctl = make("div", "tbc-dash__ctl");
    ctl.append(play, volKnob(login, grab));
    // Twitch asks before it shows some streams, with a button the mouse can't get to under
    // this sheet. This one stands in for it: your click here presses Twitch's (splitframes.js).
    const gate = make("button", "tbc-dash__gate", "Start watching");
    gate.type = "button";
    gate.hidden = true;
    gate.title = `Twitch asks before it shows ${nameOf(login)}'s stream. Click to start watching.`;
    gate.addEventListener("click", () => tell(login, { start: true }));
    grab.append(ctl, gate);
    // One click pauses or plays, two quick ones swap it with the main stream (below). The
    // single click waits a moment to see whether a second one is coming.
    let clickTimer = 0;
    grab.addEventListener("click", (e) => {
      if (e.target.closest(".tbc-dash__vknob, .tbc-dash__gate") || Date.now() - draggedAt < 300) return;
      if (clickTimer) {
        clearTimeout(clickTimer);
        clickTimer = 0;
        return;
      }
      clickTimer = setTimeout(() => {
        clickTimer = 0;
        sidePause(login);
      }, 260);
    });
    // The main stream's name and numbers, at the left of Twitch's row of buttons under its video.
    // What a side stream just earned, at the bottom left of its picture (see "What a side stream earned").
    const notes = make("div", "tbc-dash__notes");
    notes.setAttribute("aria-live", "polite");
    t.append(head, frame, grab, notes, tileGrip(login), make("div", "tbc-dash__info"));
    stillStart(t, login, frame);
    new ResizeObserver(() => {
      fitInfo(t);
      sizeTwo();
    }).observe(t);
    dragToMain(head, login);
    dragToMain(grab, login);
    dragAside(t, login);
    // A double-click on a side stream (its picture or its name bar) does the same swap.
    for (const el of [head, grab]) {
      el.addEventListener("dblclick", (e) => {
        if (e.target.closest(".tbc-dash__head button, .tbc-dash__vknob, .tbc-dash__gate") || login === S?.main) return;
        setMain(login);
      });
    }
    return t;
  }

  // A stream's frame. It can be handed on to another stream's tile (adopt), or wait out of sight
  // (the spare): whose it is, is where it is.
  function playerFrame() {
    const frame = make("iframe", "tbc-dash__player");
    frame.addEventListener("load", () => {
      const t = frame.closest(".tbc-dash__tile");
      const login = t?.dataset.login;
      if (!login) return;
      if (t.tbcTurn) t.tbcTurn.gone = true; // a whole new page: nothing of the old channel is left in it
      t.classList.remove("tbc-dash__tile--below"); // a new page starts locked to its video
      t.querySelector(".tbc-dash__gate").hidden = true; // until Twitch asks before showing it
      // Once it's loaded, tell it how it's shown (and how loud, if the sliders are up).
      if (S) tell(login, shownAs(login));
    });
    frame.allow = "autoplay; fullscreen"; // (and no allowFullscreen beside it: Chrome warned in the console for every stream that this one wins anyway)
    return frame;
  }
  // What a stream's page is told when it's new: how it's shown, and how loud if the sliders are up.
  const shownAs = (login) => ({ big: featured(login), snug: paired(), chat: chatShown(login), theater: inTheater() && login === S.main, ...(tucked(login) ? { volume: 0, paused: pausedOf(login) } : mixOn() || (login === S.main && S.mainSet !== null) ? level(login) : pausedOf(login) ? { paused: true } : {}) });

  // ----- Raids -----
  // When a streamer raids out, Twitch walks that stream's page along to the channel they raided.
  // The dashboard goes with it: that channel takes the old one's place, with its chat, at the
  // same volume (the owner, 2026-12-24: he was sent to the old channel's last recording instead).
  // The page is on Twitch like this one, so its address can be read from here.
  const ended = new Map(); // channel -> when its stream was first found offline while it was up
  const RAID_WAIT = 110 * 1000; // that long its page stays as it is, in case it's about to raid someone
  function followRaids() {
    if (!S) return;
    for (const login of streams()) {
      if (isVod(login) || S.blank.has(login)) continue;
      const t = tiles.get(login);
      if (!t) continue;
      let at = null;
      if (t.tbcOwn) at = test ? test.at() : currentChannel();
      else try {
        at = channelAt(t.querySelector(".tbc-dash__player").contentWindow.location.pathname);
      } catch {} // still loading, or not a page we may look at
      if (!at) continue;
      if (at === login) t.tbcHome = true;
      else if (t.tbcHome) return raided(login, at); // (one a second is plenty)
    }
  }
  // A stream that ends: its past broadcast took up to five minutes to come on, most of it spent
  // waiting for the next look at who's live (the owner, 2026-12-27). Twitch's own page drops its
  // clock when a stream ends, so that's looked into right away; and once the wait for a raid is
  // over, the past broadcast comes on then, not at the look after that.
  let endLooked = 0;
  function endLook() {
    const now = Date.now();
    if (!S || !looked || document.hidden || now - endLooked < 20000) return;
    const due = streams().some((k) => {
      if (isVod(k) || S.blank.has(k)) return false;
      if (ended.has(k)) return now - ended.get(k) >= RAID_WAIT && now - ended.get(k) < RAID_WAIT + 60000;
      const quiet = now - (twSays[k]?.at || 0);
      return !!info[k]?.live && quiet > 20000 && quiet < 5 * 60000;
    });
    if (!due) return;
    endLooked = now;
    refresh();
  }
  function raided(from, to) {
    ended.delete(from);
    ended.set(to, Date.now()); // not looked up yet: that isn't the same as offline
    const chat = S.chatOpen.includes(from) && !S.chatOpen.includes(to);
    if (chat) {
      S.chatOpen = S.chatOpen.map((c) => (c === from ? to : c));
      if (S.chatFlex[from]) S.chatFlex[to] = S.chatFlex[from];
      if (S.chatFold.delete(from)) S.chatFold.add(to);
    }
    if (switched === from) switched = to;
    const up = streams().includes(to); // you had that channel on screen already
    if (from === S.main) {
      const paused = S.pausedMain;
      setMain(to, S.mainSet === null ? null : volOf(from));
      S.pausedMain = paused;
      if (up) { // they traded places: the one that raided out goes
        S.side = S.side.filter((k) => k !== from);
        if (S.two === from) S.two = null;
        tell(to, level(to));
      }
    } else {
      if (!up) {
        S.vol[to] = volOf(from);
        if (S.paused.has(from)) S.paused.add(to);
      }
      if (from === S.two) S.two = up ? null : to;
      else S.side = up ? S.side.filter((k) => k !== from) : S.side.map((k) => (k === from ? to : k));
    }
    delete S.vol[from];
    draw();
    apply();
    save();
    refresh();
  }

  // ----- A picture while it loads -----
  // A live stream's page takes about five seconds to show its video, and its spot was black
  // until then. Twitch keeps a recent still of every live stream (the one on its own browse
  // pages); it sits where the video will be and fades away once the video has a picture
  // (the owner, 2026-12-23). Not for a past broadcast or a channel that's offline.
  const STILL_MAX = 15000; // gone by then whatever the page is doing
  const stillUrl = (login) => (test ? test.still?.(login) || "" : `https://static-cdn.jtvnw.net/previews-ttv/live_user_${encodeURIComponent(login)}-640x360.jpg`);
  function stillStart(t, login, frame) {
    if (isVod(login)) return;
    if (carrying(login) && !carry.el && carryStart(t, frame)) return; // the page's own video shows there meanwhile
    const img = make("img", "tbc-dash__still");
    img.alt = "";
    img.draggable = false;
    img.hidden = true;
    frame.after(img);
    const made = Date.now();
    const done = () => {
      clearInterval(clock);
      img.classList.add("tbc-dash__still--gone");
      setTimeout(() => img.remove(), 500);
    };
    img.addEventListener("load", () => (img.hidden = false));
    img.addEventListener("error", done);
    const clock = setInterval(() => {
      if (!t.isConnected || !root) return void clearInterval(clock);
      if (t.tbcPageAt ? pageUp(t) || Date.now() - t.tbcPageAt > STILL_MAX : Date.now() - made > 2 * STILL_MAX) return done();
      // (Only once it's known to be live: an offline channel has no still.)
      if (!img.getAttribute("src") && !S.blank.has(login) && (isLive(login) || sideLive(login))) {
        const src = stillUrl(login);
        src ? (img.src = src) : done();
      }
    }, 120);
  }

  // ----- Out of sight until there's something to see -----
  // With several of Twitch's pages loading at once, Chrome can draw one that has nothing to
  // show yet as a flat gray box, over whatever of ours is on top of it (seen on real Twitch
  // with three bare frames and none of the dashboard, 2026-12-23). So a stream or chat stays
  // see-through, with what's behind it showing (the still, or the card), until it has its
  // picture or its first lines, and then fades in. It loads and plays the same meanwhile.
  function showWhen(frame, ready, most) {
    const began = Date.now();
    frame.classList.add("tbc-dash--unseen");
    const clock = setInterval(() => {
      if (frame.isConnected && root && !ready() && Date.now() - began < most) return;
      clearInterval(clock);
      frame.classList.remove("tbc-dash--unseen");
    }, 100);
  }

  // ----- What loads first -----
  // Every stream and chat in here is a whole Twitch page, and they all share one thread. All at
  // once, chat came in last: 6 to 8 seconds, against 2 with this order, and the main video was
  // just as quick (measured on real Twitch, 2026-12-23). So: chat, the main video a moment
  // after it, and the side streams once chat has filled in.
  // Measured again that night: a stream's page is about 2.5 seconds of work for the one thread
  // and a chat 1 to 1.5, nearly all of it Twitch's own (ours added nothing that could be
  // measured). A side stream that started as chat filled in was loading on top of the main
  // one, which only plays at about 5 seconds. So the side streams also wait for the main
  // video, and then come one at a time, each once the one before it has its picture.
  // ----- The main stream in this page's own player (ownplayer.js) -----
  // Only a live channel in the main spot, and only while the page can get to it.
  const ownFor = (login) => !!OWN && !!S && !!login && login === S.main && !isVod(login) && !S.blank.has(login) && !tiles.get(login)?.tbcOwnNot;
  const ownUp = () => !!OWN && !!S && !!tiles.get(S.main)?.tbcOwn;
  // An empty frame in place of the one it has (a new one: loading another page in the old one
  // would be a step in the browser's Back).
  function ownFrame(t) {
    const old = t.querySelector(".tbc-dash__player");
    const frame = playerFrame();
    old.replaceWith(frame);
    return frame;
  }
  function ownTake(t, login) {
    if (!t.tbcOwn) {
      if (t.querySelector(".tbc-dash__player").getAttribute("src") && !overStart(t, login)) stillStart(t, login, ownFrame(t));
      t.querySelector(".tbc-dash__gate").hidden = true;
      t.classList.remove("tbc-dash__tile--below");
      t.tbcTurn = null;
      t.tbcOwn = true;
    }
    t.tbcHome = false; // (the page may still be on the channel before: that's not a raid)
    t.tbcPageAt = Date.now();
    t.tbcPageUp = false;
    OWN.take(t, login);
    addressFollows(true);
    // A moment later: whoever put it here may still be saying how it should be.
    setTimeout(() => S && t.tbcOwn && login === S.main && tiles.get(login) === t && tell(login, { ...shownAs(login), paused: pausedOf(login) }));
  }
  // It isn't the main stream any more, or the page couldn't get there: it needs a page of its own.
  // A small video made the main one: its own page is playing already, and this page's player
  // needs a second or two to get to it. The one that's playing keeps the spot meanwhile, laid
  // out as the main stream and silent; it was thrown away, for a black spot. Once the player has
  // the stream, that page is turned to the stream that moved aside, which used to load one from
  // nothing after all that (the owner, 2026-12-28: "load speed is paramount").
  const OVER_MAX = 8000; // however long the player takes, it has the spot by then
  let over = null; // { el, t, clock }
  function overStart(t, login) {
    if (!canMove || over || document.hidden || pausedOf(login) || !pageUp(t)) return false;
    const old = t.querySelector(".tbc-dash__player");
    const v = videoIn(t);
    if (!v || v.paused || v.readyState < 3) return false;
    const el = make("div", "tbc-dash__over");
    el.inert = true;
    old.after(el);
    tellFrame(old, { ...shownAs(login), big: true, volume: 0 });
    try {
      el.moveBefore(old, null);
    } catch {
      el.remove();
      return false;
    }
    const frame = playerFrame();
    el.before(frame);
    const o = (over = { el, t, clock: 0 });
    el.tbcPageAt = t.tbcPageAt;
    const place = () => (el.style.cssText = `left:${frame.offsetLeft}px;top:${frame.offsetTop}px;width:${frame.offsetWidth}px;height:${frame.offsetHeight}px`);
    place();
    const began = Date.now();
    o.clock = setInterval(() => {
      const here = !!root && !!S && t.isConnected && t.tbcOwn && S.main === login;
      const got = here && OWN.up() && OWN.video()?.readyState >= 3 && !OWN.video().paused;
      if (here && !got && Date.now() - began < OVER_MAX) return place();
      clearInterval(o.clock);
      over = null;
      const next = here && [...waiting].find((k) => tiles.get(k)?.tbcLeft);
      if (next && canBorrow(next) && canLend(login, el)) {
        waiting.delete(next);
        tiles.get(next).tbcLeft = false;
        adopt(tiles.get(next), next, el);
      } else el.remove();
      if (root && S) startPages();
    }, 80);
    return true;
  }
  function ownLeave(t, login) {
    t.tbcOwn = false;
    t.tbcLeft = true;
    t.classList.remove("tbc-dash__tile--own");
    t.tbcHome = false;
    t.tbcPageAt = 0;
    t.tbcPageUp = false;
    stillStart(t, login, ownFrame(t));
    waiting.add(login);
  }
  // Once a second: a channel the page doesn't get to (Twitch sends its address somewhere else)
  // plays in a frame after all.
  function ownLook() {
    const t = ownUp() && tiles.get(S.main);
    if (!t || t.tbcHome || (test ? test.at() : currentChannel()) === S.main || Date.now() - t.tbcPageAt < 15000) return;
    t.tbcOwnNot = true;
    draw();
  }

  const waiting = new Set(); // streams whose page hasn't been started yet
  const MAIN_AFTER = 600; // ms after a chat starts
  const SIDE_AFTER = 5000; // ... at most, however slow chat is
  const MAIN_UP = 7000; // how long the side streams wait for the main video, at most
  const SIDE_UP = 4000; // ... and for the side stream before them
  let pagesTimer = 0;
  // Its video has a picture to show (or its page is all there and has no video at all).
  const pageUp = (t) => {
    if (t.tbcOwn) return OWN.up();
    if (t.tbcTurn && !t.tbcTurn.gone) return false; // (still the channel it's turning away from)
    try {
      const doc = t.querySelector(".tbc-dash__player").contentDocument;
      const v = doc?.querySelector("video");
      return v ? v.readyState >= 2 : !!doc && doc.readyState === "complete" && doc.location.href !== "about:blank";
    } catch {
      return false;
    }
  };
  const chatDoc = (p) => {
    try {
      return p.querySelector("iframe").contentDocument;
    } catch {
      return null;
    }
  };
  // (Twitch's welcome line comes first, the chat from before you came just after it.)
  function chatFilled(p) {
    if (p.tbcFilled) return true;
    const doc = chatDoc(p);
    if (!doc) return false;
    // (Not what's left of the channel its page was on before: adoptChat marks that.)
    if (doc.querySelectorAll(`:is(${TBC_CHAT_LINE}):not([data-tbc-old])`).length >= 10) return (p.tbcFilled = true);
    if (doc.querySelector('[data-a-target="chat-welcome-message"]:not([data-tbc-old])')) p.tbcWelcome ||= Date.now();
    return !!p.tbcWelcome && Date.now() - p.tbcWelcome > 1500 && (p.tbcFilled = true); // nobody has said anything
  }
  // Two at once: the second one starts when the main one has its picture. Side by side they had
  // four whole pages loading at the same moment, and nothing was up for seconds (2026-12-28).
  function mainFirst(login) {
    if (login === S.main) return true;
    const t = tiles.get(S.main);
    return !waiting.has(S.main) && (!t?.tbcPageAt || !!t.tbcPageUp);
  }
  function startPages() {
    clearTimeout(pagesTimer);
    if (!root || !S) return waiting.clear();
    // How long the chats that are still loading have been at it (the newest one).
    let since = Infinity;
    for (const p of panels.values()) if (p.tbcChatAt && !chatFilled(p)) since = Math.min(since, Date.now() - p.tbcChatAt);
    // A page that was started and has no picture yet: the next side stream waits for it.
    let busy = false;
    for (const [login, t] of tiles) {
      if (!t.tbcPageAt || t.tbcPageUp) continue;
      if (pageUp(t) || Date.now() - t.tbcPageAt > (featured(login) ? MAIN_UP : SIDE_UP)) t.tbcPageUp = true;
      else busy = true;
    }
    // (The main stream first, whatever order they were added in.)
    for (const login of [...waiting].sort((a, b) => featured(b) - featured(a))) {
      const t = tiles.get(login);
      const main = featured(login);
      if (!t || S.blank.has(login)) waiting.delete(login);
      else if (t.tbcLeft && over) continue; // it gets the page that's still in the main spot (overStart)
      else if (ownFor(login)) {
        waiting.delete(login);
        ownTake(t, login);
      }
      else if (main ? since >= MAIN_AFTER && mainFirst(login) : since >= SIDE_AFTER && !busy) {
        waiting.delete(login);
        t.tbcLeft = false;
        t.tbcPageAt = Date.now();
        t.tbcPageUp = false;
        busy = true;
        const frame = t.querySelector(".tbc-dash__player");
        frame.src = playerUrl(login, login !== S.main || !volOf(login) || carrying(login), main); // (the main one too, when the strip's switch says no sound, or while the page's own video is still carrying it)
        showWhen(frame, () => pageUp(t), 8000);
      }
    }
    if (waiting.size) pagesTimer = setTimeout(startPages, 100);
  }

  // ----- A page that's already open turns to the next channel -----
  // Going from one channel to the next loaded a whole new Twitch page for the video and
  // another for chat: seconds each, every time (the owner, 2026-12-25: flipping through channels
  // took forever). A Twitch page that's already open goes to another channel without loading
  // again, the way a click on a channel does on Twitch itself: measured there, the picture of
  // the next channel was up in under a second and its chat in a quarter of one, against a
  // whole load for each. So the page of the stream that's leaving is handed to the one that
  // comes in its place, and turned (golive-page.js does the turning inside it; chattime-page.js
  // in a chat). The frame is moved whole into the new stream's tile (moveBefore, Chrome 133
  // on). If any of it can't be done, or the page doesn't follow, it loads the old way.
  // (Eight seconds: on real Twitch, signed in, a big channel's page took up to 1.8 s to let go
  // of the old stream with nothing else going on, and longer on a busy thread. Loading it
  // from nothing on top of a turn that was only slow made the wait twice as long.)
  const TURN_MAX = 8000; // not on its way to the new channel by then: load it from nothing
  const canMove = typeof Element.prototype.moveBefore === "function";
  // Ask the page in `frame` to go to `url`. True if it took the request.
  function turn(frame, url) {
    try {
      const doc = frame.contentDocument;
      const to = new URL(url, location.href);
      const html = doc.documentElement;
      if (to.origin !== doc.location.origin || html.dataset.tbcTurns !== "1") return false;
      html.dataset.tbcTurn = to.pathname + to.search;
      doc.dispatchEvent(new Event("tbc-turn"));
      const took = !("tbcTurn" in html.dataset); // (it takes the address off as it goes)
      delete html.dataset.tbcTurn;
      return took;
    } catch {
      return false;
    }
  }
  // Could this stream's page be handed on? A live channel's own page, started, and locked to
  // its video (scrolled down to the channel's page under it, it loads fresh).
  function canLend(login, t) {
    if (!canMove || isVod(login) || !t.tbcPageAt || t.classList.contains("tbc-dash__tile--below")) return false;
    try {
      return t.querySelector(".tbc-dash__player").contentDocument.documentElement.dataset.tbcTurns === "1";
    } catch {
      return false;
    }
  }
  const canBorrow = (login) => !isVod(login) && !S.blank.has(login);
  // A page that was asked to turn: until its video lets go of the old channel's stream, what
  // it shows is the channel it's leaving. `holder` (a tile, or the spare) carries the mark.
  function turning(holder, frame) {
    const mark = (holder.tbcTurn = { gone: false, at: Date.now() });
    try {
      const doc = frame.contentDocument;
      const seen = () => {
        mark.gone = true;
        for (const type of ["emptied", "loadstart"]) doc.removeEventListener(type, seen, true);
      };
      for (const type of ["emptied", "loadstart"]) doc.addEventListener(type, seen, true);
    } catch {}
    return mark;
  }
  // It never let go: its tile loads the page from nothing.
  function giveUp(t, login, mark) {
    setTimeout(() => {
      if (mark.gone || t.tbcTurn !== mark || !t.isConnected || !S) return;
      mark.gone = true;
      t.tbcPageAt = 0;
      waiting.add(login);
      startPages();
    }, Math.max(0, mark.at + TURN_MAX - Date.now()));
  }
  // `t` is the new stream's tile, already on the page; `donor` what holds the page it gets: the
  // tile of a stream that just left, or the spare. `warmed`: the page is on this channel
  // already (the spare, when it's the page of the very stream that's coming back).
  function adopt(t, login, donor, warmed = false) {
    const frame = donor.querySelector(".tbc-dash__player");
    const mine = t.querySelector(".tbc-dash__player");
    let moved = false;
    try {
      t.moveBefore(frame, mine);
      moved = true;
    } catch {}
    donor.remove();
    if (!moved) return void waiting.add(login); // (startPages loads it)
    mine.remove();
    if (warmed) {
      t.tbcPageAt = donor.tbcPageAt || Date.now();
      const mark = donor.tbcTurn;
      if (mark && !mark.gone) giveUp(t, login, (t.tbcTurn = mark));
    } else {
      let at = null;
      try {
        at = channelAt(frame.contentWindow.location.pathname);
      } catch {}
      const there = at === login; // a raid took the page there already
      if (!there && !turn(frame, playerUrl(login, login !== S.main || !volOf(login) || carrying(login), featured(login)))) return void waiting.add(login);
      t.tbcPageAt = Date.now();
      if (!there) giveUp(t, login, turning(t, frame));
    }
    t.tbcPageUp = false;
    // Out of sight until it has the new channel's picture (the still shows meanwhile).
    if (!pageUp(t)) showWhen(frame, () => pageUp(t), 8000);
    // Playing, whatever the one before was doing, unless this one is to stay paused.
    tell(login, { ...shownAs(login), ...(featured(login) && !carrying(login) ? {} : level(login)), ...(pausedOf(login) ? { paused: true } : { paused: false, go: true }) });
  }

  // ----- The page of a stream that left stays for the next one -----
  // One spare stream page is kept out of sight, paused and silent: when a stream leaves and
  // nothing comes in its place, the next stream you add gets its page, turned to it (adopt),
  // instead of loading one from nothing. Never more than one, and it goes after ten minutes.
  // (Nothing is started ahead of the click any more. Loading a channel when the mouse came to
  // rest on it was tried on 2026-12-25 (the owner: "try preloading on hover"): its video started in
  // this spare page and its chat in a resting one, 250 ms into the hover. Timed in the real
  // extension on Twitch, signed in, the next night, with the mouse resting 400 ms before each
  // click: the video played 3.2 to 4.6 s after the click and chat filled in at 3.2 to 4.9 s,
  // against 1.8 to 3.0 and 1.9 to 2.8 for a click with nothing started before it. The paused
  // spare was slower to let go of its old stream than the playing main page is, the first
  // hover loaded two whole pages from nothing, and a channel the mouse only passed over had
  // you as a viewer and in its chat for those seconds. So a click turns the main stream's own
  // page and a chat you left, and that's all.)
  const SPARE_MS = 10 * 60 * 1000;
  let kept = null; // the spare: { el, login, timer }
  const keptFrame = () => kept?.el.querySelector(".tbc-dash__player");
  function dropKept() {
    if (!kept) return;
    clearTimeout(kept.timer);
    kept.el.remove();
    kept = null;
  }
  // Paused and silent; gone after a while.
  function restKept() {
    const k = kept;
    if (!k) return;
    clearTimeout(k.timer);
    tellFrame(keptFrame(), { volume: 0, paused: true });
    k.timer = setTimeout(() => kept === k && dropKept(), SPARE_MS);
  }
  // The page of a stream that left, with nobody to take it: it's the spare now.
  function keepSpare(t, login) {
    const el = make("div", "tbc-dash__spare");
    el.inert = true;
    t.before(el);
    try {
      el.moveBefore(t.querySelector(".tbc-dash__player"), null);
    } catch {
      el.remove();
      return t.remove();
    }
    el.tbcPageAt = t.tbcPageAt;
    el.tbcTurn = t.tbcTurn;
    t.remove();
    dropKept();
    kept = { el, login, timer: 0 };
    restKept();
  }

  // ----- Chats you just left -----
  // The last few stay loaded out of sight, so going back to one is instant instead of loading
  // it from nothing again (the owner, 2026-12-23). They go after a while, or when the dashboard closes.
  const resting = new Map(); // login -> its panel, longest gone first
  const REST_MAX = 3;
  const REST_MS = 20 * 60 * 1000;
  function restChat(login, p) {
    if (isTool(login) || !p.tbcChatAt || !chatFilled(p)) return p.remove();
    p.tbcRestAt = Date.now();
    p.classList.remove("tbc-dash__panel--under", "tbc-dash__panel--under2");
    p.classList.add("tbc-dash__panel--resting");
    p.inert = true;
    resting.set(login, p);
    sweepRest();
  }
  function wakeChat(login) {
    const p = resting.get(login);
    if (!p) return null;
    resting.delete(login);
    p.classList.remove("tbc-dash__panel--resting");
    p.inert = false;
    return p;
  }
  function sweepRest() {
    for (const [login, p] of resting) {
      if (resting.size <= REST_MAX && Date.now() - p.tbcRestAt < REST_MS) continue;
      p.remove();
      resting.delete(login);
    }
  }
  // The main stream's chat, from Twitch's own page underneath. That page has the last lines a
  // second or more before the chat in here does (2.7 s against 4 to 4.7 on a refresh, signed in,
  // 2026-12-28), so a picture of them sits where the messages go until the real ones are in.
  // Only a picture: nothing in it can be clicked, and none of our scripts take it for chat.
  const CHAT_STILL_MAX = 10000;
  const UNDER_LINES = ".right-column .chat-scrollable-area__message-container";
  function chatStill(p, login) {
    if (login !== chanOf(S.main || "") || isVod(S.main) || p.querySelector(".tbc-dash__chatstill")) return;
    const list = () => document.querySelector(UNDER_LINES);
    // What's there of the channel before isn't this one's.
    if (currentChannel() !== login) for (const el of list()?.children || []) el.dataset.tbcOld = "1";
    const el = make("div", "tbc-dash__chatstill");
    el.inert = true;
    el.setAttribute("aria-hidden", "true");
    const began = Date.now();
    let was = null;
    const clock = setInterval(() => {
      const gone = !root || !S || !p.isConnected || p.classList.contains("tbc-dash__panel--resting") || login !== chanOf(S.main || "");
      // (With lines in the picture, the real chat needs some too: its welcome line alone would
      // leave an empty box for half a second.)
      const some = () => !was || chatDoc(p)?.querySelectorAll(`:is(${TBC_CHAT_LINE}):not([data-tbc-old])`).length >= 3;
      if (gone || (chatFilled(p) && some()) || Date.now() - began > CHAT_STILL_MAX) {
        clearInterval(clock);
        if (gone) return el.remove();
        el.classList.add("tbc-dash__chatstill--gone");
        return void setTimeout(() => el.remove(), 250);
      }
      if (currentChannel() !== login) return;
      const lines = [...(list()?.children || [])].filter((n) => !n.dataset.tbcOld && n.querySelector(TBC_CHAT_LINE)).slice(-30);
      if (lines.length < 3 || lines.at(-1) === was) return;
      was = lines.at(-1);
      el.replaceChildren(...lines.map((n) => {
        const c = n.cloneNode(true);
        for (const x of [c, ...c.querySelectorAll("*")]) {
          if (x.classList.contains("chat-author__display-name") || x.classList.contains("seventv-chat-user-username")) x.style.fontWeight = "700";
          x.classList.remove("chat-line__message", "seventv-message", "chat-author__display-name");
          for (const a of [...x.attributes]) if (a.name === "id" || a.name.startsWith("data-")) x.removeAttribute(a.name);
        }
        return c;
      }));
      if (!el.isConnected) p.append(el);
    }, 120);
  }
  // A chat's page, loaded from nothing. One at a time, the main stream's first: two at once
  // had neither filled in for seven seconds.
  const CHAT_TURN = 4000; // how long the next one waits for it, at most
  function chatLoad(p, frame, login) {
    const began = Date.now();
    const go = () => {
      const other = [...panels].some(([k, q]) => q !== p && k === chanOf(S?.main || "") && q.tbcChatAt && !chatFilled(q));
      if (other && login !== chanOf(S.main || "") && Date.now() - began < CHAT_TURN) return false;
      chatStart(p, frame, login);
      return true;
    };
    if (go()) return;
    const clock = setInterval(() => {
      if (!p.isConnected) return clearInterval(clock);
      if (S && root && go()) clearInterval(clock); // (closed for a moment: it goes on when it's back)
    }, 100);
  }
  function chatStart(p, frame, login) {
    chatStill(p, login);
    frame.src = chatUrl(login);
    p.tbcChatAt = Date.now();
    // (Twitch's welcome line, the first messages, or the message box: chat is drawn.)
    showWhen(frame, () => !!chatDoc(p)?.querySelector(`${TBC_CHAT_LINE}, [data-a-target="chat-welcome-message"], [data-a-target="chat-input"]`), 6000);
  }
  // A chat that's new gets the page of one you left a while ago, turned to its channel (see
  // "A page that's already open turns to the next channel"). The chat you left last always
  // stays as it is, so going straight back to it is still instant and has what was said
  // meanwhile; it's the one before that whose page is handed on. For the first change of
  // channel, when you haven't left any chat yet, one is made ready (see "A chat page ready for
  // the first change of channel").
  const NEW_LINE = `:is(${TBC_CHAT_LINE}, [data-a-target="chat-welcome-message"]):not([data-tbc-old])`;
  function spareChat() {
    if (!canMove || resting.size < 2) return null;
    const [login, p] = resting.entries().next().value; // the longest gone
    try {
      if (!p.isConnected || p.querySelector("iframe").contentDocument.documentElement.dataset.tbcTurns !== "1") return null;
    } catch {
      return null;
    }
    resting.delete(login);
    return p;
  }
  // `p` is the new chat's panel, already on the page; `donor` the panel of the chat that's given up.
  function adoptChat(p, login, donor) {
    const frame = donor.querySelector("iframe");
    const mine = p.querySelector("iframe");
    donor.tbcFindWatch?.disconnect();
    let moved = false;
    try {
      // What the old channel said is marked, so it isn't taken for the new one's first lines.
      for (const el of frame.contentDocument.querySelectorAll(`${TBC_CHAT_LINE}, [data-a-target="chat-welcome-message"]`)) el.dataset.tbcOld = "1";
      if (turn(frame, chatUrl(login))) {
        p.moveBefore(frame, mine);
        moved = true;
      }
    } catch {}
    donor.remove();
    if (!moved) return chatLoad(p, mine, login);
    mine.remove();
    p.tbcChatAt = Date.now();
    chatStill(p, login);
    const drawn = () => !!chatDoc(p)?.querySelector(NEW_LINE);
    showWhen(frame, drawn, 6000);
    setTimeout(() => {
      if (!S || !p.isConnected || p.querySelector("iframe") !== frame || p.tbcFilled || drawn()) return;
      chatLoad(p, frame, login); // it didn't follow
    }, TURN_MAX);
  }
  // ----- A chat page ready for the first change of channel -----
  // The first change of channel had no chat page to turn (above), so that chat loaded from
  // nothing, and its lines came a second or more after those of every change that followed
  // (timed in the real extension on Twitch, signed in, 2026-12-26: 3.4 s and up, against 1.9 to
  // 2.8 s turned). So once everything on screen has loaded and been quiet for a few seconds,
  // one more chat page loads out of sight and waits first in line among the chats you left;
  // the first chat that's new takes it (the owner, 2026-12-26: "speed up first flip").
  // It sits on the channel of a chat that's open in here already: you're in no chat you weren't
  // in, and the same lines being in two pages is nothing new (Twitch's own page under the
  // dashboard has them too). It costs what one chat you left costs. It's looked at every two
  // seconds, so whenever there's no page left to turn (the chats you left went after their
  // twenty minutes), there's one again.
  const SPARE_CHAT = "~spare"; // its place among the resting chats (no channel has this name)
  const SPARE_QUIET = 4000; // ms everything has been up before it loads
  let spareClock = 0;
  let quietSince = 0;
  // Everything started in here has loaded: no stream waiting its turn, every stream with its
  // picture, every chat with its lines.
  function settled() {
    if (waiting.size || carry) return false;
    for (const t of tiles.values()) if (t.tbcPageAt && !pageUp(t) && Date.now() - t.tbcPageAt < 15000) return false;
    for (const [k, p] of panels) if (!isTool(k) && p.tbcChatAt && !chatFilled(p)) return false;
    return true;
  }
  function spareChatLook() {
    if (!root || !S || !canMove || document.hidden) return void (quietSince = 0);
    const open = S.chatOpen.filter((c) => !isTool(c) && panels.has(c));
    const sp = resting.get(SPARE_CHAT);
    if (sp && open.includes(sp.tbcOn)) sp.tbcRestAt = Date.now(); // its chat is still open: it doesn't go after twenty minutes
    sweepRest();
    const box = root.querySelector(".tbc-dash__chatcol > .tbc-dash__panels");
    if (resting.size || !open.length || !box || !settled()) return void (quietSince = 0);
    quietSince ||= Date.now();
    if (Date.now() - quietSince < SPARE_QUIET) return;
    quietSince = 0;
    const p = make("div", "tbc-dash__panel tbc-dash__panel--resting");
    p.inert = true;
    const frame = make("iframe", "tbc-dash__chat");
    p.append(frame);
    box.append(p);
    frame.src = chatUrl(open[0]);
    p.tbcOn = open[0];
    p.tbcRestAt = Date.now();
    resting.set(SPARE_CHAT, p);
  }
  // A chat's frame, on screen or resting: one that's already loaded.
  const chatFrame = (login) => (panels.get(login) || resting.get(login))?.querySelector("iframe");

  // One chat: a panel with a name bar and Twitch's chat. Made once and never moved; the
  // order they're drawn in comes from S.chatOpen.
  // `lent`: a chat that gets a page that's already open instead of loading its own (adoptChat).
  function panel(login, lent = false) {
    const hub = HUBS[login]; // a page of the StreamSpace panel
    const kind = { [REDEEMS]: "redeems", [EMOTES]: "emotes", [TEXTS]: "texts" }[login];
    const own = kind ? { redeems: "Redeems", emotes: "Emotes", texts: "Text and commands" }[kind] : { [MARKS]: "Bookmarks", [SECRET]: "Secret Chat", [TEAM]: "Mod team" }[login] || ""; // drawn here, not a page in a frame
    const title = hub ? hub.title : own || `${nameOf(login)}'s chat`;
    const p = make("div", "tbc-dash__panel");
    p.dataset.login = login;
    const size = make("div", "tbc-dash__psize");
    size.title = "Drag to resize";
    panelGrip(size, p);
    const head = make("div", "tbc-dash__phead");
    head.title = isTool(login) ? "Drag to move it up or down" : "Drag to move";
    const fold = iconButton("tbc-dash__fold", ICON.foldS, `Fold or open ${title}`);
    fold.addEventListener("click", () => {
      S.chatFold.has(login) ? S.chatFold.delete(login) : S.chatFold.add(login);
      draw();
    });
    const x = make("button", "tbc-dash__x", "×");
    x.type = "button";
    x.title = `Close ${title}`;
    x.addEventListener("click", () => {
      if (isTool(login)) return toolClose(login);
      S.chatOpen = S.chatOpen.filter((c) => c !== login); // a chat's × never takes its stream away
      draw();
    });
    head.append(make("span", `tbc-dash__name${hub || own ? "" : " tbc-dash__nm"}`, hub ? hub.name : own || nameOf(login)), fold, x);
    if (!isTool(login)) {
      // A chat: the channel's picture before its name, and its live viewers after (draw).
      const pic = make("img", "tbc-dash__pinpic");
      pic.alt = "";
      pic.draggable = false;
      head.prepend(pic);
      // No fold arrow on a chat: folding it only moved it, it got nothing out of the way
      // (the owner, 2026-12-22). By the name: switch to another stream's chat.
      const pickChat = iconButton("tbc-dash__chatpick", ICON.foldS, "Switch to another stream's chat");
      pickChat.setAttribute("aria-haspopup", "menu");
      pickChat.setAttribute("aria-expanded", "false");
      pickChat.addEventListener("click", () => chatMenu(p, pickChat));
      fold.replaceWith(pickChat, whichChat(login), make("span", "tbc-dash__pspace"), make("span", "tbc-dash__pickcount"));
      if (!hub) x.before(findButton(p, login));
    }
    if (FAVABLE.includes(login)) fold.before(favStar(login, hub ? hub.name : own));
    panelMove(head, p);
    if (own) {
      p.append(size, head, kind ? redeemsBody(kind) : login === SECRET ? secretBody() : make("div", login === TEAM ? "tbc-dash__chat tbc-dash__teammod" : "tbc-dash__chat tbc-dash__marks"));
      return p;
    }
    const frame = make("iframe", "tbc-dash__chat");
    if (hub) {
      // hub.html, the page Chrome's side panel shows (hub-panel.js runs inside it). There it
      // follows the Twitch tab's address; here it's told the main stream instead. Streamer
      // messages is the same page's quick version, cut down to the group feed with the
      // message box under it (Question, Mod message, !vanish); Connections is its Messages page
      // (your profile and everything under it) and Mod tools its Mod tools page, each alone.
      frame.classList.add("tbc-dash__hub");
      frame.title = hub.name;
      frame.allow = "clipboard-write";
      frame.addEventListener("load", () => {
        hubTold.delete(frame);
        hubTell();
      });
      try {
        frame.src = test?.hub ? test.hub(hub.test) : chrome.runtime.getURL(hub.page);
      } catch {} // the extension was reloaded under this page
    } else if (!lent) chatLoad(p, frame, login);
    p.append(size, head, frame);
    if (!hub) head.after(findRow(p));
    return p;
  }

  // ===== Search a chat ================================================================
  // A magnifying glass in each chat's bar (the owner, 2026-12-24). It opens a box under the bar;
  // what you type lights up the lines with those words in them (a name, the message, an
  // emote's name), in the live chat or a past broadcast's, whichever is in front. Every line
  // stays where it is: the first version hid the rest, and the owner asked for the matches to be
  // lit instead (2026-12-25). Lines that come in while you search are lit the same way. It
  // only looks through what the chat has on screen (Twitch keeps the last 150 or so lines);
  // nothing is sent anywhere or kept. A line only gets a soft wash, it is never changed.
  const FIND_ON = "tbc-find-on";
  function findButton(p, login) {
    const b = iconButton("tbc-dash__findbtn", ICON.findF, `Search ${nameOf(login)}'s chat`);
    b.setAttribute("aria-expanded", "false");
    b.addEventListener("click", () => findOpen(p, p.querySelector(".tbc-dash__find").hidden));
    return b;
  }
  function findRow(p) {
    const row = make("div", "tbc-dash__find");
    row.hidden = true;
    const box = make("input", "tbc-dash__findbox");
    box.type = "text";
    box.placeholder = "Search this chat";
    box.setAttribute("aria-label", "Search this chat");
    box.spellcheck = false;
    box.autocomplete = "off";
    box.maxLength = 100;
    const count = make("span", "tbc-dash__findcount");
    count.setAttribute("aria-live", "polite");
    const x = make("button", "tbc-dash__x", "×");
    x.type = "button";
    x.title = "Close the search";
    x.setAttribute("aria-label", x.title);
    x.addEventListener("click", () => findOpen(p, false));
    for (const type of ["keydown", "keyup", "keypress"]) box.addEventListener(type, (e) => e.stopPropagation()); // Twitch's own keyboard shortcuts mustn't fire while typing
    box.addEventListener("keydown", (e) => e.key === "Escape" && findOpen(p, false));
    box.addEventListener("input", () => findRun(p));
    row.append(box, count, x);
    return row;
  }
  function findOpen(p, on) {
    const row = p.querySelector(".tbc-dash__find");
    const box = row.querySelector("input");
    row.hidden = !on;
    p.classList.toggle("tbc-dash__panel--find", on);
    const b = p.querySelector(".tbc-dash__findbtn");
    b.classList.toggle("tbc-dash__ibtn--on", on);
    b.setAttribute("aria-expanded", String(on));
    clearInterval(p.tbcFindTick);
    if (on) {
      // (A chat that loads again, or a past broadcast's chat drawn afresh, gets sorted too.)
      p.tbcFindTick = setInterval(() => (p.isConnected ? findRun(p) : clearInterval(p.tbcFindTick)), 1000);
      box.focus();
      box.select();
    } else box.value = "";
    findRun(p);
  }
  // The lines to look through: the past broadcast's chat when that's in front, else the live one's.
  function findLines(p) {
    const log = p.querySelector(".tbc-dash__replaylog");
    if (log) return { holder: log, lines: [...log.querySelectorAll(".tbc-dash__replayline")] };
    const doc = chatDoc(p);
    // Twitch's list holds notices (subs, raids) as well as messages; each child is one line.
    const list = doc?.querySelector(".chat-scrollable-area__message-container");
    if (list) return { holder: list, lines: [...list.children] };
    const holder = doc?.querySelector(TBC_CHAT_LINE)?.parentElement; // (7TV's chat, or the test page's)
    return { holder: holder || null, lines: holder ? [...doc.querySelectorAll(TBC_CHAT_LINE)] : [] };
  }
  function findRun(p) {
    const row = p.querySelector(".tbc-dash__find");
    const q = row.hidden ? "" : row.querySelector("input").value.trim().toLowerCase();
    const words = q.split(/\s+/).filter(Boolean);
    const { holder, lines } = findLines(p);
    // In the chat's own page the rule that lights a line has to be put there.
    const doc = holder?.ownerDocument;
    if (doc && doc !== document && !doc.getElementById("tbc-find-style")) {
      const st = doc.createElement("style");
      st.id = "tbc-find-style";
      st.textContent = `.${FIND_ON} { background: rgba(125, 176, 239, 0.24) !important; border-radius: 4px; }`;
      (doc.head || doc.documentElement).append(st);
    }
    let n = 0;
    for (const l of lines) {
      const on = !!words.length && words.every((w) => `${l.textContent} ${[...l.querySelectorAll("img[alt]")].map((i) => i.alt).join(" ")}`.toLowerCase().includes(w));
      if (on) n++;
      if (l.classList.contains(FIND_ON) !== on) l.classList.toggle(FIND_ON, on);
    }
    row.querySelector(".tbc-dash__findcount").textContent = !words.length ? "" : n ? `${n} found` : "None found";
    // Lines coming in: sort them as they land, not a second later.
    if (p.tbcFindSees !== holder) {
      p.tbcFindWatch?.disconnect();
      p.tbcFindSees = holder;
      p.tbcFindWatch = null;
    }
    if (holder && words.length && !p.tbcFindWatch) {
      p.tbcFindWatch = new MutationObserver(() => findRun(p));
      p.tbcFindWatch.observe(holder, { childList: true, subtree: !holder.matches(".chat-scrollable-area__message-container, .tbc-dash__replaylog") });
    } else if (!words.length && p.tbcFindWatch) {
      p.tbcFindWatch.disconnect();
      p.tbcFindWatch = null;
    }
  }

  // ===== A past broadcast's own chat ===================================================

  // The past broadcast of this channel that's on screen (the main one first), if there is one.
  const vodOf = (channel) => streams().find((k) => isVod(k) && chanOf(k) === channel) || "";
  const replays = new Map(); // past broadcast -> { t, lines, seen, from, to, hold, drawn, notes, start }

  // The buttons in a chat's bar (the owner, 2026-12-27: the planet became these two).
  // A live stream: Streamer messages (the group feed, everybody's, with your message box under
  // it; only where that streamer is one you can message), Secret Chat (every Secret Chat line
  // here, with its box), or the chat itself. A past broadcast: its own chat or the live chat,
  // and, only where that streamer is one you can message (the owner, 2026-12-27), what was said to
  // the streamer in it and its Secret Chat. All of it still shows in the chat too.
  // And, live or not, the mod team's room (the sword; the owner, 2026-12-28): the streamer,
  // their mods and the VIPs they let in. It's only there for people in it, and never in the chat.
  const WHICH = [["replay", ICON.replayF], ["said", ICON.streamerF], ["team", ICON.teamF], ["secret", ICON.secretF], ["live", ICON.onairF]];
  const whichSet = (kind) => ({ replay: S.replay, said: S.said, team: S.teamView, secret: S.secretView })[kind];
  const viewKey = (login) => vodOf(login) || login; // a past broadcast's choice is its own, a live channel's is the channel's
  // A streamer you can message: yourself, one you're connected with, one you mod for.
  const canTalk = (login) => !!secretMe.me && (login === secretMe.me || secretMe.mutual.includes(login) || modded.some((m) => m.login === login));
  function whichChat(login) {
    const box = make("span", "tbc-dash__which");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "Which chat");
    for (const [kind, icon] of WHICH) {
      const b = iconButton("", icon, "");
      b.dataset.kind = kind;
      b.addEventListener("click", () => {
        const key = viewKey(login);
        for (const set of [S.replay, S.said, S.teamView, S.secretView]) set.delete(key);
        if (kind !== "live") whichSet(kind).add(key);
        draw();
      });
      box.append(b);
    }
    return box;
  }
  // Something is about to happen in the live chat (a reward opens, an emote goes in its box):
  // bring it back to the front.
  function liveChat(channel) {
    const key = viewKey(channel);
    if ([S.replay, S.said, S.teamView, S.secretView].filter((set) => set.delete(key)).length) draw();
  }
  // Every chat's buttons again: who you are, or who you're connected with, just came in.
  function drawWhichAll() {
    for (const [login, p] of panels) if (!isTool(login) && p.querySelector(".tbc-dash__which")) drawWhich(p, login);
  }

  // Put the right one in front. The live chat stays loaded underneath, so switching back is instant.
  function drawWhich(p, login) {
    const vod = vodOf(login);
    const key = vod || login;
    // (A live chat under its own stream has no bar: those two stay as they were.)
    const bare = !vod && under(login);
    // (One left open last time stays open until StreamSpace has said who your people are.)
    const talk = canTalk(login) || (!!vod && !peopleKnown && (S.said.has(key) || S.secretView.has(key)));
    const has = { replay: !!vod, said: !bare && talk, team: !bare && inTeam(login), secret: vod ? talk : !bare && !!secretMe.me, live: true };
    let kind = S.said.has(key) ? "said" : S.teamView.has(key) ? "team" : S.secretView.has(key) ? "secret" : S.replay.has(key) ? "replay" : "live";
    if (!has[kind]) kind = vod ? "replay" : "live";
    const on = kind !== "live";
    const box = p.querySelector(".tbc-dash__which");
    box.hidden = !vod && !has.said && !has.team && !has.secret;
    const name = nameOf(login);
    const titles = {
      replay: "Chat from this past broadcast",
      said: vod ? "What was said to the streamer through StreamSpace in this broadcast" : `Streamer messages: everything said to ${name}, and your message box`,
      team: login === secretMe.me ? "Mod team: you, your mods and the VIPs you let in" : `Mod team: ${name}, their mods and the VIPs they let in`,
      secret: vod ? "Secret Chat in this broadcast" : `Secret Chat in ${name}'s chat: every line, and the box to post one`,
      live: vod ? "Live chat, right now" : "Chat",
    };
    // The live chat's button: far left on a live stream, last on a past broadcast (the owner, 2026-12-27).
    const liveB = box.querySelector('[data-kind="live"]');
    if (vod ? box.lastElementChild !== liveB : box.firstElementChild !== liveB) vod ? box.append(liveB) : box.prepend(liveB);
    for (const b of box.children) {
      const lit = b.dataset.kind === kind;
      b.hidden = !has[b.dataset.kind];
      b.title = titles[b.dataset.kind];
      b.setAttribute("aria-label", b.title);
      b.classList.toggle("tbc-dash__ibtn--on", lit);
      b.setAttribute("aria-pressed", String(lit));
    }
    const frame = p.querySelector("iframe");
    frame.classList.toggle("tbc-dash__chat--under", on);
    frame.inert = on;
    let view = p.querySelector(".tbc-dash__replay");
    if (view && (!on || view.dataset.vod !== key || view.dataset.kind !== kind)) {
      view.remove();
      view = null;
    }
    if (!on || view) return;
    view = make("div", "tbc-dash__replay");
    view.dataset.vod = key;
    view.dataset.kind = kind;
    if (!vod && kind === "said") {
      // The Streamer messages module's own page, told this chat's channel (hubTell).
      const page = make("iframe", "tbc-dash__hub tbc-dash__feedframe");
      page.title = `Streamer messages: ${name}`;
      page.allow = "clipboard-write";
      page.dataset.channel = login;
      page.addEventListener("load", () => {
        hubTold.delete(page);
        hubTell();
      });
      view.append(page);
      p.append(view);
      try {
        page.src = test?.hub ? test.hub(HUBS[MSGS].test) : chrome.runtime.getURL(HUBS[MSGS].page);
      } catch {} // the extension was reloaded under this page
      return;
    }
    const log = make("div", "tbc-dash__replaylog");
    log.tabIndex = 0;
    log.setAttribute("aria-label", titles[kind]);
    if (kind === "team") {
      view.append(log, make("div", "tbc-dash__vodnote"), teamForm(login));
      p.append(view);
      secretConnect();
      return teamDraw(login);
    }
    if (!vod) {
      const form = secretForm(make("form", "tbc-dash__viewform"), () => document.activeElement?.blur(), login);
      view.append(log, make("div", "tbc-dash__vodnote"), form);
      p.append(view);
      secretConnect();
      drawSecret();
      return liveDraw(login);
    }
    if (kind !== "replay") {
      view.append(log, make("div", "tbc-dash__vodnote"));
      p.append(view);
      if (!replays.has(vod)) replays.set(vod, {}); // it doesn't wait for the video
      return replayTick(vod);
    }
    const down = make("button", "tbc-dash__replaydown", "Back to where the video is");
    down.type = "button";
    down.hidden = true;
    down.addEventListener("click", () => (log.scrollTop = log.scrollHeight));
    log.addEventListener("scroll", () => (down.hidden = atEnd(log)));
    view.append(log, make("div", "tbc-dash__vodnote"), down);
    p.append(view);
    const r = replays.get(vod);
    if (r) r.drawn = null;
    replayTick(vod);
  }

  // ----- A live chat's Secret Chat, as a list -----
  // Every Secret Chat line in this channel's chat from the last 12 hours (as far back as the
  // chat itself asks), oldest first. The relay hands over only the
  // ones you're allowed to see. New ones come in as they're posted; nothing is kept here.
  const LIVE_BACK_MS = 12 * 60 * 60 * 1000;
  const lives = new Map(); // channel -> { from, notes, v, tries, asking }
  function liveAsk(channel) {
    let l = lives.get(channel);
    if (!l) lives.set(channel, (l = { from: Date.now() - LIVE_BACK_MS, tries: 0, v: 0 }));
    if (l.notes || l.asking || !secretPort || !secretMe.me) return l;
    l.asking = true;
    secretPort.postMessage({ t: "notes", channel, from: l.from, to: Date.now() });
    l.tries++;
    setTimeout(() => { // no answer (the line was down): ask again
      l.asking = false;
      if (!l.notes && lives.get(channel) === l) liveDraw(channel);
    }, Math.min(8000, 1000 * 2 ** l.tries));
    return l;
  }
  function liveGot(m) {
    const l = lives.get(m.channel);
    if (m.log || !Array.isArray(m.list) || !l || m.from !== l.from) return;
    l.notes = m.list.filter((n) => n?.id && typeof n.from === "string" && n.secret);
    l.v++;
    liveDraw(m.channel);
  }
  function liveIn(n) {
    const l = n?.id && n.secret && typeof n.from === "string" ? lives.get(n.channel) : null;
    if (!l?.notes) return;
    l.notes = [...l.notes.filter((x) => x.id !== n.id), n];
    l.v++;
    liveDraw(n.channel);
  }
  function liveOut(id) {
    for (const [channel, l] of lives) {
      if (!l.notes?.some((x) => x.id === id)) continue;
      l.notes = l.notes.filter((x) => x.id !== id);
      l.v++;
      liveDraw(channel);
    }
  }
  // The relay's line to here came back up: some may have been missed, so ask afresh.
  function livesAgain() {
    for (const channel of [...lives.keys()]) {
      lives.delete(channel);
      liveDraw(channel);
    }
  }
  function liveDraw(channel) {
    const view = root?.querySelector(`.tbc-dash__replay[data-vod="${channel}"][data-kind="secret"]`);
    if (!view) return;
    const l = liveAsk(channel);
    const note = view.querySelector(".tbc-dash__vodnote");
    const say = (text) => {
      note.hidden = !text;
      if (note.textContent !== text) note.textContent = text;
    };
    if (!l.notes) {
      return say(!window.tbcNoteBubble ? "Chat notes are switched off in StreamSpace's settings."
        : peopleKnown && !secretMe.me ? "Sign in to StreamSpace to see Secret Chat."
        : "Getting Secret Chat…");
    }
    if (view.tbcSaid === l.v) return;
    view.tbcSaid = l.v;
    const log = view.querySelector(".tbc-dash__replaylog");
    const stay = log.children.length && !atEnd(log) ? log.scrollTop : null; // you've scrolled up to read
    const list = [...l.notes].sort((a, b) => a.at - b.at);
    log.replaceChildren(...list.map((n) => {
      const row = make("div", "tbc-dash__replayline tbc-dash__replaynote"); // (the bubble has its time on it)
      const box = make("div", "tbc-cnotes");
      try {
        box.append(window.tbcNoteBubble(n));
      } catch {} // the extension was reloaded under this page
      row.append(box);
      return row;
    }));
    log.scrollTop = stay ?? log.scrollHeight;
    say(list.length ? "" : "No Secret Chat here in the last 12 hours.");
  }

  // ----- The mod team's room -----
  // One room per streamer (the owner, 2026-12-28): them, their mods and the VIPs they let in, from
  // their own StreamSpace. The relay decides who's in it, every time, and keeps it a week; here
  // it's only held while its chat is up. It's quiet: nothing about it shows outside this list,
  // least of all to the streamer, who gets no sound and nothing on screen.
  const TEAM_MAX = 500; // the relay's longest line in a room
  const teams = new Map(); // channel -> { list, vips, v, tries, asking, words, wait, late, note, bad }
  const teamOf = (channel) => teams.get(channel) || teams.set(channel, { v: 0, tries: 0, words: "", note: "" }).get(channel);
  const inTeam = (login) => !!secretMe.me && secretMe.features.includes("team") && (login === secretMe.me || (secretMe.teamOf || []).includes(login));
  const teamViews = (channel) => [...(root?.querySelectorAll('.tbc-dash__replay[data-kind="team"]') || [])].filter((v) => (isVod(v.dataset.vod) ? chanOf(v.dataset.vod) : v.dataset.vod) === channel);
  function teamAsk(channel) {
    const t = teamOf(channel);
    if (t.fresh || t.asking || !secretPort || !inTeam(channel)) return t;
    t.asking = true;
    t.tries++;
    secretPort.postMessage({ t: "teamGet", channel });
    setTimeout(() => { // no answer (the line was down): ask again
      t.asking = false;
      if (!t.fresh && teams.get(channel) === t) teamDraw(channel);
    }, Math.min(8000, 1000 * 2 ** t.tries));
    return t;
  }
  function teamGot(m) {
    const t = teams.get(m.channel);
    if (!t || !Array.isArray(m.list) || m.out) return;
    t.list = m.list.filter((x) => x?.id && typeof x.from === "string");
    t.vips = new Set((m.who || []).filter((w) => w.vip).map((w) => w.login));
    t.fresh = true;
    t.tries = 0;
    t.v++;
    teamDraw(m.channel);
  }
  function teamIn(m) {
    const t = teams.get(m.channel), x = m.m;
    if (!t || !x?.id || typeof x.from !== "string") return;
    const was = t.wait || t.late;
    if (was && x.from === secretMe.me && x.text === was.body) {
      clearTimeout(was.timer);
      if (was === t.late && t.words === was.body) teamWords(m.channel, "");
      t.wait = t.late = null;
      t.note = "";
    }
    if (t.list) t.list = [...t.list.filter((o) => o.id !== x.id), x];
    t.v++;
    teamDraw(m.channel);
  }
  // The relay's line came back up: some may have been missed. What's here stays up meanwhile.
  function teamsAgain() {
    for (const [channel, t] of teams) {
      t.fresh = t.asking = false;
      teamDraw(channel);
    }
  }
  // You're out of one (not a mod or a let-in VIP any more), or signed out: what was said goes too.
  function teamsCheck() {
    if (!peopleKnown) return;
    for (const channel of [...teams.keys()]) if (!inTeam(channel)) teams.delete(channel);
      else teamDraw(channel);
  }
  function teamWords(channel, v) {
    teamOf(channel).words = v;
    for (const view of teamViews(channel)) {
      const box = view.querySelector("textarea");
      if (box.value !== v) box.value = v;
    }
  }
  function teamBack(channel, why) {
    const t = teams.get(channel);
    if (!t?.wait) return;
    clearTimeout(t.wait.timer);
    t.late = t.wait; // it can still go a little later
    t.wait = null;
    if (!t.words) teamWords(channel, t.late.body);
    t.note = why;
    teamDraw(channel);
  }
  function teamSend(channel) {
    const t = teamOf(channel);
    const body = t.words.replace(/\s+/g, " ").trim().slice(0, TEAM_MAX);
    if (!body || t.wait) return;
    if (!secretPort) secretConnect();
    t.note = "";
    if (!secretPort) t.note = "Refresh Twitch and try again.";
    else {
      t.late = null;
      secretPort.postMessage({ t: "teamSay", channel, text: body });
      teamWords(channel, "");
      t.wait = { body, timer: setTimeout(() => teamBack(channel, "It didn't go: StreamSpace isn't connected right now. Your words are back in the box."), SECRET_ECHO_MS) };
    }
    teamDraw(channel);
  }
  function teamForm(channel) {
    const form = make("form", "tbc-dash__viewform");
    form.setAttribute("aria-label", "Mod team");
    const row = make("div", "tbc-dash__secretrow");
    const text = make("textarea", "tbc-dash__secrettext");
    text.rows = 2;
    text.maxLength = TEAM_MAX;
    text.placeholder = "Message the mod team";
    text.setAttribute("aria-label", "Mod team message");
    text.value = teamOf(channel).words;
    text.addEventListener("input", () => teamWords(channel, text.value));
    const go = make("button", "tbc-dash__secretgo", "Send");
    go.type = "submit";
    row.append(text, go);
    row.addEventListener("mousedown", (e) => {
      if (e.target !== row) return;
      e.preventDefault();
      text.focus();
    });
    const note = make("p", "tbc-dash__secretnote tbc-dash__secretnote--bad");
    note.setAttribute("role", "status");
    const name = nameOf(channel);
    form.append(make("p", "", channel === secretMe.me ? "You, your mods and the VIPs you let in." : `${name}, their mods and the VIPs ${name} lets in.`), row, note);
    for (const type of ["keydown", "keyup", "keypress"]) form.addEventListener(type, (e) => { // typing here isn't for Twitch's keyboard shortcuts
      e.stopPropagation();
      if (type !== "keydown" || e.isComposing) return;
      if (e.key === "Escape") text.blur();
      else if (e.key === "Enter" && !e.shiftKey && e.target === text) {
        e.preventDefault();
        teamSend(channel);
      }
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      teamSend(channel);
      text.focus();
    });
    return form;
  }
  // The module: the main stream's room, in the column right of chat. It's the same list and box
  // as in a chat's bar, and what you type is in both.
  const teamHere = () => !!S?.main && inTeam(chanOf(S.main));
  function teamModule() {
    const body = panels.get(TEAM)?.querySelector(".tbc-dash__teammod");
    if (!body) return;
    const c = chanOf(S.main || ""), on = teamHere();
    if (on ? body.dataset.channel === c : body.dataset.channel === "") {
      if (!on) body.textContent = teamNone();
      return;
    }
    body.dataset.channel = on ? c : "";
    if (!on) {
      secretConnect();
      return void (body.textContent = teamNone());
    }
    const view = make("div", "tbc-dash__replay");
    view.dataset.vod = c;
    view.dataset.kind = "team";
    const log = make("div", "tbc-dash__replaylog");
    log.tabIndex = 0;
    log.setAttribute("aria-label", "Mod team");
    view.append(log, make("div", "tbc-dash__vodnote"), teamForm(c));
    body.replaceChildren(view);
    secretConnect();
    teamDraw(c);
  }
  // Who you are, or whose team you're on, just came in: its button comes or goes.
  function teamRail() {
    const b = root.querySelector(".tbc-dash__teambtn");
    if (b.hidden !== !teamHere()) return draw();
    teamModule();
  }
  const teamNone = () => (!S.main ? "Click a channel on the left to use this." : !peopleKnown ? "" : !secretMe.me ? "Sign in to StreamSpace to see the mod team." : `You're not on ${nameOf(chanOf(S.main))}'s mod team.`);
  function teamDraw(channel) {
    const views = teamViews(channel);
    if (!views.length) return;
    const t = teamAsk(channel);
    for (const view of views) {
      view.querySelector(".tbc-dash__secretnote").textContent = t.note;
      const note = view.querySelector(".tbc-dash__vodnote");
      const say = !window.tbcNoteBubble ? "Chat notes are switched off in StreamSpace's settings." : !t.list ? "Getting what's been said…" : t.list.length ? "" : "Nothing here yet.";
      note.hidden = !say;
      if (note.textContent !== say) note.textContent = say;
      if (!t.list || !window.tbcNoteBubble || view.tbcSaid === t.v) continue;
      view.tbcSaid = t.v;
      const log = view.querySelector(".tbc-dash__replaylog");
      const stay = log.children.length && !atEnd(log) ? log.scrollTop : null; // you've scrolled up to read
      log.replaceChildren(...t.list.map((x) => {
        const row = make("div", "tbc-dash__replayline tbc-dash__replaynote");
        const box = make("div", "tbc-cnotes");
        try {
          const b = window.tbcNoteBubble({ id: x.id, channel, from: x.from, body: x.text, at: x.at, ...(t.vips?.has(x.from) ? { vip: true } : {}) });
          b.querySelector(".tbc-note__x")?.remove(); // (that one takes back a chat note, which this isn't)
          box.append(b);
        } catch {} // the extension was reloaded under this page
        row.append(box);
        return row;
      }));
      log.scrollTop = stay ?? log.scrollHeight;
    }
  }
  const atEnd = (log) => log.scrollHeight - log.scrollTop - log.clientHeight < 40;

  // Its lines come from Twitch's own replay chat, on the broadcast's page that's already here
  // for its video (the chat is there, only out of sight: splitframes.js). Nothing is asked of
  // Twitch besides that page. It holds the last few dozen lines; they're kept here as they go
  // by. The streamer and their editors get another page (the replay editor), read here too.
  const OLD_LINE = ".vod-message";
  const EDITOR_LINE = '[class*="chatColumn--"] ol > li';
  const lineOf = new WeakMap(); // Twitch's line -> { was, line }
  const hexOf = (rgb) => {
    const n = (rgb || "").match(/\d+/g);
    return n?.length >= 3 ? "#" + n.slice(0, 3).map((x) => Number(x).toString(16).padStart(2, "0")).join("") : "";
  };
  function readLine(el) {
    const had = lineOf.get(el);
    const was = el.textContent;
    if (had?.was === was) return had.line;
    const old = el.matches(OLD_LINE);
    const time = el.querySelector(old ? ".vod-message__header" : '[class*="time--"]')?.textContent.match(/(?:(\d+):)?(\d+):(\d\d)/);
    const name = el.querySelector(old ? '[data-a-target="chat-message-username"]' : '[class*="name--"]');
    if (!time || !name) return null;
    const after = el.querySelector(':scope > [class*="separator--"]');
    const parts = old ? [...el.querySelectorAll(".video-chat__message")] : after ? [...el.childNodes].slice([...el.childNodes].indexOf(after) + 1) : [];
    const fragments = [];
    const text = (t) => {
      if (!fragments.length) t = t.replace(/^\s*:?\s*/, ""); // the ": " after the name
      if (t) fragments.push({ text: t });
    };
    const walk = (node) => {
      if (node.nodeType === 3) return text(node.textContent);
      if (node.tagName !== "IMG") return node.childNodes.forEach(walk);
      const id = (node.getAttribute("src") || "").match(/^https:\/\/static-cdn\.jtvnw\.net\/emoticons\/v2\/([\w-]+)\//)?.[1];
      if (id) fragments.push({ text: node.alt, emote: { emoteID: id } });
      else text(node.alt || "");
    };
    parts.forEach(walk);
    const shown = name.textContent.trim();
    const line = {
      contentOffsetSeconds: (+time[1] || 0) * 3600 + +time[2] * 60 + +time[3],
      commenter: { login: (name.dataset.aUser || shown).toLowerCase(), displayName: shown },
      message: {
        userColor: hexOf(name.style.color),
        badges: [...el.querySelectorAll("img.chat-badge")].map((b) => ({ src: twitchPic(b.src), title: b.alt })).filter((b) => b.src),
        fragments,
      },
    };
    lineOf.set(el, { was, line });
    return line;
  }
  function readLines(vod) {
    if (test?.replay) return test.replay(vod.slice(4), replays.get(vod).t);
    let doc = null;
    try {
      doc = tiles.get(vod)?.querySelector(".tbc-dash__player")?.contentDocument;
    } catch {} // not Twitch's own page
    return doc ? [...doc.querySelectorAll(`${OLD_LINE}, ${EDITOR_LINE}`)].map(readLine).filter(Boolean) : [];
  }
  // Every stretch of chat seen in a broadcast is remembered while the dashboard is open, never
  // saved (the owner, 2026-12-27: giant gaps, chat already seen was gone after a jump). Twitch gives
  // about 15 lines from before where the video lands and never more (measured 2026-12-27, both
  // of its pages): a jump back empties its list and starts it over; a jump ahead keeps it if it
  // lands within the next 60 comments or so, else swaps it within two seconds. Its list never has a
  // hole in it, so it goes in with the stretch it shares a line with, or is a new stretch.
  // Back in one that's been seen, its chat is there at once, all of it.
  const seenChat = new Map(); // past broadcast -> its stretches, each { keys, lines (in order) }
  const STRETCH_MAX = 3000; // lines in one stretch
  function linesIn(stretches, got) {
    const count = new Map();
    const mine = got.map((l) => {
      const k = `${l.contentOffsetSeconds}|${l.commenter?.login}|${saidText(l)}`;
      const n = (count.get(k) || 0) + 1; // the same words twice in one second
      count.set(k, n);
      return [`${k}|${n}`, l];
    });
    const same = stretches.filter((s) => mine.some(([k]) => s.keys.has(k)));
    let s = same.shift();
    let moved = !s; // lines came in anywhere but at the end
    if (!s) stretches.push((s = { keys: new Set(), lines: [] }));
    const put = (k, l) => {
      if (s.keys.has(k)) return;
      s.keys.add(k);
      l = { ...l, key: k };
      if (l.contentOffsetSeconds < (s.lines.at(-1)?.contentOffsetSeconds ?? 0)) moved = true;
      s.lines.push(l);
    };
    for (const other of same) {
      for (const l of other.lines) put(l.key, l);
      stretches.splice(stretches.indexOf(other), 1);
      moved = true;
    }
    const had = s.lines.length;
    for (const [k, l] of mine) put(k, l);
    if (moved) s.lines.sort((a, b) => a.contentOffsetSeconds - b.contentOffsetSeconds);
    if (s.lines.length > STRETCH_MAX) {
      for (const l of s.lines.splice(0, s.lines.length - STRETCH_MAX)) s.keys.delete(l.key);
      moved = true;
    }
    return { s, moved: moved && (same.length > 0 || s.lines.length !== had) };
  }
  function replayRead(vod, r) {
    const now = Date.now();
    if (!seenChat.has(vod)) {
      seenChat.set(vod, []);
      if (seenChat.size > 6) seenChat.delete([...seenChat.keys()].find((k) => k !== vod && !replays.has(k)));
    }
    const stretches = seenChat.get(vod);
    const covers = (s) => s?.lines.length && s.lines[0].contentOffsetSeconds <= r.t && r.t <= s.lines.at(-1).contentOffsetSeconds;
    if (r.at == null || r.t < r.at - 1 || r.t > r.at + 15) {
      r.began = now;
      r.hold = r.at != null && r.t > r.at ? now : 0;
    }
    r.at = r.t;
    const got = readLines(vod);
    const had = got.length ? linesIn(stretches, got) : null;
    const was = r.seen;
    const known = stretches.find(covers);
    // Twitch's own, unless that's still the old place's and this place has been seen.
    r.seen = had && (covers(had.s) || !known) ? had.s : known || (was && was.lines[0].contentOffsetSeconds <= r.t ? was : null);
    if (r.seen !== was) {
      r.drawn = null;
      r.soft = false;
      if (r.hold && was) r.hold = 0; // swapped
    } else if (had?.moved && had.s === r.seen) {
      r.drawn = null;
      r.soft = true;
    }
    r.lines = r.seen?.lines || [];
    const newest = r.lines.at(-1)?.contentOffsetSeconds ?? 0;
    // Jumped ahead, and Twitch may still swap its list: StreamSpace's lines from the time jumped
    // over wait until that's clear, or they'd stack up with the chat between them missing.
    if (r.hold && (newest >= r.t || now - r.hold >= (newest > r.t - 120 ? 2500 : 8000))) r.hold = 0;
    // Twitch gives 13 or more from before (when there are any): well under that, long after the
    // jump and in the first ten minutes, is the start of the broadcast.
    const first = r.lines[0]?.contentOffsetSeconds;
    const start = first < 30 || (first < 600 && now - r.began > 8000 && !(r.lines[9]?.contentOffsetSeconds <= r.t));
    r.from = !r.seen ? Math.max(0, r.t - 30) : start ? 0 : first;
    r.to = r.hold ? Math.min(r.t, newest) : r.t;
  }

  // The video is at r.t: have the lines around it, and show the ones said by now.
  function replayTick(vod) {
    const view = root?.querySelector(`.tbc-dash__replay[data-vod="${vod}"]`);
    if (!view || view.dataset.kind === "team") return; // (the mod team's room isn't the broadcast's: teamDraw)
    const r = replays.get(vod);
    const say = (text) => {
      const note = view.querySelector(".tbc-dash__vodnote");
      note.hidden = !text;
      if (note.textContent !== text) note.textContent = text;
    };
    if (view.dataset.kind !== "replay") return saidDraw(vod, r, view, say);
    if (r?.t == null) return say("The chat starts when the video does.");
    const t = r.t;
    replayRead(vod, r);
    notesAsk(vod, r);

    const all = replayAll(r); // Twitch's lines and StreamSpace's own, in the order they were said
    let n = all.length;
    while (n && all[n - 1].contentOffsetSeconds > t) n--;
    const log = view.querySelector(".tbc-dash__replaylog");
    const KEEP = 200;
    if (r.drawn == null || n < r.drawn) {
      // (One of StreamSpace's lines came, changed or was taken back while you were scrolled up
      // reading: it stays where you are.)
      const top = r.soft && log.children.length && !atEnd(log) ? log.scrollTop : null;
      log.replaceChildren(...all.slice(Math.max(0, n - KEEP), n).map((l) => replayLine(l, r)));
      log.scrollTop = top ?? log.scrollHeight;
      r.soft = false;
    } else if (n > r.drawn) {
      const stay = !atEnd(log); // you've scrolled up to read: leave it where it is
      log.append(...all.slice(Math.max(r.drawn, n - KEEP), n).map((l) => replayLine(l, r)));
      if (!stay) {
        while (log.children.length > KEEP) log.firstChild.remove();
        log.scrollTop = log.scrollHeight;
      }
    }
    r.drawn = n;
    view.querySelector(".tbc-dash__replaydown").hidden = atEnd(log);
    say(n ? "" : Date.now() - r.began < 8000 ? "Getting the chat…" : "Nobody has said anything here.");
  }

  // ----- StreamSpace's own lines in it -----
  // What was said to the streamer (questions, Mod messages) and in Secret Chat while this
  // broadcast was live comes back in its chat, each at the moment it was sent, with the
  // video's time on it like every other line (the owner, 2026-12-25: they weren't in this chat at
  // all). The relay keeps them by when they were sent and hands over only the ones you're
  // allowed to see; chatnotes.js draws them (so with chat notes switched off, there are none).
  const askStart = (id) => test?.vodStart ? test.vodStart(id)
    : tbcLookup("video", { id }).then((j) => j.data?.start || 0);
  // Its start is in the list it was picked from; Twitch is only asked when that's missing, and
  // gets 4 seconds. An ask with no answer goes again after 2 seconds, then 4, then every 8
  // (one list once sat on "Getting what was said…"; the owner, 2026-12-25).
  function notesAsk(vod, r) {
    if (r.noteAsk || !secretPort || !secretMe.me || !window.tbcNoteBubble) return;
    r.noteAsk = true;
    const known = r.start || vodMeta[vod]?.at;
    (known ? Promise.resolve(known) : Promise.race([askStart(vod.slice(4)).catch(() => 0), new Promise((ok) => setTimeout(ok, 4000, 0))])).then((start) => {
      if (replays.get(vod) !== r) return;
      r.start = start || 0; // when the broadcast began
      const len = vodLen(vod);
      const again = () => {
        if (r.notes || replays.get(vod) !== r) return;
        r.noteAsk = false;
        replayTick(vod); // (a paused video doesn't tick by itself)
      };
      if (!r.start || !secretPort) return void setTimeout(again, 2000);
      r.noteTo = r.start + (len ? len * 1000 + 60000 : 48 * 60 * 60 * 1000);
      secretPort.postMessage({ t: "notes", channel: chanOf(vod), from: r.start, to: r.noteTo, log: true });
      r.noteTries = (r.noteTries || 0) + 1;
      setTimeout(again, Math.min(8000, 1000 * 2 ** r.noteTries)); // no answer (the line was down): ask again
    });
  }
  // The relay's line to here came back up: ask again for any that never got an answer.
  function notesAgain() {
    for (const [vod, r] of replays) {
      if (r.notes) continue;
      r.noteAsk = false;
      replayTick(vod);
    }
  }
  function notesChanged(vod, r) {
    r.noteV = (r.noteV || 0) + 1;
    r.drawn = null;
    r.soft = true;
    replayTick(vod);
  }
  function notesGot(m) {
    if (!m.log || !Array.isArray(m.list)) return;
    for (const [vod, r] of replays) {
      if (chanOf(vod) !== m.channel || !r.start || m.from !== r.start) continue;
      r.notes = m.list.filter((n) => n?.id && typeof n.from === "string" && n.at >= r.start);
      notesChanged(vod, r);
    }
  }
  // One came, or changed (an answer, a reaction), while the broadcast is on screen.
  function noteIn(n) {
    // (Only what a broadcast's chat keeps: not flagged lines or group chats.)
    if (!n?.id || typeof n.from !== "string" || (n.kind && !["ask", "say", "info", "love"].includes(n.kind))) return;
    for (const [vod, r] of replays) {
      if (!r.notes || chanOf(vod) !== n.channel || !(n.at >= r.start && n.at <= r.noteTo)) continue;
      r.notes = [...r.notes.filter((x) => x.id !== n.id), n];
      notesChanged(vod, r);
    }
  }
  function noteOut(id) {
    for (const [vod, r] of replays) {
      if (!r.notes?.some((x) => x.id === id)) continue;
      r.notes = r.notes.filter((x) => x.id !== id);
      notesChanged(vod, r);
    }
  }
  // A line of its own (Secret Chat, something said to the streamer, a reply to that, or one
  // sent with no chat line to go by), not a note on somebody's comment. As chatnotes.js has it.
  const ownLine = (n) => !!(n.secret || n.kind || n.feedRe || (n.text && n.chatter === n.from && String(n.body || "").startsWith(n.text)));
  const saidText = (l) => (l.message?.fragments || []).map((f) => String(f.text || "")).join("").replace(/\s+/g, " ").trim();
  // How far in (seconds) one goes. Its own line: when it was sent. A note on somebody's comment:
  // right under that comment (written up to 15 minutes after it), if Twitch still has it.
  function noteSpot(n, r) {
    const at = (n.at - r.start) / 1000;
    if (ownLine(n) || n.re) return at;
    let best = null;
    for (const l of r.lines) {
      const t = l.contentOffsetSeconds;
      if (t > at + 60) break;
      if (t >= at - 900 && l.commenter?.login === n.chatter && saidText(l) === n.text && (!best || Math.abs(at - t) < Math.abs(at - best.contentOffsetSeconds))) best = l;
    }
    return best ? best.contentOffsetSeconds : at;
  }
  function replayAll(r) {
    if (!r.notes?.length) return r.lines;
    const key = `${r.lines[0]?.contentOffsetSeconds}|${r.lines.length}|${r.noteV}|${r.lines.at(-1)?.contentOffsetSeconds}|${r.from}|${Math.floor(r.to)}`;
    if (r.allKey === key) return r.all;
    // Only as far as Twitch's lines are in (r.to), so one never shows ahead of a comment that
    // was said before it and is still on its way.
    const mine = r.notes.map((n) => ({ note: n, own: ownLine(n) || !!n.re, at: n.at, contentOffsetSeconds: noteSpot(n, r) }))
      .filter((x) => x.contentOffsetSeconds >= r.from && x.contentOffsetSeconds <= r.to);
    r.allKey = key;
    r.all = [...r.lines, ...mine].sort((a, b) => a.contentOffsetSeconds - b.contentOffsetSeconds || !!a.note - !!b.note || (a.at || 0) - (b.at || 0));
    return r.all;
  }
  // Only what was said through StreamSpace: the whole broadcast's, start to end, wherever the
  // video is. Drawn again only when something in it changed. Two lists (the owner, 2026-12-27):
  // Secret Chat, and everything else (what was said to the streamer, and notes on comments).
  function saidDraw(vod, r, view, say) {
    notesAsk(vod, r);
    if (!r.notes) {
      return say(!window.tbcNoteBubble ? "Chat notes are switched off in StreamSpace's settings."
        : peopleKnown && !secretMe.me ? "Sign in to StreamSpace to see what was said."
        : view.dataset.kind === "secret" ? "Getting Secret Chat…" : "Getting what was said…");
    }
    const key = `${r.noteV}|${vodLen(vod)}`;
    if (view.tbcSaid === key) return;
    view.tbcSaid = key;
    const end = vodLen(vod) ? r.start + vodLen(vod) * 1000 + 60000 : Infinity; // (not the next stream's)
    const secrets = view.dataset.kind === "secret";
    const list = r.notes.filter((n) => n.at <= end && !!n.secret === secrets).sort((a, b) => a.at - b.at);
    const log = view.querySelector(".tbc-dash__replaylog");
    const top = log.scrollTop;
    log.replaceChildren(...list.map((n) => {
      const row = replayNote({ note: n, own: true, start: r.start });
      // A note on somebody's comment: that comment above it, since the chat isn't here to show it.
      if (!ownLine(n) && !n.re && n.text) {
        const said = make("div", "tbc-dash__saidon");
        said.append(make("b", "", n.chatterName || n.chatter), ": ", n.text);
        row.lastChild.prepend(said);
      }
      return row;
    }));
    log.scrollTop = top;
    say(list.length ? "" : secrets ? "No Secret Chat in this broadcast." : "Nothing was said to the streamer through StreamSpace in this broadcast.");
  }
  function replayNote(x) {
    const row = make("div", "tbc-dash__replayline tbc-dash__replaynote");
    // The video's time when it was sent, like every other line. (A note on a comment sits under
    // that comment, whenever it was written: no time of its own.)
    row.append(make("time", "", x.own ? clock(Math.max(0, (x.note.at - (x.start || 0)) / 1000)) : ""));
    const box = make("div", x.own ? "tbc-cnotes" : "tbc-notes");
    try {
      box.append(window.tbcNoteBubble(x.note));
    } catch {
      return row; // the extension was reloaded under this page
    }
    row.append(box);
    return row;
  }

  // A name in its own Twitch color, lightened when it's too dark to read here.
  function nameColor(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex || "")) return "";
    let c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const light = () => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
    for (let i = 0; i < 10 && light() < 115; i++) c = c.map((v) => Math.round(v + (255 - v) * 0.15));
    return `rgb(${c.join(", ")})`;
  }
  function replayLine(l, r) {
    if (l.note) return replayNote({ ...l, start: r.start });
    const row = make("div", "tbc-dash__replayline");
    row.append(make("time", "", clock(l.contentOffsetSeconds)));
    for (const b of l.message?.badges || []) {
      const img = make("img", "tbc-dash__replaybadge");
      img.src = b.src;
      img.alt = img.title = b.title;
      row.append(img);
    }
    const who = make("b", "", l.commenter?.displayName || l.commenter?.login || "Someone");
    who.style.color = nameColor(l.message?.userColor);
    row.append(who, ": ");
    for (const f of l.message?.fragments || []) {
      const id = f.emote?.emoteID;
      if (!/^[\w-]+$/.test(id || "")) {
        row.append(String(f.text || ""));
        continue;
      }
      const img = make("img", "tbc-dash__replayemote");
      img.src = test?.emotePic ? test.emotePic({ id, name: f.text }) : `https://static-cdn.jtvnw.net/emoticons/v2/${id}/default/dark/2.0`;
      img.alt = img.title = f.text;
      row.append(img);
    }
    return row;
  }

  // Each past broadcast's page says where its video is (splitframes.js).
  window.addEventListener("message", (e) => {
    const now = e.data?.tbcSplitTime;
    if (!root || !S || !now || typeof now.t !== "number" || !(now.t >= 0)) return;
    const vod = "vod:" + now.id;
    if (!streams().includes(vod) || tiles.get(vod)?.querySelector(".tbc-dash__player")?.contentWindow !== e.source) return;
    clockSet(vod, now.t); // for the strip under it
    if (!replays.has(vod)) replays.set(vod, {});
    replays.get(vod).t = now.t;
    replayTick(vod);
  });

  // While the video is paused it says nothing, but its chat can still be filling in.
  setInterval(() => {
    if (!root || document.hidden) return;
    for (const view of root.querySelectorAll('.tbc-dash__replay[data-kind="replay"]')) if (replays.has(view.dataset.vod)) replayTick(view.dataset.vod);
  }, 1000);

  // The channels on screen whose chat you can have: the main stream's, then the side ones'.
  const chatChoices = () => [...new Set(streams().map(chanOf).filter(Boolean))];
  let chatMenuShut = null; // closes the list that's open

  function chatMenu(p, b) {
    if (chatMenuShut) {
      const mine = p.contains(document.querySelector(".tbc-dash__chatmenu"));
      chatMenuShut();
      if (mine) return;
    }
    const login = p.dataset.login;
    const menu = make("div", "tbc-dash__chatmenu");
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "Whose chat");
    for (const c of chatChoices()) {
      const row = make("button", "tbc-dash__chatrow");
      row.type = "button";
      row.setAttribute("role", "menuitemradio");
      row.setAttribute("aria-checked", String(c === login));
      if (picOf(c)) {
        const pic = make("img", "tbc-dash__pinpic");
        pic.alt = "";
        pic.src = picOf(c);
        grayPic(pic, c);
        row.append(pic);
      }
      row.append(make("span", "", nameOf(c)));
      row.addEventListener("click", () => {
        chatMenuShut?.();
        chatSwitch(login, c);
      });
      menu.append(row);
    }
    // A click anywhere else closes it; one in a player or chat only shows as the page losing focus.
    const ears = new AbortController();
    chatMenuShut = () => {
      ears.abort();
      menu.remove();
      b.setAttribute("aria-expanded", "false");
      chatMenuShut = null;
    };
    const on = { capture: true, signal: ears.signal };
    window.addEventListener("pointerdown", (e) => !menu.contains(e.target) && !b.contains(e.target) && chatMenuShut?.(), on);
    window.addEventListener("blur", (e) => e.target === window && chatMenuShut?.(), on);
    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      chatMenuShut?.();
      b.focus();
    }, on);
    b.setAttribute("aria-expanded", "true");
    p.append(menu);
    menu.querySelector('[aria-checked="true"]')?.focus();
  }

  // Two more ways to open a channel: its small video, in the side panel, and Twitch in a new tab
  // (the owner, 2026-12-25; a click on the left of its row is what makes it the main stream).
  // An offline one plays its last stream. `done`: nothing to do, it's a big stream already.
  // `on`: its small video is up, and the button closes it.
  function waysToOpen(login) {
    // (A live channel's past broadcast doesn't count as having the channel up.)
    const has = (key) => !!key && (key === login || (!isLive(login) && chanOf(key) === login));
    const on = S.side.some(has);
    return [
      // Offline: the list of its past broadcasts (the owner, 2026-12-27).
      ...(looked && !isLive(login) ? [{ icon: ICON.replayS, text: "Library", library: true, done: false, go: () => openVods(login) }] : []),
      { icon: ICON.miniS, text: on ? "Close the small video" : "Small video in the side panel", on, done: has(S.main) || has(S.two), go: () => (S.side.some(has) ? dropSide(login) : addStream(login)) },
      { icon: ICON.tabS, text: "Open in regular Twitch tab", tab: true, done: false, go: () => window.open(`https://www.twitch.tv/${login}`, "_blank", "noopener") },
    ];
  }

  // Right-click a channel's picture, on the left strip or in the bar along the top: the same
  // two (the owner, 2026-12-23).
  function openMenu(e) {
    const b = e.target.closest?.(".tbc-dash__pin, .tbc-dash__modchan") || e.target.closest?.(".tbc-dash__pinrow")?.querySelector(".tbc-dash__pin");
    const login = b?.dataset.login || b?.dataset.who;
    if (!login || !S) return;
    e.preventDefault();
    e.stopPropagation();
    chatMenuShut?.();
    root.querySelector(".tbc-dash__tip").hidden = true;
    const menu = make("div", "tbc-dash__chatmenu tbc-dash__openmenu");
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", `Open ${nameOf(login)}`);
    const row = (icon, text, done, go) => {
      const m = make("button", "tbc-dash__chatrow");
      m.type = "button";
      m.setAttribute("role", "menuitem");
      m.innerHTML = icon;
      m.append(make("span", "", text));
      m.disabled = done; // it's there already
      m.addEventListener("click", () => {
        chatMenuShut?.();
        go();
      });
      menu.append(m);
    };
    for (const w of waysToOpen(login)) row(w.icon, w.text, w.done, w.go);
    const ears = new AbortController();
    chatMenuShut = () => {
      ears.abort();
      menu.remove();
      chatMenuShut = null;
    };
    const on = { capture: true, signal: ears.signal };
    window.addEventListener("pointerdown", (ev) => !menu.contains(ev.target) && chatMenuShut?.(), on);
    window.addEventListener("blur", (ev) => ev.target === window && chatMenuShut?.(), on);
    window.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      ev.stopPropagation();
      chatMenuShut?.();
      b.focus();
    }, on);
    root.append(menu);
    // At the mouse, kept inside the window.
    menu.style.left = Math.max(6, Math.min(e.clientX, innerWidth - menu.offsetWidth - 6)) + "px";
    menu.style.top = Math.max(6, Math.min(e.clientY, innerHeight - menu.offsetHeight - 6)) + "px";
    menu.querySelector("button:not(:disabled)")?.focus({ focusVisible: false });
  }

  // Show another stream's chat in this one's place. If that one is open too, they trade places.
  function chatSwitch(from, to) {
    if (from === to || !S.chatOpen.includes(from) || !chatChoices().includes(to)) return;
    const both = S.chatOpen.includes(to);
    S.chatOpen = S.chatOpen.map((c) => (c === from ? to : c === to ? from : c));
    [S.chatFlex[to], S.chatFlex[from]] = [S.chatFlex[from], both ? S.chatFlex[to] : undefined];
    switched = both ? "" : to;
    draw();
  }
  let switched = ""; // the chat you switched to: if its stream goes, the main stream's comes back

  // ===== Drawing: make what's on screen match S ========================================

  // Put a panel somewhere else on the page. A chat that's already loaded keeps its page where
  // the browser can move it whole (moveBefore, Chrome 133 on); otherwise it loads again.
  function moveTo(home, p) {
    if (p.parentNode === home) return;
    if (p.isConnected && home.isConnected && typeof home.moveBefore === "function") {
      try {
        return home.moveBefore(p, null);
      } catch {}
    }
    home.append(p);
  }

  // A redraw for something small that can wait a moment (a viewer number): several in a row
  // are one. draw() builds the whole left list and the bars again.
  let drawDue = 0;
  const drawSoon = () => {
    drawDue ||= setTimeout(() => {
      drawDue = 0;
      draw();
    }, 300);
  };
  function draw() {
    if (!root) return;
    // Mod tools are only for a channel you mod: on any other they close, and their rail
    // button goes. (Not before the list is in: they may be open from last time.)
    if (modsKnown && !modHere()) S.mods = S.mods.filter((c) => c !== MODTOOLS);
    if (S.pair && !S.main) S.pair = false; // nothing to sit beside
    if (S.two || S.pair) S.theater = S.theaterSide = false; // two need the bars (theaterToggle)
    railForTheater();
    const stage = root.querySelector(".tbc-dash__stage");
    const on = streams();
    for (const k of [...S.blank]) if (!on.includes(k)) S.blank.delete(k);
    if (looked) for (const set of [S.replay, S.said, S.secretView, S.teamView]) for (const k of [...set]) if (!on.includes(k)) set.delete(k);
    for (const c of [...teams.keys()]) if (!on.some((k) => chanOf(k) === c)) teams.delete(c);
    for (const c of [...lives.keys()]) if (!on.some((k) => chanOf(k) === c)) lives.delete(c);
    for (const k of [...replays.keys()]) if (!on.includes(k)) replays.delete(k);
    if (S.two && (!S.main || S.two === S.main)) S.two = null;
    for (const k of [...S.paused]) if (!S.side.includes(k) && k !== S.two) S.paused.delete(k); // closed, or the main stream now

    // Streams: make the new ones, drop the ones that left, say where each is drawn.
    // (The page of one that left is handed to one that's new, if there is one: adopt.)
    let spare = null;
    let spareWas = "";
    for (const [login, t] of tiles) {
      if (on.includes(login)) continue;
      if (!spare && canLend(login, t)) [spare, spareWas] = [t, login];
      else t.remove();
      tiles.delete(login);
      markState.delete(login);
    }
    for (const login of on) {
      let t = tiles.get(login);
      if (!t) {
        // The spare if it's on this channel already; else the page of one that left; else
        // the spare, turned.
        const can = canBorrow(login) && !ownFor(login);
        const warmed = can && kept?.login === login;
        const mine = warmed || (can && !spare && kept && canLend(kept.login, kept.el));
        const donor = mine ? kept.el : can ? spare : null;
        if (mine) {
          clearTimeout(kept.timer);
          kept = null;
        } else if (donor) spare = null;
        t = tile(login, !!donor);
        tiles.set(login, t);
        stage.append(t);
        if (donor) adopt(t, login, donor, warmed);
      }
      if (S.blank.has(login) && isLive(login)) { // they've gone live: their stream comes on
        S.blank.delete(login);
        waiting.add(login);
      }
      if (t.tbcOwn && !ownFor(login)) ownLeave(t, login);
      else if (!t.tbcOwn && ownFor(login)) waiting.add(login); // (startPages, at the end of this, hands it over)
      const slot = slotOf(login);
      if (t.dataset.slot !== slot) {
        const had = t.dataset.slot;
        t.dataset.slot = slot;
        if (had && (had === "main") !== (slot === "main")) tell(login, { big: slot === "main" }); // swapped: its player's buttons change size
      }
      const theater = inTheater() && login === S.main;
      if (!!t.tbcTheater !== theater) tell(login, { theater: (t.tbcTheater = theater) }); // fewer of Twitch's buttons in the row
      if (!!t.tbcSnug !== paired()) tell(login, { snug: (t.tbcSnug = paired()) }); // two at once: a bigger picture, smaller buttons
      const chat = chatShown(login);
      if (t.tbcChat !== chat) tell(login, { chat: (t.tbcChat = chat) }); // no pop-ups over the video that its chat has too
      if (slot === "main") rowStart(t);
      const s = info[login] || {};
      if (isLive(login)) t.tbcLive = true;
      t.querySelector(".tbc-dash__name").textContent = nameOf(login);
      // A followed channel that isn't pinned is known from Twitch's sidebar, not the live check.
      const f = follows.find((x) => x.login === login);
      const count = s.live ? viewers(Number(s.viewers) || 0) : f?.viewers;
      const v = vodMeta[login];
      t.querySelector(".tbc-dash__sub").textContent = isVod(login) ? ["Past broadcast", day(v?.at), v?.title].filter(Boolean).join(" · ") : !looked ? "" : isLive(login) ? [s.game || f?.game, count && `${count} watching`, chatting(login)].filter(Boolean).join(" · ") : "Offline";
      const chatBtn = t.querySelector(".tbc-dash__chatbtn"), chatUp = S.chatOpen.includes(chanOf(login));
      chatBtn.classList.toggle("tbc-dash__ibtn--on", chatUp);
      chatBtn.title = !chatGoes(login) ? `${chatUp ? "Hide" : "Show"} ${nameOf(login)}'s chat` : !chatUp ? `Switch to ${nameOf(login)}'s chat` : S.main && chanOf(S.main) !== chanOf(login) ? `Back to ${nameOf(S.main)}'s chat` : `Hide ${nameOf(login)}'s chat`;
      chatBtn.setAttribute("aria-label", chatBtn.title);
      drawCtl(login);
      t.classList.toggle("tbc-dash__tile--two", login === S.two);
      const twoBtn = t.querySelector(".tbc-dash__twobtn");
      twoBtn.title = login === S.two ? `Move ${nameOf(login)} back to the side panel` : `Show ${nameOf(login)} beside the main stream`;
      twoBtn.setAttribute("aria-label", twoBtn.title);
      twoBtn.classList.toggle("tbc-dash__ibtn--on", login === S.two);
      if (slot === "main") drawInfo(t.querySelector(".tbc-dash__info"), login);
      const said = slot === "main" ? titleOf(login) : ""; // (shown there only when the row under the video has no room: fitInfo)
      const headTitle = t.querySelector(".tbc-dash__headtitle > span");
      if (headTitle.textContent !== said) headTitle.textContent = said;
      t.classList.toggle("tbc-dash__tile--canedit", slot === "main" && canEdit(login));
    }
    if (OWN && !ownFor(S.main)) { // a past broadcast there, or nothing: the page's own player rests
      OWN.drop();
      for (const v of document.querySelectorAll("video")) stillUnder({ target: v });
    }
    if (spare) keepSpare(spare, spareWas); // nobody came in its place: it waits out of sight for the next one
    if (editing && !(featured(editing.login) && canEdit(editing.login))) editShut();
    root.classList.toggle("tbc-dash--two", !!S.two);
    root.classList.toggle("tbc-dash--pair", paired());
    root.classList.toggle("tbc-dash--barfold", barFolded());
    stage.querySelector(".tbc-dash__second").hidden = !pairWait();
    root.classList.toggle("tbc-dash--side", sideOn());
    root.classList.toggle("tbc-dash--noswap", S.side.length < 2);
    for (const b of root.querySelectorAll(".tbc-dash__sidepop")) {
      b.title = S.sideOpen ? "Tuck the side panel away" : "Side panel: more streams, small";
      b.setAttribute("aria-label", b.title);
      b.setAttribute("aria-pressed", String(S.sideOpen));
      b.classList.toggle("tbc-dash__ibtn--on", S.sideOpen);
    }
    const sideBtn = root.querySelector(".tbc-dash__sidebtn");
    sideBtn.classList.toggle("tbc-dash__hubbtn--on", sideOn());
    sideBtn.disabled = !S.main && !S.side.length;
    sideBtn.title = sideOn() ? "Tuck the side panel away" : "Side panel: more streams, small";
    sideBtn.setAttribute("aria-label", sideBtn.title);
    sideBtn.setAttribute("aria-pressed", String(S.sideOpen));

    // Nothing to watch.
    const none = stage.querySelector(".tbc-dash__none");
    none.hidden = !!S.main;
    none.textContent = !looked ? "Finding who's live…"
      : pins.some((p) => isLive(p.login)) || follows.length ? "Click a channel on the left to watch it here."
      : !pins.length ? "Pin a channel with the pin next to Follow, and it shows up on the left."
      : "None of your channels are live right now.";

    drawPicks();
    sizeStage();
    sizeTwo();

    // Chats: only for streams that are on screen.
    const mainChan = chanOf(S.main || "");
    if (switched && !on.some((k) => chanOf(k) === switched)) {
      if (mainChan && !S.chatOpen.includes(mainChan)) S.chatOpen = S.chatOpen.map((c) => (c === switched ? mainChan : c));
      switched = "";
    }
    S.chatOpen = S.chatOpen.filter((c) => on.some((k) => chanOf(k) === c));
    const list = root.querySelector(".tbc-dash__chatcol > .tbc-dash__panels");
    for (const [login, p] of panels) {
      if (toolOn(login) || S.chatOpen.includes(login)) continue;
      panels.delete(login);
      restChat(login, p);
    }
    // Two at once: each featured stream's chat is drawn in the stream area, under its own
    // video (sizeTwo says where); every other chat keeps its place in the column.
    const col = S.chatOpen.filter((c) => !under(c));
    S.chatOpen.forEach((login) => {
      let p = panels.get(login);
      let donor = null;
      if (!p) {
        p = wakeChat(login);
        if (!p) {
          donor = spareChat();
          p = panel(login, !!donor);
        }
        panels.set(login, p);
      }
      const below = under(login);
      const i = col.indexOf(login);
      moveTo(below ? stage : list, p);
      if (donor) adoptChat(p, login, donor);
      p.classList.toggle("tbc-dash__panel--under", below);
      p.classList.toggle("tbc-dash__panel--under2", below && login !== chanOf(S.main));
      const folded = !below && S.chatFold.has(login);
      p.style.order = below ? "" : i;
      p.classList.toggle("tbc-dash__panel--first", below || i === 0);
      p.classList.toggle("tbc-dash__panel--folded", folded);
      p.style.flexGrow = below || folded ? "" : S.chatFlex[login] || 1;
      p.querySelector(".tbc-dash__name").textContent = nameOf(login);
      p.querySelector(".tbc-dash__chatpick").hidden = below || chatChoices().length < 2; // (under its own stream, it's that stream's chat)
      drawWhich(p, login);
      const pic = p.querySelector(".tbc-dash__pinpic");
      const src = picOf(login);
      pic.hidden = !src;
      if (src && pic.getAttribute("src") !== src) pic.src = src;
      grayPic(pic, login);
      const n = p.querySelector(".tbc-dash__pickcount");
      const count = isLive(login) ? (info[login]?.live ? viewers(info[login].viewers) : viewers(follows.find((f) => f.login === login)?.viewers)) : "";
      n.hidden = !count;
      n.title = count ? `${count} watching live` : "";
      n.replaceChildren(make("i"), count);
    });
    startPages();
    // The modules, in their column right of chat, one above the other. They share its height: a
    // big one gets more, one you dragged keeps its share, and none is squeezed below what it
    // needs (styles.css), so with more open than fits the column scrolls. Secret Chat is only as
    // tall as its box.
    const modList = root.querySelector(".tbc-dash__modpanels");
    const sizes = S.mods.map((c) => S.rowH[c]).filter(Boolean);
    const usual = sizes.length ? sizes.reduce((a, b) => a + b) / sizes.length : 1;
    S.mods.forEach((login, i) => {
      let p = panels.get(login);
      if (!p) {
        p = panel(login);
        panels.set(login, p);
      }
      if (p.parentNode !== modList) modList.append(p);
      const folded = S.chatFold.has(login);
      p.classList.add("tbc-dash__panel--mod");
      p.classList.toggle("tbc-dash__panel--folded", folded);
      p.classList.toggle("tbc-dash__panel--first", i === 0);
      p.style.order = i;
      p.style.flexGrow = folded ? "" : S.rowH[login] || usual * (isBig(login) ? 1.8 : 1);
    });
    const modcol = root.querySelector(".tbc-dash__modcol");
    modcol.hidden = !S.mods.length;
    modcol.style.width = (S.modW || S.chatW) + "px";
    const chatcol = root.querySelector(".tbc-dash__chatcol");
    chatcol.hidden = !col.length;
    chatcol.style.width = S.chatW + "px";
    root.classList.toggle("tbc-dash--rrailshut", S.rrailShut);
    const rfold = root.querySelector(".tbc-dash__rrailfold");
    rfold.title = S.rrailShut ? "Show the buttons rail" : "Fold the buttons rail away";
    rfold.setAttribute("aria-label", rfold.title);
    rfold.setAttribute("aria-expanded", String(!S.rrailShut));
    const railBtn = (sel, c, name, what) => {
      const b = root.querySelector(sel);
      const on = toolOn(c);
      b.classList.toggle("tbc-dash__hubbtn--on", on);
      b.title = on ? `Close ${name}` : what;
      b.setAttribute("aria-label", b.title);
      b.setAttribute("aria-pressed", String(on));
    };
    hubTell();
    const chatBtn = root.querySelector(".tbc-dash__railchat");
    const mainChat = chanOf(S.main || "");
    const chatOn = !!mainChat && S.chatOpen.includes(mainChat) && liveFront(mainChat);
    chatBtn.disabled = !mainChat;
    chatBtn.classList.toggle("tbc-dash__hubbtn--on", chatOn);
    chatBtn.title = chatOn ? "Close live chat" : mainChat ? `Live chat: ${nameOf(mainChat)}'s chat` : "Live chat";
    chatBtn.setAttribute("aria-label", chatBtn.title);
    chatBtn.setAttribute("aria-pressed", String(chatOn));
    railBtn(".tbc-dash__redeembtn", REDEEMS, "Redeems", "Redeems: the main stream's channel points rewards");
    railBtn(".tbc-dash__emotesbtn", EMOTES, "Emotes", "Emotes: your favorites, and your channels' emotes");
    railBtn(".tbc-dash__textsbtn", TEXTS, "Text and commands", "Text and commands: your saved texts and your chat commands");
    drawRedeems();
    railBtn(".tbc-dash__marksbtn", MARKS, "Bookmarks", "Bookmarks: mark a moment, and what you've marked on these streams");
    drawMarks();
    railBtn(".tbc-dash__msgsbtn", MSGS, "Streamer messages", "Streamer messages: the group feed, and your message box to the main stream's streamer and mods");
    railBtn(".tbc-dash__teambtn", TEAM, "Mod team", `Mod team: ${mainChat === secretMe.me ? "you, your mods and the VIPs you let in" : `${nameOf(mainChat)}, their mods and the VIPs they let in`}`);
    root.querySelector(".tbc-dash__teambtn").hidden = !teamHere();
    teamModule();
    railBtn(".tbc-dash__railsecret", SECRET, "Secret Chat", "Secret Chat: a message in the main stream's chat for your connections. The streamer never sees it.");
    drawSecret();
    railBtn(".tbc-dash__msgrbtn", MSGR, "Messenger", "Messenger: your direct messages, your groups and who's online");
    railBtn(".tbc-dash__connsbtn", CONNS, "Connections", "Connections: your profile, your Top 8 and your people");
    railBtn(".tbc-dash__toolsbtn", MODTOOLS, "Mod tools", "Mod tools for the main stream");
    const toolsBtn = root.querySelector(".tbc-dash__toolsbtn"), toolsPic = leadHere() ? "hammer" : "sword";
    toolsBtn.hidden = !modHere();
    if (toolsBtn.dataset.pic !== toolsPic && toolsBtn.querySelector(":scope > svg")) { // a lead mod's hammer
      toolsBtn.dataset.pic = toolsPic;
      toolsBtn.querySelector(":scope > svg").outerHTML = ICON[toolsPic === "hammer" ? "railHammer" : "railSword"];
    }
    drawFavs();
    coLook();

    drawModBar();
    drawRail();
    drawStats();
    save();
  }

  // Under the side panel's videos, straight on its background: who you can add (the owner, 2026-12-25,
  // and back since 12-29). Every pinned channel first, live ones on top, then the offline ones
  // (adding one plays its last stream); then the other channels you follow that are live. Click
  // one and it plays in the panel, above the list; the list stays for the next one.
  function drawPicks() {
    const box = root.querySelector(".tbc-dash__addlist");
    box.hidden = !sideOn();
    if (box.hidden) return;
    const out = make("div");
    const up = streams().map(chanOf); // (a past broadcast counts as its channel)
    const group = (title, list) => {
      if (!list.length) return;
      out.append(make("h4", "tbc-dash__pickhead", title));
      for (const c of list) {
        const b = make("button", "tbc-dash__pick");
        b.type = "button";
        b.dataset.login = c.login;
        const img = make("img", "tbc-dash__pinpic");
        img.alt = "";
        img.draggable = false;
        if (c.avatar) img.src = c.avatar;
        const text = make("span", "tbc-dash__picktext");
        text.append(make("b", "tbc-dash__nm", c.name), make("span", "", c.off ? (vodLists[c.login]?.items?.length === 0 ? "No past streams" : "Last stream") : c.wait ? "" : c.game || "Live"));
        const nums = make("span", "tbc-dash__picknums");
        const count = make("span", "tbc-dash__pickcount");
        if (c.off) {
          b.classList.add("tbc-dash__pick--off");
          count.append("Offline");
        } else if (!c.wait) count.append(make("i"), c.viewers || "Live");
        nums.append(count, make("span", "", chatting(c.login) || ""));
        b.append(img, text, nums);
        b.title = c.off ? `Add ${c.name}'s last stream` : `Add ${c.name}`;
        out.append(b);
      }
    };
    const pinned = pins.filter((p) => !up.includes(p.login)).map((p) => {
      const s = info[p.login];
      return s?.live ? { ...p, live: true, game: s.game, viewers: viewers(s.viewers) } : { ...p, off: looked, wait: !looked };
    });
    out.append(make("p", "tbc-dash__pickhead", S.side.length >= MAX_SIDE ? `${MAX_SIDE} small videos are the most that fit. Pick one here and it takes ${nameOf(S.side[MAX_SIDE - 1])}'s place.` : "Add a stream"));
    group("Pinned", [...pinned.filter((p) => p.live), ...pinned.filter((p) => !p.live)]);
    group("Following", follows.filter((f) => !up.includes(f.login) && !pins.some((p) => p.login === f.login)).map((f) => ({ ...f, viewers: viewers(f.viewers) })));
    if (out.children.length < 2) out.append(make("p", "tbc-dash__pickhead", looked ? "Nobody else you pin or follow is live right now." : "Finding who's live…"));
    // (Only when something in it changed: a click across a redraw was lost.)
    if (box.tbcHtml === out.innerHTML) return;
    box.tbcHtml = out.innerHTML;
    box.replaceChildren(...out.children);
    for (const b of box.querySelectorAll(".tbc-dash__pick")) b.addEventListener("click", (e) => e.detail < 2 && addStream(b.dataset.login)); // not twice for a double-click: the list has moved by then
  }

  // ----- Editing the title and category -----
  // On channels you mod (the owner, 2026-12-23). It goes the way Mod tools' Stream info does: the
  // streamer's own dock makes the change, so that has to be open. The list is every category
  // on Twitch, most watched first, more as you scroll; typing searches them all.
  const modInfo = new Map(); // streamer -> { title, game } as their dock last said (null: not open)
  const titleOf = (key) => (isVod(key) ? "" : (isLive(key) && info[key]?.title) || modInfo.get(key)?.title || (seen.title?.login === key && (!looked || isLive(key)) ? seen.title.title : ""));
  const gameOf = (key) => (isLive(key) && (info[key]?.game || follows.find((x) => x.login === key)?.game)) || modInfo.get(key)?.game || "";
  const canEdit = (key) => !isVod(key) && modded.some((m) => m.login === key);
  const edited = new Map(); // streamer -> { x: { title, game }, until }: a change Twitch's page may not show yet
  let editing = null; // { login, el, was: { title, game }, wait: { id, timer, x } | null }
  function editButton(login) {
    const b = iconButton("tbc-dash__editbtn", ICON.editS, "Edit the title and category");
    b.addEventListener("click", () => (editing?.login === login ? editShut() : editOpen(login, b)));
    b.addEventListener("pointerleave", drawLate);
    return b;
  }
  // The title on one line, cut off where the room ends. Keep the mouse on it and it scrolls
  // along to its end; it goes back when the mouse leaves (the owner, 2026-12-23).
  const drawLate = () => setTimeout(() => root && draw()); // what waited for the mouse (drawInfo)
  function titleLine(cls, text = "") {
    const line = make("span", cls);
    const words = make("span", "", text);
    line.append(words);
    line.addEventListener("pointerenter", () => {
      const over = words.scrollWidth - line.clientWidth + (parseFloat(getComputedStyle(line).paddingLeft) || 0);
      if (over <= 1) return;
      line.classList.add("tbc-dash__title--go");
      words.style.transition = `transform ${(over / 60).toFixed(2)}s linear 0.3s`; // 60 pixels a second
      words.style.transform = `translateX(${-over}px)`;
    });
    line.addEventListener("pointerleave", () => {
      line.classList.remove("tbc-dash__title--go");
      words.style.transition = words.style.transform = "";
      drawLate();
    });
    return line;
  }
  function editShut() {
    if (!editing) return;
    clearTimeout(editing.wait?.timer);
    editing.stop();
    editing.el.remove();
    editing = null;
  }
  function editSay(text, bad) {
    const p = editing?.el.querySelector(".tbc-dash__editnote");
    if (!p) return;
    p.textContent = text;
    p.classList.toggle("tbc-dash__secretnote--bad", !!bad);
  }
  function editOpen(login, from) {
    editShut();
    const was = { title: titleOf(login), game: gameOf(login) };
    const el = make("form", "tbc-dash__edit");
    el.setAttribute("aria-label", `Edit ${nameOf(login)}'s stream`);
    const field = (label, box) => {
      const l = make("label", "", label);
      l.append(box);
      return l;
    };
    const title = make("textarea", "tbc-dash__secrettext");
    title.rows = 2;
    title.maxLength = 140; // Twitch's own limit
    title.value = was.title;
    const find = make("input", "tbc-dash__secrettext");
    find.type = "text";
    find.autocomplete = "off";
    find.maxLength = 100;
    find.value = was.game;
    find.placeholder = "Search categories";
    const list = make("div", "tbc-dash__cats");
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", "Categories");
    const save = make("button", "tbc-dash__editsave", "Save");
    save.type = "submit";
    const cancel = make("button", "tbc-dash__editcancel", "Cancel");
    cancel.type = "button";
    cancel.addEventListener("click", editShut);
    const note = make("p", "tbc-dash__editnote");
    note.setAttribute("role", "status");
    const foot = make("div", "tbc-dash__editfoot");
    foot.append(note, cancel, save);
    el.append(field("Title", title), field("Category", find), list, foot);

    let game = was.game; // the category picked
    const sync = () => {
      const t = title.value.trim();
      save.disabled = !!editing?.wait || !t || !(t !== was.title || (game && game !== was.game));
      for (const b of list.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.name === game));
    };
    let turn = 0; // the newest question; an older one's answer is dropped
    let next = "";
    let busy = false;
    let timer = 0;
    const load = (more) => {
      if (more && (busy || !next)) return;
      const me = more ? turn : ++turn;
      const q = find.value.trim() === game ? "" : find.value.trim(); // what's picked isn't a search
      busy = true;
      try {
        chrome.runtime.sendMessage({ type: "dashCategories", find: q, after: more ? next : "" }, (a) => {
          const lost = chrome.runtime.lastError;
          if (me !== turn || editing?.el !== el) return;
          busy = false;
          next = a?.after || "";
          if (!more) {
            list.textContent = "";
            list.scrollTop = 0;
          }
          if (lost || !a || a.need) {
            next = "";
            if (!more) list.append(make("p", "", a?.need ? "Sign in on the StreamSpace panel to see Twitch's categories." : "Twitch didn't send its categories. Try again in a moment."));
            return;
          }
          for (const c of a.list) {
            if ([...list.children].some((b) => b.dataset.name === c.name)) continue; // the order shifts between pages
            const b = make("button", "tbc-dash__cat");
            b.type = "button";
            b.dataset.name = c.name;
            const art = make("img");
            art.alt = "";
            art.loading = "lazy";
            if (/^https:\/\/static-cdn\.jtvnw\.net\//.test(c.art)) art.src = c.art;
            b.append(art, make("span", "", c.name));
            b.addEventListener("click", () => {
              game = find.value = c.name;
              editSay("");
              sync();
            });
            list.append(b);
          }
          if (!list.children.length) list.append(make("p", "", "No category by that name."));
          sync();
        });
      } catch {
        busy = false; // the extension was reloaded under this page
        editSay("Refresh the page first: StreamSpace was updated.", true);
      }
    };
    list.addEventListener("scroll", () => list.scrollHeight - list.scrollTop - list.clientHeight < 200 && load(true));
    title.addEventListener("input", sync);
    find.addEventListener("focus", () => find.select());
    find.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => load(false), 220);
    });
    // Typing here isn't for Twitch's keyboard shortcuts.
    for (const type of ["keydown", "keyup", "keypress"]) el.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type !== "keydown" || e.isComposing) return;
      if (e.key === "Escape") editShut();
      else if (e.key === "Enter" && e.target === title) {
        e.preventDefault(); // a title is one line
        if (!save.disabled) el.requestSubmit();
      } else if (e.key === "Enter" && e.target === find) e.preventDefault(); // pick one from the list
    });
    el.addEventListener("submit", (e) => {
      e.preventDefault();
      if (editing?.el !== el || editing.wait) return;
      // Typed in full instead of clicked: that one. Half typed: nothing is guessed.
      const typed = find.value.trim();
      if (typed.toLowerCase() !== game.toLowerCase()) {
        const same = [...list.querySelectorAll("button")].find((b) => b.dataset.name.toLowerCase() === typed.toLowerCase());
        if (!same) return editSay("Pick a category from the list.", true);
        game = same.dataset.name;
      }
      const t = title.value.replace(/\s+/g, " ").trim();
      const x = { ...(t && t !== was.title ? { title: t } : {}), ...(game && game !== was.game ? { game } : {}) };
      if (!x.title && !x.game) return editShut();
      if (!secretPort) return editSay("StreamSpace isn't connected right now. Try again in a moment.", true);
      const id = `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      editing.wait = { id, x, timer: setTimeout(() => editDone({ id, ok: false, say: `${nameOf(login)}'s dock didn't answer. Is it open in OBS?` }), 15000) };
      editSay("Saving…");
      sync();
      secretPort.postMessage({ t: "streamEdit", owner: login, id, ...x });
    });

    // Over the button, kept inside the window.
    root.append(el);
    const r = from.getBoundingClientRect();
    const place = () => {
      el.style.left = Math.max(10, Math.min(r.left - 40, innerWidth - el.offsetWidth - 10)) + "px";
      const under = r.top < innerHeight / 2;
      el.style.top = Math.max(10, Math.min(under ? r.bottom + 8 : r.top - el.offsetHeight - 8, innerHeight - el.offsetHeight - 10)) + "px";
    };
    const gone = () => editShut(); // the window changed size: the button isn't there any more
    addEventListener("resize", gone);
    editing = { login, el, was, wait: null, sync, stop: () => { clearTimeout(timer); removeEventListener("resize", gone); } };
    place();
    sync();
    load(false);
    title.focus();
  }
  function editDone(m) {
    const w = editing?.wait;
    if (!w || m.id !== w.id) return;
    clearTimeout(w.timer);
    const { login } = editing;
    editing.wait = null;
    if (!m.ok) {
      editSay(m.say || "Twitch didn't take the change. Try again.", true);
      return editing.sync();
    }
    // Shown right away; Twitch's own page says the same a few seconds later.
    if (info[login]) Object.assign(info[login], w.x);
    if (twSays[login]) Object.assign(twSays[login], w.x);
    edited.set(login, { x: w.x, until: Date.now() + 60000 });
    modInfo.set(login, { ...modInfo.get(login), ...w.x });
    editShut();
    draw();
  }

  // The main stream's name and numbers: who, what they're playing, how many are watching,
  // how many are in chat if you mod there, how long they've been live. Inside its card, at
  // the left of Twitch's row of buttons under the video (the owner, 2026-12-22; they were in the
  // bottom bar before).
  function drawInfo(box, key) {
    // The mouse is on the title and it's scrolling, or on the pencil: drawing them again would
    // start the title over, or lose the click. It's drawn when the mouse leaves (drawLate).
    if (box.dataset.key === key && box.querySelector(":is(.tbc-dash__title, .tbc-dash__editbtn):hover")) return;
    box.dataset.key = key;
    const parts = [];
    const s = info[key] || {};
    const f = follows.find((x) => x.login === key);
    const who = make("div", "tbc-dash__statwho");
    const pic = picOf(key);
    if (pic) {
      const img = make("img", "tbc-dash__pinpic");
      img.alt = "";
      img.src = pic;
      grayPic(img, key);
      who.append(img);
    }
    const text = make("span", "tbc-dash__picktext");
    text.classList.add("tbc-dash__statname");
    const vod = isVod(key) ? vodMeta[key] : null;
    text.append(make("b", "tbc-dash__nm", nameOf(key)), make("span", "", vod ? vod.title || "Past broadcast" : !looked ? "\u00a0" : isLive(key) ? s.game || f?.game || "Live" : "Offline")); // (a blank one keeps the name where it is)
    who.append(text);
    // The usual view: the stream's title beside the name, the category under the name (the owner,
    // 2026-12-23), and Edit if you mod there. In theater mode too (the owner, 2026-12-24).
    if (!vod) {
      who.append(titleLine("tbc-dash__title", titleOf(key)));
      if (canEdit(key)) who.append(editButton(key));
    }
    parts.push(who);
    // `mark`: a picture before the number in place of the word after it, which hovering still says.
    const stat = (value, label, mark, more) => {
      if (!value) return;
      const d = make(more ? "button" : "div", "tbc-dash__stat");
      if (mark) {
        d.classList.add("tbc-dash__stat--mark");
        d.title = `${value} ${label}`;
        if (!more) d.setAttribute("role", "img");
        d.setAttribute("aria-label", d.title);
        d.append(mark, make("b", "", value));
      } else d.append(make("b", "", value), ...(label ? [make("span", "", label)] : []));
      parts.push(d);
    };
    if (vod) {
      // The date by itself, and a clock for how long it ran (the owner, 2026-12-28: no words).
      stat(day(vod.at), "");
      const face = make("i", "tbc-dash__watchicon");
      face.innerHTML = ICON.clockS;
      stat(vod.len ? long(vod.len) : "", "long", face);
    } else if (looked && isLive(key)) {
      // The viewers as Twitch shows them (the person, then the whole number), in white, and a
      // red dot for live (the owner, 2026-12-22).
      const person = make("i", "tbc-dash__watchicon");
      person.innerHTML = ICON.watching;
      stat(s.live ? (Number(s.viewers) || 0).toLocaleString() : f?.viewers, "watching", person, !!twSays[key]?.together);
      const views = parts[parts.length - 1];
      if (views.tagName === "BUTTON") { // a Stream Together: how many each stream has (viewOpen)
        views.type = "button";
        views.classList.add("tbc-dash__viewsbtn");
        views.dataset.login = key;
        views.removeAttribute("title"); // (the card says it)
        views.setAttribute("aria-label", `${views.getAttribute("aria-label")} together. Show each stream's viewers`);
        const caret = make("i", "tbc-dash__viewcaret");
        caret.innerHTML = '<svg viewBox="0 0 10 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 1l4 4 4-4"/></svg>';
        views.append(caret);
        views.addEventListener("mouseenter", () => viewOpen(key));
        views.addEventListener("mouseleave", viewLeave);
        views.addEventListener("click", () => viewOpen(key));
      }
      if (key in chatters) {
        stat(viewers(chatters[key]), "in chat");
        parts[parts.length - 1].classList.add("tbc-dash__stat--chat");
      } else if (!chatKnown && canEdit(key)) { // on its way: keep its place
        stat("000", "in chat");
        parts[parts.length - 1].classList.add("tbc-dash__stat--chat", "tbc-dash--wait");
      }
      const since = liveClock(s.startedAt);
      stat(since, "live", make("i", "tbc-dash__livedot"));
      if (since) { // it ticks (tickClocks)
        const d = parts[parts.length - 1];
        d.title = "How long they've been live";
        d.querySelector("b").dataset.since = key;
      }
    }
    box.classList.toggle("tbc-dash__info--vod", !!vod);
    // Nothing new about the picture, name and title: those stay, and only the numbers are redrawn.
    const html = who.outerHTML;
    const old = box.firstElementChild;
    if (old && old.tbcHtml === html) {
      while (old.nextSibling) old.nextSibling.remove();
      box.append(...parts.slice(1));
    } else {
      who.tbcHtml = html;
      box.replaceChildren(...parts);
    }
    viewDraw();
  }
  // Twitch's row of buttons is inside the stream's own page: that page says how much of the
  // row the buttons take (splitframes.js), so the name and numbers stop short of them. Those
  // buttons come in one by one, so while a page loads the row keeps the width it had last time,
  // and our icons beside it stay put (the owner, 2026-12-23: they were very jumpy).
  const ROW_LOADING_MS = 10000; // Twitch's buttons are all there by then
  const ROW_STEADY_MS = 2500; // no new button for this long: that's all of them
  const rowMode = (t) => (t.tbcTheater ? "slim" : "full");
  function rowStart(t) {
    const mode = rowMode(t);
    if (t.tbcRowMode === mode) return;
    t.tbcRowMode = mode;
    clearTimeout(t.tbcRowWait);
    t.style.setProperty("--tbc-rowbtns", (seen.row?.[mode] || (mode === "slim" ? 250 : 430)) + "px");
  }
  window.addEventListener("message", (e) => {
    const w = Math.round(e.data?.tbcSplitRow);
    const t = S && [S.main, S.two].map((k) => tiles.get(k)).find((x) => x?.querySelector(".tbc-dash__player")?.contentWindow === e.source);
    // (0: that page couldn't tell. The other mode's: said just before you switched.)
    if (!root || !t || !(w >= 100 && w <= 1000) || t.tbcRowMode !== (e.data.theater ? "slim" : "full")) return;
    clearTimeout(t.tbcRowWait);
    const none = w === 100; // no buttons at all: usually they're only not there yet
    if (none || !t.tbcRowAt) t.tbcRowAt = Date.now();
    const mode = t.tbcRowMode;
    const now = parseFloat(t.style.getPropertyValue("--tbc-rowbtns"));
    const set = () => {
      if (!root || t.tbcRowMode !== mode) return;
      if (!none) {
        seen.row = { ...seen.row, [mode]: w };
        keepLast();
      }
      if (w === now) return;
      t.style.setProperty("--tbc-rowbtns", w + "px");
      fitInfo(t);
    };
    // Wider than what's kept free: right away, or they'd overlap.
    if (w > now || Date.now() - t.tbcRowAt > ROW_LOADING_MS) set();
    else t.tbcRowWait = setTimeout(set, none ? ROW_LOADING_MS : ROW_STEADY_MS);
  });

  // What the bars show, kept for the next time the dashboard opens: how wide Twitch's row of
  // buttons is, the channels you mod, whether Streamer messages is there, how wide your connections'
  // pictures are, which pinned channels are live, and the main stream's title, numbers and next
  // ads. Nothing else.
  let keepTimer = 0;
  let keptWas = "";
  function keepLast() {
    clearTimeout(keepTimer);
    keepTimer = setTimeout(() => {
      if (!root || !tbcAlive() || !looked || !modsKnown || !peopleKnown) return;
      const title = titleOf(S.main);
      seen = {
        row: seen.row || {},
        mods: modded.map((m) => ({ login: m.login, name: m.name, avatar: m.avatar, type: m.type, live: !!m.live })),
        quick: quickTo(),
        faces: Math.round(root.querySelector(".tbc-dash__modson")?.offsetWidth || 0),
        live: pins.filter((p) => info[p.login]?.live).map((p) => p.login),
        title: title ? { login: S.main, title } : null,
        stats: modHere() && modStats.get(S.main) ? { owner: S.main, s: modStats.get(S.main), kept: Date.now() } : null,
        ad: modHere() && modAds.get(S.main) ? { owner: S.main, ad: modAds.get(S.main) } : null,
      };
      const now = JSON.stringify({ ...seen, stats: seen.stats?.s });
      if (now === keptWas) return;
      keptWas = now;
      chrome.storage.local.set({ dashLast: seen });
    }, 3000);
  }
  // Scrolled down into the channel's page under the main video (splitframes.js): that page has
  // its own name and numbers, so the ones written over the button row go away meanwhile.
  window.addEventListener("message", (e) => {
    const on = e.data?.tbcSplitBelow;
    if (!root || !S || typeof on !== "boolean") return;
    for (const t of tiles.values()) {
      if (t.querySelector(".tbc-dash__player")?.contentWindow === e.source) t.classList.toggle("tbc-dash__tile--below", on);
    }
  });
  // A main stream too narrow for both (a small window with the side panel out): the buttons
  // keep the row, and the game and numbers go back up into the name bar.
  function fitInfo(t) {
    const buttons = parseFloat(t.style.getPropertyValue("--tbc-rowbtns")) || 430;
    if (t === tiles.get(S?.main)) fitSlim();
    const slim = root?.classList.contains("tbc-dash--slim") ? parseFloat(t.style.getPropertyValue("--tbc-slimw")) || 0 : 0;
    const room = t.clientWidth - 36 - buttons - slim;
    t.classList.toggle("tbc-dash__tile--tight", room < (S?.two ? 240 : slim ? 160 : 170)); // two featured: the cards are small, so sooner
    t.classList.toggle("tbc-dash__tile--notitle", room < (slim ? 380 : 450)); // the title goes up into the name bar (theater mode has none: only the pencil stays)
    t.classList.toggle("tbc-dash__tile--nochat", room < 620); // the name comes before how many are in chat (the top bar says that too)
    const vod = !!t.querySelector(".tbc-dash__info--vod");
    t.classList.toggle("tbc-dash__tile--brief", slim > 0 ? room < 290 : room < 270 && !vod); // only the name and how many are watching
    t.classList.toggle("tbc-dash__tile--snug", room < 300); // a past broadcast: only its date and length, no words
  }

  // Theater mode: the name bar and the bottom bar move into the row under the video, and the
  // video gets their height, so it's wider too (the owner, 2026-12-23). This says whether that row
  // has the room (if not, the button is off), and puts the bottom bar in its place there.
  function fitSlim() {
    const left = root?.querySelector(".tbc-dash__left");
    const t = S?.main && tiles.get(S.main);
    if (!left) return;
    const bar = left.querySelector(".tbc-dash__stats");
    // (250: Bits and Gift Subs, all that's left of Twitch's buttons in theater mode: splitframes.js.)
    const spare = t ? left.clientWidth - 20 - 36 - Math.min(250, parseFloat(t.style.getPropertyValue("--tbc-rowbtns")) || 430) : 0;
    const ICONS = 334; // what the two bars' buttons take
    const fits = spare >= ICONS;
    const on = inTheater();
    const slim = !!t && on && fits;
    root.classList.toggle("tbc-dash--slim", slim);
    const b = bar.querySelector(".tbc-dash__theaterbtn");
    if (b) {
      b.disabled = !fits && !on;
      b.dataset.tip = b.disabled ? "Theater mode needs a wider window" : on ? "Leave theater mode" : "Theater mode";
      b.setAttribute("aria-label", b.dataset.tip);
      b.setAttribute("aria-pressed", String(on));
    }
    if (!slim) {
      for (const k of ["left", "top"]) bar.style.removeProperty(k);
      // The ordinary bar: the same things give way, in the same order, until nothing in it is
      // squeezed onto what's beside it. (styles.css has it drop some of them by width already.)
      const mix = bar.querySelector(".tbc-dash__mix");
      for (let i = 0; i <= 5; i++) {
        bar.dataset.less = i;
        if (!mix || ![mix, ...mix.children].some((x) => x.scrollWidth > x.clientWidth + 8)) break; // (up to 8px is only the gap between two of them)
      }
      return;
    }
    const head = t.querySelector(".tbc-dash__head");
    const from = left.getBoundingClientRect();
    const h = head.getBoundingClientRect();
    const ends = bar.querySelector(".tbc-dash__muteall") ? 76 : 40; // pause, and mute all beside it, at the row's left end (styles.css)
    // More streams than the row has room for: the percents go first, then the names, the sliders
    // and the speakers, and at last all of it (each video has its own controls on it), so the
    // row never runs into pause and mute at its left end.
    const most = h.right - t.getBoundingClientRect().left - 12 - ends;
    bar.style.left = "0px"; // (measured with the whole width to itself)
    for (let i = 0; i <= 5; i++) {
      bar.dataset.less = i;
      if (bar.offsetWidth <= most) break;
    }
    t.style.setProperty("--tbc-slimw", bar.offsetWidth + 24 + ends + "px");
    const x = Math.round(h.right - from.left - bar.offsetWidth); // (the name bar is empty there: it only marks the spot)
    bar.style.left = x + "px";
    bar.style.setProperty("--tbc-pausex", Math.round(t.getBoundingClientRect().left - from.left) + 12 - x + "px"); // the row's left end
    bar.style.top = Math.round(h.top - from.top) + "px";
  }

  // The bottom bar's icons have no words: keep the mouse on one for 2 seconds and its name
  // shows in a small dark tooltip over it (the owner, 2026-12-23). The bar is drawn again now and
  // then, so this goes by the name, not the button.
  function barTips(bar) {
    let name = "", timer = 0, tip = null;
    const off = () => {
      clearTimeout(timer);
      tip?.remove();
      tip = null;
    };
    const leave = () => {
      off();
      name = "";
    };
    const over = (e) => {
      const b = e.target.closest?.("[data-tip]");
      if (!b) return leave();
      if (b.dataset.tip === name) return;
      off();
      name = b.dataset.tip;
      timer = setTimeout(() => {
        const now = [...bar.querySelectorAll("[data-tip]")].find((x) => x.dataset.tip === name);
        if (!root || !now) return;
        tip = make("div", "tbc-dash__bartip", name);
        tip.setAttribute("aria-hidden", "true"); // the button already says it
        root.append(tip);
        const r = now.getBoundingClientRect();
        tip.style.left = Math.max(6, Math.min(r.left + r.width / 2 - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 6)) + "px";
        tip.style.top = r.top - tip.offsetHeight - 6 + "px";
      }, 2000);
    };
    bar.addEventListener("pointerover", over);
    bar.addEventListener("pointerleave", leave);
    bar.addEventListener("pointerdown", off); // pressed: gone until the mouse comes back
  }

  // The bar along the bottom: pause or play everything, mute everything, the streams on screen, Secret Chat.
  function drawStats() {
    drawSecret();
    if (sliding) return;
    const bar = root.querySelector(".tbc-dash__stats");
    const btn = make("button", "tbc-dash__pause");
    btn.type = "button";
    const stopped = S.pausedAll || (!!S.main && S.pausedMain);
    btn.innerHTML = stopped ? ICON.playF : ICON.pauseF;
    btn.title = S.pausedAll
      ? "Play every stream"
      : !S.main ? "Pause every stream"
      : `${stopped ? "Play" : "Pause"} the main stream · double-click to pause every stream`;
    btn.setAttribute("aria-label", btn.title);
    btn.disabled = !streams().length;
    // One click is for the main stream, two quick ones for every stream. The single click
    // waits a moment to see whether a second one is coming.
    btn.addEventListener("click", () => {
      if (!S.main) return pause(!S.pausedAll, false);
      if (pauseTimer) {
        clearTimeout(pauseTimer);
        pauseTimer = 0;
        pause(!S.pausedAll, false);
      } else {
        pauseTimer = setTimeout(() => {
          pauseTimer = 0;
          if (!S) return;
          S.pausedAll ? pause(false, false) : pause(false, !S.pausedMain);
        }, 260);
      }
    });
    const parts = [btn];
    if (mixOn()) parts.push(muteAllButton(), mixer());
    else if (S.main && !inTheater()) parts.push(soloSound());
    const talk = make("button", "tbc-dash__secretbtn");
    talk.type = "button";
    talk.innerHTML = ICON.secret;
    talk.dataset.tip = "Secret Chat";
    talk.setAttribute("aria-label", "Secret Chat: post in this chat for your connections. The streamer never sees it.");
    talk.setAttribute("aria-expanded", String(secret.open));
    talk.disabled = !S.main;
    talk.addEventListener("click", () => secretToggle());
    if (canPin()) parts.push(pinButton());
    parts.push(whispersButton(), talk);
    if (quickTo()) parts.push(quickButton());
    if (S.main) { // at the far right, after a line: the chat, the side panel, two at once, theater mode (the owner, 2026-12-23, 12-24)
      const view = (cls, icon, on, tip, click) => {
        const b = make("button", `tbc-dash__secretbtn tbc-dash__viewbtn ${cls}`);
        b.type = "button";
        b.innerHTML = icon;
        b.dataset.tip = tip;
        b.setAttribute("aria-label", tip);
        b.setAttribute("aria-pressed", String(on));
        b.addEventListener("click", click);
        return b;
      };
      const chat = S.chatOpen.includes(chanOf(S.main));
      const pair = view("tbc-dash__pairbtn", ICON.twoS, paired(), paired() ? "Back to one stream" : "Two at once, each with its chat underneath", pairToggle);
      parts.push(make("span", "tbc-dash__barline"));
      // (With two featured, the chat and side panel buttons are on each stream's own bar.)
      if (S.two) parts.push(pair);
      else parts.push(
        view("tbc-dash__barchat", ICON.chatS, chat, chat ? "Hide chat" : "Show chat", () => chatToggle(S.main)),
        view("tbc-dash__barside", ICON.panelS, S.sideOpen, S.sideOpen ? "Hide side panel" : "Side panel", sideToggle),
        pair,
        view("tbc-dash__theaterbtn", ICON.theaterS, false, "Theater mode", theaterToggle), // fitSlim says what it does now
      );
      if (paired()) { // folded, this is all that shows of the bar (styles.css, tbc-dash--barfold)
        const fold = view("tbc-dash__foldbtn", ICON.foldS, false, S.barFold ? "Show the bar" : "Fold the bar away", barFoldToggle);
        fold.removeAttribute("aria-pressed");
        fold.setAttribute("aria-expanded", String(!S.barFold));
        parts.push(fold);
      }
    }
    // Only when something on it changed. (The volume sliders' places aren't in the words compared here.)
    // (Nor is the main stream's own sound: it's one lasting piece that keeps itself up to date.)
    // (So the sliders' levels are added. Until 2026-12-27 the bar was built anew on every draw
    // while two streams or small ones had sliders, and a click that fell across one was lost.)
    const html = parts.map((x) => (x === solo ? "solo" : x.outerHTML)).join("") + (mixOn() ? streams().map((k) => volOf(k)).join() : "");
    if (bar.tbcHtml !== html) {
      bar.tbcHtml = html;
      bar.replaceChildren(...parts);
    }
    bar.classList.toggle("tbc-dash--wait", !S.main && !looked); // which stream, and so where the bar goes, isn't known yet
    if (S.main && tiles.has(S.main)) fitInfo(tiles.get(S.main)); // where the bar goes
    drawQuick();
    placeWhispers();
  }

  // Pause or play: every stream (`all`), or only the main one (`main`). That
  // goes for side streams tucked away too.
  let pauseTimer = 0;
  function pause(all, main) {
    if (S.pausedAll && !all) S.paused.clear(); // "play every stream" means every one
    S.pausedAll = all;
    S.pausedMain = main;
    for (const login of streams()) tell(login, { paused: pausedOf(login) });
    apply();
    draw();
  }

  // The strip down the left edge, pictures only: your pinned channels (live ones first, in
  // your order), then the other channels you follow that are live.
  let offBuilt = ""; // the offline channels as last drawn, and their rows, so they're only
  let offRows = [];  // made again when something changed
  const OFF_STEP = 20;
  let offShown = OFF_STEP; // how many of them are in the list so far (the owner, 2026-12-24: load them as you go)
  let offAsked = 0;        // when Twitch's Show More was last pressed for more of them
  let offTimer = 0;
  // Near the bottom of the list: the next few offline channels, from what Twitch's sidebar has
  // already, or by pressing its Show More (the new ones come in through watchFollows).
  function moreOff() {
    const list = root?.querySelector(".tbc-dash__raillist");
    if (!list?.clientHeight || list.scrollHeight - list.scrollTop - list.clientHeight > 400) return;
    if (offShown < offs.length) {
      offShown += OFF_STEP;
      drawRail();
    } else if (showMore()) {
      if (Date.now() - offAsked > 600) {
        offAsked = Date.now();
        showMore().click();
        setTimeout(watchFollows, 300);
      }
      // Still at the bottom in a moment (asked too soon, or Twitch was slow): try again then.
      clearTimeout(offTimer);
      offTimer = setTimeout(moreOff, 700);
    }
  }
  function drawRail() {
    const rail = root.querySelector(".tbc-dash__rail");
    const on = streams();
    const one = (c, live, sub, game, count, pinned) => {
      const b = make("button", "tbc-dash__pin");
      b.type = "button";
      b.dataset.login = c.login;
      b.dataset.name = c.name;
      b.dataset.sub = sub;
      b.setAttribute("aria-label", `${c.name}: ${sub}`);
      b.classList.toggle("tbc-dash__pin--live", live);
      b.classList.toggle("tbc-dash__pin--on", on.includes(c.login));
      // (Not switched off outright: an offline one still opens its past broadcasts.)
      b.classList.toggle("tbc-dash__pin--off", looked && !live);
      if (looked && !live) b.setAttribute("aria-disabled", pinned ? "false" : "true");
      const img = make("img", "tbc-dash__pinpic");
      img.alt = "";
      img.draggable = false;
      if (c.avatar) img.src = c.avatar;
      // Shown only when the strip is opened out: the name (with the new tab icon beside it), and
      // under it the game and viewers, or "Offline".
      const text = make("span", "tbc-dash__picktext");
      const status = make("span", "tbc-dash__pinstatus");
      if (live) status.append(make("i"), count || "");
      else status.textContent = looked ? "Offline" : "";
      const line = make("span", "tbc-dash__pinline");
      line.append(make("span", "", live ? game || "Live" : ""), status);
      text.append(make("b", "tbc-dash__nm", c.name), line);
      const { n: streak, saved: counted, soon } = live ? streakOf(c.login) : {};
      if (streak) {
        // Folded, a small number on the picture; opened out, "Watch Streak 10" under the game.
        const s = make("span", "tbc-dash__pinstreak");
        s.innerHTML = ICON.flameS;
        s.append(make("em", "", "Watch Streak"), make("span", "tbc-dash__pinstreakn", String(streak)));
        b.dataset.tip = sub; // (the card that shows on hover has a line of its own for the streak)
        b.dataset.sub += ` · Watch Streak ${streak}`;
        if (counted) { // saved for this broadcast: the flame is green, no words (the owner, 2026-12-26)
          s.classList.add("tbc-dash__pinstreak--saved");
          b.dataset.sub += ", saved for this stream";
        } else if (!soon) { // not yet: a red one (the owner, 2026-12-26)
          s.classList.add("tbc-dash__pinstreak--due");
          b.dataset.sub += ", not saved yet for this stream";
        }
        const up = Date.now() - (streakUp.get(c.login) ?? -Infinity);
        if (up < UP_MS) { // it just went up (the list is drawn afresh all the time: the glow carries on where it was)
          s.classList.add("tbc-dash__pinstreak--up");
          s.style.setProperty("--at", `${-up}ms`);
        }
        text.append(s);
        b.setAttribute("aria-label", `${c.name}: ${b.dataset.sub}`);
      }
      b.append(img, text);
      if (!pinned) b.addEventListener("click", () => pick(c.login));
      else if (looked && !live) {
        // Offline: a click only plays the most recent past broadcast as the main stream. The
        // rest of them are under "Library", on the right of the row (the owner, 2026-12-27).
        b.title = "Click to play their last stream";
        b.addEventListener("click", (e) => e.detail < 2 && playLast(c.login)); // a double-click counts once
      } else {
        // A pinned channel that's live: a click makes it the main stream, at once. It used to
        // wait a quarter of a second to see whether a second click was coming, and that was
        // part of every change of channel (the owner, 2026-12-25: drop the wait). A second quick
        // click opens its past broadcasts, now with the stream already switched to.
        b.title = "Double-click for past broadcasts";
        b.addEventListener("click", () => {
          if (pinWho === c.login && Date.now() - pinAt < 400) {
            pinWho = "";
            return openVods(c.login);
          }
          pinWho = c.login;
          pinAt = Date.now();
          openPin(c.login);
        });
      }
      return b;
    };
    const mark = (icon, title, label) => {
      const m = make("div", "tbc-dash__railmark");
      m.innerHTML = icon;
      m.append(make("span", "", label));
      m.title = title;
      return m;
    };
    root.classList.toggle("tbc-dash--rail", S.railOpen);
    const fold = iconButton("tbc-dash__railfold", ICON.arrowS, S.railOpen ? "Fold the channel list down to pictures" : "Open the channel list out, with names");
    fold.addEventListener("click", () => {
      S.railOpen = !S.railOpen;
      root.querySelector(".tbc-dash__tip").hidden = true;
      draw();
    });
    const liveSub = (game, count, login) => [game, count && `${count} watching`, chatting(login)].filter(Boolean).join(" · ") || "Live";
    const rows = [];
    // The streak things, at the top like in Twitch's sidebar.
    const opts = [...document.querySelectorAll(SAVER)];
    let saver = null;
    if (opts.length && S.railOpen) {
      saver = make("div", "tbc-dash__saver");
      saver.setAttribute("role", "radiogroup");
      saver.setAttribute("aria-label", "Streak Saver");
      for (const o of opts) {
        const b = make("button", "tbc-dash__saveropt", o.textContent);
        b.type = "button";
        b.dataset.mode = o.dataset.mode;
        b.title = o.title;
        b.setAttribute("role", "radio");
        const isOn = o.getAttribute("aria-checked") === "true";
        b.setAttribute("aria-checked", String(isOn));
        b.addEventListener("click", () => {
          document.querySelector(`${SAVER}[data-mode="${o.dataset.mode}"]`)?.click(); // the real switch
          drawRail();
        });
        saver.append(b);
      }
    } else if (opts.length) {
      // Folded: a flame that says how it's set, and opens the strip out to change it.
      const now = opts.find((o) => o.getAttribute("aria-checked") === "true");
      saver = iconButton("tbc-dash__saverbtn", ICON.flame, `Streak Saver: ${now?.textContent || "Off"}. Click to change it.`);
      saver.classList.toggle("tbc-dash__saverbtn--on", !!now && now.dataset.mode !== "off");
      saver.addEventListener("click", () => {
        S.railOpen = true;
        draw();
      });
    }
    for (const k of risks) {
      const sub = [k.name, k.length && `${k.length} streams`].filter(Boolean).join(" · ");
      const row = make("div", "tbc-dash__risk");
      row.classList.toggle("tbc-dash__risk--saving", isSaving(k)); // glows while Tom's at it
      const b = make("button", "tbc-dash__pin");
      b.type = "button";
      b.dataset.name = "Save your Streak";
      if (/^\w+$/.test(k.name)) b.dataset.who = k.name.toLowerCase(); // for the right-click menu
      b.dataset.sub = sub;
      b.setAttribute("aria-label", `Save your Streak${sub ? ": " + sub : ""}`);
      const pic = make("span", "tbc-dash__riskpic");
      const img = make("img", "tbc-dash__pinpic");
      img.alt = "";
      img.draggable = false;
      if (k.avatar) img.src = k.avatar;
      pic.append(img);
      pic.insertAdjacentHTML("beforeend", ICON.flameS);
      const text = make("span", "tbc-dash__picktext");
      text.append(make("b", "", "Save your Streak"), make("span", "", sub));
      b.append(pic, text);
      b.addEventListener("click", () => saveStreak(k));
      const x = make("button", "tbc-dash__x", "×");
      x.type = "button";
      x.title = "Don't save this streak";
      x.setAttribute("aria-label", x.title);
      x.addEventListener("click", () => {
        riskRow(k)?.querySelector(".tbc-ssx")?.click();
        watchFollows();
      });
      row.append(b, x);
      rows.push(row);
    }
    if (pins.length) {
      const m = mark(ICON.pin, "Pinned channels", "Pinned channels");
      rows.push(m);
    }
    const up = (l) => (looked || info[l] ? !!info[l]?.live : !!seen.live?.includes(l)); // before the live check: as it was last time
    for (const p of [...pins].sort((a, b) => up(b.login) - up(a.login))) {
      const s = info[p.login] || {};
      rows.push(one(p, !!s.live, !looked ? "" : s.live ? liveSub(s.game, viewers(Number(s.viewers) || 0), p.login) : "Offline", s.game, viewers(Number(s.viewers) || 0), true));
    }
    if (follows.length) {
      const m = mark(ICON.heart, "Followed channels that are live", "Followed channels");
      rows.push(m);
    }
    for (const f of follows) rows.push(one(f, true, liveSub(f.game, f.viewers, f.login), f.game, viewers(f.viewers)));
    const someOff = offs.slice(0, offShown);
    const key = JSON.stringify([someOff, looked]); // (looked: rows built before who's live was known kept a live channel's click)
    if (key !== offBuilt) {
      offBuilt = key;
      offRows = someOff.map((f) => {
        const b = one(f, false, "Offline", "", "", true);
        b.classList.add("tbc-dash__pin--off");
        b.setAttribute("aria-disabled", "false");
        b.querySelector(".tbc-dash__pinstatus").textContent = "Offline";
        return b;
      });
    }
    if (offRows.length) rows.push(mark(ICON.moon, "Followed channels that are offline", "Offline"), ...offRows);
    // Opened out, a channel's row is two buttons: the left of it makes the channel the main
    // stream, and the right 40% brings its small video up in the side panel (again: closes it). A
    // blue fade shows on the right while the mouse is there. The one icon left is the new tab
    // (the owner, 2026-12-25). An offline one's right part opens its Library instead (12-27).
    if (S.railOpen) {
      const out = [];
      for (const b of rows) {
        const login = b.dataset.login;
        if (!login) {
          out.push(b);
          continue;
        }
        const acts = make("div", "tbc-dash__pinacts");
        const row = make("div", "tbc-dash__pinrow");
        row.append(b);
        const ways = waysToOpen(login);
        const library = ways.some((w) => w.library);
        for (const w of ways) {
          if (w.tab) {
            const a = iconButton("tbc-dash__pinact", w.icon, `${w.text}: ${b.dataset.name}`);
            a.addEventListener("click", w.go);
            acts.append(a);
          } else if (library ? w.library : !w.done) { // (a big stream already: the whole row is the one button)
            // Under the mouse it says what a click does, over the stream's latest still
            // (the owner, 2026-12-26).
            const says = w.library ? "Library" : w.on ? "Close" : "Quick view";
            const a = make("button", "tbc-dash__pinpop");
            a.type = "button";
            a.append(make("span", "", says));
            a.setAttribute("aria-label", `${says}: ${b.dataset.name}`);
            if (!w.on && isLive(login)) {
              if (peeks.has(login)) b.append(peekOf(login)); // (the list was drawn afresh)
              for (const ev of ["pointerenter", "focus"]) a.addEventListener(ev, () => b.append(peekOf(login)));
            }
            if (w.library) a.setAttribute("aria-expanded", String(vodFor === login));
            else a.setAttribute("aria-pressed", String(w.on));
            a.addEventListener("click", (e) => e.detail < 2 && w.go()); // a double-click counts once
            row.append(a);
          }
        }
        row.append(acts);
        out.push(row);
      }
      rows.splice(0, rows.length, ...out);
    }
    const list = rail.querySelector(".tbc-dash__raillist");
    const at = list.scrollTop;
    list.replaceChildren(...rows);
    // (The master volume is one lasting piece: it may be in your hand right now.)
    const house = houseBox();
    house.hidden = !S.railOpen;
    for (const el of [...rail.children]) if (el !== list && el !== house) el.remove();
    if (house.parentNode !== rail) list.before(house);
    house.before(fold);
    if (saver) list.before(saver);
    document.dispatchEvent(new Event("tbc-dash-strip")); // for scripts that add to the rows (before the scroll, which their height counts in)
    list.scrollTop = at;
    requestAnimationFrame(moreOff); // a list too short to scroll still fills up
    drawVods();
  }

  // The still behind "Quick view" on a channel's row: the picture Twitch keeps of every live
  // stream, not the stream itself. (Loading that takes seconds, slows down the streams that
  // are playing, and would count as watching.) Fetched when the mouse first gets there, and
  // the same picture is used again when the list is drawn afresh, so it doesn't blink.
  const PEEK_MS = 5 * 60000; // about how often Twitch makes a new one
  const peeks = new Map(); // login -> { img, at }
  function peekOf(login) {
    const had = peeks.get(login);
    if (had && Date.now() - had.at < PEEK_MS) return had.img;
    had?.img.remove();
    const img = make("img", "tbc-dash__pinpeek");
    img.alt = "";
    img.draggable = false;
    img.addEventListener("load", () => img.classList.add("tbc-dash__pinpeek--in"));
    const src = stillUrl(login);
    if (src) img.src = src;
    peeks.set(login, { img, at: Date.now() });
    return img;
  }

  // ----- The stream itself, while an ad plays before it -----
  // On a channel you don't subscribe to, Twitch plays an ad first, often only a "Preparing your
  // stream..." card for 15 seconds. The stream is running by then: Twitch shows it small and
  // silent above its chat. In here that chat column is hidden, so all there was to see was the
  // ad, as if the stream took that long to load (the owner, 2026-12-25). Now Twitch's small picture
  // shows above our chat of that channel, where Twitch has it, until Twitch takes it away. The
  // ad isn't covered, silenced or shortened. (With that chat closed there's no small picture.)
  const AD_ON = '[data-a-target="video-ad-label"], [data-a-target="video-ad-countdown"]';
  function adPeeks() {
    if (!root || !S) return;
    const now = new Map(); // chat's channel -> Twitch's small video
    if (!document.hidden) for (const login of new Set([S.main, S.two])) {
      const t = login && !isVod(login) && tiles.get(login);
      if (!t || (t.tbcTurn && !t.tbcTurn.gone)) continue; // (what it shows is still the channel before)
      try {
        const doc = t.tbcOwn ? document : t.querySelector(".tbc-dash__player").contentDocument;
        const v = doc.fullscreenElement || !doc.querySelector(AD_ON) ? null : doc.querySelector(".picture-by-picture-player video");
        if (v && v.readyState >= 2 && v.videoWidth) now.set(login, v);
      } catch {}
    }
    for (const [login, p] of [...panels, ...resting]) { // (a chat you left lets go of its picture)
      if (isTool(login)) continue;
      const v = resting.has(login) ? undefined : now.get(login);
      let peek = p.querySelector(".tbc-dash__adpeek");
      if (peek && peek.tbcFrom !== v) {
        peek.srcObject = null;
        peek.remove();
        peek = null;
      }
      if (!v || peek) continue;
      try {
        const tracks = v.captureStream().getVideoTracks();
        if (!tracks.length) continue;
        peek = make("video", "tbc-dash__adpeek");
        peek.muted = true;
        peek.autoplay = true;
        peek.playsInline = true;
        peek.setAttribute("aria-label", `${nameOf(login)}'s stream, small and silent while the ad plays`);
        peek.srcObject = new MediaStream(tracks);
        peek.tbcFrom = v;
        p.querySelector(".tbc-dash__find").after(peek);
        peek.play().catch(() => {});
      } catch {}
    }
  }
  setInterval(adPeeks, 250);

  // ===== Past broadcasts ================================================================
  // "Library" on an offline channel's row (double-click a live pinned one): its past broadcasts, in a list that slides out beside
  // the left strip. Asked from Twitch by the channel's name alone, kept for five minutes
  // in memory, never saved. A click on an offline channel itself plays the most recent one.

  let pinWho = "";
  let pinAt = 0;
  let vodFor = null; // the channel whose list is showing
  let vodPlay = "";  // the offline channel just clicked: its most recent past broadcast plays as soon as the list is in
  const vodLists = {}; // login -> { at, items: [{ id, title, at, len, views, thumb, game }] | null, failed }
  function loadVods(login) {
    const had = vodLists[login];
    if (had && Date.now() - had.at < 5 * 60 * 1000 && !had.failed) return;
    vodLists[login] = { at: Date.now(), items: had?.items || null, failed: false };
    const ask = test?.vods
      ? test.vods(login)
      : tbcTwitch("vods", { login }).then((l) => l || []);
    ask
      .then((items) => (vodLists[login] = { at: Date.now(), items, failed: false }))
      .catch(() => (vodLists[login] = { at: Date.now(), items: null, failed: true }))
      .finally(() => {
        if (!root) return;
        if (offlineToVod()) {
          draw();
          apply();
        }
        if (vodFor === login) drawVods();
        if (vodPlay === login) playLatest();
      });
  }
  // A channel on screen that isn't live: Twitch's player would only say "offline", so its
  // most recent past broadcast plays in that spot instead (if it has one). Its chat stays.
  // Says whether anything changed.
  function offlineToVod() {
    if (!looked) return false;
    let changed = false;
    // Another stream in the same place.
    const put = (was, now) => {
      if (S.main === was) S.main = now;
      else if (S.two === was) S.two = now;
      else if (S.side.includes(was)) S.side[S.side.indexOf(was)] = now;
    };
    for (const key of streams()) {
      // One that was swapped in this way, and the channel has gone live since: back to live.
      const m = vodMeta[key];
      if (isVod(key) && m?.auto && info[m.login]?.live && !streams().includes(m.login)) {
        if (key in S.vol) S.vol[m.login] = S.vol[key];
        delete S.vol[key];
        put(key, m.login);
        changed = true;
        continue;
      }
      if (isLive(key)) ended.delete(key);
      if (isVod(key) || isLive(key) || S.blank.has(key)) continue;
      if (!info[key] || Date.now() - (twSays[key]?.at || 0) < 15000) continue; // never looked up, or its own page says it's live right now
      // It was live here until just now: they may be raiding out, so its page stays for a moment
      // (followRaids). Once that's over the past broadcast goes there (endLook).
      if (tiles.get(key)?.tbcLive && !ended.has(key)) ended.set(key, Date.now());
      if (Date.now() - (ended.get(key) || 0) < RAID_WAIT) continue;
      loadVods(key);
      const v = vodLists[key]?.items?.[0];
      if (!v) {
        // None saved on Twitch: an empty screen with their chat, not the channel they recommend.
        if (vodLists[key]?.items && !vodLists[key].failed) {
          S.blank.add(key);
          tiles.get(key)?.remove(); // it had a player
          tiles.delete(key);
          changed = true;
        }
        continue;
      }
      const vod = "vod:" + v.id;
      if (streams().includes(vod)) {
        // That broadcast is already up in another spot (brought back from last time), so
        // this would be the same thing twice. The main stream takes it; a side one just goes.
        if (S.main === key) {
          const v = volOf(key);
          S.side = S.side.filter((k) => k !== vod);
          S.main = vod;
          S.vol[vod] = v;
        } else if (S.two === key) S.two = null;
        else S.side = S.side.filter((k) => k !== key);
        delete S.vol[key];
        changed = true;
        continue;
      }
      vodMeta[vod] = { login: key, title: v.title, at: v.at, len: v.len, auto: true };
      if (key in S.vol) S.vol[vod] = S.vol[key];
      delete S.vol[key];
      put(key, vod);
      changed = true;
    }
    return changed;
  }
  function openVods(login) {
    vodFor = vodFor === login ? null : login;
    vodPlay = "";
    if (vodFor) loadVods(login);
    root.querySelector(".tbc-dash__tip").hidden = true;
    drawVods();
  }
  // An offline channel was clicked: its most recent past broadcast comes on, and any list
  // that was open goes away.
  function playLast(login) {
    vodFor = null;
    vodPlay = login;
    root.querySelector(".tbc-dash__tip").hidden = true;
    drawVods();
    loadVods(login);
    playLatest();
  }
  // The clicked offline channel's most recent past broadcast, as the main stream, once its
  // list is in. Like any offline channel's stand-in, it gives way to their stream when they
  // go live. Nothing saved on Twitch, or no answer: nothing plays, and the list opens to say so.
  // Its chat starts on the broadcast's own, not the live one (the owner, 2026-12-23).
  function playLatest() {
    const login = vodPlay;
    const list = login && vodLists[login];
    if (!S || !list || (!list.items && !list.failed)) return; // still on its way
    vodPlay = "";
    const v = list.items?.[0];
    if (!v) {
      vodFor = login;
      return drawVods();
    }
    const key = "vod:" + v.id;
    if (!streams().includes(key)) vodMeta[key] = { login, title: v.title, at: v.at, len: v.len, auto: true };
    if (key !== S.main) S.replay.add(key); // starts on its own chat; the buttons in the chat's bar switch to live
    setMain(key);
  }
  // Put a past broadcast on screen: as the main stream, or small, in the side panel.
  function playVod(login, v, main) {
    const key = "vod:" + v.id;
    vodMeta[key] = { login, title: v.title, at: v.at, len: v.len };
    vodFor = null;
    vodPlay = "";
    if (main === true || !S.main) {
      if (key === S.main) drawVods(); // it's up already: only the list closes
      return setMain(key);
    }
    if (streams().includes(key)) return drawVods();
    const opened = !S.sideOpen;
    S.sideOpen = true;
    addSide(key);
    if (opened) apply(true);
    showRow(key);
  }
  // One picked from the list: starts on its own chat too, unless it's already up (then
  // whichever chat you had it on stays).
  function pickVod(v, main) {
    const key = "vod:" + v.id;
    if (!streams().includes(key)) S.replay.add(key);
    playVod(vodFor, v, main);
  }
  function drawVods() {
    const box = root.querySelector(".tbc-dash__vods");
    box.hidden = !vodFor;
    if (!vodFor) return;
    box.style.left = root.querySelector(".tbc-dash__rail").getBoundingClientRect().right + 8 + "px";
    const list = vodLists[vodFor] || {};
    const head = make("div", "tbc-dash__vodhead");
    const pic = picOf(vodFor);
    if (pic) {
      const img = make("img", "tbc-dash__pinpic");
      img.alt = "";
      img.src = pic;
      grayPic(img, vodFor);
      head.append(img);
    }
    const title = make("span", "tbc-dash__picktext");
    title.append(make("b", "tbc-dash__nm", nameOf(vodFor)), make("span", "", "Library"));
    const x = make("button", "tbc-dash__x", "×");
    x.type = "button";
    x.title = "Close the list";
    x.addEventListener("click", () => openVods(vodFor));
    head.append(title, x);
    const rows = make("div", "tbc-dash__vodrows");
    if (!list.items) rows.append(make("div", "tbc-dash__vodnote", list.failed ? "Couldn't get the list from Twitch. Close this and open it again to retry." : "Finding past broadcasts…"));
    else if (!list.items.length) rows.append(make("div", "tbc-dash__vodnote", `${nameOf(vodFor)} has no past broadcasts saved on Twitch.`));
    else {
      // The same as a channel's row in the list beside it (the owner, 2026-12-27): a click plays it
      // as the main stream, the right part pops up its small video above the name (again:
      // closes it), and the icon in the corner is Twitch in a new tab.
      rows.append(make("div", "tbc-dash__vodnote", "Click one to play it as the main stream."));
      for (const v of list.items) {
        const row = make("div", "tbc-dash__vod");
        row.dataset.id = v.id;
        row.tabIndex = 0;
        row.setAttribute("role", "button");
        row.setAttribute("aria-label", `${v.title || "Past broadcast"}, ${day(v.at)}: play as the main stream`);
        const thumb = make("span", "tbc-dash__vodthumb");
        if (v.thumb) {
          const img = make("img");
          img.alt = "";
          img.loading = "lazy";
          img.src = v.thumb;
          thumb.append(img);
        }
        if (v.len) thumb.append(make("i", "", long(v.len)));
        const text = make("span", "tbc-dash__picktext");
        text.append(make("b", "", v.title || "Past broadcast"), make("span", "", [day(v.at), v.game, v.views && `${viewers(v.views)} views`].filter(Boolean).join(" · ")));
        const key = "vod:" + v.id;
        row.append(thumb, text);
        const inRow = (el, go) => {
          el.addEventListener("click", (e) => {
            e.stopPropagation();
            if (e.detail < 2) go(); // a double-click counts once
          });
          row.append(el);
        };
        if (key !== S.main && key !== S.two) { // (a big stream already: the whole row is the one button)
          const up = S.side.includes(key);
          const says = up ? "Close" : "Quick view";
          const pop = make("button", "tbc-dash__pinpop");
          pop.type = "button";
          pop.append(make("span", "", says));
          pop.setAttribute("aria-label", `${says}: ${v.title || "Past broadcast"}`);
          pop.setAttribute("aria-pressed", String(up));
          inRow(pop, () => (up ? dropSide(key) : pickVod(v, false)));
        }
        inRow(iconButton("tbc-dash__vodact", ICON.tabS, "Open in new tab"), () => window.open(`https://www.twitch.tv/videos/${v.id}`, "_blank", "noopener"));
        row.addEventListener("click", () => pickVod(v, true));
        row.addEventListener("keydown", (e) => {
          if (e.target !== row || (e.key !== "Enter" && e.key !== " ")) return;
          e.preventDefault();
          pickVod(v, true);
        });
        rows.append(row);
      }
    }
    const at = box.querySelector(".tbc-dash__vodrows")?.scrollTop || 0;
    box.replaceChildren(head, rows);
    rows.scrollTop = at;
  }

  // ===== Drag a small video onto the main one ==========================================
  // Press on a small video and move: a small tag with its name follows the mouse and the main
  // stream lights up. Let go over the main stream and the two swap: the one you were watching
  // goes to the side panel, silent. Let go over another small video and those two trade places.
  // The whole window is listened to while you drag, not only the bar or picture you pressed:
  // that can be redrawn or lose the mouse mid-drag, and then it never heard you let go and the
  // tag stayed on screen (the owner, 2026-12-22). If letting go is missed altogether (outside the
  // window, say), the next move without the button down ends it where the mouse last was.

  function dragToMain(handle, login) {
    let drag = null;
    const overMain = (e) => {
      const r = (tiles.get(S.main) || root.querySelector(".tbc-dash__none")).getBoundingClientRect(); // (or the empty big spot)
      return !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    };
    // Over another small video: which one (-1: none).
    const swap = () => root.querySelector(".tbc-dash__swap");
    const overOther = (e) => (!S.side.includes(login) ? -1 : S.side.findIndex((k) => {
      const r = k !== login && tiles.get(k)?.getBoundingClientRect();
      return r && r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    }));
    handle.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest("button") || login === S.main) return;
      if (drag) end(drag.last, false);
      try {
        handle.setPointerCapture(e.pointerId);
      } catch {} // already let go
      const ears = new AbortController();
      const on = (type, does) => window.addEventListener(type, (ev) => ev.pointerId === drag?.id && does(ev), { capture: true, signal: ears.signal });
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e, ghost: null, ears };
      on("pointermove", move);
      on("pointerup", (ev) => end(ev, true));
      on("pointercancel", (ev) => end(ev, false));
    });
    const move = (e) => {
      if (!root) return end(e, false);
      if (!(e.buttons & 1)) return end(drag.last, true);
      drag.last = e;
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
        drag.ghost = make("div", "tbc-dash__ghost", nameOf(login));
        root.append(drag.ghost);
        dragging(true);
        root.classList.add("tbc-dash--dropping");
        tiles.get(login)?.classList.add("tbc-dash__tile--lifted");
      }
      drag.ghost.style.left = e.clientX + "px";
      drag.ghost.style.top = e.clientY + "px";
      root.querySelector(".tbc-dash__drop").classList.toggle("tbc-dash__drop--over", overMain(e));
      // The place to drop it: the one under the mouse. With just two, the other one all along.
      const other = overOther(e);
      swap().dataset.i = other >= 0 ? other : S.side.length === 2 && S.side.includes(login) ? 1 - S.side.indexOf(login) : "";
      swap().classList.toggle("tbc-dash__drop--over", other >= 0);
    };
    const end = (e, drop) => {
      if (!drag) return;
      drag.ears.abort();
      if (!root) return void (drag = null); // the dashboard was closed mid-drag
      const lifted = !!drag.ghost;
      const other = lifted && drop ? overOther(e) : -1;
      drag.ghost?.remove();
      drag = null;
      if (!lifted) return;
      draggedAt = Date.now();
      dragging(false);
      root.classList.remove("tbc-dash--dropping");
      root.querySelector(".tbc-dash__drop").classList.remove("tbc-dash__drop--over");
      swap().classList.remove("tbc-dash__drop--over");
      tiles.get(login)?.classList.remove("tbc-dash__tile--lifted");
      if (drop && !streams().includes(login)) return; // it left while you were dragging it
      if (drop && overMain(e)) setMain(login);
      else if (other >= 0) {
        const mine = S.side.indexOf(login);
        [S.side[mine], S.side[other]] = [S.side[other], S.side[mine]];
        draw();
      }
    };
  }

  // ===== Drag the main stream to the side panel ========================================
  // The other way round (the owner, 2026-12-24): take the main stream by its picture or its name bar
  // and pull it over. The side panel opens while you do and says it'll take it; let go there and
  // it moves in as a small video (stepAside). Its picture is a page
  // of its own, on Twitch like this one, so the mouse is followed in there too; its own buttons
  // and timeline are left alone.
  // (The second featured stream's name bar can go both ways: dragToMain follows it too, and its
  // tag sits exactly on this one.)
  const NOT_PULLED = 'button, a, input, textarea, select, [role="button"], [role="slider"], [role="menu"], [role="dialog"], .player-controls';
  function dragAside(t, login) {
    const frame = t.querySelector(".tbc-dash__player");
    const head = t.querySelector(".tbc-dash__head");
    let drag = null;
    const pic = (e) => e.view !== window || (!!t.tbcOwn && !!OWN.box()?.contains(e.target)); // taken by its picture, not by its name bar
    const at = (e) => { // where the mouse is on this page
      if (e.view === window) return { x: e.clientX, y: e.clientY };
      const r = frame.getBoundingClientRect();
      return { x: r.left + e.clientX, y: r.top + e.clientY };
    };
    const overSide = (p) => {
      const bar = root.querySelector(".tbc-dash__sidebar").getBoundingClientRect();
      const stage = root.querySelector(".tbc-dash__stage").getBoundingClientRect();
      return bar.width > 0 && p.x >= bar.left && p.x <= bar.right && p.y >= stage.top && p.y <= stage.bottom;
    };
    const down = (e) => {
      if (!root || !S || e.button !== 0 || !featured(login) || e.target.closest?.(pic(e) ? NOT_PULLED : "button, a, input")) return; // (the dashboard is a dialog itself)
      if (e.view !== window && t.classList.contains("tbc-dash__tile--below")) return; // reading the page under the video
      if (drag) end(false);
      if (!pic(e)) try {
        head.setPointerCapture(e.pointerId); // from the name bar the mouse goes right over the picture, which would keep it
      } catch {} // already let go
      const ears = new AbortController();
      drag = { id: e.pointerId, from: at(e), last: at(e), ghost: null, ears };
      for (const w of new Set([window, e.view])) {
        const on = (type, does) => w.addEventListener(type, (ev) => ev.pointerId === drag?.id && does(ev), { capture: true, signal: ears.signal });
        on("pointermove", move);
        on("pointerup", (ev) => {
          drag.last = at(ev);
          end(true);
        });
        on("pointercancel", () => end(false));
        // (Not the browser's own dragging of pictures, or marking of words.)
        for (const type of ["dragstart", "selectstart"]) w.addEventListener(type, (ev) => ev.preventDefault(), { capture: true, signal: ears.signal });
      }
    };
    const move = (e) => {
      if (!root) return end(false);
      if (!(e.buttons & 1)) return end(true); // let go outside the window
      const p = (drag.last = at(e));
      if (!drag.ghost) {
        if (Math.hypot(p.x - drag.from.x, p.y - drag.from.y) < 8) return;
        drag.ghost = make("div", "tbc-dash__ghost", nameOf(login));
        root.append(drag.ghost);
        dragging(true);
        root.classList.add("tbc-dash--side", "tbc-dash--docking");
        t.classList.add("tbc-dash__tile--lifted");
      }
      drag.ghost.style.left = p.x + "px";
      drag.ghost.style.top = p.y + "px";
      root.querySelector(".tbc-dash__dock").classList.toggle("tbc-dash__dock--over", overSide(p));
    };
    const end = (drop) => {
      if (!drag) return;
      const { ears, ghost, last: p } = drag;
      drag = null;
      ears.abort();
      ghost?.remove();
      if (!root || !ghost) return; // closed mid-drag, or only a click
      draggedAt = Date.now();
      const over = drop && overSide(p);
      dragging(false);
      root.classList.remove("tbc-dash--docking");
      root.querySelector(".tbc-dash__dock").classList.remove("tbc-dash__dock--over");
      t.classList.remove("tbc-dash__tile--lifted");
      if (over && featured(login)) stepAside(login);
      else draw(); // the side panel goes back to how it was
    };
    head.addEventListener("pointerdown", down);
    t.tbcPull = down; // (in this page's own player: below)
    frame.addEventListener("load", () => {
      try {
        frame.contentWindow.addEventListener("pointerdown", down, true);
      } catch {} // not a page we can follow the mouse in: the name bar still works
    });
  }

  if (OWN) window.addEventListener("pointerdown", (e) => ownUp() && OWN.box()?.contains(e.target) && tiles.get(S.main).tbcPull?.(e), true);

  // ===== Redeems ========================================================================
  // The main stream's channel points rewards, your starred ones first. A click opens the
  // reward in that stream's chat (splitframes.js, inside the chat frame, does it and says
  // how it went); the Redeem press there stays yours.

  let starred = {}; // channel -> [reward titles], the same stars as Twitch's rewards menu (rewardsearch.js)
  const rewardLists = {}; // channel -> { at, items: [{ title, cost, color, img }] | null, failed }
  let redeemSay = ""; // the last thing to tell you, shown at the top of the panel
  let sayIn = "redeems"; // which module says it: "redeems", "emotes" or "texts"
  let redeemAsk = 0;
  const twitchPic = (u) => (/^https:\/\/[a-z0-9.-]+\.(jtvnw\.net|twitch\.tv)\//.test(u || "") ? u : "");
  // They come from Twitch's own channel points menu (rewardlist.js). Seen in the last ten
  // minutes: that's them. Otherwise the stream's chat here is asked to look in the menu, unseen;
  // what was seen earlier today shows meanwhile.
  function loadRewards(channel) {
    const had = rewardLists[channel];
    if (had && Date.now() - had.at < (had.failed ? 30000 : 10 * 60 * 1000)) return;
    const mine = (rewardLists[channel] = { at: Date.now(), items: had?.items || null, failed: false });
    if (test?.rewards) {
      return void test.rewards(channel)
        .then((items) => (mine.items = items), () => (mine.failed = true))
        .finally(() => root && drawRedeems());
    }
    const none = () => {
      if (rewardLists[channel] !== mine || mine.items) return;
      mine.failed = true; // (a chat still loading, say: looked in again in half a minute)
      if (root) drawRedeems();
      setTimeout(() => root && drawRedeems(), 31000);
    };
    tbcRewards(channel).then((seen) => {
      if (seen && rewardLists[channel] === mine) {
        mine.items = seen.items;
        if (root) drawRedeems();
      }
      if (seen && Date.now() - seen.at < 10 * 60 * 1000) return;
      rewardsAsk(channel);
      setTimeout(none, 6000);
    }).catch(none);
  }
  let rewardsHeld = null; // what you were typing in here while the menu was looked in
  function rewardsAsk(channel) {
    const frame = chatFrame(channel);
    if (!frame) return;
    rewardsHeld = document.activeElement !== frame && document.activeElement !== document.body ? document.activeElement : null;
    try {
      frame.contentWindow.postMessage({ tbcDashRewards: { id: Date.now() } }, new URL(frame.src, location.href).origin);
    } catch {}
  }
  window.addEventListener("message", (e) => {
    if (!root || !e.data?.tbcDashRewardsDone || e.origin !== location.origin) return;
    // (Twitch's menu takes the keyboard as it opens.)
    if (rewardsHeld?.isConnected && document.activeElement?.contentWindow === e.source) rewardsHeld.focus({ preventScroll: true });
    rewardsHeld = null;
  });
  // The menu was seen, here or on any page of Twitch.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.rewardsSeen) return;
    for (const [channel, r] of Object.entries(changes.rewardsSeen.newValue || {})) {
      if (r.at > (rewardLists[channel]?.at || 0) || rewardLists[channel]?.failed || (rewardLists[channel] && !rewardLists[channel].items)) {
        rewardLists[channel] = { at: r.at, items: r.items, failed: false };
      }
    }
    if (root) drawRedeems();
  });
  function toggleStar(channel, title) {
    const had = Array.isArray(starred[channel]) ? starred[channel] : [];
    const next = had.includes(title) ? had.filter((t) => t !== title) : had.length >= 20 ? had : [...had, title];
    if (next === had) {
      sayIn = "redeems";
      redeemSay = "That's 20 starred here already. Take one off first.";
      return drawRedeems();
    }
    const all = { ...starred };
    if (next.length) all[channel] = next;
    else delete all[channel];
    starred = all;
    try {
      chrome.storage.local.set({ starredRewards: all });
    } catch {}
    drawRedeems();
  }
  // Open a reward in the stream's chat. The chat is opened (or unfolded) first if it has to be.
  function openReward(channel, title) {
    if (channel !== chanOf(S.main)) return;
    liveChat(channel);
    const had = chatFrame(channel);
    if (!S.chatOpen.includes(channel)) S.chatOpen = [channel, ...S.chatOpen];
    S.chatFold.delete(channel);
    sayIn = "redeems";
    redeemSay = `Opening "${title}" in ${nameOf(channel)}'s chat…`;
    draw();
    const frame = panels.get(channel)?.querySelector("iframe");
    if (!frame) return;
    const id = ++redeemAsk;
    const send = () => {
      try {
        frame.contentWindow.postMessage({ tbcDashReward: { id, title } }, new URL(frame.src, location.href).origin);
      } catch {}
    };
    if (had) send();
    else frame.addEventListener("load", () => setTimeout(send, 1500), { once: true }); // a chat that just opened: let it settle
    setTimeout(() => {
      if (!root || id !== redeemAsk || !redeemSay.startsWith("Opening")) return;
      redeemSay = "The chat didn't answer. Open channel points in the chat yourself.";
      drawRedeems();
    }, had ? 6000 : 14000);
  }
  window.addEventListener("message", (e) => {
    const d = e.data?.tbcDashRewardDone;
    if (!root || !d || d.id !== redeemAsk) return;
    if (![...panels.values()].some((p) => p.querySelector("iframe")?.contentWindow === e.source)) return;
    redeemSay = String(d.say || "").slice(0, 200);
    drawRedeems();
  });
  // The panel's fixed top (whose rewards, the search box, what it last said) is made once,
  // so typing in the box is never interrupted; only the tiles under it are redrawn.
  let redeemFind = "";
  // kind: "redeems", "emotes" or "texts", the three modules made here. Only the last has tabs.
  function redeemsBody(kind) {
    const box = make("div", "tbc-dash__chat tbc-dash__redeems");
    box.dataset.kind = kind;
    const say = make("div", "tbc-dash__redeemsay");
    say.hidden = true;
    if (kind === "emotes") {
      const emoteBox = make("div", "tbc-dash__redeemlist tbc-dash__emotes");
      // Channels further down fill in as you scroll to them.
      emoteBox.addEventListener("scroll", () => emotesNear(emoteBox), { passive: true });
      box.append(say, emoteBox);
      return box;
    }
    if (kind === "texts") return textsBody(box, say);
    const find = make("input", "tbc-dash__redeemfind");
    find.type = "search";
    find.placeholder = "Search rewards";
    find.setAttribute("aria-label", "Search rewards");
    find.autocomplete = "off";
    find.spellcheck = false;
    find.value = redeemFind;
    find.addEventListener("input", () => {
      redeemFind = find.value;
      drawRedeems();
    });
    find.addEventListener("keydown", (e) => {
      e.stopPropagation(); // Twitch's own keyboard shortcuts mustn't fire while typing
      if (e.key !== "Escape" || !find.value) return;
      find.value = redeemFind = "";
      drawRedeems();
    });
    box.append(make("div", "tbc-dash__redeemwho"), find, say, make("div", "tbc-dash__redeemlist tbc-dash__rewards"));
    return box;
  }
  function textsBody(box, say) {
    // Two tabs across the top: Text (your preset texts) and Commands (your chat commands,
    // shout out and gift a sub). They stay together (the owner, 2026-12-24).
    const tabs = make("div", "tbc-dash__rtabs");
    tabs.setAttribute("role", "tablist");
    for (const [key, label] of [["text", "Text"], ["commands", "Commands"]]) {
      const t = make("button", "tbc-dash__rtab", label);
      t.type = "button";
      t.dataset.tab = key;
      t.setAttribute("role", "tab");
      t.addEventListener("click", () => {
        if (S.rtab === key) return;
        S.rtab = key;
        redeemSay = "";
        draw();
      });
      tabs.append(t);
    }
    // Commands: the StreamSpace panel's Chat tools on their own (your commands for this
    // stream, shout out, gift a sub), told the main stream like the other panel pages. The
    // page is only loaded once the tab is first opened.
    const cmds = make("iframe", "tbc-dash__hub tbc-dash__cmdsframe");
    cmds.title = "Chat commands";
    cmds.hidden = true;
    cmds.addEventListener("load", () => {
      hubTold.delete(cmds);
      hubTell();
    });
    box.append(tabs, say, make("div", "tbc-dash__redeemlist tbc-dash__texts"), cmds);
    return box;
  }
  // Redeems, Emotes, and Text and commands: whichever of them are open.
  function drawRedeems() {
    for (const box of root?.querySelectorAll(".tbc-dash__redeems") || []) {
      const kind = box.dataset.kind;
      const say = box.querySelector(".tbc-dash__redeemsay");
      say.textContent = redeemSay;
      say.hidden = !redeemSay || sayIn !== kind;
      if (kind === "emotes") drawEmotes(box.querySelector(".tbc-dash__emotes"), chanOf(S.main || ""));
      else if (kind === "texts") drawTextTabs(box);
      else drawRewards(box);
    }
  }
  function drawTextTabs(box) {
    const commands = S.rtab === "commands";
    for (const t of box.querySelectorAll(".tbc-dash__rtab")) {
      const isOn = t.dataset.tab === S.rtab;
      t.classList.toggle("tbc-dash__rtab--on", isOn);
      t.setAttribute("aria-selected", String(isOn));
    }
    box.querySelector(".tbc-dash__texts").hidden = commands;
    const cmds = box.querySelector(".tbc-dash__cmdsframe");
    cmds.hidden = !commands;
    if (commands && !cmds.src) {
      try {
        cmds.src = test?.hub ? test.hub("chattools") : chrome.runtime.getURL("hub.html?module=messages&dash=1&part=chattools");
      } catch {} // the extension was reloaded under this page
    }
    if (!commands) drawTexts(box.querySelector(".tbc-dash__texts"));
  }
  function drawRewards(box) {
    const channel = chanOf(S.main || "");
    box.querySelector(".tbc-dash__redeemwho").textContent = channel ? `${nameOf(channel)}'s rewards` : "Rewards";
    const parts = [];
    const note = (text) => parts.push(make("div", "tbc-dash__vodnote", text));
    if (!channel) note("Pick a stream to see its rewards.");
    else {
      loadRewards(channel);
      const list = rewardLists[channel] || {};
      const stars = Array.isArray(starred[channel]) ? starred[channel] : [];
      if (!list.items) note(list.failed ? `Open the channel points menu under ${nameOf(channel)}'s chat once, and the rewards show here.` : "Finding rewards…");
      else if (!list.items.length) note("This channel has no rewards of its own.");
      else {
        // One reward, drawn like Twitch's own: a colored square with its picture and its
        // cost, the name under it. The star sits in the square's corner.
        const tile = (r) => {
          const b = make("div", "tbc-dash__redeem");
          b.dataset.title = r.title;
          b.tabIndex = 0;
          b.setAttribute("role", "button");
          b.setAttribute("aria-label", `${r.title}, ${r.cost} points: open it in chat`);
          b.title = r.title;
          const pic = make("span", "tbc-dash__redeempic");
          if (r.color) pic.style.background = r.color;
          if (r.img) {
            const img = make("img");
            img.alt = "";
            img.loading = "lazy";
            img.src = r.img;
            pic.append(img);
          } else pic.insertAdjacentHTML("beforeend", ICON.points);
          const cost = make("span", "tbc-dash__redeemcost");
          cost.innerHTML = ICON.pointsS;
          cost.append(viewers(r.cost));
          const on = stars.includes(r.title);
          const star = iconButton(`tbc-dash__star${on ? " tbc-dash__star--on" : ""}`, ICON.starS, on ? `Unstar ${r.title}` : `Star ${r.title}: keep it at the top`);
          star.setAttribute("aria-pressed", String(on));
          star.addEventListener("click", (e) => {
            e.stopPropagation();
            toggleStar(channel, r.title);
          });
          pic.append(cost, star);
          b.append(pic, make("span", "tbc-dash__redeemname", r.title));
          const go = () => openReward(channel, r.title);
          b.addEventListener("click", go);
          b.addEventListener("keydown", (e) => {
            if (e.target !== b || (e.key !== "Enter" && e.key !== " ")) return;
            e.preventDefault();
            go();
          });
          return b;
        };
        const grid = (items) => {
          const g = make("div", "tbc-dash__redeemgrid");
          g.append(...items.map(tile));
          return g;
        };
        const want = redeemFind.trim().toLowerCase();
        const found = want ? list.items.filter((r) => r.title.toLowerCase().includes(want)) : list.items;
        const mine = found.filter((r) => stars.includes(r.title));
        const rest = found.filter((r) => !stars.includes(r.title));
        if (!found.length) note(`No reward here matches "${redeemFind.trim()}".`);
        if (mine.length) parts.push(make("div", "tbc-dash__pickgroup", "Starred"), grid(mine));
        if (rest.length) parts.push(make("div", "tbc-dash__pickgroup", mine.length ? "All the rest" : "Rewards"), grid(rest));
        if (!want && !stars.length) note("Star a reward to keep it at the top.");
      }
    }
    const listBox = box.querySelector(".tbc-dash__rewards");
    const at = listBox.scrollTop;
    listBox.replaceChildren(...parts);
    listBox.scrollTop = at;
  }

  // ===== Emotes: a module of its own ====================================================
  // Top to bottom: your favorites (the ones you pinned in Twitch's emote picker, pins.js);
  // your pinned channels, each folded shut until you open it; the stream you're on, open;
  // then every other channel you have emotes from (freqchannels.js learned which, off the
  // picker), as the picker lists them. A click puts the emote in the main stream's chat box
  // (splitframes.js, inside the chat, does it); sending stays yours.
  // A channel's emotes are a public lookup from Twitch by its name (as the rewards are):
  // nothing about you is sent. Kept an hour in memory, never saved.

  const EMOTE_PIC = "https://static-cdn.jtvnw.net/emoticons/v2/";
  let favEmotes = []; // [{ name, id }], "pinnedEmotes" in Chrome's synced storage
  let emoteChans = {}; // channel's name as the picker shows it -> its picture ("emoteChannels")
  const emoteLists = {}; // login -> { at, items: [{ name, id }] | null, failed }
  const emoteShut = {}; // section -> folded shut or not, once you've clicked it (until the page goes)
  let emoteAsk = 0;
  let emoteIn = "emotes"; // which module the last one was clicked in
  function loadEmotes(login) {
    const had = emoteLists[login];
    if (had && (Date.now() - had.at < 60 * 60 * 1000 || !had.items) && !(had.failed && Date.now() - had.at > 30000)) return;
    emoteLists[login] = { at: Date.now(), items: had?.items || null, failed: false };
    const ask = test?.emotes
      ? test.emotes(login)
      : tbcTwitch("emotes", { login }).then((l) => l || []);
    ask
      .then((items) => (emoteLists[login] = { at: Date.now(), items, failed: false }))
      .catch(() => (emoteLists[login] = { at: Date.now(), items: null, failed: true }))
      .finally(() => root && drawRedeems());
  }
  // Put an emote in the main stream's chat box. The chat is opened (or unfolded) first if it has to be.
  // (line: a whole line instead, one of your preset texts or commands.)
  function typeEmote(name, line = false) {
    const channel = chanOf(S.main || "");
    if (!channel) return;
    liveChat(channel);
    const had = chatFrame(channel);
    if (!S.chatOpen.includes(channel)) S.chatOpen = [channel, ...S.chatOpen];
    S.chatFold.delete(channel);
    if (!panels.has(channel) || redeemSay) {
      redeemSay = "";
      draw();
    }
    const frame = panels.get(channel)?.querySelector("iframe");
    if (!frame) return;
    const id = ++emoteAsk;
    emoteIn = line ? "texts" : "emotes";
    const send = () => {
      try {
        frame.contentWindow.postMessage(line ? { tbcDashText: { id, text: name } } : { tbcDashEmote: { id, name } }, new URL(frame.src, location.href).origin);
      } catch {}
    };
    if (had) send();
    else frame.addEventListener("load", () => setTimeout(send, 1500), { once: true }); // a chat that just opened: let it settle
  }
  window.addEventListener("message", (e) => {
    const d = e.data?.tbcDashEmoteDone;
    if (!root || !d || d.id !== emoteAsk || d.ok) return; // it went in: nothing to say
    if (![...panels.values()].some((p) => p.querySelector("iframe")?.contentWindow === e.source)) return;
    sayIn = emoteIn;
    redeemSay = String(d.say || "").slice(0, 200);
    drawRedeems();
  });
  // A command pressed in the Commands tab (the panel page there hands it over): into the main
  // stream's chat box, like an emote. Only from that tab's own page.
  window.addEventListener("message", (e) => {
    const d = e.data?.tbcDashSay;
    if (!root || !d || typeof d.text !== "string" || e.source !== root.querySelector(".tbc-dash__cmdsframe")?.contentWindow) return;
    const text = d.text.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 500);
    if (text) typeEmote(text, true);
  });

  // ----- Text and commands' Text tab: your preset texts, the same list as the speech-bubble button in
  // Twitch's chat box (phrases.js, "quickPhrases"). Click one to put it in the main stream's
  // chat box; it isn't sent until you press Enter there. Add one at the bottom, × takes one out.
  let texts = [];      // [text]
  let textPics = {};   // emote name -> picture, as phrases.js has learned them ("emoteImages")
  let textDraft = "";
  const saveTexts = () => {
    try {
      chrome.storage.local.set({ quickPhrases: texts });
    } catch {} // the extension was reloaded under this page
  };
  function drawTexts(box) {
    if (!box) return;
    // Redrawn while you type (the emotes next door filling in): the typing mark and the
    // list's scroll stay where they were.
    const was = box.querySelector(".tbc-dash__textadd textarea");
    const typing = !!was && document.activeElement === was ? [was.selectionStart, was.selectionEnd] : null;
    const at = box.querySelector(".tbc-dash__textlist")?.scrollTop || 0;
    const list = make("div", "tbc-dash__textlist");
    texts.forEach((t, i) => {
      const row = make("div", "tbc-dash__textrow");
      const b = make("button", "tbc-dash__text");
      b.type = "button";
      b.title = `Put this in ${nameOf(S.main || "") || "the main stream"}'s chat box`;
      // Emotes show as pictures where their picture is known.
      for (const word of t.split(/(\s+)/)) {
        if (textPics[word]) {
          const img = make("img", "tbc-dash__textemote");
          img.src = textPics[word];
          img.alt = img.title = word;
          b.append(img);
        } else b.append(word);
      }
      b.addEventListener("click", () => typeEmote(t, true));
      const x = make("button", "tbc-dash__textx", "×");
      x.type = "button";
      x.title = "Take this one out";
      x.setAttribute("aria-label", `Take out: ${t}`);
      x.addEventListener("click", () => {
        texts = texts.filter((_, j) => j !== i);
        saveTexts();
        drawRedeems();
      });
      row.append(b, x);
      list.append(row);
    });
    if (!texts.length) list.append(make("div", "tbc-dash__vodnote", "Things you say a lot, one click from the chat box. Add one below."));
    const add = make("form", "tbc-dash__textadd");
    const input = make("textarea"); // wraps and grows
    input.rows = 1;
    input.maxLength = 500;
    input.placeholder = "Add a text…";
    input.setAttribute("aria-label", "Add a preset text");
    input.autocomplete = "off";
    input.value = textDraft;
    input.addEventListener("input", () => (textDraft = input.value));
    input.addEventListener("keydown", (e) => e.stopPropagation()); // Twitch's own keyboard shortcuts mustn't fire while typing
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      add.requestSubmit();
    });
    const plus = make("button", "tbc-dash__textplus", "Add");
    plus.type = "submit";
    add.append(input, plus);
    add.addEventListener("submit", (e) => {
      e.preventDefault();
      const t = input.value.replace(/\s+/g, " ").trim();
      if (!t || texts.includes(t)) return;
      texts = [...texts, t];
      textDraft = "";
      saveTexts();
      drawRedeems();
      root?.querySelector(".tbc-dash__textadd textarea")?.focus();
    });
    box.replaceChildren(list, add);
    list.scrollTop = at;
    if (typing) {
      input.focus();
      input.setSelectionRange(...typing);
    }
  }
  function emoteGrid(items) {
    const g = make("div", "tbc-dash__emotegrid");
    for (const e of items) {
      const b = make("button", "tbc-dash__emote");
      b.type = "button";
      b.title = e.name;
      b.setAttribute("aria-label", `${e.name}: put it in the chat box`);
      const img = make("img");
      img.alt = "";
      img.loading = "lazy";
      img.draggable = false;
      img.src = test?.emotePic ? test.emotePic(e) : e.id ? `${EMOTE_PIC}${encodeURIComponent(e.id)}/default/dark/2.0` : twitchPic(e.src);
      b.append(img);
      b.addEventListener("click", () => typeEmote(e.name));
      g.append(b);
    }
    return g;
  }
  // One section: a name bar that folds it, and under it the emotes (asked for only once the
  // section is open and in view).
  function emoteSection(key, title, pic, shutByDefault, fill) {
    const shut = emoteShut[key] ?? shutByDefault;
    const sec = make("div", `tbc-dash__emotesec${shut ? " tbc-dash__emotesec--shut" : ""}`);
    sec.dataset.key = key;
    const head = make("button", "tbc-dash__emotehead");
    head.type = "button";
    head.setAttribute("aria-expanded", String(!shut));
    head.innerHTML = ICON.foldS;
    if (pic) {
      const img = make("img", "tbc-dash__pinpic");
      img.alt = "";
      img.draggable = false;
      img.src = pic;
      grayPic(img, key.slice(key.indexOf(":") + 1)); // the key is "pin:" or "main:" or "ch:", then the channel
      head.append(img);
    }
    head.append(make("span", "", title));
    head.addEventListener("click", () => {
      emoteShut[key] = !shut;
      drawRedeems();
    });
    sec.append(head);
    if (!shut) sec.append(fill());
    return sec;
  }
  // A channel's emotes, or a line saying where they've got to. `near`: it's in view (or
  // nearly), so ask for them now; otherwise that waits until you scroll to it.
  function channelEmotes(login, near) {
    const list = emoteLists[login];
    if (!list && !near) {
      const wait = make("div", "tbc-dash__vodnote tbc-dash__emotewait");
      wait.dataset.login = login;
      return wait;
    }
    loadEmotes(login);
    const now = emoteLists[login];
    if (!now.items) return make("div", "tbc-dash__vodnote", now.failed ? "Couldn't get these from Twitch." : "Finding emotes…");
    if (!now.items.length) return make("div", "tbc-dash__vodnote", "No emotes of their own.");
    return emoteGrid(now.items);
  }
  // The channels waiting further down the list: ask for the ones scrolled into view.
  function emotesNear(box) {
    const view = box.getBoundingClientRect();
    let any = false;
    for (const w of box.querySelectorAll(".tbc-dash__emotewait")) {
      const r = w.getBoundingClientRect();
      if (r.top > view.bottom + 200 || r.bottom < view.top - 200 || emoteLists[w.dataset.login]) continue;
      loadEmotes(w.dataset.login);
      any = true;
    }
    if (any) drawRedeems();
  }
  function drawEmotes(box, channel) {
    const parts = [];
    const group = (text) => parts.push(make("div", "tbc-dash__pickgroup", text));
    group("Favorites");
    if (favEmotes.length) parts.push(emoteGrid(favEmotes));
    else parts.push(make("div", "tbc-dash__vodnote", "Pin an emote in Twitch's emote picker (hover it and click the little pin) and it shows here."));
    if (pins.length) {
      group("Pinned channels");
      for (const p of pins) parts.push(emoteSection("pin:" + p.login, p.name, p.avatar, true, () => channelEmotes(p.login, true)));
    }
    if (channel) {
      group("This stream");
      parts.push(emoteSection("main:" + channel, nameOf(channel), picOf(channel), false, () => channelEmotes(channel, true)));
    }
    // Everyone else you have emotes from. The picker knows them by the name they show, which
    // is the channel's own name in all but a few cases (those are left out).
    const rest = Object.keys(emoteChans)
      .map((name) => ({ name, login: name.toLowerCase(), pic: twitchPic(emoteChans[name]) }))
      .filter((c) => /^[a-z0-9_]{2,25}$/.test(c.login) && c.login !== channel);
    if (rest.length) {
      group("All your channels");
      for (const c of rest) parts.push(emoteSection("ch:" + c.login, c.name, c.pic, false, () => channelEmotes(c.login, false)));
    }
    const at = box.scrollTop;
    box.replaceChildren(...parts);
    box.scrollTop = at;
    emotesNear(box);
  }

  // ===== Bookmarks ======================================================================
  // vodmarks.js, inside each stream, says what's marked there and does what it's asked.

  const markState = new Map(); // stream -> { ready, vod, jump, marks: [{ id, t, note }] }
  let markFresh = ""; // "<stream>|<id>" of the mark just made, lit up in the module
  let marked = null;  // the small notice by a stream's bookmark button: { el, login, id }
  let markedTimer = 0;
  const NOTE_MAX = 200;

  function markTell(login, what) {
    if (tiles.get(login)?.tbcOwn) return OWN.mark(what);
    const frame = tiles.get(login)?.querySelector(".tbc-dash__player");
    try {
      frame.contentWindow.postMessage({ tbcDashMark: what }, new URL(frame.src).origin);
    } catch {}
  }
  function clock(s) {
    if (s == null) return "Just now"; // Twitch hasn't said when the stream started yet
    s = Math.max(0, Math.round(s));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = String(s % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
  }

  window.addEventListener("message", (e) => {
    const now = e.data?.tbcDashMarks;
    const id = e.data?.tbcDashMarked;
    if (!root || (!now && !id)) return;
    const login = streams().find((k) => tiles.get(k)?.querySelector(".tbc-dash__player")?.contentWindow === e.source);
    if (!login) return;
    if (now && Array.isArray(now.marks)) {
      markState.set(login, now);
      drawMarks();
    }
    if (typeof id !== "string" || !id) return;
    markFresh = `${login}|${id}`;
    drawMarks();
    const box = root.querySelector(".tbc-dash__marks");
    if (box?.offsetHeight) [...box.querySelectorAll(".tbc-dash__markrow")].find((r) => r.dataset.key === id)?.scrollIntoView({ block: "nearest" });
    else showMarked(login, id);
  });

  // Typing in here isn't for Twitch's keyboard shortcuts.
  function noteBox(value) {
    const input = make("input", "tbc-dash__marknote");
    input.type = "text";
    input.maxLength = NOTE_MAX;
    input.placeholder = "Add a note";
    input.setAttribute("aria-label", "Note");
    input.autocomplete = "off";
    input.value = value;
    for (const type of ["keydown", "keyup", "keypress"]) input.addEventListener(type, (e) => e.stopPropagation());
    return input;
  }

  // With the module closed: "Marked 1:23:40" under the button you pressed, with a box for a
  // note, and Undo. It goes away by itself; what you typed is kept.
  function closeMarked(keep = true) {
    clearTimeout(markedTimer);
    if (!marked) return;
    const { el, login, id } = marked;
    marked = null;
    const note = el.querySelector("input").value.trim();
    el.remove();
    if (keep && note) markTell(login, { do: "note", id, note });
  }
  function showMarked(login, id) {
    closeMarked();
    // It pops up by the stream's buttons (the main one's are in the bottom bar).
    const button = (login === S.main && root.querySelector(".tbc-dash__barchat")) || tiles.get(login)?.querySelector(".tbc-dash__chatbtn");
    if (!button) return;
    const el = make("div", "tbc-dash__marked");
    el.setAttribute("role", "status");
    const row = make("div", "tbc-dash__markedrow");
    const undo = make("button", "tbc-dash__markundo", "Undo");
    undo.type = "button";
    undo.addEventListener("click", () => {
      closeMarked(false);
      markTell(login, { do: "remove", id });
    });
    row.append(make("b"), undo);
    const input = noteBox(markState.get(login)?.marks.find((m) => m.id === id)?.note || "");
    input.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      if (e.key === "Enter") closeMarked();
      if (e.key === "Escape") closeMarked(false);
    });
    el.append(row, input);
    const soon = () => {
      clearTimeout(markedTimer);
      markedTimer = setTimeout(() => marked?.el === el && !el.matches(":hover") && !el.contains(document.activeElement) && closeMarked(), 5000);
    };
    el.addEventListener("pointerleave", soon);
    el.addEventListener("focusout", soon);
    root.append(el);
    const r = button.getBoundingClientRect();
    el.style.left = Math.max(8, Math.min(r.right - el.offsetWidth, innerWidth - el.offsetWidth - 8)) + "px";
    const under = r.bottom + 6; // over them when they're at the bottom (theater mode)
    el.style.top = (under + el.offsetHeight + 8 > innerHeight ? r.top - el.offsetHeight - 6 : under) + "px";
    marked = { el, login, id };
    drawMarks();
    soon();
  }
  window.addEventListener("pointerdown", (e) => {
    if (marked && !marked.el.contains(e.target)) closeMarked();
  }, true);

  // Make `parent` hold these, touching only what changed: a box being typed in, or a button
  // being pressed, is never swapped out from under you.
  function keepRows(parent, list) {
    for (const c of [...parent.children]) if (!list.includes(c)) c.remove();
    list.forEach((el, i) => parent.children[i] !== el && parent.insertBefore(el, parent.children[i] || null));
  }
  const rowFor = (parent, key, build) => {
    let el = [...parent.children].find((c) => c.dataset.key === key);
    if (!el) {
      el = build();
      el.dataset.key = key;
    }
    return el;
  };

  function drawMarks() {
    if (!root || !S) return;
    drawStrips();
    if (marked) {
      const m = markState.get(marked.login)?.marks.find((k) => k.id === marked.id);
      if (m) marked.el.querySelector("b").textContent = m.t == null ? "Marked just now" : `Marked ${clock(m.t)}`;
      else closeMarked(false);
    }
    const box = root.querySelector(".tbc-dash__marks");
    if (!box) return;
    const list = streams().map((login) => {
      const sec = rowFor(box, login, () => markSection(login));
      const s = markState.get(login);
      const marks = s?.marks || [];
      sec.querySelector(".tbc-dash__name").textContent = nameOf(login) + (isVod(login) ? " · past broadcast" : "");
      sec.querySelector(".tbc-dash__markadd").disabled = !s?.ready;
      const none = sec.querySelector(".tbc-dash__vodnote");
      none.hidden = !!marks.length;
      none.textContent = s?.ready ? "Nothing marked yet." : "You can mark this once it's playing.";
      const rows = sec.querySelector(".tbc-dash__markrows");
      keepRows(rows, marks.map((m) => {
        const row = rowFor(rows, m.id, () => markRow(login, m.id));
        const time = row.querySelector(".tbc-dash__marktime");
        time.textContent = clock(m.t);
        time.disabled = !s.jump || m.t == null;
        time.title = time.disabled ? "It will be on this stream's past broadcast too" : `Jump to ${clock(m.t)}`;
        const note = row.querySelector("input");
        if (note !== document.activeElement && note.value !== m.note) note.value = m.note;
        row.classList.toggle("tbc-dash__markrow--new", markFresh === `${login}|${m.id}`);
        return row;
      }));
      return sec;
    });
    keepRows(box, list.length ? list : [rowFor(box, "", () => make("div", "tbc-dash__vodnote", "Pick a stream to bookmark it."))]);
  }
  function markSection(login) {
    const sec = make("div", "tbc-dash__marksec");
    const head = make("div", "tbc-dash__markhead");
    const add = make("button", "tbc-dash__markadd");
    add.type = "button";
    add.innerHTML = ICON.markS;
    add.append("Mark now");
    add.title = isVod(login) ? "Bookmark where the video is" : "Bookmark this moment, 5 seconds back";
    add.addEventListener("click", () => markTell(login, { do: "add" }));
    head.append(make("span", "tbc-dash__name"), add);
    sec.append(head, make("div", "tbc-dash__vodnote"), make("div", "tbc-dash__markrows"));
    return sec;
  }
  function markRow(login, id) {
    const row = make("div", "tbc-dash__markrow");
    const time = make("button", "tbc-dash__marktime");
    time.type = "button";
    time.addEventListener("click", () => markTell(login, { do: "jump", id }));
    const note = noteBox("");
    note.addEventListener("change", () => markTell(login, { do: "note", id, note: note.value }));
    note.addEventListener("keydown", (e) => e.key === "Enter" && !e.isComposing && note.blur());
    row.append(time, note);
    for (const by of [-1, 1]) {
      const b = make("button", "tbc-dash__ibtn", by > 0 ? "+" : "\u2212");
      b.type = "button";
      b.title = `Move it 1 second ${by > 0 ? "later" : "earlier"} (hold Shift for 5)`;
      b.setAttribute("aria-label", b.title);
      b.addEventListener("click", (e) => markTell(login, { do: "nudge", id, by: e.shiftKey ? by * 5 : by }));
      row.append(b);
    }
    const x = make("button", "tbc-dash__x", "×");
    x.type = "button";
    x.title = "Delete this bookmark";
    x.setAttribute("aria-label", x.title);
    x.addEventListener("click", () => markTell(login, { do: "remove", id }));
    row.append(x);
    return row;
  }

  // ===== The strip under a past broadcast ==============================================
  // Under a featured past broadcast's video, for moving through it exactly (the owner, 2026-12-23:
  // like Twitch's clip editor). Two lines. The upper one is the whole broadcast: hills where
  // chat was busy (chathills.js), your bookmarks as small marks, and a lighter
  // stretch for what the lower line shows. The lower one is that stretch close up, with the
  // moment the video is at standing in its middle: drag it (or scroll, or the arrow keys) and
  // the video follows; drag a flag there to put that bookmark somewhere else. Beside them:
  // the time, steps of 1 and 5 seconds, a button that marks this moment, and how much the
  // lower line shows. It's part of Bookmarks (vodmarks.js in the video's page does the moving).

  const stripSpan = 120; // seconds the lower line shows
  const clocks = new Map();   // past broadcast -> { t, at, moving, hold, want }: where its video is
  const strips = new WeakMap(); // a stream's card -> its strip { el, login, scrub, freeze, flagAt }
  const stripSend = new Map();  // past broadcast -> { timer, what, last }: what its video is asked next

  // Clips (the owner, 2026-12-26: drag across parts of the timeline, make clips of them).
  // The Clip button turns the lower line into a small clip editor: it stands still, a drag
  // across it picks a part (as many as you like), a drag on a part's end changes it (then the
  // arrow keys move that end a tenth of a second, Shift: a second), a drag in its middle moves
  // it, and the video shows the moment you're at. Scrolling moves along the broadcast, a click
  // goes there. The arrow opens a pop-up that makes each part a clip on Twitch, 5 to 60
  // seconds, and then has its link and Twitch's other options (makeclip.js: Twitch's official way, for the streamer and their editors).
  // A strip's `clip` is { view: where the line begins, sel: [{ a, b }], drag } while it's on.
  const CLIP_LEAST = 5; // seconds: Twitch's limits
  const CLIP_MOST = 60;
  const clipMaker = test ? test.clip : tbcMakeClip;

  const vodLen = (key) => markState.get(key)?.d || vodMeta[key]?.len || 0;
  function clockSet(key, t) {
    const now = performance.now();
    const c = clocks.get(key);
    if (c?.hold > now && Math.abs(t - c.want) > 1.5) return; // from before it was sent somewhere else
    clocks.set(key, { t, at: now, moving: !!c && t > c.t && t - c.t < 2 });
  }
  // Where the video is right now: what it last said, plus the moment since if it's playing.
  function vodNow(key) {
    const c = clocks.get(key);
    if (!c) return 0;
    const going = c.moving && !markState.get(key)?.paused;
    return c.t + (going ? Math.min(0.75, (performance.now() - c.at) / 1000) : 0);
  }
  // Asked of the video at most eight times a second; the last thing asked always gets through.
  function stripTell(key, what) {
    let q = stripSend.get(key);
    if (!q) stripSend.set(key, (q = { timer: 0, what: null, last: 0 }));
    q.what = what;
    if (q.timer) return;
    q.timer = setTimeout(() => {
      q.timer = 0;
      q.last = performance.now();
      if (root && tiles.has(key)) markTell(key, q.what);
    }, Math.max(0, 120 - (performance.now() - q.last)));
  }
  function stripSeek(key, t) {
    const d = vodLen(key);
    t = Math.round(Math.max(0, Math.min(d ? d - 0.1 : t, t)) * 10) / 10;
    const now = performance.now();
    clocks.set(key, { t, at: now, moving: false, hold: now + 700, want: t });
    stripTell(key, { do: "seek", t });
    return t;
  }

  function stripBuild(t, login) {
    const el = make("div", "tbc-dash__strip");
    const st = { el, login, scrub: null, freeze: null, flagAt: null, clip: null, picked: [], saving: null, say: "", sayTimer: 0 };
    const left = make("div", "tbc-dash__stripleft");
    const time = make("div", "tbc-dash__striptime");
    time.append(make("b"), make("span"));
    const steps = make("div", "tbc-dash__stripsteps");
    for (const by of [-5, -1, 1, 5]) {
      const b = make("button", "tbc-dash__stripstep", (by > 0 ? "+" : "\u2212") + Math.abs(by));
      b.type = "button";
      b.title = `${Math.abs(by)} second${Math.abs(by) > 1 ? "s" : ""} ${by > 0 ? "on" : "back"}`;
      b.setAttribute("aria-label", b.title);
      b.addEventListener("click", () => {
        clipShow(st, stripSeek(login, vodNow(login) + by));
        stripDraw(st);
      });
      steps.append(b);
    }
    left.append(time, steps);

    const tracks = make("div", "tbc-dash__striptracks");
    const all = make("div", "tbc-dash__stripall");
    all.title = "The whole broadcast. Click or drag to go there.";
    all.append(make("canvas"), make("div", "tbc-dash__stripwin"), make("div", "tbc-dash__clips"), make("div", "tbc-dash__stripflags"), make("i", "tbc-dash__stripnow"));
    const tape = make("div", "tbc-dash__striptape");
    tape.tabIndex = 0;
    tape.setAttribute("role", "slider");
    tape.setAttribute("aria-label", `Where ${nameOf(login)}'s video is`);
    tape.title = "Drag or scroll to move through the video exactly; the arrow keys move a second (Shift: five). Drag a bookmark to move it.";
    tape.append(make("canvas"), make("div", "tbc-dash__clips"), make("div", "tbc-dash__stripflags"), make("i", "tbc-dash__stripnow"), make("div", "tbc-dash__clipsay"));
    tape.lastChild.setAttribute("role", "status");
    tracks.append(all, tape);

    const right = make("div", "tbc-dash__stripright");
    const mark = make("button", "tbc-dash__stripmark");
    mark.type = "button";
    mark.innerHTML = ICON.markF; // (icons only, with a tip on hover: the owner, 2026-12-26)
    mark.title = "Bookmark this moment";
    mark.setAttribute("aria-label", mark.title);
    mark.addEventListener("click", () => markTell(login, { do: "add" }));
    // On by half a minute (the owner, 2026-12-28; it was a button for how much the lower line shows).
    const ahead = make("button", "tbc-dash__stripahead");
    ahead.type = "button";
    ahead.innerHTML = ICON.aheadF;
    ahead.title = "Skip ahead 30 seconds";
    ahead.setAttribute("aria-label", ahead.title);
    ahead.addEventListener("click", () => {
      clipShow(st, stripSeek(login, vodNow(login) + 30));
      stripDraw(st);
    });
    const save = make("button", "tbc-dash__stripmark tbc-dash__clipsave");
    save.type = "button";
    save.addEventListener("click", () => clipOpen(st));
    const cut = make("button", "tbc-dash__stripstep tbc-dash__clipbtn");
    cut.type = "button";
    cut.hidden = !clipMaker;
    cut.addEventListener("click", () => {
      st.clip = st.clip ? null : { view: vodNow(login) - stripSpan / 2, sel: st.picked, drag: null }; // (what was picked is still there after Done)
      clipSay(st, "");
      stripDraw(st);
    });
    const icons = make("div", "tbc-dash__stripicons");
    icons.append(mark, save, cut);
    right.append(icons, ahead);
    // While clipping: the start and the end of the part you last touched, each with buttons
    // that move it 5 or 10 seconds (the owner, 2026-12-26), as in Twitch's clip window (cliptrim.js).
    const edges = make("div", "tbc-dash__clipedges");
    for (const end of ["a", "b"]) {
      const side = make("div", "tbc-dash__clipside");
      const word = end === "a" ? "Start" : "End";
      const jump = (by) => {
        const b = make("button", "tbc-dash__stripstep tbc-dash__jump");
        b.innerHTML = arrows(by);
        b.type = "button";
        b.dataset.jump = end;
        b.dataset.by = by;
        b.title = `${word} this part ${Math.abs(by)} seconds ${by > 0 ? "later" : "earlier"}`;
        b.setAttribute("aria-label", b.title);
        b.addEventListener("click", () => {
          const s = clipPicked(st);
          if (!s) return;
          clipShow(st, stripSeek(login, clipEnd(login, s, end, s[end] + by)));
          stripDraw(st);
        });
        return b;
      };
      const at = make("b");
      at.dataset.at = end;
      side.append(make("span", null, word), jump(-10), jump(-5), at, jump(5), jump(10));
      edges.append(side);
    }
    el.append(left, tracks, right, edges);

    // The whole broadcast: press or drag, and the video goes where the mouse is. Right by a
    // flag, it goes exactly to that bookmark.
    const allAt = (e) => {
      const r = all.getBoundingClientRect();
      const d = vodLen(login);
      const near = (markState.get(login)?.marks || []).find((m) => Math.abs((m.t / d) * r.width - (e.clientX - r.left)) < 6);
      return near ? near.t : (Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * d);
    };
    all.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || !vodLen(login)) return;
      e.preventDefault();
      try {
        all.setPointerCapture(e.pointerId);
      } catch {}
      clipShow(st, (st.scrub = stripSeek(login, allAt(e))));
      stripDraw(st);
    });
    all.addEventListener("pointermove", (e) => {
      if (st.scrub == null || !all.hasPointerCapture(e.pointerId)) return;
      clipShow(st, (st.scrub = stripSeek(login, allAt(e))));
      stripDraw(st);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) all.addEventListener(type, () => {
      st.scrub = null;
    });

    // Close up: drag the line itself and the video follows; drag a flag and that bookmark
    // moves (the line holds still meanwhile, and the video shows where the flag is).
    let press = null; // { x, t, id, was, moved }
    const perPx = () => stripSpan / Math.max(1, tape.clientWidth);
    tape.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || !vodLen(login)) return;
      if (st.clip) return clipDown(st, tape, e);
      e.preventDefault();
      tape.focus({ preventScroll: true });
      try {
        tape.setPointerCapture(e.pointerId);
      } catch {}
      const flag = e.target.closest(".tbc-dash__stripflag");
      const t = vodNow(login);
      press = { x: e.clientX, t, id: flag?.dataset.id || "", was: Number(flag?.dataset.t), moved: false };
      if (flag) st.freeze = t - stripSpan / 2;
    });
    tape.addEventListener("pointermove", (e) => {
      if (st.clip?.drag && tape.hasPointerCapture(e.pointerId)) return clipMove(st, tape, e.clientX);
      if (!press || !tape.hasPointerCapture(e.pointerId)) return;
      const dx = e.clientX - press.x;
      if (!press.moved && Math.abs(dx) < 4) return;
      press.moved = true;
      tape.classList.add("tbc-dash__striptape--drag");
      const d = vodLen(login);
      if (press.id) {
        const at = Math.round(Math.max(0, Math.min(d, press.was + dx * perPx())) * 10) / 10;
        st.flagAt = { id: press.id, t: at };
        const now = performance.now();
        clocks.set(login, { t: at, at: now, moving: false, hold: now + 700, want: at }); // the video follows the flag
        stripTell(login, { do: "move", id: press.id, t: at });
      } else st.scrub = stripSeek(login, press.t - dx * perPx());
      stripDraw(st);
    });
    const letGo = (e) => {
      if (st.clip?.drag) return clipUp(st, e.type === "pointerup");
      if (!press) return;
      const p = press;
      press = null;
      tape.classList.remove("tbc-dash__striptape--drag");
      if (e.type === "pointerup" && !p.moved) {
        // A click: on a flag, to that bookmark; anywhere else, to that moment.
        const r = tape.getBoundingClientRect();
        stripSeek(login, p.id ? p.was : p.t - stripSpan / 2 + ((e.clientX - r.left) / r.width) * stripSpan);
      } else if (p.id && st.flagAt) {
        // Let go of a flag: said once more, at once, so the last place is the one kept.
        const q = stripSend.get(login);
        if (q) {
          clearTimeout(q.timer);
          q.timer = 0;
        }
        markTell(login, { do: "move", id: p.id, t: st.flagAt.t });
      }
      st.scrub = null;
      st.freeze = null;
      setTimeout(() => {
        st.flagAt = null; // (kept a moment, until the video's page says the mark is there)
        stripDraw(st);
      }, 400);
      stripDraw(st);
    };
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) tape.addEventListener(type, letGo);
    tape.addEventListener("wheel", (e) => {
      if (!vodLen(login)) return;
      e.preventDefault();
      const by = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (st.clip) st.clip.view = clipView(login, st.clip.view + by * perPx());
      else stripSeek(login, vodNow(login) + by * perPx());
      stripDraw(st);
    }, { passive: false });
    tape.addEventListener("keydown", (e) => {
      const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
      if (!by || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const end = st.clip && e.target.closest(".tbc-dash__clipend");
      if (end) {
        const s = (st.pick = st.clip.sel[end.closest(".tbc-dash__clip").dataset.i]);
        clipShow(st, stripSeek(login, clipEnd(login, s, end.dataset.end, s[end.dataset.end] + by * (e.shiftKey ? 1 : 0.1))));
      } else clipShow(st, stripSeek(login, vodNow(login) + by * (e.shiftKey ? 5 : 1)));
      stripDraw(st);
    });
    new ResizeObserver(() => stripDraw(st)).observe(tracks);
    return st;
  }

  // ----- Clips: picking the parts -----

  // Rewind and fast-forward arrows for moving an end: two for 5 seconds, three for 10 (the owner, 2026-12-28).
  const arrows = tbcArrows; // (settings.js)

  const tenth = (t) => Math.round(t * 10) / 10;
  // "0:23.5": a part's length.
  function clipLen(s) {
    const t = Math.round((s.b - s.a) * 10);
    const sec = Math.floor(t / 10);
    const h = Math.floor(sec / 3600);
    const m = Math.floor(sec / 60) % 60;
    return `${h ? h + ":" + String(m).padStart(2, "0") : m}:${String(sec % 60).padStart(2, "0")}.${t % 10}`;
  }
  // The part the 5 and 10 second buttons move: the one last touched, or else the last one picked.
  const clipPicked = (st) => {
    const sel = st.clip?.sel || [];
    return sel.includes(st.pick) ? st.pick : sel[sel.length - 1] || null;
  };
  // The line can go half its width past either end of the broadcast.
  const clipView = (key, from) => Math.max(-stripSpan / 2, Math.min(vodLen(key) - stripSpan / 2, from));
  // The video went to `t`: the line goes along if that's off it.
  function clipShow(st, t) {
    const c = st.clip;
    if (c && (t < c.view || t > c.view + stripSpan)) c.view = clipView(st.login, t - stripSpan / 2);
  }
  // One end of a part put at `t`, as far as it can go. Says where it is now.
  function clipEnd(key, s, end, t) {
    s[end] = tenth(end === "a" ? Math.max(0, s.b - CLIP_MOST, Math.min(s.b - CLIP_LEAST, t)) : Math.min(vodLen(key), s.a + CLIP_MOST, Math.max(s.a + CLIP_LEAST, t)));
    return s[end];
  }
  function clipDown(st, tape, e) {
    if (e.target.closest(".tbc-dash__clipx")) return;
    e.preventDefault();
    const c = st.clip;
    const end = e.target.closest(".tbc-dash__clipend");
    const on = e.target.closest(".tbc-dash__clip");
    (end || tape).focus({ preventScroll: true });
    try {
      tape.setPointerCapture(e.pointerId);
    } catch {}
    const r = tape.getBoundingClientRect();
    const t = c.view + ((e.clientX - r.left) / r.width) * stripSpan;
    const s = on ? c.sel[on.dataset.i] : null;
    if (s) st.pick = s;
    c.drag = { x: e.clientX, t, s, how: end ? end.dataset.end : s ? "move" : "new", was: s && { ...s }, moved: false };
  }
  function clipMove(st, tape, x) {
    const c = st.clip;
    const g = c.drag;
    if (!g.moved && Math.abs(x - g.x) < 4) return;
    g.moved = true;
    g.now = x;
    const d = vodLen(st.login);
    const r = tape.getBoundingClientRect();
    const t = c.view + ((Math.max(r.left, Math.min(r.right, x)) - r.left) / r.width) * stripSpan;
    let at;
    if (g.how === "new") {
      // Whichever way it's dragged from where it began.
      const from = Math.max(0, Math.min(d, g.t));
      const to = Math.max(0, from - CLIP_MOST, Math.min(d, from + CLIP_MOST, t));
      if (!g.s) c.sel.push((g.s = st.pick = {}));
      g.s.a = tenth(Math.min(from, to));
      g.s.b = tenth(Math.max(from, to));
      if (g.s.b - g.s.a < CLIP_LEAST) {
        if (g.s.a + CLIP_LEAST <= d) g.s.b = tenth(g.s.a + CLIP_LEAST);
        else g.s.a = tenth(g.s.b - CLIP_LEAST);
      }
      at = to < from ? g.s.a : g.s.b;
    } else if (g.how === "move") {
      const len = g.was.b - g.was.a;
      g.s.a = tenth(Math.max(0, Math.min(d - len, g.was.a + t - g.t)));
      g.s.b = tenth(g.s.a + len);
      at = g.s.a;
    } else at = clipEnd(st.login, g.s, g.how, g.was[g.how] + t - g.t);
    st.scrub = stripSeek(st.login, at);
    stripDraw(st);
  }
  function clipUp(st, done) {
    const g = st.clip.drag;
    st.clip.drag = null;
    st.scrub = null;
    if (done && !g.moved && (g.how === "new" || g.how === "move")) stripSeek(st.login, g.t); // a click: go there
    stripDraw(st);
  }
  // Held past an end of the line, a drag carries the line along.
  function clipCarry(st, tape) {
    const g = st.clip?.drag;
    if (!g?.moved) return;
    const r = tape.getBoundingClientRect();
    const over = g.now < r.left ? g.now - r.left : g.now > r.right ? g.now - r.right : 0;
    if (!over) return;
    const view = clipView(st.login, st.clip.view + Math.max(-0.06, Math.min(0.06, over / 1000)) * stripSpan);
    if (view === st.clip.view) return;
    st.clip.view = view;
    clipMove(st, tape, g.now);
  }
  function clipSay(st, words, ms = 0) {
    clearTimeout(st.sayTimer);
    st.say = words;
    if (ms) st.sayTimer = setTimeout(() => {
      st.say = "";
      stripDraw(st);
    }, ms);
  }
  // The parts, on one line. Close up they have ends to drag, their length, and an ×.
  function clipDraw(st, line, place, close) {
    const holder = line.querySelector(".tbc-dash__clips");
    const sel = st.clip?.sel || [];
    while (holder.children.length > sel.length) holder.lastChild.remove();
    while (holder.children.length < sel.length) {
      const el = make("div", "tbc-dash__clip");
      if (close) {
        const ends = ["a", "b"].map((end) => {
          const i = make("i", "tbc-dash__clipend");
          i.dataset.end = end;
          i.tabIndex = 0;
          i.setAttribute("role", "slider");
          i.setAttribute("aria-label", end === "a" ? "Where this part starts" : "Where this part ends");
          return i;
        });
        const tag = make("span", "tbc-dash__cliptag");
        const x = make("button", "tbc-dash__clipx", "×");
        x.type = "button";
        x.title = "Take this part away";
        x.setAttribute("aria-label", x.title);
        x.addEventListener("click", () => {
          st.clip?.sel.splice(Number(el.dataset.i), 1);
          stripDraw(st);
        });
        tag.append(make("b"), x);
        el.append(...ends, tag);
      }
      holder.append(el);
    }
    sel.forEach((s, i) => {
      const el = holder.children[i];
      const a = place(s.a);
      const b = place(s.b);
      el.dataset.i = i;
      el.style.left = a * 100 + "%";
      el.style.width = (b - a) * 100 + "%";
      if (!close) return;
      el.classList.toggle("tbc-dash__clip--on", sel.length > 1 && s === clipPicked(st));
      const len = clipLen(s);
      const tag = el.querySelector(".tbc-dash__cliptag");
      if (tag.firstChild.textContent !== len) tag.firstChild.textContent = len;
      // In the middle of what can be seen of it; only the × when that's narrow.
      const wide = (Math.min(1, b) - Math.max(0, a)) * line.clientWidth;
      tag.hidden = wide < 22;
      tag.firstChild.hidden = wide < 70;
      tag.style.left = (((Math.max(0, Math.min(1, a)) + Math.max(0, Math.min(1, b))) / 2 - a) / (b - a)) * 100 + "%";
      for (const end of el.querySelectorAll(".tbc-dash__clipend")) {
        end.setAttribute("aria-valuemin", "0");
        end.setAttribute("aria-valuemax", String(Math.round(vodLen(st.login))));
        end.setAttribute("aria-valuenow", String(s[end.dataset.end]));
        end.setAttribute("aria-valuetext", clock(s[end.dataset.end]));
      }
    });
  }
  function clipButtons(st) {
    const on = !!st.clip;
    const n = st.clip?.sel.length || 0;
    const was = st.el.classList.contains("tbc-dash__strip--clip");
    st.el.classList.toggle("tbc-dash__strip--clip", on);
    if (was !== on) fitSlim(); // clipping has one more row, so theater mode's bar moves with it
    st.el.querySelector(".tbc-dash__stripmark:not(.tbc-dash__clipsave)").hidden = on;
    const save = st.el.querySelector(".tbc-dash__clipsave");
    save.hidden = !on;
    save.disabled = !n && !st.saving;
    const words = st.saving ? Math.floor(st.saving.part * 100) + "%" : ""; // (how far along; otherwise just the arrow)
    if (save.dataset.on !== words) {
      save.dataset.on = words;
      if (words) save.textContent = words;
      else save.innerHTML = ICON.saveF;
    }
    const title = st.saving ? "Sharing" : n > 1 ? `Share these ${n} parts as Twitch clips (asks first)` : n ? "Share this part as a Twitch clip (asks first)" : "Make a clip (pick a part first)";
    if (save.title !== title) {
      save.title = title;
      save.setAttribute("aria-label", title);
    }
    const cut = st.el.querySelector(".tbc-dash__clipbtn");
    if (cut.dataset.on !== String(on)) {
      cut.dataset.on = on;
      cut.innerHTML = ICON.clipF; // (lit while it's on; the same button puts it away)
      cut.setAttribute("aria-pressed", String(on));
      cut.title = on ? "Stop clipping" : "Clip: pick parts of this broadcast and make clips of them";
      cut.setAttribute("aria-label", cut.title);
    }
    const s = clipPicked(st);
    const d = vodLen(st.login);
    for (const at of st.el.querySelectorAll("[data-at]")) {
      const t = Math.round((s?.[at.dataset.at] || 0) * 10);
      const text = s ? `${clock(Math.floor(t / 10))}.${t % 10}` : "\u2013";
      if (at.textContent !== text) at.textContent = text;
    }
    for (const b of st.el.querySelectorAll("[data-jump]")) {
      const a = b.dataset.jump === "a";
      b.disabled = !s || (b.dataset.by < 0 ? s[b.dataset.jump] <= (a ? Math.max(0, s.b - CLIP_MOST) : s.a + CLIP_LEAST) : s[b.dataset.jump] >= (a ? s.b - CLIP_LEAST : Math.min(d, s.a + CLIP_MOST)));
    }
    const say = st.el.querySelector(".tbc-dash__clipsay");
    const line = !on ? "" : st.say || (n ? "" : "Drag across here to pick a part");
    if (say.textContent !== line) say.textContent = line;
    st.el.classList.toggle("tbc-dash__strip--say", !!line);
  }

  // Twitch's own clip window, opened in the stream's frame at the part you last touched
  // (cliptrim.js, "tbcClipOpen"), for a channel where Twitch won't take a clip made our way.
  let clipAsked = null; // { id, st, timer } while it opens
  function clipTheirs(st) {
    const s = clipPicked(st);
    const frame = tiles.get(st.login)?.querySelector(".tbc-dash__player");
    if (!s || !frame) return;
    const id = String(Date.now());
    clearTimeout(clipAsked?.timer);
    clipAsked = { id, st, timer: setTimeout(() => clipTheirsBack({ id, why: "failed" }), 40000) };
    clipSay(st, "Opening Twitch's clipper\u2026");
    stripDraw(st);
    try {
      frame.contentWindow.postMessage({ tbcClipOpen: { id, vod: st.login.slice(4), from: s.a, to: s.b } }, new URL(frame.src, location.href).origin);
    } catch {
      clipTheirsBack({ id, why: "failed" });
    }
  }
  function clipTheirsBack(d) {
    if (!clipAsked || d?.id !== clipAsked.id) return;
    const { st, timer } = clipAsked;
    clearTimeout(timer);
    clipAsked = null;
    if (!d.why) clipSay(st, "Now give it a title and press Save Clip in Twitch's window", 10000);
    // (Twitch's own words on its button when you may not clip there, like "Subscribe to clip".)
    else if (d.why === "locked") clipSay(st, `Twitch's clipper is locked here${d.said ? `: ${String(d.said).slice(0, 80)}` : ""}`, 12000);
    else clipSay(st, "Twitch's clipper didn't open. Try the Clip button on the video", 10000);
    stripDraw(st);
  }
  window.addEventListener("message", (e) => {
    const d = e.data?.tbcClipOpened;
    if (!d || !clipAsked || e.source !== tiles.get(clipAsked.st.login)?.querySelector(".tbc-dash__player")?.contentWindow) return;
    clipTheirsBack(d);
  });

  // The clip pop-up (the owner, 2026-12-28: "a pop-up that lets you decide what to do with it: share,
  // copy link, whatever the other Twitch options are"). Nothing goes on Twitch until Share is
  // pressed. Then each clip has its link and what else can be done with it.
  let clipPop = null; // { el, st, key, parts: [{ a, b, url, edit }], job, ears } while it's open
  function clipShut() {
    clipPop?.job?.stop.abort();
    clipPop?.ears.abort();
    clipPop?.el.remove();
    clipPop = null;
  }
  function clipOpen(st) {
    if (clipPop?.el.isConnected && clipPop.job) return clipPop.el.querySelector("button")?.focus(); // (one's on its way)
    clipShut();
    const parts = [...(st.clip?.sel || [])].map((s) => ({ a: s.a, b: s.b, url: "", edit: "" })).sort((x, y) => x.a - y.a);
    if (!parts.length) return;
    const key = st.login;
    const el = make("form", "tbc-dash__edit tbc-dash__clippop");
    el.setAttribute("role", "dialog");
    const head = make("b", "tbc-dash__clippophead");
    const what = make("p", "tbc-dash__editnote");
    const name = make("label", "", "Title");
    const title = make("input", "tbc-dash__secrettext");
    title.type = "text";
    title.maxLength = 140;
    title.value = vodMeta[key]?.title || "";
    name.append(title);
    const list = make("div", "tbc-dash__cliplist");
    const note = make("p", "tbc-dash__editnote tbc-dash__clippopnote");
    note.setAttribute("role", "status");
    const foot = make("div", "tbc-dash__editfoot");
    const theirs = make("button", "tbc-dash__cliptheirs", "Use Twitch's clipper");
    theirs.type = "button";
    theirs.title = "Opens Twitch's own clip window at this part";
    const no = make("button", "", "Cancel");
    no.type = "button";
    const yes = make("button", "tbc-dash__editsave", "Share on Twitch");
    yes.type = "submit";
    foot.append(theirs, no, yes);
    el.append(head, what, name, list, note, foot);
    const pop = (clipPop = { el, st, key, parts, job: null, ears: new AbortController() });
    const say = (words) => tbcClipSay(note, words, say, () => (clipShut(), clipTheirs(st)));

    const draw = () => {
      const made = parts.filter((p) => p.url).length;
      const n = parts.length;
      const done = made === n;
      const busy = !!pop.job;
      head.textContent = done ? (n > 1 ? "Your clips are on Twitch" : "Your clip is on Twitch") : n > 1 ? `Share ${n} clips on Twitch?` : "Share this clip on Twitch?";
      el.setAttribute("aria-label", head.textContent);
      what.textContent = `${n > 1 ? parts.map(clipLen).join(" + ") : `${clipLen(parts[0])}, from ${clock(parts[0].a)}`}. ${done ? "Everyone can see it." : "Everyone will be able to see it."}`;
      if (n > 1) what.textContent = what.textContent.replace("see it", "see them");
      name.hidden = done;
      title.disabled = busy;
      theirs.hidden = busy || made > 0 || n > 1;
      no.hidden = done;
      no.textContent = busy ? "Stop" : made ? "Close" : "Cancel";
      yes.disabled = busy;
      yes.textContent = done ? "Done" : busy ? `Sharing ${Math.floor(pop.job.part * 100)}%` : made ? "Share the rest" : "Share on Twitch";
      list.hidden = !made;
      if (list.dataset.made !== String(made)) {
        list.dataset.made = made;
        list.replaceChildren(...parts.filter((p) => p.url).map((p) => clipLinks(p, n > 1 ? `${clipLen(p)}, from ${clock(p.a)}` : "", title.value.trim())));
      }
      place();
    };
    // Over the strip, kept inside the window.
    const place = () => {
      const r = st.el.getBoundingClientRect();
      el.style.left = Math.max(10, Math.min(r.left + (r.width - el.offsetWidth) / 2, innerWidth - el.offsetWidth - 10)) + "px";
      el.style.top = Math.max(10, Math.min(r.top - el.offsetHeight - 10, innerHeight - el.offsetHeight - 10)) + "px";
    };
    theirs.addEventListener("click", () => {
      clipShut();
      clipTheirs(st);
    });
    no.addEventListener("click", () => (pop.job ? pop.job.stop.abort() : clipShut()));
    // Typing here isn't for Twitch's keyboard shortcuts.
    for (const type of ["keydown", "keyup", "keypress"]) el.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type !== "keydown" || e.isComposing) return;
      if (e.key === "Escape" && !pop.job) clipShut();
      else if (e.key === "Enter" && e.target === title) e.preventDefault(); // (only the Share button shares)
    });
    el.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (pop.job) return;
      if (parts.every((p) => p.url)) return clipShut();
      const job = (pop.job = st.saving = { stop: new AbortController(), part: 0 });
      const todo = parts.filter((p) => !p.url); // (one that's already up isn't made twice)
      const show = () => {
        if (clipPop === pop) draw();
        stripDraw(st);
      };
      say("");
      show();
      try {
        for (let i = 0; i < todo.length; i++) {
          const { url, edit } = await clipMaker(key.slice(4), todo[i].a, todo[i].b, {
            title: title.value.replace(/\s+/g, " ").trim() || vodMeta[key]?.title,
            signal: job.stop.signal,
            progress: (p) => {
              job.part = (i + p) / todo.length;
              show();
            },
          });
          todo[i].url = url;
          todo[i].edit = edit || "";
        }
      } catch (e) {
        if (job.stop.signal.aborted) say("Stopped. A clip already begun stays on Twitch.");
        else {
          console.debug("[StreamSpace] clip:", e);
          say(tbcClipWrong(e)[0]);
        }
      }
      pop.job = st.saving = null;
      show();
    });
    addEventListener("resize", place, { signal: pop.ears.signal });
    root.append(el);
    draw();
    title.focus();
    title.select();
  }
  // What can be done with a clip that's up: its link, its page, and the places Twitch's own
  // Share button offers (each opens with the post ready to look over; nothing is posted by us).
  function clipLinks(p, label, title) {
    const el = make("div", "tbc-dash__clipmade");
    if (label) el.append(make("span", "tbc-dash__editnote", label));
    const copy = make("button", "tbc-dash__clipcopy", "Copy link");
    copy.type = "button";
    copy.addEventListener("click", async () => {
      const done = await navigator.clipboard.writeText(p.url).then(() => true, () => false);
      copy.textContent = done ? "Copied" : "Couldn't copy, try again";
      setTimeout(() => (copy.textContent = "Copy link"), 2000);
    });
    const u = encodeURIComponent(p.url);
    const t = encodeURIComponent(title);
    const link = (text, href, tip) => {
      const a = make("a", "", text);
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.title = tip;
      return a;
    };
    const row = make("div", "tbc-dash__clipways");
    row.append(copy, link("Watch it", p.url, "Opens the clip on Twitch"));
    if (p.edit) row.append(link("Edit on Twitch", p.edit, "Opens Twitch's page for this clip: its title, a tall version, and posting it to other sites"));
    row.append(
      link("X", `https://x.com/intent/post?url=${u}&text=${t}`, "Opens a post on X with the clip in it"),
      link("Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`, "Opens a post on Facebook with the clip in it"),
      link("Reddit", `https://www.reddit.com/submit?url=${u}&title=${t}`, "Opens a post on Reddit with the clip in it"),
    );
    el.append(row);
    return el;
  }
  // The seconds marked off on the lower line, between two moments.
  // The peaks and valleys of how busy chat was are under them (window.tbcHills, chathills.js;
  // the site's demo goes without); on the upper line (`whole`) that's all there is.
  function stripPaint(canvas, key, from, to, whole = false) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const d = vodLen(key);
    const x = (t) => ((t - from) / (to - from)) * w;
    window.tbcHills?.draw(g, key.slice(4), { from, to, len: d, w, h, close: !whole });
    if (whole) return;
    // Before the start and past the end: nothing there.
    g.fillStyle = "rgba(3, 5, 12, 0.7)";
    if (x(0) > 0) g.fillRect(0, 0, x(0), h);
    if (x(d) < w) g.fillRect(x(d), 0, w - x(d), h);
    const span = to - from;
    const small = span <= 30 ? 1 : span <= 120 ? 5 : 30;
    const big = span <= 30 ? 5 : span <= 120 ? 30 : 120;
    g.font = "10px Inter, Roobert, Arial, sans-serif";
    g.textAlign = "center";
    for (let t = Math.max(0, Math.ceil(from / small) * small); t <= Math.min(d, to); t += small) {
      const isBig = t % big === 0;
      g.fillStyle = isBig ? "rgba(169, 205, 246, 0.75)" : "rgba(169, 205, 246, 0.3)";
      g.fillRect(Math.round(x(t)), h - (isBig ? 12 : 6), 1, isBig ? 12 : 6);
      if (isBig && x(t) > 18 && x(t) < w - 18) g.fillText(clock(t), x(t), 10); // (not cut off at an end)
    }
  }
  function stripFlags(box, key, marks, place) {
    const sig = JSON.stringify(marks.map((m) => [m.id, m.note]));
    if (box.dataset.key !== sig) {
      box.dataset.key = sig;
      box.replaceChildren(...marks.map((m) => {
        const f = make("i", "tbc-dash__stripflag" + (m.note ? " tbc-dash__stripflag--noted" : ""));
        f.dataset.id = m.id;
        return f;
      }));
    }
    [...box.children].forEach((f, i) => {
      const m = marks[i];
      const at = place(m.t);
      f.dataset.t = m.t;
      f.hidden = at < -0.02 || at > 1.02;
      f.style.left = at * 100 + "%";
      const title = (m.note ? `${clock(m.t)}: ${m.note}` : clock(m.t));
      if (f.title !== title) f.title = title;
    });
  }
  function stripDraw(st) {
    const key = st.login;
    const d = vodLen(key);
    if (!d || !st.el.offsetWidth) return;
    const t = Math.min(d, st.scrub ?? vodNow(key));
    const [now, len] = st.el.querySelector(".tbc-dash__striptime").children;
    const text = clock(t);
    if (now.textContent !== text) now.textContent = text;
    if (len.textContent !== "/ " + clock(d)) len.textContent = "/ " + clock(d);
    const marks = (markState.get(key)?.marks || []).filter((m) => m.t != null).map((m) => (st.flagAt?.id === m.id ? { ...m, t: st.flagAt.t } : m));
    const from = st.clip ? st.clip.view : st.freeze ?? t - stripSpan / 2;
    const all = st.el.querySelector(".tbc-dash__stripall");
    if (window.tbcHills) stripPaint(all.querySelector("canvas"), key, 0, d, true);
    const win = all.querySelector(".tbc-dash__stripwin");
    win.style.left = (Math.max(0, from) / d) * 100 + "%";
    win.style.width = ((Math.min(d, from + stripSpan) - Math.max(0, from)) / d) * 100 + "%";
    all.querySelector(".tbc-dash__stripnow").style.left = (t / d) * 100 + "%";
    stripFlags(all.querySelector(".tbc-dash__stripflags"), key, marks, (at) => at / d);
    const tape = st.el.querySelector(".tbc-dash__striptape");
    stripPaint(tape.querySelector("canvas"), key, from, from + stripSpan);
    const now2 = tape.querySelector(".tbc-dash__stripnow");
    now2.style.left = ((t - from) / stripSpan) * 100 + "%";
    now2.hidden = t < from || t > from + stripSpan; // (in the clip editor the line can be somewhere else)
    stripFlags(tape.querySelector(".tbc-dash__stripflags"), key, marks, (at) => (at - from) / stripSpan);
    clipDraw(st, all, (at) => at / d, false);
    clipDraw(st, tape, (at) => (at - from) / stripSpan, true);
    clipButtons(st);
    tape.setAttribute("aria-valuemin", "0");
    tape.setAttribute("aria-valuemax", String(Math.round(d)));
    tape.setAttribute("aria-valuenow", String(Math.round(t)));
    tape.setAttribute("aria-valuetext", text);
  }
  // Which cards have a strip right now: a featured past broadcast whose page has Bookmarks
  // running and has said how long the video is.
  function drawStrips() {
    if (!root || !S) return;
    const on = streams();
    for (const k of [...clocks.keys()]) if (!on.includes(k)) clocks.delete(k);
    for (const k of [...stripSend.keys()]) if (!on.includes(k)) stripSend.delete(k);
    for (const [login, t] of tiles) {
      const show = marksOn && isVod(login) && featured(login) && !!markState.get(login)?.vod && vodLen(login) > 0;
      let st = strips.get(t);
      if (!show && !st) continue;
      if (!st) {
        st = stripBuild(t, login);
        strips.set(t, st);
        t.append(st.el);
      }
      st.el.hidden = !show;
      const had = t.classList.contains("tbc-dash__tile--strip");
      if (t.classList.toggle("tbc-dash__tile--strip", show) !== had) fitInfo(t); // it takes some of the video's height
      if (!show) continue;
      stripDraw(st);
    }
  }
  const stripDrawAll = () => {
    if (!root || !S) return;
    for (const t of tiles.values()) {
      const st = strips.get(t);
      if (!st || st.el.hidden) continue;
      clipCarry(st, st.el.querySelector(".tbc-dash__striptape"));
      stripDraw(st);
    }
  };
  // The video plays on: the strips keep up ten times a second.
  setInterval(() => root && root.querySelector(".tbc-dash__tile--strip") && stripDrawAll(), 100);

  // ===== The StreamSpace panel: say which stream is the main one ========================

  let hubTold = new WeakMap(); // each hub frame -> the channel it was last told
  function hubTell() {
    const main = chanOf(S?.main || "");
    for (const frame of root?.querySelectorAll(".tbc-dash__hub") || []) {
      const channel = frame.dataset.channel || main; // (a chat's own Streamer messages: that chat's channel)
      if (!frame.contentWindow || !frame.src || hubTold.get(frame) === channel) continue;
      hubTold.set(frame, channel);
      try {
        frame.contentWindow.postMessage({ tbcDash: { channel } }, new URL(frame.src).origin);
      } catch {}
    }
  }

  // ===== Chat panels: move, resize =====================================================

  // Drag a panel's name bar up or down to move it among the others in its column: a chat among
  // the chats, a module among the modules.
  const colOf = (c) => (isTool(c) ? "mods" : "chatOpen");
  function panelMove(head, p) {
    let drag = null;
    head.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest("button") || under(p.dataset.login)) return; // a chat under its stream stays there
      head.setPointerCapture(e.pointerId);
      drag = { y: e.clientY, moved: false };
    });
    head.addEventListener("pointermove", (e) => {
      if (!drag || (!drag.moved && Math.abs(e.clientY - drag.y) < 5)) return;
      drag.moved = true;
      dragging(true);
      p.classList.add("tbc-dash__panel--moving");
      const me = p.dataset.login, col = colOf(me);
      const others = S[col].filter((c) => c !== me);
      let at = others.findIndex((c) => {
        const r = panels.get(c).getBoundingClientRect();
        return e.clientY < r.top + r.height / 2;
      });
      if (at < 0) at = others.length;
      others.splice(at, 0, me);
      if (others.join() === S[col].join()) return;
      S[col] = others;
      others.forEach((c, i) => {
        panels.get(c).style.order = i;
        panels.get(c).classList.toggle("tbc-dash__panel--first", i === 0);
      });
    });
    const end = () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      dragging(false);
      p.classList.remove("tbc-dash__panel--moving");
      if (root && moved) save();
    };
    head.addEventListener("pointerup", end);
    head.addEventListener("pointercancel", end);
  }

  // The line at the top of a panel: drag it to give the panel above more room and this one
  // less, or the other way. A double-click on a module's evens them out again.
  function panelGrip(size, p) {
    let drag = null;
    const open = (c) => !S.chatFold.has(c) && c !== SECRET && !under(c); // (Secret Chat is only as tall as its box)
    size.addEventListener("pointerdown", (e) => {
      const me = p.dataset.login, list = S[colOf(me)];
      const sizes = isTool(me) ? S.rowH : S.chatFlex;
      const above = list.slice(0, list.indexOf(me)).filter(open).pop();
      if (e.button !== 0 || !above || !open(me)) return;
      size.setPointerCapture(e.pointerId);
      dragging(true);
      // Work in pixels from here on, so the other panels don't jump.
      for (const c of list.filter(open)) sizes[c] = panels.get(c).getBoundingClientRect().height;
      for (const c of list.filter(open)) panels.get(c).style.flexGrow = sizes[c];
      drag = { y: e.clientY, sizes, a: above, b: me, ha: sizes[above], hb: sizes[me], la: least(above), lb: least(me) };
    });
    size.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const total = drag.ha + drag.hb;
      const ha = Math.min(total - drag.lb, Math.max(drag.la, drag.ha + e.clientY - drag.y));
      panels.get(drag.a).style.flexGrow = drag.sizes[drag.a] = ha;
      panels.get(drag.b).style.flexGrow = drag.sizes[drag.b] = total - ha;
    });
    const end = () => {
      if (!drag) return;
      drag = null;
      dragging(false);
      save();
    };
    size.addEventListener("pointerup", end);
    size.addEventListener("pointercancel", end);
    size.addEventListener("dblclick", () => {
      if (!isTool(p.dataset.login)) return;
      S.rowH = {};
      draw();
    });
  }
  const MOD_LEAST = 150; // no open module is shorter than this (styles.css has it too)
  const least = (c) => (c === TEAM ? 260 : isTool(c) ? MOD_LEAST : 90); // (the mod team's room has a list and a box)

  // The stream area's own sizes, as the grid's columns and rows: the main stream down the
  // left, the side panel down the right: its bar, its small videos, then who you can add.
  // A small video is as tall as its name bar and its picture (16:9, at the panel's width), or as
  // short as you made it. More than fits: the panel scrolls and the main stream stays put.
  function sizeStage() {
    const stage = root?.querySelector(".tbc-dash__stage");
    if (!stage) return;
    const share = (S.sideW * 100).toFixed(2);
    for (const k of S.side) {
      const h = S.sideH[chanOf(k)], t = tiles.get(k);
      const css = h ? `min(${Math.round(h)}px, calc(var(--tbc-vidw) * 9 / 16))` : "";
      if (t && t.style.getPropertyValue("--tbc-pich") !== css) css ? t.style.setProperty("--tbc-pich", css) : t.style.removeProperty("--tbc-pich");
    }
    const lines = S.side.map((_, i) => `"main s${i}" max-content`);
    stage.style.setProperty("--tbc-vidw", S.sideW ? share + "cqw" : "max(220px, 27cqw)");
    stage.style.setProperty("--tbc-rows", `"main bar" 30px ${lines.join(" ")} "main pick" minmax(max-content, 1fr) / minmax(0, 1fr) ${S.sideW ? share + "%" : "minmax(220px, 27%)"}`);
  }

  // The line under a small video: drag it for a shorter or taller one (the owner, 2026-12-29). The
  // picture keeps its shape, so past the panel's full width the panel gets wider with it, and
  // the other small videos stay the size they are. A double-click is back to the full width.
  const PIC_LEAST = 80;
  function tileGrip(login) {
    const grip = make("div", "tbc-dash__tsize");
    grip.title = "Drag to make this video bigger or smaller. Double-click for the full width.";
    const c = chanOf(login);
    const picH = (k) => tiles.get(k)?.querySelector(".tbc-dash__player").clientHeight || 0;
    let drag = null;
    grip.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || !S.side.includes(login)) return;
      e.stopPropagation(); // not the start of dragging the video itself
      grip.setPointerCapture(e.pointerId);
      dragging(true);
      const others = S.side.filter((k) => k !== login).map((k) => [chanOf(k), picH(k)]);
      drag = { y: e.clientY, h: picH(login), others };
    });
    grip.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const stage = root.querySelector(".tbc-dash__stage");
      const bar = root.querySelector(".tbc-dash__sidebar").offsetWidth, full = (bar * 9) / 16;
      const h = Math.max(PIC_LEAST, drag.h + e.clientY - drag.y);
      S.sideH[c] = h;
      if (h > full + 1) {
        for (const [k, was] of drag.others) S.sideH[k] = was;
        S.sideW = Math.min(0.6, (h * 16) / 9 / stage.clientWidth);
        if (S.sideW === 0.6) S.sideH[c] = (0.6 * stage.clientWidth * 9) / 16;
      }
      sizeStage();
    });
    const end = () => {
      if (!drag) return;
      drag = null;
      draggedAt = Date.now();
      dragging(false);
      save();
    };
    grip.addEventListener("pointerup", end);
    grip.addEventListener("pointercancel", end);
    grip.addEventListener("dblclick", (e) => {
      e.stopPropagation();
      delete S.sideH[c];
      sizeStage();
      save();
    });
    return grip;
  }

  // Two featured streams: side by side or one above the other, whichever leaves the bigger
  // pictures in the room there is. Each card is just as tall as its name bar, its picture and
  // Twitch's row of buttons (92px around the picture: the sum in styles.css, .tbc-dash__info),
  // and the pair sits in the middle.
  function sizeTwo() {
    const stage = root?.querySelector(".tbc-dash__stage");
    if (!stage || !S || !(S.two || paired())) return;
    const side = sideOn() ? stage.querySelector(".tbc-dash__sidebar").offsetWidth + 10 : 0;
    const W = stage.clientWidth - 20 - side;
    const H = stage.clientHeight;
    if (W < 200 || H < 200) return;
    const GAP = 10;
    // Two at once: side by side always, each card as tall as its picture needs, and its chat
    // under it down to the bottom. The picture comes first (the owner, 2026-12-24): the full width of
    // its card, with only the name bar and a small row of buttons around it (66px), as long as
    // the chat keeps 200px or 30% of the height. A stream whose chat is closed has the
    // whole height.
    if (paired()) {
      root.classList.remove("tbc-dash--stack");
      const AROUND = 66; // 30 for the name bar, 36 for the buttons (styles.css, --tbc-vrow)
      const w1 = Math.round((W - GAP) * (S.pairW || 0.5));
      const w2 = W - GAP - w1;
      const most = Math.max(120, H - GAP - AROUND - Math.max(200, Math.round(H * 0.3))); // the picture's most height over a chat
      const card = (w, chat) => Math.round(Math.max(90, Math.min(chat ? most : H - AROUND, (w * 9) / 16))) + AROUND;
      const open = (k) => !!k && S.chatOpen.includes(chanOf(k));
      const h1 = card(w1, open(S.main));
      const h2 = card(w2, S.two ? open(S.two) && chanOf(S.two) !== chanOf(S.main) : true); // (a past broadcast beside its own channel: one chat, under the first)
      const set = { "--tbc-pw1": w1, "--tbc-pw2": w2, "--tbc-ph1": h1, "--tbc-ph2": h2, "--tbc-pt1": h1 + GAP, "--tbc-pt2": h2 + GAP, "--tbc-pc1": Math.max(0, H - h1 - GAP), "--tbc-pc2": Math.max(0, H - h2 - GAP), "--tbc-earx": w1 + GAP / 2, "--tbc-eary": 30 + Math.round((Math.min(h1, h2) - AROUND) / 2) }; // (the sound switch: on the gap, halfway down the pictures)
      for (const [k, v] of Object.entries(set)) if (stage.style.getPropertyValue(k) !== v + "px") stage.style.setProperty(k, v + "px");
      return;
    }
    const pic = (w, h) => Math.max(0, Math.min(h - 92, ((w - 24) * 9) / 16)); // the picture's height in a card with that much room
    const beside = pic((W - GAP) / 2, H);
    const above = pic(W, (H - GAP) / 2);
    const stack = above > beside * 1.25; // side by side unless stacking is clearly bigger (the side panel out, a narrow window)
    const p = Math.round(stack ? above : beside);
    const w = Math.round(stack ? Math.min(W, 24 + (p * 16) / 9) : (W - GAP) / 2);
    const h = p + 92;
    const top = Math.max(0, Math.round((H - (stack ? 2 * h + GAP : h)) / 2));
    root.classList.toggle("tbc-dash--stack", stack);
    const set = { "--tbc-twow": w, "--tbc-twoh": h, "--tbc-top1": top, "--tbc-top2": stack ? top + h + GAP : top, "--tbc-earx": Math.round(stack ? W / 2 : w + GAP / 2), "--tbc-eary": stack ? top + h + GAP / 2 : top + 30 + Math.round(p / 2) };
    for (const [k, v] of Object.entries(set)) if (stage.style.getPropertyValue(k) !== v + "px") stage.style.setProperty(k, v + "px");
  }

  // Something just opened, a module or a small video: scroll to it if it's out of sight.
  function showRow(key) {
    if (!root) return;
    const el = isTool(key) ? panels.get(key) : S.sideOpen && S.side.includes(key) && tiles.get(key);
    if (el) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function stageGrip(grip, stage, move, reset) {
    let on = false;
    grip.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      grip.setPointerCapture(e.pointerId);
      on = true;
      dragging(true);
    });
    grip.addEventListener("pointermove", (e) => {
      if (!on) return;
      move(e, stage.getBoundingClientRect());
      sizeStage();
    });
    const end = () => {
      if (!on) return;
      on = false;
      dragging(false);
      save();
    };
    grip.addEventListener("pointerup", end);
    grip.addEventListener("pointercancel", end);
    grip.addEventListener("dblclick", () => {
      reset();
      sizeStage();
      save();
    });
  }

  // The chat column's left edge: drag for a wider or narrower column.
  function colGrip(grip, chatcol, key, min, max) {
    let on = false;
    grip.addEventListener("pointerdown", (e) => {
      grip.setPointerCapture(e.pointerId);
      on = true;
      dragging(true);
    });
    grip.addEventListener("pointermove", (e) => {
      if (!on) return;
      S[key] = Math.round(Math.min(max, Math.max(min, chatcol.getBoundingClientRect().right - e.clientX)));
      chatcol.style.width = S[key] + "px";
    });
    const end = () => {
      if (!on) return;
      on = false;
      dragging(false);
      save();
    };
    grip.addEventListener("pointerup", end);
    grip.addEventListener("pointercancel", end);
  }

  // ===== Sound: a volume slider per stream, in the bottom bar ==========================
  // Only while side streams are up: a main stream on its own is left to Twitch's own volume.
  // The main stream starts at the volume you last had it at, a side stream starts silent.

  const picOf = (key) => (pins.find((p) => p.login === chanOf(key)) || follows.find((f) => f.login === chanOf(key)) || offs.find((f) => f.login === chanOf(key)))?.avatar || info[chanOf(key)]?.avatar || modded.find((m) => m.login === chanOf(key))?.avatar || "";
  const pausedOf = (login) => S.pausedAll || (login === S.main ? S.pausedMain : S.paused.has(login));
  const volOf = (login) => S.vol[login] ?? (login === S.main ? S.master : 0);
  function level(login) {
    // A slider at 0 is silent the way a muted browser tab is: the player itself keeps
    // playing with sound (splitframes.js, hush), because Twitch gave no channel points for
    // a player that was muted (measured 2026-12-22).
    return { volume: carrying(login) ? 0 : volOf(login), paused: pausedOf(login) }; // (carrying: the page's own video still has the sound)
  }

  // ----- A side stream's own buttons: pause/play and its sound, over its picture -----

  const SOUND = { on: ICON.soundOnF, low: ICON.soundLowF, off: ICON.soundOffF };
  const SOUND_S = { on: ICON.soundOnS, low: ICON.soundLowS, off: ICON.soundOffS }; // for small buttons
  let draggedAt = 0; // when a stream was last let go of after a drag (that mouse-up isn't a click)

  // Pause or play one side stream. If everything was paused together, the others stay paused.
  function sidePause(login) {
    if (!S || !root || login === S.main || !(S.side.includes(login) || login === S.two)) return;
    const want = !pausedOf(login);
    if (S.pausedAll) {
      S.pausedAll = false;
      S.pausedMain = true;
      for (const k of streams()) if (k !== S.main) S.paused.add(k);
    }
    want ? S.paused.add(login) : S.paused.delete(login);
    tell(login, level(login));
    draw();
  }

  // Pause or play one stream, whichever it is, from its picture in the bottom bar.
  function onePause(login) {
    if (login !== S.main) return sidePause(login);
    if (S.pausedAll) { // only this one plays again
      for (const k of streams()) if (k !== login) S.paused.add(k);
      S.pausedAll = S.pausedMain = false;
    } else S.pausedMain = !S.pausedMain;
    tell(login, level(login));
    draw();
  }

  // One stream's volume, from its knob: 0 to 1. The slider in the bottom bar follows.
  function setVol(login, v) {
    v = Math.min(1, Math.max(0, Math.round(v * 100) / 100));
    if (v) S.volWas[login] = v;
    S.vol[login] = v;
    if (login === S.main && v) S.master = v;
    if (v) unhush();
    tell(login, level(login));
    drawCtl(login);
    if (!sliding) drawStats();
  }

  // The sound button on a side stream: a round button with a ring around it that fills as
  // the stream gets louder. A click mutes or unmutes (back to how loud it was, or the master volume if
  // it never played); dragging up or down, the scroll wheel, and the arrow keys turn it.
  function volKnob(login, sheet) {
    const b = make("button", "tbc-dash__vknob");
    b.type = "button";
    b.innerHTML = '<svg class="tbc-dash__vring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21.500" pathLength="100"/><circle class="tbc-dash__vlevel" cx="24" cy="24" r="21.500" pathLength="100"/></svg><span></span>';
    const mute = () => setVol(login, volOf(login) ? 0 : S.volWas[login] || S.house);
    let drag = null;
    b.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      b.setPointerCapture(e.pointerId);
      drag = { y: e.clientY, v: volOf(login), moved: false };
    });
    b.addEventListener("pointermove", (e) => {
      if (!drag || (!drag.moved && Math.abs(e.clientY - drag.y) < 4)) return;
      drag.moved = true;
      sheet.classList.add("tbc-dash__grab--busy"); // its buttons stay up while the mouse wanders off
      setVol(login, drag.v + (drag.y - e.clientY) / 120);
    });
    const end = (e, click) => {
      if (!drag) return;
      const turned = drag.moved;
      drag = null;
      sheet.classList.remove("tbc-dash__grab--busy");
      if (!turned && click) mute();
      save();
    };
    b.addEventListener("pointerup", (e) => end(e, true));
    b.addEventListener("pointercancel", (e) => end(e, false));
    // (From the keyboard there's no mouse press: the click itself is the mute.)
    b.addEventListener("click", (e) => {
      if (e.detail !== 0) return;
      mute();
      save();
    });
    b.addEventListener("wheel", (e) => {
      e.preventDefault();
      setVol(login, volOf(login) + (e.deltaY < 0 ? 0.05 : -0.05));
      save();
    }, { passive: false });
    b.addEventListener("keydown", (e) => {
      const step = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[e.key];
      if (!step) return;
      e.preventDefault();
      e.stopPropagation(); // not Twitch's own keyboard shortcuts
      setVol(login, volOf(login) + step);
      save();
    });
    return b;
  }

  // Make a stream's own buttons match: paused or playing, and how loud.
  function drawCtl(login) {
    if (login === S.main) drawSolo();
    const t = tiles.get(login);
    if (!t) return;
    const stopped = pausedOf(login);
    const play = t.querySelector(".tbc-dash__play");
    if (play.dataset.stopped !== String(stopped)) {
      play.dataset.stopped = stopped;
      play.innerHTML = stopped ? ICON.playS : ICON.pauseS;
    }
    play.title = `${stopped ? "Play" : "Pause"} ${nameOf(login)}`;
    play.setAttribute("aria-label", play.title);
    const knob = t.querySelector(".tbc-dash__vknob");
    const pct = Math.round(volOf(login) * 100);
    const icon = pct ? "on" : "off";
    if (knob.dataset.icon !== icon) {
      knob.dataset.icon = icon;
      knob.querySelector("span").innerHTML = SOUND[icon];
    }
    knob.querySelector(".tbc-dash__vlevel").style.strokeDasharray = `${pct} 100`;
    knob.title = pct ? `${nameOf(login)}: ${pct}%. Click to mute; drag up or down to turn it.` : `${nameOf(login)} is muted. Click for sound; drag up to turn it up.`;
    knob.setAttribute("aria-label", knob.title);
    const ear = t.querySelector(".tbc-dash__hearbtn");
    if (ear.dataset.icon !== icon) {
      ear.dataset.icon = icon;
      ear.innerHTML = SOUND_S[icon];
    }
    ear.classList.toggle("tbc-dash__ibtn--on", pct > 0);
    ear.title = pct ? `You're hearing ${nameOf(login)}` : `Switch the sound to ${nameOf(login)}`;
    ear.setAttribute("aria-label", ear.title);
    ear.setAttribute("aria-pressed", String(pct > 0));
    if (featured(login)) drawEars();
  }

  // ----- What a side stream earned -----
  // A side stream is watched without its chat, where Twitch shows channel points arriving and
  // your watch streak counting. Its page says when either happens ({ tbcSplitNote: { kind, n } },
  // splitframes.js), and it shows here for a few seconds, small, at the bottom left of that
  // stream's picture (the owner, 2026-12-24). Only on the small side streams: a big one has its chat.
  // The words are written here; only the kind and a number are taken from the page.
  const NOTE_MS = { points: 5000, bonus: 7000, streak: 10000 };
  const streakSaid = new Map(); // channel -> when its streak was last shown
  function note(login, kind, n) {
    const box = S?.side.includes(login) && tiles.get(login)?.querySelector(".tbc-dash__notes");
    if (!box || !NOTE_MS[kind]) return;
    if (kind === "streak") {
      if (Date.now() - (streakSaid.get(login) || 0) < 30 * 60000) return; // Twitch's pop-up and its sidebar both say it
      streakSaid.set(login, Date.now());
    }
    const count = n > 0 ? n.toLocaleString("en-US") : "";
    const words = kind === "streak" ? (count ? `Watch streak ${count}` : "Watch streak counted")
      : kind === "bonus" ? (count ? `+${count} points collected` : "Bonus points collected")
      : `+${count} points`;
    const el = make("div", `tbc-dash__note tbc-dash__note--${kind}`);
    if (kind === "streak") el.innerHTML = ICON.flameS;
    el.append(make("span", "", words));
    while (box.childElementCount >= 2) box.firstElementChild.remove();
    box.append(el);
    setTimeout(() => el.classList.add("tbc-dash__note--out"), NOTE_MS[kind]);
    setTimeout(() => el.remove(), NOTE_MS[kind] + 500);
  }
  window.addEventListener("message", (e) => {
    const m = e.data?.tbcSplitNote;
    if (!root || !S || !m || typeof m !== "object" || !Number.isInteger(m.n) || m.n < 0 || m.n > 1000000) return;
    if (m.kind === "points" && !m.n) return;
    const login = streams().find((k) => tiles.get(k)?.querySelector(".tbc-dash__player")?.contentWindow === e.source);
    if (login) note(login, String(m.kind), m.n);
  });
  // Twitch's sidebar has your streak with each live channel you follow: one that goes up while
  // that channel is a side stream is the same news, should its page not have said so.
  // (On real Twitch, 2026-12-26, the number left the sidebar instead; streaksTick has that.)
  const streakWas = {};
  function streaksMoved() {
    for (const [login, n] of Object.entries(streaks)) {
      const was = streakWas[login];
      streakWas[login] = Number(n);
      if (was > 0 && Number(n) === was + 1) note(login, "streak", Number(n));
    }
  }
  // ----- Your watch streak, under the channel's name -----
  // Seen on real Twitch, 2026-12-26: its sidebar shows "Watch Streak 1" for a live channel only
  // until this broadcast has counted. Then the number goes away, and the channel's rewards
  // panel says 2 within a minute. streak.js, running in each stream in here (the small ones
  // too), reads that panel and saves it. So under the name: the new number, a glow for a few
  // seconds as it goes up, and a green flame for as long as this broadcast lasts (the owner, 2026-12-26).
  const UP_MS = 12000;
  const SAME_STREAM = 10 * 60000; // two start times this close are one broadcast (as in streak.js)
  // What's been read on the broadcast that's on now, or null.
  function watchOf(login) {
    const w = watches[login];
    if (!w) return null;
    // The stream's own page first: after a refresh a small stream isn't looked up for a while.
    const said = twSays[login];
    const start = said && Date.now() - said.at < 15000 ? said.startedAt : info[login]?.startedAt;
    if (start) return Math.abs(w.start - start) < SAME_STREAM ? w : null;
    // (Not looked up, and not playing here: Twitch's sidebar has to agree.)
    // (Read but not seen counting is enough: a stream that hadn't counted would have its number there.)
    return (w.counted || w.read > 0) && sideStreak[login]?.gone && Date.now() - w.start < 24 * 3600000 ? w : null;
  }
  // { n, saved, soon }: how long it is, whether this broadcast is in it, and whether that's being
  // found out right now. It stays put when Twitch's sidebar stops saying (the owner, 2026-12-26:
  // "keeps hiding"): folded, the sidebar has no numbers, so the last one it showed still goes.
  function streakOf(login) {
    const w = watchOf(login);
    const side = sideStreak[login];
    const gone = side?.gone && !streaks[login] ? Date.now() - side.gone : 0;
    // Counted while it was being watched here. Or it had counted before anyone looked: you have a
    // streak there, and Twitch's sidebar shows no number. (A number that has just gone gets three
    // minutes for the panel to say the new one, if the stream was watched in here. If it wasn't, it
    // counted somewhere else, your phone say: one more than it was.)
    const saved = !!w?.counted || (gone > (side?.n && w ? 180000 : 15000) && (w?.read > 0 || side.n > 0));
    const shown = Number(streaks[login]) || (side && !side.gone ? side.n : 0);
    const n = Math.max(shown, w?.read || 0) || (side?.n ? side.n + (saved && !w ? 1 : 0) : 0);
    return { n, saved: n > 0 && saved, soon: gone > 0 && side.n > 0 && !saved };
  }
  // The line about it on the card you get when you hover a live channel: a green flame once this
  // broadcast is saved, a red one until then (the owner, 2026-12-26).
  function streakLine(login) {
    const { n, saved, soon } = streakOf(login);
    const s = make("div", "tbc-dash__tipstreak");
    s.classList.toggle("tbc-dash__tipstreak--saved", saved);
    s.classList.toggle("tbc-dash__tipstreak--due", !saved && !soon);
    s.innerHTML = ICON.flameS;
    const what = saved ? "saved for this stream" : soon ? "checking this stream" : "watch to save it";
    s.append(make("span", "", n ? `Watch Streak ${n} · ${what}` : "No streak saved yet · watch to start one"));
    return s;
  }
  function streakWentUp(login, n) {
    note(login, "streak", n);
    streakUp.set(login, Date.now());
    setTimeout(() => {
      streakUp.delete(login);
      if (root) drawRail();
    }, UP_MS);
    drawRail();
  }
  let savedWere = "";
  const streakAsked = {}; // login -> when its page was last asked to read it again
  function streaksTick() {
    const live = streams().filter((k) => !isVod(k));
    for (const k of live) {
      const side = sideStreak[k];
      if (!side?.n || !side.gone || watchOf(k)?.counted || Date.now() - side.gone > 180000) continue;
      if (Date.now() - (streakAsked[k] || 0) < 15000) continue;
      streakAsked[k] = Date.now();
      tell(k, { streak: true });
    }
    const now = [...new Set([...live, ...Object.keys(sideStreak)])].map((k) => [k, streakOf(k)]).filter(([, x]) => x.saved || x.soon).map(([k, x]) => k + (x.saved ? "" : "?")).join();
    if (now === savedWere) return;
    savedWere = now;
    drawRail();
  }
  function watchSaved(login, w) {
    const was = watches[login];
    watches[login] = w;
    if (!root || !w) return;
    if (w.counted && was && !was.counted && Math.abs(was.start - w.start) < SAME_STREAM && w.read > 0) streakWentUp(login, w.read);
    else if (was?.read !== w.read || was?.counted !== w.counted) drawRail();
  }
  // A stream's page says whether you're a VIP there, or its lead mod ({ tbcSplitRole: { login,
  // vip, lead } }), read off your own badge by its chat box. Remembered with the rest (save), so
  // the color and the hammer are right at once the next time.
  window.addEventListener("message", (e) => {
    const r = e.data?.tbcSplitRole;
    if (!root || !S || !r) return;
    const k = streams().find((x) => tiles.get(x)?.querySelector(".tbc-dash__player")?.contentWindow === e.source);
    if (!k || isVod(k) || k !== r.login) return;
    // null: the page can't tell yet (it's still loading), so what's remembered stands.
    const vip = typeof r.vip === "boolean" ? r.vip : vips.has(k);
    const lead = typeof r.lead === "boolean" ? r.lead : leads.has(k);
    if (vips.has(k) === vip && leads.has(k) === lead) return;
    if (vip) vips.add(k);
    else vips.delete(k);
    if (lead) leads.add(k);
    else leads.delete(k);
    modBarWas = "";
    draw(); // (the Mod tools button's picture too)
    save(); // remembered, so it's pink at once the next time you're there
  });

  // Twitch asks before it shows that stream ({ tbcSplitGate: true or false }): the button for
  // it, over the picture (see tile).
  window.addEventListener("message", (e) => {
    const g = e.data?.tbcSplitGate;
    if (!root || !S || typeof g !== "boolean") return;
    const login = streams().find((k) => tiles.get(k)?.querySelector(".tbc-dash__player")?.contentWindow === e.source);
    const b = login && tiles.get(login).querySelector(".tbc-dash__gate");
    if (b) b.hidden = !g;
  });

  // A stream's chat is open.
  function chatShown(login) {
    const c = chanOf(login);
    return !!c && S.chatOpen.includes(c);
  }

  // Say something to a stream's player (splitframes.js, running inside it, does it).
  function tell(login, what) {
    tellFrame(tiles.get(login)?.querySelector(".tbc-dash__player"), what);
  }
  function tellFrame(frame, what) {
    if (!frame?.contentWindow) return;
    if (frame.closest(".tbc-dash__tile")?.tbcOwn) return OWN.told(what);
    try {
      frame.contentWindow.postMessage({ tbcSplit: what }, new URL(frame.src).origin);
    } catch {}
  }

  // Set every stream's sound from the sliders. Side streams tucked away go silent but keep
  // playing, so watching them still counts (points, streaks); one you paused stays paused.
  // `panel`: the side panel was just opened or shut.
  let mixWas = false;
  function apply(panel) {
    if (!root || !streams().length) return;
    const on = mixOn();
    // The sliders just went away (side streams closed or tucked in): if the main stream had
    // been turned right down, bring it back.
    if (mixWas && !on && S.main) {
      if (!volOf(S.main) && S.mainSet !== 0) S.vol[S.main] = S.master; // (not one the strip's switch started silent)
      tell(S.main, level(S.main));
    }
    mixWas = on;
    for (const login of streams()) {
      if (tucked(login)) panel && tell(login, { volume: 0, paused: pausedOf(login) });
      else if (on) tell(login, level(login));
    }
  }

  let tickClock = 0;

  // Twitch's own slider or mute button on a stream was used (splitframes.js, inside its page,
  // says so): the slider down here moves with it. Nothing is said back.
  let heardTimer = 0;
  window.addEventListener("message", (e) => {
    const v = e.data?.tbcSplitVolume;
    if (!root || !S || sliding || typeof v !== "number" || !(v >= 0 && v <= 1)) return;
    const login = streams().find((k) => tiles.get(k)?.querySelector(".tbc-dash__player")?.contentWindow === e.source);
    if (!login) return;
    S.vol[login] = v;
    if (v) S.volWas[login] = v;
    if (login === S.main && v) S.master = v;
    if (v) unhush();
    const one = [...root.querySelectorAll(".tbc-dash__mixone")].find((x) => x.dataset.login === login);
    if (one) {
      const range = one.querySelector(".tbc-dash__mixrange");
      range.value = Math.round(v * 100);
      one.querySelector(".tbc-dash__mixpct").textContent = range.value + "%";
      drawMute(one.querySelector(".tbc-dash__mixmute"), login);
    }
    drawMuteAll();
    drawCtl(login);
    clearTimeout(heardTimer);
    heardTimer = setTimeout(() => S && save(), 400);
  });

  // Paused or played with Twitch's own controls on a big stream (splitframes.js says so): the
  // buttons down here follow, and the next change of layout leaves it that way. Nothing is
  // said back.
  window.addEventListener("message", (e) => {
    const p = e.data?.tbcSplitPaused;
    if (!root || !S || typeof p !== "boolean") return;
    const login = streams().find((k) => tiles.get(k)?.querySelector(".tbc-dash__player")?.contentWindow === e.source);
    if (!login || !featured(login) || p === pausedOf(login)) return;
    if (S.pausedAll) { // only this one plays again
      for (const k of streams()) if (k !== S.main) S.paused.add(k);
      S.pausedAll = false;
      S.pausedMain = true;
    }
    if (login === S.main) S.pausedMain = p;
    else p ? S.paused.add(login) : S.paused.delete(login);
    draw();
  });

  // The streams on screen, beside the big pause button: picture, name and slider each.
  let sliding = false; // a slider is being dragged: the bar mustn't be redrawn under it
  // The mute button before a slider: silent, or back to how loud it was.
  function drawMute(b, login) {
    const on = volOf(login) > 0;
    b.innerHTML = on ? SOUND.on : SOUND.off;
    b.classList.toggle("tbc-dash__mixmute--off", !on);
    b.title = `${on ? "Mute" : "Unmute"} ${nameOf(login)}`;
    b.setAttribute("aria-label", b.title);
  }
  function mixMute(login) {
    const now = volOf(login);
    if (now) S.volWas[login] = now;
    setVol(login, now ? 0 : S.volWas[login] || S.house);
    save();
    // The bar was drawn again: keep the keyboard where it was.
    [...root.querySelectorAll(".tbc-dash__mixone")].find((x) => x.dataset.login === login)?.querySelector(".tbc-dash__mixmute").focus();
  }
  // The button beside the big pause: every stream silent at once. Again, and the ones that had
  // sound get it back as loud as they were (the main stream, if none is remembered).
  let hushed = []; // the streams it silenced
  const anySound = () => shown().some((k) => volOf(k) > 0);
  function drawMuteAll(b = root.querySelector(".tbc-dash__muteall")) {
    if (!b) return;
    const on = anySound();
    b.innerHTML = on ? SOUND.on : SOUND.off;
    b.classList.toggle("tbc-dash__muteall--off", !on);
    b.title = on ? "Mute every stream" : "Bring the sound back";
    b.setAttribute("aria-label", b.title);
  }
  // The same switch as the master volume's: a stream you open meanwhile starts silent too.
  function muteAll() {
    houseMute(anySound());
    root.querySelector(".tbc-dash__muteall")?.focus(); // the bar was drawn again
  }

  // ----- The master volume -----
  // At the top of the channel list, above the Streak Saver (the owner, 2026-12-29; it was three
  // buttons for how loud a clicked channel starts): sound on, a slider, and mute. The slider is
  // the level for whatever you're hearing now and for every stream you switch to after, so it
  // stays the same from one to the next. A stream's own slider only changes that stream, until
  // you switch.
  function setHouse(v) {
    v = Math.min(1, Math.max(0.01, Math.round(v * 100) / 100));
    S.house = v;
    for (const k of streams()) if (S.volWas[k]) S.volWas[k] = v; // muted ones come back at it too
    if (S.houseMute) return houseMute(false);
    const on = shown().filter((k) => volOf(k) > 0);
    for (const k of on.length ? on : S.main ? [S.main] : []) setVol(k, v);
    if (S.main) S.mainSet = volOf(S.main); // so a stream still loading starts at it too
    drawHouse();
  }
  function houseMute(on) {
    if (on) {
      const loud = shown().filter((k) => volOf(k) > 0);
      if (loud.length) hushed = loud;
      S.houseMute = true;
      for (const k of loud) {
        S.volWas[k] = volOf(k);
        setVol(k, 0);
      }
    } else {
      S.houseMute = false;
      if (!anySound()) {
        const back = hushed.filter((k) => shown().includes(k));
        for (const k of back.length ? back : [S.main || S.side[0]].filter(Boolean)) setVol(k, S.volWas[k] || S.house);
      }
      hushed = [];
    }
    if (S.main) S.mainSet = volOf(S.main);
    drawHouse();
    save();
  }
  // One stream was turned up by itself: everything isn't muted any more.
  function unhush() {
    if (!S.houseMute) return;
    S.houseMute = false;
    hushed = [];
    drawHouse();
  }
  let houseEl = null;
  function houseBox() {
    if (!houseEl) {
      houseEl = make("div", "tbc-dash__house");
      houseEl.setAttribute("role", "group");
      houseEl.setAttribute("aria-label", "Master volume");
      const on = iconButton("tbc-dash__houseopt", SOUND.on, "Sound on");
      on.dataset.mode = "on";
      on.addEventListener("click", () => houseMute(false));
      const range = make("input", "tbc-dash__houserange");
      range.type = "range";
      range.min = 1;
      range.max = 100;
      range.step = 1;
      range.addEventListener("pointerdown", (e) => e.button === 0 && (sliding = true));
      range.addEventListener("input", () => setHouse(range.value / 100));
      const done = () => {
        if (!S) return;
        sliding = false;
        drawStats();
        save();
      };
      for (const type of ["change", "pointerup", "pointercancel"]) range.addEventListener(type, done);
      const off = iconButton("tbc-dash__houseopt", SOUND.off, "Mute everything");
      off.dataset.mode = "off";
      off.addEventListener("click", () => houseMute(true));
      houseEl.append(on, range, make("span", "tbc-dash__housepct"), off);
    }
    drawHouse();
    return houseEl;
  }
  function drawHouse() {
    if (!houseEl || !S) return;
    const [on, range, pct, off] = houseEl.children;
    const n = Math.round(S.house * 100);
    on.setAttribute("aria-pressed", String(!S.houseMute));
    off.setAttribute("aria-pressed", String(S.houseMute));
    houseEl.classList.toggle("tbc-dash__house--off", S.houseMute);
    if (Number(range.value) !== n) range.value = n;
    range.style.setProperty("--v", (n - 1) / 99);
    range.title = "Master volume: how loud every stream you switch to is";
    range.setAttribute("aria-label", "Master volume");
    range.setAttribute("aria-valuetext", n + "%");
    pct.textContent = n + "%";
  }
  function muteAllButton() {
    const b = make("button", "tbc-dash__pause tbc-dash__muteall");
    b.type = "button";
    drawMuteAll(b);
    b.addEventListener("click", muteAll);
    return b;
  }
  function mixer() {
    const box = make("div", "tbc-dash__mix");
    for (const login of shown()) {
      const one = make("div", "tbc-dash__mixone");
      one.dataset.login = login;
      const range = make("input", "tbc-dash__mixrange");
      range.type = "range";
      range.min = 0;
      range.max = 100;
      range.step = 1;
      range.value = Math.round(volOf(login) * 100);
      range.setAttribute("aria-label", `${nameOf(login)} volume`);
      const pct = make("span", "tbc-dash__mixpct", range.value + "%");
      const mute = make("button", "tbc-dash__mixmute");
      mute.type = "button";
      drawMute(mute, login);
      mute.addEventListener("click", () => mixMute(login));
      range.addEventListener("pointerdown", (e) => e.button === 0 && (sliding = true)); // (a right-click never let go, and the bar stayed frozen)
      range.addEventListener("input", () => {
        const v = range.value / 100;
        S.vol[login] = v;
        if (login === S.main && v) S.master = v; // where the main stream starts next time
        if (v) S.volWas[login] = v;
        if (v) unhush();
        pct.textContent = range.value + "%";
        drawMute(mute, login);
        drawMuteAll();
        tell(login, level(login));
        drawCtl(login);
      });
      const done = () => {
        sliding = false;
        save();
      };
      range.addEventListener("change", done);
      range.addEventListener("pointerup", done);
      range.addEventListener("pointercancel", done);
      range.title = `How loud ${nameOf(login)} is`;
      // Its picture, with a small pause or play over it: that stream only.
      const stopped = pausedOf(login);
      const play = make("button", "tbc-dash__mixplay");
      play.type = "button";
      play.innerHTML = stopped ? ICON.playS : ICON.pauseS;
      play.title = `${stopped ? "Play" : "Pause"} ${nameOf(login)}`;
      play.setAttribute("aria-label", play.title);
      const pic = picOf(login);
      if (pic) {
        const img = make("img", "tbc-dash__mixpic");
        img.alt = "";
        img.src = pic;
        grayPic(img, login);
        play.prepend(img);
      }
      play.addEventListener("click", () => onePause(login));
      // Its name: the channel's own page.
      const name = make("a", "tbc-dash__mixname", nameOf(login));
      name.href = `https://www.twitch.tv/${encodeURIComponent(chanOf(login))}`;
      name.title = `Go to ${nameOf(login)}'s channel`;
      one.append(play, name, mute, range, pct);
      box.append(one);
    }
    return box;
  }

  // ----- The main stream on its own: the player's sound controls, beside the big pause -----
  // The same set as on an ordinary stream (content.js): the speaker, the button that says how
  // loud it is and sets 1%, and the slider with its big knob. They grow as the mouse comes near.
  // (the owner, 2026-12-24.)
  let solo = null;
  let soloHide = 0;
  function soloSound() {
    if (!solo) {
      solo = make("div", "tbc-dash__solo");
      const mute = make("button", "tbc-dash__solomute");
      const one = make("button", "tbc-dash__soloone");
      mute.type = one.type = "button";
      one.title = "Set volume to 1%";
      one.setAttribute("aria-label", one.title);
      const range = make("input", "tbc-dash__solorange");
      range.type = "range";
      range.min = 0;
      range.max = 100;
      range.step = 1;
      const set = (v) => {
        S.mainSet = v; // so a stream still loading starts at it too
        setVol(S.main, v);
      };
      mute.addEventListener("click", () => {
        set(volOf(S.main) ? 0 : S.volWas[S.main] || S.house);
        save();
      });
      one.addEventListener("click", () => {
        set(0.01);
        save();
      });
      range.addEventListener("pointerdown", (e) => e.button === 0 && (sliding = true)); // (a right-click never let go, and the bar stayed frozen)
      range.addEventListener("input", () => set(range.value / 100));
      const done = () => {
        if (!S) return;
        sliding = false;
        save();
        soloNear(soloMouse);
      };
      for (const type of ["change", "pointerup", "pointercancel"]) range.addEventListener(type, done);
      // The 1% button shows while you're on the controls, and goes after 10 seconds of nothing.
      const show = () => {
        solo.classList.add("tbc-dash__solo--one");
        clearTimeout(soloHide);
        soloHide = setTimeout(() => solo.classList.remove("tbc-dash__solo--one"), 10000);
      };
      for (const type of ["pointerover", "click", "input", "focusin"]) solo.addEventListener(type, show);
      solo.append(mute, one, range);
    }
    drawSolo();
    return solo;
  }
  function drawSolo() {
    if (!solo || !S?.main) return;
    const [mute, one, range] = solo.children;
    const pct = Math.round(volOf(S.main) * 100);
    const icon = pct ? "on" : "off";
    if (mute.dataset.icon !== icon) {
      mute.dataset.icon = icon;
      mute.innerHTML = SOUND[icon];
    }
    mute.title = `${pct ? "Mute" : "Unmute"} ${nameOf(S.main)}`;
    mute.setAttribute("aria-label", mute.title);
    one.textContent = pct + "%";
    if (Number(range.value) !== pct) range.value = pct;
    range.style.setProperty("--v", pct / 100);
    range.setAttribute("aria-label", `${nameOf(S.main)} volume`);
  }
  // Full size on contact, usual size from 100px away. Over a stream or a chat the page can't
  // see the mouse any more, so that counts as away.
  let soloMouse = null;
  function soloNear(at) {
    soloMouse = at;
    if (!solo?.isConnected || sliding) return;
    let z = 1;
    if (at) {
      const b = solo.getBoundingClientRect();
      const d = Math.hypot(Math.max(b.left - at.x, 0, at.x - b.right), Math.max(b.top - at.y, 0, at.y - b.bottom));
      z = 1 + 0.5 * Math.max(0, 1 - d / 100);
    }
    solo.style.setProperty("--z", z.toFixed(3));
    if (z === 1) solo.classList.remove("tbc-dash__solo--one");
  }
  window.addEventListener("pointermove", (e) => soloNear({ x: e.clientX, y: e.clientY }), { capture: true, passive: true });
  window.addEventListener("pointerover", (e) => e.target.tagName === "IFRAME" && soloNear(null), { capture: true, passive: true });
  document.documentElement.addEventListener("pointerleave", () => soloNear(null));

  // ===== The mod bar: the channels you mod, and the main one's numbers =================

  const PARTNER_AVG = 75; // Twitch's Path to Partner: streams that average 75 viewers
  const NUMBERS_MS = 2500; // how long the numbers' place stays blank while they're on their way
  const SAME_MS = 2 * 60 * 1000; // two start times this close are the same stream's
  const CARRY_MS = 2 * 60 * 60 * 1000; // back within two hours counts as the same stream (dock.js)
  const HEARD_MS = 30 * 60 * 1000;
  const modStats = new Map(); // streamer -> their numbers, as their OBS dock last shared them
  const freshStats = new Set(); // whose numbers came in since this page loaded (the rest are last time's: keepLast)
  const facePics = {};  // a mod's login -> their picture ("" once asked for)
  let circle = [];      // your connections: { login, online, idle, modding, modFor }
  let statsAsked = "";  // whose numbers this line to StreamSpace was asked for
  let modBarWas = "";   // what the bar shows, so it's only rebuilt when that changes
  const SWORD_MS = 2500; // how long the sword spins on a stream you mod
  const HIT_FROM = 830, HIT_MS = 900; // a lead mod's hammer: the same spin up to here (two whole turns, so it's face on), then it swings and hits
  const HIT_LANDS = 486, STAMP_MS = 380; // when in the swing it hits (54%, styles.css), and how long TOM RULES takes to land
  let hitFor = "", hitAt = 0; // the stream it last swung for, and when
  let swordFor = "", swordAt = 0; // the stream you mod that you're on, and when it spun for it (0: it didn't, it was resting)
  // It plays the first time you come to a stream that day; after that it rests, 90 seconds from
  // the last time it played on any stream, so flipping between them is quiet (the owner, 2026-12-27).
  const SPIN_REST_MS = 90000;
  let spins = {};       // "modSpins" { day, at, seen: [the streams it has played for that day] }
  function maySpin(login) {
    const now = Date.now(), day = new Date().toDateString();
    const seenToday = spins.day === day && Array.isArray(spins.seen) ? spins.seen : [];
    if (seenToday.includes(login) && now - (spins.at || 0) < SPIN_REST_MS) return false;
    spins = { day, at: now, seen: [...new Set([...seenToday, login])] };
    if (tbcAlive()) chrome.storage.local.set({ modSpins: spins });
    return true;
  }
  const vips = new Set(); // the channels whose page says you're a VIP there (splitframes.js)
  const leads = new Set(); // ... and the ones where you're the lead mod: a hammer, not a sword
  const leadHere = () => modHere() && leads.has(chanOf(S?.main || ""));
  const tomRules = () => false;
  let modClock = 0;
  let modDrag = "";     // the channel being dragged along it

  function askMods() {
    try {
      chrome.runtime.sendMessage({ type: "dashMods" }, (a) => {
        if (chrome.runtime.lastError || !Array.isArray(a?.mods) || !root) return;
        const same = modsKnown && JSON.stringify(a.mods) === JSON.stringify(modded);
        modded = a.mods;
        modsKnown = true;
        if (same) return; // (asked with every live check: nothing new, nothing to draw)
        draw();
        keepLast();
      });
    } catch {}
  }
  function askFaces(logins) {
    const need = logins.filter((l) => !(l in facePics));
    if (!need.length) return;
    for (const l of need) facePics[l] = "";
    try {
      chrome.runtime.sendMessage({ type: "dashFaces", logins: need }, (a) => {
        if (chrome.runtime.lastError || !a?.pics) return;
        Object.assign(facePics, a.pics);
        drawModBar();
      });
    } catch {}
  }

  // Live on the left, then the ones who are only on StreamSpace, then the rest (the owner, 2026-12-27);
  // within each your own order, then A to Z.
  const modUp = (m) => m.live || circle.some((c) => c.login === m.login && c.online);
  function modList() {
    const at = (m) => (modOrder.includes(m.login) ? modOrder.indexOf(m.login) : 1e6);
    return [...modded].sort((a, b) => !!b.live - !!a.live || modUp(b) - modUp(a) || at(a) - at(b) || a.login.localeCompare(b.login));
  }
  // The streamer's numbers, or null while there are none for this stream (the dock's rules).
  function modNumbers(owner, live) {
    const t = modStats.get(owner);
    if (!t) return null;
    if (!live) return { ...t, now: 0 };
    const began = info[owner]?.startedAt || 0;
    // The same stream, give or take: the start read off the player's clock is a second or so out.
    // (Compared to the millisecond, the numbers went blank as soon as that clock came in: the
    // relay also cuts `at` down to 1970, so the check after it couldn't save them. 2026-12-23.)
    const same = Math.abs(Date.parse(t.stream) - began) < SAME_MS;
    if (!t.live || (began && !same && began - (t.at || 0) >= CARRY_MS)) return null;
    return t;
  }
  // A past broadcast's own stream's numbers (the owner, 2026-12-25), not the streamer's latest: the
  // relay keeps each stream's by when it began. null while there are none.
  const pastStats = new Map(); // past broadcast -> { at: when it began, asked, s }
  function pastNumbers(vod) {
    const owner = chanOf(vod);
    let p = pastStats.get(vod);
    if (!p) {
      pastStats.set(vod, (p = { at: 0, asked: false, s: null }));
      askStart(vod.slice(4)).catch(() => 0).then((start) => {
        p.at = start || vodMeta[vod]?.at || 0;
        if (!p.at) setTimeout(() => pastStats.get(vod) === p && pastStats.delete(vod), 5000); // Twitch didn't say: ask again
        drawModBar();
      });
    }
    if (!p.at) return null;
    const last = modStats.get(owner);
    if (last && Math.abs(Date.parse(last.stream) - p.at) < SAME_MS) return last; // their latest stream is this one
    if (!p.asked && secretPort) {
      p.asked = true;
      secretPort.postMessage({ t: "statsAt", owner, at: p.at });
    }
    return p.s;
  }
  function pastGot(m) {
    for (const [vod, p] of pastStats) if (p.at === m.at && chanOf(vod) === m.owner) p.s = m.s?.stream ? m.s : null;
    drawModBar();
  }
  // A new line to the relay: ask again for the ones it had nothing for.
  function pastAgain() {
    for (const p of pastStats.values()) if (!p.s) p.asked = false;
  }

  // The mods on the main stream: whoever chatted there in the last half hour, latest first,
  // then any others who are on StreamSpace right now.
  function modsOn(owner) {
    const heard = Object.entries(modHeard[owner] || {}).filter(([, at]) => Date.now() - at < HEARD_MS).sort((a, b) => b[1] - a[1]).map(([l]) => l);
    const on = circle.filter((c) => c.online && c.modFor.includes(owner)).map((c) => c.login);
    return [...new Set([...heard, ...on])].filter((l) => l !== owner && l !== secretMe.me && !isBot(l));
  }
  // Chat bots wear the mod badge too; they aren't mods to look for (the owner, 2026-12-27). The ones
  // chatmods.js knows, and any name that says it's one ("...bot", "...bots", "bot_...").
  const BOTS = new Set(["streamelements", "nightbot", "moobot", "fossabot", "streamlabs", "wizebot", "botrixoficial", "sery_bot", "soundalerts", "pokemoncommunitygame", "kofistreambot", "commanderroot", "streamlootsbot", "blerp", "own3d", "frostytoolsdotcom", "tangiabot", "sonnybot", "botisimo", "deepbot", "phantombot", "coebot", "ankhbot", "streamholics", "lumiastream", "pretzelrocks", "songlistbot", "restreambot", "mixitupapp", "firebot", "stay_hydrated_bot", "creatisbot", "dixperbro", "playwithviewersbot", "streamstickers", "thepositivebot", "buttsbot", "wzbot", "overrustlelogs", "logviewer", "titlechange_bot", "supibot", "rainmaker", "remasuri_bot", "kikettebot", "drapsnatt", "crowdcontrol", "tangia", "sery", "streamavatars"]);
  const isBot = (l) => BOTS.has(l) || /bots?\d*$|^bot_|_bot_/.test(l);

  const heardAt = (owner, login) => {
    const at = Number(modHeard[owner]?.[login]) || 0;
    return Date.now() - at < HEARD_MS ? at : 0;
  };
  // How long ago they chatted, the same steps as the side panel's Active mods (ringOf in
  // dock.js): green within 5 minutes, orange 10, yellow 20, white up to 30, gray if they haven't.
  function modRing(at) {
    if (!at) return "quiet";
    const min = (Date.now() - at) / 60000;
    return min <= 5 ? "5" : min <= 10 ? "10" : min <= 20 ? "20" : "old";
  }

  function modFace(login, avatar, cls) {
    if (!avatar) return make("span", `${cls} tbc-dash__modletter`, (login[0] || "").toUpperCase());
    const img = make("img", cls);
    img.alt = "";
    img.draggable = false;
    img.src = avatar;
    return img;
  }

  const modHere = () => modded.some((m) => m.login === chanOf(S.main || "")); // the main stream is one you mod
  // The color of where you are (green: you mod it; pink: you're a VIP there; else blue), on the
  // dashboard itself so the corner, the nebula and the bar's right end all follow. Set the
  // moment the main stream changes, before anything else is drawn again: it used to wait for
  // the bar, which could be late (the owner, 2026-12-27).
  let roleWas = "";
  function roleLook() {
    if (!root || !S) return;
    const main = chanOf(S.main || ""), mine = modHere(), vip = !mine && vips.has(main);
    root.classList.toggle("tbc-dash--modding", mine);
    root.classList.toggle("tbc-dash--vip", vip);
    const now = mine ? "mod" : vip ? "vip" : "";
    if (now === roleWas) return;
    roleWas = now;
    nebulaPaint?.(); // (not at its next turn: now)
  }
  function drawModBar() {
    if (!root) return;
    roleLook();
    if (modDrag) return;
    subSync();
    const host = root.querySelector(".tbc-dash__modbar");
    const main = chanOf(S.main || "");
    const mine = modHere();
    const live = mine && (!!info[main]?.live || modded.some((m) => m.login === main && m.live));
    if (mine && secretPort && statsAsked !== main) {
      statsAsked = main;
      secretPort.postMessage({ t: "statsGet", owner: main });
    }
    // The pictures on the left: the channels you mod, and only those (the owner, 2026-12-27).
    const list = modList();
    const vip = !mine && vips.has(main); // (a mod isn't a VIP too)
    // The sword spins for the first 2.5 seconds on a stream you mod, from when you came to it,
    // unless it's resting (maySpin).
    if ((mine ? main : "") !== swordFor) {
      swordFor = mine ? main : "";
      swordAt = mine && maySpin(main) ? Date.now() : 0;
      hitFor = "";
    }
    const past = mine && isVod(S.main) ? S.main : ""; // a past broadcast: that stream's numbers
    const t = past ? pastNumbers(past) : mine ? modNumbers(main, live) : null;
    const own = Date.now() - (twSays[main]?.at || 0) < 15000 ? twSays[main].viewers : null; // what Twitch's page shows
    const now = live ? own ?? (t ? t.now : Number(info[main]?.viewers) || modded.find((m) => m.login === main)?.viewers || 0) : 0;
    const canMods = !!main && mine; // mods only where you mod
    const on = canMods ? modsOn(main) : [];
    // The right end of the bar: your friends who are online, or the mods here; the small button
    // before the pictures switches between the two (the owner, 2026-12-23).
    const pals = secretMe.me ? friendsOn() : [];
    const kind = canMods && S.faces === "mods" ? "mods" : "friends";
    const faces = () => {
      if (peopleKnown || !seen.faces || Date.now() - openedAt >= NUMBERS_MS) return secretMe.me || on.length ? [facesBox(main, kind, on, pals, canMods)] : [];
      const spot = make("div", "tbc-dash__modson"); // your connections are on their way: keep their place
      spot.style.width = seen.faces + "px";
      return [spot];
    };
    const early = Date.now() - openedAt < NUMBERS_MS;
    const wait = mine && !t && early;
    const up = live && !past ? uptime(info[main]?.startedAt) : "";
    askFaces([...on, ...pals.map((c) => c.login)]);
    const key = JSON.stringify([main, past, pastStats.get(past)?.at, mine, vip, leadHere(), modded.length > 0, live, t, up, S.stars, wait, peopleKnown || early, peopleKnown, now, kind, canMods, secretMe.me, pals.map((c) => [c.login, !!c.idle, facePics[c.login]]), on.map((l) => [l, facePics[l], modRing(heardAt(main, l))]), list.map((m) => [m, modUp(m)])]);
    if (key === modBarWas) return;
    modBarWas = key;
    if (!list.length && !modded.length) {
      subCardShut();
      numsShut();
      return host.replaceChildren(...faces());
    }

    // The sword, for anyone who mods somewhere. Not a switch any more: soft gray and pointing
    // down; green and pointing up to the right on a stream you mod, spinning on its own line for
    // the first 2.5 seconds there, when it isn't resting (the owner, 2026-12-27).
    const sword = make("span", "tbc-dash__modsword");
    const lead = leadHere(); // the lead mod has Twitch's hammer
    sword.innerHTML = lead ? ICON.pxHammer : mine ? ICON.pxSword : ICON.pxSwordDown;
    sword.classList.toggle("tbc-dash__modsword--mod", mine);
    const spun = Date.now() - swordAt;
    if (mine && spun < SWORD_MS) {
      sword.classList.add("tbc-dash__modsword--spin");
      sword.style.setProperty("--spun", `${-spun}ms`); // the bar was drawn again: it goes on from where it was
    }
    if (lead) {
      sword.classList.add("tbc-dash__modsword--lead");
      // Being lead mod can be learned late: the sword's spin covers for it, and the swing starts then.
      if (hitFor !== main) { hitFor = main; hitAt = swordAt && Math.max(swordAt + HIT_FROM, Date.now()); } // (no spin: no swing either)
      const till = hitAt - Date.now();
      if (till > -HIT_MS) {
        sword.classList.add("tbc-dash__modsword--hit");
        sword.style.setProperty("--hit", `${till}ms`);
      }
      if (tomRules()) {
        const tag = make("span", "tbc-dash__tomrules");
        tag.innerHTML = ICON.tomRules;
        sword.classList.add("tbc-dash__modsword--tagged");
        const stamp = till + HIT_LANDS; // the hit stamps it on; after that it stays
        if (stamp > -STAMP_MS) {
          tag.classList.add("tbc-dash__tomrules--stamp");
          tag.style.setProperty("--stamp", `${stamp}ms`);
        }
        sword.append(tag);
      }
    }
    sword.title = lead ? `You're lead mod for ${nameOf(main)}` : mine ? `You mod ${nameOf(main)}` : "Channels you mod";
    sword.setAttribute("role", "img");
    sword.setAttribute("aria-label", sword.title);
    const row = make("div", "tbc-dash__modchans");
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", "Channels you mod");
    for (const m of list) row.append(modChan(m, main, false));
    const parts = modded.length ? [sword, row] : [row];
    if (mine) {
      const tally = modTally(main, t, now, live, past, up);
      tally.classList.toggle("tbc-dash--wait", wait);
      parts.push(tally);
    } else numsShut();
    parts.push(...faces());
    const at = host.querySelector(".tbc-dash__modchans")?.scrollLeft || 0;
    const onNums = document.activeElement === numsBtn;
    host.replaceChildren(...parts);
    if (onNums) numsBtn.focus({ preventScroll: true });
    numsFit();
    numsWatch(host);
    row.scrollLeft = at;
    subCardDraw(); // the number it hangs from was drawn again
  }

  // An offline channel from the bar: an empty screen with their chat beside it. No player, so
  // Twitch can't put a recommended channel in it, and no past broadcast (the owner, 2026-12-22).
  function openBlank(login) {
    if (!S.blank.has(login)) {
      S.blank.add(login);
      tiles.get(login)?.remove(); // it had a player
      tiles.delete(login);
    }
    if (!S.chatOpen.includes(login) && S.main === login) S.chatOpen = [login, ...S.chatOpen];
    S.chatFold.delete(login);
    if (S.main === login) return draw();
    setMain(login);
    if (S.chatOpen.includes(login)) return;
    S.chatOpen = [login, ...S.chatOpen];
    draw();
  }

  // `pinned`: one of your pinned channels, which does what it does on the left strip.
  function modChan(m, main, pinned) {
    const b = make("button", "tbc-dash__modchan");
    b.type = "button";
    b.dataset.login = m.login;
    b.classList.toggle("tbc-dash__modchan--live", m.live);
    // A pinned channel is gray unless it's live; being on StreamSpace doesn't count (the owner, 2026-12-24).
    b.classList.toggle("tbc-dash__modchan--off", pinned ? !m.live : !modUp(m));
    b.classList.toggle("tbc-dash__modchan--here", !pinned && !m.live && modUp(m)); // on StreamSpace, not live
    b.classList.toggle("tbc-dash__modchan--on", m.login === main);
    b.title = [m.name, m.live ? [m.game, `${viewers(m.viewers)} watching`].filter(Boolean).join(" · ") : !pinned && modUp(m) ? "On StreamSpace, not live" : "Offline"].join(" · ");
    b.setAttribute("aria-label", b.title);
    b.append(modFace(m.login, m.avatar, "tbc-dash__modpic"));
    if (pinned) {
      b.addEventListener("click", () => openPin(m.login));
      return b; // (their order is changed where you pin them)
    }
    b.addEventListener("click", () => {
      if (m.live || isLive(m.login)) {
        if (S.main !== m.login) setMain(m.login);
      } else openBlank(m.login);
    });
    b.draggable = true;
    b.addEventListener("dragstart", (e) => {
      modDrag = m.login;
      b.classList.add("tbc-dash__modchan--moving");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", m.login);
    });
    b.addEventListener("dragover", (e) => {
      if (!modDrag) return;
      e.preventDefault();
      const moving = b.parentElement.querySelector(".tbc-dash__modchan--moving");
      if (!moving || moving === b) return;
      const r = b.getBoundingClientRect();
      b.parentElement.insertBefore(moving, e.clientX < r.left + r.width / 2 ? b : b.nextSibling);
    });
    b.addEventListener("drop", (e) => e.preventDefault());
    b.addEventListener("dragend", () => {
      const order = [...b.parentElement.children].map((x) => x.dataset.login);
      modOrder = order;
      if (tbcAlive()) chrome.storage.local.set({ modBarOrder: order });
      modDrag = modBarWas = "";
      drawModBar();
    });
    return b;
  }

  // The row the streamer's mods see under their name in the StreamSpace panel.
  // The time until the main stream's next ads, or what's left of the ones running (the owner,
  // 2026-12-23). The streamer's own dock shares the times with their mods; kept in memory only.
  const modAds = new Map(); // login -> { next, last, dur }: ms, ms, seconds
  // Small and light until ads are five minutes off, then the size of the other numbers until
  // they've run (the owner, 2026-12-23). The last thing adSays gives back: is it that close.
  // From five minutes off it sits on a very dark green, wider and a little bolder; while the ads
  // run it's Twitch's ad green, counting down to their end (the owner, 2026-12-28). The fifth thing
  // adSays gives back: are they running.
  const AD_SOON_S = 5 * 60;
  function adSays(owner, live) {
    const a = live ? modAds.get(owner) : null;
    const clock = (ms) => {
      const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), two = (n) => String(n).padStart(2, "0");
      return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
    };
    const now = Date.now();
    const end = a?.last && a.dur ? a.last + a.dur * 1000 : 0;
    if (end > now && a.last <= now) return [clock(end - now), "of ads left", "Ads are running right now", true, true];
    if (a?.next > now) return [clock(a.next - now), "until ads", `The next ads start in ${clock(a.next - now)}${a.dur ? ` and run for ${clock(a.dur * 1000)}` : ""}`, Math.ceil((a.next - now) / 1000) <= AD_SOON_S];
    if (a?.next && now - a.next < 60000) return ["0:00", "until ads", "Ads are about to start", true];
    // Their dock is there and Twitch says nothing's coming: in words, not a dash, which looks
    // like it's broken (the owner, 2026-12-24).
    if (live && a) return ["No", "ads scheduled", `Twitch says ${nameOf(owner)} has no ads scheduled right now`];
    return ["–", "until ads", !live ? `${nameOf(owner)} isn't live` : `Shows while ${nameOf(owner)}'s OBS dock is open on StreamSpace`];
  }
  function tickAds() {
    const it = numsAll.find((x) => x.dataset.key === "ads"); // in the bar, or only in the list
    if (!it) return;
    const [num, label, title, soon, running] = adSays(it.dataset.owner, it.dataset.live === "1");
    if (it.firstChild.textContent !== num) it.firstChild.textContent = num;
    if (it.lastChild.textContent !== label) it.lastChild.textContent = label;
    if (it.title !== title) it.title = title;
    it.classList.toggle("tbc-dash__tal--soon", !!soon);
    it.classList.toggle("tbc-dash__tal--adson", !!running);
    const listed = numsCard?.querySelector('[data-key="ads"] .tbc-dash__numsnum');
    if (listed && listed.textContent !== num) listed.textContent = num;
  }

  // ----- Every number, and which are in the bar (the owner, 2026-12-26) -----
  // The scroll at the end of the numbers lists all of them, each with a star, as the streamer's
  // own dock does (dock.js, drawPicks): the starred ones are in the bar, always in this order.
  const NUM_NAMES = { now: "Viewers", avg: "Average viewers", peak: "Peak viewers", chatters: "Active chatters", follows: "New followers", subs: "Subs", bits: "Bits", cash: "Earnings", up: "Live for", ads: "Time until ads" };
  const NUM_STARS = ["now", "avg", "chatters", "follows", "subs", "bits", "cash", "ads"]; // before anyone's picked
  const NUM_DROP = ["follows", "chatters", "up", "peak", "bits", "subs", "cash", "ads", "avg"]; // no room: these go, in this order
  const NUM_CHANS = 116; // the channel pictures keep this much of the bar (three of them)
  const numStars = () => S.stars || NUM_STARS;
  let numsAll = []; // every number of the main stream, starred or not
  let numsBtn = null, numsCard = null, numsEars = null, numsSized = null;
  function numsButton() {
    if (!numsBtn) {
      numsBtn = make("button", "tbc-dash__numsbtn"); // one button, moved along when the bar is drawn again
      numsBtn.type = "button";
      numsBtn.innerHTML = ICON.scrollF;
      numsBtn.title = "This stream's numbers: star the ones you want up here";
      numsBtn.setAttribute("aria-label", numsBtn.title);
      numsBtn.setAttribute("aria-haspopup", "dialog");
      numsBtn.setAttribute("aria-expanded", "false");
      numsBtn.addEventListener("click", () => (numsCard ? numsShut() : numsOpen()));
    }
    return numsBtn;
  }
  function numsOpen() {
    subCardShut();
    numsCard = make("div", "tbc-dash__numscard");
    numsCard.setAttribute("role", "dialog");
    numsCard.setAttribute("aria-label", "This stream's numbers");
    numsCard.append(make("div", "tbc-dash__numshow", "Starred ones show in the bar."));
    root.append(numsCard);
    numsBtn.setAttribute("aria-expanded", "true");
    numsEars = new AbortController();
    const on = { capture: true, signal: numsEars.signal };
    window.addEventListener("pointerdown", (e) => !numsCard.contains(e.target) && !numsBtn.contains(e.target) && numsShut(), on);
    window.addEventListener("blur", (e) => e.target === window && numsShut(), on); // a click in a video or a chat
    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation(); // only this, not the dashboard
      numsShut();
      numsBtn.focus();
    }, on);
    numsDraw();
  }
  function numsShut() {
    numsEars?.abort();
    numsCard?.remove();
    numsEars = numsCard = null;
    numsBtn?.setAttribute("aria-expanded", "false");
  }
  function numsDraw() {
    if (!numsCard) return;
    const stars = numStars();
    const past = numsBtn.closest(".tbc-dash__tally")?.dataset.past === "1";
    const rows = numsAll.map((it) => {
      const key = it.dataset.key;
      let row = numsCard.querySelector(`[data-key="${key}"]`);
      if (!row) { // made once and filled in after, so a star keeps the focus while the numbers move
        row = make("button", "tbc-dash__numsrow");
        row.type = "button";
        row.dataset.key = key;
        const star = make("span", "tbc-dash__numsstar");
        star.innerHTML = ICON.starS;
        row.append(star, make("span", "tbc-dash__numsname"), make("span", "tbc-dash__numsnum"));
        row.addEventListener("click", () => {
          const was = numStars();
          S.stars = was.includes(key) ? was.filter((k) => k !== key) : [...was, key];
          drawModBar();
          save();
        });
      }
      const on = stars.includes(key), tight = on && it.classList.contains("tbc-dash__tal--noroom");
      row.setAttribute("aria-pressed", String(on));
      row.title = tight ? "Starred, but the bar has no room for it right now" : on ? "Take it off the bar" : "Show it in the bar";
      row.children[1].textContent = past && key === "now" ? NUM_NAMES.peak : NUM_NAMES[key];
      if (tight) row.children[1].append(make("small", "", "no room"));
      row.children[2].textContent = it.firstChild.textContent;
      return row;
    });
    // Only what changed is moved: taking a row out would lose the focus on it.
    // (data-extra: a row another file added, which looks after itself.)
    for (const old of numsCard.querySelectorAll(".tbc-dash__numsrow:not([data-extra])")) if (!rows.includes(old)) old.remove();
    rows.forEach((row, i) => numsCard.children[i + 1] !== row && numsCard.insertBefore(row, numsCard.children[i + 1] || null));
    const r = numsBtn.getBoundingClientRect();
    numsCard.style.left = Math.max(8, Math.min(r.right - numsCard.offsetWidth, innerWidth - numsCard.offsetWidth - 8)) + "px";
    numsCard.style.top = r.bottom + 8 + "px";
  }
  // Less room than the numbers need: they go one at a time, the least important first.
  function numsFit() {
    const host = root?.querySelector(".tbc-dash__modbar"), row = host?.querySelector(".tbc-dash__modchans");
    if (!host?.clientWidth || !host.contains(numsBtn)) return numsDraw();
    for (const it of numsAll) it.classList.remove("tbc-dash__tal--noroom");
    const tight = () => host.scrollWidth > host.clientWidth + 1 || (row && row.clientWidth + 1 < Math.min(row.scrollWidth, NUM_CHANS));
    for (const key of NUM_DROP) {
      if (!tight()) break;
      numsAll.find((x) => x.dataset.key === key && x.isConnected)?.classList.add("tbc-dash__tal--noroom");
    }
    numsDraw();
  }
  // The bar gets wider or narrower, or something else joins the numbers.
  function numsWatch(host) {
    numsSized?.disconnect();
    const tally = host.querySelector(".tbc-dash__tally");
    if (!tally) return;
    numsSized = new ResizeObserver(() => numsFit());
    numsSized.observe(host);
    numsSized.observe(tally);
  }

  // ----- Who subbed and who gifted -----
  // The dock shares how many subs there were, never who (their names stay on the streamer's
  // computer). Twitch says each one out loud in chat, though, so while the dashboard is up it
  // listens there itself, without signing in, to the streams on screen that you mod (the owner,
  // 2026-12-26). Kept in this tab only: a refresh keeps them, closing the tab forgets them.
  const SUB_KEPT = "tbcDashSubs"; // in sessionStorage
  const SUB_KEEP_MS = 24 * 3600000;
  const SUB_QUIET_MS = 7 * 60000; // Twitch says something at least every 5 minutes: the line is dead
  let subNames = {}; // channel -> [{ id, at, kind: "new" | "resub" | "gift", who, to, note }]
  try {
    subNames = JSON.parse(sessionStorage[SUB_KEPT] || "{}") || {};
  } catch {}
  let subLine = null, subIn = new Set(), subHeardAt = 0, subTriedAt = 0;
  function subSync() {
    if (!/(^|\.)twitch\.tv$/.test(location.hostname) && !window.tbcTestChat) return; // (the site's demo: made-up channels)
    const up = (l) => info[l]?.live || modded.some((m) => m.login === l && m.live);
    const want = root && tbcAlive() ? new Set(streams().filter((k) => !isVod(k) && up(k) && modded.some((m) => m.login === k))) : new Set();
    if (subLine && (!want.size || Date.now() - subHeardAt > SUB_QUIET_MS)) {
      const old = subLine;
      subLine = null;
      old.close();
    }
    if (!want.size) return;
    if (!subLine) {
      if (Date.now() - subTriedAt < 10000) return; // it just dropped: the next look (15 s) tries again
      return subOpen();
    }
    if (subLine.readyState !== 1) return;
    const say = (word, list) => list.length && subLine.send(`${word} ${list.map((c) => "#" + c).join(",")}`);
    say("PART", [...subIn].filter((c) => !want.has(c)));
    say("JOIN", [...want].filter((c) => !subIn.has(c)));
    subIn = want;
  }
  function subOpen() {
    const line = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
    subLine = line;
    subIn = new Set();
    subHeardAt = subTriedAt = Date.now();
    line.onopen = () => {
      line.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
      line.send("NICK justinfan" + Math.floor(10000 + Math.random() * 89999)); // Twitch's read-only way in, no account
      if (subLine === line) subSync();
    };
    line.onmessage = (e) => {
      subHeardAt = Date.now();
      for (const l of String(e.data).split("\r\n")) {
        if (l.startsWith("PING")) line.send("PONG :tmi.twitch.tv");
        else if (l.startsWith("@") && l.includes(" USERNOTICE #")) subHeard(l);
      }
    };
    line.onclose = () => {
      if (subLine === line) subLine = null;
    };
  }
  function subHeard(l) {
    const m = l.match(/^@(\S+) \S+ USERNOTICE #(\w+)/);
    if (!m) return;
    const tag = {};
    for (const part of m[1].split(";")) {
      const i = part.indexOf("=");
      tag[part.slice(0, i)] = part.slice(i + 1).replace(/\\(.)/g, (_, c) => ({ s: " ", ":": ";", r: "", n: " " })[c] ?? c).trim();
    }
    const hidden = tag.login === "ananonymousgifter";
    const it = { id: tag.id, at: Number(tag["tmi-sent-ts"]) || Date.now(), who: hidden ? "Anonymous" : tag["display-name"] || tag.login };
    const kind = tag["msg-id"];
    if (kind === "sub" || kind === "primepaidupgrade") it.kind = "new";
    else if (kind === "resub") {
      it.kind = "resub";
      const months = Number(tag["msg-param-cumulative-months"]) || 0;
      if (months) it.note = `${months} ${months === 1 ? "month" : "months"}`;
    } else if (kind === "giftpaidupgrade" || kind === "anongiftpaidupgrade") {
      it.kind = "new";
      it.note = `kept the gift from ${tag["msg-param-sender-name"] || tag["msg-param-sender-login"] || "Anonymous"}`;
    } else if (kind === "subgift") { // (a pile of gifts is one of these for each person too)
      it.kind = "gift";
      it.to = tag["msg-param-recipient-display-name"] || tag["msg-param-recipient-user-name"];
    } else return;
    const list = (subNames[m[2]] ||= []);
    if (!it.who || list.some((x) => x.id === it.id)) return;
    list.push(it);
    for (const [c, all] of Object.entries(subNames)) {
      subNames[c] = all.filter((x) => Date.now() - x.at < SUB_KEEP_MS);
      if (!subNames[c].length) delete subNames[c];
    }
    try {
      sessionStorage[SUB_KEPT] = JSON.stringify(subNames);
    } catch {}
    subCardDraw();
  }

  // The names, in a card under the Subs number while the mouse is on either.
  let subCard = null, subCardTimer = 0;
  const subCardKeep = () => clearTimeout(subCardTimer);
  const subCardLeave = () => {
    clearTimeout(subCardTimer);
    subCardTimer = setTimeout(subCardShut, 250);
  };
  function subCardShut() {
    clearTimeout(subCardTimer);
    subCard?.remove();
    subCard = null;
  }
  function subCardOpen() {
    subCardKeep();
    if (!subCard) {
      subCard = make("div", "tbc-dash__subcard");
      subCard.addEventListener("mouseenter", subCardKeep);
      subCard.addEventListener("mouseleave", subCardLeave);
      root.append(subCard);
    }
    subCardDraw();
  }
  function subCardDraw() {
    if (!subCard) return;
    const it = root?.querySelector(".tbc-dash__tal--subs");
    if (!it?.tbcSubs) return subCardShut(); // another stream, with no names to show
    const { owner, t, words } = it.tbcSubs;
    const list = (subNames[owner] || []).filter((x) => x.at >= Date.parse(t.stream) - SAME_MS);
    const at = subCard.scrollTop;
    subCard.replaceChildren(make("div", "tbc-dash__subsum", words));
    const part = (title, rows) => {
      if (!rows.length) return;
      subCard.append(make("b", "tbc-dash__subhead", title));
      for (const [who, note] of rows) {
        const row = make("div", "tbc-dash__subrow");
        row.append(make("span", "tbc-dash__subwho", who));
        if (note) row.append(make("span", "tbc-dash__subnote", note));
        subCard.append(row);
      }
    };
    const gifts = new Map();
    for (const x of list) if (x.kind === "gift") gifts.set(x.who, [...(gifts.get(x.who) || []), x.to || "someone"]);
    part("Gifted", [...gifts].sort((a, b) => b[1].length - a[1].length).map(([who, to]) => [`${who} · ${to.length}`, `to ${to.join(", ")}`]));
    part("New subs", list.filter((x) => x.kind === "new").map((x) => [x.who, x.note]));
    part("Resubs", list.filter((x) => x.kind === "resub").map((x) => [x.who, x.note]));
    const missed = Math.max(0, (Number(t.subs) || 0) - list.length);
    if (missed) subCard.append(make("div", "tbc-dash__submissed", `No ${missed === 1 ? "name" : "names"} for ${missed}: StreamSpace wasn't open here when ${missed === 1 ? "it" : "they"} came in.`));
    const r = it.getBoundingClientRect();
    if (!r.width) return subCardShut(); // no room for the number any more
    subCard.style.left = Math.max(8, Math.min(r.left + r.width / 2 - subCard.offsetWidth / 2, innerWidth - subCard.offsetWidth - 8)) + "px";
    subCard.style.top = r.bottom + 8 + "px";
    subCard.scrollTop = at;
  }

  // `past`: the past broadcast on screen. The numbers are that stream's, so the most who watched
  // stands where the viewers right now would, and there's no time until ads.
  function modTally(owner, t, now, live, past, up) {
    const box = make("div", "tbc-dash__tally");
    const name = nameOf(owner);
    box.classList.toggle("tbc-dash__tally--last", !live || !!past);
    if (past) {
      const at = pastStats.get(past)?.at;
      box.title = `${name}'s stream${at ? ` on ${day(at)}` : ""}`;
    } else if (!live) box.title = t ? `${name}'s last stream${t.at ? ` (ended ${day(t.at)})` : ""}` : "";
    const stars = numStars();
    numsAll = [];
    const item = (key, num, label, title) => {
      const it = make("span", `tbc-dash__tal tbc-dash__tal--${key}`);
      it.title = title;
      it.dataset.key = key;
      it.append(make("b", "", num), make("span", "", label));
      numsAll.push(it);
      if (stars.includes(key)) box.append(it);
      return it;
    };
    const n = (k) => Number(t?.[k]) || 0;
    const dash = (k) => (t ? viewers(n(k)) : "–");
    const wait = past ? "No numbers were kept for this stream" : `Shows once ${name}'s OBS dock has been open on StreamSpace`;
    if (past) item("now", dash("peak"), "peak", t ? `The most watching at once this stream: ${n("peak")}` : wait);
    else item("now", viewers(now), "viewers", live ? `Watching right now: ${now}` : `${name} isn't live`);
    item("avg", dash("avg"), "avg", t ? `Average viewers this stream: ${n("avg")}. Highest: ${n("peak")}. Twitch's Path to Partner asks for 6 streams a month that each average ${PARTNER_AVG}.` : wait)
      .classList.toggle("tbc-dash__tal--there", n("avg") >= PARTNER_AVG);
    if (!past) item("peak", dash("peak"), "peak", t ? `The most watching at once this stream: ${n("peak")}` : wait);
    item("chatters", dash("chatters"), "chatters", t ? "Active chatters: people who've said something in chat in the last 10 minutes" : wait);
    item("follows", dash("follows"), "follows", t ? "New followers this stream" : wait);
    const words = t ? `${Math.max(0, n("subs") - n("gifts") - n("resubs"))} new · ${n("resubs")} ${n("resubs") === 1 ? "resub" : "resubs"} · ${n("gifts")} ${n("gifts") === 1 ? "gift" : "gifts"}` : wait;
    const subs = item("subs", dash("subs"), "subs", t && !past ? "" : words);
    if (t && !past) { // the names are in a card of their own, with these words on top
      subs.tbcSubs = { owner, t, words };
      subs.addEventListener("mouseenter", subCardOpen);
      subs.addEventListener("mouseleave", subCardLeave);
    }
    item("bits", dash("bits"), "bits", t ? `Bits cheered this stream: ${n("bits").toLocaleString()}` : wait);
    const cash = tbcStreamCash(t, modded.find((m) => m.login === owner)?.type);
    if (cash) item("cash", cash[0], "", cash[1]).lastChild.replaceWith(tbcCashBadge(cash[2]));
    if (past) {
      box.dataset.past = "1";
      box.append(numsButton());
      return box;
    }
    box.dataset.owner = owner; // (your own copy's counter goes by these two)
    box.dataset.live = live ? "1" : "";
    item("up", up || "–", "live", up ? `How long this stream has been live: ${up}` : `${name} isn't live`);
    const said = adSays(owner, live);
    const ads = item("ads", ...said); // after a line of its own
    ads.classList.toggle("tbc-dash__tal--soon", !!said[3]);
    ads.classList.toggle("tbc-dash__tal--adson", !!said[4]);
    ads.dataset.owner = owner;
    ads.dataset.live = live ? "1" : "";
    box.append(numsButton());
    return box;
  }
  // Your connections who are on StreamSpace right now, the ones who aren't away first.
  const friendsOn = () => circle.filter((c) => c.online && c.login !== secretMe.me).sort((a, b) => !!a.idle - !!b.idle || a.login.localeCompare(b.login));
  // The right end of the bar: a small button that says which pictures these are (and, on a
  // stream you mod, switches between your friends online and the mods here), then the pictures.
  function facesBox(owner, kind, on, pals, canMods) {
    const box = make("div", "tbc-dash__modson");
    box.setAttribute("role", "group");
    const mods = kind === "mods";
    box.setAttribute("aria-label", mods ? "Mods here" : "Friends online");
    const b = make(canMods ? "button" : "span", `tbc-dash__facesbtn tbc-dash__facesbtn--${kind}`);
    b.innerHTML = mods ? ICON.swordF : ICON.peopleF;
    b.title = mods ? "Mods here. Click for your friends online" : canMods ? "Your friends online. Click for the mods here" : "Your friends online";
    if (canMods) {
      b.type = "button";
      b.setAttribute("aria-label", b.title);
      b.addEventListener("click", () => {
        S.faces = mods ? "friends" : "mods";
        modBarWas = "";
        drawModBar();
        save();
        root.querySelector(".tbc-dash__facesbtn")?.focus(); // the bar was drawn again
      });
    } else {
      b.setAttribute("role", "img");
      b.setAttribute("aria-label", b.title);
    }
    box.append(b);
    if (mods) modFaces(box, owner, on);
    else {
      for (const [i, c] of pals.slice(0, FACES_MAX).entries()) {
        const f = make("span", `tbc-dash__modring tbc-dash__modring--${c.idle ? "20" : "5"}`);
        faceAt(f, i);
        f.append(modFace(c.login, facePics[c.login], "tbc-dash__modface"));
        f.title = `${c.login} · ${c.idle ? "away" : "online"}`;
        box.append(f);
      }
      if (pals.length > 6) {
        const more = make("span", `tbc-dash__modsnone${pals.length <= FACES_MAX ? " tbc-dash__modsmore" : ""}`, `+${pals.length - 6}`);
        more.title = pals.slice(6).map((c) => c.login).join(", ");
        box.append(more);
      }
    }
    if (!(mods ? on : pals).length) box.append(make("span", "tbc-dash__modsnone", mods ? "No mods here right now" : "No friends online"));
    return box;
  }
  // Behind the two logos: a pixel nebula printed in halftone dots (the owner, 2026-12-27, after a
  // look he liked; written for here, plain canvas). The bar's left 420px is a grid of 4px
  // cells. Each cell reads how thick the gas is there (layered soft noise, bent by itself so it
  // looks like wisps, slowly drifting), snapped to a few steps with an ordered dither, then
  // printed: a flat dark square with a round dot on it, bigger and brighter where the gas is
  // thick, until the dots run together. It thins out to the right until there's none (and
  // styles.css fades it too). In our own colors: blue, with a little purple; green on a stream
  // you mod; pink on one you're a VIP in. A few frames a second, none while the tab is hidden.
  const NEB_W = 420, NEB_H = 44, NEB_CELL = 4;
  const NEB_INKS = {
    blue: [[10, 20, 52], [27, 66, 136], [79, 141, 230], [169, 205, 246], [70, 52, 170]],
    green: [[5, 34, 20], [8, 96, 48], [0, 200, 60], [160, 240, 180], [10, 110, 90]],
    pink: [[44, 12, 36], [132, 30, 96], [255, 79, 174], [255, 196, 228], [120, 50, 170]],
  }; // dark, middle, bright, brightest, and the tint that comes and goes in the middle one
  let nebulaPaint = null; // draws it again right now (roleLook: the color changed)
  function nebulaStart(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), g = canvas.getContext("2d");
    canvas.width = NEB_W * dpr;
    canvas.height = NEB_H * dpr;
    const cols = NEB_W / NEB_CELL, rows = NEB_H / NEB_CELL;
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
    const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    const LEVELS = 6;
    const began = performance.now();
    const paint = () => {
      const ink = NEB_INKS[root?.classList.contains("tbc-dash--modding") ? "green" : root?.classList.contains("tbc-dash--vip") ? "pink" : "blue"];
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const t = still ? 3 : (performance.now() - began) / 1000 * 0.05;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, NEB_W, NEB_H);
      for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
        const u = cx / rows * 0.62, v = cy / rows * 0.62; // (the same scale both ways)
        const qx = fbm(u + t * 0.7, v), qy = fbm(u + 5.2, v + 1.3 - t * 0.5);
        const n = fbm(u + 1.5 * qx + t * 0.4, v + 1.5 * qy - t * 0.25);
        const off = 1 - cx / cols; // 1 at the left edge ... 0 where it ends
        const d = step(0.52, 0.9, n + 0.1 * off) * Math.min(1, off * 1.7);
        const dither = (BAYER[(cx % 4) + (cy % 4) * 4] + 0.5) / 16;
        const dq = Math.max(0, Math.min(1, Math.floor(d * LEVELS + dither) / LEVELS));
        const x = cx * NEB_CELL, y = cy * NEB_CELL;
        const mid = mix(ink[1], ink[4], step(0.4, 0.62, fbm(u * 0.45 + 11, v * 0.45 - 3 + t * 0.2)));
        if (dq > 0) { // the square under the dot
          const c = mix(ink[0], mid, dq * 0.6);
          g.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${0.4 + dq * 0.25})`;
          g.fillRect(x, y, NEB_CELL, NEB_CELL);
        }
        // The dot: a faint mesh where there's no gas, running together where it's thick.
        const r = (0.12 + (0.58 - 0.12) * Math.sqrt(dq)) * NEB_CELL;
        const c = dq === 0 ? ink[1] : mix(mid, mix(ink[2], ink[3], 0.12), dq * 0.7); // kept low: no bright whites, little contrast (the owner, 2026-12-27)
        g.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${dq === 0 ? 0.16 * off : 0.5 + dq * 0.2})`;
        g.beginPath();
        g.arc(x + NEB_CELL / 2, y + NEB_CELL / 2, r, 0, 6.2832);
        g.fill();
      }
    };
    paint();
    nebulaPaint = paint;
    let inkWas = "";
    const timer = setInterval(() => {
      if (!canvas.isConnected) return clearInterval(timer); // the dashboard was closed
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches, inkNow = root?.className || "";
      if (document.hidden || (still && inkNow === inkWas)) return;
      inkWas = inkNow;
      paint();
    }, 500); // (twice a second: the drift is by the clock, so it moves as fast as before. Eight times a second was over a millisecond each on the thread every stream shares.)
  }

  // The stars behind the two logos, as pixel art: single pixels, small plus-shaped ones, and a
  // few bigger sparkles with a bright middle. Two sets that blink out of step (styles.css).
  function pixelSky() {
    const px = (x, y, u, color, a = 1, w = 1, h = 1) => `<rect x="${x}" y="${y}" width="${u * w}" height="${u * h}" fill="${color}" opacity="${a}"/>`;
    const STAR = {
      dot: (x, y, u, c) => px(x, y, u, c),
      plus: (x, y, u, c) => px(x - u, y, u, c, 0.75, 3) + px(x, y - u, u, c, 0.75, 1, 3) + px(x, y, u, "#eef6ff"),
      spark: (x, y, u, c) => px(x - 2 * u, y, u, c, 0.5, 5) + px(x, y - 2 * u, u, c, 0.5, 1, 5) + px(x - u, y, u, c, 0.9, 3) + px(x, y - u, u, c, 0.9, 1, 3) + px(x, y, u, "#eef6ff"),
    };
    const BLUE = "#b4d2ff", WHITE = "#eef6ff", GOLD = "#ffe9a8";
    const sets = [
      [["spark", 14, 12, 2, BLUE], ["dot", 52, 34, 2, WHITE], ["plus", 96, 8, 1, WHITE], ["dot", 134, 30, 1, BLUE], ["plus", 172, 14, 2, GOLD], ["dot", 214, 36, 2, BLUE], ["plus", 250, 10, 1, WHITE]],
      [["plus", 36, 32, 1, WHITE], ["dot", 70, 6, 2, BLUE], ["spark", 118, 34, 1, GOLD], ["dot", 150, 8, 1, WHITE], ["plus", 196, 32, 1, BLUE], ["dot", 232, 20, 1, WHITE], ["dot", 276, 30, 2, BLUE]],
    ];
    return sets.map((set) => `<svg class="tbc-dash__skystars" viewBox="0 0 300 44" width="300" height="44" shape-rendering="crispEdges">${set.map(([k, ...at]) => STAR[k](...at)).join("")}</svg>`).join("");
  }

  // The pictures overlap, the first on top;  // The pictures overlap, the first on top; with the mouse on them they all come apart, the
  // ones past the sixth too (the owner, 2026-12-27).
  const FACES_MAX = 14;
  function faceAt(f, i) {
    f.style.zIndex = String(FACES_MAX - i);
    f.classList.toggle("tbc-dash__modring--extra", i >= 6);
  }
  // The mods' pictures, with no words (the owner, 2026-12-22): the ring says how lately they chatted.
  function modFaces(box, owner, on) {
    for (const [i, l] of on.slice(0, FACES_MAX).entries()) {
      const f = make("span", `tbc-dash__modring tbc-dash__modring--${modRing(heardAt(owner, l))}`);
      faceAt(f, i);
      f.append(modFace(l, facePics[l], "tbc-dash__modface"));
      const says = () => {
        const at = heardAt(owner, l), min = Math.round((Date.now() - at) / 60000);
        f.title = `${l} · ${!at ? "hasn't chatted in 30 minutes" : min < 1 ? "chatted just now" : `chatted ${min} min ago`}`;
      };
      says();
      f.addEventListener("mouseenter", says); // the minutes as they are now
      box.append(f);
    }
    if (on.length > 6) {
      const more = make("span", `tbc-dash__modsnone${on.length <= FACES_MAX ? " tbc-dash__modsmore" : ""}`, `+${on.length - 6}`);
      more.title = on.slice(6).join(", ");
      box.append(more);
    }
  }

  // ===== Secret Chat ===================================================================
  // A line in the main stream's chat for your connections, never the streamer: to the relay a
  // chat note marked secret, as modtalk.js sends from Twitch's chat header. It keeps its place
  // by the newest line in that chat. With no line there (nobody's streaming and it's quiet, or
  // that chat is closed here) it goes by your own name and words instead.
  // The box is in two places: popped up over the bar, and in the Secret Chat module (the owner,
  // 2026-12-26). What you type is in both, so it's there whichever you go to.

  const SECRET_MAX = 300; // the relay's longest chat note
  const SECRET_ECHO_MS = 8000; // the relay sends it back when it's posted; none by then: it didn't go
  const secret = { open: false, note: "", bad: false, on: "" }; // on: the channel the note is about
  // A box is for the main stream's chat, or (in a chat's own Secret Chat list) for that chat's.
  // What you type is in every box for the same channel.
  const secretMain = () => chanOf(S?.main || "");
  const secretOf = (form) => form.dataset.channel || secretMain();
  const secretTexts = (channel) => [...(root?.querySelectorAll(".tbc-dash__secretform") || [])].filter((f) => secretOf(f) === channel).map((f) => f.querySelector(".tbc-dash__secrettext"));
  const secretWords = (channel = secretMain()) => secretTexts(channel)[0]?.value || "";
  const secretFill = (v, channel = secretMain()) => secretTexts(channel).forEach((t) => t.value !== v && (t.value = v));
  // The module is on screen, with its box showing.
  const secretMod = () => toolOn(SECRET) && !S.chatFold.has(SECRET);
  let secretPort = null;
  let secretMe = { me: null, features: [], mutual: [] }; // mutual: who you're connected with
  let secretWait = null; // { body, channel, timer }: sent, not heard back yet
  let secretLate = null; // the same, given back to the box: it can still go a little later

  function secretConnect() {
    if (secretPort || !tbcAlive()) return;
    try {
      secretPort = chrome.runtime.connect({ name: "hub" });
    } catch {
      return; // the extension was reloaded under this page
    }
    secretPort.onMessage.addListener(secretHeard);
    secretPort.onDisconnect.addListener(() => {
      secretPort = null;
      statsAsked = ""; // a new line: ask for the numbers again
      pastAgain();
      if (root) setTimeout(secretConnect, 1000);
    });
    drawModBar(); // asks for the streamer's numbers right away
  }

  function secretHeard(m) {
    if (m.t === "stats") { // (your own work hours come as "stats" too, with no "stream")
      if (typeof m.owner !== "string" || !m.s?.stream) return;
      modStats.set(m.owner, m.s);
      freshStats.add(m.owner);
      keepLast();
      return drawModBar();
    }
    if (m.t === "statsPast") return pastGot(m);
    if (m.t === "streamInfo") {
      if (typeof m.owner !== "string") return;
      const had = JSON.stringify(modInfo.get(m.owner) || null);
      modInfo.set(m.owner, m.info || null);
      if (root && had !== JSON.stringify(m.info || null)) draw();
      return;
    }
    if (m.t === "toolDone") return editDone(m);
    // A past broadcast's chat: StreamSpace's own lines in it (notesAsk).
    if (m.t === "notes") return m.log ? notesGot(m) : liveGot(m);
    if (m.t === "note" || m.t === "feed") noteIn(m.n);
    if (m.t === "note") liveIn(m.n);
    if (m.t === "team") return teamIn(m);
    if (m.t === "teamList") return teamGot(m);
    if (m.t === "error" && m.team) return teamBack(m.team, String(m.why || "It didn't go. Try again."));
    if (m.t === "needSignin") for (const channel of teams.keys()) teamBack(channel, "Click the StreamSpace button at the top of Twitch and sign in first.");
    if (m.t === "unnote" || m.t === "unfeed") {
      liveOut(m.id);
      return noteOut(m.id);
    }
    if (m.t === "ads") {
      if (typeof m.owner !== "string") return;
      modAds.set(m.owner, m.ad || null);
      return tickAds();
    }
    if (m.t === "hubUp") {
      statsAsked = "";
      pastAgain();
      notesAgain();
      livesAgain();
      teamsAgain();
      return drawModBar();
    }
    if (m.t === "people") {
      const was = quickTo();
      secretMe = { me: m.me || null, features: m.features || [], mutual: m.mutual || [], teamOf: m.teamOf || [] };
      peopleKnown = true;
      teamsCheck();
      if (was !== quickTo() && root && !sliding) drawStats(); // its button comes or goes
      circle = Array.isArray(m.circle) ? m.circle : [];
      drawModBar();
      if (root && !sliding) teamRail();
      if (root && !sliding) drawWhichAll(); // a chat's Streamer messages and Secret Chat buttons come or go
      coDraw();
      for (const channel of lives.keys()) liveDraw(channel); // a Secret Chat list that was waiting to know who you are
      keepLast();
    }
    else if (m.t === "note" && m.n?.from && m.n.from === secretMe.me) {
      const was = secretWait || secretLate;
      if (!was || m.n.channel !== was.channel || m.n.re || m.n.reacts) return; // (reacts: an older line of yours somebody reacted to)
      clearTimeout(was.timer);
      if (was === secretLate && secretWords(was.channel) === was.body) secretFill("", was.channel);
      secretWait = secretLate = null;
      secretSay(`Posted in ${nameOf(was.channel)}'s chat.`, false, was.channel);
    } else if (secretWait && (m.t === "needSignin" || m.t === "error")) {
      secretBack(m.t === "error" ? String(m.why || "It didn't go. Try again.") : "Click the StreamSpace button at the top of Twitch and sign in first.");
      secretLate = null; // refused, so it won't go later
    } else if (m.t === "signedOut") {
      secretMe = { me: null, features: [], mutual: [] };
      teams.clear();
      if (!peopleKnown) {
        peopleKnown = true;
        drawModBar();
      }
      if (!sliding && root) {
        drawStats();
        teamRail();
        drawWhichAll();
      }
    } else return;
    drawSecret();
  }

  function secretSay(text, bad, channel = (secretWait || secretLate)?.channel || secretMain()) {
    secret.note = text;
    secret.bad = !!bad;
    secret.on = channel;
    drawSecret();
  }
  // It didn't go: the words come back, unless you've started on something else.
  function secretBack(why) {
    clearTimeout(secretWait.timer);
    secretLate = secretWait;
    secretWait = null;
    if (!secretWords(secretLate.channel)) secretFill(secretLate.body, secretLate.channel);
    secretSay(why, true);
  }

  function secretSend(channel = secretMain()) {
    const body = secretWords(channel).replace(/\s+/g, " ").trim().slice(0, SECRET_MAX);
    if (!body || !channel || secretWait) return;
    if (!secretPort) secretConnect();
    if (!secretPort) return secretSay("Refresh Twitch and try again.", true, channel);
    const { me, features } = secretMe;
    if (!me) return secretSay("StreamSpace isn't signed in here yet. Click the StreamSpace button at the top of Twitch, or try again in a moment.", true, channel);
    // Never let an older relay show one to the streamer.
    if (channel !== me && !features.includes("secretNotes")) return secretSay("StreamSpace isn't ready yet. Nothing was sent. Try again in a moment.", true, channel);
    let line = null;
    try {
      line = channel === me ? null : tbcNewestLine(panels.get(channel)?.querySelector("iframe")?.contentDocument);
    } catch {} // a chat still loading
    line ||= { chatter: me, chatterName: me, text: body };
    secretLate = null;
    secretPort.postMessage({ t: "note", secret: true, channel, ...line, body }); // the relay's clock says when
    secretFill("", channel);
    secretWait = { body, channel, timer: setTimeout(() => secretWait && secretBack("It didn't go: StreamSpace isn't connected right now. Your words are back in the box."), SECRET_ECHO_MS) };
    secretSay("Sending…");
  }

  function secretToggle(on = !secret.open) {
    if (on && S?.main && secretMod()) { // the module's box is right there: type in that one
      showRow(SECRET);
      return panels.get(SECRET)?.querySelector(".tbc-dash__secrettext")?.focus();
    }
    secret.open = on && !!S?.main;
    if (secret.open) quickOpen = false; // they pop up in the same place
    secret.note = "";
    if (secret.open) secretConnect();
    drawStats();
    root.querySelector(secret.open ? ".tbc-dash__secret .tbc-dash__secrettext" : ".tbc-dash__secretbtn:not(.tbc-dash__whisperbtn, .tbc-dash__pinmain)")?.focus();
  }

  // The box, over the right end of the bar. Made once, so what you're typing stays put.
  function secretBox() {
    const box = make("form", "tbc-dash__secret");
    box.hidden = true;
    const head = make("div", "tbc-dash__secrethead");
    const x = make("button", "tbc-dash__x", "×");
    x.type = "button";
    x.title = "Close Secret Chat";
    x.setAttribute("aria-label", x.title);
    x.addEventListener("click", () => secretToggle(false));
    head.append(make("b", "", "Secret Chat"), x);
    box.append(head);
    return secretForm(box, () => secretToggle(false));
  }
  // The same in the module's card.
  const secretSize = new ResizeObserver(() => sizeStage()); // the card is as tall as its box
  function secretBody() {
    const box = secretForm(make("form", "tbc-dash__chat tbc-dash__secretmod"), () => document.activeElement?.blur());
    box.querySelector("textarea").value = secretWords();
    secretSize.disconnect();
    secretSize.observe(box);
    secretConnect();
    return box;
  }
  function secretForm(box, escape, channel) {
    box.classList.add("tbc-dash__secretform");
    if (channel) box.dataset.channel = channel; // its own chat's, not the main stream's
    box.setAttribute("aria-label", "Secret Chat");
    const row = make("div", "tbc-dash__secretrow");
    const text = make("textarea", "tbc-dash__secrettext");
    text.rows = 2;
    text.maxLength = SECRET_MAX;
    text.placeholder = "Message your connections";
    text.setAttribute("aria-label", "Secret Chat message");
    text.addEventListener("input", () => secretFill(text.value, secretOf(box)));
    const go = make("button", "tbc-dash__secretgo", "Send");
    go.type = "submit";
    row.append(text, go);
    // The strip beside Send is part of the box: a click there puts the typing mark in the words.
    row.addEventListener("mousedown", (e) => {
      if (e.target !== row) return;
      e.preventDefault();
      text.focus();
    });
    const note = make("p", "tbc-dash__secretnote");
    note.setAttribute("role", "status");
    box.append(make("p", "tbc-dash__secretwhere"), row, note);
    // Typing here isn't for Twitch's keyboard shortcuts.
    for (const type of ["keydown", "keyup", "keypress"]) box.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type !== "keydown" || e.isComposing) return;
      if (e.key === "Escape") escape();
      else if (e.key === "Enter" && !e.shiftKey && e.target === text) {
        e.preventDefault();
        secretSend(secretOf(box));
      }
    });
    box.addEventListener("submit", (e) => {
      e.preventDefault();
      secretSend(secretOf(box));
      text.focus();
    });
    return box;
  }

  function drawSecret() {
    const pop = root?.querySelector(".tbc-dash__secret");
    if (!pop) return;
    if (!S.main || secretMod()) secret.open = false; // one box at a time
    pop.hidden = !secret.open;
    for (const box of root.querySelectorAll(".tbc-dash__secretform")) {
      const channel = secretOf(box);
      const name = nameOf(channel);
      box.querySelector(".tbc-dash__secretwhere").textContent = !channel ? "Click a channel on the left to use this." : channel === secretMe.me ? "In your own chat, for your connections." : `In ${name}'s chat, for your connections. ${name} never sees it.`;
      box.querySelector(".tbc-dash__secretgo").disabled = !channel;
      const note = box.querySelector(".tbc-dash__secretnote");
      note.textContent = secret.on === channel ? secret.note : ""; // (one about another stream's chat isn't for this box)
      note.classList.toggle("tbc-dash__secretnote--bad", secret.bad);
    }
  }

  // ===== Streamer messages, from the bar ===============================================
  // A quick way to message the main stream's streamer (the owner, 2026-12-22). Only there when
  // you're connected with them. It's the Streamer messages module's own page in a box over
  // the bar, so what you can send and who sees it are the same. The page loads the first time
  // you open it and then stays, so closing the box doesn't lose what you were typing.

  let quickOpen = false;

  // The main stream's channel isn't one of your pinned ones: a pin, first in this row, that adds
  // it (the owner, 2026-12-29). Once they're pinned it's gone; you unpin where you always have.
  const canPin = () => !!S?.main && !tbcOff.includes("pinchannels") && !pins.some((p) => p.login === chanOf(S.main));
  function pinButton() {
    const b = make("button", "tbc-dash__secretbtn tbc-dash__pinmain");
    b.type = "button";
    b.innerHTML = ICON.pin;
    b.dataset.tip = `Pin ${nameOf(chanOf(S.main))}`;
    b.setAttribute("aria-label", `Pin ${nameOf(chanOf(S.main))} to your channels on the left`);
    b.addEventListener("click", () => {
      if (!tbcAlive() || !canPin()) return;
      const login = chanOf(S.main), one = { login, name: nameOf(login), avatar: picOf(login) };
      // The saved list, not this page's copy: another tab may have just changed it.
      chrome.storage.local.get("pinnedChannels", (d) => {
        const list = Array.isArray(d?.pinnedChannels) ? d.pinnedChannels : [];
        if (!list.some((p) => p.login === login)) chrome.storage.local.set({ pinnedChannels: [...list, one] });
      });
    });
    return b;
  }

  // The streamer it would message, or "" when it shouldn't be there.
  function quickTo() {
    const c = chanOf(S?.main || "");
    return c && c !== secretMe.me && secretMe.mutual.includes(c) ? c : "";
  }

  function quickButton() {
    const b = make("button", "tbc-dash__secretbtn tbc-dash__quickbtn");
    b.type = "button";
    b.innerHTML = ICON.streamer;
    b.dataset.tip = "Streamer messages";
    b.setAttribute("aria-label", `Streamer messages: a quick message to ${nameOf(quickTo())}`);
    b.setAttribute("aria-expanded", String(quickOpen));
    b.addEventListener("click", () => quickToggle());
    return b;
  }

  function quickToggle(on = !quickOpen) {
    quickOpen = on && !!quickTo();
    if (quickOpen) secret.open = false; // they pop up in the same place
    drawStats();
    root.querySelector(quickOpen ? ".tbc-dash__quick iframe" : ".tbc-dash__quickbtn")?.focus();
  }

  function quickBox() {
    const box = make("div", "tbc-dash__quick");
    box.hidden = true;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Streamer messages");
    const head = make("div", "tbc-dash__secrethead");
    const x = make("button", "tbc-dash__x", "×");
    x.type = "button";
    x.title = "Close Streamer messages";
    x.setAttribute("aria-label", x.title);
    x.addEventListener("click", () => quickToggle(false));
    head.append(make("b"), x);
    const frame = make("iframe", "tbc-dash__hub");
    frame.title = "Streamer messages";
    frame.allow = "clipboard-write";
    frame.addEventListener("load", () => {
      hubTold.delete(frame);
      hubTell();
    });
    box.append(head, frame);
    box.addEventListener("keydown", (e) => {
      e.stopPropagation(); // not for Twitch's keyboard shortcuts
      if (e.key === "Escape") quickToggle(false);
    });
    return box;
  }

  function drawQuick() {
    const box = root?.querySelector(".tbc-dash__quick");
    if (!box) return;
    if (!quickTo()) quickOpen = false;
    box.hidden = !quickOpen;
    if (!quickOpen) return;
    box.querySelector("b").textContent = `Message ${nameOf(quickTo())}`;
    const frame = box.querySelector("iframe");
    if (frame.src) return;
    try {
      frame.src = test?.hub ? test.hub(HUBS[MSGS].test) : chrome.runtime.getURL(HUBS[MSGS].page);
    } catch {} // the extension was reloaded under this page
  }

  // ===== Co-stream =====================================================================
  // Two of your connections streaming together (the owner, 2026-12-28). The button on the rail
  // opens a card: tick two people, and it switches on. While it's on, the StreamSpace message
  // boxes (Streamer messages, Messenger, Mod) ask who it's for with just their pictures: one,
  // the other, or both overlapping. The boxes are StreamSpace's own page (dock.js there),
  // which hub-panel.js tells. Kept in this browser: "costream"
  // { on, people: [login, login], pick: "" | login | "both" }.
  // A bar at the top of the card slides between them (the owner): left for one, right for the
  // other, the middle for both, which is where it starts. It's the same choice as the
  // pictures in the message box: moving one moves the other.
  let coState = { on: false, people: [], pick: "" };
  let coCard = null;
  const coAsked = new Set(); // whose picture has been looked up
  const coClean = (v) => {
    const people = Array.isArray(v?.people) ? v.people.filter((l) => typeof l === "string").slice(0, 2) : [];
    const on = !!v?.on && people.length === 2;
    return { on, people, pick: on && ["both", ...people].includes(v.pick) ? v.pick : on ? "both" : "" };
  };
  try {
    chrome.storage.local.get("costream").then((v) => {
      coState = coClean(v.costream);
      coLook();
      if (coState.pick && coState.pick !== v.costream.pick) coSave(coState); // on from before the bar: the message box starts where it does
    }, () => {});
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.costream) return;
      coState = coClean(changes.costream.newValue);
      coLook();
      coDraw();
    });
  } catch {} // the extension was reloaded under this page
  function coSave(next) {
    coState = coClean(next);
    try {
      chrome.storage.local.set({ costream: coState });
    } catch {}
    coLook();
    coDraw();
  }
  // The bar: one of them at each end. (A click on a picture slides it there.)
  function coSlider() {
    const [one, two] = coState.people;
    const stops = [one, "both", two];
    const row = make("div", "tbc-dash__coslide");
    const bar = make("input", "tbc-dash__cobar");
    Object.assign(bar, { type: "range", min: 0, max: 2, step: 1 });
    bar.dataset.co = "#bar";
    bar.setAttribute("aria-label", "Who your message goes to");
    const face = (login, at) => {
      const b = make("button", "tbc-dash__coend");
      b.type = "button";
      b.tabIndex = -1; // (the bar has the keyboard)
      b.title = `Only ${nameOf(login)}`;
      b.setAttribute("aria-label", b.title);
      b.append(coPic(login));
      b.addEventListener("click", () => coSave({ ...coState, pick: stops[at] }));
      return b;
    };
    const ends = [face(one, 0), face(two, 2)];
    // What shows is drawn under the bar itself, so the knob can glide: a beam reaching
    // whoever it goes to, and they glow.
    const track = make("div", "tbc-dash__cotrack");
    const knob = make("i", "tbc-dash__coknob");
    knob.innerHTML = MARK; // StreamSpace's logo, faint (the owner)
    track.append(bar, make("i", "tbc-dash__cobeam"), knob);
    row.append(ends[0], track, ends[1]);
    const look = () => {
      const at = Number(bar.value);
      row.dataset.at = at;
      ends[0].classList.toggle("tbc-dash__coend--off", at === 2);
      ends[1].classList.toggle("tbc-dash__coend--off", at === 0);
      const say = at === 1 ? "Your messages go to both." : `Your messages go to ${nameOf(stops[at])}.`;
      bar.setAttribute("aria-valuetext", say);
      const line = coCard?.querySelector(".tbc-dash__cosay");
      if (line) line.textContent = say;
    };
    row.tbcSet = () => {
      bar.value = stops.indexOf(coState.pick);
      look();
    };
    bar.addEventListener("input", look);
    bar.addEventListener("change", () => coSave({ ...coState, pick: stops[bar.value] })); // let go of
    return row;
  }
  function coPic(login) {
    const url = picOf(login);
    const pic = make(url ? "img" : "span", "tbc-dash__copic", url ? undefined : login[0].toUpperCase());
    if (url) {
      pic.src = url;
      pic.alt = "";
      pic.draggable = false;
    }
    return pic;
  }
  // Pictures and names of anyone the dashboard hasn't come across.
  function coPics(list, then) {
    const need = list.filter((l) => !picOf(l) && !coAsked.has(l)).slice(0, 100);
    if (!need.length) return;
    need.forEach((l) => coAsked.add(l));
    tbcLookup("channels", { logins: need.join(",") }).then((found) => {
      for (const u of found) info[u.login] ||= { live: u.live, viewers: u.viewers, game: u.game, startedAt: u.startedAt, avatar: u.avatar, name: u.displayName };
      then();
    }, () => {});
  }
  function coLook() {
    const b = root?.querySelector(".tbc-dash__cobtn");
    if (!b) return;
    b.classList.toggle("tbc-dash__hubbtn--on", coState.on);
    b.title = coState.on ? `Co-stream is on: ${coState.people.map(nameOf).join(" and ")}` : "Co-stream: message two streamers, one or both";
    b.setAttribute("aria-label", b.title);
    b.setAttribute("aria-expanded", String(!!coCard));
  }
  const coOut = (e) => {
    if (e.type === "blur") return void setTimeout(() => document.activeElement?.tagName === "IFRAME" && coShut()); // a click in a stream or a chat
    if (e.type === "keydown" ? e.key !== "Escape" : e.target.closest?.(".tbc-dash__cocard, .tbc-dash__cobtn")) return;
    if (e.type === "keydown") e.stopPropagation();
    coShut();
  };
  function coShut() {
    for (const type of ["pointerdown", "keydown", "blur"]) window.removeEventListener(type, coOut, true);
    coCard?.remove();
    coCard = null;
    coLook();
  }
  function coOpen() {
    coShut();
    secretConnect();
    coCard = make("div", "tbc-dash__subcard tbc-dash__cocard");
    coCard.setAttribute("role", "dialog");
    coCard.setAttribute("aria-label", "Co-stream");
    root.append(coCard);
    for (const type of ["pointerdown", "keydown", "blur"]) window.addEventListener(type, coOut, true);
    coLook();
    coDraw();
  }
  function coDraw() {
    if (!coCard || !root) return;
    const { on, people } = coState;
    const held = coCard.contains(document.activeElement) ? document.activeElement.dataset.co : "";
    const list = [...new Set([...people, ...secretMe.mutual])];
    // Only who it's going to changed: the bar moves, and the rest stays as it is.
    const key = JSON.stringify([on, secretMe.me, peopleKnown, people, list.map((l) => [l, nameOf(l), picOf(l)])]);
    if (coCard.tbcKey === key) return void coCard.querySelector(".tbc-dash__coslide")?.tbcSet();
    coCard.tbcKey = key;
    const head = make("div", "tbc-dash__cohead");
    const sw = make("button", "tbc-dash__coswitch");
    sw.type = "button";
    sw.dataset.co = "#switch";
    sw.disabled = people.length < 2;
    sw.title = people.length < 2 ? "Pick two people first" : on ? "Switch co-stream off" : "Switch co-stream on";
    sw.setAttribute("role", "switch");
    sw.setAttribute("aria-label", "Co-stream");
    sw.setAttribute("aria-checked", String(on));
    sw.addEventListener("click", () => coSave({ on: !on, people }));
    head.append(make("b", "", "Co-stream"), sw);
    const say = !secretMe.me ? (peopleKnown ? "Sign in to StreamSpace to pick people." : "Getting your connections…")
      : list.length < 2 ? "You need two connections in StreamSpace for this."
      : people.length < 2 ? "Pick the two who are streaming together."
      : on ? "" : "Off. Your message box works as usual.";
    const slide = on ? coSlider() : null;
    coCard.replaceChildren(head, ...(slide ? [slide] : []), make("p", "tbc-dash__cosay", say));
    slide?.tbcSet();
    if (secretMe.me) for (const login of list) {
      const picked = people.includes(login);
      const row = make("button", "tbc-dash__corow");
      row.type = "button";
      row.dataset.co = login;
      row.disabled = !picked && people.length > 1; // two is all: untick one to swap
      row.setAttribute("aria-pressed", String(picked));
      row.append(coPic(login), make("span", "tbc-dash__coname", nameOf(login)), make("span", "tbc-dash__cotick", picked ? "✓" : ""));
      // The second one ticked switches it on; unticking one switches it off.
      row.addEventListener("click", () => {
        const next = picked ? people.filter((l) => l !== login) : [...people, login];
        coSave({ on: next.length === 2, people: next });
      });
      coCard.append(row);
    }
    if (held) coCard.querySelector(`[data-co="${held}"]`)?.focus();
    const b = root.querySelector(".tbc-dash__cobtn").getBoundingClientRect();
    coCard.style.right = `${Math.max(8, innerWidth - b.left + 8)}px`;
    coCard.style.top = `${Math.max(8, Math.min(b.top - 8, innerHeight - coCard.offsetHeight - 8))}px`;
    if (secretMe.me) coPics(list, coDraw);
  }

  // ===== Whispers ======================================================================
  // Your regular Twitch Whispers. Nothing here reads or sends one: the button presses the
  // Whispers button in Twitch's top bar, which is still there underneath, and styles.css
  // (html.tbc-dash-whispers) lifts Twitch's own list and conversations over the dashboard.
  // Clicking away closes the list, as on Twitch.

  const WHISPERS = '[data-a-target="whisper-box-button"]';
  const WHISPER_LIST = '[data-a-target="threads-box-open"]'; // there while the list is up
  let whisperRoom = null; // watches the size of the space over the bar
  let whisperClock = 0; // keeps the unread count current
  let whisperNone = 0; // a timer: Twitch had no Whispers button, and the button says so

  function whispersButton() {
    const b = make("button", "tbc-dash__secretbtn tbc-dash__whisperbtn");
    b.type = "button";
    b.innerHTML = ICON.whisper;
    if (whisperNone) b.append(make("span", "", "Sign in to Twitch first"));
    b.append(make("b", "tbc-dash__whispercount"));
    countWhispers(b);
    b.setAttribute("aria-haspopup", "dialog");
    // Pressing outside the list closes it before the click lands here, so look first.
    let wasOpen = false;
    b.addEventListener("pointerdown", () => (wasOpen = !!document.querySelector(WHISPER_LIST)));
    b.addEventListener("click", () => {
      const was = wasOpen;
      wasOpen = false;
      const theirs = document.querySelector(WHISPERS);
      if (!theirs) {
        clearTimeout(whisperNone);
        whisperNone = setTimeout(() => {
          whisperNone = 0;
          if (root) drawStats();
        }, 3000);
        return drawStats();
      }
      document.documentElement.classList.add("tbc-dash-whispers");
      placeWhispers();
      // Once this click is over, or Twitch takes it for a click away from the list it just opened.
      setTimeout(() => {
        if (root && was === !!document.querySelector(WHISPER_LIST)) theirs.click();
      });
    });
    return b;
  }

  // How many you haven't read: Twitch's own number, off its Whispers button ("99+" at most;
  // there's none when you've read them all). It's there even with the red counts hidden (quietnav.js).
  function countWhispers(b = root?.querySelector(".tbc-dash__whisperbtn")) {
    if (!b) return;
    const n = (document.querySelector(".whispers__pill")?.textContent.match(/\d+\+?/) || [""])[0];
    const count = b.querySelector(".tbc-dash__whispercount");
    if (b.dataset.tip && count.textContent === n) return;
    count.textContent = n;
    count.hidden = !n;
    b.dataset.tip = "Whispers";
    b.setAttribute("aria-label", n ? `Whispers, ${n} unread` : "Whispers");
  }

  // Where they pop up: just over the bar's right end, beside Secret Chat's or Streamer messages' box if one's open.
  function placeWhispers() {
    const left = root?.querySelector(".tbc-dash__left");
    const bar = left?.querySelector(".tbc-dash__stats");
    if (!bar) return;
    const box = left.querySelector(".tbc-dash__secret:not([hidden]), .tbc-dash__quick:not([hidden])");
    const edge = box ? box.getBoundingClientRect().left : left.getBoundingClientRect().right;
    const right = Math.max(10, Math.min(innerWidth - edge + 10, innerWidth - 410)); // (the list is 400 wide)
    const at = document.documentElement.style;
    at.setProperty("--tbc-whisper-right", right + "px");
    at.setProperty("--tbc-whisper-bottom", innerHeight - bar.getBoundingClientRect().top + 8 + "px");
  }

  function whispersAway() {
    whisperRoom?.disconnect();
    whisperRoom = null;
    clearInterval(whisperClock);
    clearTimeout(whisperNone);
    whisperNone = 0;
    const html = document.documentElement;
    html.classList.remove("tbc-dash-whispers");
    html.style.removeProperty("--tbc-whisper-right");
    html.style.removeProperty("--tbc-whisper-bottom");
  }

  // ===== Start =========================================================================

  // The page was opened with the dashboard up, and Twitch took "#streamspace" off the address
  // before we got to look. It always does as its page starts, about a second in; on a slow load
  // that was before us, and you were left on plain Twitch (seen on real Twitch, 2026-12-28).
  // The browser still has the address the page was opened with.
  function askedFor() {
    if (fake) return false;
    try {
      const at = new URL(performance.getEntriesByType("navigation")[0].name);
      return at.hash === HASH && at.pathname === location.pathname && !location.hash && performance.now() < 20000;
    } catch {
      return false;
    }
  }

  // The browser's Back and Forward buttons.
  window.addEventListener("popstate", () => (location.hash === HASH ? show(true) : hide()));

  // Your favorite emotes are in Chrome's synced storage (pins.js): each a name and its id.
  const cleanFavs = (list) => (Array.isArray(list) ? list : []).filter((e) => e && typeof e.name === "string" && e.name).map((e) => ({ name: e.name, id: typeof e.id === "string" || typeof e.id === "number" ? String(e.id) : (String(e.src || "").match(/\/emoticons\/v2\/([^/]+)\//) || [])[1] || "", src: e.id ? "" : String(e.src || "") }));
  try {
    chrome.storage.sync?.get("pinnedEmotes", (d) => {
      if (chrome.runtime.lastError) return;
      favEmotes = cleanFavs(d?.pinnedEmotes);
      if (root) drawRedeems();
    });
  } catch {}
  chrome.storage.local.get(["pinnedChannels", "dashState", "starredRewards", "emoteChannels", "modBarOrder", "chatMods", "quickPhrases", "emoteImages", "dashLast", "streakSaverState", "favModules", "modSpins"], (d) => {
    if (d.modSpins && typeof d.modSpins === "object") spins = d.modSpins;
    saving = d.streakSaverState?.running || null;
    seen = d.dashLast && typeof d.dashLast === "object" ? d.dashLast : {};
    keptWas = JSON.stringify(seen);
    if (!modsKnown && Array.isArray(seen.mods)) modded = seen.mods;
    if (!peopleKnown && seen.quick) secretMe.mutual = [seen.quick];
    // The streamer's numbers from a little while ago, until the new ones come. (Older: another stream's.)
    if (seen.stats?.s && Date.now() - (seen.stats.kept || 0) < CARRY_MS) modStats.set(seen.stats.owner, seen.stats.s);
    if (seen.ad?.ad?.next > Date.now()) modAds.set(seen.ad.owner, seen.ad.ad);
    texts = Array.isArray(d.quickPhrases) ? d.quickPhrases.filter((t) => typeof t === "string") : [];
    textPics = d.emoteImages && typeof d.emoteImages === "object" ? d.emoteImages : {};
    modOrder = Array.isArray(d.modBarOrder) ? d.modBarOrder : [];
    modHeard = d.chatMods && typeof d.chatMods === "object" ? d.chatMods : {};
    emoteChans = d.emoteChannels && typeof d.emoteChannels === "object" ? d.emoteChannels : {};
    pins = Array.isArray(d.pinnedChannels) ? d.pinnedChannels : [];
    starred = d.starredRewards && typeof d.starredRewards === "object" ? d.starredRewards : {};
    saved = d.dashState || {};
    favMods = cleanMods(d.favModules);
    if (location.hash === HASH || askedFor()) show(true); // refreshed with the dashboard up
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes.pinnedEmotes) {
      favEmotes = cleanFavs(changes.pinnedEmotes.newValue);
      if (root) drawRedeems();
    }
    if (area === "local" && changes.modSpins?.newValue) spins = changes.modSpins.newValue; // (another tab's too)
    if (area === "local" && changes.chatMods) {
      modHeard = changes.chatMods.newValue || {};
      drawModBar();
    }
    if (area === "local" && changes.hubToken) { // signed in or out: last time's was the other account's
      seen = { row: seen.row };
      chrome.storage.local.set({ dashLast: seen });
      keptWas = "";
      if (!root) {
        modded = [];
        modStats.clear();
        modAds.clear();
      }
    }
    if (area === "local" && changes.hubToken && root) { // signed in or out
      modded = [];
      modsKnown = false;
      statsAsked = "";
      modStats.clear();
      draw();
      askMods();
    }
    if (area === "local" && changes.emoteChannels) emoteChans = changes.emoteChannels.newValue || {};
    if (area === "local" && (changes.quickPhrases || changes.emoteImages)) {
      if (changes.quickPhrases) texts = (Array.isArray(changes.quickPhrases.newValue) ? changes.quickPhrases.newValue : []).filter((t) => typeof t === "string");
      if (changes.emoteImages) textPics = changes.emoteImages.newValue || {};
      if (root && document.activeElement !== root.querySelector(".tbc-dash__textadd textarea")) drawRedeems();
    }
    if (area === "local" && changes.favModules) { // starred in Chrome's side panel, or another tab
      favMods = cleanMods(changes.favModules.newValue);
      if (root) drawFavs();
    }
    if (area === "local" && changes.starredRewards) {
      starred = changes.starredRewards.newValue || {};
      if (root) drawRedeems();
    }
    if (area === "local") for (const k of Object.keys(changes)) if (k.startsWith("watch:")) watchSaved(k.slice(6), changes[k].newValue);
    if (area === "local" && changes.streakSaverState) {
      saving = changes.streakSaverState.newValue?.running || null;
      if (root) drawRail();
    }
    if (area === "local" && changes.streakSaverMode && root) setTimeout(() => root && drawRail()); // once streaksaver.js has moved its switch
    if (area !== "local" || !changes.pinnedChannels) return;
    pins = changes.pinnedChannels.newValue || [];
    if (root) {
      follows = readFollows();
      draw(); // at once: refresh waits its turn when it has just asked
      refresh();
    }
  });

  // Twitch rebuilds its top bar as you go.
  placeButton();
  tbcWatch(placeButton, 500);
  tbcWatch(watchFollows, 1000);
});
