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
};
const INCOME = Array.from({ length: 11 }, (_, i) => `B25118_${String(i + 3).padStart(3, "0")}E`);
const INC_LO = [0, 5, 10, 15, 20, 25, 35, 50, 75, 100, 150].map((x) => x * 1000);
const INC_HI = [5, 10, 15, 20, 25, 35, 50, 75, 100, 150, 250].map((x) => x * 1000);

let scenario = "baseline";
let data = null;

// ---------- helpers ----------
const $ = (id) => document.getElementById(id);
const num = (id) => parseFloat($(id).value);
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
  backtestErr = {};
  d3.select("#map").call(zoom.transform, d3.zoomIdentity);
  await Promise.all([loadData(), loadCountyData()]);
}

async function loadCountyData() {
  const get = ["NAME", ...Object.values(VARS), ...INCOME].join(",");
  const rows = await acs(get, "county:*", `state:${$("state").value}`);
  countyData = Object.fromEntries(rows.slice(1).map((r) => {
    const d = parseRow(rows[0], r);
    return [d.fips, d];
  }));
  drawMap();
}

// Cities and towns inside a county (Census "county subdivisions")
async function loadPlaces() {
  const st = $("state").value, co = $("county").value;
  $("place").innerHTML = `<option value="">Whole county</option>`;
  $("place").disabled = !co;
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
  d.name = values[header.indexOf("NAME")]?.split(",")[0];
  d.fips = values[header.indexOf("state")] + (values[header.indexOf("county")] || "");
  return d;
}
async function loadData() {
  $("status").textContent = "Loading ACS data…";
  try {
    const get = [...Object.values(VARS), ...INCOME].join(",");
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
  const need = 0.9 * num("costSqft") * num("aduSqft");       // mortgage covers 90%
  const r = num("rate") / 12, n = 20 * 12;
  const payment = need * r / (1 - Math.pow(1 + r, -n));
  const incomeNeeded = (12 * payment) / 0.45;                 // DTI <= 45%

  // Share of homes worth enough: log-normal curve through the ACS quartiles
  const pctMort = d.withMort / d.ownUnits || 0.6;
  const valueNeeded = need / (0.85 - 0.5 * pctMort);          // 85% CLTV minus est. balance
  const sd = (Math.log(d.p75) - Math.log(d.p25)) / (2 * 0.6745);
  const shareValue = 1 - normCdf((Math.log(valueNeeded) - Math.log(d.p50)) / sd);

  // Share of owner households earning enough (linear within income brackets)
  const total = d.income.reduce((a, b) => a + b, 0);
  const above = d.income.reduce((sum, c, i) =>
    sum + c * Math.min(Math.max((INC_HI[i] - incomeNeeded) / (INC_HI[i] - INC_LO[i]), 0), 1), 0);
  const shareIncome = total ? above / total : 0;

  const lotOk = d.ownDet * num("lotDet") + d.ownAtt * num("lotAtt");
  return lotOk * (shareValue || 0) * shareIncome * uptake;
}

// Fee cut: PLACEHOLDER until the team builds this model

// ---------- render ----------
const EXPLAIN = {
  baseline: [
    "Driver: the recent pace of construction (ACS homes built 2020 or later) minus a yearly loss rate.",
    "Can't tell you: future market swings, or projects already in the pipeline.",
  ],
  adu: [
    "Driver: owners of single-family homes whose equity covers 90% of the ADU cost and whose income keeps DTI at or under 45%.",
    "Uptake (the share who actually build) moves the result most; the range shows 1%–4%.",
    "Can't tell you: lot-by-lot rules, setbacks, or local permit hurdles.",
  ],
  tod: [
    "Placeholder: transit-oriented density doesn't have a model yet (the team still needs to set a transit-stop distance).",
  ],
  fees: [
    "Placeholder: the 50% development fee cut ($50,000 per unit in fees) doesn't have a model yet.",
  ],
};

function render() {
  if (!data) return;
  const base = baseline(data);
  const results = {
    baseline: { net: base, lo: base, hi: base },
    adu: { net: base + aduHomes(data), lo: base + aduHomes(data, 0.01), hi: base + aduHomes(data, 0.04) },
    tod: null,  // placeholder
    fees: null, // placeholder
  };
  const r = results[scenario];

  $("today").textContent = fmt(data.units);
  if (!r) { // placeholder scenario
    ["net", "pct"].forEach((id) => ($(id).textContent = "–"));
    ["netRange", "pctRange"].forEach((id) => ($(id).textContent = "model coming soon"));
  } else {
    $("net").textContent = fmt(r.net);
    $("pct").textContent = pct(r.net / data.units);
    const showRange = scenario !== "baseline";
    $("netRange").textContent = showRange ? `range ${fmt(r.lo)} – ${fmt(r.hi)}` : "";
    $("pctRange").textContent = showRange ? `range ${pct(r.lo / data.units)} – ${pct(r.hi / data.units)}` : "";
  }

  const names = { baseline: "Baseline", adu: "ADUs", tod: "Transit-oriented", fees: "50% fee cut" };
  const max = Math.max(...Object.values(results).map((x) => (x ? x.net : 0)), 1);
  $("bars").innerHTML = Object.entries(results).map(([s, x]) => `
    <div class="bar-row">
      <div>${names[s]}</div>
      <div>${x ? `<div class="bar ${s === scenario ? "selected" : ""}" style="width:${Math.max(x.net / max, 0) * 100}%"></div>`
              : `<span class="placeholder">PLACEHOLDER</span>`}</div>
      <div>${x ? pct(x.net / data.units) : "–"}</div>
    </div>`).join("");

  $("explain").innerHTML = EXPLAIN[scenario].map((t) => `<li>${t}</li>`).join("");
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

// ---------- map: counties in the selected state ----------
const PAL = ["#ffffd9", "#edf8b1", "#c7e9b4", "#7fcdbb", "#41b6c4",
             "#1d91c0", "#225ea8", "#253494", "#081d58"];
let countyData = {}, backtestErr = {}, topo = null;

const LAYERS = {
  baseline: { title: "Baseline growth, 5 yrs", value: (d) => baseline(d) / d.units, fmt: pct },
  adu: { title: "Homes added by ADUs (% of stock)", value: (d) => aduHomes(d) / d.units, fmt: pct },
  error: { title: "Baseline error (predicted − actual)", value: (d) => backtestErr[d.fips],
           fmt: (x) => (x > 0 ? "+" : "") + (x * 100).toFixed(2) + " pts", abs: true },
};

async function drawMap() {
  if (!Object.keys(countyData).length) return;
  const layerKey = $("layer").value;
  if (layerKey === "error" && !Object.keys(backtestErr).length) return runBacktest(); // redraws when done
  if (!topo) topo = await d3.json("https://cdn.jsdelivr.net/npm/us-atlas@3/counties-10m.json");

  const st = $("state").value;
  const features = topojson.feature(topo, topo.objects.counties).features
    .filter((f) => f.id.startsWith(st));
  const layer = LAYERS[layerKey];
  const val = (f) => countyData[f.id] && layer.value(countyData[f.id]);
  const shade = (x) => (layer.abs ? Math.abs(x) : x);
  const values = features.map(val).filter(Number.isFinite);
  const color = d3.scaleQuantile().domain(values.map(shade)).range(PAL);

  const svg = d3.select("#map").attr("viewBox", "0 0 800 500");
  const path = d3.geoPath(d3.geoMercator().fitSize([800, 500], { type: "FeatureCollection", features }));
  const g = svg.selectAll("g.counties").data([null]).join("g").attr("class", "counties");
  g.selectAll("path").data(features, (f) => f.id).join("path")
    .attr("d", path)
    .attr("fill", (f) => (Number.isFinite(val(f)) ? color(shade(val(f))) : "#eee"))
    .attr("stroke", (f) => (f.id === st + $("county").value ? "#081d58" : "white"))
    .attr("stroke-width", (f) => (f.id === st + $("county").value ? 2.5 : 0.5))
    .on("mousemove", (e, f) => {
      const d = countyData[f.id];
      $("tip").style.display = "block";
      $("tip").style.left = e.pageX + 12 + "px";
      $("tip").style.top = e.pageY + 12 + "px";
      $("tip").innerHTML = `<b>${d ? d.name : f.properties.name}</b><br>${
        Number.isFinite(val(f)) ? layer.fmt(val(f)) : "no data"}`;
    })
    .on("mouseleave", () => ($("tip").style.display = "none"))
    .on("click", (e, f) => { $("county").value = f.id.slice(2); loadPlaces(); drawMap(); });

  // Legend: one swatch per color with the range it covers
  const breaks = [d3.min(values.map(shade)), ...color.quantiles(), d3.max(values.map(shade))];
  const lf = layer.abs ? (x) => (x * 100).toFixed(2) + " pts" : layer.fmt;
  $("legend").innerHTML = `<b>${layer.title}${layer.abs ? " — color shows size of error" : ""}</b><br>` +
    PAL.map((c, i) => `<span class="swatch" style="background:${c}"></span>${lf(breaks[i])}`).join(" ");
}

// Zoom: scroll or pinch to zoom, drag to pan, button to reset
const zoom = d3.zoom().scaleExtent([1, 12])
  .on("zoom", (e) => d3.select("#map g.counties").attr("transform", e.transform));
d3.select("#map").call(zoom);
$("resetZoom").addEventListener("click", () =>
  d3.select("#map").transition().duration(400).call(zoom.transform, d3.zoomIdentity));

// ---------- events ----------
$("layer").addEventListener("change", drawMap);
$("btRun").addEventListener("click", runBacktest);
document.querySelectorAll(".scenarios button").forEach((btn) =>
  btn.addEventListener("click", () => {
    document.querySelectorAll(".scenarios button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    scenario = btn.dataset.s;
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
start();