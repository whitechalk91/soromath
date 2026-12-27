const verbalBank = (() => {
  "use strict";
  const modules = [
    { id: "reading", number: 1, title: "Reading Accuracy", objective: "Notice every word before deciding what a sentence says.",
      points: ["Compare the wording exactly when asked for an identical sentence. A paraphrase is not identical.", "Small words such as all, some, only, not, before, and after can change the meaning.", "Read the whole sentence, then compare one phrase at a time. Sentence length increases across the three stages."],
      example: ["All employees who completed the training received a certificate.", "Keep ‘who completed the training’. It identifies which employees received a certificate; it does not say all employees completed training."] },
    { id: "quantifiers", number: 2, title: "Quantifiers", objective: "Translate quantity words into mathematics and back again.",
      points: ["At least and at most include the boundary; more than and fewer than exclude it.", "Some means at least one. It may include all; it does not mean some but not all.", "Read what x counts and the size of the group. All means the whole group, not x = 100 unless x is a percentage."],
      example: ["No fewer than 3 employees passed.", "x ≥ 3, where x counts employees who passed."],
      reference: [["At least / no fewer than n", "x ≥ n"], ["At most / no more than n", "x ≤ n"], ["More than n", "x > n"], ["Fewer than n", "x < n"], ["Exactly n", "x = n"], ["All", "x = group size (100%)"], ["Some", "x ≥ 1; may include all"], ["None", "x = 0"]] },
    { id: "negation", number: 3, title: "Negation", objective: "Find the statement that is true exactly when the original is false.",
      points: ["Negation covers every way the original can fail. Negating all gives at least one exception, not none.", "Negating some gives none. Negating none gives at least one.", "Negating exactly n gives fewer than n or more than n. For two people, not both passed means at least one failed, assuming each either passed or failed."],
      example: ["All workers are licensed.", "Negation: at least one worker is unlicensed. This allows one, several, or all workers to be unlicensed."] },
    { id: "compound", number: 4, title: "Compound Statements", objective: "Combine conditions and select every person who qualifies.",
      points: ["AND requires both conditions. OR is inclusive: either or both, unless the question explicitly says not both.", "Exactly one excludes both and neither. Neither is outside both groups.", "Not both excludes only the overlap. Does not lack both means at least one is held, possibly both."],
      example: ["Who does not lack both licences? A has the first only, B the second only, C both, D neither.", "A, B, and C. Lacking both means holding neither; negating that includes everyone with at least one."] },
    { id: "complex", number: 5, title: "Complex Negation", objective: "Unpack quantities and multiple layers of NOT one step at a time.",
      points: ["Start with the innermost claim. Translate it before applying the surrounding negations.", "Negate < into ≥, ≤ into >, = into ≠, and reverse those changes when another NOT is added.", "Two negations cancel. Always check whether x counts successes, failures, held licences, or missing licences."],
      example: ["It is not true that fewer than three employees failed the examination.", "At least three employees failed: NOT (x < 3) becomes x ≥ 3. Here x counts failures."] }
  ];
  const stages = ["Short and direct", "Careful distinctions", "Longer and combined"];
  const nouns = ["employees", "workers", "technicians", "inspectors", "drivers", "trainees"];
  const contexts = [["Plumbing", "Gas"], ["Electrical", "Welding"], ["First aid", "Fire safety"], ["Forklift", "Crane"], ["Carpentry", "Masonry"], ["Roofing", "Scaffolding"]];
  const suffixes = ["", " before the afternoon shift", " before the afternoon shift, after the scheduled safety briefing was complete"];
  const compare = { lt: (x,n) => x<n, le: (x,n) => x<=n, gt: (x,n) => x>n, ge: (x,n) => x>=n, eq: (x,n) => x===n, ne: (x,n) => x!==n };
  const inverse = { lt:"ge", le:"gt", gt:"le", ge:"lt", eq:"ne", ne:"eq" };
  const symbols = { lt:"<", le:"≤", gt:">", ge:"≥", eq:"=", ne:"≠" };
  const expressions = (op, n) => "x " + symbols[op] + " " + n;
  const templates = new Map();
  const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);
  const countNoun=(noun,n)=>n===1?(noun==="people"?"person":noun.endsWith("s")?noun.slice(0,-1):noun):noun;
  function shuffle(values, random=Math.random){
    const result = [...values];
    for(let i=result.length-1;i>0;i--){ const j=Math.floor(random()*(i+1)); [result[i],result[j]]=[result[j],result[i]]; }
    return result;
  }
  function add(module, stage, category, key, details){
    const id = [module,stage,key].join(":");
    if(templates.has(id)) throw Error("Duplicate verbal question: " + id);
    templates.set(id, { id, module, stage, category, kind:"single", passages:[], definition:"", ...details });
  }
  function single(labels, correct=0){
    return { choices:labels.map((label,i)=>({ id:"c"+i,label })), correctId:"c"+correct };
  }
  function wording(op,n,noun,predicate="passed the examination"){
    noun=countNoun(noun,n);
    const phrase = { lt:"fewer than "+n, le:"at most "+n, gt:"more than "+n, ge:"at least "+n, eq:"exactly "+n };
    return op === "ne" ? "Fewer than " + n + " or more than " + n + " " + noun + " " + predicate + "."
      : capitalize(phrase[op]) + " " + noun + " " + predicate + ".";
  }
  function countChoices(op,n,total,labels){
    const pool = [];
    for(const point of [...new Set([n,0,1,total])]) for(const operator of Object.keys(compare)){
      const signature = Array.from({length:total+1},(_,x)=>Number(compare[operator](x,point))).join("");
      pool.push({ id:operator+point, op:operator, n:point, signature, label:labels(operator,point) });
    }
    const correct = pool.find(c=>c.op===op&&c.n===n);
    const used = new Set([correct.signature]);
    const others = [];
    for(const candidate of pool){
      if(used.has(candidate.signature)) continue;
      used.add(candidate.signature); others.push(candidate);
      if(others.length===3) break;
    }
    return { choices:[correct,...others], correctId:correct.id };
  }

  for(let stage=1;stage<=3;stage++) for(let c=0;c<nouns.length;c++){
    const noun=nouns[c], suffix=suffixes[stage-1];
    const original="All "+noun+" who completed the training received a certificate"+suffix+".";
    add("reading",stage,"Identical sentence",c+"-identical",{
      prompt:"Which sentence is identical to the original?", passages:[{label:"Original",text:original}],
      ...single([original, "All "+noun+" completed the training and received a certificate"+suffix+".", "Some "+noun+" who completed the training received a certificate"+suffix+"."]),
      explanation:"The matching sentence keeps every word, including ‘All’ and ‘who completed the training’. The other sentences broaden the claim or replace all with some.",
      audit:{type:"identical",original}
    });
    const omissions = [
      ["The supervisor did not approve the order", "not", ["did","the","order"]],
      ["The control room admits only trained "+noun, "only", ["trained","admits","room"]],
      ["The inspector checked every labelled crate", "labelled", ["checked","every","crate"]],
      ["All "+noun+" must sign the attendance sheet", "must", ["All","sign","the"]]
    ];
    omissions.forEach(([base,word,other],i)=>{
      const full=base+suffix+".", edited=full.replace(new RegExp("\\b"+word+"\\b ?"),"");
      add("reading",stage,"Missing word",c+"-missing-"+i,{
        prompt:"Which word was removed from the original?", passages:[{label:"Original",text:full},{label:"Comparison",text:edited}],
        ...single([word,...other]), explanation:"The removed word is ‘"+word+"’. Compare the two versions word by word; do not fill in an omitted word from memory.",
        audit:{type:"missing",original:full,comparison:edited,word}
      });
    });
    const changes = [["after","before"],["every","some"],["must","may"]];
    changes.forEach(([from,to],i)=>{
      const bases=["The "+noun+" submitted the report after the inspection", "The supervisor checked every labelled crate", "All "+noun+" must sign the attendance sheet"];
      const full=bases[i]+suffix+".", edited=full.replace(new RegExp("\\b"+from+"\\b"),to);
      const label="‘"+from+"’ → ‘"+to+"’";
      add("reading",stage,"Substituted word",c+"-substituted-"+i,{
        prompt:"Which substitution appears in the comparison?", passages:[{label:"Original",text:full},{label:"Comparison",text:edited}],
        ...single([label,"‘report’ → ‘request’","‘labelled’ → ‘damaged’","‘sheet’ → ‘form’"]),
        explanation:"The comparison changes ‘"+from+"’ to ‘"+to+"’. This changes "+["the order of events.","the quantity being claimed.","a requirement into a permission."][i],
        audit:{type:"substitution",original:full,comparison:edited,from,to}
      });
    });
    for(const same of [true,false]){
      const full="All licensed "+noun+" received a badge"+suffix+".";
      const edited=(same?"Every licensed employee in this group":"Some licensed "+noun)+" received a badge"+suffix+".";
      const comparison=same?"Every licensed person in this group of "+noun+" received a badge"+suffix+".":edited;
      add("reading",stage,"Meaning change",c+"-meaning-"+same,{
        prompt:"Do the two sentences make the same claim?", passages:[{label:"Original",text:full},{label:"Comparison",text:comparison}],
        definition:"‘Some’ means at least one and may include all. Compare what each sentence guarantees.",
        ...single(["Same meaning","Different meaning"],same?0:1),
        explanation:same?"All and every cover the same complete group. The wording differs, but the claim is the same.":"All guarantees every licensed person received a badge. Some guarantees at least one; it does not guarantee every person did.",
        audit:{type:"meaning",same}
      });
    }
  }

  const quantifiers=[
    ["At least","ge"],["At most","le"],["More than","gt"],["Fewer than","lt"],["Exactly","eq"],
    ["No fewer than","ge"],["No more than","le"]
  ];
  for(let stage=1;stage<=3;stage++) for(let c=0;c<nouns.length;c++){
    const noun=nouns[c];
    const thresholds=stage===1?[1,2,3]:stage===2?[3,5,7]:[4,10,12];
    for(const n of thresholds) for(const [phrase,op] of quantifiers) for(const direction of ["forward","reverse"]){
      const total=Math.max(16+stage*4,n+4);
      const definition="There are "+total+" "+noun+". Let x count those who passed the examination; x is a whole number from 0 to "+total+".";
      const statement=phrase+" "+n+" "+countNoun(noun,n)+" passed the examination.";
      add("quantifiers",stage,direction==="forward"?"Words to mathematics":"Mathematics to words",[c,n,phrase,direction].join("-"),{
        prompt:direction==="forward"?"Which mathematical expression matches the sentence?":"Which sentence matches the expression?",
        passages:[{label:direction==="forward"?"Sentence":"Expression",text:direction==="forward"?statement:expressions(op,n)}],definition,
        ...countChoices(op,n,total,(o,k)=>direction==="forward"?expressions(o,k):wording(o,k,noun)),
        explanation:statement+" means "+expressions(op,n)+". "+(["le","ge"].includes(op)?"The boundary is included.":["lt","gt"].includes(op)?"The boundary is excluded.":"The count must be exactly the stated number."),
        audit:{type:"count",op,n,total}
      });
    }
    for(const [phrase,op,n] of [["All","eq",12],["Some","ge",1],["None of the","eq",0]]){
      add("quantifiers",stage,"All, some, none",c+"-"+phrase,{
        prompt:"Which expression matches the quantity in this sentence?",
        passages:[{label:"Sentence",text:phrase+" "+noun+" passed the examination."}],
        definition:"There are 12 "+noun+". x counts those who passed, so x can be any whole number from 0 to 12.",
        ...countChoices(op,n,12,expressions),
        explanation:phrase==="All"?"All means the entire group: x = 12 (100% of this group).":phrase==="Some"?"Some means at least one: x ≥ 1. It does not rule out all 12 passing.":"None means zero: x = 0.",
        audit:{type:"count",op,n,total:12}
      });
    }
  }

  for(let stage=1;stage<=3;stage++) for(let c=0;c<nouns.length;c++){
    const noun=nouns[c], total=12;
    const cases=[
      ["all","eq",total,"All "+noun+" passed the examination.","lt",total,"At least one person in this group did not pass the examination."],
      ["some","ge",1,"Some "+noun+" passed the examination.","eq",0,"No "+noun+" passed the examination."],
      ["none","eq",0,"Nobody in this group passed the examination.","ge",1,"At least one person in this group passed the examination."]
    ];
    for(const n of [2,3,stage+4]) for(const op of ["eq","ge","le","lt","gt"]){
      cases.push([op+n,op,n,wording(op,n,noun),inverse[op],n,wording(inverse[op],n,noun)]);
    }
    for(const [key,op,n,statement,answerOp,answerN,answerText] of cases){
      const options=countChoices(answerOp,answerN,total,(o,k)=>o===answerOp&&k===answerN?answerText:wording(o,k,noun));
      add("negation",stage,"Logical negation",c+"-"+key,{
        prompt:"Which statement is the logical negation of the original?",passages:[{label:"Original",text:statement}],
        definition:"There are "+total+" "+noun+". Each either passed or did not pass. x counts those who passed.",...options,
        explanation:"The original says "+expressions(op,n)+". Its negation is "+expressions(answerOp,answerN)+": "+answerText+" A negation must cover every way the original is false.",
        audit:{type:"negation",baseOp:op,baseN:n,op:answerOp,n:answerN,total}
      });
    }
    const options=countChoices("lt",2,2,(o,k)=>o==="lt"&&k===2?"At least one of the two people failed.":wording(o,k,"people"));
    add("negation",stage,"Not both",c+"-both",{
      prompt:"Which statement negates ‘Both people passed’?",definition:"There are exactly two people. Each either passed or failed; there is no other outcome.",...options,
      explanation:"Not both passed allows one or both to fail. It does not require both to fail.",audit:{type:"negation",baseOp:"eq",baseN:2,op:"lt",n:2,total:2}
    });
  }

  const compoundConcepts=[
    ["and",1,4,"hold both licences","AND requires the overlap: person C only."],
    ["or",1,7,"hold either licence or both","Inclusive OR includes A, B, and C."],
    ["xor",1,3,"hold exactly one licence","Exactly one includes A and B, but excludes Both and Neither."],
    ["neither",1,8,"hold neither licence","Neither means no licence: person D only."],
    ["not-both",1,11,"do not hold both licences","Not both excludes C only. A, B, and D qualify."],
    ["at-least-one",1,7,"hold at least one licence","At least one includes either single licence and Both."],
    ["a-only",1,1,"hold the first licence but not the second","The first is required and the second excluded: A only."],
    ["b-only",1,2,"hold the second licence but not the first","The second is required and the first excluded: B only."],
    ["lack-both",2,8,"lack both licences","Lacking both means holding neither: D only."],
    ["not-lack-both",2,7,"do not lack both licences","Lacking both means holding neither. Negating it gives at least one held: A, B, and C."],
    ["lack-neither",2,4,"lack neither licence","Neither licence is missing, so both must be held: C only."],
    ["missing-at-most-one",2,7,"lack at most one licence","Zero or one missing means at least one held: A, B, and C."],
    ["missing-at-least-one",2,11,"lack at least one licence","One or two missing excludes Both but includes Neither: A, B, and D."],
    ["not-not-both",3,4,"make the statement ‘they do not hold both licences’ false","Negating not both gives Both: C only."],
    ["not-neither",3,7,"make the statement ‘they hold neither licence’ false","Not Neither gives at least one held: A, B, and C."],
    ["not-exactly-one",3,12,"do not hold exactly one licence","Not exactly one allows zero or two: C and D."],
    ["not-missing-at-least-one",3,4,"make the statement ‘they lack at least one licence’ false","Not missing at least one means zero missing: C only."],
    ["not-missing-at-most-one",3,8,"make the statement ‘they lack at most one licence’ false","Not missing at most one means two missing: D only."]
  ];
  for(let stage=1;stage<=3;stage++) for(let c=0;c<contexts.length;c++){
    for(const [concept,minStage,correctMask,text,why] of compoundConcepts){
      if(minStage>stage) continue;
      add("compound",stage,minStage===1?"Compound language":minStage===2?"Missing versus held":"Layered negation",c+"-"+concept,{
        kind:"groups",prompt:"Select all people who "+text+".",definition:"Only the two listed licences count. Each checkbox is independent; select every qualifying person.",
        context:contexts[c],choices:["A","B","C","D"].map((label,i)=>({id:"person-"+label,label:"Person "+label,bit:1<<i})),correctMask,
        explanation:why,audit:{type:"compound",concept}
      });
    }
  }

  for(let stage=1;stage<=3;stage++) for(let c=0;c<nouns.length;c++){
    for(const op of ["lt","le","ge","gt","eq"]) for(const n of [1,3,5]){
      const layers=stage===1?1:stage===2?2+(c%2):3+(c%2);
      const answerOp=layers%2?inverse[op]:op, total=20;
      const base=wording(op,n,nouns[c],"failed the examination");
      const text=capitalize("it is not true that ".repeat(layers)+base.charAt(0).toLowerCase()+base.slice(1));
      const forward=(c+n)%2===0;
      add("complex",stage,layers===1?"Negated quantities":"Multiple negations",[c,op,n].join("-"),{
        prompt:forward?"Which mathematical expression is equivalent to the full statement?":"Which sentence is equivalent to the full statement?",
        passages:[{label:"Statement",text}],definition:"There are 20 "+nouns[c]+". Let x count those who failed (not those who passed); x is a whole number from 0 to 20.",
        ...countChoices(answerOp,n,total,(o,k)=>forward?expressions(o,k):wording(o,k,nouns[c],"failed the examination")),
        explanation:"Innermost claim: "+expressions(op,n)+". "+Array.from({length:layers},(_,i)=>"After NOT "+(i+1)+": "+expressions(i%2?op:inverse[op],n)+".").join(" ")+" Here x counts failures.",
        audit:{type:"complex",baseOp:op,baseN:n,layers,op:answerOp,n,total}
      });
    }
    if(stage>1) for(const measure of ["held","missing"]) for(const op of ["le","ge","eq"]){
      const layers=stage===2?1:2+(c%2), answerOp=layers%2?inverse[op]:op;
      const base={le:"at most one",ge:"at least one",eq:"exactly one"}[op]+" licence is "+measure;
      add("complex",stage,"Held versus missing",[c,measure,op].join("-"),{
        prompt:"Which expression matches the full statement?",passages:[{label:"Statement",text:capitalize("it is not true that ".repeat(layers)+base)+"."}],
        definition:"There are exactly two licences. Let x count "+measure+" licences, so x is 0, 1, or 2. The licences are "+contexts[c].join(" and ")+".",
        ...countChoices(answerOp,1,2,expressions),
        explanation:"Count "+measure+" licences. Start with "+expressions(op,1)+"; apply "+layers+" NOT"+(layers>1?"s":"")+" to obtain "+expressions(answerOp,1)+". "+(layers%2===0?"The pairs of negations cancel.":"An odd number of negations reverses the original claim."),
        audit:{type:"complex",baseOp:op,baseN:1,layers,op:answerOp,n:1,total:2,measure}
      });
    }
  }

  function question(id,choiceIds=null,random=Math.random){
    if(choiceIds!==null&&!Array.isArray(choiceIds)) return null;
    const template=templates.get(id);
    if(!template) return null;
    const choices=choiceIds?choiceIds.map(key=>template.choices.find(c=>c.id===key)):shuffle(template.choices,random);
    if(choices.length!==template.choices.length || choices.some(c=>!c) || new Set(choices.map(c=>c.id)).size!==choices.length) return null;
    if(template.kind==="groups" && choiceIds && choices.some((choice,i)=>choice.id!==template.choices[i].id)) return null;
    const ordered=template.kind==="groups"?template.choices:choices;
    return {...template,choices:ordered.map(c=>({...c})),answerIndex:ordered.findIndex(c=>c.id===template.correctId)};
  }
  function deck(module,stage,random=Math.random){
    if(!modules.some(m=>m.id===module)||![1,2,3].includes(stage)) throw Error("Unknown academy module or stage");
    const pool=shuffle([...templates.values()].filter(q=>q.module===module&&q.stage===stage),random), selected=[];
    for(const category of new Set(pool.map(q=>q.category))) selected.push(pool.find(q=>q.category===category));
    for(const item of pool){ if(selected.length===20) break; if(!selected.includes(item)) selected.push(item); }
    return shuffle(selected,random).map(q=>question(q.id,null,random));
  }
  function valid(question,selected){return Number.isInteger(selected)&&selected>=0&&selected<(question.kind==="groups"?16:question.choices.length);}
  function answer(question){return question.kind==="groups"?question.correctMask:question.answerIndex;}
  function grade(question,selected){
    if(!valid(question,selected)) return null;
    return {correct:selected===answer(question),missed:question.kind==="groups"?question.correctMask&~selected:0,extra:question.kind==="groups"?selected&~question.correctMask:0};
  }
  return { modules,stages,question,deck,valid,answer,grade,ids:(module,stage)=>[...templates.values()].filter(q=>q.module===module&&q.stage===stage).map(q=>q.id) };
})();
