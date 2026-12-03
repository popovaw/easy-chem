(()=>{
'use strict';
const $=id=>document.getElementById(id),cloud=window.EasyChemCloud,client=cloud?.client,params=new URLSearchParams(location.search);
const mk=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const notice=t=>$('notice').textContent=t;
let generation=0,uid=null,target=null,timer;
const fmt=n=>Math.round(n)+'%';
function bar(value){const t=mk('div',undefined,'progress-track'),s=mk('span');s.style.width=Math.max(0,Math.min(100,value))+'%';t.append(s);return t;}
function clear(){clearTrajectory();for(const id of ['comparison','weeks','topics','mistakes'])$(id).replaceChildren();$('details').hidden=true;}
function summarize(weeks){return weeks.reduce((s,w)=>({attempts:s.attempts+Number(w.attempts),correct:s.correct+Number(w.correct)}),{attempts:0,correct:0});}
function buildTrajectory(history,recent){
  const key=t=>JSON.stringify([String(t.topic),String(t.task_no||'')]);
  const valid=t=>Number.isFinite(Number(t.attempts))&&Number(t.attempts)>0&&Number(t.errors)>=0&&Number(t.errors)<=Number(t.attempts);
  const now=new Map(recent.filter(valid).map(t=>[key(t),t]));
  const groups={weak:[],review:[],confident:[],explore:[]};
  for(const h of history.filter(valid)){
    const r=now.get(key(h)),n=Number(r?.attempts||0),e=Number(r?.errors||0),rate=n?e/n:0;
    const state=n>=5&&rate>=0.4?'weak':n>=5&&rate<=0.2?'confident':n===0||n>=5?'review':'explore';
    groups[state].push({topic:h.topic,line:h.task_no||'',n,e,total:Number(h.attempts)});
  }
  for(const items of Object.values(groups))items.sort((a,b)=>b.e-a.e||b.total-a.total||String(a.topic).localeCompare(String(b.topic),'ru'));
  return groups;
}
let trajectoryCard;
function clearTrajectory(){if(trajectoryCard){trajectoryCard.remove();trajectoryCard=null;}}
async function renderTrajectory(me,exam,days,data,n){
 clearTrajectory();
 const section=mk('section',undefined,'account-card');
 section.append(mk('h2','Моя учебная траектория'),mk('p','Ты сам выбираешь, чем заняться. Подсказки основаны на самостоятельных тренировках, а не на оценке твоих способностей.','small'));
 const status=mk('p','Подбираем темы…','small');section.append(status);
 $('workspace').prepend(section);trajectoryCard=section;
 try{
  const get=async d=>{if(days===d)return data;const r=await client.rpc('ec_practice_report',{p_student:me,p_exam:exam,p_days:d});if(r.error)throw r.error;return r.data;};
  const [all,recent]=await Promise.all([get(0),get(30)]);
  if(n!==generation||cloud.user?.id!==me||target!==me)return;
  status.remove();
  const groups=buildTrajectory(all.topics||[],recent.topics||[]);
  const definitions=[['weak','Стоит поработать над темой'],['review','Пора повторить'],['explore','Попробуй ещё несколько заданий'],['confident','Уверенно получается']];
  for(const [key,label] of definitions){
   const items=groups[key];if(!items.length)continue;
   section.append(mk('h3',label));
   for(const t of items.slice(0,3)){
    const row=mk('div',undefined,'progress-row');row.append(mk('strong',t.topic+(t.line?' · № '+t.line:'')),mk('p',t.n?t.e+' ошибок из '+t.n+' ответов за 30 дней':'За последние 30 дней нет ответов по теме.','small'));
    if(key!=='confident')window.EasyChemLearning?.append(row,{exam,topic:t.topic,line:t.line});section.append(row);
   }
   if(items.length>3)section.append(mk('p','Ещё '+(items.length-3)+' тем в общей статистике ниже.','small'));
  }
  if(params.get('history')==='unavailable')section.append(mk('p','Не удалось сверить историю. Попробуй ещё раз после восстановления подключения. Обычные тренировки доступны отдельно.','small'));
  section.append(mk('h3','Пора изучить новое'),mk('p','До пяти новых заданий по одной теме. При входе в аккаунт учитываем и сохранённую облачную историю.','small'));
  const link=mk('a','Начать новые задания','button muted');link.href='/'+exam+'/?mode=student&practice=new';section.append(link);
  section.append(mk('p','Для предварительной рекомендации о результате нужно не менее пяти ответов за 30 дней. Повторные ответы тоже учитываются; это ориентир, а не подтверждение освоения.','small'));
 }catch(e){if(n===generation&&cloud.user?.id===me)status.textContent='Траектория пока недоступна. Остальная статистика не изменится.';}
}

async function load(){
 const n=++generation,me=cloud?.user?.id;if(!me||cloud.passwordRecovery)return;
 clear();$('workspace').hidden=true;notice('Загружаем историю…');
 const exam=$('exam').value,days=Number($('period').value);
 if(target===me)await cloud.flushPractice?.().catch(()=>{});
 const {data,error}=await client.rpc('ec_practice_report',{p_student:target,p_exam:exam,p_days:days});
 if(n!==generation||cloud.user?.id!==me)return;
 if(error){notice('Нет доступа или отчёт недоступен. Проверь настройки доступа.');return;}
 const weeks=data.weeks||[],topics=data.topics||[],total=summarize(weeks);
 $('workspace').hidden=false;notice(target===me?'Каждый маленький шаг ведёт тебя к большой цели 💜':'Ученик добровольно поделился этими данными.');
 $('comparison').append(mk('p',total.attempts?'Решено: '+total.attempts+' · Верно: '+fmt(100*total.correct/total.attempts):'Пока нет новых самостоятельных ответов.'));
 const full=weeks.filter(w=>{const start=Date.parse(w.week+'T00:00:00Z');const end=start+7*86400000;return end<=Date.now()&&(!days||start>=Date.now()-days*86400000);});
 if(full.length>=2){const first=full[0],last=full[full.length-1],a=100*Number(first.correct)/Number(first.attempts),b=100*Number(last.correct)/Number(last.attempts);
 $('comparison').append(mk('p','Первая полная неделя: '+fmt(a)+' ('+first.attempts+' ответов) · Последняя полная неделя: '+fmt(b)+' ('+last.attempts+' ответов).'));if(first.attempts>=5&&last.attempts>=5)$('comparison').append(mk('p','Изменение: '+(b>=a?'+':'')+Math.round(b-a)+' п. п.','small'));else $('comparison').append(mk('p','Пока мало ответов для устойчивого вывода.','small'));}
 for(const w of weeks){const row=mk('div',undefined,'progress-row'),pct=100*Number(w.correct)/Number(w.attempts);row.append(mk('strong','Неделя с '+w.week),mk('p',fmt(pct)+' верно · '+w.attempts+' ответов','small'),bar(pct));$('weeks').append(row);}
 for(const t of topics.sort((a,b)=>b.errors/b.attempts-a.errors/a.attempts)){const row=mk('div',undefined,'progress-row'),pct=100*Number(t.errors)/Number(t.attempts);row.append(mk('strong',t.topic+(t.task_no?' · № '+t.task_no:'')),mk('p',t.errors+' ошибок из '+t.attempts+' · '+fmt(pct),'small'),bar(pct),mk('p',t.attempts<5?'Пока мало данных':pct>=40?'Стоит повторить':pct>=20?'Стоит закрепить':'Хороший результат','small'));if(target===me&&Number(t.errors)>0)window.EasyChemLearning?.append(row,{exam,topic:t.topic,line:t.task_no||''});$('topics').append(row);}
 if(target===me)renderTrajectory(me,exam,days,data,n).catch(()=>{});
 if(!topics.length)$('topics').append(mk('p','Темы появятся после первых тренировок.','small'));
 $('practice-link').href=exam==='ege'?'/ege/':'/oge/?mode=student';$('practice-link').hidden=target!==me;
 if(data.scope==='all'){$('details').hidden=false;for(const m of data.mistakes||[]){const row=mk('div',undefined,'progress-row');row.append(mk('strong',m.topic+' · '+m.question_id),mk('p','Ответ: '+(m.response||'Не сохранён'),'small'),mk('p',new Date(m.attempted_at).toLocaleDateString('ru-RU'),'small'));$('mistakes').append(row);}if(!data.mistakes?.length)$('mistakes').append(mk('p','Нет ошибок за этот период.','small'));}
}
async function init(){const me=cloud?.user?.id;if(!me||cloud.passwordRecovery){uid=null;generation++;clear();$('workspace').hidden=true;$('login').hidden=false;notice('Войди, чтобы увидеть прогресс.');return;}if(uid===me)return;uid=me;target=params.get('student')||me;$('heading').textContent=target===me?'Мой прогресс':'Самостоятельная подготовка ученика';$('login').hidden=true;const p=await cloud.getProfile();if(cloud.user?.id!==me)return;$('exam').value=params.get('exam')==='ege'||(!params.has('exam')&&p?.target_exam==='ege')?'ege':'oge';await load();}
for(const id of ['exam','period'])$(id).onchange=()=>load().catch(e=>notice(e.message));$('refresh').onclick=()=>load().catch(e=>notice(e.message));
if(cloud?.configured)cloud.onChange(()=>{clearTimeout(timer);timer=setTimeout(()=>init().catch(e=>{uid=null;notice(e.message);}),0);});else notice('Облачное подключение недоступно.');
})();