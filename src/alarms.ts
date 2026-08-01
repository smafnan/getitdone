import { useEffect, useRef, useState } from 'react'
import { Slot, fmtTime, nowMinutes, todayStr } from './lib'
import { loadPref, savePref } from './prefs'
import { playChime } from './sound'

export const alarmEnabled = (): boolean => loadPref('alarm', 'on') === 'on'

export function setAlarmEnabled(on: boolean): void {
  savePref('alarm', on ? 'on' : 'off')
  // ask for notification permission when the user opts in (user gesture)
  if (on && 'Notification' in window && Notification.permission === 'default') {
    void Notification.requestPermission()
  }
}

export interface BlockAlert {
  title: string
  at: string
}

/**
 * Watches today's timetable while the app is open. The moment the clock
 * crosses into a block, it chimes, posts a system notification (if
 * permitted) and returns that block for ~8s so the shell can toast it.
 * Blocks that had already started when the app opened never fire, and
 * nothing fires at all while you are looking at another date.
 */
export function useBlockAlarms(slots: Slot[], date: string): BlockAlert | null {
  const [alert, setAlert] = useState<BlockAlert | null>(null)
  const slotsRef = useRef(slots)
  const dateRef = useRef(date)
  slotsRef.current = slots
  dateRef.current = date
  // where the clock was on the previous tick; null until the first one, so
  // the block already in progress at launch is not announced
  const prevRef = useRef<number | null>(null)

  useEffect(() => {
    const iv = setInterval(() => {
      const now = nowMinutes()
      const prev = prevRef.current
      prevRef.current = now
      if (prev === null || now < prev) return // first tick, or midnight rolled over
      if (dateRef.current !== todayStr()) return
      if (!alarmEnabled()) return
      for (const s of slotsRef.current) {
        if (s.start <= prev || s.start > now) continue
        const next: BlockAlert = { title: s.block.title || 'Next block', at: fmtTime(s.start) }
        playChime()
        setAlert(next)
        setTimeout(() => setAlert(null), 8000)
        try {
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('⏰ Time for', { body: next.title, tag: `block-${s.block.id}` })
          }
        } catch {
          /* notifications unavailable */
        }
        break // one chime per tick, even if two blocks share a minute
      }
    }, 1000)
    return () => clearInterval(iv)
  }, [])

  return alert
}
