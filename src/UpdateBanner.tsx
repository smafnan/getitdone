import { useState } from 'react'
import { AppUpdate } from './update'

/** The one thing every platform's update flow surfaces: a card in the corner
 *  with a version, optionally the release notes, and a single action. */
export default function UpdateBanner({ update }: { update: AppUpdate }) {
  const { status, act, dismiss } = update
  const [notesOpen, setNotesOpen] = useState(false)

  if (status.state === 'idle' || status.state === 'checking') return null

  const busy = status.state === 'downloading'
  const ready = status.state === 'ready'
  const action = ready
    ? window.getitdone
      ? 'Restart & install' // desktop: relaunch into the installer
      : 'Reload now' // web: swap in the waiting service worker
    : status.manual
      ? 'Get it' // sideloaded: we can only point at the download
      : 'Update now'

  return (
    <div className="update-card" role="status">
      <div className="update-head">
        <span className="update-mark" aria-hidden>↑</span>
        <div className="update-text">
          <b>{ready ? 'Update ready' : busy ? 'Downloading the update…' : 'A new version is out'}</b>
          {status.version && (
            <span className="update-ver">
              {status.current ? `${status.current} → ` : ''}
              {status.version}
            </span>
          )}
        </div>
      </div>

      {busy ? (
        <div className="update-prog">
          <div
            className="update-bar"
            role="progressbar"
            aria-label={'Downloading the update…'}
            aria-valuenow={status.percent ?? 0}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <i style={{ width: `${status.percent ?? 0}%` }} />
          </div>
          <span>{status.percent ?? 0}%</span>
        </div>
      ) : (
        <div className="update-acts">
          <button className="update-go" onClick={act}>
            {action}
          </button>
          <button className="update-skip" onClick={dismiss}>
            {'Not now'}
          </button>
          {status.notes && (
            <button
              className="update-skip"
              aria-expanded={notesOpen}
              onClick={() => setNotesOpen((o) => !o)}
            >
              {'what\'s new'} {notesOpen ? '▴' : '▾'}
            </button>
          )}
        </div>
      )}

      {notesOpen && status.notes && <pre className="update-notes">{status.notes.trim()}</pre>}
    </div>
  )
}
