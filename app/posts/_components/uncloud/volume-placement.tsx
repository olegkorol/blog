'use client'

/*
 * Where containers and volumes land: two machines, three scenarios.
 *
 *   A  Stateless ×3 — replicas spread evenly, nothing to pin, no volumes.
 *   B  Database, pinned — db sticks to vps-2, right next to its volume.
 *   C  Database, not pinned — the first deploy puts db (and creates its
 *      volume) on whichever machine the scheduler picks, here the small one.
 *      Uncloud then only schedules db where db-data exists, so it stays there.
 *
 * Auto-advances every 5 s until the reader clicks a scenario button.
 */
import { useEffect, useState } from 'react'
import {
  Box,
  Chip,
  Cylinder,
  Figure,
  Hatches,
  StepCaption,
  ToggleGroup,
  hatchUrl,
  styles as s,
  useHatchIds,
  useReducedMotion,
} from '../diagram'

const LETTERS = ['A', 'B', 'C']
const SCENARIOS = [
  {
    label: 'Stateless ×3',
    explanation:
      'Replicas spread evenly across machines. Updates are start-first: a new container is healthy before the old one goes, so there is no downtime.',
  },
  {
    label: 'Database, pinned',
    explanation:
      'The volume is created where the container first runs, and the service then always follows its volume. `x-machines` makes that first placement a decision instead of an accident. One replica with a volume deploys stop-first: expect a few seconds of downtime per deploy.',
  },
  {
    label: 'Database, not pinned',
    explanation:
      'Without a pin, the first deploy puts `db` on whichever machine the scheduler picks and creates `db-data` there. From then on Uncloud only schedules `db` where its volume exists, so it stays on the small disk. Moving it means a dump and a restore.',
  },
]

const IND = '\u00A0\u00A0'
const IND4 = IND + IND

type Seg = [string, string?]

/** One machine frame, with a rule and label separating containers from volumes. */
function Machine({ x, title, sub }: { x: number; title: string; sub: string }) {
  return (
    <Box x={x} y={8} w={304} h={170} title={title} sub={sub} ticks>
      <line x1={x + 10} y1={100} x2={x + 294} y2={100} className={s.rule} />
      <text x={x + 294} y={96} textAnchor="end" className={s.tiny}>
        volumes
      </text>
    </Box>
  )
}

/** One yaml line inside the snippet panel. */
function Snip({ x, y, segs }: { x: number; y: number; segs: Seg[] }) {
  return (
    <text x={x} y={y} className={s.label}>
      {segs.map(([t, cls], i) =>
        cls ? (
          <tspan key={i} className={cls}>
            {t}
          </tspan>
        ) : (
          <tspan key={i}>{t}</tspan>
        ),
      )}
    </text>
  )
}

export function VolumePlacement() {
  const ids = useHatchIds()
  const reduced = useReducedMotion()
  const [scenario, setScenario] = useState(0)
  const [locked, setLocked] = useState(false)

  // Auto-advance A → B → C every 5 s; stop for good once the reader picks one.
  useEffect(() => {
    if (locked || reduced) return
    const id = setInterval(() => setScenario((v) => (v + 1) % 3), 5000)
    return () => clearInterval(id)
  }, [locked, reduced])

  const is = (i: number) => scenario === i
  const pick = (i: number) => {
    setScenario(i)
    setLocked(true)
  }

  return (
    <Figure
      title="Where containers and volumes land"
      subtitle="Two machines, three scenarios. Volumes never move between machines."
      readout={LETTERS[scenario]}
      readoutLabel="scenario"
      controls={
        <ToggleGroup
          value={scenario}
          options={SCENARIOS.map((sc, i) => ({ label: sc.label, value: i }))}
          onChange={pick}
          hint="auto-advances until you pick one"
        />
      }
      caption={
        <>
          A volume lives on exactly one machine, and a service with a named volume is only scheduled where
          that volume exists. <code>x-machines</code> decides which machine that is.
        </>
      }
    >
      <svg
        viewBox="0 0 640 292"
        className={s.svg}
        role="img"
        aria-label="Two servers, vps-1 and vps-2. Scenario A: three stateless api replicas spread across both machines. Scenario B: db pinned to vps-2, attached to its db-data volume. Scenario C: without a pin, db and its volume land on the small vps-1 and stay there."
      >
        <Hatches ids={ids} />

        <Machine x={8} title="VPS-1" sub="203.0.113.10 · 40 GB disk" />
        <Machine x={328} title="VPS-2" sub="203.0.113.20 · 1 TB nvme" />

        {/* A — three stateless replicas, no volumes anywhere */}
        <g className={s.fade} style={{ opacity: is(0) ? 1 : 0 }}>
          <Chip x={18} y={52} w={100} h={34} label="api #1" sub="healthy" align="left" variant="box" hatch="blue" hatchOpacity={0.25} hatches={ids} labelClass={s.labelBold} />
          <Chip x={128} y={52} w={100} h={34} label="api #3" sub="healthy" align="left" variant="box" hatch="blue" hatchOpacity={0.25} hatches={ids} labelClass={s.labelBold} />
          <Chip x={338} y={52} w={100} h={34} label="api #2" sub="healthy" align="left" variant="box" hatch="blue" hatchOpacity={0.25} hatches={ids} labelClass={s.labelBold} />
          <text x={18} y={162} className={s.tiny}>
            no volumes
          </text>
          <text x={338} y={162} className={s.tiny}>
            no volumes
          </text>
        </g>

        {/* B — db pinned to vps-2, attached to its volume */}
        <g className={s.fade} style={{ opacity: is(1) ? 1 : 0 }}>
          <Chip x={18} y={52} w={100} h={34} label="api #1" sub="healthy" align="left" variant="box" hatch="blue" hatchOpacity={0.25} hatches={ids} labelClass={s.labelBold} />
          <Chip x={128} y={52} w={100} h={34} label="api #2" sub="healthy" align="left" variant="box" hatch="blue" hatchOpacity={0.25} hatches={ids} labelClass={s.labelBold} />
          <text x={18} y={162} className={s.tiny}>
            no volumes
          </text>
          <line x1={393} y1={88} x2={393} y2={108} className={s.wireBlue} />
          <Cylinder x={338} y={104} w={150} label="⛁ db-data" hatches={ids} hatch={null} />
          <rect x={456} y={56} width={166} height={24} className={s.panel} />
          <text x={464} y={72} className={s.label}>
            <tspan className={s.mutedText}>x-machines:</tspan>
            {'\u00A0'}vps-2
          </text>
        </g>

        {/* db itself: on vps-2 in B, slides over to vps-1 in C */}
        <g
          className={s.fade}
          style={{
            opacity: is(0) ? 0 : 1,
            transform: is(2) ? 'translate(-220px, 0px)' : 'translate(0px, 0px)',
            transition: reduced
              ? 'opacity 0.35s ease'
              : 'transform 0.5s ease, opacity 0.35s ease',
          }}
        >
          <rect
            x={338}
            y={52}
            width={110}
            height={34}
            className={s.box}
            style={{ stroke: is(2) ? 'var(--orange)' : undefined, transition: 'stroke 0.5s ease' }}
          />
          <rect
            x={339}
            y={53}
            width={108}
            height={32}
            fill={hatchUrl(ids, 'blue')}
            opacity={is(2) ? 0 : 0.25}
            className={s.fade}
          />
          <rect
            x={339}
            y={53}
            width={108}
            height={32}
            fill={hatchUrl(ids, 'orange')}
            opacity={is(2) ? 0.3 : 0}
            className={is(2) ? s.pulse : undefined}
          />
          <text x={346} y={67} className={s.labelBold}>
            db
          </text>
          <text x={346} y={80} className={s.tiny} style={is(2) ? { fill: 'var(--orange)' } : undefined}>
            {is(2) ? 'stuck here' : '1/1 running'}
          </text>
        </g>

        {/* C — no pin: db and its volume land on the small machine and stay */}
        <g className={s.fade} style={{ opacity: is(2) ? 1 : 0 }}>
          <Chip x={18} y={52} w={100} h={34} label="api #1" sub="healthy" align="left" variant="box" hatch="blue" hatchOpacity={0.25} hatches={ids} labelClass={s.labelBold} />
          <line x1={173} y1={88} x2={173} y2={108} className={s.wireActive} />
          <Cylinder x={98} y={104} w={150} label="⛁ db-data" hatches={ids} hatch={null} />
          <Cylinder x={338} y={104} w={170} label="(the disk you meant)" dashed labelMuted hatches={ids} hatch={null} />
          <text x={516} y={122} className={s.tiny}>
            unused
          </text>
          <text x={18} y={166} className={s.tiny} style={{ fill: 'var(--orange)' }}>
            first pick, then final
          </text>
        </g>

        {/* Compose snippet, per scenario */}
        <rect x={8} y={190} width={624} height={96} className={s.panel} />
        <text x={620} y={206} textAnchor="end" className={s.tiny}>
          compose.yaml
        </text>

        <g className={s.fade} style={{ opacity: is(0) ? 1 : 0 }}>
          <Snip x={18} y={206} segs={[['api:', s.mutedText]]} />
          <Snip x={18} y={222} segs={[[IND + 'deploy:', s.mutedText]]} />
          <Snip x={18} y={238} segs={[[IND4 + 'replicas:', s.mutedText], ['\u00A03']]} />
          <text x={270} y={238} className={s.label}>
            <tspan className={s.mutedText}>stateless — replicas land on any machine</tspan>
          </text>
        </g>

        <g className={s.fade} style={{ opacity: is(1) ? 1 : 0 }}>
          <Snip x={18} y={206} segs={[['db:', s.mutedText]]} />
          <Snip x={18} y={222} segs={[[IND + 'image:', s.mutedText], ['\u00A0postgres:18']]} />
          <Snip
            x={18}
            y={238}
            segs={[[IND + 'volumes:', s.mutedText], ['\u00A0[db-data:/var/lib/postgresql]']]}
          />
          <Snip x={18} y={254} segs={[[IND + 'x-machines: vps-2', s.orangeText]]} />
          <text x={270} y={254} className={s.label}>
            <tspan className={s.mutedText}>pin keeps the container next to its volume</tspan>
          </text>
        </g>

        <g className={s.fade} style={{ opacity: is(2) ? 1 : 0 }}>
          <Snip x={18} y={206} segs={[['db:', s.mutedText]]} />
          <Snip x={18} y={222} segs={[[IND + 'image:', s.mutedText], ['\u00A0postgres:18']]} />
          <Snip
            x={18}
            y={238}
            segs={[[IND + 'volumes:', s.mutedText], ['\u00A0[db-data:/var/lib/postgresql]']]}
          />
          <text x={270} y={254} className={s.label} style={{ fill: 'var(--red)' }}>
            no pin → wherever the first deploy lands
          </text>
        </g>
      </svg>
      <StepCaption
        label={`${LETTERS[scenario]} · ${SCENARIOS[scenario].label}`}
        text={SCENARIOS[scenario].explanation}
        minHeight="4.6em"
      />
    </Figure>
  )
}
