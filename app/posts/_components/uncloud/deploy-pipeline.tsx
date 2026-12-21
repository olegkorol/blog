'use client'

/*
 * What a deploy does: build → push → pre-deploy → start → health → route →
 * retire, with a clickable step track narrating each phase.
 */
import {
  Box,
  Chip,
  Figure,
  Hatches,
  Packet,
  PlaybackControls,
  StepCaption,
  StepTrack,
  Wire,
  styles as s,
  useHatchIds,
  useSteps,
} from '../diagram'

type Step = { key: string; name: string; real: number; sim: [number, number]; desc: string }

// `real` is how long the step plays (ms); `sim` is the illustrative clock (s).
const STEPS: Step[] = [
  {
    key: 'build',
    name: 'BUILD',
    real: 1800,
    sim: [0, 48],
    desc: 'docker build runs where you typed `uc deploy`: your laptop or a CI runner. `platforms: [linux/amd64]` keeps an Apple Silicon build runnable on an x86 server.',
  },
  {
    key: 'push',
    name: 'PUSH',
    real: 1500,
    sim: [48, 61],
    desc: 'The image goes straight to the machine over SSH. Unregistry compares layers, so only the ones the machine is missing travel. No registry involved.',
  },
  {
    key: 'pre',
    name: 'HOOK',
    real: 1200,
    sim: [61, 68],
    desc: '`x-pre_deploy` runs a one-off container from the new image, typically your migrations. If it fails, nothing is rolled out.',
  },
  {
    key: 'start',
    name: 'START',
    real: 700,
    sim: [68, 70],
    desc: 'The new container starts next to the old one (start-first). A single replica with a volume gets stop-first instead.',
  },
  {
    key: 'health',
    name: 'HEALTH',
    real: 1300,
    sim: [70, 80],
    desc: 'The container’s healthcheck has to pass before it gets traffic. If it never does, the deploy fails and the old container keeps serving.',
  },
  {
    key: 'route',
    name: 'ROUTE',
    real: 900,
    sim: [80, 83],
    desc: 'Caddy’s config is rebuilt from the running containers: the hostname from `x-ports` now points at the new one. The first request gets a certificate.',
  },
  {
    key: 'retire',
    name: 'RETIRE',
    real: 900,
    sim: [83, 86],
    desc: 'The old container is stopped and removed. Its image stays on the machine’s disk until you prune it.',
  },
]

function fmt(sec: number) {
  const m = Math.floor(sec / 60)
  const r = Math.floor(sec % 60)
  return `${m}m ${String(r).padStart(2, '0')}s`
}

export function DeployPipeline() {
  const ids = useHatchIds()
  const { playing, setPlaying, seek, ref, starts, index: cur, progress: p, step, past, now } = useSteps(STEPS)
  const sim = step.sim[0] + (step.sim[1] - step.sim[0]) * p

  // Image layers built on the left, then pushed (two of four are new).
  const layers = ['base: oven/bun:1-slim', 'deps: node_modules', 'app: server bundle', 'migrate + seed']
  const builtCount = past('build') ? 4 : now('build') ? Math.floor(p * 4.999) : 0
  const pushP = past('push') ? 1 : now('push') ? p : 0

  return (
    <div ref={ref}>
      <Figure
        title="What uc deploy does"
        subtitle="One service, one machine. Timing is illustrative."
        readoutLabel="elapsed"
        readout={fmt(sim)}
        controls={
          <PlaybackControls
            playing={playing}
            onToggle={() => setPlaying(!playing)}
            onReplay={() => {
              seek(0)
              setPlaying(true)
            }}
            hint="Click a step to jump to it."
          />
        }
        caption={
          <>
            Uncloud has no control plane: the CLI does this choreography itself, talking to the{' '}
            <code>uncloudd</code> daemon on the machine over SSH.
          </>
        }
      >
        <svg viewBox="0 0 640 234" className={s.svg} role="img" aria-label="Deploy pipeline: build, push, pre-deploy, start, health, route, retire">
          <Hatches ids={ids} />

          {/* Left: where the build happens */}
          <Box x={8} y={8} w={200} h={160} title="LAPTOP / CI" sub="docker buildx" ticks />
          {layers.map((l, k) => {
            const built = k < builtCount
            const building = now('build') && k === builtCount
            return (
              <g key={l} className={s.fade} style={{ opacity: built || building ? 1 : 0.25 }}>
                <rect x={20} y={52 + k * 24} width={176} height={20} className={s.box} />
                {building && <rect x={20} y={52 + k * 24} width={176} height={20} fill={`url(#${ids.orange})`} opacity={0.4} />}
                <text x={28} y={66 + k * 24} className={s.small}>
                  {l}
                </text>
              </g>
            )
          })}

          {/* The wire */}
          <Wire
            x1={208}
            y1={88}
            x2={350}
            y2={88}
            label="ssh · unregistry"
            labelDy={-10}
            state={now('push') ? 'active' : 'idle'}
          />
          <text x={279} y={110} textAnchor="middle" className={s.small}>
            {past('push') ? '2 of 4 layers sent' : 'only missing layers'}
          </text>
          {now('push') && <Packet x={214 + pushP * 118} y={82} w={20} h={12} hatches={ids} />}

          {/* Right: the machine */}
          <Box x={350} y={8} w={282} h={160} title="MACHINE" sub="uncloudd · docker · caddy" ticks />

          {/* Caddy route */}
          <g>
            <rect
              x={360}
              y={26}
              width={262}
              height={22}
              className={s.panel}
              style={now('route') ? { stroke: 'var(--orange)' } : undefined}
            />
            <text x={368} y={41} className={s.label}>
              <tspan className={s.mutedText}>caddy</tspan> api.example.com →{' '}
              <tspan className={past('route') ? s.blueText : s.mutedText}>{past('route') ? 'v42' : 'v41'}</tspan>
            </text>
          </g>

          {/* Old container */}
          <g className={s.fade} style={{ opacity: past('retire') ? 0.15 : now('retire') ? 1 - p * 0.85 : 1 }}>
            <Chip
              x={360}
              y={58}
              w={124}
              h={34}
              label="api v41"
              sub={past('route') ? 'draining' : 'serving'}
              align="left"
              variant="box"
              hatch="blue"
              hatchOpacity={0.25}
              hatches={ids}
              labelClass={s.labelBold}
            />
          </g>

          {/* New container */}
          <g className={s.fade} style={{ opacity: past('pre') ? 1 : 0.15 }}>
            <Chip
              x={494}
              y={58}
              w={124}
              h={34}
              label="api v42"
              align="left"
              variant="box"
              dashed={past('start') ? false : true}
              stroke={now('start') || now('health') ? 'var(--orange)' : undefined}
              hatch={past('health') ? 'blue' : now('health') || now('start') ? 'orange' : undefined}
              hatchOpacity={past('pre') ? (now('health') ? 0.35 : 0.3) : 0}
              pulse={now('health')}
              hatches={ids}
              labelClass={s.labelBold}
              sub={
                past('route')
                  ? 'serving'
                  : past('health')
                    ? 'healthy'
                    : now('health')
                      ? 'checking…'
                      : now('start')
                        ? 'starting'
                        : 'pending'
              }
            />
          </g>

          {/* Pre-deploy hook */}
          <g className={s.fade} style={{ opacity: now('pre') ? 1 : past('pre') ? 0.6 : 0.15 }}>
            <rect
              x={360}
              y={100}
              width={258}
              height={40}
              className={`${s.box} ${s.dashed}`}
              style={now('pre') ? { stroke: 'var(--orange)' } : undefined}
            />
            <text x={368} y={118} className={s.label}>
              x-pre_deploy: migrate.mjs
            </text>
            <text x={368} y={134} className={s.tiny}>
              {past('pre') ? '✓ applied · hook exited' : now('pre') ? 'running one-off…' : 'waits for the image'}
            </text>
          </g>

          {/* Step track */}
          <StepTrack
            steps={STEPS}
            starts={starts}
            index={cur}
            progress={p}
            hatches={ids}
            x={4}
            y={180}
            width={632}
            onJump={(k, ms) => {
              seek(ms)
              setPlaying(false)
            }}
          />
        </svg>
        <StepCaption label={`${String(cur + 1).padStart(2, '0')} ${step.name}`} text={step.desc} />
      </Figure>
    </div>
  )
}
