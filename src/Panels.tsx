import { useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  ChevronRight,
  ExternalLink,
  Info,
  Lightbulb,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import { backtest, constants, defaults, specs, type Params, type Scenario, type Result } from './model'
import {
  costModeNames,
  costNames,
  descriptions,
  full,
  inspect,
  limits,
  money,
  n,
  paramValue,
  pct,
  scenarios,
  short,
  signed,
  sum,
  type Area,
  type CostMode,
  type PA,
  type Results,
} from './data'

export function Assumptions({
  p,
  s,
  set,
  mode,
  setMode,
  results,
  reset,
  close,
}: {
  p: Params
  s: Scenario
  set: (x: Params) => void
  mode: CostMode
  setMode: (m: CostMode) => void
  results: Results
  reset: () => void
  close: () => void
}) {
  const [tab, change] = useState(s)
  const r = results[tab]
  // These shortcuts move existing controls. No extra effect is assumed for a label.
  const examples: Record<Scenario, [string, string][]> = {
    baseline: [],
    adu: [['subsidy', 'Offer a $25,000 grant per ADU']],
    tod: [
      ['todExtra', 'Allow four homes per redeveloped lot'],
      ['todMiles', 'Extend the radius to one mile'],
    ],
    fees: [
      ['hardScale', 'Raise permit-based construction costs by 25%'],
      ['softCost', 'Add $50,000 in other costs per unit'],
    ],
  }
  const priority = ['uptake', 'costSqft', 'rate', 'subsidy', 'todRedev', 'hardScale', 'capRate']
  const keys = Object.keys(specs)
    .filter((k) => specs[k].scope === tab)
    .sort(
      (a, b) =>
        (priority.includes(a) ? priority.indexOf(a) : 99) - (priority.includes(b) ? priority.indexOf(b) : 99),
    )
  return (
    <>
      <div className="tabs">
        {scenarios.map((k) => (
          <button key={k} aria-pressed={tab === k} onClick={() => change(k)}>
            {short[k]}
          </button>
        ))}
      </div>
      <div className="preview" aria-live="polite">
        <div>
          <strong>{signed(r?.net)}</strong> net homes
          <br />
          <small>
            {n(r?.low)} to {n(r?.high)}
          </small>
        </div>
        <div>
          {tab === 'baseline' ? 'Current rules' : signed(r?.delta) + ' vs. baseline'}
          {r && r.covered < r.total && <div>{r.covered} counties covered</div>}
        </div>
      </div>
      <p className="muted mb-4">
        Changes apply immediately. Open any assumption for its source and rationale. Ranges vary one input at
        a time.
      </p>
      {examples[tab].length > 0 && (
        <details className="expand mb-3">
          <summary>Try illustrative changes</summary>
          <p>
            Each option sets an input to the high end of its test range. Clear the option to restore that
            input’s default.
          </p>
          {examples[tab].map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 py-2">
              <input
                type="checkbox"
                checked={p[key] === specs[key].high}
                onChange={(e) => set({ ...p, [key]: e.target.checked ? specs[key].high : defaults[key] })}
              />
              {label}
            </label>
          ))}
        </details>
      )}
      {tab === 'fees' && (
        <label>
          Permit cost fallback
          <select
            aria-label="Permit cost fallback"
            className="field mt-2 w-full"
            value={mode}
            onChange={(e) => setMode(e.target.value as CostMode)}
          >
            {Object.entries(costModeNames).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <small className="block mt-2">
            Applies to counties below the 20-unit threshold. The small-sample option keeps all types where
            there are no multifamily units.
          </small>
        </label>
      )}
      {keys.map((k) => {
        const item = specs[k],
          fixed = item.low === item.high
        return (
          <div key={k} className="control">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor={k}>{item.label}</label>
              <output htmlFor={k}>{paramValue(k, p[k])}</output>
            </div>
            {!fixed && !(k === 'aduSqft' && p.aduSqft < 600) && (
              <>
                <input
                  id={k}
                  type="range"
                  value={p[k]}
                  min={item.low}
                  max={item.high}
                  step={item.step}
                  aria-valuetext={paramValue(k, p[k])}
                  onChange={(e) => set({ ...p, [k]: +e.target.value })}
                />
                <div className="ends">
                  <span>{paramValue(k, item.low)}</span>
                  <span>{paramValue(k, item.high)}</span>
                </div>
              </>
            )}
            <details>
              <summary>
                {item.status} · {fixed ? 'Fixed benchmark' : 'Why this setting?'}
              </summary>
              <p>{item.note}</p>
              {item.source ? (
                <a href={item.source} target="_blank" rel="noreferrer">
                  Source <ArrowUpRight />
                </a>
              ) : (
                <p className="muted">No published source. This is the team’s judgment.</p>
              )}
            </details>
          </div>
        )
      })}
      {tab === 'adu' && (
        <label className="flex items-center gap-2 py-3">
          <input
            type="checkbox"
            checked={p.aduSqft === 400}
            onChange={(e) => set({ ...p, aduSqft: e.target.checked ? 400 : defaults.aduSqft })}
          />
          Explore 400 sq ft ADUs outside the benchmark
        </label>
      )}
      <div className="bottom-actions">
        <button className="btn" onClick={reset}>
          <RotateCcw />
          Reset all
        </button>
        <button className="btn primary" onClick={close}>
          View results <ChevronRight />
        </button>
      </div>
    </>
  )
}
function Drivers({ s, result, results }: { s: Scenario; result: Result; results: Results }) {
  const [more, setMore] = useState(false)
  const center = s === 'baseline' ? result.net : result.delta
  const width = Math.max(
    1,
    ...result.drivers.flatMap((d) => [Math.abs(d.high - center), Math.abs(d.low - center)]),
  )
  const rival = scenarios.filter((k) => k !== s && k !== 'baseline' && results[k])
  const cross = result.drivers.flatMap((d) =>
    rival.flatMap((k) => {
      const x = results[k]!.delta
      const end = [d.low, d.high].find(
        (v) => (center - x) * (v - x) < 0 && n(v) !== n(x) && n(center) !== n(x),
      )
      return end == null
        ? []
        : [{ key: d.key, input: end === d.low ? specs[d.key].low : specs[d.key].high, k, end }]
    }),
  )[0]
  return (
    <div>
      <h2>What moves the estimate?</h2>
      <p className="muted">Change in {s === 'baseline' ? 'net' : 'additional'} homes when one input varies</p>
      <div className="driver-head">
        <span>Fewer homes</span>
        <span>More homes</span>
      </div>
      {result.drivers.slice(0, more ? undefined : 4).map((d) => {
        const v = specs[d.key],
          lo = Math.min(0, d.low - center, d.high - center),
          hi = Math.max(0, d.low - center, d.high - center)
        return (
          <details key={d.key} className="driver">
            <summary>
              <span>{v.label}</span>
              <div className="tornado">
                <i style={{ width: (-lo / width) * 50 + '%' }} />
                <b style={{ width: (hi / width) * 50 + '%' }} />
              </div>
            </summary>
            <p>
              {paramValue(d.key, v.low)} gives {n(d.low)} homes. {paramValue(d.key, v.high)} gives {n(d.high)}
              .{' '}
              {v.source && (
                <a href={v.source} target="_blank" rel="noreferrer">
                  Source <ExternalLink />
                </a>
              )}
            </p>
          </details>
        )
      })}
      {result.drivers.length > 4 && (
        <button className="link mt-2" onClick={() => setMore(!more)}>
          {more ? 'Show fewer' : 'See all ' + result.drivers.length + ' inputs'}
        </button>
      )}
      <div className="insight">
        <Lightbulb />
        <div>
          <strong>
            {s === 'baseline'
              ? 'Checking the baseline'
              : cross
                ? 'When the ranking changes'
                : 'How stable is the ranking?'}
          </strong>
          <p>
            {s === 'baseline' ? (
              'Check the historical errors by county under Baseline check.'
            ) : cross ? (
              <>
                At {paramValue(cross.key, cross.input)} for {specs[cross.key].label}, {short[s]} would add{' '}
                {n(cross.end)} homes, moving {cross.end > results[cross.k]!.delta ? 'above' : 'below'}{' '}
                {short[cross.k]} ({n(results[cross.k]!.delta)}). Other settings stay fixed.
              </>
            ) : (
              'No crossover with the other available policies at the tested endpoints. Combined changes could give a different result.'
            )}
          </p>
        </div>
      </div>
    </div>
  )
}

export function Detail({
  s,
  p,
  rows,
  results,
  edit,
  methods,
  update,
}: {
  update: (p: Params) => void
  s: Scenario
  p: Params
  rows: Area[]
  results: Results
  edit: () => void
  methods: () => void
}) {
  const r = results[s]
  if (!r)
    return (
      <section className="panel pad">
        <h2>{full[s]} · Insufficient evidence</h2>
        <p>There is no supported result for this location. Missing inputs do not imply zero homes.</p>
        <button className="link" onClick={methods}>
          Review data coverage
        </button>
      </section>
    )
  const { one, total, details } = inspect(rows, p)
  const single = rows.length === 1
  const county = rows[0]
  const topIndex = details.reduce((best, d, i) => ((d[s] ?? 0) > (details[best][s] ?? 0) ? i : best), 0)
  const topGain = details[topIndex][s] ?? 0
  const aduSteps: [string, number][] = [
    ['Owner-occupied houses', total('owners')],
    ['With space for an ADU', total('lotOk')],
    ['With sufficient equity', details.reduce((a, b) => a + b.lotOk * (b.shareValue ?? 0), 0)],
    ['Also passing income test', total('able')],
    ['Additional ADUs', total('adu')],
  ]
  const step = (label: string, v: ReactNode) => (
    <div key={label} className="fact">
      <span>{label}</span>
      <strong>{v}</strong>
    </div>
  )
  return (
    <>
      <div className="detail-title">
        <h2>Inside the model</h2>
        <span> / </span>
        <h2 className="accent">{full[s]}</h2>
        <button className="link ml-auto" onClick={edit}>
          <SlidersHorizontal /> Inputs &amp; sources
        </button>
      </div>
      <section className="panel details-grid">
        <div className="math-side">
          <h2>How we count homes</h2>
          <p className="muted">
            {s === 'adu' && p.aduSqft < 600
              ? 'Exploratory test with one 400 sq ft ADU per eligible lot and no added parking. The benchmark requires at least 600 sq ft.'
              : descriptions[s]}
          </p>
          <div className="math-flow">
            <div>
              <small>New builds</small>
              <b>{n(total('gross'))}</b>
            </div>
            <span>−</span>
            <div>
              <small>Losses</small>
              <b>{n(total('loss'))}</b>
            </div>
            {s !== 'baseline' && (
              <>
                <span>+</span>
                <div>
                  <small>Policy gain</small>
                  <b>{n(r.delta)}</b>
                </div>
              </>
            )}
            <span>=</span>
            <div>
              <small>Net homes</small>
              <b>{n(r.net)}</b>
            </div>
          </div>
          <p className="muted">
            {pct(r.net / sum(rows, (a) => a.units))} stock change · {pct(r.low / sum(rows, (a) => a.units))}{' '}
            to {pct(r.high / sum(rows, (a) => a.units))} in sensitivity tests. Components are rounded
            separately.
          </p>
          {!single && s !== 'baseline' && r.delta > 0 && (
            <p className="muted">
              <b>{rows[topIndex].name}</b> accounts for {n(topGain)} additional homes, or{' '}
              {pct(topGain / r.delta, 1)} of the modeled gain
              {r.covered < r.total ? ' across counties with records' : ''}.
            </p>
          )}
          {s === 'adu' ? (
            <>
              <h3>Who could build an ADU?</h3>
              {aduSteps.map(([label, v]) => (
                <div key={label} className="funnel">
                  <span>{label}</span>
                  <div>
                    <i style={{ width: pct(v / Math.max(1, aduSteps[0][1])) }} />
                  </div>
                  <b>{n(v)}</b>
                </div>
              ))}
              <details className="expand">
                <summary>Financing one ADU</summary>
                {step('Construction cost', money(one.cost))}
                {step('Amount borrowed', money(one.need))}
                {step('Monthly payment', money(one.payment))}
                {step('Annual income needed', money(one.incomeNeeded))}
                {step(
                  'Minimum home value',
                  single
                    ? money(one.valueNeeded)
                    : money(Math.min(...details.map((d) => d.valueNeeded ?? Infinity))) +
                        ' – ' +
                        money(Math.max(...details.map((d) => d.valueNeeded ?? 0))),
                )}
                <p>
                  A {n(p.aduSqft)} sq ft unit at {money(p.costSqft)} per sq ft, financed at {pct(p.rate)} over{' '}
                  {p.term} years. The value threshold varies with local mortgage prevalence.
                </p>
              </details>
            </>
          ) : s === 'fees' ? (
            <>
              <h3>When does a project become feasible?</h3>
              {single && step('Cost source', costNames[county.costSource])}
              {single && step('Permit cost proxy after adjustment', money(one.hard))}
              {step('Fees before and after', money(p.feeTotal) + ' → ' + money(p.feeTotal - p.feeCut))}
              {step('Required yield', pct(p.capRate + p.spread))}
              {step('Rental opportunities', n(total('rentalPool')))}
              {single && step('Break-even monthly rent', money(one.rentOld) + ' → ' + money(one.rentNew))}
              {single && step('Share clearing the threshold', pct(one.feasOld) + ' → ' + pct(one.feasNew))}
              <p>
                Apply the increase in the share of feasible rents to a pool based on gross builds, the local
                renter share and an illustrative scale factor.{' '}
                {single
                  ? ''
                  : n(rows.filter((a) => a.costSource !== 'multifamily').length) +
                    ' counties use a cost substitute.'}
              </p>
            </>
          ) : s === 'tod' ? (
            <>
              <h3>Additional density around rail stations</h3>
              {step(
                single && county.geoid?.length === 10
                  ? 'County stations used as a proxy'
                  : 'Major station locations',
                n(sum(rows, (a) => a.stops ?? 0)),
              )}
              {step('Distance from a station', p.todMiles + ' miles')}
              {step('Extra homes per redeveloped lot', p.todExtra)}
              {step(
                'Housing lots near stations',
                n(details.reduce((a, b) => a + b.lots * (b.coverage ?? 0), 0)),
              )}
              <p>
                {pct(p.todRedev)} of these lots are assumed to redevelop.{' '}
                {r.covered < r.total && (
                  <>
                    The statewide baseline includes all counties. Only {r.covered} with transit records
                    contribute to the policy gain.
                  </>
                )}
              </p>
            </>
          ) : (
            <>
              <h3>Building, residents and losses</h3>
              {step('Housing stock in ACS 2019–23', n(sum(rows, (a) => a.units)))}
              {step('Built in 2020 or later', n(sum(rows, (a) => a.built2020)))}
              {step('Average exposure', '1.6 years')}
              {single && one.growthMethod === 'population' ? (
                <>
                  {step('Homes built per added resident', one.homesPerResident!.toFixed(2))}
                  {step('Residents added in five years', n(one.projectedResidents!))}
                </>
              ) : single ? (
                step('Growth method', 'Recent building pace')
              ) : (
                step(
                  'Counties using population growth',
                  details.filter((d) => d.growthMethod === 'population').length + ' of ' + rows.length,
                )
              )}
              {step('Yearly loss rate', pct(total('loss') / 5 / Math.max(1, sum(rows, (a) => a.units)), 2))}
              <p>
                Homes built per added resident come from recent building (divided by 1.6 years) and Census
                estimates of residents added from 2020 to 2023. They are applied to the residents Census
                estimates suggest will be added in five years. Where population fell, the model keeps the
                recent building pace. Losses use the American Housing Survey rate for the Census region,
                adjusted for the age and type of homes here.
              </p>
            </>
          )}
        </div>
        <div className="drivers">
          <Drivers key={s} s={s} result={r} results={results} />
          {!single && s !== 'baseline' && (
            <details className="expand experiment">
              <summary>Can another policy take the lead?</summary>
              <p>Try two changes together. Keep other settings fixed and compare the three gains above.</p>
              <div className="flex flex-wrap gap-2">
                <button
                  className="btn"
                  onClick={() => {
                    update({ ...p, todMiles: specs.todMiles.low, todRedev: specs.todRedev.low })
                    document.querySelector('.compare')?.scrollIntoView({ block: 'center' })
                  }}
                >
                  Test ¼ mile and 0.5% redevelopment
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    update({ ...p, uptake: 0.03 })
                    document.querySelector('.compare')?.scrollIntoView({ block: 'center' })
                  }}
                >
                  Set ADU uptake to 3%
                </button>
              </div>
            </details>
          )}
        </div>
        <div className="limits">
          <Info />
          <p>
            <strong>What this cannot tell you. </strong>
            {limits[s]}
          </p>
          <button className="link" onClick={methods}>
            Methods <ArrowUpRight />
          </button>
        </div>
      </section>
    </>
  )
}
export function Validation({ rows, p, select }: { rows: Area[]; p: Params; select: (r: Area) => void }) {
  const [filter, setFilter] = useState('All')
  const values = rows
    .flatMap((r) => {
      const v = backtest(r, p)
      // Areas without a 2020 county match (Connecticut planning regions) have no rural share.
      return v && Number.isFinite(r.ruralShare) ? [{ r, ...v, kind: r.ruralShare >= 0.5 ? 'Rural' : 'Urban' }] : []
    })
    .sort((a, b) => Math.abs(b.error) - Math.abs(a.error))
  return (
    <article className="doc">
      <h1>Baseline check</h1>
      <p>
        Using the 2014–18 ACS, how close did the model come to the 2019–23 housing stock? This checks the
        building pace and loss rate only. A positive error means projected growth was too high. Losses use the
        American Housing Survey regional rate, adjusted for each county's homes{p.lossScale === 1 ? '' : ', times ' + p.lossScale}.
      </p>
      <div className="grid md:grid-cols-2 gap-4">
        {['Rural', 'Urban'].map((k) => {
          const v = values.filter((r) => r.kind === k)
          return (
            <div key={k} className="panel pad">
              <h2>
                {k} · {v.length} counties
              </h2>
              <div className="fact">
                <span>Mean absolute error</span>
                <b>
                  {n((v.reduce((a, r) => a + Math.abs(r.error), 0) * 100) / v.length, 2)} percentage points
                </b>
              </div>
              <div className="fact">
                <span>Error assuming no growth</span>
                <b>
                  {n((v.reduce((a, r) => a + Math.abs(r.actual), 0) * 100) / v.length, 2)} percentage points
                </b>
              </div>
              <div className="fact">
                <span>Mean signed error</span>
                <b>{signed((v.reduce((a, r) => a + r.error, 0) * 100) / v.length, 2)} percentage points</b>
              </div>
            </div>
          )
        })}
      </div>
      <p>
        Compare the first two errors. A smaller number means closer to the observed change. Each county counts
        equally. A county is rural if at least half of its 2020 Census population was rural. One historical
        period cannot establish a causal effect or future accuracy.
      </p>
      <section className="panel pad">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2>County errors</h2>
          <select
            className="field"
            aria-label="County type"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            {['All', 'Urban', 'Rural'].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>County</th>
                <th>Type</th>
                <th>Predicted</th>
                <th>Observed</th>
                <th>Error (points)</th>
              </tr>
            </thead>
            <tbody>
              {values
                .filter((v) => filter === 'All' || v.kind === filter)
                .map((v) => (
                  <tr key={v.r.fips}>
                    <td>
                      <button className="link" onClick={() => select(v.r)}>
                        {v.r.name}
                      </button>
                    </td>
                    <td>{v.kind}</td>
                    <td>{pct(v.predicted)}</td>
                    <td>{pct(v.actual)}</td>
                    <td>{signed(v.error * 100, 2)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </article>
  )
}
export function Methods({ data, live }: { data: PA; live: () => void }) {
  const rows = data.counties
  return (
    <article className="doc">
      <h1>Data &amp; methods</h1>
      <p>
        Five-year net housing stock change is construction minus losses, plus one policy’s incremental gain.
        Construction follows recent building per added resident, applied to Census population estimates, or
        the recent building pace where population fell. Losses use the American Housing Survey rate for the
        county’s Census region, adjusted for the age and type of its homes. Each statewide result adds unrounded county estimates. Treat the scenarios as comparisons under stated
        assumptions, not forecasts.
      </p>
      <section className="panel pad">
        <h2>Evidence in {data.name ?? 'Pennsylvania'}</h2>
        {data.live ? (
          <p>
            Requested live with your Census key: {rows.length} counties from the 2019–23 ACS, the 2014–18 ACS
            check and 2020 Census rural shares. Permit costs come from the pinned national table built with
            the Pennsylvania rule. Pennsylvania remains the saved, tested benchmark.
          </p>
        ) : (
          <p>
            All 67 counties have ACS inputs. The saved snapshot works without an account. Local views use the
            same ACS vintage, with county cost proxies. Small areas with insufficient inputs are marked
            unavailable.
          </p>
        )}
        <div className="fact">
          <span>Local multifamily cost estimates</span>
          <b>{rows.filter((r) => r.costSource === 'multifamily').length} counties</b>
        </div>
        <div className="fact">
          <span>All building types instead</span>
          <b>{rows.filter((r) => r.costSource === 'all').length} counties</b>
        </div>
        <div className="fact">
          <span>State or national permit estimate instead</span>
          <b>{rows.filter((r) => r.costSource === 'state' || r.costSource === 'national').length} counties</b>
        </div>
        <p>
          The fallback counties represent{' '}
          {pct(
            sum(rows, (r) => (r.costSource === 'multifamily' ? 0 : r.bpsUnits)) /
              sum(rows, (r) => r.bpsUnits),
            1,
          )}{' '}
          of permitted units.{' '}
          {data.live ? '' : 'In Carbon County, 17 multifamily units fall below the 20-unit rule. '}Try the other
          cost settings to check the effect. Permit values approximate costs and use nominal dollars across
          years.
        </p>
        <div className="fact">
          <span>Counties with transit records</span>
          <b>
            {rows.filter((r) => r.stops != null).length} of {rows.length}
          </b>
        </div>
        <div className="fact">
          <span>Counties with major stations</span>
          <b>
            {rows.filter((r) => r.stops).length} of {rows.length}
          </b>
        </div>
        <p>
          Major stations serve rail, subway or light rail. Count stations once within a feed and group nearby
          records within 80 m. Bus stops do not qualify.{' '}
          {data.live
            ? 'Outside Pennsylvania we request rail records only, so a county without a rail record counts as zero stations. Missing feeds understate the effect.'
            : 'With no feed we withhold the county effect. Existing service may be missing.'}{' '}
          The statewide transit result adds only measured coverage to the full baseline.
        </p>
        <button className="btn" onClick={live}>
          Choose another state <ArrowUpRight />
        </button>
      </section>
      <section className="panel pad">
        <h2>How the model works</h2>
        {scenarios.map((s) => (
          <details className="expand" key={s}>
            <summary>{full[s]}</summary>
            <p>{descriptions[s]}</p>
            <p>{limits[s]}</p>
            {Object.entries(specs)
              .filter(([, v]) => v.scope === s)
              .map(([k, v]) => (
                <div className="source" key={k}>
                  {v.source ? (
                    <a target="_blank" rel="noreferrer" href={v.source}>
                      {v.label} · {paramValue(k, defaults[k])} <ExternalLink />
                    </a>
                  ) : (
                    <b>
                      {v.label} · {paramValue(k, defaults[k])}
                    </b>
                  )}{' '}
                  <small>{v.status}</small>
                  <p>{v.note}</p>
                </div>
              ))}
          </details>
        ))}
        <details className="expand">
          <summary>Fixed rules and approximations</summary>
          {Object.values(constants).map((v) => (
            <div className="source" key={v.label}>
              {v.source ? (
                <a href={v.source} target="_blank" rel="noreferrer">
                  {v.label} · {v.value} {v.unit} <ExternalLink />
                </a>
              ) : (
                <b>
                  {v.label} · {v.value} {v.unit}
                </b>
              )}
              <p>{v.note}</p>
            </div>
          ))}
        </details>
        <p>
          We vary each input separately. Policy ranges hold the baseline fixed, and fee ranges include
          rent-bracket transitions. The tornado bars show what happens at each end of a setting. Bounds are
          scenario tests, not statistical confidence limits. Changes across scenarios should never be added
          together.
        </p>
      </section>
      <section className="panel pad">
        <h2>Sources and reuse</h2>
        {data.sources.map((v, i) => (
          <div key={i} className="source">
            <a href={v.url} target="_blank" rel="noreferrer">
              {v.name} <ExternalLink />
            </a>{' '}
            · {v.vintage}
            <p>{v.notes}</p>
            <small>
              {v.terms} · Retrieved {v.accessed}
            </small>
          </div>
        ))}
      </section>
    </article>
  )
}
