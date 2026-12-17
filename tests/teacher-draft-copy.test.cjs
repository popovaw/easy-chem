const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../teacher/builder.js'),'utf8');
const start=source.indexOf('function showDraftEditor()');
const end=source.indexOf('async function loadDrafts()',start);
assert(start>=0&&end>start);
const editorCode=source.slice(start,end);
function setup({view='library',selected=[],confirmResult=true}={}){
 const nodes=new Map();
 const newNode=(id,review=false)=>({id,style:{display:view==='library'&&id!=='draft-picker'&&!review?'none':''},hidden:false,open:id==='draft-picker',value:'',textContent:'',checked:false,hasAttribute:key=>key==='data-review'&&review,replaceChildren(){this.children=[];},scrollIntoView(){this.scrolled=true;}});
 const $=id=>{if(!nodes.has(id))nodes.set(id,newNode(id));return nodes.get(id);};
 const sections=[$('draft-picker'),$('bank'),$('selected'),$('delivery'),$('assignments'),$('guest-works')];
 for(const id of ['assignments','guest-works']){
  $(id).hasAttribute=key=>key==='data-review';
  $(id).style.display=view==='library'?'':'none';
 }
 $('workspace-title').textContent=view==='library'?'Мои работы':'Создать работу';
 $('save-status').textContent='Сохранено: прежнее';
 $('delivery').children=['old panel'];
 let clicks=[];
 const location={href:'https://easy-chem.pages.dev/teacher/builder.html'+(view==='library'?'?view=library':'')};
 const ctx=vm.createContext({$,URL,location,history:{state:null,replaceState(_s,_t,next){location.href=new URL(next,location.href).href;clicks.push('navigate');}},
  document:{querySelectorAll(selector){assert.equal(selector,'#workspace > *');return sections;}},selected,lastExam:'oge',
  confirm(){clicks.push('confirm');return confirmResult;},
  renderSelected(){clicks.push('render');},async loadBank(){clicks.push('loadBank');},notice(msg){clicks.push(msg);}});
 vm.runInContext(editorCode+'\nglobalThis.open=openDraftCopy;',ctx);
 return {$,ctx,clicks,location};
}
const draft={exam_type:'ege',title:'Оригинал',mode:'control',shuffle_questions:true,questions:[{id:'question',answer:'1',body:'Тест'}]};
test('opening a copy from saved works restores editor, hides reports and loads draft',async()=>{
 const t=setup();
 await t.ctx.open(draft);
 assert.equal(t.$('workspace-title').textContent,'Создать работу');
 assert.equal(t.$('bank').style.display,'');
 assert.equal(t.$('selected').style.display,'');
 assert.equal(t.$('assignments').style.display,'none');
 assert.equal(t.$('guest-works').style.display,'none');
 assert.equal(new URL(t.location.href).searchParams.has('view'),false);
 assert.equal(t.$('draft-picker').open,false);
 assert.equal(t.$('exam').value,'ege');assert.equal(t.ctx.lastExam,'ege');
 assert.equal(t.$('mode').value,'control');assert.equal(t.$('shuffle').checked,true);
 assert.equal(t.$('title').value,'');assert.equal(t.$('save-status').textContent,'');
 assert(t.$('delivery').hidden);assert.deepEqual(t.$('delivery').children,[]);
 assert.equal(t.ctx.selected.length,1);assert.notEqual(t.ctx.selected[0],draft.questions[0]);
 t.ctx.selected[0].answer='2';assert.equal(draft.questions[0].answer,'1');
 assert(t.$('selected-title').scrolled);
 assert.deepEqual(t.clicks.slice(0,3),['navigate','render','loadBank']);
});
test('cancel preserves unsaved work and library visibility',async()=>{
 const initial=[{id:'unsaved'}],t=setup({selected:initial,confirmResult:false});
 await t.ctx.open(draft);
 assert.equal(t.ctx.selected,initial);assert.equal(t.$('bank').style.display,'none');
 assert.equal(new URL(t.location.href).searchParams.get('view'),'library');
 assert.deepEqual(t.clicks,['confirm']);
});
test('opening a copy in the composer does not navigate or change page layout',async()=>{
 const t=setup({view:'editor'});await t.ctx.open(draft);
 assert.equal(t.$('bank').style.display,'');
 assert.equal(t.$('assignments').style.display,'none');
 assert(!t.clicks.includes('navigate'));
 assert.equal(t.ctx.selected[0].id,'question');
});
test('saved work button calls the tested function through owner guard',()=>{
 assert.match(source,/button\('Открыть копию',\(\)=>run\(\(\)=>openDraftCopy\(d\)\)\)/);
});
test('assigned-work visibility and empty state agree in both views',async()=>{
 const a=source.indexOf('async function loadAssignments()'),b=source.indexOf('async function loadGuestWorks()',a);assert(a>=0&&b>a);
 function execute(view,works,submissions){
  const area={children:[],replaceChildren(){this.children=[];},append(...nodes){this.children.push(...nodes);}};
  const tables={ec_assigned_works:works,ec_work_submissions:submissions,ec_teacher_links:[],ec_work_drafts:[]};
  const client={from(table){const q={select(){return q;},eq(){return q;},order(){return q;},limit(){return q;},then(resolve){resolve({data:tables[table],error:null});}};return q;}};
  const mk=(tag,text='')=>({tag,text,children:[],append(...nodes){this.children.push(...nodes);}});
  const ctx=vm.createContext({client,owner:'teacher',ensureOwner(){},$:()=>area,mk,URLSearchParams,location:{search:view?'?view='+view:''}});
  vm.runInContext(source.slice(a,b)+'\nglobalThis.load=loadAssignments;',ctx);
  return ctx.load().then(()=>area.children);
 }
 const w={id:'a',student_id:'student',title:'Учебная',questions:[]};
 const rows=await execute('library',[w],[]);
 assert.equal(rows.length,1);assert.equal(rows[0].tag,'article');assert.equal(rows[0].children[1].text,'Ожидает выполнения');
 const none=await execute('library',[],[]);
 assert.equal(none[0].text,'Пока нет назначенных работ.');
 const review=await execute('review',[w],[]);
 assert.equal(review[0].text,'Пока нет выполненных назначенных работ.');
});
