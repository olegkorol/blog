'use client'

/*
 * Three repos deploy into one Uncloud cluster. Unprefixed service and volume
 * names are global, so the second `web` silently replaces the first and two
 * repos end up sharing one `db-data` directory. Prefixing everything per repo
 * makes all five services coexist.
 *
 * Timeline: shop deploys (clean), blog's `web` collides and replaces shop's,
 * crm's `db` collides and shares shop's `db-data` volume — then the diagram
 * auto-switches to the prefixed names, where everything coexists in blue.
 */
import { useEffect, useRef, useState } from 'react'
import {
  Box,
  Chip,
  Figure,
  Hatches,
  StepCaption,
  ToggleGroup,
  Wire,
  hatchUrl,
  styles as s,
  useHatchIds,
  useLoop,
} from '../diagram'

const LOOP_MS = 7000

/** Collision timeline (ms on the useLoop clock), unprefixed mode only. */
const T = {
  shopFrom: 0,
  shopTo: 1600,
  shopWeb: 500,
  shopDb: 1000,
  shopVol: 1200,
  shopRoute: 1500,

  blogFrom: 1700,
  blogTo: 3300,
  blogIn: 2000,
  webFlashFrom: 2300,
  webReplaced: 2900,
  blogRoute: 3100,

  crmFrom: 3400,
  crmTo: 6000,
  crmApi: 3900,
  crmDbIn: 4400,
  dbFlashFrom: 4600,
  dbReplaced: 5200,
  volShared: 5400,
  crmRoute: 5700,
}

const REPOS = [
  { key: 'shop', y: 8, svc: ['web', 'db'], vol: 'db-data', host: 'shop.example.com', from: T.shopFrom, to: T.shopTo },
  { key: 'blog', y: 116, svc: ['web'], vol: null, host: 'blog.example.com', from: T.blogFrom, to: T.blogTo },
  { key: 'crm', y: 224, svc: ['api', 'db'], vol: 'db-data', host: 'crm.example.com', from: T.crmFrom, to: T.crmTo },
] as const

const PREFIXED_SERVICES = ['shop-web', 'shop-db', 'blog-web', 'crm-api', 'crm-db']
const PREFIXED_VOLUMES = ['shop-db-data', 'crm-db-data']
const PREFIXED_ROUTES = ['shop.example.com → shop-web', 'blog.example.com → blog-web', 'crm.example.com → crm-api']

type ChipState = 'steady' | 'new' | 'flash'

/** Kit-Chip props for one collision state: steady = blue, new = dashed orange, flash = red. */
const chipState = (state: ChipState, red?: boolean) =>
  ({
    w: 156,
    h: 20,
    variant: 'box',
    align: 'left',
    pad: 7,
    dashed: state === 'new',
    stroke: state === 'flash' ? 'var(--red)' : undefined,
    hatch: state === 'steady' ? 'blue' : 'orange',
    hatchOpacity: state === 'flash' ? 0.5 : 0.3,
    pulse: state === 'flash',
    labelClass: s.label,
    labelStyle: { fill: red ? 'var(--red)' : undefined },
  }) as const

export function SharedCluster() {
  const ids = useHatchIds()
  const { t, setPlaying, seek, ref, reduced } = useLoop(LOOP_MS)
  const [mode, setMode] = useState<'plain' | 'prefixed'>('plain')
  const touched = useRef(false)

  // After the collision story has played once, switch to the clean prefixed
  // view and stop. Any click on the toggles takes over for good.
  useEffect(() => {
    if (!reduced && !touched.current && t >= LOOP_MS && mode === 'plain') {
      setMode('prefixed')
      setPlaying(false)
    }
  }, [t, reduced, mode, setPlaying])

  const pick = (m: 'plain' | 'prefixed') => {
    touched.current = true
    setMode(m)
    if (m === 'plain') {
      seek(0)
      setPlaying(true)
    } else {
      setPlaying(false)
    }
  }

  const plain = mode === 'plain'
  const inWin = (a: number, b: number) => plain && t >= a && t < b
  const at = (x: number) => plain && t >= x

  // ---- services chips ------------------------------------------------------
  const svcChips: { key: string; text: string; state: ChipState; red?: boolean }[] = []
  if (plain) {
    if (t >= T.shopWeb) svcChips.push({
      key: 'web',
      text: at(T.webReplaced) ? 'web · blog' : 'web · shop',
      state: inWin(T.webFlashFrom, T.webReplaced) ? 'flash' : t - T.shopWeb < 700 ? 'new' : 'steady',
    })
    if (t >= T.shopDb) svcChips.push({
      key: 'db',
      text: at(T.dbReplaced) ? 'db · crm' : 'db · shop',
      state: inWin(T.dbFlashFrom, T.dbReplaced) ? 'flash' : t - T.shopDb < 700 ? 'new' : 'steady',
    })
    if (t >= T.crmApi) {
      svcChips.push({ key: 'api', text: 'api · crm', state: t - T.crmApi < 700 ? 'new' : 'steady' })
    }
    if (inWin(T.blogIn, T.webReplaced)) {
      svcChips.push({ key: 'in-web', text: 'web · blog (new)', state: 'new' })
    }
    if (inWin(T.crmDbIn, T.dbReplaced)) {
      svcChips.push({ key: 'in-db', text: 'db · crm (new)', state: 'new' })
    }
  } else {
    for (const p of PREFIXED_SERVICES) svcChips.push({ key: p, text: p, state: 'steady' })
  }

  const volChips: { key: string; text: string; state: ChipState; red?: boolean }[] = []
  if (plain) {
    if (t >= T.shopVol) {
      volChips.push({
        key: 'db-data',
        text: at(T.volShared) ? 'db-data · shared!' : 'db-data · shop',
        state: at(T.volShared) ? 'flash' : t - T.shopVol < 700 ? 'new' : 'steady',
        red: at(T.volShared),
      })
    }
  } else {
    for (const v of PREFIXED_VOLUMES) volChips.push({ key: v, text: v, state: 'steady' })
  }

  // ---- caddy routes --------------------------------------------------------
  const routes: { born: number; text: string; red?: boolean }[] = plain
    ? [
        {
          born: T.shopRoute,
          text: at(T.webReplaced) ? 'shop.example.com → web (now blog!)' : 'shop.example.com → web',
          red: at(T.webReplaced),
        },
        { born: T.blogRoute, text: 'blog.example.com → web' },
        { born: T.crmRoute, text: 'crm.example.com → api' },
      ]
    : PREFIXED_ROUTES.map((text) => ({ born: 0, text }))

  // ---- status line ---------------------------------------------------------
  const status: string = plain
    ? t < T.blogFrom
      ? 'shop deploys first: `web`, `db` and volume `db-data` register unchanged — the cluster is empty, so nothing collides yet.'
      : t < T.crmFrom
        ? 'blog deployed `web`: same name, so Uncloud treats it as an update and replaces shop’s web. shop.example.com now dangles on blog’s container.'
        : 'crm’s `db` replaces shop’s db and mounts the same `db-data` volume: two apps, one database directory.'
    : 'Prefix every service, volume and hostname per repo. Read the plan `uc deploy` prints before confirming: it should only list your repo’s services.'

  const svcCount = plain
    ? [T.shopWeb, T.shopDb, T.crmApi].filter((b) => t >= b).length +
      (inWin(T.blogIn, T.webReplaced) ? 1 : 0) +
      (inWin(T.crmDbIn, T.dbReplaced) ? 1 : 0)
    : PREFIXED_SERVICES.length

  return (
    <div ref={ref}>
      <Figure
        title="Three repos, one cluster"
        subtitle="Uncloud has no namespaces: names are global."
        readoutLabel="services"
        readout={svcCount}
        controls={
          <ToggleGroup
            value={mode}
            options={[
              { label: 'Unprefixed names', value: 'plain' },
              { label: 'Prefixed names', value: 'prefixed' },
            ]}
            onChange={pick}
            hint="Auto-switches to prefixed names after one pass."
          />
        }
        caption={
          <>
            Uncloud keeps one flat namespace per cluster: services, volumes and Caddy hostnames all land in it. Two
            repos that both define <code>web</code> don’t fail — the second silently updates the first.
          </>
        }
      >
        <svg
          viewBox="0 0 640 336"
          className={s.svg}
          role="img"
          aria-label="Three repos deploying into one Uncloud cluster: unprefixed names collide and replace each other, prefixed names coexist"
        >
          <Hatches ids={ids} />

          {/* Left: the three repos */}
          {REPOS.map((r) => {
            const act = inWin(r.from, r.to)
            const dn = plain ? t >= r.to : true
            const hostY = r.vol ? r.y + 80 : r.y + 66
            return (
              <g key={r.key}>
                <Box
                  x={8}
                  y={r.y}
                  w={182}
                  h={96}
                  title={r.key}
                  sub="compose.yml"
                  ticks
                  fill={act ? hatchUrl(ids, 'orange') : dn ? hatchUrl(ids, 'blue') : undefined}
                  fillOpacity={act ? 0.3 : 0.18}
                />
                <text
                  x={16}
                  y={r.y + 52}
                  className={`${s.small} ${act ? s.orangeText : ''}`}
                >
                  svc  {r.svc.map((n) => (plain ? n : `${r.key}-${n}`)).join(' · ')}
                </text>
                {r.vol && (
                  <text x={16} y={r.y + 66} className={`${s.small} ${s.mutedText}`}>
                    vol  {plain ? r.vol : `${r.key}-${r.vol}`}
                  </text>
                )}
                <text x={16} y={hostY} className={`${s.small} ${s.mutedText}`}>
                  {r.host}
                </text>
              </g>
            )
          })}

          {/* Wires: uc deploy */}
          {REPOS.map((r) => {
            const act = inWin(r.from, r.to)
            const dn = plain ? t >= r.to : true
            const my = r.y + 48
            return (
              <Wire
                key={r.key}
                x1={190}
                y1={my}
                x2={266}
                y2={my}
                label="uc deploy"
                labelDy={-8}
                state={act ? 'active' : dn ? 'done' : 'idle'}
              />
            )
          })}

          {/* Right: the shared cluster */}
          <Box x={266} y={8} w={366} h={322} title="CLUSTER · ONE FLAT NAMESPACE" ticks />

          {/* SERVICES */}
          <rect x={280} y={44} width={338} height={126} className={s.panel} />
          <text x={290} y={60} className={s.tiny}>
            services
          </text>
          {svcChips.map((c, i) => (
            <Chip
              key={c.key}
              x={290 + (i % 2) * 164}
              y={68 + Math.floor(i / 2) * 24}
              label={c.text}
              hatches={ids}
              {...chipState(c.state, c.red)}
            />
          ))}

          {/* VOLUMES */}
          <rect x={280} y={178} width={338} height={66} className={s.panel} />
          <text x={290} y={194} className={s.tiny}>
            volumes
          </text>
          {volChips.map((c, i) => (
            <Chip
              key={c.key}
              x={290 + (i % 2) * 164}
              y={202 + Math.floor(i / 2) * 24}
              label={c.text}
              hatches={ids}
              {...chipState(c.state, c.red)}
            />
          ))}

          {/* CADDY */}
          <rect x={280} y={252} width={338} height={78} className={s.panel} />
          <text x={290} y={268} className={s.tiny}>
            caddy
          </text>
          {routes.map((rt, i) => {
            if (plain && t < rt.born) return null
            return (
              <text
                key={rt.text}
                x={290}
                y={286 + i * 18}
                className={s.label}
                style={{ fill: rt.red ? 'var(--red)' : plain ? undefined : 'var(--blue)' }}
              >
                {rt.text}
              </text>
            )
          })}
        </svg>
        <StepCaption
          label={plain ? 'UNPREFIXED' : 'PREFIXED'}
          labelColor={plain ? undefined : 'var(--blue)'}
          text={status}
        />
      </Figure>
    </div>
  )
}
