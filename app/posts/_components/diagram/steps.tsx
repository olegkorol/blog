'use client'

/*
 * Timed, narrated steps: the model behind pipeline/request-style diagrams.
 *
 *   useSteps(steps)      — step timing on top of useLoop: current index,
 *                          progress, past()/now() key checks.
 *   <StepTrack>          — the clickable numbered cells under the drawing
 *                          (done = blue hatch, active = orange progress).
 *   <PlaybackControls>   — Play/Pause + Replay buttons (+ optional hint).
 *   <ToggleGroup>        — a row of aria-pressed toggle buttons.
 *   <StepCaption>        — the "01 STEP · description" line under the SVG.
 *   <InlineCode>         — renders `backtick` spans inside a plain string.
 *
 * A step looks like { key, name, real, sim? }:
 *   key    — identifier used by past()/now()
 *   name   — short uppercase label shown in the track and caption
 *   real   — how long the step plays, in ms
 *   sim    — optional [from, to] range on the illustrative clock; useSteps
 *            interpolates it into `sim` for the readout.
 */
import { useMemo, type ReactNode } from 'react'
import { useLoop } from './figure'
import { hatchUrl, type HatchIds } from './shapes'
import s from './styles.module.css'

export type StepBase = {
  key: string
  name: string
  /** How long this step plays, in ms. */
  real: number
  /** Optional [from, to] on the illustrative clock (any unit). */
  sim?: [number, number]
}

/**
 * Step timing on top of useLoop. Returns everything useLoop returns plus:
 *
 *   starts   — start time (ms) of every step
 *   total    — total play time (ms)
 *   finished — true once the clock reached total
 *   index    — current step index (clamped to the last step when finished)
 *   progress — 0…1 progress within the current step
 *   step     — the current step object
 *   sim      — interpolated step.sim value, or undefined
 *   at(key) / past(key) / now(key) — position checks by step key
 */
export function useSteps<T extends StepBase>(steps: readonly T[], hold = 1800) {
  const starts = useMemo(
    () =>
      steps.reduce<number[]>((acc, _st, i) => [...acc, i === 0 ? 0 : acc[i - 1] + steps[i - 1].real], []),
    [steps],
  )
  const total = starts[starts.length - 1] + steps[steps.length - 1].real
  const loop = useLoop(total, hold)

  const finished = loop.t >= total
  let index = 0
  let progress = 0
  for (let i = steps.length - 1; i >= 0; i--) {
    if (loop.t >= starts[i]) {
      index = i
      progress = Math.min(1, (loop.t - starts[i]) / steps[i].real)
      break
    }
  }
  if (finished) {
    index = steps.length - 1
    progress = 1
  }

  const step = steps[index]
  const sim = step.sim ? step.sim[0] + (step.sim[1] - step.sim[0]) * progress : undefined

  const at = (key: string) => steps.findIndex((x) => x.key === key)
  const past = (key: string) => index > at(key) || (index === at(key) && progress >= 1)
  const now = (key: string) => index === at(key) && progress < 1

  return { ...loop, starts, total, finished, index, progress, step, sim, at, past, now }
}

/**
 * The clickable numbered step track. Done cells get a blue hatch, the active
 * cell an orange progress fill. `onJump(i, atMs)` fires on click (default
 * target is 60 % into the step); wire it to `seek(atMs)` + pause.
 */
export function StepTrack({
  steps,
  starts,
  index,
  progress,
  hatches,
  x = 10,
  y,
  width = 700,
  gap = 6,
  height = 48,
  onJump,
}: {
  steps: ReadonlyArray<{ key: string; name: string; real: number }>
  starts: readonly number[]
  index: number
  progress: number
  hatches: HatchIds
  x?: number
  y: number
  width?: number
  gap?: number
  height?: number
  onJump?: (stepIndex: number, atMs: number) => void
}) {
  const cellW = (width - gap * (steps.length - 1)) / steps.length
  return (
    <>
      {steps.map((st, k) => {
        const cx = x + k * (cellW + gap)
        const done = k < index || (k === index && progress >= 1)
        const active = k === index && progress < 1
        return (
          <g
            key={st.key}
            onClick={onJump ? () => onJump(k, starts[k] + steps[k].real * 0.6) : undefined}
            style={onJump ? { cursor: 'pointer' } : undefined}
          >
            <rect
              x={cx}
              y={y}
              width={cellW}
              height={height}
              className={s.box}
              style={active ? { stroke: 'var(--orange)' } : undefined}
            />
            {done && (
              <rect
                x={cx + 1}
                y={y + 1}
                width={cellW - 2}
                height={height - 2}
                fill={hatchUrl(hatches, 'blue')}
                opacity={0.22}
              />
            )}
            {active && (
              <rect
                x={cx + 1}
                y={y + 1}
                width={(cellW - 2) * progress}
                height={height - 2}
                fill={hatchUrl(hatches, 'orange')}
                opacity={0.35}
              />
            )}
            <text x={cx + 8} y={y + 17} className={s.tiny}>
              {String(k + 1).padStart(2, '0')}
            </text>
            <text x={cx + 8} y={y + 36} className={`${s.labelBold} ${active ? s.orangeText : ''}`}>
              {st.name}
            </text>
          </g>
        )
      })}
    </>
  )
}

/** Play/Pause + Replay buttons, plus an optional hint and extra children. */
export function PlaybackControls({
  playing,
  onToggle,
  onReplay,
  hint,
  children,
}: {
  playing: boolean
  onToggle: () => void
  onReplay?: () => void
  hint?: string
  children?: ReactNode
}) {
  return (
    <>
      <button className={s.button} onClick={onToggle} aria-pressed={!playing}>
        {playing ? 'Pause' : 'Play'}
      </button>
      {onReplay && (
        <button className={s.button} onClick={onReplay}>
          Replay
        </button>
      )}
      {children}
      {hint && <span className={s.subtitle}>{hint}</span>}
    </>
  )
}

/** A row of toggle buttons; the active one is highlighted via aria-pressed. */
export function ToggleGroup<T extends string | number>({
  value,
  options,
  onChange,
  hint,
}: {
  value: T
  options: ReadonlyArray<{ label: string; value: T }>
  onChange: (value: T) => void
  hint?: string
}) {
  return (
    <>
      {options.map((o) => (
        <button
          key={String(o.value)}
          className={s.button}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
      {hint && <span className={s.subtitle}>{hint}</span>}
    </>
  )
}

/** Renders `code` spans from backticks inside a plain string. */
export function InlineCode({ text }: { text: string }) {
  return (
    <>
      {text.split('`').map((part, i) =>
        i % 2 ? (
          <code key={i} style={{ color: 'var(--orange)' }}>
            {part}
          </code>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  )
}

/**
 * The "01 STEP · description" paragraph under the SVG. `label` is the short
 * heading (e.g. `01 BUILD`); `text` may contain `backtick` spans (see
 * InlineCode). `labelColor` overrides the orange label colour.
 */
export function StepCaption({
  label,
  labelColor,
  text,
  minHeight = '3.2em',
}: {
  label: string
  labelColor?: string
  text: string
  minHeight?: string
}) {
  return (
    <p className={s.caption} style={{ minHeight, color: 'var(--ink)', marginTop: '0.5rem' }}>
      <span className={s.orangeText} style={{ color: labelColor ?? 'var(--orange)' }}>
        {label}
      </span>{' '}
      · <InlineCode text={text} />
    </p>
  )
}
