'use client'

/*
 * The post's hero diagram: "one cluster, any machines".
 *
 * Top: DNS (left), the two deploy sources (right). Below: a dashed cluster
 * boundary holding three machines on a WireGuard mesh. A looping clock walks
 * through four phases — equal peers, mesh, public edge, deploy — highlighting
 * the relevant part of the drawing.
 */
import {
  Box,
  Chip,
  Figure,
  Hatches,
  PlaybackControls,
  StepCaption,
  ToggleGroup,
  hatchUrl,
  styles as s,
  useHatchIds,
  useLoop,
  type HatchIds,
} from '../diagram'

const PHASE_MS = 1500

const PHASES = [
  {
    key: 'equal',
    name: 'EQUAL',
    desc: 'Every machine is equal: each runs `uncloudd` and holds a full copy of the cluster state (Corrosion, a CRDT-synced SQLite). There is no control plane to lose.',
  },
  {
    key: 'mesh',
    name: 'MESH',
    desc: 'Machines talk over an automatic `WireGuard` mesh. Containers get cluster IPs and reach each other across machines, even the one behind NAT.',
  },
  {
    key: 'edge',
    name: 'EDGE',
    desc: '`Caddy` runs on every machine with a public IP, terminates TLS and routes by hostname to healthy containers anywhere in the mesh.',
  },
  {
    key: 'deploy',
    name: 'DEPLOY',
    desc: 'You deploy from anywhere that can `SSH` into one machine: your laptop or a CI runner. The CLI does the orchestration.',
  },
] as const

const MACHINES: {
  x: number
  name: string
  l1: string
  l2: string
  caddy: string
  caddyDim: boolean
  chips: { w: number; label: string; dashed?: boolean }[]
}[] = [
  {
    x: 6,
    name: 'vps-1',
    l1: 'hetzner',
    l2: '203.0.113.10',
    caddy: 'caddy :80 :443',
    caddyDim: false,
    chips: [
      { w: 44, label: 'web' },
      { w: 44, label: 'api' },
    ],
  },
  {
    x: 218,
    name: 'vps-2',
    l1: 'other cloud',
    l2: '203.0.113.11',
    caddy: 'caddy :80 :443',
    caddyDim: false,
    chips: [{ w: 44, label: 'api' }],
  },
  {
    x: 430,
    name: 'home-1',
    l1: 'bare metal',
    l2: 'behind NAT',
    caddy: 'caddy (no public ip)',
    caddyDim: true,
    chips: [
      { w: 92, label: 'postgres ⛁' },
      { w: 46, label: 'vol', dashed: true },
    ],
  },
]

// Machine geometry (all three share it).
const M_Y = 124
const M_W = 196
const M_H = 130
const CADDY_Y = 178
const DAEMON_Y = 204
const CHIP_Y = 232

// Pairwise WireGuard links, routed under the machine row.
const MESH = [
  'M 104 254 C 150 276 270 276 316 254', // vps-1 ↔ vps-2
  'M 316 254 C 362 276 482 276 528 254', // vps-2 ↔ home-1
  'M 96 254 C 230 292 400 292 536 254', // vps-1 ↔ home-1
]

/** A small row inside a machine: panel chip with an optional active hatch. */
function Row({
  x,
  y,
  hatches,
  text,
  active = false,
  dim = false,
}: {
  x: number
  y: number
  hatches: HatchIds
  text: string
  active?: boolean
  dim?: boolean
}) {
  return (
    <g style={{ opacity: dim ? 0.45 : 1 }}>
      <Chip
        x={x}
        y={y}
        w={180}
        h={20}
        label={text}
        align="left"
        pad={6}
        variant="panel"
        stroke={active ? 'var(--orange)' : undefined}
        hatch={active ? 'orange' : undefined}
        hatchOpacity={0.3}
        hatches={hatches}
        labelClass={dim ? `${s.small} ${s.mutedText}` : s.small}
      />
    </g>
  )
}

export function ClusterOverview() {
  const ids = useHatchIds()
  const { t, playing, setPlaying, seek, ref } = useLoop(PHASE_MS * PHASES.length)
  const phase = Math.min(PHASES.length - 1, Math.floor(t / PHASE_MS))
  const cur = PHASES[phase]
  const eq = cur.key === 'equal'
  const mesh = cur.key === 'mesh'
  const edge = cur.key === 'edge'
  const dep = cur.key === 'deploy'

  return (
    <div ref={ref}>
      <Figure
        title="An Uncloud cluster"
        subtitle="Three machines, two clouds and a closet. No control plane."
        readoutLabel="phase"
        readout={`${phase + 1}/${PHASES.length}`}
        controls={
          <PlaybackControls
            playing={playing}
            onToggle={() => setPlaying(!playing)}
            hint="Click a phase to jump to it."
          >
            <ToggleGroup
              value={phase}
              options={PHASES.map((p, k) => ({ label: String(k + 1), value: k }))}
              onChange={(k) => {
                seek(k * PHASE_MS + 10)
                setPlaying(false)
              }}
            />
          </PlaybackControls>
        }
        caption={
          <>
            vps-1 and vps-2 are reachable from the internet and run <code>caddy</code>; home-1 joins from behind
            NAT with no public IP at all. Every machine runs the same stack, and the <code>uc</code> CLI
            orchestrates over SSH from whichever one you deploy to.
          </>
        }
      >
        <svg
          viewBox="0 0 640 306"
          className={s.svg}
          role="img"
          aria-label="An Uncloud cluster: a laptop and a CI runner deploy over SSH into three machines — vps-1, vps-2 and home-1 — linked by a WireGuard mesh; DNS points at the machines with a public IP"
        >
          <Hatches ids={ids} />

          {/* Cluster boundary */}
          <rect x={2} y={112} width={636} height={190} className={`${s.box} ${s.dashed}`} />
          <text x={14} y={294} className={`${s.tiny} ${mesh ? s.orangeText : ''}`}>
            CLUSTER · WIREGUARD MESH · 10.210.0.0/16
          </text>

          {/* DNS: records only for the machines with a public IP */}
          <Box
            x={4}
            y={8}
            w={340}
            h={80}
            title="DNS"
            sub="*.example.com"
            fill={edge ? hatchUrl(ids, 'orange') : undefined}
            stroke={edge ? 'var(--orange)' : undefined}
          />
          <text x={14} y={60} className={s.small}>
            A 203.0.113.10
          </text>
          <text x={14} y={76} className={s.small}>
            A 203.0.113.11
          </text>
          <line x1={104} y1={88} x2={104} y2={M_Y} className={edge ? s.wireActive : s.wire} />
          <line x1={316} y1={88} x2={316} y2={M_Y} className={edge ? s.wireActive : s.wire} />

          {/* Deploy sources */}
          <Box
            x={356}
            y={8}
            w={110}
            h={80}
            title="LAPTOP"
            sub="uc deploy"
            fill={dep ? hatchUrl(ids, 'orange') : undefined}
          />
          <Box
            x={474}
            y={8}
            w={162}
            h={80}
            title="GITHUB ACTIONS"
            sub="uc deploy --yes"
            ticks
            fill={dep ? hatchUrl(ids, 'orange') : undefined}
          />
          <line x1={411} y1={88} x2={411} y2={112} className={dep ? s.wireActive : s.wire} />
          <text x={417} y={104} className={s.tiny}>
            ssh
          </text>
          <line x1={555} y1={88} x2={555} y2={112} className={dep ? s.wireActive : s.wire} />
          <text x={561} y={104} className={s.tiny}>
            ssh
          </text>

          {/* Machines */}
          {MACHINES.map((m) => (
            <g key={m.name}>
              <Box x={m.x} y={M_Y} w={M_W} h={M_H} title={m.name} ticks />
              <text x={m.x + 10} y={M_Y + 34} className={s.small}>
                {m.l1}
              </text>
              <text x={m.x + 10} y={M_Y + 48} className={s.small}>
                {m.l2}
              </text>
              <Row x={m.x + 8} y={CADDY_Y} hatches={ids} text={m.caddy} active={edge && !m.caddyDim} dim={m.caddyDim} />
              <Row x={m.x + 8} y={DAEMON_Y} hatches={ids} text="uncloudd · corrosion" active={eq} />
              {m.chips.map((c, k) => {
                const cx = k === 0 ? m.x + 8 : m.x + 8 + m.chips[0].w + 6
                return <Chip key={c.label} x={cx} y={CHIP_Y} w={c.w} h={20} label={c.label} dashed={c.dashed} />
              })}
            </g>
          ))}

          {/* WireGuard mesh */}
          {MESH.map((d) => (
            <path key={d} d={d} className={mesh ? s.wireActive : s.wireBlue} />
          ))}
        </svg>
        <StepCaption label={`${String(phase + 1).padStart(2, '0')} ${cur.name}`} text={cur.desc} />
      </Figure>
    </div>
  )
}
