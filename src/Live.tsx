import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { labels, n, scenarios, signed, sourcesURL, money, costNames } from './data'
import { years } from './model'
import { liveAreas, liveResults, liveStates, type LiveGroup, type StateChoice } from './liveData'

export function Live() {
  const key = useRef('')
  const input = useRef<HTMLInputElement>(null)
  const active = useRef<AbortController | null>(null)
  const [states, setStates] = useState<StateChoice[]>([])
  const [state, setState] = useState('')
  const [county, setCounty] = useState('')
  const [place, setPlace] = useState('')
  const [counties, setCounties] = useState<LiveGroup>()
  const [places, setPlaces] = useState<LiveGroup>()
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  useEffect(
    () => () => {
      active.current?.abort()
      key.current = ''
    },
    [],
  )

  function disconnect() {
    active.current?.abort()
    key.current = ''
    if (input.current) input.current.value = ''
    setStates([])
    setCounties(undefined)
    setPlaces(undefined)
    setState('')
    setCounty('')
    setPlace('')
    setBusy('')
    setError('')
  }

  // Abort on change and check the signal again before installing any response.
  async function run(label: string, action: (signal: AbortSignal) => Promise<void>) {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setBusy(label)
    setError('')
    try {
      await action(controller.signal)
    } catch {
      if (!controller.signal.aborted) {
        setError(
          'Census data unavailable. Check your connection or enter a new key. The saved Pennsylvania results remain available.',
        )
      }
    } finally {
      if (!controller.signal.aborted) setBusy('')
    }
  }

  async function loadCounties(code: string, signal: AbortSignal) {
    setState(code)
    setCounties(undefined)
    setCounty('')
    setPlaces(undefined)
    setPlace('')
    const group = await liveAreas(key.current, signal, code)
    if (!signal.aborted) setCounties(group)
  }

  function connect(e: FormEvent) {
    e.preventDefault()
    const value = input.current?.value.trim()
    if (!value) return
    key.current = value
    input.current!.value = ''
    void run('Retrieving states and counties…', async (signal) => {
      const choices = await liveStates(key.current, signal)
      if (signal.aborted) return
      setStates(choices)
      await loadCounties(choices.find((s) => s.code === '42')?.code ?? choices[0].code, signal)
    })
  }

  function loadPlaces() {
    void run('Retrieving county subdivisions…', async (signal) => {
      const group = await liveAreas(key.current, signal, state, county.slice(2))
      if (!signal.aborted) setPlaces(group)
    })
  }

  const selected = place
    ? places?.rows.find((r) => r.geoid === place)
    : counties?.rows.find((r) => r.fips === county)
  const matched = (place ? places : counties)?.matched ?? false
  const statewide = useMemo(() => counties && liveResults(counties), [counties])
  const results = useMemo(
    () => (selected ? liveResults({ rows: [selected], matched }) : statewide),
    [selected, matched, statewide],
  )
  const stateName = states.find((s) => s.code === state)?.name

  return (
    <section className="space-y-4">
      <div>
        <p className="font-semibold">
          This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau.
        </p>
        <p className="muted">
          Query the{' '}
          <a href={sourcesURL} target="_blank" rel="noreferrer">
            2019–2023 American Community Survey
          </a>{' '}
          with the model’s default assumptions. Only the Pennsylvania snapshot is benchmarked.{' '}
          <a
            href="https://www.census.gov/data/developers/about/terms-of-service.html"
            target="_blank"
            rel="noreferrer"
          >
            API terms
          </a>
        </p>
      </div>
      {!states.length ? (
        <form onSubmit={connect} className="space-y-3" autoComplete="off">
          <label className="block">
            Census API key
            <input
              className="field block w-full mt-1"
              type="password"
              autoComplete="off"
              required
              ref={input}
              disabled={!!busy}
              placeholder="Paste your key"
            />
          </label>
          <p className="muted">
            Your browser sends the key directly to the Census Bureau. This app keeps it only in memory while
            this window is open.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn primary" type="submit" disabled={!!busy}>
              Connect to Census
            </button>
            <a href="https://api.census.gov/data/key_signup.html" target="_blank" rel="noreferrer">
              Get a free key
            </a>
          </div>
        </form>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="min-w-0">
              State
              <select
                aria-label="State"
                className="field block w-full mt-1"
                value={state}
                onChange={(e) => {
                  const code = e.target.value
                  void run('Retrieving counties…', (s) => loadCounties(code, s))
                }}
              >
                {states.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0">
              County
              <select
                aria-label="County"
                className="field block w-full mt-1"
                value={county}
                disabled={!counties}
                onChange={(e) => {
                  active.current?.abort()
                  setBusy('')
                  setError('')
                  setCounty(e.target.value)
                  setPlace('')
                  setPlaces(undefined)
                }}
              >
                <option value="">Whole state</option>
                {counties?.rows.map((r) => (
                  <option key={r.fips} value={r.fips}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {county &&
            (places ? (
              <label className="block">
                County subdivision
                <select
                  aria-label="County subdivision"
                  className="field block w-full mt-1"
                  value={place}
                  onChange={(e) => setPlace(e.target.value)}
                >
                  <option value="">Whole county</option>
                  {places.rows.map((r) => (
                    <option key={r.geoid} value={r.geoid}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <button type="button" className="btn" disabled={!!busy} onClick={loadPlaces}>
                Load county subdivisions
              </button>
            ))}
        </>
      )}
      {busy && <p role="status">{busy}</p>}
      {error && <p role="alert">{error}</p>}
      {results && counties && (
        <div className="space-y-3">
          <h3>
            {selected ? selected.name + ', ' : ''}
            {stateName} · {years}-year stock change
          </h3>
          {selected && statewide?.baseline && (
            <p className="muted">
              Statewide baseline across {n(counties.rows.length)} counties {signed(statewide.baseline.net)}{' '}
              homes ({signed(statewide.baseline.low)} to {signed(statewide.baseline.high)}).
            </p>
          )}
          <div className="table-wrap overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th scope="col">Scenario</th>
                  <th scope="col">Net homes and range</th>
                  <th scope="col">Added vs. baseline</th>
                </tr>
              </thead>
              <tbody>
                {scenarios.map((s) => {
                  const r = results[s]
                  const snapshotOnly = !matched && (s === 'tod' || s === 'fees')
                  return (
                    <tr key={s}>
                      <th scope="row">
                        {labels[s]}
                        {r && r.covered < r.total && (
                          <span className="block muted">
                            {r.covered} of {r.total} counties
                          </span>
                        )}
                      </th>
                      {r ? (
                        <>
                          <td>
                            {signed(r.net)}
                            <span className="block muted">
                              {signed(r.low)} to {signed(r.high)}
                            </span>
                          </td>
                          <td>
                            {s === 'baseline' ? (
                              'Reference'
                            ) : (
                              <>
                                {signed(r.delta)}
                                <span className="block muted">
                                  {signed(r.deltaLow)} to {signed(r.deltaHigh)}
                                </span>
                              </>
                            )}
                          </td>
                        </>
                      ) : (
                        <td colSpan={2}>
                          {snapshotOnly ? 'Pennsylvania snapshot only' : 'Insufficient local data'}
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="muted">
            State results sum county estimates. Ranges show sensitivity to individual assumptions. Small areas
            have larger sampling uncertainty.
          </p>
          {matched && (
            <p className="muted">
              Pennsylvania uses saved major station coverage and 2021–2025 permit costs.
              {selected && (
                <>
                  {' '}
                  County cost proxy {money(selected.hardCost)} per unit ({costNames[selected.costSource]}).
                </>
              )}
              {place && ' Subdivisions inherit both county inputs.'}
              {results.tod &&
                results.tod.covered < results.tod.total &&
                ' The transit increment covers only counties with station data.'}
            </p>
          )}
        </div>
      )}
      {(states.length > 0 || busy || error) && (
        <button className="btn" type="button" onClick={disconnect}>
          Disconnect and clear key
        </button>
      )}
    </section>
  )
}
