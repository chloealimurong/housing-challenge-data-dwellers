// Checks the calculations in main.js against answers worked out separately.
// Run with:  bash scripts/test.sh
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadTool, read } = require("./load.js");

const near = (got, want, within) => assert.ok(Math.abs(got - want) <= within, `got ${got}, expected ${want} ± ${within}`);
// Pennsylvania with people growing 10% over five years
const growing = (t) => t.run(`place.pop = 1100000; place.units = 550000; popThen = { "42": 1000000 };`);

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
  const g = 1.1 ** 0.2 - 1;                                    // 0.5 homes per person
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

test("baseline: Pennsylvania", () => {
  const rows = loadTool().run("simulate(place)");
  // 12,986,518 people x (12,986,518 / 12,791,181 - 1) x (5,779,663 homes / 12,986,518 people)
  near(rows.reduce((s, r) => s + r.built, 0), 5779663 * (12986518 / 12791181 - 1), 1);
});

test("baseline: no growth or a shrinking place means no new homes", () => {
  const t = loadTool(); growing(t);
  t.set("popGrowth", 0);
  assert.equal(t.run("simulate(place)[0].built"), 0);
  t.set("popGrowth", "");
  t.run(`popThen = { "42": 1200000 }`);                        // fewer people now than before
  assert.equal(t.run("simulate(place)[0].built"), 0);
  assert.ok(t.run("netOf(simulate(place))") < 0);              // homes are still lost
});

test("baseline: no population data gives no answer, until a growth rate is typed", () => {
  const t = loadTool(); t.run("popThen = {}");
  assert.ok(Number.isNaN(t.run("netOf(simulate(place))")));
  t.set("popGrowth", 1);
  near(t.run("simulate(place)[0].built"), 57796.63, 0.01);     // 1% more people, 1% more homes
});

test("typing a loss rate replaces the AHS rate", () => {
  const t = loadTool();
  t.set("lossMethod", "own"); t.set("lossRate", 1);
  near(t.run("simulate(place)[0].lost"), 57796.63, 0.01);
});

test("ADU cost comes from single-family permits", () => {
  const t = loadTool();
  assert.equal(t.run("aduCost(place).cost"), 300611);           // Pennsylvania, 2021-2025
  assert.equal(t.run(`aduCost({ fips: "42101" }).source`), "this county");
  assert.equal(t.run(`aduCost({ fips: "42023" }).cost`), 300611);  // Cameron County had no permits: state average
  t.set("aduCost", 200000);
  assert.equal(t.run("aduCost(place).cost"), 200000);
});

test("ADU scenario on Pennsylvania data", () => {
  const t = loadTool(), l = t.run("aduLoan(place)");            // worked out separately in Python
  near(l.need, 0.8 * 300611, 0.01);
  near(l.payment, 1936, 1);
  near(l.incomeNeeded, 51625, 5);
  near(l.valueNeeded, 431767, 5);
  near(t.run("aduHomes(place)"), 4397, 1);
  near(t.run("aduHomes(place, 0.04)"), 2 * t.run("aduHomes(place)"), 1e-6);
});

test("ADU loan: cash, rate and length", () => {
  const t = loadTool(), homes = () => t.run("aduHomes(place)"), base = homes();
  t.set("term", 30); assert.ok(homes() > base);                 // longer loan, smaller payment
  t.set("term", 10); assert.ok(homes() < base); t.set("term", 20);
  t.set("cash", 10); assert.ok(homes() < base);
  t.set("cash", 100); assert.equal(t.run("aduShares(place)"), 1); t.set("cash", 20);
  t.set("rate", 0); near(t.run("aduLoan(place).payment"), 0.8 * 300611 / 240, 0.01);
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

test("fees: the three multipliers and other soft costs", () => {
  const t = loadTool(), base = t.run("costs(place).before"), homes = t.run("feeUplift(place)");
  t.set("costMult", 1.25);
  near(t.run("costs(place).before.hard"), base.hard * 1.25, 1e-6);               // construction cost x 1.25
  t.set("costMult", 1); t.set("otherSoft", 20000);
  const c = t.run("costs(place)");
  near(c.before.total - c.after.total, 25000, 1e-6);                              // other soft costs don't change with the fee cut
  near(c.before.total, (base.hard + 50000 + 20000) / 0.85, 1e-6);                 // land is still 15% of the total
  t.set("otherSoft", 0); t.set("poolMult", 2);
  near(t.run("feeUplift(place)"), 2 * homes, 1e-12);                             // the pool multiplier scales the homes added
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
const counties = (t) => t.run(`stateRow = { pop: place.pop };
for (const [f, name, k] of [["42001", "Small", 0.01], ["42003", "Large", 0.2], ["42005", "Middle", 0.05]]) {
  countyData[f] = { ...place, fips: f, geoid: f, key: f, name };
  for (const v of ["units", "pop", "ownDet", "ownAtt", "sfDet", "sfAtt", "occupied", "renters"]) countyData[f][v] *= k;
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
  assert.deepEqual([find("Share of the cost paid in cash").value, find("Share of the cost paid in cash").set_by], [20, "default"]);
  assert.equal(find("Hard costs per home").value, 139252);
  assert.equal(find("Cost to build one ADU").value, 300611);
  t.set("uptake", 4); t.run(`activePolicies.add("aduPlans")`);
  const uptake = find("Able owners who build, 5 yrs");
  assert.equal(uptake.value, 6);                               // 4% typed x 1.5 from the ready-made choice
  assert.equal(uptake.set_by, "you; Pre-approved ADU plans");
});

test("Connecticut: planning regions with no older population use the state's growth", () => {
  const t = loadTool();
  t.run(`$("state").value = "09"; popThen = { "09": 3500000 }; stateRow = { pop: 3600000 };
         region = { ...place, fips: "09120", geoid: "09120", key: "09120", pop: 325000, units: 130000 }; countyData = { "09120": region }`);
  const p = t.run("population(region)");
  assert.equal(p.level.where, "this state");
  assert.equal(p.level.now, 3600000);
  near(p.growth, (3600000 / 3500000) ** 0.2 - 1, 1e-12);
  near(t.run("simulate(region)[0].built"), 130000 * p.growth, 1e-6);   // its own homes per person
});
test("made-up lots: the example file gives the answers we expect", () => {
  const t = loadTool(), [, ...rows] = read("examples/fake_lots_pittsburgh.csv").trim().split("\n").map((l) => l.split(","));
  const count = (rule) => { const c = { true: 0, false: 0, null: 0 };
    rows.forEach(([, lot, footprint, stories, zoning, type]) => { t.context.lot = { lot: +lot, footprint: +footprint, stories: +stories, zoning, type }; c[t.run(`aduTest(lot, "${rule}", 600).ok`)]++; });
    return c; };
  assert.deepEqual(count("scenario"), {"true":29,"false":10,"null":1});
  assert.deepEqual(count("today"), {"true":2,"false":37,"null":1});
});

test("cities use the same transit formula as counties", () => {
  const t = loadTool();
  t.run(`stopsByCounty = { "42101": { major: 100, all: 5000 } }; countyArea = { "42101": 350 };
         town = { ...place, fips: "42101", geoid: "42101", sfDet: 60000, sfAtt: 40000 }; city = { lots: 100000, stops: { major: 100, all: 5000 }, area: 350 }`);
  near(t.run("cityHomes(city)"), t.run("todHomes(town)"), 1e-9);
});

test("national map: a state gives the same answer as it does on its own", () => {
  const t = loadTool();
  t.run(`nation = { "42": { ...place, national: true, parts: null } }`);
  assert.equal(t.run(`nationValue(nation["42"], "baseline")`), t.run("netOf(simulate(place))"));
  near(t.run(`nationValue(nation["42"], "adu")`), t.run("aduHomes(place)"), 1e-6);
  assert.ok(Number.isNaN(t.run(`nationValue(nation["42"], "tod")`)));      // rail stops not loaded
  // two counties, worked out one at a time
  t.run(`nation["42"].parts = [{ lots: 100000, stops: { major: 100, all: 100 }, area: 350 }, { lots: 50000, stops: { major: 10, all: 10 }, area: 1000 }]`);
  const share = (n, area) => 1 - Math.exp(-n * Math.PI * 0.8045 ** 2 / area);
  near(t.run(`nationValue(nation["42"], "tod")`), (100000 * share(100, 350) + 50000 * share(10, 1000)) * 2 * 0.01, 1e-6);
  near(t.run(`nationValue(nation["42"], "adu", true)`), t.run("aduHomes(place) / place.units * 1000"), 1e-9);
});
