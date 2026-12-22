let multpreset = {
  id: "multequation",
  diffs: [0,1,2],
  template: "template1equation",
  addproblem: addmult,
  ontype: multtype,
  getanswer: multanswer,
  validate: multvalidate,
  speechText: multspeech,
  name: "multiplication",
  settings: {
    preset: "easy",
    presets:{
      "easy":{
        range1: [1,9],
        range2: [1,9],
        range3: []
      },
      "medium":{
        range1: [10,99],
        range2: [10,99],
        range3: []
      },
      "hard":{
        range1: [100,999],
        range2: [100,999],
        range3: []
      },
      "custom":{}
    },
    range1: [1,9],
    range2: [1,9],
    range3: []
  },
  settingsgui: {

    range1: null,
    range2: null,
    doneinit: false,
    init: basicpresetgen("Number Range 1", "Number Range 2", "Variable Range"),
    setpreset: setpreset,
    matchpreset: matchpreset,

  }

}


function createtimestablemodes(){
  let tables = {};

  for(let number = 11; number <= 25; number++){
    let name = number + " times table";
    tables[name] = {
      id: "timestable" + number,
      name: name,
      tableNumber: number,
      template: "template1equation",
      addproblem: addtimestable,
      ontype: multtype,
      getanswer: timestableanswer,
      validate: multvalidate,
      speechText: timestablespeech,
      get inputHint(){
        let { limit, operation } = timestableoptions(this);
        let range = operation == "division"
          ? number + " ÷ " + number + " through " + (number * limit) + " ÷ " + number + " (answers 1–" + limit + ")"
          : number + " × 1 through " + number + " × " + limit;
        return "Practice " + range + ". Change range or operation with the gear beside this table.";
      },
      settings: {
        range1: [number, number],
        range2: [1, 25],
        range3: [],
        operation: "multiplication"
      },
      settingsgui: {
        init: timestableinitsettings
      }
    };
  }

  return tables;
}

function timestableoptions(self){
  return {
    limit: Number(self.settings.range2?.[1]) === 10 ? 10 : 25,
    operation: self.settings.operation === "division" ? "division" : "multiplication"
  };
}

function timestableinitsettings(self){
  let { limit, operation } = timestableoptions(self);
  self.settings.range1 = [self.tableNumber, self.tableNumber];
  self.settings.range2 = [1, limit];
  self.settings.range3 = [];
  self.settings.operation = operation;

  document.getElementById("modesettingsbutton").children[0].textContent = self.name;
  let panel = document.createElement("div");
  panel.classList.add("timestablesettings");
  let description = document.createElement("p");
  description.classList.add("timestabledescription");
  description.setAttribute("aria-live", "polite");
  description.textContent = self.inputHint;

  function choices(title, key, options, selected){
    let group = document.createElement("fieldset");
    let legend = document.createElement("legend");
    legend.textContent = title;
    group.appendChild(legend);
    for(let [value, text] of options){
      let label = document.createElement("label");
      label.classList.add("radiolabel");
      let radio = document.createElement("input");
      radio.type = "radio";
      radio.name = self.id + "-" + key;
      radio.value = value;
      radio.checked = value === selected;
      radio.classList.add("radiosetting");
      radio.onchange = () => {
        if(!radio.checked) return;
        if(key == "range") self.settings.range2 = [1, value];
        else self.settings.operation = value;
        description.textContent = self.inputHint;
        savedifficulty();
        if(currentmode.includes(self.name) && currenttemplate == self.template) restarttest(false);
      };
      let caption = document.createElement("span");
      caption.textContent = text;
      label.appendChild(radio);
      label.appendChild(caption);
      group.appendChild(label);
    }
    panel.appendChild(group);
  }

  choices("Range", "range", [[10, "×10 (1–10)"], [25, "×25 (1–25)"]], limit);
  choices("Operation", "operation", [["multiplication", "Multiplication (×)"], ["division", "Division (÷)"]], operation);
  panel.appendChild(description);
  document.getElementById("modesettingssection").appendChild(panel);
}

function addtimestable(main=false, self, name=self.name){
  let { limit, operation } = timestableoptions(self);
  let factor = main ? 1 : Math.floor(Math.random() * limit) + 1;
  let numbers = operation == "division"
    ? [self.tableNumber * factor, self.tableNumber, "division"]
    : [self.tableNumber, factor];
  problemlist.push([name, numbers]);
  if(recentduplicate()) return;

  let problem = document.createElement("p");
  problem.innerHTML = numbers[0] + (operation == "division" ? "÷" : "×") + numbers[1] + " =";
  problem.classList.add("problem");
  if(main) problem.id = "mainproblem";
  document.getElementsByClassName("mainproblems")[0].appendChild(problem);
  return problem;
}

function timestableanswer(problem){
  return problem[2] == "division" ? problem[0] / problem[1] : multanswer(problem);
}

function timestablespeech(problem){
  return problem[2] == "division" ? problem[0] + " divided by " + problem[1] : multspeech(problem);
}

function addmult(main=false,self=multpreset,name=null){

  let num1 = Math.floor(Math.random() * (self.settings.range1[1] - self.settings.range1[0] + 1)) + self.settings.range1[0];
  let num2 = Math.floor(Math.random() * (self.settings.range2[1] - self.settings.range2[0] + 1)) + self.settings.range2[0];

  if(self.settings.range3 != undefined && self.settings.range3.length != 0){

    let range = self.settings.range3;

    let val = Math.floor( Math.floor( Math.random() * range.length ) / 4 ) * 4;

    num1 = Math.floor(Math.random() * (range[val+1] - range[val] + 1)) + range[val];
    num2 = Math.floor(Math.random() * (range[val+3] - range[val+2] + 1)) + range[val+2];

  }

  if(main == false) problemlist.push([name, [num1,num2]]);
  else{
     let starter = self.startingProblem || [0, 0];
     num1 = starter[0];
     num2 = starter[1];
     problemlist.push([name, [num1,num2]]);
  }

  if(recentduplicate()) return;


  let problem = document.createElement("p");
  problem.innerHTML = num1 + "×" + num2 + " " + "="
  problem.classList.add("problem");
  if(main) problem.id = "mainproblem"

  let problems = document.getElementsByClassName("mainproblems")[0];
  problems.appendChild(problem);

  return problem;

}

function multspeech(problem){

  return (problem[0] < 0 ? "negative " : "") + Math.abs(problem[0]) + " times " + (problem[1] < 0 ? "negative " : "") + Math.abs(problem[1]);

}

function multtype(e){

  let input = document.getElementsByClassName("maininput")[0];

  let nonums = "";
  let nums = "-0123456789"

  for(var i = 0; i < input.value.length; i++){
    if(nums.indexOf(input.value[i]) == -1) continue;
    nonums += input.value[i];
  }

  input.value  = nonums;


}

function multanswer(problem){
    return problem[0]*problem[1];
}

function multvalidate(answer, inputnumber){
  return answer==parseInt(inputnumber);
}
