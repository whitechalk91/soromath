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
      add: name => classes.add(name),
      remove: name => classes.delete(name),
      contains: name => classes.has(name),
      toggle(name, enabled){ enabled ? classes.add(name) : classes.delete(name); }
    },
    appendChild(child){ this.children.push(child); },
    getBoundingClientRect(){ return { height: 40 }; }
  };
}

function session(){
  const input = element();
  const problems = element();
  const hint = element();
  const correction = element();
  const mask = element();
  const elements = {
    template1input: input, template1problems: problems,
    template1inputhint: hint, lastcorrection: correction
  };
  const context = vm.createContext({
    document: {
      createElement: element,
      getElementById: id => elements[id],
      getElementsByClassName: name => [{
        maininput: input, mainproblems: problems, problemmask: mask
      }[name]]
    },
    window: { getComputedStyle: () => ({ top: "0px" }) },
    console: { log(){} }, setTimeout(){},
    $: () => ({ animate(){} }),
    voicemodeenabled: false,
    setpresetyear(){}, matchpreset(){},
    starts: 0,
    starttest(){ context.starts++; },
    problemcomplete(){}
  });
  for(const file of ["template1equation.js", "template1eqs/primefactorfuncs.js"]){
    vm.runInContext(readFileSync(path.join(__dirname, "..", file), "utf8"), context);
  }
  const run = code => vm.runInContext(code, context);
  run('let modes = { "prime factorization": primefactorpreset, addition: {} };');
  const answer = number => Array.from(context.primefactoranswer([number]));
  return { context, run, answer, input, problems, hint, correction };
}

test("factors are prime, sorted, and reconstruct every number from 2 to 10,000", () => {
  const { answer } = session();
  for(let number = 2; number <= 10000; number++){
    const factors = answer(number);
    assert.equal(factors.reduce((product, factor) => product * factor, 1), number);
    for(let i = 0; i < factors.length; i++){
      if(i) assert.ok(factors[i - 1] <= factors[i]);
      for(let divisor = 2; divisor * divisor <= factors[i]; divisor++){
        assert.notEqual(factors[i] % divisor, 0);
      }
    }
  }
  assert.deepEqual(answer(1000000), [2, 2, 2, 2, 2, 2, 5, 5, 5, 5, 5, 5]);
  assert.deepEqual(answer(999983), [999983]);
});

test("accepts repeated factors, powers, multiplication symbols, and any factor order", () => {
  const { context, answer } = session();
  for(const expression of ["2*2*3", "3*2*2", " 3 × 2 × 2 ", "2^2*3", "3x2^2", "2X3X2", "2·2·3", "2 ^ 2 * 3", "2^1*3*2"]){
    assert.equal(context.primefactorvalidate(answer(12), expression), true, expression);
  }
  assert.equal(context.primefactorvalidate(answer(13), "13"), true);
  assert.equal(context.primefactorvalidate(answer(72), "3^2*2^3"), true);
});

test("rejects composite factors, incomplete answers, and malformed expressions", () => {
  const { context, answer } = session();
  for(const expression of ["", "12", "4*3", "2*6", "2*3", "2*2*2*3", "1*2*2*3", "2^0*3", "2^-2*3", "2^2.0*3", "2^999999999999*3", "2**2*3", "2*2*3*", "*2*2*3", "2 2*3", "2+2+3", "2.0*2*3", "-2*-2*3", "(2*2)*3", "2e0*2*3", "2^2/3", "2^2*3;alert(1)", "2".repeat(257)]){
    assert.equal(context.primefactorvalidate(answer(12), expression), false, expression);
  }
  assert.equal(context.primefactorvalidate(answer(13), "1*13"), false);
});

test("custom ranges are integer, ordered, and bounded for mental math", () => {
  const { context } = session();
  for(const [range, expected] of [
    [[20, 10], [10, 20]], [[-9, 1], [2, 2]],
    [[10.9, 20.1], [10, 20]], [[2, 1e20], [2, 1000000]],
    [[NaN, Infinity], [2, 100]]
  ]){
    assert.deepEqual(Array.from(context.primefactorrange(range)), expected);
  }
});

test("all difficulty levels generate integers within their selected range", () => {
  const { context, run } = session();
  for(const difficulty of ["easy", "medium", "hard"]){
    run(`primefactorpreset.settings.range1 = primefactorpreset.settings.presets.${difficulty}.range1;`);
    const range = run("primefactorpreset.settings.range1");
    for(let i = 0; i < 50; i++){
      run("gentrials = 21; addprimefactor();");
      const number = run("problemlist[problemlist.length - 1][1][0]");
      assert.ok(Number.isInteger(number) && number >= range[0] && number <= range[1]);
    }
  }
  run("primefactorpreset.settings.range1 = [13, 13]; gentrials = 21; addprimefactor();");
  assert.equal(run("problemlist[problemlist.length - 1][1][0]"), 13);
  assert.equal(context.primefactorspeech([13]), "Prime factorization of 13");
});

test("Enter submits expressions, excludes the warm-up, and records correct answers for review", () => {
  const { context, run, input, hint, correction } = session();
  run(`
    totalproblems = 2;
    addprimefactor(true);
    primefactorpreset.settings.range1 = [72, 72]; addprimefactor();
    primefactorpreset.settings.range1 = [13, 13]; addprimefactor();
    template1updateinput();
  `);
  assert.match(hint.textContent, /Press Enter/);
  input.value = "2^2*3";
  context.template1enter({});
  assert.equal(run("problemindex"), 0, "typing must not submit an expression");
  assert.equal(context.starts, 0);
  context.template1enter({ key: "Enter" }, true);
  assert.equal(run("problemindex"), 1);
  assert.equal(context.starts, 1);
  assert.deepEqual(Array.from(run("stats")), [0, 0]);

  input.value = "8*9";
  context.template1enter({ key: "Enter" }, true);
  assert.equal(correction.textContent, "2 × 2 × 2 × 3 × 3");
  assert.equal(run("wronganswers[0].input"), "8*9");
  assert.equal(run("wronganswers[0].question"), "72 =");

  input.value = "13";
  context.template1enter({});
  assert.equal(run("problemindex"), 2);
  context.template1enter({ key: "Enter" }, true);
  assert.deepEqual(Array.from(run("stats")), [1, 1]);
  assert.equal(run("problemindex"), 3);
});

test("mixed sessions restore the normal input when the next exercise changes mode", () => {
  const { context, run, input, hint } = session();
  run("addprimefactor(true); template1updateinput();");
  assert.equal(input.classList.contains("expressioninput"), true);
  run('problemlist.push(["addition", [2, 3]]); problemindex = 1; template1updateinput();');
  assert.equal(input.classList.contains("expressioninput"), false);
  assert.equal(input.placeholder, "Type here");
  assert.equal(hint.style.display, "none");
  assert.equal(context.primefactoranswertext([2, 2, 3]), "2 × 2 × 3");
});
