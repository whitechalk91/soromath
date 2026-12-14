const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function element(){
  const classes = new Set();
  return {
    value: "", textContent: "", style: {}, children: [],
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: name => classes.delete(name),
      contains: name => classes.has(name),
      toggle(name, enabled){ enabled ? classes.add(name) : classes.delete(name); }
    },
    appendChild(child){ this.children.push(child); },
    setAttribute(name, value){ this[name] = value; },
    getBoundingClientRect(){ return { height: 70 }; }
  };
}

function session(){
  const elements = Object.fromEntries([
    "template1input", "template1problems", "template1inputhint", "lastcorrection", "mathpropertyrows"
  ].map(id => [id, element()]));
  const context = vm.createContext({
    document: {
      createElement: element,
      getElementById: id => elements[id],
      getElementsByClassName: name => [{
        maininput: elements.template1input, mainproblems: elements.template1problems, problemmask: element()
      }[name]]
    },
    window: { getComputedStyle: () => ({ top: "0px" }) },
    console: { log(){} }, setTimeout(){},
    $: () => ({ animate(){} }),
    voicemodeenabled: false,
    matchpreset(){}, init(){}, setmodename(){}, switchtab(){}, starttest(){}, problemcomplete(){}
  });
  for(const file of ["template1equation.js", "template1eqs/propertyfuncs.js"]){
    vm.runInContext(readFileSync(path.join(__dirname, "..", file), "utf8"), context);
  }
  const run = code => vm.runInContext(code, context);
  run("let modes = createmathpropertymodes(); let currentmode = []; let buttonelems = {}; let currenttemplate = 'template1equation';");
  return { context, run, elements, modes: run("modes"), definitions: run("mathpropertydefinitions") };
}

// A small independent arithmetic reader checks that each completed equation is true.
function calculate(text){
  const tokens = text.match(/\d+|[()+×/\-]/g);
  let index = 0;
  function value(){
    if(tokens[index] == "-"){ index++; return -value(); }
    if(tokens[index] == "("){
      index++;
      const result = sum();
      assert.equal(tokens[index++], ")");
      return result;
    }
    return Number(tokens[index++]);
  }
  function product(){
    let result = value();
    while(tokens[index] == "×" || tokens[index] == "/"){
      const operator = tokens[index++];
      const next = value();
      result = operator == "×" ? result * next : result / next;
    }
    return result;
  }
  function sum(){
    let result = product();
    while(tokens[index] == "+"){ index++; result += product(); }
    return result;
  }
  const result = sum();
  assert.equal(index, tokens.length);
  return result;
}

test("all ten property exercises produce true equations with exactly one missing number", () => {
  const { definitions, context } = session();
  assert.equal(definitions.length, 10);
  for(const definition of definitions){
    for(let a = 1; a <= 9; a++) for(let b = 1; b <= 9; b++) for(let c = 1; c <= 9; c++){
      const numbers = [a, b, c];
      const question = definition.question(numbers);
      assert.equal(question.split("?").length, 2);
      const answer = definition.answer(numbers);
      const answerText = context.mathpropertyanswertext(answer);
      const sides = question.replace("?", answerText).split("=");
      assert.ok(Math.abs(calculate(sides[0]) - calculate(sides[1])) < 1e-10, `${definition.name}: ${question}`);
      assert.equal(context.mathpropertyvalidate(answer, answerText), true);
      assert.equal(context.mathpropertyvalidate(answer, "123456"), false);
    }
  }
});

test("answers accept exact fractions, equivalent decimals, and additive inverses", () => {
  const { context } = session();
  for(const answer of ["1/5", "2/10", "0.2", ".2", "+0.200", " 1 / 5 ", "-1/-5", "9007199254740993/45035996273704965"]){
    assert.equal(context.mathpropertyvalidate([1, 5], answer), true, answer);
  }
  for(const answer of ["-7", "−7", "-14/2", "-7.0"]){
    assert.equal(context.mathpropertyvalidate([-7, 1], answer), true, answer);
  }
  assert.equal(context.mathpropertyvalidate([1, 3], "1/3"), true);
  assert.equal(context.mathpropertyvalidate([1, 3], "0.3333333333333333"), false);
  assert.equal(context.mathpropertyvalidate([0, 1], "0"), true);
});

test("invalid expressions and zero denominators are rejected without rounding", () => {
  const { context } = session();
  for(const answer of ["", "1/0", "0/0", "1/5abc", "1/5+0", "2e-1", "1//5", "1 5", "(1/5)", "0.200001", "9007199254740993/45035996273704966", "1".repeat(65)]){
    assert.equal(context.mathpropertyvalidate([1, 5], answer), false, answer);
  }
});

test("example ranges stay bounded and reciprocal questions never use zero", () => {
  const { context, modes, run } = session();
  for(const [range, expected] of [ [[0, 0], [1, 1]], [[-10, 5], [1, 5]], [[99, 2], [2, 99]], [[NaN, Infinity], [1, 9]], [[2, 1e9], [2, 999]] ]){
    assert.deepEqual(Array.from(context.mathpropertyrange(range)), expected);
  }
  const mode = modes["multiplicative inverse"];
  for(const range of [[0, 0], [-5, 0], [1, 999]]){
    mode.settings.range1 = range;
    for(let i = 0; i < 100; i++){
      run("gentrials = 21;");
      mode.addproblem(false, mode, mode.name);
      const numbers = run("problemlist[problemlist.length - 1][1]");
      assert.ok(numbers[0] >= 1 && numbers[0] <= 999);
      assert.equal(mode.getanswer(numbers)[1], numbers[0]);
    }
  }
});

test("the reference table contains ten rules and its buttons select individual or mixed practice", () => {
  const { context, elements, run } = session();
  context.initmathpropertyreference();
  context.initmathpropertyreference();
  const rows = elements.mathpropertyrows.children;
  assert.equal(rows.length, 10);
  assert.equal(rows[9].children[0].textContent, "Multiplicative inverse");
  assert.match(rows[9].children[1].textContent, /a ≠ 0/);
  rows[9].children[3].children[0].onclick();
  assert.deepEqual(Array.from(run("currentmode")), ["multiplicative inverse"]);
  context.practiceproperties();
  assert.equal(run("currentmode.length"), 10);
  assert.equal(new Set(run("currentmode")).size, 10);
});

test("a property session waits for Enter, excludes its warm-up, and records fractional corrections", () => {
  const { context, run, modes, elements } = session();
  const mode = modes["multiplicative inverse"];
  run("totalproblems = 2;");
  mode.addproblem(true, mode, mode.name);
  mode.settings.range1 = [8, 8];
  mode.addproblem(false, mode, mode.name);
  run("gentrials = 21;");
  mode.addproblem(false, mode, mode.name);
  context.template1updateinput();
  assert.equal(elements.template1input.placeholder, "Missing number");
  elements.template1input.value = "1/5";
  context.template1enter({});
  assert.equal(run("problemindex"), 0);
  context.template1enter({ key: "Enter" }, true);
  assert.deepEqual(Array.from(run("stats")), [0, 0]);
  elements.template1input.value = "1/0";
  context.template1enter({ key: "Enter" }, true);
  assert.equal(run("wronganswers[0].answer"), "1/8");
  elements.template1input.value = "0.125";
  context.template1enter({ key: "Enter" }, true);
  assert.deepEqual(Array.from(run("stats")), [1, 1]);
});
