// The pop-out panel (panel.html): StreamSpace in Chrome's side panel, built like the
// StreamSpace dashboard (dashboard.js, "Tom Tools") and out of the same modules (Alex,
// 2026-12-24: "take the modular design style that we've been using inside Tom Tools and put
// it into the extension").
//
// - a slim bar on top with the logo, and under it the stream you're looking at, whether you
//   mod there or not: its picture, name, title, category, viewers and how long it's been live
//   (Alex, 2026-12-24). It's the Twitch channel in the tab in front (fronttab.js), and the
//   words and numbers are read off that very page (hub.js there), so nothing is looked up;
// - a rail of buttons down the right edge, the dashboard's own icons in the dashboard's order.
//   Each one opens its module or closes it. The arrow at the top folds the rail away, the ×
//   at the bottom closes the panel;
// - the modules, in one column, as the dashboard's cards: a name bar with an arrow that
//   folds the module and a × that closes it. Drag a name bar to move a module up or down,
//   and the gap above a module to resize it. They share the height; with more open than fits,
//   the column scrolls.
//
// The modules are the dashboard's:
// - Redeems: this stream's channel points rewards (starred ones first, a click opens the
//   reward on Twitch and the Redeem press stays yours).
// - Emotes, and Text and commands (your saved texts and your commands, a tab each). An emote or a text goes in Twitch's chat box; sending stays yours (hub.js on
//   Twitch's page does both).
// - Bookmarks: mark this moment on the stream in front, and what you've marked there
//   (vodmarks.js on Twitch's page does the marking and saving; this only asks it).
// - Streamer messages, Messenger, Connections and Mod tools: each is a page of StreamSpace in
//   a frame (hub.html, hub-panel.js), the same pages the dashboard shows. Mod tools is only
//   there while the stream in front is one you mod.
// - Secret Chat: a line in this stream's chat for your connections, never the streamer: the
//   dashboard's box of that name (dashboard.js, "Secret Chat").
// What's open is remembered twice: once for the streams you mod (and your own), once for the
// ones you only watch, which start with Redeems and Secret Chat under it (Alex, 2026-12-24).
// Opened with nothing in it, the panel brings back the modules you had last, or your favorites if
// there weren't any. The star on a module's bar makes it a favorite: favorites come first on the
// rail and in the list that shows while nothing's open. The dashboard's side panel works the
// same way and has the same favorites (Alex, 2026-12-26: the two should be identical).
// They replace the panel's old pages (Mod, Mod tools, Messages, Connections in one frame).
// Settings are where they were: at the bottom of Connections.
//
// Saved in chrome.storage.local: "panelState" { mods: [the open modules, top to bottom],
// watch: [the same, on streams you don't mod],
// modsWas, watchWas: [the last ones you had, for each],
// fold: [the folded ones], rowH: { module: its share of the height }, rtab, railShut }, and
// "favModules": [your favorites], shared with the dashboard. Only on this computer.
//
// dev/panel-harness.html tries it without Chrome: it sets window.tbcPanelTest.
(() => {
  const test = window.tbcPanelTest || null;
  const MARK = '<svg viewBox="70 45 760 760" fill="currentColor" aria-hidden="true"><path d="M125,50l-50,125v475h150v100h100l100-100h125l175-175V50H125ZM650,450l-100,100h-150l-100,100v-100h-125V125h475v325Z"/><path d="M429.87,215.86c0-28.14,23-50.96,51.36-50.96s51.36,22.81,51.36,50.96-23,50.97-51.36,50.97-51.36-22.82-51.36-50.97ZM481.22,279.02c-18.07,0-34.54,6.62-47.21,17.5-7.41-20.96-27.47-36.01-51.13-36.01-14.51,0-27.66,5.69-37.38,14.9-4.9-15.1-19.16-26.04-36.02-26.04-20.89,0-37.83,16.8-37.83,37.54h-.12v65.06h56.98v55.55h80.24v67.42h144.73v-124.23c0-39.59-32.35-71.69-72.25-71.69ZM382.89,251.36c21.29,0,38.54-17.12,38.54-38.25s-17.25-38.24-38.54-38.24-38.53,17.12-38.53,38.24c0,21.13,17.26,38.25,38.53,38.25ZM309.49,242.98c14.85,0,26.9-11.94,26.9-26.69s-12.04-26.69-26.9-26.69-26.89,11.94-26.89,26.69c0,14.74,12.04,26.69,26.89,26.69Z"/></svg>';
  // The name in the logo's own letters (dashboard.js has the same shapes).
  const WORD = '<svg class="tbc-word" viewBox="834 147 3031 459" fill="currentColor" aria-hidden="true"><defs><clipPath id="tbcw-r3"><rect x="2037.6" y="277.0" width="155.0" height="300"/><rect x="2111.8" y="230" width="48.2" height="80"/><circle cx="2160.0" cy="277.0" r="32.6"/></clipPath><clipPath id="tbcw-m6a"><rect x="2037.6" y="277.0" width="300" height="300"/><rect x="2111.8" y="230" width="300" height="300"/></clipPath><clipPath id="tbcw-m6b"><rect x="2099.7999999999997" y="300" width="300" height="300"/><rect x="2111.7999999999997" y="230" width="300" height="300"/></clipPath></defs><path transform="translate(-1492.0 0)" d="M2549.09,424.13c0,17.98-4.38,33.38-13.13,46.19-8.75,12.81-21.68,22.52-38.79,29.12-17.11,6.6-37.92,9.91-62.42,9.91s-43.44-3.58-60.15-10.74c-16.71-7.16-29.04-16.11-37-26.85-7.96-10.74-11.93-21.52-11.93-32.34,0-7.16,2.54-13.29,7.64-18.38,5.09-5.09,11.54-7.64,19.33-7.64,6.84,0,12.09,1.67,15.75,5.01,3.66,3.34,7.16,8.04,10.5,14.08,6.68,11.62,14.68,20.29,23.99,26.02s22,8.59,38.07,8.59c13.05,0,23.75-2.9,32.1-8.71,8.35-5.81,12.53-12.45,12.53-19.93,0-11.46-4.34-19.81-13.01-25.06-8.67-5.25-22.96-10.26-42.84-15.04-22.44-5.57-40.7-11.42-54.78-17.54-14.08-6.12-25.34-14.2-33.78-24.23-8.44-10.02-12.65-22.35-12.65-37,0-13.05,3.9-25.38,11.7-37,7.79-11.61,19.29-20.89,34.49-27.81,15.19-6.92,33.54-10.38,55.02-10.38,16.87,0,32.02,1.75,45.47,5.25,13.45,3.5,24.66,8.2,33.66,14.08,8.99,5.89,15.83,12.41,20.53,19.57,4.69,7.16,7.04,14.16,7.04,21,0,7.48-2.51,13.61-7.52,18.38-5.01,4.77-12.14,7.16-21.36,7.16-6.68,0-12.38-1.91-17.07-5.73-4.7-3.82-10.07-9.55-16.11-17.19-4.93-6.36-10.74-11.46-17.42-15.28s-15.75-5.73-27.21-5.73-21.56,2.51-29.36,7.52c-7.8,5.01-11.7,11.26-11.7,18.74,0,6.84,2.86,12.45,8.59,16.83,5.73,4.38,13.45,8,23.15,10.86,9.7,2.86,23.07,6.37,40.1,10.5,20.21,4.93,36.72,10.82,49.53,17.66,12.81,6.84,22.52,14.92,29.12,24.23,6.6,9.31,9.91,19.93,9.91,31.87Z"/><path transform="translate(261.4 0)" d="M863.96,250.12h7.16v-39.15c0-10.5.28-18.74.84-24.7.56-5.97,2.11-11.1,4.65-15.4,2.54-4.45,6.21-8.07,10.98-10.86,4.77-2.78,10.1-4.18,15.99-4.18,8.27,0,15.75,3.1,22.44,9.31,4.45,4.14,7.28,9.19,8.47,15.16s1.79,14.44,1.79,25.42v44.4h23.87c9.23,0,16.27,2.19,21.12,6.56,4.85,4.38,7.28,9.99,7.28,16.83,0,8.75-3.46,14.88-10.38,18.38-6.92,3.5-16.83,5.25-29.72,5.25h-12.17v119.82c0,10.19.36,18.02,1.07,23.51.72,5.49,2.62,9.95,5.73,13.37,3.1,3.42,8.15,5.13,15.16,5.13,3.82,0,8.99-.68,15.52-2.03,6.52-1.35,11.61-2.03,15.28-2.03,5.25,0,9.98,2.11,14.2,6.33,4.21,4.22,6.33,9.43,6.33,15.63,0,10.5-5.73,18.54-17.19,24.11s-27.93,8.35-49.41,8.35c-20.37,0-35.8-3.42-46.31-10.26-10.5-6.84-17.39-16.31-20.65-28.4-3.26-12.09-4.89-28.24-4.89-48.45v-125.07h-8.59c-9.39,0-16.55-2.23-21.48-6.68-4.93-4.45-7.4-10.1-7.4-16.95s2.58-12.45,7.76-16.83c5.17-4.37,12.69-6.56,22.56-6.56Z"/><g transform="translate(-733.6 0)"><path d="M2107.75,187.11v96.67c8.27-9.55,16.35-17.1,24.23-22.68,7.88-5.57,16.59-9.75,26.14-12.53,9.55-2.78,19.81-4.18,30.79-4.18,16.55,0,31.23,3.5,44.04,10.5,12.81,7,22.87,17.19,30.19,30.55,4.61,7.8,7.72,16.51,9.31,26.14,1.59,9.63,2.39,20.73,2.39,33.3v124.84c0,13.05-2.98,22.91-8.95,29.6-5.97,6.68-13.88,10.02-23.75,10.02-21.48,0-32.22-13.21-32.22-39.62v-110.04c0-20.84-3.1-36.88-9.31-48.1s-17.98-16.83-35.33-16.83c-11.62,0-22.08,3.3-31.39,9.91-9.31,6.6-16.27,15.63-20.89,27.09-3.5,9.71-5.25,26.97-5.25,51.8v86.17c0,12.89-2.91,22.72-8.71,29.48-5.81,6.76-13.89,10.14-24.23,10.14-21.48,0-32.22-13.21-32.22-39.62V187.11c0-13.21,2.82-23.11,8.47-29.72,5.65-6.6,13.56-9.91,23.75-9.91s18.42,3.34,24.23,10.03c5.81,6.68,8.71,16.55,8.71,29.6Z" clip-path="url(#tbcw-r3)"/><circle cx="2075.2" cy="277.0" r="32.6"/></g><path transform="translate(-1970.2 0)" d="M3643.28,392.86h-127.46c.16,14.8,3.14,27.85,8.95,39.14,5.81,11.3,13.52,19.81,23.15,25.54,9.63,5.73,20.25,8.59,31.87,8.59,7.79,0,14.92-.91,21.36-2.74,6.44-1.83,12.69-4.69,18.74-8.59,6.04-3.9,11.61-8.07,16.71-12.53,5.09-4.45,11.7-10.5,19.81-18.14,3.34-2.86,8.12-4.3,14.32-4.3,6.68,0,12.09,1.83,16.23,5.49,4.14,3.66,6.21,8.83,6.21,15.51,0,5.89-2.31,12.77-6.92,20.65-4.62,7.88-11.58,15.44-20.88,22.68-9.31,7.24-21,13.25-35.09,18.02s-30.28,7.16-48.57,7.16c-41.85,0-74.39-11.93-97.62-35.8-23.24-23.87-34.85-56.25-34.85-97.15,0-19.25,2.86-37.12,8.59-53.59,5.73-16.47,14.08-30.59,25.06-42.37,10.98-11.77,24.5-20.8,40.58-27.09,16.07-6.28,33.89-9.43,53.47-9.43,25.46,0,47.3,5.37,65.52,16.11,18.22,10.74,31.87,24.63,40.94,41.65,9.07,17.03,13.61,34.37,13.61,52.03,0,16.39-4.7,27.01-14.08,31.87-9.39,4.86-22.6,7.28-39.62,7.28ZM3515.82,355.86h118.15c-1.59-22.28-7.6-38.94-18.02-50.01-10.42-11.06-24.15-16.59-41.17-16.59s-29.56,5.61-39.98,16.83c-10.42,11.22-16.75,27.81-18.98,49.77Z"/><path transform="translate(-1121.1 0)" d="M3064.67,472.58c-15.75,12.25-30.99,21.44-45.71,27.57-14.72,6.12-31.23,9.19-49.53,9.19-16.71,0-31.39-3.3-44.04-9.91s-22.4-15.55-29.24-26.85c-6.84-11.3-10.26-23.55-10.26-36.76,0-17.82,5.65-33.02,16.95-45.59,11.3-12.57,26.81-21,46.54-25.3,4.14-.96,14.4-3.1,30.79-6.44,16.39-3.34,30.43-6.4,42.13-9.19,11.7-2.78,24.38-6.17,38.07-10.14-.8-17.19-4.26-29.8-10.38-37.83-6.13-8.03-18.82-12.05-38.07-12.05-16.55,0-29,2.31-37.36,6.92-8.35,4.62-15.51,11.54-21.48,20.77-5.97,9.23-10.18,15.32-12.65,18.26-2.47,2.95-7.76,4.42-15.87,4.42-7.32,0-13.65-2.35-18.98-7.04-5.33-4.69-8-10.7-8-18.02,0-11.46,4.06-22.59,12.17-33.42,8.12-10.82,20.77-19.73,37.95-26.73,17.19-7,38.59-10.5,64.21-10.5,28.64,0,51.16,3.38,67.55,10.14,16.39,6.77,27.96,17.47,34.73,32.1,6.76,14.64,10.14,34.05,10.14,58.24,0,15.28-.04,28.25-.12,38.91-.08,10.66-.2,22.52-.36,35.57,0,12.25,2.03,25.03,6.09,38.31,4.06,13.29,6.09,21.84,6.09,25.66,0,6.68-3.14,12.77-9.43,18.26-6.29,5.49-13.41,8.23-21.36,8.23-6.68,0-13.29-3.14-19.81-9.43-6.53-6.28-13.45-15.4-20.77-27.33ZM3060.38,378.3c-9.55,3.5-23.43,7.2-41.65,11.1-18.22,3.9-30.83,6.77-37.83,8.59-7,1.83-13.69,5.41-20.05,10.74-6.37,5.33-9.55,12.77-9.55,22.32s3.74,18.26,11.22,25.18c7.48,6.92,17.26,10.38,29.36,10.38,12.89,0,24.78-2.82,35.68-8.47,10.9-5.65,18.89-12.93,23.99-21.84,5.89-9.86,8.83-26.1,8.83-48.69v-9.31Z"/><g transform="translate(10.3 0)"><path d="M2107.75,187.11v96.67c8.27-9.55,16.35-17.1,24.23-22.68,7.88-5.57,16.59-9.75,26.14-12.53,9.55-2.78,19.81-4.18,30.79-4.18,16.55,0,31.23,3.5,44.04,10.5,12.81,7,22.87,17.19,30.19,30.55,4.61,7.8,7.72,16.51,9.31,26.14,1.59,9.63,2.39,20.73,2.39,33.3v124.84c0,13.05-2.98,22.91-8.95,29.6-5.97,6.68-13.88,10.02-23.75,10.02-21.48,0-32.22-13.21-32.22-39.62v-110.04c0-20.84-3.1-36.88-9.31-48.1s-17.98-16.83-35.33-16.83c-11.62,0-22.08,3.3-31.39,9.91-9.31,6.6-16.27,15.63-20.89,27.09-3.5,9.71-5.25,26.97-5.25,51.8v86.17c0,12.89-2.91,22.72-8.71,29.48-5.81,6.76-13.89,10.14-24.23,10.14-21.48,0-32.22-13.21-32.22-39.62V187.11c0-13.21,2.82-23.11,8.47-29.72,5.65-6.6,13.56-9.91,23.75-9.91s18.42,3.34,24.23,10.03c5.81,6.68,8.71,16.55,8.71,29.6Z" clip-path="url(#tbcw-m6a)"/><circle cx="2075.2" cy="277.0" r="32.6"/></g><g transform="translate(177.3 0)"><path d="M2107.75,187.11v96.67c8.27-9.55,16.35-17.1,24.23-22.68,7.88-5.57,16.59-9.75,26.14-12.53,9.55-2.78,19.81-4.18,30.79-4.18,16.55,0,31.23,3.5,44.04,10.5,12.81,7,22.87,17.19,30.19,30.55,4.61,7.8,7.72,16.51,9.31,26.14,1.59,9.63,2.39,20.73,2.39,33.3v124.84c0,13.05-2.98,22.91-8.95,29.6-5.97,6.68-13.88,10.02-23.75,10.02-21.48,0-32.22-13.21-32.22-39.62v-110.04c0-20.84-3.1-36.88-9.31-48.1s-17.98-16.83-35.33-16.83c-11.62,0-22.08,3.3-31.39,9.91-9.31,6.6-16.27,15.63-20.89,27.09-3.5,9.71-5.25,26.97-5.25,51.8v86.17c0,12.89-2.91,22.72-8.71,29.48-5.81,6.76-13.89,10.14-24.23,10.14-21.48,0-32.22-13.21-32.22-39.62V187.11c0-13.21,2.82-23.11,8.47-29.72,5.65-6.6,13.56-9.91,23.75-9.91s18.42,3.34,24.23,10.03c5.81,6.68,8.71,16.55,8.71,29.6Z" clip-path="url(#tbcw-m6b)"/></g><path transform="translate(164.4 0)" d="M2549.09,424.13c0,17.98-4.38,33.38-13.13,46.19-8.75,12.81-21.68,22.52-38.79,29.12-17.11,6.6-37.92,9.91-62.42,9.91s-43.44-3.58-60.15-10.74c-16.71-7.16-29.04-16.11-37-26.85-7.96-10.74-11.93-21.52-11.93-32.34,0-7.16,2.54-13.29,7.64-18.38,5.09-5.09,11.54-7.64,19.33-7.64,6.84,0,12.09,1.67,15.75,5.01,3.66,3.34,7.16,8.04,10.5,14.08,6.68,11.62,14.68,20.29,23.99,26.02s22,8.59,38.07,8.59c13.05,0,23.75-2.9,32.1-8.71,8.35-5.81,12.53-12.45,12.53-19.93,0-11.46-4.34-19.81-13.01-25.06-8.67-5.25-22.96-10.26-42.84-15.04-22.44-5.57-40.7-11.42-54.78-17.54-14.08-6.12-25.34-14.2-33.78-24.23-8.44-10.02-12.65-22.35-12.65-37,0-13.05,3.9-25.38,11.7-37,7.79-11.61,19.29-20.89,34.49-27.81,15.19-6.92,33.54-10.38,55.02-10.38,16.87,0,32.02,1.75,45.47,5.25,13.45,3.5,24.66,8.2,33.66,14.08,8.99,5.89,15.83,12.41,20.53,19.57,4.69,7.16,7.04,14.16,7.04,21,0,7.48-2.51,13.61-7.52,18.38-5.01,4.77-12.14,7.16-21.36,7.16-6.68,0-12.38-1.91-17.07-5.73-4.7-3.82-10.07-9.55-16.11-17.19-4.93-6.36-10.74-11.46-17.42-15.28s-15.75-5.73-27.21-5.73-21.56,2.51-29.36,7.52c-7.8,5.01-11.7,11.26-11.7,18.74,0,6.84,2.86,12.45,8.59,16.83,5.73,4.38,13.45,8,23.15,10.86,9.7,2.86,23.07,6.37,40.1,10.5,20.21,4.93,36.72,10.82,49.53,17.66,12.81,6.84,22.52,14.92,29.12,24.23,6.6,9.31,9.91,19.93,9.91,31.87Z"/><path transform="translate(158.5 0)" d="M2654.6,280.92v7.88c12.25-15.12,24.98-26.21,38.19-33.3,13.21-7.08,28.17-10.62,44.87-10.62,20.05,0,38.51,5.17,55.38,15.51,16.87,10.35,30.19,25.46,39.98,45.35,9.79,19.89,14.68,43.44,14.68,70.65,0,20.05-2.83,38.47-8.47,55.26-5.65,16.79-13.41,30.87-23.27,42.25-9.87,11.38-21.52,20.13-34.97,26.26-13.45,6.12-27.89,9.19-43.32,9.19-18.62,0-34.25-3.74-46.9-11.22-12.65-7.48-24.7-18.46-36.16-32.94v97.86c0,28.64-10.42,42.96-31.27,42.96-12.26,0-20.37-3.7-24.35-11.1-3.98-7.4-5.97-18.18-5.97-32.34v-281.18c0-12.41,2.7-21.68,8.12-27.81,5.41-6.12,12.81-9.19,22.2-9.19s16.75,3.14,22.56,9.43c5.81,6.29,8.71,15.32,8.71,27.09ZM2782.3,375.68c0-17.19-2.62-31.94-7.88-44.28-5.25-12.33-12.53-21.8-21.84-28.4-9.31-6.6-19.61-9.91-30.91-9.91-17.98,0-33.14,7.08-45.47,21.24-12.33,14.16-18.5,35.01-18.5,62.54,0,25.94,6.12,46.11,18.38,60.51,12.25,14.4,27.45,21.6,45.59,21.6,10.82,0,20.84-3.14,30.08-9.43,9.23-6.29,16.63-15.71,22.2-28.29,5.57-12.57,8.35-27.77,8.35-45.59Z"/><path transform="translate(158.3 0)" d="M3064.67,472.58c-15.75,12.25-30.99,21.44-45.71,27.57-14.72,6.12-31.23,9.19-49.53,9.19-16.71,0-31.39-3.3-44.04-9.91s-22.4-15.55-29.24-26.85c-6.84-11.3-10.26-23.55-10.26-36.76,0-17.82,5.65-33.02,16.95-45.59,11.3-12.57,26.81-21,46.54-25.3,4.14-.96,14.4-3.1,30.79-6.44,16.39-3.34,30.43-6.4,42.13-9.19,11.7-2.78,24.38-6.17,38.07-10.14-.8-17.19-4.26-29.8-10.38-37.83-6.13-8.03-18.82-12.05-38.07-12.05-16.55,0-29,2.31-37.36,6.92-8.35,4.62-15.51,11.54-21.48,20.77-5.97,9.23-10.18,15.32-12.65,18.26-2.47,2.95-7.76,4.42-15.87,4.42-7.32,0-13.65-2.35-18.98-7.04-5.33-4.69-8-10.7-8-18.02,0-11.46,4.06-22.59,12.17-33.42,8.12-10.82,20.77-19.73,37.95-26.73,17.19-7,38.59-10.5,64.21-10.5,28.64,0,51.16,3.38,67.55,10.14,16.39,6.77,27.96,17.47,34.73,32.1,6.76,14.64,10.14,34.05,10.14,58.24,0,15.28-.04,28.25-.12,38.91-.08,10.66-.2,22.52-.36,35.57,0,12.25,2.03,25.03,6.09,38.31,4.06,13.29,6.09,21.84,6.09,25.66,0,6.68-3.14,12.77-9.43,18.26-6.29,5.49-13.41,8.23-21.36,8.23-6.68,0-13.29-3.14-19.81-9.43-6.53-6.28-13.45-15.4-20.77-27.33ZM3060.38,378.3c-9.55,3.5-23.43,7.2-41.65,11.1-18.22,3.9-30.83,6.77-37.83,8.59-7,1.83-13.69,5.41-20.05,10.74-6.37,5.33-9.55,12.77-9.55,22.32s3.74,18.26,11.22,25.18c7.48,6.92,17.26,10.38,29.36,10.38,12.89,0,24.78-2.82,35.68-8.47,10.9-5.65,18.89-12.93,23.99-21.84,5.89-9.86,8.83-26.1,8.83-48.69v-9.31Z"/><path transform="translate(1589.0 0)" d="M1989.61,428.66c0,8.12-2.43,16.79-7.28,26.02-4.86,9.23-12.25,18.02-22.2,26.38-9.95,8.35-22.48,15.08-37.59,20.17-15.12,5.09-32.15,7.64-51.08,7.64-40.26,0-71.69-11.73-94.28-35.21-22.6-23.47-33.89-54.94-33.89-94.4,0-26.73,5.17-50.36,15.51-70.89,10.34-20.53,25.3-36.4,44.87-47.62,19.57-11.22,42.96-16.83,70.17-16.83,16.87,0,32.34,2.47,46.43,7.4,14.08,4.93,26.02,11.3,35.8,19.1,9.79,7.8,17.26,16.11,22.44,24.94,5.17,8.83,7.76,17.07,7.76,24.7s-2.91,14.4-8.71,19.81c-5.81,5.41-12.85,8.12-21.12,8.12-5.41,0-9.91-1.39-13.49-4.18-3.58-2.78-7.6-7.28-12.05-13.49-7.96-12.09-16.27-21.16-24.94-27.21-8.67-6.05-19.69-9.07-33.06-9.07-19.26,0-34.77,7.52-46.54,22.56-11.78,15.04-17.66,35.61-17.66,61.7,0,12.26,1.51,23.51,4.54,33.78,3.02,10.26,7.4,19.02,13.13,26.26,5.73,7.24,12.65,12.73,20.77,16.47,8.12,3.74,17.03,5.61,26.73,5.61,13.05,0,24.23-3.02,33.54-9.07,9.31-6.04,17.54-15.28,24.71-27.69,3.98-7.32,8.27-13.05,12.89-17.19,4.61-4.14,10.26-6.21,16.95-6.21,7.96,0,14.56,3.02,19.81,9.07,5.25,6.05,7.88,12.49,7.88,19.33Z"/><path transform="translate(167.5 0)" d="M3643.28,392.86h-127.46c.16,14.8,3.14,27.85,8.95,39.14,5.81,11.3,13.52,19.81,23.15,25.54,9.63,5.73,20.25,8.59,31.87,8.59,7.79,0,14.92-.91,21.36-2.74,6.44-1.83,12.69-4.69,18.74-8.59,6.04-3.9,11.61-8.07,16.71-12.53,5.09-4.45,11.7-10.5,19.81-18.14,3.34-2.86,8.12-4.3,14.32-4.3,6.68,0,12.09,1.83,16.23,5.49,4.14,3.66,6.21,8.83,6.21,15.51,0,5.89-2.31,12.77-6.92,20.65-4.62,7.88-11.58,15.44-20.88,22.68-9.31,7.24-21,13.25-35.09,18.02s-30.28,7.16-48.57,7.16c-41.85,0-74.39-11.93-97.62-35.8-23.24-23.87-34.85-56.25-34.85-97.15,0-19.25,2.86-37.12,8.59-53.59,5.73-16.47,14.08-30.59,25.06-42.37,10.98-11.77,24.5-20.8,40.58-27.09,16.07-6.28,33.89-9.43,53.47-9.43,25.46,0,47.3,5.37,65.52,16.11,18.22,10.74,31.87,24.63,40.94,41.65,9.07,17.03,13.61,34.37,13.61,52.03,0,16.39-4.7,27.01-14.08,31.87-9.39,4.86-22.6,7.28-39.62,7.28ZM3515.82,355.86h118.15c-1.59-22.28-7.6-38.94-18.02-50.01-10.42-11.06-24.15-16.59-41.17-16.59s-29.56,5.61-39.98,16.83c-10.42,11.22-16.75,27.81-18.98,49.77Z"/></svg>';
  const ICON = {
    streamer: '<svg class="tbc-ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h9A2.5 2.5 0 0 1 16.5 7v7a2.5 2.5 0 0 1-2.5 2.5H9.5L5.5 20v-3.5H5A2.5 2.5 0 0 1 2.5 14V7A2.5 2.5 0 0 1 5 4.5z"/><path d="M19.2 9.2 21.6 7.2a.5.5 0 0 1 .8.4v5.8a.5.5 0 0 1-.8.4L19.2 11.8z"/><path stroke-width="2" d="M6.3 10.5h.01M9.5 10.5h.01M12.7 10.5h.01"/></svg>',
    arrow: '<svg class="tbc-ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5v14M10.5 7l5 5-5 5"/></svg>',
    mark: '<svg class="tbc-ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M18.5 20.5 12 16.8l-6.5 3.7V6A2.5 2.5 0 0 1 8 3.5h8A2.5 2.5 0 0 1 18.5 6z"/></svg>',
    points: '<svg class="tbc-ln" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2"/><path d="M12 7.2a4.8 4.8 0 0 1 4.8 4.8"/></svg>',
    smile: '<svg class="tbc-ln" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2"/><path d="M8 14.2a4.8 4.8 0 0 0 8 0"/><path stroke-width="2.2" d="M9 9.5h.01M15 9.5h.01"/></svg>',
    prompt: '<svg class="tbc-ln" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.8" y="4" width="18.4" height="16" rx="3"/><path d="m7 9 3 3-3 3M12.5 15H17"/></svg>',
    star: '<svg class="tbc-ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/></svg>',
    secret: '<svg class="tbc-ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.5h14A2.5 2.5 0 0 1 21.5 6v9a2.5 2.5 0 0 1-2.5 2.5h-7L7.5 21v-3.5H5A2.5 2.5 0 0 1 2.5 15V6A2.5 2.5 0 0 1 5 3.5z"/><rect x="8.5" y="9.8" width="7" height="4.7" rx="1.2"/><path d="M10 9.8V8.5a2 2 0 0 1 4 0v1.3"/></svg>',
    watching: '<svg class="tbc-ln" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.5"/><path d="M19.5 20.5a7.5 7.5 0 0 0-15 0"/></svg>',
    fold: '<svg class="tbc-ln" viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 9.5 5.5 5.5 5.5-5.5"/></svg>',
    people: '<svg class="tbc-ln" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9.5" cy="8" r="4.2"/><path d="M17 20.5a7.5 7.5 0 0 0-15 0M16 4.2a4.2 4.2 0 0 1 0 7.6M18.5 14.3a7.5 7.5 0 0 1 3.5 6.2"/></svg>',
    forum: '<svg class="tbc-ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 9.5a3 3 0 0 1-3 3H7l-3.3 2.7a.45.45 0 0 1-.7-.35V5.5a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3z"/><path d="M19 9a3 3 0 0 1 2 2.8v9.05a.45.45 0 0 1-.7.35L17 18.5h-5a3 3 0 0 1-2.8-2"/></svg>',
    sword: '<svg class="tbc-ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 17.5 21 6V3h-3L6.5 14.5M5 13l6 6M8 16l-4 4M3 19l2 2"/></svg>',
  };

  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };
  const iconButton = (cls, icon, title) => {
    const b = make("button", `tbc-dash__ibtn ${cls}`);
    b.type = "button";
    b.innerHTML = icon;
    b.title = title;
    b.setAttribute("aria-label", title);
    return b;
  };
  const twitchPic = (u) => (/^https:\/\/[a-z0-9.-]+\.(jtvnw\.net|twitch\.tv)\//.test(u || "") ? u : "");
  const count = (n) => Number(n || 0).toLocaleString("en-US");
  const alive = () => {
    try {
      return !!chrome.runtime?.id;
    } catch {
      return false;
    }
  };

  // The modules: what each is called, its rail button, and its page if it's one of StreamSpace's.
  const MODS = {
    redeems: { name: "Redeems", icon: ICON.points, tip: "Redeems: this stream's channel points rewards", kind: "redeems" },
    emotes: { name: "Emotes", icon: ICON.smile, tip: "Emotes: your favorites, and your channels' emotes", kind: "emotes" },
    texts: { name: "Text and commands", icon: ICON.prompt, tip: "Text and commands: your saved texts and your chat commands", kind: "texts" },
    marks: { name: "Bookmarks", icon: ICON.mark, tip: "Bookmarks: mark a moment, and what you've marked on this stream" },
    messages: { name: "Streamer messages", icon: ICON.streamer, tip: "Streamer messages: the group feed, and your message box to this stream's streamer and mods", page: "hub.html?module=messages&part=messenger" },
    secret: { name: "Secret Chat", icon: ICON.secret, tip: "Secret Chat: a message in this stream's chat for your connections. The streamer never sees it.", short: true },
    messenger: { name: "Messenger", icon: ICON.forum, tip: "Messenger: your direct messages, your groups and who's online", page: "hub.html?module=messenger", tall: true },
    connections: { name: "Connections", icon: ICON.people, tip: "Connections: your profile, your Top 8, your people and your settings", page: "hub.html?module=connections", tall: true },
    modtools: { name: "Mod tools", icon: ICON.sword, tip: "Mod tools for this stream", page: "hub.html?module=modtools", tall: true, modOnly: true },
  };
  const RAIL = Object.keys(MODS); // the dashboard's order

  const WATCH = ["redeems", "secret"]; // what's open to begin with on a stream you don't mod
  let S = { mods: ["messages", "redeems"], watch: WATCH, modsWas: [], watchWas: [], fold: [], rowH: {}, rtab: "text", railShut: false };
  let channel = "";   // the Twitch channel in the tab in front ("" when it isn't one)
  let tab = null;     // that tab
  let modded = [];    // the channels you mod (background.js, "dashMods")
  let faces = {};     // channel -> its picture ("" once asked for)
  let secretMe = { me: null, features: [] }; // you, as StreamSpace's relay knows you (Secret Chat)
  let favMods = [];    // your favorite modules
  let noMarks = false; // bookmarks are switched off in Settings
  const cards = new Map(); // module -> its card

  const modHere = () => !!channel && modded.some((m) => m.login === channel);
  // Which of the two layouts is up: "mods" on a stream you mod or your own, "watch" on any
  // other. Off a stream (Twitch's front page) it stays as it was.
  let side = "watch";
  const pickSide = () => channel && (side = modHere() || channel === secretMe.me ? "mods" : "watch");
  const nameOf = (login) => modded.find((m) => m.login === login)?.name || pins.find((p) => p.login === login)?.name || login;
  const picOf = (login) => twitchPic(modded.find((m) => m.login === login)?.avatar || pins.find((p) => p.login === login)?.avatar || faces[login]);
  const save = () => {
    try {
      chrome.storage.local.set({ panelState: { mods: S.mods, watch: S.watch, modsWas: S.modsWas, watchWas: S.watchWas, fold: S.fold, rowH: S.rowH, rtab: S.rtab, railShut: S.railShut } });
    } catch {} // the extension was reloaded under this page
  };

  // ===== Building it ===================================================================

  const root = make("div", "tbc-dash tbc-dash--side tbc-dash--panel");
  const bar = make("div", "tbc-dash__bar");
  const brand = make("div", "tbc-dash__brand");
  brand.innerHTML = MARK;
  const words = make("span", "tbc-dash__words");
  words.innerHTML = WORD;
  brand.append(words);
  brand.setAttribute("role", "img");
  brand.setAttribute("aria-label", "StreamSpace");
  // The stream you're looking at, under the bar.
  const on = make("div", "tbc-pp__on");
  const onPic = make("img", "tbc-dash__pinpic");
  onPic.alt = "";
  onPic.draggable = false;
  const onName = make("b", "tbc-pp__name"), onNums = make("span", "tbc-pp__nums");
  const onTitle = make("span", "tbc-pp__title"), onGame = make("span", "tbc-pp__game");
  const onTop = make("div", "tbc-pp__ontop"), onText = make("div", "tbc-pp__ontext");
  onTop.append(onName, onNums);
  onText.append(onTop, onTitle, onGame);
  on.append(onPic, onText);
  bar.append(brand);

  const body = make("div", "tbc-pp__body");
  const col = make("div", "tbc-pp__col");
  const pick = make("div", "tbc-dash__modpick"); // nothing open: the list of modules (drawFavs)
  col.append(pick);
  const rail = make("div", "tbc-dash__rrail");
  const rfold = iconButton("tbc-dash__rrailfold", ICON.arrow, "");
  rfold.addEventListener("click", () => {
    S.railShut = !S.railShut;
    save();
    draw();
  });
  const favMark = make("div", "tbc-dash__railmark tbc-dash__railmark--line tbc-dash__favmark"); // over your favorites (drawFavs puts the buttons in order)
  favMark.innerHTML = ICON.star;
  favMark.title = "Your favorite modules";
  const favLine = make("div", "tbc-dash__favline");
  rail.append(rfold, favMark, favLine);
  const railBtns = {};
  for (const id of RAIL) {
    const b = make("button", "tbc-dash__hubbtn");
    b.type = "button";
    b.innerHTML = MODS[id].icon;
    b.addEventListener("click", () => toggle(id));
    railBtns[id] = b;
    rail.append(b);
  }
  // The × at the rail's very bottom closes the panel (Brave's side panel has no easy close of
  // its own). A side panel page may close itself; where that doesn't take (or this is the
  // panel in its own small window), close the window.
  const shut = make("button", "tbc-dash__x tbc-pp__close", "×");
  shut.type = "button";
  shut.title = "Close the panel";
  shut.setAttribute("aria-label", "Close the panel");
  shut.addEventListener("click", async () => {
    try {
      const win = await chrome.windows.getCurrent();
      if (chrome.sidePanel?.close) return await chrome.sidePanel.close({ windowId: win.id });
    } catch {}
    window.close();
  });
  rail.append(shut);
  body.append(col, rail);
  root.append(bar, on, body);
  document.body.append(root);

  // A rail button: open its module at the bottom of the column, or close it.
  function toggle(id) {
    if (S[side].includes(id)) return close(id);
    S[side] = [...S[side], id];
    S.fold = S.fold.filter((k) => k !== id);
    save();
    draw();
    cards.get(id)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  const CLOSING_MS = 10000; // modules closed one after another, this close together, were one set
  let closedAt = 0;
  function close(id) {
    if (Date.now() - closedAt > CLOSING_MS) S[side + "Was"] = [...S[side]];
    closedAt = Date.now();
    S[side] = S[side].filter((k) => k !== id);
    delete S.rowH[id];
    save();
    draw();
  }

  // Your favorites, the dashboard's way (dashboard.js, favToggle and drawFavs).
  const favOn = (id) => favMods.includes(id);
  const cleanMods = (list) => [...new Set((Array.isArray(list) ? list : []).filter((k) => typeof k === "string" && k))];
  function favToggle(id) {
    favMods = favOn(id) ? favMods.filter((k) => k !== id) : [...favMods, id];
    try {
      chrome.storage.local.set({ favModules: favMods });
    } catch {} // the extension was reloaded under this page
    drawFavs();
  }
  function favStar(id) {
    const b = iconButton("tbc-dash__favbtn", ICON.star, "");
    b.dataset.fav = id;
    b.addEventListener("click", () => favToggle(id));
    return b;
  }
  function starLook(b) {
    const on = favOn(b.dataset.fav), name = MODS[b.dataset.fav].name;
    b.title = on ? `Take ${name} off your favorites` : `Make ${name} a favorite`;
    b.setAttribute("aria-label", b.title);
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("tbc-dash__star--on", on);
  }
  // The rail's buttons, favorites first under a small star, then the rest; and the same as a
  // list while nothing's open.
  function drawFavs() {
    const here = RAIL.filter((id) => !railBtns[id].hidden);
    const favs = here.filter(favOn), rest = here.filter((id) => !favOn(id));
    favMark.hidden = !favs.length;
    favLine.hidden = !favs.length || !rest.length;
    let at = rfold;
    for (const el of [favMark, ...favs.map((id) => railBtns[id]), favLine, ...rest.map((id) => railBtns[id])]) {
      if (at.nextElementSibling !== el) at.after(el);
      at = el;
    }
    for (const b of col.querySelectorAll(".tbc-dash__panel .tbc-dash__favbtn")) starLook(b);
    const key = pick.hidden ? "" : JSON.stringify([favs, rest]);
    if (pick.tbcKey === key) return;
    pick.tbcKey = key;
    const row = (id) => {
      const r = make("div", "tbc-dash__modrow");
      const b = make("button", "tbc-dash__modopen");
      b.type = "button";
      b.innerHTML = MODS[id].icon;
      b.append(MODS[id].name);
      b.addEventListener("click", () => toggle(id));
      const s = favStar(id);
      starLook(s);
      r.append(b, s);
      return r;
    };
    const part = (title, list) => (list.length ? [make("div", "tbc-dash__pickhead", title), ...list.map(row)] : []);
    pick.replaceChildren(...(pick.hidden ? [] : [...part("Favorites", favs), ...part(favs.length ? "More modules" : "Modules", rest)]));
  }

  // One module's card: the dashboard's (its panel()), with what's inside it.
  function card(id) {
    const m = MODS[id];
    const p = make("div", `tbc-dash__panel tbc-dash__panel--docked${m.tall ? " tbc-dash__panel--tall" : ""}${m.short ? " tbc-pp__short" : ""}`);
    p.dataset.mod = id;
    const size = make("div", "tbc-dash__psize");
    size.title = "Drag to resize";
    rowGrip(size, id);
    const head = make("div", "tbc-dash__phead");
    head.title = "Drag to move it up or down";
    const fold = iconButton("tbc-dash__fold", ICON.fold, `Fold or open ${m.name}`);
    fold.addEventListener("click", () => {
      S.fold = S.fold.includes(id) ? S.fold.filter((k) => k !== id) : [...S.fold, id];
      save();
      draw();
    });
    const x = make("button", "tbc-dash__x", "×");
    x.type = "button";
    x.title = `Close ${m.name}`;
    x.setAttribute("aria-label", x.title);
    x.addEventListener("click", () => close(id));
    head.append(make("span", "tbc-dash__name", m.name), favStar(id), fold, x);
    rowMove(head, id);
    if (!m.page) {
      p.append(size, head, id === "secret" ? secretBody() : m.kind ? redeemsBody(m.kind) : make("div", "tbc-dash__chat tbc-dash__marks"));
      return p;
    }
    const frame = make("iframe", "tbc-dash__chat tbc-dash__hub");
    frame.title = m.name;
    frame.allow = "clipboard-write";
    frame.src = pageUrl(m.page);
    p.append(size, head, frame);
    return p;
  }
  const pageUrl = (page) => (test?.hub ? test.hub(page) : chrome.runtime.getURL(page));

  // ===== Drawing: make what's on screen match S ========================================

  function draw() {
    root.classList.toggle("tbc-dash--rrailshut", S.railShut);
    rfold.title = S.railShut ? "Bring the buttons back" : "Fold the buttons rail away";
    rfold.setAttribute("aria-label", rfold.title);
    pickSide();
    const open = S[side].filter((id) => MODS[id] && !(id === "marks" && noMarks));
    for (const id of RAIL) {
      const b = railBtns[id], isOn = open.includes(id);
      b.hidden = (MODS[id].modOnly && !modHere()) || (id === "marks" && noMarks);
      b.classList.toggle("tbc-dash__hubbtn--on", isOn);
      b.setAttribute("aria-pressed", String(isOn));
      b.title = isOn ? `Close ${MODS[id].name}` : MODS[id].tip;
      b.setAttribute("aria-label", b.title);
    }
    for (const [id, el] of cards) {
      if (open.includes(id)) continue;
      // Open in the other layout: kept loaded, out of sight, for when you're back on that tab.
      if (S[side === "mods" ? "watch" : "mods"].includes(id) && !(id === "marks" && noMarks)) {
        el.hidden = true;
        continue;
      }
      el.remove();
      cards.delete(id);
    }
    let first = true;
    open.forEach((id, i) => {
      let el = cards.get(id);
      if (!el) {
        el = card(id);
        cards.set(id, el);
        col.append(el); // never moved again (a moved frame reloads): its place is its "order"
      }
      // Mod tools stays loaded but out of sight on a stream you don't mod.
      el.hidden = !!MODS[id].modOnly && !modHere();
      const folded = S.fold.includes(id);
      el.style.order = i;
      el.classList.toggle("tbc-dash__panel--folded", folded);
      el.classList.toggle("tbc-dash__panel--first", first && !el.hidden);
      el.style.flexGrow = !folded && S.rowH[id] > 0 ? S.rowH[id] : "";
      if (!el.hidden) first = false;
    });
    pick.hidden = !first;
    drawFavs();
    drawOn();
    drawRedeems();
    drawMarks();
    drawSecret();
  }
  // The stream the panel is on, under the top bar.
  function drawOn() {
    on.classList.toggle("tbc-pp__on--none", !channel);
    const m = modded.find((x) => x.login === channel);
    const s = channel && live?.login === channel ? live : null;
    const isLive = !!(s?.live || m?.live);
    onName.textContent = channel ? nameOf(channel) : "No stream in front";
    onTitle.textContent = onTitle.title = channel ? s?.title || "" : "Open a stream on Twitch and it shows here";
    onGame.textContent = !channel ? "" : isLive ? s?.game || m?.game || "" : liveMiss >= 3 ? "Offline" : "";
    onTitle.hidden = !onTitle.textContent;
    onGame.hidden = !onGame.textContent;
    const nums = [];
    const watching = !isLive ? "" : s?.viewers || (m?.live ? count(m.viewers) : "");
    if (watching) {
      const v = make("span", "tbc-pp__num");
      v.innerHTML = ICON.watching;
      v.append(watching);
      v.title = `${watching} watching`;
      nums.push(v);
    }
    if (s?.live) {
      const t = make("span", "tbc-pp__num");
      t.append(make("i", "tbc-dash__livedot"), clock((Date.now() - s.since) / 1000));
      t.title = "How long they've been live";
      nums.push(t);
    }
    onNums.replaceChildren(...nums);
    const pic = channel ? picOf(channel) : "";
    onPic.hidden = !pic;
    if (pic && onPic.src !== pic) onPic.src = pic;
  }

  // What Twitch's page in front says about its stream, asked every couple of seconds while
  // the panel is on show; the clock ticks in between. Only shown, never kept.
  let live = null;  // { login, live, title, game, viewers: "1,234", since }
  let liveMiss = 0; // times in a row the channel's own page had no live clock
  const LIVE_MS = 2000;
  async function askLive() {
    const ch = channel;
    if (!ch || document.hidden) return;
    const r = (await toTab({ type: "tbcStream" })).stream;
    if (ch !== channel || !r || r.login !== ch) return;
    liveMiss = r.live ? 0 : liveMiss + 1;
    live = { login: ch, live: !!r.live, title: String(r.title || ""), game: String(r.game || ""), viewers: String(r.viewers || ""), since: Date.now() - (Number(r.up) || 0) * 1000 };
    drawOn();
  }
  setInterval(askLive, LIVE_MS);
  setInterval(() => live?.live && !document.hidden && drawOn(), 1000);

  // ===== Moving and resizing modules ===================================================

  const dragging = (flag) => root.classList.toggle("tbc-dash--dragging", flag); // frames let the mouse through meanwhile
  const shownCards = () => S[side].map((id) => [id, cards.get(id)]).filter(([, el]) => el && !el.hidden);
  // The gap above a module: drag it to give the module above more of the height, or less.
  function rowGrip(grip, id) {
    grip.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const rows = shownCards().filter(([k]) => !S.fold.includes(k) && !MODS[k].short);
      const at = rows.findIndex(([k]) => k === id);
      if (at < 1) return;
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      // Every open module's height becomes its share, so the two being changed are in step with the rest.
      for (const [k, el] of rows) S.rowH[k] = Math.max(1, Math.round(el.offsetHeight));
      const [upId, upEl] = rows[at - 1];
      const mine = cards.get(id);
      const total = S.rowH[upId] + S.rowH[id], y0 = e.clientY, up0 = S.rowH[upId];
      const least = (el) => parseFloat(getComputedStyle(el).minHeight) || 120;
      dragging(true);
      const move = (ev) => {
        const up = Math.max(least(upEl), Math.min(total - least(mine), up0 + ev.clientY - y0));
        S.rowH[upId] = up;
        S.rowH[id] = total - up;
        upEl.style.flexGrow = S.rowH[upId];
        mine.style.flexGrow = S.rowH[id];
        for (const [k, el] of rows) el.style.flexGrow = S.rowH[k];
      };
      const end = () => {
        grip.removeEventListener("pointermove", move);
        dragging(false);
        save();
      };
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", end, { once: true });
      grip.addEventListener("pointercancel", end, { once: true });
    });
    // Double-click: back to the usual sizes.
    grip.addEventListener("dblclick", () => {
      S.rowH = {};
      save();
      draw();
    });
  }
  // A module's name bar: drag it up or down past another module and they change places.
  function rowMove(head, id) {
    head.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest("button")) return;
      const y0 = e.clientY;
      let moving = false;
      const el = cards.get(id) || head.parentElement;
      // (Held from the press, so a quick drag that's off the bar by its first move still counts.)
      head.setPointerCapture(e.pointerId);
      const move = (ev) => {
        if (!moving && Math.abs(ev.clientY - y0) < 5) return;
        if (!moving) {
          moving = true;
          dragging(true);
          el.classList.add("tbc-dash__panel--moving");
        }
        for (const [k, other] of shownCards()) {
          if (k === id) continue;
          const r = other.getBoundingClientRect();
          const from = S[side].indexOf(id), to = S[side].indexOf(k);
          const past = from < to ? ev.clientY > r.top + r.height / 2 : ev.clientY < r.top + r.height / 2;
          if (!past) continue;
          const next = S[side].filter((m) => m !== id);
          next.splice(to, 0, id);
          S[side] = next;
          draw();
          break;
        }
      };
      const end = () => {
        head.removeEventListener("pointermove", move);
        if (!moving) return;
        dragging(false);
        el.classList.remove("tbc-dash__panel--moving");
        save();
      };
      head.addEventListener("pointermove", move);
      head.addEventListener("pointerup", end, { once: true });
      head.addEventListener("pointercancel", end, { once: true });
    });
  }

  // ===== Twitch's page in the tab in front =============================================
  // An emote, a text, a reward or a bookmark goes to the Twitch page in front (hub.js and
  // vodmarks.js there), only to the page itself, never a frame in it.

  async function toTab(msg) {
    if (!tab?.id || !channelOf(tab.url || "")) return { ok: false, say: "Open the stream on Twitch in this window first." };
    try {
      const r = test?.toTab ? await test.toTab(msg) : await chrome.tabs.sendMessage(tab.id, msg, { frameId: 0 });
      return r && typeof r === "object" ? r : { ok: false, say: "Twitch's page didn't answer. Refresh it and try again." };
    } catch {
      return { ok: false, say: "Twitch's page didn't answer. Refresh it and try again." };
    }
  }

  // ===== Redeems, Emotes, Text and commands ============================================
  // The dashboard's three modules of those names (dashboard.js), for the stream in front.

  let starred = {};  // channel -> [reward titles], the same stars as Twitch's rewards menu (rewardsearch.js)
  let pins = [];     // [{ login, name, avatar }], your pinned channels (pinchannels.js)
  let favEmotes = []; // [{ name, id }], "pinnedEmotes" in Chrome's synced storage (pins.js)
  let emoteChans = {}; // channel's name as the picker shows it -> its picture ("emoteChannels")
  let texts = [];    // your preset texts (phrases.js, "quickPhrases")
  let textPics = {}; // emote name -> picture ("emoteImages")
  let textDraft = "";
  let redeemSay = ""; // the last thing to tell you, shown at the top of the module
  let sayIn = "redeems"; // which module says it: "redeems", "emotes" or "texts"
  let redeemFind = "";
  const rewardLists = {}; // channel -> { at, items: [{ title, cost, color, img }] | null, failed }
  const emoteLists = {};  // login -> { at, items: [{ name, id }] | null, failed }
  const emoteShut = {};   // section -> folded shut or not, once you've clicked it
  const EMOTE_PIC = "https://static-cdn.jtvnw.net/emoticons/v2/";
  const GQL = { method: "POST", credentials: "omit", headers: { "Client-Id": "kimne78kx3ncx6brgo4mv6wki5h1ko" } };

  function say(r, where = "redeems") {
    sayIn = where;
    redeemSay = String(r?.say || "").slice(0, 200);
    drawRedeems();
  }
  // A channel's rewards: a public lookup from Twitch by its name, kept ten minutes in memory.
  function loadRewards(ch) {
    const had = rewardLists[ch];
    if (had && (Date.now() - had.at < 10 * 60 * 1000 || !had.items) && !(had.failed && Date.now() - had.at > 30000)) return;
    rewardLists[ch] = { at: Date.now(), items: had?.items || null, failed: false };
    const ask = test?.rewards
      ? test.rewards(ch)
      : fetch("https://gql.twitch.tv/gql", {
          ...GQL,
          body: JSON.stringify({
            query: "query($l:String!){ channel(name:$l){ communityPointsSettings { customRewards { title cost backgroundColor image { url2x } defaultImage { url2x } } } } }",
            variables: { l: ch },
          }),
        })
          .then((r) => r.json())
          .then((j) =>
            (j.data?.channel?.communityPointsSettings?.customRewards || [])
              .map((r) => ({
                title: String(r.title || "").trim(),
                cost: Number(r.cost) || 0,
                color: /^#[0-9a-f]{6}$/i.test(r.backgroundColor || "") ? r.backgroundColor : "",
                img: twitchPic(r.image?.url2x || r.defaultImage?.url2x),
              }))
              .filter((r) => r.title)
              .sort((a, b) => a.cost - b.cost),
          );
    ask
      .then((items) => (rewardLists[ch] = { at: Date.now(), items, failed: false }))
      .catch(() => (rewardLists[ch] = { at: Date.now(), items: null, failed: true }))
      .finally(drawRedeems);
  }
  function toggleStar(ch, title) {
    const had = Array.isArray(starred[ch]) ? starred[ch] : [];
    const next = had.includes(title) ? had.filter((t) => t !== title) : had.length >= 20 ? had : [...had, title];
    if (next === had) return say({ say: "That's 20 starred here already. Take one off first." });
    const all = { ...starred };
    if (next.length) all[ch] = next;
    else delete all[ch];
    starred = all;
    try {
      chrome.storage.local.set({ starredRewards: all });
    } catch {}
    drawRedeems();
  }
  // Open a reward on Twitch's page. The Redeem press there stays yours.
  async function openReward(ch, title) {
    if (ch !== channel) return;
    say({ say: `Opening "${title}" on Twitch…` });
    const r = await toTab({ type: "tbcReward", title });
    if (ch === channel) say(r);
  }
  // Put an emote, or one of your texts, in Twitch's chat box. Never sent.
  async function type(text, where) {
    const r = await toTab({ type: "tbcType", text });
    say(r?.ok ? { say: "" } : r, where);
  }

  // kind: "redeems", "emotes" or "texts", the three modules made here. Only the last has tabs.
  function redeemsBody(kind) {
    const box = make("div", "tbc-dash__chat tbc-dash__redeems");
    box.dataset.kind = kind;
    const say = make("div", "tbc-dash__redeemsay");
    say.hidden = true;
    say.setAttribute("role", "status");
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
      if (e.key !== "Escape" || !find.value) return;
      find.value = redeemFind = "";
      drawRedeems();
    });
    box.append(make("div", "tbc-dash__redeemwho"), find, say, make("div", "tbc-dash__redeemlist tbc-dash__rewards"));
    return box;
  }
  function textsBody(box, say) {
    // Two tabs across the top: Text (your preset texts) and Commands (your chat commands,
    // shout out and gift a sub). They stay together (Alex, 2026-12-24).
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
        save();
        drawRedeems();
      });
      tabs.append(t);
    }
    // Commands: StreamSpace's Chat tools on their own (your commands for this stream, shout
    // out, gift a sub). The page is only loaded once the tab is first opened.
    const cmds = make("iframe", "tbc-dash__hub tbc-dash__cmdsframe");
    cmds.title = "Chat commands";
    cmds.hidden = true;
    box.append(tabs, say, make("div", "tbc-dash__redeemlist tbc-dash__texts"), cmds);
    return box;
  }
  // Redeems, Emotes, and Text and commands: whichever of them are open.
  function drawRedeems() {
    for (const box of root.querySelectorAll(".tbc-dash__redeems")) {
      if (box.closest("[hidden]")) continue; // open on your other kind of stream, not here
      const kind = box.dataset.kind;
      const say = box.querySelector(".tbc-dash__redeemsay");
      say.textContent = redeemSay;
      say.hidden = !redeemSay || sayIn !== kind;
      if (kind === "emotes") drawEmotes(box.querySelector(".tbc-dash__emotes"));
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
    if (commands && !cmds.getAttribute("src")) cmds.src = pageUrl("hub.html?module=messages&part=chattools");
    if (!commands) drawTexts(box.querySelector(".tbc-dash__texts"));
  }
  function drawRewards(box) {
    box.querySelector(".tbc-dash__redeemwho").textContent = channel ? `${nameOf(channel)}'s rewards` : "Rewards";
    const parts = [];
    const note = (text) => parts.push(make("div", "tbc-dash__vodnote", text));
    if (!channel) note("Open a stream on Twitch to see its rewards.");
    else {
      loadRewards(channel);
      const list = rewardLists[channel] || {};
      const stars = Array.isArray(starred[channel]) ? starred[channel] : [];
      if (!list.items) note(list.failed ? "Couldn't get the rewards from Twitch." : "Finding rewards…");
      else if (!list.items.length) note("This channel has no rewards of its own.");
      else {
        // One reward, drawn like Twitch's own: a colored square with its picture and its
        // cost, the name under it. The star sits in the square's corner.
        const ch = channel;
        const tile = (r) => {
          const b = make("div", "tbc-dash__redeem");
          b.dataset.title = r.title;
          b.tabIndex = 0;
          b.setAttribute("role", "button");
          b.setAttribute("aria-label", `${r.title}, ${r.cost} points: open it on Twitch`);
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
          cost.innerHTML = ICON.points;
          cost.append(count(r.cost));
          const isOn = stars.includes(r.title);
          const star = iconButton(`tbc-dash__star${isOn ? " tbc-dash__star--on" : ""}`, ICON.star, isOn ? `Unstar ${r.title}` : `Star ${r.title}: keep it at the top`);
          star.setAttribute("aria-pressed", String(isOn));
          star.addEventListener("click", (e) => {
            e.stopPropagation();
            toggleStar(ch, r.title);
          });
          pic.append(cost, star);
          b.append(pic, make("span", "tbc-dash__redeemname", r.title));
          const go = () => openReward(ch, r.title);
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

  // ----- Emotes: your favorites (the ones you pinned in Twitch's emote picker), your pinned
  // channels (each folded shut), the stream in front, then every other channel you have
  // emotes from. A channel's emotes are a public lookup from Twitch by its name, kept an hour
  // in memory, never saved.
  function loadEmotes(login) {
    const had = emoteLists[login];
    if (had && (Date.now() - had.at < 60 * 60 * 1000 || !had.items) && !(had.failed && Date.now() - had.at > 30000)) return;
    emoteLists[login] = { at: Date.now(), items: had?.items || null, failed: false };
    // Two questions in one go (subscriber emotes, follower emotes), so one failing leaves the other.
    const ask = test?.emotes
      ? test.emotes(login)
      : fetch("https://gql.twitch.tv/gql", {
          ...GQL,
          body: JSON.stringify([
            { query: "query($l:String!){ user(login:$l){ subscriptionProducts{ emotes{ id token } } } }", variables: { l: login } },
            { query: "query($l:String!){ user(login:$l){ channel{ localEmoteSets{ emotes{ id token } } } } }", variables: { l: login } },
          ]),
        })
          .then((r) => r.json())
          .then((j) => {
            if (!Array.isArray(j) || !j.some((a) => a?.data?.user)) throw new Error("no answer");
            const sets = [...(j[1]?.data?.user?.channel?.localEmoteSets || []), ...(j[0]?.data?.user?.subscriptionProducts || [])];
            const seen = new Set();
            return sets.flatMap((set) => set?.emotes || [])
              .map((e) => ({ name: String(e?.token || ""), id: String(e?.id || "") }))
              .filter((e) => /^[\w-]+$/.test(e.id) && /^\S{1,60}$/.test(e.name) && !seen.has(e.id) && seen.add(e.id));
          });
    ask
      .then((items) => (emoteLists[login] = { at: Date.now(), items, failed: false }))
      .catch(() => (emoteLists[login] = { at: Date.now(), items: null, failed: true }))
      .finally(drawRedeems);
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
      b.addEventListener("click", () => type(e.name, "emotes"));
      g.append(b);
    }
    return g;
  }
  // One section: a name bar that folds it, and under it the emotes (asked for only once the
  // section is open and in view).
  function emoteSection(key, title, pic, shutByDefault, fill) {
    const isShut = emoteShut[key] ?? shutByDefault;
    const sec = make("div", `tbc-dash__emotesec${isShut ? " tbc-dash__emotesec--shut" : ""}`);
    sec.dataset.key = key;
    const head = make("button", "tbc-dash__emotehead");
    head.type = "button";
    head.setAttribute("aria-expanded", String(!isShut));
    head.innerHTML = ICON.fold;
    if (pic) {
      const img = make("img", "tbc-dash__pinpic");
      img.alt = "";
      img.draggable = false;
      img.src = pic;
      head.append(img);
    }
    head.append(make("span", "", title));
    head.addEventListener("click", () => {
      emoteShut[key] = !isShut;
      drawRedeems();
    });
    sec.append(head);
    if (!isShut) sec.append(fill());
    return sec;
  }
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
  function drawEmotes(box) {
    const parts = [];
    const group = (text) => parts.push(make("div", "tbc-dash__pickgroup", text));
    group("Favorites");
    if (favEmotes.length) parts.push(emoteGrid(favEmotes));
    else parts.push(make("div", "tbc-dash__vodnote", "Pin an emote in Twitch's emote picker (hover it and click the little pin) and it shows here."));
    if (pins.length) {
      group("Pinned channels");
      for (const p of pins) parts.push(emoteSection("pin:" + p.login, p.name, twitchPic(p.avatar), true, () => channelEmotes(p.login, true)));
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

  // ----- Text and commands' Text tab: your preset texts, the same list as the speech-bubble button in
  // Twitch's chat box (phrases.js, "quickPhrases"). Click one to put it in Twitch's chat box;
  // it isn't sent until you press Enter there. Add one at the bottom, × takes one out.
  const saveTexts = () => {
    try {
      chrome.storage.local.set({ quickPhrases: texts });
    } catch {} // the extension was reloaded under this page
  };
  function drawTexts(box) {
    if (!box) return;
    // Redrawn while you type (the emotes next door filling in): the typing mark and the
    // list's scroll stay where they were.
    const was = box.querySelector(".tbc-dash__textadd input");
    const typing = !!was && document.activeElement === was ? [was.selectionStart, was.selectionEnd] : null;
    const at = box.querySelector(".tbc-dash__textlist")?.scrollTop || 0;
    const list = make("div", "tbc-dash__textlist");
    texts.forEach((t, i) => {
      const row = make("div", "tbc-dash__textrow");
      const b = make("button", "tbc-dash__text");
      b.type = "button";
      b.title = `Put this in ${channel ? nameOf(channel) + "'s" : "Twitch's"} chat box`;
      // Emotes show as pictures where their picture is known.
      for (const word of t.split(/(\s+)/)) {
        if (textPics[word]) {
          const img = make("img", "tbc-dash__textemote");
          img.src = textPics[word];
          img.alt = img.title = word;
          b.append(img);
        } else b.append(word);
      }
      b.addEventListener("click", () => type(t, "texts"));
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
    const input = make("input");
    input.type = "text";
    input.maxLength = 500;
    input.placeholder = "Add a text…";
    input.setAttribute("aria-label", "Add a preset text");
    input.autocomplete = "off";
    input.value = textDraft;
    input.addEventListener("input", () => (textDraft = input.value));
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
      root.querySelector(".tbc-dash__textadd input")?.focus();
    });
    box.replaceChildren(list, add);
    list.scrollTop = at;
    if (typing) {
      input.focus();
      input.setSelectionRange(...typing);
    }
  }

  // ===== Bookmarks =====================================================================
  // vodmarks.js, on Twitch's page in the tab in front, says what's marked there and does
  // what it's asked. Asked again every couple of seconds while the module is open, so a
  // mark made on Twitch itself shows here too.

  let markNow = null; // { ready, vod, jump, marks: [{ id, t, note }], channel, video }, or null: no answer
  let markFresh = ""; // the mark just made, lit up
  let markWhy = "";   // why there's nothing to show, when it isn't simply "no stream in front"
  const NOTE_MAX = 200;
  const MARKS_MS = 2000;
  const marksOpen = () => cards.has("marks") && !cards.get("marks").hidden && !S.fold.includes("marks") && !document.hidden;
  async function markAsk(what) {
    const r = await toTab({ type: "tbcPanelMark", ...what });
    markNow = r && Array.isArray(r.marks) ? r : null;
    // No answer from a stream's page: it was open before StreamSpace was last updated.
    markWhy = markNow || !channel ? "" : "Twitch's page didn't answer. Refresh it and try again.";
    if (r?.made) markFresh = String(r.made);
    drawMarks();
    if (r?.made) [...(cards.get("marks")?.querySelectorAll(".tbc-dash__markrow") || [])].find((row) => row.dataset.key === markFresh)?.scrollIntoView({ block: "nearest" });
  }
  setInterval(() => marksOpen() && markAsk({ do: "state" }), MARKS_MS);
  function clock(s) {
    if (s == null) return "Just now"; // Twitch hasn't said when the stream started yet
    s = Math.max(0, Math.round(s));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = String(s % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
  }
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
    const box = cards.get("marks")?.querySelector(".tbc-dash__marks");
    if (!box) return;
    const s = markNow;
    if (!s) {
      const line = rowFor(box, "", () => make("div", "tbc-dash__vodnote"));
      line.textContent = markWhy || "Open a stream on Twitch to bookmark it.";
      return keepRows(box, [line]);
    }
    const key = s.video ? `vod:${s.video}` : s.channel || "stream";
    const sec = rowFor(box, key, markSection);
    sec.querySelector(".tbc-dash__name").textContent = s.video ? "Past broadcast" : nameOf(s.channel || channel);
    const add = sec.querySelector(".tbc-dash__markadd");
    add.disabled = !s.ready;
    add.title = s.vod ? "Bookmark where the video is" : "Bookmark this moment, 5 seconds back";
    const none = sec.querySelector(".tbc-dash__vodnote");
    none.hidden = !!s.marks.length;
    none.textContent = s.ready ? "Nothing marked yet." : "You can mark this once it's playing.";
    const rows = sec.querySelector(".tbc-dash__markrows");
    keepRows(rows, s.marks.map((m) => {
      const row = rowFor(rows, m.id, () => markRow(m.id));
      const time = row.querySelector(".tbc-dash__marktime");
      time.textContent = clock(m.t);
      time.disabled = !s.jump || m.t == null;
      time.title = time.disabled ? "It will be on this stream's past broadcast too" : `Jump to ${clock(m.t)}`;
      const note = row.querySelector("input");
      if (note !== document.activeElement && note.value !== m.note) note.value = m.note;
      row.classList.toggle("tbc-dash__markrow--new", markFresh === m.id);
      return row;
    }));
    keepRows(box, [sec]);
  }
  function markSection() {
    const sec = make("div", "tbc-dash__marksec");
    const head = make("div", "tbc-dash__markhead");
    const add = make("button", "tbc-dash__markadd");
    add.type = "button";
    add.innerHTML = ICON.mark;
    add.append("Mark now");
    add.addEventListener("click", () => markAsk({ do: "add" }));
    head.append(make("span", "tbc-dash__name"), add);
    sec.append(head, make("div", "tbc-dash__vodnote"), make("div", "tbc-dash__markrows"));
    return sec;
  }
  function markRow(id) {
    const row = make("div", "tbc-dash__markrow");
    const time = make("button", "tbc-dash__marktime");
    time.type = "button";
    time.addEventListener("click", () => markAsk({ do: "jump", id }));
    const note = make("input", "tbc-dash__marknote");
    note.type = "text";
    note.maxLength = NOTE_MAX;
    note.placeholder = "Add a note";
    note.setAttribute("aria-label", "Note");
    note.autocomplete = "off";
    note.addEventListener("change", () => markAsk({ do: "note", id, note: note.value }));
    note.addEventListener("keydown", (e) => e.key === "Enter" && !e.isComposing && note.blur());
    row.append(time, note);
    for (const by of [-1, 1]) {
      const b = make("button", "tbc-dash__ibtn", by > 0 ? "+" : "\u2212");
      b.type = "button";
      b.title = `Move it 1 second ${by > 0 ? "later" : "earlier"} (hold Shift for 5)`;
      b.setAttribute("aria-label", b.title);
      b.addEventListener("click", (e) => markAsk({ do: "nudge", id, by: e.shiftKey ? by * 5 : by }));
      row.append(b);
    }
    const x = make("button", "tbc-dash__x", "×");
    x.type = "button";
    x.title = "Delete this bookmark";
    x.setAttribute("aria-label", x.title);
    x.addEventListener("click", () => markAsk({ do: "remove", id }));
    row.append(x);
    return row;
  }

  // ===== Secret Chat ===================================================================
  // The dashboard's box (dashboard.js, "Secret Chat"): to the relay a chat note marked secret.
  // It keeps its place by the newest line in the chat of the tab in front; with none to read
  // there it goes by your own name and words instead.

  const SECRET_MAX = 300; // the relay's longest chat note
  const SECRET_ECHO_MS = 8000; // the relay sends it back when it's posted; none by then: it didn't go
  let secretPort = null;
  let secretWait = null; // { body, channel, timer }: sent, not heard back yet
  let secretLate = null; // the same, given back to the box: it can still go a little later
  let secretNote = "", secretBad = false;
  const secretText = () => cards.get("secret")?.querySelector("textarea");

  function secretConnect() {
    if (secretPort || !alive()) return;
    try {
      secretPort = chrome.runtime.connect({ name: "hub" });
    } catch {
      return; // the extension was reloaded under this page
    }
    secretPort.onMessage.addListener(secretHeard);
    secretPort.onDisconnect.addListener(() => {
      secretPort = null;
      setTimeout(secretConnect, 1000);
    });
  }
  function secretHeard(m) {
    if (m.t === "people" || m.t === "signedOut") {
      const was = secretMe.me;
      secretMe = { me: m.me || null, features: m.features || [] };
      return was === secretMe.me ? drawSecret() : draw(); // (your own channel has the mods' layout)
    }
    if (m.t === "note" && m.n?.from && m.n.from === secretMe.me) {
      const was = secretWait || secretLate;
      if (!was || m.n.channel !== was.channel || m.n.re) return;
      clearTimeout(was.timer);
      const box = secretText();
      if (was === secretLate && box?.value === was.body) box.value = "";
      secretWait = secretLate = null;
      secretSay(`Posted in ${nameOf(was.channel)}'s chat.`);
    } else if (secretWait && (m.t === "needSignin" || m.t === "error")) {
      secretBack(m.t === "error" ? String(m.why || "It didn't go. Try again.") : "Open Connections here and sign in first.");
      secretLate = null; // refused, so it won't go later
    }
  }
  function secretSay(text, bad) {
    secretNote = text;
    secretBad = !!bad;
    drawSecret();
  }
  // It didn't go: the words come back, unless you've started on something else.
  function secretBack(why) {
    clearTimeout(secretWait.timer);
    secretLate = secretWait;
    secretWait = null;
    const box = secretText();
    if (box && !box.value) box.value = secretLate.body;
    secretSay(why, true);
  }
  let secretBusy = false; // finding the newest chat line
  async function secretSend() {
    const box = secretText();
    const body = box.value.replace(/\s+/g, " ").trim().slice(0, SECRET_MAX);
    const ch = channel;
    if (!body || !ch || secretWait || secretBusy) return;
    if (!secretPort) secretConnect();
    if (!secretPort) return secretSay("Close this panel, open it again and try once more.", true);
    const { me, features } = secretMe;
    if (!me) return secretSay("StreamSpace isn't signed in here yet. Open Connections here and sign in, or try again in a moment.", true);
    // Never let an older relay show one to the streamer.
    if (ch !== me && !features.includes("secretNotes")) return secretSay("StreamSpace isn't ready yet. Nothing was sent. Try again in a moment.", true);
    secretBusy = true;
    const line = (ch !== me && (await toTab({ type: "tbcLine", channel: ch })).line) || { chatter: me, chatterName: me, text: body };
    secretBusy = false;
    if (ch !== channel) return secretSay("You changed streams, so nothing was sent.", true);
    if (!secretPort) return secretSay("It didn't go. Try again in a moment.", true);
    secretLate = null;
    secretPort.postMessage({ t: "note", secret: true, channel: ch, ...line, body }); // the relay's clock says when
    box.value = "";
    secretWait = { body, channel: ch, timer: setTimeout(() => secretWait && secretBack("It didn't go: StreamSpace isn't connected right now. Your words are back in the box."), SECRET_ECHO_MS) };
    secretSay("Sending…");
  }
  function secretBody() {
    const form = make("form", "tbc-dash__chat tbc-dash__secretmod");
    const row = make("div", "tbc-dash__secretrow");
    const text = make("textarea", "tbc-dash__secrettext");
    text.rows = 2;
    text.maxLength = SECRET_MAX;
    text.placeholder = "Message your connections";
    text.setAttribute("aria-label", "Secret Chat message");
    text.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      secretSend();
    });
    const go = make("button", "tbc-dash__secretgo", "Send");
    go.type = "submit";
    row.append(text, go);
    const note = make("p", "tbc-dash__secretnote");
    note.setAttribute("role", "status");
    form.append(make("p", "tbc-dash__secretwhere"), row, note);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      secretSend();
      text.focus();
    });
    return form;
  }
  function drawSecret() {
    const box = cards.get("secret")?.querySelector(".tbc-dash__secretmod");
    if (!box) return;
    const name = nameOf(channel);
    box.querySelector(".tbc-dash__secretwhere").textContent = !channel ? "Open a stream on Twitch to use this." : channel === secretMe.me ? "In your own chat, for your connections." : `In ${name}'s chat, for your connections. ${name} never sees it.`;
    box.querySelector(".tbc-dash__secretgo").disabled = !channel;
    const note = box.querySelector(".tbc-dash__secretnote");
    note.textContent = secretNote;
    note.classList.toggle("tbc-dash__secretnote--bad", secretBad);
  }

  // ===== Signing in or out in one module brings the others along =======================
  // Each StreamSpace page keeps the sign-in for itself, so a module that just signed in (or
  // out) says so (hub-panel.js), and the other modules' pages are loaded again to match.
  window.addEventListener("message", (e) => {
    if (typeof e.data?.tbcPanelSigned !== "boolean" || e.origin !== location.origin) return;
    const frames = [...root.querySelectorAll("iframe.tbc-dash__hub")];
    if (!frames.some((f) => f.contentWindow === e.source)) return;
    for (const f of frames) if (f.contentWindow !== e.source && f.getAttribute("src")) f.src = f.src;
    askMods();
  });

  // ===== Keeping up ====================================================================

  // The stream in front: whenever the tab or its address changes.
  async function follow() {
    const now = test?.tab ? await test.tab() : await frontTab();
    if (!now?.url) return; // not a Twitch tab (no address shown to us): keep the last one
    const ch = channelOf(now.url);
    const moved = ch !== channel || now.id !== tab?.id;
    tab = now;
    if (!moved) return;
    channel = ch;
    redeemSay = "";
    redeemFind = "";
    const find = root.querySelector(".tbc-dash__redeemfind");
    if (find) find.value = "";
    markNow = null;
    markFresh = "";
    markWhy = "";
    live = null;
    liveMiss = 0;
    if (!secretWait) secretNote = "";
    askFace(ch);
    draw();
    askLive();
    if (marksOpen()) markAsk({ do: "state" });
  }
  // The channels you mod (asked of Twitch by background.js with StreamSpace's sign-in), for
  // the Mod tools button, and a picture for the stream in front.
  function askMods() {
    try {
      chrome.runtime.sendMessage({ type: "dashMods" }, (a) => {
        if (chrome.runtime.lastError || !Array.isArray(a?.mods)) return;
        modded = a.mods;
        draw();
      });
    } catch {}
  }
  function askFace(login) {
    if (!login || login in faces || picOf(login)) return;
    faces[login] = "";
    try {
      chrome.runtime.sendMessage({ type: "dashFaces", logins: [login] }, (a) => {
        if (chrome.runtime.lastError || !a?.pics) return;
        Object.assign(faces, a.pics);
        drawOn();
        drawRedeems();
      });
    } catch {}
  }

  // Your favorite emotes are in Chrome's synced storage (pins.js): each a name and its id.
  const cleanFavs = (list) => (Array.isArray(list) ? list : []).filter((e) => e && typeof e.name === "string" && e.name).map((e) => ({ name: e.name, id: typeof e.id === "string" || typeof e.id === "number" ? String(e.id) : (String(e.src || "").match(/\/emoticons\/v2\/([^/]+)\//) || [])[1] || "", src: e.src || "" }));
  const strings = (list) => (Array.isArray(list) ? list.filter((t) => typeof t === "string") : []);
  try {
    chrome.storage.sync?.get("pinnedEmotes", (d) => {
      if (chrome.runtime.lastError) return;
      favEmotes = cleanFavs(d?.pinnedEmotes);
      drawRedeems();
    });
  } catch {}
  chrome.storage.local.get(["panelState", "pinnedChannels", "starredRewards", "emoteChannels", "quickPhrases", "emoteImages", "featuresOff", "dashLast", "favModules"], (d) => {
    // The channels you mod as they were last known (the dashboard keeps them, "dashLast"), so
    // Mod tools is there from the start instead of turning up a moment later.
    if (!modded.length && Array.isArray(d.dashLast?.mods)) modded = d.dashLast.mods.filter((m) => m && typeof m.login === "string");
    const had = d.panelState && typeof d.panelState === "object" ? d.panelState : null;
    if (had) {
      S = {
        mods: [...new Set(strings(had.mods).filter((id) => MODS[id]))],
        watch: Array.isArray(had.watch) ? [...new Set(strings(had.watch).filter((id) => MODS[id]))] : WATCH,
        modsWas: strings(had.modsWas).filter((id) => MODS[id]),
        watchWas: strings(had.watchWas).filter((id) => MODS[id]),
        fold: strings(had.fold).filter((id) => MODS[id]),
        rowH: had.rowH && typeof had.rowH === "object" ? Object.fromEntries(Object.entries(had.rowH).filter(([k, v]) => MODS[k] && v > 0)) : {},
        rtab: had.rtab === "commands" ? "commands" : "text",
        railShut: !!had.railShut,
      };
    }
    noMarks = strings(d.featuresOff).includes("vodmarks");
    favMods = cleanMods(d.favModules);
    // Nothing was open when the panel closed: the modules you had last, or your favorites.
    for (const k of ["mods", "watch"]) {
      if (S[k].length) continue;
      const was = S[k + "Was"];
      S[k] = was.length ? [...was] : RAIL.filter((id) => favOn(id) && !(k === "watch" && MODS[id].modOnly));
      S.fold = S.fold.filter((id) => !S[k].includes(id));
    }
    texts = strings(d.quickPhrases);
    textPics = d.emoteImages && typeof d.emoteImages === "object" ? d.emoteImages : {};
    emoteChans = d.emoteChannels && typeof d.emoteChannels === "object" ? d.emoteChannels : {};
    pins = Array.isArray(d.pinnedChannels) ? d.pinnedChannels.filter((p) => p && typeof p.login === "string") : [];
    starred = d.starredRewards && typeof d.starredRewards === "object" ? d.starredRewards : {};
    secretConnect();
    // The stream first, so the panel opens with the right one of its two layouts.
    follow().finally(draw);
    askMods();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes.pinnedEmotes) {
      favEmotes = cleanFavs(changes.pinnedEmotes.newValue);
      drawRedeems();
    }
    if (area !== "local") return;
    if (changes.hubToken) askMods(); // signed in or out
    if (changes.featuresOff) {
      noMarks = strings(changes.featuresOff.newValue).includes("vodmarks");
      draw();
    }
    if (changes.favModules) { // starred in the dashboard
      favMods = cleanMods(changes.favModules.newValue);
      drawFavs();
    }
    if (changes.emoteChannels) emoteChans = changes.emoteChannels.newValue || {};
    if (changes.pinnedChannels) pins = Array.isArray(changes.pinnedChannels.newValue) ? changes.pinnedChannels.newValue.filter((p) => p && typeof p.login === "string") : [];
    if (changes.quickPhrases) texts = strings(changes.quickPhrases.newValue);
    if (changes.emoteImages) textPics = changes.emoteImages.newValue || {};
    if (changes.starredRewards) starred = changes.starredRewards.newValue || {};
    const typing = document.activeElement === root.querySelector(".tbc-dash__textadd input");
    if ((changes.starredRewards || changes.pinnedChannels || changes.emoteChannels || changes.quickPhrases || changes.emoteImages) && !typing) drawRedeems();
  });
  chrome.tabs.onActivated.addListener(follow);
  chrome.tabs.onUpdated.addListener((id, change) => change.url && follow());
  chrome.windows.onFocusChanged.addListener(follow);
  document.addEventListener("visibilitychange", () => !document.hidden && follow());
  setInterval(() => alive() && askMods(), 2 * 60 * 1000); // who's live, and a channel you were just modded on
})();
