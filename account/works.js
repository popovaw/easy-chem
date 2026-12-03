(()=>{
'use strict';
const $=id=>document.getElementById(id),cloud=window.EasyChemCloud,client=cloud?.client;
const mk=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
function btn(text,fn,cls='button muted'){const e=mk('button',text,cls);e.type='button';e.onclick=fn;return e;}
const notice=s=>$('notice').textContent=s;
let uid=null,works=[],results=[],teachers=[],active=null,busy=false,generation=0;
function valid(){return !!uid&&uid===cloud.user?.id&&!cloud.passwordRecovery;}
function draftAnswers(questions,raw){
 const parsed=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 return Object.fromEntries(questions.map(q=>[String(q.id),typeof parsed[q.id]==='string'?parsed[q.id].slice(0,8000):'']));
}
function resultSummary(items,questions){
 const result={correct:0,incorrect:0,pending:0,excluded:0,topics:[]},groups=new Map(),byId=new Map(questions.map(q=>[String(q.id),q])),seen=new Set();
 for(const i of items){
  const id=String(i.id);if(seen.has(id)||!byId.has(id))continue;seen.add(id);
  const status=['correct','incorrect','pending','excluded'].includes(i.status)?i.status:'pending';
  result[status]++;
  if(status!=='incorrect')continue;
  const q=byId.get(id),topic=String(i.topic||'Без темы'),line=String(q.line||''),key=JSON.stringify([topic,line]);
  const group=groups.get(key)||{topic,line,errors:0,body:q.body||''};group.errors++;groups.set(key,group);
 }
 result.topics=[...groups.values()].sort((a,b)=>b.errors-a.errors||a.topic.localeCompare(b.topic,'ru'));
 return result;
}
const draftKey=(owner,id)=>'ec-work-draft-v1:'+owner+':'+id;
function readDraft(owner,w){try{return draftAnswers(w.questions,JSON.parse(sessionStorage.getItem(draftKey(owner,w.id))||'null'));}catch(_){return draftAnswers(w.questions,null);}}
function storeDraft(owner,w,inputs){try{sessionStorage.setItem(draftKey(owner,w.id),JSON.stringify(draftAnswers(w.questions,Object.fromEntries(inputs.map(([id,f])=>[id,f.value])))));return true;}catch(_){return false;}}
function removeDraft(owner,id){try{sessionStorage.removeItem(draftKey(owner,id));}catch(_){}}
function clearView(){active=null;works=[];results=[];teachers=[];$('work').hidden=true;$('work').replaceChildren();$('list').hidden=true;$('list').replaceChildren();}

async function load(){
 if(!valid())return;const n=++generation;const owner=uid;
 const [a,b,c]=await Promise.all([client.from('ec_assigned_works').select('id,teacher_id,title,mode,exam_type,questions,created_at').eq('student_id',owner).order('created_at',{ascending:false}).limit(200),client.from('ec_work_submissions').select('work_id,answers,submitted_at').eq('student_id',owner).order('submitted_at',{ascending:false}).limit(200),client.from('ec_teacher_links').select('teacher_id,teacher_name').eq('student_id',owner)]);
 if(!valid()||uid!==owner||n!==generation)return;for(const r of [a,b,c])if(r.error)throw r.error;
 works=a.data||[];results=b.data||[];teachers=c.data||[];renderList();
}
function renderList(){
 active=null;$('work').hidden=true;$('work').replaceChildren();const list=$('list');list.hidden=false;list.replaceChildren();
 list.append(btn('Обновить',()=>load().catch(e=>notice(e.message))));
 if(!works.length)list.append(mk('p','Пока нет назначенных работ. Когда преподаватель отправит задание, оно появится здесь.'));
 for(const w of works){const done=results.find(r=>r.work_id===w.id);const box=mk('section',undefined,'account-card');
 box.append(mk('h2',w.title),mk('p',(w.exam_type==='ege'?'ЕГЭ':'ОГЭ')+' · '+w.questions.length+' заданий · '+(teachers.find(t=>t.teacher_id===w.teacher_id)?.teacher_name||'Преподаватель'),'small'),mk('p',done?'Работа отправлена · открыть результат':'Пора выполнить работу','small'),btn(done?'Мои ответы и результат':'Начать',()=>open(w,done),'button primary'));list.append(box);}
 notice('Каждый маленький шаг ведёт тебя к большой цели 💜');
}
async function open(w,done){
 if(!valid())return;const draftOwner=uid;active=w.id;$('list').hidden=true;const root=$('work');root.hidden=false;root.replaceChildren();
 root.append(mk('h2',w.title),mk('p',done?'Работа отправлена. Здесь твои ответы.':(w.mode==='control'?'Тестовые результаты появятся после отправки. Письменная часть — после проверки преподавателем.':'После отправки появится предварительный разбор однозначных ответов.'),'small'));
 const saved=done?{}:readDraft(draftOwner,w);if(done)removeDraft(draftOwner,w.id);
 const inputs=[];const draftHint=mk('p',Object.values(saved).some(Boolean)?'Восстановлены неотправленные ответы с этой вкладки.':'Ответы сохраняются в этой вкладке до отправки.','small');if(!done)root.append(draftHint);
 const feedback=mk('div');feedback.setAttribute('role','status');if(done){feedback.textContent='Загружаем результат…';root.append(feedback);}
 for(const [i,q] of w.questions.entries()){const box=mk('div',undefined,'builder-item');const label=mk('label','Задание '+(i+1)+(q.line?' · № '+q.line:''));const input=mk('textarea');input.rows=2;input.maxLength=8000;input.value=done?done.answers?.[q.id]||'':saved[q.id]||'';input.readOnly=!!done;input.placeholder='Введи ответ';label.append(input);const bodyNode=mk('p',q.body,'builder-body');box.append(bodyNode,label);if(!done)window.EasyChemAnswerTools?.attachStudent(input,box,bodyNode,q);root.append(box);inputs.push([q.id,input]);if(!done)input.addEventListener('input',()=>{if(valid()&&uid===draftOwner&&active===w.id&&!storeDraft(draftOwner,w,inputs))draftHint.textContent='Черновик не удалось сохранить. Не закрывай вкладку до отправки.';});}
 if(done){
 const workId=w.id,owner=uid;
 try{
 const {data,error}=await client.rpc('ec_student_work_result',{p_work:workId});
 if(!valid()||uid!==owner||active!==workId)return;
 if(error)throw error;feedback.replaceChildren();
 if(data.state==='waiting')feedback.append(mk('p','Ожидает проверки преподавателем.'));
 else if(['published','provisional'].includes(data.state)){
 const items=data.items||[],s=resultSummary(items,w.questions),published=data.state==='published';
 feedback.append(mk('h3',published?(data.automatic?'Работа проверена автоматически!':'Работа проверена!'):'Предварительный результат'),mk('p','Ты сделал ещё один шаг к своей цели!'),mk('p','Верно: '+s.correct+' из '+(s.correct+s.incorrect)+' проверенных.'+(s.pending?' Ожидают проверки: '+s.pending+'.':'')+(s.excluded?' Не учитываются: '+s.excluded+'.':'')));
 if(s.topics.length){
  const overview=mk('section',undefined,'builder-item');overview.append(mk('h3','Что стоит повторить'));
  for(const t of s.topics){const row=mk('div',undefined,'builder-item');row.append(mk('strong',t.topic),mk('p','Ошибок: '+t.errors,'small'));overview.append(row);}
  feedback.append(overview);
 }
 const breakdown=mk('details');breakdown.append(mk('summary','Посмотреть разбор заданий'));feedback.append(breakdown);
 for(const item of items){const part=mk('div',undefined,'builder-item'),q=w.questions.find(q=>q.id===item.id),labels={correct:'Верно',incorrect:'Стоит повторить',pending:'Ожидает проверки',excluded:'Не учитывается'};part.append(mk('strong',labels[item.status]||'Ожидает проверки'),mk('p',q?.body||'Задание','builder-body'),mk('p','Твой ответ: '+(item.response||'Нет ответа')));if(item.answer_key!==null&&item.answer_key!==undefined)part.append(mk('p','Ответ: '+item.answer_key));if(item.comment)part.append(mk('p','Комментарий преподавателя: '+item.comment));if(item.status==='incorrect')window.EasyChemLearning?.append(part,{exam:w.exam_type,topic:item.topic,body:q?.body||'',line:q?.line||''});breakdown.append(part);}
 }
 }catch(e){if(valid()&&active===workId)feedback.textContent='Не удалось загрузить результат. Обнови список работ.';}
 }
 root.append(btn('К списку работ',()=>{if(!busy&&(done||!inputs.some(([,i])=>i.value.trim())||storeDraft(draftOwner,w,inputs)||confirm('Черновик не сохранился. Вернуться без сохранения?')))renderList();}));
 if(!done){const send=btn('Отправить работу',async()=>{if(busy||!valid()||active!==w.id)return;
 if(inputs.some(([,i])=>!(window.EasyChemAnswerTools?.submissionValue?.(i)??i.value.trim()))&&!confirm('Есть задания без ответа. Всё равно отправить?'))return;
 busy=true;send.disabled=true;storeDraft(draftOwner,w,inputs);try{const answers=Object.fromEntries(inputs.map(([id,i])=>[id,window.EasyChemAnswerTools?.submissionValue?.(i)??i.value.trim()]));const {error}=await client.from('ec_work_submissions').insert({work_id:w.id,student_id:draftOwner,answers});if(error){if(error.code!=='23505')throw error;const existing=await client.from('ec_work_submissions').select('work_id').eq('student_id',draftOwner).eq('work_id',w.id).maybeSingle();if(existing.error||!existing.data)throw error;}removeDraft(draftOwner,w.id);if(!valid()||uid!==draftOwner)return;await load();if(!valid()||uid!==draftOwner)return;const submitted=results.find(r=>r.work_id===w.id);if(submitted)await open(w,submitted);notice('Работа отправлена преподавателю.');}catch(e){if(valid()&&uid===draftOwner)notice('Не удалось подтвердить отправку. Проверь подключение и повтори попытку. Неотправленные ответы сохранены, если доступно хранилище вкладки.');}finally{busy=false;send.disabled=false;}
 },'button primary');root.append(send);}
}
let timer;
function authChanged(){clearTimeout(timer);timer=setTimeout(async()=>{const next=cloud?.user?.id;if(!next||cloud.passwordRecovery){uid=null;generation++;works=[];results=[];teachers=[];active=null;$('work').hidden=true;$('work').replaceChildren();$('list').hidden=true;$('list').replaceChildren();$('login').hidden=false;notice('Войди, чтобы получить задания учителя.');return;}if(uid===next)return;generation++;clearView();uid=next;$('login').hidden=true;try{await load();}catch(e){uid=null;notice(e.message);}},0);}
if(cloud?.configured)cloud.onChange(authChanged);else notice('Облачное подключение недоступно.');
})();