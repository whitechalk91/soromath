const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const source=file=>fs.readFileSync(path.join(root,file),'utf8');
function seeded(seed=1987){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function load(){const context=vm.createContext({});for(const file of ['verbal-bank.js','verbal-core.js'])vm.runInContext(source(file),context);return {bank:vm.runInContext('verbalBank',context),core:vm.runInContext('verbalCore',context)};}
const plain=value=>JSON.parse(JSON.stringify(value));
const operators={lt:(x,n)=>x<n,le:(x,n)=>x<=n,gt:(x,n)=>x>n,ge:(x,n)=>x>=n,eq:(x,n)=>x===n,ne:(x,n)=>x!==n};
function readCount(label,total){
  const expression=/^x ([<≤>≥=≠]) (\d+)$/.exec(label);
  if(expression){const op={'<':'lt','≤':'le','>':'gt','≥':'ge','=':'eq','≠':'ne'}[expression[1]];return x=>operators[op](x,Number(expression[2]));}
  if(/^At least one person in this group did not pass/.test(label))return x=>x<total;
  if(/^At least one of the two people failed/.test(label))return x=>x<2;
  if(/^At least one person in this group passed/.test(label))return x=>x>=1;
  if(/^No \w+ passed/.test(label))return x=>x===0;
  const neq=/^Fewer than (\d+) or more than (\d+) /.exec(label);
  if(neq){assert.equal(neq[1],neq[2]);return x=>x!==Number(neq[1]);}
  const words=/^(At least|At most|Fewer than|More than|Exactly) (\d+) /.exec(label);
  assert.ok(words,'count statement must parse: '+label);
  const op={'At least':'ge','At most':'le','Fewer than':'lt','More than':'gt','Exactly':'eq'}[words[1]];
  return x=>operators[op](x,Number(words[2]));
}

test('all quantity and negation choices are mathematically distinct with one correct answer over the stated domain',()=>{
  const {bank}=load();let checked=0;
  for(const module of ['quantifiers','negation','complex'])for(let stage=1;stage<=3;stage++)for(const id of bank.ids(module,stage)){
    const q=bank.question(id,null,seeded()),a=q.audit,values=Array.from({length:a.total+1},(_,i)=>i);
    let expected=x=>operators[a.op](x,a.n);
    if(a.type==='negation')expected=x=>!operators[a.baseOp](x,a.baseN);
    if(a.type==='complex')expected=x=>{let value=operators[a.baseOp](x,a.baseN);for(let i=0;i<a.layers;i++)value=!value;return value;};
    const signature=values.map(x=>Number(expected(x))).join('');
    const signatures=Array.from(q.choices,c=>values.map(x=>Number(readCount(c.label,a.total)(x))).join(''));
    assert.equal(new Set(signatures).size,q.choices.length,id);
    assert.equal(signatures.filter(s=>s===signature).length,1,id);
    assert.equal(signatures[q.answerIndex],signature,id);
    for(let i=0;i<q.choices.length;i++)assert.equal(bank.grade(q,i).correct,signatures[i]===signature,id);
    checked++;
  }
  assert.ok(checked>1000);
});

test('all reading questions identify an exact match, one omitted or substituted word, or the specified meaning distinction',()=>{
  const {bank}=load();const lengths=[];
  for(let stage=1;stage<=3;stage++){
    const stageLengths=[];
    for(const id of bank.ids('reading',stage)){
      const q=bank.question(id),audit=q.audit,answer=q.choices[q.answerIndex].label;
      assert.equal(new Set(q.choices.map(c=>c.label)).size,q.choices.length,id);
      if(audit.type==='identical'){
        assert.equal(answer,audit.original);assert.equal(q.choices.filter(c=>c.label===audit.original).length,1);stageLengths.push(audit.original.split(/\s+/).length);
      }else if(audit.type==='missing'){
        const original=audit.original.split(/\s+/),comparison=audit.comparison.split(/\s+/);
        assert.equal(original.length,comparison.length+1);assert.equal(answer,audit.word);
        const index=original.indexOf(audit.word);assert.ok(index>=0);original.splice(index,1);assert.deepEqual(original,comparison,id);
      }else if(audit.type==='substitution'){
        const original=audit.original.split(/\s+/),comparison=audit.comparison.split(/\s+/);
        assert.equal(original.length,comparison.length);
        const changed=original.map((word,i)=>word!==comparison[i]?i:-1).filter(i=>i>=0);
        assert.equal(changed.length,1,id);assert.equal(original[changed[0]],audit.from);assert.equal(comparison[changed[0]],audit.to);
      }else{
        const same=q.passages[1].text.startsWith('Every licensed');
        assert.equal(answer,same?'Same meaning':'Different meaning',id);
      }
    }
    lengths.push(stageLengths[0]);
  }
  assert.ok(lengths[0]<lengths[1]&&lengths[1]<lengths[2]);
});

test('every compound question grades all sixteen selections against independent licence predicates',()=>{
  const {bank}=load();
  const predicates={and:(a,b)=>a&&b,or:(a,b)=>a||b,xor:(a,b)=>a!==b,neither:(a,b)=>!a&&!b,'not-both':(a,b)=>!(a&&b),'at-least-one':(a,b)=>a||b,
    'a-only':(a,b)=>a&&!b,'b-only':(a,b)=>!a&&b,'lack-both':(a,b)=>!a&&!b,'not-lack-both':(a,b)=>!(!a&&!b),'lack-neither':(a,b)=>a&&b,
    'missing-at-most-one':(a,b)=>Number(!a)+Number(!b)<=1,'missing-at-least-one':(a,b)=>Number(!a)+Number(!b)>=1,
    'not-not-both':(a,b)=>!(!(a&&b)),'not-neither':(a,b)=>!(!a&&!b),'not-exactly-one':(a,b)=>Number(a)+Number(b)!==1,
    'not-missing-at-least-one':(a,b)=>!(Number(!a)+Number(!b)>=1),'not-missing-at-most-one':(a,b)=>!(Number(!a)+Number(!b)<=1)};
  for(let stage=1;stage<=3;stage++)for(const id of bank.ids('compound',stage)){
    const q=bank.question(id),predicate=predicates[q.audit.concept];assert.ok(predicate);
    const expected=[[true,false],[false,true],[true,true],[false,false]].reduce((mask,values,i)=>mask|(predicate(...values)?1<<i:0),0);
    for(let selected=0;selected<16;selected++){
      const result=bank.grade(q,selected);assert.equal(result.correct,selected===expected,id);assert.equal(result.missed,expected&~selected);assert.equal(result.extra,selected&~expected);
    }
  }
  assert.equal(bank.question('compound:2:0-not-lack-both').correctMask,7);
  assert.equal(bank.question('compound:1:0-not-both').correctMask,11);
  assert.equal(bank.question('compound:1:0-neither').correctMask,8);
});

test('all fifteen module stages build varied twenty-question decks with each exercise family represented',()=>{
  const {bank}=load();const positions=new Set();
  for(const module of bank.modules)for(let stage=1;stage<=3;stage++)for(let seed=1;seed<=8;seed++){
    const deck=bank.deck(module.id,stage,seeded(seed));assert.equal(deck.length,20);assert.equal(new Set(deck.map(q=>q.id)).size,20);
    const categories=new Set(bank.ids(module.id,stage).map(id=>bank.question(id).category));
    assert.ok(deck.every(q=>q.module===module.id&&q.stage===stage));for(const category of categories)assert.ok(deck.some(q=>q.category===category));
    deck.filter(q=>q.kind==='single'&&q.choices.length===4).forEach(q=>positions.add(q.answerIndex));
  }
  assert.equal(positions.size,4);
});

test('all stages restore question order and choices before answering, during feedback, and after completion',()=>{
  const {bank,core}=load();
  for(const module of bank.modules)for(let stage=1;stage<=3;stage++){
    let session=core.create(module.id,stage,seeded());session.selected=bank.answer(session.questions[0]);session.elapsedMs=400;
    let saved=plain(core.pack(session)),copy=core.restore(saved,module.id);assert.deepEqual(plain(core.pack(copy)),saved);
    for(let i=0;i<20;i++){
      assert.ok(core.submit(copy,bank.answer(copy.questions[i]),1000));assert.equal(core.submit(copy,0,1000),null);
      copy=core.restore(plain(core.pack(copy)),module.id);assert.ok(core.revealed(copy));core.next(copy);
    }
    copy=core.restore(plain(core.pack(copy)),module.id);assert.ok(core.finished(copy));assert.equal(core.metrics(copy).correct,20);assert.equal(core.metrics(copy).averageMs,1000);
    assert.equal(core.next(copy),false);assert.equal(core.submit(copy,0,1000),null);
  }
});

test('17 of 20 passes a stage, 16 does not, and mastery requires passing all three stages',()=>{
  const {bank,core}=load(),data=core.fresh(),entry=data.modules.reading;
  function complete(stage,correct){const s=core.create('reading',stage,seeded(stage));for(let i=0;i<20;i++){const answer=bank.answer(s.questions[i]);const r=core.submit(s,i<correct?answer:(answer+1)%s.questions[i].choices.length,1000);core.record(entry,s,r);core.next(s);}return s;}
  complete(1,16);assert.equal(core.recommended(entry),1);assert.equal(core.mastered(entry),false);
  complete(3,20);assert.equal(core.mastered(entry),false);assert.equal(core.recommended(entry),1);
  complete(1,17);assert.equal(core.recommended(entry),2);complete(2,17);assert.equal(core.mastered(entry),true);
  assert.deepEqual(plain(entry.best),[17,17,20]);assert.equal(entry.totals.completed,4);assert.equal(data.modules.compound.totals.attempts,0);
});

test('damaged saves and invalid selections are rejected while valid per-module progress survives',()=>{
  const {bank,core}=load(),session=core.create('quantifiers',1,seeded());
  for(const selected of [null,-1,4,1.5,'0',false])assert.equal(core.submit(session,selected,1000),null);
  assert.equal(core.submit(session,0,-1),null);
  const saved=plain(core.pack(session));
  for(const alter of [s=>s.questions[0]=null,s=>s.questions[0].id='<script>alert(1)</script>',s=>s.questions[0].choices=['c0','c0'],s=>s.index=21,s=>s.responses.push(null),s=>s.stage=4]){
    const broken=plain(saved);alter(broken);assert.equal(core.restore(broken,'quantifiers'),null);
  }
  const data=core.fresh();data.modules.reading.best=[18,0,0];data.modules.quantifiers.session=session;
  const encoded=core.serialize(data);encoded.modules.quantifiers.session.questions[0].id='bad';
  const restored=core.read(encoded);assert.deepEqual(plain(restored.modules.reading.best),[18,0,0]);assert.equal(restored.modules.quantifiers.session,null);
  assert.equal(bank.question('quantifiers:1:invalid'),null);assert.equal(bank.question(saved.questions[0].id,'bad order'),null);
});

test('word feedback highlights the missing NOT and both sides of a substitution without losing punctuation',()=>{
  const {core}=load();
  const omitted=core.wordDiff('The supervisor did not approve the order.','The supervisor did approve the order.');
  assert.deepEqual(Array.from(omitted.original.filter(t=>t.changed),t=>t.text.trim()),['not']);assert.equal(omitted.comparison.filter(t=>t.changed).length,0);
  const changed=core.wordDiff('The report arrived after lunch.','The report arrived before lunch.');
  assert.equal(changed.original.find(t=>t.changed).text.trim(),'after');assert.equal(changed.comparison.find(t=>t.changed).text.trim(),'before');
  assert.equal(changed.original.map(t=>t.text).join(''),'The report arrived after lunch.');
});

function ui(storage=new Map()){
  const elements={},listeners={},clock={now:0};let focused=null;
  function node(tag='div'){
    const classes=new Set(),attributes={};return {tag,children:[],textContent:'',style:{},checked:false,disabled:false,value:'',
      get innerHTML(){return this.textContent;},set innerHTML(value){this.textContent=value;this.children=[];},
      classList:{add:(...names)=>names.forEach(name=>classes.add(name)),contains:name=>classes.has(name)},
      appendChild(child){this.children.push(child);return child;},setAttribute(k,v){attributes[k]=String(v);},getAttribute(k){return attributes[k]??null;},focus(){focused=this;}};
  }
  const ids=[...source('index.html').matchAll(/\bid\s*=\s*"([^"]+)"/g)].map(m=>m[1]).filter(id=>id.startsWith('verbal'));
  assert.equal(new Set(ids).size,ids.length);ids.forEach(id=>elements[id]=node());
  const context=vm.createContext({document:{hidden:false,getElementById:id=>elements[id]||null,createElement:node,addEventListener:(name,fn)=>listeners[name]=fn},
    window:{addEventListener:(name,fn)=>listeners[name]=fn},performance:{now:()=>clock.now},localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},
    currenttab:'flashproblems',restarttest(){},hidefinish(){},switchtab(tab){context.currenttab=tab;context.verbalTabChanged(tab);}});
  for(const file of ['verbal-bank.js','verbal-core.js','verbal.js'])vm.runInContext(source(file),context);
  return {context,elements,clock,listeners,storage,run:code=>vm.runInContext(code,context),get focused(){return focused;}};
}

test('academy controls show all five lessons, check answers once, and pause hidden, navigation, and review time',()=>{
  const {context,elements,clock,listeners,run}=ui();context.verbalOpen();
  assert.equal(elements.verbalmodules.children.length,5);assert.equal(elements.verbalexercise.style.display,'none');
  context.verbalStart();assert.equal(elements.verbalcheck.disabled,true);
  clock.now=200;context.verbalTabChanged('memory');clock.now=10200;context.verbalTabChanged('verbalacademy');
  clock.now=10500;context.document.hidden=true;listeners.visibilitychange();clock.now=30500;context.document.hidden=false;listeners.visibilitychange();clock.now=31000;
  context.verbalChoose(run('verbalBank.answer(verbalEntry().session.questions[0])'));context.verbalCheck();context.verbalCheck();
  assert.equal(elements.verbalaccuracy.textContent,'100%');assert.equal(elements.verbalaverage.textContent,'1.0s');assert.equal(run('verbalEntry().totals.attempts'),1);
  clock.now=50000;context.verbalNext();clock.now=51000;context.verbalChoose(run('verbalBank.answer(verbalEntry().session.questions[1])'));context.verbalCheck();
  assert.equal(elements.verbalaverage.textContent,'1.0s');assert.ok(elements.verbalchoices.children.every(label=>label.children[0].disabled));
});

test('compound checkboxes select people independently and feedback identifies missed and extra people',()=>{
  const {context,elements,run,clock}=ui();context.verbalOpen();context.verbalSelectModule('compound');context.verbalSetStage(2);context.verbalStart();
  run('verbalEntry().session.questions[0]=verbalBank.question("compound:2:0-not-lack-both");');context.verbalRender();
  const inputs=elements.verbalchoices.children.map(label=>label.children[0]);assert.ok(inputs.every(input=>input.type==='checkbox'));
  inputs[0].checked=true;inputs[0].onchange();inputs[3].checked=true;inputs[3].onchange();assert.equal(run('verbalEntry().session.selected'),9);
  clock.now=1000;context.verbalCheck();assert.match(elements.verbalgroupfeedback.textContent,/Missed people: B, C/);assert.match(elements.verbalgroupfeedback.textContent,/Extra selections: D/);
  const table=elements.verbalpassages.children.find(node=>node.tag==='table');const rows=table.children[2].children;
  assert.ok(rows[0].classList.contains('correct'));assert.ok(rows[1].classList.contains('missed'));assert.ok(rows[3].classList.contains('extra'));
});

test('selection, exact question order, stage, feedback, and module statistics survive reload without writing other history',()=>{
  const storage=new Map([['completedtests','arithmetic'],['soromath.reasoning.v1','gmat'],['soromath.memory.v1','memory']]);
  const first=ui(storage);first.context.verbalOpen();first.context.verbalSelectModule('complex');first.context.verbalSetStage(3);first.context.verbalStart();
  const id=first.run('verbalEntry().session.questions[0].id');const answer=first.run('verbalBank.answer(verbalEntry().session.questions[0])');first.context.verbalChoose(answer);
  const second=ui(storage);second.context.verbalOpen();assert.equal(second.run('verbalEntry().session.questions[0].id'),id);assert.equal(second.run('verbalEntry().session.selected'),answer);assert.equal(second.elements.verbalstage.value,'3');
  second.clock.now=1000;second.context.verbalCheck();const third=ui(storage);third.context.verbalOpen();assert.equal(third.elements.verbalfeedback.style.display,'');assert.equal(third.elements.verbalaccuracy.textContent,'100%');
  third.context.verbalSelectModule('reading');assert.equal(third.run('verbalEntry().totals.attempts'),0);third.context.verbalSelectModule('complex');assert.equal(third.run('verbalEntry().totals.attempts'),1);
  assert.equal(storage.get('completedtests'),'arithmetic');assert.equal(storage.get('soromath.reasoning.v1'),'gmat');assert.equal(storage.get('soromath.memory.v1'),'memory');
});

test('twenty answers produce one stage result and an incorrect-answer review that survives reload',()=>{
  const storage=new Map(),first=ui(storage),{context,elements,run,clock}=first;context.verbalOpen();context.verbalStart();
  for(let i=0;i<20;i++){
    const correct=run('verbalBank.answer(verbalEntry().session.questions[verbalEntry().session.index])');const choices=run('verbalEntry().session.questions[verbalEntry().session.index].choices.length');
    context.verbalChoose(i===0?(correct+1)%choices:correct);clock.now+=1000;context.verbalCheck();context.verbalNext();
  }
  assert.match(elements.verbalresultsummary.textContent,/19 \/ 20 correct · 95%/);assert.equal(elements.verbalreviewitems.children.length,1);assert.equal(run('verbalEntry().totals.completed'),1);assert.equal(run('verbalCore.recommended(verbalEntry())'),2);
  assert.equal(elements.verbalstage.value,'2');
  context.verbalCheck();context.verbalNext();assert.equal(run('verbalEntry().totals.completed'),1);
  const restored=ui(storage);restored.context.verbalOpen();assert.equal(restored.elements.verbalresults.style.display,'');assert.match(restored.elements.verbalresultsummary.textContent,/19 \/ 20/);
});

test('blocked browser storage leaves practice usable and displays an unsaved-progress warning',()=>{
  const {context,elements,run,clock}=ui();context.localStorage.setItem=()=>{throw Error('blocked');};context.verbalOpen();context.verbalStart();
  context.verbalChoose(run('verbalBank.answer(verbalEntry().session.questions[0])'));clock.now=1000;assert.doesNotThrow(()=>context.verbalCheck());
  assert.equal(elements.verbalaccuracy.textContent,'100%');assert.equal(elements.verbalstoragewarning.style.display,'');
});
