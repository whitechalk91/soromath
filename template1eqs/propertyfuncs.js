const mathpropertydefinitions = [
  {
    name: "commutative addition", title: "Commutative addition",
    rule: "a + b = b + a", example: "3 + 5 = 5 + 3",
    question: ([a, b]) => `${a} + ${b} = ? + ${a}`,
    answer: ([a, b]) => [b, 1], warmup: [3, 5, 2]
  },
  {
    name: "commutative multiplication", title: "Commutative multiplication",
    rule: "a × b = b × a", example: "3 × 5 = 5 × 3",
    question: ([a, b]) => `${a} × ${b} = ? × ${a}`,
    answer: ([a, b]) => [b, 1], warmup: [3, 5, 2]
  },
  {
    name: "associative addition", title: "Associative addition",
    rule: "(a + b) + c = a + (b + c)", example: "(2 + 3) + 4 = 2 + (3 + 4)",
    question: ([a, b, c]) => `(${a} + ${b}) + ${c} = ${a} + (? + ${c})`,
    answer: ([a, b]) => [b, 1], warmup: [2, 3, 4]
  },
  {
    name: "associative multiplication", title: "Associative multiplication",
    rule: "(a × b) × c = a × (b × c)", example: "(2 × 3) × 4 = 2 × (3 × 4)",
    question: ([a, b, c]) => `(${a} × ${b}) × ${c} = ${a} × (? × ${c})`,
    answer: ([a, b]) => [b, 1], warmup: [2, 3, 4]
  },
  {
    name: "distributive property", title: "Distributive",
    rule: "a × (b + c) = a × b + a × c", example: "3 × (4 + 2) = 12 + 6",
    question: ([a, b, c]) => `${a} × (${b} + ${c}) = ${a} × ${b} + ${a} × ?`,
    answer: ([a, b, c]) => [c, 1], warmup: [3, 4, 2]
  },
  {
    name: "additive identity", title: "Additive identity",
    rule: "a + 0 = a", example: "7 + 0 = 7",
    question: ([a]) => `${a} + ? = ${a}`,
    answer: () => [0, 1], warmup: [7, 1, 1]
  },
  {
    name: "multiplicative identity", title: "Multiplicative identity",
    rule: "a × 1 = a", example: "7 × 1 = 7",
    question: ([a]) => `${a} × ? = ${a}`,
    answer: () => [1, 1], warmup: [7, 1, 1]
  },
  {
    name: "zero property", title: "Zero property",
    rule: "a × 0 = 0", example: "7 × 0 = 0",
    question: ([a]) => `${a} × 0 = ?`,
    answer: () => [0, 1], warmup: [7, 1, 1]
  },
  {
    name: "additive inverse", title: "Additive inverse",
    rule: "a + (−a) = 0", example: "7 + (−7) = 0",
    question: ([a]) => `${a} + ? = 0`,
    answer: ([a]) => [-a, 1], warmup: [7, 1, 1]
  },
  {
    name: "multiplicative inverse", title: "Multiplicative inverse",
    rule: "a × (1/a) = 1, a ≠ 0", example: "5 × (1/5) = 1",
    question: ([a]) => `${a} × ? = 1`,
    answer: ([a]) => [1, a], warmup: [5, 1, 1]
  }
];

function createmathpropertymodes(){
  let properties = {};
  for(let property of mathpropertydefinitions){
    properties[property.name] = {
      id: "property-" + property.name.replaceAll(" ", "-"),
      name: property.name,
      property: property,
      template: "template1equation",
      addproblem: addmathproperty,
      ontype: mathpropertytype,
      getanswer: property.answer,
      validate: mathpropertyvalidate,
      answerText: mathpropertyanswertext,
      speechText: problem => mathpropertyspeech(property, problem),
      submitOnEnter: true,
      inputPlaceholder: "Missing number",
      inputHint: property.title + ": " + property.rule + ". Fill in ? and press Enter. Fractions such as 1/5 are accepted.",
      settings: {
        preset: "easy",
        presets: {
          easy: { range1: [1, 9] },
          medium: { range1: [1, 25] },
          hard: { range1: [1, 99] },
          custom: {}
        },
        range1: [1, 9]
      },
      settingsgui: {
        range1: null, doneinit: false,
        init: mathpropertyinitsettings,
        setpreset: mathpropertysetpreset,
        matchpreset: matchpreset
      }
    };
  }
  return properties;
}

function mathpropertyrange(range){
  function bound(value, fallback){
    let number = Number(value);
    return Number.isFinite(number) ? Math.min(999, Math.max(1, Math.floor(number))) : fallback;
  }
  return [bound(range[0], 1), bound(range[1], 9)].sort((a, b) => a - b);
}

function mathpropertyinitsettings(self, changegui=true){
  self.settings.range1 = mathpropertyrange(self.settings.range1);
  basicpresetyear(self, "Example numbers (1 to 999)", changegui);
  let range = self.settingsgui.range1;
  for(let i = 1; i <= 2; i++){
    range[i].setAttribute("inputmode", "numeric");
    range[i].setAttribute("aria-label", i == 1 ? "Minimum example number" : "Maximum example number");
    range[i].onblur = () => {
      self.settings.range1 = mathpropertyrange([range[1].value, range[2].value]);
      range[1].value = self.settings.range1[0];
      range[2].value = self.settings.range1[1];
      self.settingsgui.matchpreset(self);
    };
  }
}

function mathpropertysetpreset(self, presetname){
  setpresetyear(self, presetname);
  if(modesettingopen == self.name) init();
}

function addmathproperty(main=false, self, name=self.name){
  let range = mathpropertyrange(self.settings.range1);
  let numbers = main ? [...self.property.warmup] : Array.from({ length: 3 }, () =>
    Math.floor(Math.random() * (range[1] - range[0] + 1)) + range[0]);
  problemlist.push([name, numbers]);
  if(recentduplicate()) return;

  let problem = document.createElement("p");
  problem.textContent = self.property.question(numbers);
  problem.classList.add("problem", "propertyproblem");
  if(main) problem.id = "mainproblem";
  document.getElementsByClassName("mainproblems")[0].appendChild(problem);
  return problem;
}

function mathpropertytype(){
  // Validate the full answer on Enter, without stripping invalid expression symbols.
}

function mathpropertyparse(input){
  let text = input.trim().replaceAll("−", "-");
  if(text.length == 0 || text.length > 64) return null;
  let fraction = text.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
  if(fraction){
    let denominator = BigInt(fraction[2]);
    return denominator == 0n ? null : [BigInt(fraction[1]), denominator];
  }
  if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  let sign = text.startsWith("-") ? -1n : 1n;
  let [whole, decimals=""] = text.replace(/^[+-]/, "").split(".");
  return [sign * BigInt((whole || "0") + decimals), 10n ** BigInt(decimals.length)];
}

function mathpropertyvalidate(answer, input){
  let parsed = mathpropertyparse(input);
  if(parsed == null || !Number.isSafeInteger(answer[0]) || !Number.isSafeInteger(answer[1]) || answer[1] == 0) return false;
  return BigInt(answer[0]) * parsed[1] == parsed[0] * BigInt(answer[1]);
}

function mathpropertyanswertext(answer){
  return answer[1] == 1 ? String(answer[0]) : answer[0] + "/" + answer[1];
}

function mathpropertyspeech(property, problem){
  return property.title + ". Find the missing number. " + property.question(problem)
    .replaceAll("?", " missing number ").replaceAll("×", " times ")
    .replaceAll("+", " plus ").replaceAll("=", " equals ")
    .replaceAll("(", " open parenthesis ").replaceAll(")", " close parenthesis ");
}

function initmathpropertyreference(){
  let rows = document.getElementById("mathpropertyrows");
  if(rows.children.length > 0) return;
  for(let property of mathpropertydefinitions){
    let row = document.createElement("tr");
    for(let [index, text] of [property.title, property.rule, property.example].entries()){
      let cell = document.createElement("td");
      cell.textContent = text;
      if(index == 1) cell.classList.add("propertyrule");
      row.appendChild(cell);
    }
    let action = document.createElement("td");
    let button = document.createElement("button");
    button.textContent = "Practice";
    button.classList.add("zulubutton", "propertypracticebutton");
    button.setAttribute("aria-label", "Practice " + property.name);
    button.onclick = () => practiceproperties(property.name);
    action.appendChild(button);
    row.appendChild(action);
    rows.appendChild(row);
  }
}

function practiceproperties(name=null){
  currentmode = name == null ? mathpropertydefinitions.map(property => property.name) : [name];
  for(let [mode, button] of Object.entries(buttonelems)){
    button.classList.toggle("modeselected", currentmode.includes(mode));
  }
  currenttemplate = "template1equation";
  setmodename();
  switchtab("flashproblems");
  init();
}
