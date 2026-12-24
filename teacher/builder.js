(() => {
'use strict';
const $=id=>document.getElementById(id), cloud=window.EasyChemCloud, client=cloud?.client;
let bank=[],selected=[],page=0,owner=null,ready=false,loading=false,revision=0;
const mk=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
const notice=(msg)=>{$('notice').textContent=msg;};
function button(label,fn){const b=mk('button',label,'button muted');b.type='button';b.addEventListener('click',fn);return b;}
function ensureOwner(){if(!owner||cloud.user?.id!==owner||cloud.passwordRecovery)throw Error('Войдите в аккаунт преподавателя.');}
async function run(fn){try{ensureOwner();await fn();}catch(e){notice(e.message||'Не удалось выполнить действие.');}}
const track=()=> $('exam').value;
const params=new URLSearchParams(location.search);
const recommendation={exam:params.get('exam'),line:params.get('line')||'',topic:params.get('topic')||''};
const hasRecommendation=['oge','ege'].includes(recommendation.exam)&&recommendation.topic.length>0&&recommendation.topic.length<=200;
const canonical=t=>String(t||'').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');
function candidates(){
 return bank.filter(q=>track()===recommendation.exam&&canonical(q.topic)===canonical(recommendation.topic)&&(!recommendation.line||q.line===recommendation.line)&&!(q.exam==='oge'&&['18','19'].includes(q.line))&&!(q.exam==='ege'&&Number(q.line)>=29));
}
function showRecommendation(){
 $('recommendation').hidden=!hasRecommendation||track()!==recommendation.exam;
 if($('recommendation').hidden)return;
 const pool=candidates();
 $('recommendation-info').textContent=recommendation.topic+(recommendation.line?' · № '+recommendation.line:'')+' — доступно '+pool.length+' отдельных заданий. Связанные расчёты ОГЭ и развёрнутые задания ЕГЭ подбираются вручную.';
 $('recommendation-pick').disabled=!pool.length;
}
$('recommendation-pick').onclick=()=>run(async()=>{
 const pool=candidates().filter(q=>!selected.some(s=>s.id===q.id));
 const count=Math.min(Number($('recommendation-count').value)||10,100-selected.length,pool.length);
 if(!count)throw Error('Нет дополнительных подходящих заданий.');
 // Fisher–Yates, without changing original questions or their answer options.
 for(let i=pool.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[pool[i],pool[k]]=[pool[k],pool[i]];}
 selected.push(...pool.slice(0,count));
 if(!$('title').value.trim())$('title').value=('Закрепление: '+recommendation.topic).slice(0,150);
 $('shuffle').checked=false;renderSelected();renderBank();notice('Добавлено '+count+' заданий. Проверьте условия, затем сохраните черновик.');
});
const normalizeOge=q=>({id:String(q.id),code:String(q.code||q.id),line:String(q.exam),topic:q.topic||'',body:q.body,answer:String(q.answer??''),answerMode:q.answerMode||'source',explanation:q.explanation||'',source:q.provenance||'Банк ОГЭ',exam:'oge'});
const normalizeEge=q=>({id:String(q.id),code:String(q.id),line:String(q.exam_task_no),topic:q.topic||'',body:q.question,answer:String(q.answer??''),answerMode:'source',explanation:q.explanation||'',source:'ФИПИ · '+(q.source_status||'пилот'),originalStatus:q.original_status||'',exam:'ege'});
async function loadBank(){
 const n=++revision,exam=track();$('bank-list').replaceChildren();$('bank-info').textContent='Загружаем банк…';
 try{
 let rows;
 if(exam==='oge'){rows=[...(window.OGE_APPROVED_BANK||[]),...(window.OGE_FIPI_APPROVED_BANK||[])].map(normalizeOge);}
 else {const r=await fetch('/ege/questions.json');if(!r.ok)throw Error('Каталог ЕГЭ недоступен');const data=await r.json();if(!Array.isArray(data.questions))throw Error('Неверный формат каталога');
 rows=data.questions.filter(q=>!String(q.original_status).includes('Вероятна потеря схемы/таблицы')&&!['Предварительное решение','Из предыдущей базы; перепроверить'].includes(q.source_status)).map(normalizeEge);}
 if(n!==revision)return;
 bank=[...new Map(rows.filter(q=>typeof q.body==='string'&&q.body.trim()&&q.answer.trim()).map(q=>[q.id,q])).values()];
 $('line').replaceChildren(new Option('Все номера',''));for(const line of [...new Set(bank.map(q=>q.line))].sort((a,b)=>Number(a)-Number(b)))$('line').add(new Option('№ '+line,line));
 $('bank-info').textContent=bank.length+' заданий. '+(exam==='ege'?'Пилотный каталог: сверяйте условия, схемы и ключи перед назначением.':'Утверждённые задания текущей сборки ОГЭ.');
 page=0;renderBank();showRecommendation();
 }catch(e){if(n===revision){bank=[];$('bank-info').textContent=e.message;renderBank();}}
}
function questionCard(q,action){const box=mk('article',undefined,'builder-item');box.append(mk('strong',(q.line?'№ '+q.line+' · ':'')+q.code+' · '+q.topic),mk('p',q.body,'builder-body'),mk('p','Ответ: '+q.answer+' · '+q.source,'small'));if(q.originalStatus)box.append(mk('p',q.originalStatus,'small'));box.append(action);return box;}
function renderBank(){
 const search=$('search').value.trim().toLowerCase(),line=$('line').value;
 const rows=bank.filter(q=>(!line||q.line===line)&&(!search||[q.code,q.topic,q.body].join(' ').toLowerCase().includes(search)));
 const pages=Math.max(1,Math.ceil(rows.length/10));page=Math.min(page,pages-1);
 $('bank-list').replaceChildren();for(const q of rows.slice(page*10,page*10+10)){const added=selected.some(s=>s.id===q.id&&s.exam===q.exam);const b=button(added?'Добавлено':'Добавить',()=>{if(selected.length>=100){notice('Не более 100 заданий в работе.');return;}selected.push(q);renderSelected();renderBank();});b.disabled=added;$('bank-list').append(questionCard(q,b));}
 if(!rows.length)$('bank-list').append(mk('p','Задания не найдены.','small'));
 $('page').textContent=(page+1)+' / '+pages;$('prev').disabled=page===0;$('next').disabled=page+1>=pages;
}
const isWritten=q=>q.answerMode==='file'||(q.exam==='oge'&&['20','21','22','23','24'].includes(String(q.line)))||(q.exam==='ege'&&['29','30','31','32','33','34','35'].includes(String(q.line)));
function validWritten(q){return q.answerMode==='file'&&Number.isInteger(q.maxPoints)&&q.maxPoints>=1&&q.maxPoints<=10&&typeof q.criteria==='string'&&!!q.criteria.trim();}
function selectedSection(){return $('selected-section')||$('selected-title').closest('section');}
function renderSelected(){
 selectedSection().hidden=false;
 if(selected.length&&!$('delivery').hidden){$('delivery').hidden=true;$('delivery').replaceChildren();$('save-status').textContent='';}
 $('selected-title').textContent='Выбранные задания ('+selected.length+')';$('selected').replaceChildren();
 selected.forEach((original,i)=>{
 const q=isWritten(original)?{...original,answerMode:'file'}:original;selected[i]=q;
 const card=questionCard(q,button('Убрать',()=>{selected.splice(i,1);renderSelected();renderBank();}));
 if(q.answerMode==='file'){
  const criteria=mk('textarea');criteria.rows=3;criteria.maxLength=8000;criteria.value=q.criteria||'';criteria.placeholder='Внесите проверенные критерии оценивания (не только эталонный ответ)';criteria.oninput=()=>{q.criteria=criteria.value;};
  const cl=mk('label','Критерии письменного задания');cl.append(criteria);
  const max=mk('input');max.type='number';max.min='1';max.max='10';max.step='1';max.value=q.maxPoints??'';max.oninput=()=>{q.maxPoints=Number(max.value);};
  const ml=mk('label','Максимальный первичный балл');ml.append(max);
  card.append(mk('p','Письменное решение · фото или PDF. Критерии и балл необходимо указать перед выдачей.','small'),cl,ml);
 }
 $('selected').append(card);
 });$('save').disabled=!selected.length;
}
function clearBuilder(){selected=[];renderSelected();renderBank();}
let lastExam=$('exam').value;
$('exam').addEventListener('change',()=>{if(selected.length&&!confirm('При смене экзамена выбранные задания будут очищены. Продолжить?')){$('exam').value=lastExam;return;}lastExam=track();selected=[];bank=[];renderSelected();loadBank();});
$('line').addEventListener('change',()=>{page=0;renderBank();});$('search').addEventListener('input',()=>{page=0;renderBank();});
$('prev').onclick=()=>{page--;renderBank();};$('next').onclick=()=>{page++;renderBank();};
$('add-own').onclick=()=>run(async()=>{const body=$('own-body').value.trim(),answer=$('own-key').value.trim();if(!body||!answer)throw Error('Заполните условие и ответ или критерии.');if(selected.length>=100)throw Error('Не более 100 заданий.');const mode=$('own-mode').value;if(mode!=='file'&&!/^-?\d+([,.]\d+)?$/.test(answer))throw Error('Для автоматической проверки укажите один числовой ключ; для письменного задания выберите файл.');selected.push({id:crypto.randomUUID(),code:'Авторское',line:'',topic:$('own-topic').value.trim()||'Без темы',body,answer,answerMode:mode,source:'Авторское задание преподавателя',exam:track(),...(mode==='file'?{criteria:answer}:{})});$('own-body').value='';$('own-key').value='';renderSelected();});
$('save').onclick=()=>run(async()=>{const title=$('title').value.trim();if(!selected.length)throw Error('Добавьте задания.');if(selected.some(q=>isWritten(q)&&!validWritten(q)))throw Error('Заполните проверенные критерии и максимальный балл каждого письменного задания.');if(loading)return;loading=true;$('save').disabled=true;try{const {data,error}=await client.from('ec_work_drafts').insert({teacher_id:owner,exam_type:track(),title,mode:$('mode').value,questions:selected,shuffle_questions:$('shuffle').checked,shuffle_options:false}).select('id,title,exam_type,questions').single();if(error)throw error;notice('Работа сохранена. Ученикам она пока не отправлена.');$('save-status').textContent='Сохранено: '+data.title;$('title').value='';clearBuilder();const delivery=$('delivery');delivery.replaceChildren(mk('h2',data.title),mk('p',examName(data.exam_type)+' · заданий: '+(data.questions||[]).length));delivery.hidden=false;selectedSection().hidden=true;document.querySelectorAll('#workspace > *').forEach(section=>{section.style.display=section===delivery?'':'none';});$('workspace-title').textContent='Кому отправить';delivery.scrollIntoView({behavior:'smooth'});try{delivery.append(await assignmentPanel(data));}catch(e){const help=mk('a','Открыть сохранённую работу','button muted');help.href='/teacher/builder.html?view=library';delivery.append(mk('p','Работа сохранена, но список получателей не загрузился.','small'),help);throw e;}await loadDrafts();}finally{loading=false;$('save').disabled=!selected.length;}});
const examName=value=>value==='ege'?'ЕГЭ':'ОГЭ';
function recipientOptions(links,groups,members){
 const accepted=links.filter(l=>l.status==='accepted'), byStudent=new Map();
 for(const l of accepted){
  if(!byStudent.has(l.student_id))byStudent.set(l.student_id,{...l,exams:[]});
  const student=byStudent.get(l.student_id);
  if(!student.student_name&&l.student_name)student.student_name=l.student_name;
  if(!student.exams.includes(l.exam_type))student.exams.push(l.exam_type);
 }
 const eligibleMembers=members.filter(m=>accepted.some(l=>l.student_id===m.student_id&&l.exam_type===m.exam_type));
 const availableGroups=groups.filter(g=>eligibleMembers.some(m=>m.class_id===g.id));
 const pending=new Set(links.filter(l=>l.status==='pending'&&!byStudent.has(l.student_id)).map(l=>l.student_id)).size;
 return {students:[...byStudent.values()],availableGroups,eligibleMembers,pending};
}
async function assignmentPanel(d){
 ensureOwner();
 const [links,groups,members]=await Promise.all([
 client.from('ec_teacher_links').select('student_id,student_name,exam_type,status').eq('teacher_id',owner),
 client.from('ec_classes').select('id,name,exam_type').eq('teacher_id',owner),
 client.from('ec_class_members').select('class_id,student_id,exam_type').eq('teacher_id',owner)]);
 for(const r of [links,groups,members])if(r.error)throw r.error;
 const {students,availableGroups,eligibleMembers,pending}=recipientOptions(links.data||[],groups.data||[],members.data||[]);
 const box=mk('div',undefined,'builder-item'), picker=mk('select');picker.setAttribute('aria-label','Кому назначить');
 picker.add(new Option('Выберите ученика или класс',''));
 for(const l of students){
  const name=l.student_name||'Ученик';
  const duplicate=students.filter(x=>(x.student_name||'Ученик')===name).length>1;
  picker.add(new Option('Ученик: '+name+' · '+l.exams.slice().sort().map(examName).join(' / ')+(duplicate?' · '+l.student_id.slice(0,6):''),'s:'+l.student_id));
 }
 for(const g of availableGroups)picker.add(new Option('Класс: '+g.name+' · '+examName(g.exam_type),'c:'+g.id));
 box.append(mk('strong','Назначить работу · '+examName(d.exam_type)));
 if(students.length){
  box.append(picker);
 }else{
  box.append(mk('p','Пока нет подтверждённых учеников.','small'));
  if(pending)box.append(mk('p','Ожидают подтверждения: '+pending+'.','small'));
  const students=mk('a','Мои ученики');students.href='/account/?role=teacher#link-section';box.append(students);
 }
 const send=button('Назначить',()=>run(async()=>{
 const [type,id]=picker.value.split(':');if(!id)throw Error('Выберите получателя.');
 const recipients=type==='s'?students.filter(l=>l.student_id===id).map(l=>l.student_id):type==='c'&&availableGroups.some(g=>g.id===id)?[...new Set(eligibleMembers.filter(m=>m.class_id===id).map(m=>m.student_id))]:[];
 if(!recipients.length)throw Error('Нет подтверждённых учеников.');if((d.questions||[]).some(q=>isWritten(q)&&!validWritten(q)))throw Error('Откройте копию черновика и заполните критерии и баллы письменных заданий.');
 if(!confirm('Назначить работу? Получателей: '+recipients.length+'.'))return;
 send.disabled=true;try{
 const batch_id=crypto.randomUUID();
 const rows=recipients.map(student_id=>({batch_id,draft_id:d.id,teacher_id:owner,student_id,class_id:type==='c'?id:null}));
 const {error}=await client.from('ec_assigned_works').insert(rows);if(error)throw error;
 box.append(mk('p','Работа отправлена. Получателей: '+recipients.length));notice('Работа назначена. Получателей: '+recipients.length);const home=mk('a','На главную','button primary');home.href='/account/?role=teacher#home';box.append(home);
 }finally{send.disabled=!picker.value;}
 }));
 if(students.length){send.disabled=true;picker.addEventListener('change',()=>{send.disabled=!picker.value;});box.append(send);}
 const hasWritten=(d.questions||[]).some(isWritten);const create=button('Создать ссылку без регистрации',()=>run(async()=>{if(hasWritten)throw Error('Письменные файлы пока доступны только зарегистрированным ученикам.');
 if(!confirm('Создать ссылку на 14 дней? Любой, у кого она есть, сможет отправить работу под указанным именем.'))return;
 create.disabled=true;try{
 const {data,error}=await client.from('ec_guest_works').insert({teacher_id:owner,draft_id:d.id}).select('id,token').single();
 if(error)throw error;const url=location.origin+'/account/guest-work.html#'+data.token;const link=mk('input');link.readOnly=true;link.value=url;link.setAttribute('aria-label','Ссылка для ученика');box.append(link,button('Скопировать ссылку',()=>run(async()=>{await navigator.clipboard.writeText(url);notice('Ссылка скопирована.');})));notice('Ссылка создана.');await loadGuestWorks();
 }finally{create.disabled=false;}
 }));
 if(hasWritten){box.append(mk('p','Письменные файлы можно назначать только зарегистрированным ученикам.','small'));}else{const other=mk('details');other.append(mk('summary','Отправить по ссылке'),create);box.append(other);}return box;
}
async function loadAssignments(){
 ensureOwner();const area=$('assignments');
 const [works,submissions,links,drafts]=await Promise.all([
 client.from('ec_assigned_works').select('id,draft_id,student_id,title,mode,questions,created_at').eq('teacher_id',owner).order('created_at',{ascending:false}).limit(200),
 client.from('ec_work_submissions').select('work_id,answers,submitted_at').limit(1000),
 client.from('ec_teacher_links').select('student_id,student_name').eq('teacher_id',owner),
 client.from('ec_work_drafts').select('id,questions').eq('teacher_id',owner)]);
 for(const r of [works,submissions,links,drafts])if(r.error)throw r.error;
 area.replaceChildren();
 const libraryView=new URLSearchParams(location.search).get('view')==='library';
 const visible=(works.data||[]).filter(w=>libraryView||(submissions.data||[]).some(s=>s.work_id===w.id));
 if(!visible.length)area.append(mk('p',libraryView?'Пока нет назначенных работ.':'Пока нет выполненных назначенных работ.','small'));
 for(const w of visible){
 const result=(submissions.data||[]).find(s=>s.work_id===w.id);
 const student=(links.data||[]).find(l=>l.student_id===w.student_id);
 const box=mk('article',undefined,'builder-item');
 box.append(mk('strong',w.title+' · '+(student?.student_name||'Ученик '+w.student_id.slice(0,6))),mk('p',result?'Работа отправлена · открыть ответы и проверить статус в аналитике':'Ожидает выполнения','small'));
 if(result){
 const details=mk('details');details.append(mk('summary','Посмотреть ответы'));
 const draft=(drafts.data||[]).find(d=>d.id===w.draft_id);
 for(const q of w.questions){const original=draft?.questions?.[Number(q.id)-1];const section=mk('div',undefined,'builder-item');section.append(mk('p',q.body,'builder-body'),mk('p','Ответ ученика: '+(result.answers[q.id]==='__ec_written_file_v1__'?'Прикреплён письменный файл':result.answers[q.id]||'Нет ответа')),mk('p','Ключ преподавателя: '+(original?.answer||'Нет ключа'),'small'));details.append(section);}
 box.append(details);
 }area.append(box);
 }
}
let guestRenderVersion=0;
async function loadGuestWorks(){
 const version=++guestRenderVersion;
 ensureOwner();const renderOwner=owner,area=$('guest-works'),fragment=document.createDocumentFragment();
 const [works,drafts]=await Promise.all([
 client.from('ec_guest_works').select('id,token,draft_id,title,questions,expires_at,closed').eq('teacher_id',owner).order('created_at',{ascending:false}).limit(100),
 client.from('ec_work_drafts').select('id,questions').eq('teacher_id',owner)]);
 for(const r of [works,drafts])if(r.error)throw r.error;
 if(version!==guestRenderVersion||owner!==renderOwner)return;
 if(!works.data?.length)fragment.append(mk('p','Пока нет работ по ссылке.','small'));
 for(const w of new Map((works.data||[]).map(w=>[w.id,w])).values()){
 const box=mk('article',undefined,'builder-item'),expired=Date.parse(w.expires_at)<=Date.now(),link=location.origin+'/account/guest-work.html#'+w.token;
 box.append(mk('strong',w.title),mk('p',w.closed?'Приём закрыт':expired?'Срок действия истёк':'Приём открыт до '+new Date(w.expires_at).toLocaleDateString('ru-RU'),'small'));
 const actions=mk('div',undefined,'builder-actions');
 if(!expired&&!w.closed){const input=mk('input');input.readOnly=true;input.value=link;input.setAttribute('aria-label','Ссылка на работу');
 box.append(input);actions.append(button('Скопировать ссылку',()=>run(async()=>{await navigator.clipboard.writeText(link);notice('Ссылка скопирована.');})),button('Закрыть приём',()=>run(async()=>{if(!confirm('Закрыть приём новых ответов?'))return;const {error}=await client.from('ec_guest_works').update({closed:true}).eq('id',w.id).eq('teacher_id',owner);if(error)throw error;await loadGuestWorks();})));
 }box.append(actions);
 const result=await client.from('ec_guest_submissions').select('student_name,answers,submitted_at').eq('guest_work_id',w.id).order('submitted_at',{ascending:false}).limit(100);
 if(version!==guestRenderVersion||owner!==renderOwner)return;
 if(result.error)throw result.error;
 const managing=new URLSearchParams(location.search).get('view')==='links'||new URLSearchParams(location.search).get('view')==='library';
 if(!managing&&!(result.data||[]).length)continue;
 if(!managing)box.replaceChildren(mk('strong',w.title),mk('p','Получено работ: '+result.data.length+' · требуется просмотр','small'));
 else box.append(mk('p','Получено работ: '+(result.data||[]).length,'small'));
 const draft=(drafts.data||[]).find(d=>d.id===w.draft_id);
 for(const r of result.data||[]){const detail=mk('details');detail.append(mk('summary',r.student_name+' · '+new Date(r.submitted_at).toLocaleString('ru-RU')));for(const q of w.questions){const part=mk('div',undefined,'builder-item');part.append(mk('p',q.body,'builder-body'),mk('p','Ответ ученика: '+(r.answers[q.id]||'Нет ответа')),mk('p','Ключ: '+(draft?.questions?.[Number(q.id)-1]?.answer||'Нет ключа'),'small'));detail.append(part);}box.append(detail);}
 fragment.append(box);
 }
 if(!fragment.childNodes.length)fragment.append(mk('p','Пока нет выполненных гостевых работ.','small'));
 if(version===guestRenderVersion&&owner===renderOwner)area.replaceChildren(fragment);
}
// Library opens with the composer hidden. Opening a copy must return to the
// actual editor, not only update fields in hidden sections.
function showDraftEditor(){
 const url=new URL(location.href);
 if(url.searchParams.get('view')==='library'){
  document.querySelectorAll('#workspace > *').forEach(section=>{
   section.style.display=section.hasAttribute('data-review')?'none':'';
  });
  $('workspace-title').textContent='Создать работу';
  url.searchParams.delete('view');
  history.replaceState(history.state,'',url.pathname+url.search+url.hash);
 }
 $('draft-picker').open=false;
}
async function openDraftCopy(d){
 if(selected.length&&!confirm('Заменить несохранённую подборку?'))return;
 showDraftEditor();
 $('exam').value=d.exam_type;lastExam=d.exam_type;
 $('title').value='';$('mode').value=d.mode;$('shuffle').checked=d.shuffle_questions;
 $('save-status').textContent='';
 const delivery=$('delivery');delivery.hidden=true;delivery.replaceChildren();
 selected=d.questions.map(q=>({...q}));
 renderSelected();await loadBank();
 notice('Открыта копия. Сохранение создаст новый черновик.');
 $('selected-title').scrollIntoView({behavior:'smooth',block:'start'});
}
async function loadDrafts(){
 ensureOwner();const {data,error}=await client.from('ec_work_drafts').select('id,title,exam_type,mode,questions,shuffle_questions,created_at').eq('teacher_id',owner).order('created_at',{ascending:false}).limit(100);if(error)throw error;$('drafts').replaceChildren();
 for(const d of data||[]){const box=mk('details',undefined,'builder-item');box.append(mk('summary',d.title+' · '+d.exam_type.toUpperCase()+' · '+d.questions.length+' заданий'));const actions=mk('div',undefined,'builder-actions');actions.append(button('Открыть копию',()=>run(()=>openDraftCopy(d))),button('Удалить черновик',()=>run(async()=>{if(!confirm('Удалить этот черновик? Если работа уже назначена, удаление будет запрещено.'))return;const {error}=await client.from('ec_work_drafts').delete().eq('id',d.id).eq('teacher_id',owner);if(error)throw error;await loadDrafts();notice('Черновик удалён.');})));box.append(actions);const panel=mk('div');box.append(panel);let loaded=false;box.addEventListener('toggle',async()=>{if(!box.open||loaded)return;loaded=true;try{panel.replaceChildren(await assignmentPanel(d));}catch(e){loaded=false;panel.textContent='Не удалось загрузить получателей. Закройте и откройте работу снова.';}});$('drafts').append(box);}
 if(!data?.length)$('drafts').append(mk('p','Пока нет сохранённых работ.','small'));
}
let timer;
async function init(){
 const uid=cloud?.user?.id;
 if(!uid||cloud.passwordRecovery){owner=null;ready=false;selected=[];bank=[];$('workspace').hidden=true;$('login').hidden=false;notice('Для создания работ нужен аккаунт преподавателя.');return;}
 if(ready&&owner===uid)return;
 const profile=await cloud.getProfile();if(cloud.user?.id!==uid)return;
 if(profile?.role!=='teacher'){owner=null;ready=false;$('workspace').hidden=true;$('login').hidden=false;notice('Сначала настройте профиль преподавателя.');return;}
 owner=uid;ready=true;if(hasRecommendation){$('exam').value=recommendation.exam;lastExam=recommendation.exam;}$('workspace').hidden=false;$('login').hidden=true;notice('Конструктор работ');renderSelected();await loadBank();await loadDrafts();if(params.get('view')==='library'){await loadAssignments();await loadGuestWorks();}else if(params.get('view')==='links'){await loadGuestWorks();}
}
if(cloud?.configured)cloud.onChange(()=>{clearTimeout(timer);timer=setTimeout(()=>init().catch(e=>{ready=false;notice(e.message);}),0);});else notice('Облачное подключение недоступно.');
})();