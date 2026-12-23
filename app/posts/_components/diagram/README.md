# Diagram kit

A topic-agnostic kit for building post figures: technical-drawing SVG shapes, a
pausable animation clock, timed steps, playback controls and captions. Any
post can import it — nothing here knows about the subject matter of the
diagrams.

```tsx
import { Figure, Box, useLoop, styles as s } from '../_components/diagram'
```

## Exports

### Frame and clock (`figure.tsx`)

| Export | What it does |
| --- | --- |
| `Figure` | Wraps one diagram: title, subtitle, big readout, controls row, the `<svg>` and a caption. |
| `useLoop(duration, hold?)` | Looping, pausable ms clock (0 → duration, then a `hold` at the end). Pauses off-screen; with reduced motion it starts paused at the end. Returns `{ t, playing, setPlaying, seek, ref, reduced }` — attach `ref` to the wrapping `<div>`. |
| `useReducedMotion()` | True when the reader asked the OS for less motion. |

### Shapes (`shapes.tsx`)

| Export | What it does |
| --- | --- |
| `useHatchIds()` / `Hatches` | Per-diagram ids for the hatch patterns; put `<Hatches ids={ids} />` once inside the `<svg>`, then `fill={`url(#${ids.orange})`}` (or `hatchUrl(ids, 'blue')`). |
| `hatchUrl(ids, name)` | Pattern url for `'orange' \| 'blue' \| 'gray'`. |
| `Box` | Labelled rectangle (title + sub line), optional hatch fill, `ticks` corner mark, dashed variant. |
| `Chip` | Small pill: one or two lines of text in a `panel`/`box` rect, centred or left-aligned, optional hatch/pulse. |
| `Wire` | A connecting line with `state: 'idle' \| 'active' \| 'done'` (plain / orange dashes / blue dashes) and an optional label above the midpoint. |
| `Packet` | Small orange-hatched square (top-left coordinates) that travels along wires. |
| `Cylinder` | Data-volume shape: body with rounded bottom + elliptical rim and a centred label; configurable stroke, dashes and inner hatch. |

### Steps and controls (`steps.tsx`)

| Export | What it does |
| --- | --- |
| `useSteps(steps, hold?)` | Step timing on top of `useLoop`. A step is `{ key, name, real, sim? }` (`real` = play time in ms, `sim` = optional `[from, to]` on the illustrative clock). Returns everything `useLoop` returns plus `starts`, `total`, `finished`, `index`, `progress`, `step`, `sim`, and `at(key)` / `past(key)` / `now(key)` checks. |
| `StepTrack` | The clickable numbered step cells: done = blue hatch, active = orange progress fill. `onJump(i, atMs)` fires on click. |
| `PlaybackControls` | Play/Pause (+ optional Replay) buttons, optional hint text, extra children (e.g. a `ToggleGroup`). |
| `ToggleGroup` | Row of `aria-pressed` toggle buttons for scenarios/phases. |
| `StepCaption` | The "01 STEP · description" paragraph under the SVG; description may contain `backtick` spans. |
| `InlineCode` | Renders `code` spans from backticks inside a plain string. |

### Callout (`note.tsx`)

| Export | What it does |
| --- | --- |
| `Note` | Callout for MDX text (`<Note>` / `<Note tone="warn" title="…">`). |

### Styles

| Export | What it does |
| --- | --- |
| `styles` | The CSS module (`styles.module.css`) — import as `styles as s` for classes like `s.label`, `s.box`, `s.wireActive`, `s.fade`, `s.pulse`. |

## Design rules

- **Design at ~1:1 scale for a ~630 px column.** Draw the SVG with a
  `viewBox` width of about 640 (not wider) so it renders at roughly 1:1 in
  the blog's content column. Bigger text needs more room: prefer taller
  layouts, stack things vertically, shorten labels, drop decorative
  sub-labels, or move secondary text into the HTML caption.
- **Check text widths against their boxes.** Estimate monospace text width
  as ≈ 0.62 × font-size per character (≈ 0.66 for uppercase letter-spaced
  `.tiny` text) plus the padding, and make sure every string fits.
- **Size tokens** (in `styles.module.css`, on-screen at 1:1):
  - SVG: `.label` 13 px (body labels), `.labelBold` 14 px (box titles, chip
    and step names), `.small` 11.5 px and `.tiny` 11.5 px (secondary and
    uppercase annotations). Never set font sizes inline in a diagram; add a
    class to the kit instead.
  - HTML: `.title` 1 rem, `.subtitle`/`.caption` 0.85 rem (line-height 1.55),
    `.button` 0.8 rem with a comfortable hit area, `.readout` stays large.
- **Mobile:** `.svg` has `min-width: 520px` inside a horizontally scrolling
  `.svgWrap` — 520 px is the smallest width that still reads well.
- **Colours only via CSS variables.** Everything hangs off the variables
  defined on `.figure` in `styles.module.css` (`--ink`, `--muted`, `--line`,
  `--line-strong`, `--surface`, `--panel`, `--orange`, `--blue`, `--red`, …).
  Dark mode swaps the variables under `:global(.dark)`; never hard-code a
  colour in a diagram.
- **Semantics of the accents:** orange = active/new, blue = done/steady, red =
  errors/collisions. Grey (`--line-strong`) is the neutral outline.
- **Labels are monospace** (`--mono`) and uppercase for the tiny annotations;
  use the `s.label`, `s.labelBold`, `s.tiny` classes.
- **Hatched fills are a second rect.** `.box`/`.panel` set `fill` in CSS, so a
  hatch can't be the rect's own fill: draw the base rect with the class, then
  a slightly inset second `<rect>` with the pattern url and a low opacity
  (that is what `Box`/`Chip`/`Cylinder` do internally).
- **Motion:** animated classes (`s.wireActive`, `s.wireBlue`, `s.pulse`)
  disable themselves under `prefers-reduced-motion`; clocks built on
  `useLoop`/`useSteps` stop and jump to the end state.
- **Geometry:** diagrams draw in a ~640-wide viewBox at ~1:1 scale (see the
  size rules above); the `.svgWrap` class lets it scroll sideways on phones.

## Minimal animated diagram for a new post

```tsx
'use client'

import { Box, Figure, PlaybackControls, StepCaption, StepTrack, styles as s, useHatchIds, useSteps } from '../../_components/diagram'

const STEPS = [
  { key: 'warm', name: 'WARM', real: 1500, desc: 'The kettle heats the water to `92 °C`.' },
  { key: 'brew', name: 'BREW', real: 2000, desc: 'Grounds steep for `4 minutes`, then the plunge.' },
] as const

export function CoffeeTimer() {
  const ids = useHatchIds()
  const { playing, setPlaying, seek, ref, starts, index, progress, step, now } = useSteps(STEPS)

  return (
    <div ref={ref}>
      <Figure
        title="Brewing a cup"
        readoutLabel="stage"
        readout={step.name}
        controls={
          <PlaybackControls
            playing={playing}
            onToggle={() => setPlaying(!playing)}
            onReplay={() => { seek(0); setPlaying(true) }}
            hint="Click a step to jump to it."
          />
        }
      >
        <svg viewBox="0 0 640 160" className={s.svg} role="img" aria-label="Brewing a cup">
          <Box x={300} y={16} w={120} h={60} title="KETTLE" ticks dashed={!now('warm')} />
          <StepTrack
            steps={STEPS}
            starts={starts}
            index={index}
            progress={progress}
            hatches={ids}
            y={104}
            width={640}
          />
        </svg>
        <StepCaption label={`${String(index + 1).padStart(2, '0')} ${step.name}`} text={step.desc} />
      </Figure>
    </div>
  )
}
```

Drop the file in the post's component folder (e.g. `app/posts/_components/<post>/`),
import it in the post's `page.mdx`, and it renders as a client component.
