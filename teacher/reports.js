(()=>{
'use strict';
const $=id=>document.getElementById(id),cloud=window.EasyChemCloud,client=cloud?.client;
const mk=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const notice=s=>$('notice').textContent=s;
let owner=null,rows=[],links=[],groups=[],page=0,chosenTopic=null,generation=0,timer;
const labels={correct:'Верно',incorrect:'Ошибка',pending:'Нужна проверка',excluded:'Не учитывать'};
const track=r=>r.exam_type==='ege'?'ЕГЭ':'ОГЭ';
const person=r=>r.student_id?(links.find(l=>l.student_id===r.student_id&&l.exam_type===r.exam_type)?.student_name||'Ученик '+r.student_id.slice(0,6)):(r.guest_name||'Гость')+' (по ссылке)';
const key=r=>r.exam_type+'|'+r.task_no+'|'+r.topic;
const personKey=r=>r.student_id||'guest:'+r.submission_id;
function authorized(){return owner&&cloud.user?.id===owner&&!cloud.passwordRecovery;}
async function load(){
 if(!authorized())return;const n=++generation,uid=owner;notice('Загружаем историю ответов…');
 const [a,b]=await Promise.all([client.from('ec_teacher_links').select('student_id,student_name,exam_type').eq('teacher_id',uid),client.from('ec_classes').select('id,name,exam_type').eq('teacher_id',uid)]);
 if(a.error||b.error)throw a.error||b.error;
 let all=[];for(let from=0;;from+=500){const {data,error}=await client.from('ec_teacher_results').select('*').eq('teacher_id',uid).order('submitted_at',{ascending:false}).order('kind').order('submission_id').order('question_no').range(from,from+499);if(error)throw error;if(n!==generation||!authorized()||owner!==uid)return;all.push(...data);if(data.length<500)break;}
 if(n!==generation||!authorized()||owner!==uid)return;
 rows=all;links=a.data||[];groups=b.data||[];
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
 const hint=s.checked<5?'Мало данных — нужно больше заданий.':s.pct>=40?'Приоритет повторения':s.pct>=20?'Стоит закрепить':'Тема в целом усвоена';box.append(mk('p',hint,'small'));
 const b=mk('button','Разобрать ответы по теме','button muted');b.type='button';b.onclick=()=>{chosenTopic=key(r);$('status').value='';page=0;renderReviews();$('reviews').scrollIntoView({behavior:'smooth'});};box.append(b);return box;}
function render(){const list=scope();$('topics').replaceChildren();const topics=buckets(list,key).sort((a,b)=>(stats(b).pct??-1)-(stats(a).pct??-1)||stats(b).errors-stats(a).errors);for(const t of topics)$('topics').append(topicCard(t));if(!topics.length)$('topics').append(mk('p','Пока нет ответов в выбранном периоде.','small'));
 $('people').replaceChildren();for(const p of buckets(list.filter(r=>r.student_id),personKey)){const s=stats(p),box=mk('div',undefined,'report-row');box.append(mk('strong',person(p[0])),mk('p',s.checked?s.errors+' ошибок из '+s.checked+' · '+s.pct+'%':'Ожидает проверки','small'));const b=mk('button','Индивидуальный отчёт','button muted');b.type='button';b.onclick=()=>{$('student').value=p[0].student_id;chosenTopic=null;page=0;render();};box.append(b);$('people').append(box);}
 if(!$('people').children.length)$('people').append(mk('p','Нет идентифицированных учеников в этой выборке.','small'));renderReviews();}
async function review(r,status,button){if(!authorized())return;button.disabled=true;try{const {error}=await client.from('ec_answer_reviews').upsert({teacher_id:owner,kind:r.kind,submission_id:r.submission_id,question_no:r.question_no,status,updated_at:new Date().toISOString()},{onConflict:'teacher_id,kind,submission_id,question_no'});if(error)throw error;r.status=status;r.manually_reviewed=true;render();notice('Решение сохранено. Статистика пересчитана.');}catch(e){notice(e.message);}finally{button.disabled=false;}}
function renderReviews(){const status=$('status').value;const list=scope().filter(r=>(!status||r.status===status)&&(!chosenTopic||key(r)===chosenTopic));const total=Math.max(1,Math.ceil(list.length/20));page=Math.max(0,Math.min(page,total-1));$('reviews').replaceChildren();if(chosenTopic){const b=mk('button','Снять фильтр темы','button muted');b.onclick=()=>{chosenTopic=null;page=0;renderReviews();};$('reviews').append(b);}
 for(const r of list.slice(page*20,page*20+20)){const d=mk('details',undefined,'report-row');d.append(mk('summary',person(r)+' · '+r.topic+' · '+labels[r.status]),mk('p',r.title+' · '+new Date(r.submitted_at).toLocaleDateString('ru-RU'),'small'),mk('p',r.body,'builder-body'),mk('p','Ответ ученика: '+(r.response||'Нет ответа')),mk('p','Ключ: '+r.answer_key),mk('p',r.manually_reviewed?'Решение преподавателя':'Предварительная автоматическая проверка','small'));const actions=mk('div',undefined,'builder-actions');for(const [v,l] of Object.entries(labels)){const b=mk('button',l,'button muted');b.type='button';b.onclick=()=>review(r,v,b);actions.append(b);}d.append(actions);$('reviews').append(d);}
 if(!list.length)$('reviews').append(mk('p','Нет ответов по выбранному фильтру.','small'));$('page').textContent=(page+1)+' / '+total;$('prev').disabled=page===0;$('next').disabled=page+1>=total;}
for(const id of ['exam','class','period'])$(id).onchange=()=>{chosenTopic=null;page=0;syncStudents();render();};$('student').onchange=()=>{chosenTopic=null;page=0;render();};$('status').onchange=()=>{page=0;renderReviews();};$('prev').onclick=()=>{page--;renderReviews();};$('next').onclick=()=>{page++;renderReviews();};$('refresh').onclick=()=>load().catch(e=>notice(e.message));
async function init(){const uid=cloud?.user?.id;if(!uid||cloud.passwordRecovery){owner=null;generation++;rows=[];links=[];groups=[];$('workspace').hidden=true;$('login').hidden=false;notice('Войдите как преподаватель.');return;}if(owner===uid)return;const p=await cloud.getProfile();if(cloud.user?.id!==uid)return;if(p?.role!=='teacher'){notice('Этот раздел предназначен для преподавателя.');$('workspace').hidden=true;$('login').hidden=false;return;}owner=uid;$('workspace').hidden=false;$('login').hidden=true;await load();}
if(cloud?.configured)cloud.onChange(()=>{clearTimeout(timer);timer=setTimeout(()=>init().catch(e=>{owner=null;notice(e.message);}),0);});else notice('Облачное подключение недоступно.');
})();