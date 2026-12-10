// Data Dwellers Scenario Tool
// Every number comes live from the ACS 5-year API (2019-2023), by state or city.

const CENSUS = "https://api.census.gov/data";
const API = `${CENSUS}/2023/acs/acs5`;
const HORIZON = 5;

// A 5-year ACS pools 5 survey years, so "built since year X" counts homes built
// between X and each survey year, averaged. This returns that average (in years).
function exposure(acsEndYear, sinceYear) {
  let total = 0;
  for (let y = acsEndYear - 4; y <= acsEndYear; y++) total += Math.max(0, y - sinceYear + 0.5);
  return total / 5;
}
const ACS_NEW_YEARS = exposure(2023, 2020); // = 1.6 years for "built 2020 or later"

// ACS variables we need
const VARS = {
  units: "B25001_001E",     // housing units
  built2020: "B25034_002E", // built 2020 or later
  p25: "B25076_001E",       // home value, lower quartile
  p50: "B25077_001E",       // median
  p75: "B25078_001E",       // upper quartile
  ownUnits: "B25081_001E",  // owner units (mortgage status)
  withMort: "B25081_002E",  // with a mortgage
  ownDet: "B25032_003E",    // owner-occupied, 1-unit detached
  ownAtt: "B25032_004E",    // owner-occupied, 1-unit attached
  sfDet: "B25024_002E",     // all 1-unit detached homes
  sfAtt: "B25024_003E",     // all 1-unit attached homes
};
const INCOME = Array.from({ length: 11 }, (_, i) => `B25118_${String(i + 3).padStart(3, "0")}E`);
const INC_LO = [0, 5, 10, 15, 20, 25, 35, 50, 75, 100, 150].map((x) => x * 1000);
const INC_HI = [5, 10, 15, 20, 25, 35, 50, 75, 100, 150, 250].map((x) => x * 1000);
// Contract rent brackets (B25056_003 to _026)
const RENT = Array.from({ length: 24 }, (_, i) => `B25056_${String(i + 3).padStart(3, "0")}E`);
const RENT_LO = [0, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750,
                 800, 900, 1000, 1250, 1500, 2000, 2500, 3000, 3500];
const RENT_HI = [...RENT_LO.slice(1), 5000];

// Share of a bracketed distribution at or above a threshold (linear within brackets)
function shareAbove(counts, lo, hi, threshold) {
  const total = counts.reduce((a, b) => a + b, 0);
  const above = counts.reduce((s, c, i) =>
    s + c * Math.min(Math.max((hi[i] - threshold) / (hi[i] - lo[i]), 0), 1), 0);
  return total ? above / total : 0;
}

let scenario = "baseline";
let data = null;

// ---------- helpers ----------
const $ = (id) => document.getElementById(id);
const inputVal = (id) => parseFloat($(id).value);   // the assumption as typed

// ---------- policy options: each one adjusts assumptions (PLACEHOLDER sizes) ----------
const POLICIES = {
  baseline: [],
  adu: [
    { id: "aduGrant", label: "$25k ADU grant", why: "borrow $25k less", effect: { subsidy: { add: 25000 } } },
    { id: "aduPlans", label: "Pre-approved ADU plans", why: "cost −15%, uptake ×1.5",
      effect: { costSqft: { mult: 0.85 }, uptake: { mult: 1.5 } } },
    { id: "aduSmall", label: "Allow smaller ADUs (400 sqft)", why: "cheaper, more lots fit",
      effect: { aduSqft: { set: 400 }, lotDet: { mult: 1.3 }, lotAtt: { mult: 2 } } },
  ],
  tod: [
    { id: "tod4", label: "Up to 4 homes per lot near transit", why: "3 extra units per lot", effect: { todExtra: { set: 3 } } },
    { id: "tod1mi", label: "Count 1 mile from stops", why: "buffer 1 mile", effect: { todMiles: { set: 1 } } },
    { id: "todByRight", label: "By-right approval near transit", why: "redevelopment ×1.5", effect: { todRedev: { mult: 1.5 } } },
  ],
  fees: [
    { id: "feeWaive", label: "Waive fees fully", why: "cut $50k, not $25k", effect: { feeCut: { set: 50000 } } },
    { id: "feeParking", label: "Pair with a parking cut", why: "hard cost −10%", effect: { hardUnit: { mult: 0.9 } } },
    { id: "feeFast", label: "Faster permitting", why: "soft cost −10%", effect: { softCost: { mult: 0.9 } } },
  ],
};
const activePolicies = new Set();

// An assumption after the ticked policy options are applied
const num = (id) => applyPolicies(id, inputVal(id));
function applyPolicies(id, v) {
  for (const list of Object.values(POLICIES)) for (const p of list) {
    const e = activePolicies.has(p.id) && p.effect[id];
    if (!e) continue;
    if ("set" in e) v = e.set;
    if ("mult" in e) v *= e.mult;
    if ("add" in e) v += e.add;
  }
  return v;
}

function showPolicies() {
  const list = POLICIES[scenario];
  $("policies").innerHTML = list.length
    ? `<label>Policy options</label>` + list.map((p) => `
        <label class="policy"><input type="checkbox" data-p="${p.id}" ${activePolicies.has(p.id) ? "checked" : ""}>
          ${p.label} <span class="note">(${p.why})</span></label>`).join("")
    : `<span class="note">Baseline = current rules, no policy change.</span>`;
  $("policies").querySelectorAll("input").forEach((box) => box.addEventListener("change", () => {
    box.checked ? activePolicies.add(box.dataset.p) : activePolicies.delete(box.dataset.p);
    render(); drawMap();
  }));
}
const fmt = (x) => Math.round(x).toLocaleString();
const pct = (x) => (x * 100).toFixed(2) + "%";

function keyParam() {
  const k = $("key").value.trim();
  return k ? `&key=${k}` : "";
}

async function acs(get, forGeo, inGeo = "", base = API) {
  const url = `${base}?get=${get}&for=${forGeo}${inGeo ? "&in=" + inGeo : ""}${keyParam()}`;
  let res;
  try {
    res = await fetch(url);
  } catch {
    // The API answers a missing/invalid key with a page that has no CORS header,
    // so the browser reports it as a CORS error.
    throw new Error("The Census API refused the request. Check that your API key is correct.");
  }
  if (!res.ok) throw new Error(`Census API error ${res.status}. Check your API key.`);
  return res.json(); // [header, ...rows]
}

// Standard normal CDF (for the home value curve)
function normCdf(z) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const erf = 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 +
    t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

// ---------- dropdowns ----------
async function loadStates() {
  const rows = (await acs("NAME", "state:*")).slice(1).sort((a, b) => a[0].localeCompare(b[0]));
  $("state").innerHTML = rows.map(([name, fips]) => `<option value="${fips}">${name}</option>`).join("");
  $("state").value = "42"; // Pennsylvania
  await loadCounties();
}

async function loadCounties() {
  const rows = (await acs("NAME", "county:*", `state:${$("state").value}`))
    .slice(1).sort((a, b) => a[0].localeCompare(b[0]));
  $("county").innerHTML = `<option value="">Whole state</option>` +
    rows.map(([name, , county]) => `<option value="${county}">${name.split(",")[0]}</option>`).join("");
  $("place").innerHTML = `<option value="">Whole county</option>`;
  $("place").disabled = true;
  backtestErr = {}; tractFeatures = []; tractData = {};
  d3.select("#map").call(zoom.transform, d3.zoomIdentity);
  await Promise.all([loadData(), loadCountyData()]);
}

async function loadCountyData() {
  const get = ["NAME", ...Object.values(VARS), ...INCOME, ...RENT].join(",");
  const rows = await acs(get, "county:*", `state:${$("state").value}`);
  countyData = Object.fromEntries(rows.slice(1).map((r) => {
    const d = parseRow(rows[0], r);
    return [d.fips, d];
  }));
  drawMap();
  loadStops().then(() => { render(); drawMap(); })
    .catch(() => ($("status").textContent = "Couldn't load transit stops (National Transit Map)."));
}

// Cities and towns inside a county (Census "county subdivisions")
async function loadPlaces() {
  const st = $("state").value, co = $("county").value;
  $("place").innerHTML = `<option value="">Whole county</option>`;
  $("place").disabled = !co;
  loadTracts().catch((e) => ($("status").textContent = "Couldn't load tracts: " + e.message));
  if (co) {
    const rows = (await acs("NAME", "county subdivision:*", `state:${st} county:${co}`))
      .slice(1).sort((a, b) => a[0].localeCompare(b[0]));
    $("place").innerHTML += rows.map(([name, , , sub]) =>
      `<option value="${sub}">${name.split(",")[0]}</option>`).join("");
  }
  await loadData();
}

// ---------- data ----------
// Turn one ACS row into the numbers the models use
function parseRow(header, values) {
  const raw = Object.fromEntries(header.map((h, i) => [h, Number(values[i])]));
  const clean = (v) => (v >= 0 ? v : NaN); // ACS uses negative codes for missing
  const d = Object.fromEntries(Object.entries(VARS).map(([k, v]) => [k, clean(raw[v])]));
  d.income = INCOME.map((v) => clean(raw[v]) || 0);
  d.rent = RENT.map((v) => clean(raw[v]) || 0);
  d.name = values[header.indexOf("NAME")]?.split(",")[0];
  d.fips = values[header.indexOf("state")] + (values[header.indexOf("county")] || "");
  d.geoid = d.fips + (values[header.indexOf("tract")] || "");   // 11 digits for a tract
  return d;
}
async function loadData() {
  $("status").textContent = "Loading ACS data…";
  try {
    const get = [...Object.values(VARS), ...INCOME, ...RENT].join(",");
    const st = $("state").value, co = $("county").value, pl = $("place").value;
    const rows = pl ? await acs(get, `county subdivision:${pl}`, `state:${st} county:${co}`)
               : co ? await acs(get, `county:${co}`, `state:${st}`)
               : await acs(get, `state:${st}`);
    data = parseRow(rows[0], rows[1]);
    $("status").textContent = "";
    render();
  } catch (e) {
    $("status").textContent = e.message;
  }
}

// ---------- models ----------
function baseline(d) {
  const newPerYr = d.built2020 / ACS_NEW_YEARS;
  const lostPerYr = d.units * num("lossRate");
  return (newPerYr - lostPerYr) * HORIZON;
}

// ADU: owners whose home equity and income cover the build (ADU_decision_maker_v2)
function aduHomes(d, uptake = num("uptake")) {
  const need = Math.max(0.9 * num("costSqft") * num("aduSqft") - num("subsidy"), 0); // mortgage covers 90%, less any grant
  const r = num("rate") / 12, n = 20 * 12;
  const payment = need * r / (1 - Math.pow(1 + r, -n));
  const incomeNeeded = (12 * payment) / 0.45;                 // DTI <= 45%

  // Share of homes worth enough: log-normal curve through the ACS quartiles
  const pctMort = d.withMort / d.ownUnits || 0.6;
  const valueNeeded = need / (0.85 - 0.5 * pctMort);          // 85% CLTV minus est. balance
  const sd = (Math.log(d.p75) - Math.log(d.p25)) / (2 * 0.6745);
  const shareValue = 1 - normCdf((Math.log(valueNeeded) - Math.log(d.p50)) / sd);

  // Share of owner households earning enough (linear within income brackets)
  const shareIncome = shareAbove(d.income, INC_LO, INC_HI, incomeNeeded);

  const lotOk = d.ownDet * num("lotDet") + d.ownAtt * num("lotAtt");
  return lotOk * (shareValue || 0) * shareIncome * uptake;
}

// TOD (TOD_-_Data_Schema_for_Model): single-family lots near transit stops can add units.
// Share of a county's land within the buffer of a stop, allowing for overlapping buffers.
function todCoverage(fips) {
  const tract = fips.length === 11;
  const stops = tract ? stopsByTract[fips] : stopsByCounty[fips];
  const area = tract ? tractArea[fips] : countyArea[fips];
  if (stops === undefined || !area) return NaN;
  const buffer = Math.PI * (num("todMiles") * 1.609) ** 2;   // km²
  return 1 - Math.exp(-stops * buffer / area);
}
function todHomes(d, redev = num("todRedev")) {
  let cov;
  if (d.geoid.length === 11) cov = todCoverage(d.geoid);      // a tract
  else if (d.fips.length === 5) cov = todCoverage(d.fips);    // county or a town in it
  else {                                                       // whole state: weighted by lots
    const cs = Object.values(countyData);
    const w = cs.reduce((s, c) => s + (c.sfDet + c.sfAtt), 0);
    cov = cs.reduce((s, c) => s + todCoverage(c.fips) * (c.sfDet + c.sfAtt), 0) / w;
  }
  return (d.sfDet + d.sfAtt) * cov * num("todExtra") * redev;
}

// Hard cost per unit: BPS permit value ÷ units (data/bps_hard_cost.json, made by R/bps_hard_cost.R).
// Uses the county, then the state, then the US value. A typed value overrides it.
let bpsCost = {};
fetch("data/bps_hard_cost.json").then((r) => r.json())
  .then((j) => { bpsCost = j; render(); drawMap(); }).catch(() => {});
function hardCost(d) {
  const typed = $("hardUnit").value.trim();
  if (typed) return { cost: parseFloat(typed), source: "your input" };
  if (bpsCost[d.fips]) return { cost: bpsCost[d.fips], source: "BPS, this county" };
  if (bpsCost[d.fips.slice(0, 2)]) return { cost: bpsCost[d.fips.slice(0, 2)], source: "BPS, state average" };
  if (bpsCost.US) return { cost: bpsCost.US, source: "BPS, US average" };
  return { cost: 225000, source: "placeholder (BPS file not found)" };
}

// Developer fee cut (developer_fee_decision_maker_v2): a project is built when
// NOI / development cost clears the required yield on cost (cap rate + spread).
// New construction = baseline x (share of rents that clear with the cut / share without).
function feeHomes(d, cap = num("capRate")) {
  const required = cap + num("spread");
  const hard = hardCost(d).cost;
  const costOld = hard + inputVal("softCost");                                              // today
  const costNew = applyPolicies("hardUnit", hard) + num("softCost") - num("feeCut");      // with policies
  const noiPerRent = 12 * num("occupancy") * (1 - num("opex")); // $ NOI per $1 monthly rent
  const feasOld = shareAbove(d.rent, RENT_LO, RENT_HI, required * costOld / noiPerRent);
  const feasNew = shareAbove(d.rent, RENT_LO, RENT_HI, required * costNew / noiPerRent);
  const newBuild = (d.built2020 / ACS_NEW_YEARS) * HORIZON;
  return feasOld > 0 ? newBuild * (feasNew / feasOld - 1) : 0;
}

// ---------- transit stops (BTS National Transit Map) ----------
const NTM = "https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/" +
            "NTAD_National_Transit_Map_Stops/FeatureServer/0/query";
let stopsByCounty = {}, countyArea = {}, stopPts = [];

async function loadStops() {
  stopsByCounty = {}; stopPts = [];
  const features = await stateFeatures();
  const [[w, s], [e, n]] = d3.geoBounds({ type: "FeatureCollection", features });
  const pts = [];
  for (let offset = 0; ; ) {               // the service returns 2,000 stops per page
    const p = new URLSearchParams({ where: "1=1", geometry: `${w},${s},${e},${n}`,
      geometryType: "esriGeometryEnvelope", inSR: 4326, spatialRel: "esriSpatialRelIntersects",
      returnGeometry: true, outSR: 4326, f: "json", resultOffset: offset, resultRecordCount: 2000 });
    const page = (await (await fetch(`${NTM}?${p}`)).json()).features || [];
    pts.push(...page.map((f) => [f.geometry.x, f.geometry.y]));
    offset += page.length;
    if (page.length < 2000) break;
  }
  stopPts = pts;
  for (const f of features) {              // count stops inside each county
    stopsByCounty[f.id] = countInside(f, pts);
    countyArea[f.id] = d3.geoArea(f) * 6371 ** 2;   // km²
  }
  countTractStops();
}

function countInside(f, pts) {
  const [[a, b], [c, d]] = d3.geoBounds(f);
  return pts.filter(([x, y]) => x >= a && x <= c && y >= b && y <= d && d3.geoContains(f, [x, y])).length;
}

// ---------- render ----------
const EXPLAIN = {
  baseline: [
    "Driver: the recent pace of construction (ACS homes built 2020 or later) minus a yearly loss rate.",
    "Can't tell you: future market swings, or projects already in the pipeline.",
  ],
  adu: [
    "Driver: owners of single-family homes whose equity covers 90% of the ADU cost and whose income keeps DTI at or under 45%.",
    "Uptake (the share who actually build) moves the result most; the range halves and doubles it.",
    "Can't tell you: lot-by-lot rules, setbacks, or local permit hurdles.",
  ],
  tod: [
    "Driver: single-family lots within the transit buffer that are allowed extra units, times the share redeveloped in 5 years (the range halves and doubles it).",
    "Transit stops come from the BTS National Transit Map; a county's share of land near a stop sets how many lots qualify.",
    "Can't tell you: service frequency, which lots are actually zoned residential, or local parking rules.",
  ],
  fees: [
    "Driver: a project is built when its rent-based NOI ÷ development cost clears the required yield (cap rate + spread). Cutting the fee lowers cost, so more rents clear.",
    "New construction grows by (share clearing with the cut ÷ share clearing without). The range moves the cap rate ±0.5 pt.",
    "Can't tell you: whether savings reach renters, local fee schedules, or lot supply. Small areas with few high rents can swing a lot.",
  ],
};

function render() {
  if (!data) return;
  const base = baseline(data);
  const results = {
    baseline: { net: base, lo: base, hi: base },
    adu: { net: base + aduHomes(data), lo: base + aduHomes(data, num("uptake") / 2), hi: base + aduHomes(data, num("uptake") * 2) },
    tod: { net: base + todHomes(data), lo: base + todHomes(data, num("todRedev") / 2), hi: base + todHomes(data, num("todRedev") * 2) },
    fees: (() => {
      const a = feeHomes(data, num("capRate") + 0.005), b = feeHomes(data, num("capRate") - 0.005);
      return { net: base + feeHomes(data), lo: base + Math.min(a, b), hi: base + Math.max(a, b) };
    })(),
  };
  const r = results[scenario];

  $("today").textContent = fmt(data.units);
  if (!r || !Number.isFinite(r.net)) { // still loading (transit stops)
    ["net", "pct"].forEach((id) => ($(id).textContent = "–"));
    ["netRange", "pctRange"].forEach((id) => ($(id).textContent = "loading transit stops…"));
  } else {
    $("net").textContent = fmt(r.net);
    $("pct").textContent = pct(r.net / data.units);
    const showRange = scenario !== "baseline";
    $("netRange").textContent = showRange ? `range ${fmt(r.lo)} – ${fmt(r.hi)}` : "";
    $("pctRange").textContent = showRange ? `range ${pct(r.lo / data.units)} – ${pct(r.hi / data.units)}` : "";
  }

  const names = { baseline: "Baseline", adu: "ADUs", tod: "Transit-oriented", fees: "50% fee cut" };
  const ok = (x) => x && Number.isFinite(x.net);
  const max = Math.max(...Object.values(results).map((x) => (ok(x) ? x.net : 0)), 1);
  $("bars").innerHTML = Object.entries(results).map(([s, x]) => `
    <div class="bar-row">
      <div>${names[s]}</div>
      <div>${ok(x) ? `<div class="bar ${s === scenario ? "selected" : ""}" style="width:${Math.max(x.net / max, 0) * 100}%"></div>`
              : `<span class="note">loading…</span>`}</div>
      <div>${ok(x) ? pct(x.net / data.units) : "–"}</div>
    </div>`).join("");

  const on = POLICIES[scenario].filter((p) => activePolicies.has(p.id)).map((p) => p.label);
  const lines = [...EXPLAIN[scenario], ...(on.length ? [`Policy options on: ${on.join(", ")}.`] : [])];
  if (scenario === "fees") {
    const h = hardCost(data);
    lines.push(`Hard cost used: $${fmt(h.cost)} per unit (${h.source}).`);
  }
  $("explain").innerHTML = lines.map((t) => `<li>${t}</li>`).join("");
}

// ---------- backtest: rural vs urban counties ----------
// Run the baseline from the 2014-2018 ACS, then compare with the change in
// housing units actually measured by the 2019-2023 ACS.
async function runBacktest() {
  const st = $("state").value;
  $("btStatus").textContent = "Loading county data…";
  try {
    const [old, now, dec] = await Promise.all([
      acs("NAME,B25001_001E,B25034_002E", "county:*", `state:${st}`, `${CENSUS}/2018/acs/acs5`),
      acs("B25001_001E", "county:*", `state:${st}`),
      acs("P2_001N,P2_003N", "county:*", `state:${st}`, `${CENSUS}/2020/dec/dhc`),
    ]);
    const byCounty = (rows) => Object.fromEntries(rows.slice(1).map((r) => [r[r.length - 1], r]));
    const nowBy = byCounty(now), decBy = byCounty(dec);
    const years = exposure(2018, 2014); // "built 2014 or later" in the 2014-2018 ACS

    const counties = old.slice(1).map(([name, units, built, , fips]) => {
      units = +units;
      const predicted = (built / years - units * num("lossRate")) * HORIZON / units;
      const actual = (+nowBy[fips][0] - units) / units;
      const ruralShare = +decBy[fips][1] / +decBy[fips][0];
      backtestErr[st + fips] = predicted - actual;
      return { name: name.split(",")[0], type: ruralShare >= 0.5 ? "Rural" : "Urban",
               predicted, actual, error: predicted - actual };
    });

    const summary = ["Urban", "Rural"].map((type) => {
      const c = counties.filter((x) => x.type === type);
      const mean = (f) => c.reduce((s, x) => s + f(x), 0) / (c.length || 1);
      return { type, n: c.length, predicted: mean((x) => x.predicted), actual: mean((x) => x.actual),
               mae: mean((x) => Math.abs(x.error)), bias: mean((x) => x.error) };
    });

    const pp = (x) => (x * 100).toFixed(2) + " pts";
    $("btSummary").innerHTML = `
      <tr><th>Counties</th><th>Number</th><th>Predicted growth</th><th>Actual growth</th>
          <th>Avg. error</th><th>Bias</th></tr>` +
      summary.map((s) => `<tr><td>${s.type}</td><td>${s.n}</td><td>${pct(s.predicted)}</td>
          <td>${pct(s.actual)}</td><td>${pp(s.mae)}</td><td>${s.bias > 0 ? "+" : ""}${pp(s.bias)}</td></tr>`).join("");

    $("btCounties").innerHTML = `<tr><th>County</th><th>Type</th><th>Predicted</th><th>Actual</th><th>Error</th></tr>` +
      counties.sort((a, b) => Math.abs(b.error) - Math.abs(a.error)).map((c) =>
        `<tr><td>${c.name}</td><td>${c.type}</td><td>${pct(c.predicted)}</td><td>${pct(c.actual)}</td><td>${pp(c.error)}</td></tr>`).join("");
    $("btStatus").textContent = "";
    drawMap();
  } catch (e) {
    $("btStatus").textContent = e.message;
  }
}

// ---------- tracts for the selected county (map drill-down) ----------
const TIGER = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Tracts_Blocks/MapServer/10/query";
let tractData = {}, tractFeatures = [], stopsByTract = {}, tractArea = {};

async function loadTracts() {
  const st = $("state").value, co = $("county").value;
  tractData = {}; tractFeatures = [];
  if (!co) return drawMap();
  $("status").textContent = "Loading census tracts…";
  const get = ["NAME", ...Object.values(VARS), ...INCOME, ...RENT].join(",");
  const p = new URLSearchParams({ where: `STATE='${st}' AND COUNTY='${co}'`, outFields: "GEOID",
                                  outSR: 4326, f: "geojson" });
  const [rows, geo] = await Promise.all([
    acs(get, "tract:*", `state:${st} county:${co}`),
    fetch(`${TIGER}?${p}`).then((r) => r.json()),
  ]);
  tractData = Object.fromEntries(rows.slice(1).map((r) => { const d = parseRow(rows[0], r); return [d.geoid, d]; }));
  tractFeatures = geo.features.map((f) => {
    // ArcGIS draws rings the opposite way to d3; flip them if the shape comes out "inside out"
    if (d3.geoArea(f) > 2 * Math.PI) f.geometry.coordinates = f.geometry.type === "Polygon"
      ? f.geometry.coordinates.map((r) => r.reverse())
      : f.geometry.coordinates.map((poly) => poly.map((r) => r.reverse()));
    f.id = f.properties.GEOID;
    return f;
  });
  countTractStops();
  $("status").textContent = "";
  d3.select("#map").call(zoom.transform, d3.zoomIdentity);
  drawMap();
}

function countTractStops() {
  stopsByTract = {};
  if (!stopPts.length) return;
  for (const f of tractFeatures) {
    stopsByTract[f.id] = countInside(f, stopPts);
    tractArea[f.id] = d3.geoArea(f) * 6371 ** 2;
  }
}

// ---------- map: counties in the selected state ----------
const PAL = ["#ffffd9", "#edf8b1", "#c7e9b4", "#7fcdbb", "#41b6c4",
             "#1d91c0", "#225ea8", "#253494", "#081d58"];
let countyData = {}, backtestErr = {}, topo = null;

const LAYERS = {
  baseline: { title: "Baseline growth, 5 yrs", value: (d) => baseline(d) / d.units, fmt: pct },
  adu: { title: "Homes added by ADUs (% of stock)", value: (d) => aduHomes(d) / d.units, fmt: pct },
  tod: { title: "Homes added by transit-oriented density (% of stock)", value: (d) => todHomes(d) / d.units, fmt: pct },
  fees: { title: "Homes added by the fee cut (% of stock)", value: (d) => feeHomes(d) / d.units, fmt: pct },
  stops: { title: "Transit stops", value: (d) => (d.geoid.length === 11 ? stopsByTract[d.geoid] : stopsByCounty[d.fips]),
           fmt: (x) => fmt(x) },
  error: { title: "Baseline error (predicted − actual)", value: (d) => (d.geoid.length === 11 ? undefined : backtestErr[d.fips]),
           fmt: (x) => (x > 0 ? "+" : "") + (x * 100).toFixed(2) + " pts", abs: true },
};

// County shapes for the selected state (US Census via us-atlas)
async function stateFeatures() {
  if (!topo) topo = await d3.json("https://cdn.jsdelivr.net/npm/us-atlas@3/counties-10m.json");
  return topojson.feature(topo, topo.objects.counties).features
    .filter((f) => f.id.startsWith($("state").value));
}

async function drawMap() {
  if (!Object.keys(countyData).length) return;
  const layerKey = $("layer").value;
  if (layerKey === "error" && !tractFeatures.length && !Object.keys(backtestErr).length)
    return runBacktest(); // redraws when done
  const st = $("state").value;
  const tracts = tractFeatures.length > 0;                 // a county is selected
  const features = tracts ? tractFeatures : await stateFeatures();
  const lookup = tracts ? tractData : countyData;
  $("mapTitle").textContent = tracts
    ? `Map: census tracts in ${countyData[st + $("county").value]?.name || "this county"}`
    : "Map: counties in this state";
  $("backToState").style.display = tracts ? "inline-block" : "none";
  const layer = LAYERS[layerKey];
  const val = (f) => lookup[f.id] && layer.value(lookup[f.id]);
  const shade = (x) => (layer.abs ? Math.abs(x) : x);
  const values = features.map(val).filter(Number.isFinite);
  const color = d3.scaleQuantile().domain(values.map(shade)).range(PAL);

  const svg = d3.select("#map").attr("viewBox", "0 0 800 500");
  const path = d3.geoPath(d3.geoMercator().fitSize([800, 500], { type: "FeatureCollection", features }));
  const g = svg.selectAll("g.counties").data([null]).join("g").attr("class", "counties");
  g.selectAll("path").data(features, (f) => f.id).join("path")
    .attr("d", path)
    .attr("fill", (f) => (Number.isFinite(val(f)) ? color(shade(val(f))) : "#eee"))
    .attr("stroke", "white")
    .attr("stroke-width", 0.5)
    .on("mousemove", (e, f) => {
      const d = lookup[f.id];
      $("tip").style.display = "block";
      $("tip").style.left = e.pageX + 12 + "px";
      $("tip").style.top = e.pageY + 12 + "px";
      $("tip").innerHTML = `<b>${d ? d.name : f.properties.name}</b><br>${
        Number.isFinite(val(f)) ? layer.fmt(val(f)) : "no data"}`;
    })
    .on("mouseleave", () => ($("tip").style.display = "none"))
    .on("click", (e, f) => { if (!tracts) { $("county").value = f.id.slice(2); loadPlaces(); } });

  // Legend: one swatch per color with the range it covers
  const breaks = [d3.min(values.map(shade)), ...color.quantiles(), d3.max(values.map(shade))];
  const lf = layer.abs ? (x) => (x * 100).toFixed(2) + " pts" : layer.fmt;
  if (!values.length) {
    $("legend").innerHTML = layerKey === "error" && tracts
      ? "<b>The error check is county-level only.</b> Click \"Back to state\" to see it."
      : "<b>No data for this layer yet.</b>";
    return;
  }
  $("legend").innerHTML = `<b>${layer.title}${layer.abs ? " — color shows size of error" : ""}</b>` +
    (tracts ? " <i>(tract estimates have wide margins of error)</i>" : "") + "<br>" +
    PAL.map((c, i) => `<span class="swatch" style="background:${c}"></span>${lf(breaks[i])}`).join(" ");
}

// Zoom: scroll or pinch to zoom, drag to pan, button to reset
const zoom = d3.zoom().scaleExtent([1, 12])
  .on("zoom", (e) => d3.select("#map g.counties").attr("transform", e.transform));
d3.select("#map").call(zoom);
$("resetZoom").addEventListener("click", () =>
  d3.select("#map").transition().duration(400).call(zoom.transform, d3.zoomIdentity));

// ---------- events ----------
$("backToState").addEventListener("click", () => {
  $("county").value = "";
  loadPlaces();
  d3.select("#map").call(zoom.transform, d3.zoomIdentity);
});
$("layer").addEventListener("change", drawMap);
$("btRun").addEventListener("click", runBacktest);
document.querySelectorAll(".scenarios button").forEach((btn) =>
  btn.addEventListener("click", () => {
    document.querySelectorAll(".scenarios button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    scenario = btn.dataset.s;
    showPolicies();
    render();
  })
);
$("state").addEventListener("change", loadCounties);
$("county").addEventListener("change", loadPlaces);
$("place").addEventListener("change", loadData);
document.querySelectorAll(".inputs input:not(#key)").forEach((i) =>
  i.addEventListener("input", () => { render(); drawMap(); }));
// Start once there's a key (remembered in this browser only, never in the code)
function start() {
  const k = $("key").value.trim();
  if (!k) return;
  try { localStorage.setItem("censusKey", k); } catch {}
  loadStates().catch((e) => ($("status").textContent = e.message));
}
$("key").addEventListener("change", start);
try { $("key").value = localStorage.getItem("censusKey") || ""; } catch {}
showPolicies();
start();