import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AppState, Block, COLORS, ColorId, Slot, clampMin, currentIndex, dayLabel, editDay, fmtDuration,
  fmtTime, isDerived, layout, longDate, moveBlock, nextIndex, nowMinutes, planFor, putDay,
  resetDay, routineBlocks, shiftDate, shortDuration, summarize, todayStr, uid,
} from '../lib'

interface Props {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
  date: string
  setDate: (d: string) => void
}

/** How tall a block's rail is drawn: long tasks look long, but a two-hour
 *  block never pushes the rest of the day off the screen. */
const railHeight = (min: number) => Math.min(190, Math.max(54, Math.round(min * 0.85)))

export default function Day({ state, setState, date, setDate }: Props) {
  const plan = planFor(state, date)
  const slots = useMemo(() => layout(plan), [plan])
  const sum = summarize(slots, plan)
  const derived = isDerived(state, date)
  const isToday = date === todayStr()

  // one clock for the whole screen: the hero counts seconds, the timeline
  // only needs to know which block it is standing in
  const [now, setNow] = useState(() => nowMinutes())
  useEffect(() => {
    const iv = setInterval(() => setNow(nowMinutes()), 1000)
    return () => clearInterval(iv)
  }, [])

  const cur = isToday ? currentIndex(slots, now) : -1
  const next = isToday ? nextIndex(slots, now) : -1

  /** Every edit funnels through here: a routine-derived day becomes a real
   *  saved day the first time it is touched. */
  const edit = (fn: (blocks: Block[]) => Block[]) =>
    setState((s) => editDay(s, date, (p) => ({ ...p, blocks: fn(p.blocks) })))

  const patch = (id: string, changes: Partial<Block>) =>
    edit((bs) => bs.map((b) => (b.id === id ? { ...b, ...changes } : b)))

  return (
    <div className="section">
      <DateBar date={date} setDate={setDate} />

      <Now slots={slots} cur={cur} next={next} now={now} isToday={isToday} date={date} />

      <section className="panel">
        <div className="panel-head">
          <h2>{longDate(date)}</h2>
          <span className="panel-stat">
            <b>{fmtDuration(sum.planned)}</b> planned
            {sum.total > 0 && (
              <>
                {' · '}
                <b className="accent">{sum.doneCount}</b>/{sum.total} done
              </>
            )}
            {sum.free > 0 && <> · {fmtDuration(sum.free)} free</>}
          </span>
        </div>

        <div className="day-tools">
          <label className="fld">
            <span>starts</span>
            <input
              type="time"
              value={plan.start}
              onChange={(e) =>
                setState((s) => editDay(s, date, (p) => ({ ...p, start: e.target.value || p.start })))
              }
            />
          </label>
          {sum.total > 0 && (
            <span className="day-span">
              {fmtTime(sum.from)} → {fmtTime(sum.to)}
              {sum.to >= 1440 && <i className="over"> next day</i>}
            </span>
          )}
          <span className="spacer" />
          {state.routine.length > 0 && (
            <button
              className="chip-btn"
              data-tip="Append every everyday task for this weekday"
              onClick={() =>
                edit((bs) => [
                  ...bs,
                  ...routineBlocks(state, date)
                    .filter((r) => !bs.some((b) => b.id === r.id))
                    .map((r) => ({ ...r, id: `${r.id}-${uid()}` })),
                ])
              }
            >
              ↻ add routine
            </button>
          )}
          {!derived && (
            <button
              className="chip-btn"
              data-tip="Forget this day's edits and follow the routine again"
              onClick={() => setState((s) => resetDay(s, date))}
            >
              ⟲ reset
            </button>
          )}
          {slots.length > 0 && (
            <button
              className="chip-btn"
              onClick={() => setState((s) => putDay(s, date, { start: plan.start, blocks: [] }))}
            >
              ✕ clear
            </button>
          )}
        </div>

        {derived && slots.length > 0 && (
          <p className="derived-note">
            ✎ This day is drawn from your routine. Change anything and it becomes its own.
          </p>
        )}

        <Timeline
          slots={slots}
          cur={cur}
          now={now}
          isToday={isToday}
          onPatch={patch}
          onMove={(from, to) => edit((bs) => moveBlock(bs, from, to))}
          onDelete={(id) => edit((bs) => bs.filter((b) => b.id !== id))}
        />

        <AddBlock
          lastEnd={sum.to}
          onAdd={(b) => edit((bs) => [...bs, b])}
        />
      </section>
    </div>
  )
}

/* ---------- the date strip ---------- */

function DateBar({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const today = todayStr()
  return (
    <div className="datebar">
      <button className="chip-btn" onClick={() => setDate(shiftDate(date, -1))} aria-label="Previous day">
        ‹
      </button>
      <div className="datebar-mid">
        <b>{dayLabel(date)}</b>
        <input
          className="date-in"
          type="date"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          aria-label="Pick a date"
        />
      </div>
      <button className="chip-btn" onClick={() => setDate(shiftDate(date, 1))} aria-label="Next day">
        ›
      </button>
      {date !== today && (
        <button className="chip-btn today-jump" onClick={() => setDate(today)}>
          today
        </button>
      )}
    </div>
  )
}

/* ---------- what you should be doing ---------- */

function Now({ slots, cur, next, now, isToday, date }: {
  slots: Slot[]
  cur: number
  next: number
  now: number
  isToday: boolean
  date: string
}) {
  if (!isToday) {
    const sum = slots.length
    return (
      <div className="hero quiet">
        <p className="hero-kicker">{dayLabel(date)}</p>
        <div className="hero-line">
          {sum ? `${sum} ${sum === 1 ? 'block' : 'blocks'} on the board` : 'nothing scheduled yet'}
        </div>
      </div>
    )
  }

  if (!slots.length) {
    return (
      <div className="hero">
        <p className="hero-kicker">right now</p>
        <div className="hero-line">the day is empty — put the first thing on it ↓</div>
      </div>
    )
  }

  if (cur >= 0) {
    const s = slots[cur]
    const left = s.end - now
    const pct = ((now - s.start) / Math.max(1, s.end - s.start)) * 100
    return (
      <div className="hero">
        <p className="hero-kicker">right now</p>
        <div className="hero-num">{s.block.title || 'Untitled'}</div>
        <p className="hero-sub">
          <b>{fmtTime(s.start)}</b> → <b>{fmtTime(s.end)}</b> · {fmtDuration(left)} left
        </p>
        <div className="bar">
          <div className="bar-fill" style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
        </div>
        <div className="bar-meta">
          <span>{fmtDuration(now - s.start)} in</span>
          <span>{slots[cur + 1] ? `next: ${slots[cur + 1].block.title}` : 'last one today'}</span>
        </div>
      </div>
    )
  }

  if (next >= 0) {
    const s = slots[next]
    return (
      <div className="hero">
        <p className="hero-kicker">{now < slots[0].start ? 'the day ahead' : 'a gap'}</p>
        <div className="hero-num small">{s.block.title || 'Untitled'}</div>
        <p className="hero-sub">
          starts at <b>{fmtTime(s.start)}</b> — in {fmtDuration(s.start - now)}
        </p>
      </div>
    )
  }

  return (
    <div className="hero">
      <p className="hero-kicker">that's the day</p>
      <div className="hero-line">everything on the schedule has been and gone. ✓</div>
    </div>
  )
}

/* ---------- the timetable ---------- */

function Timeline({ slots, cur, now, isToday, onPatch, onMove, onDelete }: {
  slots: Slot[]
  cur: number
  now: number
  isToday: boolean
  onPatch: (id: string, changes: Partial<Block>) => void
  onMove: (from: number, to: number) => void
  onDelete: (id: string) => void
}) {
  const dragFrom = useRef<number | null>(null)
  const [over, setOver] = useState<number | null>(null)

  if (!slots.length) {
    return <p className="empty-note">Nothing here yet. The first task starts the clock.</p>
  }

  return (
    <ol className="timeline">
      {slots.map((s, i) => {
        const b = s.block
        const past = isToday && now >= s.end
        const live = i === cur
        // the "now" line sits in the gap it is standing in
        const showNowLine = isToday && cur < 0 && now < s.start && (i === 0 || now >= slots[i - 1].end)
        return (
          <li key={b.id}>
            {s.gap > 0 && (
              <div className="gap-row">
                <span className="gap-line" />
                <span className="gap-txt">{fmtDuration(s.gap)} free</span>
                <span className="gap-line" />
              </div>
            )}
            {showNowLine && (
              <div className="now-line">
                <span className="now-dot" /> now · {fmtTime(now)}
              </div>
            )}
            <div
              className={`block-row c-${b.color ?? 'plain'} ${live ? 'live' : ''} ${past ? 'past' : ''} ${b.done ? 'done' : ''} ${s.clash ? 'clash' : ''} ${over === i ? 'over' : ''}`}
              draggable
              onDragStart={() => (dragFrom.current = i)}
              onDragOver={(e) => {
                e.preventDefault()
                setOver(i)
              }}
              onDragLeave={() => setOver((o) => (o === i ? null : o))}
              onDrop={(e) => {
                e.preventDefault()
                if (dragFrom.current !== null) onMove(dragFrom.current, i)
                dragFrom.current = null
                setOver(null)
              }}
              onDragEnd={() => {
                dragFrom.current = null
                setOver(null)
              }}
            >
              <div className="block-when">
                <b>{fmtTime(s.start)}</b>
                <i>{fmtTime(s.end)}</i>
              </div>

              <div className="block-rail" style={{ height: railHeight(b.min) }}>
                <span className="rail-cap" />
                {live && (
                  <span
                    className="rail-now"
                    style={{ top: `${((now - s.start) / Math.max(1, s.end - s.start)) * 100}%` }}
                  />
                )}
              </div>

              <div className="block-body">
                <div className="block-top">
                  <button
                    className={`tickbox ${b.done ? 'on' : ''}`}
                    onClick={() => onPatch(b.id, { done: !b.done })}
                    aria-pressed={!!b.done}
                    aria-label={b.done ? 'Mark as not done' : 'Mark as done'}
                  >
                    {b.done ? '✓' : ''}
                  </button>
                  <input
                    className="block-title"
                    value={b.title}
                    placeholder="what is it?"
                    onChange={(e) => onPatch(b.id, { title: e.target.value })}
                  />
                  <span className="block-len">{shortDuration(b.min)}</span>
                </div>

                {/* two deliberate lines: on a wide screen `.ctrl-line` is
                    display:contents, so all of this sits on one row */}
                <div className="block-ctrl">
                  <div className="ctrl-line">
                    <div className="stepper" role="group" aria-label="Length">
                      <button onClick={() => onPatch(b.id, { min: clampMin(b.min - 5) })} aria-label="5 minutes shorter">−</button>
                      <input
                        type="number"
                        min={1}
                        max={1440}
                        step={1}
                        value={b.min}
                        onChange={(e) => onPatch(b.id, { min: clampMin(Number(e.target.value)) })}
                        aria-label="Minutes"
                      />
                      <button onClick={() => onPatch(b.id, { min: clampMin(b.min + 5) })} aria-label="5 minutes longer">+</button>
                    </div>

                    <label className="pin" data-tip="Pin this to a clock time (leave empty to follow the block above)">
                      <span aria-hidden>📌</span>
                      <input
                        type="time"
                        value={b.at ?? ''}
                        onChange={(e) => onPatch(b.id, { at: e.target.value || undefined })}
                        aria-label="Pin to a start time"
                      />
                    </label>
                  </div>

                  <div className="ctrl-line">
                    <div className="dots" role="group" aria-label="Colour">
                      {COLORS.map((c) => (
                        <button
                          key={c.id}
                          className={`dot d-${c.id} ${(b.color ?? 'plain') === c.id ? 'on' : ''}`}
                          title={c.label}
                          onClick={() => onPatch(b.id, { color: c.id as ColorId })}
                        />
                      ))}
                    </div>

                    <span className="spacer" />

                    <button className="icon-btn" onClick={() => onMove(i, i - 1)} disabled={i === 0} aria-label="Move up">▲</button>
                    <button className="icon-btn" onClick={() => onMove(i, i + 1)} disabled={i === slots.length - 1} aria-label="Move down">▼</button>
                    <button className="icon-btn" onClick={() => onDelete(b.id)} aria-label="Delete">✕</button>
                  </div>
                </div>

                {s.clash && (
                  <p className="clash-note">
                    ⚠ pinned to {fmtTime(s.start)}, before the block above finishes
                  </p>
                )}
              </div>
            </div>
          </li>
        )
      })}
      {isToday && cur < 0 && now >= slots[slots.length - 1].end && (
        <li>
          <div className="now-line">
            <span className="now-dot" /> now · {fmtTime(now)}
          </div>
        </li>
      )}
    </ol>
  )
}

/* ---------- adding one ---------- */

function AddBlock({ onAdd, lastEnd }: { onAdd: (b: Block) => void; lastEnd: number }) {
  const [title, setTitle] = useState('')
  const [min, setMin] = useState(30)
  const [at, setAt] = useState('')

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    onAdd({ id: uid(), title: title.trim(), min: clampMin(min), at: at || undefined })
    setTitle('')
    setAt('')
  }

  return (
    <form className="add-form" onSubmit={submit}>
      <input
        type="text"
        value={title}
        placeholder="next task…"
        onChange={(e) => setTitle(e.target.value)}
        aria-label="Task"
      />
      <label className="fld">
        <span>minutes</span>
        <input
          type="number"
          min={1}
          max={1440}
          step={1}
          value={min}
          onChange={(e) => setMin(clampMin(Number(e.target.value)))}
        />
      </label>
      <label className="fld">
        <span>at (optional)</span>
        <input type="time" value={at} onChange={(e) => setAt(e.target.value)} />
      </label>
      <button className="btn-accent" type="submit">
        add · {fmtTime(at ? Number(at.split(':')[0]) * 60 + Number(at.split(':')[1]) : lastEnd)}
      </button>
    </form>
  )
}
