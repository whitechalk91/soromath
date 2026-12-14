const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function session(){
  const math = Object.create(Math);
  const questions = [];
  const context = vm.createContext({
    Math: math,
    document: {
      createElement: () => ({ classList: { add(){} } }),
      getElementsByClassName: () => [{ appendChild(){} }]
    },
    basicpresetgen: () => () => {},
    setpreset(){}, matchpreset(){}, init(){},
    recentduplicate: () => false,
    problemlist: questions
  });
  for(const file of ["template1eqs/multfuncs.js", "options/options.js"]){
    vm.runInContext(readFileSync(path.join(__dirname, "..", file), "utf8"), context);
  }
  const run = code => vm.runInContext(code, context);
  return { context, math, questions, run, tables: context.createtimestablemodes() };
}

test("all fifteen table categories generate and check every product from ×1 through ×25", () => {
  const { tables, math, questions } = session();
  assert.equal(Object.keys(tables).length, 15);
  for(let number = 11; number <= 25; number++){
    const name = number + " times table";
    const mode = tables[name];
    assert.ok(mode, name);
    for(let multiplier = 1; multiplier <= 25; multiplier++){
      math.random = () => (multiplier - 0.5) / 25;
      const problem = mode.addproblem(false, mode, name);
      const [category, operands] = questions.pop();
      assert.equal(category, name);
      assert.deepEqual(Array.from(operands), [number, multiplier]);
      assert.equal(problem.innerHTML, `${number}×${multiplier} =`);
      assert.equal(mode.getanswer(operands), number * multiplier);
      assert.equal(mode.validate(number * multiplier, String(number * multiplier)), true);
      assert.equal(mode.validate(number * multiplier, String(number * multiplier + 1)), false);
      assert.equal(mode.speechText(operands), `${number} times ${multiplier}`);
    }
  }
});

test("each table starts with its own ×1 warm-up and normal multiplication keeps its original starter", () => {
  const { tables, questions, run } = session();
  for(let number = 11; number <= 25; number++){
    const mode = tables[number + " times table"];
    const problem = mode.addproblem(true, mode, mode.name);
    assert.deepEqual(Array.from(questions.pop()[1]), [number, 1]);
    assert.equal(problem.id, "mainproblem");
  }
  const multiplication = run("multpreset");
  multiplication.addproblem(true, multiplication, "multiplication");
  assert.deepEqual(Array.from(questions.pop()[1]), [0, 0]);
  assert.deepEqual(Array.from(multiplication.settings.range1), [1, 9]);
});

test("changing difficulty preserves the fixed table and includes both range endpoints", () => {
  const { context, tables, math, questions } = session();
  context.modes = tables;
  context.currentmode = Object.keys(tables);
  for(const difficulty of ["easy", "medium", "hard"]){
    context.setdifficulty(difficulty);
    for(let number = 11; number <= 25; number++){
      const mode = tables[number + " times table"];
      for(const [random, expected] of [[0, 1], [1 - Number.EPSILON, 25]]){
        math.random = () => random;
        mode.addproblem(false, mode, mode.name);
        assert.deepEqual(Array.from(questions.pop()[1]), [number, expected]);
      }
    }
  }
});
