import { useEffect, useMemo, useRef, useState } from 'react'
import { geoBounds, geoMercator, geoPath } from 'd3-geo'
import { select } from 'd3-selection'
import { zoom, zoomIdentity } from 'd3-zoom'
import type { FeatureCollection } from 'geojson'
import { ArrowLeft, ChevronDown, Layers, List, Map as MapIcon, Minus, Plus, Scan, X } from 'lucide-react'
import { keyOf, layerNames, mapLabel, mapValue, short, type Area, type Layer } from './data'
import type { Params, Scenario } from './model'

const palette = ['#d7efdf', '#a9e0c4', '#6ac9aa', '#2da78f', '#107b76', '#094e56']
const cities: [string, number, number][] = [
  ['Erie', -80.085, 42.129],
  ['Pittsburgh', -79.995, 40.441],
  ['Harrisburg', -76.885, 40.274],
  ['Philadelphia', -75.165, 39.953],
  ['Scranton', -75.662, 41.409],
  ['State College', -77.86, 40.79],
  ['Allentown', -75.49, 40.6],
]
const neighbors: [string, number, number][] = [
  ['NEW YORK', -76.1, 42.19],
  ['MARYLAND', -77, 39.56],
  ['OHIO', -80.98, 40.81],
  ['NEW JERSEY', -74.41, 40.65],
  ['WEST VIRGINIA', -79.75, 39.56],
]
type Props = {
  compare?: boolean
  methods: () => void
  rows: Area[]
  geo: FeatureCollection | null
  context: FeatureCollection | null
  scenario: Scenario
  p: Params
  layer: Layer
  setLayer: (l: Layer) => void
  focus: (r: Area | null) => void
  selected: Area | null
  county: Area | null
  tracts: boolean
  title: string
}

export function ImpactMap({
  compare = false,
  methods,
  rows,
  geo,
  context,
  scenario,
  p,
  layer,
  setLayer,
  focus,
  selected,
  county,
  tracts,
  title,
}: Props) {
  const [table, showTable] = useState(false)
  const [hover, setHover] = useState<{ x: number; y: number; r: Area } | null>(null)
  const [sort, setSort] = useState<'value' | 'name'>('value')
  const svg = useRef<SVGSVGElement>(null)
  const controls = useRef({ zoom: (_k: number) => {} })
  const unit =
    layer === 'homes' ? (scenario === 'baseline' ? 'Net new homes' : 'Additional homes') : layerNames[layer]
  const label = layer === 'homes' || layer === 'rate' ? short[scenario] + ' · ' + unit.toLowerCase() : unit
  const values = useMemo(
    () => rows.map((r) => ({ r, x: mapValue(r, p, scenario, layer) })),
    [rows, p, scenario, layer],
  )
  const lookup = new Map(values.map((item) => [keyOf(item.r), item]))
  const sorted = values
    .map((o) => o.x)
    .filter((x): x is number => x !== null && Number.isFinite(x))
    .sort((a, b) => a - b)
  const hasNeg = sorted.some((x) => x < 0)
  const colors =
    compare && layer === 'rate'
      ? ['#dce8f5', '#bbd7ed', '#8fbde1', '#5796d1', '#2568aa', '#103e70']
      : hasNeg
        ? ['#a74524', '#dc9067', '#f4d1a1', '#9bdbc6', '#3ca692', '#0b635f']
        : palette
  const pos = sorted.filter((x) => x > 0),
    neg = sorted.filter((x) => x < 0)
  const q = (list: number[], i: number) => list[Math.floor(i * list.length)] ?? 0
  // Compare rates against the same thresholds in each policy. Retain a separate zero class.
  const cuts =
    compare && layer === 'rate'
      ? [Number.MIN_VALUE, 0.1, 0.25, 0.5, 1]
      : hasNeg
        ? [q(neg, 0.33), q(neg, 0.67), 0, q(pos, 0.33), q(pos, 0.67)]
        : sorted.length - pos.length > sorted.length / 6
          ? [Number.MIN_VALUE, ...[0.2, 0.4, 0.6, 0.8].map((v) => q(pos, v))]
          : [1, 2, 3, 4, 5].map((v) => q(sorted, v / 6))
  const fill = (x: number | null | undefined) =>
    x == null ? 'url(#no-data)' : x === 0 && !hasNeg ? colors[0] : colors[cuts.filter((c) => x >= c).length]
  const shape = useMemo(() => {
    if (!geo?.features.length || !geo.features.some((f) => f.geometry)) return null
    // Center on the state's own longitude so Alaska's Aleutians, which cross
    // the 180th meridian, are not split across the map.
    const [[west], [east]] = geoBounds(geo)
    const middle = west <= east ? (west + east) / 2 : (west + east + 360) / 2
    const projection = geoMercator().rotate([-middle, 0]).fitExtent(
      [
        [tracts ? 35 : 64, 30],
        [tracts ? 865 : 836, 430],
      ],
      geo,
    )
    const path = geoPath(projection).digits(2)
    return {
      projection,
      paths: geo.features.filter((f) => f.geometry).map((f) => ({ key: String(f.id), path: path(f) ?? '' })),
      bg: !tracts && context ? (path(context) ?? '') : '',
    }
  }, [geo, context, tracts])
  useEffect(() => {
    if (!svg.current || table) return
    const el = select(svg.current)
    const z = zoom<SVGSVGElement, unknown>()
      .extent([
        [0, 0],
        [900, 460],
      ])
      .translateExtent([
        [-200, -100],
        [1100, 560],
      ])
      .scaleExtent([1, 12])
      .filter((e) => (e.type === 'wheel' ? e.ctrlKey || e.metaKey : !e.button))
      .on('zoom', (e) => {
        el.select('g.view').attr('transform', e.transform.toString())
        setHover(null)
      })
    el.call(z).call(z.transform, zoomIdentity)
    controls.current.zoom = (k) => {
      if (k === 0) el.call(z.transform, zoomIdentity)
      else el.call(z.scaleBy, k)
    }
    return () => {
      el.on('.zoom', null)
    }
  }, [shape, table])
  useEffect(() => {
    setHover(null)
  }, [rows, layer, scenario])
  const ordered = [...values].sort((a, b) =>
    sort === 'name' ? a.r.name.localeCompare(b.r.name) : (b.x ?? -Infinity) - (a.x ?? -Infinity),
  )
  const hovered = hover && lookup.get(keyOf(hover.r))
  return (
    <section className="panel map-panel" aria-label="Geographic impact">
      <div className="map-head">
        <h2>{tracts ? 'Tract impact' : 'County impact'}</h2>
        <div className="flex items-center gap-2">
          {compare ? (
            <div className="rank-switch">
              {(['homes', 'rate'] as const).map((key) => (
                <button key={key} aria-pressed={layer === key} onClick={() => setLayer(key)}>
                  {key === 'rate' ? 'Per 1,000' : 'Total'}
                </button>
              ))}
            </div>
          ) : (
            <label className="layer-select" title={layerNames[layer]}>
              <Layers size={15} />
              <select
                className={layer !== 'homes' ? 'wide' : ''}
                aria-label="Map layer"
                value={layer}
                onChange={(e) => setLayer(e.target.value as Layer)}
              >
                {(Object.entries(layerNames) as [Layer, string][])
                  .filter(([key]) => !tracts || !['cost', 'error'].includes(key))
                  .map(([k, v]) => (
                    <option value={k} key={k}>
                      {v}
                    </option>
                  ))}
              </select>
              <ChevronDown size={14} />
            </label>
          )}
          <div className="switcher">
            {[false, true].map((t) => (
              <button
                key={String(t)}
                aria-label={t ? 'Table view' : 'Map view'}
                title={t ? 'Table view' : 'Map view'}
                aria-pressed={t === table}
                onClick={() => showTable(t)}
              >
                {t ? <List /> : <MapIcon />}
              </button>
            ))}
          </div>
        </div>
      </div>
      {tracts && (
        <div className="crumb">
          <button onClick={() => focus(null)}>
            <ArrowLeft size={15} /> All counties
          </button>
          <b>{county?.name}</b>
          <span>{rows.length} tracts</span>
        </div>
      )}
      {table || !shape ? (
        <div className="geo-table table-wrap">
          {!shape && <p className="p-4">Map unavailable. Explore the same results in the table.</p>}
          <table>
            <thead>
              <tr>
                <th>
                  <button onClick={() => setSort('name')}>{tracts ? 'Tract' : 'County'} ↕</button>
                </th>
                <th>
                  <button onClick={() => setSort('value')}>{label} ↕</button>
                </th>
              </tr>
            </thead>
            <tbody>
              {ordered.map(({ r, x }) => (
                <tr key={keyOf(r)}>
                  <td>
                    <button
                      className="link"
                      onClick={() => {
                        focus(r)
                        showTable(false)
                      }}
                    >
                      {r.name}
                    </button>
                  </td>
                  <td>{mapLabel(x, layer)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="map-body" onMouseLeave={() => setHover(null)}>
          <svg
            id="impact-map"
            ref={svg}
            role="img"
            aria-label={title + ' · ' + label}
            viewBox="0 0 900 460"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <pattern
                id="no-data"
                width="7"
                height="7"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(35)"
              >
                <rect width="7" height="7" fill="#edf1f1" />
                <path d="M 0 0 V 7" stroke="#a4b3b1" strokeWidth="2" />
              </pattern>
            </defs>
            <g className="view" fontFamily="Arial, sans-serif">
              <path d={shape.bg} fill="#f1f3ee" stroke="#cbd6d1" strokeWidth="1.3" />
              {!tracts &&
                neighbors.map(([name, x, y]) => (
                  <text
                    key={name}
                    transform={`translate(${shape.projection([x, y])})`}
                    textAnchor="middle"
                    letterSpacing="2.3"
                    fontSize="12"
                    fill="#798986"
                  >
                    {name}
                  </text>
                ))}
              {shape.paths.map(({ key, path }) => {
                const value = lookup.get(key)
                return (
                  <path
                    key={key}
                    d={path}
                    data-area={key}
                    aria-label={value?.r.name}
                    fill={fill(value?.x)}
                    stroke="#fff"
                    strokeWidth={tracts ? 0.55 : 1.3}
                    vectorEffect="non-scaling-stroke"
                    onClick={() => value && focus(value.r)}
                    onMouseMove={(e) => {
                      const box = svg.current!.getBoundingClientRect()
                      if (value)
                        setHover({
                          x: Math.min(box.width - 180, Math.max(5, e.clientX - box.left - 75)),
                          y: Math.max(0, e.clientY - box.top - 87),
                          r: value.r,
                        })
                    }}
                    onMouseLeave={() => setHover(null)}
                  />
                )
              })}
              {shape.paths
                .filter((f) => f.key === (hovered ? keyOf(hovered.r) : selected ? keyOf(selected) : ''))
                .map((f) => (
                  <path
                    key={f.key}
                    d={f.path}
                    fill="none"
                    stroke="#172f3b"
                    strokeWidth="2.5"
                    pointerEvents="none"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              {!tracts &&
                cities.map(([name, x, y]) => (
                  <g key={name} transform={`translate(${shape.projection([x, y])})`} pointerEvents="none">
                    <circle r="4.5" fill="#193b40" stroke="white" strokeWidth="2" />
                    <text
                      y={name === 'Erie' ? 21 : -10}
                      x={name === 'Philadelphia' ? -14 : 0}
                      textAnchor="middle"
                      fontSize="15.5"
                      fontWeight="600"
                      fill="#213937"
                      strokeWidth="3.5"
                      stroke="#fff"
                      strokeLinejoin="round"
                      paintOrder="stroke"
                    >
                      {name}
                    </text>
                  </g>
                ))}
            </g>
          </svg>
          <div className="zoom">
            {(
              [
                [Plus, 1.5, 'Zoom in'],
                [Minus, 1 / 1.5, 'Zoom out'],
                [Scan, 0, 'Reset zoom'],
              ] as const
            ).map(([Icon, k, name]) => (
              <button key={name} title={name} aria-label={name} onClick={() => controls.current.zoom(k)}>
                <Icon size={17} />
              </button>
            ))}
          </div>
          {hover && hovered && (
            <div className="map-tip" style={{ left: hover.x, top: hover.y }}>
              <strong>{hovered.r.name}</strong>
              <span>
                {mapLabel(hovered.x, layer)} {layer === 'homes' && hovered.x != null ? 'homes' : ''}
              </span>
            </div>
          )}
          {selected && tracts && selected.geoid?.length === 11 && (
            <button className="pin-tip" onClick={() => focus(county)}>
              {selected.name} · {mapLabel(mapValue(selected, p, scenario, layer), layer)} <X size={14} />
            </button>
          )}
        </div>
      )}
      <div className="map-foot">
        <div>
          <b>{label}</b>
          <div className="legend">{nLegend(sorted, layer, fill)}</div>
        </div>
        <small>
          <button className="map-methods" onClick={methods}>
            Map sources
          </button>
          {values.length !== sorted.length && (
            <>
              <i /> {values.length - sorted.length} unavailable
              <br />{' '}
            </>
          )}
          {compare
            ? 'Select a county to compare'
            : tracts
              ? 'Select a tract for details'
              : 'Select a county to explore'}
        </small>
      </div>
    </section>
  )
}

// Summarize only occupied classes. Missing records and observed zeros are distinct.
function nLegend(sorted: number[], layer: Layer, fill: (n: number) => string) {
  if (!sorted.length) return 'No estimates'
  const bins = new Map<string, [number, number]>()
  for (const x of sorted) {
    const color = fill(x)
    bins.set(color, [bins.get(color)?.[0] ?? x, x])
  }
  const first = mapLabel(sorted[0], layer),
    last = mapLabel(sorted.at(-1)!, layer)
  return (
    <>
      {first}{' '}
      <div>
        {Array.from(bins, ([color, [lo, hi]]) => {
          const start = mapLabel(lo, layer),
            end = mapLabel(hi, layer)
          return (
            <span
              key={color}
              style={{ background: color }}
              title={start === end ? start : start + ' to ' + end}
            />
          )
        })}
      </div>{' '}
      {first === last ? 'in all measured areas' : last}
    </>
  )
}
