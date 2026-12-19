// Checks the calculations in main.js against answers worked out separately.
// Run with:  bash scripts/test.sh
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadTool } = require("./load.js");

const near = (got, want, within) => assert.ok(Math.abs(got - want) <= within, `got ${got}, expected ${want} ± ${within}`);
// Pennsylvania with people growing 10% over five years
const growing = (t) => t.run(`place.pop = 1100000; place.built2020 = 16000; popThen = { "42": 1000000 };`);

test("ACS 'built 2020 or later' covers 1.6 years on average", () => {
  near(loadTool().run("ACS_NEW_YEARS"), 1.6, 1e-9);
});

test("share of rents above a level splits the bracket evenly", () => {
  const t = loadTool();
  assert.equal(t.run("shareAbove([50, 50], [0, 100], [100, 200], 150)"), 0.25);
  assert.equal(t.run("shareAbove([50, 50], [0, 100], [100, 200], 0)"), 1);
  assert.equal(t.run("shareAbove([0, 0], [0, 100], [100, 200], 50)"), 0);
});

test("AHS loss rates match the published table", () => {
  const t = loadTool();
  for (const [region, rate] of [["Northeast", 0.00259], ["Midwest", 0.00188], ["South", 0.00183], ["West", 0.00108]])
    near(t.run(`netRate("${region}")`), rate, 0.00001);
  assert.equal(t.run(`regionOf("42101")`), "Northeast");
});

test("every state belongs to exactly one Census region", () => {
  const codes = loadTool().run(`Object.values(REGIONS).join(" ")`).split(" ");
  assert.equal(codes.length, 51);
  assert.equal(new Set(codes).size, 51);
});

test("baseline: building follows population growth", () => {
  const t = loadTool(); growing(t);
  const rows = t.run("simulate(place)");
  // 10,000 homes a year for 20,000 people a year = 0.5 homes per person added
  near(t.run("population(place).ratio.perPerson"), 0.5, 1e-9);
  const g = 1.1 ** 0.2 - 1;
  near(rows[0].built, 0.5 * 1100000 * g, 0.001);
  near(rows.reduce((s, r) => s + r.built, 0), 0.5 * 1100000 * 0.1, 0.001);   // people grow another 10%
  assert.deepEqual(Array.from(rows, (r) => r.year), [2024, 2025, 2026, 2027, 2028]);
});

test("each year starts where the last one ended, and the parts add up", () => {
  const t = loadTool(); growing(t);
  const rows = t.run(`simulate(place, "adu")`);
  rows.forEach((r, i) => {
    near(r.stock, r.start + r.built + r.policy - r.lost, 1e-6);
    if (i) assert.equal(r.start, rows[i - 1].stock);
  });
  near(t.run(`netOf(simulate(place, "adu"))`), rows.reduce((s, r) => s + r.net, 0), 1e-6);
});

test("baseline: zero growth means no new homes, and a shrinking place keeps its pace", () => {
  const t = loadTool(); growing(t);
  t.set("popGrowth", 0);
  near(t.run("simulate(place)[0].built"), 0, 1e-6);
  t.set("popGrowth", "");
  t.run(`popThen = { "42": 1200000, US: 300 }; usRow = { pop: 320, built2020: 8 }`);   // fewer people now than before
  near(t.run("simulate(place)[0].built"), 10000, 0.001);
});

test("typing a loss rate replaces the AHS rate", () => {
  const t = loadTool();
  t.set("lossMethod", "own"); t.set("lossRate", 1);
  near(t.run("simulate(place)[0].lost"), 57796.63, 0.01);
});

test("ADU scenario on Pennsylvania data", () => {
  const t = loadTool();
  near(t.run("aduHomes(place)"), 1968, 2);                    // worked out separately in Python
  near(t.run("aduHomes(place, 0.04)"), 2 * t.run("aduHomes(place)"), 1e-6);
});

test("transit scenario: coverage formula and size", () => {
  const t = loadTool();
  t.run(`stopsByCounty = { "42101": { major: 100, all: 5000 } }; countyArea = { "42101": 350 };
         town = { ...place, fips: "42101", geoid: "42101", sfDet: 60000, sfAtt: 40000 }`);
  const near1 = 1 - Math.exp(-100 * Math.PI * 0.8045 ** 2 / 350);
  near(t.run(`todCoverage("42101")`), near1, 1e-9);
  near(t.run("todHomes(town)"), 100000 * near1 * 2 * 0.01, 1e-6);
});

test("fees: cost to build one home", () => {
  const { before, after } = loadTool().run("costs(place)");
  assert.equal(before.hard, 139252);
  assert.equal(before.soft, 50000);
  assert.equal(after.soft, 25000);
  near(before.land / before.total, 0.15, 1e-9);
  assert.equal(after.land, before.land);                       // the policy does not change the land cost
  near(before.total - after.total, 25000, 1e-6);
});

test("fees: homes added on Pennsylvania data", () => {
  const t = loadTool(), f = t.run("feeEffect(place)");
  near(f.rentNow, 2103, 1);                                    // worked out separately in Python
  near(f.rentThen, 1867, 1);
  near(f.now, 0.0655, 0.0005);
  near(f.then, 0.1045, 0.0005);
  near(f.rented, 0.3067, 0.0001);
  near(t.run("feeUplift(place)"), f.rented * (f.then - f.now), 1e-12);
});

test("fees: no cut adds nothing, a bigger cut never adds fewer", () => {
  const t = loadTool();
  let last = 0;
  for (const cut of [0, 10, 25, 50, 75, 100]) {
    t.set("feeCut", cut);
    const uplift = t.run("feeUplift(place)");
    if (cut === 0) assert.equal(uplift, 0);
    assert.ok(uplift >= last); last = uplift;
  }
});

test("fees: stays small where no rents clear today", () => {
  const t = loadTool();
  t.run("place.rent = place.rent.map((n, i) => (i < 15 ? n : 0))");   // nothing above $800
  assert.equal(t.run("feeUplift(place)"), 0);
  t.run("place.rent = place.rent.map(() => 0)");                       // no rents reported
  assert.equal(t.run("feeUplift(place)"), 0);
});

test("ready-made choices change the right numbers", () => {
  const t = loadTool();
  t.run(`scenario = "fees"; activePolicies.add("feeWaive")`);
  assert.equal(t.run("costs(place).after.soft"), 0);
  assert.equal(t.run("costs(place).before.soft"), 50000);
});

// Three made-up counties: the same homes at different sizes
const counties = (t) => t.run(`for (const [f, name, k] of [["42001", "Small", 0.01], ["42003", "Large", 0.2], ["42005", "Middle", 0.05]]) {
  countyData[f] = { ...place, fips: f, geoid: f, key: f, name };
  for (const v of ["units", "built2020", "ownDet", "ownAtt", "sfDet", "sfAtt", "occupied", "renters"]) countyData[f][v] *= k;
}
countyData["42005"].ownDet *= 10;                              // so it leads per 1,000 homes
countyData["09001"] = { ...place, fips: "09001", geoid: "09001", key: "09001", name: "Another state" };`);

test("county rankings: largest first, this state only", () => {
  const t = loadTool(); counties(t);
  const names = (by) => Array.from(t.run(`rankCounties("adu", "${by}")`), (x) => `${x.rank} ${x.d.name}`);
  assert.deepEqual(names("homes"), ["1 Middle", "2 Large", "3 Small"]);
  assert.equal(names("rate")[0], "1 Middle");
  assert.equal(names("rate").length, 3);
  const [first] = t.run(`rankCounties("adu", "homes")`);
  near(first.homes, t.run(`aduHomes(countyData["42005"])`), 1e-6);
});

test("county rankings: ties share a rank, missing data is left out", () => {
  const t = loadTool(); counties(t);
  assert.equal(t.run(`rankCounties("tod", "homes").length`), 0);          // transit stops not loaded
  t.run(`for (const f of ["42001", "42003", "42005"]) { stopsByCounty[f] = { major: 0, all: 0 }; countyArea[f] = 100; }`);
  assert.deepEqual(Array.from(t.run(`rankCounties("tod", "homes")`), (x) => x.rank), [1, 1, 1]);
});

test("downloads: every row is complete and matches the page", () => {
  const t = loadTool(); counties(t); t.run("data = place");
  const years = t.run("yearRows()");
  assert.equal(years.length, 20);                              // 4 scenarios x 5 years
  assert.equal(years[4].homes_at_end, Math.round(t.run("simulate(place)[4].stock")));
  assert.equal(years[10].added_by_policy, "");                 // transit not loaded: blank, not NaN
  const list = t.run("countyRows()");
  assert.deepEqual(Array.from(list, (r) => r.fips), ["42001", "42003", "42005"]);
  assert.equal(list[1].adu_added, Math.round(t.run(`aduHomes(countyData["42003"])`)));
});

test("downloads: the assumptions file shows what was changed, and by whom", () => {
  const t = loadTool(); t.run("data = place");
  const find = (name) => t.run("assumptionRows()").find((a) => a.assumption === name);
  assert.deepEqual([find("ADU size").value, find("ADU size").set_by], [600, "default"]);
  assert.equal(find("Hard costs per home").value, 139252);
  t.set("uptake", 4); t.run(`activePolicies.add("aduPlans")`);
  const uptake = find("Able owners who build, 5 yrs");
  assert.equal(uptake.value, 6);                               // 4% typed x 1.5 from the ready-made choice
  assert.equal(uptake.set_by, "you; Pre-approved ADU plans");
});

test("Connecticut: planning regions with no older population use the state's growth", () => {
  const t = loadTool();
  t.run(`$("state").value = "09"; popThen = { "09": 3500000 }; stateRow = { pop: 3600000, built2020: 16000 };
         region = { ...place, fips: "09120", geoid: "09120", key: "09120", pop: 325000, built2020: 1600 }; countyData = { "09120": region }`);
  const p = t.run("population(region)");
  assert.equal(p.level.where, "this state");
  assert.equal(p.level.now, 3600000);
  near(p.growth, (3600000 / 3500000) ** 0.2 - 1, 1e-12);
  near(t.run("simulate(region)[0].built"), 1000, 20);            // stays close to its own building pace
});