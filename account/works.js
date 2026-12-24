(()=>{
'use strict';
const $=id=>document.getElementById(id),cloud=window.EasyChemCloud,client=cloud?.client;
const mk=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
function btn(text,fn,cls='button muted'){const e=mk('button',text,cls);e.type='button';e.onclick=fn;return e;}
const notice=s=>$('notice').textContent=s;
let uid=null,works=[],results=[],teachers=[],active=null,busy=false,generation=0;
const homeUrl=id=>"/account/?role=student"+(id?"&completed="+encodeURIComponent(id):"")+"#home";
function valid(){return !!uid&&uid===cloud.user?.id&&!cloud.passwordRecovery;}
function draftAnswers(questions,raw){
 const parsed=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 return Object.fromEntries(questions.map(q=>[String(q.id),typeof parsed[q.id]==='string'?parsed[q.id].slice(0,8000):'']));
}
function resultSummary(items,questions){
 const result={correct:0,incorrect:0,pending:0,excluded:0,partial:0,earned:0,max:0,unscored:0,topics:[]},groups=new Map(),byId=new Map(questions.map(q=>[String(q.id),q])),seen=new Set();
 for(const i of items){
  const id=String(i.id);if(seen.has(id)||!byId.has(id))continue;seen.add(id);
  const status=['correct','incorrect','pending','excluded'].includes(i.status)?i.status:'pending';
  result[status]++;
  if(status!=='excluded'){
   if(Number.isInteger(i.max_points)&&i.max_points>0&&Number.isInteger(i.earned_points)&&i.earned_points>=0&&i.earned_points<=i.max_points&&status!=='pending'){result.max+=i.max_points;result.earned+=i.earned_points;if(i.earned_points>0&&i.earned_points<i.max_points)result.partial++;}
   else result.unscored++;
  }
  if(status!=='incorrect')continue;
  const q=byId.get(id),topic=String(i.topic||'Без темы'),line=String(q.line||''),key=JSON.stringify([topic,line]);
  const group=groups.get(key)||{topic,line,errors:0,body:q.body||''};group.errors++;groups.set(key,group);
 }
 result.unscored+=questions.length-seen.size;
 result.topics=[...groups.values()].sort((a,b)=>b.errors-a.errors||a.topic.localeCompare(b.topic,'ru'));
 return result;
}
const draftKey=(owner,id)=>'ec-work-draft-v1:'+owner+':'+id;
function readDraft(owner,w){try{return draftAnswers(w.questions,JSON.parse(sessionStorage.getItem(draftKey(owner,w.id))||'null'));}catch(_){return draftAnswers(w.questions,null);}}
function storeDraft(owner,w,inputs){try{sessionStorage.setItem(draftKey(owner,w.id),JSON.stringify(draftAnswers(w.questions,Object.fromEntries(inputs.map(([id,f])=>[id,f.value])))));return true;}catch(_){return false;}}
function removeDraft(owner,id){try{sessionStorage.removeItem(draftKey(owner,id));}catch(_){}}
function clearView(){window.EasyChemWrittenFiles?.resetPreviews();active=null;works=[];results=[];teachers=[];$('work').hidden=true;$('work').replaceChildren();$('list').hidden=true;$('list').replaceChildren();}

async function load(){
 if(!valid())return;const n=++generation;const owner=uid;
 const [a,b,c]=await Promise.all([client.from('ec_assigned_works').select('id,teacher_id,title,mode,exam_type,questions,created_at').eq('student_id',owner).order('created_at',{ascending:false}).limit(200),client.from('ec_work_submissions').select('work_id,answers,submitted_at').eq('student_id',owner).order('submitted_at',{ascending:false}).limit(200),client.from('ec_teacher_links').select('teacher_id,teacher_name').eq('student_id',owner)]);
 if(!valid()||uid!==owner||n!==generation)return;for(const r of [a,b,c])if(r.error)throw r.error;
 works=a.data||[];results=b.data||[];teachers=c.data||[];renderList();
 const target=new URLSearchParams(location.search).get('work');
 if(target){const w=works.find(x=>x.id===target);if(w)await open(w,results.find(r=>r.work_id===w.id));else notice('Работа недоступна.');}
}
function renderList(){
 window.EasyChemWrittenFiles?.resetPreviews();active=null;$('work').hidden=true;$('work').replaceChildren();
 $('works-title').textContent='Задания преподавателя';const list=$('list');list.hidden=false;list.replaceChildren();
 const completed=new Set(results.map(r=>r.work_id));
 const pending=works.filter(w=>!completed.has(w.id)),done=works.filter(w=>completed.has(w.id));
 const section=(title,rows,finished)=>{
  const block=mk('section',undefined,'ec-panel');block.append(mk('h2',title));
  if(!rows.length){block.append(mk('p',finished?'Выполненных работ пока нет.':'Новых заданий нет.','ec-note'));return block;}
  const holder=mk('div',undefined,'ec-work-list');
  for(const w of rows){
   const item=mk('article',undefined,'ec-work-row'),copy=mk('div');copy.append(mk('h3',w.title),mk('p',(w.exam_type==='ege'?'ЕГЭ':'ОГЭ')+' · '+w.questions.length+' заданий · '+(teachers.find(t=>t.teacher_id===w.teacher_id)?.teacher_name||'Преподаватель')));
   item.append(copy,btn(finished?'Результат':'Начать',()=>open(w,results.find(r=>r.work_id===w.id)),finished?'button muted':'button primary'));holder.append(item);
  }
  block.append(holder);return block;
 };
 list.append(section('К выполнению',pending,false),section('Выполненные',done,true));notice('');
}
async function renderCompleted(w,done,root,owner){
 // Render one summary and one optional breakdown; don't repeat all the read-only inputs.
 removeDraft(owner,w.id);const feedback=mk('div');
 feedback.setAttribute('role','status');feedback.textContent='Загружаем результат…';root.append(feedback);
 const current=()=>valid()&&uid===owner&&active===w.id;
 let data=null;
 try{const answer=await client.rpc('ec_student_work_result',{p_work:w.id});if(!current())return;if(answer.error)throw answer.error;data=answer.data;}catch(_){if(!current())return;feedback.textContent='Не удалось загрузить результат. Попробуй открыть работу снова.';}
 const items=Array.isArray(data?.items)?data.items:[],files=window.EasyChemWrittenFiles;
 if(data){
  feedback.replaceChildren();
  if(data.state==='waiting')feedback.append(mk('h3','Работа отправлена'),mk('p','Ожидает проверки преподавателем.'));
  else if(['published','provisional'].includes(data.state)){
   const s=resultSummary(items,w.questions);feedback.append(mk('h3',data.state==='published'?'Результат':'Предварительный результат'));
   if(s.max>0)feedback.append(mk('h2',s.earned+' / '+s.max+' баллов'));
   feedback.append(mk('p','Верно: '+s.correct+' из '+(s.correct+s.incorrect)+' проверенных.'+(s.pending?' Ожидают проверки: '+s.pending+'.':'')+(s.excluded?' Не учитываются: '+s.excluded+'.':'')));
   if(s.topics.length){const overview=mk('div',undefined,'ec-note');overview.append(mk('strong','Что повторить: '),mk('span',s.topics.map(t=>t.topic).join(', ')));feedback.append(overview);}
  }else feedback.append(mk('p','Работа отправлена. Результат пока недоступен.'));
 }
 const breakdown=mk('details',undefined,'ec-collapse');breakdown.append(mk('summary','Посмотреть ответы и разбор'));
 for(const [i,q] of w.questions.entries()){
  const item=items.find(x=>String(x.id)===String(q.id)),part=mk('div',undefined,'builder-item');
  const labels={correct:'Верно',incorrect:'Стоит повторить',pending:'Ожидает проверки',excluded:'Не учитывается'};
  part.append(mk('strong','Задание '+(i+1)+(item?' · '+(Number.isInteger(item.earned_points)&&item.earned_points>0&&item.earned_points<item.max_points?'Частично верно':labels[item.status]||'Ожидает проверки'):'')),mk('p',q.body,'builder-body'));
  const response=String(done.answers?.[q.id]||'');
  part.append(mk('p','Твой ответ: '+(response===files?.MARKER?'Прикреплён письменный файл':response||'Нет ответа')));
  if(q.answerMode==='file'&&response===files?.MARKER)files.appendViewer(part,client,owner,w.id,q.id,current);
  if(item){if(Number.isInteger(item.max_points))part.append(mk('p','Баллы: '+(item.earned_points??'ожидает проверки')+' / '+item.max_points,'small'));if(item.answer_key!==null&&item.answer_key!==undefined)part.append(mk('p','Ответ: '+item.answer_key));if(item.comment)part.append(mk('p','Комментарий преподавателя: '+item.comment));if(item.status==='incorrect')window.EasyChemLearning?.append(part,{exam:w.exam_type,topic:item.topic,body:q.body||'',line:q.line||''});}
  breakdown.append(part);
 }
 root.append(breakdown);const home=mk('a','На главную','button primary');home.href=homeUrl();root.append(home);
}
async function open(w,done){
 if(!valid())return;const draftOwner=uid;active=w.id;$('list').hidden=true;const root=$('work');root.hidden=false;root.replaceChildren();
 $('works-title').textContent=w.title;notice('');
 if(done){await renderCompleted(w,done,root,draftOwner);return;}
 root.append(mk('p',(w.exam_type==='ege'?'ЕГЭ':'ОГЭ')+' · '+w.questions.length+' заданий','small'));
 const saved=readDraft(draftOwner,w);
 const inputs=[],writtenControls=[],files=window.EasyChemWrittenFiles;let fileBusy=0,fileListOK=true;const current=()=>valid()&&uid===draftOwner&&active===w.id&&root.contains(draftHint);const draftHint=mk('p',Object.values(saved).some(Boolean)?'Восстановлены неотправленные ответы с этой вкладки.':'Ответы сохраняются в этой вкладке до отправки.','small');if(!done)root.append(draftHint);
 const feedback=mk('div');feedback.setAttribute('role','status');if(done){feedback.textContent='Загружаем результат…';root.append(feedback);}
 for(const [i,q] of w.questions.entries()){
 const box=mk('div',undefined,'builder-item'),label=mk('label','Задание '+(i+1)+(q.line?' · № '+q.line:'')),input=mk('textarea');input.rows=2;input.maxLength=8000;input.value=done?done.answers?.[q.id]||'':saved[q.id]||'';input.readOnly=!!done;input.placeholder='Введи ответ';label.append(input);
 const bodyNode=mk('p',q.body,'builder-body');box.append(bodyNode,label);root.append(box);inputs.push([q.id,input]);
 if(q.answerMode==='file'){
  input.hidden=true;const info=mk('p','Письменное решение · до '+q.maxPoints+' баллов','small');box.append(info);
  if(done){if(input.value===files?.MARKER)files.appendViewer(box,client,draftOwner,w.id,q.id,()=>valid()&&uid===draftOwner&&active===w.id);else box.append(mk('p','Решение не прикреплено','small'));}
  else{
   input.value='';const status=mk('p','Проверяем наличие файла…','small'),pick=mk('input'),del=btn('Убрать файл',async()=>{if(fileBusy||busy||!current()||!input.value)return;fileBusy++;pick.disabled=del.disabled=true;try{await files.remove(client,draftOwner,w.id,q.id);if(current()){input.value='';update();}}catch(e){if(current())status.textContent=e.message;}finally{fileBusy--;if(current()){pick.disabled=false;del.disabled=false;}}});pick.type='file';pick.accept='image/jpeg,image/png,image/webp,application/pdf';pick.disabled=true;del.hidden=true;
   function update(){const attached=input.value===files.MARKER;status.textContent=attached?'Файл прикреплён.':'Прикрепи фото или PDF (до 2 МБ).';pick.hidden=attached;del.hidden=!attached;input.dispatchEvent(new Event('input',{bubbles:true}));}
   pick.onchange=async()=>{const file=pick.files?.[0];if(!file||fileBusy||busy||!current())return;fileBusy++;pick.disabled=del.disabled=true;status.textContent='Загружаем файл…';try{await files.upload(client,draftOwner,w.id,q.id,file);if(current()){input.value=files.MARKER;update();}}catch(e){if(current())status.textContent=e.message;}finally{fileBusy--;pick.value='';if(current()){pick.disabled=false;del.disabled=false;}}};
   box.append(pick,del,status);writtenControls.push({id:String(q.id),input,pick,del,status,update});
  }
 }else if(!done)window.EasyChemAnswerTools?.attachStudent(input,box,bodyNode,q);
 if(!done)input.addEventListener('input',()=>{if(current()&&!storeDraft(draftOwner,w,inputs))draftHint.textContent='Черновик не удалось сохранить. Не закрывай вкладку до отправки.';});
 }
 if(!done&&writtenControls.length){
  fileBusy++;try{if(!files)throw Error('Модуль загрузки недоступен');const existing=await files.list(client,draftOwner,w.id);if(!current())return;for(const f of writtenControls){f.input.value=existing.has(f.id)?files.MARKER:'';f.update();f.pick.disabled=false;}}
  catch(e){if(!current())return;fileListOK=false;for(const f of writtenControls)f.status.textContent='Не удалось проверить файлы. Вернись к списку и открой работу снова.';}
  finally{fileBusy--;}
 }
 const back=btn('К списку работ',()=>{if(!busy&&!fileBusy&&(!inputs.some(([,i])=>i.value.trim())||storeDraft(draftOwner,w,inputs)||confirm('Черновик не сохранился. Вернуться без сохранения?')))renderList();},'text-button');
 if(!done){const send=btn('Отправить работу',async()=>{if(busy||!valid()||active!==w.id)return;
 if(fileBusy||!fileListOK){notice('Дождись загрузки файлов или открой работу повторно.');return;}
 if(inputs.some(([,i])=>!(window.EasyChemAnswerTools?.submissionValue?.(i)??i.value.trim()))&&!confirm('Есть задания без ответа. Всё равно отправить?'))return;
 busy=true;send.disabled=true;for(const f of writtenControls){f.pick.disabled=true;f.del.disabled=true;}storeDraft(draftOwner,w,inputs);try{const answers=Object.fromEntries(inputs.map(([id,i])=>[id,window.EasyChemAnswerTools?.submissionValue?.(i)??i.value.trim()]));const {error}=await client.from('ec_work_submissions').insert({work_id:w.id,student_id:draftOwner,answers});if(error){if(error.code!=='23505')throw error;const existing=await client.from('ec_work_submissions').select('work_id').eq('student_id',draftOwner).eq('work_id',w.id).maybeSingle();if(existing.error||!existing.data)throw error;}removeDraft(draftOwner,w.id);if(!valid()||uid!==draftOwner)return;notice('Работа отправлена.');location.replace(homeUrl(w.id));}catch(e){if(valid()&&uid===draftOwner)notice('Не удалось подтвердить отправку. Проверь подключение и повтори попытку. Неотправленные ответы сохранены, если доступно хранилище вкладки.');}finally{busy=false;send.disabled=false;for(const f of writtenControls){f.pick.disabled=false;f.del.disabled=false;}}
 },'button primary');root.append(send,back);}
}
let timer;
function authChanged(){clearTimeout(timer);timer=setTimeout(async()=>{const next=cloud?.user?.id;if(!next||cloud.passwordRecovery){uid=null;generation++;works=[];results=[];teachers=[];active=null;$('work').hidden=true;$('work').replaceChildren();$('list').hidden=true;$('list').replaceChildren();$('login').hidden=false;notice('Войди, чтобы получить задания учителя.');return;}if(uid===next)return;generation++;clearView();uid=next;$('login').hidden=true;try{const p=await cloud.getProfile();if(!valid()||uid!==next)return;if(p?.role==='teacher'){location.replace('/account/?role=teacher#home');return;}await load();}catch(e){uid=null;notice(e.message);}},0);}
window.addEventListener('pageshow',e=>{if(e.persisted&&valid()&&!active)load().catch(err=>notice(err.message));});
if(cloud?.configured)cloud.onChange(authChanged);else notice('Облачное подключение недоступно.');
})();