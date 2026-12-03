(()=>{
'use strict';
const $=id=>document.getElementById(id),cloud=window.EasyChemCloud,client=cloud?.client;
const mk=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
function btn(text,fn,cls='button muted'){const e=mk('button',text,cls);e.type='button';e.onclick=fn;return e;}
const notice=s=>$('notice').textContent=s;
let uid=null,works=[],results=[],teachers=[],active=null,busy=false,generation=0;
function valid(){return !!uid&&uid===cloud.user?.id&&!cloud.passwordRecovery;}
async function load(){
 if(!valid())return;const n=++generation;const owner=uid;
 const [a,b,c]=await Promise.all([client.from('ec_assigned_works').select('id,teacher_id,title,mode,exam_type,questions,created_at').eq('student_id',owner).order('created_at',{ascending:false}).limit(200),client.from('ec_work_submissions').select('work_id,answers,submitted_at').eq('student_id',owner),client.from('ec_teacher_links').select('teacher_id,teacher_name').eq('student_id',owner)]);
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
 if(!valid())return;active=w.id;$('list').hidden=true;const root=$('work');root.hidden=false;root.replaceChildren();
 root.append(mk('h2',w.title),mk('p',done?'Работа отправлена. Здесь твои ответы.':(w.mode==='control'?'Результаты появятся после проверки преподавателем.':'После отправки появится предварительный разбор однозначных ответов.'),'small'));
 const inputs=[];const feedback=mk('div');feedback.setAttribute('role','status');if(done){feedback.textContent='Загружаем результат…';root.append(feedback);}
 for(const [i,q] of w.questions.entries()){const box=mk('div',undefined,'builder-item');const label=mk('label','Задание '+(i+1)+(q.line?' · № '+q.line:''));const input=mk('textarea');input.rows=2;input.maxLength=8000;input.value=done?.answers?.[q.id]||'';input.readOnly=!!done;input.placeholder='Введи ответ';label.append(input);box.append(mk('p',q.body,'builder-body'),label);if(q.source)box.append(mk('p',q.source,'small'));root.append(box);inputs.push([q.id,input]);}
 if(done){
 const workId=w.id,owner=uid;
 try{
 const {data,error}=await client.rpc('ec_student_work_result',{p_work:workId});
 if(!valid()||uid!==owner||active!==workId)return;
 if(error)throw error;feedback.replaceChildren();
 if(data.state==='waiting')feedback.append(mk('p','Ожидает проверки преподавателем.'));
 else if(['published','provisional'].includes(data.state)){
 const items=data.items||[],correct=items.filter(i=>i.status==='correct').length,wrong=items.filter(i=>i.status==='incorrect').length,pending=items.filter(i=>i.status==='pending').length;
 feedback.append(mk('h3',data.state==='published'?'Проверенный результат':'Предварительный результат'),mk('p','Верно: '+correct+' из '+(correct+wrong)+' проверенных. '+(pending?'Ожидают проверки: '+pending+'.':'')));
 for(const item of items){const part=mk('div',undefined,'builder-item'),q=w.questions.find(q=>q.id===item.id),labels={correct:'Верно',incorrect:'Стоит повторить',pending:'Ожидает проверки',excluded:'Не учитывается'};part.append(mk('strong',labels[item.status]||'Ожидает проверки'),mk('p',q?.body||'Задание','builder-body'),mk('p','Твой ответ: '+(item.response||'Нет ответа')));if(item.answer_key!==null&&item.answer_key!==undefined)part.append(mk('p','Ответ: '+item.answer_key));if(item.comment)part.append(mk('p','Комментарий преподавателя: '+item.comment));if(item.status==='incorrect')window.EasyChemLearning?.append(part,{exam:w.exam_type,topic:item.topic,body:q?.body||'',line:q?.line||''});feedback.append(part);}
 }
 }catch(e){if(valid()&&active===workId)feedback.textContent='Не удалось загрузить результат. Обнови список работ.';}
 }
 root.append(btn('К списку работ',()=>{if(!busy&&(done||!inputs.some(([,i])=>i.value.trim())||confirm('Вернуться? Неотправленные ответы будут потеряны.')))renderList();}));
 if(!done){const send=btn('Отправить работу',async()=>{if(busy||!valid()||active!==w.id)return;
 if(inputs.some(([,i])=>!i.value.trim())&&!confirm('Есть задания без ответа. Всё равно отправить?'))return;
 busy=true;send.disabled=true;try{const answers=Object.fromEntries(inputs.map(([id,i])=>[id,i.value.trim()]));const {error}=await client.from('ec_work_submissions').insert({work_id:w.id,student_id:uid,answers});if(error)throw error;await load();const submitted=results.find(r=>r.work_id===w.id);if(submitted)await open(w,submitted);notice('Работа отправлена преподавателю.');}catch(e){notice(e.message||'Не удалось отправить работу.');}finally{busy=false;send.disabled=false;}
 },'button primary');root.append(send);}
}
let timer;
function authChanged(){clearTimeout(timer);timer=setTimeout(async()=>{const next=cloud?.user?.id;if(!next||cloud.passwordRecovery){uid=null;generation++;works=[];results=[];teachers=[];active=null;$('work').hidden=true;$('work').replaceChildren();$('list').hidden=true;$('list').replaceChildren();$('login').hidden=false;notice('Войди, чтобы получить задания учителя.');return;}if(uid===next)return;uid=next;$('login').hidden=true;try{await load();}catch(e){uid=null;notice(e.message);}},0);}
if(cloud?.configured)cloud.onChange(authChanged);else notice('Облачное подключение недоступно.');
})();