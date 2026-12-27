(() => {
  "use strict";
  const modules = [
    ["Reverse digits", "Remember the digits, then enter them backwards.", "For 7, 2, 4 enter 4, 2, 7. Picture the last digit first.", 3, 8],
    ["Trace a path", "Remember each highlighted square. Tap them in the same order.", "Imagine drawing one line between the squares.", 4, 9],
    ["Running total", "Start with the first number. Apply each change and enter the final total.", "Say the new total quietly before moving on. You can let go of the previous number.", 3, 8],
    ["Workshop instructions", "Read each instruction. Rebuild the list in the original order.", "Picture yourself doing each step. After practice, try repeating a real request back before writing it down.", 3, 6]
  ];
  const jobs = ["Label the bins","Count the elbows","Measure the pipe","Sketch the layout","Sort the bolts","Mark the centre","Check the drawing","Record the length","Pack the level","List the tools","Photograph the model","File the order"];
  const range = n => Array.from({length:n}, (_,i) => i);
  function sample(pool,n){
    const items = pool.slice();
    return range(n).map(() => items.splice(Math.floor(Math.random()*items.length),1)[0]);
  }
  function make(id,n){
    if(id===2){
      let total = 5 + Math.floor(Math.random()*10);
      const cues = [String(total)];
      for(let i=1;i<n;i++){
        const step = 1 + Math.floor(Math.random()*9);
        const subtract = total>=step && Math.random()<0.5;
        cues.push((subtract ? "− " : "+ ")+step);
        total += subtract ? -step : step;
      }
      return {cues, answer:[...String(total)], choices:range(10).map(String)};
    }
    const pool = id===3 ? jobs : id===1 ? range(9).map(i=>String(i+1)) : range(10).map(String);
    const cues = sample(pool,n);
    const answer = id===0 ? cues.slice().reverse() : cues.slice();
    const choices = id===3 ? sample([...cues,...sample(pool.filter(x=>!cues.includes(x)),2)],n+2) : pool;
    return {cues,answer,choices};
  }
  function adapt(id,n,score){
    return Math.max(2,Math.min(modules[id][4],n+score-1));
  }
  const dateKey = () => new Date().toLocaleDateString("sv-SE");
  const fresh = () => ({levels:modules.map(m=>m[3]), days:{}});
  function record(data,date,id,correct){
    const day = data.days[date] ??= [[],[],[],[]];
    const scores = day[id];
    if(scores.length>=3) return;
    scores.push(Number(correct));
    if(scores.length===3) data.levels[id]=adapt(id,data.levels[id],scores[1]+scores[2]);
  }
  if(typeof module!=="undefined" && module.exports){
    module.exports={make,adapt,fresh,record,modules};
    return;
  }
  const root=document.getElementById("memory");
  const key="soromath.memory.v1";
  let data=fresh(), warning="", id, round, index, input, daily, date, size;
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved && saved.levels.length===4 && saved.levels.every((n,i)=>Number.isInteger(n)&&n>=2&&n<=modules[i][4])
      && Object.values(saved.days).every(d=>Array.isArray(d)&&d.length===4&&d.every(a=>Array.isArray(a)&&a.length<=3&&a.every(v=>v===0||v===1)))) data=saved;
  } catch { warning="Saved history unavailable. This session starts fresh."; }
  const scores = i => data.days[date]?.[i] || [];
  const sum = a => a.reduce((x,y)=>x+y,0);
  const button = (action,label,primary=false,disabled=false) =>
    `<button type="button" data-action="${action}" class="${primary?'go':''}" ${disabled?'disabled':''}>${label}</button>`;
  function show(html,focus=true){
    root.innerHTML=(warning ? '<p role="alert">'+warning+'</p>' : '')+html;
    if(focus){
      const heading=root.querySelector("h2");
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
      root.scrollIntoView({block:"start"});
    }
  }
  const research = `<details><summary>What does the research show?</summary>
    <p>Working memory helps you keep information in mind while using it. Practice can improve performance on similar tasks. These exercises and the daily schedule have not been clinically tested. Scores cannot diagnose a memory problem.</p>
    <p><a href="https://pubmed.ncbi.nlm.nih.gov/36977764/" target="_blank" rel="noopener">Westwood et al. (2023) · 36 randomized ADHD trials</a> found improvements on verbal and spatial working-memory tests. Immediate reading and arithmetic outcomes did not reliably improve.</p>
    <p><a href="https://pubmed.ncbi.nlm.nih.gov/28856932/" target="_blank" rel="noopener">Dentz et al. (2020) · adults with ADHD</a> found gains on memory measures that lasted six months, with no corresponding improvement in everyday executive functioning.</p>
    <p><a href="https://pubmed.ncbi.nlm.nih.gov/26397109/" target="_blank" rel="noopener">Mawjee et al. (2015) · 97 students with ADHD</a> found no clear advantage for standard-length training over shorter practice and no evidence of broader benefits.</p>
    </details>`;
  function home(focus=true){
    date=dateKey();
    const done=sum(modules.map((_,i)=>scores(i).length));
    const days=Object.keys(data.days).sort().reverse();
    const cards=modules.map(([name,task],i)=>{
      const s=scores(i);
      return `<article><small>0${i+1} &nbsp; / &nbsp; ${s.length===3?sum(s)+' of 3 correct':s.length+' of 3 done'}</small>
        <h3>${name}</h3><p>${task}</p>
        ${button('start'+i,s.length===3?'Extra practice':s.length?'Resume':'Start module')}</article>`;
    }).join("");
    const history=modules.map(([name,,,base],i)=>{
      const checks=days.filter(d=>data.days[d][i].length).map(d=>data.days[d][i][0]);
      const fraction=a=>a.length?sum(a)+'/'+a.length:'—';
      return `<tr><th>${name} (${base})</th><td>${fraction(checks.slice(7,14))}</td><td>${fraction(checks.slice(0,7))}</td><td>${data.levels[i]}</td></tr>`;
    }).join("");
    show(`<small>SOROMATH &nbsp; / &nbsp; DAILY PRACTICE</small><h2>Working memory</h2>
      <div class="plan"><b>${done===12?'Daily practice complete':'Today · '+done+' of 12 rounds'}</b>
      <progress value="${done}" max="12"></progress>
      <p>${done===12?'Try a real task today. Repeat a short list of instructions, then check it against the original.':'Work at your own pace. Finish one module now and come back for the rest.'}</p>
      ${button('next',done===12?'Practise reverse digits':done?'Continue today’s practice':'Start today’s practice',true)}</div>
      <div class="cards">${cards}</div>
      <details><summary>Progress · ${days.filter(d=>data.days[d].every(a=>a.length===3)).length} complete days</summary>
      <p>Round 1 uses the same number of items each day, shown in brackets. Compare correct answers across your last seven practice days per module and the seven before that. Small samples can fluctuate.</p>
      <table><thead><tr><th>Check</th><th>Prior 7</th><th>Last 7</th><th>Practice size</th></tr></thead><tbody>${history}</tbody></table>
      <p>Rounds 2 and 3 use your practice size. Two correct answers add one item next time. Two misses remove one, within the module limits. Extra practice is unscored. History stays in this browser.</p></details>${research}`,focus);
  }
  function start(i){
    id=i;
    date=dateKey();
    daily=scores(id).length<3;
    size=daily&&!scores(id).length ? modules[id][3] : data.levels[id];
    round=make(id,size);
    index=0;
    input=[];
    show(header()+`<p>${modules[id][1]}</p><p class="plan">${modules[id][2]}</p>
      ${button("cue","Show first item",true)}`);
  }
  function header(){
    const n=scores(id).length;
    return `<div class="row">${button("home","← Modules")}<small>${daily?(n?'Practice':'Daily check')+' · '+(n+1)+'/3':'Extra practice'} · ${size} items</small></div><h2>${modules[id][0]}</h2>`;
  }
  function cue(){
    const value=round.cues[index];
    const content=id===1?'<div class="grid">'+round.choices.map(x=>`<span class="${x===value?'lit':''}">${x}</span>`).join("")+'</div>':`<strong>${value}</strong>`;
    show(header()+`<div class="stage" aria-live="polite">Item ${index+1} of ${size}${content}</div>
      ${button("advance",index===size-1?"Hide and answer":"Next item",true)}`);
  }
  function answer(){
    const prompt=["Enter the digits backwards","Tap the squares in order","Enter the final total","Select the steps in order"][id];
    const keys=round.choices.map((x,i)=>button('pick'+i,x,false,id!==2&&input.includes(x))).join("");
    show(header()+`<p>${prompt}</p><div class="entry" aria-live="polite">${input.join(id===2?'':' → ')||'…'}</div>
      <div class="${id===3?'jobs':'grid'}">${keys}</div><div class="row">
      ${button('undo','Undo',false,!input.length)}${button('skip',daily?'Reveal (counts as miss)':'Show answer')}${button('check','Check',true,!input.length)}</div>`);
  }
  function check(skip){
    const correct=!skip && input.join('|')===round.answer.join('|');
    const join=a=>a.join(id===2?'':' → ');
    if(daily){
      record(data,date,id,correct);
      try { localStorage.setItem(key,JSON.stringify(data)); }
      catch { warning="Storage unavailable. Progress lasts only until this page closes."; }
    }
    const finished=daily&&scores(id).length===3;
    const complete=finished&&data.days[date].every(a=>a.length===3);
    show(`<small>${modules[id][0]} · ${daily?'Round '+scores(id).length+' of 3':'Extra practice'}</small>
      <h2>${skip?'Answer revealed':correct?'Correct':'Compare the answers'}</h2>
      <p>Shown &nbsp; ${round.cues.join(' → ')}</p>
      ${correct?'':'<p>Your answer &nbsp; '+(join(input)||'—')+'</p>'}
      <p class="plan"><b>Correct answer</b> &nbsp; ${join(round.answer)}</p>
      ${skip&&daily?'<p>Revealed answers count as a miss.</p>':''}
      ${finished?'<p>'+sum(scores(id))+' of 3 correct. Next practice size is '+data.levels[id]+'.</p>':''}
      ${complete?'<p>All 12 rounds complete for today.</p>':button(finished?'next':'start'+id,finished?'Next module':daily?'Next round':'Another round',true)}
      ${button('home','Back to modules')}`);
  }
  root.addEventListener("click",e=>{
    const a=e.target.dataset.action;
    if(!a)return;
    if(a==='home')return home();
    if(a==='next'){
      date=dateKey();
      return start(Math.max(0,modules.findIndex((_,i)=>scores(i).length<3)));
    }
    if(a.startsWith('start'))return start(+a.slice(5));
    if(a==='cue')return cue();
    if(a==='advance')return ++index<size?cue():answer();
    if(a==='check'||a==='skip')return check(a==='skip');
    if(a==='undo')input.pop();
    if(a.startsWith('pick')&&input.length<(id===2?2:size))input.push(round.choices[+a.slice(4)]);
    answer();
  });
  document.getElementById("memorybutton").addEventListener("click",()=>{
    if(date!==dateKey())home(false);
  });
  home(false);
})();

