const reasoningStorageKey = "soromath.reasoning.v1";
const reasoningModuleTitles = {
  language: "Module 1 · Language translation", groups: "Module 2 · Interactive group selection",
  formula: "Module 3 · Formula selection", numerical: "Module 4 · Numerical application"
};
let reasoningStorageError = false;
function reasoningEmptyModule(){
  return { session: null, totals: { attempts: 0, correct: 0, timeMs: 0, completed: 0, bestStreak: 0 }, lastCompletedId: null };
}
function reasoningRead(){
  const data = { version: 1, active: "language", modules: Object.fromEntries(reasoningBank.kinds.map(kind => [kind, reasoningEmptyModule()])) };
  try{
    const saved = JSON.parse(localStorage.getItem(reasoningStorageKey));
    if(saved?.version !== 1) return data;
    if(reasoningBank.kinds.includes(saved.active)) data.active = saved.active;
    for(const kind of reasoningBank.kinds){
      const entry = saved.modules?.[kind];
      if(!entry) continue;
      const totals = entry.totals;
      if(totals && ["attempts", "correct", "completed", "bestStreak"].every(key => Number.isSafeInteger(totals[key]) && totals[key] >= 0) && Number.isFinite(totals.timeMs) && totals.timeMs >= 0 && totals.correct <= totals.attempts){
        data.modules[kind].totals = { ...totals };
      }
      data.modules[kind].session = reasoningSessions.restore(entry.session, kind);
      data.modules[kind].lastCompletedId = typeof entry.lastCompletedId === "string" ? entry.lastCompletedId : null;
    }
  }
  catch(error){ /* An absent or damaged save does not affect arithmetic history. */ }
  return data;
}
let reasoningData = reasoningRead();
let reasoningStartedAt = null;
let reasoningTabActive = false;

function reasoningCurrent(){ return reasoningData.modules[reasoningData.active]; }
function reasoningSave(){
  const modules = {};
  for(const kind of reasoningBank.kinds){
    const entry = reasoningData.modules[kind];
    modules[kind] = { ...entry, session: reasoningSessions.pack(entry.session) };
  }
  try{
    localStorage.setItem(reasoningStorageKey, JSON.stringify({ version: 1, active: reasoningData.active, modules }));
    reasoningStorageError = false;
  }
  catch(error){ reasoningStorageError = true; }
}
function reasoningPause(){
  const session = reasoningCurrent().session;
  if(reasoningStartedAt !== null && session && !reasoningSessions.revealed(session) && !reasoningSessions.finished(session)){
    session.elapsedMs += Math.max(0, performance.now() - reasoningStartedAt);
  }
  reasoningStartedAt = null;
}
function reasoningResume(){
  const session = reasoningCurrent().session;
  if(reasoningStartedAt === null && reasoningTabActive && !document.hidden && session && !reasoningSessions.revealed(session) && !reasoningSessions.finished(session)) reasoningStartedAt = performance.now();
}
function reasoningTabChanged(tab){
  reasoningPause();
  reasoningTabActive = tab === "reasoning";
  reasoningSave();
  reasoningResume();
}
function reasoningVisibility(){
  if(document.hidden){ reasoningPause(); reasoningSave(); }
  else reasoningResume();
}
document.addEventListener("visibilitychange", reasoningVisibility);
window.addEventListener("pagehide", () => { reasoningPause(); reasoningSave(); });

function reasoningOpen(){
  if(currenttab !== "reasoning"){
    restarttest(false);
    hidefinish();
  }
  if(!reasoningCurrent().session) reasoningCurrent().session = reasoningSessions.create(reasoningData.active);
  switchtab("reasoning");
  reasoningRender();
  reasoningResume();
  reasoningFocusCurrent();
}
function reasoningFocusCurrent(){
  const session = reasoningCurrent().session;
  document.getElementById(session && reasoningSessions.finished(session) ? "reasoningresulttitle" : "reasoningquestiontitle").focus();
}
function reasoningSelectModule(kind){
  if(!reasoningBank.kinds.includes(kind)) return;
  reasoningPause();
  reasoningData.active = kind;
  if(!reasoningCurrent().session) reasoningCurrent().session = reasoningSessions.create(kind);
  reasoningSave();
  reasoningRender();
  reasoningResume();
  reasoningFocusCurrent();
}
function reasoningNewSession(){
  reasoningPause();
  reasoningCurrent().session = reasoningSessions.create(reasoningData.active);
  reasoningSave();
  reasoningRender();
  reasoningResume();
  reasoningFocusCurrent();
}
function reasoningChoose(value){
  const session = reasoningCurrent().session;
  if(!session || reasoningSessions.revealed(session) || reasoningSessions.finished(session)) return;
  session.selected = value;
  document.getElementById("reasoningcheck").disabled = !reasoningBank.validSelection(session.questions[session.index], value);
  reasoningSave();
}
function reasoningCheck(event){
  if(event) event.preventDefault();
  const entry = reasoningCurrent();
  const session = entry.session;
  if(!session || reasoningSessions.revealed(session) || reasoningSessions.finished(session)) return false;
  if(!reasoningBank.validSelection(session.questions[session.index], session.selected)) return false;
  reasoningPause();
  const response = reasoningSessions.submit(session, session.selected, session.elapsedMs);
  if(!response){ reasoningResume(); return false; }
  const metrics = reasoningSessions.metrics(session);
  entry.totals.attempts++;
  entry.totals.correct += Number(response.correct);
  entry.totals.timeMs += response.ms;
  entry.totals.bestStreak = Math.max(entry.totals.bestStreak, metrics.bestStreak);
  if(session.responses.length === 20 && entry.lastCompletedId !== session.id){
    entry.totals.completed++;
    entry.lastCompletedId = session.id;
  }
  reasoningSave();
  reasoningRender();
  document.getElementById("reasoningfeedbacktitle").focus();
  return false;
}
function reasoningNext(){
  const session = reasoningCurrent().session;
  if(!session || !reasoningSessions.next(session)) return;
  reasoningSave();
  reasoningRender();
  reasoningResume();
  document.getElementById(reasoningSessions.finished(session) ? "reasoningresulttitle" : "reasoningquestiontitle").focus();
}
function reasoningAnswerText(question, selected){
  if(question.kind === "groups") return reasoningBank.selectedNames(selected, question.context).join(", ") || "No groups";
  if(question.kind === "numerical") return selected + " employees";
  return String.fromCharCode(65 + selected) + ": " + question.choices[selected].label;
}

function reasoningTruthTables(question, selected, expanded){
  const panel = document.createElement("details");
  panel.classList.add("reasoning-truth");
  panel.open = expanded;
  function add(parent, tag, text){
    const child = document.createElement(tag);
    if(text !== undefined) child.textContent = text;
    parent.appendChild(child);
    return child;
  }
  add(panel, "summary", "Truth tables for all four choices");
  const count = question.scope === "count";
  const inputs = count ? [[0], [1], [2]] : [["Yes","No"], ["No","Yes"], ["Yes","Yes"], ["No","No"]];
  const headers = count ? ["x (" + question.measure + ")"] : ["A", "B"];
  const key = count ? "x counts " + question.measure + " qualifications." :
    "A = " + question.context.a + ". B = " + question.context.b + ". Yes means held.";
  add(panel, "p", key + " Compare the statement with each choice. Rows marked ≠ show where they disagree.");
  const grid = add(panel, "div");
  grid.classList.add("reasoning-truth-grid");
  question.choices.forEach((choice, index) => {
    const table = add(grid, "table");
    const correct = index === question.answerIndex;
    add(table, "caption", reasoningAnswerText(question, index) +
      (index === selected ? " · Your answer" : "") + (correct ? " · Correct" : ""));
    if(correct) table.classList.add("matches");
    const heading = add(add(table, "thead"), "tr");
    for(const title of [...headers, "Statement", "Choice"]){
      add(heading, "th", title).setAttribute("scope", "col");
    }
    const body = add(table, "tbody");
    inputs.forEach((values, i) => {
      const row = add(body, "tr");
      const expected = Boolean(question.correctMask & (1 << i));
      const actual = Boolean(choice.mask & (1 << i));
      for(const value of values) add(row, "td", String(value));
      add(row, "td", expected ? "True" : "False");
      add(row, "td", (expected !== actual ? "≠ " : "") + (actual ? "True" : "False"));
      if(expected !== actual) row.classList.add("differs");
    });
  });
  return panel;
}

function reasoningCountTable(target, question){
  target.innerHTML = "";
  if(!question.numbers) return;
  const table = document.createElement("table");
  table.classList.add("reasoning-data-table");
  const caption = document.createElement("caption");
  caption.textContent = "Employee qualification totals";
  table.appendChild(caption);
  const head = document.createElement("thead");
  const heading = document.createElement("tr");
  for(const title of ["Category", "Employees"]){
    const cell = document.createElement("th"); cell.setAttribute("scope", "col"); cell.textContent = title; heading.appendChild(cell);
  }
  head.appendChild(heading); table.appendChild(head);
  const body = document.createElement("tbody");
  for(const [title, value] of [["Total (T)", question.numbers.total], [question.context.a + " (A)", question.numbers.a], [question.context.b + " (B)", question.numbers.b], ["Both (I)", question.numbers.both]]){
    const row = document.createElement("tr");
    const label = document.createElement("th"); label.setAttribute("scope", "row"); label.textContent = title;
    const cell = document.createElement("td"); cell.textContent = String(value);
    row.appendChild(label); row.appendChild(cell); body.appendChild(row);
  }
  table.appendChild(body); target.appendChild(table);
}

function reasoningVenn(question, selected){
  const target = document.getElementById("reasoningvenn");
  target.innerHTML = "";
  const ns = "http://www.w3.org/2000/svg";
  function svg(tag, attributes={}, text=null){
    const element = document.createElementNS(ns, tag);
    for(const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    if(text !== null) element.textContent = text;
    return element;
  }
  const image = svg("svg", { viewBox: "0 0 600 330", role: "img", "aria-label": "Venn diagram. A is " + question.context.a + "; B is " + question.context.b + ". Correct groups: " + reasoningBank.selectedNames(question.correctMask, question.context).join(", ") });
  const defs = svg("defs");
  const circleA = { cx: 240, cy: 150, r: 100 };
  const circleB = { cx: 360, cy: 150, r: 100 };
  for(const [id, first, second] of [["a", circleA, circleB], ["b", circleB, circleA]]){
    const mask = svg("mask", { id: "reasoning-mask-" + id, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: 600, height: 330 });
    mask.appendChild(svg("circle", { ...first, fill: "white" }));
    mask.appendChild(svg("circle", { ...second, fill: "black" }));
    defs.appendChild(mask);
  }
  const outside = svg("mask", { id: "reasoning-mask-neither", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: 600, height: 330 });
  outside.appendChild(svg("rect", { x: 20, y: 25, width: 560, height: 290, fill: "white" }));
  outside.appendChild(svg("circle", { ...circleA, fill: "black" }));
  outside.appendChild(svg("circle", { ...circleB, fill: "black" }));
  defs.appendChild(outside);
  const intersection = svg("clipPath", { id: "reasoning-clip-a" });
  intersection.appendChild(svg("circle", circleA));
  defs.appendChild(intersection);
  image.appendChild(defs);
  const shapes = [
    svg("circle", { ...circleA, mask: "url(#reasoning-mask-a)" }),
    svg("circle", { ...circleB, mask: "url(#reasoning-mask-b)" }),
    svg("circle", { ...circleB, "clip-path": "url(#reasoning-clip-a)" }),
    svg("rect", { x: 20, y: 25, width: 560, height: 290, mask: "url(#reasoning-mask-neither)" })
  ];
  const names = ["A only", "B only", "Both", "Neither"];
  const positions = [[200, 145], [400, 145], [300, 145], [300, 278]];
  const statuses = [];
  for(let index = 0; index < 4; index++){
    const expected = Boolean(question.correctMask & (1 << index));
    const chosen = Boolean(selected & (1 << index));
    const status = expected ? chosen ? "correct" : "missed" : chosen ? "extra" : "neutral";
    statuses.push(status);
    shapes[index].setAttribute("class", "reasoning-region " + status);
    image.appendChild(shapes[index]);
  }
  image.appendChild(svg("rect", { x: 20, y: 25, width: 560, height: 290, rx: 12, class: "reasoning-outline" }));
  image.appendChild(svg("circle", { ...circleA, class: "reasoning-outline" }));
  image.appendChild(svg("circle", { ...circleB, class: "reasoning-outline" }));
  for(let index = 0; index < 4; index++){
    const [x, y] = positions[index];
    image.appendChild(svg("text", { x, y, "text-anchor": "middle", class: "reasoning-venn-label" }, names[index]));
    image.appendChild(svg("text", { x, y: y + 24, "text-anchor": "middle", class: "reasoning-venn-symbol" }, { correct: "✓", missed: "!", extra: "×", neutral: "—" }[statuses[index]]));
  }
  target.appendChild(image);
}

function reasoningRender(){
  const root = document.getElementById("reasoning");
  if(!root) return;
  const kind = reasoningData.active;
  const entry = reasoningCurrent();
  const session = entry.session;
  for(const module of reasoningBank.kinds) document.getElementById("reasoningmodule-" + module).setAttribute("aria-pressed", String(module === kind));
  document.getElementById("reasoningmoduletitle").textContent = reasoningModuleTitles[kind];
  document.getElementById("reasoningstoragewarning").style.display = reasoningStorageError ? "" : "none";
  const totals = entry.totals;
  document.getElementById("reasoninglifetime").textContent = "Saved for this module: " + totals.completed + " completed sessions · " + totals.correct + "/" + totals.attempts + " answers correct · best streak " + totals.bestStreak;
  document.getElementById("reasoningwelcome").style.display = session ? "none" : "";
  document.getElementById("reasoningexercise").style.display = session && !reasoningSessions.finished(session) ? "" : "none";
  document.getElementById("reasoningresults").style.display = session && reasoningSessions.finished(session) ? "" : "none";
  if(!session) return;
  const metrics = reasoningSessions.metrics(session);
  document.getElementById("reasoningaccuracy").textContent = metrics.accuracy === null ? "—" : Math.round(metrics.accuracy) + "%";
  document.getElementById("reasoningaverage").textContent = metrics.averageMs === null ? "—" : (metrics.averageMs / 1000).toFixed(1) + "s";
  document.getElementById("reasoningstreak").textContent = String(metrics.streak);
  if(reasoningSessions.finished(session)){
    document.getElementById("reasoningresultsummary").textContent = metrics.correct + " / 20 correct · " + Math.round(metrics.accuracy) + "% accuracy · " + (metrics.averageMs / 1000).toFixed(1) + "s average · best streak " + metrics.bestStreak;
    const review = document.getElementById("reasoningreviewitems");
    review.innerHTML = "";
    session.responses.forEach((response, index) => {
      if(response.correct) return;
      const question = session.questions[index];
      const item = document.createElement("li");
      if(question.numbers){
        const data = document.createElement("div"); reasoningCountTable(data, question); item.appendChild(data);
      }
      for(const text of [question.prompt, question.definition, "Your answer: " + reasoningAnswerText(question, response.selected), "Correct answer: " + reasoningAnswerText(question, reasoningBank.answer(question)), question.explanation]){
        const paragraph = document.createElement("p"); paragraph.textContent = text; item.appendChild(paragraph);
      }
      if(kind === "language") item.appendChild(reasoningTruthTables(question, response.selected, false));
      review.appendChild(item);
    });
    document.getElementById("reasoningreview").style.display = review.children.length ? "" : "none";
    return;
  }
  const question = session.questions[session.index];
  const revealed = reasoningSessions.revealed(session);
  const truth = document.getElementById("reasoningtruth");
  truth.innerHTML = "";
  if(revealed && kind === "language") truth.appendChild(reasoningTruthTables(question, session.selected, true));
  document.getElementById("reasoningquestiontitle").textContent = "Question " + (session.index + 1) + " of 20";
  document.getElementById("reasoningcategory").textContent = question.category;
  document.getElementById("reasoningcontext").textContent = "Two qualifications: A = " + question.context.a + "; B = " + question.context.b + ". Only these two count.";
  reasoningCountTable(document.getElementById("reasoningdata"), question);
  document.getElementById("reasoningprompt").textContent = question.prompt;
  document.getElementById("reasoningdefinition").textContent = kind === "groups" ? "Select every matching group. Each button is independent." : question.definition;
  document.getElementById("reasoningchoicelegend").textContent = { language: "Choose one translation", groups: "Choose all matching groups", formula: "Choose the appropriate formula", numerical: "Calculate the number of employees" }[kind];
  const numeric = document.getElementById("reasoningnumericanswer");
  document.getElementById("reasoningnumericwrap").style.display = kind === "numerical" ? "" : "none";
  numeric.disabled = kind !== "numerical" || revealed;
  numeric.value = kind === "numerical" ? String(session.selected) : "";
  const options = document.getElementById("reasoningchoices");
  options.innerHTML = "";
  options.style.display = kind === "numerical" ? "none" : "";
  const labels = kind === "groups" ? reasoningBank.groupNames(question.context) : question.choices.map((choice, index) => String.fromCharCode(65 + index) + " · " + choice.label);
  labels.forEach((text, index) => {
    const label = document.createElement("label"); label.classList.add("reasoning-choice");
    const input = document.createElement("input"); input.type = kind === "groups" ? "checkbox" : "radio";
    input.name = "reasoning-answer"; input.value = String(index);
    input.checked = kind === "groups" ? Boolean(session.selected & (1 << index)) : session.selected === index;
    input.disabled = revealed;
    input.onchange = () => reasoningChoose(kind === "groups" ? input.checked ? session.selected | (1 << index) : session.selected & ~(1 << index) : index);
    const caption = document.createElement("span"); caption.textContent = text;
    label.appendChild(input); label.appendChild(caption);
    if(revealed){
      const expected = kind === "groups" ? Boolean(question.correctMask & (1 << index)) : question.answerIndex === index;
      const selected = kind === "groups" ? Boolean(session.selected & (1 << index)) : session.selected === index;
      if(expected || selected){
        const status = expected ? selected ? "correct" : "missed" : "extra";
        label.classList.add(status);
        const note = document.createElement("small"); note.textContent = { correct: "✓ Correct", missed: "! Correct answer missed", extra: "× Incorrect selection" }[status]; label.appendChild(note);
      }
    }
    options.appendChild(label);
  });
  document.getElementById("reasoningcheck").style.display = revealed ? "none" : "";
  document.getElementById("reasoningcheck").disabled = !reasoningBank.validSelection(question, session.selected);
  document.getElementById("reasoningnext").style.display = revealed ? "" : "none";
  document.getElementById("reasoningnext").textContent = session.index === 19 ? "See session results" : "Next question";
  document.getElementById("reasoningfeedback").style.display = revealed ? "" : "none";
  document.getElementById("reasoningvennwrap").style.display = revealed && kind === "groups" ? "" : "none";
  if(revealed){
    const response = session.responses[session.index];
    document.getElementById("reasoningfeedbacktitle").textContent = response.correct ? "Correct" : "Not quite";
    document.getElementById("reasoningcorrectanswer").textContent = "Correct answer: " + reasoningAnswerText(question, reasoningBank.answer(question));
    document.getElementById("reasoningexplanation").textContent = question.explanation;
    document.getElementById("reasoninggroupcorrections").textContent = kind === "groups" ? "Missed groups: " + (reasoningBank.selectedNames(response.missed, question.context).join(", ") || "None") + ". Extra selections: " + (reasoningBank.selectedNames(response.extra, question.context).join(", ") || "None") + "." : "";
    if(kind === "groups") reasoningVenn(question, session.selected);
  }
}
function reasoningInit(){ reasoningRender(); }
