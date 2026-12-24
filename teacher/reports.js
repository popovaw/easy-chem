(()=>{
'use strict';
const $=id=>document.getElementById(id),cloud=window.EasyChemCloud,client=cloud?.client;
const mk=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const notice=s=>$('notice').textContent=s;
const queueMode=new URLSearchParams(location.search).get('view')==='review';
let owner=null,rows=[],links=[],groups=[],publications=[],page=0,chosenTopic=null,generation=0,timer;
const labels={correct:'Верно',incorrect:'Ошибка',pending:'Нужна проверка',excluded:'Не учитывать'};
const track=r=>r.exam_type==='ege'?'ЕГЭ':'ОГЭ';
const person=r=>r.student_id?(links.find(l=>l.student_id===r.student_id&&l.exam_type===r.exam_type)?.student_name||links.find(l=>l.student_id===r.student_id&&l.student_name)?.student_name||'Ученик '+r.student_id.slice(0,6)):(r.guest_name||'Гость')+' (по ссылке)';
const key=r=>r.exam_type+'|'+r.task_no+'|'+r.topic;
const personKey=r=>r.student_id||'guest:'+r.submission_id;
if(queueMode){document.title='На проверку · Easy-Chem';$('page-heading').textContent='На проверку';$('page-intro').textContent='Тесты проверяются автоматически. Здесь только работы, требующие внимания.';document.querySelectorAll('[data-analytics]').forEach(e=>e.hidden=true);$('queue-panel').hidden=false;}
function authorized(){return owner&&cloud.user?.id===owner&&!cloud.passwordRecovery;}
async function load(){
 if(!authorized())return;const n=++generation,uid=owner;notice('Загружаем историю ответов…');
 const [a,b]=await Promise.all([client.from('ec_teacher_links').select('student_id,student_name,exam_type').eq('teacher_id',uid),client.from('ec_classes').select('id,name,exam_type').eq('teacher_id',uid)]);
 if(a.error||b.error)throw a.error||b.error;
 let all=[];for(let from=0;;from+=500){const {data,error}=await client.from('ec_teacher_results').select('*').eq('teacher_id',uid).order('submitted_at',{ascending:false}).order('kind').order('submission_id').order('question_no').range(from,from+499);if(error)throw error;if(n!==generation||!authorized()||owner!==uid)return;all.push(...data);if(data.length<500)break;}
 if(n!==generation||!authorized()||owner!==uid)return;
 const pub=await client.from('ec_published_results').select('work_id,published_at').eq('teacher_id',uid);if(pub.error)throw pub.error;if(n!==generation||!authorized()||owner!==uid)return;rows=all;links=a.data||[];groups=b.data||[];publications=pub.data||[];
 const previous=$('class').value;$('class').replaceChildren(new Option('Все назначенные работы',''),new Option('Работы по ссылке','guest'),new Option('Индивидуальные назначения','individual'));
 for(const g of groups)$('class').add(new Option(g.name+' · '+(g.exam_type==='ege'?'ЕГЭ':'ОГЭ'),g.id));
 if([...$('class').options].some(o=>o.value===previous))$('class').value=previous;
 syncStudents();render();notice('История загружена. Ответов: '+rows.length);
}
function base(){const exam=$('exam').value,group=$('class').value,days=Number($('period').value);return rows.filter(r=>(!exam||r.exam_type===exam)&&(!group||(group==='guest'?r.kind==='guest':group==='individual'?r.kind==='account'&&!r.class_id:r.class_id===group))&&(!days||Date.parse(r.submitted_at)>=Date.now()-days*86400000));}
function syncStudents(){const prev=$('student').value;const opts=new Map(base().filter(r=>r.student_id).map(r=>[r.student_id,person(r)]));$('student').replaceChildren(new Option('Все ученики',''));for(const [id,name] of opts)$('student').add(new Option(name,id));if(opts.has(prev))$('student').value=prev;}
function scope(){return base().filter(r=>!$('student').value||r.student_id===$('student').value);}
function stats(list){const correct=list.filter(r=>r.status==='correct').length,errors=list.filter(r=>r.status==='incorrect').length,pending=list.filter(r=>r.status==='pending').length,checked=correct+errors;const learners=new Set(list.filter(r=>r.student_id&&['correct','incorrect'].includes(r.status)).map(r=>r.student_id));const wrong=new Set(list.filter(r=>r.student_id&&r.status==='incorrect').map(r=>r.student_id));let earned=0,max=0,partial=0,unscored=0;for(const r of list){if(r.status==='excluded')continue;if(r.status!=='pending'&&Number.isInteger(r.max_points)&&r.max_points>0&&Number.isInteger(r.earned_points)&&r.earned_points>=0&&r.earned_points<=r.max_points){earned+=r.earned_points;max+=r.max_points;if(r.earned_points>0&&r.earned_points<r.max_points)partial++;}else unscored++;}return {earned,max,partial,unscored,checked,correct,errors,pending,pct:checked?Math.round(100*errors/checked):null,learners:learners.size,wrong:wrong.size};}
function buckets(list,fn){const m=new Map();for(const r of list){const k=fn(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r);}return [...m.values()];}
function meter(p){const e=mk('div',undefined,'report-meter'),s=mk('span');s.style.width=p+'%';e.append(s);return e;}
function topicCard(list){const r=list[0],s=stats(list),box=mk('div',undefined,'report-row');box.append(mk('strong',track(r)+(r.task_no?' · № '+r.task_no:'')+' · '+r.topic),mk('p',s.checked?s.errors+' ошибок из '+s.checked+' проверенных · '+s.pct+'%':'Пока нет проверенных ответов','small'));if(s.pct!==null)box.append(meter(s.pct));if(s.max)box.append(mk('p','Баллы: '+s.earned+' / '+s.max+(s.unscored?' · без балла: '+s.unscored:''),'small'));if(s.learners)box.append(mk('p','Ошиблись '+s.wrong+' из '+s.learners+' учеников с проверенными ответами.','small'));if(s.pending)box.append(mk('p','Ожидают проверки: '+s.pending,'small'));
 const hint=s.checked<5?'Мало данных — нужно больше заданий.':s.pct>=40?'Приоритет повторения':s.pct>=20?'Стоит закрепить':'Низкая доля ошибок в этой выборке';box.append(mk('p',hint,'small'));
 const b=mk('button','Разобрать ответы по теме','button muted');b.type='button';b.onclick=()=>{chosenTopic=key(r);$('status').value='';page=0;renderReviews();const detail=$('reviews').closest('details');if(detail)detail.open=true;$('reviews').scrollIntoView({behavior:'smooth'});};box.append(b);if(s.errors>0&&r.topic!=='Без темы'){const a=mk('a','Создать работу по этой теме','button muted');a.href='/teacher/builder.html?'+new URLSearchParams({exam:r.exam_type,line:r.task_no||'',topic:r.topic}).toString();box.append(a);}return box;}
function renderWorkResults(list){
 const area=$('work-results');if(!area)return;area.replaceChildren();
 for(const items of buckets(list,r=>r.kind+':'+r.submission_id)){
  const r=items[0],s=stats(items),box=mk('details',undefined,'report-row');
  box.append(mk('summary',r.title+' · '+person(r)+' · '+(s.pending?'Ожидает проверки':s.max?s.earned+' / '+s.max+' баллов':s.correct+' / '+s.checked+' верно')));
  box.append(mk('p',track(r)+' · '+new Date(r.submitted_at).toLocaleDateString('ru-RU'),'small'));
  for(const q of items)box.append(mk('p','Задание '+q.question_no+' — '+(labels[q.status]||'Не проверено')+(Number.isInteger(q.earned_points)?' · '+q.earned_points+' / '+q.max_points+' б.':''),'small'));
  area.append(box);
 }
 if(!area.children.length)area.append(mk('p','Выполненных работ пока нет.','small'));
}
function render(){if(queueMode){renderQueue();return;}const list=scope();renderWorkResults(list);$('topics').replaceChildren();const topics=buckets(list,key).sort((a,b)=>(stats(b).pct??-1)-(stats(a).pct??-1)||stats(b).errors-stats(a).errors);for(const t of topics)$('topics').append(topicCard(t));if(!topics.length)$('topics').append(mk('p','Пока нет ответов в выбранном периоде.','small'));
 $('people').replaceChildren();for(const p of buckets(list.filter(r=>r.student_id),personKey)){const s=stats(p),box=mk('div',undefined,'report-row');box.append(mk('strong',person(p[0])),mk('p',s.checked?s.errors+' ошибок из '+s.checked+' · '+s.pct+'%':'Ожидает проверки','small'));if(s.max)box.append(mk('p','Баллы: '+s.earned+' / '+s.max+(s.unscored?' · без балла: '+s.unscored:''),'small'));const b=mk('button','Индивидуальный отчёт','button muted');b.type='button';b.onclick=()=>{$('student').value=p[0].student_id;chosenTopic=null;page=0;render();};box.append(b);$('people').append(box);}
 if(!$('people').children.length)$('people').append(mk('p','Нет идентифицированных учеников в этой выборке.','small'));renderPublication();renderReviews();}
const FILE_MARKER='__ec_written_file_v1__';
function responseLabel(r){return r.response===FILE_MARKER?'Прикреплён письменный файл':r.response||'Нет ответа';}
function reviewLabel(r){return Number.isInteger(r.earned_points)&&r.earned_points>0&&r.earned_points<r.max_points?'Частично верно':labels[r.status];}
async function review(r,status,button,comment,points=null){
 if(!authorized())return;
 const reviewer=owner;button.disabled=true;
 try{
  const change={status,comment,updated_at:new Date().toISOString()};if(r.written_file)change.points=points;
  const table=client.from('ec_answer_reviews');
  const write=r.manually_reviewed?table.update(change).eq('teacher_id',reviewer).eq('kind',r.kind).eq('submission_id',r.submission_id).eq('question_no',r.question_no):table.insert({teacher_id:reviewer,kind:r.kind,submission_id:r.submission_id,question_no:r.question_no,...change});
  const {data,error}=await write.select('question_no').single();if(!authorized()||owner!==reviewer)return;if(error)throw error;if(!data)throw Error('Решение не сохранено');
  r.status=status;r.comment=comment;r.manually_reviewed=true;if(r.written_file)r.earned_points=points;else if(Number.isInteger(r.max_points))r.earned_points=status==='correct'?r.max_points:status==='incorrect'?0:null;
  if(r.written_file&&r.kind==='account'&&!rows.some(x=>x.kind==='account'&&x.submission_id===r.submission_id&&x.status==='pending')){
   const {data:ok,error:publishError}=await client.rpc('ec_publish_work',{p_work:r.submission_id});
   if(!authorized()||owner!==reviewer)return;
   if(publishError||ok!==true){render();notice('Балл сохранён. Не удалось открыть итог ученику — повторите публикацию.');return;}
   await load();notice('Балл сохранён, результат доступен ученику.');return;
  }
  render();notice('Решение сохранено. Статистика пересчитана.');
 }catch(e){if(authorized()&&owner===reviewer)notice(e.message||'Не удалось сохранить решение.');}finally{button.disabled=false;}
}
function queueGroups(list,pubs){
 const published=new Set(pubs.map(p=>p.work_id));
 return buckets(list,r=>r.kind+'|'+r.submission_id).map(items=>{
  const pending=items.filter(r=>r.status==='pending');
  const written=pending.filter(r=>r.kind==='account'&&r.written_file&&r.response===FILE_MARKER);
  const legacy=pending.filter(r=>!written.includes(r));
  const ready=!pending.length&&items[0].kind==='account'&&!published.has(items[0].submission_id)&&items.some(r=>r.manually_reviewed);
  return {items,pending,written,legacy,ready};
 }).filter(g=>g.written.length||g.legacy.length||g.ready);
}
function appendWrittenReview(parent,r){
 const grid=mk('div',undefined,'review-columns'),response=mk('div'),criteria=mk('div');
 response.append(mk('strong','Работа ученика'));
 criteria.append(mk('strong','Критерии проверки'),mk('p',r.criteria||'Критерии не указаны.','builder-body'),mk('strong','Максимальный балл: '+(r.max_points??'—')));
 if(r.answer_key&&r.answer_key!==r.criteria){const key=mk('details');key.append(mk('summary','Эталонный ответ'),mk('p',r.answer_key,'builder-body'));criteria.append(key);}
 grid.append(response,criteria);parent.append(grid);
 if(r.response!==FILE_MARKER){response.append(mk('p','Решение не прикреплено.','small'));parent.append(mk('p','0 / '+(r.max_points??'—')+' баллов','small'));return;}
 const files=window.EasyChemWrittenFiles,reviewer=owner;
 if(!files){response.append(mk('p','Модуль просмотра недоступен. Обновите страницу.'));return;}
 if(!Number.isInteger(r.max_points)||r.max_points<1||r.max_points>10||!r.criteria?.trim()){parent.append(mk('p','Уточните критерии и максимальный балл.'));return;}
 const score=mk('select');score.setAttribute('aria-label','Первичный балл');const empty=mk('option','Выберите балл');empty.value='';score.append(empty);
 for(let n=0;n<=r.max_points;n++){const opt=mk('option',n+' / '+r.max_points);opt.value=String(n);score.append(opt);}score.value=Number.isInteger(r.earned_points)?String(r.earned_points):'';
 const sl=mk('label','Первичный балл');sl.append(score);
 const comment=mk('textarea');comment.rows=2;comment.maxLength=4000;comment.value=r.comment||'';comment.placeholder='Комментарий (необязательно)';comment.setAttribute('aria-label','Комментарий преподавателя');
 const save=mk('button','Подтвердить балл','button primary');save.type='button';save.disabled=true;
 let opened=false;const current=()=>authorized()&&owner===reviewer;
 const enable=()=>{save.disabled=!opened||score.value==='';};score.onchange=enable;
 files.appendViewer(response,client,r.student_id,r.submission_id,r.question_no,current,()=>{opened=true;enable();});
 save.onclick=()=>{if(!current()||!opened||score.value==='')return;const points=Number(score.value);if(!Number.isInteger(points)||points<0||points>r.max_points)return;review(r,points===r.max_points?'correct':'incorrect',save,comment.value.trim(),points);};
 criteria.append(sl,comment,save);
}
function renderQueue(){
 window.EasyChemWrittenFiles?.resetPreviews();
 const area=$('queue-list');area.replaceChildren();
 const allGroups=queueGroups(rows,publications),groups=allGroups.filter(g=>g.written.length||g.ready);
 const search=$('queue-search').value.trim().toLowerCase();
 const filtered=groups.filter(g=>!search||[person(g.items[0]),g.items[0].title].join(' ').toLowerCase().includes(search));
 $('queue-count').textContent=groups.length?'Работ требуют внимания: '+groups.length:'Нет работ, требующих внимания';
 if(!filtered.length)area.append(mk('p',groups.length?'По запросу ничего не найдено.':'Тесты проверяются автоматически. Новых письменных файлов нет.','small'));
 for(const g of filtered){
  const row=g.items[0],box=mk('article',undefined,'report-row'),s=stats(g.items);
  box.append(mk('strong',person(row)+' · '+row.title),mk('p',track(row)+' · '+new Date(row.submitted_at).toLocaleString('ru-RU')+' · Верно '+s.correct+' / '+s.checked+' проверенных','small'));
  if(s.max)box.append(mk('p','Баллы за проверенные задания: '+s.earned+' / '+s.max+(s.unscored?' · без балла: '+s.unscored:''),'small'));
  if(g.ready){
   const b=mk('button','Открыть результат ученику','button primary');b.type='button';b.onclick=async()=>{if(!authorized())return;b.disabled=true;try{const {data,error}=await client.rpc('ec_publish_work',{p_work:row.submission_id});if(error||data!==true)throw error||Error('Не удалось опубликовать');await load();notice('Результат доступен ученику.');}catch(e){notice(e.message);b.disabled=false;}};box.append(b);
  }else{
   box.append(mk('p','Письменных решений: '+g.written.length,'small'));
   for(const r of g.written){
    const d=mk('details',undefined,'builder-item');d.append(mk('summary','Задание '+r.question_no+(r.task_no?' · № '+r.task_no:'')+' · '+r.topic),mk('p',r.body,'builder-body'));appendWrittenReview(d,r);box.append(d);
   }
   if(g.legacy.length)box.append(mk('p','Есть также старые ответы с неуточнёнными ключами; они доступны в аналитике.','small'));
  }
  area.append(box);
 }
 const legacyCount=allGroups.reduce((n,g)=>n+g.legacy.length,0);
 if(legacyCount){const d=mk('details',undefined,'builder-item');d.append(mk('summary','Старые или неоднозначные ответы: '+legacyCount),mk('p','Эти ответы не являются письменными файлами. Уточняются отдельно в аналитике.','small'));const a=mk('a','Открыть аналитику','button muted');a.href='/teacher/reports.html';d.append(a);area.append(d);}
}
function renderPublication(){
 const area=$('publication');area.replaceChildren();
 const list=buckets(scope().filter(r=>r.kind==='account'),r=>r.submission_id);
 for(const subset of list){
 const row=subset[0],all=rows.filter(r=>r.kind==='account'&&r.submission_id===row.submission_id),s=stats(all),published=publications.find(p=>p.work_id===row.submission_id);
 const auto=all.length>0&&all.every(r=>['correct','incorrect'].includes(r.auto_status))&&!all.some(r=>r.manually_reviewed);
 const box=mk('div',undefined,'report-row');box.append(mk('strong',row.title+' · '+person(row)),mk('p',s.pending?'Ожидают проверки: '+s.pending:published?'Опубликовано: '+new Date(published.published_at).toLocaleString('ru-RU'):auto?'Результат доступен автоматически':'Готово к публикации','small'));
 const b=mk('button',published?'Обновить опубликованный результат':'Открыть результат ученику','button muted');b.type='button';b.disabled=s.pending>0;b.onclick=async()=>{if(!authorized()||!confirm('Открыть проверенные ответы и комментарии ученику?'))return;b.disabled=true;try{const {data,error}=await client.rpc('ec_publish_work',{p_work:row.submission_id});if(error||data!==true)throw error||Error('Не удалось опубликовать');await load();notice('Результат доступен ученику.');}catch(e){notice(e.message);b.disabled=false;}};if(s.max)box.append(mk('p','Баллы: '+s.earned+' / '+s.max+(s.unscored?' · без балла: '+s.unscored:''),'small'));if(!auto||published)box.append(b);area.append(box);
 }if(!list.length)area.append(mk('p','Нет отправленных работ зарегистрированных учеников.','small'));
}
function renderReviews(){window.EasyChemWrittenFiles?.resetPreviews();const status=$('status').value;const list=scope().filter(r=>(!status||r.status===status)&&(!chosenTopic||key(r)===chosenTopic));const total=Math.max(1,Math.ceil(list.length/20));page=Math.max(0,Math.min(page,total-1));$('reviews').replaceChildren();if(chosenTopic){const b=mk('button','Снять фильтр темы','button muted');b.onclick=()=>{chosenTopic=null;page=0;renderReviews();};$('reviews').append(b);}
 for(const r of list.slice(page*20,page*20+20)){const d=mk('details',undefined,'report-row');d.append(mk('summary',person(r)+' · '+r.topic+' · '+reviewLabel(r)),mk('p',r.title+' · '+new Date(r.submitted_at).toLocaleDateString('ru-RU'),'small'),mk('p',r.body,'builder-body'),mk('p','Ответ ученика: '+responseLabel(r)),mk('p','Ключ: '+r.answer_key),mk('p',r.manually_reviewed?'Решение преподавателя':r.auto_status==='pending'?'Требуется проверка':'Автоматическая проверка','small'));if(r.status==='incorrect'){const hits=window.EasyChemLearning?.theory(r.topic,r.body)||[];if(hits.length)d.append(mk('p','Ученику будет предложена теория: '+hits.map(x=>x.title).join('; '),'small'));}if(!r.written_file&&Number.isInteger(r.max_points))d.append(mk('p','Балл: '+(r.earned_points??'—')+' / '+r.max_points,'small'));if(r.written_file){appendWrittenReview(d,r);$('reviews').append(d);continue;}if(r.auto_status!=='pending'&&!r.manually_reviewed){$('reviews').append(d);continue;}const comment=mk('textarea');comment.rows=3;comment.maxLength=4000;comment.value=r.comment||'';comment.placeholder='Комментарий преподавателя';comment.setAttribute('aria-label','Комментарий преподавателя');d.append(comment);const actions=mk('div',undefined,'builder-actions');for(const [v,l] of Object.entries(labels)){const b=mk('button',l,'button muted');b.type='button';b.onclick=()=>review(r,v,b,comment.value.trim());actions.append(b);}const save=mk('button','Сохранить комментарий','button muted');save.type='button';save.onclick=()=>review(r,r.status,save,comment.value.trim());actions.append(save);d.append(actions);$('reviews').append(d);}
 if(!list.length)$('reviews').append(mk('p','Нет ответов по выбранному фильтру.','small'));$('page').textContent=(page+1)+' / '+total;$('prev').disabled=page===0;$('next').disabled=page+1>=total;}
$('queue-search').oninput=()=>{if(queueMode)renderQueue();};$('queue-refresh').onclick=()=>load().catch(e=>notice(e.message));
for(const id of ['exam','class','period'])$(id).onchange=()=>{chosenTopic=null;page=0;syncStudents();render();};$('student').onchange=()=>{chosenTopic=null;page=0;render();};$('status').onchange=()=>{page=0;renderReviews();};$('prev').onclick=()=>{page--;renderReviews();};$('next').onclick=()=>{page++;renderReviews();};$('refresh').onclick=()=>load().catch(e=>notice(e.message));
async function init(){const uid=cloud?.user?.id;if(!uid||cloud.passwordRecovery){owner=null;generation++;rows=[];links=[];groups=[];$('workspace').hidden=true;$('login').hidden=false;notice('Войдите как преподаватель.');return;}if(owner===uid)return;const p=await cloud.getProfile();if(cloud.user?.id!==uid)return;if(p?.role!=='teacher'){notice('Этот раздел предназначен для преподавателя.');$('workspace').hidden=true;$('login').hidden=false;return;}owner=uid;$('workspace').hidden=false;$('login').hidden=true;await load();}
if(cloud?.configured)cloud.onChange(()=>{clearTimeout(timer);timer=setTimeout(()=>init().catch(e=>{owner=null;notice(e.message);}),0);});else notice('Облачное подключение недоступно.');
})();