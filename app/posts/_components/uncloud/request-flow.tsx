'use client'

/*
 * Life of a request: a packet travels from the browser through DNS, Caddy,
 * the API container and Postgres — and back — while a six-cell step track
 * narrates resolve → connect → TLS → route → query → respond.
 */
import {
  Box,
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

// `real` is how long the step plays (ms); `sim` is the illustrative clock (ms).
const STEPS: Step[] = [
  {
    key: 'resolve',
    name: 'RESOLVE',
    real: 1400,
    sim: [0, 28],
    desc: 'The browser asks DNS for `api.example.com`. A CNAME to the cluster domain (or a plain A record) answers with a machine’s public IP.',
  },
  {
    key: 'connect',
    name: 'CONNECT',
    real: 1000,
    sim: [28, 52],
    desc: 'TCP to port 443 on that machine. Caddy listens on 80 and 443 of every machine that has a public IP.',
  },
  {
    key: 'tls',
    name: 'TLS',
    real: 2400,
    sim: [52, 160],
    desc: 'Caddy holds a certificate for every hostname listed in `x-ports`. If it doesn’t have one yet (a brand-new hostname), it gets one from Let’s Encrypt right then; after that it’s cached in cluster storage.',
  },
  {
    key: 'route',
    name: 'ROUTE',
    real: 600,
    sim: [160, 168],
    desc: 'Caddy matches the Host header and proxies to a healthy container of that service, here on another machine, over the WireGuard mesh.',
  },
  {
    key: 'query',
    name: 'QUERY',
    real: 1200,
    sim: [168, 196],
    desc: 'The API reaches Postgres by its service name: `db.internal` resolves through Uncloud’s built-in DNS. Nothing is published to the internet.',
  },
  {
    key: 'respond',
    name: 'RESPOND',
    real: 800,
    sim: [196, 212],
    desc: 'The response travels back the same way. Subsequent requests skip the certificate step entirely.',
  },
]

// ---- Layout: five stations in a row, joined by four wires ----

const BOX_Y = 28
const BOX_W = 104
const BOX_H = 64
const WIRE_Y = BOX_Y + BOX_H / 2

const STATIONS = [
  { key: 'browser', title: 'BROWSER', subs: ['you'], x: 12 },
  { key: 'dns', title: 'DNS', subs: ['registrar'], x: 140 },
  { key: 'caddy', title: 'CADDY', subs: ['vps-1 :443'], x: 268 },
  { key: 'api', title: 'API', subs: ['vps-2', 'container'], x: 396 },
  { key: 'pg', title: 'POSTGRES', subs: ['home-1', 'volume'], x: 524 },
]
const CENTERS = STATIONS.map((st) => st.x + BOX_W / 2)

// Wires between consecutive stations; `step` is the step that first traverses them.
const WIRES = [
  { from: 0, to: 1, step: 0 },
  { from: 1, to: 2, step: 1 },
  { from: 2, to: 3, step: 3, label: 'wireguard' },
  { from: 3, to: 4, step: 4, label: 'db.internal' },
]

// Per step: which station centres the packet travels between (TLS rests at Caddy).
const TRAVEL: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 2],
  [2, 3],
  [3, 4],
  [4, 0],
]

// Per step: the stations involved (orange stroke).
const STEP_STATIONS: number[][] = [
  [0, 1],
  [2],
  [2],
  [2, 3],
  [3, 4],
  [0, 1, 2, 3],
]

const TRACK_Y = 120

export function RequestFlow() {
  const ids = useHatchIds()
  const { playing, setPlaying, seek, ref, starts, index: cur, progress: p, step, sim, at, past, now } = useSteps(STEPS)

  // The packet: travels the wires, rests (and pulses) at Caddy during TLS.
  const [ta, tb] = TRAVEL[cur]
  const px = CENTERS[ta] + (CENTERS[tb] - CENTERS[ta]) * p
  const inBox = STATIONS.some((st) => px > st.x + 4 && px < st.x + BOX_W - 4)
  const resting = cur === at('tls')
  // Inside a box the packet would cover the labels: hide it, except while it
  // waits for the certificate, when it parks in Caddy's bottom-right corner.
  const packetOpacity = resting ? 1 : inBox ? 0 : 1
  const packetX = resting ? STATIONS[2].x + BOX_W - 18 : px - 7
  const packetY = resting ? BOX_Y + BOX_H - 18 : WIRE_Y - 7

  return (
    <div ref={ref}>
      <Figure
        title="Life of a request"
        subtitle="https://api.example.com/health, first visit after a deploy"
        readoutLabel="elapsed"
        readout={`${Math.round(sim ?? 0)} ms`}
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
            Timings are illustrative. Only Caddy’s 80 and 443 are exposed; the API and Postgres talk to each other over
            the WireGuard mesh alone.
          </>
        }
      >
        <svg
          viewBox="0 0 640 174"
          className={s.svg}
          role="img"
          aria-label="Life of a request: a packet travels from the browser through DNS, Caddy, API and Postgres and back, across resolve, connect, TLS, route, query and respond"
        >
          <Hatches ids={ids} />

          {/* Stations */}
          {STATIONS.map((st, k) => (
            <Box
              key={st.key}
              x={st.x}
              y={BOX_Y}
              w={BOX_W}
              h={BOX_H}
              title={st.title}
              sub={st.subs[0]}
              stroke={STEP_STATIONS[cur].includes(k) ? 'var(--orange)' : undefined}
            >
              {st.subs[1] && (
                <text x={st.x + 10} y={BOX_Y + 50} className={s.tiny}>
                  {st.subs[1]}
                </text>
              )}
            </Box>
          ))}

          {/* Wires */}
          {WIRES.map((w, k) => {
            const active = now(STEPS[w.step].key) || now('respond')
            const done = past(STEPS[w.step].key)
            const gapCenter = (STATIONS[w.from].x + BOX_W + STATIONS[w.to].x) / 2
            return (
              <g key={w.label ?? `wire-${k}`}>
                <Wire
                  x1={STATIONS[w.from].x + BOX_W}
                  y1={WIRE_Y}
                  x2={STATIONS[w.to].x}
                  y2={WIRE_Y}
                  state={active ? 'active' : done ? 'done' : 'idle'}
                />
                {w.label && (
                  <text x={gapCenter} y={BOX_Y + BOX_H + 16} textAnchor="middle" className={s.tiny}>
                    {w.label}
                  </text>
                )}
              </g>
            )
          })}

          {/* The LE certificate appears near Caddy once TLS completes */}
          <g className={s.fade} style={{ opacity: past('tls') ? 1 : 0 }}>
            <path d="M276 18 v-2.2 a2.5 2.5 0 0 1 5 0 V18" fill="none" stroke="var(--orange)" strokeWidth={1} />
            <rect x={274} y={18} width={9} height={7} fill="none" stroke="var(--orange)" strokeWidth={1} />
            <text x={292} y={24} className={`${s.tiny} ${s.orangeText}`}>
              LE cert ✓
            </text>
          </g>

          {/* The packet */}
          <Packet
            x={packetX}
            y={packetY}
            hatches={ids}
            opacity={packetOpacity}
            pulse={cur === at('tls')}
          />

          {/* Step track */}
          <StepTrack
            steps={STEPS}
            starts={starts}
            index={cur}
            progress={p}
            hatches={ids}
            x={12}
            y={TRACK_Y}
            width={616}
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
