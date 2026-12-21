'use client'

/*
 * The frame and the animation clock every diagram is built on.
 *
 *   <Figure> wraps one diagram (title, readout, controls, caption).
 *   useReducedMotion() tells you the reader asked the OS for less motion.
 *   useLoop() drives a looping, pausable animation clock in milliseconds.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import s from './styles.module.css'

/** The framed container for one diagram. `children` is the <svg>. */
export function Figure({
  title,
  subtitle,
  readout,
  readoutLabel,
  caption,
  controls,
  children,
}: {
  title: string
  subtitle?: string
  readout?: ReactNode
  readoutLabel?: string
  caption?: ReactNode
  controls?: ReactNode
  children: ReactNode
}) {
  return (
    <figure className={s.figure}>
      <div className={s.header}>
        <div>
          <p className={s.title}>{title}</p>
          {subtitle && <div className={s.subtitle}>{subtitle}</div>}
        </div>
        {readout !== undefined && (
          <div>
            {readoutLabel && <span className={s.readoutLabel}>{readoutLabel}</span>}
            <div className={s.readout}>{readout}</div>
          </div>
        )}
      </div>
      <div className={s.svgWrap}>{children}</div>
      {controls && <div className={s.controls}>{controls}</div>}
      {caption && <figcaption className={s.caption}>{caption}</figcaption>}
    </figure>
  )
}

/** True when the reader asked the OS for less motion. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

/**
 * A looping clock in milliseconds, 0 → duration, then `hold` ms at the end,
 * then again. Pauses while off-screen. With reduced motion it starts paused
 * at the end state.
 *
 * Returns `t` (clamped to duration), `playing`/`setPlaying`, `seek(ms)`,
 * `ref` (attach to the wrapping <div> for the visibility pause) and `reduced`.
 */
export function useLoop(duration: number, hold = 1800) {
  const reduced = useReducedMotion()
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [visible, setVisible] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const tRef = useRef(0)

  useEffect(() => {
    if (reduced) {
      setPlaying(false)
      tRef.current = duration
      setT(duration)
    }
  }, [reduced, duration])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.2 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!playing || !visible) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = now - last
      last = now
      let next = tRef.current + dt
      if (next > duration + hold) next = 0
      tRef.current = next
      setT(Math.min(next, duration))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, visible, duration, hold])

  const seek = (ms: number) => {
    tRef.current = ms
    setT(ms)
  }

  return { t, playing, setPlaying, seek, ref, reduced }
}
