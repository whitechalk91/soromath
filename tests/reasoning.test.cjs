const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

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
