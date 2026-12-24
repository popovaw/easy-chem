const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const code=fs.readFileSync(process.env.ACCOUNT_JS||path.join(__dirname,'../account/account.js'),'utf8');
class Node{
  constructor(tag='div'){this.tagName=tag;this.children=[];this._text='';this.attributes={};this.hidden=false;this.open=false;this.disabled=false;this.handlers={};this.classList={toggle(){}};}
  set textContent(v){this._text=String(v);}
  get textContent(){return this._text+this.children.map(n=>n.textContent).join('');}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  addEventListener(name,fn){this.handlers[name]=fn;}
  setAttribute(k,v){this.attributes[k]=v;}
}
function find(node,fn){return [node,...node.children.flatMap(n=>find(n,fn))].filter(fn);}
const names=(node,name)=>find(node,n=>n.tagName=== 'button'&&n._text===name);
async function setup({invites=[],links=[],classes=[],members=[]}={}){
  const nodes=new Map();const byId=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);};
  const user={id:'teacher'};
  const clipboard=[],writes=[];
  const db={ec_teacher_invites:invites,ec_teacher_links:links,ec_practice_sharing:[],ec_classes:classes,ec_class_members:members};
  const client={from(table){let filters=[],mutation=null;const q={select(){return q;},eq(k,v){filters.push(row=>row[k]===v);return q;},gt(k,v){filters.push(row=>row[k]>v);return q;},order(){return q;},insert(row){mutation=['insert',row];return q;},delete(){mutation=['delete'];return q;},update(row){mutation=['update',row];return q;},then(resolve,reject){try{let data=db[table].filter(row=>filters.every(f=>f(row)));if(mutation){writes.push([table,mutation[0],mutation[1]]);if(mutation[0]==='delete'){db[table]=db[table].filter(row=>!data.includes(row));}if(mutation[0]==='insert'){db[table].push({...mutation[1],expires_at:'2099-01-01T00:00:00Z'});}if(mutation[0]==='update')for(const row of data)Object.assign(row,mutation[1]);}resolve({data,error:null});}catch(e){reject(e);}}};return q;}};
  const sandbox={URL,URLSearchParams,Uint8Array,Date,Map,crypto:{getRandomValues:a=>a.fill(1)},location:{search:'',hash:'#link-section',origin:'https://example.test'},window:{EasyChemCloud:{client,user},addEventListener(){}},document:{getElementById:byId,querySelector:()=>({checked:true,value:'teacher'}),querySelectorAll:()=>[],createElement:tag=>new Node(tag)},navigator:{clipboard:{writeText:async text=>clipboard.push(text)}},confirm:()=>true,console};
  vm.createContext(sandbox);
  const marker='  if (!cloud?.configured) show';
  assert(code.includes(marker));
  vm.runInContext(code.slice(0,code.indexOf(marker))+"loadedUser='teacher';profile={role:'teacher'};globalThis.render=renderLinks;})();",sandbox);
  await sandbox.render();
  const section=byId('link-section');
  async function click(btn){assert(btn);btn.handlers.click();for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));assert(!byId('notice').textContent.includes('Не получилось'),byId('notice').textContent);}
  return {section,clipboard,writes,click,db};
}
const invitation=(code,exam_type,expires_at='2099-01-01T00:00:00Z')=>({code,exam_type,expires_at,teacher_id:'teacher'});
const student={teacher_id:'teacher',student_id:'student',student_name:'Тестовый ученик',exam_type:'ege',status:'accepted'};
test('one main invitation, legacy link preserved in collapsed management; code and link copy correctly',async()=>{
  const t=await setup({invites:[invitation('EC-AAAAAAAAAA','any'),invitation('EC-BBBBBBBBBB','ege'),invitation('EC-CCCCCCCCCC','any','2000-01-01T00:00:00Z')],links:[student]});
  const {section}=t;assert.equal(names(section,'Создать приглашение').length,0);
  const management=find(section,n=>n.tagName==='details'&&n.children[0]._text==='Управление приглашениями')[0];
  assert(management&&!management.open);
  assert(!section.textContent.includes('EC-CCCCCCCCCC'));
  assert.equal(find(section,n=>n.className==='invite-main').length,1);
  const main=find(section,n=>n.className==='invite-main')[0];
  await t.click(names(main,'EC-AAAAAAAAAA')[0]);assert.equal(t.clipboard.at(-1),'EC-AAAAAAAAAA');
  await t.click(names(main,'Скопировать ссылку')[0]);
  assert.equal(new URL(t.clipboard.at(-1)).searchParams.has('exam'),false);
  await t.click(names(management,'Скопировать ссылку')[0]);
  assert.equal(new URL(t.clipboard.at(-1)).searchParams.get('exam'),'ege');
  assert.equal(t.writes.length,0);
  assert.equal(find(section,n=>n.tagName==='summary'&&n._text.includes('Тестовый ученик')).length,1);
  assert(!section.textContent.includes('Индивидуальные ученики'));
  const classForm=find(section,n=>n.tagName==='details'&&n.children[0]._text==='＋ Создать класс')[0];
  assert(classForm&&!classForm.open);
});
test('without universal invitation, create is offered and creates only a universal code',async()=>{
  const t=await setup({invites:[invitation('EC-BBBBBBBBBB','ege')]});
  await t.click(names(t.section,'Создать приглашение')[0]);
  assert.equal(t.writes[0][0],'ec_teacher_invites');
  assert.equal(t.writes[0][2].exam_type,'any');
  assert.equal(names(t.section,'Создать приглашение').length,0);
  assert.equal(t.db.ec_teacher_invites.length,2);
});
test('class details collapsed, memberships shown on student, pending request remains actionable',async()=>{
  const pending={...student,student_id:'pending',student_name:'Новый ученик',status:'pending'};
  const group={id:'group',teacher_id:'teacher',exam_type:'ege',name:'Группа'};
  const t=await setup({links:[student,pending],classes:[group],members:[{class_id:'group',teacher_id:'teacher',student_id:'student',exam_type:'ege'}]});
  assert.equal(find(t.section,n=>n.className==='student-group')[0]._text,'Группа');
  const details=find(t.section,n=>n.tagName==='details'&&n.children[0]._text.startsWith('Группа ·'))[0];assert(details&&!details.open);
  await t.click(names(t.section,'Подтвердить ученика')[0]);assert.equal(t.db.ec_teacher_links[1].status,'accepted');
  assert.equal(find(t.section,n=>n.className==='student-group'&&n._text==='Без класса').length,1);
});
test('revoking the primary invitation does not delete linked students or legacy invitation',async()=>{
  const t=await setup({invites:[invitation('EC-AAAAAAAAAA','any'),invitation('EC-BBBBBBBBBB','ege')],links:[student]});
  await t.click(names(t.section,'Отозвать')[0]);
  assert.equal(t.db.ec_teacher_invites.length,1);
  assert.equal(t.db.ec_teacher_invites[0].exam_type,'ege');
  assert.equal(t.db.ec_teacher_links.length,1);
  assert.equal(names(t.section,'Создать приглашение').length,1);
});
