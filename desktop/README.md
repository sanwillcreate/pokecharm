# Pokecharm desktop app

A small desktop companion for macOS and Windows, built with Tauri 2. It reuses the companion
sprites from the website. There are two windows and a tray icon:

- **Dashboard:** choose a companion, name it, set its size and click sound, then launch it.
- **Companion:** a small transparent window that shows the sprite and its name. It walks when you
  choose Move, can be dragged, and reacts when clicked.
- **Tray icon:** opens the dashboard or quits the app.

## Status

| Feature | Linux (packaged `.deb`) | macOS | Windows |
| --- | --- | --- | --- |
| Dashboard, launch, name, size | Tested | Not tested | Not tested |
| Click sound switch: On/Off, saved, silent when Off, greeting still shown | Tested (audio level measured On and Off) | Not tested | Not tested |
| Tray item: move companion to a spot (fallback) | Not tested (tray not clickable in test tools) | Not tested | Not tested |
| Click reaction text | Tested (earlier build) | Not tested | Not tested |
| Walk to a chosen point (Move) | Tested, Small size | Not tested | Not tested |
| Walk: right and left, facing while walking and left when settled | Tested (Calm, Large) | Not tested | Not tested |
| Controls do not overlap the sprite; each control clickable | Tested (layout measured at Small, Medium, Large; app at Large) | Not tested | Not tested |
| Dashboard and Quit hidden until hover; sprite does not move | Tested (pixels compared hovered and not hovered; buttons clicked after hover) | Not tested | Not tested |
| Walk: Medium and Large sizes | Not tested separately | Not tested | Not tested |
| Drag the companion | Tested (earlier build) | Not tested | Not tested |
| Dashboard close hides it, companion stays | Tested | Not tested | Not tested |
| Dashboard reopen from the companion's Dashboard button | Tested | Not tested | Not tested |
| Show companion from the dashboard | Tested (no visible change, window already on top) | Not tested | Not tested |
| Relaunch without duplicates | Tested | Not tested | Not tested |
| Quit from the companion | Tested | Not tested | Not tested |
| Tray icon (open, quit) | Compiles; runtime not tested | Not tested | Not tested |
| Reopen from the Dock (macOS) | Not compiled for macOS | Not tested | n/a |
| Click anywhere on the desktop to move | **Not implemented** | Not implemented | Not implemented |

No macOS or Windows build has been run. The Linux results come from a virtual display with a
window manager and no compositor, so transparency and always-on-top could not be checked.

No installer is published, and the website does not link to any desktop download.

## Features

**Dashboard**
- Four companions: Bright (Spark), Warm (Ember), Calm (Tide), Steady (Moss).
- Name field, up to 18 characters.
- Size: Small (72 px), Medium (96 px), or Large (128 px) sprite height.
- **Click sound** switch, On or Off. The setting is saved.
- **Launch companion** opens the companion. When one is running, the button reads **Relaunch
  companion** and sits beside **Show companion**. Relaunching replaces the companion, so there are
  never two.
- Closing the dashboard hides it. The companion and the app keep running. Reopen the dashboard from
  the companion's Dashboard button or the tray icon.
- **Quit Pokecharm** exits the whole app.

**Companion window**
- Frameless, transparent, always on top, and hidden from the taskbar.
- **Click** the sprite: a short happy animation, a text reaction, and the click sound if it is on.
- **Drag** the sprite or name to move it. A drag starts only after the pointer moves a few pixels,
  so a plain click never drags. The position is saved.
- **Controls** (Dashboard and Quit) sit in their own row above the sprite. They are hidden until the pointer is over the companion, or the keyboard focuses them. The reaction text and the
  name have their own rows too, so nothing covers the sprite. Each control is a separate button.
- **Move a companion to a spot:** the tray icon menu item **Move companion to a spot…** opens a
  transparent overlay. Click where the companion should go. It walks there, centred on the click,
  and stays fully on screen. Press Esc to cancel. This is the fallback until desktop-click movement
  is available on a platform (see below).
- **Walking:** while moving, the companion plays its walk animation from the sprite atlas and faces
  the direction of travel. The sprites face **left** by default (checked on the walk frames), so
  travelling right applies a horizontal flip and travelling left does not. When the companion becomes
  idle it always faces left. Vertical-only movement keeps the last facing. The walk speed is constant,
  about 350 px per second. Dragging interrupts a walk and leaves the companion facing left.

**Reactions and sounds**
- Each companion has a short text reaction in `src/reactions.ts`. These are neutral greetings, not
  the names or catchphrases of any existing character.
- Each companion plays `sound/<companion-id>.mp3` when clicked, if the switch is On. The sound
  files come from the repository's `sound/` folder. A missing file is a build warning, and that
  companion stays silent. A file that fails to load is logged to the web view console and retried on
  the next click.
- Turning the switch Off mutes immediately: it stops any sound already playing. The text reaction
  still appears.
- Menu clicks and drags never play a sound or show a reaction.

**Persistence**
- Companion, name, size, click sound, and last position are stored in the app's local storage.
- A saved position is reused only if the whole window fits on the current screen. Otherwise the
  companion opens centred.

## macOS: clicking empty desktop space hides windows

If clicking empty desktop space hides your app windows and shows the wallpaper, that is the macOS
**"Click wallpaper to reveal Desktop"** setting (Desktop & Dock settings; the exact wording and
options depend on the macOS version). It is macOS behaviour, not something Pokecharm does. This
repository has no global click handler, so nothing in Pokecharm listens for clicks on the desktop.

- To stop the behaviour, change that setting in System Settings. Pokecharm cannot change it.
- The companion is a floating window. Whether it stays visible during Show Desktop has not been
  tested on macOS. Check it on your Mac with the setting on and off.
- Clicking empty desktop space to move the companion would need a global mouse hook, which needs
  the macOS Input Monitoring or Accessibility permission. It is not implemented.

## Click anywhere to move: not implemented

Desktop-click movement is not in this build. What is missing, exactly:

- **macOS:** a listen-only global `CGEventTap` for left mouse down. It needs the Input Monitoring
  (or Accessibility) permission, which the user must grant in System Settings, and the app must be
  rebuilt with the required macOS frameworks and tested on a Mac.
- **Windows:** a low-level mouse hook (`WH_MOUSE_LL`) with a message loop. It sees every click on
  the system and is often flagged by antivirus software. It must be tested on Windows.
- **Both:** a Rust module that sends the click position to the companion, a permission and
  unavailable state shown in the dashboard, and checks that clicks on the companion or its controls
  are ignored. None of this is written yet, so nothing here has been compiled for macOS or Windows.

Until that is built and tested on each platform, use the tray item above.

## Click anywhere to move: earlier notes

Clicking an empty part of the desktop to move the companion needs a system-wide mouse hook.
A Tauri window only receives clicks inside its own bounds.

- **Windows:** a low-level mouse hook (`WH_MOUSE_LL`) reads all input. It needs no permission, but
  antivirus software often flags it, and it sees every click.
- **macOS:** a global event tap needs the Input Monitoring or Accessibility permission. The user has
  to approve it in System Settings, and it is sensitive for an app that runs in the background.

Neither hook has been built or tested on either platform, so the app does not include one. Use
**Move** from the companion's menu instead. It works the same on both platforms and needs no
permission.

## Requirements

- Node.js 22 and pnpm 12.21.0 (the version the lockfile was generated with).
- Rust, stable 1.77.2 or newer, from [rustup](https://rustup.rs).
- **macOS:** Xcode Command Line Tools (`xcode-select --install`).
- **Windows:** Visual Studio Build Tools with the "Desktop development with C++" workload. WebView2 is
  needed at runtime and is usually already installed on Windows 10 and 11.
- **Linux (for the `.deb` build and tests):** WebKitGTK 4.1, GTK 3, and GStreamer MP3 plugins, plus
  an audio server.

## Commands

Run everything from the `desktop/` folder.

```sh
pnpm install --frozen-lockfile       # install dependencies exactly as locked
pnpm build                           # type-check and build the frontend into dist/
pnpm tauri dev                       # run in development mode
pnpm tauri build                     # build the release package for the current OS
```

Single formats:

```sh
pnpm tauri build --bundles deb       # Linux Debian package
pnpm tauri build --bundles app,dmg   # macOS, on a Mac
pnpm tauri build --bundles nsis      # Windows installer, on Windows
```

Output goes to `desktop/src-tauri/target/release/bundle/`:

- macOS: `macos/Pokecharm.app` and `dmg/*.dmg`
- Windows: `nsis/*.exe`
- Linux: `deb/Pokecharm_0.1.0_amd64.deb`

The build copies the four companion folders from `public/assets/creatures/` and the sound files from
the repository's `sound/` folder into `desktop/public/`. Legacy Pokémon-named folders are not copied.

## Test steps

### macOS and Windows (to do on each machine)

1. Build with `pnpm tauri build` and install the package.
2. Open Pokecharm. Confirm the dashboard appears.
3. Set the click sound switch to Off. Quit with the tray icon, reopen, and confirm it is still Off.
4. Launch a companion. Click it: a reaction appears, and no sound plays while the switch is Off.
   Switch the sound On and click again: the sound plays.
5. Choose Move, click a spot on the screen, and confirm the companion walks there, plays its walk
   animation, and returns to idle.
6. Click a spot near a screen edge and confirm the companion stays fully on screen.
7. Drag the companion. Confirm no reaction or sound plays during the drag.
8. Close the dashboard. Confirm the companion stays on screen.
9. Click the companion's Dashboard button. Confirm the dashboard reappears once.
10. Open the dashboard and confirm it shows Relaunch and Show companion. Relaunch, and confirm one
    companion remains.
11. Choose Quit from the companion menu. Confirm the app exits and the tray icon disappears.
12. Repeat steps 4 and 5 with Small, Medium, and Large sizes.
13. On macOS only: close the dashboard and click the Dock icon. Confirm the dashboard reappears.
14. On Windows only: close the dashboard and use the tray icon. Confirm the dashboard reappears.

### Linux

Use the packaged `.deb` on a desktop with a window manager and an audio server. The tested flows
are listed in the table above.

## Known limitations and open items

- **Reaction text:** the greetings are placeholders. Edit `src/reactions.ts` to change them.
- **Small menu:** at the Small size the companion menu wraps onto several lines, and the reaction
  bubble can briefly overlap the Dashboard button while you hover the sprite.
- **Window size on Linux:** in the Linux test environment, companion windows smaller than 200 px were
  enlarged to 200 px. The cause was not identified. Check sizes on macOS and Windows.
- **Windows reopen:** a hidden window has no taskbar button on Windows, so the tray icon is the way
  back to the dashboard.
- **Artwork:** the companion sprites are Pokémon characters under new names. They are included in
  every build. Do not distribute these packages publicly until this is resolved with counsel.
- **Sound system:** the app cannot detect the system mute switch. Sound follows the output volume.
  Audibility has not been checked by ear on any platform.
- **Icon and bundle identifier:** the icon is a placeholder, and `com.pokecharm.desktop` needs
  confirming.
- **Signing and notarisation:** none. macOS builds are blocked by Gatekeeper and Windows builds show
  SmartScreen warnings until they are signed with a Developer ID and an Authenticode certificate.
- **CI:** `.github/workflows/desktop.yml` builds the macOS and Windows packages on hosted runners. It
  has not been run.

## Structure

```
desktop/
  index.html, companion.html   entry points (companion.html also serves the Move overlay)
  src/dashboard.ts             dashboard window
  src/companion.ts             companion window, walking, and the Move overlay
  src/reactions.ts             per-companion reaction text
  src/sound.ts                 click sound (Web Audio)
  src/settings.ts              stored settings and their validation
  src/sprite.ts                loads and animates sprites with the website's animation code
  src/styles/app.css           styles for all windows
  scripts/prepare-assets.mjs   copies companion folders and sound files into public/
  src-tauri/                   Rust app: tray, Dock reopen, quit, configuration, capabilities
```
