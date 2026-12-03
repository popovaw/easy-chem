(()=>{
'use strict';
const $=id=>document.getElementById(id),cloud=window.EasyChemCloud,client=cloud?.client;
const mk=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const notice=s=>$('notice').textContent=s;
const queueMode=new URLSearchParams(location.search).get('view')==='review';
let owner=null,rows=[],links=[],groups=[],publications=[],page=0,chosenTopic=null,generation=0,timer;
const labels={correct:'Верно',incorrect:'Ошибка',pending:'Нужна проверка',excluded:'Не учитывать'};
const track=r=>r.exam_type==='ege'?'ЕГЭ':'ОГЭ';
const person=r=>r.student_id?(links.find(l=>l.student_id===r.student_id&&l.exam_type===r.exam_type)?.student_name||'Ученик '+r.student_id.slice(0,6)):(r.guest_name||'Гость')+' (по ссылке)';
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
function stats(list){const correct=list.filter(r=>r.status==='correct').length,errors=list.filter(r=>r.status==='incorrect').length,pending=list.filter(r=>r.status==='pending').length,checked=correct+errors;const learners=new Set(list.filter(r=>r.student_id&&['correct','incorrect'].includes(r.status)).map(r=>r.student_id));const wrong=new Set(list.filter(r=>r.student_id&&r.status==='incorrect').map(r=>r.student_id));return {checked,correct,errors,pending,pct:checked?Math.round(100*errors/checked):null,learners:learners.size,wrong:wrong.size};}
function buckets(list,fn){const m=new Map();for(const r of list){const k=fn(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r);}return [...m.values()];}
function meter(p){const e=mk('div',undefined,'report-meter'),s=mk('span');s.style.width=p+'%';e.append(s);return e;}
function topicCard(list){const r=list[0],s=stats(list),box=mk('div',undefined,'report-row');box.append(mk('strong',track(r)+(r.task_no?' · № '+r.task_no:'')+' · '+r.topic),mk('p',s.checked?s.errors+' ошибок из '+s.checked+' проверенных · '+s.pct+'%':'Пока нет проверенных ответов','small'));if(s.pct!==null)box.append(meter(s.pct));if(s.learners)box.append(mk('p','Ошиблись '+s.wrong+' из '+s.learners+' учеников с проверенными ответами.','small'));if(s.pending)box.append(mk('p','Ожидают проверки: '+s.pending,'small'));
 const hint=s.checked<5?'Мало данных — нужно больше заданий.':s.pct>=40?'Приоритет повторения':s.pct>=20?'Стоит закрепить':'Низкая доля ошибок в этой выборке';box.append(mk('p',hint,'small'));
 const b=mk('button','Разобрать ответы по теме','button muted');b.type='button';b.onclick=()=>{chosenTopic=key(r);$('status').value='';page=0;renderReviews();$('reviews').scrollIntoView({behavior:'smooth'});};box.append(b);if(s.errors>0&&r.topic!=='Без темы'){const a=mk('a','Создать работу по этой теме','button muted');a.href='/teacher/builder.html?'+new URLSearchParams({exam:r.exam_type,line:r.task_no||'',topic:r.topic}).toString();box.append(a);}return box;}
function render(){if(queueMode){renderQueue();return;}const list=scope();$('topics').replaceChildren();const topics=buckets(list,key).sort((a,b)=>(stats(b).pct??-1)-(stats(a).pct??-1)||stats(b).errors-stats(a).errors);for(const t of topics)$('topics').append(topicCard(t));if(!topics.length)$('topics').append(mk('p','Пока нет ответов в выбранном периоде.','small'));
 $('people').replaceChildren();for(const p of buckets(list.filter(r=>r.student_id),personKey)){const s=stats(p),box=mk('div',undefined,'report-row');box.append(mk('strong',person(p[0])),mk('p',s.checked?s.errors+' ошибок из '+s.checked+' · '+s.pct+'%':'Ожидает проверки','small'));const b=mk('button','Индивидуальный отчёт','button muted');b.type='button';b.onclick=()=>{$('student').value=p[0].student_id;chosenTopic=null;page=0;render();};box.append(b);$('people').append(box);}
 if(!$('people').children.length)$('people').append(mk('p','Нет идентифицированных учеников в этой выборке.','small'));renderPublication();renderReviews();}
async function review(r,status,button,comment){if(!authorized())return;button.disabled=true;try{const reviewer=owner,change={status,comment,updated_at:new Date().toISOString()};const table=client.from('ec_answer_reviews');const write=r.manually_reviewed?table.update(change).eq('teacher_id',reviewer).eq('kind',r.kind).eq('submission_id',r.submission_id).eq('question_no',r.question_no):table.insert({teacher_id:reviewer,kind:r.kind,submission_id:r.submission_id,question_no:r.question_no,...change});const {data,error}=await write.select('question_no').single();if(!authorized()||owner!==reviewer)return;if(!error&&!data)throw Error('Решение не сохранено');if(error)throw error;r.status=status;r.comment=comment;r.manually_reviewed=true;render();notice('Решение сохранено. Статистика пересчитана.');}catch(e){notice(e.message);}finally{button.disabled=false;}}
function queueGroups(list,pubs){
 const published=new Set(pubs.map(p=>p.work_id));
 return buckets(list,r=>r.kind+'|'+r.submission_id).map(items=>{
  const pending=items.filter(r=>r.status==='pending');
  const written=pending.filter(r=>(r.exam_type==='oge'&&Number(r.task_no)>=20&&Number(r.task_no)<=24)||(r.exam_type==='ege'&&Number(r.task_no)>=29&&Number(r.task_no)<=35));
  const ready=!pending.length&&items[0].kind==='account'&&!published.has(items[0].submission_id)&&items.some(r=>r.manually_reviewed);
  return {items,pending,written,ready};
 }).filter(g=>g.pending.length||g.ready);
}
function renderQueue(){
 const area=$('queue-list');area.replaceChildren();
 const groups=queueGroups(rows,publications);
 const search=$('queue-search').value.trim().toLowerCase();
 const filtered=groups.filter(g=>!search||[person(g.items[0]),g.items[0].title].join(' ').toLowerCase().includes(search));
 $('queue-count').textContent=groups.length?'Работ требуют внимания: '+groups.length:'Нет работ, требующих внимания';
 if(!filtered.length)area.append(mk('p',groups.length?'По запросу ничего не найдено.':'Все результаты тестов проверяются автоматически. Новых работ для ручной проверки нет.','small'));
 for(const g of filtered){
  const row=g.items[0],box=mk('article',undefined,'report-row'),s=stats(g.items);
  box.append(mk('strong',person(row)+' · '+row.title),mk('p',track(row)+' · '+new Date(row.submitted_at).toLocaleString('ru-RU')+' · Верно '+s.correct+' / '+s.checked+' проверенных','small'));
  if(g.ready){
   const b=mk('button','Открыть результат ученику','button primary');b.type='button';b.onclick=async()=>{if(!authorized())return;b.disabled=true;try{const {data,error}=await client.rpc('ec_publish_work',{p_work:row.submission_id});if(error||data!==true)throw error||Error('Не удалось опубликовать');await load();notice('Результат доступен ученику.');}catch(e){notice(e.message);b.disabled=false;}};box.append(b);
  }else{
   if(g.written.length)box.append(mk('p','Письменных ответов: '+g.written.length+' · пока доступны только отправленные текстовые ответы, не фотографии.','small'));
   if(g.pending.length>g.written.length)box.append(mk('p','Неоднозначных или авторских ключей: '+(g.pending.length-g.written.length)+' · требуется уточнение, это не очередь письменных файлов.','small'));
   for(const r of g.pending){
    const d=mk('details',undefined,'builder-item');d.append(mk('summary','Задание '+r.question_no+(r.task_no?' · № '+r.task_no:'')+' · '+r.topic),mk('p',r.body,'builder-body'));
    const grid=mk('div',undefined,'review-columns'),response=mk('div'),criteria=mk('div');
    response.append(mk('strong','Ответ ученика'),mk('p',r.response||'Нет ответа','builder-body'));criteria.append(mk('strong','Ключ / критерии преподавателя'),mk('p',r.answer_key||'Ключ отсутствует','builder-body'));grid.append(response,criteria);d.append(grid);
    const comment=mk('textarea');comment.rows=2;comment.maxLength=4000;comment.value=r.comment||'';comment.placeholder='Комментарий (необязательно)';comment.setAttribute('aria-label','Комментарий');d.append(comment);
    const actions=mk('div',undefined,'builder-actions');for(const v of ['correct','incorrect','excluded']){const b=mk('button',labels[v],'button muted');b.type='button';b.onclick=()=>review(r,v,b,comment.value.trim());actions.append(b);}d.append(actions);box.append(d);
   }
  }
  area.append(box);
 }
}
function renderPublication(){
 const area=$('publication');area.replaceChildren();
 const list=buckets(scope().filter(r=>r.kind==='account'),r=>r.submission_id);
 for(const subset of list){
 const row=subset[0],all=rows.filter(r=>r.kind==='account'&&r.submission_id===row.submission_id),s=stats(all),published=publications.find(p=>p.work_id===row.submission_id);
 const auto=all.length>0&&all.every(r=>['correct','incorrect'].includes(r.auto_status))&&!all.some(r=>r.manually_reviewed);
 const box=mk('div',undefined,'report-row');box.append(mk('strong',row.title+' · '+person(row)),mk('p',s.pending?'Ожидают проверки: '+s.pending:published?'Опубликовано: '+new Date(published.published_at).toLocaleString('ru-RU'):auto?'Результат доступен автоматически':'Готово к публикации','small'));
 const b=mk('button',published?'Обновить опубликованный результат':'Открыть результат ученику','button muted');b.type='button';b.disabled=s.pending>0;b.onclick=async()=>{if(!authorized()||!confirm('Открыть проверенные ответы и комментарии ученику?'))return;b.disabled=true;try{const {data,error}=await client.rpc('ec_publish_work',{p_work:row.submission_id});if(error||data!==true)throw error||Error('Не удалось опубликовать');await load();notice('Результат доступен ученику.');}catch(e){notice(e.message);b.disabled=false;}};if(!auto||published)box.append(b);area.append(box);
 }if(!list.length)area.append(mk('p','Нет отправленных работ зарегистрированных учеников.','small'));
}
function renderReviews(){const status=$('status').value;const list=scope().filter(r=>(!status||r.status===status)&&(!chosenTopic||key(r)===chosenTopic));const total=Math.max(1,Math.ceil(list.length/20));page=Math.max(0,Math.min(page,total-1));$('reviews').replaceChildren();if(chosenTopic){const b=mk('button','Снять фильтр темы','button muted');b.onclick=()=>{chosenTopic=null;page=0;renderReviews();};$('reviews').append(b);}
 for(const r of list.slice(page*20,page*20+20)){const d=mk('details',undefined,'report-row');d.append(mk('summary',person(r)+' · '+r.topic+' · '+labels[r.status]),mk('p',r.title+' · '+new Date(r.submitted_at).toLocaleDateString('ru-RU'),'small'),mk('p',r.body,'builder-body'),mk('p','Ответ ученика: '+(r.response||'Нет ответа')),mk('p','Ключ: '+r.answer_key),mk('p',r.manually_reviewed?'Решение преподавателя':r.auto_status==='pending'?'Требуется проверка':'Автоматическая проверка','small'));if(r.status==='incorrect'){const hits=window.EasyChemLearning?.theory(r.topic,r.body)||[];if(hits.length)d.append(mk('p','Ученику будет предложена теория: '+hits.map(x=>x.title).join('; '),'small'));}if(r.auto_status!=='pending'&&!r.manually_reviewed){$('reviews').append(d);continue;}const comment=mk('textarea');comment.rows=3;comment.maxLength=4000;comment.value=r.comment||'';comment.placeholder='Комментарий преподавателя';comment.setAttribute('aria-label','Комментарий преподавателя');d.append(comment);const actions=mk('div',undefined,'builder-actions');for(const [v,l] of Object.entries(labels)){const b=mk('button',l,'button muted');b.type='button';b.onclick=()=>review(r,v,b,comment.value.trim());actions.append(b);}const save=mk('button','Сохранить комментарий','button muted');save.type='button';save.onclick=()=>review(r,r.status,save,comment.value.trim());actions.append(save);d.append(actions);$('reviews').append(d);}
 if(!list.length)$('reviews').append(mk('p','Нет ответов по выбранному фильтру.','small'));$('page').textContent=(page+1)+' / '+total;$('prev').disabled=page===0;$('next').disabled=page+1>=total;}
$('queue-search').oninput=()=>{if(queueMode)renderQueue();};$('queue-refresh').onclick=()=>load().catch(e=>notice(e.message));
for(const id of ['exam','class','period'])$(id).onchange=()=>{chosenTopic=null;page=0;syncStudents();render();};$('student').onchange=()=>{chosenTopic=null;page=0;render();};$('status').onchange=()=>{page=0;renderReviews();};$('prev').onclick=()=>{page--;renderReviews();};$('next').onclick=()=>{page++;renderReviews();};$('refresh').onclick=()=>load().catch(e=>notice(e.message));
async function init(){const uid=cloud?.user?.id;if(!uid||cloud.passwordRecovery){owner=null;generation++;rows=[];links=[];groups=[];$('workspace').hidden=true;$('login').hidden=false;notice('Войдите как преподаватель.');return;}if(owner===uid)return;const p=await cloud.getProfile();if(cloud.user?.id!==uid)return;if(p?.role!=='teacher'){notice('Этот раздел предназначен для преподавателя.');$('workspace').hidden=true;$('login').hidden=false;return;}owner=uid;$('workspace').hidden=false;$('login').hidden=true;await load();}
if(cloud?.configured)cloud.onChange(()=>{clearTimeout(timer);timer=setTimeout(()=>init().catch(e=>{owner=null;notice(e.message);}),0);});else notice('Облачное подключение недоступно.');
})();