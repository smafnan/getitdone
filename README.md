<div align="center">

<img src="public/icon.svg" width="90" alt="Get It Done icon" />

# G E T &nbsp; I T &nbsp; D O N E

**Your whole day as one ordered timetable.**

*Everyday tasks, laid end to end: this from 9:00 to 9:45, the next from 9:45 to 11:00,
and so on until the day runs out. One screen tells you what you should be doing right now.*

<br/>

### 🌐 [**Use it now → getitdone-schedule.netlify.app**](https://getitdone-schedule.netlify.app/)

[![Live](https://img.shields.io/badge/live-getitdone--schedule.netlify.app-2C8C4A?logo=netlify&logoColor=32E6E2)](https://getitdone-schedule.netlify.app/)
![React](https://img.shields.io/badge/React_18-1B1B1B?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-1B1B1B?logo=typescript&logoColor=3178C6)
![Vite](https://img.shields.io/badge/Vite-1B1B1B?logo=vite&logoColor=B73BFE)
![Capacitor](https://img.shields.io/badge/Capacitor_8-Android_%26_iOS-1B1B1B?logo=capacitor&logoColor=119EFF)
![Electron](https://img.shields.io/badge/Electron-desktop-1B1B1B?logo=electron&logoColor=9FEAF9)
![Supabase](https://img.shields.io/badge/Supabase-optional_sync-3FCF8E?logo=supabase&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-0080FF)

<br/>

<img src="docs/day.jpg" width="820" alt="The day, block by block" />

</div>

---

## The idea

Most task apps give you a list. A list tells you *what*, never *when* — so the day gets
away from you.

Get It Done only does one thing: it takes the tasks you do every day, gives each one a
length, and lays them out in order along the clock. The first block starts when your day
starts; every other block begins where the one above it ended. Pin the fixed points —
lunch at 13:00, the school run at 15:30 — and everything else flows between them.

That is the whole app. Nothing to configure, no projects, no labels.

---

## What it does

| | |
|---|---|
| **A day, in order** | Every task from a start time to an end time, one after another. Change a length and the rest of the day moves with it. |
| **Everyday tasks** | A routine builds each new day for you. Edit the routine once; every day you haven't touched follows along. |
| **Right now** | A single line at the top: what you're meant to be doing, how far in you are, how long is left, what's next. |
| **Pins and gaps** | Pin the immovable things to a clock time. Empty stretches show up as *free* — and a pin that lands before the previous block finishes is flagged, not silently swallowed. |
| **Per-weekday** | A routine task can run every day, or only on the days you pick. |
| **A chime** | A soft bell (and a notification, if you allow one) the moment the clock walks into the next block. |
| **Looking back** | Saved days, kept-block rate, hours actually done, and which tasks you keep scheduling but never do. |
| **Three themes** | Paper (hand-drawn light), Night (the same doodle in chalk), Neo (modern, luminous). Eight display fonts. |
| **Yours** | Everything is stored on your device. An account is optional; without one nothing leaves the machine. |

<p align="center">
  <img src="docs/routine.jpg" width="440" alt="The everyday routine" />
  <img src="docs/review.jpg" width="440" alt="Looking back over the days" />
</p>

---

## How the timetable is built

The rule is small enough to hold in your head:

```
cursor = the day's start time

for each block, in order:
    if the block is pinned to a clock time:
        start = that time                  (the space before it is "free")
    else:
        start = cursor                     (it follows the one above)
    end    = start + its length
    cursor = end
```

A pin earlier than the day's start simply starts the day earlier. A pin that lands
*before the previous block has finished* is a clash: it is drawn in red and the blocks
after it keep their old ground, so one bad pin never shunts the whole afternoon.

Days you have edited are stored. Days you haven't are *derived* from the routine on the
fly — which is why changing the routine updates tomorrow, but never rewrites last Tuesday.
Past days with nothing saved stay empty rather than inventing a history you never lived.

---

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # production build into dist/
npm run preview      # serve that build
```

Add `?demo` to the URL for a populated sample (a fortnight of finished days) that is never
saved. `?tab=review` and `?theme=night` work too.

### Desktop (Electron)

```bash
npm run build
npm run electron     # run the built app
npm run dist:mac     # or dist:win / dist:linux — installers into release/
```

### Phone (Capacitor)

```bash
npm run build
npx cap sync
npx cap open android   # or ios
```

The web build is also an installable PWA: open it on a phone and *Add to Home Screen*.

### Icons

`public/icon.svg` is the source of truth for every icon and splash screen:

```bash
npm i -D sharp png-to-ico
node scripts/gen-icons.mjs
```

---

## Cloud sync (optional)

Get It Done is local-first: everything works, forever, with no account. If you want the
same schedule on your laptop and your phone:

1. Create a free project at [supabase.com](https://supabase.com).
2. Run [`supabase/schema.sql`](supabase/schema.sql) in its SQL editor.
3. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY` (and `VITE_SITE_URL` if you deploy it somewhere).
4. Rebuild.

Without those two variables the entire account layer switches itself off and the app runs
in local-only mode — no dead sign-in buttons, no errors.

**Nothing is ever overwritten.** When two devices have both been edited, they merge:
each day goes to whichever device edited *that day* most recently, and a day only one
side has always survives. The same is true of the routine, the day-start time and your
profile — they carry their own edit stamps.

---

## Layout

```
src/
  lib.ts              the whole domain: blocks, routines, the layout rule,
                      persistence, and the cross-device merge
  App.tsx             shell — tabs, themes, fonts, sync plumbing
  alarms.ts           the chime when the clock enters a block
  sound.ts            a WebAudio bell, no audio files
  cloud.ts            Supabase auth + state sync (inert without env vars)
  native.ts           mirrors storage into Android/iOS Preferences
  update.ts           "there's a new version" — desktop, PWA and Android
  sections/
    Day.tsx           the timetable — the app's whole point
    Routine.tsx       the everyday tasks each day is built from
    Review.tsx        what actually happened
    Profile.tsx       you, look & feel, export/import
electron/             desktop shell + auto-update
supabase/schema.sql   one table, row-level security, in-app account deletion
```

---

## Credits

Built on the bones of [**Compound**](https://github.com/smafnan/compound) — same stack,
same hand-drawn "Doodle Deli" design system, same local-first-with-optional-sync
architecture. Compound makes time *visible*; Get It Done puts it *in order*.

MIT — see [LICENSE](LICENSE).
