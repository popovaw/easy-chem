const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const base=path.join(__dirname,'../chemfit');
const read=name=>fs.readFileSync(path.join(base,name),'utf8');
function setup(saved={}){
  const root={innerHTML:''}, listeners={}, values=new Map([['chemfit-reactions-progress-v1',JSON.stringify(saved)]]);
  const reviewCount={textContent:''}, grid={appendChild(e){this.entry=e;}};
  const input={value:'',focus(){},selectionStart:0,selectionEnd:0,setSelectionRange(){}};
  const document={
    readyState:'loading',head:{appendChild(){}},createElement:()=>({dataset:{}}),
    querySelector:s=>s==='.modules-grid'?grid:s==='.cf87-review-count'?reviewCount:null,
    getElementById:id=>id==='app'?root:id==='rx-answer'?input:null,
    addEventListener:(name,fn)=>{listeners[name]=fn;},
    write(html){const m=html.match(/src="\.\/([^"]+)"/);assert(m,html);vm.runInContext(read(m[1]),ctx);}
  };
  const localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,String(v))};
  const ctx=vm.createContext({window:{scrollTo(){}},document,localStorage,console,renderHome(){root.innerHTML='HOME';},
    cf87ReviewStart(){root.innerHTML='ORIGINAL REVIEW'},cf87Reviewable(){return []}});
  vm.runInContext(read('reactions-808.js'),ctx);
  const trainer=read('reactions-trainer.js');
  // Expose state from the real module only in this VM.
  const end='  renderHome();\n})();';
  assert(trainer.includes(end));
  vm.runInContext(trainer.replace(end,'  globalThis.debug={all,rxParts,rxCompare,eligible,topicMatches,approvedAlternatives,matchesApproved,conditionText,start,home,getSession:()=>session,getProgress:()=>progress};\n'+end),ctx);
  const rows=ctx.window.CF_RX_DATA, api=ctx.debug;
  const click=(action,data={})=>listeners.click({target:{closest:()=>({dataset:{rxAction:action,...data}})}});
  const pickTopic=value=>listeners.change({target:{id:'rx-topic',value}});
  return {ctx,rows,api,root,grid,reviewCount,input,click,pickTopic,values};
}
const plain=x=>JSON.parse(JSON.stringify(x));
function dateOffset(n){const d=new Date();d.setDate(d.getDate()+n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
test('synchronous loader and exact expert gate; all IDs and level totals',()=>{
  const {rows,api,grid}=setup();
  assert.equal(rows.length,1134);assert.equal(new Set(rows.map(x=>x.id)).size,1134);
  assert.equal(new Set(rows.map(x=>x.n)).size,1134);
  assert.equal(api.all.length,1082);
  assert(rows.every(r=>r.verified===(r.expert==='Утвердить')));
  assert.equal(rows.filter(r=>r.expert==='Изменить').length,11);
  assert.equal(rows.filter(r=>!r.expert).length,41);
  for(const [level,n] of [['easy',212],['medium',426],['pleasant',444]])assert.equal(api.all.filter(r=>r.rxLevel===level).length,n);
  assert(grid.entry.innerHTML.includes('1082 реакций'));
});
test('every approved equation is recognized, without given annotations, in reversed term order and with scaled coefficients',()=>{
  const {api}=setup();
  for(const r of api.all){
    const parts=api.rxParts(r.equation);assert(parts,r.id);
    assert(api.rxCompare(r.equation,r.equation),r.id);
    for(const factor of [1,2]){
      const answer=parts.map(side=>Array.from(side).reverse().map(x=>(x.coef*factor===1?'':x.coef*factor)+x.formula).join(' + ')).join(' -> ');
      assert(api.rxCompare(answer,r.equation),r.id+' '+answer);
    }
    const sides=plain(parts);sides[1][0].coef+=1;
    const incorrect=sides.map(side=>side.map(x=>(x.coef===1?'':x.coef)+x.formula).join('+')).join('→');
    assert(!api.rxCompare(incorrect,r.equation),r.id+' changed coefficient');
  }
});
test('checker respects formula case, accepts subscripts, arrows, optional conditions, not wrong coefficients',()=>{
  const {api}=setup(), cmp=api.rxCompare;
  assert(!cmp('Co+Cl2→CoCl2','CO+Cl2→COCl2'));
  assert(cmp('2H₂ + O₂ = 2H₂O','2H2 + O2 → 2H2O'));
  assert(cmp('Na2O2+2H2O→2NaOH+H2O2','Na2O2 + 2H2O → [охлаждение] 2NaOH + H2O2'));
  assert(cmp('CO2+Ca(OH)2→CaCO3+H2O','CO2 + Ca(OH)2(изб.) → CaCO3 + H2O'));
  assert(cmp('2Fe+6H2SO4→Fe2(SO4)3+3SO2+6H2O','2Fe+6H2SO4(конц., изб.)→Fe2(SO4)3+3SO2+6H2O'));
  assert(!cmp('H2+O2→H2O','2H2+O2→2H2O'));
  assert(!cmp('0H2+O2→2H2O','2H2+O2→2H2O'));
  assert(!cmp('NaOH+HCl→NaCl+H2O+H2O','NaOH+HCl→NaCl+H2O'));
});
test('conditions shown wherever stored separately; different temperatures do not share answers',()=>{
  const t=setup(),{api,root,values,click}=t;
  assert.equal(api.all.filter(r=>api.conditionText(r)).length,95);
  const hot=api.all.find(r=>r.id==='EC-CH-0758'),cold=api.all.find(r=>r.id==='EC-CH-0338');
  assert(!api.matchesApproved(cold.equation,hot));
  values.set('chemfit-reactions-progress-v1',JSON.stringify({[hot.id]:{hard:true}}));
  t.ctx.cf87ReviewStart();
  assert(root.innerHTML.includes('Условие: нагревание'));
  click('reveal');assert(root.innerHTML.includes('NaClO<sub>3</sub>'));
});
test('both distinct approved alternatives are accepted only for identical reactants and conditions',()=>{
  const {api}=setup();
  const pairs=[['EC-CH-0769','EC-CH-A212'],['EC-CH-0780','EC-CH-A185']];
  for(const [a,b] of pairs){
    const x=api.all.find(r=>r.id===a),y=api.all.find(r=>r.id===b);
    assert.equal(api.approvedAlternatives(x).length,2);
    assert(api.matchesApproved(y.equation,x));assert(api.matchesApproved(x.equation,y));
  }
  assert.equal(api.approvedAlternatives(api.all.find(r=>r.id==='EC-CH-0503')).length,1);
});
test('secondary topic is available and count matches actual exercise pool; empty filter disables exercises',()=>{
  const t=setup();t.click('open');t.pickTopic('Водород');
  let expected=t.api.all.filter(r=>r.level==='easy'&&(r.topic==='Водород'||r.extra.split(';').map(x=>x.trim()).includes('Водород'))).length;
  assert(expected>0);assert.equal(t.api.eligible().length,expected);
  assert(t.root.innerHTML.includes('Попроще · '+expected));
  t.click('start',{mode:'cards'});assert(t.api.getSession().items.every(r=>t.api.topicMatches(r,'Водород')));
  const topics=['Водород','Кислород','Кремний','Углерод'];
  const levels=['easy','medium','pleasant'];
  for(const topic of topics)for(const level of levels){
    t.click('open');t.pickTopic(topic);t.click('level',{level});
    if(!t.api.eligible().length){assert(t.root.innerHTML.includes('пока нет утверждённых реакций'));assert(/data-mode="cards" disabled/.test(t.root.innerHTML));}
  }
});
test('review queue, local persistence by stable ID, interval and reload',()=>{
  const {api}=setup();
  const difficult=api.all.find(r=>r.level==='pleasant'),easy=api.all.find(r=>r.level==='easy');
  const held=api.all.find(r=>r.level==='medium');
  const saved={[difficult.id]:{level:1,hard:true},[easy.id]:{level:1,due:dateOffset(-1)},[held.id]:{level:2,due:dateOffset(7)},'retired-id':{hard:true}};
  const t=setup(saved);assert.equal(t.reviewCount.textContent,2);
  t.ctx.cf87ReviewStart();
  const initial=t.api.getSession();assert.equal(initial.items.length,2);assert(initial.items.some(x=>x.id===difficult.id));assert(initial.items.some(x=>x.id===easy.id));
  const first=initial.items[0];t.click('reveal');t.click('grade',{known:'yes'});
  const second=initial.items[1];t.click('reveal');t.click('grade',{known:'no'});
  const p=JSON.parse(t.values.get('chemfit-reactions-progress-v1'));
  assert.equal(p[first.id].hard,false);assert(p[first.id].due>dateOffset(0));assert.equal(p[second.id].hard,true);assert(p['retired-id'].hard);
  const reloaded=setup(p);assert.equal(reloaded.reviewCount.textContent,1);
  reloaded.ctx.cf87ReviewStart();assert.equal(reloaded.api.getSession().items[0].id,second.id);assert.equal(reloaded.api.getSession().items.length,1);
});
test('typing feedback and local progress update in actual click handlers',()=>{
  const t=setup();t.click('open');t.click('start',{mode:'ege'});const item=t.api.getSession().items[0];
  t.input.value=item.equation;t.click('check');assert(t.root.innerHTML.includes('Верно!'));
  t.click('grade',{known:'yes'});assert(JSON.parse(t.values.get('chemfit-reactions-progress-v1'))[item.id].lastCorrect);
});
test('updated references are scheduled once without resetting existing progress or rechecking unchanged old IDs',()=>{
  const changed='EC-CH-0283',unchanged='EC-CH-0287';
  const saved={[changed]:{level:3,due:dateOffset(30),hard:false},[unchanged]:{level:3,due:dateOffset(30),hard:false}};
  const t=setup(saved);
  assert.equal(t.reviewCount.textContent,1);
  assert.equal(JSON.parse(t.values.get('chemfit-reactions-progress-v1'))[changed].level,3);
  t.ctx.cf87ReviewStart();assert.equal(t.api.getSession().items[0].id,changed);
  t.click('reveal');t.click('grade',{known:'yes'});
  const p=JSON.parse(t.values.get('chemfit-reactions-progress-v1'));
  assert.equal(p[changed].bankRevision,'2026-12-16');assert.equal(p[changed].level,4);
  assert.deepEqual(p[unchanged],saved[unchanged]);
  assert.equal(setup(p).reviewCount.textContent,'▶');
});
function atoms(raw){
  const sum={};
  for(const part of raw.split(/[⋅·∙]/)){
    const prefix=part.match(/^\d+/),factor=prefix?Number(prefix[0]):1,formula=prefix?part.slice(prefix[0].length):part;
    let i=0;
    function parse(close){
      const result={};
      const add=(k,n)=>{result[k]=(result[k]||0)+n;};
      const num=()=>{const x=formula.slice(i).match(/^\d+/);if(!x)return 1;i+=x[0].length;return +x[0];};
      while(i<formula.length){
        const c=formula[i];
        if(c===close){i++;return result;}
        if(c==='('||c==='['){i++;const v=parse(c==='('?')':']'),n=num();for(const [k,count] of Object.entries(v))add(k,count*n);continue;}
        const el=formula.slice(i).match(/^[A-Z][a-z]?/);assert(el,raw+' at '+i);i+=el[0].length;add(el[0],num());
      }
      assert(!close,raw+' missing '+close);return result;
    }
    for(const [k,n] of Object.entries(parse(null)))sum[k]=(sum[k]||0)+n*factor;
  }
  return sum;
}
test('atom count is conserved for all 1082 approved molecular equations (not a feasibility test)',()=>{
  const {api}=setup();
  for(const r of api.all){
    const sides=api.rxParts(r.equation).map(side=>{
      const total={};
      for(const x of side)for(const [k,n] of Object.entries(atoms(x.formula)))total[k]=(total[k]||0)+n*x.coef;
      return Object.fromEntries(Object.entries(total).sort());
    });
    assert.deepEqual(plain(sides[0]),plain(sides[1]),r.id+' '+r.equation);
  }
});
