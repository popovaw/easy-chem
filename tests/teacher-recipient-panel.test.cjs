const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../teacher/builder.js'),'utf8');
const start=source.indexOf('const examName=value=>'),end=source.indexOf('async function loadAssignments()',start);
assert(start>=0&&end>start);
class Node{
 constructor(tag,text=''){this.tag=tag;this.text=text;this.children=[];this.value='';this.disabled=false;this.events={};}
 append(...nodes){this.children.push(...nodes);}
 add(node){this.children.push(node);}
 setAttribute(k,v){this[k]=v;}
 addEventListener(name,fn){this.events[name]=fn;}
}
const queryNodes=(node,filter)=>[node,...node.children.flatMap(child=>queryNodes(child,filter))].filter(filter);
const texts=node=>queryNodes(node,n=>!!n.text).map(n=>n.text);
const buttons=(node,title)=>queryNodes(node,n=>n.tag==='button'&&n.text===title);
function setup({links=[],groups=[],members=[],confirm=true}={}){
 const tables={ec_teacher_links:links,ec_classes:groups,ec_class_members:members},writes=[],notices=[],queries=[];
 const client={from(table){let filters=[],write=null;const q={select(){return q;},eq(k,v){filters.push([k,v]);return q;},insert(v){write=v;return q;},single(){return q;},then(resolve){queries.push({table,filters});if(write){writes.push({table,rows:write});resolve({error:null,data:{token:'synthetic-token'}});}else resolve({error:null,data:(tables[table]||[]).filter(row=>filters.every(([k,v])=>row[k]===v))});}};return q;}};
 const mk=(tag,text)=>new Node(tag,text),button=(title,fn)=>Object.assign(new Node('button',title),{click:fn});
 const ctx=vm.createContext({mk,button,client,owner:'teacher',ensureOwner(){},run:fn=>fn(),Option:class extends Node{constructor(title,v){super('option',title);this.value=v;}},confirm:()=>confirm,crypto:{randomUUID:()=> 'batch'},notice:msg=>notices.push(msg),async loadDrafts(){},async loadAssignments(){},async loadGuestWorks(){},location:{origin:'https://example.test'},isWritten:q=>q.answerMode==='file',validWritten:q=>q.maxPoints>0,Set});
 vm.runInContext(source.slice(start,end)+'\nglobalThis.panel=assignmentPanel;',ctx);
 return {panel:ctx.panel,writes,notices,queries};
}
const draft={id:'draft',exam_type:'oge',questions:[{answerMode:'set'}]};
const l=(id,exam_type,status='accepted')=>({teacher_id:'teacher',student_id:id,student_name:'Учебный '+id,exam_type,status});
test('OGE work can be sent to an accepted EGE student',async()=>{
 const t=setup({links:[l('test','ege')]});
 const panel=await t.panel(draft),picker=queryNodes(panel,n=>n.tag==='select')[0],send=buttons(panel,'Назначить')[0];
 assert.deepEqual(picker.children.map(n=>n.value),['','s:test']);
 assert(picker.children[1].text.includes('ЕГЭ'));
 assert(send.disabled);
 picker.value='s:test';picker.events.change();await send.click();
 assert.equal(t.writes[0].rows[0].student_id,'test');
 assert.equal(t.writes[0].rows[0].draft_id,'draft');
});
test('EGE work can be sent to an accepted OGE student; duplicate accepted links are merged',async()=>{
 const t=setup({links:[l('a','oge'),l('a','ege'),l('b','oge'),l('b','ege','pending')]});
 const panel=await t.panel({...draft,exam_type:'ege'}),picker=queryNodes(panel,n=>n.tag==='select')[0],send=buttons(panel,'Назначить')[0];
 assert.deepEqual(picker.children.map(n=>n.value),['','s:a','s:b']);
 assert(picker.children[1].text.includes('ЕГЭ')&&picker.children[1].text.includes('ОГЭ'));
 picker.value='s:b';picker.events.change();await send.click();
 assert.equal(t.writes[0].rows.length,1);assert.equal(t.writes[0].rows[0].student_id,'b');
});
test('pending pupil is explained and cannot appear as assignable',async()=>{
 const panel=await setup({links:[l('pending','oge','pending')]}).panel(draft);
 assert(texts(panel).some(x=>x.includes('Ожидают подтверждения: 1')));
 assert.equal(buttons(panel,'Назначить').length,0);
});
test('all accepted students and nonempty classes regardless of work exam, no pending recipients',async()=>{
 const t=setup({links:[l('a','oge'),l('b','ege'),l('c','oge','pending')],
 groups:[{id:'group',name:'Группа',teacher_id:'teacher',exam_type:'ege'},{id:'empty',name:'Пусто',teacher_id:'teacher',exam_type:'oge'}],
 members:[{class_id:'group',teacher_id:'teacher',exam_type:'ege',student_id:'b'}, {class_id:'group',teacher_id:'teacher',exam_type:'ege',student_id:'c'}]});
 const panel=await t.panel(draft),select=queryNodes(panel,n=>n.tag==='select')[0],send=buttons(panel,'Назначить')[0];
 assert.deepEqual(select.children.map(n=>n.value),['','s:a','s:b','c:group']);
 assert(send.disabled);
 select.value='c:group';select.events.change();assert(!send.disabled);
 await send.click();
 assert.equal(t.writes.length,1);assert.equal(t.writes[0].table,'ec_assigned_works');
 assert.equal(t.writes[0].rows.length,1);
 assert.equal(t.writes[0].rows[0].student_id,'b');
 assert.equal(t.writes[0].rows[0].class_id,'group');
});
test('written assignments do not show guest link',async()=>{
 const t=setup({links:[l('test','ege')]});
 const p=await t.panel({...draft,questions:[{answerMode:'file',maxPoints:2}]});
 assert.equal(buttons(p,'Создать ссылку без регистрации').length,0);
 assert(texts(p).some(x=>x.includes('только зарегистрированным ученикам')));
});
test('saved step includes exam and count, hides emptied selection, and new selection reopens editor',()=>{
 assert.match(source,/mk\('h2',data\.title\),mk\('p',examName\(data\.exam_type\)\+' · заданий: '\+\(data\.questions\|\|\[\]\)\.length/);
 assert.match(source,/delivery\.hidden=false;selectedSection\(\)\.hidden=true/);
 assert.match(source,/function renderSelected\(\)\{\s+selectedSection\(\)\.hidden=false/);
 const html=fs.readFileSync(path.join(__dirname,'../teacher/builder.html'),'utf8');
 assert.match(html,/id="selected-section"><h2 id="selected-title"/);
});
