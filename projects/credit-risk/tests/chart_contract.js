// Contract between the two risk interfaces and the SQLite-derived release.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const built = path.resolve(__dirname, "../docs");
const browser = vm.createContext({ window: {} });
for (const filename of ["data.js", "charts-data.js", "charts-analytics.js"]) {
    vm.runInContext(fs.readFileSync(path.join(built, filename), "utf8"), browser, { filename });
}
const evidence = browser.chartData(browser.window.LAB);
const engine = browser.analytics();
const quarters = evidence.companies
    .filter(row => row[0] === "CreditAccess Grameen" && row[2] === "Gross NPA ratio")
    .sort((a, b) => a[1].localeCompare(b[1]));
assert.equal(quarters.length, 15);
const predictions = engine.ridge(quarters);
assert.equal(predictions.length, 7);
for (const [field, expected] of [["ridge", "70.23"], ["last", "64.57"]]) {
    const total = predictions.reduce((sum, row) => sum + Math.abs(row.actual - row[field]), 0);
    assert.equal((100 * total / predictions.length).toFixed(2), expected);
}
const overall = evidence.bins.filter(row => row[0] === 1 && row[2] === 0);
const valid = overall.filter(row => row[1] === 0);
const test = overall.filter(row => row[1] === 1);
const cutoff = engine.choose(valid, 100, 5, 1);
assert.equal(cutoff, 58);
const confusion = engine.conf(test, cutoff);
assert.deepEqual([confusion.n, confusion.events, confusion.flags, confusion.tp], [4500, 995, 418, 300]);
assert.equal(evidence.sectors.length, 316);
assert.ok(evidence.sectors.every(row => Object.hasOwn(evidence.sources, row[7])));
assert.equal(evidence.inclusion.filter(row => row[5] == null).length, 91);
assert.ok(evidence.inclusion.some(row => row[0] === "Spain" && row[1] === 2024 && row[2] === "borrowed_formally" && row[5] === null));
const adverse = engine.scenario([{sector:"SME", drawn:10, undrawn:0, ccf:0, pd:2, lgd:40}], 1.5, 10, 0, "All", .15);
assert.ok(Math.abs(adverse.loss * 1e6 - 175000) < 1e-8);
assert.ok(Math.abs(adverse.reverse - 3) < 1e-8);
