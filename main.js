// Data Dwellers Scenario Tool
// Where the numbers come from (details in docs/MODEL_AND_ASSUMPTIONS.md):
//   live    ACS 5-year 2019-2023 and 2014-2018 (Census API), transit stops (BTS National Transit Map),
//           Philadelphia parcels (OpenDataPhilly)
//   files   data/bps_hard_cost.json and data/bps_single_family.json (Census building permits), data/fred.json (FRED)
//   table   home loss rates from the American Housing Survey (AHS constant below)
//   user    everything in step 5 marked "You set"

const CENSUS = "https://api.census.gov/data";
const API = `${CENSUS}/2023/acs/acs5`;
const API_OLD = `${CENSUS}/2018/acs/acs5`;   // 2014-2018, for population growth
const TIGERWEB = "https://tigerweb.geo.census.gov/arcgis/rest/services";   // Census map shapes
const HORIZON = 5;
const START_YEAR = 2023;                     // results run 2024 to 2028

// ACS variables we need
const VARS = {
  units: "B25001_001E",     // housing units
  pop: "B01003_001E",       // people
  p25: "B25076_001E",       // home value, lower quartile
  p50: "B25077_001E",       // median
  p75: "B25078_001E",       // upper quartile
  ownUnits: "B25081_001E",  // owner units (mortgage status)
  withMort: "B25081_002E",  // with a mortgage
  ownDet: "B25032_003E",    // owner-occupied, 1-unit detached
  ownAtt: "B25032_004E",    // owner-occupied, 1-unit attached
  sfDet: "B25024_002E",     // all 1-unit detached homes
  sfAtt: "B25024_003E",     // all 1-unit attached homes
  occupied: "B25032_001E",  // occupied homes
  renters: "B25032_013E",   // occupied homes that are rented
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

// ---------- step 5: assumptions the user can change ----------
// pct: shown as a percent, stored as a share. only: the loss method that uses it.
const ASSUMPTIONS = [
  { group: "baseline", id: "popGrowth", label: "Population growth per year", unit: "%", pct: true, def: "", blank: "from ACS", step: 0.1,
    src: "Filled in from the ACS. Type a number to replace it." },
  { group: "baseline", id: "lossRate", label: "My own yearly loss rate", unit: "%", pct: true, def: 0.2, step: 0.05, only: "own",
    src: "Homes lost \u00f7 all homes. Placeholder value." },
  { group: "adu", id: "aduCost", label: "Cost to build one ADU", unit: "$", def: "", blank: "from BPS", step: 5000, src: "Filled in from BPS permits for single-family homes. Type a number to replace it." },
  { group: "adu", id: "aduSqft", label: "ADU size, for the lot check", unit: "sq ft", def: 600, step: 50, src: "Challenge minimum is 600. Average was 615 (<a href=\"https://www.urbandisplacement.org/wp-content/uploads/2021/09/Implementing-the-Backyard-Revolution.pdf\" target=\"_blank\">UC Berkeley, 2021</a>)" },
  { group: "adu", id: "cash", label: "Share of the cost paid in cash", unit: "%", pct: true, def: 20, step: 5, src: "The owner borrows the rest. Most owners mix cash and loans (<a href=\"https://www.urbandisplacement.org/wp-content/uploads/2021/09/Implementing-the-Backyard-Revolution.pdf\" target=\"_blank\">UC Berkeley, 2021</a>)" },
  { group: "adu", id: "rate", label: "Loan interest rate", unit: "%", pct: true, def: 7.49, step: 0.25, src: "Average home equity line, November 2026 (<a href=\"https://fred.stlouisfed.org/series/BRMHELOC01\" target=\"_blank\">Bankrate, from FRED</a>)" },
  { group: "adu", id: "term", label: "Years to repay the loan", unit: "years", def: 20, step: 5, src: "Home equity lines are often repaid over 10 or 20 years (<a href=\"https://www.consumerfinance.gov/ask-cfpb/what-is-a-heloc-en-107/\" target=\"_blank\">CFPB</a>)" },
  { group: "adu", id: "subsidy", label: "Grant per ADU", unit: "$", def: 0, step: 5000, src: "No grant today" },
  { group: "adu", id: "uptake", label: "Able owners who build, 5 yrs", unit: "%", pct: true, def: 2, step: 0.5, src: "About 5% of Los Angeles lots got one in 5\u00bd years; other permissive cities build about a third as many (<a href=\"https://xtown.la/2022/09/20/adus-los-angeles-housing-numbers/\" target=\"_blank\">Crosstown</a>, <a href=\"https://www.pew.org/research-and-analysis/reports/2026/10/accessory-dwelling-units-can-meaningfully-boost-housing-supply\" target=\"_blank\">Pew, 2026</a>)" },
  { group: "adu", id: "lotDet", label: "Detached lots that fit an ADU", unit: "%", pct: true, def: 50, step: 5, src: "In Philadelphia, 51% of single-family lots have 600 sq ft of open land (lot check below)" },
  { group: "adu", id: "lotAtt", label: "Attached lots that fit an ADU", unit: "%", pct: true, def: 10, step: 5, src: "Rowhouses rarely have room. Checked against Philadelphia lots (lot check below)" },
  { group: "tod", id: "todMiles", label: "Distance from a stop", unit: "miles", def: 0.5, step: 0.25, src: "US DOT guidance for rail stations; 0.25 for bus rapid transit (<a href=\"https://www.fhwa.dot.gov/ipd/value_capture/vcsp/business_economic_case_primer/appendix_b.aspx\" target=\"_blank\">FHWA</a>)" },
  { group: "tod", id: "todExtra", label: "Extra homes allowed per lot", unit: "homes", def: 2, step: 1, src: "Three homes per lot, as in <a href=\"https://pmc.ncbi.nlm.nih.gov/articles/PMC12345887\" target=\"_blank\">Auckland</a>" },
  { group: "tod", id: "todRedev", label: "Lots redeveloped, 5 yrs", unit: "%", pct: true, def: 1, step: 0.5, src: "Team judgment. Compare with <a href=\"https://www.lewis.ucla.edu/2025/07/30/95-low-rise-multifamily-with-tobias-peter\" target=\"_blank\">Seattle</a>" },
  { group: "fees", id: "softCost", label: "Soft costs: development fees per home", unit: "$", def: 50000, step: 5000, src: "Set by the challenge: planning, environmental review, building and impact fees" },
  { group: "fees", id: "feeCut", label: "Fee reduction", unit: "%", pct: true, def: 50, step: 5, src: "Set by the challenge: $50,000 becomes $25,000" },
  { group: "fees", id: "hardUnit", label: "Hard costs per home", unit: "$", def: "", blank: "from BPS", step: 5000, src: "Filled in from BPS permit data. Type a number to replace it." },
  { group: "fees", id: "costMult", label: "Construction cost multiplier", unit: "\u00d7", def: 1, step: 0.05, src: "Raise it if you think permit values are too low, lower it if too high. 1.25 adds 25%." },
  { group: "fees", id: "otherSoft", label: "Other soft costs per home", unit: "$", def: 0, step: 5000, src: "Costs not in the permit value or the fees, such as design or financing. None by default." },
  { group: "fees", id: "landShare", label: "Land, share of total cost", unit: "%", pct: true, def: 15, step: 1, src: "Usually 10\u201320% (<a href=\"https://www.brookings.edu/articles/making-apartments-more-affordable-starts-with-understanding-the-costs-of-building-them/\" target=\"_blank\">Brookings</a>)" },
  { group: "fees", id: "bpsYear", label: "Year of the permit data", unit: "year", def: 2023, step: 1, src: "Middle of the 2021\u20132025 permits in our file" },
  { group: "fees", id: "capRate", label: "Market cap rate", unit: "%", pct: true, def: 5.5, step: 0.25, src: "US average was 5.8% (<a href=\"https://mktgdocs.cbre.com/2299/705187f2-274b-4e93-b8ed-fd21ccc6cfc4-894136610/Q1_2026_U.S._Multifamily_Figur.pdf\" target=\"_blank\">CBRE, 2026</a>)" },
  { group: "fees", id: "spread", label: "Extra return developers need", unit: "%", pct: true, def: 1.5, step: 0.25, src: "Typical target is 1.5\u20132 points (<a href=\"https://www.mmcginvest.com/post/from-pro-forma-to-value-converting-development-cash-flows-into-a-defensible-feasibility-study\" target=\"_blank\">MMCG</a>)" },
  { group: "fees", id: "occupancy", label: "Homes occupied", unit: "%", pct: true, def: 95, step: 1, src: "US vacancy was 4.8% (<a href=\"https://mktgdocs.cbre.com/2299/705187f2-274b-4e93-b8ed-fd21ccc6cfc4-894136610/Q1_2026_U.S._Multifamily_Figur.pdf\" target=\"_blank\">CBRE, 2026</a>)" },
  { group: "fees", id: "poolMult", label: "Opportunity pool multiplier", unit: "\u00d7", def: 1, step: 0.25, src: "Scales the homes that could be built. 1 = the baseline's new homes \u00d7 the share rented." },
  { group: "fees", id: "opex", label: "Operating cost, share of rent", unit: "%", pct: true, def: 35, step: 5, src: "Leaves 62% of rent as income; industry average is 60% (<a href=\"https://www.naahq.org/sites/default/files/2022-10/2021%20Income_Expense%20IQ%20Executive%20Summary.pdf\" target=\"_blank\">NAA, 2021</a>)" },
];
const ASSUME = Object.fromEntries(ASSUMPTIONS.map((a) => [a.id, a]));
let nudge = {};   // used only by the sensitivity table: { id: multiplier }

// The number typed in a box that may be left blank (null when it is)
const typed = (id) => { const v = parseFloat($(id).value); return Number.isFinite(v) ? v : null; };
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
        ${a.blank ? `placeholder="${a.blank}"` : ""}><span>${a.unit}</span></div>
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

// Show the boxes this scenario uses, and mark what the user or a ready-made choice changed
function showAssumptions() {
  let changed = 0;
  for (const a of ASSUMPTIONS) {
    const field = document.querySelector(`[data-field="${a.id}"]`);
    field.hidden = !(a.group === scenario || a.group === "baseline") || (a.only && a.only !== $("lossMethod").value);
    const mine = isChanged(a);
    if (mine) changed++;
    field.classList.toggle("changed", mine);
    const shown = (v) => (Math.round((a.pct ? v * 100 : v) * 100) / 100).toLocaleString() + (a.unit === "$" ? "" : a.pct ? "%" : " " + (v === 1 && a.unit === "miles" ? "mile" : a.unit));
    const after = a.def === "" ? null : num(a.id);
    const policy = after !== null && Math.abs(after - inputVal(a.id)) > 1e-9
      ? `<div class="preset">Set by a choice above: <b>${a.unit === "$" ? "$" : ""}${shown(after)}</b></div>` : "";
    field.querySelector(".state").innerHTML = (mine
      ? `Changed by you. Default: ${a.def === "" ? "blank" : a.def.toLocaleString()} <button type="button" data-reset="${a.id}">Reset</button>` : "") + policy;
  }
  if ($("lossMethod").value !== "ahs") changed++;
  changed += POLICIES[scenario].filter((p) => activePolicies.has(p.id)).length;
  $("changedCount").textContent = changed ? `${changed} changed from default` : "All at default";
}
function refresh() { showAssumptions(); render(); drawMap(); }

// ---------- scenario names and descriptions (from the challenge brief) ----------
const SCENARIOS = {
  baseline: { name: "Baseline", about: "Current rules, no policy change. Building follows population growth, minus the homes lost each year." },
  adu: { name: "Accessory Dwelling Units (ADUs)", about: "Model the effect of allowing one ADU on parcels with existing single-family buildings. Assume detached and semi-detached ADUs of at least 600 square feet are allowed, and no additional parking is required." },
  tod: { name: "Transit-Oriented Density", about: "Model the effect of increasing allowable residential density near major transit stops through higher building heights and/or increased floor area ratios. Teams should define major transit stops and justify their transit proximity threshold. Teams may assume that parking requirements are reduced or eliminated." },
  fees: { name: "Development Fee Reduction", about: "Model the effect of reducing total development fees (planning, environmental review, building, and impact fees) by 50% across all major fee categories. For comparability across submissions, Teams should assume development fees total $50,000 per unit across all major fee categories." },
};

// ---------- presets: ways to set the assumptions, shown in step 5 (PLACEHOLDER sizes) ----------
const POLICIES = {
  baseline: [],
  adu: [
    { id: "aduGrant", label: "$25k ADU grant", text: "Provide homeowners with a $25,000 grant toward the cost of building an ADU.", effect: { subsidy: { add: 25000 } } },
    { id: "aduPlans", label: "Pre-approved ADU plans", text: "Offer pre-approved ADU plans, which we assume lower construction costs by 15% and increase the share of owners who build by half.",
      effect: { aduCost: { mult: 0.85 }, uptake: { mult: 1.5 } } },
  ],
  tod: [
    { id: "tod4", label: "Up to 4 homes per lot near transit", text: "Allow up to four homes on each single-family lot near transit.", effect: { todExtra: { set: 3 } } },
    { id: "tod1mi", label: "Count 1 mile from stops", text: "Extend the transit area from a half mile to one mile around each stop.", effect: { todMiles: { set: 1 } } },
    { id: "todByRight", label: "By-right approval near transit", text: "Approve projects near transit by right, which we assume increases redevelopment by half.", effect: { todRedev: { mult: 1.5 } } },
  ],
  fees: [
    { id: "feeWaive", label: "Waive fees fully", text: "Waive development fees entirely, reducing them from $50,000 to $0 per home.", effect: { feeCut: { set: 1 } } },
    { id: "feeParking", label: "Pair with a parking cut", text: "Reduce parking requirements, which we assume lowers hard costs by 10%.", effect: { hardUnit: { mult: 0.9 } } },
    { id: "feeFast", label: "Faster permitting", text: "Speed up the permitting process, which we assume lowers soft costs by 10%.", effect: { softCost: { mult: 0.9 } } },
  ],
};
const activePolicies = new Set();

// An assumption after the ticked choices are applied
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

// What a preset does to one assumption, such as "Cost to build one ADU −15%"
function presetEffect(id, e) {
  const a = ASSUME[id], show = (v) => (a.unit === "$" ? "$" + v.toLocaleString() : `${(a.pct ? v * 100 : v).toLocaleString()}${a.pct ? "" : " "}${v === 1 && a.unit === "miles" ? "mile" : a.unit}`);
  if ("set" in e) return `${a.label}: ${show(e.set)}`;
  if ("add" in e) return `${a.label}: +${show(e.add)}`;
  const change = Math.round((e.mult - 1) * 100);
  return `${a.label}: ${change > 0 ? "+" : "\u2212"}${Math.abs(change)}%`;
}
function showPolicies() {
  const list = POLICIES[scenario];
  $("policies").hidden = !list.length;                       // the baseline has none
  $("policies").innerHTML = `<h3>Ways to set the assumptions</h3>
    <p class="note">Each choice below changes one or more of the blue boxes for you. You can also type your own numbers in the boxes.</p>` +
    list.map((p) => `
      <label class="policy"><input type="checkbox" data-p="${p.id}" ${activePolicies.has(p.id) ? "checked" : ""}>
        <span>${p.text}<br><span class="note">Changes ${Object.entries(p.effect).map(([id, e]) => presetEffect(id, e)).join("; ")}</span></span></label>`).join("");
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
const ACS_VARS = [...Object.values(VARS), ...INCOME, ...RENT];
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
  loadNation().catch(() => ($("nationNote").textContent = "The national numbers didn't load. Refresh the page to try again."));
}

async function loadCounties() {
  const rows = (await acs("NAME", "county:*", `state:${$("state").value}`))
    .slice(1).sort((a, b) => a[0].localeCompare(b[0]));
  $("county").innerHTML = `<option value="">Whole state</option>` +
    rows.map(([name, , county]) => `<option value="${county}">${name.split(",")[0]}</option>`).join("");
  $("place").innerHTML = `<option value="">Whole county</option>`;
  $("place").disabled = true;
  backtestErr = {}; tractFeatures = []; tractData = {};
  loadPopulation().then(refresh).catch(() => ($("popWarn").textContent = "Population for 2014\u20132018 didn't load. Type a growth rate here to see results."));
  resetZoom();
  await Promise.all([loadData(), loadCountyData()]);
}

async function loadCountyData() {
  const st = $("state").value;
  const rows = await acsTable(ACS_VARS, "county:*", `state:${st}`);
  if ($("state").value !== st) return;                     // the user moved on
  countyData = Object.fromEntries(rows.map((r) => { const d = parseRow(r); return [d.fips, d]; }));
  drawMap();
  loadStops().then(() => { render(); drawMap(); loadCities().then(render).catch(() => {}); })
    .catch(() => ($("status").textContent = "Couldn't load transit stops (National Transit Map)."));
}

// Population in the 2014-2018 ACS, to measure growth. Keys: state, state+county, state+county+town
let popThen = {}, popThenStates = {}, stateRow = null;
async function loadPopulation() {
  const st = $("state").value, now = [VARS.pop];
  const [stOld, stNow, coOld] = await Promise.all([
    acsTable([VARS.pop], `state:${st}`, "", API_OLD), acsTable(now, `state:${st}`),
    acsTable([VARS.pop], "county:*", `state:${st}`, API_OLD),
  ]);
  if ($("state").value !== st) return;
  $("popWarn").textContent = "";
  popThen = { [st]: +stOld[0][VARS.pop] };
  coOld.forEach((r) => (popThen[st + r.county] = +r[VARS.pop]));
  stateRow = { pop: +stNow[0][VARS.pop] };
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
  d.name = row.NAME?.split(",")[0];
  d.fips = (row.state || "") + (row.county || "");
  d.geoid = d.fips + (row.tract || "");   // 11 digits for a tract
  d.key = row.tract ? null : d.fips + (row["county subdivision"] || "");   // its key in popThen
  return d;
}
async function loadData() {
  $("status").textContent = "Loading ACS data…";
  try {
    const st = $("state").value, co = $("county").value, pl = $("place").value;
    const rows = pl ? await acsTable(ACS_VARS, `county subdivision:${pl}`, `state:${st} county:${co}`)
               : co ? await acsTable(ACS_VARS, `county:${co}`, `state:${st}`)
               : await acsTable(ACS_VARS, `state:${st}`);
    if (pl) await acsTable([VARS.pop], `county subdivision:${pl}`, `state:${st} county:${co}`, API_OLD)
      .then((r) => (popThen[st + co + pl] = +r[0][VARS.pop])).catch(() => {});   // no match: the county's growth is used
    data = parseRow(rows[0]);
    $("status").textContent = "";
    render();
  } catch (e) {
    $("status").textContent = e.message;
  }
}

// ---------- homes lost: AHS homes lost / AHS total homes ----------
// HUD, Components of Inventory Change 2015-2017, national report. Thousands of homes over two years.
//   units  all homes standing in 2015                                        (forward-looking Table A)
//   gone   permanent losses: demolished, disaster, moved, merged, converted  (forward-looking Table A)
//   back   older homes that joined the stock without new construction        (backward-looking Table A)
// Net loss = gone - back, because a moved or split home leaves one row and returns in the other.
const AHS = {
  Northeast: { units: 23783.1, gone: 207.6, back: 84.4 },
  Midwest:   { units: 29552.5, gone: 201.2, back: 90.2 },
  South:     { units: 51890.5, gone: 447.0, back: 256.8 },
  West:      { units: 29563.9, gone: 135.2, back: 71.6 },
};
AHS.US = Object.values(AHS).reduce((t, r) => ({ units: t.units + r.units, gone: t.gone + r.gone, back: t.back + r.back }));
const netRate = (region) => (AHS[region].gone - AHS[region].back) / AHS[region].units / 2;   // share of homes lost per year

const REGIONS = { // Census regions by state FIPS
  Northeast: "09 23 25 33 34 36 42 44 50",
  Midwest: "17 18 19 20 26 27 29 31 38 39 46 55",
  South: "01 05 10 11 12 13 21 22 24 28 37 40 45 47 48 51 54",
  West: "02 04 06 08 15 16 30 32 35 41 49 53 56",
};
const regionOf = (fips) => Object.keys(REGIONS).find((r) => REGIONS[r].split(" ").includes(fips.slice(0, 2))) || "US";
const lossRate = (d) => ($("lossMethod").value === "own" ? num("lossRate") : netRate(regionOf(d.fips)));

// ---------- baseline: new homes follow population growth ----------
// new homes = people expected to be added x homes per person today
// Growth is measured from the 2014-2018 to the 2019-2023 ACS. Where population shrinks, no new homes are needed.
const homesPerPerson = (d) => d.units / d.pop;
function population(d) {
  // The place's own growth, or the next area up if the older ACS has no match (a tract uses its county's)
  const level = [[d, popThen[d.key] ?? popThenStates[d.key], "here"], [countyData[d.fips], popThen[d.fips], "this county"],
                 [stateRow, popThen[d.fips.slice(0, 2)], "this state"]].find(([r, then]) => r && r.pop > 0 && then > 0);
  if (!level) return null;                                          // not loaded yet
  const [r, then, where] = level;
  return { growth: (r.pop / then) ** (1 / 5) - 1, level: { where, then, now: r.pop } };
}

// One place, one scenario, year by year
function simulate(d, scn = "baseline", o = {}) {
  const p = population(d), rate = lossRate(d) * (nudge.lost ?? 1);
  const growth = (typed("popGrowth") === null ? p?.growth ?? NaN : typed("popGrowth") / 100) * (nudge.popGrowth ?? 1);
  const perYear = scn === "adu" ? aduHomes(d, o.uptake) / HORIZON : scn === "tod" ? todHomes(d, o.redev) / HORIZON : 0;
  const uplift = scn === "fees" ? feeUplift(d, o.cap) : 0;
  let people = d.pop, stock = d.units;
  return Array.from({ length: HORIZON }, (_, i) => {
    const added = people * growth, start = stock;
    const built = Math.max(added * homesPerPerson(d), 0);
    const policy = perYear + built * uplift, lost = start * rate;
    people += added;
    stock += built + policy - lost;
    return { year: START_YEAR + i + 1, people, added, start, built, policy, lost, net: stock - start, change: stock / start - 1, stock };
  });
}
const netOf = (rows) => rows[HORIZON - 1].stock - rows[0].start;                             // 5-year total
const policyHomes = (rows) => rows.reduce((t, r) => t + r.policy, 0);                        // added by the policy in 5 years
const perYr = (rows) => (rows[HORIZON - 1].stock / rows[0].start) ** (1 / HORIZON) - 1;      // average change per year

// Cost to build one ADU = BPS permit value of a single-family home (data/bps_single_family.json, 2021-2025 permits),
// for the county if it had 100 or more of these homes, otherwise for the state.
let bpsHome = {};
fetch("data/bps_single_family.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { bpsHome = j; refresh(); }).catch(() => {});
function aduCost(d) {
  const own = typed("aduCost"), st = d.fips.slice(0, 2);
  const [permit, source] = own !== null ? [own, "typed by you"] : d.fips.length > 2 && bpsHome[d.fips] ? [bpsHome[d.fips], "this county"]
    : bpsHome[st] ? [bpsHome[st], "state average"] : bpsHome.US ? [bpsHome.US, "US average"]
    : [300000, "PLACEHOLDER, data/bps_single_family.json not found"];
  return { permit, source, cost: applyPolicies("aduCost", permit * (nudge.aduCost ?? 1)) };
}

// ADU: owners whose home equity and income cover the build (ADU_decision_maker_v2)
function aduLoan(d) {
  const need = Math.max((1 - Math.min(num("cash"), 1)) * aduCost(d).cost - num("subsidy"), 0);   // the cost, less cash and any grant
  const r = num("rate") / 12, n = Math.max(num("term"), 1) * 12;
  const payment = r > 0 ? need * r / (1 - Math.pow(1 + r, -n)) : need / n;
  const pctMort = d.withMort / d.ownUnits || 0.6;
  return { need, payment, incomeNeeded: (12 * payment) / 0.45,          // DTI <= 45%
           valueNeeded: need / (0.85 - 0.5 * pctMort) };                // 85% CLTV minus est. balance
}
function aduScreens(d) {
  const { need, incomeNeeded, valueNeeded } = aduLoan(d);
  if (!need) return { value: 1, income: 1 };                             // nothing to borrow
  // Share of homes worth enough: log-normal curve through the ACS quartiles
  const sd = (Math.log(d.p75) - Math.log(d.p25)) / (2 * 0.6745);
  const value = 1 - normCdf((Math.log(valueNeeded) - Math.log(d.p50)) / sd);
  // Share of owner households earning enough (linear within income brackets)
  return { value: value || 0, income: shareAbove(d.income, INC_LO, INC_HI, incomeNeeded) };
}
const aduShares = (d) => { const s = aduScreens(d); return s.value * s.income; };
function aduHomes(d, uptake = num("uptake")) {
  const lotOk = d.ownDet * num("lotDet") + d.ownAtt * num("lotAtt");
  return lotOk * aduShares(d) * uptake;
}

// TOD (TOD_-_Data_Schema_for_Model): single-family lots near transit stops can add units.
// Share of a county's land within the buffer of a stop, allowing for overlapping buffers.
// "Major" stops are rail: trolley/light rail (0), subway (1), rail (2), cable (5), funicular (7), monorail (12).
const isMajor = (type) => /(^|;)(0|1|2|5|7|12)(;|$)/.test(type);
const stopSet = () => $("stopSet").value;               // "major" or "all"
// Platforms and both sides of a street are separate rows, so stops within about 200 m count as one place
const stopPlaces = (pts) => new Set(pts.map(([x, y]) => `${Math.round(x / 0.0025)},${Math.round(y / 0.002)}`)).size;
function stopSummary(pts) {
  const major = pts.filter((p) => isMajor(p[2]));
  return { all: stopPlaces(pts), major: stopPlaces(major), rowsAll: pts.length, rowsMajor: major.length };
}
const stopsIn = (fips) => (fips.length === 11 ? stopsByTract : stopsByCounty)[fips];
function todCoverage(fips) {
  const stops = stopsIn(fips), area = fips.length === 11 ? tractArea[fips] : countyArea[fips];
  return nearStops(stops, area);
}
function nearStops(stops, area) {
  if (stops === undefined || !area) return NaN;
  const buffer = Math.PI * (num("todMiles") * 1.609) ** 2;   // km²
  return 1 - Math.exp(-stops[stopSet()] * buffer / area);
}
const cityHomes = (c) => c.lots * nearStops(c.stops, c.area) * num("todExtra") * num("todRedev");
function todHomes(d, redev = num("todRedev")) {
  if (d.national)                                              // a state on the national map: add up its counties' rail stops
    return d.parts ? d.parts.reduce((s, c) => s + c.lots * nearStops(c.stops, c.area), 0) * num("todExtra") * redev : NaN;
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

// Hard costs per home = BPS permit value per home x price change (FRED).
// The Census defines permit value as the estimated value of the building shown on the permit.
// It comes from data/bps_hard_cost.json: 2021-2025 permits, buildings with 5+ homes.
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
  if (j.helocRate) {                                                     // the loan rate, unless the user has changed it
    if (!isChanged(ASSUME.rate)) $("rate").value = j.helocRate.value;
    ASSUME.rate.def = j.helocRate.value;
  }
  refresh();
}).catch(() => {});

function hardCost(d) {
  const own = typed("hardUnit");
  if (own !== null) return { cost: own * (nudge.hardUnit ?? 1), source: "typed by you" };
  const st = d.fips.slice(0, 2);
  const [permit, source] = bpsCost.apartmentsOnly && d.fips.length > 2 && bpsCost[d.fips] ? [bpsCost[d.fips], "this county"]
    : bpsCost[st] ? [bpsCost[st], "state average"]
    : bpsCost.US ? [bpsCost.US, "US average"]
    : [225000, "PLACEHOLDER, data/bps_hard_cost.json not found"];
  const year = Math.round(inputVal("bpsYear"));
  const known = fredCost[year] && fredCost[RENT_YEAR];
  const price = known ? fredCost[RENT_YEAR] / fredCost[year] : 1;
  return { cost: permit * price * (nudge.hardUnit ?? 1), source, permit, price, year, known };
}

// Cost to build one home: land + hard costs (construction) + soft costs (development fees)
function costs(d) {
  const hard = hardCost(d).cost * num("costMult"), soft = inputVal("softCost"), other = num("otherSoft"), share = Math.min(num("landShare"), 0.9);
  const land = (hard + soft + other) * share / (1 - share);                // the same before and after the policy
  const before = { land, hard, soft, other };
  const after = { land, hard: applyPolicies("hardUnit", hard), soft: num("softCost") * Math.max(1 - num("feeCut"), 0), other };
  for (const c of [before, after]) c.total = c.land + c.hard + c.soft + c.other;
  return { before, after };
}

// Development fee reduction (developer_fee_decision_maker_v2): a project is built when
// NOI / development cost clears the required yield on cost (cap rate + spread).
// Homes added for each new home = share of homes that are rented
//                                x (share of rents that clear after the cut - share that clear today).
// This uses the difference, not the ratio: where almost no rents clear today, a ratio turns a small change into a huge one.
const renterShare = (d) => (d.occupied > 0 && d.renters >= 0 ? Math.min((d.renters / d.occupied) * (nudge.renters ?? 1), 1) : 0);
function feeEffect(d, cap = num("capRate")) {
  const { before, after } = costs(d), required = cap + num("spread");
  const noiPerRent = 12 * num("occupancy") * (1 - num("opex"));            // $ NOI per $1 monthly rent
  const rentNow = required * before.total / noiPerRent, rentThen = required * after.total / noiPerRent;
  const clears = (rent) => shareAbove(d.rent, RENT_LO, RENT_HI, rent);
  return { rentNow, rentThen, now: clears(rentNow), then: clears(rentThen), rented: renterShare(d) };
}
function feeUplift(d, cap) {
  const f = feeEffect(d, cap);
  return f.rented * Math.max(f.then - f.now, 0) * num("poolMult");     // the multiplier scales the pool of homes that could be built
}

// ---------- transit stops (BTS National Transit Map) ----------
const NTM = "https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/" +
            "NTAD_National_Transit_Map_Stops/FeatureServer/0/query";
let stopsByCounty = {}, countyArea = {}, stopPts = [], statePts = [];
let cities = [];   // the state's 10 largest cities, with their stops and land area

async function loadStops() {
  stopsByCounty = {}; stopPts = []; cities = [];
  const st = $("state").value;
  const features = await stateFeatures();
  const [[w, s], [e, n]] = d3.geoBounds({ type: "FeatureCollection", features });
  const pts = [];
  for (let offset = 0; ; ) {               // the service returns 2,000 stops per page
    const p = new URLSearchParams({ where: "1=1", geometry: `${w},${s},${e},${n}`,
      geometryType: "esriGeometryEnvelope", inSR: 4326, spatialRel: "esriSpatialRelIntersects",
      outFields: "stop_type", returnGeometry: true, outSR: 4326, f: "json", resultOffset: offset, resultRecordCount: 2000 });
    const page = (await (await fetch(`${NTM}?${p}`)).json()).features || [];
    for (const f of page) if (f.geometry) pts.push([f.geometry.x, f.geometry.y, f.attributes?.stop_type || ""]);
    offset += page.length;
    if (page.length < 2000 || $("state").value !== st) break;
  }
  if ($("state").value !== st) return;     // the user picked another state while stops were loading
  stopPts = pts; statePts = [];
  for (const f of features) {              // count stops inside each county
    const inside = stopsInside(f, pts);
    for (const p of inside) statePts.push(p);
    stopsByCounty[f.id] = stopSummary(inside);
    countyArea[f.id] = d3.geoArea(f) * 6371 ** 2;   // km²
  }
  countTractStops();
}

// The 10 largest cities in the state, so the transit example works anywhere. City limits can cross county lines.
const PLACES = `${TIGERWEB}/Generalized_ACS2023/Places_CouSub_ConCity_SubMCD/MapServer`;   // 10 = cities, 11 = other named places
async function loadCities() {
  const st = $("state").value;
  const rows = await acsTable([VARS.pop, VARS.units, VARS.sfDet, VARS.sfAtt], "place:*", `state:${st}`);
  const top = rows.sort((a, b) => b[VARS.pop] - a[VARS.pop]).slice(0, 10), where = `GEOID IN (${top.map((r) => `'${st}${r.place}'`).join(",")})`;
  const [shapes, others, counties] = await Promise.all([censusShapes(`${PLACES}/10/query`, where).catch(() => []),
    censusShapes(`${PLACES}/11/query`, where).catch(() => []), stateFeatures()]);
  if ($("state").value !== st) return;
  const byId = Object.fromEntries([...shapes, ...others].map((f) => [f.id, f]));
  cities = top.filter((r) => byId[st + r.place]).map((r) => {
    const f = byId[st + r.place], middle = d3.geoCentroid(f);
    return { name: r.NAME.split(",")[0].replace(/ (city|town|village|borough|municipality|CDP|metropolitan government|metro government|unified government|urban county|consolidated government)?( \(balance\))?$/, ""),
      pop: +r[VARS.pop], lots: clean(r[VARS.sfDet]) + clean(r[VARS.sfAtt]), stops: stopSummary(stopsInside(f, stopPts)), area: d3.geoArea(f) * 6371 ** 2,
      county: counties.find((c) => d3.geoContains(c, middle))?.id || "" };
  });
}

function stopsInside(f, pts) {
  const [[a, b], [c, d]] = d3.geoBounds(f);
  return pts.filter(([x, y]) => x >= a && x <= c && y >= b && y <= d && d3.geoContains(f, [x, y]));
}

// ---------- render ----------
const EXPLAIN = {
  baseline: [
    "Driver: population growth. New homes = people expected to be added × homes per person today. A place that is losing people gets no new homes.",
    "Can't tell you: future market swings, projects already in the pipeline, or local hazards such as flooding.",
  ],
  adu: [
    "Driver: owners of single-family homes whose equity covers the part of the ADU cost they borrow and whose income keeps DTI at or under 45%.",
    "The share of able owners who actually build is a guess; the range halves and doubles it.",
    "Can't tell you: setbacks, utility hookups, or local permit hurdles.",
  ],
  tod: [
    "Driver: single-family lots near a major transit stop that are allowed extra homes, times the share redeveloped in 5 years (the range halves and doubles it).",
    "Major stops are rail, subway, light rail and trolley stops in the National Transit Map. You can switch to all stops, including bus.",
    "Can't tell you: how often service runs, which lots are zoned residential, or local parking rules.",
  ],
  fees: [
    "Driver: a project is built when its rent-based NOI ÷ development cost clears the required yield (cap rate + spread). Cutting fees lowers soft costs, so more rents clear.",
    "Homes added = new homes expected × share of homes that are rented × the rise in the share of rents high enough to build. The range moves the cap rate ±0.5 pt.",
    "Can't tell you: whether savings reach renters, or lot supply. It tests rents only. Many counties are mostly owners paying mortgages, so we assume the homes a fee cut adds would be rentals.",
  ],
};

// Step 5 panels: how the numbers were worked out, from data
const num1 = (x) => Math.round(x * 10) / 10;
function showDataNotes() {
  const region = regionOf(data.fips), r = AHS[region], rate = lossRate(data), own = $("lossMethod").value === "own", p = population(data);
  const growth = typed("popGrowth");
  // Show the data value inside the boxes that fill themselves in
  if (p) $("popGrowth").placeholder = (p.growth * 100).toFixed(2);
  if (typed("hardUnit") === null) $("hardUnit").placeholder = fmt(hardCost(data).cost);
  const used = growth === null ? p?.growth : growth / 100, people = data.pop * used;
  $("popNote").innerHTML = `<span class="tag data">From ACS</span> ${fmt(data.units)} homes \u00f7 ${fmt(data.pop)} people = <b>${homesPerPerson(data).toFixed(3)} homes per person</b>.<br>` +
    (!p ? "" : `Population went from ${fmt(p.level.then)} (2014\u20132018) to ${fmt(p.level.now)} (2019\u20132023)${p.level.where === "here" ? "" : ` in ${p.level.where}`}:
    <b>${(p.growth * 100).toFixed(2)}%</b> a year.<br>`) +
    (growth === null ? "" : `<span class="tag user">You set</span> Growth of ${growth}% a year instead.<br>`) +
    (!Number.isFinite(people) ? "" : people > 0
      ? `New homes in the first year = ${fmt(people)} people added \u00d7 ${homesPerPerson(data).toFixed(3)} = <b>${fmt(people * homesPerPerson(data))}</b>.`
      : `Population is not growing, so the baseline has <b>no new homes</b>. Places like this usually still build some, so the real number is probably higher.`);
  $("lossNote").innerHTML = own
    ? `<span class="tag user">You set</span> <b>${pct(rate)}</b> of homes lost per year: ${fmt(rate * data.units)} of ${fmt(data.units)} homes.`
    : `<span class="tag data">From AHS</span> Homes lost \u00f7 all homes in the ${region}: ${fmt((r.gone - r.back) * 1000)} \u00f7 ${fmt(r.units * 1000)}
       \u00f7 2 years = <b>${pct(rate)}</b> a year.<br>
       <span class="note">Here that is ${fmt(rate * data.units)} of ${fmt(data.units)} homes in the first year. Homes lost = ${fmt(r.gone * 1000)} gone for good minus ${fmt(r.back * 1000)}
       older homes that came back, 2015\u20132017.</span>`;

  if (typed("aduCost") === null) $("aduCost").placeholder = fmt(aduCost(data).permit);
  $("costNote").hidden = scenario !== "fees" && scenario !== "adu";
  if (scenario === "adu") showAduNote();
  if (scenario !== "fees") return;
  const h = hardCost(data), { before, after } = costs(data), f = feeEffect(data), share1 = (x) => (x * 100).toFixed(1) + "%", warn = h.source.startsWith("PLACEHOLDER");
  const row = (label, k, tag, why) => `<tr><td>${label} ${tag}</td><td>$${fmt(before[k])}</td><td>$${fmt(after[k])}</td><td class="note">${why}</td></tr>`;
  const you = `<span class="tag user">You set</span>`;
  $("costNote").innerHTML = (h.permit ? `<div class="bps"><span class="tag ${warn ? "warn" : "bpsTag"}">${warn ? "Placeholder" : "BPS data"}</span>
      <b class="big">$${fmt(h.permit)}</b> permit value per home <span class="note">(${h.source}). Census Building Permits Survey, 2021\u20132025, buildings with 5 or more homes.
      Permit value is the estimated value of the building shown on the permit. It leaves out land and fees.</span></div>` : "") +
    `<table><tr><th>Cost to build one home</th><th>Today</th><th>With the policy</th><td></td></tr>` +
    row("Land", "land", you, `${Math.round(num("landShare") * 100)}% of total cost`) +
    row("Hard costs (construction)", "hard", h.permit ? `<span class="tag ${warn ? "warn" : "bpsTag"}">${warn ? "Placeholder" : "BPS data"}</span>` : you,
      (!h.permit ? "typed by you" : h.known ? `permit value \u00d7 ${h.price.toFixed(2)} FRED price change, ${h.year} to ${RENT_YEAR}` : `no FRED value for ${h.year}, so no price change`) + (num("costMult") !== 1 ? ` \u00d7 ${num("costMult")} multiplier` : "")) +
    row("Soft costs (development fees)", "soft", you, `cut by ${Math.round(num("feeCut") * 100)}%`) +
    (num("otherSoft") ? row("Other soft costs", "other", you, "the same before and after") : "") +
    `<tr><th>Total</th><th>$${fmt(before.total)}</th><th>$${fmt(after.total)}</th><td></td></tr>
      <tr><td>Monthly rent needed to build</td><td>$${fmt(f.rentNow)}</td><td>$${fmt(f.rentThen)}</td><td class="note">covers the total cost and the return developers need</td></tr>
      <tr><td>Rents that high today <span class="tag data">From ACS</span></td><td>${share1(f.now)}</td><td>${share1(f.then)}</td><td class="note">share of rented homes here</td></tr></table>
    <p class="note">Homes added = new homes expected \u00d7 ${share1(f.rented)} of homes that are rented (ACS) \u00d7 the rise from ${share1(f.now)} to ${share1(f.then)}${num("poolMult") !== 1 ? ` \u00d7 ${num("poolMult")} opportunity pool multiplier` : ""}.</p>`;
}

// How the ADU cost turns into the share of owners who can pay for one
function showAduNote() {
  const c = aduCost(data), l = aduLoan(data), s = aduScreens(data), share1 = (x) => (x * 100).toFixed(1) + "%";
  $("costNote").innerHTML = (c.source === "typed by you" ? "" : `<div class="bps"><span class="tag bpsTag">${c.source.startsWith("PLACEHOLDER") ? "Placeholder" : "BPS data"}</span>
      <b class="big">$${fmt(c.permit)}</b> permit value per single-family home <span class="note">(${c.source}). Census Building Permits Survey, 2021\u20132025.
      We use it as the cost of one ADU. It leaves out land, which the owner already has. A whole house is usually bigger than an ADU, so this may be too high.</span></div>`) +
    `<table><tr><th>Paying for one ADU</th><td></td><td></td></tr>
      <tr><td>Cost</td><td>$${fmt(c.cost)}</td><td class="note">${c.source === "typed by you" ? "typed by you" : "permit value, and any ready-made choice above"}</td></tr>
      <tr><td>Owner pays in cash</td><td>$${fmt(c.cost * num("cash"))}</td><td class="note">${Math.round(num("cash") * 100)}% of the cost</td></tr>
      <tr><td>Owner borrows</td><td>$${fmt(l.need)}</td><td class="note">the rest${num("subsidy") > 0 ? `, minus a $${fmt(num("subsidy"))} grant` : ""}</td></tr>
      <tr><td>Monthly payment</td><td>$${fmt(l.payment)}</td><td class="note">${(num("rate") * 100).toFixed(2)}% over ${num1(num("term"))} years</td></tr>
      <tr><td>Income needed</td><td>$${fmt(l.incomeNeeded)} a year</td><td class="note">${share1(s.income)} of owners here earn this much</td></tr>
      <tr><td>Home value needed</td><td>$${fmt(l.valueNeeded)}</td><td class="note">${share1(s.value)} of owned homes here are worth this much</td></tr>
      <tr><th>Owners who pass both</th><th>${share1(s.income * s.value)}</th><td></td></tr></table>`;
}

// What moves the result most: change one number at a time by 25% either way
function showSensitivity() {
  const result = () => netOf(simulate(data, scenario));
  const now = result();
  if (!Number.isFinite(now)) return ($("sensitivity").innerHTML = "");
  const ids = ASSUMPTIONS.filter((a) => a.group === scenario && a.group !== "baseline" && a.id !== "bpsYear");
  const items = [{ id: "popGrowth", label: (typed("popGrowth") ?? population(data)?.growth) < 0 ? "Population decline per year" : "Population growth per year" }, { id: "lost", label: "Homes lost per year" },
                 ...(scenario === "fees" ? [{ id: "renters", label: "Share of homes that are rented" }] : []), ...ids];
  const rows = items.map((a) => {
    const at = (m) => { nudge = { [a.id]: m }; const v = result(); nudge = {}; return v; };
    return { label: a.label, lo: at(0.75), hi: at(1.25) };
  }).filter((x) => x.lo !== now || x.hi !== now);
  rows.sort((a, b) => Math.max(Math.abs(b.lo - now), Math.abs(b.hi - now)) - Math.max(Math.abs(a.lo - now), Math.abs(a.hi - now)));
  const diff = (v) => `${fmt(v)} <span class="note">(${v >= now ? "+" : "\u2212"}${fmt(Math.abs(v - now))})</span>`;
  $("sensitivity").innerHTML = `<tr><th>Net new homes, 5 yrs: ${fmt(now)} now</th><th>25% lower</th><th>25% higher</th></tr>` +
    rows.map((r) => `<tr><td>${r.label}</td><td>${diff(r.lo)}</td><td>${diff(r.hi)}</td></tr>`).join("");
}

// The place these results are for, such as "Pennsylvania (whole state)"
function placeLabel() {
  const text = (id) => $(id).selectedOptions[0]?.textContent || "";
  if ($("place").value) return `${text("place")}, ${text("county")}, ${text("state")}`;
  if ($("county").value) return `${text("county")}, ${text("state")} (whole county)`;
  return `${text("state")} (whole state)`;
}

function showYears(rows) {
  const policy = scenario !== "baseline", fees = scenario === "fees";
  // Construction spending follows homes built, which follow population. Index: 100 = the baseline in the first year.
  const hard = fees ? costs(data).after.hard : 0, base = fees ? simulate(data)[0].built * costs(data).before.hard : 1;
  const spend = (r) => (r.built + r.policy) * hard;
  const th = ["Year", "Population", "Homes at start", "Built", ...(policy ? ["Added by policy"] : []), "Lost", "Net new", "Change from year before", "Homes at end",
              ...(fees ? ["Construction spending", "Spending index"] : [])];
  $("years").innerHTML = `<tr>${th.map((t) => `<th>${t}</th>`).join("")}</tr>` + rows.map((r) => `<tr>
    <td><b>${r.year}</b></td><td>${fmt(r.people)}</td><td>${fmt(r.start)}</td><td>${fmt(r.built)}</td>${policy ? `<td>${fmt(r.policy)}</td>` : ""}
    <td>${fmt(r.lost)}</td><td>${fmt(r.net)}</td><td><b>${pct(r.change)}</b></td><td>${fmt(r.stock)}</td>
    ${fees ? `<td>$${fmt(spend(r) / 1e6)}M</td><td>${base ? fmt(spend(r) / base * 100) : "\u2013"}</td>` : ""}</tr>`).join("");
  $("yearsNote").textContent = "Starts from the 2019\u20132023 ACS." + (policy && !fees ? " Policy homes are spread evenly over the 5 years." : "") +
    (fees ? " Spending = homes built \u00d7 hard costs per home. Index: 100 is the baseline in ${START_YEAR + 1}, so it moves with population growth and the policy." : "");
}

// All four scenarios for the place on screen, with the range for each policy
function allResults() {
  const run = (s, o) => simulate(data, s, o);
  const range = (s, a, b) => [run(s, a), run(s, b)].sort((x, y) => netOf(x) - netOf(y));
  return {
    baseline: { mid: run("baseline") },
    adu: { mid: run("adu"), range: range("adu", { uptake: num("uptake") / 2 }, { uptake: num("uptake") * 2 }) },
    tod: { mid: run("tod"), range: range("tod", { redev: num("todRedev") / 2 }, { redev: num("todRedev") * 2 }) },
    fees: { mid: run("fees"), range: range("fees", { cap: num("capRate") + 0.005 }, { cap: num("capRate") - 0.005 }) },
  };
}

// The "so what" under the comparison: which policy adds the most homes here, and which is least certain
function takeaway(results) {
  const base = netOf(results.baseline.mid), extra = (x) => netOf(x.mid) - base;
  const ready = ["adu", "tod", "fees"].filter((s) => Number.isFinite(netOf(results[s].mid)));
  if (!Number.isFinite(base) || ready.length < 3) return "";
  const order = ready.sort((a, b) => extra(results[b]) - extra(results[a])), [top, ...rest] = order, t = results[top];
  if (extra(t) < 1) return `In ${data.name}, none of the three policies adds homes under these assumptions.`;
  const width = (s) => netOf(results[s].range[1]) - netOf(results[s].range[0]);
  const shaky = [...order].sort((a, b) => width(b) - width(a))[0];
  return `In ${data.name}, ${SCENARIOS[top].name} adds the most homes: about ${fmt(extra(t))} more than if nothing changes over 5 years ` +
    `(${fmt(netOf(t.range[0]) - base)} to ${fmt(netOf(t.range[1]) - base)}). ` +
    `${rest.map((s) => `${SCENARIOS[s].name} adds about ${fmt(extra(results[s]))}`).join(", and ")}. ` +
    `${SCENARIOS[shaky].name} has the widest range, so it depends most on our assumptions.`;
}

// The three result tiles. The middle one shows its sum: homes built + homes from the policy - homes lost = net new homes
const ADDED_BY = { adu: "from new ADUs", tod: "from density near transit", fees: "from lower fees" };
function showResult(mid, range, ready) {
  const years = `${START_YEAR + 1} to ${START_YEAR + HORIZON}`;
  $("resultsFor").textContent = `Results for ${placeLabel()}`;
  $("resultsScenario").textContent = `${scenario === "baseline" ? "Baseline: no new policy" : `With ${SCENARIOS[scenario].name}`}, ${years}`;
  $("today").textContent = fmt(data.units);
  if (!ready) {
    $("net").textContent = $("pct").textContent = "\u2013";
    $("netSum").textContent = scenario === "tod" && !stopPts.length ? "Loading transit stops\u2026" : "Loading population\u2026";
    $("pctTotal").textContent = $("range").textContent = "";
    return;
  }
  const net = Math.round(netOf(mid)), built = Math.round(d3.sum(mid, (y) => y.built)), policy = Math.round(policyHomes(mid));
  const lost = built + policy - net;                          // so the rounded numbers still add up
  const netLabel = net < 0 ? "Fewer homes in 5 years" : "More homes in 5 years";
  $("netLabel").textContent = netLabel;
  $("net").textContent = fmt(Math.abs(net));
  $("netSum").textContent = `${fmt(built)} built${scenario === "baseline" ? "" : ` + ${fmt(policy)} ${ADDED_BY[scenario]}`} \u2212\u00a0${fmt(lost)}\u00a0lost`;
  $("pct").textContent = pct(perYr(mid));
  $("pctTotal").textContent = `${pct(net / data.units)} in total after 5 years`;
  $("range").textContent = range ? `If our guesses are too high or too low: ${fmt(netOf(range[0]))} to ${fmt(netOf(range[1]))} homes.` : "";
  speak(`${data.name}: ${fmt(Math.abs(net))} ${netLabel.toLowerCase()}.`);
}
// Tell screen readers the new result, once, after the numbers stop changing
let speakTimer = 0;
function speak(text) {
  clearTimeout(speakTimer);
  speakTimer = setTimeout(() => { if ($("spoken").textContent !== text) $("spoken").textContent = text; }, 800);
}

function render() {
  if (!data) return;
  showDataNotes();
  showSensitivity();
  const results = allResults(), { mid, range: r } = results[scenario];
  const ready = Number.isFinite(netOf(mid));        // transit stops may still be loading
  showResult(mid, r, ready);
  if (ready) showYears(mid); else $("years").innerHTML = "";

  const ok = (x) => Number.isFinite(netOf(x.mid));
  const max = Math.max(...Object.values(results).map((x) => (ok(x) ? netOf(x.mid) : 0)), 1);
  $("bars").innerHTML = Object.entries(results).map(([s, x]) => `
    <div class="bar-row">
      <div>${SCENARIOS[s].name}</div>
      <div>${ok(x) ? `<div class="bar ${s === scenario ? "selected" : ""}" style="width:${Math.max(netOf(x.mid) / max, 0) * 100}%"></div>`
              : `<span class="note">loading…</span>`}</div>
      <div>${ok(x) ? `${fmt(netOf(x.mid))} homes` : "–"}</div>
    </div>`).join("");
  $("takeaway").textContent = takeaway(results);

  const on = POLICIES[scenario].filter((p) => activePolicies.has(p.id)).map((p) => p.label);
  const mine = ASSUMPTIONS.filter((a) => (a.group === scenario || (a.group === "baseline" && (!a.only || a.only === $("lossMethod").value))) && isChanged(a)).map((a) => a.label);
  const lossLine = $("lossMethod").value === "own" ? "Homes lost: the yearly rate you typed in step 5."
    : "Homes lost: American Housing Survey homes lost ÷ American Housing Survey total homes, for your Census region.";
  const lines = [...EXPLAIN[scenario], lossLine, ...(on.length ? [`Assumptions set by: ${on.join(", ")}.`] : []),
    ...(mine.length ? [`Changed by you: ${mine.join(", ")}.`] : [])];
  $("explain").innerHTML = lines.map((t) => `<li>${t}</li>`).join("");

  $("aduParcels").hidden = scenario !== "adu";
  $("todStops").hidden = scenario !== "tod";
  if (scenario === "adu") showParcels();
  if (scenario === "tod") showStops();
  drawNation();
}

// ---------- transit-oriented density: stop counts and the areas with the most room ----------
const STOP_TYPES = [["Subway", "1"], ["Rail", "2"], ["Light rail and trolley", "0"], ["Other rail", "5|7|12"], ["Bus", "3|11"], ["Ferry", "4"]];
function showStops() {
  const tracts = tractFeatures.length > 0, lookup = tracts ? tractData : countyData;
  const pts = tracts ? tractStops : statePts;
  if (!stopPts.length) return ($("stopCounts").textContent = "Loading transit stops…");
  const where = tracts ? countyData[$("state").value + $("county").value]?.name || "this county" : $("state").selectedOptions[0].textContent;
  const s = stopSummary(pts);
  $("stopCounts").innerHTML = `<span class="tag data">National Transit Map</span> <b>${fmt(s.rowsAll)}</b> stops in ${esc(where)}.
    <b>${fmt(s.rowsMajor)}</b> of them are major (rail), at about <b>${fmt(s.major)}</b> separate places.<br>
    <span class="note">${STOP_TYPES.map(([name, codes]) => {
      const re = new RegExp(`(^|;)(${codes})(;|$)`), n = pts.filter((p) => re.test(p[2])).length;
      return n ? `${name}: ${fmt(n)}` : "";
    }).filter(Boolean).join(" · ")}. A stop served by two kinds of transit is in both counts.</span>`;
  const top = Object.values(lookup).map((d) => ({ d, homes: todHomes(d), near: todCoverage(d.geoid), n: stopsIn(d.geoid)?.[stopSet()] }))
    .filter((x) => x.homes > 0).sort((a, b) => b.homes - a.homes).slice(0, 10);
  $("topAreas").innerHTML = !top.length ? `<tr><td>No ${stopSet() === "major" ? "rail" : ""} stops found here. Try "All stops, including bus".</td></tr>`
    : `<tr><th>${tracts ? "Census tract" : "County"}</th><th>Stop places</th><th>Land near a stop</th><th>Single-family homes</th><th>Homes added, 5 yrs</th></tr>` +
      top.map(({ d, homes, near, n }) => `<tr><td>${d.name}</td><td>${fmt(n)}</td><td>${Math.round(near * 100)}%</td>
        <td>${fmt(d.sfDet + d.sfAtt)}</td><td><b>${fmt(homes)}</b></td></tr>`).join("");
  $("cityTitle").textContent = cities.length ? `City examples: the ${cities.length} largest in ${$("state").selectedOptions[0].textContent}` : "";
  $("cityTable").innerHTML = !cities.length ? "" : `<tr><th>City</th><th>People</th><th>Stop places</th><th>Land near a stop</th><th>Single-family homes</th><th>Homes added, 5 yrs</th></tr>` +
    cities.map((c) => `<tr><td>${c.county ? `<button type="button" class="link" data-city="${c.county.slice(2)}">${c.name}</button>` : c.name}</td><td>${fmt(c.pop)}</td><td>${fmt(c.stops[stopSet()])}</td>
      <td>${Math.round(nearStops(c.stops, c.area) * 100)}%</td><td>${fmt(c.lots)}</td><td><b>${fmt(cityHomes(c))}</b></td></tr>`).join("");
  $("topTitle").textContent = `Where density could go: top ${tracts ? "census tracts" : "counties"} in ${where}`;
}

// ---------- national map: every state, for each scenario ----------
let nation = null, nationShapes = [], nationStops = "";       // nationStops: "", "loading", "done" or "failed"
async function loadNation() {
  if (nation) return;
  $("nationNote").textContent = "Loading every state\u2026";
  topo ||= await d3.json("https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/counties-10m.json");
  const [now, then] = await Promise.all([acsTable(ACS_VARS, "state:*"), acsTable([VARS.pop], "state:*", "", API_OLD)]);
  const real = new Set(Object.values(REGIONS).join(" ").split(" "));                  // 50 states and DC
  then.forEach((r) => (popThenStates[r.state] = +r[VARS.pop]));
  nation = Object.fromEntries(now.map(parseRow).filter((d) => real.has(d.fips)).map((d) => [d.fips, { ...d, national: true }]));
  nationShapes = topojson.feature(topo, topo.objects.states).features.filter((f) => real.has(f.id));
  drawNation();
}
// Rail stops for the whole country, counted by county the same way as for one state. Plain bus stops (type 3) are left out: there are too many to load.
async function loadNationStops() {
  nationStops = "loading"; drawNation();
  try {
    const ask = async (more) => {
      const j = await (await fetch(`${NTM}?${new URLSearchParams({ where: "stop_type<>'3'", f: "json", ...more })}`)).json();
      if (j.error) throw new Error(j.error.message);
      return j;
    };
    const [{ count }, lots, ct] = await Promise.all([ask({ returnCountOnly: true }), acsTable([VARS.sfDet, VARS.sfAtt], "county:*"), censusShapes(CT_REGIONS, "STATE='09'")]);
    const cells = new Map(), pages = d3.range(0, count, 2000), cell = (v) => Math.floor(v * 2);      // half-degree squares, so each county checks only nearby stops
    for (let i = 0; i < pages.length; i += 6)
      for (const page of await Promise.all(pages.slice(i, i + 6).map((resultOffset) => ask({ outFields: "stop_type", returnGeometry: true, outSR: 4326, resultOffset, resultRecordCount: 2000 }))))
        for (const f of page.features) {
          if (!f.geometry || !isMajor(f.attributes?.stop_type || "")) continue;
          const { x, y } = f.geometry, k = `${cell(x)},${cell(y)}`;
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push([x, y, f.attributes.stop_type]);
        }
    const shapes = topojson.feature(topo, topo.objects.counties).features.filter((f) => !f.id.startsWith("09")).concat(ct);
    const homes = Object.fromEntries(lots.map((r) => [r.state + r.county, (clean(r[VARS.sfDet]) || 0) + (clean(r[VARS.sfAtt]) || 0)])), parts = {};
    for (const f of shapes) {
      const [[w, s], [e, n]] = d3.geoBounds(f), near = [];
      for (let i = cell(w); i <= cell(e); i++) for (let j = cell(s); j <= cell(n); j++) near.push(...(cells.get(`${i},${j}`) || []));
      const inside = near.length ? stopsInside(f, near) : [];
      if (!inside.length || !homes[f.id]) continue;
      const places = stopPlaces(inside);
      (parts[f.id.slice(0, 2)] ||= []).push({ lots: homes[f.id], stops: { major: places, all: places }, area: d3.geoArea(f) * 6371 ** 2 });
    }
    for (const d of Object.values(nation)) d.parts = parts[d.fips] || [];
    nationStops = "done";
  } catch { nationStops = "failed"; }
  drawNation();
}
// Baseline: net new homes. A policy: the homes it adds. Both over 5 years.
function nationValue(d, scn, rate) {
  const homes = scn === "baseline" ? netOf(simulate(d)) : policyHomes(simulate(d, scn));
  return rate ? homes / d.units * 1000 : homes;
}
function drawNation() {
  if (!nation) return;
  const scn = $("nationScenario").value, rate = $("nationBy").value === "rate", states = Object.values(nation);
  if (scn === "tod" && !nationStops) return void loadNationStops();
  const val = (id) => (nation[id] ? nationValue(nation[id], scn, rate) : NaN), show = (x) => (!rate ? fmt(x) : x === 0 ? "0" : x.toFixed(Math.abs(x) < 1 ? 2 : 1));
  const values = states.map((d) => val(d.fips)).filter(Number.isFinite), { color, breaks } = colorScale(values);
  const what = scn === "baseline" ? "Net new homes" : "Homes added", title = `${SCENARIOS[scn].name}: ${what.toLowerCase()} over 5 years${rate ? ", per 1,000 homes today" : ""}`;
  const panel = d3.select("#nationMap"), svg = panel.select("svg").attr("viewBox", "0 0 800 500").attr("role", "img").attr("aria-label", title);
  panel.select("h3").text(title);
  const path = d3.geoPath(d3.geoAlbersUsa().fitExtent([[10, 10], [790, 490]], { type: "FeatureCollection", features: nationShapes }));
  svg.selectAll("path.area").data(nationShapes, (f) => f.id).join("path").attr("class", "area").attr("d", path)
    .attr("fill", (f) => (Number.isFinite(val(f.id)) ? color(val(f.id)) : "#eee")).attr("stroke", "white").attr("stroke-width", 1)
    .on("mousemove", (e, f) => {
      const x = val(f.id);
      $("tip").style.display = "block"; $("tip").style.left = e.pageX + 12 + "px"; $("tip").style.top = e.pageY + 12 + "px";
      $("tip").innerHTML = `<b>${f.properties.name}</b><br>${Number.isFinite(x) ? `${what}: ${show(x)}` : "no data yet"}`;
    }).on("mouseleave", () => ($("tip").style.display = "none"))
    .on("click", (e, f) => openState(f.id));
  mapKeys(svg, path, (f) => `${f.properties.name}: ${Number.isFinite(val(f.id)) ? `${what}, ${show(val(f.id))}` : "no data yet"}`, (f) => openState(f.id));
  // The number on each state that has room for it
  const short = (x) => (rate ? show(x) : (x < 0 ? "\u2212" : "") + (Math.abs(x) < 1000 ? fmt(Math.abs(x)) : d3.format(Math.abs(x) < 10000 ? ".2~s" : ".3~s")(Math.abs(x))));
  const shift = { "12": [14, 4], "22": [-9, -4], "26": [10, 14], "54": [-4, 3], "02": [4, 0] };   // where the middle of the state isn't a good spot
  const spot = (f) => path.centroid(f).map((v, i) => (v + (shift[f.id]?.[i] || 0)).toFixed(1));
  const dark = (c) => d3.lab(c).l < 60;
  svg.selectAll("text").data(nationShapes.filter((f) => Number.isFinite(val(f.id)) && path.area(f) > 1100), (f) => f.id).join("text")
    .attr("transform", (f) => `translate(${spot(f)})`).attr("text-anchor", "middle").attr("dy", "0.35em").attr("font-size", 12).attr("font-family", "Mallanna, sans-serif")
    .attr("pointer-events", "none").attr("aria-hidden", "true").attr("fill", (f) => (dark(color(val(f.id))) ? "#fff" : "#081d58")).text((f) => short(val(f.id)));
  const total = d3.sum(values.length && rate ? states : [], (d) => nationValue(d, scn, false)), homes = d3.sum(states, (d) => d.units);
  $("nationNote").textContent = scn === "tod" && nationStops === "loading" ? "Loading every rail stop in the country. This can take a minute\u2026"
    : scn === "tod" && nationStops === "failed" ? "The national transit stops didn't load. Pick another scenario, then this one again to retry."
    : `All states and DC: ${rate ? (total / homes * 1000).toFixed(1) + " per 1,000 homes" : fmt(d3.sum(values)) + " homes"}. Uses the step 5 numbers, so a rate or cost you type applies to every state.` +
      (scn === "tod" ? " Rail stops only, even if you count bus stops in the Results tab." : "") + (scn === "baseline" && Math.min(...values) < 0 ? " A minus sign means more homes are lost than built." : "");
  const key = values.length ? breaks.map((b, i) => [PAL[i], show(b)]) : [];
  panel.select(".legend").html(key.map(([c, label]) => `<span class="key-item"><span class="swatch" style="background:${c}"></span>${label}</span>`).join(" "));
  mapLegends.nation = { note: "", dots: false, items: key };
  $("nationSave").hidden = !values.length;
  $("nationSave").onclick = () => saveMap(panel.node(), "nation", { title, subtitle: "States and DC" });
  // Every state and scenario, largest first for the scenario on the map
  const cols = Object.keys(SCENARIOS), cellText = (d, s) => { const x = nationValue(d, s, rate); return Number.isFinite(x) ? show(x) : s === "tod" && !nationStops ? "pick it above" : "\u2013"; };
  const rank = (d) => { const x = nationValue(d, scn, rate); return Number.isFinite(x) ? x : -Infinity; };
  $("nationTable").innerHTML = `<tr><th>State</th><th>Homes today</th>${cols.map((s) => `<th>${s === "baseline" ? "Baseline, net new homes" : SCENARIOS[s].name + ", homes added"}</th>`).join("")}</tr>` +
    [...states].sort((a, b) => rank(b) - rank(a)).map((d) => `<tr class="${d.fips === $("state").value ? "on" : ""}"><td><button type="button" class="link" data-st="${d.fips}">${d.name}</button></td><td>${fmt(d.units)}</td>
      ${cols.map((s) => `<td>${s === scn ? "<b>" : ""}${cellText(d, s)}${s === scn ? "</b>" : ""}</td>`).join("")}</tr>`).join("");
}
function openState(st) {
  $("state").value = st;
  loadCounties().catch((e) => ($("status").textContent = e.message));
  $("results").scrollIntoView({ behavior: "smooth", block: "center" });
}
$("nationScenario").addEventListener("change", () => { if (nationStops === "failed") nationStops = ""; drawNation(); });
$("nationBy").addEventListener("change", drawNation);
$("nationTable").addEventListener("click", (e) => { if (e.target.dataset.st) openState(e.target.dataset.st); });
$("nationGet").addEventListener("click", () => nation && saveCsv("data-dwellers-all-states.csv", d3.csvFormat(nationRows())));
function nationRows() {
  return Object.values(nation).sort((a, b) => a.fips.localeCompare(b.fips)).map((d) => ({ state: d.name, fips: d.fips, homes_today: round(d.units), population: round(d.pop),
    baseline_net_new: round(nationValue(d, "baseline")), adu_added: round(nationValue(d, "adu")), transit_added_rail_only: round(nationValue(d, "tod")), fee_cut_added: round(nationValue(d, "fees")) }));
}

// ---------- backtest: rural vs urban counties ----------
// Run the baseline from the 2014-2018 ACS, then compare with the change in housing units
// measured by the 2019-2023 ACS. Growth comes from the two ACS periods before that, so it uses nothing from the years it predicts.
async function runBacktest() {
  const st = $("state").value;
  $("btStatus").textContent = "Loading county data…";
  try {
    const [before, old, now, dec] = await Promise.all([
      acsTable([VARS.pop], "county:*", `state:${st}`, `${CENSUS}/2013/acs/acs5`),
      acsTable([VARS.units, VARS.pop], "county:*", `state:${st}`, API_OLD),
      acs("B25001_001E", "county:*", `state:${st}`),
      acs("P2_001N,P2_003N", "county:*", `state:${st}`, `${CENSUS}/2020/dec/dhc`),
    ]);
    const byCounty = (rows) => Object.fromEntries(rows.slice(1).map((r) => [r[r.length - 1], r]));
    const nowBy = byCounty(now), decBy = byCounty(dec);
    const popBefore = Object.fromEntries(before.map((r) => [r.county, +r[VARS.pop]]));   // 2009-2013

    // Skip counties whose boundaries changed between the two surveys (all of Connecticut, for one)
    const same = old.filter((r) => nowBy[r.county] && decBy[r.county] && popBefore[r.county] > 0);
    if (!same.length) throw new Error("This state's counties changed between the two surveys, so this check can't run here. The other results still work.");
    backtestErr = {};
    const counties = same.map((r) => {
      const units = +r.B25001_001E, fips = r.county;
      const growth = (+r[VARS.pop] / popBefore[fips]) ** (1 / 5) - 1;
      const predicted = Math.max(growth, 0) - lossRate({ fips: st });     // change per year: homes grow with people, minus homes lost
      const actual = (+nowBy[fips][0] / units) ** (1 / 5) - 1;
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
      <tr><th>Counties</th><th>Number</th><th>Predicted, per year</th><th>Actual, per year</th>
          <th>Avg. error</th><th>Bias</th></tr>` +
      summary.map((s) => `<tr><td>${s.type}</td><td>${s.n}</td><td>${pct(s.predicted)}</td>
          <td>${pct(s.actual)}</td><td>${pp(s.mae)}</td><td>${s.bias > 0 ? "+" : ""}${pp(s.bias)}</td></tr>`).join("");

    $("btCounties").innerHTML = `<tr><th>County</th><th>Type</th><th>Predicted, per year</th><th>Actual, per year</th><th>Error</th></tr>` +
      counties.sort((a, b) => Math.abs(b.error) - Math.abs(a.error)).map((c) =>
        `<tr><td>${c.name}</td><td>${c.type}</td><td>${pct(c.predicted)}</td><td>${pct(c.actual)}</td><td>${pp(c.error)}</td></tr>`).join("");
    const skipped = old.length - same.length;
    $("btStatus").textContent = skipped ? `${skipped} counties skipped: their boundaries changed.` : "";
    drawMap();                                            // shows the error map
  } catch (e) {
    $("btStatus").textContent = e.message;
  }
}

// ---------- tracts for the selected county (map drill-down) ----------
const TIGER = `${TIGERWEB}/TIGERweb/Tracts_Blocks/MapServer/10/query`;
// Connecticut replaced its 8 counties with 9 planning regions in 2022. The ACS uses the regions, but the usual
// map files still have the old counties, so Connecticut's shapes come from the Census's ACS 2023 maps.
const CT_TRACTS = `${TIGERWEB}/TIGERweb/tigerWMS_ACS2023/MapServer/8/query`;
const CT_REGIONS = `${TIGERWEB}/Generalized_ACS2023/State_County/MapServer/11/query`;
let tractData = {}, tractFeatures = [], stopsByTract = {}, tractArea = {}, tractStops = [];

const tractShapes = (st, co) => censusShapes(st === "09" ? CT_TRACTS : TIGER, `STATE='${st}' AND COUNTY='${co}'`);
async function censusShapes(service, where) {
  const p = new URLSearchParams({ where, outFields: "GEOID,NAME", outSR: 4326, f: "geojson" });
  const geo = await fetch(`${service}?${p}`).then((r) => r.json());
  if (!geo.features?.length) throw new Error("the Census map service sent no shapes.");
  return geo.features.map((f) => {
    // ArcGIS draws rings the opposite way to d3; flip them if the shape comes out "inside out"
    if (d3.geoArea(f) > 2 * Math.PI) f.geometry.coordinates = f.geometry.type === "Polygon"
      ? f.geometry.coordinates.map((r) => r.reverse())
      : f.geometry.coordinates.map((poly) => poly.map((r) => r.reverse()));
    f.id = f.properties.GEOID; f.properties.name = f.properties.NAME;
    return f;
  });
}

async function loadTracts() {
  const st = $("state").value, co = $("county").value;
  tractData = {}; tractFeatures = [];
  if (!co) { render(); return drawMap(); }
  $("status").textContent = "Loading census tracts…";
  const [rows, shapes] = await Promise.all([
    acsTable(ACS_VARS, "tract:*", `state:${st} county:${co}`), tractShapes(st, co)]);
  if ($("county").value !== co || $("state").value !== st) return;
  tractData = Object.fromEntries(rows.map((r) => { const d = parseRow(r); return [d.geoid, d]; }));
  tractFeatures = shapes;
  countTractStops();
  $("status").textContent = "";
  resetZoom();
  render();
  drawMap();
}

function countTractStops() {
  stopsByTract = {}; tractStops = [];
  if (!stopPts.length) return;
  for (const f of tractFeatures) {
    const inside = stopsInside(f, stopPts);
    for (const q of inside) tractStops.push(q);
    stopsByTract[f.id] = stopSummary(inside);
    tractArea[f.id] = d3.geoArea(f) * 6371 ** 2;
  }
}

// ---------- map: counties in the selected state ----------
const PAL = ["#ffffd9", "#edf8b1", "#c7e9b4", "#7fcdbb", "#41b6c4",
             "#1d91c0", "#225ea8", "#253494", "#081d58"];
let countyData = {}, backtestErr = {}, topo = null;

const mapLegends = {};   // what each map's legend says, for the saved image
const LAYERS = {
  baseline: { title: "Baseline change per year", value: (d) => perYr(simulate(d)), fmt: pct },
  pop: { title: "Population change per year, ACS", value: (d) => (d.geoid.length === 11 ? undefined : population(d)?.growth), fmt: pct },
  adu: { title: "Homes added by ADUs over 5 years (% of homes)", value: (d) => aduHomes(d) / d.units, fmt: pct },
  tod: { title: "Homes added near transit over 5 years (% of homes)", value: (d) => todHomes(d) / d.units, fmt: pct },
  fees: { title: "Homes added by the fee reduction over 5 years (% of homes)", value: (d) => policyHomes(simulate(d, "fees")) / d.units, fmt: pct },
  stops: { title: "Transit stop places", value: (d) => stopsIn(d.geoid)?.[stopSet()], fmt: (x) => fmt(x) },
  error: { title: "Baseline error per year (predicted − actual)", value: (d) => (d.geoid.length === 11 ? undefined : backtestErr[d.fips]),
           fmt: (x) => (x > 0 ? "+" : "") + (x * 100).toFixed(2) + " pts", abs: true },
};

// County shapes for the selected state (US Census via us-atlas)
let ctRegions = null;   // Connecticut's shapes, loaded once
async function stateFeatures() {
  if ($("state").value === "09") return (ctRegions ||= censusShapes(CT_REGIONS, "STATE='09'").catch((e) => { ctRegions = null; throw e; }));
  if (!topo) topo = await d3.json("https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/counties-10m.json");
  return topojson.feature(topo, topo.objects.counties).features
    .filter((f) => f.id.startsWith($("state").value));
}

// The maps each scenario shows. The baseline check has its own map, next to its table.
const MAPS = { baseline: ["baseline", "pop"], adu: ["adu"], tod: ["tod", "stops"], fees: ["fees"] };

async function drawMap() {
  showRankings();
  if (!Object.keys(countyData).length) return;
  const st = $("state").value;
  const counties = await stateFeatures().catch(() => ($("status").textContent = "Couldn't load the map shapes. Try again in a minute.", null));
  if (!counties || $("state").value !== st) return;       // failed, or the user moved on
  const tracts = tractFeatures.length > 0;                 // a county is selected
  const view = tracts ? { features: tractFeatures, lookup: tractData, tracts } : { features: counties, lookup: countyData, tracts };
  $("mapTitle").textContent = tracts
    ? `Map: census tracts in ${countyData[st + $("county").value]?.name || "this county"}`
    : "Map: counties in this state";
  $("backToState").style.display = tracts ? "inline-block" : "none";

  const keys = MAPS[scenario].filter((k) => !(tracts && k === "pop"));   // tract boundaries changed in 2020, so no tract growth
  d3.select("#maps .preview").remove();
  const panels = d3.select("#maps").selectAll("div.panel").data(keys, (k) => k).join((enter) => {
    const p = enter.append("div").attr("class", "panel");
    p.append("h3"); p.append("svg").attr("class", "map").call(zoom); p.append("div").attr("class", "legend note");
    return p;
  }).order();
  $("maps").classList.toggle("two", keys.length > 1);
  panels.each(function (key) { drawLayer(d3.select(this), key, view); });

  const checked = Object.keys(backtestErr).length > 0;
  $("errorMap").hidden = !checked;
  if (checked) drawLayer(d3.select("#errorMap"), "error", { features: counties, lookup: countyData, tracts: false });
}

// Nine colors with about the same number of areas in each. breaks = the number each color starts at.
// Where many areas are exactly 0 (no rail stops, for one), 0 gets the lightest color and the rest share the others.
function colorScale(values, splitZero = true) {
  const above = values.filter((x) => x > 0), zeros = splitZero && above.length < values.length && Math.min(...values) === 0;
  const scale = d3.scaleQuantile().domain(zeros ? above : values).range(zeros ? PAL.slice(1) : PAL);
  return { color: (x) => (zeros && x === 0 ? PAL[0] : scale(x)),
           breaks: zeros ? [0, ...(above.length ? [d3.min(above), ...scale.quantiles()] : [])] : [d3.min(values), ...scale.quantiles()] };
}

// Keyboard use of a map: one Tab stop, arrow keys move to the next area in that direction, Enter opens it
function mapKeys(svg, path, label, open) {
  const areas = svg.selectAll("path.area"), at = new Map(areas.data().map((f) => [f.id, path.centroid(f)]));
  svg.attr("role", "group");
  areas.attr("tabindex", (f, i) => (i ? -1 : 0)).attr("role", open ? "button" : "img").attr("aria-label", label)
    .on("focus", function (e, f) {
      areas.attr("tabindex", -1); this.setAttribute("tabindex", 0);
      if (!this.matches(":focus-visible")) return;
      const b = this.getBoundingClientRect();
      $("tip").textContent = label(f);
      Object.assign($("tip").style, { display: "block", left: b.right + scrollX + 8 + "px", top: b.top + scrollY + "px" });
    })
    .on("blur", () => ($("tip").style.display = "none"))
    .on("keydown", (e, f) => {
      if (open && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); $("tip").style.display = "none"; return open(f); }
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!way) return;
      e.preventDefault();
      const [x, y] = at.get(f.id);
      let best = null, least = Infinity;
      for (const [id, [a, b]] of at) {
        const ahead = (a - x) * way[0] + (b - y) * way[1], side = Math.abs((a - x) * way[1]) + Math.abs((b - y) * way[0]);
        if (ahead > 0.5 && ahead + 2 * side < least) { least = ahead + 2 * side; best = id; }
      }
      if (best) areas.filter((d) => d.id === best).node().focus();
    });
}

// One map: title, shapes and legend
function drawLayer(panel, layerKey, { features, lookup, tracts }) {
  const layer = LAYERS[layerKey];
  const val = (f) => lookup[f.id] && layer.value(lookup[f.id]);
  const shade = (x) => (layer.abs ? Math.abs(x) : x);
  const values = features.map(val).filter(Number.isFinite);
  const { color, breaks } = colorScale(values.map(shade), !layer.abs);
  panel.select("h3").text(layer.title);

  const svg = panel.select("svg").attr("viewBox", "0 0 800 500").attr("role", "img").attr("aria-label", layer.title);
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
    .on("click", (e, f) => { if (!tracts && layerKey !== "error") { $("county").value = f.id.slice(2); loadPlaces(); } });

  const open = tracts || layerKey === "error" ? null : async (f) => { $("county").value = f.id.slice(2); await loadPlaces(); $("backToState").focus(); };
  mapKeys(svg, path, (f) => `${lookup[f.id]?.name || f.properties.name}: ${Number.isFinite(val(f)) ? layer.fmt(val(f)) : "no data"}`, open);

  // Transit stops as dots once a county is open (a whole state has too many to draw)
  const showDots = tracts && (layerKey === "stops" || layerKey === "tod");
  const project = path.projection();
  const dots = showDots ? tractStops.filter((p) => stopSet() === "all" || isMajor(p[2])) : [];
  g.selectAll("path.stops").data(dots.length ? [dots] : []).join("path").attr("class", "stops").raise()
    .attr("d", (pts) => pts.map((p) => "M" + project(p).map((v) => v.toFixed(1)).join(" ") + "h0").join(""));

  // Legend: one swatch per color with the range it covers
  const lf = layer.abs ? (x) => (x * 100).toFixed(2) + " pts" : layer.fmt;
  const key = breaks.map((b, i) => [PAL[i], lf(b)]);
  mapLegends[layerKey] = !values.length ? null : { note: layer.abs ? "Color shows the size of the error." : tracts ? "Tract estimates have wide margins of error." : "",
    dots: dots.length > 0, items: key };
  panel.selectAll("button.savemap").data([null]).join("button").attr("class", "savemap link").attr("type", "button")
    .attr("hidden", values.length ? null : true).text("Save this map as an image").on("click", () => saveMap(panel.node(), layerKey));
  panel.select(".legend").html(!values.length ? (/^(tod|stops)$/.test(layerKey) && !stopPts.length ? "Loading transit stops…" : "No data for this map yet.")
    : (layer.abs ? "Color shows the size of the error.<br>" : "") + (tracts ? "<i>Tract estimates have wide margins of error.</i><br>" : "") +
      (dots.length ? `<span class="key-item"><span class="dot"></span> transit stop</span> ` : "") +
      key.map(([c, label]) => `<span class="key-item"><span class="swatch" style="background:${c}"></span>${label}</span>`).join(" "));
}

// Zoom: scroll or pinch to zoom, drag to pan, button to reset. Maps shown together move together.
const zoom = d3.zoom().scaleExtent([1, 12]).on("zoom", (e) => {
  d3.selectAll("#maps svg.map").property("__zoom", e.transform).select("g.counties").attr("transform", e.transform);
});
const resetZoom = () => d3.selectAll("#maps svg.map").call(zoom.transform, d3.zoomIdentity);
$("resetZoom").addEventListener("click", resetZoom);

// ---------- events ----------
$("backToState").addEventListener("click", () => {
  $("county").value = "";
  loadPlaces();
  resetZoom();
});
$("btRun").addEventListener("click", runBacktest);
document.querySelectorAll(".scenarios [data-s]").forEach((btn) =>
  btn.addEventListener("click", () => {
    document.querySelectorAll(".scenarios [data-s]").forEach((b) => { b.classList.toggle("active", b === btn); b.setAttribute("aria-pressed", b === btn); });
    scenario = btn.dataset.s;
    showPolicies();
    showAssumptions();
    render();
    resetZoom();
    drawMap();
  })
);
$("state").addEventListener("change", loadCounties);
$("county").addEventListener("change", loadPlaces);
$("place").addEventListener("change", loadData);

$("stopSet").addEventListener("change", () => { render(); drawMap(); });
// A city opens the census tracts of the county it is mostly in
$("cityTable").addEventListener("click", (e) => { if (e.target.dataset.city) { $("county").value = e.target.dataset.city; loadPlaces(); } });

// The official description of each scenario: hover over its name, tab to it, or tap the i inside it
const hideTip = () => ($("infoTip").hidden = true);
document.querySelectorAll(".scenarios [data-s]").forEach((b) => {
  const about = SCENARIOS[b.dataset.s].about;
  $(`about-${b.dataset.s}`).textContent = about;            // for screen readers
  const show = () => {
    const box = b.getBoundingClientRect(), tip = $("infoTip");
    tip.textContent = about;
    tip.hidden = false;
    tip.style.left = Math.max(12, Math.min(box.left + scrollX, innerWidth - tip.offsetWidth - 12)) + "px";
    tip.style.top = box.bottom + scrollY + 8 + "px";
  };
  b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(); });
  b.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hideTip(); });
  b.addEventListener("focus", () => { if (b.matches(":focus-visible")) show(); });
  b.addEventListener("blur", hideTip);
  b.querySelector(".info").addEventListener("click", (e) => { e.stopPropagation(); show(); });   // reads about it without choosing it
});
document.addEventListener("click", (e) => { if (!e.target.closest(".scenarios")) hideTip(); });
addEventListener("keydown", (e) => { if (e.key === "Escape") hideTip(); });

// ---------- ADU parcel check: the ADU Query test, run on real lots ----------
const PHL = "https://phl.carto.com/api/v2/sql";          // OpenDataPhilly: Office of Property Assessment properties
const MIN_LOT = 1600, MAX_ADU = 800;                     // Zoning Code 14-604(11), L&I checklist PZ_004
let parcelRows = null, parcelZips = null, parcelWhere = "", phlCounty = null, phlShapes = null;
function esc(t) { return String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }

// Can this lot have an ADU? ok is true, false, or null when something is missing.
//   scenario  the challenge rule: a single-family lot with enough open land for the ADU
//   today     Philadelphia's rule: RSA-5 or CMX-1, detached or semi-detached, 1,600+ sq ft lot, ADU up to 800 sq ft
function aduTest(p, rule, size) {
  if (!(p.lot > 0)) return { ok: null, why: "No lot size" };
  if (rule === "today") {
    if (size > MAX_ADU) return { ok: false, why: `ADU is over ${MAX_ADU} sq ft` };
    if (p.lot < MIN_LOT) return { ok: false, why: `Lot is under ${fmt(MIN_LOT)} sq ft` };
    if (!p.zoning) return { ok: null, why: "Zoning is missing" };
    if (!/^(RSA-?5|CMX-?1)$/i.test(p.zoning.trim())) return { ok: false, why: `Zoned ${p.zoning}, not RSA-5 or CMX-1` };
    if (!p.type) return { ok: null, why: "Building type is missing" };
    if (!/^(DET|SEMI|S\/D)/i.test(p.type.trim())) return { ok: false, why: "Not detached or semi-detached" };
    return { ok: true, why: "Meets today's rules" };
  }
  const footprint = p.footprint > 0 ? p.footprint : p.livable > 0 ? p.livable / Math.max(p.stories || 1, 1) : null;
  if (footprint === null) return p.lot >= MIN_LOT ? { ok: true, why: `House size unknown; lot is ${fmt(MIN_LOT)}+ sq ft` }
    : { ok: false, why: `House size unknown; lot is under ${fmt(MIN_LOT)} sq ft` };
  const open = p.lot - footprint;
  return open >= size ? { ok: true, why: `${fmt(open)} sq ft of open lot` } : { ok: false, why: `Only ${fmt(Math.max(open, 0))} sq ft of open lot` };
}
// The same test in SQL, so the city's server can count every parcel
const aduSql = (rule, size) => rule === "today"
  ? `${size <= MAX_ADU ? "" : "false AND "}total_area>=${MIN_LOT} AND zoning IN ('RSA5','CMX1') AND (building_code_description LIKE 'DET%' OR building_code_description LIKE 'SEMI%' OR building_code_description LIKE 'S/D%')`
  : `(CASE WHEN total_livable_area>0 THEN total_area-total_livable_area/greatest(coalesce(number_stories,1),1)>=${size} ELSE total_area>=${MIN_LOT} END)`;
const SINGLE = "category_code_description LIKE 'SINGLE FAMILY%' AND total_area>0";
async function phl(q) {
  const res = await fetch(`${PHL}?${new URLSearchParams({ q })}`);
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.rows) throw new Error("OpenDataPhilly didn't answer. Try again in a minute.");
  return j.rows;
}

let parcelAsked = "";                                     // the rule and size the shown numbers were made with
const parcelKey = () => `${$("aduRule").value}|${num("aduSqft")}`;
async function checkCity() {
  $("parcelStatus").textContent = "Checking every single-family lot in Philadelphia…";
  try {
    const key = parcelKey(), [rule] = key.split("|");
    const [zips, county] = await Promise.all([
      phl(`SELECT zip_code, count(*) AS homes, sum(CASE WHEN ${aduSql(rule, num("aduSqft"))} THEN 1 ELSE 0 END) AS ok FROM opa_properties_public WHERE ${SINGLE} GROUP BY zip_code`),
      phlCounty || acsTable(ACS_VARS, "county:101", "state:42").then((r) => parseRow(r[0])),
    ]);
    phlCounty = county; parcelAsked = key;
    parcelZips = zips.filter((z) => /^191\d\d/.test(z.zip_code || "")).map((z) => ({ zip: z.zip_code.slice(0, 5), homes: +z.homes, ok: +z.ok }))
      .sort((a, b) => b.ok - a.ok);
    $("parcelStatus").textContent = "";
    if (parcelWhere) await mapZip(parcelWhere); else showParcels();
  } catch (e) { $("parcelStatus").textContent = e.message; }
}

// Every single-family lot in one ZIP code. Owner names are never requested.
async function mapZip(zip) {
  $("parcelStatus").textContent = `Loading lots in ${zip}…`;
  try {
    const [rows, shapes] = await Promise.all([
      phl(`SELECT ST_X(the_geom) AS x, ST_Y(the_geom) AS y, location, zoning, building_code_description, total_area, total_livable_area, number_stories FROM opa_properties_public WHERE ${SINGLE} AND zip_code LIKE '${zip}%'`),
      phlShapes || tractShapes("42", "101").catch(() => []),
    ]);
    phlShapes = shapes; parcelWhere = zip;
    parcelRows = rows.filter((r) => r.x && r.y).map((r) => ({ x: r.x, y: r.y, id: r.location, zoning: r.zoning, type: r.building_code_description,
      lot: +r.total_area, livable: +r.total_livable_area, stories: +r.number_stories }));
    $("parcelStatus").textContent = "";
    showParcels(); drawParcels();
    try {
      await addFootprints(zip);
    } catch { if (parcelWhere === zip) $("parcelStatus").textContent = "Building footprints didn't load, so each lot is shown as a dot."; }
  } catch (e) { $("parcelStatus").textContent = e.message; }
}

// Building footprints from the City of Philadelphia. A building belongs to the lot with the same address,
// or to the lot whose point falls inside it.
const FOOTPRINTS = "https://services.arcgis.com/fLeGjb7u4uXqeF9q/arcgis/rest/services/LI_BUILDING_FOOTPRINTS/FeatureServer/0/query";
async function addFootprints(zip) {
  const lots = parcelRows, current = () => parcelWhere === zip && parcelRows === lots, note = (t) => { if (current()) $("parcelStatus").textContent = t; };
  note("Loading building footprints\u2026");
  const edge = (k) => { const v = lots.map((p) => p[k]).sort(d3.ascending); return [d3.quantileSorted(v, 0.002) - 0.0005, d3.quantileSorted(v, 0.998) + 0.0005]; };   // ignores a few misplaced points
  const buildings = await getBuildings(FOOTPRINTS, { where: "fcode=1810", outFields: "address", orderByFields: "objectid" }, edge("x"), edge("y"), current, note);
  if (!buildings) return;
  matchFootprints(lots, buildings);
  note("");
  drawParcels();
}
// Every building in a rectangle, 2,000 a page and six pages at a time. Returns null if the user moved on.
async function getBuildings(service, fields, [w, e], [s, n], current, note, most = Infinity) {
  const ask = (more) => fetch(`${service}?${new URLSearchParams({ where: fields.where, geometry: `${w},${s},${e},${n}`, geometryType: "esriGeometryEnvelope", inSR: 4326, ...more })}`)
    .then((r) => r.json()).then((j) => { if (j.error) throw new Error(j.error.message); return j; });
  const { count } = await ask({ returnCountOnly: true, f: "json" }), buildings = [], pages = d3.range(0, count, 2000);
  if (count > most) throw new Error("too many buildings");
  for (let i = 0; i < pages.length; i += 6) {
    const got = await Promise.all(pages.slice(i, i + 6).map((resultOffset) => ask({ outSR: 4326, geometryPrecision: 6, resultOffset, resultRecordCount: 2000, f: "geojson", ...fields })));
    if (!current()) return null;
    for (const g of got) buildings.push(...g.features);
    note(`Loading building footprints: ${Math.min(100, Math.round(buildings.length / count * 100))}%`);
  }
  return current() ? buildings : null;
}
function matchFootprints(lots, buildings) {
  const tidy = (t) => String(t || "").toUpperCase().replace(/\s+/g, " ").trim(), cell = (x, y) => `${Math.floor(x / 0.0005)},${Math.floor(y / 0.0005)}`;
  const byAddress = new Map(lots.map((p) => [tidy(p.id), p])), grid = new Map();
  for (const p of lots) { p.shape = []; const k = cell(p.x, p.y); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
  for (const b of buildings) {
    if (!b.geometry) continue;
    const polygons = b.geometry.type === "Polygon" ? [b.geometry.coordinates] : b.geometry.coordinates, outer = polygons[0][0];
    let lot = byAddress.get(tidy(b.properties.address));
    if (!lot) {
      const [x0, x1] = d3.extent(outer, (c) => c[0]), [y0, y1] = d3.extent(outer, (c) => c[1]);
      for (let i = Math.floor(x0 / 0.0005); i <= Math.floor(x1 / 0.0005) && !lot; i++) for (let j = Math.floor(y0 / 0.0005); j <= Math.floor(y1 / 0.0005) && !lot; j++)
        lot = (grid.get(`${i},${j}`) || []).find((p) => d3.polygonContains(outer, [p.x, p.y]));
    }
    if (lot) lot.shape.push(...polygons.flat());            // rings; drawn with evenodd, so courtyards stay open
  }
}

function showParcels() {
  const size = num("aduSqft");
  $("aduRuleNote").textContent = $("aduRule").value === "today"
    ? `Zoned RSA-5 or CMX-1, detached or semi-detached, lot of at least ${fmt(MIN_LOT)} sq ft, ADU up to ${MAX_ADU} sq ft. The city also requires the ADU to fit inside an existing building and the owner to live there.`
    : `Any single-family lot with at least ${fmt(size)} sq ft of open land (lot size minus the house's footprint). No zoning limit and no extra parking.`;
  showUpload();
  if (!parcelZips) return;
  if (parcelAsked !== parcelKey()) $("parcelStatus").textContent = "The rule or ADU size changed. Check Philadelphia again to update.";
  const at = parcelWhere && parcelZips.find((z) => z.zip === parcelWhere);
  const homes = at ? at.homes : d3.sum(parcelZips, (z) => z.homes), ok = at ? at.ok : d3.sum(parcelZips, (z) => z.ok);
  const owner = (phlCounty.ownDet + phlCounty.ownAtt) / (phlCounty.sfDet + phlCounty.sfAtt), afford = aduShares(phlCounty);
  const steps = [["Single-family lots", homes, "OpenDataPhilly"], ["Pass the lot test", ok, `${Math.round(ok / homes * 100)}% of them`],
    ["Owner lives there", ok * owner, `${Math.round(owner * 100)}%, city average, ACS`],
    ["Owner can afford it", ok * owner * afford, `${num1(afford * 100)}%, our ADU model, city average`],
    ["Likely built in 5 years", ok * owner * afford * num("uptake"), `${num1(num("uptake") * 100)}%, step 5`]];
  $("parcelFunnel").innerHTML = `<h3>${at ? `ZIP code ${at.zip}` : "All of Philadelphia"}</h3>` + steps.map(([label, n, why], i) => `
    <div class="funnel"><div>${label}</div><div><div class="bar ${i === 1 ? "selected" : ""}" style="width:${Math.max(n / homes * 100, 0.4)}%"></div></div>
      <div><b>${fmt(n)}</b> <span class="note">${why}</span></div></div>`).join("");
  $("parcelZips").innerHTML = `<tr><th>ZIP code</th><th>Single-family lots</th><th>Pass</th><th>Share</th><td></td></tr>` +
    parcelZips.map((z) => `<tr${z.zip === parcelWhere ? ' class="on"' : ""}><td>${esc(z.zip)}</td><td>${fmt(z.homes)}</td><td><b>${fmt(z.ok)}</b></td>
      <td>${z.homes ? Math.round(z.ok / z.homes * 100) : 0}%</td><td><button type="button" class="link" data-zip="${esc(z.zip)}">Show lots</button></td></tr>`).join("");
  $("zipBox").hidden = false;
}

// Each lot is drawn as its building footprint, or a dot if it has none: dark = passes, pale = doesn't
function drawParcels() {
  $("parcelMapBox").hidden = false;
  const [rule, size] = [$("aduRule").value, num("aduSqft")];
  drawLots("parcelMap", "parcelLegend", parcelRows.map((p) => ({ ...p, ...aduTest(p, rule, size) })), { outline: phlShapes });
}
// outline: shapes behind the lots. others: buildings that aren't on any lot. keepZoom: redraw without moving the map.
function drawLots(id, legendId, lots, { outline = [], others = [], keepZoom = false } = {}) {
  const spot = { type: "MultiPoint", coordinates: lots.map((p) => [p.x, p.y]) };
  const projection = d3.geoMercator().fitExtent([[20, 20], [780, 480]], spot);
  const most = 800 / (2 * Math.PI) * 2 ** 19;               // don't zoom in past a few blocks when the lots are close together
  if (!(projection.scale() < most)) projection.scale(most).center(d3.geoCentroid(spot)).translate([400, 250]);
  const path = d3.geoPath(projection), project = path.projection();
  const tested = lots.map((p) => ({ ...p, at: project([p.x, p.y]) }));
  const svg = d3.select("#" + id).attr("viewBox", "0 0 800 500"), g = svg.selectAll("g").data([null]).join("g");
  const zoomLots = d3.zoom().scaleExtent([1, 60]).on("zoom", (e) => g.attr("transform", e.transform));
  svg.call(zoomLots);
  if (!keepZoom) svg.call(zoomLots.transform, d3.zoomIdentity);
  const rings = (shape) => shape.map((ring) => "M" + ring.map((c) => project(c).map((v) => v.toFixed(2)).join(" ")).join("L") + "Z").join("");
  g.selectAll("path.tract").data(outline).join("path").attr("class", "tract").attr("d", path);
  g.selectAll("path.other").data(others.length ? [others] : []).join("path").attr("class", "other").attr("d", (o) => o.map(rings).join(""));
  g.selectAll("path.building").data([false, true]).join("path").attr("class", (ok) => `building ${ok ? "pass" : "fail"}`)
    .attr("d", (ok) => tested.filter((p) => (p.ok === true) === ok && p.shape?.length).map((p) => rings(p.shape)).join(""));
  g.selectAll("path.lots").data([false, true]).join("path").attr("class", (ok) => `lots ${ok ? "pass" : "fail"}`).raise()
    .attr("d", (ok) => tested.filter((p) => (p.ok === true) === ok && !p.shape?.length).map((p) => `M${p.at[0].toFixed(2)} ${p.at[1].toFixed(2)}h0`).join(""));
  const tree = d3.quadtree(tested, (p) => p.at[0], (p) => p.at[1]);
  svg.on("mousemove", (e) => {
    const t = d3.zoomTransform(svg.node()), [x, y] = t.invert(d3.pointer(e)), p = tree.find(x, y, 12 / t.k);
    $("tip").style.display = p ? "block" : "none";
    if (!p) return;
    $("tip").style.left = e.pageX + 12 + "px"; $("tip").style.top = e.pageY + 12 + "px";
    $("tip").innerHTML = `<b>${esc(p.id)}</b><br>${p.ok === null ? "Needs information" : p.ok ? "Passes" : "Doesn't pass"}: ${esc(p.why)}<br>${p.lot ? `Lot ${fmt(p.lot)} sq ft` : ""}${p.zoning ? ` \u00b7 ${esc(p.zoning)}` : ""}`;
  }).on("mouseleave", () => ($("tip").style.display = "none"));
  const count = (ok) => fmt(tested.filter((p) => p.ok === ok).length), unknown = tested.some((p) => p.ok === null);
  $(legendId).innerHTML = `<span class="dot pass"></span> passes (${count(true)}) &nbsp; <span class="dot fail"></span> doesn't pass (${count(false)})${unknown ? ` or needs information (${count(null)})` : ""}.
    ${others.length ? `<span class="dot other"></span> other buildings. ` : ""}Hover for the address and reason. Scroll to zoom.${tested.some((p) => p.shape?.length) ? " Each shape is a building. A dot means we found no building for that lot." : ""}`;
}

// Upload: the same test on the user's own lots. The file is read in the browser and never sent anywhere.
let uploaded = null, uploadOthers = [], uploadDrawn = null;
const UPLOAD_COLS = {
  lot: /lot.?(size|area|sq|acre)|total_area|parcel.?area|gross_area|^(area|acres?|sq_?ft)$/i, footprint: /foot.?print/i, livable: /livable|living/i,
  lat: /^lat(itude)?$/i, lon: /^(lon|lng|long|longitude)$/i, stories: /stor(y|ies)/i, zoning: /zon/i, type: /building.?(type|code)|bldg|house.?type/i, id: /address|location|parcel.?(id|number)|^id$|name/i,
};
async function readUpload(file) {
  const rows = d3.csvParse(await file.text()), cols = rows.columns || [];
  const pick = Object.fromEntries(Object.entries(UPLOAD_COLS).map(([k, re]) => [k, cols.find((c) => re.test(c.trim()))]));
  uploadOthers = [];
  if (!pick.lot) { uploaded = null; $("uploadStatus").textContent = `No lot size column found. Name it "lot_sqft" or "lot_acres". Your columns: ${cols.join(", ") || "none"}.`; return showUpload(); }
  const value = (r, k) => parseFloat(String(r[pick[k]] ?? "").replace(/[,$\s]/g, "")) || 0, acres = /acre/i.test(pick.lot) ? 43560 : 1;
  uploaded = rows.map((r, i) => ({ id: r[pick.id] || `Row ${i + 1}`, lot: value(r, "lot") * acres, footprint: value(r, "footprint"),
    livable: value(r, "livable"), stories: value(r, "stories"), zoning: r[pick.zoning] || "", type: r[pick.type] || "", y: value(r, "lat"), x: value(r, "lon"), raw: r }));
  $("uploadStatus").textContent = `Read ${fmt(rows.length)} lots from ${file.name}. Lot size came from the column "${pick.lot}".`;
  showUpload();
  await mapUpload();
}
// Map the uploaded lots on FEMA's building outlines, which cover the whole country. Only the edges of the area are sent to FEMA, not the file.
const USA_BUILDINGS = "https://services2.arcgis.com/FiaPA4ga0iQKduv3/arcgis/rest/services/USA_Structures_View/FeatureServer/0/query";
const onMap = (p) => Math.abs(p.y) > 0 && Math.abs(p.y) <= 90 && Math.abs(p.x) > 0 && Math.abs(p.x) <= 180;
async function mapUpload() {
  const rows = uploaded, placed = rows.filter(onMap), current = () => uploaded === rows, note = (t) => { if (current()) $("uploadMapNote").textContent = t; };
  if (!placed.length) return note("To see a map, add latitude and longitude columns to your file.");
  const missing = rows.length - placed.length, left = missing ? ` ${fmt(missing)} lots have no location, so they aren't on the map.` : "";
  note("Loading building footprints\u2026");
  try {
    const edge = (k) => { const [a, b] = d3.extent(placed, (p) => p[k]); return [a - 0.0008, b + 0.0008]; };
    const buildings = await getBuildings(USA_BUILDINGS, { where: "1=1", outFields: "OBJECTID", orderByFields: "OBJECTID" }, edge("x"), edge("y"), current, note, 20000);
    if (!buildings) return;
    uploadOthers = matchNearest(placed, buildings);
    note("Buildings: FEMA and Oak Ridge National Laboratory, USA Structures." + left);
    showUpload();
  } catch (e) {
    note((e.message === "too many buildings" ? "These lots cover too large an area to load every building, so each lot is a dot." : "Building footprints didn't load, so each lot is a dot.") + left);
  }
}
// Give each lot the building its point falls in, or the closest one within 25 meters. Returns the buildings left over.
function matchNearest(lots, buildings) {
  const shapes = buildings.filter((b) => b.geometry).map((b) => {
    const polygons = b.geometry.type === "Polygon" ? [b.geometry.coordinates] : b.geometry.coordinates, outer = polygons[0][0];
    return { rings: polygons.flat(), outer, middle: [d3.mean(outer, (c) => c[0]), d3.mean(outer, (c) => c[1])], used: false };
  });
  const meters = (p, [x, y]) => Math.hypot((p.x - x) * 111320 * Math.cos(p.y * Math.PI / 180), (p.y - y) * 110540);
  for (const p of lots) {
    const close = shapes.filter((b) => Math.abs(b.middle[0] - p.x) < 0.003 && Math.abs(b.middle[1] - p.y) < 0.003);   // within about 300 meters
    let best = close.find((b) => d3.polygonContains(b.outer, [p.x, p.y]));
    if (!best) { const near = d3.least(close, (b) => (b.used ? Infinity : meters(p, b.middle))); if (near && meters(p, near.middle) <= 25 && !near.used) best = near; }
    p.shape = best ? best.rings : [];
    if (best) best.used = true;
  }
  return shapes.filter((b) => !b.used).map((b) => b.rings);
}
const testUploads = () => uploaded.map((p) => ({ ...p, ...aduTest(p, $("aduRule").value, num("aduSqft")) }));
const answer = (ok) => (ok === null ? "Needs information" : ok ? "Buildable" : "Not buildable");
function showUpload() {
  $("uploadGet").hidden = !uploaded;
  $("uploadMapBox").hidden = !uploaded?.some(onMap);
  if (!uploaded) { $("uploadMapNote").textContent = ""; return ($("uploadOut").innerHTML = ""); }
  if (uploaded.some(onMap)) {
    drawLots("uploadMap", "uploadLegend", testUploads().filter(onMap), { others: uploadOthers, keepZoom: uploadDrawn === uploaded });
    uploadDrawn = uploaded;
  }
  const t = testUploads(), n = (ok) => t.filter((p) => p.ok === ok).length;
  $("uploadOut").innerHTML = `<tr><th>${fmt(n(true))} buildable, ${fmt(n(false))} not${n(null) ? `, ${fmt(n(null))} need information` : ""}</th><th>Lot (sq ft)</th><th>Result</th><th>Why</th></tr>` +
    t.slice(0, 200).map((p) => `<tr><td>${esc(p.id)}</td><td>${fmt(p.lot)}</td><td><b>${answer(p.ok)}</b></td><td>${esc(p.why)}</td></tr>`).join("") +
    (t.length > 200 ? `<tr><td colspan="4">Showing the first 200. Download the results to see all ${fmt(t.length)}.</td></tr>` : "");
}
function saveCsv(name, text) { save(name, new Blob(["\ufeff" + text], { type: "text/csv" })); }   // the mark at the start keeps accents right in Excel
function save(name, blob) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$("parcelRun").addEventListener("click", () => { parcelWhere = ""; parcelRows = null; $("parcelMapBox").hidden = true; checkCity(); });
$("parcelZips").addEventListener("click", (e) => { if (e.target.dataset.zip) mapZip(e.target.dataset.zip); });
$("aduRule").addEventListener("change", () => { showParcels(); if (parcelZips) checkCity(); });
$("lotFile").addEventListener("change", (e) => { if (e.target.files[0]) readUpload(e.target.files[0]); });
$("uploadGet").addEventListener("click", () => saveCsv("adu_results.csv", d3.csvFormat(testUploads().map((p) => ({ ...p.raw, adu_result: answer(p.ok), adu_reason: p.why })))));
$("uploadSample").addEventListener("click", () => saveCsv("lot_template.csv",
  "address,lot_sqft,footprint_sqft,stories,zoning,building_type,latitude,longitude\nExample lot A,2400,900,2,RSA5,SEMI/DET,40.0395,-75.1817\nExample lot B,1100,700,2,RSA5,ROW,40.0401,-75.1822\n"));

// ---------- county rankings ----------
let allCounties = false;   // false: show the first 10
// Every county in the selected state for one scenario, largest first. by: "homes" or "rate" (per 1,000 homes today)
function rankCounties(scn, by) {
  const st = $("state").value;
  const rows = Object.values(countyData).filter((d) => d.fips.startsWith(st)).map((d) => {
    const sim = simulate(d, scn), net = netOf(sim), homes = scn === "baseline" ? net : policyHomes(sim);
    return { d, net, homes, rate: homes / d.units * 1000, change: perYr(sim) };
  }).filter((x) => Number.isFinite(x.homes) && Number.isFinite(x.rate)).sort((a, b) => b[by] - a[by]);
  // Counties with the same value share a rank
  rows.forEach((x, i) => (x.rank = i && x[by] === rows[i - 1][by] ? rows[i - 1].rank : i + 1));
  return rows;
}
function showRankings() {
  const st = $("state").value, total = Object.values(countyData).filter((d) => d.fips.startsWith(st)).length;
  const base = scenario === "baseline", by = $("rankBy").value, rows = total ? rankCounties(scenario, by) : [];
  $("rankTable").innerHTML = ""; $("rankMore").hidden = rows.length <= 10;
  if (!rows.length) return ($("rankNote").textContent = !total ? "" : scenario === "tod" && !stopPts.length ? "Loading transit stops\u2026" : "No county data for this scenario.");
  const here = st + $("county").value;
  const shown = rows.filter((x, i) => allCounties || i < 10 || x.d.fips === here);   // always keep the selected county
  const missing = total - rows.length, none = base ? 0 : rows.filter((x) => x.homes === 0).length;
  $("rankNote").textContent = `${SCENARIOS[scenario].name}, 5-year totals for ${rows.length} counties in ${$("state").selectedOptions[0]?.textContent || "this state"}.` +
    (base ? "" : " Each county is worked out on its own, so the counties may not add up exactly to the state result.") +
    (none ? ` ${none} ${none === 1 ? "county has" : "counties have"} no homes added.` : "") + (missing ? ` ${missing} left out because data is missing.` : "");
  $("rankTable").innerHTML = `<tr><th>Rank</th><th>County</th><th>Homes today</th>${base ? "" : "<th>Added by policy</th>"}<th>Net new homes</th>
      <th>${base ? "Net new" : "Added"} per 1,000 homes</th><th>Change per year</th></tr>` +
    shown.map((x) => `<tr class="${x.d.fips === here ? "on" : ""}"><td>${x.rank}</td><td><button type="button" class="link" data-county="${x.d.fips.slice(2)}">${x.d.name}</button></td>
      <td>${fmt(x.d.units)}</td>${base ? "" : `<td><b>${fmt(x.homes)}</b></td>`}<td>${base ? `<b>${fmt(x.net)}</b>` : fmt(x.net)}</td><td>${x.rate.toFixed(1)}</td><td>${pct(x.change)}</td></tr>`).join("");
  $("rankMore").textContent = allCounties ? "Show the top 10" : `Show all ${rows.length} counties`;
}
$("rankBy").addEventListener("change", showRankings);
$("rankMore").addEventListener("click", () => { allCounties = !allCounties; showRankings(); });
$("rankTable").addEventListener("click", (e) => { if (e.target.dataset.county) { $("county").value = e.target.dataset.county; loadPlaces(); } });

// ---------- downloads: CSV, map image, PDF report ----------
const SOURCES = "Sources: US Census Bureau (ACS, Building Permits Survey, 2020 Census), HUD American Housing Survey, FRED, US DOT National Transit Map.";
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const fileName = (what, ext, place = placeLabel().replace(/ \(whole \w+\)/, "")) => `data-dwellers-${slug(place)}-${what}.${ext}`;
const round = (x, places = 0) => (Number.isFinite(x) ? +x.toFixed(places) : "");   // blank when there is no number
// True once the numbers on screen are for the place in the menus
const loaded = () => !!data && data.key === $("state").value + $("county").value + $("place").value;

function yearRows() {
  return Object.keys(SCENARIOS).flatMap((s) => simulate(data, s).map((r) => ({
    place: placeLabel(), scenario: SCENARIOS[s].name, year: r.year, population: round(r.people), homes_at_start: round(r.start), built: round(r.built),
    added_by_policy: round(r.policy), lost: round(r.lost), net_new: round(r.net), change_percent: round(r.change * 100, 3), homes_at_end: round(r.stock) })));
}
function countyRows() {
  const st = $("state").value;
  return Object.values(countyData).filter((d) => d.fips.startsWith(st)).sort((a, b) => a.fips.localeCompare(b.fips)).map((d) => {
    const row = { county: d.name, fips: d.fips, homes_today: round(d.units), population: round(d.pop),
      population_growth_percent_per_year: round((population(d)?.growth ?? NaN) * 100, 3), baseline_net_new: round(netOf(simulate(d))) };
    for (const s of ["adu", "tod", "fees"]) {
      const added = policyHomes(simulate(d, s));
      row[`${s}_added`] = round(added); row[`${s}_added_per_1000_homes`] = round(added / d.units * 1000, 2);
    }
    return row;
  });
}
// Every assumption as it is being used now, including ready-made choices
function assumptionRows() {
  const own = $("lossMethod").value === "own", group = { baseline: "All scenarios" };
  return ASSUMPTIONS.filter((a) => !a.only || a.only === $("lossMethod").value).map((a) => {
    const filled = a.def === "" && typed(a.id) === null;                     // a box left for the data to fill
    const v = filled ? (a.id === "hardUnit" ? applyPolicies("hardUnit", hardCost(data).cost) : a.id === "aduCost" ? aduCost(data).cost : population(data)?.growth) : num(a.id);
    const choices = Object.values(POLICIES).flat().filter((p) => activePolicies.has(p.id) && p.effect[a.id]).map((p) => p.label);
    return { scenario: group[a.group] || SCENARIOS[a.group].name, assumption: a.label, value: round(a.pct ? v * 100 : v, 2), unit: a.unit,
      default: a.def === "" ? "from data" : a.def, set_by: [...(isChanged(a) ? ["you"] : []), ...choices].join("; ") || (filled ? "data" : "default") };
  }).concat({ scenario: "All scenarios", assumption: "Homes lost per year", value: round(lossRate(data) * 100, 3), unit: "%", default: "American Housing Survey rate", set_by: own ? "you" : "data" });
}

// The map as it looks on screen, with its title, legend and sources
async function saveMap(panel, layerKey, nation = null) {       // nation: { title, subtitle } for the national map
  const W = 800, M = 24, legend = mapLegends[layerKey];
  const svg = panel.querySelector("svg").cloneNode(true);
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg"); svg.setAttribute("width", W * 2); svg.setAttribute("height", 1000);
  svg.querySelectorAll("path").forEach((p) => p.setAttribute("vector-effect", "non-scaling-stroke"));   // the page's CSS doesn't reach a saved image
  svg.querySelectorAll("path.area").forEach((p) => p.setAttribute("stroke-width", 1));
  svg.querySelectorAll("path.stops").forEach((p) => { p.setAttribute("fill", "none"); p.setAttribute("stroke", "#d1495b"); p.setAttribute("stroke-width", 6); p.setAttribute("stroke-linecap", "round"); });
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await img.decode();
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d"), total = W + M * 2;
  canvas.width = total * 2; canvas.height = 705 * 2;
  c.scale(2, 2); c.fillStyle = "#fff"; c.fillRect(0, 0, total, 705);
  const write = (t, x, y, size, color = "#081d58") => { c.font = `${size}px Mallanna, sans-serif`; c.fillStyle = color; c.fillText(t, x, y, total - M - x); };
  const state = $("state").selectedOptions[0]?.textContent || "", tracts = tractFeatures.length > 0 && layerKey !== "error";
  write(nation?.title || LAYERS[layerKey].title, M, 40, 25);
  write(nation ? nation.subtitle : tracts ? `Census tracts in ${countyData[$("state").value + $("county").value]?.name}, ${state}` : `Counties in ${state}`, M, 64, 17, "#555");
  c.drawImage(img, M, 78, W, 500);
  const step = W / 9;
  legend.items.forEach(([color, label], i) => {
    c.fillStyle = color; c.fillRect(M + i * step, 594, step - 4, 16); c.strokeStyle = "#ccc"; c.strokeRect(M + i * step, 594, step - 4, 16);
    write(label, M + i * step, 630, 15, "#333");
  });
  if (legend.dots) { c.fillStyle = "#d1495b"; c.beginPath(); c.arc(M + 5, 649, 4, 0, 7); c.fill(); }
  write([legend.dots ? "Transit stop." : "", "Each color starts at the number below it. Gray means no data.", legend.note].filter(Boolean).join(" "), M + (legend.dots ? 14 : 0), 654, 15, "#555");
  write("Data Dwellers Scenario Tool. " + SOURCES, M, 684, 13, "#555");
  canvas.toBlob((blob) => save(fileName(`${slug(layerKey === "pop" ? "population" : layerKey)}-map`, "png", nation ? "us" : tracts ? `${countyData[$("state").value + $("county").value]?.name} ${state}` : state), blob), "image/png");
}

// A short report for the browser's print window, where the user picks "Save as PDF"
function buildReport() {
  const all = allResults(), ok = (x) => Number.isFinite(netOf(x.mid)), base = netOf(all.baseline.mid), signed = (x) => (x >= 0 ? "+" : "\u2212") + fmt(Math.abs(x));
  const state = $("state").selectedOptions[0]?.textContent || "", ranks = rankCounties(scenario, $("rankBy").value).slice(0, 10);
  const maps = [...document.querySelectorAll("#maps .panel")].filter((p) => p.querySelector("path.area"));
  const used = assumptionRows().filter((a) => a.scenario === "All scenarios" || a.scenario === SCENARIOS[scenario].name);
  $("report").innerHTML = `<h1>${esc(placeLabel())}</h1>
    <p class="sub">${SCENARIOS[scenario].name}. New homes over 5 years, 2024 to 2028. Data Dwellers Scenario Tool, ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}.</p>
    <h2>How the scenarios compare</h2>
    <table><tr><th>Scenario</th><th>Net new homes</th><th>Compared with baseline</th><th>Range</th><th>Change per year</th></tr>${Object.entries(all).map(([s, x]) =>
      `<tr class="${s === scenario ? "on" : ""}"><td>${SCENARIOS[s].name}</td>${!ok(x) ? `<td colspan="4">Transit stops had not loaded</td>` :
        `<td>${fmt(netOf(x.mid))}</td><td>${s === "baseline" ? "\u2013" : signed(netOf(x.mid) - base)}</td><td>${x.range ? x.range.map((y) => fmt(netOf(y))).join(" to ") : "\u2013"}</td><td>${pct(perYr(x.mid))}</td>`}</tr>`).join("")}</table>
    <p class="small">${fmt(data.units)} homes today (ACS 2019\u20132023). Don't add the scenarios together, because the same lot could be counted twice.</p>
    <h2>Year by year: ${SCENARIOS[scenario].name}</h2><table>${$("years").innerHTML}</table>
    <div class="maps ${maps.length > 1 ? "two" : ""}">${maps.map((p) => `<div><h2>${esc(p.querySelector("h3").textContent)}</h2>${p.querySelector("svg").outerHTML}<p class="small">${p.querySelector(".legend").innerHTML}</p></div>`).join("")}</div>
    ${ranks.length ? `<div class="keep"><h2>Top counties in ${esc(state)}${$("rankBy").value === "rate" ? ", per 1,000 homes" : ""}</h2>
    <table><tr><th>Rank</th><th>County</th><th>Homes today</th><th>${scenario === "baseline" ? "Net new homes" : "Added by policy"}</th><th>Per 1,000 homes</th></tr>${ranks.map((x) =>
      `<tr><td>${x.rank}</td><td>${x.d.name}</td><td>${fmt(x.d.units)}</td><td>${fmt(x.homes)}</td><td>${x.rate.toFixed(1)}</td></tr>`).join("")}</table></div>` : ""}
    <div class="keep"><h2>Assumptions used</h2>
    <table><tr><th>Assumption</th><th>Value</th><th>Set by</th></tr>${used.map((a) =>
      `<tr><td>${a.assumption}</td><td>${a.unit === "$" ? "$" : ""}${a.unit === "year" ? a.value : a.value.toLocaleString()}${/^(\$|year)$/.test(a.unit) ? "" : (a.unit === "%" ? "" : " ") + a.unit}</td><td>${a.set_by}</td></tr>`).join("")}</table></div>
    <div class="keep"><h2>What drives this and what it can't tell you</h2><ul>${$("explain").innerHTML}</ul>
    <p class="small">These are rough estimates, not forecasts. ${SOURCES} This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau.</p></div>`;
}

function download(make) {
  const ready = loaded() && Object.keys(countyData).some((f) => f.startsWith($("state").value));
  $("downloadStatus").textContent = ready ? "" : "Pick a place and wait for its results to load first.";
  if (ready) make();
}
$("getYears").addEventListener("click", () => download(() => saveCsv(fileName("by-year", "csv"), d3.csvFormat(yearRows()))));
$("getCounties").addEventListener("click", () => download(() => saveCsv(fileName("counties", "csv", $("state").selectedOptions[0].textContent), d3.csvFormat(countyRows()))));
$("getAssumptions").addEventListener("click", () => download(() => saveCsv(fileName("assumptions", "csv"), d3.csvFormat(assumptionRows()))));
$("getReport").addEventListener("click", () => download(() => {
  const title = document.title;
  buildReport();
  document.title = fileName(scenario + "-report", "pdf").replace(/\.pdf$/, "");   // browsers use this as the file name
  addEventListener("afterprint", () => { document.title = title; }, { once: true });
  print();
}));

// ---------- tabs: click one, or use the left and right arrow keys ----------
const tabs = [...document.querySelectorAll('[role="tab"]')];
function showTab(name) {
  tabs.forEach((t) => {
    const on = t.id === `tab-${name}`;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on;   // the tab's own panel
  });
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => showTab(t.id.slice(4)));
  t.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = tabs[(i + step + tabs.length) % tabs.length];
    showTab(next.id.slice(4));
    next.focus();
  });
});

// ---------- tutorial: welcome, then a spotlight on each real part of the page ----------
const TOUR = [
  { on: ".pick", text: "Pick a state, county or city", more: "Homes, people, incomes and rents are pulled live from the American Community Survey (ACS), a Census survey. Add your free Census key first." },
  { on: ".scenarios", text: "Choose a policy scenario", more: "Hover over a name, or tap its i, for the official description." },
  { on: "#step5", text: "Change the assumptions", more: "Type your own numbers in the blue boxes, or tick a choice that sets them for you. Yellow boxes are filled in from data, such as the ACS." },
  { on: "#results", text: "Read the result", more: "Homes built, minus homes lost, is how many more homes the place would have in 5 years. The tabs below show the map, every year and how the policies compare.",
    empty: { text: "Your results will appear here", more: "Add your Census key and pick a place first. You'll see homes built, homes lost and how many more homes the place would have in 5 years." } },
  { on: "#maps", text: "Click a county on the map", more: "It opens the census tracts inside that county. Each scenario shows its own maps.",
    empty: { text: "Your map will appear here", more: "This is a blank map of Pennsylvania. Once you add your Census key, each county is colored by its result, and you can click one to see its census tracts." } },
];
let tourStep = -1, tourReturn = null;
function showTour(step) {
  if (tourStep < 0 && step >= 0) tourReturn = document.activeElement;
  tourStep = step;
  $("welcome").hidden = step !== 0;
  $("spot").hidden = $("bubble").hidden = step < 1;
  if (step === 0) $("tourStart").focus();
  if (step > 0) {
    showTab("results");                                      // the map step points at something in this tab
    const part = TOUR[step - 1], t = !data && part.empty ? { ...part, ...part.empty } : part;   // before a key is added there is nothing to show yet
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

// Before a key is added: a blank county map, so the page and the tutorial have something to show
async function drawPreview() {
  topo ||= await d3.json("https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/counties-10m.json");
  if (Object.keys(countyData).length) return;             // the real map got there first
  const fc = { type: "FeatureCollection", features: topojson.feature(topo, topo.objects.counties).features.filter((f) => f.id.startsWith("42")) };
  const path = d3.geoPath(d3.geoMercator().fitExtent([[20, 20], [780, 480]], fc));
  $("maps").innerHTML = `<div class="preview"><svg viewBox="0 0 800 500" role="img" aria-label="Blank map of Pennsylvania's counties">${fc.features.map((f) => `<path d="${path(f)}"></path>`).join("")}</svg>
    <p>Add your Census key to color this map</p></div>`;
  placeTour();
}

// Start once there's a key (remembered in this browser only, never in the code)
// Without a key the Census API still answers, up to a daily limit, so "try it without one" just starts.
function start(noKey = false) {
  const k = $("key").value.trim();
  if (!k && noKey !== true) return;
  if (k) try { localStorage.setItem("censusKey", k); } catch {}
  loadStates().then(() => showKey(false)).catch((e) => { showKey(true); $("status").textContent = e.message; });
}
// Once the key works, hide its box
function showKey(on) {
  $("keyBox").hidden = !on;
  $("keyChange").hidden = on;
}
$("keyChange").addEventListener("click", () => { showKey(true); $("key").focus(); });
$("key").addEventListener("change", () => start());
$("noKey").addEventListener("click", () => { $("status").textContent = "Without a key, the Census allows a limited number of requests a day."; start(true); });
try { $("key").value = localStorage.getItem("censusKey") || ""; } catch {}
buildAssumptions();
showPolicies();
showAssumptions();
drawPreview().catch(() => {});
start();
let seen = false;
try { seen = localStorage.getItem("ddTutorialSeen"); } catch {}
if (!seen) showTour(0);