const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function session(){
  const elements = {};
  function element(tag="div"){
    const classes = new Set();
    return {
      tag, children: [], textContent: "", value: "", style: {},
      get innerHTML(){ return this.textContent; },
      set innerHTML(text){ this.textContent = text; this.children = []; },
      classList: {
        add: (...names) => names.forEach(name => classes.add(name)),
        remove: name => classes.delete(name), contains: name => classes.has(name),
        toggle(name, enabled){ enabled ? classes.add(name) : classes.delete(name); }
      },
      appendChild(child){ child.parentElement = this; this.children.push(child); return child; },
      setAttribute(name, value){ this[name] = value; },
      getBoundingClientRect(){ return { height: 40 }; }, focus(){}, blur(){}
    };
  }
  const get = id => elements[id] || (elements[id] = element());
  get("focuslistfilter").value = "problems";
  get("focuspracticebanner").style.display = "none";
  const storage = new Map();
  const clock = { now: 0 };
  const listeners = {};
  const context = vm.createContext({
    document: {
      hidden: false, createElement: element, getElementById: get,
      getElementsByClassName: name => ({ maininput: [get("template1input")], mainproblems: [get("template1problems")], problemmask: [get("problemmask")], equation: [get("template1equation")] }[name] || []),
      addEventListener(name, listener){ listeners[name] = listener; }
    },
    window: {
      addEventListener(name, listener){ listeners[name] = listener; },
      setTimeout(){}, getComputedStyle: () => ({ top: "0px" }), scrollTo(){}
    },
    performance: { now: () => clock.now },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    console: { log(){} }, setTimeout: () => 1, clearTimeout(){}, setInterval: () => 1, clearInterval(){},
    $: () => ({ animate(){} }), katex: { render(text, target){ target.textContent = text; } },
    voicemodeenabled: false, matchdifficulty(){}, savedifficulty(){}, setmodename(){},
    currentmode: ["addition"], currenttemplate: "template1equation", currentdifficulty: "easy",
    modesettingopen: null, difficultynames: ["easy", "medium", "hard", "custom"],
    templates: { template1equation: { init(){}, finish(){} } },
    starts: 0, problemcomplete(){}, makechart(){}, cpmtrack: [], rawcpmtrack: [],
    histories: [], addcompleted(record){ context.histories.push(record); }, switchtab(tab){ context.currenttab = tab; }
  });
  const run = code => vm.runInContext(code, context);
  for(const file of [
    "template1equation.js", "template1eqs/additionfuncs.js", "template1eqs/multfuncs.js",
    "template1eqs/division.js", "template1eqs/powerfuncs.js", "template1eqs/rootfuncs.js",
    "template1eqs/primefactorfuncs.js", "focusstats.js", "focustraining.js", "template1eqs/finishtest.js"
  ]) run(readFileSync(path.join(__dirname, "..", file), "utf8"));
  run('let modes = { addition: additionpreset, multiplication: multpreset, division: divisionpreset, exponents: powerpreset, "Nth Roots": rootpreset, "prime factorization": primefactorpreset, ...createtimestablemodes() };');
  context.buttonelems = Object.fromEntries(Object.keys(run("modes")).map(name => {
    const button = element("button");
    button.appendChild(element("p"));
    return [name, button];
  }));
  function record(numbers, ms=1000, correct=true, mode="addition"){
    context.focusBeginSession();
    clock.now += ms;
    context.focusRecordAnswer(mode, numbers, correct);
  }
  return { context, run, elements, get, storage, clock, listeners, record, api: run("focusStatistics"), state: run("focusProgress") };
}

test("only the selected sections are tracked, with easy addition and squares limited to 25", () => {
  const { context, run } = session();
  assert.equal(context.focusSection("addition", [1, 2]), "Addition · easy");
  run("modes.addition.settings.range1 = [0, 99];");
  assert.equal(context.focusSection("addition", [1, 2]), null);
  assert.equal(context.focusSection("subtraction", [22, 11]), null);
  assert.equal(context.focusSection("exponents", [25, 2]), "Squares 1–25");
  assert.equal(context.focusSection("exponents", [26, 2]), null);
  assert.equal(context.focusSection("exponents", [3, 3]), null);
  assert.equal(context.focusSection("division", [100, 10]), "Division tables 1–10");
  assert.equal(context.focusSection("division", [110, 10]), null);
  assert.equal(context.focusSection("12 times table", [12, 7]), "Multiplication tables");
  assert.equal(context.focusSection("12 times table", [84, 12, "division"]), null);
});

test("accepted normal answers use the clock, merge commutative facts, and exclude hidden-tab time", () => {
  const { context, record, clock, api, state } = session();
  record([7, 8], 1000);
  record([8, 7], 1500);
  context.focusBeginSession();
  clock.now += 500;
  context.document.hidden = true;
  context.focusVisibilityChanged();
  clock.now += 10000;
  context.focusRecordAnswer("addition", [7, 8], true);
  context.document.hidden = false;
  context.focusVisibilityChanged();
  clock.now += 500;
  context.focusRecordAnswer("addition", [7, 8], true);
  const rows = api.rows(state);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].fact.total, 3);
  assert.deepEqual(Array.from(rows[0].fact.pending, sample => sample.ms), [1000, 1500, 1000]);
  context.voicemodeenabled = true;
  record([7, 8], 1000);
  assert.equal(rows[0].fact.total, 3);
});

test("the real input engine excludes the warm-up and counts only accepted answers", () => {
  const { context, run, get, clock, api, state } = session();
  run('totalproblems = 2; gentrials = 21; problemlist.push(["addition", [0,0]], ["addition", [7,8]], ["addition", [1,2]]);');
  for(const text of ["0 + 0 =", "7 + 8 =", "1 + 2 ="]){
    const p = context.document.createElement("p"); p.textContent = text;
    get("template1problems").appendChild(p);
  }
  clock.now = 1000;
  get("template1input").value = "0";
  context.template1enter({});
  assert.equal(api.rows(state).length, 0);
  clock.now = 2000;
  get("template1input").value = "1";
  context.template1enter({});
  assert.equal(api.rows(state).length, 0, "an unfinished answer is not an attempt");
  clock.now = 2500;
  get("template1input").value = "15";
  context.template1enter({});
  assert.equal(api.rows(state)[0].fact.pending[0].ms, 1500);
  clock.now = 3500;
  get("template1input").value = "4";
  context.template1enter({ key: "Enter" }, true);
  assert.equal(api.rows(state).length, 2);
  assert.equal(api.rows(state).find(row => row.fact.label === "1 + 2 =").fact.pending[0].correct, false);
});

test("targeted practice repeats saved facts, preserves their answer rules, and does not update regular data or stats", () => {
  const { context, run, record, api, state, get, clock } = session();
  for(let i = 0; i < 5; i++) record([12], 2000, false, "prime factorization");
  const row = api.rows(state, true)[0];
  const before = JSON.stringify(state);
  context.focusStartDrill([row]);
  assert.equal(context.focusIsDrill(), true);
  assert.equal(get("focuspracticebanner").style.display, "");
  const problem = context.addrandproblem();
  assert.equal(problem.textContent, "12 =");
  assert.equal(run("problemlist[0][0]"), "prime factorization");
  const mode = run('modes["prime factorization"]');
  assert.equal(mode.validate(mode.getanswer([12]), "2^2*3"), true);
  context.template1updateinput();
  assert.match(get("template1inputhint").textContent, /Press Enter/);
  for(let i = 0; i < 5; i++) record([12], 500, true, "prime factorization");
  assert.equal(JSON.stringify(state), before);
  run("totalproblems = 1; totaltime = null; problemindex = 2; teststarted = 1000; stats = [1,0];");
  clock.now += 1000;
  context.finishtest();
  assert.equal(context.histories.length, 0);
  assert.equal(JSON.stringify(state), before);
  assert.equal(get("finishdifficulty").textContent, "targeted practice");
  context.focusStopDrill(false);
  assert.equal(context.focusIsDrill(), false);
  assert.equal(get("focuspracticebanner").style.display, "none");
});

test("a timed-out normal question counts once without changing existing session accuracy", () => {
  const { context, run, get, clock, api, state } = session();
  run('totaltime = 10000; problemindex = 1; problemlist.push(["addition",[0,0]],["addition",[7,8]]); stats = [0,0];');
  context.focusBeginSession();
  clock.now = 10000;
  context.finishtest();
  const fact = api.rows(state)[0].fact;
  assert.equal(fact.total, 1);
  assert.equal(fact.pending[0].correct, false);
  assert.equal(fact.pending[0].ms, 10000);
  assert.equal(context.histories.length, 1);
  assert.equal(get("finishwrong").textContent, "0 wrong");
  context.focusFinishSession();
  assert.equal(fact.total, 1);
});

test("targeted roots and squares retain mathematical notation and calculate the saved answer", () => {
  const { context, record, api, state, run } = session();
  for(let i = 0; i < 5; i++) record([3, 125], 2000, false, "Nth Roots");
  const cube = api.rows(state, true)[0];
  context.focusStartDrill([cube]);
  const root = context.addrandproblem();
  assert.equal(root.textContent, "\\sqrt[3]{125}=");
  assert.equal(root.classList.contains("rootproblem"), true);
  assert.ok(Math.abs(run('modes["Nth Roots"].getanswer(problemlist[0][1])') - 5) < 0.00001);
  context.focusStopDrill(false);
  for(let i = 0; i < 5; i++) record([25, 2], 2000, false, "exponents");
  const square = api.rows(state, true).find(row => row.group.mode === "exponents");
  context.focusStartDrill([square]);
  const power = context.addrandproblem();
  assert.equal(power.textContent, "25^{2}=");
  assert.equal(power.classList.contains("powerproblem"), true);
  assert.equal(run('modes.exponents.getanswer(problemlist[0][1])'), 625);
});

test("curated regular shortcuts set the requested ranges and preserve independent table limits", () => {
  const { context, run } = session();
  const sections = context.focusRegularSections();
  const squares = sections.find(section => section.label === "Squares 1–25");
  context.focusSelectRegular(squares.names, squares.changes);
  assert.deepEqual(Array.from(run("modes.exponents.settings.range1")), [1, 25]);
  assert.deepEqual(Array.from(run("modes.exponents.settings.range2")), [2, 2]);
  const addition = sections.find(section => section.label === "Addition · easy");
  context.focusSelectRegular(addition.names, addition.changes);
  assert.equal(run("modes.addition.settings.preset"), "easy");
  const divide = sections.find(section => section.label === "Division tables 1–10");
  context.focusSelectRegular(divide.names, divide.changes);
  assert.deepEqual(Array.from(run("modes.division.settings.range1")), [1, 10]);
  assert.deepEqual(Array.from(run("modes.division.settings.range2")), [1, 10]);
  run('modes["12 times table"].settings.range2 = [1, 10]; modes["12 times table"].settings.operation = "division";');
  const twelve = sections.find(section => section.label === "12 times table");
  context.focusSelectRegular(twelve.names, twelve.changes);
  assert.deepEqual(Array.from(run('modes["12 times table"].settings.range2')), [1, 10]);
  assert.equal(run('modes["12 times table"].settings.operation'), "multiplication");
});

test("the results table shows progress and practice actions, and storage failures do not interrupt practice", () => {
  const { context, get, record, api, state, storage } = session();
  for(let i = 0; i < 5; i++) record([7, 8], 2000, false);
  context.focusRender();
  assert.equal(get("focuscalculationrows").children.length, 1);
  assert.equal(get("focuspracticeall").disabled, false);
  const row = get("focuscalculationrows").children[0];
  assert.equal(row.children[0].textContent, "7 + 8 =");
  assert.equal(row.children[4].textContent, "0/5");
  assert.match(row.children[6].textContent, /0\/5 toward next review/);
  assert.match(row.children[7].children[0]["aria-label"], /Practice Addition/);
  context.focusSave();
  assert.equal(api.rows(api.restore(storage.get("soromath.problem-calculations.v1")), true).length, 1);
  context.localStorage.setItem = () => { throw Error("quota"); };
  assert.doesNotThrow(() => context.focusSave());
  context.focusRender();
  assert.equal(get("focusstoragewarning").style.display, "");
  assert.equal(api.rows(state, true).length, 1);
});
