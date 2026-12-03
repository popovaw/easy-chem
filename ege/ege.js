/* Easy-Chem EGE beta. Original FIPI task statements and keys are read-only. */
(() => {
  "use strict";
  const KEY = "easy-chem-ege-2027-local-pilot-v1";
  const DAY = 86400000;
  const INTERVALS = [1,3,7,14,30];
  const CHEMFIT = "/chemfit/";
  const labels = {
    1:"Строение атома",2:"Периодическая система",3:"Периодические закономерности",
    4:"Химическая связь",5:"Классы веществ",6:"Неорганические реакции",
    7:"Свойства неорганики",8:"Химические реакции",9:"Неорганические превращения",
    10:"Неорганические превращения",11:"Углеводороды",12:"Кислородсодержащая органика",
    13:"Азотсодержащая органика",14:"Свойства органики",15:"Превращения органики",
    16:"Превращения органики",17:"Скорость и равновесие",18:"Скорость реакций",
    19:"Окисление и восстановление",20:"Электролиз",21:"Гидролиз и среда раствора",
    22:"Химическое равновесие",23:"Равновесные смеси",24:"Качественные реакции",
    25:"Применение веществ",26:"Расчёты растворов",27:"Расчёты реакций",
    28:"Задачи на массу и выход",29:"Окислительно-восстановительные реакции",
    30:"Реакции ионного обмена",31:"Реакции неорганики",32:"Органические превращения",
    33:"Органическая задача",34:"Сложная расчётная задача"
  };
  const navStudent = [
    ["student_home","Главная","⌂"],["student_assignments","Задания учителя","▤"],
    ["student_lines","Решать по номерам","▦"],["student_repeat","Пора повторить","↻"],
    ["student_new","Пора изучить новое","✧"],["student_stats","Мой прогресс","▥"],
    ["student_cards","Карточки ChemFit","◇"]
  ];
  const navTeacher = [
    ["teacher_home","Обзор","⌂"],["teacher_classes","Мои классы","▦"],
    ["teacher_students","Ученики","♧"],["teacher_tests","Сохранённые тесты","▤"],
    ["teacher_assignments","Назначенные работы","✉"],["teacher_results","Результаты","▥"],
    ["teacher_bank","Каталог и замечания","◎"],["teacher_own","Мои задания","✎"]
  ];
  let bank = [], deferred = [], eligible = [], questionById = new Map();
  let selected = new Set(), builderLine = "all", builderSearch = "", reviewSearch = "";
  let view = null, session = null, feedback = false, studentDraft = "", modalOpen = false;
  const el = selector => document.querySelector(selector);
  const h = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const chem = value => h(value).replace(/(?<![A-Za-zА-Яа-я])(?:[A-Z][a-z]?\d*|\((?:[A-Z][a-z]?\d*)+\)\d*)+(?![A-Za-zА-Яа-я])/g,t=>window.ChemUtils?ChemUtils.formatFormula(t):t);
  const noun = (n,one,few,many) => n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?few:many;
  const b = (action,title,style="eg-button",extra="") => '<button type="button" class="'+style+'" data-action="'+action+'" '+extra+'>'+title+'</button>';
  const badge = (str,tone="") => '<span class="eg-pill '+tone+'">'+h(str)+'</span>';
  const heading = (tag,title,subtitle,actions="") => '<header class="eg-intro"><div class="eg-kicker">'+h(tag)+'</div><div class="eg-row"><div><h1>'+h(title)+'</h1><p>'+subtitle+'</p></div><div class="eg-actions">'+actions+'</div></div></header>';
  const empty = message => '<div class="eg-empty">'+h(message)+'</div>';
  const unique = type => type+"-"+Math.random().toString(36).slice(2,9);
  const initial = () => ({
    role:null,studentId:"s1",classes:[
      {id:"c1",name:"11А · подготовка к ЕГЭ",code:"EGE-11A",studentIds:["s1","s2"]},
      {id:"c2",name:"Группа репетитора",code:"EGE-REP",studentIds:[]}
    ],
    students:[
      {id:"s1",name:"Алина (демо)",classId:"c1"},
      {id:"s2",name:"Марк (демо)",classId:"c1"},
      {id:"s3",name:"Ученик репетитора (демо)",classId:null}
    ],
    requests:[{id:"r1",name:"Новый ученик (демо)",classId:"c2"}],
    tests:[],assignments:[],attempts:[],own:[],reports:[],progress:{},activity:[]
  });
  function loadState(){
    try {const s=JSON.parse(localStorage.getItem(KEY));if(s&&Array.isArray(s.students)&&Array.isArray(s.tests))return {...initial(),...s}}catch(_){}
    return initial();
  }
  let state = loadState();
  const save = () => {try{localStorage.setItem(KEY,JSON.stringify(state))}catch(_){}};
  const person = id => state.students.find(x=>x.id===id);
  const clazz = id => state.classes.find(x=>x.id===id);
  const getQuestion = id => questionById.get(id)||state.own.find(q=>q.id===id);
  const progressKey = id => state.studentId+":"+id;
  const ownProgress = id => state.progress[progressKey(id)];
  const ownActivity = () => state.activity.filter(a=>a.studentId===state.studentId);
  const lineName = n => labels[n]||"Химия";
  const isLong = q => Number(q.exam_task_no)>=29;
  const canAutoGrade = q => !isLong(q)&&/^[0-9\s,.;-]+$/.test(String(q.answer||""))&&String(q.answer).length<=24;
  const norm = s => String(s||"").trim().toLowerCase().replace(/[\u00a0\s;]/g,"").replace(/\./g,",").replace(/–/g,"-");
  const grade = (q,answer) => canAutoGrade(q)?norm(answer)===norm(q.answer):null;
  const includesStudent = a => a.targetType==="student"?a.targetId===state.studentId:clazz(a.targetId)?.studentIds.includes(state.studentId);
  const studentAssignments = () => state.assignments.filter(includesStudent).slice().reverse();
  function touchProgress(q,correct){
    if(typeof correct!=="boolean")return;
    const now=Date.now(),p=ownProgress(q.id)||{box:0,seen:0,correct:0};
    p.box=correct?Math.min(5,p.box+1):0;p.seen++;p.correct+=Number(correct);p.lastCorrect=correct;
    p.dueAt=now+(correct?INTERVALS[p.box-1]:1)*DAY;p.lastAt=now;p.line=q.exam_task_no;
    state.progress[progressKey(q.id)]=p;
    state.activity.push({id:q.id,line:q.exam_task_no,correct,at:now,studentId:state.studentId});
    if(state.studentId==='s1' && session && !session.assignmentId)window.EasyChemCloud?.recordPractice?.('ege',q,correct,session.answers[session.index]);
    save();
  }
  function stats(){
    const activity=ownActivity();
    const personal=Object.entries(state.progress).filter(([id])=>id.startsWith(state.studentId+":")).map(([,p])=>p);
    const attempts=activity.length,correct=activity.filter(x=>x.correct).length;
    const seen=personal.length;
    const due=personal.filter(x=>x.dueAt<=Date.now()).length;
    const mistakes=personal.filter(x=>!x.lastCorrect).length;
    const days=new Set(activity.map(x=>new Date(x.at).toISOString().slice(0,10)));
    let streak=0;const today=new Date().toISOString().slice(0,10),base=Date.parse(today+"T00:00:00Z");
    for(let i=days.has(today)?0:1;i<90;i++){const day=new Date(base-i*DAY).toISOString().slice(0,10);if(!days.has(day))break;streak++}
    return {attempts,correct,seen,due,mistakes,streak,accuracy:attempts?Math.round(100*correct/attempts):0};
  }
  const pilotCount = () => eligible.length;
  function lineCounts(){const counts={};for(const q of eligible)counts[q.exam_task_no]=(counts[q.exam_task_no]||0)+1;return counts}
  function toast(message){
    el("#toast-root").innerHTML='<div class="eg-toast">'+h(message)+'</div>';
    clearTimeout(toast.timer);toast.timer=setTimeout(()=>el("#toast-root").innerHTML="",3500);
  }
  function showModal(title,content){
    modalOpen=true;
    el("#modal-root").innerHTML='<div class="eg-overlay"><div class="eg-modal" role="dialog" aria-modal="true" aria-label="'+h(title)+'"><div class="eg-row"><h2>'+h(title)+'</h2>'+b("close-modal","✕","eg-button small muted")+'</div>'+content+'</div></div>';
    el(".eg-modal input, .eg-modal textarea, .eg-modal select")?.focus();
  }
  function closeModal(){modalOpen=false;el("#modal-root").innerHTML=""}
  function setView(id){view=id;session=null;feedback=false;render();window.scrollTo({top:0,behavior:"instant"})}
  function setRole(role){
    state.role=role;save();view=role==="teacher"?"teacher_home":"student_home";session=null;render();
  }
  function renderNav(){
    const nav=state.role==="teacher"?navTeacher:navStudent;
    el("#nav").innerHTML=nav.map(([id,title,icon])=>'<button class="nav-link '+(view===id?"active":"")+'" data-action="nav" data-view="'+id+'"><span aria-hidden="true" class="eg-nav-icon">'+icon+'</span>'+h(title)+'</button>').join("");
    el("#role-caption").textContent=state.role==="teacher"?"Преподаватель":"Ученик";
    el("#role-avatar").textContent=state.role==="teacher"?"П":"У";
    el("#switch-role").textContent=state.role==="teacher"?"Кабинет ученика":"Кабинет учителя";
    el("#sidebar-label").textContent=state.role==="teacher"?"РАБОЧЕЕ ПРОСТРАНСТВО":"ЛИЧНОЕ ПРОСТРАНСТВО";
    el("#breadcrumb-title").textContent=(nav.find(x=>x[0]===view)||[,"Главная"])[1];
  }
  function landing(){
    return '<div class="eg-intro" style="text-align:center;margin-top:55px"><div class="eg-kicker">EASY-CHEM · ЕГЭ-2027</div><h1>Химия становится понятнее шаг за шагом</h1><p style="margin:auto">Выберите роль для первого входа. Потом вы сразу попадёте в свой кабинет; переключиться можно вверху.</p></div>'+
      '<div class="eg-start-banner"><button class="eg-start-role" data-action="set-role" data-role="student"><span class="eg-emoji">🎓</span><h2>Я ученик</h2><p>Задания ЕГЭ, прогресс, повторение и ChemFit.</p>'+badge("Начать подготовку")+'</button>'+
      '<button class="eg-start-role" data-action="set-role" data-role="teacher"><span class="eg-emoji">📚</span><h2>Я преподаватель</h2><p>Классы, тесты, назначения и проверка ответов.</p>'+badge("Открыть кабинет")+'</button></div>'+
      '<div class="eg-notice">Это отдельный прототип раздела ЕГЭ. Пока вход, назначения и результаты работают на одном устройстве; общие аккаунты и синхронизация с основным Easy-Chem ещё не подключены.</div>';
  }
  function studentHome(){
    const s=stats(),today=new Date().toISOString().slice(0,10),done=ownActivity().filter(x=>new Date(x.at).toISOString().startsWith(today)).length;
    const options=[
      ["student_assignments","📚","Задания учителя","Открой работу, которую назначил преподаватель"],
      ["student_lines","✍️","Решать по номерам","Выбери любой из 34 типов заданий ЕГЭ"],
      ["student_repeat","↻","Пора повторить",s.due?("Сегодня: "+s.due+" заданий"):"Повтори то, что уже изучено"],
      ["student_new","✨","Пора изучить новое","Следующая тема для твоего прогресса"],
      ["student_cards","🧬","Карточки ChemFit","Быстрое повторение химических фактов"],
      ["student_stats","📈","Мой прогресс","Статистика, серии занятий и результаты"]
    ];
    return heading("КАБИНЕТ УЧЕНИКА","Привет! У тебя всё получится 💜","Здесь можно готовиться к ЕГЭ в своём темпе. Сравнивай себя только с собой вчерашним.")+
      '<section class="eg-hero"><div><small>Твой сегодняшний шаг</small><h2>Каждый маленький шаг ведёт тебя к большой цели</h2><p>Найди удобный формат подготовки и двигайся вперёд.</p><div class="eg-actions">'+b("start-daily","Начать тренировку","eg-button")+b("open-lines","Выбрать номер ЕГЭ","eg-button")+'</div></div><div class="eg-goal"><small>Цель на день</small><strong>'+Math.min(5,done)+' <span>/ 5</span></strong><div class="eg-progress"><i style="width:'+Math.min(100,20*done)+'%"></i></div><small>решённых заданий сегодня</small></div></section>'+
      '<div class="eg-grid">'+options.map(o=>'<button class="eg-shortcut" data-action="nav" data-view="'+o[0]+'"><div class="eg-emoji">'+o[1]+'</div><strong>'+o[2]+'</strong><span>'+h(o[3])+'</span></button>').join("")+'</div>'+
      '<h2 class="eg-section-title">Как продвигается подготовка</h2><div class="eg-stats">'+statCard("Решено заданий",s.attempts,"За всё время")+statCard("Верных ответов",s.accuracy+"%","По проверяемым вопросам")+statCard("Пора повторить",s.due,"По личному расписанию")+statCard("Дней подряд",s.streak,"Серия занятий")+'</div>'+
      '<div class="eg-notice">В пробной версии результаты сохраняются только в этом браузере и не передаются преподавателю с другого устройства.</div>';
  }
  function statCard(title,value,note){return '<div class="eg-stat"><div class="eg-muted">'+h(title)+'</div><div class="eg-metric">'+h(value)+'</div><div class="eg-muted">'+h(note)+'</div></div>'}
  function studentAssignmentsPage(){
    const s=person(state.studentId);
    const list=studentAssignments();
    return heading("ЗАДАНИЯ УЧИТЕЛЯ","Мои работы","Тренировка показывает объяснение сразу. Контрольная откроет ответы после публикации преподавателем.")+
      '<div class="eg-card eg-row"><div><strong>Демонстрационный ученик</strong><p>Назначения видны только в текущем браузере.</p></div><select class="eg-select" style="max-width:270px" id="demo-student-selector">'+state.students.map(x=>'<option value="'+h(x.id)+'" '+(x.id===s?.id?"selected":"")+'>'+h(x.name)+'</option>').join("")+'</select></div>'+
      '<h2 class="eg-section-title">Доступные работы</h2><div class="eg-list">'+(list.length?list.map(a=>{
        const attempt=state.attempts.find(x=>x.assignmentId===a.id&&x.studentId===state.studentId);
        return '<article class="eg-list-row"><div>'+badge(a.mode==="control"?"Контрольная":"Тренировка",a.mode==="control"?"amber":"green")+
          '<h3 style="margin-top:9px">'+h(a.title)+'</h3><p>'+a.questionIds.length+' '+noun(a.questionIds.length,"задание","задания","заданий")+
          (attempt?' · выполнено':' · ожидает выполнения')+'</p></div>'+b(attempt?"open-attempt":"start-assignment",attempt?"Посмотреть работу":"Решать","eg-button primary",'data-id="'+a.id+'"')+'</article>';
      }).join(""):empty("Назначенных работ пока нет. Можно готовиться по номерам ЕГЭ самостоятельно."))+'</div>';
  }
  function studentLines(){
    const counts=lineCounts();
    return heading("ПОДГОТОВКА ПО НОМЕРАМ","Решать задания ЕГЭ","Выбери номер задания. В тренировки включены записи без признаков потери схемы при извлечении.")+
      '<div class="eg-stats">'+statCard("Номеров ЕГЭ",34,"Все разделы экзамена")+statCard("В пилотном каталоге",bank.length,"Отобрано после аудита")+statCard("Для текстовой тренировки",eligible.length,"Без подозрений на потерю схемы")+statCard("На проверке",deferred.length+(bank.length-eligible.length),"В тренировку не выдаются")+'</div>'+
      '<div class="eg-line-grid">'+Array.from({length:34},(_,i)=>i+1).map(i=>'<button class="eg-line" data-action="start-line" data-line="'+i+'" '+(!counts[i]?"disabled":"")+'><strong>№ '+i+'</strong><small>'+h(lineName(i))+'</small><span>'+ (counts[i]||0) +' '+noun(counts[i]||0,"задание","задания","заданий")+'</span></button>').join("")+'</div>';
  }
  function studentRepeat(){
    const due=eligible.filter(q=>ownProgress(q.id)&&ownProgress(q.id).dueAt<=Date.now());
    const wrong=eligible.filter(q=>ownProgress(q.id)&&!ownProgress(q.id).lastCorrect);
    return heading("ИНТЕРВАЛЬНЫЕ ПОВТОРЕНИЯ","Пора повторить","Задания появляются здесь в нужный момент; интервалы повторения ученику не показываем.")+
      '<div class="eg-grid two"><section class="eg-card"><div class="eg-card-top">'+badge("Сегодня","green")+'</div><div class="eg-metric">'+due.length+'</div><p>Вопросов, к которым стоит вернуться сегодня</p>'+b(due.length?"start-repeat":"start-daily",due.length?"Повторить сейчас":"Начать новые задания","eg-button primary")+'</section>'+
      '<section class="eg-card"><div class="eg-card-top">'+badge("По ошибкам","amber")+'</div><div class="eg-metric">'+wrong.length+'</div><p>Вопросов, которые пока нужно закрепить</p>'+b(wrong.length?"start-mistakes":"open-new",wrong.length?"Разобрать ошибки":"Изучить новое","eg-button")+'</section></div>'+
      (due.length?'<h2 class="eg-section-title">Что ожидает повторения</h2><div class="eg-list">'+due.slice(0,12).map(q=>'<div class="eg-list-row"><div><h3>Задание №'+q.exam_task_no+' · '+h(q.topic)+'</h3><p>Код '+h(q.id)+'</p></div>'+b("start-one","Решить","eg-button small",'data-id="'+h(q.id)+'"')+'</div>').join("")+'</div>':'<div class="eg-notice">Сейчас заданий к повторению нет. После первых тренировок раздел начнёт наполняться автоматически.</div>');
  }
  function studentNew(){
    const seen=new Set(ownActivity().map(a=>a.id));
    const counts=lineCounts(), byLine=Array.from({length:34},(_,i)=>i+1).filter(i=>counts[i]);
    byLine.sort((a,b)=>ownActivity().filter(x=>x.line===a).length-ownActivity().filter(x=>x.line===b).length);
    const next=byLine[0]||1;
    const suggestions=eligible.filter(q=>!seen.has(q.id)&&q.exam_task_no===next).slice(0,5);
    return heading("ПОРА ИЗУЧИТЬ НОВОЕ","Давай откроем следующую тему","Здесь всегда будет понятный следующий шаг. Выбираем тему, с которой ты пока меньше всего работал.")+
      '<section class="eg-hero"><div><small>РЕКОМЕНДАЦИЯ НА СЕГОДНЯ</small><h2>Задание №'+next+' · '+h(lineName(next))+'</h2><p>Начни с небольшой тренировки. После ответа появится разбор.</p>'+b("start-line","Перейти к заданиям","eg-button",'data-line="'+next+'"')+'</div></section>'+
      '<div class="eg-grid">'+suggestions.slice(0,3).map(q=>'<div class="eg-card"><div class="eg-card-top">'+badge("№ "+q.exam_task_no)+'</div><h3>'+h(q.topic)+'</h3><p>Задание ФИПИ · код '+h(q.id)+'</p>'+b("start-one","Попробовать","eg-button",'data-id="'+h(q.id)+'"')+'</div>').join("")+'</div>';
  }
  function studentCards(){
    return heading("КАРТОЧКИ","Повторение с ChemFit","Качественные реакции, цвета соединений, тривиальные названия и самые сложные реакции.")+
      '<div class="eg-grid two"><div class="eg-card"><div class="eg-card-top">'+badge("Повторять легко")+'<span style="font-size:30px">🧬</span></div><h2>Карточки ChemFit</h2><p>Карточки, простой тест, тренировка в формате ЕГЭ и интервальные повторения.</p><a href="'+CHEMFIT+'" target="_blank" rel="noopener" class="eg-button primary">Открыть ChemFit</a></div>'+
      '<div class="eg-card"><div class="eg-card-top">'+badge("Реакции с огоньком")+'<span style="font-size:30px">💜</span></div><h2>Самые сложные реакции — и не только</h2><p>Тренировки с разделением по уровню сложности. Этот раздел развивается в ChemFit.</p><a href="'+CHEMFIT+'" target="_blank" rel="noopener" class="eg-button">Перейти к ChemFit</a></div></div>'+
      '<div class="eg-notice">ChemFit пока работает как отдельная часть проекта. Единая учётная запись и перенос его прогресса в Easy-Chem будут подключены позже.</div>';
  }
  function weekBars(){
    const today=Date.parse(new Date().toISOString().slice(0,10)+"T00:00:00Z");
    const days=Array.from({length:7},(_,i)=>today-(6-i)*DAY);
    const counts=days.map(d=>ownActivity().filter(a=>a.at>=d&&a.at<d+DAY).length);
    const max=Math.max(1,...counts);
    return '<div class="eg-mini-bars">'+days.map((d,i)=>'<div><small>'+counts[i]+'</small><span style="height:'+Math.max(3,counts[i]/max*100)+'%"></span><small>'+["Вс","Пн","Вт","Ср","Чт","Пт","Сб"][new Date(d).getUTCDay()]+'</small></div>').join("")+'</div>';
  }
  function studentStats(){
    const s=stats(),byLine=new Map();
    for(const a of ownActivity()){const cur=byLine.get(a.line)||{total:0,correct:0};cur.total++;cur.correct+=Number(a.correct);byLine.set(a.line,cur)}
    return heading("СТАТИСТИКА","Мой прогресс","Ошибки — подсказка, что стоит повторить. Здесь только твои результаты с этого устройства.")+
      '<div class="eg-stats">'+statCard("Ответов",s.attempts,"Всего")+statCard("Верно",s.accuracy+"%","Авто- и самопроверка")+statCard("Изучено заданий",s.seen,"Разных вопросов")+statCard("Дней подряд",s.streak,"Твоя серия")+'</div>'+
      '<div class="eg-grid two"><section class="eg-card"><h2>По номерам ЕГЭ</h2>'+(byLine.size?[...byLine].sort((a,b)=>a[0]-b[0]).map(([n,v])=>'<div class="eg-topic-row"><strong>№ '+n+'</strong><div class="eg-progress"><i style="width:'+Math.round(v.correct/v.total*100)+'%"></i></div><span>'+v.correct+'/'+v.total+'</span></div>').join(""):empty("Статистика появится после тренировки."))+'</section>'+
      '<section class="eg-card"><h2>Твоя неделя</h2><p>Сколько вопросов ты разобрал за каждый день.</p>'+weekBars()+'</section></div>';
  }
  function pickQuestions(mode,line,limit=5,onlyId=null){
    let pool=eligible;
    if(onlyId)pool=pool.filter(q=>q.id===onlyId);
    else if(line)pool=pool.filter(q=>Number(q.exam_task_no)===Number(line));
    if(mode==="new"){const seen=new Set(ownActivity().map(a=>a.id));pool=pool.filter(q=>canAutoGrade(q)&&!ownProgress(q.id)&&!seen.has(q.id));}
    if(mode==="repeat")pool=pool.filter(q=>ownProgress(q.id)?.dueAt<=Date.now());
    if(mode==="mistakes")pool=pool.filter(q=>ownProgress(q.id)&&!ownProgress(q.id).lastCorrect);
    pool=pool.slice().sort((a,b)=>{
      const x=ownProgress(a.id),y=ownProgress(b.id);
      const score=q=>q?.dueAt<=Date.now()?0:q?2:1;
      return score(x)-score(y) || (x?.lastAt||0)-(y?.lastAt||0) || a.id.localeCompare(b.id);
    });
    return pool.slice(0,limit).map(q=>q.id);
  }
  function startQuiz(mode,ids,title,assignmentId=null){
    const valid=ids.filter(id=>!!getQuestion(id));
    if(!valid.length){toast("Нет доступных заданий для этой тренировки");return}
    session={mode,title,questionIds:valid,assignmentId,index:0,answers:[],marks:[],revealed:[],recorded:[],completed:false,studentId:state.studentId};
    view="quiz";studentDraft="";render();window.scrollTo({top:0,behavior:"instant"});
  }
  function sessionQuestion(){return getQuestion(session.questionIds[session.index])}
  function answerToolbar(){
    return '<div class="eg-chem-keys"><button data-action="chem-convert" data-kind="sub">₂ Индекс</button><button data-action="chem-convert" data-kind="super">²⁺ Заряд</button><button data-action="chem-insert" data-symbol="→">→</button><button data-action="chem-insert" data-symbol="⇄">⇄</button><button data-action="chem-insert" data-symbol="↓">↓</button></div>';
  }
  function taskText(q, answer="", locked=false){
    const parts=window.EgeQuestionLayout.parse(q.question);
    if(parts.hasAmbiguousEntries){
      return '<div class="eg-task-content"><div class="eg-notice warn">Некоторые элементы перечня в исходном тексте распознаны неоднозначно. Сверь условие и сообщи о проблеме через кнопку ниже.</div>'+h(q.question).replace(/\s+([1-9А-Г])\)\s+/g,'<br><strong>$1)</strong> ')+'</div>';
    }
    const chosen=new Set(String(answer).replace(/[^1-9]/g, "").split(""));
    const item=(entry,clickable)=>{
      const active=chosen.has(entry.label);
      const tag=clickable?"button":"div";
      return '<'+tag+' class="eg-task-option '+(clickable?'selectable ':'')+(active&&parts.isChoice?'selected':'')+'"'+
        (clickable?' type="button" data-action="choose-option" data-number="'+entry.label+'" aria-pressed="'+active+'"':'')+'>'+
        '<span class="eg-task-number">'+h(entry.label)+'</span><span class="eg-task-option-text">'+chem(entry.text)+'</span>'+
        (parts.isChoice?'<span class="eg-task-check" aria-hidden="true">✓</span>':'')+'</'+tag+'>';
    };
    const preface=parts.preface?'<div class="eg-task-type">'+h(parts.preface)+'</div>':'';
    const lead=parts.lead?'<div class="eg-task-statement">'+chem(parts.lead)+'</div>':'';
    const numbers=parts.entries.filter(e=>e.kind==="number");
    const letters=parts.entries.filter(e=>e.kind==="letter");
    const range=items=>items.length?(items[0].label+(items.length>1?'–'+items[items.length-1].label:'')):'';
    let options="";
    if(parts.isMatching){
      options='<div class="eg-match-grid">'+
        '<section><h3 class="eg-task-list-title">Позиции '+h(range(letters))+'</h3><div class="eg-task-options">'+letters.map(e=>item(e,false)).join("")+'</div></section>'+
        '<section><h3 class="eg-task-list-title">Варианты '+h(range(numbers))+'</h3><div class="eg-task-options">'+numbers.map(e=>item(e,false)).join("")+'</div></section></div>';
    }else if(parts.entries.length){
      options='<div class="eg-task-list"><h3 class="eg-task-list-title">Варианты ответа</h3>'+
        '<div class="eg-task-options">'+parts.entries.map(e=>item(e,parts.isChoice&&!locked)).join("")+'</div>'+
        (parts.isChoice&&!locked?'<p class="eg-task-hint">Нажми на подходящие варианты — их номера появятся в поле ответа.</p>':'')+'</div>';
    }
    const closing=parts.closing?'<div class="'+(parts.hasFollowupQuestion?'eg-task-statement eg-task-followup':'eg-task-closing')+'">'+chem(parts.closing)+'</div>':'';
    return '<div class="eg-task-content">'+preface+lead+options+closing+'</div>';
  }
  function quiz(){
    if(!session)return studentHome();
    if(session.completed)return quizFinished();
    const q=sessionQuestion(),i=session.index,val=session.answers[i]||"",revealed=!!session.revealed[i];
    const isControl=session.mode==="control";
    const numeric=canAutoGrade(q);
    const structured=window.EgeQuestionLayout.parse(q.question);
    const digits=String(q.answer||"").replace(/\s/g,"");
    const showPad=numeric&&!structured.isChoice&&/^[1-5]{2,5}$/.test(digits);
    const answerBox=showPad?'<div class="eg-response"><label class="eg-label" for="q-answer">Твой ответ</label><input id="q-answer" class="eg-input" inputmode="numeric" data-ec-keypad data-ec-digits="12345" data-ec-max-length="'+digits.length+'" autocomplete="off" value="'+h(val)+'" placeholder="Например, 254" /></div>':
      '<div class="eg-response"><label class="eg-label" for="q-answer">'+(numeric?"Твой ответ":"Запиши своё решение")+'</label>'+
      (numeric?'<input id="q-answer" class="eg-input" inputmode="decimal" autocomplete="off" value="'+h(val)+'" placeholder="Введи ответ"/>':
      '<textarea id="q-answer" class="eg-textarea" rows="5" placeholder="Запиши ответ, уравнения или расчёты">'+h(val)+'</textarea>'+answerToolbar())+
      '</div>';
    const mark=session.marks[i];
    const result=revealed?'<div class="eg-result '+(mark===true?"":mark===false?"wrong":"manual")+'"><h3>'+ (mark===true?"Верно!":mark===false?"Давай разберём ответ":"Сверь своё решение")+'</h3>'+
      '<p>'+ (mark===null?"Развёрнутые ответы нельзя надёжно проверить по совпадению текста. Сравни решение с образцом.":mark?"Отлично, продолжай!":"Разберись, где возникло расхождение.")+'</p>'+
      window.EasyChemQuizUI.answerSummary(val||"—",q.answer||"—",chem)+
      '<div class="eg-answer"><strong>Разбор:</strong> '+chem(q.explanation||"Пояснение ещё уточняется")+'</div>'+
      (mark===null?'<div class="eg-actions" style="margin-top:14px">'+b("self-grade","Разобрался, всё верно","eg-button small",'data-mark="correct"')+b("self-grade","Нужно повторить","eg-button small muted",'data-mark="wrong"')+'</div>':"")+'</div>':"";
    return '<div class="eg-row" style="margin-bottom:18px">'+b("leave-quiz","В кабинет","eg-button muted")+badge(isControl?"Контрольная · ответы скрыты":"Тренировка · с разбором",isControl?"amber":"green")+'</div>'+
      '<div class="eg-quiz-layout"><article class="eg-task"><div class="eg-task-head"><div class="eg-task-meta">'+badge("Задание №"+q.exam_task_no)+badge("Код "+q.id,"gray")+'</div><span class="eg-muted">'+(i+1)+' из '+session.questionIds.length+'</span></div>'+
      '<div class="eg-progress" style="margin-top:14px"><i style="width:'+Math.round(100*(i+1)/session.questionIds.length)+'%"></i></div><div class="eg-task-session">'+h(session.title)+'</div>'+
      taskText(q,val,revealed)+
      (revealed?result:answerBox)+
      '<div class="eg-task-footer"><span class="eg-muted">'+(isControl?"Преподаватель откроет результаты после проверки.":"Каждый маленький шаг ведёт тебя к большой цели.")+'</span>'+
      '<div class="eg-actions">'+b("report-question","Сообщить об ошибке","eg-button small muted",'data-id="'+h(q.id)+'"')+
      b(revealed?"quiz-next":"quiz-submit",revealed?(i===session.questionIds.length-1?"Завершить":"Следующее задание"):(isControl?"Сохранить ответ":"Проверить"),"eg-button primary")+'</div></div></article>'+
      '<aside class="eg-card eg-side-summary"><h3>Твой маршрут</h3><div class="eg-metric">'+(i+1)+' <small style="font-size:15px;color:#9ba1b2">/ '+session.questionIds.length+'</small></div><p>Здесь важнее разобраться, чем угадать.</p>'+
      '<div class="eg-divider"></div><h3>Источник</h3><p>Открытый банк ФИПИ, страница '+h(q.bank_page||"—")+'. <span class="eg-muted">Возможные неточности отмечай через кнопку сообщения.</span></p>'+
      (q.source_status==="Предварительное решение"?'<div class="eg-notice warn">Ключ предварительный и проходит дополнительную проверку.</div>':"")+'</aside></div>';
  }
  function quizFinished(){
    const s=session,checked=s.marks.filter(m=>m!==null).length,correct=s.marks.filter(m=>m===true).length;
    const control=s.mode==="control";
    // Do not reveal test keys in control mode before the teacher publishes results.
    const review=!control?'<section class="eg-final-review"><h2>Разбор выполненных заданий</h2>'+
      s.questionIds.map((id,i)=>{
        const q=getQuestion(id);if(!q)return "";
        const given=s.answers[i]||"—",mark=s.marks[i];
        return '<details><summary><span>№ '+h(q.exam_task_no)+' · Задание '+(i+1)+'</span><strong>'+
          (mark===true?"Верно":mark===false?"Есть ошибка":"Самопроверка")+
          '</strong></summary><div>'+taskText(q,given,true)+
          window.EasyChemQuizUI.answerSummary(given,q.answer||"—",chem)+
          '<div class="eg-answer"><strong>Разбор:</strong> '+chem(q.explanation||"Пояснение ещё уточняется")+
          '</div></div></details>';
      }).join("")+'</section>':"";
    return heading("ТРЕНИРОВКА ЗАВЕРШЕНА",control?"Работа отправлена преподавателю":"Ещё один шаг вперёд!","Каждый маленький шаг ведёт тебя к большой цели.")+
      '<section class="eg-card" style="max-width:760px"><div class="eg-emoji" style="font-size:40px">🎓</div><h2>'+h(s.title)+'</h2><p>'+s.questionIds.length+' заданий пройдено. '+
      (control?"В контрольной ответы и разбор откроются только после публикации преподавателем.":"Можно продолжить подготовку, повторить попытку или посмотреть статистику.")+'</p>'+
      (!control?'<div class="eg-metric">'+correct+' из '+checked+'</div><p>Задания с развёрнутыми ответами учитываются после самопроверки.</p>':badge("Ожидает решения преподавателя","amber"))+
      '<div class="eg-actions" style="margin-top:20px">'+b("finish-home","На главную","eg-button primary")+b("finish-stats","Моя статистика","eg-button")+
      (!control?b("finish-repeat","Новая тренировка","eg-button muted"):"")+'</div></section>'+review;
  }
  function completeSession(){
    session.completed=true;
    const s=session;
    if(s.assignmentId&&!state.attempts.some(x=>x.assignmentId===s.assignmentId&&x.studentId===s.studentId)){
      state.attempts.push({id:unique("att"),assignmentId:s.assignmentId,studentId:s.studentId,questionIds:s.questionIds,answers:s.answers.slice(),marks:s.marks.slice(),completedAt:Date.now(),published:s.mode==="practice"});
      save();
    }
    render();
  }
  function submitAnswer(){
    if(!session||session.completed)return;
    const q=sessionQuestion(),i=session.index,val=(el("#q-answer")?.value||"").trim();
    if(!val){toast("Запиши ответ перед продолжением");return}
    session.answers[i]=val;session.marks[i]=grade(q,val);
    if(session.mode==="control"){
      if(i===session.questionIds.length-1)completeSession();else {session.index++;render()}
    }else{
      session.revealed[i]=true;
      if(typeof session.marks[i]==="boolean"&&!session.recorded[i]){touchProgress(q,session.marks[i]);session.recorded[i]=true}
      render();
    }
  }
  function nextAnswer(){
    if(!session)return;
    if(session.index===session.questionIds.length-1)completeSession();
    else {session.index++;render()}
  }
  function openAttempt(id){
    const a=state.assignments.find(x=>x.id===id),t=state.attempts.find(x=>x.assignmentId===id&&x.studentId===state.studentId);
    if(!a||!t)return;
    if(!t.published){
      showModal("Работа ожидает проверки",'<p>Преподаватель ещё не открыл результаты контрольной. Правильные ответы и решения пока недоступны.</p>'+b("close-modal","Понятно","eg-button primary"));
      return;
    }
    showModal(a.title,'<p>Результат: '+t.marks.filter(x=>x===true).length+' верно из '+t.marks.filter(x=>x!==null).length+' проверенных.</p>'+
      '<div class="eg-list">'+t.questionIds.map((id,i)=>{const q=getQuestion(id);if(!q)return "";
        return '<details class="eg-card"><summary><strong>№ '+q.exam_task_no+' · '+q.id+'</strong> '+badge(t.marks[i]===true?"Верно":t.marks[i]===false?"Есть ошибка":"Без оценки",t.marks[i]===true?"green":"amber")+'</summary><p>Ответ ученика: '+chem(t.answers[i])+'</p><div class="eg-answer">Ключ: '+chem(q.answer)+'<br>Разбор: '+chem(q.explanation)+'</div></details>';
      }).join("")+'</div>');
  }
  function errorModal(id){
    const q=getQuestion(id);
    if(!q)return;
    showModal("Сообщить об ошибке",'<p>Код '+h(q.id)+', задание №'+q.exam_task_no+'. Сообщение сохранится в каталоге замечаний на этом устройстве.</p>'+
      '<form id="report-form"><input type="hidden" name="id" value="'+h(id)+'"><label class="eg-label" for="report-text">Что нужно проверить?</label>'+
      '<textarea class="eg-textarea" required minlength="5" id="report-text" name="message" placeholder="Например: возможен другой правильный ответ или не видна формула"></textarea>'+
      '<div class="eg-modal-actions">'+b("close-modal","Отмена","eg-button")+'<button class="eg-button primary" type="submit">Сохранить замечание</button></div></form>');
  }
  function teacherHome(){
    return heading("КАБИНЕТ ПРЕПОДАВАТЕЛЯ","Рабочее пространство ЕГЭ","Здесь можно составлять работы из пилотной базы, назначать их классу или ученику и смотреть ответы. Все данные сейчас демонстрационные.",
      b("open-builder","Собрать тест","eg-button primary")+b("open-assignment-form","Назначить работу","eg-button"))+
      '<div class="eg-stats">'+statCard("Мои классы",state.classes.length,"Группы и репетиторство")+statCard("Ученики",state.students.length,"Только ваши записи")+statCard("Мои тесты",state.tests.length,"Сохранённые подборки")+statCard("Запросы",state.requests.length,"Нужны подтверждения")+'</div>'+
      '<div class="eg-grid two"><section class="eg-card"><div class="eg-row"><h2>Последние назначения</h2>'+b("nav","Все работы","eg-button small",'data-view="teacher_assignments"')+'</div>'+
      (state.assignments.length?'<div class="eg-list">'+state.assignments.slice(-4).reverse().map(a=>'<div class="eg-list-row"><div><strong>'+h(a.title)+'</strong><p>'+h(targetName(a))+' · '+(a.mode==="control"?"контрольная":"тренировка")+'</p></div>'+badge(a.mode==="control"?"Проверка учителем":"Самопроверка",a.mode==="control"?"amber":"green")+'</div>').join("")+'</div>':empty("Пока нет назначенных работ."))+
      '</section><section class="eg-card"><h2>Быстрые действия</h2><div class="eg-list">'+
      [["teacher_classes","Создать учебную группу","Классы и подтверждение новых учеников"],["teacher_tests","Собрать тест из ФИПИ","По номерам 1–34 и кодам заданий"],["teacher_results","Проверить решения","Развёрнутые ответы 29–34 вручную"],["teacher_bank","Разобрать замечания","Отложенные задания и отзывы"]]
      .map(x=>'<button data-action="nav" data-view="'+x[0]+'" class="eg-shortcut" style="min-height:0;padding:15px"><strong style="font-size:15px">'+h(x[1])+'</strong><span>'+h(x[2])+'</span></button>').join("")+'</div></section></div>'+
      '<div class="eg-notice">Прототип не отправляет ссылки и не создаёт реальные аккаунты. Все назначения, ответы и подтверждения демонстрируются в одном браузере. Статистика самостоятельной подготовки ученика остаётся личной.</div>';
  }
  const targetName = a => a.targetType==="class"?(clazz(a.targetId)?.name||"Класс"):(person(a.targetId)?.name||"Ученик");
  function teacherClasses(){
    return heading("УЧЕБНЫЕ ГРУППЫ","Мои классы","Ученики присоединяются после подтверждения преподавателя.",
      b("add-class","Новый класс","eg-button primary"))+
      '<div class="eg-grid two">'+state.classes.map(c=>{
        const students=state.students.filter(x=>x.classId===c.id);
        return '<article class="eg-card"><div class="eg-card-top"><h2>'+h(c.name)+'</h2>'+badge(students.length+" учен.")+'</div><p>Код приглашения: <strong>'+h(c.code)+'</strong></p>'+
          '<div class="eg-list">'+students.map(x=>'<div class="eg-list-row"><strong>'+h(x.name)+'</strong>'+badge("Участник","green")+'</div>').join("")+'</div>'+
          '<div class="eg-actions" style="margin-top:16px">'+b("simulate-request","Проверить сценарий присоединения","eg-button small",'data-id="'+c.id+'"')+'</div></article>';
      }).join("")+'</div>';
  }
  function teacherStudents(){
    return heading("УЧЕНИКИ","Мои ученики","Присоединение к классу подтверждает преподаватель. Одноклассники не видят чужие результаты.",
      b("add-student","Добавить ученика репетитора","eg-button primary"))+
      (state.requests.length?'<div class="eg-card" style="margin-bottom:20px"><h2>Ожидают подтверждения</h2><div class="eg-list">'+state.requests.map(r=>
      '<div class="eg-list-row"><div><strong>'+h(r.name)+'</strong><p>'+(r.classId?h(clazz(r.classId)?.name):"Индивидуально")+'</p></div><div class="eg-actions">'+b("approve-student","Принять","eg-button small primary",'data-id="'+r.id+'"')+b("reject-student","Отклонить","eg-button small",'data-id="'+r.id+'"')+'</div></div>').join("")+'</div></div>':"")+
      '<div class="eg-grid two">'+state.students.map(s=>'<div class="eg-card"><div class="eg-card-top"><h2>'+h(s.name)+'</h2>'+badge(s.classId?"Класс":"Индивидуально")+'</div><p>'+h(s.classId?clazz(s.classId)?.name:"Репетитор")+'</p>'+
      '<div class="eg-actions">'+b("teacher-see-student","Посмотреть работы","eg-button small",'data-id="'+s.id+'"')+'</div></div>').join("")+'</div>';
  }
  function teacherTests(){
    return heading("ТЕСТЫ","Сохранённые тесты","В подборке можно смешивать номера ЕГЭ. Условия банка и ключи остаются без изменений.",
      b("open-builder","Собрать тест","eg-button primary"))+
      '<div class="eg-list">'+(state.tests.length?state.tests.slice().reverse().map(t=>'<article class="eg-list-row"><div><h3>'+h(t.title)+'</h3><p>'+t.questionIds.length+' заданий · '+h(t.source==="own"?"Есть авторские задания":"Открытый банк ФИПИ")+'</p></div><div class="eg-actions">'+b("preview-test","Посмотреть","eg-button small",'data-id="'+t.id+'"')+b("open-assignment-form","Назначить","eg-button small primary",'data-id="'+t.id+'"')+'</div></article>').join(""):empty("Пока нет сохранённых тестов. Соберите первую подборку из каталога."))+'</div>';
  }
  function builderCatalog(){
    const line=builderLine,term=builderSearch.toLowerCase();
    const pool=[...eligible,...state.own].filter(q=>(line==="all"||String(q.exam_task_no)===line)&&
      (!term||(q.id+" "+q.topic+" "+q.question).toLowerCase().includes(term)));
    const head='<div class="eg-filter-row"><select class="eg-select" id="builder-line"><option value="all">Все номера ЕГЭ</option>'+
      Array.from({length:34},(_,i)=>'<option value="'+(i+1)+'" '+(line===String(i+1)?"selected":"")+'>№ '+(i+1)+' · '+h(lineName(i+1))+'</option>').join("")+'</select>'+
      '<input class="eg-input" id="builder-search" value="'+h(builderSearch)+'" placeholder="Поиск по теме, коду или тексту">'+b("filter-builder","Найти","eg-button")+'</div>';
    return head+'<p class="eg-muted">Найдено: '+pool.length+'. Выбрано: <strong>'+selected.size+'</strong>. На экране первые 25 совпадений.</p>'+
      '<div class="eg-questions">'+pool.slice(0,25).map(q=>'<label class="eg-question-row"><input type="checkbox" data-select-question="'+h(q.id)+'" '+(selected.has(q.id)?"checked":"")+'> '+
      '<span><strong>№ '+q.exam_task_no+' · '+h(q.topic)+' · '+h(q.id)+'</strong><small>'+h(q.question.slice(0,180))+(q.question.length>180?"…":"")+'</small></span></label>').join("")+'</div>'+
      '<div class="eg-actions">'+b("select-visible","Выбрать показанные","eg-button small muted")+b("clear-selected","Сбросить выбор","eg-button small")+'</div>';
  }
  function showBuilder(){
    showModal("Собрать тест ЕГЭ",'<p>Выберите задания вручную или автоматически из указанного номера. Задания с вероятно утраченной схемой не предлагаются.</p>'+
      '<form id="builder-form"><div class="eg-field"><label class="eg-label">Название теста</label><input name="title" class="eg-input" required placeholder="Например: Строение атома · повторение"></div>'+
      '<div id="builder-catalog">'+builderCatalog()+'</div><div class="eg-fields"><div><label class="eg-label">Для автоподбора: номер ЕГЭ</label><select name="autoLine" class="eg-select">'+
      Array.from({length:34},(_,i)=>'<option value="'+(i+1)+'">№ '+(i+1)+' · '+h(lineName(i+1))+'</option>').join("")+'</select></div>'+
      '<div><label class="eg-label">Количество для автоподбора</label><select name="autoCount" class="eg-select"><option>5</option><option>10</option><option>15</option><option>20</option></select></div></div>'+
      '<div class="eg-modal-actions">'+b("auto-select","Подобрать автоматически","eg-button muted")+b("close-modal","Отмена","eg-button")+'<button type="submit" class="eg-button primary">Сохранить тест</button></div></form>');
  }
  function showPreview(id){
    const t=state.tests.find(x=>x.id===id);if(!t)return;
    showModal(t.title,'<p>Состав: '+t.questionIds.length+' заданий. Условия и ответы взяты из пилотной базы без изменения.</p>'+
      '<div class="eg-list">'+t.questionIds.map((id,i)=>{const q=getQuestion(id);return q?'<details class="eg-card"><summary>№ '+q.exam_task_no+' · '+h(q.id)+' · '+h(q.topic)+'</summary><div class="eg-task-content">'+chem(q.question)+'</div><div class="eg-answer">Ответ: '+chem(q.answer)+'<br>Разбор: '+chem(q.explanation)+'</div></details>':""}).join("")+'</div>');
  }
  function showAssignmentForm(testId){
    if(!state.tests.length){toast("Сначала сохраните хотя бы один тест");showBuilder();return}
    showModal("Назначить работу",'<form id="assignment-form"><div class="eg-field"><label class="eg-label">Тест</label><select name="testId" class="eg-select">'+state.tests.map(t=>
      '<option value="'+t.id+'" '+(t.id===testId?"selected":"")+'>'+h(t.title)+'</option>').join("")+'</select></div>'+
      '<div class="eg-field"><label class="eg-label">Кому</label><select name="target" class="eg-select">'+
      state.classes.map(c=>'<option value="class:'+c.id+'">Класс: '+h(c.name)+'</option>').join("")+
      state.students.map(s=>'<option value="student:'+s.id+'">Ученик: '+h(s.name)+'</option>').join("")+'</select></div>'+
      '<div class="eg-field"><label class="eg-label">Режим</label><select name="mode" class="eg-select"><option value="practice">Тренировка · объяснение сразу</option><option value="control">Контрольная · ответы после публикации</option></select></div>'+
      '<div class="eg-notice">В этом прототипе назначение будет доступно только при просмотре кабинета ученика в том же браузере. Реальная отправка ссылки не подключена.</div>'+
      '<div class="eg-modal-actions">'+b("close-modal","Отмена","eg-button")+'<button type="submit" class="eg-button primary">Сохранить назначение</button></div></form>');
  }
  function teacherAssignments(){
    return heading("НАЗНАЧЕНИЯ","Назначенные работы","В контрольных правильные ответы не показываются до публикации преподавателем.",
      b("open-assignment-form","Назначить работу","eg-button primary"))+
      '<div class="eg-list">'+(state.assignments.length?state.assignments.slice().reverse().map(a=>{
        const sub=state.attempts.filter(t=>t.assignmentId===a.id);
        const total=a.targetType==="class"?(clazz(a.targetId)?.studentIds.length||0):1;
        return '<div class="eg-list-row"><div>'+badge(a.mode==="control"?"Контрольная":"Тренировка",a.mode==="control"?"amber":"green")+
          '<h3 style="margin-top:9px">'+h(a.title)+'</h3><p>'+h(targetName(a))+' · выполнено '+sub.length+' из '+total+'</p></div>'+
          '<div class="eg-actions">'+b("nav","Результаты","eg-button small",'data-view="teacher_results"')+'</div></div>';
      }).join(""):empty("Работы пока не назначены."))+'</div>';
  }
  function teacherResults(){
    const entries=state.attempts.slice().reverse();
    return heading("ПРОВЕРКА И АНАЛИТИКА","Результаты работ","Контрольные с развёрнутыми ответами проверяются вручную; затем преподаватель публикует результат.")+
      '<div class="eg-list">'+(entries.length?entries.map(t=>{
        const a=state.assignments.find(x=>x.id===t.assignmentId);
        return '<article class="eg-list-row"><div><h3>'+h(a?.title||"Работа")+'</h3><p>'+h(person(t.studentId)?.name||"Ученик")+' · '+t.questionIds.length+' заданий · '+new Date(t.completedAt).toLocaleDateString("ru-RU")+'</p></div>'+
          '<div class="eg-actions">'+badge(t.published?"Открыто ученику":"Не опубликовано",t.published?"green":"amber")+
          b("inspect-attempt","Проверить","eg-button small primary",'data-id="'+t.id+'"')+'</div></article>';
      }).join(""):empty("Новых ответов пока нет. Откройте кабинет ученика и выполните назначенную работу для проверки сценария."))+'</div>';
  }
  function showAttemptTeacher(id){
    const t=state.attempts.find(x=>x.id===id),a=state.assignments.find(x=>x.id===t?.assignmentId);if(!t)return;
    const rows=t.questionIds.map((id,i)=>{
      const q=getQuestion(id);if(!q)return "";
      return '<div class="eg-card"><div class="eg-row"><h3>№ '+q.exam_task_no+' · '+h(q.id)+'</h3>'+
        badge(t.marks[i]===true?"Верно":t.marks[i]===false?"Ошибка":"Ручная проверка",t.marks[i]===true?"green":"amber")+'</div>'+
        '<details><summary>Посмотреть условие</summary><div class="eg-task-content">'+chem(q.question)+'</div></details>'+
        '<p><strong>Ответ ученика:</strong> '+chem(t.answers[i]||"—")+'</p><div class="eg-answer"><strong>Ключ:</strong> '+chem(q.answer)+'<br><strong>Разбор:</strong> '+chem(q.explanation)+'</div>'+
        '<div class="eg-actions" style="margin-top:13px">'+b("mark-answer","Верно","eg-button small",'data-id="'+t.id+'" data-index="'+i+'" data-mark="correct"')+
        b("mark-answer","Ошибка","eg-button small",'data-id="'+t.id+'" data-index="'+i+'" data-mark="wrong"')+'</div></div>';
    }).join("");
    const manualCount=t.marks.filter(x=>x===null).length;
    showModal("Проверка · "+(a?.title||"Работа"),'<p>'+h(person(t.studentId)?.name||"Ученик")+'. Пока все задания не проверены, результат контрольной не публикуется.</p>'+rows+
      '<div class="eg-modal-actions">'+badge("Без оценки: "+manualCount,manualCount?"amber":"green")+
      b("publish-attempt",t.published?"Уже опубликовано":"Опубликовать результаты","eg-button primary",'data-id="'+t.id+'" '+(manualCount||t.published?"disabled":""))+'</div>');
  }
  function teacherBank(){
    const pending=bank.length-eligible.length,term=reviewSearch.toLowerCase();
    const visual=bank.filter(q=>String(q.original_status).includes("Вероятна потеря схемы/таблицы"))
      .map(q=>({...q,reason:"Вероятна потеря схемы или таблицы при распознавании PDF. Требуется визуальная сверка оригинала.",visual:true}));
    const found=[...deferred,...visual].filter(q=>(q.id+" "+q.topic+" "+q.reason).toLowerCase().includes(term));
    const reportItems=state.reports.slice().reverse();
    return heading("ПРОВЕРКА БАЗЫ","Каталог и замечания","Полный рабочий банк не меняем. Отложенные задания доступны для аудита, но не для выдачи ученикам.")+
      '<div class="eg-stats">'+statCard("Всего в банке",bank.length+deferred.length,"Без 2 повреждённых схем")+statCard("Пилотная подборка",bank.length,"Из рабочего файла аудита")+statCard("Нужна сверка рисунков",pending,"Дополнительно скрыты")+statCard("Отложено",deferred.length,"Из основного аудита")+'</div>'+
      '<section class="eg-card"><h2>Отложенные и визуально не сверенные задания</h2><p>Здесь можно посмотреть причину исключения; условия не редактируются.</p>'+
      '<div class="eg-filter-row" style="grid-template-columns:1fr auto"><input id="review-search" class="eg-input" value="'+h(reviewSearch)+'" placeholder="Найти по коду, теме или замечанию">'+b("filter-review","Найти","eg-button")+'</div>'+
      '<div class="eg-list">'+(found.length?found.slice(0,30).map(q=>'<div class="eg-list-row"><div><h3>№ '+q.exam_task_no+' · '+h(q.id)+' · '+h(q.topic)+'</h3><p>'+h(q.reason.slice(0,220))+'</p></div>'+b("inspect-deferred","Открыть","eg-button small",'data-id="'+h(q.id)+'"')+'</div>').join(""):empty("Ничего не найдено."))+'</div>'+
      (found.length>30?'<p class="eg-muted">Показаны первые 30 из '+found.length+' совпадений. Уточните запрос для просмотра остальных.</p>':"")+'</section>'+
      '<h2 class="eg-section-title">Сообщения об ошибках</h2><div class="eg-list">'+(reportItems.length?reportItems.map(r=>'<div class="eg-list-row"><div><strong>Код '+h(r.id)+'</strong><p>'+h(r.message)+'</p><small class="eg-muted">'+new Date(r.at).toLocaleDateString("ru-RU")+'</small></div>'+badge("Ожидает решения","amber")+'</div>').join(""):empty("Пока никто не сообщил об ошибках на этом устройстве."))+'</div>';
  }
  function teacherOwn(){
    return heading("АВТОРСКИЕ ЗАДАНИЯ","Мои задания","Ваши вопросы хранятся отдельно от заданий ФИПИ и не попадают в общую базу без согласования.",
      b("add-own","Добавить задание","eg-button primary"))+
      '<div class="eg-list">'+(state.own.length?state.own.slice().reverse().map(q=>'<article class="eg-list-row"><div><h3>№ '+q.exam_task_no+' · '+h(q.topic)+'</h3><p>'+h(q.question.slice(0,150))+'</p></div>'+badge("Личный банк","green")+'</article>').join(""):empty("Добавьте своё задание, чтобы использовать его в тестах."))+'</div>';
  }
  function showOwnForm(){
    showModal("Авторское задание",'<p>Сохраняется только в вашем личном банке на этом устройстве.</p><form id="own-form">'+
      '<div class="eg-fields"><div class="eg-field"><label class="eg-label">Номер ЕГЭ</label><select name="line" class="eg-select">'+Array.from({length:34},(_,i)=>'<option value="'+(i+1)+'">№ '+(i+1)+'</option>').join("")+'</select></div>'+
      '<div class="eg-field"><label class="eg-label">Тема</label><input required name="topic" class="eg-input" placeholder="Например, равновесие"></div></div>'+
      '<div class="eg-field"><label class="eg-label">Условие</label><textarea required name="question" class="eg-textarea" rows="6"></textarea></div>'+
      '<div class="eg-field"><label class="eg-label">Ответ</label><textarea required name="answer" class="eg-textarea" rows="3"></textarea></div>'+
      '<div class="eg-field"><label class="eg-label">Объяснение</label><textarea name="explanation" class="eg-textarea" rows="3"></textarea></div>'+
      '<div class="eg-modal-actions">'+b("close-modal","Отмена","eg-button")+'<button class="eg-button primary" type="submit">Сохранить</button></div></form>');
  }
  function inspectDeferred(id){
    const q=deferred.find(x=>x.id===id)||bank.find(x=>x.id===id&&String(x.original_status).includes("Вероятна потеря схемы/таблицы"));if(!q)return;
    const reason=q.reason||"Вероятна потеря схемы или таблицы при распознавании PDF. Требуется визуальная сверка оригинала.";
    showModal("На проверке · "+q.id,'<p>№ '+q.exam_task_no+' · '+h(q.topic)+' · страница '+h(q.bank_page||"—")+'</p>'+
      '<div class="eg-notice warn">'+h(reason)+'</div><div class="eg-task-content">'+chem(q.question)+'</div>'+
      '<p class="eg-muted">Первоначальное условие сохранено. Решения и изменение ключей — только после отдельного согласования с экспертом.</p>');
  }
  function render(){
    if(!state.role){
      el("#sidebar").classList.add("eg-hidden");
      el("#switch-role").classList.add("eg-hidden");
      el("#breadcrumb-title").textContent="Выбор роли";
      el("#app-content").innerHTML=landing();
      return;
    }
    el("#sidebar").classList.remove("eg-hidden");
    el("#switch-role").classList.remove("eg-hidden");
    if(!view)view=state.role==="teacher"?"teacher_home":"student_home";
    if(view!=="quiz"&&(state.role==="teacher"?!view.startsWith("teacher_"):!view.startsWith("student_")))
      view=state.role==="teacher"?"teacher_home":"student_home";
    renderNav();
    const pages={
      student_home:studentHome,student_assignments:studentAssignmentsPage,
      student_lines:studentLines,student_repeat:studentRepeat,
      student_new:studentNew,student_stats:studentStats,student_cards:studentCards,
      teacher_home:teacherHome,teacher_classes:teacherClasses,
      teacher_students:teacherStudents,teacher_tests:teacherTests,
      teacher_assignments:teacherAssignments,teacher_results:teacherResults,
      teacher_bank:teacherBank,teacher_own:teacherOwn,quiz
    };
    el("#app-content").innerHTML=(pages[view]||studentHome)();
    document.body.classList.remove("sidebar-open");
  }
  document.addEventListener("click",event=>{
    if(event.target.classList.contains("eg-overlay")){closeModal();return}
    const btn=event.target.closest("[data-action]");
    if(!btn)return;
    const action=btn.dataset.action,id=btn.dataset.id,line=btn.dataset.line;
    if(action==="close-modal"){closeModal();return}
    if(action==="set-role"){setRole(btn.dataset.role);return}
    if(action==="nav"){setView(btn.dataset.view);return}
    if(action==="leave-quiz"){session=null;setView(state.role==="teacher"?"teacher_home":"student_home");return}
    if(action==="finish-home"){setView("student_home");return}
    if(action==="finish-stats"){setView("student_stats");return}
    if(action==="finish-repeat"){startQuiz("practice",pickQuestions("daily",null,5),"Новая тренировка");return}
    if(action==="open-lines"){setView("student_lines");return}
    if(action==="open-new"){setView("student_new");return}
    if(action==="start-line"){startQuiz("practice",pickQuestions("daily",line,5),"Задание №"+line+" · "+lineName(Number(line)));return}
    if(action==="start-one"){startQuiz("practice",[id],"Повторение задания");return}
    if(action==="start-daily"){startQuiz("practice",pickQuestions("daily",null,5),"Тренировка на сегодня");return}
    if(action==="start-repeat"){startQuiz("practice",pickQuestions("repeat",null,5),"Пора повторить");return}
    if(action==="start-mistakes"){startQuiz("practice",pickQuestions("mistakes",null,5),"Разбор ошибок");return}
    if(action==="start-assignment"){
      const a=state.assignments.find(x=>x.id===id);
      if(a)startQuiz(a.mode,a.questionIds,a.title,a.id);
      return;
    }
    if(action==="open-attempt"){openAttempt(id);return}
    if(action==="quiz-submit"){submitAnswer();return}
    if(action==="quiz-next"){nextAnswer();return}
    if(action==="choose-option"){
      if(!session||session.revealed[session.index])return;
      const input=el("#q-answer"),digit=btn.dataset.number;
      if(!input||!/^[1-9]$/.test(digit))return;
      const current=[...new Set((input.value.match(/[1-9]/g)||[]))];
      const next=current.includes(digit)?current.filter(x=>x!==digit):[...current,digit].sort();
      input.value=next.join("");session.answers[session.index]=input.value;
      document.querySelectorAll("[data-action='choose-option']").forEach(option=>{
        const active=next.includes(option.dataset.number);
        option.classList.toggle("selected",active);option.setAttribute("aria-pressed",String(active));
      });
      return;
    }
    if(action==="self-grade"){
      if(!session||!session.revealed[session.index])return;
      const q=sessionQuestion(),correct=btn.dataset.mark==="correct";
      session.marks[session.index]=correct;
      if(!session.recorded[session.index]){touchProgress(q,correct);session.recorded[session.index]=true}
      render();return;
    }
    if(action==="chem-insert"||action==="chem-convert"){
      const f=el("#q-answer");if(!f)return;
      const start=f.selectionStart,end=f.selectionEnd;
      const selected=f.value.slice(start,end);
      if(action==="chem-convert"&&!selected){toast("Сначала выдели цифру или знак");return}
      const inserted=action==="chem-insert"?btn.dataset.symbol:ChemUtils.convertChars(selected,btn.dataset.kind);
      f.setRangeText(inserted,start,end,"end");f.focus();return;
    }
    if(action==="report-question"){errorModal(id);return}
    if(action==="add-class"){
      showModal("Новый класс",'<form id="class-form"><div class="eg-field"><label class="eg-label">Название класса</label><input class="eg-input" name="name" required placeholder="11Б · химия"></div><div class="eg-modal-actions">'+b("close-modal","Отмена")+ '<button class="eg-button primary" type="submit">Создать класс</button></div></form>');
      return;
    }
    if(action==="add-student"){
      showModal("Ученик репетитора",'<form id="student-form"><label class="eg-label">Имя ученика</label><input class="eg-input" name="name" required placeholder="Имя или псевдоним"><div class="eg-modal-actions">'+b("close-modal","Отмена")+ '<button class="eg-button primary" type="submit">Добавить</button></div></form>');return;
    }
    if(action==="simulate-request"){
      state.requests.push({id:unique("r"),name:"Заявка на присоединение (демо)",classId:id});save();setView("teacher_students");toast("Заявка создана");return;
    }
    if(action==="approve-student"||action==="reject-student"){
      const r=state.requests.find(x=>x.id===id);if(!r)return;
      state.requests=state.requests.filter(x=>x.id!==id);
      if(action==="approve-student"){
        const sid=unique("s");state.students.push({id:sid,name:r.name,classId:r.classId});
        if(r.classId)clazz(r.classId)?.studentIds.push(sid);
      }
      save();render();return;
    }
    if(action==="teacher-see-student"){
      const s=person(id);if(!s)return;
      const submissions=state.attempts.filter(x=>x.studentId===id);
      showModal(s.name,'<p>Виден только результат работ, назначенных преподавателем. Самостоятельные занятия ученика не раскрываются.</p>'+
        (submissions.length?submissions.map(x=>'<p>'+h(state.assignments.find(a=>a.id===x.assignmentId)?.title||"Тест")+' — '+x.marks.filter(m=>m===true).length+' верно из '+x.marks.filter(m=>m!==null).length+'</p>').join(""):empty("Пока нет выполненных назначений.")));return;
    }
    if(action==="open-builder"){builderLine="all";builderSearch="";selected.clear();showBuilder();return}
    if(action==="filter-builder"){
      builderLine=el("#builder-line")?.value||"all";builderSearch=el("#builder-search")?.value||"";
      el("#builder-catalog").innerHTML=builderCatalog();return;
    }
    if(action==="select-visible"){
      const t=builderSearch.toLowerCase();
      [...eligible,...state.own].filter(q=>(builderLine==="all"||String(q.exam_task_no)===builderLine)&&(!t||(q.id+" "+q.topic+" "+q.question).toLowerCase().includes(t))).slice(0,25).forEach(q=>selected.add(q.id));
      el("#builder-catalog").innerHTML=builderCatalog();return;
    }
    if(action==="clear-selected"){selected.clear();el("#builder-catalog").innerHTML=builderCatalog();return}
    if(action==="auto-select"){
      const form=el("#builder-form");if(!form)return;
      const line=Number(form.elements.autoLine.value),count=Number(form.elements.autoCount.value);
      selected=new Set(pickQuestions("daily",line,count));
      builderLine=String(line);builderSearch="";el("#builder-catalog").innerHTML=builderCatalog();toast("Подобрано "+selected.size+" заданий");return;
    }
    if(action==="preview-test"){showPreview(id);return}
    if(action==="open-assignment-form"){showAssignmentForm(id);return}
    if(action==="inspect-attempt"){showAttemptTeacher(id);return}
    if(action==="mark-answer"){
      const t=state.attempts.find(x=>x.id===id);if(!t)return;
      t.marks[Number(btn.dataset.index)]=btn.dataset.mark==="correct";
      save();showAttemptTeacher(id);return;
    }
    if(action==="publish-attempt"){
      const t=state.attempts.find(x=>x.id===id);if(!t||t.marks.some(x=>x===null))return;
      t.published=true;save();closeModal();render();toast("Результаты открыты ученику");return;
    }
    if(action==="filter-review"){reviewSearch=el("#review-search")?.value||"";render();return}
    if(action==="inspect-deferred"){inspectDeferred(id);return}
    if(action==="add-own"){showOwnForm();return}
  });
  document.addEventListener("change",event=>{
    if(event.target.matches("[data-select-question]")){
      const id=event.target.dataset.selectQuestion;
      if(event.target.checked)selected.add(id);else selected.delete(id);
      const text=el("#builder-catalog .eg-muted");if(text)text.innerHTML='Выбрано: <strong>'+selected.size+'</strong> заданий';
    }
    if(event.target.id==="demo-student-selector"){state.studentId=event.target.value;save();render()}
  });
  document.addEventListener("input",event=>{
    if(event.target.id!=="q-answer"||!session||session.completed)return;
    session.answers[session.index]=event.target.value;
    const chosen=new Set(event.target.value.match(/[1-9]/g)||[]);
    document.querySelectorAll("[data-action='choose-option']").forEach(option=>{
      const active=chosen.has(option.dataset.number);
      option.classList.toggle("selected",active);option.setAttribute("aria-pressed",String(active));
    });
  });
  document.addEventListener("submit",event=>{
    const form=event.target,fd=new FormData(form),id=form.id;
    if(!["report-form","class-form","student-form","builder-form","assignment-form","own-form"].includes(id))return;
    event.preventDefault();
    if(id==="report-form"){
      state.reports.push({id:fd.get("id"),message:String(fd.get("message")).trim(),at:Date.now()});save();closeModal();toast("Замечание сохранено");return;
    }
    if(id==="class-form"){
      const name=String(fd.get("name")).trim();
      if(!name)return;
      state.classes.push({id:unique("c"),name,code:"EGE-"+Math.random().toString(36).slice(2,7).toUpperCase(),studentIds:[]});save();closeModal();render();toast("Класс создан");return;
    }
    if(id==="student-form"){
      const name=String(fd.get("name")).trim();if(!name)return;
      state.students.push({id:unique("s"),name,classId:null});save();closeModal();render();toast("Ученик добавлен");return;
    }
    if(id==="builder-form"){
      const name=String(fd.get("title")).trim();
      if(!selected.size){toast("Выберите хотя бы одно задание");return}
      const ids=[...selected].filter(x=>!!getQuestion(x));
      state.tests.push({id:unique("t"),title:name,questionIds:ids,source:ids.some(x=>x.startsWith("OWN"))?"own":"fipi"});
      save();closeModal();setView("teacher_tests");toast("Тест сохранён");return;
    }
    if(id==="assignment-form"){
      const test=state.tests.find(x=>x.id===fd.get("testId"));if(!test)return;
      const [targetType,targetId]=String(fd.get("target")).split(":");
      state.assignments.push({id:unique("a"),title:test.title,testId:test.id,questionIds:[...test.questionIds],mode:fd.get("mode"),targetType,targetId,createdAt:Date.now()});
      save();closeModal();setView("teacher_assignments");toast("Назначение сохранено");return;
    }
    if(id==="own-form"){
      const number=Number(fd.get("line"));
      state.own.push({id:unique("OWN"),exam_task_no:number,topic:String(fd.get("topic")),question:String(fd.get("question")),answer:String(fd.get("answer")),explanation:String(fd.get("explanation")||""),source_status:"Авторский материал",bank_page:"—"});
      save();closeModal();render();toast("Задание сохранено в личном банке");return;
    }
  });
  el("#switch-role").addEventListener("click",()=>setRole(state.role==="student"?"teacher":"student"));
  el("#menu-toggle").addEventListener("click",()=>{
    document.body.classList.toggle("sidebar-open");
  });
  el("#mobile-backdrop").addEventListener("click",()=>{
    document.body.classList.remove("sidebar-open");
  });
  Promise.all([fetch("questions.json").then(r=>{if(!r.ok)throw Error("questions");return r.json()}),fetch("deferred.json").then(r=>{if(!r.ok)throw Error("deferred");return r.json()})])
    .then(async ([data,rest])=>{
      if(!data || !Array.isArray(data.questions) || !Array.isArray(rest))throw Error('Неправильный формат каталога');
      bank=data.questions;deferred=rest;
      if(new Set(bank.map(q=>q.id)).size!==bank.length)throw Error('Повторяющиеся коды заданий');
      // Provisional keys stay in the review bank, never in automatic practice.
      eligible=bank.filter(q=>!String(q.original_status).includes("Вероятна потеря схемы/таблицы") &&
        !["Предварительное решение","Из предыдущей базы; перепроверить"].includes(q.source_status));
      questionById=new Map(bank.map(q=>[q.id,q]));
      const params=new URLSearchParams(location.search),topic=params.get('topic'),line=params.get('line');
      if(params.get('practice')==='new'&&params.get('mode')==='student'){
        try{
          const cloud=window.EasyChemCloud,historyData=await cloud.newPracticeHistory('ege');
          if((cloud.user?.id||null)!==historyData.owner)throw Error('Account changed');
          state=loadState();state.studentId='s1';setRole('student');
          const chosen=cloud.chooseNewPractice(eligible.filter(canAutoGrade),historyData.ids,historyData.topics);
          if(chosen)startQuiz('practice',chosen.ids,'Новые задания: '+chosen.topic);
          else toast('Новых заданий в доступной базе пока нет. Можно закрепить изученное.');
          history.replaceState(null,'',location.pathname);
        }catch(e){location.replace('/account/practice.html?exam=ege&history=unavailable');}
      }else if(params.get('practice')==='topic'&&params.get('mode')==='student'&&topic&&topic.length<=200){
        const canonical=t=>String(t||'').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');
        const pool=eligible.filter(q=>canonical(q.topic)===canonical(topic)&&(!line||String(q.exam_task_no)===line)&&Number(q.exam_task_no)<29);
        state.studentId='s1';setRole('student');
        pool.sort((a,b)=>{const x=ownProgress(a.id),y=ownProgress(b.id);const score=p=>p?.dueAt<=Date.now()?0:p?2:1;return score(x)-score(y)||(x?.lastAt||0)-(y?.lastAt||0)||a.id.localeCompare(b.id);});
        startQuiz('practice',pool.slice(0,5).map(q=>q.id),'Закрепление: '+topic);
        history.replaceState(null,'',location.pathname);
      }else render();
    })
    .catch(error=>{
      el("#app-content").innerHTML='<section class="eg-card"><h2>Не удалось загрузить каталог ЕГЭ</h2><p>Проверьте доступность файлов базы и обновите страницу.</p><code>'+h(error.message)+'</code></section>';
    });
})();
