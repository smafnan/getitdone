import { useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { AppState, fmtDuration, layout, longDate, normalizeState, planFor, summarize, todayStr } from '../lib'
import { SyncStatus, cloudEnabled } from '../cloud'
import { FONTS } from '../prefs'
import { alarmEnabled, setAlarmEnabled } from '../alarms'

interface Props {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
  user: User | null
  sync: SyncStatus
  font: string
  setFont: (f: string) => void
  theme: string
  setTheme: (t: string) => void
  onAccount: () => void
}

const SYNC_TEXT: Record<SyncStatus, string> = {
  off: 'local only — cloud sync is not configured in this build',
  'signed-out': 'signed out — this device only',
  syncing: 'syncing…',
  synced: 'backed up and live on every signed-in device',
  error: 'sync failed — it will try again',
}

export default function Profile({
  state, setState, user, sync, font, setFont, theme, setTheme, onAccount,
}: Props) {
  const [alarm, setAlarm] = useState(alarmEnabled)
  const [wipe, setWipe] = useState(false)
  const [note, setNote] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const today = todayStr()
  const plan = planFor(state, today)
  const sum = summarize(layout(plan), plan)

  function exportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `getitdone-${today}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    setNote('Exported.')
  }

  async function importJson(file: File) {
    try {
      const parsed = JSON.parse(await file.text()) as Partial<AppState>
      setState(normalizeState(parsed))
      setNote('Imported — this device now holds that copy.')
    } catch {
      setNote('That file could not be read as a Getitdone export.')
    }
  }

  return (
    <div className="section">
      <section className="panel">
        <div className="panel-head">
          <h2>You</h2>
          <span className="panel-stat">
            {longDate(today)} · <b>{fmtDuration(sum.planned)}</b> on the board
          </span>
        </div>

        <div className="acc-rows">
          <label className="acc-row">
            <span>Name</span>
            <input
              value={state.profile.name}
              placeholder="what should the day call you?"
              onChange={(e) =>
                setState((s) => ({ ...s, profile: { ...s.profile, name: e.target.value } }))
              }
            />
          </label>
          <label className="acc-row">
            <span>Goal</span>
            <input
              value={state.profile.goal}
              placeholder="what are these days for?"
              onChange={(e) =>
                setState((s) => ({ ...s, profile: { ...s.profile, goal: e.target.value } }))
              }
            />
          </label>
          <div className="acc-row">
            <span>Member since</span>
            <b className="acc-val">{longDate(state.profile.joined)}</b>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Account & sync</h2>
          <span className="panel-stat">{user ? user.email : 'not signed in'}</span>
        </div>
        <p className="small muted">{SYNC_TEXT[sync]}</p>
        <div className="chips">
          <button className="chip" onClick={onAccount}>
            {user ? 'manage account' : cloudEnabled ? 'log in / sign up' : 'account'}
          </button>
          <button className="chip" onClick={exportJson}>export a copy</button>
          <button className="chip" onClick={() => fileRef.current?.click()}>import a copy</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void importJson(f)
              e.target.value = ''
            }}
          />
        </div>
        {note && <p className="small">{note}</p>}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Look & feel</h2>
        </div>
        <div className="style-row">
          <span className="style-k">theme</span>
          <div className="chips">
            {(['paper', 'night', 'neo'] as const).map((th) => (
              <button key={th} className={`chip ${theme === th ? 'on' : ''}`} onClick={() => setTheme(th)}>
                {th === 'paper' ? '☀ paper' : th === 'night' ? '☾ night' : '◇ neo'}
              </button>
            ))}
          </div>
        </div>
        <div className="style-row">
          <span className="style-k">font</span>
          <div className="chips">
            {FONTS.map((f) => (
              <button
                key={f.id}
                className={`chip ${font === f.id ? 'on' : ''}`}
                style={{ fontFamily: f.family }}
                onClick={() => setFont(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="style-row">
          <span className="style-k">chime</span>
          <div className="chips">
            <button
              className={`chip ${alarm ? 'on' : ''}`}
              onClick={() => {
                setAlarmEnabled(true)
                setAlarm(true)
              }}
            >
              ♪ on
            </button>
            <button
              className={`chip ${!alarm ? 'on' : ''}`}
              onClick={() => {
                setAlarmEnabled(false)
                setAlarm(false)
              }}
            >
              ▪ off
            </button>
          </div>
          <p className="small muted">
            A soft bell (and a system notification, if you allow one) the moment the
            clock walks into the next block.
          </p>
        </div>
      </section>

      <section className="panel danger">
        <div className="panel-head">
          <h2>Start over</h2>
        </div>
        <p className="small muted">
          Clears every saved day, the routine and your profile on this device. If you
          are signed in, the empty copy syncs — export first if you want it back.
        </p>
        <div className="chips">
          {wipe ? (
            <>
              <button
                className="chip on"
                onClick={() => {
                  setState(normalizeState(null))
                  setWipe(false)
                  setNote('Everything cleared.')
                }}
              >
                yes, erase everything
              </button>
              <button className="chip" onClick={() => setWipe(false)}>keep it</button>
            </>
          ) : (
            <button className="chip" onClick={() => setWipe(true)}>erase everything…</button>
          )}
        </div>
      </section>
    </div>
  )
}
