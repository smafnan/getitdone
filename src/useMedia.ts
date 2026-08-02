import { useEffect, useState } from 'react'

/** Reactive `matchMedia`. Re-renders when the query starts or stops matching
 *  — a phone rotating, or a desktop window being dragged narrow. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(
    () => typeof matchMedia === 'function' && matchMedia(query).matches,
  )

  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const mq = matchMedia(query)
    const onChange = () => setMatches(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [query])

  return matches
}

/** The breakpoint the phone layout switches on — one definition, shared by
 *  the stylesheet and the components that change behaviour with it. */
export const PHONE = '(max-width: 680px)'

/** True on devices whose primary input can't hover: phones and tablets.
 *  Drag-and-drop, hover reveals and tooltips are all pointless there. */
export const TOUCH = '(hover: none) and (pointer: coarse)'
