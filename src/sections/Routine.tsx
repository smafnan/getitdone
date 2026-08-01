import { useState } from 'react'
import {
  AppState, COLORS, ColorId, RoutineItem, WEEKDAYS, clampMin, fmtDuration, fmtTime, layout,
  moveBlock, routineBlocks, shortDuration, summarize, todayStr, uid,
} from '../lib'

interface Props {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
  onSeeDay: () => void
}

/**
 * The everyday tasks. This is the template every new day is built from:
 * change it here and every day you haven't touched yet follows along.
 */
export default function Routine({ state, setState, onSeeDay }: Props) {
  const today = todayStr()
  // the routine as it would run today — not today's plan, which may have
  // been edited away from it
  const shape = { start: state.dayStart, blocks: routineBlocks(state, today) }
  const preview = summarize(layout(shape), shape)
  const runningToday = shape.blocks.length

  const setRoutine = (fn: (r: RoutineItem[]) => RoutineItem[]) =>
    setState((s) => ({ ...s, routine: fn(s.routine) }))

  const patch = (id: string, changes: Partial<RoutineItem>) =>
    setRoutine((rs) => rs.map((r) => (r.id === id ? { ...r, ...changes } : r)))

  return (
    <div className="section">
      <section className="panel">
        <div className="panel-head">
          <h2>Your everyday tasks</h2>
          <span className="panel-stat">
            <b>{state.routine.length}</b> in the routine · <b className="accent">{runningToday}</b> run today
          </span>
        </div>

        <div className="day-tools">
          <label className="fld">
            <span>days start at</span>
            <input
              type="time"
              value={state.dayStart}
              onChange={(e) =>
                setState((s) => ({ ...s, dayStart: e.target.value || s.dayStart }))
              }
            />
          </label>
          <span className="day-span">
            usual day: {fmtTime(preview.from)} → {fmtTime(preview.to)} · {fmtDuration(preview.planned)}
          </span>
          <span className="spacer" />
          <button className="chip-btn" onClick={onSeeDay}>see today →</button>
        </div>

        <p className="small muted">
          A task with no pinned time simply follows the one above it. Pin the fixed
          points of your day — lunch, the school run — and everything else flows
          between them.
        </p>

        {state.routine.length === 0 ? (
          <p className="empty-note">No everyday tasks yet. Add the first one below.</p>
        ) : (
          <ul className="rt-list">
            {state.routine.map((r, i) => (
              <li
                key={r.id}
                className={`rt-row c-${r.color ?? 'plain'} ${r.off ? 'off' : ''}`}
              >
                <div className="rt-main">
                  <input
                    className="block-title"
                    value={r.title}
                    placeholder="everyday task…"
                    onChange={(e) => patch(r.id, { title: e.target.value })}
                  />
                  <span className="block-len">{shortDuration(r.min)}</span>
                </div>

                <div className="block-ctrl">
                  <div className="ctrl-line">
                    <div className="stepper" role="group" aria-label="Length">
                      <button onClick={() => patch(r.id, { min: clampMin(r.min - 5) })} aria-label="5 minutes shorter">−</button>
                      <input
                        type="number"
                        min={1}
                        max={1440}
                        step={1}
                        value={r.min}
                        onChange={(e) => patch(r.id, { min: clampMin(Number(e.target.value)) })}
                        aria-label="Minutes"
                      />
                      <button onClick={() => patch(r.id, { min: clampMin(r.min + 5) })} aria-label="5 minutes longer">+</button>
                    </div>

                    <label className="pin" data-tip="Pin to a clock time (leave empty to follow the task above)">
                      <span aria-hidden>📌</span>
                      <input
                        type="time"
                        value={r.at ?? ''}
                        onChange={(e) => patch(r.id, { at: e.target.value || undefined })}
                        aria-label="Pin to a start time"
                      />
                    </label>
                  </div>

                  <div className="ctrl-line">
                    <div className="dots" role="group" aria-label="Colour">
                      {COLORS.map((c) => (
                        <button
                          key={c.id}
                          className={`dot d-${c.id} ${(r.color ?? 'plain') === c.id ? 'on' : ''}`}
                          title={c.label}
                          onClick={() => patch(r.id, { color: c.id as ColorId })}
                        />
                      ))}
                    </div>

                    <span className="spacer" />

                    <button
                      className="chip-btn"
                      onClick={() => patch(r.id, { off: !r.off })}
                      data-tip={r.off ? 'Put it back in the day' : 'Keep it, but leave it out'}
                    >
                      {r.off ? '▷ paused' : '⏸ pause'}
                    </button>
                    <button className="icon-btn" onClick={() => setRoutine((rs) => moveBlock(rs, i, i - 1))} disabled={i === 0} aria-label="Move up">▲</button>
                    <button className="icon-btn" onClick={() => setRoutine((rs) => moveBlock(rs, i, i + 1))} disabled={i === state.routine.length - 1} aria-label="Move down">▼</button>
                    <button className="icon-btn" onClick={() => setRoutine((rs) => rs.filter((x) => x.id !== r.id))} aria-label="Delete">✕</button>
                  </div>
                </div>

                <DayPicker days={r.days} onChange={(days) => patch(r.id, { days })} />
              </li>
            ))}
          </ul>
        )}

        <AddRoutine onAdd={(r) => setRoutine((rs) => [...rs, r])} />
      </section>
    </div>
  )
}

/** Which weekdays a task runs on. No selection means every day. */
function DayPicker({ days, onChange }: { days: number[]; onChange: (d: number[]) => void }) {
  const every = days.length === 0
  return (
    <div className="daypick">
      <button className={`chip ${every ? 'on' : ''}`} onClick={() => onChange([])}>
        every day
      </button>
      {WEEKDAYS.map((label, n) => (
        <button
          key={n}
          className={`chip day ${days.includes(n) ? 'on' : ''}`}
          onClick={() =>
            onChange(days.includes(n) ? days.filter((d) => d !== n) : [...days, n].sort())
          }
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function AddRoutine({ onAdd }: { onAdd: (r: RoutineItem) => void }) {
  const [title, setTitle] = useState('')
  const [min, setMin] = useState(30)
  const [at, setAt] = useState('')

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    onAdd({ id: uid(), title: title.trim(), min: clampMin(min), at: at || undefined, days: [] })
    setTitle('')
    setAt('')
  }

  return (
    <form className="add-form" onSubmit={submit}>
      <input
        type="text"
        value={title}
        placeholder="something you do every day…"
        onChange={(e) => setTitle(e.target.value)}
        aria-label="Everyday task"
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
      <button className="btn-accent" type="submit">add to routine</button>
    </form>
  )
}
