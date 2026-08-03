import { useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  AppState, IS_DEMO, layout, loadPersisted, loadState, mergeStates, planFor, saveState, todayStr,
} from './lib'
import { useBlockAlarms } from './alarms'
import {
  SyncStatus, cloudEnabled, onAuth, pullState, pushState, subscribeToState, touchDevice,
} from './cloud'
import { FONTS, loadPref, resolveFontFamily, savePref } from './prefs'
import { PHONE, TOUCH, useMediaQuery } from './useMedia'
import Sheet, { SheetAction, SheetField } from './Sheet'
import Account from './Account'
import UpdateBanner from './UpdateBanner'
import { useAppUpdate } from './update'
import Day from './sections/Day'
import Routine from './sections/Routine'
import Review from './sections/Review'
import Profile from './sections/Profile'

type Tab = 'day' | 'routine' | 'review' | 'you'
type Theme = 'paper' | 'night' | 'neo'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'day', label: 'Day', icon: '◷' },
  { id: 'routine', label: 'Routine', icon: '↻' },
  { id: 'review', label: 'Review', icon: '◮' },
  { id: 'you', label: 'You', icon: '◉' },
]

const THEMES: { id: Theme; icon: string; title: string }[] = [
  { id: 'paper', icon: '☀', title: 'Paper — hand-drawn light' },
  { id: 'night', icon: '☾', title: 'Night — hand-drawn dark' },
  { id: 'neo', icon: '◇', title: 'Neo — modern & futuristic' },
]

function initialTab(): Tab {
  const t = new URLSearchParams(location.search).get('tab')
  return TABS.some((x) => x.id === t) ? (t as Tab) : 'day'
}

function initialTheme(): Theme {
  const q = new URLSearchParams(location.search).get('theme') // shareable looks
  if (q && THEMES.some((x) => x.id === q)) return q as Theme
  const t = localStorage.getItem('getitdone.theme')
  return THEMES.some((x) => x.id === t) ? (t as Theme) : 'paper'
}

export default function App() {
  const [state, setState] = useState<AppState>(loadState)
  const phone = useMediaQuery(PHONE)
  const touch = useMediaQuery(TOUCH)
  const [tab, setTab] = useState<Tab>(initialTab)
  const [date, setDate] = useState<string>(todayStr)
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const [font, setFont] = useState(() => loadPref('font', 'rounded'))
  const [fullscreen, setFullscreen] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [sync, setSync] = useState<SyncStatus>(cloudEnabled ? 'signed-out' : 'off')
  const [showAccount, setShowAccount] = useState(false)
  const [menu, setMenu] = useState(false)
  const [verified, setVerified] = useState(false)

  // chime the moment today's clock walks into a block — whichever date
  // is on screen, and whichever section you are reading
  const alert = useBlockAlarms(layout(planFor(state, todayStr())), todayStr())
  // desktop auto-update, PWA service-worker refresh, Android release check
  const update = useAppUpdate()

  // Landing here from an email-verification link (?verified=1): the
  // Supabase client has already consumed the tokens in the URL hash and
  // logged the user in — greet them and clean the address bar.
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (!params.get('verified')) return
    setVerified(true)
    params.delete('verified')
    const q = params.toString()
    history.replaceState(null, '', location.pathname + (q ? `?${q}` : ''))
    const id = setTimeout(() => setVerified(false), 7000)
    return () => clearTimeout(id)
  }, [])

  const stateRef = useRef(state)
  stateRef.current = state
  // set while adopting a merged copy, so the save effect writes it
  // verbatim (stamps intact) instead of re-stamping and re-pushing
  const adoptingRef = useRef(false)

  /** Combine the cloud copy with what this device has — never overwrite.
   *  Days, routines and edits from BOTH sides survive. */
  function reconcile(remoteState: AppState, remoteAt?: string) {
    const local = loadPersisted() ?? stateRef.current
    const remote = { ...remoteState, updatedAt: remoteState.updatedAt ?? remoteAt }
    const merged = mergeStates(local, remote)
    const mergedJson = JSON.stringify(merged)
    if (mergedJson !== JSON.stringify(local)) {
      adoptingRef.current = true
      setState(merged)
    }
    if (mergedJson !== JSON.stringify(remote)) {
      pushState(merged, setSync) // cloud was missing something we have
    }
    setSync('synced')
  }

  useEffect(() => {
    const adopted = adoptingRef.current
    adoptingRef.current = false
    const stamped = saveState(state, adopted)
    if (!adopted && user && !IS_DEMO) pushState(stamped, setSync)
  }, [state]) // eslint-disable-line react-hooks/exhaustive-deps

  // login → merge the cloud copy with this device's copy
  useEffect(() => {
    if (!cloudEnabled || IS_DEMO) return
    return onAuth((u) => {
      setUser(u)
      if (!u) {
        setSync('signed-out')
        return
      }
      setSync('syncing')
      void pullState().then((remote) => {
        if (remote) {
          reconcile(remote.state, remote.updatedAt)
        } else {
          pushState(saveState(stateRef.current), setSync) // brand-new account
          setSync('synced')
        }
      })
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // live sync: realtime row changes + re-pull on focus and every 30s, so a
  // schedule edited on any device shows up everywhere it's logged in
  useEffect(() => {
    if (!user || IS_DEMO) return
    const pull = () => {
      void pullState().then((r) => {
        if (r) reconcile(r.state, r.updatedAt)
      })
    }
    const onVis = () => {
      if (!document.hidden) pull()
    }
    void touchDevice() // register this device in the account's session list
    const iv = setInterval(pull, 30_000)
    const dev = setInterval(() => void touchDevice(), 5 * 60_000) // keep "last active" fresh
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('focus', onVis)
    const unsub = subscribeToState(user.id, reconcile)
    return () => {
      clearInterval(iv)
      clearInterval(dev)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('focus', onVis)
      unsub()
    }
  }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('getitdone.theme', theme)
  }, [theme])

  useEffect(() => {
    const family = resolveFontFamily(font)
    const root = document.documentElement.style
    root.setProperty('--display', family)
    // every font except Goblock takes over the labels and hand-written
    // notes too, so the whole page speaks in the chosen voice; Goblock is
    // the display-only face the app was drawn around
    if (font === 'goblock') {
      root.removeProperty('--script')
      root.removeProperty('--hand')
    } else {
      root.setProperty('--script', family)
      root.setProperty('--hand', family)
    }
    savePref('font', font)
  }, [font])

  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen()
    } else {
      void document.documentElement.requestFullscreen().catch(() => {})
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <BrandMark />
          GET IT DONE
        </div>

        <nav className="tabs" aria-label="Sections">
          {TABS.map((tb) => (
            <button
              key={tb.id}
              className={`tab ${tab === tb.id ? 'active' : ''}`}
              onClick={() => setTab(tb.id)}
            >
              <span className="tab-icon" aria-hidden>{tb.icon}</span>
              <span className="tab-label">{tb.label}</span>
            </button>
          ))}
        </nav>

        {/* A phone gets an app bar: mark on the left, everything else
            folded behind one button on the right. */}
        {phone ? (
          <button className="menu-btn" onClick={() => setMenu(true)} aria-label="Menu" aria-haspopup="dialog">
            <span aria-hidden>☰</span>
          </button>
        ) : (
          <div className="ctrls">
            <div className="theme-picker" role="group" aria-label="Theme">
              {THEMES.map((th) => (
                <button
                  key={th.id}
                  className={`ctrl-btn ${theme === th.id ? 'active' : ''}`}
                  title={th.title}
                  onClick={() => setTheme(th.id)}
                >
                  {th.icon}
                </button>
              ))}
            </div>
            <button
              className="ctrl-btn"
              title={fullscreen ? 'Exit full screen' : 'Full screen'}
              onClick={toggleFullscreen}
            >
              {fullscreen ? '🗗' : '⛶'}
            </button>
            <button
              className={`ctrl-btn account-btn ${user ? 'signed-in' : ''}`}
              title={
                !cloudEnabled
                  ? 'Account (cloud sync not configured)'
                  : user
                    ? `${user.email} — ${sync}`
                    : 'Sign in to back up your schedule'
              }
              onClick={() => setShowAccount(true)}
            >
              👤
            </button>
          </div>
        )}
      </header>

      <Sheet open={menu} title="Look &amp; feel" onClose={() => setMenu(false)}>
        <SheetField label="Theme">
          <div className="sh-opts">
            {THEMES.map((th) => (
              <button
                key={th.id}
                className={`sh-opt ${theme === th.id ? 'on' : ''}`}
                aria-pressed={theme === th.id}
                onClick={() => setTheme(th.id)}
              >
                <span className="sh-opt-icon" aria-hidden>{th.icon}</span>
                <span className="sh-opt-label">{th.title.split(' — ')[0]}</span>
                <span className="sh-opt-note">{th.title.split(' — ')[1]}</span>
                {theme === th.id && <span className="sh-opt-check" aria-hidden>✓</span>}
              </button>
            ))}
          </div>
        </SheetField>

        <SheetField label="Font">
          <div className="sh-fonts">
            {FONTS.map((f) => (
              <button
                key={f.id}
                className={`sh-font ${font === f.id ? 'on' : ''}`}
                style={{ fontFamily: f.family }}
                aria-pressed={font === f.id}
                onClick={() => setFont(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </SheetField>

        <div className="sh-actions">
          <SheetAction
            icon={user ? '◉' : '○'}
            label={
              !cloudEnabled
                ? 'Account — cloud sync not configured'
                : user
                  ? `${user.email} · ${sync}`
                  : 'Log in to back up your schedule'
            }
            onClick={() => {
              setMenu(false)
              setShowAccount(true)
            }}
          />
          <SheetAction
            icon={fullscreen ? '🗗' : '⛶'}
            label={fullscreen ? 'Leave full screen' : 'Full screen'}
            onClick={toggleFullscreen}
          />
        </div>
      </Sheet>

      {showAccount && (
        <Account
          user={user}
          status={sync}
          state={state}
          setState={setState}
          onClose={() => setShowAccount(false)}
        />
      )}

      <main className="content">
        {/* a phone reaches theme and font through You — no floating
            duplicate of the same controls over the schedule */}
        {!phone && (
          <StyleQuick
            theme={theme} setTheme={(t) => setTheme(t as Theme)}
            font={font} setFont={setFont}
          />
        )}
        <div className="view" key={tab}>
          {tab === 'day' && <Day state={state} setState={setState} date={date} setDate={setDate} />}
          {tab === 'routine' && <Routine state={state} setState={setState} onSeeDay={() => setTab('day')} />}
          {tab === 'review' && (
            <Review
              state={state}
              onOpenDay={(d) => {
                setDate(d)
                setTab('day')
              }}
            />
          )}
          {tab === 'you' && (
            <Profile
              state={state}
              setState={setState}
              user={user}
              sync={sync}
              font={font}
              setFont={setFont}
              theme={theme}
              setTheme={(t) => setTheme(t as Theme)}
              onAccount={() => setShowAccount(true)}
            />
          )}
        </div>
      </main>

      {verified && (
        <div className="toast" role="status">
          ✓ Email verified — {user ? 'you are logged in. Welcome!' : 'you can log in now.'}
        </div>
      )}
      {alert && (
        <div className="toast alarm" role="alert">
          ⏰ {alert.at} — <b>{alert.title}</b>
        </div>
      )}

      <UpdateBanner update={update} />

      <footer className="foot">one day, in order.</footer>
      {/* hover tooltips have no meaning without a pointer, and on touch
          they fire on tap and linger over what you just pressed */}
      {!touch && <TipLayer />}
    </div>
  )
}

/** The mark: a day's rail with three blocks hanging off it. */
function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden>
      <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <line x1="11" y1="6" x2="11" y2="42" strokeDasharray="0 0" />
        <circle cx="11" cy="13" r="3.4" fill="#F7C948" />
        <circle cx="11" cy="24" r="3.4" fill="#E4572E" />
        <circle cx="11" cy="35" r="3.4" fill="#fff" />
      </g>
      <g stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none">
        <line x1="19" y1="13" x2="41" y2="13" />
        <line x1="19" y1="24" x2="35" y2="24" />
        <line x1="19" y1="35" x2="38" y2="35" />
      </g>
    </svg>
  )
}

/** Discreet look-&-feel switcher that rides above every section. */
function StyleQuick({ theme, setTheme, font, setFont }: {
  theme: string; setTheme: (t: string) => void
  font: string; setFont: (f: string) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    // defer so the click that opened the menu isn't the one that closes it
    const id = setTimeout(() => window.addEventListener('pointerdown', onDown), 0)
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(id)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="style-quick" ref={ref}>
      <button
        className={`style-btn ${open ? 'open' : ''}`}
        onClick={() => setOpen((o) => !o)}
        data-tip={open ? undefined : 'theme · font'}
      >
        ✦ set a mood
      </button>
      {open && (
        <div className="style-pop">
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
        </div>
      )}
    </div>
  )
}

/** One global tooltip that follows any element carrying data-tip —
 *  escapes overflow clipping and works across every widget. */
function TipLayer() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null)

  useEffect(() => {
    const over = (e: PointerEvent) => {
      const el = (e.target as Element).closest?.('[data-tip]') as HTMLElement | null
      if (!el || !el.dataset.tip) {
        setTip(null)
        return
      }
      const r = el.getBoundingClientRect()
      const x = Math.min(Math.max(r.left + r.width / 2, 100), window.innerWidth - 100)
      setTip({ text: el.dataset.tip, x, y: Math.max(r.top, 44) })
    }
    const clear = () => setTip(null)
    window.addEventListener('pointerover', over)
    window.addEventListener('pointerdown', clear)
    window.addEventListener('scroll', clear, true)
    return () => {
      window.removeEventListener('pointerover', over)
      window.removeEventListener('pointerdown', clear)
      window.removeEventListener('scroll', clear, true)
    }
  }, [])

  if (!tip) return null
  return (
    <div className="tipfly" style={{ left: tip.x, top: tip.y }}>
      {tip.text}
    </div>
  )
}
