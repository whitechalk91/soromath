const verbalCore = (() => {
  "use strict";
  const count=20, passing=17;
  let sequence=0;
  const defaultSelection=q=>q.kind==="groups"?0:null;
  function create(module,stage,random=Math.random){
    const questions=verbalBank.deck(module,stage,random);
    return {id:Date.now().toString(36)+"-"+(++sequence)+"-"+Math.floor(random()*1e9).toString(36),module,stage,questions,index:0,responses:[],selected:defaultSelection(questions[0]),elapsedMs:0};
  }
  const finished=session=>session.index===count;
  const revealed=session=>!finished(session)&&session.responses.length>session.index;
  function submit(session,selected,ms){
    if(finished(session)||revealed(session)||!Number.isFinite(ms)||ms<0) return null;
    const result=verbalBank.grade(session.questions[session.index],selected);
    if(!result) return null;
    const response={selected,ms,...result};
    session.responses.push(response); session.selected=selected; session.elapsedMs=0;
    return response;
  }
  function next(session){
    if(!revealed(session)) return false;
    session.index++;
    session.selected=finished(session)?null:defaultSelection(session.questions[session.index]); session.elapsedMs=0;
    return true;
  }
  function metrics(session){
    let correct=0,timeMs=0,streak=0,bestStreak=0;
    for(const response of session.responses){correct+=Number(response.correct);timeMs+=response.ms;streak=response.correct?streak+1:0;bestStreak=Math.max(streak,bestStreak);}
    const attempts=session.responses.length;
    return {attempts,correct,timeMs,streak,bestStreak,accuracy:attempts?100*correct/attempts:null,averageMs:attempts?timeMs/attempts:null};
  }
  function pack(session){
    if(!session) return null;
    return {id:session.id,module:session.module,stage:session.stage,index:session.index,selected:session.selected,elapsedMs:session.elapsedMs,
      questions:session.questions.map(q=>({id:q.id,choices:q.choices.map(c=>c.id)})),responses:session.responses.map(({selected,ms})=>({selected,ms}))};
  }
  function restore(saved,module){
    if(!saved||saved.module!==module||typeof saved.id!=="string"||saved.id.length>100||![1,2,3].includes(saved.stage)) return null;
    if(!Array.isArray(saved.questions)||saved.questions.length!==count||!Array.isArray(saved.responses)||saved.responses.length>count) return null;
    if(!Number.isInteger(saved.index)||saved.index<0||saved.index>count) return null;
    if(saved.responses.length!==saved.index&&!(saved.index<count&&saved.responses.length===saved.index+1)) return null;
    if(saved.questions.some(q=>!q||typeof q.id!=="string"||!Array.isArray(q.choices))||saved.responses.some(r=>!r||typeof r!=="object")) return null;
    const questions=saved.questions.map(q=>verbalBank.question(q.id,q.choices));
    if(questions.some(q=>!q||q.module!==module||q.stage!==saved.stage)||new Set(questions.map(q=>q.id)).size!==count) return null;
    const session={id:saved.id,module,stage:saved.stage,questions,index:0,responses:[],selected:defaultSelection(questions[0]),elapsedMs:0};
    for(const response of saved.responses){
      if(!submit(session,response.selected,response.ms)) return null;
      if(session.responses.length<=saved.index) next(session);
    }
    if(revealed(session)) session.selected=session.responses[session.index].selected;
    else if(!finished(session)){
      if(saved.selected!==defaultSelection(questions[session.index])&&!verbalBank.valid(questions[session.index],saved.selected)) return null;
      session.selected=saved.selected;
      session.elapsedMs=Number.isFinite(saved.elapsedMs)&&saved.elapsedMs>=0?saved.elapsedMs:0;
    }
    return session;
  }
  const emptyEntry=()=>({best:[0,0,0],totals:{attempts:0,correct:0,timeMs:0,completed:0,bestStreak:0},session:null,lastRecordedId:null});
  function fresh(){return {version:1,active:"reading",modules:Object.fromEntries(verbalBank.modules.map(m=>[m.id,emptyEntry()]))};}
  function recommended(entry){const stage=entry.best.findIndex(score=>score<passing);return stage<0?3:stage+1;}
  const mastered=entry=>entry.best.every(score=>score>=passing);
  function record(entry,session,response){
    entry.totals.attempts++; entry.totals.correct+=Number(response.correct); entry.totals.timeMs+=response.ms;
    const stats=metrics(session); entry.totals.bestStreak=Math.max(entry.totals.bestStreak,stats.bestStreak);
    if(stats.attempts===count&&entry.lastRecordedId!==session.id){
      entry.best[session.stage-1]=Math.max(entry.best[session.stage-1],stats.correct);
      entry.totals.completed++; entry.lastRecordedId=session.id;
    }
  }
  function serialize(data){
    return {version:1,active:data.active,modules:Object.fromEntries(verbalBank.modules.map(({id})=>[id,{...data.modules[id],session:pack(data.modules[id].session)}]))};
  }
  function read(saved){
    const data=fresh();
    if(!saved||saved.version!==1) return data;
    if(verbalBank.modules.some(m=>m.id===saved.active)) data.active=saved.active;
    for(const {id} of verbalBank.modules){
      const old=saved.modules?.[id],entry=data.modules[id]; if(!old||typeof old!=="object") continue;
      if(Array.isArray(old.best)&&old.best.length===3&&old.best.every(n=>Number.isInteger(n)&&n>=0&&n<=count)) entry.best=[...old.best];
      const t=old.totals;
      if(t&&["attempts","correct","completed","bestStreak"].every(k=>Number.isSafeInteger(t[k])&&t[k]>=0)&&t.correct<=t.attempts&&Number.isFinite(t.timeMs)&&t.timeMs>=0) entry.totals={attempts:t.attempts,correct:t.correct,timeMs:t.timeMs,completed:t.completed,bestStreak:t.bestStreak};
      entry.session=restore(old.session,id);
      entry.lastRecordedId=typeof old.lastRecordedId==="string"&&old.lastRecordedId.length<=100?old.lastRecordedId:null;
    }
    return data;
  }
  function wordDiff(original,comparison){
    const a=original.match(/\S+\s*/g)||[], b=comparison.match(/\S+\s*/g)||[];
    const dp=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));
    for(let i=a.length-1;i>=0;i--) for(let j=b.length-1;j>=0;j--) dp[i][j]=a[i].trim()===b[j].trim()?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);
    const left=a.map(text=>({text,changed:true})),right=b.map(text=>({text,changed:true}));
    let i=0,j=0;
    while(i<a.length&&j<b.length){
      if(a[i].trim()===b[j].trim()){left[i++].changed=false;right[j++].changed=false;}
      else if(dp[i+1][j]>=dp[i][j+1]) i++; else j++;
    }
    return {original:left,comparison:right};
  }
  return {count,passing,create,finished,revealed,submit,next,metrics,pack,restore,fresh,recommended,mastered,record,serialize,read,wordDiff};
})();
