import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight,
  BookOpen,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Compass,
  Download,
  House,
  HousePlus,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
  TramFront,
  Percent,
  X,
  Radio,
  CalendarDays,
  ChartBar,
} from 'lucide-react'
import type { FeatureCollection } from 'geojson'
import { defaults, type Scenario, type Params } from './model'
import {
  loadJSON,
  localData,
  keyOf,
  costRows,
  evaluate,
  n,
  signed,
  sum,
  scenarios,
  type Area,
  type CostMode,
  type Layer,
  type Local,
  type Results,
} from './data'
import type { Dataset } from './national'
import { Rankings } from './Rankings'
import { ImpactMap } from './Map'
import { Assumptions, Detail, Methods, Validation } from './Panels'
import { Exports } from './Export'
import './style.css'
import './rankings.css'

const StatePicker = lazy(() => import('./Live').then((m) => ({ default: m.StatePicker })))
const names = {
  baseline: 'Baseline',
  adu: 'Accessory dwelling units',
  tod: 'Transit-oriented density',
  fees: '50% fee reduction',
}
const icons = { baseline: House, adu: HousePlus, tod: TramFront, fees: Percent }
const nav = [
  ['explore', 'Explorer', Compass],
  ['counties', 'County rankings', ChartBar],
  ['validation', 'Baseline check', ChartNoAxesCombined],
  ['methods', 'Data & methods', BookOpen],
] as const
type Page = (typeof nav)[number][0]
type Overlay = 'inputs' | 'download' | 'help' | 'live' | null

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    document.body.classList.add('locked')
    return () => {
      d.close()
      document.body.classList.remove('locked')
    }
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-label={title}
    >
      <div>
        <div className="modal-top">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </dialog>
  )
}

function Comparison({
  results,
  scenario,
  choose,
  help,
  subtitle,
}: {
  results: Results
  scenario: Scenario
  choose: (s: Scenario) => void
  help: () => void
  subtitle: string
}) {
  const [extra, setExtra] = useState(false)
  const scale = Math.max(
    ...scenarios.map((k) => Math.abs(extra ? (results[k]?.deltaHigh ?? 0) : (results[k]?.high ?? 0))),
    1,
  )
  const min = Math.min(
    0,
    ...scenarios.map((k) => (extra ? (results[k]?.deltaLow ?? 0) : (results[k]?.low ?? 0))),
  )
  const pos = (x: number) => (100 * (x - min)) / (scale - min) + '%'
  return (
    <section className="panel compare">
      <div className="flex items-center justify-between gap-3">
        <h2>Compare scenarios</h2>
        <button className="icon" aria-label="How to read this comparison" onClick={help}>
          <CircleHelp size={18} />
        </button>
      </div>
      <p className="muted">{subtitle} · 5-year change in housing stock</p>
      <div className="seg">
        <button aria-pressed={!extra} onClick={() => setExtra(false)}>
          Net new homes
        </button>
        <button aria-pressed={extra} onClick={() => setExtra(true)}>
          Above baseline
        </button>
      </div>
      <div className="rows">
        {scenarios.map((k) => {
          const r = results[k],
            Icon = icons[k]
          const v = (extra ? r?.delta : r?.net) ?? 0,
            lo = (extra ? r?.deltaLow : r?.low) ?? 0,
            hi = (extra ? r?.deltaHigh : r?.high) ?? 0
          return (
            <button
              className={'scenario ' + k}
              key={k}
              aria-pressed={k === scenario}
              data-scenario={k}
              onClick={() => choose(k)}
            >
              <span className="badge">
                <Icon size={19} />
              </span>
              <span className="row-body">
                <span className="row-title">
                  <strong>{names[k]}</strong>
                  <b
                    title={
                      r
                        ? extra
                          ? 'Additional homes compared with current rules'
                          : 'Construction minus losses plus this policy’s gain'
                        : 'Missing evidence'
                    }
                  >
                    {r ? signed(v) : '—'}
                  </b>
                </span>
                {r ? (
                  <>
                    <span className="measure">
                      <span
                        className="spread"
                        style={{ left: pos(lo), width: ((hi - lo) / (scale - min)) * 100 + '%' }}
                      />
                      <i style={{ left: pos(v) }} />
                    </span>
                    <span className="row-sub">
                      <span>
                        {extra && k === 'baseline' ? 'Reference' : n(lo) + ' to ' + n(hi)}
                        {r.covered < r.total ? ' · ' + r.covered + '/' + r.total + ' counties' : ''}
                      </span>
                      <em>
                        {k === 'baseline'
                          ? extra
                            ? signed(r.net) + ' net'
                            : 'Current rules'
                          : extra
                            ? signed(r.net) + ' net'
                            : signed(r.delta) + ' vs. baseline'}
                      </em>
                    </span>
                  </>
                ) : (
                  <span className="row-sub">Insufficient local data</span>
                )}
              </span>
            </button>
          )
        })}
      </div>
      <div className="key">
        <span>
          <i className="key-dot" />
          Model estimate
        </span>
        <span>
          <i className="key-range" />
          Sensitivity range
        </span>
      </div>
    </section>
  )
}

function App({
  data,
  keyRef,
  setData,
  pennsylvania,
}: {
  data: Dataset
  keyRef: { current: string }
  setData: (d: Dataset) => void
  pennsylvania: () => void
}) {
  const [page, setPage] = useState<Page>(
    location.hash === '#counties' || document.documentElement.dataset.start === 'counties'
      ? 'counties'
      : 'explore',
  )
  const [modal, open] = useState<Overlay>(null)
  const [s, choose] = useState<Scenario>('adu')
  const [p, update] = useState<Params>(defaults)
  const [mode, setMode] = useState<CostMode>('team')
  const [countyId, setCounty] = useState('')
  const [localId, setLocalId] = useState('')
  const [layer, setLayer] = useState<Layer>('homes')
  const [local, setLocal] = useState<Local | null>(null)
  const [offline, setOffline] = useState(false)
  const [shape, setShape] = useState<FeatureCollection | null>(null)
  const [context, setContext] = useState<FeatureCollection | null>(null)
  const rows = useMemo(() => costRows(data.counties, mode), [mode, data])
  // Recompute from the current config even before regenerating the Python reference.
  const statewide = useMemo(() => evaluate(rows, p), [rows, p])
  const county = rows.find((r) => r.fips === countyId) ?? null
  const localNow = local?.county === countyId ? local : null
  const selected =
    (localNow && [...localNow.tracts, ...localNow.places].find((r) => keyOf(r) === localId)) || null
  const active = selected || county
  const results = useMemo(() => (active ? evaluate([active], p) : statewide), [active, p, statewide])
  const customized = Object.keys(p).some((k) => p[k] !== defaults[k]) || mode !== 'team'
  const title = active?.name ?? data.name
  const mapLocal = localNow && !['error', 'cost'].includes(layer)
  const goto = (to: Page) => {
    if (to === 'counties') {
      if (s === 'baseline') choose('adu')
      if (layer !== 'rate' && layer !== 'homes') setLayer('homes')
      setCounty('')
      setLocalId('')
    }
    setPage(to)
    open(null)
    window.scrollTo(0, 0)
  }
  const selectScenario = (key: Scenario) => {
    choose(key)
    if (!['rate', 'homes'].includes(layer)) setLayer('homes')
  }
  const focus = (r: Area | null) => {
    if (r?.geoid) setLocalId(r.geoid)
    else {
      setCounty(r?.fips ?? '')
      setLocalId('')
      if (['cost', 'error'].includes(layer)) setLayer('homes')
    }
  }
  function reset() {
    update(defaults)
    setMode('team')
  }
  useEffect(() => {
    if (data.live) {
      setShape(data.shape ?? null)
      setContext(null)
      return
    }
    loadJSON<FeatureCollection>('pa-counties.json')
      .then(setShape)
      .catch(() => setShape(null))
    loadJSON<FeatureCollection>('pa-context.json')
      .then(setContext)
      .catch(() => setContext(null))
  }, [data])
  useEffect(() => {
    setLocal(null)
    setOffline(false)
    if (!county) return
    const request = new AbortController()
    ;(data.local ? data.local(county, request.signal) : localData(county, request.signal))
      .then((d) => {
        if (!request.signal.aborted) setLocal(d)
      })
      .catch(() => {
        if (!request.signal.aborted) setOffline(true)
      })
    return () => request.abort()
  }, [county, data])
  const showMap = page === 'explore'
  const stateResult = statewide[s]
  return (
    <>
      <header>
        <div className="shell topbar">
          <button
            className="brand"
            onClick={() => {
              goto('explore')
              focus(null)
            }}
          >
            <img src="./mark.svg" alt="" />
            Data Dwellers
          </button>
          <nav>
            {nav.map(([id, label, Icon]) => (
              <button key={id} aria-current={id === page ? 'page' : undefined} onClick={() => goto(id)}>
                <Icon size={17} />
                {label}
              </button>
            ))}
          </nav>
          <button className="btn primary export" onClick={() => open('download')}>
            <Download /> Export <span>report</span>
          </button>
        </div>
      </header>
      <main className="shell">
        {page === 'counties' ? (
          <Rankings
            place={data.name}
            rows={rows}
            results={statewide}
            p={p}
            s={s === 'baseline' ? 'adu' : s}
            shape={shape}
            context={context}
            layer={layer === 'rate' ? 'rate' : 'homes'}
            setLayer={setLayer}
            choose={selectScenario}
            openCounty={(r) => {
              focus(r)
              goto('explore')
            }}
            edit={() => open('inputs')}
            reset={reset}
            custom={customized}
            methods={() => goto('methods')}
          />
        ) : showMap ? (
          <>
            <div className="hero">
              <div>
                <h1>Housing policy explorer</h1>
                <div className="subline">
                  <button onClick={() => open('live')} title="Choose any state">
                    <MapPin /> {data.name} <ChevronDown size={14} />
                  </button>
                  <span />
                  <CalendarDays /> 5-year outlook <span />
                  <button
                    className="stock"
                    title="View Census sources and limitations"
                    onClick={() => goto('methods')}
                  >
                    {n(sum(rows, (r) => r.units))} homes in ACS 2019–23
                  </button>
                </div>
              </div>
              <div className="tools">
                <label className="btn select-btn">
                  <select
                    aria-label="County"
                    value={countyId}
                    onChange={(e) => focus(rows.find((r) => r.fips === e.target.value) ?? null)}
                  >
                    <option value="">All {rows.length} counties</option>
                    {rows.map((r) => (
                      <option key={r.fips} value={r.fips}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown />
                </label>
                <button
                  className={'btn adjust ' + (customized ? 'changed' : '')}
                  onClick={() => open('inputs')}
                >
                  <SlidersHorizontal />
                  {customized ? 'Custom assumptions' : 'Adjust assumptions'}
                </button>
                {customized && (
                  <button
                    className="btn"
                    title="Reset all assumptions"
                    aria-label="Reset all assumptions"
                    onClick={reset}
                  >
                    <RotateCcw />
                  </button>
                )}
              </div>
            </div>
            {county && (
              <div className="banner">
                <span>
                  <button className="link" onClick={() => focus(null)}>
                    {data.name}
                  </button>{' '}
                  <ChevronRight />
                  {county.name}{' '}
                  {offline
                    ? data.live
                      ? ' · Local Census data unavailable. Check your connection and retry.'
                      : ' · Local data unavailable. Run make data to rebuild.'
                    : !localNow
                      ? ' · Loading local data…'
                      : ''}
                </span>
                {localNow && (
                  <select
                    className="field"
                    value={localId}
                    aria-label="Tract or county subdivision"
                    onChange={(e) => setLocalId(e.target.value)}
                  >
                    <option value="">Whole county</option>
                    <optgroup label="County subdivisions">
                      {localNow.places.map((r) => (
                        <option value={r.geoid} key={r.geoid}>
                          {r.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Census tracts">
                      {localNow.tracts.map((r) => (
                        <option value={r.geoid} key={r.geoid}>
                          {r.name}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                )}
                <span>
                  <span>
                    Statewide {names[s]} · <b>{signed(stateResult?.net)} net</b> ({n(stateResult?.low)} to{' '}
                    {n(stateResult?.high)})
                  </span>
                  {s !== 'baseline' && stateResult && (
                    <span>
                      · <b>{signed(stateResult.delta)} above baseline</b> ({n(stateResult.deltaLow)} to{' '}
                      {n(stateResult.deltaHigh)})
                      {stateResult.covered < stateResult.total ? ' in covered counties' : ''}
                    </span>
                  )}
                </span>
              </div>
            )}
            {selected && (
              <p className="notice">
                {selected.unavailable
                  ? 'Estimate withheld. Missing or insufficient ' + selected.missing?.join(', ') + '.'
                  : (selected.geoid?.length === 10
                      ? 'County subdivision uses county transit coverage. Map shows tracts.'
                      : 'Tract estimates can be noisy.') +
                    ' Local views use county costs and do not replace the statewide model.'}
              </p>
            )}
            {p.aduSqft < 600 && (
              <p className="notice">
                Exploratory ADU size below the 600 sq ft benchmark.{' '}
                <button className="link" onClick={reset}>
                  Restore the benchmark
                </button>
              </p>
            )}
            {data.notes?.map((note) => (
              <p className="notice" key={note}>
                {note}
              </p>
            ))}
            {!data.live && !county && (
              <div className="invite">
                <span>
                  Showing Pennsylvania, the saved example that needs no key. Enter a free Census API key to run
                  every scenario, map, ranking and PDF brief for your own state.
                </span>{' '}
                <button className="btn primary" onClick={() => open('live')}>
                  <MapPin /> Choose your state
                </button>
              </div>
            )}
            {data.live && !county && (
              <p className="notice">
                Live Census estimates for {data.name}. Pennsylvania is the saved, tested benchmark; live
                results can change when Census revises a release.
              </p>
            )}
            <div className="dashboard">
              <Comparison
                results={results}
                scenario={s}
                choose={selectScenario}
                help={() => open('help')}
                subtitle={title}
              />
              <ImpactMap
                methods={() => goto('methods')}
                rows={mapLocal ? localNow!.tracts : rows}
                geo={mapLocal ? localNow!.geometry : shape}
                context={context}
                scenario={s}
                p={p}
                layer={layer}
                setLayer={setLayer}
                focus={focus}
                selected={selected}
                county={county}
                tracts={!!mapLocal}
                title={mapLocal ? county!.name : data.name}
              />
            </div>
            {mapLocal && (
              <details className="panel mt-4 px-5 py-3 text-sm">
                <summary className="font-semibold">
                  Why don’t tract estimates add up to the county total?
                </summary>
                <p>
                  The county model uses the whole county. Each tract runs separately using local counts. A
                  station across a tract boundary can be close to a home and still fall outside the tract’s
                  calculation. We withhold estimates where key inputs are missing. Use counties for statewide
                  totals and tracts to explore local conditions.
                </p>
              </details>
            )}
            <Detail
              update={update}
              p={p}
              rows={active ? [active] : rows}
              s={s}
              results={results}
              edit={() => open('inputs')}
              methods={() => goto('methods')}
            />
          </>
        ) : page === 'methods' ? (
          <Methods data={data} live={() => open('live')} />
        ) : (
          <Validation
            rows={rows}
            p={p}
            select={(r) => {
              focus(r)
              goto('explore')
            }}
          />
        )}
      </main>
      <footer className="shell">
        <span>Data Dwellers · Housing Data and Technology Innovation Challenge</span>
        <div className="flex gap-5">
          <button onClick={() => open('live')}>
            <Radio /> Any state
          </button>
          <button onClick={() => goto('methods')}>
            Sources &amp; limitations <ArrowUpRight />
          </button>
        </div>
      </footer>
      {modal && (
        <Modal
          title={
            {
              inputs: 'Adjust assumptions',
              download: 'Export report',
              help: 'Reading the comparison',
              live: 'Choose a state',
            }[modal]
          }
          close={() => open(null)}
        >
          {modal === 'inputs' ? (
            <Assumptions
              p={p}
              s={s}
              set={update}
              mode={mode}
              setMode={setMode}
              results={results}
              reset={reset}
              close={() => open(null)}
            />
          ) : modal === 'download' ? (
            <Exports
              data={data}
              rows={rows}
              active={active}
              county={county}
              local={localNow}
              scenario={s}
              p={p}
              mode={mode}
              layer={layer}
              state={statewide}
              results={results}
              map={showMap || page === 'counties'}
              shape={shape}
            />
          ) : modal === 'live' ? (
            <Suspense fallback={<p>Loading…</p>}>
              <StatePicker
                current={data.code}
                keyRef={keyRef}
                load={(d) => {
                  open(null)
                  setData(d)
                }}
                pennsylvania={() => {
                  open(null)
                  pennsylvania()
                }}
              />
            </Suspense>
          ) : (
            <div className="prose">
              <h3>Read each row as a separate choice</h3>
              <p>
                The baseline projects five years of new homes, scaled to Census population estimates where
                residents grew, minus American Housing Survey losses. The other rows add the
                estimated effect of one policy. Adding policies together could count the same home twice.
              </p>
              <h3>Dots and bands</h3>
              <p>
                Each dot marks the estimate at your settings. The band shows the range when we vary one input
                at a time. Reforms hold baseline growth fixed. These are sensitivity tests, not probabilities.
              </p>
              <h3>Comparing areas</h3>
              <p>
                County results sum to {data.name} before rounding. The transit estimate adds effects only
                where the source has records. A dash means evidence is missing. Explore a row to inspect its
                calculations and assumptions.
              </p>
              <details className="expand">
                <summary>Why can a reform’s range look narrower?</summary>
                <p>
                  The baseline range changes future losses. A reform’s range tests only that reform, with the
                  current baseline held still. Compare policy effects using Above baseline.
                </p>
              </details>
              <details className="expand">
                <summary>Where do the numbers come from?</summary>
                <p>
                  Recent Census construction and housing stock anchor all scenarios. Open a row for its
                  arithmetic. Use Adjust assumptions to see each input’s source and test it yourself.
                </p>
              </details>
              <button className="btn" onClick={() => goto('methods')}>
                Data &amp; methods <ArrowUpRight />
              </button>
            </div>
          )}
        </Modal>
      )}
    </>
  )
}
function Root({ snapshot }: { snapshot: Dataset }) {
  const [data, setData] = useState<Dataset>(snapshot)
  const keyRef = useRef('')
  useEffect(() => {
    document.title = data.name + ' Housing Policy Explorer | Data Dwellers'
  }, [data])
  return <App key={data.code} data={data} keyRef={keyRef} setData={setData} pennsylvania={() => setData(snapshot)} />
}
const root = createRoot(document.getElementById('root')!)
loadJSON<Omit<Dataset, 'code' | 'name' | 'live'>>('pa.json')
  .then((pa) => {
    if (pa.counties?.length !== 67) throw Error('Incomplete snapshot')
    root.render(<Root snapshot={{ ...pa, code: '42', name: 'Pennsylvania', live: false }} />)
  })
  .catch(() =>
    root.render(
      <main className="shell">
        <h1>Housing data unavailable</h1>
        <p>Retry the Pennsylvania snapshot. For local setup, run make data first.</p>
        <button className="btn" onClick={() => location.reload()}>
          Retry
        </button>
      </main>,
    ),
  )
