// Data Dwellers Scenario Tool
// Where the numbers come from (details in MODEL_AND_ASSUMPTIONS.md):
//   live    ACS 5-year 2019-2023 (Census API), transit stops (BTS National Transit Map)
//   files   data/bps_hard_cost.json (Census building permits), data/fred.json (FRED)
//   table   home loss rates from the American Housing Survey (AHS constant below)
//   user    everything in step 5 marked "You set"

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
// Homes by year built and by structure type: used for the loss risk score
const col = (table, from, to) => Array.from({ length: to - from + 1 }, (_, i) =>
  `${table}_${String(from + i).padStart(3, "0")}E`);
const AGE = col("B25034", 2, 11);   // newest to oldest
const TYPE = col("B25024", 2, 11);  // detached, attached, 2 ... 50+, mobile, boat/RV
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

// ---------- step 5: assumptions the user can change ----------
// pct: shown as a percent, stored as a share. only: the loss method that uses it.
const ASSUMPTIONS = [
  { group: "baseline", id: "lossRate", label: "My own yearly loss rate", unit: "%", pct: true, def: 0.2, step: 0.05, only: "own",
    src: "Placeholder. Used only with \"My own rate\"." },
  { group: "adu", id: "costSqft", label: "ADU cost per sq ft", unit: "$", def: 600, step: 10, src: "Team choice. California median was $250 in 2021 (<a href=\"https://ternercenter.berkeley.edu/blog/cci-adu-survey\" target=\"_blank\">UC Berkeley</a>)" },
  { group: "adu", id: "aduSqft", label: "ADU size", unit: "sq ft", def: 600, step: 50, src: "Average was 615 (<a href=\"https://www.urbandisplacement.org/wp-content/uploads/2021/09/Implementing-the-Backyard-Revolution.pdf\" target=\"_blank\">UC Berkeley, 2021</a>)" },
  { group: "adu", id: "rate", label: "Loan interest rate", unit: "%", pct: true, def: 7.5, step: 0.25, src: "Average home equity line, 2026 (<a href=\"https://experian.com/blogs/ask-experian/heloc-rates\" target=\"_blank\">Experian</a>)" },
  { group: "adu", id: "subsidy", label: "Grant per ADU", unit: "$", def: 0, step: 5000, src: "No grant today" },
  { group: "adu", id: "uptake", label: "Able owners who build, 5 yrs", unit: "%", pct: true, def: 2, step: 0.5, src: "Team judgment. Compare with <a href=\"https://www.pew.org/research-and-analysis/reports/2026/10/accessory-dwelling-units-can-meaningfully-boost-housing-supply\" target=\"_blank\">Pew, 2026</a>" },
  { group: "adu", id: "lotDet", label: "Detached lots that fit an ADU", unit: "%", pct: true, def: 50, step: 5, src: "Team judgment, no source found" },
  { group: "adu", id: "lotAtt", label: "Attached lots that fit an ADU", unit: "%", pct: true, def: 10, step: 5, src: "Team judgment, no source found" },
  { group: "tod", id: "todMiles", label: "Distance from a stop", unit: "miles", def: 0.5, step: 0.25, src: "US DOT guidance for rail; 0.25 for bus rapid transit (<a href=\"https://www.fhwa.dot.gov/ipd/value_capture/vcsp/business_economic_case_primer/appendix_b.aspx\" target=\"_blank\">FHWA</a>)" },
  { group: "tod", id: "todExtra", label: "Extra homes allowed per lot", unit: "homes", def: 2, step: 1, src: "Three homes per lot, as in <a href=\"https://pmc.ncbi.nlm.nih.gov/articles/PMC12345887\" target=\"_blank\">Auckland</a>" },
  { group: "tod", id: "todRedev", label: "Lots redeveloped, 5 yrs", unit: "%", pct: true, def: 1, step: 0.5, src: "Team judgment. Compare with <a href=\"https://www.lewis.ucla.edu/2025/07/30/95-low-rise-multifamily-with-tobias-peter\" target=\"_blank\">Seattle</a>" },
  { group: "fees", id: "feeCut", label: "Fee cut per home", unit: "$", def: 4000, step: 1000, src: "Half the US average apartment fee, $8,034 in 2019 (<a href=\"https://cayimby.org/wp-content/uploads/2024/06/TheImpactofFees-Report-v3.pdf\" target=\"_blank\">survey</a>)" },
  { group: "fees", id: "softCost", label: "Land, fees and other costs per home", unit: "$", def: 50000, step: 5000, src: "About 20% of total cost; land is 10\u201320% (<a href=\"https://www.brookings.edu/articles/making-apartments-more-affordable-starts-with-understanding-the-costs-of-building-them/\" target=\"_blank\">Brookings</a>)" },
  { group: "fees", id: "hardUnit", label: "Construction cost per home", unit: "$", def: "", step: 5000, src: "Blank = use building permit data" },
  { group: "fees", id: "bpsYear", label: "Year of the permit data", unit: "year", def: 2023, step: 1, src: "Middle of the 2021\u20132025 permits in our file" },
  { group: "fees", id: "permitRatio", label: "Permit value \u00f7 true construction cost", unit: "%", pct: true, def: 74, step: 2,
    src: "Permits understate cost. 2025 permits \u00f7 2025 spending (<a href=\"https://www.census.gov/construction/c30/pdf/pr202608.pdf\" target=\"_blank\">Census</a>)" },
  { group: "fees", id: "capRate", label: "Market cap rate", unit: "%", pct: true, def: 5.5, step: 0.25, src: "US average was 5.8% (<a href=\"https://mktgdocs.cbre.com/2299/705187f2-274b-4e93-b8ed-fd21ccc6cfc4-894136610/Q1_2026_U.S._Multifamily_Figur.pdf\" target=\"_blank\">CBRE, 2026</a>)" },
  { group: "fees", id: "spread", label: "Extra return developers need", unit: "%", pct: true, def: 1.5, step: 0.25, src: "Typical target is 1.5\u20132 points (<a href=\"https://www.mmcginvest.com/post/from-pro-forma-to-value-converting-development-cash-flows-into-a-defensible-feasibility-study\" target=\"_blank\">MMCG</a>)" },
  { group: "fees", id: "occupancy", label: "Homes occupied", unit: "%", pct: true, def: 95, step: 1, src: "US vacancy was 4.8% (<a href=\"https://mktgdocs.cbre.com/2299/705187f2-274b-4e93-b8ed-fd21ccc6cfc4-894136610/Q1_2026_U.S._Multifamily_Figur.pdf\" target=\"_blank\">CBRE, 2026</a>)" },
  { group: "fees", id: "opex", label: "Operating cost, share of rent", unit: "%", pct: true, def: 35, step: 5, src: "Leaves 62% of rent as income; industry average is 60% (<a href=\"https://www.naahq.org/sites/default/files/2022-10/2021%20Income_Expense%20IQ%20Executive%20Summary.pdf\" target=\"_blank\">NAA, 2021</a>)" },
];
const ASSUME = Object.fromEntries(ASSUMPTIONS.map((a) => [a.id, a]));
let nudge = {};   // used only by the sensitivity table: { id: multiplier }

// The assumption as typed (a blank or invalid box falls back to the default)
function inputVal(id) {
  const a = ASSUME[id];
  let v = parseFloat($(id).value);
  if (!Number.isFinite(v)) v = a.def;
  v = (a.pct ? v / 100 : v) * (nudge[id] ?? 1);
  return id === "occupancy" ? Math.min(v, 1) : v;   // can't fill more than every home
}
const isChanged = (a) => {
  const v = parseFloat($(a.id).value);
  return Number.isFinite(v) && v !== a.def;
};

function buildAssumptions() {
  $("assumptions").innerHTML = ASSUMPTIONS.map((a) => `
    <div class="field" data-field="${a.id}">
      <label for="${a.id}">${a.label}</label>
      <div class="box"><input id="${a.id}" type="number" step="${a.step}" value="${a.def}"
        ${a.id === "hardUnit" ? 'placeholder="from permits"' : ""}><span>${a.unit}</span></div>
      <div class="src">${a.src}</div>
      <div class="state"></div>
    </div>`).join("");
  $("assumptions").addEventListener("input", refresh);
  $("assumptions").addEventListener("click", (e) => {
    const id = e.target.dataset.reset;
    if (id) { $(id).value = ASSUME[id].def; refresh(); }
  });
  const lossChanged = () => {                      // the backtest used the old loss rate
    if (Object.keys(backtestErr).length) $("btStatus").textContent = "The loss assumption changed. Run this again.";
    backtestErr = {};
    refresh();
  };
  $("lossMethod").addEventListener("change", lossChanged);
  $("lossRate").addEventListener("change", lossChanged);
  $("resetAll").addEventListener("click", () => {
    ASSUMPTIONS.forEach((a) => ($(a.id).value = a.def));
    $("lossMethod").value = "ahs";
    activePolicies.clear(); showPolicies(); lossChanged();
  });
}

// Show the boxes this scenario uses, and mark what the user or a policy option changed
function showAssumptions() {
  let changed = 0;
  for (const a of ASSUMPTIONS) {
    const field = document.querySelector(`[data-field="${a.id}"]`);
    field.hidden = !(a.group === scenario || a.group === "baseline") || (a.only && a.only !== $("lossMethod").value);
    const mine = isChanged(a);
    if (mine) changed++;
    field.classList.toggle("changed", mine);
    const shown = (v) => (Math.round((a.pct ? v * 100 : v) * 100) / 100).toLocaleString() + (a.unit === "$" ? "" : " " + a.unit);
    const after = a.id === "hardUnit" ? null : num(a.id);
    const policy = after !== null && Math.abs(after - inputVal(a.id)) > 1e-9
      ? `<div>With policy options: <b>${a.unit === "$" ? "$" : ""}${shown(after)}</b></div>` : "";
    field.querySelector(".state").innerHTML = (mine
      ? `Changed by you. Default: ${a.def === "" ? "blank" : a.def.toLocaleString()} <button type="button" data-reset="${a.id}">Reset</button>` : "") + policy;
  }
  if ($("lossMethod").value !== "ahs") changed++;
  $("changedCount").textContent = changed ? `${changed} changed from default` : "All at default";
}
function refresh() { showAssumptions(); render(); drawMap(); }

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
    { id: "feeWaive", label: "Waive fees fully", why: "cut the full $8k average fee", effect: { feeCut: { set: 8000 } } },
    { id: "feeParking", label: "Pair with a parking cut", why: "construction cost −10%", effect: { hardUnit: { mult: 0.9 } } },
    { id: "feeFast", label: "Faster permitting", why: "land, fees and other costs −10%", effect: { softCost: { mult: 0.9 } } },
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
    refresh();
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

// The Census API allows 50 variables per call, so ask in groups and join the rows
const ACS_VARS = [...new Set([...Object.values(VARS), ...AGE, ...TYPE, ...INCOME, ...RENT])];
async function acsTable(vars, forGeo, inGeo = "", base = API) {
  const parts = [];
  for (let i = 0; i < vars.length; i += 45) parts.push(vars.slice(i, i + 45));
  const tables = await Promise.all(parts.map((p) => acs(["NAME", ...p].join(","), forGeo, inGeo, base)));
  const byGeo = {};
  tables.forEach(([header, ...rows], t) => rows.forEach((r) => {
    const geo = r.slice(parts[t].length + 1).join("|");     // the columns after the variables
    Object.assign((byGeo[geo] ||= {}), Object.fromEntries(header.map((h, i) => [h, r[i]])));
  }));
  return Object.values(byGeo);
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
  const st = $("state").value;
  const rows = await acsTable(ACS_VARS, "county:*", `state:${st}`);
  if ($("state").value !== st) return;                     // the user moved on
  countyData = Object.fromEntries(rows.map((r) => { const d = parseRow(r); return [d.fips, d]; }));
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
// Turn one ACS row (variable -> value) into the numbers the models use
const clean = (v) => (v !== null && v !== undefined && +v >= 0 ? +v : NaN); // ACS uses negative codes for missing
function parseRow(row) {
  const d = Object.fromEntries(Object.entries(VARS).map(([k, v]) => [k, clean(row[v])]));
  d.income = INCOME.map((v) => clean(row[v]) || 0);
  d.rent = RENT.map((v) => clean(row[v]) || 0);
  Object.assign(d, riskMix(row));
  d.name = row.NAME?.split(",")[0];
  d.fips = (row.state || "") + (row.county || "");
  d.geoid = d.fips + (row.tract || "");   // 11 digits for a tract
  return d;
}
async function loadData() {
  $("status").textContent = "Loading ACS data…";
  try {
    const st = $("state").value, co = $("county").value, pl = $("place").value;
    const rows = pl ? await acsTable(ACS_VARS, `county subdivision:${pl}`, `state:${st} county:${co}`)
               : co ? await acsTable(ACS_VARS, `county:${co}`, `state:${st}`)
               : await acsTable(ACS_VARS, `state:${st}`);
    data = parseRow(rows[0]);
    $("status").textContent = "";
    render();
  } catch (e) {
    $("status").textContent = e.message;
  }
}

// ---------- homes lost (American Housing Survey) ----------
// HUD, Components of Inventory Change 2015-2017, national report. Thousands of homes over two years.
//   units  homes standing in 2015                         (forward-looking Table A)
//   gone   permanent losses: demolished, disaster, moved, merged, converted (forward-looking Table A)
//   back   older homes that joined the stock without new construction       (backward-looking Table A)
// Net loss = gone - back, because a moved or split home leaves one row and returns in the other.
//   built  homes completed Jul 2015 - Jun 2017, from FRED (data/fred.json refreshes these)
const AHS = {
  Northeast: { units: 23783.1, gone: 207.6, back: 84.4, built: 205.0 },
  Midwest:   { units: 29552.5, gone: 201.2, back: 90.2, built: 331.3 },
  South:     { units: 51890.5, gone: 447.0, back: 256.8, built: 1088.5 },
  West:      { units: 29563.9, gone: 135.2, back: 71.6, built: 508.7 },
};
AHS.US = Object.values(AHS).reduce((t, r) =>
  ({ units: t.units + r.units, gone: t.gone + r.gone, back: t.back + r.back, built: t.built + r.built }));
const netRate = (region) => (AHS[region].gone - AHS[region].back) / AHS[region].units / 2;       // per year
const lossPerCompletion = (region) => (AHS[region].gone - AHS[region].back) / AHS[region].built; // per home built

// Yearly permanent loss by kind of home (same report), used only to compare places with each other
const yearly = ([units, gone]) => gone / units / 2;
const AGE_LOSS = [[4470.7, 23.7], [18891.5, 104.8], [17578.7, 81.1], [18747.0, 101.8], [20023.4, 138.0],
  [14603.6, 115.9], [14407.9, 66.0], [6860.3, 78.4], [19206.8, 281.2]].map(yearly); // 2010+, 2000s ... 1940s, pre-1940
const TYPE_LOSS = [[82893.4, 391.8], [9933.9, 64.8], [33218.4, 310.5], [8744.3, 223.8]].map(yearly); // detached, attached, 2+ units, mobile
const US_LOSS = AHS.US.gone / AHS.US.units / 2;

const REGIONS = { // Census regions by state FIPS
  Northeast: "09 23 25 33 34 36 42 44 50",
  Midwest: "17 18 19 20 26 27 29 31 38 39 46 55",
  South: "01 05 10 11 12 13 21 22 24 28 37 40 45 47 48 51 54",
  West: "02 04 06 08 15 16 30 32 35 41 49 53 56",
};
const regionOf = (fips) => Object.keys(REGIONS).find((r) => REGIONS[r].split(" ").includes(fips.slice(0, 2))) || "US";

// Homes grouped the same way as the AHS rates above
function riskMix(row) {
  const a = AGE.map((v) => clean(row[v]) || 0), t = TYPE.map((v) => clean(row[v]) || 0);
  const sum = (x) => x.reduce((p, q) => p + q, 0);
  return { age: [a[0] + a[1], ...a.slice(2)], type: [t[0], t[1], sum(t.slice(2, 8)), t[8] + t[9]] };
}
// Risk score: 1 = the national mix of home ages and types; above 1 = older homes, more apartments or mobile homes
function riskScore(d) {
  const score = (counts, rates) => {
    const total = counts.reduce((a, b) => a + b, 0);
    return total ? counts.reduce((s, c, i) => s + c * rates[i], 0) / total / US_LOSS : 1;
  };
  return score(d.age, AGE_LOSS) * score(d.type, TYPE_LOSS);
}
// Risk scores of the four Census regions, so a place is compared with its own region
const regionScores = {};
const SCORE_VARS = [...AGE, ...TYPE];
function loadRegions(base = API) {
  return (regionScores[base] ||= acsTable(SCORE_VARS, "region:*", "", base).then((rows) =>
    Object.fromEntries(rows.map((r) => [["", "Northeast", "Midwest", "South", "West"][+r.region], riskScore(riskMix(r))])))
    .catch((e) => { delete regionScores[base]; throw e; }));
}
let regionRisk = {};   // filled for the 2019-2023 ACS at start

// Yearly share of homes lost, by the method chosen in step 5
function lossRate(d, newPerYr = d.built2020 / ACS_NEW_YEARS, regions = regionRisk) {
  const region = regionOf(d.fips), method = $("lossMethod").value;
  if (method === "own") return num("lossRate");
  if (method === "completions") return newPerYr * lossPerCompletion(region) / d.units;
  return netRate(region) * riskScore(d) / (regions[region] || 1);
}

// ---------- models ----------
const builtPerYr = (d) => d.built2020 / ACS_NEW_YEARS * (nudge.built ?? 1);
function baseline(d) {
  const newPerYr = builtPerYr(d);
  const lostPerYr = d.units * lossRate(d, newPerYr) * (nudge.lost ?? 1);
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

// Construction cost per home = permit value per home (BPS) x price change (FRED) / permit ratio.
// Permit value per home comes from data/bps_hard_cost.json: 2021-2025 permits, buildings with 5+ homes.
// The state and US values check out against the Census files. Some county values are house permits,
// used where a county had no apartments, so counties are skipped unless the file says
// "apartmentsOnly": true (R/bps_hard_cost_5plus.R writes a file like that).
let bpsCost = {};
fetch("data/bps_hard_cost.json").then((r) => (r.ok ? r.json() : Promise.reject()))
  .then((j) => {
    bpsCost = j;
    if (j.year) { ASSUME.bpsYear.def = j.year; ASSUME.bpsYear.src = "From the BPS file"; $("bpsYear").value = j.year; }
    refresh();
  }).catch(() => {});

// FRED: cost of inputs to multifamily construction (WPUIP231120, yearly average, Dec 2014 = 100).
// The browser can't call FRED directly, so R/fred.R saves the series to data/fred.json; this is the same snapshot.
const RENT_YEAR = 2023;   // ACS 2019-2023 rents are in 2023 dollars, so costs are put in 2023 dollars too
let fredCost = { 2017: 103.9, 2018: 110.1, 2019: 111.0, 2020: 114.7, 2021: 136.1, 2022: 151.9, 2023: 147.9, 2024: 150.8, 2025: 154.4 };
fetch("data/fred.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => {
  if (j.costIndex) fredCost = j.costIndex;
  for (const [region, built] of Object.entries(j.completions || {})) if (AHS[region]) AHS[region].built = built;
  refresh();
}).catch(() => {});

function hardCost(d) {
  const typed = parseFloat($("hardUnit").value);
  if (Number.isFinite(typed)) return { cost: typed * (nudge.hardUnit ?? 1), source: "typed by you" };
  const [permit, source] = bpsCost.apartmentsOnly && d.fips.length > 2 && bpsCost[d.fips] ? [bpsCost[d.fips], "apartment permits, this county"]
    : bpsCost[d.fips.slice(0, 2)] ? [bpsCost[d.fips.slice(0, 2)], "apartment permits, state average"]
    : bpsCost.US ? [bpsCost.US, "apartment permits, US average"]
    : [225000, "PLACEHOLDER, data/bps_hard_cost.json not found"];
  const year = Math.round(inputVal("bpsYear"));
  const known = fredCost[year] && fredCost[RENT_YEAR];
  const price = known ? fredCost[RENT_YEAR] / fredCost[year] : 1;
  const ratio = num("permitRatio") > 0 ? num("permitRatio") : 1;
  return { cost: permit * price / ratio * (nudge.hardUnit ?? 1), source, permit, price, ratio, year, known };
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
  const newBuild = builtPerYr(d) * HORIZON;
  return feasOld > 0 ? newBuild * (feasNew / feasOld - 1) : 0;
}

// ---------- transit stops (BTS National Transit Map) ----------
const NTM = "https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/" +
            "NTAD_National_Transit_Map_Stops/FeatureServer/0/query";
let stopsByCounty = {}, countyArea = {}, stopPts = [];

async function loadStops() {
  stopsByCounty = {}; stopPts = [];
  const st = $("state").value;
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
  if ($("state").value !== st) return;     // the user picked another state while stops were loading
  stopPts = pts;
  for (const f of features) {              // count stops inside each county
    stopsByCounty[f.id] = stopsInside(f, pts).length;
    countyArea[f.id] = d3.geoArea(f) * 6371 ** 2;   // km²
  }
  countTractStops();
}

function stopsInside(f, pts) {
  const [[a, b], [c, d]] = d3.geoBounds(f);
  return pts.filter(([x, y]) => x >= a && x <= c && y >= b && y <= d && d3.geoContains(f, [x, y]));
}

// ---------- render ----------
const EXPLAIN = {
  baseline: [
    "Driver: the recent pace of construction (ACS homes built 2020 or later) minus the homes lost each year.",
    "Can't tell you: future market swings, projects already in the pipeline, or local hazards such as flooding.",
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

// Step 5 panels: how homes lost and construction cost were worked out, from data
function showDataNotes() {
  const region = regionOf(data.fips), name = region === "US" ? "US" : region;
  const newPerYr = data.built2020 / ACS_NEW_YEARS, rate = lossRate(data), method = $("lossMethod").value;
  const r = AHS[region], rel = riskScore(data) / (regionRisk[region] || 1);
  const how = {
    ahs: `${name} rate ${pct(netRate(region))} \u00d7 local risk ${rel.toFixed(2)} (1 = same mix of homes as the ${name})`,
    completions: `${name}: ${lossPerCompletion(region).toFixed(2)} homes lost for each home completed`,
    own: "the rate you typed",
  }[method];
  $("lossNote").innerHTML = `<span class="tag data">From data</span>
    <b>${fmt(newPerYr)}</b> homes built a year, <b>${fmt(rate * data.units)}</b> lost a year (${pct(rate)}).<br>
    <span class="note">${how}. The AHS counted ${fmt(r.gone * 1000)} homes permanently lost and ${fmt(r.back * 1000)} older homes
    added back in the ${name} over 2015\u20132017; FRED counted ${fmt(r.built * 1000)} completions.</span>`;

  $("costNote").hidden = scenario !== "fees";
  if (scenario !== "fees") return;
  const h = hardCost(data), soft = inputVal("softCost");
  const tag = !h.permit ? ["user", "You set"] : h.source.startsWith("PLACEHOLDER") ? ["warn", "Placeholder"] : ["data", "From data"];
  $("costNote").innerHTML = `<span class="tag ${tag[0]}">${tag[1]}</span>
    Construction cost: <b>$${fmt(h.cost)}</b> per home (${h.source}).` + (h.permit ? `<br>
    <span class="note">$${fmt(h.permit)} permit value per home \u00d7 ${h.price.toFixed(2)} (FRED price change, ${h.year} to ${RENT_YEAR})
    \u00f7 ${Math.round(h.ratio * 100)}% (permit value \u00f7 construction cost).${h.known ? "" : ` <b>No FRED value for ${h.year}, so no price change was applied.</b>`}
    Permit value is ${Math.round(h.permit * h.price / (h.cost + soft) * 100)}% of total development cost ($${fmt(h.cost + soft)} with land, fees and other costs).</span>` : "");
}

// What moves the result most: change one assumption at a time by 25% either way
function showSensitivity() {
  const add = { baseline: () => 0, adu: aduHomes, tod: todHomes, fees: feeHomes }[scenario];
  const result = () => baseline(data) + add(data);
  const now = result();
  if (!Number.isFinite(now)) return ($("sensitivity").innerHTML = "");
  const ids = ASSUMPTIONS.filter((a) => a.group === scenario && !["bpsYear", "permitRatio", "lossRate"].includes(a.id));
  const items = [{ id: "built", label: "Homes built per year" }, { id: "lost", label: "Homes lost per year" }, ...ids];
  const rows = items.map((a) => {
    const at = (m) => { nudge = { [a.id]: m }; const v = result(); nudge = {}; return v; };
    return { label: a.label, lo: at(0.75), hi: at(1.25) };
  }).filter((x) => x.lo !== now || x.hi !== now);
  const methods = [];   // switching the loss method has one result, not a lower and a higher one
  const picked = $("lossMethod").value;
  for (const [method, label] of [["ahs", "American Housing Survey rate, adjusted for local risk"], ["completions", "Homes lost per home completed"]]) {
    if (method === picked) continue;
    $("lossMethod").value = method;
    methods.push({ label, v: result() });
  }
  $("lossMethod").value = picked;
  rows.sort((a, b) => Math.max(Math.abs(b.lo - now), Math.abs(b.hi - now)) - Math.max(Math.abs(a.lo - now), Math.abs(a.hi - now)));
  const diff = (v) => `${fmt(v)} <span class="note">(${v >= now ? "+" : "\u2212"}${fmt(Math.abs(v - now))})</span>`;
  $("sensitivity").innerHTML = `<tr><th>Net new homes, 5 yrs: ${fmt(now)} now</th><th>25% lower</th><th>25% higher</th></tr>` +
    rows.map((r) => `<tr><td>${r.label}</td><td>${diff(r.lo)}</td><td>${diff(r.hi)}</td></tr>`).join("") +
    `<tr><th>Or count homes lost another way</th><th colspan="2">Result</th></tr>` +
    methods.map((m) => `<tr><td>${m.label}</td><td colspan="2">${diff(m.v)}</td></tr>`).join("");
}

function render() {
  if (!data) return;
  showDataNotes();
  showSensitivity();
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
  const mine = ASSUMPTIONS.filter((a) => (a.group === scenario || a.only === $("lossMethod").value) && isChanged(a)).map((a) => a.label);
  const lossLine = {
    ahs: "Homes lost: American Housing Survey losses for your Census region, adjusted for how old the local homes are and what type they are.",
    completions: "Homes lost: local construction times the number of homes your Census region loses for each home it completes.",
    own: "Homes lost: the yearly rate you typed in step 5.",
  }[$("lossMethod").value];
  const lines = [...EXPLAIN[scenario], lossLine, ...(on.length ? [`Policy options on: ${on.join(", ")}.`] : []),
    ...(mine.length ? [`Changed by you: ${mine.join(", ")}.`] : [])];
  if (scenario === "fees") {
    const h = hardCost(data);
    lines.push(`Construction cost used: $${fmt(h.cost)} per home (${h.source}).`);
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
    const base18 = `${CENSUS}/2018/acs/acs5`;
    const [regions18, old, now, dec] = await Promise.all([
      loadRegions(base18).catch(() => ({})),
      acsTable(["B25001_001E", ...SCORE_VARS], "county:*", `state:${st}`, base18),
      acs("B25001_001E", "county:*", `state:${st}`),
      acs("P2_001N,P2_003N", "county:*", `state:${st}`, `${CENSUS}/2020/dec/dhc`),
    ]);
    const byCounty = (rows) => Object.fromEntries(rows.slice(1).map((r) => [r[r.length - 1], r]));
    const nowBy = byCounty(now), decBy = byCounty(dec);
    const years = exposure(2018, 2014); // "built 2014 or later" in the 2014-2018 ACS

    // Skip counties whose boundaries changed between the two surveys (all of Connecticut, for one)
    const same = old.filter((r) => nowBy[r.county] && decBy[r.county]);
    if (!same.length) throw new Error("This state's counties changed between the two surveys, so they can't be compared.");
    backtestErr = {};
    const counties = same.map((r) => {
      const units = +r.B25001_001E, fips = r.county, newPerYr = r.B25034_002E / years;
      const d = { units, fips: st + fips, ...riskMix(r) };
      const predicted = (newPerYr / units - lossRate(d, newPerYr, regions18)) * HORIZON;
      const actual = (+nowBy[fips][0] - units) / units;
      const ruralShare = +decBy[fips][1] / +decBy[fips][0];
      backtestErr[st + fips] = predicted - actual;
      return { name: r.NAME.split(",")[0], type: ruralShare >= 0.5 ? "Rural" : "Urban",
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
    const skipped = old.length - same.length;
    $("btStatus").textContent = skipped ? `${skipped} counties skipped: their boundaries changed.` : "";
    drawMap();
  } catch (e) {
    $("btStatus").textContent = e.message;
  }
}

// ---------- tracts for the selected county (map drill-down) ----------
const TIGER = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Tracts_Blocks/MapServer/10/query";
let tractData = {}, tractFeatures = [], stopsByTract = {}, tractArea = {}, tractStops = [];

async function loadTracts() {
  const st = $("state").value, co = $("county").value;
  tractData = {}; tractFeatures = [];
  if (!co) return drawMap();
  $("status").textContent = "Loading census tracts…";
  const p = new URLSearchParams({ where: `STATE='${st}' AND COUNTY='${co}'`, outFields: "GEOID",
                                  outSR: 4326, f: "geojson" });
  const [rows, geo] = await Promise.all([
    acsTable(ACS_VARS, "tract:*", `state:${st} county:${co}`),
    fetch(`${TIGER}?${p}`).then((r) => r.json()),
  ]);
  if ($("county").value !== co || $("state").value !== st) return;
  tractData = Object.fromEntries(rows.map((r) => { const d = parseRow(r); return [d.geoid, d]; }));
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
  stopsByTract = {}; tractStops = [];
  if (!stopPts.length) return;
  for (const f of tractFeatures) {
    const inside = stopsInside(f, stopPts);
    tractStops.push(...inside);
    stopsByTract[f.id] = inside.length;
    tractArea[f.id] = d3.geoArea(f) * 6371 ** 2;
  }
}

// ---------- map: counties in the selected state ----------
const PAL = ["#ffffd9", "#edf8b1", "#c7e9b4", "#7fcdbb", "#41b6c4",
             "#1d91c0", "#225ea8", "#253494", "#081d58"];
let countyData = {}, backtestErr = {}, topo = null;

const LAYERS = {
  baseline: { title: "Baseline growth, 5 yrs", value: (d) => baseline(d) / d.units, fmt: pct },
  loss: { title: "Homes lost per year (% of stock)", value: (d) => lossRate(d), fmt: pct },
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
  g.selectAll("path.area").data(features, (f) => f.id).join("path").attr("class", "area")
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

  // Transit stops as dots once a county is open (a whole state has too many to draw)
  const showDots = tracts && (layerKey === "stops" || layerKey === "tod");
  const project = path.projection();
  const dots = showDots ? tractStops : [];
  g.selectAll("path.stops").data(dots.length ? [dots] : []).join("path").attr("class", "stops").raise()
    .attr("d", (pts) => pts.map((p) => "M" + project(p).map((v) => v.toFixed(1)).join(" ") + "h0").join(""));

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
    (dots.length ? `<span class="dot"></span> transit stop &nbsp;` : "") +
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
    showAssumptions();
    render();
  })
);
$("state").addEventListener("change", loadCounties);
$("county").addEventListener("change", loadPlaces);
$("place").addEventListener("change", loadData);

// ---------- tutorial: welcome, then a spotlight on each real part of the page ----------
const TOUR = [
  { on: ".pick", text: "Pick a state, county or city", more: "Add your free Census key first. These numbers load from the Census." },
  { on: ".scenarios", text: "Choose a policy scenario", more: "Then tick policy options to make it stronger." },
  { on: "#step5", text: "Change the assumptions", more: "Blue boxes are yours to set. Yellow notes come from data." },
  { on: ".cards", text: "Read the result", more: "Net new homes over 5 years, with a low and high guess." },
  { on: "#map", text: "Click a county on the map", more: "It opens the census tracts inside that county." },
];
let tourStep = -1, tourReturn = null;
function showTour(step) {
  if (tourStep < 0 && step >= 0) tourReturn = document.activeElement;
  tourStep = step;
  $("welcome").hidden = step !== 0;
  $("spot").hidden = $("bubble").hidden = step < 1;
  if (step === 0) $("tourStart").focus();
  if (step > 0) {
    const t = TOUR[step - 1];
    document.querySelector(t.on).scrollIntoView({ block: "center" });
    $("bubbleText").textContent = t.text;
    $("bubbleMore").textContent = t.more;
    $("bubbleCount").textContent = `${step} of ${TOUR.length}`;
    $("tourNext").textContent = step === TOUR.length ? "Start" : "Next";
    placeTour();
    $("tourNext").focus({ preventScroll: true });
  }
}
function placeTour() {
  if (tourStep < 1) return;
  const b = document.querySelector(TOUR[tourStep - 1].on).getBoundingClientRect(), pad = 8;
  const top = Math.max(b.top - pad, 4), bottom = Math.min(b.bottom + pad, innerHeight - 4);
  Object.assign($("spot").style, { left: b.left - pad + "px", top: top + "px", width: b.width + 2 * pad + "px", height: bottom - top + "px" });
  const box = $("bubble").getBoundingClientRect();
  const y = bottom + 12 + box.height < innerHeight ? bottom + 12 : top - 12 - box.height > 0 ? top - 12 - box.height : innerHeight - box.height - 16;
  $("bubble").style.top = y + "px";
  $("bubble").style.left = Math.min(Math.max(b.left + b.width / 2 - box.width / 2, 12), innerWidth - box.width - 12) + "px";
}
function endTour() {
  showTour(-1);
  try { localStorage.setItem("ddTutorialSeen", "1"); } catch {}
  scrollTo({ top: 0 });
  tourReturn?.focus?.({ preventScroll: true });
}
$("howItWorks").addEventListener("click", () => showTour(0));
$("tourStart").addEventListener("click", () => showTour(1));
$("tourNext").addEventListener("click", () => (tourStep === TOUR.length ? endTour() : showTour(tourStep + 1)));
document.querySelectorAll(".tourSkip").forEach((b) => b.addEventListener("click", endTour));
addEventListener("keydown", (e) => { if (e.key === "Escape" && tourStep >= 0) endTour(); });
addEventListener("resize", placeTour);
addEventListener("scroll", placeTour, { passive: true });

// Start once there's a key (remembered in this browser only, never in the code)
function start() {
  const k = $("key").value.trim();
  if (!k) return;
  try { localStorage.setItem("censusKey", k); } catch {}
  loadRegions().then((r) => { regionRisk = r; refresh(); })
    .catch(() => ($("lossWarn").textContent = "Regional comparison didn't load, so local risk is measured against the US mix of homes."));
  loadStates().catch((e) => ($("status").textContent = e.message));
}
$("key").addEventListener("change", start);
try { $("key").value = localStorage.getItem("censusKey") || ""; } catch {}
buildAssumptions();
showPolicies();
showAssumptions();
start();
let seen = false;
try { seen = localStorage.getItem("ddTutorialSeen"); } catch {}
if (!seen) showTour(0);