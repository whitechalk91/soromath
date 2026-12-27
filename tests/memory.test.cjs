const {test}=require('node:test');
const assert=require('node:assert/strict');
const {make,adapt,record,fresh,modules}=require('../memory.js');
test('valid questions at every size',()=>{
 for(let id=0;id<4;id++)for(let n=2;n<=modules[id][4];n++)for(let r=0;r<100;r++){
   const {cues,answer,choices}=make(id,n);
   assert.equal(cues.length,n);
   assert.ok(answer.every(x=>choices.includes(x)));
   assert.equal(new Set(choices).size,choices.length);
   if(id===2)assert.equal(answer.join(''),String(cues.reduce((s,v)=>s+Number(v.replace('−','-').replace(' ','')),0)));
   else assert.deepEqual(answer,id===0?cues.reverse():cues);
 }
});
test('daily checks excluded from adaptation, history isolated and capped',()=>{
 const d=fresh();
 for(const ok of [false,true,true,false])record(d,'a',0,ok);
 assert.deepEqual(d.days.a[0],[0,1,1]);
 assert.deepEqual(d.levels,[4,4,3,3]);
 for(const ok of [true,false,false])record(d,'b',0,ok);
 assert.equal(d.levels[0],3);
 assert.equal(adapt(3,6,2),6);
 assert.equal(adapt(1,2,0),2);
 assert.equal(adapt(2,5,1),5);
});
test('complete a day through the rendered controls and restore after reopening',()=>{
 const vm=require('node:vm');
 const src=require('node:fs').readFileSync(require.resolve('../memory.js'),'utf8');
 let saved,click;
 const root={querySelector:()=>({focus(){}}),scrollIntoView(){},addEventListener(t,fn){click=fn}};
 const load=()=>vm.runInNewContext(src,{
   document:{getElementById:id=>id==='memory'?root:{addEventListener(){}}},
   localStorage:{getItem:()=>saved,setItem:(k,v)=>saved=v}
 });
 function act(action){
   assert.ok(root.innerHTML.includes('data-action="'+action+'"'),action);
   click({target:{dataset:{action}}});
 }
 load();
 for(let i=0;i<4;i++)for(let j=0;j<3;j++){
   act(j?'start'+i:'next');
   act('cue');
   const cues=[];
   for(let k=0;k<modules[i][3];k++){
     cues.push(root.innerHTML.match(i===1?/class="lit">([^<]+)/:/<strong>([^<]+)/)[1]);
     act('advance');
   }
   const expected=i===0?cues.reverse():i===2?[...String(cues.reduce((s,x)=>s+Number(x.replace('−','-').replace(' ','')),0))]:cues;
   for(const v of expected){
     const option=[...root.innerHTML.matchAll(/data-action="(pick\d+)"[^>]*>([^<]+)/g)].find(m=>m[2]===v);
     act(option[1]);
   }
   act('check');
   assert.match(root.innerHTML,/<h2>Correct/);
   if(i===0&&j===2)load();
 }
 load();
 assert.match(root.innerHTML,/Daily practice complete/);
 assert.deepEqual(JSON.parse(saved).levels,[4,5,4,4]);
});
