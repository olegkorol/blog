'use client'

/*
 * SVG shapes in the technical-drawing style.
 *
 *   <Hatches /> + useHatchIds() define the hatch patterns per diagram.
 *   <Box> is a labelled rectangle.
 *   <Chip> is a small pill (one or two lines of text, optional hatch).
 *   <Wire> is a line with an optional label and active/done states.
 *   <Packet> is the small square that travels along wires.
 *   <Cylinder> is a data-volume shape (body + rim), also usable for tanks,
 *     buckets or anything else that wants that look.
 *
 * Colours only via CSS variables (see styles.module.css). Because `.box` and
 * `.panel` set `fill` in CSS, hatched fills are drawn as a second rect on top
 * — that is what the `fill`/`hatch` props do.
 */
import { useId, type CSSProperties, type ReactNode } from 'react'
import s from './styles.module.css'

/** Hatch ids for one diagram instance, so two diagrams never clash. */
export function useHatchIds() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  return {
    orange: `hatch-o-${id}`,
    blue: `hatch-b-${id}`,
    gray: `hatch-g-${id}`,
  }
}

export type HatchIds = ReturnType<typeof useHatchIds>
export type HatchName = 'orange' | 'blue' | 'gray'

/** Put once inside an <svg>; then fill={`url(#${ids.orange})`}. */
export function Hatches({ ids }: { ids: HatchIds }) {
  const pattern = (id: string, color: string) => (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="6" stroke={color} strokeWidth="2" />
    </pattern>
  )
  return (
    <defs>
      {pattern(ids.orange, 'var(--orange)')}
      {pattern(ids.blue, 'var(--blue)')}
      {pattern(ids.gray, 'var(--line-strong)')}
    </defs>
  )
}

/** Hatch url for a hatch name, e.g. `fill={hatchUrl(ids, 'blue')}`. */
export function hatchUrl(ids: HatchIds, name: HatchName) {
  return `url(#${ids[name]})`
}

/**
 * A labelled box. `fill` is an optional hatch url drawn over the surface at
 * low opacity; `ticks` draws the small "||||" mark in the top-right corner.
 */
export function Box({
  x,
  y,
  w,
  h,
  title,
  sub,
  fill,
  fillOpacity = 0.35,
  ticks = false,
  dashed = false,
  stroke,
  className,
  children,
}: {
  x: number
  y: number
  w: number
  h: number
  title?: string
  sub?: string
  fill?: string
  fillOpacity?: number
  ticks?: boolean
  dashed?: boolean
  stroke?: string
  className?: string
  children?: ReactNode
}) {
  return (
    <g className={className}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        className={`${s.box} ${dashed ? s.dashed : ''}`}
        style={stroke ? { stroke } : undefined}
      />
      {fill && (
        <rect x={x + 1} y={y + 1} width={w - 2} height={h - 2} fill={fill} opacity={fillOpacity} />
      )}
      {title && (
        <text x={x + 10} y={y + 18} className={s.labelBold}>
          {title}
        </text>
      )}
      {sub && (
        <text x={x + 10} y={y + 32} className={s.tiny}>
          {sub}
        </text>
      )}
      {ticks &&
        [0, 1, 2, 3].map((i) => (
          <line
            key={i}
            x1={x + w - 22 + i * 3}
            x2={x + w - 22 + i * 3}
            y1={y + 9}
            y2={y + 17}
            className={s.wire}
          />
        ))}
      {children}
    </g>
  )
}

/**
 * A small pill: one line of text (and optionally a second line), in a
 * `panel` or `box` rectangle, with an optional hatch overlay. Positions the
 * text centred (`align: 'center'`) or left-aligned at `x + pad`.
 *
 * With a `sub` line the baselines sit at y+15 / y+28 (a 34px-tall chip);
 * without one the single label is vertically centred.
 */
export function Chip({
  x,
  y,
  w,
  h = 18,
  label,
  sub,
  align = 'center',
  pad = 8,
  variant = 'panel',
  dashed = false,
  stroke,
  hatch,
  hatchOpacity = 0.3,
  hatches,
  pulse = false,
  labelClass,
  labelStyle,
}: {
  x: number
  y: number
  w: number
  h?: number
  label: string
  sub?: string
  align?: 'center' | 'left'
  pad?: number
  variant?: 'panel' | 'box'
  dashed?: boolean
  stroke?: string
  hatch?: 'blue' | 'orange' | 'gray'
  hatchOpacity?: number
  hatches?: HatchIds
  pulse?: boolean
  labelClass?: string
  labelStyle?: CSSProperties
}) {
  const lx = align === 'center' ? x + w / 2 : x + pad
  const anchor = align === 'center' ? 'middle' : 'start'
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        className={`${variant === 'box' ? s.box : s.panel} ${dashed ? s.dashed : ''}`}
        style={stroke ? { stroke } : undefined}
      />
      {hatch && hatches && (
        <rect
          x={x + 1}
          y={y + 1}
          width={w - 2}
          height={h - 2}
          fill={hatchUrl(hatches, hatch)}
          opacity={hatchOpacity}
          className={pulse ? s.pulse : undefined}
        />
      )}
      {sub ? (
        <>
          <text x={lx} y={y + 15} textAnchor={anchor} className={labelClass ?? s.labelBold} style={labelStyle}>
            {label}
          </text>
          <text x={lx} y={y + 28} textAnchor={anchor} className={s.tiny} style={labelStyle}>
            {sub}
          </text>
        </>
      ) : (
        <text
          x={lx}
          y={y + h / 2 + 4}
          textAnchor={anchor}
          className={labelClass ?? s.tiny}
          style={labelStyle}
        >
          {label}
        </text>
      )}
    </g>
  )
}

/**
 * A connecting line: `state` picks the class — 'idle' (plain), 'active'
 * (orange, animated dashes) or 'done' (blue, animated dashes). An optional
 * `label` sits above the midpoint, `labelDy` pixels up from the line.
 */
export function Wire({
  x1,
  y1,
  x2,
  y2,
  state = 'idle',
  label,
  labelDy = -9,
}: {
  x1: number
  y1: number
  x2: number
  y2: number
  state?: 'idle' | 'active' | 'done'
  label?: string
  labelDy?: number
}) {
  const cls = state === 'active' ? s.wireActive : state === 'done' ? s.wireBlue : s.wire
  const mx = (x1 + x2) / 2
  const my = Math.min(y1, y2)
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} className={cls} />
      {label && (
        <text x={mx} y={my + labelDy} textAnchor="middle" className={s.tiny}>
          {label}
        </text>
      )}
    </g>
  )
}

/**
 * A small filled square that travels along a wire. Coordinates are the
 * top-left corner, like a <rect>. `pulse` makes it throb while it waits.
 */
export function Packet({
  x,
  y,
  w = 14,
  h = w,
  hatches,
  pulse = false,
  opacity = 1,
}: {
  x: number
  y: number
  w?: number
  h?: number
  hatches: HatchIds
  pulse?: boolean
  opacity?: number
}) {
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      fill={hatchUrl(hatches, 'orange')}
      stroke="var(--orange)"
      opacity={opacity}
      className={pulse ? s.pulse : undefined}
    />
  )
}

/**
 * A data volume / cylinder: a body with a rounded bottom and an elliptical
 * rim on top, with a centred label. `stroke`, `dashed` and `strokeWidth`
 * style the outline; `hatch` (a pattern url) draws a low-opacity fill inside.
 */
export function Cylinder({
  x,
  y,
  w = 130,
  label,
  labelMuted = false,
  labelStyle,
  stroke = 'var(--line-strong)',
  strokeWidth = 1,
  dashed = false,
  hatches,
  hatch = 'gray',
  hatchOpacity = 0.18,
}: {
  x: number
  y: number
  w?: number
  label: string
  labelMuted?: boolean
  labelStyle?: CSSProperties
  stroke?: string
  strokeWidth?: number
  dashed?: boolean
  hatches?: HatchIds
  hatch?: HatchName | null
  hatchOpacity?: number
}) {
  const cx = x + w / 2
  const dash = dashed ? s.dashed : undefined
  return (
    <g>
      <path
        d={`M ${x} ${y + 6} V ${y + 28} A ${w / 2} 5 0 0 0 ${x + w} ${y + 28} V ${y + 6}`}
        fill="var(--surface)"
        stroke={stroke}
        strokeWidth={strokeWidth}
        className={dash}
      />
      <ellipse
        cx={cx}
        cy={y + 6}
        rx={w / 2}
        ry={5}
        fill="var(--surface)"
        stroke={stroke}
        strokeWidth={strokeWidth}
        className={dash}
      />
      {hatch && hatches && (
        <rect x={x + 2} y={y + 10} width={w - 4} height={20} fill={hatchUrl(hatches, hatch)} opacity={hatchOpacity} />
      )}
      <text
        x={cx}
        y={y + 22}
        textAnchor="middle"
        className={`${s.label} ${labelMuted ? s.mutedText : ''}`}
        style={labelStyle}
      >
        {label}
      </text>
    </g>
  )
}
