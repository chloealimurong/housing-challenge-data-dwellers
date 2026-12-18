// Interactive mirror of dwellers/model.py. The Python fixtures exercise every
// driver, including knots between the end settings. Never round before summing.
import config from '../assumptions.json'

export type Scenario = 'baseline' | 'adu' | 'tod' | 'fees'
export type Params = Record<string, number>
export type Spec = typeof config.specs.lossScale
export type Row = {
  fips: string; name: string; units: number; built2020: number
  p25: number; p50: number; p75: number; ownUnits: number; withMort: number
  ownDet: number; ownAtt: number; sfDet: number; sfAtt: number
  income: number[]; rent: number[]; renterUnits: number; occupiedUnits: number
  hardCost: number; costSource: string; stops: number | null; allStops: number | null
  areaKm2: number; oldUnits: number; oldBuilt: number; ruralShare: number
  bpsUnits?: number; bpsMultifamily?: number; bpsMultifamilyCost?: number | null
  bpsStateCost?: number; bpsAllCost?: number | null
  // Loss-proneness of this county's mix of home ages and types, relative to
  // its Census region (1 = the region's mix). Missing means 1.
  lossRisk?: number | null
  ageMix?: number[] | null; typeMix?: number[] | null
  // Census population estimates (July 1). Missing means the building-pace method.
  pop2020?: number | null; pop2023?: number | null; pop2025?: number | null
}
export type Driver = { key: string; low: number; high: number }
export type Result = {
  net: number; low: number; high: number; delta: number; deltaLow: number; deltaHigh: number
  drivers: Driver[]; covered: number; total: number
}
export const specs: Record<string, Spec> = config.specs
export const defaults: Params = Object.fromEntries(Object.entries(specs).map(([k, s]) => [k, s.value]))
export const constants = config.constants
export const years = constants.horizon.value
const scenarios: Scenario[] = ['baseline', 'adu', 'tod', 'fees']
const incomeEdges = [0, 5000, 10000, 15000, 20000, 25000, 35000, 50000, 75000, 100000, 150000, constants.incomeTail.value]
const rentEdges = [0, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 900, 1000,
  1250, 1500, 2000, 2500, 3000, 3500, constants.rentTail.value]

export function exposure(end: number, since: number) {
  let sum = 0
  for (let y = end - 4; y <= end; y++) sum += Math.max(0, y - since + 0.5)
  return sum / 5
}
const recent = exposure(2023, 2020)
const previous = exposure(2018, 2014)
const valid = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0

// American Housing Survey losses (HUD CINCH 2015-2017), shared with Python.
export const losses = config.losses
export type Region = keyof typeof losses.regions
export function regionOf(fips: string): Region | null {
  for (const [name, r] of Object.entries(losses.regions)) if (r.states.includes(fips.slice(0, 2))) return name as Region
  return null
}
// Net yearly loss: permanent losses minus homes added back in other ways.
export function regionalRate(region: Region | null) {
  const r = region ? losses.regions[region] : Object.values(losses.regions).reduce((t, x) =>
    ({ ...t, stock: t.stock + x.stock, lost: t.lost + x.lost, addedBack: t.addedBack + x.addedBack }),
    { states: [] as string[], stock: 0, lost: 0, addedBack: 0 })
  return (r.lost - r.addedBack) / r.stock / losses.years
}
const yearly = (rows: { stock: number; lost: number }[]) => rows.map(r => r.lost / r.stock / losses.years)
const ageRates = yearly(losses.age), typeRates = yearly(losses.type)
// ACS B25034_002.._011 (newest first) and B25024_002.._011, grouped like the AHS rows.
export function lossMix(age: number[], type: number[]) {
  if (age?.length !== 10 || type?.length !== 10 || ![...age, ...type].every(valid)) return null
  const sum = (x: number[]) => x.reduce((a, b) => a + b, 0)
  return { age: [age[0] + age[1], ...age.slice(2)], type: [type[0], type[1], sum(type.slice(2, 8)), type[8] + type[9]] }
}
function score(counts: number[], rates: number[]) {
  const n = counts.reduce((a, b) => a + b, 0)
  return n ? counts.reduce((t, c, i) => t + c * rates[i], 0) / n : null
}
// Age and type are treated as independent, as in Chloe's tool.
export function riskScore(mix: { age: number[]; type: number[] } | null) {
  if (!mix) return null
  const a = score(mix.age, ageRates), t = score(mix.type, typeRates)
  return a === null || t === null ? null : a * t
}
export function relativeRisk(county: ReturnType<typeof lossMix>, region: ReturnType<typeof lossMix>) {
  const c = riskScore(county), r = riskScore(region)
  return c === null || !r ? null : c / r
}
export function lossRateFor(r: Pick<Row, 'fips' | 'lossRisk'>, scale = 1) {
  return regionalRate(regionOf(r.fips)) * (valid(r.lossRisk) ? r.lossRisk : 1) * scale
}

// Population-based growth. Null where either period lost residents, so the
// county keeps the building-pace method (Gabriel, Dec 18).
const pop = config.population
export function populationGrowth(r: Pick<Row, 'pop2020' | 'pop2023' | 'pop2025'>) {
  if (![r.pop2020, r.pop2023, r.pop2025].every(valid) || !r.pop2020) return null
  const perYear = (r.pop2023! - r.pop2020!) / (pop.recent[1] - pop.recent[0])
  const rate = (r.pop2025! / r.pop2020!) ** (1 / (pop.trend[1] - pop.trend[0])) - 1
  const projected = r.pop2025! * ((1 + rate) ** years - 1)
  return perYear > 0 && projected > 0 ? { perYear, rate, projected } : null
}

export function shareAbove(counts: number[], edges: number[], threshold: number) {
  if (counts?.length !== edges.length - 1) return null
  let above = 0, total = 0
  for (let i = 0; i < counts.length; i++) {
    if (!valid(counts[i])) return null
    total += counts[i]
    const fraction = (edges[i + 1] - threshold) / (edges[i + 1] - edges[i])
    above += counts[i] * Math.min(1, Math.max(0, fraction))
  }
  return total > 0 ? above / total : null
}

export function payment(principal: number, annualRate: number, term: number) {
  const r = annualRate / 12, n = term * 12
  return r ? principal * r / -Math.expm1(-n * Math.log1p(r)) : principal / n
}

export function valueShare(q1: number, median: number, q3: number, threshold: number) {
  if (threshold === 0) return 1
  if (![q1, median, q3].every(valid) || !q1 || q1 > median || median > q3) return null
  if (q1 === q3) return Number(median >= threshold)
  const sd = (Math.log(q3) - Math.log(q1)) / (2 * 0.6745)
  const z = Math.log(threshold / median) / sd
  // Integrate the normal density using the convergent Taylor series for
  // (CDF(z) - 0.5) / density(z) = z + z³/3 + z⁵/(3·5) + ...
  if (Math.abs(z) > 8) return z > 0 ? 0 : 1
  let term = z, sum = z
  for (let i = 3; i < 401; i += 2) {
    term *= z * z / i
    if (sum + term === sum) break
    sum += term
  }
  const tail = 0.5 - sum * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI)
  return Math.min(1, Math.max(0, tail))
}

export function transitCoverage(stops: number | null, areaKm2: number, miles: number) {
  if (!valid(stops) || !valid(areaKm2) || !areaKm2) return null
  return -Math.expm1(-stops * Math.PI * (miles * 1.609344) ** 2 / areaKm2)
}

function parameters(changes: Params) {
  const p = { ...defaults, ...changes }
  for (const [key, v] of Object.entries(p)) {
    if (!Object.hasOwn(specs, key) || !valid(v) || (specs[key].unit === 'share' && v > 1))
      throw new RangeError('Invalid assumption ' + key)
  }
  if (!p.term || !p.dti || !p.aduSqft || !p.occupancy || p.opex >= 1 || p.feeCut > p.feeTotal)
    throw new RangeError('Invalid financing assumptions')
  return p
}

function base(r: Row, p: Params) {
  const builtPerYear = r.built2020 / recent
  const growth = populationGrowth(r)
  const homesPerResident = growth ? builtPerYear / growth.perYear : null
  const gross = growth ? homesPerResident! * growth.projected : years * builtPerYear
  const lossRate = lossRateFor(r, p.lossScale)
  const loss = years * r.units * lossRate
  return { gross, loss, baseline: gross - loss, builtPerYear, lossRate,
    growthMethod: growth ? 'population' as const : 'pace' as const, homesPerResident,
    residentsPerYear: growth?.perYear ?? null, growthRate: growth?.rate ?? null,
    projectedResidents: growth?.projected ?? null }
}

function accessory(r: Row, p: Params) {
  const cost = p.costSqft * p.aduSqft
  const need = Math.max(0, p.finShare * cost - p.subsidy)
  const monthly = payment(need, p.rate, p.term)
  const incomeNeeded = 12 * monthly / p.dti
  const mortKnown = valid(r.withMort) && valid(r.ownUnits) && r.ownUnits > 0 && r.withMort <= r.ownUnits
  const pctMort = mortKnown ? r.withMort / r.ownUnits : constants.fallbackMortgage.value
  const capacity = p.cltv - p.remBal * pctMort
  const valueNeeded = !need ? 0 : capacity > 0 ? need / capacity : null
  const shareValue = valueNeeded === null ? 0 : valueShare(r.p25, r.p50, r.p75, valueNeeded)
  const shareIncome = !need ? 1 : shareAbove(r.income, incomeEdges, incomeNeeded)
  const owners = r.ownDet + r.ownAtt
  const lotOk = r.ownDet * p.lotDet + r.ownAtt * p.lotAtt
  const able = !valid(r.ownDet) || !valid(r.ownAtt) ? null :
    lotOk === 0 ? 0 : shareValue === null || shareIncome === null ? null : lotOk * shareValue * shareIncome
  const adu = !p.uptake ? 0 : able === null ? null : able * p.uptake
  return { cost, need, payment: monthly, incomeNeeded, mortKnown, pctMort, valueNeeded,
    shareValue, shareIncome, owners, lotOk, able, adu }
}

function transit(r: Row, p: Params) {
  const coverage = transitCoverage(r.stops, r.areaKm2, p.todMiles)
  const lots = r.sfDet + r.sfAtt
  return { coverage, lots, tod: coverage === null || !valid(r.sfDet) || !valid(r.sfAtt)
    ? null : lots * coverage * p.todExtra * p.todRedev }
}

function fee(r: Row, p: Params) {
  const hard = valid(r.hardCost) && r.hardCost ? r.hardCost * p.hardScale : null
  const costOld = hard === null ? null : hard + p.softCost + p.feeTotal
  const costNew = costOld === null ? null : costOld - p.feeCut
  const factor = (p.capRate + p.spread) / (12 * p.occupancy * (1 - p.opex))
  const rentOld = costOld === null ? null : costOld * factor
  const rentNew = costNew === null ? null : costNew * factor
  const feasOld = rentOld === null ? null : shareAbove(r.rent, rentEdges, rentOld)
  const feasNew = rentNew === null ? null : shareAbove(r.rent, rentEdges, rentNew)
  const rentalPool = valid(r.occupiedUnits) && valid(r.renterUnits) && r.occupiedUnits > 0 && r.renterUnits <= r.occupiedUnits
    ? base(r, p).gross * r.renterUnits / r.occupiedUnits * p.rentalPoolScale : null
  // A difference of shares stays defined when the old high-rent tail is zero.
  const fees = !p.feeCut || rentalPool === 0 ? 0 :
    rentalPool === null || feasOld === null || feasNew === null ? null : rentalPool * Math.max(0, feasNew - feasOld)
  return { hard, costOld, costNew, rentOld, rentNew, feasOld, feasNew, rentalPool, fees }
}

export function breakdown(row: Row, params: Params = defaults) {
  const p = parameters(params)
  return { ...base(row, p), ...accessory(row, p), ...transit(row, p), ...fee(row, p) }
}

export function backtest(r: Row, params: Params = defaults) {
  if (![r.oldUnits, r.oldBuilt, r.units].every(valid) || !r.oldUnits) return null
  // Checks the building pace and loss rate. Population estimates for the
  // 2014-18 period are not part of this snapshot.
  const predicted = years * (r.oldBuilt / previous / r.oldUnits - lossRateFor(r, parameters(params).lossScale))
  const actual = (r.units - r.oldUnits) / r.oldUnits
  return { predicted, actual, error: predicted - actual }
}

// Between rent-bracket boundaries, every county is affine in the changing
// input or its shared reciprocal. Include all interior knots before taking
// bounds, since endpoints alone can miss an interior statewide maximum.
function feeKnots(rows: Row[], p: Params, key: string, lo: number, hi: number) {
  const values = new Set<number>()
  const grossFactor = 12 * p.occupancy * (1 - p.opex)
  const required = p.capRate + p.spread
  for (const r of rows) {
    if (!r.hardCost) continue
    for (const cut of [0, p.feeCut]) {
      const fixed = p.softCost + p.feeTotal - cut
      const cost = r.hardCost * p.hardScale + fixed
      if (!cost) continue
      for (const edge of rentEdges.slice(1)) {
        let x: number
        switch (key) {
          case 'capRate': x = edge * grossFactor / cost - p.spread; break
          case 'spread': x = edge * grossFactor / cost - p.capRate; break
          case 'occupancy': x = required * cost / (12 * edge * (1 - p.opex)); break
          case 'opex': x = 1 - required * cost / (12 * edge * p.occupancy); break
          case 'hardScale': x = (edge * grossFactor / required - fixed) / r.hardCost; break
          case 'softCost': x = edge * grossFactor / required - cost + p.softCost; break
          default: continue
        }
        if (lo < x && x < hi) values.add(x)
      }
    }
  }
  return values
}

function total(rows: Row[], p: Params, scenario: Scenario) {
  let sum = 0
  for (const row of rows) {
    const v = scenario === 'baseline' ? base(row, p).baseline :
      scenario === 'adu' ? accessory(row, p).adu :
      scenario === 'tod' ? transit(row, p).tod : fee(row, p).fees
    if (v === null || !Number.isFinite(v)) return null
    sum += v
  }
  return sum
}

export function analyze(rows: Row[], params: Params = defaults) {
  const p = parameters(params)
  const results: Record<Scenario, Result | null> = { baseline: null, adu: null, tod: null, fees: null }
  if (!rows.length || rows.some(r => !valid(r.units) || !valid(r.built2020))) return results
  const baseline = total(rows, p, 'baseline')
  if (baseline === null) return results
  for (const scenario of scenarios) {
    // Transit adds only counties with observed records. Other reforms add only
    // counties whose Census inputs support the estimate, and report the count.
    // The statewide baseline stays whole.
    const subset = scenario === 'tod' ? rows.filter(r => r.stops !== null)
      : scenario === 'baseline' ? rows
      : rows.filter(r => total([r], p, scenario) !== null)
    const center = subset.length ? total(subset, p, scenario) : null
    if (center === null) continue
    let low = center, high = center
    const drivers: Driver[] = []
    for (const [key, s] of Object.entries(specs)) {
      if (s.scope !== scenario || s.low === s.high) continue
      const evaluate = (x: number) => total(subset, { ...p, [key]: x }, scenario)
      const a = evaluate(s.low), b = evaluate(s.high)
      if (a === null || b === null) continue
      drivers.push({ key, low: a, high: b })
      low = Math.min(low, a, b)
      high = Math.max(high, a, b)
      if (scenario === 'fees') {
        for (const x of feeKnots(rows, p, key, s.low, s.high)) {
          const v = evaluate(x)
          if (v !== null) { low = Math.min(low, v); high = Math.max(high, v) }
        }
      }
    }
    drivers.sort((a, b) => Math.abs(b.high - b.low) - Math.abs(a.high - a.low))
    const isBase = scenario === 'baseline'
    const offset = isBase ? 0 : baseline
    results[scenario] = { net: offset + center, low: offset + low, high: offset + high,
      delta: isBase ? 0 : center, deltaLow: isBase ? 0 : low, deltaHigh: isBase ? 0 : high,
      drivers, covered: subset.length, total: rows.length }
  }
  return results
}
