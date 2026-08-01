import { mirrorToNative } from './native'

// ---------- Types ----------

/** Sticker colours a block can wear. Values map to CSS custom properties. */
export type ColorId = 'plain' | 'sand' | 'accent' | 'blue' | 'pink' | 'good'

export const COLORS: { id: ColorId; label: string }[] = [
  { id: 'plain', label: 'plain' },
  { id: 'sand', label: 'yellow' },
  { id: 'accent', label: 'red' },
  { id: 'blue', label: 'blue' },
  { id: 'pink', label: 'pink' },
  { id: 'good', label: 'green' },
]

/** One thing you do, and how long it takes. Where it lands in the day
 *  comes from the block before it — unless `at` pins it to a clock time. */
export interface Block {
  id: string
  title: string
  /** how long it runs, in minutes */
  min: number
  /** optional "HH:MM" — pins this block to a wall-clock start */
  at?: string
  done?: boolean
  color?: ColorId
  note?: string
  /** the routine item this was seeded from, when it was */
  from?: string
}

/** An everyday task: the template that builds each new day. */
export interface RoutineItem {
  id: string
  title: string
  min: number
  at?: string
  color?: ColorId
  /** weekday numbers (0 = Sunday). Empty means every day. */
  days: number[]
  /** paused — kept in the list, left out of the day */
  off?: boolean
}

/** One date's schedule. */
export interface DayPlan {
  /** "HH:MM" the chain starts */
  start: string
  blocks: Block[]
}

export interface Profile {
  name: string
  goal: string
  joined: string // yyyy-mm-dd
}

export interface AppState {
  /** yyyy-mm-dd -> the plan actually saved for that date */
  days: Record<string, DayPlan>
  /** the everyday tasks every new day is built from */
  routine: RoutineItem[]
  /** default "HH:MM" a day begins */
  dayStart: string
  profile: Profile
  /** last CONTENT change (ISO). Only bumped when something is edited. */
  updatedAt?: string
  /** per-section last-edit stamps — the basis for cross-device merging */
  sec?: Record<string, string>
  /** per-date last-edit stamps for saved day plans */
  dayAt?: Record<string, string>
}

export const DEFAULT_START = '08:00'

/** Fill in any missing fields (older saves, cloud payloads). */
export function normalizeState(parsed: Partial<AppState> | null | undefined): AppState {
  const days: Record<string, DayPlan> = {}
  for (const [date, plan] of Object.entries(parsed?.days ?? {})) {
    if (!plan) continue
    days[date] = {
      start: plan.start || parsed?.dayStart || DEFAULT_START,
      blocks: (plan.blocks ?? []).map(normalizeBlock),
    }
  }
  return {
    days,
    routine: (parsed?.routine ?? []).map((r) => ({
      id: r.id || uid(),
      title: r.title ?? '',
      min: clampMin(r.min),
      at: r.at,
      color: r.color,
      days: Array.isArray(r.days) ? r.days : [],
      off: r.off,
    })),
    dayStart: parsed?.dayStart || DEFAULT_START,
    profile: {
      name: parsed?.profile?.name ?? '',
      goal: parsed?.profile?.goal ?? '',
      joined: parsed?.profile?.joined ?? todayStr(),
    },
    updatedAt: parsed?.updatedAt,
    sec: parsed?.sec ?? {},
    dayAt: parsed?.dayAt ?? {},
  }
}

function normalizeBlock(b: Block): Block {
  return { ...b, id: b.id || uid(), title: b.title ?? '', min: clampMin(b.min) }
}

/** Blocks are at least a minute and at most a full day. */
export const clampMin = (n: number): number =>
  Math.min(1440, Math.max(1, Math.round(Number(n) || 0) || 1))

// ---------- Dates ----------

export function fmtDate(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayStr(): string {
  return fmtDate(new Date())
}

export function addDays(d: Date, n: number): Date {
  const c = new Date(d)
  c.setDate(c.getDate() + n)
  return c
}

/** Shift a yyyy-mm-dd string by whole days. */
export function shiftDate(date: string, n: number): string {
  return fmtDate(addDays(parseDate(date), n))
}

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** "Today", "Tomorrow", "Yesterday", else "Tue 12 Aug". */
export function dayLabel(date: string): string {
  const t = todayStr()
  if (date === t) return 'Today'
  if (date === shiftDate(t, 1)) return 'Tomorrow'
  if (date === shiftDate(t, -1)) return 'Yesterday'
  return parseDate(date).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

export function longDate(date: string): string {
  return parseDate(date).toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

// ---------- Clock ----------

const pad2 = (n: number) => String(n).padStart(2, '0')

/** "HH:MM" -> minutes since midnight. Junk reads as the day's start. */
export function toMin(hhmm: string | undefined, fallback = 0): number {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return fallback
  const [h, m] = hhmm.split(':').map(Number)
  if (h > 23 || m > 59) return fallback
  return h * 60 + m
}

/** Minutes since midnight -> "HH:MM" (for <input type="time">). */
export function toHHMM(min: number): string {
  const n = ((Math.round(min) % 1440) + 1440) % 1440
  return `${pad2(Math.floor(n / 60))}:${pad2(n % 60)}`
}

/** Minutes since midnight as wall-clock time — "9:05 AM" / "09:05",
 *  following whatever the device's locale prefers. */
export function fmtTime(min: number): string {
  const n = ((Math.round(min) % 1440) + 1440) % 1440
  const d = new Date(2000, 0, 1, Math.floor(n / 60), n % 60)
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

/** A length of time in words: "3 hrs 20 min" / "45 min". */
export function fmtDuration(min: number): string {
  const n = Math.max(0, Math.round(min))
  const h = Math.floor(n / 60)
  const m = n % 60
  if (h && m) return `${h} ${h === 1 ? 'hr' : 'hrs'} ${m} min`
  if (h) return `${h} ${h === 1 ? 'hr' : 'hrs'}`
  return `${m} min`
}

/** Compact form for tight spots: "3h 20m", "45m". */
export function shortDuration(min: number): string {
  const n = Math.max(0, Math.round(min))
  const h = Math.floor(n / 60)
  const m = n % 60
  if (h && m) return `${h}h ${m}m`
  if (h) return `${h}h`
  return `${m}m`
}

/** Minutes since midnight, right now, with seconds as a fraction. */
export function nowMinutes(now: Date = new Date()): number {
  return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60
}

/** Countdown face for the block in progress: "1:04:20" / "4:20". */
export function clockLeft(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s % 60)}` : `${m}:${pad2(s % 60)}`
}

// ---------- Laying the day out ----------

/** A block with the clock times it actually occupies. */
export interface Slot {
  block: Block
  /** minutes since midnight; may exceed 1440 when the day runs past midnight */
  start: number
  end: number
  /** empty minutes between the previous block and this one */
  gap: number
  /** true when a pinned time lands before the previous block has finished */
  clash: boolean
}

/**
 * Turn an ordered list of blocks into a timetable: the first starts at
 * the day's start time, each next one picks up where the last left off,
 * and a block carrying `at` jumps to that clock time (opening a gap, or
 * flagging a clash when it would start before the previous one ends).
 */
export function layout(plan: DayPlan): Slot[] {
  let cursor = toMin(plan.start, toMin(DEFAULT_START))
  const out: Slot[] = []
  for (const block of plan.blocks) {
    let start = cursor
    let gap = 0
    let clash = false
    if (block.at) {
      const pin = toMin(block.at, cursor)
      if (pin >= cursor) {
        gap = pin - cursor
      } else if (out.length > 0) {
        // something before it is still running at that time
        clash = true
      }
      // a pin earlier than the day's start simply starts the day earlier
      start = pin
    }
    const end = start + clampMin(block.min)
    out.push({ block, start, end, gap, clash })
    // the chain picks up where this block ends — except after a clash,
    // where walking backwards would drag the rest of the day with it
    cursor = clash ? Math.max(cursor, end) : end
  }
  return out
}

export interface DaySummary {
  /** minutes of actual blocks */
  planned: number
  /** minutes of blocks ticked off */
  done: number
  /** empty minutes wedged between pinned blocks */
  free: number
  doneCount: number
  total: number
  /** first start / last end, in minutes since midnight */
  from: number
  to: number
}

export function summarize(slots: Slot[], plan: DayPlan): DaySummary {
  let planned = 0
  let done = 0
  let free = 0
  let doneCount = 0
  for (const s of slots) {
    planned += s.end - s.start
    free += s.gap
    if (s.block.done) {
      done += s.end - s.start
      doneCount++
    }
  }
  return {
    planned,
    done,
    free,
    doneCount,
    total: slots.length,
    from: slots.length ? slots[0].start : toMin(plan.start),
    to: slots.length ? slots[slots.length - 1].end : toMin(plan.start),
  }
}

/** Index of the block the clock is inside right now (-1 when between,
 *  before or after everything). */
export function currentIndex(slots: Slot[], min: number): number {
  return slots.findIndex((s) => min >= s.start && min < s.end)
}

/** Index of the next block that hasn't started yet (-1 when the day is done). */
export function nextIndex(slots: Slot[], min: number): number {
  return slots.findIndex((s) => s.start > min)
}

// ---------- Everyday tasks -> a day ----------

/** Does this routine item run on that date? */
export function runsOn(item: RoutineItem, date: string): boolean {
  if (item.off) return false
  if (!item.days.length) return true
  return item.days.includes(parseDate(date).getDay())
}

/** The blocks the routine would put on a date, in pinned-then-listed order. */
export function routineBlocks(state: AppState, date: string): Block[] {
  return state.routine
    .filter((r) => runsOn(r, date))
    .map((r) => ({
      id: `r-${r.id}`, // stable, so ticking one materialises the same block
      title: r.title,
      min: clampMin(r.min),
      at: r.at,
      color: r.color,
      from: r.id,
    }))
}

/**
 * The plan to show for a date: whatever was saved for it, otherwise one
 * built from the routine. Past dates are never invented — an empty day
 * that has gone by stays empty rather than growing a fake history.
 */
export function planFor(state: AppState, date: string): DayPlan {
  const saved = state.days[date]
  if (saved) return saved
  const start = state.dayStart || DEFAULT_START
  if (date < todayStr()) return { start, blocks: [] }
  return { start, blocks: routineBlocks(state, date) }
}

/** True while a date is still only a projection of the routine. */
export function isDerived(state: AppState, date: string): boolean {
  return !state.days[date]
}

/** Write a plan for one date, stamping that date as edited. */
export function putDay(state: AppState, date: string, plan: DayPlan): AppState {
  return {
    ...state,
    days: { ...state.days, [date]: plan },
    dayAt: { ...state.dayAt, [date]: new Date().toISOString() },
  }
}

/** Edit one date's plan through a function of its current (possibly
 *  routine-derived) value. This is how every day-screen edit lands. */
export function editDay(
  state: AppState,
  date: string,
  fn: (plan: DayPlan) => DayPlan,
): AppState {
  return putDay(state, date, fn(planFor(state, date)))
}

/** Drop a date's saved plan so it follows the routine again. */
export function resetDay(state: AppState, date: string): AppState {
  const days = { ...state.days }
  delete days[date]
  return { ...state, days, dayAt: { ...state.dayAt, [date]: new Date().toISOString() } }
}

/** Move an item within an ordered list — a day's blocks, or the routine. */
export function moveBlock<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list
  const out = [...list]
  const [item] = out.splice(from, 1)
  out.splice(to, 0, item)
  return out
}

// ---------- Looking back ----------

export interface DayStat {
  date: string
  planned: number
  done: number
  count: number
  doneCount: number
}

/** Saved days in [from, to] — the only days that really happened. */
export function history(state: AppState, from: string, to: string): DayStat[] {
  const out: DayStat[] = []
  for (const [date, plan] of Object.entries(state.days)) {
    if (date < from || date > to) continue
    const s = summarize(layout(plan), plan)
    out.push({
      date,
      planned: s.planned,
      done: s.done,
      count: s.total,
      doneCount: s.doneCount,
    })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/** Consecutive days up to today where at least one block was ticked. */
export function streak(state: AppState, now: Date = new Date()): number {
  const today = fmtDate(now)
  const hit = (date: string) => (state.days[date]?.blocks ?? []).some((b) => b.done)
  let n = 0
  let i = hit(today) ? 0 : 1
  for (; i < 3650; i++) {
    if (hit(shiftDate(today, -i))) n++
    else break
  }
  return n
}

/** How often each routine task actually gets done, over saved days. */
export interface TaskStat {
  title: string
  scheduled: number
  done: number
  minutes: number
}

export function taskStats(state: AppState, from: string, to: string): TaskStat[] {
  const map = new Map<string, TaskStat>()
  for (const [date, plan] of Object.entries(state.days)) {
    if (date < from || date > to) continue
    for (const b of plan.blocks) {
      const key = b.title.trim().toLowerCase() || '(untitled)'
      const s = map.get(key) ?? { title: b.title || '(untitled)', scheduled: 0, done: 0, minutes: 0 }
      s.scheduled++
      if (b.done) {
        s.done++
        s.minutes += clampMin(b.min)
      }
      map.set(key, s)
    }
  }
  return [...map.values()].sort((a, b) => b.scheduled - a.scheduled || b.done - a.done)
}

// ---------- Persistence ----------

const KEY = 'getitdone.v1'

/** Demo mode (?demo in the URL): a sample day, never persisted. */
export const IS_DEMO =
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo')

const SEED: { title: string; min: number; at?: string; color?: ColorId; days?: number[] }[] = [
  { title: 'Morning routine', min: 30, at: '07:00', color: 'sand' },
  { title: 'Plan the day', min: 15, color: 'plain' },
  { title: 'Deep work', min: 120, color: 'accent' },
  { title: 'Lunch', min: 45, at: '13:00', color: 'good' },
  { title: 'Emails & admin', min: 45, color: 'blue' },
  { title: 'Deep work — second block', min: 90, color: 'accent' },
  { title: 'Walk', min: 30, color: 'good' },
  { title: 'Read', min: 30, at: '21:00', color: 'pink' },
]

function seedRoutine(): RoutineItem[] {
  return SEED.map((s) => ({
    id: uid(),
    title: s.title,
    min: s.min,
    at: s.at,
    color: s.color,
    days: s.days ?? [],
  }))
}

function demoState(): AppState {
  const base = normalizeState(null)
  base.routine = seedRoutine()
  base.profile = { name: 'Demo', goal: 'A day that adds up', joined: shiftDate(todayStr(), -21) }
  // a fortnight of finished days behind today, thinning out further back
  const days: Record<string, DayPlan> = {}
  for (let i = 14; i >= 1; i--) {
    const date = shiftDate(todayStr(), -i)
    const blocks = routineBlocks(base, date).map((b, k) => ({
      ...b,
      done: (i + k) % 5 !== 0,
    }))
    days[date] = { start: base.dayStart, blocks }
  }
  base.days = days
  return base
}

export function loadState(): AppState {
  if (IS_DEMO) return demoState()
  const empty = normalizeState(null)
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) {
      // First run: a believable everyday routine to edit, no fake history.
      empty.routine = seedRoutine()
      return empty
    }
    return normalizeState(JSON.parse(raw) as Partial<AppState>)
  } catch {
    return empty
  }
}

/** The persisted copy, WITHOUT first-run seeding (null on a fresh device). */
export function loadPersisted(): AppState | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? normalizeState(JSON.parse(raw) as Partial<AppState>) : null
  } catch {
    return null
  }
}

/** Freshest local save time, straight from disk. */
export function localUpdatedAt(): string | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    return (JSON.parse(raw) as Partial<AppState>).updatedAt ?? null
  } catch {
    return null
  }
}

/** Sections that merge wholesale by their own edit-stamp. */
const SECTIONS = ['routine', 'dayStart', 'profile'] as const
type SectionKey = (typeof SECTIONS)[number]

const eq = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/**
 * Persist state. Compares against the previous persisted copy and stamps
 * ONLY what actually changed, so merely opening the app never makes this
 * device look "newer" than the cloud. Returns the stamped state so the
 * caller can push exactly what was written.
 *
 * @param preStamped true when `s` came out of mergeStates()/the cloud and
 *                   already carries correct stamps — written verbatim.
 */
export function saveState(s: AppState, preStamped = false): AppState {
  if (IS_DEMO) return s
  try {
    const prev = loadPersisted()
    let out: AppState
    if (preStamped || !prev) {
      // first-ever save (seed routine — deliberately unstamped so any real
      // account data beats it) or an adopted merge with its own stamps
      out = s
    } else {
      const now = new Date().toISOString()
      const sec: Record<string, string> = { ...prev.sec, ...s.sec }
      const dayAt: Record<string, string> = { ...prev.dayAt, ...s.dayAt }
      let changed = false
      for (const k of SECTIONS) {
        if (!eq(s[k], prev[k])) {
          sec[k] = now
          changed = true
        }
      }
      const dates = new Set([...Object.keys(s.days), ...Object.keys(prev.days)])
      for (const d of dates) {
        if (!eq(s.days[d], prev.days[d])) {
          dayAt[d] = now
          changed = true
        }
      }
      out = { ...s, sec, dayAt, updatedAt: changed ? now : prev.updatedAt }
    }
    const json = JSON.stringify(out)
    localStorage.setItem(KEY, json)
    mirrorToNative(json)
    return out
  } catch {
    return s // storage unavailable — keep going in memory
  }
}

// ---------- Cross-device merge ----------

const maxIso = (a?: string, b?: string): string | undefined =>
  !a ? b : !b ? a : Date.parse(a) >= Date.parse(b) ? a : b

/** How much user content a section holds — the tie-breaker when neither
 *  side carries stamps (legacy data / fresh installs). */
function sectionScore(s: AppState, k: SectionKey): number {
  switch (k) {
    case 'routine': return s.routine.length
    case 'dayStart': return s.dayStart === DEFAULT_START ? 0 : 1
    case 'profile': return (s.profile.name ? 1 : 0) + (s.profile.goal ? 1 : 0)
  }
}

/**
 * Combine two copies of the state so that NOTHING is lost: each section
 * and each individual day goes to whichever side edited it more recently,
 * and days only one side has always survive.
 */
export function mergeStates(local: AppState, remote: AppState): AppState {
  const effective = (side: AppState, k: SectionKey) => side.sec?.[k] ?? side.updatedAt

  const winner = (k: SectionKey): AppState => {
    const lt = effective(local, k)
    const rt = effective(remote, k)
    if (lt && rt) return Date.parse(rt) > Date.parse(lt) ? remote : local
    if (lt) return local
    if (rt) return remote
    return sectionScore(remote, k) > sectionScore(local, k) ? remote : local
  }

  const days: Record<string, DayPlan> = {}
  const dayAt: Record<string, string> = {}
  const dates = new Set([
    ...Object.keys(local.days), ...Object.keys(remote.days),
    ...Object.keys(local.dayAt ?? {}), ...Object.keys(remote.dayAt ?? {}),
  ])
  for (const d of dates) {
    const la = local.dayAt?.[d]
    const ra = remote.dayAt?.[d]
    let val: DayPlan | undefined
    if (la && ra) val = Date.parse(ra) > Date.parse(la) ? remote.days[d] : local.days[d]
    else if (la) val = local.days[d]
    else if (ra) val = remote.days[d]
    else {
      // no stamps on either side — keep the fuller of the two rather than
      // dropping a day that only one device ever saw
      const l = local.days[d]
      const r = remote.days[d]
      val = (r?.blocks.length ?? 0) > (l?.blocks.length ?? 0) ? r : (l ?? r)
    }
    if (val) days[d] = val
    const at = maxIso(la, ra)
    if (at) dayAt[d] = at
  }

  const sec: Record<string, string> = {}
  for (const k of SECTIONS) {
    const at = maxIso(local.sec?.[k], remote.sec?.[k])
    if (at) sec[k] = at
  }

  return {
    days,
    routine: winner('routine').routine,
    dayStart: winner('dayStart').dayStart,
    profile: winner('profile').profile,
    sec,
    dayAt,
    updatedAt: maxIso(local.updatedAt, remote.updatedAt),
  }
}
