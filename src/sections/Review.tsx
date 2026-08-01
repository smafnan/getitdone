import { useState } from 'react'
import {
  AppState, DayStat, dayLabel, fmtDuration, history, shiftDate, streak, taskStats, todayStr,
} from '../lib'

const WINDOWS = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
]

/**
 * What actually happened. Only saved days count — a day you never opened
 * is not a day you failed, it just isn't history.
 */
export default function Review({ state, onOpenDay }: {
  state: AppState
  onOpenDay: (date: string) => void
}) {
  const [days, setDays] = useState(30)
  const to = todayStr()
  const from = shiftDate(to, -(days - 1))
  const rows = history(state, from, to)
  const tasks = taskStats(state, from, to).slice(0, 8)

  const planned = rows.reduce((n, r) => n + r.planned, 0)
  const done = rows.reduce((n, r) => n + r.done, 0)
  const blocks = rows.reduce((n, r) => n + r.count, 0)
  const ticked = rows.reduce((n, r) => n + r.doneCount, 0)
  const rate = blocks ? ticked / blocks : null

  return (
    <div className="section">
      <div className="stat-row">
        <Stat label="Streak" value={String(streak(state))} sub="days with something ticked" />
        <Stat label="Kept" value={rate === null ? '—' : `${Math.round(rate * 100)}%`} sub={`${ticked} of ${blocks} blocks`} />
        <Stat label="Time done" value={fmtDuration(done)} sub={`of ${fmtDuration(planned)} planned`} />
        <Stat label="Days on record" value={String(rows.length)} sub={`in the last ${days}`} />
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Day by day</h2>
          <div className="chips">
            {WINDOWS.map((w) => (
              <button
                key={w.days}
                className={`chip ${days === w.days ? 'on' : ''}`}
                onClick={() => setDays(w.days)}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="empty-note">Nothing saved in this window yet. Plan a day and it lands here.</p>
        ) : (
          <DayBars rows={rows} onOpenDay={onOpenDay} />
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>What you schedule most</h2>
          <span className="panel-stat">by how often it appears</span>
        </div>
        {tasks.length === 0 ? (
          <p className="empty-note">No tasks on record yet.</p>
        ) : (
          <ul className="tstat-list">
            {tasks.map((t) => {
              const pct = t.scheduled ? t.done / t.scheduled : 0
              return (
                <li key={t.title} className="tstat">
                  <span className="tstat-name">{t.title}</span>
                  <div className="bar tstat-bar">
                    <div className="bar-fill" style={{ width: `${Math.round(pct * 100)}%` }} />
                  </div>
                  <span className="tstat-num">
                    {t.done}/{t.scheduled} · {fmtDuration(t.minutes)}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="stat-card">
      <div className="stat-num">{value}</div>
      <div className="stat-label">{label}</div>
      <div className="stat-sub">{sub}</div>
    </div>
  )
}

/** One column per saved day: how much was planned, how much was done. */
function DayBars({ rows, onOpenDay }: { rows: DayStat[]; onOpenDay: (d: string) => void }) {
  const tallest = Math.max(60, ...rows.map((r) => r.planned))
  return (
    <div className="daybars">
      {rows.map((r) => (
        <button
          key={r.date}
          className="daybar"
          onClick={() => onOpenDay(r.date)}
          data-tip={`${dayLabel(r.date)} — ${fmtDuration(r.done)} done of ${fmtDuration(r.planned)}`}
          aria-label={`${r.date}: ${r.doneCount} of ${r.count} blocks done`}
        >
          <span className="daybar-track" style={{ height: `${(r.planned / tallest) * 100}%` }}>
            <span
              className="daybar-fill"
              style={{ height: `${r.planned ? (r.done / r.planned) * 100 : 0}%` }}
            />
          </span>
          <span className="daybar-tick">{r.date.slice(8)}</span>
        </button>
      ))}
    </div>
  )
}
