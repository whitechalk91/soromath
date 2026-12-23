const focusStorageKey = "soromath.problem-calculations.v1";
let focusProgress = focusStatistics.restore(localStorage.getItem(focusStorageKey));
let focusClock = null;
let focusDrill = null;
let focusSaveTimer = null;
let focusStorageError = false;

function focusSettings(mode){
  const settings = modes[mode].settings;
  const snapshot = {};
  for(const key of ["range1", "range2", "range3", "operation"]){
    if(settings[key] !== undefined) snapshot[key] = Array.isArray(settings[key]) ? [...settings[key]] : settings[key];
  }
  return snapshot;
}

function focusSection(mode, numbers){
  if(mode === "addition"){
    const settings = modes[mode].settings;
    if(JSON.stringify(settings.range1) === "[0,9]" && JSON.stringify(settings.range2) === "[0,9]" && !settings.range3?.length) return "Addition · easy";
  }
  if(/^\d+ times table$/.test(mode)){
    return numbers[2] === "division" ? null : "Multiplication tables";
  }
  if(mode === "multiplication" && numbers.every(number => number >= 1 && number <= 10)) return "Multiplication tables";
  if(mode === "division" && numbers[1] >= 1 && numbers[1] <= 10){
    const answer = numbers[0] / numbers[1];
    if(Number.isInteger(answer) && answer >= 1 && answer <= 10) return "Division tables 1–10";
  }
  if(mode === "exponents" && numbers[0] >= 1 && numbers[0] <= 25 && numbers[1] === 2) return "Squares 1–25";
  if(mode === "Nth Roots") return "Nth Roots";
  if(mode === "prime factorization") return "Prime factorization";
  return null;
}

function focusCaption(mode, numbers){
  if(mode === "addition") return numbers[0] + " + " + numbers[1] + " =";
  if(mode === "division" || numbers[2] === "division") return numbers[0] + " ÷ " + numbers[1] + " =";
  if(mode === "exponents") return numbers[0] + "² =";
  if(mode === "Nth Roots") return (numbers[0] === 2 ? "√" : numbers[0] === 3 ? "∛" : numbers[0] + "th root of ") + numbers[1] + " =";
  if(mode === "prime factorization") return numbers[0] + " =";
  return numbers[0] + " × " + numbers[1] + " =";
}

function focusSave(){
  if(focusSaveTimer !== null) clearTimeout(focusSaveTimer);
  focusSaveTimer = null;
  try{
    localStorage.setItem(focusStorageKey, JSON.stringify(focusProgress));
    focusStorageError = false;
  }
  catch(error){ focusStorageError = true; }
}

function focusScheduleSave(){
  if(focusSaveTimer !== null) return;
  focusSaveTimer = setTimeout(focusSave, 250);
}

function focusIsDrill(){ return focusDrill !== null; }

function focusResetClock(){ focusClock = null; }

function focusBeginSession(){
  focusClock = { at: performance.now(), hiddenAt: document.hidden ? performance.now() : null };
}

function focusRecordAnswer(mode, numbers, correct, timeout=false){
  if(!focusClock) return;
  const now = performance.now();
  if(focusClock.hiddenAt !== null) return;
  const elapsed = now - focusClock.at;
  focusClock.at = now;
  if(focusIsDrill() || voicemodeenabled) return;
  const section = focusSection(mode, numbers);
  if(!section) return;
  const canonical = [...numbers];
  if(mode === "addition" || mode === "multiplication") canonical.sort((a, b) => a - b);
  const answer = modes[mode].getanswer(canonical);
  if(typeof answer === "number" && !Number.isFinite(answer)) return;
  const answerText = template1answertext(mode, answer, canonical);
  focusStatistics.record(focusProgress, {
    mode, settings: focusSettings(mode), section, numbers: canonical,
    label: focusCaption(mode, canonical), answer: answerText,
    ms: elapsed, correct, now: Date.now(), timeout
  });
  focusScheduleSave();
}

function focusFinishSession(){
  // The last visible question in a timed session also consumed practice time.
  if(totaltime !== null && problemindex > 0 && problemlist[problemindex] && focusClock){
    const [mode, numbers] = problemlist[problemindex];
    focusRecordAnswer(mode, numbers, false, true);
  }
  focusResetClock();
  focusSave();
  focusRender();
  const summary = document.getElementById("focusfinishsummary");
  if(summary){
    const count = focusStatistics.rows(focusProgress, true).length;
    summary.textContent = focusIsDrill()
      ? "Targeted practice complete. Your problem list is reassessed after five regular attempts per calculation."
      : count ? count + " problem calculation" + (count === 1 ? "" : "s") + " ready for targeted practice." : "Regular attempts recorded. Each calculation is assessed in batches of five.";
  }
}

function focusVisibilityChanged(){
  if(focusClock){
    const now = performance.now();
    if(document.hidden && focusClock.hiddenAt === null) focusClock.hiddenAt = now;
    else if(!document.hidden && focusClock.hiddenAt !== null){
      focusClock.at += now - focusClock.hiddenAt;
      focusClock.hiddenAt = null;
    }
  }
  if(document.hidden) focusSave();
}

document.addEventListener("visibilitychange", focusVisibilityChanged);
window.addEventListener("pagehide", focusSave);

function focusStartDrill(items=null){
  const rows = items || focusStatistics.rows(focusProgress, true);
  const available = rows.filter(row => modes[row.group.mode] && focusSection(row.group.mode, row.fact.numbers));
  if(!available.length) return;
  focusDrill = available.map(row => ({ mode: row.group.mode, numbers: [...row.fact.numbers], label: row.fact.label }));
  hidefinish();
  document.getElementById("focuspracticebanner").style.display = "";
  document.getElementById("focuspracticelabel").textContent = "Targeted practice · " + focusDrill.length + " problem calculation" + (focusDrill.length === 1 ? "" : "s");
  settemplate("template1equation");
  switchtab("flashproblems");
  restarttest();
}

function focusStopDrill(restart=true){
  if(!focusIsDrill()) return;
  focusDrill = null;
  document.getElementById("focuspracticebanner").style.display = "none";
  if(restart){ hidefinish(); restarttest(); }
}

function focusInputHint(mode){
  return mode.submitOnEnter ? mode.inputHint : "Targeted practice from your problem calculations. Return to regular practice for the next five-attempt review.";
}

function focusDrillModes(){
  return focusDrill ? [...new Set(focusDrill.map(item => item.mode))] : [];
}

function focusAddProblem(main=false){
  const item = focusDrill[Math.floor(Math.random() * focusDrill.length)];
  problemlist.push([item.mode, [...item.numbers]]);
  if(recentduplicate()) return;
  const problem = document.createElement("p");
  problem.classList.add("problem");
  problem.textContent = item.label;
  if(item.mode === "Nth Roots" || item.mode === "exponents"){
    problem.classList.add(item.mode === "Nth Roots" ? "rootproblem" : "powerproblem");
    if(typeof katex !== "undefined"){
      const formula = item.mode === "Nth Roots"
        ? "\\sqrt[" + item.numbers[0] + "]{" + item.numbers[1] + "}="
        : item.numbers[0] + "^{" + item.numbers[1] + "}=";
      katex.render(formula, problem, { throwOnError: false });
    }
  }
  if(main) problem.id = "mainproblem";
  document.getElementsByClassName("mainproblems")[0].appendChild(problem);
  return problem;
}

function focusSelectRegular(names, changes={}){
  focusStopDrill(false);
  for(const name of names){
    if(!changes[name]) continue;
    Object.assign(modes[name].settings, changes[name]);
    if(modes[name].settings.presets){
      const settings = modes[name].settings;
      settings.preset = Object.keys(settings.presets).find(preset => preset !== "custom" &&
        Object.keys(settings.presets[preset]).every(key => key === "button" || JSON.stringify(settings[key]) === JSON.stringify(settings.presets[preset][key]))
      ) || "custom";
      if(buttonelems[name]) buttonelems[name].children[0].textContent = name + " (" + settings.preset + ")";
    }
  }
  currentmode = names;
  for(const name of Object.keys(buttonelems)) buttonelems[name].classList.toggle("modeselected", names.includes(name));
  setmodename();
  hidefinish();
  settemplate("template1equation");
  switchtab("flashproblems");
  restarttest();
}

function focusRegularSections(){
  const tables = Object.keys(modes).filter(name => /^\d+ times table$/.test(name));
  const multiplicationChanges = Object.fromEntries(tables.map(name => [name, { operation: "multiplication" }]));
  return [
    { label: "Addition · easy", names: ["addition"], changes: { addition: { range1: [0, 9], range2: [0, 9], range3: [] } } },
    { label: "Multiplication tables 1–25", names: tables, changes: multiplicationChanges },
    { label: "Division tables 1–10", names: ["division"], changes: { division: { range1: [1, 10], range2: [1, 10], range3: [] } } },
    { label: "Squares 1–25", names: ["exponents"], changes: { exponents: { range1: [1, 25], range2: [2, 2], range3: [] } } },
    { label: "Nth Roots", names: ["Nth Roots"] },
    { label: "Prime factorization", names: ["prime factorization"] },
    { label: "12 times table", names: ["12 times table"], changes: { "12 times table": { operation: "multiplication" } } }
  ];
}

function focusRender(){
  const tbody = document.getElementById("focuscalculationrows");
  if(!tbody) return;
  tbody.innerHTML = "";
  const allRows = focusStatistics.rows(focusProgress);
  const filter = document.getElementById("focuslistfilter").value;
  const rows = filter === "all" ? allRows : allRows.filter(row => row.flagged);
  const flagged = allRows.filter(row => row.flagged).length;
  const waiting = allRows.filter(row => !row.fact.assessment).length;
  document.getElementById("focusprogresssummary").textContent = allRows.length
    ? flagged + " problem calculation" + (flagged === 1 ? "" : "s") + " · " + waiting + " collecting their first five attempts"
    : "Start regular practice below. Each calculation is assessed after five regular attempts. Tracking starts with new answers.";
  document.getElementById("focuspracticeall").disabled = flagged === 0;
  document.getElementById("focusempty").style.display = rows.length ? "none" : "";
  document.getElementById("focusempty").textContent = allRows.length && filter !== "all"
    ? "No problem calculations identified yet. Choose All tracked calculations to see your progress toward each review."
    : "Your new regular practice answers will appear here.";
  document.getElementById("focusstoragewarning").style.display = focusStorageError ? "" : "none";
  document.getElementById("focussensitivity").value = String(focusProgress.sensitivity);

  function cell(row, text){
    const td = document.createElement("td");
    td.textContent = text;
    row.appendChild(td);
    return td;
  }
  function seconds(value){ return (value / 1000).toFixed(2) + "s"; }
  for(const item of rows){
    const { fact, group } = item;
    const assessed = fact.assessment;
    const row = document.createElement("tr");
    cell(row, fact.label);
    cell(row, group.label);
    cell(row, assessed ? seconds(assessed.mean) : "—");
    cell(row, assessed?.baseline ? seconds(assessed.baseline.mean) : "Building baseline");
    cell(row, assessed ? (5 - assessed.wrong) + "/5" : "—");
    const reasons = [];
    if(assessed?.slow) reasons.push("Slow · ~" + seconds(assessed.extraMs) + " extra per 5 answers");
    if(assessed?.mistakes) reasons.push("Repeated mistakes or timeouts");
    cell(row, reasons.join("; ") || (assessed ? assessed.baseline ? "On track" : "Building baseline" : "Collecting attempts"));
    cell(row, fact.total + " total · " + fact.pending.length + "/5 " + (assessed ? "toward next review" : "toward first review"));
    const action = cell(row, "");
    const practice = document.createElement("button");
    practice.classList.add("zulubutton", "focusaction");
    practice.textContent = "Practice";
    practice.setAttribute("aria-label", "Practice " + group.label + ": " + fact.label);
    practice.onclick = () => focusStartDrill([item]);
    action.appendChild(practice);
    tbody.appendChild(row);
  }
}

function focusOpen(){
  focusRender();
  switchtab("focustraining");
}

function focusChangeSensitivity(value){
  focusStatistics.setSensitivity(focusProgress, Number(value));
  focusSave();
  focusRender();
}

function focusInit(){
  const sections = document.getElementById("focusregularsections");
  if(sections && sections.children.length === 0){
    for(const section of focusRegularSections()){
      const button = document.createElement("button");
      button.classList.add("zulubutton", "focusaction");
      button.textContent = section.label;
      button.onclick = () => focusSelectRegular(section.names, section.changes);
      sections.appendChild(button);
    }
  }
  focusRender();
}
