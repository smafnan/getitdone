import { useEffect, useState } from 'react'
import {
  AppState, COLORS, ColorId, RoutineItem, WEEKDAYS, clampMin, fmtDuration, fmtTime, layout,
  moveBlock, routineBlocks, shortDuration, summarize, todayStr, uid,
} from '../lib'
import { PHONE, useMediaQuery } from '../useMedia'
import Sheet, { SheetAction, SheetField } from '../Sheet'

interface Props {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
  onSeeDay: () => void
}

const PRESETS = [5, 10, 15, 20, 30, 45, 60, 90, 120]

/** "every day" · "weekdays" · "Mon Wed Fri" — how a routine item reads. */
function daysLabel(days: number[]): string {
  if (!days.length) return 'every day'
  const set = [...days].sort()
  if (set.length === 5 && set.every((d) => d >= 1 && d <= 5)) return 'weekdays'
  if (set.length === 2 && set.includes(0) && set.includes(6)) return 'weekends'
  return set.map((d) => WEEKDAYS[d]).join(' ')
}

/**
 * The everyday tasks. This is the template every new day is built from:
 * change it here and every day you haven't touched yet follows along.
 */
export default function Routine({ state, setState, onSeeDay }: Props) {
  const phone = useMediaQuery(PHONE)
  const today = todayStr()
  // the routine as it would run today — not today's plan, which may have
  // been edited away from it
  const shape = { start: state.dayStart, blocks: routineBlocks(state, today) }
  const preview = summarize(layout(shape), shape)
  const runningToday = shape.blocks.length

  const [editId, setEditId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [menu, setMenu] = useState(false)

  const setRoutine = (fn: (r: RoutineItem[]) => RoutineItem[]) =>
    setState((s) => ({ ...s, routine: fn(s.routine) }))

  const patch = (id: string, changes: Partial<RoutineItem>) =>
    setRoutine((rs) => rs.map((r) => (r.id === id ? { ...r, ...changes } : r)))

  const remove = (id: string) => {
    setRoutine((rs) => rs.filter((x) => x.id !== id))
    setEditId(null)
  }

  const editIndex = state.routine.findIndex((r) => r.id === editId)
  const editItem = editIndex >= 0 ? state.routine[editIndex] : null

  return (
    <div className="section">
      <section className="panel">
        <div className="panel-head">
          <h2>Your everyday tasks</h2>
          {phone && (
            <button className="panel-more" onClick={() => setMenu(true)} aria-label="Routine options" aria-haspopup="dialog">
              ⋯
            </button>
          )}
          <span className="panel-stat">
            <b>{state.routine.length}</b> in the routine · <b className="accent">{runningToday}</b> run today
          </span>
        </div>

        <div className="day-tools" hidden={phone}>
          <label className="fld">
            <span>days start at</span>
            <input
              type="time"
              value={state.dayStart}
              onChange={(e) => setState((s) => ({ ...s, dayStart: e.target.value || s.dayStart }))}
            />
          </label>
          <span className="day-span">
            usual day: {fmtTime(preview.from)} → {fmtTime(preview.to)} · {fmtDuration(preview.planned)}
          </span>
          <span className="spacer" />
          <button className="chip-btn" onClick={onSeeDay}>see today →</button>
        </div>

        {!phone && (
          <p className="small muted">
            A task with no pinned time simply follows the one above it. Pin the fixed
            points of your day — lunch, the school run — and everything else flows
            between them.
          </p>
        )}

        {state.routine.length === 0 ? (
          <p className="empty-note">No everyday tasks yet. Add the first one below.</p>
        ) : (
          <ul className="rt-list">
            {state.routine.map((r, i) =>
              phone ? (
                <li key={r.id} className={`rt-row phone c-${r.color ?? 'plain'} ${r.off ? 'off' : ''}`}>
                  <button className="row-open" onClick={() => setEditId(r.id)}>
                    <span className="row-when">
                      {r.at ? `pinned ${fmtTime(clampToMin(r.at))}` : 'follows the one above'}
                      {r.off && <em className="row-flag"> · paused</em>}
                    </span>
                    <span className="row-title">{r.title || 'Untitled'}</span>
                    <span className="row-sub">{daysLabel(r.days)}</span>
                    <span className="row-meta">
                      <span className="row-len">{shortDuration(r.min)}</span>
                      <span className="row-chev" aria-hidden>›</span>
                    </span>
                  </button>
                </li>
              ) : (
                <li key={r.id} className={`rt-row c-${r.color ?? 'plain'} ${r.off ? 'off' : ''}`}>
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
                      <button className="icon-btn" onClick={() => remove(r.id)} aria-label="Delete">✕</button>
                    </div>
                  </div>

                  <DayPicker days={r.days} onChange={(days) => patch(r.id, { days })} />
                </li>
              ),
            )}
          </ul>
        )}

        {phone ? (
          <button className="add-fab" onClick={() => setAdding(true)}>
            <span aria-hidden>＋</span> New everyday task
          </button>
        ) : (
          <AddRoutine onAdd={(r) => setRoutine((rs) => [...rs, r])} />
        )}
      </section>

      <Sheet
        open={menu}
        title="Routine"
        subtitle={`usual day: ${fmtTime(preview.from)} → ${fmtTime(preview.to)}`}
        onClose={() => setMenu(false)}
      >
        <SheetField label="Days start at" hint="where the first unpinned task begins">
          <input
            className="sh-input time"
            type="time"
            value={state.dayStart}
            onChange={(e) => setState((s) => ({ ...s, dayStart: e.target.value || s.dayStart }))}
          />
        </SheetField>
        <p className="sh-hint">
          A task with no pinned time follows the one above it. Pin the fixed points of
          your day — lunch, the school run — and everything else flows between them.
        </p>
        <div className="sh-actions">
          <SheetAction
            icon="◷"
            label="See today's schedule"
            onClick={() => {
              setMenu(false)
              onSeeDay()
            }}
          />
        </div>
      </Sheet>

      <Sheet
        open={!!editItem}
        title={editItem?.title || 'Everyday task'}
        subtitle={editItem ? daysLabel(editItem.days) : undefined}
        onClose={() => setEditId(null)}
        footer={
          editItem && (
            <button className="btn-accent sh-done" onClick={() => setEditId(null)}>
              Done
            </button>
          )
        }
      >
        {editItem && (
          <RoutineForm
            item={editItem}
            onChange={(c) => patch(editItem.id, c)}
            actions={
              <>
                <SheetAction
                  icon={editItem.off ? '▷' : '⏸'}
                  label={editItem.off ? 'Put it back in the day' : 'Pause — keep it, leave it out'}
                  onClick={() => patch(editItem.id, { off: !editItem.off })}
                />
                <SheetAction
                  icon="▲"
                  label="Move earlier"
                  disabled={editIndex <= 0}
                  onClick={() => setRoutine((rs) => moveBlock(rs, editIndex, editIndex - 1))}
                />
                <SheetAction
                  icon="▼"
                  label="Move later"
                  disabled={editIndex >= state.routine.length - 1}
                  onClick={() => setRoutine((rs) => moveBlock(rs, editIndex, editIndex + 1))}
                />
                <SheetAction icon="✕" label="Remove from the routine" danger onClick={() => remove(editItem.id)} />
              </>
            }
          />
        )}
      </Sheet>

      <AddRoutineSheet
        open={adding}
        onClose={() => setAdding(false)}
        onAdd={(r) => {
          setRoutine((rs) => [...rs, r])
          setAdding(false)
        }}
      />
    </div>
  )
}

/** "HH:MM" → minutes, for display only. */
function clampToMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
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
          aria-pressed={days.includes(n)}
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

function RoutineForm({ item, onChange, actions }: {
  item: RoutineItem
  onChange: (c: Partial<RoutineItem>) => void
  actions?: React.ReactNode
}) {
  return (
    <>
      <SheetField label="Task">
        <input
          className="sh-input"
          data-autofocus
          value={item.title}
          placeholder="something you do every day…"
          onChange={(e) => onChange({ title: e.target.value })}
        />
      </SheetField>

      <SheetField label="How long" hint={fmtDuration(item.min)}>
        <div className="sh-presets">
          {PRESETS.map((m) => (
            <button
              key={m}
              className={`sh-preset ${item.min === m ? 'on' : ''}`}
              onClick={() => onChange({ min: m })}
            >
              {m < 60 ? `${m}m` : m % 60 === 0 ? `${m / 60}h` : `${Math.floor(m / 60)}h${m % 60}`}
            </button>
          ))}
        </div>
        <div className="sh-stepper">
          <button onClick={() => onChange({ min: clampMin(item.min - 5) })} aria-label="5 minutes shorter">−</button>
          <input
            type="number"
            min={1}
            max={1440}
            step={1}
            value={item.min}
            onChange={(e) => onChange({ min: clampMin(Number(e.target.value)) })}
            aria-label="Minutes"
          />
          <button onClick={() => onChange({ min: clampMin(item.min + 5) })} aria-label="5 minutes longer">+</button>
        </div>
      </SheetField>

      <SheetField
        label="Starts at"
        hint={item.at ? 'pinned to the clock' : 'follows the task above it'}
      >
        <div className="sh-row">
          <input
            className="sh-input time"
            type="time"
            value={item.at ?? ''}
            onChange={(e) => onChange({ at: e.target.value || undefined })}
            aria-label="Pin to a start time"
          />
          {item.at && (
            <button className="sh-clear" onClick={() => onChange({ at: undefined })}>
              unpin
            </button>
          )}
        </div>
      </SheetField>

      <SheetField label="Runs on" hint={daysLabel(item.days)}>
        <DayPicker days={item.days} onChange={(days) => onChange({ days })} />
      </SheetField>

      <SheetField label="Colour">
        <div className="sh-colours" role="group" aria-label="Colour">
          {COLORS.map((c) => (
            <button
              key={c.id}
              className={`sh-colour d-${c.id} ${(item.color ?? 'plain') === c.id ? 'on' : ''}`}
              aria-label={c.label}
              aria-pressed={(item.color ?? 'plain') === c.id}
              onClick={() => onChange({ color: c.id as ColorId })}
            />
          ))}
        </div>
      </SheetField>

      {actions && <div className="sh-actions">{actions}</div>}
    </>
  )
}

function AddRoutineSheet({ open, onClose, onAdd }: {
  open: boolean
  onClose: () => void
  onAdd: (r: RoutineItem) => void
}) {
  const [draft, setDraft] = useState<RoutineItem>(() => ({ id: uid(), title: '', min: 30, days: [] }))

  useEffect(() => {
    if (open) setDraft({ id: uid(), title: '', min: 30, days: [] })
  }, [open])

  return (
    <Sheet
      open={open}
      title="New everyday task"
      subtitle={daysLabel(draft.days)}
      onClose={onClose}
      footer={
        <button
          className="btn-accent sh-done"
          disabled={!draft.title.trim()}
          onClick={() => onAdd({ ...draft, title: draft.title.trim() })}
        >
          Add to the routine
        </button>
      }
    >
      <RoutineForm item={draft} onChange={(c) => setDraft((d) => ({ ...d, ...c }))} />
    </Sheet>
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
