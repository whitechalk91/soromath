const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function session(){
  const context = vm.createContext({});
  vm.runInContext(readFileSync(path.join(__dirname, "..", "focusstats.js"), "utf8"), context);
  const api = vm.runInContext("focusStatistics", context);
  const state = api.create();
  let now = 0;
  function answer(numbers, ms=1000, correct=true, overrides={}){
    return api.record(state, {
      mode: "addition", section: "Addition · easy", settings: { range1: [0, 9], range2: [0, 9] },
      numbers, ms, correct, label: numbers.join(" + ") + " =", answer: String(numbers.reduce((a, b) => a + b, 0)),
      now: ++now, ...overrides
    });
  }
  function baseline(times=[900, 1000, 1100]){
    for(const numbers of [[1, 1], [1, 2], [1, 3]]){
      for(let i = 0; i < 4; i++) answer(numbers, times[i % times.length]);
    }
  }
  return { api, state, answer, baseline };
}

test("slow calculations wait for five attempts and stay flagged until the next complete batch", () => {
  const { api, state, answer, baseline } = session();
  baseline();
  for(let i = 0; i < 4; i++) answer([7, 8], 2500);
  assert.equal(api.rows(state, true).length, 0);
  answer([7, 8], 2500);
  let row = api.rows(state, true)[0];
  assert.equal(row.fact.total, 5);
  assert.equal(row.fact.assessment.slow, true);
  assert.equal(row.fact.assessment.mean, 2500);
  assert.ok(row.fact.assessment.extraMs > 7000);
  for(let i = 0; i < 4; i++) answer([7, 8], 500);
  assert.equal(api.rows(state, true)[0].fact.assessment.mean, 2500);
  assert.equal(api.rows(state, true)[0].fact.pending.length, 4);
  answer([7, 8], 500);
  assert.equal(api.rows(state, true).length, 0);
  row = api.rows(state).find(row => row.fact.label === "7 + 8 =");
  assert.equal(row.fact.total, 10);
  assert.equal(row.fact.assessment.mean, 500);
});

test("a slow fact cannot inflate its own comparison baseline", () => {
  const { api, state, answer, baseline } = session();
  baseline([1000]);
  for(let i = 0; i < 5; i++) answer([8, 9], 60000);
  const assessed = api.rows(state, true)[0].fact.assessment;
  assert.equal(assessed.baseline.mean, 1000);
  assert.equal(assessed.baseline.deviation, 0);
  assert.equal(assessed.slow, true);
});

test("noise floor and selectable standard deviation thresholds control speed flags", () => {
  const { api, state, answer, baseline } = session();
  baseline([1000]);
  for(let i = 0; i < 5; i++) answer([7, 8], 1300);
  assert.equal(api.rows(state, true).length, 0, "0.3 seconds is the minimum meaningful gap");
  for(let i = 0; i < 5; i++) answer([7, 8], 1301);
  assert.equal(api.rows(state, true).length, 1);
  const other = session();
  other.baseline([500, 1000, 1500]);
  for(let i = 0; i < 5; i++) other.answer([7, 8], 1500);
  other.api.setSensitivity(other.state, 1);
  assert.equal(other.api.rows(other.state, true).length, 1);
  other.api.setSensitivity(other.state, 2);
  assert.equal(other.api.rows(other.state, true).length, 0);
  other.api.setSensitivity(other.state, 99);
  assert.equal(other.state.sensitivity, 2);
});

test("repeated mistakes flag a fact without a speed baseline and clear after five improved answers", () => {
  const { api, state, answer } = session();
  for(const correct of [false, true, false, true, true]) answer([7, 8], 600, correct);
  const assessed = api.rows(state, true)[0].fact.assessment;
  assert.equal(assessed.wrong, 2);
  assert.equal(assessed.mistakes, true);
  assert.equal(assessed.slow, false);
  assert.equal(assessed.baseline, null);
  for(let i = 0; i < 5; i++) answer([7, 8], 600);
  assert.equal(api.rows(state, true).length, 0);
});

test("speed comparison needs ten correct attempts from three other facts and can fill a waiting baseline", () => {
  const { api, state, answer } = session();
  for(let i = 0; i < 5; i++) answer([7, 8], 3000);
  for(let i = 0; i < 5; i++) answer([1, 1], 1000);
  for(let i = 0; i < 5; i++) answer([1, 2], 1000);
  assert.equal(api.rows(state, true).length, 0);
  answer([1, 3], 1000);
  assert.equal(api.rows(state, true).length, 1);
  assert.equal(api.rows(state, true)[0].fact.total, 5);
});

test("mode and settings boundaries prevent unlike exercises sharing a baseline", () => {
  const { api, state, answer, baseline } = session();
  baseline([500]);
  for(let i = 0; i < 5; i++) answer([7, 8], 5000, true, { settings: { range1: [0, 99], range2: [0, 99] } });
  for(let i = 0; i < 5; i++) answer([7, 8], 5000, true, { mode: "multiplication" });
  assert.equal(api.rows(state, true).length, 0);
  assert.equal(Object.keys(state.groups).length, 3);
});

test("saved progress restores pending batches and handles corrupt or incompatible data", () => {
  const { api, state, answer } = session();
  for(let i = 0; i < 4; i++) answer([7, 8], 3000, false);
  const restored = api.restore(JSON.stringify(state));
  assert.equal(api.rows(restored)[0].fact.pending.length, 4);
  assert.equal(api.rows(restored)[0].fact.total, 4);
  assert.equal(api.rows(restored, true).length, 0);
  const final = { mode: "addition", settings: { range1: [0, 9], range2: [0, 9] }, section: "Addition · easy", numbers: [7, 8], ms: 3000, correct: false, label: "7 + 8 =", answer: "15", now: 5 };
  api.record(restored, final);
  assert.equal(api.rows(restored, true).length, 1);
  for(const raw of [null, "", "bad json", "[]", '{"version":999,"groups":{}}']){
    assert.equal(Object.keys(api.restore(raw).groups).length, 0);
  }
  const corrupted = JSON.parse(JSON.stringify(state));
  Object.values(Object.values(corrupted.groups)[0].facts)[0].pending[0].ms = -1;
  assert.equal(Object.keys(api.restore(JSON.stringify(corrupted)).groups).length, 0);
});

test("invalid durations never count as attempts and recent history remains bounded", () => {
  const { api, state, answer } = session();
  for(const ms of [NaN, Infinity, 0, -1]) assert.equal(answer([1, 1], ms), false);
  assert.equal(api.rows(state).length, 0);
  for(let i = 1; i <= 250; i++) answer([i, i], 1000);
  assert.equal(api.rows(state).length, 200);
  assert.ok(Object.values(state.groups)[0].samples.length <= 200);
  for(let i = 0; i < 45; i++) answer([1, 1], 1000, true, { settings: { range1: [i, i] } });
  assert.equal(Object.keys(state.groups).length, 40);
});
