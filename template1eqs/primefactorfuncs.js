let primefactorpreset = {
  id: "primefactorequation",
  name: "prime factorization",
  template: "template1equation",
  addproblem: addprimefactor,
  ontype: primefactortype,
  getanswer: primefactoranswer,
  validate: primefactorvalidate,
  answerText: primefactoranswertext,
  speechText: primefactorspeech,
  submitOnEnter: true,
  inputPlaceholder: "e.g. 2^2*3",
  inputHint: "Enter prime factors in any order, e.g. 2*2*3 or 2^2*3. Press Enter to submit. For a prime number, enter the number itself.",
  settings: {
    preset: "easy",
    presets: {
      easy: { range1: [2, 100] },
      medium: { range1: [2, 1000] },
      hard: { range1: [2, 10000] },
      custom: {}
    },
    range1: [2, 100]
  },
  settingsgui: {
    range1: null,
    doneinit: false,
    init: primefactorinitsettings,
    setpreset: primefactorsetpreset,
    matchpreset: matchpreset
  }
};

function primefactorrange(range){
  function bound(value, fallback){
    let number = Number(value);
    if(!Number.isFinite(number)) return fallback;
    return Math.min(1000000, Math.max(2, Math.floor(number)));
  }

  return [bound(range[0], 2), bound(range[1], 100)].sort((a, b) => a - b);
}

function primefactorinitsettings(self, changegui=true){
  self.settings.range1 = primefactorrange(self.settings.range1);
  basicpresetyear(self, "Number Range (2 to 1,000,000)", changegui);

  let range = self.settingsgui.range1;
  for(let i = 1; i <= 2; i++){
    range[i].setAttribute("inputmode", "numeric");
    range[i].setAttribute("aria-label", i == 1 ? "Minimum number" : "Maximum number");
    range[i].onblur = () => {
      self.settings.range1 = primefactorrange([range[1].value, range[2].value]);
      range[1].value = self.settings.range1[0];
      range[2].value = self.settings.range1[1];
      self.settingsgui.matchpreset(self);
    };
  }
}

function primefactorsetpreset(self, presetname){
  setpresetyear(self, presetname);
  // Apply and save changes made inside this mode's settings panel immediately.
  if(modesettingopen == self.name) init();
}

function addprimefactor(main=false, self=primefactorpreset, name="prime factorization"){
  let range = primefactorrange(self.settings.range1);
  let number = main ? 12 : Math.floor(Math.random() * (range[1] - range[0] + 1)) + range[0];
  problemlist.push([name, [number]]);

  if(recentduplicate()) return;

  let problem = document.createElement("p");
  problem.textContent = number + " =";
  problem.classList.add("problem");
  if(main) problem.id = "mainproblem";
  document.getElementsByClassName("mainproblems")[0].appendChild(problem);
  return problem;
}

function primefactortype(){
  // Keep the expression intact so invalid symbols cannot turn into a valid answer.
}

function primefactoranswer(problem){
  let number = problem[0];
  let factors = [];
  if(!Number.isSafeInteger(number) || number < 2) return factors;

  for(let factor = 2; factor * factor <= number; factor++){
    while(number % factor == 0){
      factors.push(factor);
      number /= factor;
    }
  }
  if(number > 1) factors.push(number);
  return factors;
}

function primefactorvalidate(answer, inputnumber){
  if(answer.length == 0 || inputnumber.length > 256) return false;

  let terms = inputnumber.trim().split(/\s*[*xX×·]\s*/);
  let factors = [];
  for(let term of terms){
    let match = term.match(/^(\d+)(?:\s*\^\s*(\d+))?$/);
    if(match == null) return false;

    let factor = Number(match[1]);
    let exponent = match[2] == undefined ? 1 : Number(match[2]);
    if(!Number.isSafeInteger(factor) || !answer.includes(factor)) return false;
    if(!Number.isSafeInteger(exponent) || exponent < 1 || exponent > answer.length) return false;
    if(factors.length + exponent > answer.length) return false;
    for(let i = 0; i < exponent; i++) factors.push(factor);
  }

  factors.sort((a, b) => a - b);
  return factors.length == answer.length && factors.every((factor, i) => factor == answer[i]);
}

function primefactoranswertext(answer){
  return answer.join(" × ");
}

function primefactorspeech(problem){
  return "Prime factorization of " + problem[0];
}
