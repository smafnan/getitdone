<div align="center">

<img src="public/icon.svg" width="88" alt="Get It Done" />

# Get It Done

**Your whole day as one ordered timetable.**

Everyday tasks laid end to end along the clock — this from 9:00 to 9:45, the next from
9:45 to 11:00 — so you always know what you should be doing *right now*.

<br/>

### [**→ getitdone-schedule.netlify.app**](https://getitdone-schedule.netlify.app/)

[![Live](https://img.shields.io/badge/live-getitdone--schedule.netlify.app-2C8C4A?logo=netlify&logoColor=32E6E2)](https://getitdone-schedule.netlify.app/)
[![Release](https://img.shields.io/github/v/release/smafnan/getitdone?color=E4572E&label=download)](https://github.com/smafnan/getitdone/releases/latest)
[![Windows](https://img.shields.io/badge/Windows-installer-0078D6?logo=windows)](https://github.com/smafnan/getitdone/releases/latest)
[![macOS](https://img.shields.io/badge/macOS-Intel_%26_Apple_Silicon-000000?logo=apple)](https://github.com/smafnan/getitdone/releases/latest)
[![Linux](https://img.shields.io/badge/Linux-AppImage-FCC624?logo=linux&logoColor=1B1B1B)](https://github.com/smafnan/getitdone/releases/latest)
[![Android](https://img.shields.io/badge/Android-APK-3DDC84?logo=android&logoColor=white)](https://github.com/smafnan/getitdone/releases/latest)
![React](https://img.shields.io/badge/React_18-1B1B1B?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-1B1B1B?logo=typescript&logoColor=3178C6)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-0080FF)

<br/>

<img src="docs/day.jpg" width="880" alt="The day: what you are doing right now, and the timetable it sits in" />

</div>

---

## Get it

| Platform | How | Notes |
|---|---|---|
| **Web** | [getitdone-schedule.netlify.app](https://getitdone-schedule.netlify.app/) | Nothing to install. Works offline once loaded. |
| **iPhone / iPad** | Open the web app → Share → **Add to Home Screen** | Installs as a PWA with its own icon and splash screen. Or build the Xcode project: `npx cap open ios`. |
| **Android** | [`GetItDone-android.apk`](https://github.com/smafnan/getitdone/releases/latest) | Debug-signed, so allow "Install unknown apps" when asked. The PWA install also works from Chrome's ⋮ menu. |
| **Windows** | [`GetItDone-Setup-<version>.exe`](https://github.com/smafnan/getitdone/releases/latest) | Unsigned — SmartScreen will ask; choose **More info → Run anyway**. |
| **macOS** | [`GetItDone-<version>-arm64.dmg`](https://github.com/smafnan/getitdone/releases/latest) (Apple Silicon) or [`-x64.dmg`](https://github.com/smafnan/getitdone/releases/latest) (Intel) | Unsigned — right-click → **Open** the first time. |
| **Linux** | [`GetItDone-<version>.AppImage`](https://github.com/smafnan/getitdone/releases/latest) | `chmod +x` it, then run. |

Every installer is built in CI from a tagged commit — see
[`.github/workflows`](.github/workflows) — so what you download is exactly what is in the
repository at that tag.

---

## Why

A to-do list tells you **what**. It never tells you **when** — so the list grows, the day
disappears, and neither one ever meets the other.

Get It Done does one thing instead: it takes the tasks you do every day, gives each one a
**length**, and lays them out in order along the clock. The first block starts when your
day starts. Every block after it begins where the one above it ended. Pin the immovable
things — lunch at 13:00, the school run at 15:30 — and everything else flows between them.

Change one block's length and the rest of the day moves with it. That is the entire app.
No projects, no labels, no priorities, no inbox.

---

## Features

| | |
|---|---|
| **A day, in order** | Every task from a start time to an end time, back to back. Adjust one length and everything downstream re-times itself instantly. |
| **Everyday tasks** | A routine builds each new day for you. Edit it once and every day you haven't touched follows along — yesterday stays exactly as it was. |
| **"Right now"** | One line at the top: the block you're in, how far through it you are, how long is left, and what's next. |
| **Pins & free time** | Pin the fixed points of the day to a clock time. The empty stretches between them are shown as *free*, with the minutes counted. |
| **Clash detection** | A pin that lands before the previous block has finished is flagged in red — and the blocks after it hold their ground, so one bad pin never shunts your whole afternoon. |
| **Per-weekday routines** | A routine task can run every day, or only on the days you choose. |
| **A chime** | A soft WebAudio bell — plus a system notification, if you allow one — the moment the clock walks into the next block. |
| **Review** | Saved days, your streak, the share of blocks you actually kept, hours done vs. planned, and which tasks you keep scheduling but never do. |
| **Drag, tick, colour** | Reorder by dragging or with the arrows on a desktop, from the sheet on a phone; tick blocks off; tag them with sticker colours. |
| **Three themes** | Paper (hand-drawn light), Night (the same doodle in chalk), Neo (modern, luminous) — with eight display faces, all self-hosted. |
| **Local-first** | Everything lives on your device. An account is optional; without one nothing ever leaves the machine. |
| **Everywhere** | Installable PWA, installers for Windows, macOS (Intel and Apple Silicon) and Linux, plus an Android APK — all built in CI from the tag. |
| **Updates itself** | Desktop installs in place via `electron-updater`; the PWA parks the new build and offers a reload; Android checks GitHub for a newer tag. One banner covers all three. |
| **Built for the phone** | Its own interaction model, not a squeezed desktop: an app bar with an overflow menu, list rows that open a bottom sheet, and a type ramp a size down. Verified down to 320px. |

<p align="center">
  <img src="docs/routine.jpg" width="49%" alt="The everyday routine" />
  <img src="docs/review.jpg" width="49%" alt="Review: what actually happened" />
</p>
<p align="center">
  <em>Left: the everyday tasks each day is built from. Right: what actually happened.</em>
</p>

---

## How the timetable is built

The rule is small enough to hold in your head:

```
cursor = the day's start time

for each block, in order:
    if the block is pinned to a clock time:
        start = that time            → the space before it becomes "free"
    else:
        start = cursor               → it follows the block above
    end    = start + its length
    cursor = end
```

Three details make it behave the way people actually expect:

- **A pin earlier than the day's start** simply starts the day earlier — it isn't a conflict.
- **A pin that overlaps the block above it** is a clash: drawn in red, and the cursor does
  *not* rewind, so the rest of the day keeps its existing times.
- **A day that runs past midnight** keeps counting; the timetable says so rather than
  wrapping around to the morning.

Days you've edited are **saved**. Days you haven't are **derived** from the routine on the
fly — which is why changing the routine updates tomorrow but never rewrites last Tuesday.
Past days with nothing saved stay empty rather than inventing a history you never lived.

<p align="center">
  <img src="docs/night.jpg" width="880" alt="The timetable in the Night theme, with the live block and a free stretch" />
</p>

---

## On a phone

A phone is not a narrow desktop. The desktop row carries the schedule *and* every control
for editing it — a stepper, a time pin, six colours and four buttons. Shrinking that down
gives you twenty-one tap targets per row and a list you can't read.

So the phone gets its own interaction model: **the row shows the schedule, a sheet does the
editing.** Each row is time, title, length and a tick — one glance, one tap. Everything
else lives in a bottom sheet that slides up, dims the page behind it, and dismisses by
backdrop tap, Escape, or being flicked downwards.

The chrome follows the same rule. The header is an app bar — the mark on the left, one
button on the right — and theme, font, full screen and the account all fold behind it.
Each panel's own settings sit under a `⋯` rather than a toolbar of chips.

<p align="center">
  <img src="docs/mobile.png" width="290" alt="The day on a phone" />
  &nbsp;&nbsp;
  <img src="docs/mobile-menu.png" width="290" alt="Theme and font in the overflow sheet" />
</p>

The result is a block row of **61px instead of 243px**, and a day that scrolls in a third
of the distance. Also handled the way a native app would:

- every target meets the platform floor — 44pt iOS / 48dp Android — including the colour
  swatches, which are 46px in the sheet rather than 15px in a row
- duration presets (5m … 2h) so the number pad is optional
- `-webkit-tap-highlight-color`, `touch-action: manipulation` and `user-select: none` on
  controls: no grey flash, no 300ms delay, no text selected by a press that slid
- `overscroll-behavior` so a bounce at the end of the list doesn't drag the page, and the
  sheet's scroll never chains to the body behind it
- 16px on every text field, because anything smaller makes iOS Safari zoom on focus
- the tab bar docks to the bottom with safe-area padding; the header collapses to one line
  in landscape; tablets get the tabs on their own row
- a phone type ramp a size down from the desktop one — body, headings, rows and stat
  cards all tighten together rather than the desktop scale being squeezed into 390px
- hover affordances, tooltips and HTML5 drag are switched off on touch, where they either
  do nothing or fire at the wrong moment — reordering moves into the sheet instead

---

## Stack

| Layer | Choice |
|---|---|
| App | React 18 + TypeScript, no state library — the whole domain is one `AppState` object |
| Build | Vite 5, `vite-plugin-pwa` (Workbox) for offline + update prompts |
| Styling | Hand-written CSS with themeable custom properties; no framework, no runtime CSS |
| Storage | `localStorage`, mirrored into native Preferences on Android/iOS |
| Sync | Supabase (Postgres + row-level security) — entirely optional |
| Desktop | Electron + `electron-updater`, publishing to GitHub Releases |
| Mobile | Capacitor 8 |
| Hosting | Netlify |

Zero runtime dependencies beyond React, the Supabase client and the Capacitor bridges.
Fonts, icons and the chime are all local — the app makes no third-party requests.

---

## Getting started

```bash
git clone https://github.com/smafnan/getitdone.git
cd getitdone
npm install
npm run dev            # http://localhost:5173
```

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Serve the production build |
| `npm run electron` | Run the built app in Electron |
| `npm run dist:mac` / `:win` / `:linux` | Package desktop installers into `release/` |

URL flags: `?demo` for a populated fortnight that is never saved, `?tab=review`,
`?theme=night`.

<details>
<summary><strong>Mobile builds</strong></summary>

```bash
npm run build
npx cap sync
npx cap open android    # or: npx cap open ios
```

The native projects are generated rather than committed — CI creates them on demand.
The web build is also an installable PWA: open it on a phone and *Add to Home Screen*.
</details>

<details>
<summary><strong>Regenerating icons and splash screens</strong></summary>

`public/icon.svg` is the single source of truth:

```bash
npm i -D sharp png-to-ico
node scripts/gen-icons.mjs
```

Writes every PWA icon, the iOS splash screens, and the desktop `build/icon.png` + `.ico`.
</details>

---

## Cloud sync (optional)

Get It Done is local-first and complete without an account. To carry the same schedule
between your laptop and your phone:

1. Create a free project at [supabase.com](https://supabase.com)
2. Run [`supabase/schema.sql`](supabase/schema.sql) in its SQL editor
3. Copy `.env.example` → `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
4. Rebuild

Without those variables the entire account layer switches itself off — no dead sign-in
buttons, no errors, no failed requests.

**Nothing is ever overwritten.** When two devices have both been edited offline, they
*merge*: every day carries its own edit stamp and goes to whichever device touched that
day most recently, and a day only one side has always survives. The routine, the day-start
time and your profile are stamped the same way, independently of each other.

The account layer also carries email/password and GitHub sign-in, magic links, TOTP
two-factor, a device list, and in-app account deletion.

---

## It keeps itself current

Three platforms, three different mechanisms, one banner. `src/update.ts` picks the route
and `UpdateBanner.tsx` renders whichever of them applies:

| Where | How it updates | What you see |
|---|---|---|
| **Desktop** | `electron-updater` reads `latest.yml` / `latest-mac.yml` / `latest-linux.yml` from this repo's newest release. Nothing downloads until you say yes. | "Update ready — 1.0.0 → 1.1.0", then **Restart** to install in place. |
| **Web / installed PWA** | The service worker fetches the new build in the background and parks it. A tab left open for days re-checks every six hours. | "Update ready", then **Reload now** to swap onto it. |
| **Android** | A sideloaded APK can't replace itself, so the app asks the GitHub API for the newest tag and compares it with the running version. | "1.1.0 is out", then **Get it** opens the release page. |

Two things can stop a desktop update installing in place: an unsigned macOS build, and an
AppImage launched read-only. Rather than dead-end, both cases fall back to `manual` mode —
the same banner, but the button opens the release page instead.

**Cutting a release** is one command; CI does the rest:

```bash
npm version patch          # or minor / major — writes package.json and tags
git push --follow-tags
```

The tag triggers [`desktop.yml`](.github/workflows/desktop.yml) (Windows, macOS ×2
architectures, Linux) and [`android.yml`](.github/workflows/android.yml), which build the
installers and attach them — along with the `latest*.yml` metadata every installed copy
reads — to the GitHub release. Miss those `.yml` files and the installers still download
fine but nothing ever auto-updates, which is why the workflows list them explicitly.

---

## Project layout

```
src/
  lib.ts              the whole domain — blocks, routines, the layout rule,
                      persistence, and the cross-device merge (no React)
  App.tsx             shell: tabs, themes, fonts, sync plumbing
  alarms.ts           the chime as the clock enters a block
  sound.ts            a WebAudio bell — no audio files
  cloud.ts            Supabase auth + state sync (inert without env vars)
  native.ts           mirrors storage into Android/iOS Preferences
  update.ts           "there's a new version" — desktop, PWA and Android
  sections/
    Day.tsx           the timetable
    Routine.tsx       the everyday tasks each day is built from
    Review.tsx        what actually happened
    Profile.tsx       you, look & feel, export / import
electron/             desktop shell + auto-update over GitHub Releases
supabase/schema.sql   one table, row-level security, in-app account deletion
.github/workflows/    tagged builds: desktop installers + Android APK
```

The domain lives entirely in `lib.ts` as pure functions over plain data — `layout()`,
`planFor()`, `mergeStates()` — so the scheduling rules can be reasoned about, and tested,
without rendering anything.

---

## Credits

Built on the bones of [**Compound**](https://github.com/smafnan/compound) — the same stack
and the same hand-drawn "Doodle Deli" design system. Compound makes time *visible*;
Get It Done puts it *in order*.

MIT © [smafnan](https://github.com/smafnan) — see [LICENSE](LICENSE).
