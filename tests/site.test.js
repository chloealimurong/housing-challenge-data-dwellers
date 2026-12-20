// Checks the page, the saved data files and the documents.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const { read, readJson, root } = require("./load.js");

test("every page element main.js asks for exists in index.html", () => {
  const html = read("index.html"), js = read("main.js");
  const ids = new Set([...js.matchAll(/\$\("([\w-]+)"\)/g)].map((m) => m[1]));
  const made = new Set([...js.matchAll(/\{ group: "\w+", id: "(\w+)"/g)].map((m) => m[1]));   // step 5 boxes are made by main.js
  const missing = [...ids].filter((id) => !made.has(id) && !html.includes(`id="${id}"`));
  assert.deepEqual(missing, []);
});

test("permit values: all states plus DC and the US, in a sensible range", () => {
  const bps = readJson("data/bps_hard_cost.json");
  const states = Object.keys(bps).filter((k) => /^\d\d$/.test(k));
  assert.ok(states.length >= 51, `${states.length} states`);
  for (const k of [...states, "US"]) assert.ok(bps[k] > 30000 && bps[k] < 1000000, `${k}: ${bps[k]}`);
});

test("single-family permit values: all states plus DC and the US, in a sensible range", () => {
  const { source, ...bps } = readJson("data/bps_single_family.json");
  assert.equal(Object.keys(bps).filter((k) => /^\d\d$/.test(k)).length, 51);
  for (const [k, v] of Object.entries(bps)) assert.ok(v >= 50000 && v < 6000000, `${k}: ${v}`);
});

test("FRED file covers 2021 to 2025", () => {
  const { costIndex, helocRate } = readJson("data/fred.json");
  assert.ok(helocRate.value > 1 && helocRate.value < 20);
  for (const y of [2021, 2022, 2023, 2024, 2025]) assert.ok(costIndex[y] > 50, `${y} missing`);
});

test("library versions are pinned, and match package.json", () => {
  const code = read("index.html") + read("main.js"), { dependencies } = readJson("package.json");
  for (const [name, version] of Object.entries(dependencies)) assert.ok(code.includes(`npm/${name}@${version}`), `${name}@${version}`);
  assert.doesNotMatch(code, /npm\/[\w-]+@\d+["/]/);
});

test("no API key in the code", () => {
  for (const f of ["main.js", "index.html", "README.md", ...fs.readdirSync(path.join(root, "R")).map((f) => "R/" + f)])
    assert.doesNotMatch(read(f), /\b[0-9a-f]{40}\b/i, f);       // Census keys are 40 letters and digits
});

test("the documents have no template text left", () => {
  for (const f of ["README.md", "NOTICE", "docs/MODEL_AND_ASSUMPTIONS.md", "docs/DATA_PROVENANCE.md", "docs/DISCLOSURES.md", "docs/POLICY_SCENARIO_COMPARISON.md"])
    assert.doesNotMatch(read(f), /\[(name|org|URL|license|List|State|Note|Rank|For each|Project name|add)\b[^\]]*\](?!\()/i, f);
});

test("links between documents work", () => {
  for (const f of ["README.md", ...fs.readdirSync(path.join(root, "docs")).filter((f) => /^(MODEL|DATA_PROV|DISCL|POLICY)/.test(f)).map((f) => "docs/" + f)])
    for (const [, link] of read(f).matchAll(/\]\((?!https?:|#|mailto:)([^)#]+)/g))
      assert.ok(fs.existsSync(path.join(root, path.dirname(f), link)), `${f} -> ${link}`);
});
