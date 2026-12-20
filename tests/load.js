// Loads main.js in Node with a stand-in page, so the tests run the same code the browser runs.
// Nothing here calls the internet: fetch always fails.
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const readJson = (file) => JSON.parse(read(file));

function loadTool({ d3 } = {}) {
  const elements = {};
  const element = () => ({ value: "", textContent: "", innerHTML: "", hidden: false, style: {}, dataset: {}, selectedOptions: [],
    classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, setAttribute() {},
    querySelector: element, querySelectorAll: () => [], focus() {}, getBoundingClientRect: () => ({ top: 0, left: 0, width: 0, height: 0 }) });
  // Any d3 call returns something that can be called again
  const chain = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : chain), apply: () => chain });
  const context = vm.createContext({
    document: { getElementById: (id) => (elements[id] ||= element()), querySelector: element, querySelectorAll: () => [], addEventListener() {}, documentElement: element(), body: element(), createElement: element },
    localStorage: { getItem: () => null, setItem() {} },
    fetch: () => Promise.reject(new Error("no internet in tests")),
    d3: d3 || chain, topojson: chain, console, URLSearchParams, setTimeout, clearTimeout,
    addEventListener() {}, scrollTo() {}, matchMedia: () => ({ matches: false }), innerWidth: 1200, innerHeight: 800,
  });
  vm.runInContext(read("main.js"), context, { filename: "main.js" });
  const run = (code) => vm.runInContext(code, context);       // run code with access to the tool's functions
  // Pass the saved data in as objects, not as code
  context.saved = { bpsCost: readJson("data/bps_hard_cost.json"), bpsHome: readJson("data/bps_single_family.json"), fredCost: readJson("data/fred.json").costIndex };
  run(`ASSUMPTIONS.forEach((a) => ($(a.id).value = a.def)); $("lossMethod").value = "ahs"; $("stopSet").value = "major"; $("state").value = "42"; $("rankBy").value = "homes"; bpsCost = saved.bpsCost; bpsHome = saved.bpsHome; fredCost = saved.fredCost;`);
  context.place = { ...readJson("tests/pennsylvania.json"), geoid: "42", key: "42" };
  run(`popThen = { "42": place.popThen }`);
  return { run, context, set: (id, value) => run(`$(${JSON.stringify(id)}).value = ${JSON.stringify(String(value))}`) };
}
module.exports = { loadTool, read, readJson, root };