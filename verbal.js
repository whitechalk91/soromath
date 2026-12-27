const verbalStorageKey="soromath.verbal-academy.v1";
let verbalData=verbalCore.fresh(),verbalStorageError=false,verbalActive=false,verbalStartedAt=null;
try{verbalData=verbalCore.read(JSON.parse(localStorage.getItem(verbalStorageKey)));}catch(error){/* An invalid academy save does not affect other training. */}
function verbalPracticeStage(entry){return entry.session&&!verbalCore.finished(entry.session)?entry.session.stage:verbalCore.recommended(entry);}
let verbalSelectedStage=verbalPracticeStage(verbalData.modules[verbalData.active]);
const verbalEntry=()=>verbalData.modules[verbalData.active];
const verbalElement=id=>document.getElementById(id);
function verbalNode(tag,text=null,className=null){
  const node=document.createElement(tag); if(text!==null) node.textContent=text; if(className) node.classList.add(className); return node;
}
function verbalSave(){
  try{localStorage.setItem(verbalStorageKey,JSON.stringify(verbalCore.serialize(verbalData)));verbalStorageError=false;}
  catch(error){verbalStorageError=true;}
}
function verbalPause(){
  const session=verbalEntry().session;
  if(verbalStartedAt!==null&&session&&!verbalCore.finished(session)&&!verbalCore.revealed(session)) session.elapsedMs+=Math.max(0,performance.now()-verbalStartedAt);
  verbalStartedAt=null;
}
function verbalResume(){
  const session=verbalEntry().session;
  if(verbalStartedAt===null&&verbalActive&&!document.hidden&&session&&!verbalCore.finished(session)&&!verbalCore.revealed(session)) verbalStartedAt=performance.now();
}
function verbalTabChanged(tab){verbalPause();verbalActive=tab==="verbalacademy";verbalSave();verbalResume();}
document.addEventListener("visibilitychange",()=>{if(document.hidden){verbalPause();verbalSave();}else verbalResume();});
window.addEventListener("pagehide",()=>{verbalPause();verbalSave();});
function verbalOpen(){
  if(currenttab!=="verbalacademy"){restarttest(false);hidefinish();}
  switchtab("verbalacademy");verbalRender();verbalResume();verbalElement("verbalmoduletitle").focus();
}
function verbalSelectModule(id){
  if(!verbalBank.modules.some(module=>module.id===id)) return;
  verbalPause();verbalData.active=id;
  verbalSelectedStage=verbalPracticeStage(verbalEntry());
  verbalSave();verbalRender();verbalResume();verbalElement("verballesson").open=!verbalEntry().session;verbalElement("verbalmoduletitle").focus();
}
function verbalSetStage(value){if([1,2,3].includes(Number(value))){verbalSelectedStage=Number(value);verbalRenderStart();}}
function verbalStart(){
  verbalPause();verbalEntry().session=verbalCore.create(verbalData.active,verbalSelectedStage);
  verbalSave();verbalRender();verbalElement("verballesson").open=false;verbalResume();verbalElement("verbalquestiontitle").focus();
}
function verbalChoose(value){
  const session=verbalEntry().session;
  if(!session||verbalCore.finished(session)||verbalCore.revealed(session)||!verbalBank.valid(session.questions[session.index],value)) return;
  session.selected=value;verbalElement("verbalcheck").disabled=false;verbalSave();
}
function verbalCheck(event){
  if(event) event.preventDefault();
  const entry=verbalEntry(),session=entry.session;
  if(!session||verbalCore.finished(session)||verbalCore.revealed(session)) return false;
  verbalPause();const response=verbalCore.submit(session,session.selected,session.elapsedMs);
  if(!response){verbalResume();return false;}
  verbalCore.record(entry,session,response);verbalSave();verbalRender();verbalElement("verbalfeedbacktitle").focus();return false;
}
function verbalNext(){
  const session=verbalEntry().session;if(!session||!verbalCore.next(session)) return;
  if(verbalCore.finished(session)) verbalSelectedStage=verbalCore.recommended(verbalEntry());
  verbalSave();verbalRender();verbalResume();verbalElement(verbalCore.finished(session)?"verbalresulttitle":"verbalquestiontitle").focus();
}
function verbalAnswerText(q,selected){
  if(q.kind==="groups") return ["A","B","C","D"].filter((_,i)=>selected&(1<<i)).join(", ")||"No people";
  return String.fromCharCode(65+selected)+": "+q.choices[selected].label;
}
function verbalPassages(target,q){
  for(const passage of q.passages){
    const box=verbalNode("div",null,"verbal-passage");box.appendChild(verbalNode("strong",passage.label));box.appendChild(verbalNode("p",passage.text));target.appendChild(box);
  }
}
function verbalPeopleTable(target,q,selected=null){
  if(q.kind!=="groups") return;
  const table=verbalNode("table",null,"verbal-table");table.appendChild(verbalNode("caption","Licence table: ✓ = held; — = missing"));
  const head=verbalNode("thead"),row=verbalNode("tr");
  for(const text of ["Person",...q.context,...(selected===null?[]:["Result"])]){const cell=verbalNode("th",text);cell.setAttribute("scope","col");row.appendChild(cell);}
  head.appendChild(row);table.appendChild(head);const body=verbalNode("tbody");
  [[true,false],[false,true],[true,true],[false,false]].forEach((licences,index)=>{
    const row=verbalNode("tr"),name=verbalNode("th",["A","B","C","D"][index]);name.setAttribute("scope","row");row.appendChild(name);
    for(const held of licences) row.appendChild(verbalNode("td",held?"✓":"—"));
    if(selected!==null){
      const expected=Boolean(q.correctMask&(1<<index)),chosen=Boolean(selected&(1<<index));
      const status=expected?chosen?"correct":"missed":chosen?"extra":"neutral";
      row.classList.add(status);row.appendChild(verbalNode("td",{correct:"✓ Correct",missed:"! Missed",extra:"× Extra",neutral:"— Not needed"}[status]));
    }
    body.appendChild(row);
  });
  table.appendChild(body);target.appendChild(table);
}
function verbalReadingFeedback(target,q,selected){
  if(q.module!=="reading"||!q.passages.length) return;
  const original=q.passages[0].text;
  const comparison=q.passages[1]?.text||q.choices[selected].label;
  const diff=verbalCore.wordDiff(original,comparison);
  target.appendChild(verbalNode("p","Highlighted words differ. A wording change may or may not change the meaning."));
  for(const [label,tokens] of [["Original",diff.original],["Comparison",diff.comparison]]){
    const box=verbalNode("div",null,"verbal-passage");box.appendChild(verbalNode("strong",label));const line=verbalNode("p");
    for(const token of tokens) line.appendChild(verbalNode(token.changed?"mark":"span",token.text));
    box.appendChild(line);target.appendChild(box);
  }
}
function verbalRenderStart(){
  const entry=verbalEntry();
  verbalElement("verbalstage").value=String(verbalSelectedStage);
  verbalElement("verbalstart").textContent=(entry.session?"Start new":"Start")+" stage "+verbalSelectedStage+" session";
  verbalElement("verbalstagesummary").textContent="Best scores: "+entry.best.map((score,i)=>"stage "+(i+1)+" "+score+"/20").join(" · ")+". Recommended: stage "+verbalCore.recommended(entry)+".";
  verbalElement("verbalsessionnotice").textContent=entry.session&&!verbalCore.finished(entry.session)?"Your current stage "+entry.session.stage+" session continues below. Starting a new session replaces it.":"";
}
function verbalRender(){
  if(!verbalElement("verbalacademy")) return;
  const entry=verbalEntry(),session=entry.session,module=verbalBank.modules.find(m=>m.id===verbalData.active);
  const cards=verbalElement("verbalmodules");cards.innerHTML="";
  for(const item of verbalBank.modules){
    const button=verbalNode("button",item.number+" · "+item.title,"verbal-module");button.type="button";button.setAttribute("aria-pressed",String(item.id===module.id));button.onclick=()=>verbalSelectModule(item.id);
    button.appendChild(verbalNode("small",verbalCore.mastered(verbalData.modules[item.id])?"✓ Mastered":"Recommended stage "+verbalCore.recommended(verbalData.modules[item.id])));cards.appendChild(button);
  }
  const mastered=verbalBank.modules.filter(m=>verbalCore.mastered(verbalData.modules[m.id])).length;
  verbalElement("verbaloverall").textContent=mastered+" of 5 Level 1 modules mastered. Work in order, or revisit any module.";
  verbalElement("verbalmoduletitle").textContent="Module "+module.number+" · "+module.title;
  verbalElement("verbalobjective").textContent=module.objective;
  const lesson=verbalElement("verballessonbody");lesson.innerHTML="";
  const points=verbalNode("ul");for(const text of module.points) points.appendChild(verbalNode("li",text));lesson.appendChild(points);
  if(module.reference){const list=verbalNode("dl");for(const [term,rule] of module.reference){list.appendChild(verbalNode("dt",term));list.appendChild(verbalNode("dd",rule));}lesson.appendChild(list);}
  lesson.appendChild(verbalNode("h3","Worked example"));for(const text of module.example) lesson.appendChild(verbalNode("p",text));
  verbalRenderStart();
  verbalElement("verbalstoragewarning").style.display=verbalStorageError?"":"none";
  verbalElement("verballifetime").textContent="Saved for this module: "+entry.totals.completed+" completed sessions · "+entry.totals.correct+"/"+entry.totals.attempts+" answers correct · best streak "+entry.totals.bestStreak+".";
  verbalElement("verbalexercise").style.display=session&&!verbalCore.finished(session)?"":"none";
  verbalElement("verbalresults").style.display=session&&verbalCore.finished(session)?"":"none";
  const stats=session?verbalCore.metrics(session):null;
  verbalElement("verbalaccuracy").textContent=stats?.accuracy===null||!stats?"—":Math.round(stats.accuracy)+"%";
  verbalElement("verbalaverage").textContent=stats?.averageMs===null||!stats?"—":(stats.averageMs/1000).toFixed(1)+"s";
  verbalElement("verbalstreak").textContent=String(stats?.streak||0);
  if(!session) return;
  if(verbalCore.finished(session)){
    verbalElement("verbalresultsummary").textContent=stats.correct+" / 20 correct · "+Math.round(stats.accuracy)+"% accuracy · "+(stats.averageMs/1000).toFixed(1)+"s average. "+(stats.correct>=verbalCore.passing?"Stage passed. ":"Repeat this stage when you are ready. ")+(verbalCore.mastered(entry)?"All three stages mastered.":"Recommended next: stage "+verbalCore.recommended(entry)+".");
    const review=verbalElement("verbalreviewitems");review.innerHTML="";
    session.responses.forEach((response,index)=>{
      if(response.correct) return;const q=session.questions[index],item=verbalNode("li");
      item.appendChild(verbalNode("p",q.prompt));verbalPassages(item,q);item.appendChild(verbalNode("p",q.definition));verbalPeopleTable(item,q,response.selected);
      for(const text of ["Your answer: "+verbalAnswerText(q,response.selected),"Correct answer: "+verbalAnswerText(q,verbalBank.answer(q)),q.explanation]) item.appendChild(verbalNode("p",text));
      verbalReadingFeedback(item,q,response.selected);review.appendChild(item);
    });
    verbalElement("verbalreview").style.display=review.children.length?"":"none";return;
  }
  const q=session.questions[session.index],revealed=verbalCore.revealed(session);
  verbalElement("verbalquestiontitle").textContent="Stage "+session.stage+" · Question "+(session.index+1)+" of 20";
  verbalElement("verbalcategory").textContent=q.category;verbalElement("verbalprompt").textContent=q.prompt;verbalElement("verbaldefinition").textContent=q.definition;
  const passages=verbalElement("verbalpassages");passages.innerHTML="";verbalPassages(passages,q);verbalPeopleTable(passages,q,revealed?session.selected:null);
  const choices=verbalElement("verbalchoices");choices.innerHTML="";
  verbalElement("verbalchoicelegend").textContent=q.kind==="groups"?"Select every qualifying person":"Choose one answer";
  q.choices.forEach((choice,index)=>{
    const label=verbalNode("label",null,"verbal-choice"),input=verbalNode("input");input.type=q.kind==="groups"?"checkbox":"radio";input.name="verbal-answer";input.value=String(index);input.disabled=revealed;
    input.checked=q.kind==="groups"?Boolean(session.selected&(1<<index)):session.selected===index;
    input.onchange=()=>verbalChoose(q.kind==="groups"?input.checked?session.selected|(1<<index):session.selected&~(1<<index):index);
    label.appendChild(input);label.appendChild(verbalNode("span",q.kind==="groups"?choice.label:String.fromCharCode(65+index)+" · "+choice.label));
    if(revealed){
      const expected=q.kind==="groups"?Boolean(q.correctMask&(1<<index)):q.answerIndex===index,chosen=input.checked;
      if(expected||chosen){const status=expected?chosen?"correct":"missed":"extra";label.classList.add(status);label.appendChild(verbalNode("small",{correct:"✓ Correct",missed:"! Correct answer missed",extra:"× Incorrect selection"}[status]));}
    }
    choices.appendChild(label);
  });
  verbalElement("verbalcheck").style.display=revealed?"none":"";verbalElement("verbalcheck").disabled=!verbalBank.valid(q,session.selected);
  verbalElement("verbalnext").style.display=revealed?"":"none";verbalElement("verbalnext").textContent=session.index===19?"See session results":"Next question";
  verbalElement("verbalfeedback").style.display=revealed?"":"none";const audit=verbalElement("verbalwordfeedback");audit.innerHTML="";
  if(revealed){
    const response=session.responses[session.index];verbalElement("verbalfeedbacktitle").textContent=response.correct?"Correct":"Not quite";
    verbalElement("verbalcorrectanswer").textContent="Correct answer: "+verbalAnswerText(q,verbalBank.answer(q));verbalElement("verbalexplanation").textContent=q.explanation;
    verbalElement("verbalgroupfeedback").textContent=q.kind==="groups"?"Missed people: "+verbalAnswerText(q,response.missed)+". Extra selections: "+verbalAnswerText(q,response.extra)+".":"";
    verbalReadingFeedback(audit,q,session.selected);
  }
}
verbalRender();
verbalElement("verballesson").open=!verbalEntry().session;
