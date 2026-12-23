const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function element(tag="div"){
  const classes = new Set();
  return {
    tag, textContent: "", value: "", style: {}, children: [],
    get innerHTML(){ return this.textContent; },
    set innerHTML(value){ this.textContent = value; },
    classList: {
      add: name => classes.add(name), remove: name => classes.delete(name),
      contains: name => classes.has(name),
      toggle(name, enabled){ enabled ? classes.add(name) : classes.delete(name); }
    },
    setAttribute(name, value){ this[name] = value; },
    appendChild(child){ this.children.push(child); return child; },
    getBoundingClientRect(){ return { height: 40 }; }
  };
}

function session(){
  const math = Object.create(Math);
  const questions = [];
  const elements = Object.fromEntries([
    "modesettingssection", "modesettingsbutton", "template1input", "template1problems",
    "template1inputhint", "lastcorrection", "problemmask"
  ].map(id => [id, element()]));
  elements.modesettingsbutton.appendChild(element("p"));
  const context = vm.createContext({
    Math: math,
    document: {
      createElement: element,
      getElementById: id => elements[id],
      getElementsByClassName: name => [{
        maininput: elements.template1input, mainproblems: elements.template1problems,
        problemmask: elements.problemmask
      }[name]]
    },
    window: { getComputedStyle: () => ({ top: "0px" }) },
    console: { log(){} }, setTimeout(){}, $: () => ({ animate(){} }),
    voicemodeenabled: false,
    basicpresetgen: () => () => {},
    setpreset(){}, matchpreset(){}, init(){},
    saves: 0, savedifficulty(){ context.saves++; },
    restarts: [], restarttest(focus){ context.restarts.push(focus); },
    currentmode: [], currenttemplate: "template1equation",
    localStorage: {}, currentversion: "1",
    recentduplicate: () => false,
    problemlist: questions
  });
  for(const file of ["template1eqs/multfuncs.js", "options/options.js"]){
    vm.runInContext(readFileSync(path.join(__dirname, "..", file), "utf8"), context);
  }
  const run = code => vm.runInContext(code, context);
  const tables = context.createtimestablemodes();
  context.modes = tables;
  return { context, math, questions, run, tables, elements };
}

test("all twenty-five tables check every multiplication and division fact through ×10 and ×25", () => {
  const { tables, math, questions } = session();
  assert.equal(Object.keys(tables).length, 25);
  for(let number = 1; number <= 25; number++){
    const name = number + " times table";
    const mode = tables[name];
    assert.ok(mode, name);
    assert.equal(mode.settings.operation, "multiplication");
    for(const limit of [10, 25]) for(const operation of ["multiplication", "division"]){
      mode.settings.range2 = [1, limit];
      mode.settings.operation = operation;
      for(let multiplier = 1; multiplier <= limit; multiplier++){
      math.random = () => (multiplier - 0.5) / limit;
      const problem = mode.addproblem(false, mode, name);
      const [category, operands] = questions.pop();
      const division = operation == "division";
      const answer = division ? multiplier : number * multiplier;
      assert.equal(category, name);
      assert.deepEqual(Array.from(operands), division ? [number * multiplier, number, "division"] : [number, multiplier]);
      assert.equal(problem.innerHTML, division ? `${number * multiplier}÷${number} =` : `${number}×${multiplier} =`);
      assert.equal(mode.getanswer(operands), answer);
      assert.equal(mode.validate(answer, String(answer)), true);
      assert.equal(mode.validate(answer, String(answer + 1)), false);
      assert.equal(mode.speechText(operands), division ? `${number * multiplier} divided by ${number}` : `${number} times ${multiplier}`);
      }
    }
  }
});

test("each table starts with its own multiplication or division warm-up", () => {
  const { tables, questions, run } = session();
  for(let number = 1; number <= 25; number++){
    const mode = tables[number + " times table"];
    const problem = mode.addproblem(true, mode, mode.name);
    assert.deepEqual(Array.from(questions.pop()[1]), [number, 1]);
    assert.equal(problem.id, "mainproblem");
    mode.settings.operation = "division";
    const division = mode.addproblem(true, mode, mode.name);
    const operands = questions.pop()[1];
    assert.deepEqual(Array.from(operands), [number, number, "division"]);
    assert.equal(division.innerHTML, `${number}÷${number} =`);
    assert.equal(division.id, "mainproblem");
    assert.equal(mode.getanswer(operands), 1);
  }
  const multiplication = run("multpreset");
  multiplication.addproblem(true, multiplication, "multiplication");
  assert.deepEqual(Array.from(questions.pop()[1]), [0, 0]);
  assert.deepEqual(Array.from(multiplication.settings.range1), [1, 9]);
});

test("difficulty changes preserve both range choices and operations, including all endpoints", () => {
  const { context, tables, math, questions } = session();
  context.modes = tables;
  context.currentmode = Object.keys(tables);
  for(const limit of [10, 25]) for(const operation of ["multiplication", "division"]){
    for(const mode of Object.values(tables)){
      mode.settings.range2 = [1, limit];
      mode.settings.operation = operation;
    }
    for(const difficulty of ["easy", "medium", "hard"]){
    context.setdifficulty(difficulty);
    for(let number = 1; number <= 25; number++){
      const mode = tables[number + " times table"];
      assert.equal(mode.settings.operation, operation);
      assert.deepEqual(Array.from(mode.settings.range2), [1, limit]);
      for(const [random, expected] of [[0, 1], [1 - Number.EPSILON, limit]]){
        math.random = () => random;
        mode.addproblem(false, mode, mode.name);
        assert.deepEqual(Array.from(questions.pop()[1]), operation == "division" ? [number * expected, number, "division"] : [number, expected]);
      }
    }
  }
  }
});

test("each table's settings controls update its hint, save immediately, and restart only selected practice", () => {
  const { context, tables, elements } = session();
  const mode = tables["11 times table"];
  context.currentmode = [mode.name];
  mode.settingsgui.init(mode);
  const [range, operation, description] = elements.modesettingssection.children[0].children;
  assert.equal(range.children[0].textContent, "Range");
  assert.equal(operation.children[0].textContent, "Operation");
  assert.equal(range.children[2].children[0].checked, true);
  assert.equal(operation.children[1].children[0].checked, true);
  function select(group, index){
    group.children.slice(1).forEach(label => label.children[0].checked = false);
    const radio = group.children[index].children[0];
    radio.checked = true;
    radio.onchange();
  }
  select(range, 1);
  select(operation, 2);
  assert.deepEqual(Array.from(mode.settings.range2), [1, 10]);
  assert.equal(mode.settings.operation, "division");
  assert.match(mode.inputHint, /11 ÷ 11 through 110 ÷ 11/);
  assert.equal(description.textContent, mode.inputHint);
  assert.equal(context.saves, 2);
  assert.deepEqual(Array.from(context.restarts), [false, false]);
  assert.equal(tables["12 times table"].settings.operation, "multiplication");
  assert.deepEqual(Array.from(tables["12 times table"].settings.range2), [1, 25]);
  context.currentmode = ["12 times table"];
  select(range, 2);
  select(operation, 1);
  assert.match(mode.inputHint, /11 × 1 through 11 × 25/);
  assert.equal(context.saves, 4);
  assert.equal(context.restarts.length, 2);
});

test("table choices survive the app's settings save/load cycle and older settings retain defaults", () => {
  const { context, tables, run } = session();
  const script = readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
  run(script.slice(script.indexOf("function loaddifficulty()"), script.indexOf("function settab(")));
  context.currentmode = ["11 times table", "12 times table"];
  context.problemmode = "timed";
  context.totaltime = 15000;
  context.totalproblems = null;
  tables["11 times table"].settings.range2 = [1, 10];
  tables["11 times table"].settings.operation = "division";
  context.savedifficulty();
  context.modes = context.createtimestablemodes();
  context.loaddifficulty();
  assert.deepEqual(Array.from(context.modes["11 times table"].settings.range2), [1, 10]);
  assert.equal(context.modes["11 times table"].settings.operation, "division");
  assert.deepEqual(Array.from(context.modes["12 times table"].settings.range2), [1, 25]);
  assert.equal(context.modes["12 times table"].settings.operation, "multiplication");
  const legacy = JSON.parse(context.localStorage.difficultysettings);
  for(const name of Object.keys(tables)){
    delete legacy[name].operation;
    legacy[name].range2 = [1, 25];
  }
  context.localStorage.difficultysettings = JSON.stringify(legacy);
  context.modes = context.createtimestablemodes();
  context.loaddifficulty();
  for(const mode of Object.values(context.modes)){
    assert.equal(mode.settings.operation, "multiplication");
    assert.deepEqual(Array.from(mode.settings.range2), [1, 25]);
  }
});

test("division works with the practice engine, warm-up scoring, corrections, and answer review", () => {
  const { context, tables, run, elements } = session();
  run(readFileSync(path.join(__dirname, "..", "template1equation.js"), "utf8"));
  context.starts = 0;
  context.starttest = () => context.starts++;
  context.problemcomplete = () => {};
  const mode = tables["11 times table"];
  mode.settings.operation = "division";
  run("gentrials = 21; totalproblems = 2;");
  mode.addproblem(true, mode);
  context.Math.random = () => 9.5 / 25;
  mode.addproblem(false, mode);
  const multiply = tables["12 times table"];
  context.Math.random = () => 1.5 / 25;
  multiply.addproblem(false, multiply);
  context.template1updateinput();
  elements.template1input.value = "1";
  context.template1enter({});
  assert.equal(context.starts, 1);
  assert.deepEqual(Array.from(run("stats")), [0, 0]);
  elements.template1input.value = "9";
  context.template1enter({ key: "Enter" }, true);
  assert.equal(elements.lastcorrection.textContent, "10");
  assert.equal(run("wronganswers[0].question"), "110÷11 =");
  assert.equal(run("wronganswers[0].answer"), "10");
  assert.match(elements.template1inputhint.textContent, /12 × 1 through 12 × 25/);
  elements.template1input.value = "24";
  context.template1enter({});
  assert.deepEqual(Array.from(run("stats")), [1, 1]);
  assert.equal(run("problemindex"), 3);
});

test("invalid saved ranges cannot change the fixed table or create zero division", () => {
  const { tables, questions, math } = session();
  const mode = tables["25 times table"];
  mode.settings.range1 = [0, 0];
  mode.settings.range2 = [-10, 10];
  mode.settings.operation = "division";
  math.random = () => 0;
  mode.addproblem(false, mode);
  assert.deepEqual(Array.from(questions.pop()[1]), [25, 25, "division"]);
  mode.settings.range2 = null;
  mode.settings.operation = "unknown";
  math.random = () => 1 - Number.EPSILON;
  mode.addproblem(false, mode);
  assert.deepEqual(Array.from(questions.pop()[1]), [25, 25]);
});
