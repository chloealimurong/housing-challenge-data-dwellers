import { useEffect, useRef, useState, type FormEvent } from 'react'
import { sourcesURL } from './data'
import { liveStates, loadState, type Dataset, type StateChoice } from './national'

// Choose any state. Pennsylvania opens the saved, benchmarked snapshot with no
// key. Every other state is requested live with the user's own Census key,
// which stays in this window's memory and is never stored or logged.
export function StatePicker({
  current,
  keyRef,
  load,
  pennsylvania,
}: {
  current: string
  keyRef: { current: string }
  load: (data: Dataset) => void
  pennsylvania: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const active = useRef<AbortController | null>(null)
  const [states, setStates] = useState<StateChoice[]>([])
  const [state, setState] = useState(current)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    // Reopened with a key still in memory: list the states again.
    if (keyRef.current) connectWith(keyRef.current)
    return () => active.current?.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function run(label: string, action: (signal: AbortSignal) => Promise<void>) {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setBusy(label)
    setError('')
    try {
      await action(controller.signal)
    } catch (e) {
      if (!controller.signal.aborted) {
        const reason = e instanceof Error && e.message && !/https?:/.test(e.message) ? e.message + ' ' : ''
        setError(reason + 'The current state stays open.')
      }
    } finally {
      if (!controller.signal.aborted) setBusy('')
    }
  }

  function connectWith(value: string) {
    void run('Checking your key and listing states…', async (signal) => {
      const choices = await liveStates(value, signal)
      if (signal.aborted) return
      keyRef.current = value
      setStates(choices)
    })
  }

  function connect(e: FormEvent) {
    e.preventDefault()
    const value = input.current?.value.trim()
    if (!value) return
    input.current!.value = ''
    connectWith(value)
  }

  function forget() {
    active.current?.abort()
    keyRef.current = ''
    setStates([])
    setBusy('')
    setError('')
  }

  function open() {
    if (state === '42') return pennsylvania()
    const choice = states.find((s) => s.code === state)
    if (!choice) return
    void run(`Loading ${choice.name} from Census, TIGERweb and the National Transit Map…`, async (signal) => {
      const data = await loadState(keyRef.current, choice, signal)
      if (!signal.aborted) load(data)
    })
  }

  return (
    <section className="space-y-4">
      <p className="muted">
        Run the same four scenarios, rankings, maps and exports for any state. Pennsylvania opens the saved
        benchmark without a key. Other states use the{' '}
        <a href={sourcesURL} target="_blank" rel="noreferrer">
          2019–2023 American Community Survey
        </a>{' '}
        requested live with your Census key. This product uses the Census Bureau Data API but is not endorsed
        or certified by the Census Bureau.{' '}
        <a href="https://www.census.gov/data/developers/about/terms-of-service.html" target="_blank" rel="noreferrer">
          API terms
        </a>
      </p>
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
            {current !== '42' && (
              <button className="btn" type="button" onClick={pennsylvania} disabled={!!busy}>
                Back to Pennsylvania
              </button>
            )}
            <a href="https://api.census.gov/data/key_signup.html" target="_blank" rel="noreferrer">
              Get a free key
            </a>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <label className="block">
            State
            <select
              aria-label="State"
              className="field block w-full mt-1"
              value={state}
              disabled={!!busy}
              onChange={(e) => setState(e.target.value)}
            >
              {states.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                  {s.code === '42' ? ' · saved benchmark' : ''}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn primary" onClick={open} disabled={!!busy || !state}>
              Open state
            </button>
            <button className="btn" onClick={forget} disabled={!!busy}>
              Forget key
            </button>
          </div>
          <p className="muted">
            Large states can take a minute. Counties without complete Census inputs are left out of a
            reform’s total and counted on screen.
          </p>
        </div>
      )}
      {busy && <p role="status">{busy}</p>}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
