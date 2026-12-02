/* Easy-Chem 2.0 · single learner shell for OGE and EGE. Pilot in /v2 only.
   Existing deployed app, Supabase snapshots and approved sources are not modified. */
import {loadCatalog,byNumber,selectForSession} from "./lib/catalog.js";
import {describeQuestion,renderQuestion,renderInput} from "./lib/presentation.js";
import {keyFor,gradeAnswer,updateProgress,dueQuestions,studyCounts,
        safeParse,escapeHtml as h,PROGRESS_KEY,ROUTE_KEY} from "./lib/engine.js";

const container = document.getElementById("app");
const storage = window.localStorage;
const savedEntry = safeParse(storage.getItem(ROUTE_KEY), {});
const state = {
  role: savedEntry.role || null, exam:savedEntry.exam || "oge",
  view:"home", catalogs:{}, progress:safeParse(storage.getItem(PROGRESS_KEY),{}),
  session:null, loading:false, error:"", filterNumber:null
};
function savePrefs() {storage.setItem(ROUTE_KEY,JSON.stringify({role:state.role,exam:state.exam}));}
function saveProgress() {storage.setItem(PROGRESS_KEY,JSON.stringify(state.progress));}
function getQuestions() {return state.catalogs[state.exam] || [];}
function el(id) {return document.getElementById(id);}
function action(name,label,cls="plain-btn",extra=""){
  return '<button type="button" class="'+cls+'" data-action="'+name+'" '+extra+'>'+label+'</button>';
}
function examLabel(exam) {return exam==="oge"?"ОГЭ":"ЕГЭ";}
function topbar() {
 if(state.view==="quiz")return "";
 return '<header class="appbar"><div class="appbar-inner"><a class="brand" href="/v2/" aria-label="Главная Easy-Chem">'+
   '<img src="/assets/icon-192.png" alt="">Easy-Chem</a>'+
   (state.role?'<nav class="top-actions" aria-label="Навигация">'+
   (state.role==="student"? action("switch-oge","ОГЭ",state.exam==="oge"?"active":"")+
    action("switch-ege","ЕГЭ",state.exam==="ege"?"active":""):"")+
   action("change-role",state.role==="teacher"?"Преподаватель":"Ученик","plain-btn")+
   '<a href="/account/">Мой аккаунт</a></nav>':'')+'</div></header>';
}
function page(content) {
 container.innerHTML=topbar()+'<main class="page" id="page-content">'+content+'</main>'+
 '<footer class="footer">Easy-Chem · Каждый маленький шаг ведёт тебя к большой цели · Пилот 2.0</footer>';
}
function onboarding() {
 page('<section class="hero"><div class="eyebrow">Бесплатно · Химия шаг за шагом</div>'+
 '<h1>Добро пожаловать в Easy-Chem 💜</h1><p>Выбери, что тебе нужно. '+
 'В следующий раз ты сразу вернёшься в свой раздел. Направление можно изменить в профиле.</p>'+
 '<p class="motto">Каждый маленький шаг ведёт тебя к большой цели.</p></section>'+
 '<div class="intro-choices">'+
 '<button class="mode-card" data-action="enroll-oge"><span class="symbol">🧪</span><strong>Готовлюсь к ОГЭ</strong><small>Темы, короткие тренировки и повторение ошибок.</small></button>'+
 '<button class="mode-card" data-action="enroll-ege"><span class="symbol">🎓</span><strong>Готовлюсь к ЕГЭ</strong><small>Задания по номерам, теория и карточки ChemFit.</small></button>'+
 '<button class="mode-card" data-action="enroll-teacher"><span class="symbol">📚</span><strong>Я преподаватель</strong><small>Учитель и репетитор работают в общей системе.</small></button></div>'+
 '<p class="muted">Это тестовая версия нового интерфейса. Действующие аккаунты и результаты старого сайта не удаляются.</p>');
}
async function ensureCatalog() {
 if(state.catalogs[state.exam])return true;
 state.loading=true;state.error="";render();
 try {
   state.catalogs[state.exam]=await loadCatalog(state.exam);
   state.loading=false;render();
   return true;
 }catch(err){
   state.loading=false;state.error=String(err?.message||err);render();return false;
 }
}
function stats() {
 const q=getQuestions(),counts=studyCounts(q,state.progress);
 const percentage=counts.total?Math.round(100*counts.studied/counts.total):0;
 const due=dueQuestions(q,state.progress).length;
 return '<div class="mini-stats"><div class="mini-stat"><strong>'+counts.studied+'</strong><small>Изучено заданий</small></div>'+
 '<div class="mini-stat"><strong>'+due+'</strong><small>Пора повторить</small></div>'+
 '<div class="mini-stat"><strong>'+counts.total+'</strong><small>Доступно в пилоте</small></div></div>'+
 '<div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+percentage+'"><div class="progress-fill" style="width:'+percentage+'%"></div></div>'+
 '<p class="muted" style="font-size:13px">Твой прогресс: '+percentage+'% доступных заданий уже попробованы. Ошибаться можно — это часть обучения.</p>';
}
function home() {
 const exam=examLabel(state.exam);
 page('<section class="hero"><div class="eyebrow">Личный кабинет · '+exam+'</div>'+
 '<h1>Что будем делать сегодня?</h1><p>Начни с одного небольшого шага. Здесь можно ошибаться и спокойно разбираться.</p>'+
 '<p class="motto">Каждый маленький шаг ведёт тебя к большой цели.</p></section>'+
 stats()+
 '<div class="hub-grid">'+
 homeCard("open-assignments","📩","Задания от учителя","Назначенные работы и связь с преподавателем.")+
 homeCard("open-numbers","🔢","Решать тесты по номерам","Выбери номер экзаменационного задания.")+
 homeCard("open-repeat","🔁","Пора повторить","Вопросы, в которых возникли ошибки, и интервальные повторения.")+
 homeCard("open-new","🌱","Пора изучить новое","Предложим новый небольшой блок без лишнего выбора.")+
 (state.exam==="ege"?homeCard("open-chemfit","💜","Карточки ChemFit","Названия, цвета соединений и сложные реакции."):"")+
 '</div><p class="card-note">Пилот новой системы: результаты здесь пока сохраняются на этом устройстве отдельно от прежней версии. Перенос в Supabase проверим перед запуском для учеников.</p>');
}
function homeCard(act,ico,title,sub) {
 return '<button class="action-card" data-action="'+act+'"><span class="icon">'+ico+'</span><span><strong>'+title+'</strong><span>'+sub+'</span></span></button>';
}
function numbers() {
 const groups=byNumber(getQuestions());
 page('<div class="section-head">'+action("home","← В кабинет")+'<h2>Тесты по номерам · '+examLabel(state.exam)+'</h2></div>'+
 '<p class="muted">Выбери номер задания. Начнём с пяти вопросов. Задания с неподтверждёнными ответами в автоматическую тренировку не включены.</p>'+
 '<div class="number-grid">'+groups.map(([n,q])=>'<button class="number-btn" data-number="'+n+'">№ '+n+'<small>'+q.length+' заданий</small></button>').join("")+'</div>');
}
function assignments() {
 page('<div class="section-head">'+action("home","← В кабинет")+'<h2>Задания от учителя</h2></div>'+
 '<section class="card"><h3>Связь с учителем или репетитором</h3><p>В новом интерфейсе будет единый список работ по ОГЭ и ЕГЭ. '+
 'Пока проверяется серверная передача заданий и результатов между двумя аккаунтами.</p>'+
 '<p class="notice">В этой тестовой версии нет настоящих новых назначений. Мы не будем показывать вымышленные задания или результаты.</p>'+
 '<a class="primary" href="/account/">Открыть мой аккаунт</a></section>');
}
function teacher() {
 page('<section class="hero"><div class="eyebrow">Единое рабочее пространство</div><h1>Для преподавателя и репетитора</h1>'+
 '<p>Один кабинет для классов, индивидуальных учеников, ОГЭ и ЕГЭ. '+
 'Данные самостоятельных тренировок ребёнка остаются личными.</p></section>'+
 '<div class="teacher-list"><div><strong>Ученики и заявки</strong><p class="muted">Подключение по коду только после подтверждения преподавателем.</p></div>'+
 '<div><strong>Мои задания и тесты</strong><p class="muted">Общая система назначения с двумя экзаменационными банками.</p></div>'+
 '<div><strong>Результаты назначенных работ</strong><p class="muted">Без доступа к частным тренировкам ребёнка.</p></div></div>'+
 '<p class="card-note">Кабинет 2.0 ещё подключается к Supabase. Старые данные и настройки не удалены.</p>'+
 '<a class="primary" href="/account/">Мой аккаунт</a>');
}
function pendingView(){
 page('<section class="empty card"><h2>Загружаем задания…</h2><p class="muted">База большая, особенно в разделе ЕГЭ.</p></section>');
}
function errorView(){
 page('<section class="empty card"><h2>Не удалось открыть задания</h2><p>'+h(state.error)+'</p>'+action("retry","Попробовать ещё раз","primary")+'</section>');
}
function noDue(){
 page('<div class="section-head">'+action("home","← В кабинет")+'<h2>Пора повторить</h2></div>'+
 '<section class="empty card"><h2>Сейчас повторений нет 💜</h2>'+
 '<p>Это хороший момент выбрать новую тему. Повторения появятся после занятий.</p>'+
 action("open-new","Изучить новое","primary")+'</section>');
}
function newLearning(){
 const q=getQuestions().filter(q=>!state.progress[keyFor(q.exam,q.id)]);
 if(!q.length){
  page('<section class="empty card"><h2>Все доступные вопросы уже попробованы</h2>'+
    '<p>Можно повторить их или выбрать конкретный номер.</p>'+action("open-numbers","По номерам","primary")+'</section>');return;
 }
 const firstNo=q[0].number,group=q.filter(x=>x.number===firstNo).slice(0,5);
 page('<div class="section-head">'+action("home","← В кабинет")+'<h2>Пора изучить новое</h2></div>'+
  '<section class="card"><div class="eyebrow">Следующий маленький шаг</div>'+
  '<h2>Задание № '+firstNo+'</h2><p>Начни с пяти вопросов одного типа. После ответа ты увидишь правильный вариант, '+
  'а сложные вопросы вернутся в повторение.</p>'+
  '<p class="muted">Учебный маршрут постепенно станет точнее по мере наполнения теории и анализа твоих ответов.</p>'+
  '<button class="primary" data-action="begin-new">Начать · '+group.length+' '+(group.length===1?"вопрос":"вопросов")+'</button></section>');
}
function startSession(list,title){
 if(!list.length)return;
 state.session={questions:list, title, index:0, answer:"", checked:false, correct:null, grades:[]};
 state.view="quiz";render();
 window.scrollTo({top:0,behavior:"instant"});
}
function quiz() {
 const s=state.session;
 if(!s || !s.questions.length){state.view="home";home();return}
 const q=s.questions[s.index],pct=Math.round(100*(s.index+1)/s.questions.length);
 const view=describeQuestion(q);
 const ready=s.answer.replace(/\?/g,"").trim().length>0 &&
   (view.kind!=="choice" || s.answer.length===q.answer.length) &&
   (view.kind!=="matching" || /^\d{3}$/.test(s.answer));
 const feedback=s.checked?'<div class="feedback '+(s.correct===false?"wrong":"")+'" id="quiz-feedback">'+
   '<h2>'+(s.correct===true?"Верно!":s.correct===false?"Давай разберём ошибку":"Сверь решение")+'</h2>'+
   '<div class="compare"><div><span>Твой ответ</span><strong>'+h(s.answer||"—")+'</strong></div>'+
   '<div><span>Правильный ответ</span><strong>'+h(q.answer||"—")+'</strong></div></div>'+
   (q.explanation?'<div class="explanation"><strong>Объяснение</strong><p>'+h(q.explanation)+'</p></div>':
   '<p class="no-explanation">Подробный разбор пока не добавлен. Можно повторить вопрос позже.</p>')+
   (s.correct===null?'<div class="quiz-controls">'+action("manual-repeat","Нужно повторить","ghost")+
     action("manual-known","Разобрался","primary")+'</div>':"")+
   '</div>':"";
 const app='<div class="quiz-layout">'+
   '<div class="quiz-nav">'+action("leave-quiz","← В кабинет")+'<span class="quiz-counter">'+(s.index+1)+' / '+s.questions.length+'</span></div>'+
   '<article class="quiz-card"><div class="quiz-meta"><span class="chip">'+examLabel(q.exam)+'</span>'+
   '<span>Задание № '+q.number+'</span><span>Код: '+h(q.id)+'</span></div>'+
   '<div class="progress-track"><div class="progress-fill" style="width:'+pct+'%"></div></div>'+
   '<h1 style="font-size:23px">'+h(s.title)+'</h1>'+
   '<div id="quiz-question">'+renderQuestion(q,s.answer)+'</div>'+
   (!s.checked?'<div class="answer-area">'+renderInput(q,s.answer)+'</div>':'')+
   feedback+
   '<div class="quiz-controls">'+
   (s.checked?action("next-question",s.index===s.questions.length-1?"Завершить":"Следующее задание","primary",
     s.correct===null?'disabled aria-disabled="true"':""):
    action("check-answer","Проверить ответ","primary",ready?"":'disabled aria-disabled="true"'))+
   '</div>'+
   '<details class="quiz-source"><summary>Исходный текст и источник задания</summary><div>'+h(q.statement)+'\n\n'+h(q.source)+' · '+h(q.status)+'</div></details>'+
   '</article></div>';
 page(app);
}
function finished(){
 const s=state.session;
 const good=s.grades.filter(x=>x===true).length;
 page('<section class="card empty"><div class="eyebrow">Тренировка завершена</div><h1>Ещё один шаг вперёд! 💜</h1>'+
 '<p>Ты выполнил(а) '+s.questions.length+' '+(s.questions.length===1?"задание":"заданий")+
 '. Разобранных верно: '+good+'. Сложные вопросы появятся в повторении.</p>'+
 action("home","В кабинет","primary")+' '+action("open-repeat","Пора повторить","ghost")+'</section>');
}
function render(){
 if(!state.role){onboarding();return}
 if(state.view==="quiz"){quiz();return}
 if(state.view==="finished"){finished();return}
 if(state.role==="teacher"){teacher();return}
 if(state.loading){pendingView();return}
 if(state.error){errorView();return}
 if(!state.catalogs[state.exam]){void ensureCatalog();return}
 const views={home,numbers,assignments,newLearning,noDue};
 (views[state.view]||home)();
}
function updateChoiceButtons(){
 const s=state.session;
 container.querySelectorAll("[data-choice]").forEach(btn=>{
   const selected=s.answer.includes(btn.dataset.choice);
   btn.classList.toggle("selected",selected);
   btn.setAttribute("aria-pressed",String(selected));
   const icon=btn.querySelector("i");
   const ordered=s.questions[s.index].answerMode==="ordered";
   if(icon)icon.textContent=selected?(ordered?s.answer.indexOf(btn.dataset.choice)+1:"✓"):"";
 });
 const progress=container.querySelector("#choice-progress");
 if(progress&&s.questions[s.index].answerMode==="ordered")
   progress.textContent="Выбирай цифры в нужном порядке. Сейчас: "+(s.answer||"—");
 const check=container.querySelector('[data-action="check-answer"]');
 if(check)check.disabled=s.answer.length!==s.questions[s.index].answer.length;
}
function updateMatchButtons(){
 const s=state.session;
 container.querySelectorAll("[data-match]").forEach(btn=>{
   const selected=s.answer[Number(btn.dataset.index)]===btn.dataset.match;
   btn.classList.toggle("selected",selected);
   btn.setAttribute("aria-pressed",String(selected));
 });
 const check=container.querySelector('[data-action="check-answer"]');
 if(check)check.disabled=!/^\d{3}$/.test(s.answer);
}
function updateDigitOutput(){
 const output=container.querySelector(".answer-output");
 if(output)output.textContent=state.session.answer||"Нажимай на цифры";
 const check=container.querySelector('[data-action="check-answer"]');
 if(check)check.disabled=!state.session.answer.trim();
}
async function switchExam(exam){
 state.exam=exam;state.view="home";state.session=null;state.error="";savePrefs();
 if(state.role!=="teacher")await ensureCatalog();
 render();
}
container.addEventListener("input", e=>{
 if(e.target.id==="free-answer"&&state.session&&!state.session.checked){
   state.session.answer=e.target.value;
   const btn=container.querySelector('[data-action="check-answer"]');
   if(btn)btn.disabled=!e.target.value.trim();
 }
});
container.addEventListener("click", async e=>{
 const s=state.session;
 const choice=e.target.closest("[data-choice]");
 if(choice&&s&&!s.checked){
   const digit=choice.dataset.choice;const q=s.questions[s.index];
   if(s.answer.includes(digit))s.answer=s.answer.replace(digit,"");
   else if(s.answer.length<q.answer.length)s.answer+=digit;
   updateChoiceButtons();return;
 }
 const match=e.target.closest("[data-match]");
 if(match&&s&&!s.checked){
   const index=Number(match.dataset.index),chars=s.answer.padEnd(3,"?").slice(0,3).split("");
   chars[index]=match.dataset.match;s.answer=chars.join("");updateMatchButtons();return;
 }
 const digit=e.target.closest("[data-digit],[data-back],[data-clear]");
 if(digit&&s&&!s.checked){
   const q=s.questions[s.index];
   if(digit.hasAttribute("data-digit")&&s.answer.length<q.answer.length)s.answer+=digit.dataset.digit;
   if(digit.hasAttribute("data-back"))s.answer=s.answer.slice(0,-1);
   if(digit.hasAttribute("data-clear"))s.answer="";
   updateDigitOutput();return;
 }
 const numbered=e.target.closest("[data-number]");
 if(numbered){
   const n=Number(numbered.dataset.number),qs=getQuestions().filter(q=>q.number===n);
   startSession(selectForSession(qs,state.progress),"Задание № "+n);return;
 }
 const actionName=e.target.closest("[data-action]")?.dataset.action;
 if(!actionName)return;
 switch(actionName){
  case "enroll-oge":state.role="student";state.exam="oge";state.view="home";savePrefs();await ensureCatalog();break;
  case "enroll-ege":state.role="student";state.exam="ege";state.view="home";savePrefs();await ensureCatalog();break;
  case "enroll-teacher":state.role="teacher";state.view="home";savePrefs();render();break;
  case "change-role":state.role=null;state.view="home";state.session=null;storage.removeItem(ROUTE_KEY);render();break;
  case "switch-oge":await switchExam("oge");break;
  case "switch-ege":await switchExam("ege");break;
  case "home":case "leave-quiz":state.view="home";state.session=null;render();break;
  case "open-assignments":state.view="assignments";render();break;
  case "open-numbers":state.view="numbers";render();break;
  case "open-repeat":{
    const due=dueQuestions(getQuestions(),state.progress);
    if(due.length){startSession(due.slice(0,5),"Пора повторить");}
    else{state.view="noDue";render()}break;
  }
  case "open-new":state.view="newLearning";render();break;
  case "begin-new":{
    const unanswered=getQuestions().filter(q=>!state.progress[keyFor(q.exam,q.id)]);
    const first=unanswered[0]?.number;
    startSession(unanswered.filter(q=>q.number===first).slice(0,5),"Изучаем новое");break;
  }
  case "open-chemfit":window.location.assign("/chemfit/");break;
  case "retry":state.error="";await ensureCatalog();break;
  case "check-answer":{
    if(!s||s.checked)return;
    const q=s.questions[s.index];
    s.correct=gradeAnswer(q,s.answer);
    s.checked=true;
    if(typeof s.correct==="boolean"){
      state.progress=updateProgress(state.progress,q,s.answer,s.correct);
      saveProgress();s.grades[s.index]=s.correct;
    }
    render();
    const fb=el("quiz-feedback");if(fb)fb.scrollIntoView({block:"nearest",behavior:"instant"});
    break;
  }
  case "manual-repeat":case "manual-known":{
    if(!s||!s.checked||s.correct!==null)return;
    const q=s.questions[s.index],correct=actionName==="manual-known";
    state.progress=updateProgress(state.progress,q,s.answer,correct);
    s.correct=correct;s.grades[s.index]=correct;saveProgress();render();break;
  }
  case "next-question":{
    if(!s||!s.checked||s.correct===null)return;
    if(s.index===s.questions.length-1){state.view="finished";render()}
    else{s.index++;s.answer="";s.checked=false;s.correct=null;render()}
    window.scrollTo({top:0,behavior:"instant"});break;
  }
  default:break;
 }
});
render();
