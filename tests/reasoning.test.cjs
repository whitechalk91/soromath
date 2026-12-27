const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

test("Module 1 compares all choices only after checking and restores feedback", () => {
  const storage = new Map();
  const {context, elements, clock} = ui(storage);
  context.reasoningOpen();
  context.reasoningChoose(0);
  assert.equal(elements.reasoningtruth.children.length, 0);
  clock.now = 1000;
  context.reasoningCheck();
  const restored = ui(storage);
  restored.context.reasoningOpen();
  for(const target of [elements, restored.elements]){
    const panel = target.reasoningtruth.children[0];
    assert.ok(panel.open);
    assert.equal(panel.children[2].children.length, 4);
  }
  context.reasoningNext();
  assert.equal(elements.reasoningtruth.children.length, 0);
});

test("truth tables distinguish only if, unless and missing counts", () => {
  const {context, run} = ui();
  for(const [concept, truth] of [["only-if","FTTT"],["unless","TTTF"],["missing-at-most-one","TTF"]]){
    const q = run('reasoningBank.question("language:0:' + concept + ':0")');
    const tables = context.reasoningTruthTables(q,0,false).children[2].children;
    for(const [index, table] of tables.entries()){
      const rows = table.children[2].children;
      assert.equal(rows.map(row => row.children.at(-2).textContent[0]).join(""), truth);
      assert.equal(rows.some(row => row.classList.contains("differs")), index !== q.answerIndex);
      if(q.scope === "count") assert.equal(table.children[1].children[0].children[0].textContent,"x (missing)");
    }
  }
});

function seeded(seed=1234567){
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
function core(){
  const context = vm.createContext({});
  for(const file of ["reasoning-bank.js", "reasoning-session.js"]) vm.runInContext(read(file), context);
  return { bank: vm.runInContext("reasoningBank", context), sessions: vm.runInContext("reasoningSessions", context) };
}
const countMasks = {
  "missing-at-most-one": 3, "missing-at-least-one": 6, "missing-exactly-one": 2,
  "held-at-most-one": 3, "held-at-least-one": 6, "held-exactly-one": 2,
  "held-more-than-one": 4, "held-fewer-than-one": 1, "missing-more-than-one": 4,
  "missing-fewer-than-one": 1, "held-not-at-least-one": 1, "held-not-at-most-one": 4,
  "missing-not-at-least-one": 1, "missing-not-at-most-one": 4, "held-not-exactly-one": 5,
  "held-at-least-two": 4, "missing-none": 1, "held-none": 1
};
const groupMasks = {
  "missing-at-most-one": 7, "missing-at-least-one": 11, "missing-exactly-one": 3,
  "held-at-most-one": 11, "held-at-least-one": 7, "held-exactly-one": 3,
  "held-more-than-one": 4, "held-fewer-than-one": 8, "missing-more-than-one": 8,
  "missing-fewer-than-one": 4, "held-not-at-least-one": 8, "held-not-at-most-one": 4,
  "missing-not-at-least-one": 4, "missing-not-at-most-one": 8, "held-not-exactly-one": 12,
  "held-at-least-two": 4, "missing-none": 4, "held-none": 8,
  both: 4, "either-or-both": 7, "exactly-one": 3, neither: 8, "not-both": 11,
  "not-lack-both": 7, "not-not-both": 4, "a-only": 1, "not-a": 10,
  "only-if": 14, necessary: 13, unless: 7
};
function numericMask(label){
  const [, symbol, value] = /^x ([<≤>≥=≠]) ([012])$/.exec(label);
  const n = Number(value);
  const compare = x => ({ "<": x < n, "≤": x <= n, ">": x > n, "≥": x >= n, "=": x === n, "≠": x !== n })[symbol];
  return [0, 1, 2].reduce((mask, x) => mask | (compare(x) ? 1 << x : 0), 0);
}
function logicalMask(label){
  // Independent Boolean expression reader checks the displayed formulas.
  function evaluate(a, b){
    const tokens = label.match(/[AB¬∧∨⇒⇔()]/g); let i = 0;
    function atom(){
      if(tokens[i] === "¬"){ i++; return !atom(); }
      if(tokens[i] === "("){ i++; const value = equivalence(); assert.equal(tokens[i++], ")"); return value; }
      return tokens[i++] === "A" ? a : b;
    }
    function and(){ let value = atom(); while(tokens[i] === "∧"){ i++; const next = atom(); value = value && next; } return value; }
    function or(){ let value = and(); while(tokens[i] === "∨"){ i++; const next = and(); value = value || next; } return value; }
    function implication(){ const value = or(); if(tokens[i] === "⇒"){ i++; const next = implication(); return !value || next; } return value; }
    function equivalence(){ let value = implication(); while(tokens[i] === "⇔"){ i++; value = value === implication(); } return value; }
    const value = equivalence(); assert.equal(i, tokens.length); return value;
  }
  return [[true, false], [false, true], [true, true], [false, false]].reduce((mask, values, i) => mask | (evaluate(...values) ? 1 << i : 0), 0);
}

test("every language question has four mathematically distinct choices and exactly one correct translation", () => {
  const { bank } = core();
  const random = seeded();
  for(const id of bank.templateIds("language")){
    const question = bank.question(id, null, random);
    const expected = question.scope === "count" ? countMasks[question.concept] : groupMasks[question.concept];
    assert.notEqual(expected, undefined, question.concept);
    assert.equal(question.correctMask, expected, id);
    const masks = Array.from(question.choices, choice => question.scope === "count" ? numericMask(choice.label) : logicalMask(choice.label));
    assert.equal(new Set(masks).size, 4, id);
    assert.equal(masks.filter(mask => mask === expected).length, 1, id);
    assert.equal(masks[question.answerIndex], expected, id);
    for(let selected = 0; selected < 4; selected++) assert.equal(bank.grade(question, selected).correct, masks[selected] === expected);
  }
});

test("every group-selection question grades all sixteen possible selections against an independent truth table", () => {
  const { bank } = core();
  for(const id of bank.templateIds("groups")){
    const question = bank.question(id);
    const expected = groupMasks[question.concept];
    assert.equal(question.correctMask, expected, id);
    for(let selected = 0; selected < 16; selected++){
      const result = bank.grade(question, selected);
      assert.equal(result.correct, selected === expected, id);
      assert.equal(result.missed, expected & (15 ^ selected), id);
      assert.equal(result.extra, selected & (15 ^ expected), id);
    }
  }
});

test("the screenshot's missing-at-most-one example, not-both, neither, and double negation stay distinct", () => {
  const { bank } = core();
  const question = bank.question("language:0:missing-at-most-one:0");
  assert.equal(question.choices[question.answerIndex].label, "x ≤ 1");
  assert.match(question.definition, /missing/);
  assert.equal(bank.question("groups:0:not-both:0").correctMask, 11);
  assert.equal(bank.question("groups:0:neither:0").correctMask, 8);
  assert.equal(bank.question("groups:0:not-lack-both:0").correctMask, 7);
  assert.equal(bank.question("groups:0:not-not-both:0").correctMask, 4);
  assert.equal(bank.question("language:0:only-if:0").choices.find(c => c.id === "a-only-if-b")?.label, "A ⇒ B");
});

test("both modules build varied twenty-question sessions with category coverage and shuffled answers", () => {
  const { bank } = core();
  const seenAnswers = new Set();
  for(const kind of ["language", "groups"]){
    for(let seed = 1; seed <= 15; seed++){
      const deck = bank.deck(kind, 20, seeded(seed));
      assert.equal(deck.length, 20);
      assert.equal(new Set(deck.map(q => q.id)).size, 20);
      assert.ok(deck.every(q => q.kind === kind));
      assert.ok(deck.some(q => q.category === "Negation"));
      assert.ok(deck.some(q => q.category === "Double negation"));
      if(kind === "language") deck.forEach(q => seenAnswers.add(q.answerIndex));
    }
  }
  assert.equal(seenAnswers.size, 4);
});

test("session scoring counts each answer once, excludes review time, and completes exactly twenty questions", () => {
  const { sessions } = core();
  const session = sessions.create("language", seeded());
  assert.equal(sessions.next(session), false);
  for(let i = 0; i < 20; i++){
    const answer = session.questions[i].answerIndex;
    const selected = i % 4 === 0 ? (answer + 1) % 4 : answer;
    assert.ok(sessions.submit(session, selected, (i + 1) * 1000));
    assert.equal(sessions.submit(session, selected, 999999), null);
    assert.equal(sessions.revealed(session), true);
    assert.equal(sessions.next(session), true);
  }
  const stats = sessions.metrics(session);
  assert.equal(stats.attempts, 20); assert.equal(stats.correct, 15); assert.equal(stats.accuracy, 75);
  assert.equal(stats.averageMs, 10500); assert.equal(stats.streak, 3); assert.equal(stats.bestStreak, 3);
  assert.equal(sessions.finished(session), true);
  assert.equal(sessions.submit(session, 0, 1000), null);
  assert.equal(sessions.next(session), false);
});

test("session saves restore question order, choices, answers, pending selection, and completion", () => {
  const { sessions } = core();
  for(const kind of ["language", "groups"]){
    const session = sessions.create(kind, seeded());
    const expected = question => kind === "language" ? question.answerIndex : question.correctMask;
    for(let i = 0; i < 7; i++){ sessions.submit(session, expected(session.questions[i]), 900); sessions.next(session); }
    session.selected = kind === "language" ? 2 : 9; session.elapsedMs = 250;
    let copy = sessions.restore(JSON.parse(JSON.stringify(sessions.pack(session))), kind);
    assert.ok(copy); assert.equal(copy.index, 7); assert.equal(copy.selected, session.selected); assert.equal(copy.elapsedMs, 250);
    assert.deepEqual(JSON.parse(JSON.stringify(sessions.pack(copy))), JSON.parse(JSON.stringify(sessions.pack(session))));
    sessions.submit(copy, expected(copy.questions[7]), 1100);
    copy = sessions.restore(JSON.parse(JSON.stringify(sessions.pack(copy))), kind);
    assert.equal(sessions.revealed(copy), true);
    assert.equal(copy.responses.length, 8);
    sessions.next(copy);
    for(let i = 8; i < 20; i++){ sessions.submit(copy, expected(copy.questions[i]), 1000); sessions.next(copy); }
    assert.equal(sessions.finished(sessions.restore(JSON.parse(JSON.stringify(sessions.pack(copy))), kind)), true);
  }
});

test("invalid selections and damaged saves are rejected without scoring or executing content", () => {
  const { bank, sessions } = core();
  const session = sessions.create("language", seeded());
  for(const selected of [null, -1, 4, 1.5, "0"]) assert.equal(sessions.submit(session, selected, 1000), null);
  assert.equal(sessions.submit(session, 0, -1), null);
  assert.equal(session.responses.length, 0);
  assert.equal(bank.question("not-a-template"), null);
  const original = JSON.parse(JSON.stringify(sessions.pack(session)));
  for(const alter of [
    value => value.questions[0] = null,
    value => value.questions[0].id = "<script>alert(1)</script>",
    value => value.questions[0].choices = ["eq1", "eq1", "eq1", "eq1"],
    value => value.responses.push(null),
    value => value.index = 99
  ]){
    const broken = JSON.parse(JSON.stringify(original)); alter(broken);
    assert.equal(sessions.restore(broken, "language"), null);
  }
});

function ui(storage=new Map()){
  const elements = {};
  let focused = null;
  function element(tag="div"){
    const classes = new Set(), attributes = {};
    return {
      tag, children: [], textContent: "", style: {}, checked: false, disabled: false,
      get innerHTML(){ return this.textContent; }, set innerHTML(value){ this.textContent = value; this.children = []; },
      classList: { add: (...names) => names.forEach(name => classes.add(name)), contains: name => classes.has(name) },
      setAttribute(key, value){ attributes[key] = String(value); }, getAttribute(key){ return attributes[key] ?? null; },
      appendChild(child){ this.children.push(child); return child; }, focus(){ focused = this; }
    };
  }
  const ids = [...read("index.html").matchAll(/\bid\s*=\s*"([^"]+)"/g)].map(match => match[1]).filter(id => id.startsWith("reasoning"));
  assert.equal(new Set(ids).size, ids.length, "new interface IDs must be unique");
  ids.forEach(id => elements[id] = element());
  const clock = { now: 0 };
  const listeners = {};
  const context = vm.createContext({
    document: { hidden: false, createElement: element, createElementNS: (_, tag) => element(tag), getElementById: id => elements[id] || null, addEventListener(name, fn){ listeners[name] = fn; } },
    window: { addEventListener(name, fn){ listeners[name] = fn; } }, performance: { now: () => clock.now },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    currenttab: "flashproblems", restarttest(){}, hidefinish(){},
    switchtab(tab){ context.currenttab = tab; context.reasoningTabChanged(tab); }
  });
  for(const file of ["reasoning-bank.js", "reasoning-session.js", "reasoning.js"]) vm.runInContext(read(file), context);
  const run = code => vm.runInContext(code, context);
  context.reasoningInit();
  return { context, elements, clock, storage, listeners, run, get focused(){ return focused; } };
}

test("the language interface checks once, advances explicitly, and keeps module statistics separate", () => {
  const originalHistory = '[{"cpm":100}]';
  const storage = new Map([["completedtests", originalHistory], ["soromath.problem-calculations.v1", "existing"]]);
  const { context, elements, clock, run } = ui(storage);
  context.reasoningOpen();
  assert.equal(elements.reasoningquestiontitle.textContent, "Question 1 of 20");
  assert.equal(elements.reasoningcheck.disabled, true);
  assert.equal(elements.reasoningchoices.children.length, 4);
  context.reasoningChoose(run("reasoningCurrent().session.questions[0].answerIndex"));
  clock.now = 1200; context.reasoningCheck(); context.reasoningCheck();
  assert.equal(elements.reasoningaccuracy.textContent, "100%");
  assert.equal(elements.reasoningaverage.textContent, "1.2s");
  assert.equal(run("reasoningCurrent().totals.attempts"), 1);
  assert.ok(elements.reasoningchoices.children.every(label => label.children[0].disabled));
  clock.now = 10000; context.reasoningNext();
  clock.now = 10800; context.reasoningChoose(run("reasoningCurrent().session.questions[1].answerIndex")); context.reasoningCheck();
  assert.equal(elements.reasoningaverage.textContent, "1.0s", "review time must be excluded");
  context.reasoningSelectModule("groups");
  assert.equal(run("reasoningCurrent().totals.attempts"), 0);
  context.reasoningSelectModule("language");
  assert.equal(run("reasoningCurrent().totals.attempts"), 2);
  assert.equal(storage.get("completedtests"), originalHistory);
  assert.equal(storage.get("soromath.problem-calculations.v1"), "existing");
});

test("group inputs are independent and feedback identifies every missed or extra Venn region", () => {
  const { context, elements, run, clock } = ui();
  context.reasoningOpen(); context.reasoningSelectModule("groups");
  run('reasoningCurrent().session.questions[0] = reasoningBank.question("groups:0:not-both:0");');
  context.reasoningRender();
  const inputs = elements.reasoningchoices.children.map(label => label.children[0]);
  assert.ok(inputs.every(input => input.type === "checkbox"));
  inputs[0].checked = true; inputs[0].onchange();
  inputs[2].checked = true; inputs[2].onchange();
  assert.equal(run("reasoningCurrent().session.selected"), 5);
  inputs[0].checked = false; inputs[0].onchange();
  assert.equal(run("reasoningCurrent().session.selected"), 4);
  clock.now = 2000; context.reasoningCheck();
  assert.match(elements.reasoninggroupcorrections.textContent, /Missed groups: Plumbing only, Gas only, Neither/);
  assert.match(elements.reasoninggroupcorrections.textContent, /Extra selections: Both/);
  const image = elements.reasoningvenn.children[0];
  assert.equal(image.getAttribute("role"), "img");
  const fills = image.children.filter(node => node.getAttribute("class")?.startsWith("reasoning-region"));
  assert.deepEqual(fills.map(node => node.getAttribute("class")), ["reasoning-region missed", "reasoning-region missed", "reasoning-region extra", "reasoning-region missed"]);
});

test("question timing pauses on navigation and hidden pages, then resumes with saved progress", () => {
  const storage = new Map();
  const first = ui(storage);
  first.context.reasoningOpen();
  first.clock.now = 200; first.context.reasoningTabChanged("focustraining");
  first.clock.now = 10200; first.context.reasoningTabChanged("reasoning");
  first.clock.now = 10500; first.context.document.hidden = true; first.context.reasoningVisibility();
  first.clock.now = 30500; first.context.document.hidden = false; first.context.reasoningVisibility();
  first.clock.now = 31000;
  first.context.reasoningChoose(first.run("reasoningCurrent().session.questions[0].answerIndex")); first.context.reasoningCheck();
  assert.equal(first.elements.reasoningaverage.textContent, "1.0s");
  const second = ui(storage); second.context.reasoningOpen();
  assert.equal(second.elements.reasoningaccuracy.textContent, "100%");
  assert.equal(second.elements.reasoningfeedback.style.display, "");
  assert.equal(second.run("reasoningCurrent().totals.attempts"), 1);
  second.context.reasoningNext();
  assert.equal(second.elements.reasoningquestiontitle.textContent, "Question 2 of 20");
});

test("twenty interface answers produce one saved session result and a review of incorrect answers", () => {
  const { context, elements, clock, run, storage } = ui();
  context.reasoningOpen();
  for(let i = 0; i < 20; i++){
    const correct = run("reasoningCurrent().session.questions[reasoningCurrent().session.index].answerIndex");
    context.reasoningChoose(i === 0 ? (correct + 1) % 4 : correct);
    clock.now += 1000; context.reasoningCheck(); context.reasoningNext();
  }
  assert.equal(elements.reasoningresults.style.display, "");
  assert.match(elements.reasoningresultsummary.textContent, /19 \/ 20 correct · 95% accuracy/);
  assert.equal(elements.reasoningreviewitems.children.length, 1);
  assert.equal(run("reasoningCurrent().totals.completed"), 1);
  context.reasoningCheck(); context.reasoningNext();
  assert.equal(run("reasoningCurrent().totals.completed"), 1);
  const restored = ui(storage); restored.context.reasoningOpen();
  assert.match(restored.elements.reasoningresultsummary.textContent, /19 \/ 20/);
  assert.equal(restored.focused, restored.elements.reasoningresulttitle);
});

test("storage failure leaves the current question usable and reports unsaved progress", () => {
  const { context, elements, clock, run } = ui();
  context.localStorage.setItem = () => { throw Error("storage full"); };
  context.reasoningOpen();
  context.reasoningChoose(run("reasoningCurrent().session.questions[0].answerIndex"));
  clock.now = 500;
  assert.doesNotThrow(() => context.reasoningCheck());
  assert.equal(elements.reasoningaccuracy.textContent, "100%");
  assert.equal(elements.reasoningstoragewarning.style.display, "");
});

function evaluateCountingFormula(label, cells){
  const [aOnly, bOnly, both, neither] = cells;
  const values = { T: aOnly + bOnly + both + neither, A: aOnly + both, B: bOnly + both, I: both };
  if(label === "0") return 0;
  const source = label.replaceAll(" ", "").replaceAll("−", "-");
  const terms = source.match(/[+-]?\d*[TABI]/g);
  assert.equal(terms?.join(""), source, "every displayed formula must parse completely");
  return terms.reduce((sum, term) => {
    const [, sign, coefficient, variable] = /^([+-]?)(\d*)([TABI])$/.exec(term);
    return sum + (sign === "-" ? -1 : 1) * Number(coefficient || 1) * values[variable];
  }, 0);
}
function countRegions(cells, mask){ return cells.reduce((sum, value, i) => sum + (mask & (1 << i) ? value : 0), 0); }

test("every formula question has five distinct formulas and exactly one counts the requested regions", () => {
  const { bank } = core();
  const basis = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  for(const id of bank.templateIds("formula")){
    const q = bank.question(id, null, seeded(41));
    const expected = groupMasks[q.concept];
    assert.equal(q.correctMask, expected, id);
    assert.equal(q.choices.length, 5);
    const signatures = Array.from(q.choices, choice => basis.map(cells => evaluateCountingFormula(choice.label, cells)).join(","));
    assert.equal(new Set(signatures).size, 5, id);
    const wanted = basis.map(cells => countRegions(cells, expected)).join(",");
    assert.equal(signatures.filter(value => value === wanted).length, 1, id);
    assert.equal(signatures[q.answerIndex], wanted, id);
    for(let index = 0; index < 5; index++) assert.equal(bank.grade(q, index).correct, index === q.answerIndex);
    assert.equal(bank.grade(q, 5), null);
  }
});

test("every numerical template produces consistent totals and an independently verified answer", () => {
  const { bank } = core();
  for(const id of bank.templateIds("numerical")) for(let seed = 1; seed <= 8; seed++){
    const q = bank.question(id, null, seeded(seed * 7189));
    const { total: t, a, b, both: i } = q.numbers;
    const cells = [a - i, b - i, i, t - a - b + i];
    assert.ok(cells.every(value => Number.isInteger(value) && value >= 0), q.id);
    assert.ok(i <= Math.min(a, b)); assert.ok(a + b - i <= t);
    const expected = countRegions(cells, groupMasks[q.concept]);
    assert.equal(q.answerValue, expected, q.id);
    assert.equal(evaluateCountingFormula(q.formula, cells), expected, q.id);
    assert.equal(bank.grade(q, String(expected)).correct, true);
    assert.equal(bank.grade(q, String(expected + 1)).correct, false);
    assert.match(q.explanation, new RegExp("= " + expected + " employees\\.$"));
    const restored = bank.question(q.id);
    assert.deepEqual(JSON.parse(JSON.stringify(restored.numbers)), JSON.parse(JSON.stringify(q.numbers)));
    assert.equal(restored.answerValue, expected);
  }
});

test("the provided 250-employee example and zero-region boundaries have the expected numerical answers", () => {
  const { bank } = core();
  const q = bank.question("numerical:0:missing-at-least-one:0:80:60:60:50");
  assert.deepEqual(JSON.parse(JSON.stringify(q.numbers)), { total: 250, a: 140, b: 120, both: 60 });
  assert.equal(q.answerValue, 190); assert.equal(q.formula, "T − I");
  assert.match(q.explanation, /250 − 60 = 190/);
  const exactlyOne = bank.question("formula:0:exactly-one:0");
  assert.equal(exactlyOne.choices[exactlyOne.answerIndex].label, "A + B − 2I");
  for(const cells of [[0, 0, 10, 0], [0, 0, 0, 10], [12, 0, 0, 0], [0, 8, 0, 0]]){
    for(const concept of ["not-both", "neither", "exactly-one", "both", "not-lack-both"]){
      const question = bank.question("numerical:0:" + concept + ":0:" + cells.join(":"));
      assert.equal(question.answerValue, countRegions(cells, groupMasks[concept]));
    }
  }
  const zero = bank.question("numerical:0:exactly-one:0:0:0:10:0");
  for(const value of [0, "0", "000", " 0 "]) assert.equal(bank.grade(zero, value).correct, true);
  for(const value of ["", " ", "1x", "1e2", "0.5", "-1", -1, NaN, Infinity, null, false, "9007199254740992"]){
    assert.equal(bank.grade(zero, value), null, String(value));
  }
});

test("formula and numerical decks cover the language categories with varied questions and answer positions", () => {
  const { bank } = core();
  const positions = new Set(); const numericalTables = new Set();
  for(const kind of ["formula", "numerical"]) for(let seed = 1; seed <= 15; seed++){
    const deck = bank.deck(kind, 20, seeded(seed));
    assert.equal(deck.length, 20); assert.equal(new Set(deck.map(q => q.id)).size, 20);
    for(const category of ["Minimum", "Maximum", "Exact", "Strict comparisons", "Negation", "Double negation", "Group language"]){
      assert.ok(deck.some(q => q.category === category), kind + ": " + category);
    }
    if(kind === "formula") deck.forEach(q => positions.add(q.answerIndex));
    else deck.forEach(q => numericalTables.add(JSON.stringify(q.numbers)));
  }
  assert.equal(positions.size, 5); assert.ok(numericalTables.size > 200);
});

test("formula choices and numeric inputs survive pending, graded, and completed session saves", () => {
  const { bank, sessions } = core();
  for(const kind of ["formula", "numerical"]){
    let session = sessions.create(kind, seeded());
    session.selected = kind === "formula" ? 4 : "000"; session.elapsedMs = 350;
    let copy = sessions.restore(JSON.parse(JSON.stringify(sessions.pack(session))), kind);
    assert.equal(copy.selected, session.selected); assert.equal(copy.elapsedMs, 350);
    assert.deepEqual(JSON.parse(JSON.stringify(sessions.pack(copy))), JSON.parse(JSON.stringify(sessions.pack(session))));
    for(let i = 0; i < 20; i++){
      const q = copy.questions[i];
      assert.ok(sessions.submit(copy, kind === "formula" ? bank.answer(q) : String(bank.answer(q)), 1000));
      copy = sessions.restore(JSON.parse(JSON.stringify(sessions.pack(copy))), kind);
      assert.equal(sessions.revealed(copy), true);
      sessions.next(copy);
    }
    copy = sessions.restore(JSON.parse(JSON.stringify(sessions.pack(copy))), kind);
    assert.equal(sessions.finished(copy), true); assert.equal(sessions.metrics(copy).correct, 20);
  }
});

test("damaged numerical totals and formula choices are rejected when restoring a session", () => {
  const { bank, sessions } = core();
  for(const id of ["numerical:0:both:0:0:0:0:0", "numerical:0:both:0:-1:2:3:4", "numerical:0:both:0:10001:0:0:0", "numerical:0:both:0:1e2:0:0:0"]){
    assert.equal(bank.question(id), null);
  }
  const numeric = JSON.parse(JSON.stringify(sessions.pack(sessions.create("numerical", seeded()))));
  numeric.questions[0].id = "numerical:0:both:0";
  assert.equal(sessions.restore(numeric, "numerical"), null, "saved totals cannot be randomly regenerated");
  const formula = JSON.parse(JSON.stringify(sessions.pack(sessions.create("formula", seeded()))));
  formula.questions[0].choices = ["regions-1", "regions-1", "regions-2", "regions-3", "regions-4"];
  assert.equal(sessions.restore(formula, "formula"), null);
  const pending = JSON.parse(JSON.stringify(sessions.pack(sessions.create("numerical", seeded()))));
  pending.selected = "invalid"; assert.equal(sessions.restore(pending, "numerical"), null);
});

test("the new interfaces show five formula choices or a validated numeric answer and preserve the exact table on reload", () => {
  const storage = new Map();
  const first = ui(storage); const { context, elements, run, clock } = first;
  context.reasoningOpen(); context.reasoningSelectModule("formula");
  assert.equal(elements.reasoningchoices.children.length, 5);
  assert.ok(elements.reasoningchoices.children.every(label => label.children[0].type === "radio"));
  context.reasoningChoose(run("reasoningBank.answer(reasoningCurrent().session.questions[0])"));
  clock.now = 1300; context.reasoningCheck();
  assert.equal(elements.reasoningaccuracy.textContent, "100%");
  context.reasoningSelectModule("numerical");
  assert.equal(elements.reasoningdata.children.length, 1);
  assert.equal(elements.reasoningnumericwrap.style.display, "");
  assert.equal(elements.reasoningchoices.style.display, "none");
  assert.equal(elements.reasoningcheck.disabled, true);
  for(const invalid of [" ", "2.5", "-5", "2abc"]){ context.reasoningChoose(invalid); assert.equal(elements.reasoningcheck.disabled, true); }
  const number = run("reasoningCurrent().session.questions[0].answerValue");
  const table = run("JSON.stringify(reasoningCurrent().session.questions[0].numbers)");
  context.reasoningChoose(String(number));
  const second = ui(storage); second.context.reasoningOpen();
  assert.equal(second.elements.reasoningnumericanswer.value, String(number));
  assert.equal(second.run("JSON.stringify(reasoningCurrent().session.questions[0].numbers)"), table);
  second.clock.now = 2400; second.context.reasoningCheck();
  assert.equal(second.elements.reasoningaccuracy.textContent, "100%");
  assert.equal(second.elements.reasoningnumericanswer.disabled, true);
  assert.match(second.elements.reasoningcorrectanswer.textContent, new RegExp(number + " employees"));
  second.context.reasoningSelectModule("formula");
  assert.equal(second.run("reasoningCurrent().totals.attempts"), 1);
  assert.equal(second.elements.reasoningfeedback.style.display, "");
});

test("existing two-module saves migrate without losing progress or arithmetic history", () => {
  const storage = new Map([["completedtests", "old arithmetic"]]);
  const first = ui(storage); first.context.reasoningOpen();
  first.context.reasoningChoose(first.run("reasoningCurrent().session.questions[0].answerIndex"));
  first.clock.now = 500; first.context.reasoningCheck();
  const legacy = JSON.parse(storage.get("soromath.reasoning.v1"));
  delete legacy.modules.formula; delete legacy.modules.numerical;
  storage.set("soromath.reasoning.v1", JSON.stringify(legacy));
  const second = ui(storage); second.context.reasoningOpen();
  assert.equal(second.run("reasoningCurrent().totals.attempts"), 1);
  assert.equal(second.elements.reasoningaccuracy.textContent, "100%");
  for(const kind of ["formula", "numerical"]){
    second.context.reasoningSelectModule(kind);
    assert.equal(second.run("reasoningCurrent().totals.attempts"), 0);
    assert.equal(second.elements.reasoningquestiontitle.textContent, "Question 1 of 20");
  }
  assert.equal(storage.get("completedtests"), "old arithmetic");
});

test("both new modules complete twenty answers and review the original formula or table after reload", () => {
  for(const kind of ["formula", "numerical"]){
    const storage = new Map(); const { context, elements, run, clock } = ui(storage);
    context.reasoningOpen(); context.reasoningSelectModule(kind);
    for(let i = 0; i < 20; i++){
      const answer = run("reasoningBank.answer(reasoningCurrent().session.questions[reasoningCurrent().session.index])");
      context.reasoningChoose(kind === "formula" ? i === 0 ? (answer + 1) % 5 : answer : String(i === 0 ? answer + 1 : answer));
      clock.now += 1000; context.reasoningCheck(); context.reasoningNext();
    }
    assert.match(elements.reasoningresultsummary.textContent, /19 \/ 20 correct · 95%/);
    assert.equal(elements.reasoningreviewitems.children.length, 1);
    assert.equal(run("reasoningCurrent().totals.completed"), 1);
    if(kind === "numerical") assert.equal(elements.reasoningreviewitems.children[0].children[0].children[0].tag, "table");
    const restored = ui(storage); restored.context.reasoningOpen();
    assert.match(restored.elements.reasoningresultsummary.textContent, /19 \/ 20/);
    assert.equal(restored.run("reasoningCurrent().totals.completed"), 1);
  }
});

test("an invalid numeric draft cannot discard earlier answers or regenerate the current table on reload", () => {
  const storage = new Map(); const first = ui(storage);
  first.context.reasoningOpen(); first.context.reasoningSelectModule("numerical");
  first.context.reasoningChoose(String(first.run("reasoningBank.answer(reasoningCurrent().session.questions[0])")));
  first.clock.now = 1000; first.context.reasoningCheck(); first.context.reasoningNext();
  const id = first.run("reasoningCurrent().session.questions[1].id");
  first.context.reasoningChoose("invalid paste");
  const restored = ui(storage); restored.context.reasoningOpen();
  assert.equal(restored.run("reasoningCurrent().session.questions[1].id"), id);
  assert.equal(restored.elements.reasoningquestiontitle.textContent, "Question 2 of 20");
  assert.equal(restored.run("reasoningCurrent().totals.correct"), 1);
  assert.equal(restored.elements.reasoningnumericanswer.value, "");
});
