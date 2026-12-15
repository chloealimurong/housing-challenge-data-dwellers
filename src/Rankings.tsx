import { useMemo, useState } from 'react'
import type { FeatureCollection } from 'geojson'
import {
  ArrowUpRight,
  ArrowRight,
  SlidersHorizontal,
  HousePlus,
  TramFront,
  Percent,
  RotateCcw,
  ChevronDown,
} from 'lucide-react'
import { ImpactMap } from './Map'
import { geoName, short, evaluate, n, money, signed, sum, type Area, type Results } from './data'
import type { Params, Scenario } from './model'

type Policy = Exclude<Scenario, 'baseline'>
type Metric = 'homes' | 'rate'
type Props = {
  place: string
  rows: Area[]
  results: Results
  p: Params
  s: Policy
  shape: FeatureCollection | null
  context: FeatureCollection | null
  layer: Metric
  setLayer: (l: Metric) => void
  choose: (s: Scenario) => void
  openCounty: (r: Area) => void
  edit: () => void
  reset: () => void
  custom: boolean
  methods: () => void
}
type MetricRow = { r: Area; homes: number; rate: number; low: number; high: number }
const policies = [
  ['adu', HousePlus, 'ADUs'],
  ['tod', TramFront, 'Transit density'],
  ['fees', Percent, 'Fee reduction'],
] as const
const rate = (v: number) => (v > 0 && v < 0.01 ? '<0.01' : v.toFixed(2))
const asText = (v: number, k: Metric) => (k === 'rate' ? rate(v) : n(v))
const per = (v: number, r: Area) => (v * 1000) / r.units

// The rounded headline can be too coarse to reproduce the displayed rate.
// Use extra precision in the worked example when close to a rounding boundary.
export function equationHomes(v: MetricRow) {
  for (const digits of [2, 4, 6]) {
    const rounded = Number(v.homes.toFixed(digits))
    if ((rounded || !v.homes) && rate(per(rounded, v.r)) === rate(v.rate))
      return rounded.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: digits })
  }
  return String(v.homes)
}

// Rank the full precision model result. Zero is measured and keeps its rank.
// Resolve ties with equal competition ranks. Missing results never enter the sort.
export function countyLists(rows: Area[], p: Params, s: Policy) {
  const valid = rows.flatMap((r) => {
    const x = evaluate([r], p)[s]
    return x && r.units > 0
      ? [{ r, homes: x.delta, rate: per(x.delta, r), low: x.deltaLow, high: x.deltaHigh }]
      : []
  })
  const sorted = (key: Metric) =>
    [...valid].sort((a, b) => b[key] - a[key] || a.r.name.localeCompare(b.r.name))
  return { homes: sorted('homes'), rate: sorted('rate') }
}
export const rank = (v: MetricRow, key: Metric, list: MetricRow[]) =>
  1 + list.filter((a) => a[key] > v[key]).length

// B25056 estimates 003–019 cover cash-paying units below $1,000. This price
// band says nothing about subsidies, household income or rent burden.
export function rentBand(row: Area) {
  const values = row.rent
  if (values.length !== 24 || values.some((x) => !Number.isFinite(x) || x < 0)) return null
  const cash = values.reduce((a, b) => a + b, 0)
  return cash ? { cash, below: values.slice(0, 17).reduce((a, b) => a + b, 0) } : null
}

export function Rankings({
  place,
  rows,
  results,
  p,
  s,
  shape,
  context,
  layer,
  setLayer,
  choose,
  openCounty,
  edit,
  reset,
  custom,
  methods,
}: Props) {
  const [pick, setPick] = useState('')
  const [order, setOrder] = useState<Metric>('homes')
  const lists = useMemo(() => countyLists(rows, p, s), [rows, p, s])
  const count = lists.homes[0],
    density = lists.rate[0],
    state = results[s]
  if (!count || !density || !state)
    return <section className="panel pad">County estimates unavailable.</section>
  const selected = rows.find((r) => r.fips === pick) ?? count.r
  const focus = lists.homes.find((a) => a.r.fips === selected.fips)
  const same = count.r === density.r
  const joint = (k: Metric) => lists[k].filter((v) => v[k] === lists[k][0][k]).length > 1
  const missing = rows.filter((r) => !lists.homes.some((a) => a.r === r))
  const observed = rentBand(selected)
  const totalRent = rows.flatMap((r) => rentBand(r) ?? [])
  const totalCash = totalRent.reduce((a, v) => a + v.cash, 0)
  const totalBelow = totalRent.reduce((a, v) => a + v.below, 0)
  const mapPick = (r: Area | null) => setPick(r?.fips ?? '')
  const caption =
    joint('rate') || joint('homes')
      ? 'Some counties share first place. Counties with equal estimates share a rank.'
      : same
        ? geoName(count.r) + ' leads on both measures.'
        : geoName(count.r) + ' leads in total gains. ' + geoName(density.r) + ' leads per 1,000 homes.'
  const message =
    s === 'tod'
      ? 'Only counties with transit records are ranked.'
      : s === 'adu'
        ? 'Allow one accessory dwelling unit on eligible single-family lots.'
        : 'Reduce development fees from ' +
          money(p.feeTotal) +
          ' to ' +
          money(p.feeTotal - p.feeCut) +
          ' per unit.'
  return (
    <article className="rankings">
      <div className="rank-head">
        <div>
          <h1>County rankings</h1>
          <p>
            {place} <span>·</span> Five-year additions above baseline
          </p>
        </div>
        <div className="rank-controls">
          <div className="rank-tabs">
            {policies.map(([k, Icon, title]) => (
              <button
                key={k}
                aria-pressed={k === s}
                onClick={() => {
                  choose(k)
                  setPick('')
                }}
              >
                <Icon size={16} />
                {title}
              </button>
            ))}
          </div>
          <button className="btn adjust" onClick={edit}>
            <SlidersHorizontal />
            {custom ? 'Custom assumptions' : 'Adjust assumptions'}
          </button>
          {custom && (
            <button className="btn" aria-label="Reset all assumptions" onClick={reset}>
              <RotateCcw />
            </button>
          )}
        </div>
      </div>
      <section className="rank-lede" aria-live="polite">
        <div>
          <div className="rank-overline">
            {short[s]} · {state.covered} of {state.total} counties
          </div>
          <h2>{caption}</h2>
          <p>
            {message} {p.aduSqft < 600 && s === 'adu' ? 'Exploratory 400 sq ft setting.' : ''}
          </p>
        </div>
        <div>
          <span>Modeled gain {missing.length ? 'in covered counties' : 'statewide'}</span>
          <strong>{signed(state.delta)} homes</strong>
          <span>
            {n(state.deltaLow)} to {n(state.deltaHigh)} in sensitivity tests
          </span>
        </div>
      </section>
      <div className="rank-grid">
        <section className="panel pair">
          {(['homes', 'rate'] as const).map((k) => (
            <div className={'rank-set ' + k} key={k} data-metric={k}>
              <div className="rank-title">
                <h2>{k === 'rate' ? 'Per 1,000 existing homes' : 'Total additional homes'}</h2>
                <button
                  onClick={() => setLayer(k)}
                  aria-label={k === 'homes' ? 'Map totals' : 'Map rates'}
                  aria-pressed={layer === k}
                >
                  {layer === k ? 'On map' : 'Map this'} <ArrowRight size={13} />
                </button>
              </div>
              {lists[k].slice(0, 5).map((v) => {
                const factor = k === 'homes' ? 1 : 1000 / v.r.units
                const label = geoName(v.r)
                return (
                  <button
                    key={v.r.fips}
                    className="rank-row"
                    data-county={v.r.fips}
                    aria-pressed={v.r === selected}
                    onClick={() => mapPick(v.r)}
                    title={
                      label +
                      ' · sensitivity range ' +
                      asText(v.low * factor, k) +
                      ' to ' +
                      asText(v.high * factor, k)
                    }
                  >
                    <small>{rank(v, k, lists[k])}</small>
                    <span>{label}</span>
                    <span className="mini-bar">
                      <i style={{ width: (100 * v[k]) / (lists[k][0][k] || 1) + '%' }} />
                    </span>
                    <strong>{asText(v[k], k)}</strong>
                  </button>
                )
              })}
            </div>
          ))}
          <button
            className="rank-all"
            onClick={() => document.querySelector('#county-list')?.scrollIntoView({ block: 'start' })}
          >
            See all {rows.length} counties &amp; ranges <ChevronDown size={14} />
          </button>
        </section>
        <ImpactMap
          compare
          methods={methods}
          rows={rows}
          p={p}
          scenario={s}
          layer={layer}
          setLayer={(l) => setLayer(l === 'rate' ? 'rate' : 'homes')}
          geo={shape}
          context={context}
          focus={mapPick}
          selected={selected}
          county={null}
          tracts={false}
          title={place}
        />
      </div>
      {s === 'tod' && (
        <p className="rank-coverage">
          <b>{sum(rows, (r) => (r.stops ? 1 : 0))} counties with rail stations</b> ·{' '}
          {rows.filter((r) => r.stops === 0).length} with transit records and no qualifying stations ·{' '}
          {missing.length} with no records. Hatched counties have no estimate.
        </p>
      )}
      <section className="panel rank-focus" aria-live="polite">
        <div>
          <label>
            Selected county
            <select
              className="field"
              aria-label="Compare county"
              value={selected.fips}
              onChange={(e) => setPick(e.target.value)}
            >
              {rows.map((r) => (
                <option value={r.fips} key={r.fips}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <small>{n(selected.units)} existing homes · ACS 2019–23</small>
        </div>
        {focus ? (
          (['homes', 'rate'] as const).map((k) => {
            const factor = k === 'homes' ? 1 : 1000 / selected.units
            return (
              <div key={k}>
                <span>{k === 'homes' ? 'Total additional homes' : 'Per 1,000 homes'}</span>
                <strong>
                  {asText(focus[k], k)}{' '}
                  <small>
                    Rank {rank(focus, k, lists[k])} of {lists[k].length}
                  </small>
                </strong>
                <small>
                  Range {asText(focus.low * factor, k)} to {asText(focus.high * factor, k)}
                </small>
              </div>
            )
          })
        ) : (
          <div className="no-rank">
            <strong>No estimate</strong>
            <small>Missing data exclude this county from the rankings.</small>
          </div>
        )}
        <button onClick={() => openCounty(selected)} className="btn">
          Explore tracts <ArrowUpRight />
        </button>
      </section>
      <section className="rank-notes">
        <div className="panel pad">
          <h2>Why the rankings can differ</h2>
          <p>
            Total additions show the scale of potential construction. Dividing by existing housing stock puts
            counties of different sizes on the same footing.
          </p>
          {focus && (
            <div className="rank-equation">
              {equationHomes(focus)} homes ÷ {n(selected.units)} × 1,000 ≈ {rate(focus.rate)}
            </div>
          )}
          <p>
            Rates and ranks use unrounded estimates. Ties share a rank. Ranges vary one assumption at a time.
            A small lead may disappear under different assumptions.
          </p>
          <button className="link" onClick={methods}>
            Methods &amp; sources <ArrowUpRight />
          </button>
        </div>
        <div className="panel pad">
          <div className="rank-overline">Observed rent context · ACS 2019–23</div>
          <h2>How many rentals cost under $1,000?</h2>
          {observed && totalRent.length === rows.length && totalCash > 0 ? (
            [
              { label: selected.name, ...observed },
              { label: place, below: totalBelow, cash: totalCash },
            ].map((d) => (
              <div key={d.label} className="rent-row">
                <span>{d.label}</span>
                <b>{((d.below * 100) / d.cash).toFixed(1)}%</b>
                <span>
                  {n(d.below)} of {n(d.cash)}
                </span>
                <div>
                  <i style={{ width: (100 * d.below) / d.cash + '%' }} />
                </div>
              </div>
            ))
          ) : (
            <p>Insufficient rent data.</p>
          )}
          <p>
            Monthly contract rent for cash-paying households. The price band cannot identify unsubsidized
            homes, rent burden or the effect of a reform.{' '}
            <a target="_blank" rel="noreferrer" href="https://data.census.gov/table/ACSDT5Y2023.B25056">
              ACS B25056 ↗
            </a>
          </p>
        </div>
      </section>
      <section id="county-list" className="panel pad">
        <div className="rank-title">
          <h2>All {rows.length} counties</h2>
          <select
            className="field"
            aria-label="Order counties"
            value={order}
            onChange={(e) => setOrder(e.target.value as Metric)}
          >
            <option value="homes">By total homes</option>
            <option value="rate">By rate</option>
          </select>
        </div>
        <p>
          Five-year additions under {short[s]} · {lists.homes.length} ranked counties · Missing estimates
          appear last.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>County</th>
                <th>Stock</th>
                <th>Rank by total</th>
                <th>Added homes</th>
                <th>Range</th>
                <th>Rank by rate</th>
                <th>Per 1,000</th>
                <th>Range per 1,000</th>
              </tr>
            </thead>
            <tbody>
              {lists[order].map((v) => (
                <tr key={v.r.fips} className={v.r === selected ? 'chosen' : ''}>
                  <td>
                    <button
                      className="link"
                      onClick={() => {
                        mapPick(v.r)
                        document.querySelector('.rank-focus')?.scrollIntoView({ block: 'center' })
                      }}
                    >
                      {geoName(v.r)}
                    </button>
                  </td>
                  <td>{n(v.r.units)}</td>
                  <td>{rank(v, 'homes', lists.homes)}</td>
                  <td>
                    <b>{n(v.homes)}</b>
                  </td>
                  <td>
                    {n(v.low)} – {n(v.high)}
                  </td>
                  <td>{rank(v, 'rate', lists.rate)}</td>
                  <td>
                    <b>{rate(v.rate)}</b>
                  </td>
                  <td>
                    {rate(per(v.low, v.r))} – {rate(per(v.high, v.r))}
                  </td>
                </tr>
              ))}
              {missing.map((r) => (
                <tr key={r.fips}>
                  <td>{geoName(r)}</td>
                  <td>{n(r.units)}</td>
                  <td colSpan={6}>No estimate · missing inputs</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </article>
  )
}
