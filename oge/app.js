(() => {
  "use strict";
  const storageKey = "oge-teacher-cabinet-demo-v1";
  const iconPaths = {
    home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    classes:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 4v17M3 10h18M12 14h5M12 18h3"/>',
    students:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 11a3 3 0 0 0 0-6M18 15a5 5 0 0 1 3 5"/>',
    tests:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3.5h6M9 10h6M9 14h6M9 18h3"/>',
    send:'<path d="m22 2-7 20-4-9-9-4zM22 2 11 13"/>',
    results:'<path d="M4 20V12M10 20V6M16 20v-9M22 20H2"/>',
    sparkle:'<path d="m12 2 2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3z"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
    lock:'<rect x="5" y="10" width="14" height="12" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    check:'<path d="m4 12 5 5L20 6"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
    trophy:'<path d="M7 3h10v8a5 5 0 0 1-10 0zM7 5H3v3a4 4 0 0 0 4 4M17 5h4v3a4 4 0 0 1-4 4M12 16v4M8 21h8"/>',
    shield:'<path d="m12 2 8 4v6c0 5-3 8-8 10-5-2-8-5-8-10V6z"/><path d="m9 12 2 2 4-4"/>',
    book:'<path d="M3 5a2 2 0 0 1 2-2h7v18H5a2 2 0 0 0-2 2zM21 5a2 2 0 0 0-2-2h-7v18h7a2 2 0 0 1 2 2z"/>',
    bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>'
  };
  const icon = (name) => '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(iconPaths[name]||iconPaths.home)+'</svg>';
  const navItems = [
    {id:"overview",name:"Обзор",icon:"home"},
    {id:"classes",name:"Мои классы",icon:"classes"},
    {id:"students",name:"Ученики",icon:"students"},
    {id:"tests",name:"Сохранённые тесты",icon:"tests"},
    {id:"bank_review",name:"База заданий · проверка",icon:"book"},
    {id:"assignments",name:"Назначенные работы",icon:"send"},
    {id:"results",name:"Результаты",icon:"results"},
    {id:"contributions",name:"Мой вклад в базу",icon:"sparkle"}
  ];
  const initialState = () => ({
    classes:[
      {id:"cl-a",name:"9А · Химия",studentIds:["s1","s2","s3"],code:"X9A-26"},
      {id:"cl-b",name:"9Б · Химия",studentIds:["s4","s5","s6"],code:"X9B-26"},
      {id:"cl-o",name:"Группа подготовки к ОГЭ",studentIds:[],code:"OGE-26"}
    ],
    students:[
      {id:"s1",name:"Алина К.",type:"class",classId:"cl-a"},
      {id:"s2",name:"Марк П.",type:"class",classId:"cl-a"},
      {id:"s3",name:"Дарья Л.",type:"class",classId:"cl-a"},
      {id:"s4",name:"Никита В.",type:"class",classId:"cl-b"},
      {id:"s5",name:"Мила Р.",type:"class",classId:"cl-b"},
      {id:"s6",name:"София Д.",type:"class",classId:"cl-b"},
      {id:"s7",name:"Полина Б.",type:"individual",classId:null},
      {id:"s8",name:"Илья С.",type:"individual",classId:null}
    ],
    requests:[{id:"req-1",name:"Егор Н.",type:"class",classId:"cl-a"}],
    tests:[
      {id:"t1",title:"Ионные уравнения",topic:"Задание 14",questions:12,source:"bank",edited:"Сегодня"},
      {id:"t2",title:"Электролиты и диссоциация",topic:"Задание 13",questions:8,source:"bank",edited:"Вчера"},
      {id:"t3",title:"Химический эксперимент",topic:"Задание 16",questions:10,source:"bank",edited:"14 ноября"},
      {id:"t4",title:"Реакции ионов: моя подборка",topic:"Задание 14",questions:6,source:"own",edited:"13 ноября"}
    ],
    assignments:[
      {id:"as1",testId:"t1",targetType:"class",targetId:"cl-a",mode:"control",completed:2,total:3,published:false,due:"20 ноября",created:"16 ноября"},
      {id:"as2",testId:"t2",targetType:"class",targetId:"cl-b",mode:"practice",completed:3,total:3,published:true,due:"Без срока",created:"14 ноября"},
      {id:"as3",testId:"t3",targetType:"student",targetId:"s7",mode:"control",completed:1,total:1,published:false,due:"18 ноября",created:"15 ноября"}
    ],
    ownQuestions:[],
    submissions:[
      {id:"sb1",title:"Авторское задание № 1 · Ионные уравнения",status:"approved"},
      {id:"sb2",title:"Авторское задание № 2 · Электролиты",status:"approved"},
      {id:"sb3",title:"Авторское задание № 3 · Качественные реакции",status:"approved"},
      {id:"sb4",title:"Авторское задание № 4 · Химический эксперимент",status:"review"},
      {id:"sb5",title:"Авторское задание № 5 · ОВР",status:"review"}
    ],
    publicAchievements:false
  });
  function readState(){
    try{
      const saved=JSON.parse(localStorage.getItem(storageKey));
      if(saved&&Array.isArray(saved.tests)&&Array.isArray(saved.classes)&&Array.isArray(saved.students)&&Array.isArray(saved.assignments)&&Array.isArray(saved.submissions)) return saved;
    }catch(_){}
    return initialState();
  }
  const routeParams=new URLSearchParams(window.location.search);
  const requestedView=routeParams.get('view');
  const studentEntryRoutes=new Set(['student_home','student_theory','student_stats','student_mistakes','student_assignments','student_numbers','student_repeat','student_new']);
  let state=readState(), currentView=routeParams.get('mode')==='teacher'?'overview':
    (studentEntryRoutes.has(requestedView)?requestedView:'student_home'), studentFilter="all", selectedResults="all", modalOpen=false;
  const pilotCandidates=Array.isArray(window.OGE_PILOT_CANDIDATES)?window.OGE_PILOT_CANDIDATES:[];
  const pilotByCode=new Map(pilotCandidates.map(q=>[q.code,q]));
  // Approvals are demo-only and are invalidated when the imported source revision changes.
  const pilotSourceVersion="e97dcae130f25348e0ba2c2b7be61004643ea407a71741517f695161b52941b7";
  const pilotDecisions=()=>state.pilotSourceVersion===pilotSourceVersion&&state.pilotDecisions&&typeof state.pilotDecisions==="object"?state.pilotDecisions:{};
  const approvedBank=[
    ...(Array.isArray(window.OGE_APPROVED_BANK)?window.OGE_APPROVED_BANK:[]),
    ...(Array.isArray(window.OGE_FIPI_APPROVED_BANK)?window.OGE_FIPI_APPROVED_BANK:[])
  ];
  function syncPilotLocalApprovals(){
    for(let i=approvedBank.length-1;i>=0;i--)if(approvedBank[i].pilotLocalApproval)approvedBank.splice(i,1);
    for(const q of pilotCandidates)if(pilotDecisions()[q.code]==="approved")approvedBank.push({
      ...q,teacherApproved:true,pilotLocalApproval:true,
      provenance:"ФИПИ · подтверждено для пилота только в этом браузере"
    });
  }
  syncPilotLocalApprovals();
  let reviewCatalog=null,reviewLoading=false,reviewFailure="",reviewStatus="pilot",reviewExam="all",reviewSearch="",reviewShown=30;
  const ownQuestionDraftKey = "oge-own-question-draft-v1";
  let activeChemField=null, chemInputMode="normal", chemTab="index";
  let pendingTestDraft=null, editorReturnToTest=false;
  let builderQuestionOrder=[], builderPreviewOpen=false;
  const guidedDemoAssignments=[
    {id:"demo-rio-practice",title:"Ионные уравнения · тренировка",mode:"practice",questionOrder:["bank:47E570"],due:"Без срока",targetType:"student",targetId:"s1",isGuidedDemo:true},
    {id:"demo-electro-control",title:"Электролиты · контрольная",mode:"control",questionOrder:["bank:Q00419","bank:Q00418"],due:"Без срока",targetType:"student",targetId:"s1",isGuidedDemo:true}
  ];
  let studentDemo={assignmentId:null,index:0,showTheory:false};
  const $=(selector,root=document)=>root.querySelector(selector);
  const esc=(v)=>String(v??"").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const chemDisplay=(value)=>esc(String(value??"")
    .replace(/SO42[–−-]/g,"SO₄²⁻").replace(/SO32[–−-]/g,"SO₃²⁻")
    .replace(/S2[–−-]/g,"S²⁻").replace(/Fe3\+/g,"Fe³⁺")
    .replace(/Cu2\+/g,"Cu²⁺").replace(/\bNa\+(?=\s|$|[,.])/g,"Na⁺")
    .replace(/(?<![A-Za-zА-Яа-я])(?:[A-Z][a-z]?\d*|\((?:[A-Z][a-z]?\d*)+\)\d*)+(?:\^\d*[+-])?(?![A-Za-zА-Яа-я])/g,
    token=>/[0-9^]/.test(token)?ChemUtils.formatFormula(token):token));
  const uid=(prefix)=>prefix+"-"+Math.random().toString(36).slice(2,9);
  const countNoun=(n,one,few,many)=>{
    const lastTwo=n%100,last=n%10;
    return lastTwo>=11&&lastTwo<=14?many:last===1?one:last>=2&&last<=4?few:many;
  };
  const countLabel=(n,one,few,many)=>n+" "+countNoun(n,one,few,many);
  const byId=(list,id)=>list.find(x=>x.id===id);
  const questionByKey=(key)=>{
    const divider=key.indexOf(":");
    if(divider<0)return null;
    const type=key.slice(0,divider),id=key.slice(divider+1);
    const q=type==="bank"?byId(approvedBank,id):type==="own"?byId(state.ownQuestions,id):null;
    return q?{...q,type,key}:null;
  };
  const assignmentForDemo=(id)=>byId(state.assignments,id)||byId(guidedDemoAssignments,id)||byId(state.studentPracticeSessions||[],id);
  const assignmentQuestions=(a)=>{
    if(!a)return [];
    const order=a.questionOrder||byId(state.tests,a.testId)?.questionOrder||[];
    return order.map(questionByKey).filter(Boolean);
  };
  const demoAttempt=(id)=>state.demoAttempts?.[id]||null;
  const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(state))}catch(_){}};
  const className=(id)=>byId(state.classes,id)?.name??"Класс";
  const studentName=(id)=>byId(state.students,id)?.name??"Ученик";
  const testName=(id)=>byId(state.tests,id)?.title??"Тест";
  const targetName=(a)=>a.targetType==="class"?className(a.targetId):studentName(a.targetId);
  const isReviewable=(a)=>a.mode==="control"&&a.completed>0&&!a.published;
  const assignedMode=(m)=>m==="control"?"Контрольная":"Тренировка";
  const initials=(s)=>String(s||"?").split(" ").map(x=>x.charAt(0)).join("").slice(0,2).toUpperCase();
  const statusBadge=(s)=>s==="approved"?'<span class="chip green">Принято экспертом</span>':s==="review"?'<span class="chip amber">На проверке</span>':'<span class="chip gray">Черновик</span>';
  function toast(message,detail="Действие выполнено в демонстрационном режиме"){
    const root=$("#toast-root");root.innerHTML='<div class="toast">'+esc(message)+'<small>'+esc(detail)+'</small></div>';
    clearTimeout(toast.timer);toast.timer=setTimeout(()=>root.innerHTML="",3800);
  }
  function pageHeading(kicker,title,subtitle,actions=""){
    return '<div class="page-heading"><div><div class="eyebrow">'+esc(kicker)+'</div><h1>'+esc(title)+'</h1><p>'+subtitle+'</p></div>'+(actions?'<div class="heading-actions">'+actions+'</div>':"")+'</div>';
  }
  function button(action,label,kind="btn-primary",attrs=""){
    return '<button type="button" class="btn '+kind+'" data-action="'+action+'" '+attrs+'>'+label+'</button>';
  }
  function stat(title,value,foot,iconName,color){
    return '<div class="stat-card"><div class="stat-head"><span>'+title+'</span><span class="stat-icon '+color+'">'+icon(iconName)+'</span></div><div class="stat-value">'+value+'</div><div class="stat-foot">'+foot+'</div></div>';
  }
  function privacyNotice(){
    return '<div class="notice">'+icon("lock")+'<div><strong>Личная статистика ученика закрыта.</strong><br>Вы видите только назначенные вами работы. Статистику самостоятельных тренировок ученик может открыть вам отдельно и в любой момент закрыть снова.</div></div>';
  }
  function assignmentProgress(a){
    const pct=a.total?Math.round(a.completed/a.total*100):0;
    return '<div class="assignment-row"><div class="assignment-main"><strong>'+esc(testName(a.testId))+'</strong><div class="assignment-meta"><span>'+esc(targetName(a))+'</span><span>'+assignedMode(a.mode)+'</span><span>До '+esc(a.due.toLowerCase())+'</span></div></div><div class="assignment-progress">'+a.completed+' из '+a.total+'<div class="progress-track"><div class="progress-fill '+(pct===100?"green":"")+'" style="width:'+pct+'%"></div></div></div></div>';
  }
  function renderOverview(){
    const last=state.assignments.slice(0,3);
    const total=state.students.length;
    return pageHeading("ПРЕПОДАВАТЕЛЬСКАЯ ПАНЕЛЬ","Кабинет преподавателя","Классы, задания и результаты — в одном месте. Личные тренировки учеников остаются приватными.",
      button("create-test",icon("plus")+" Собрать тест") + button("assign-any",icon("send")+" Назначить работу","btn")+button("open-student-home","Кабинет ученика","btn-subtle"))
    +'<div class="stats-grid">'+
      stat("Мои классы",state.classes.length,"Активные учебные группы","classes","")+
      stat("Ученики",total, state.students.filter(s=>s.type==="individual").length+" занимаются индивидуально","students","blue")+
      stat("Сохранённые тесты",state.tests.length,"Можно назначать повторно","tests","green")+
      stat("Запросы на вход",state.requests.length,"Нужны подтверждения","bell","orange")+
    '</div><div class="two-col"><section class="panel"><div class="panel-header"><div><div class="panel-title">Назначенные работы</div><div class="panel-sub">Результаты видит только преподаватель, выдавший работу</div></div><button class="text-link" data-view="assignments">Все работы →</button></div>'+
    (last.length?last.map(assignmentProgress).join(""):'<div class="empty-state">Пока нет назначенных работ</div>')+
    '</section><section class="panel"><div class="panel-header"><div><div class="panel-title">Быстрые действия</div><div class="panel-sub">Чем хотите заняться?</div></div></div>'+
    '<div class="quick-grid">'+
    '<button class="quick-action" data-action="create-class"><span class="mini-icon">'+icon("classes")+'</span><span><strong>Новый класс</strong><small>Соберите учеников в группу</small></span></button>'+
    '<button class="quick-action" data-action="invite-individual"><span class="mini-icon">'+icon("students")+'</span><span><strong>Ученик репетитора</strong><small>Без создания класса</small></span></button>'+
    '<button class="quick-action" data-action="create-test"><span class="mini-icon">'+icon("tests")+'</span><span><strong>Собрать тест</strong><small>Из проверенной базы</small></span></button>'+
    '<button class="quick-action" data-view="results"><span class="mini-icon">'+icon("results")+'</span><span><strong>Проверить работы</strong><small>Ответы и ошибки</small></span></button>'+
    '</div>'+
    (state.requests.length?'<div class="notice notice-green">'+icon("shield")+'<div><strong>'+state.requests.length+' запрос на присоединение.</strong><br>Новый ученик попадёт к вам только после подтверждения. <button class="text-link" data-view="students">Посмотреть →</button></div></div>':privacyNotice())+
    '</section></div>'+
    '<section class="insight-card"><div><h3>У каждого ученика — свой путь</h3><p>Принадлежность к классу не открывает одноклассникам оценки и ошибки. Друзья могут делиться только выбранными достижениями и только по взаимному согласию.</p></div><div class="insight-graphic" aria-hidden="true"><span style="height:31%"></span><span style="height:54%"></span><span style="height:43%"></span><span style="height:72%"></span><span style="height:88%"></span></div></section>';
  }
  function renderClasses(){
    let cards=state.classes.map(c=>{
      const members=state.students.filter(s=>s.classId===c.id);
      const pending=state.requests.filter(r=>r.classId===c.id).length;
      return '<article class="item-card"><div class="card-top"><div><h3>'+esc(c.name)+'</h3><p>Виртуальный класс · присоединение с подтверждением</p></div><span class="chip">'+members.length+' учен.</span></div>'+
      '<div class="card-divider"></div><div class="kicker">УЧАСТНИКИ</div><div class="member-row">'+
      (members.length?members.map(s=>'<span class="member-avatar" title="'+esc(s.name)+'">'+esc(initials(s.name))+'</span>').join(""):'<span class="subtle-note">Пока нет учеников</span>')+
      '</div><div class="card-metrics" style="margin-top:16px"><span><strong>'+pending+'</strong> ожидают решения</span><span>Код: <strong>'+esc(c.code)+'</strong></span></div>'+
      '<div class="card-actions">'+button("view-class","Участники","btn", 'data-id="'+c.id+'"')+button("invite-class",icon("plus")+" Пригласить","btn-subtle", 'data-id="'+c.id+'"')+'</div></article>';
    }).join("");
    return pageHeading("ОРГАНИЗАЦИЯ ОБУЧЕНИЯ","Мои классы","Создавайте столько классов, сколько нужно. Каждый новый участник присоединяется только после вашего подтверждения.",button("create-class",icon("plus")+" Создать класс"))+
    '<div class="card-grid">'+cards+'</div><div style="margin-top:20px">'+privacyNotice()+'</div>';
  }
  function renderStudents(){
    const filtered=studentFilter==="individual"?state.students.filter(s=>s.type==="individual"):
      studentFilter==="pending"?[]:state.students;
    const filters=[["all","Все ученики"],["individual","Индивидуальные"],["pending","Ожидают подтверждения"]];
    let body=studentFilter==="pending"?
      (state.requests.length?'<div class="people-list">'+state.requests.map(r=>'<div class="person-row"><span class="avatar">'+esc(initials(r.name))+'</span><div class="person-main"><strong>'+esc(r.name)+'</strong><small>'+(r.type==="class"?"Запрос в "+esc(className(r.classId)):"Индивидуальное занятие")+' · ожидает подтверждения</small></div>'+button("approve-request",icon("check")+" Подтвердить","btn-primary",'data-id="'+r.id+'"')+button("reject-request","Отклонить","btn",'data-id="'+r.id+'"')+'</div>').join("")+'</div>':'<div class="empty-state"><strong>Новых запросов пока нет</strong>Пригласите ученика по коду или ссылке.</div>'):
      (filtered.length?'<div class="people-list">'+filtered.map(s=>'<div class="person-row"><span class="avatar">'+esc(initials(s.name))+'</span><div class="person-main"><strong>'+esc(s.name)+'</strong><small>'+(s.type==="individual"?"Индивидуальный ученик":"Класс: "+esc(className(s.classId)))+' · самостоятельная статистика закрыта</small></div><span class="chip gray">Связан с учителем</span>'+button("assign-student","Назначить тест","btn-subtle",'data-id="'+s.id+'"')+'</div>').join("")+'</div>':'<div class="empty-state">Пока нет учеников</div>');
    return pageHeading("УЧАЩИЕСЯ","Ученики","Отдельные списки для классов и индивидуальных занятий. Одноклассники не видят результаты друг друга.",button("invite-individual",icon("plus")+" Индивидуальное приглашение"))+
      '<div class="filter-row">'+filters.map(([id,t])=>'<button class="filter-btn '+(studentFilter===id?"active":"")+'" data-action="student-filter" data-id="'+id+'">'+t+(id==="pending"&&state.requests.length?" · "+state.requests.length:"")+'</button>').join("")+'</div>'+body+
      '<div style="margin-top:19px">'+privacyNotice()+'</div>';
  }
  function renderTests(){
    const testSource=(t)=>t.source==="own"?"Мои задания":t.source==="mixed"?"База + мои":"Проверенная база";
    const cards=state.tests.map(t=>
      '<article class="item-card"><div class="card-top"><div><div class="kicker">'+esc(t.topic)+'</div><h3>'+esc(t.title)+'</h3><p>Обновлён: '+esc(t.edited)+'</p></div><span class="chip '+(t.source==="own"||t.source==="mixed"?"amber":"green")+'">'+testSource(t)+'</span></div>'+
      '<div class="card-divider"></div><div class="card-metrics"><span><strong>'+t.questions+'</strong> '+countNoun(t.questions,"задание","задания","заданий")+'</span><span><strong>'+state.assignments.filter(a=>a.testId===t.id).length+'</strong> '+countNoun(state.assignments.filter(a=>a.testId===t.id).length,"назначение","назначения","назначений")+'</span></div>'+
      '<div class="card-actions">'+button("assign-test",icon("send")+" Назначить","btn-primary",'data-id="'+t.id+'"')+button("inspect-test","Открыть","btn",'data-id="'+t.id+'"')+button("copy-test","Дублировать","btn",'data-id="'+t.id+'"')+'</div></article>'
    ).join("");
    return pageHeading("БИБЛИОТЕКА ТЕСТОВ","Сохранённые тесты","Собрали один раз — назначайте много раз. Исходный тест не меняется при перемешивании вопросов и ответов.",button("create-test",icon("plus")+" Собрать новый тест"))+
      '<div class="card-grid">'+cards+'</div><div class="notice" style="margin-top:20px">'+icon("book")+'<div><strong>Как собрать свою работу?</strong><br>Нажмите «Собрать новый тест», выберите конкретные вопросы из проверенной базы и добавьте задания из раздела «Мои задания». Можно посмотреть условие, ответ и разбор, изменить порядок и увидеть работу глазами ученика. Авторские задания остаются личными.</div></div>';
  }
  function reviewBadge(status){
    if(status==="Экспертно утверждено"||status==="Авторская редакция · утверждено")return "green";
    if(status==="Нужна проверка условия")return "amber";
    if(status==="Требует проверки опыта")return "blue";
    return "amber";
  }
  function reviewFiltered(){
    if(!reviewCatalog)return [];
    const query=reviewSearch.trim().toLocaleLowerCase("ru");
    return reviewCatalog.questions.filter(q=>
      (reviewExam==="all"||q.exam===reviewExam)&&
      (reviewStatus==="all"||reviewStatus==="pilot"&&pilotByCode.has(q.code)||
        reviewStatus==="pilot_approved"&&pilotDecisions()[q.code]==="approved"||
        reviewStatus==="ready"&&q.answer&&!q.teacherApproved||
        reviewStatus==="approved"&&q.teacherApproved||
        reviewStatus==="auto"&&q.autoGradingReady||
        reviewStatus==="manual"&&q.teacherApproved&&!q.autoGradingReady||
        reviewStatus==="missing"&&!q.answer||reviewStatus==="issues"&&q.issues.some(x=>x!=="Ключ не утверждён преподавателем")||
        reviewStatus===q.status)&&
      (!query||[q.id,q.code,q.topic,q.body,q.source].some(s=>String(s||"").toLocaleLowerCase("ru").includes(query)))
    );
  }
  function reviewListMarkup(){
    const filtered=reviewFiltered(),visible=filtered.slice(0,reviewShown);
    const cards=visible.map(q=>{
      const candidate=pilotByCode.get(q.code),decision=pilotDecisions()[q.code]||"";
      const pilotMarkup=candidate?'<div class="pilot-review-actions"><div><strong>Новая очередь для пилота</strong><p>'+esc(candidate.verification)+' · '+esc(candidate.reviewNote)+'</p><small>'+(decision==="approved"?'Отмечено вами для локального тестирования':decision==="hold"?'Отложено для дополнительной проверки':'Ожидает решения преподавателя')+'</small></div><div class="pilot-review-buttons">'+
        button("pilot-approve",decision==="approved"?'✓ Допущено локально':'Утвердить для пилота',decision==="approved"?'btn-subtle':'btn-primary','data-code="'+esc(q.code)+'" '+(decision==="approved"?'disabled':''))+
        button("pilot-hold","Отложить","btn-subtle",'data-code="'+esc(q.code)+'" '+(decision==="hold"?'disabled':''))+'</div></div>':'';
      return '<details class="review-question"><summary><span class="review-question-heading"><strong>'+esc(q.code||q.id)+'</strong><span>№ '+esc(q.exam)+' · '+esc(candidate?.topic||q.topic)+'</span><small>'+esc(q.source)+'</small></span><span class="chip '+(decision==="approved"?'green':reviewBadge(q.status))+'">'+esc(decision==="approved"?'Локальный допуск · пилот':decision==="hold"?'Отложено':candidate?'Очередь на пилот':q.status)+'</span></summary><div class="review-question-detail"><div class="review-question-body">'+chemDisplay(q.body)+'</div>'+
      (q.answer?'<div class="review-key"><span>Ключ в исходной таблице'+(q.calculationCheck==="Совпадает"?' · расчёт независимо пересчитан':'')+'</span><strong>'+esc(q.answer)+'</strong></div>':'<div class="review-no-key">Ключ отсутствует. Автоматическая проверка этого задания недоступна.</div>')+
      (q.explanation?'<div class="review-explanation"><strong>Самостоятельное решение (не официальный ключ)</strong><p>'+chemDisplay(q.explanation)+'</p></div>':'')+
      '<div class="review-issues"><strong>Результат технической проверки</strong>'+(q.issues.length?'<ul>'+q.issues.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>':'<p>Структурных замечаний не обнаружено. Химическая достоверность требует отдельной проверки.</p>')+'</div>'+pilotMarkup+'<p class="review-id">Запись '+esc(q.id)+' · '+esc(q.source)+'</p></div></details>';
    }).join("");
    return '<p class="review-found">Найдено '+filtered.length+' · показано '+visible.length+'</p>'+ (cards||'<div class="empty-state">По выбранным условиям заданий нет.</div>')+
      (filtered.length>visible.length?button("review-show-more","Показать ещё 30 заданий","btn-subtle"):'');
  }
  function updateReviewList(){const root=$("#review-list");if(root)root.innerHTML=reviewListMarkup()}
  function renderBankReview(){
    if(!reviewCatalog)return pageHeading("ПОДГОТОВКА БАЗЫ","Проверка заданий","Сверяем исходные материалы пакетно и не публикуем неподтверждённые ответы.")+
      '<section class="panel"><div class="empty-state">'+(reviewFailure?"Не удалось открыть каталог: "+esc(reviewFailure):"Загружаем исходный каталог заданий…")+'</div></section>';
    const c=reviewCatalog;
    const exams=Object.keys(c.byExam).sort((a,b)=>(Number(a)||99)-(Number(b)||99));
    const examOptions='<option value="all">Все номера ОГЭ</option>'+exams.map(v=>'<option value="'+esc(v)+'" '+(v===reviewExam?'selected':'')+'>№ '+esc(v)+' · '+c.byExam[v]+'</option>').join('');
    const statuses=[["pilot","Новая очередь для пилота · "+pilotCandidates.length],["pilot_approved","Мои локальные допуски"],["all","Все задания"],["ready","С ответом — на экспертизу"],["approved","Утверждены преподавателем"],["auto","Готовы для автотренировки"],["manual","Утверждены, требуют ручной проверки"],["missing","Нет ответа"],["issues","Замечания по условию"],...Object.keys(c.byStatus).map(k=>[k,k])];
    return pageHeading("ПОДГОТОВКА БАЗЫ","База заданий · контроль качества","Исходный материал не является автоматически одобренным банком. Здесь виден результат структурной проверки всех кандидатов.")+
      '<div class="stats-grid review-stats">'+
      stat("Активных заданий",c.total,"Из реестра ОГЭ","tests","")+
      stat("Утверждено экспертом",c.teacherApproved,"Включая авторские редакции","shield","green")+
      stat("Автопроверка готова",c.autoReady,"Новые вопросы для учеников","book","blue")+
      stat("Ещё на экспертизе",c.total-c.teacherApproved,"Не добавлены в тренировки","clock","orange")+
      '</div><div class="notice review-safety">'+icon("shield")+'<div><strong>Расширение каталога:</strong> '+pilotCandidates.length+' заданий отобраны в очередь для быстрой экспертизы, из них '+pilotCandidates.filter(q=>q.tier==="external_match").length+' со совпавшими внешними ключами. '+
      'В этом браузере вы подтвердили '+Object.values(pilotDecisions()).filter(x=>x==="approved").length+'. Утверждение пополняет локальный демонстрационный тренажёр, но НЕ обновляет сайт для учеников. Для общей публикации потребуется перенести решения в исходную базу и выпустить новую версию. '+
      (c.total-c.teacherApproved)+' записей в исходном реестре ожидают решения преподавателя.</div></div>'+
      '<div class="review-queue-toolbar">'+button("review-filter-pilot","Проверить новую подборку","btn-primary")+button("pilot-export","Скачать мои решения","btn-subtle")+'</div>'+
      '<section class="panel review-panel"><div class="review-filter-grid"><div class="field"><label for="review-status">Что показать</label><select id="review-status">'+statuses.map(([v,label])=>'<option value="'+esc(v)+'" '+(reviewStatus===v?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></div><div class="field"><label for="review-exam">Номер задания</label><select id="review-exam">'+examOptions+'</select></div><div class="field review-search-field"><label for="review-search">Код, тема или текст вопроса</label><input id="review-search" type="search" value="'+esc(reviewSearch)+'" placeholder="Например: диссоциация, Q00422"></div></div><div id="review-list">'+reviewListMarkup()+'</div></section>';
  }
  function renderAssignments(){
    let rows=state.assignments.map(a=>{
      const pct=a.total?Math.round(100*a.completed/a.total):0;
      const attempt=demoAttempt(a.id);
      const preview=assignmentQuestions(a).length?button("open-student-demo","Открыть как ученик","btn-mini btn-subtle",'data-id="'+a.id+'"'):'<small class="assigned-preview-note">Это старый демонстрационный тест без привязанных вопросов. Для просмотра соберите новый из каталога.</small>';
      const demoResult=attempt?.completed?'<div class="assigned-demo-status">Демо-прохождение завершено'+(a.mode==="control"&&!attempt.published?' · ответ закрыт':'')+'</div>':'';
      const publishDemo=a.mode==="control"&&attempt?.completed&&!attempt.published?button("publish-student-demo","Открыть демо-результат","btn-mini btn-subtle",'data-id="'+a.id+'"'):'';
      return '<div class="table-line"><div><span class="table-mobile-label">Работа</span><strong>'+esc(testName(a.testId))+'</strong><small>Назначено '+esc(a.created)+'</small>'+preview+demoResult+'</div><div><span class="table-mobile-label">Кому</span>'+esc(targetName(a))+'</div><div><span class="table-mobile-label">Режим</span><span class="chip '+(a.mode==="control"?"amber":"green")+'">'+assignedMode(a.mode)+'</span></div><div><span class="table-mobile-label">Сдано</span><strong>'+a.completed+' / '+a.total+'</strong><div class="progress-track" style="margin-top:8px"><div class="progress-fill" style="width:'+pct+'%"></div></div></div><div><span class="table-mobile-label">Результаты</span>'+(a.mode==="control"?(a.published?'<span class="chip green">Опубликованы</span>':button("publish-assignment","Опубликовать","btn-mini btn-primary",'data-id="'+a.id+'" '+(!a.completed?"disabled":""))):'<span class="chip gray">Мгновенная проверка</span>')+publishDemo+'</div></div>';
    }).join("");
    const guided='<section class="student-guided-panel"><div><span class="student-guided-eyebrow">ПРОВЕРКА СЦЕНАРИЯ</span><h2>Попробуйте тест глазами ученика</h2><p>Теперь доступен и личный кабинет ученика: ежедневные тренировки, статистика и повторения. Все прохождения демонстрационные.</p>'+button("open-student-home","Открыть кабинет ученика","btn-subtle")+'</div><div class="student-guided-actions">'+guidedDemoAssignments.map(a=>{
      const attempt=demoAttempt(a.id);
      const status=attempt?.completed?(a.mode==="control"?(attempt.published?" · результат открыт":" · ожидает публикации"):" · завершена"):"";
      const questionCount=assignmentQuestions(a).length;
      return '<div class="student-guided-choice"><strong>'+esc(a.title)+'</strong><small>'+countLabel(questionCount,'вопрос','вопроса','вопросов')+status+'</small>'+button("open-student-demo",a.mode==="control"?"Пройти контрольную":"Пройти тренировку","btn-primary",'data-id="'+a.id+'"')+
        (a.mode==="control"&&attempt?.completed&&!attempt.published?button("publish-student-demo","Опубликовать демо-результат","btn-subtle",'data-id="'+a.id+'"'):'')+'</div>';
    }).join("")+'</div></section>';
    return pageHeading("НАЗНАЧЕНИЯ","Назначенные работы","Отправляйте сохранённые тесты целому классу или конкретному ученику. Для контрольных вы выбираете момент публикации результатов.",button("assign-any",icon("plus")+" Назначить тест"))+
      guided+
      '<section class="list-panel"><div class="table-head"><div>Работа</div><div>Кому</div><div>Режим</div><div>Выполнение</div><div>Публикация</div></div>'+rows+'</section>'+
      '<div class="notice notice-green" style="margin-top:19px">'+icon("shield")+'<div><strong>В назначенных работах реклама не появляется.</strong><br>Контрольная не раскрывает баллы и ответы ученику до решения преподавателя опубликовать результаты.</div></div>';
  }
  function renderResults(){
    const assignments=selectedResults==="all"?state.assignments:state.assignments.filter(a=>a.id===selectedResults);
    const completedDemos=Object.entries(state.demoAttempts||{}).filter(([id,a])=>a.completed&&(selectedResults==="all"||selectedResults===id));
    const demoReview=completedDemos.length?'<section class="student-teacher-results"><div class="panel-title">Проверка ученического сценария</div><p>Эти ответы введены в демонстрации. Они не относятся к настоящим ученикам и не входят в статистику классов.</p>'+completedDemos.map(([id,attempt])=>{
      const a=assignmentForDemo(id),questions=assignmentQuestions(a);if(!a)return '';
      return '<details><summary><strong>'+esc(a.title||testName(a.testId))+'</strong><span>'+attempt.marks.filter(x=>x===true).length+' верно · '+(a.mode==="control"?(attempt.published?'результат открыт':'ожидает публикации'):'тренировка')+'</span></summary><div class="student-teacher-answer-list">'+questions.map((q,i)=>'<div><strong>Вопрос '+(i+1)+' · '+esc(q.code||q.topic)+'</strong><p>Ответ: '+chemDisplay(attempt.answers[i]||'—')+'</p><p>Ключ: '+chemDisplay(q.answer||'—')+'</p></div>').join('')+'</div>'+
      (a.mode==="control"&&!attempt.published?button("publish-student-demo","Опубликовать демо-результат","btn-primary",'data-id="'+id+'"'):'')+'</details>';
    }).join('')+'</section>':'';
    const records=assignments.map(a=>{
      const completed=a.completed;
      const fakeScore=a.mode==="practice"?"82%":"—";
      return '<div class="table-line"><div><span class="table-mobile-label">Тест</span><strong>'+esc(testName(a.testId))+'</strong><small>Обобщение только ваших назначений</small></div><div><span class="table-mobile-label">Ученики</span>'+esc(targetName(a))+'</div><div><span class="table-mobile-label">Сдано</span>'+completed+' / '+a.total+'</div><div><span class="table-mobile-label">Пример среднего</span>'+fakeScore+'</div><div><span class="table-mobile-label">Доступ ученику</span><span class="chip '+(a.published?"green":"amber")+'">'+(a.published?"Открыт":"Закрыт")+'</span></div></div>';
    }).join("");
    return pageHeading("ПРОВЕРКА И АНАЛИТИКА","Результаты работ","Здесь доступны только тесты, которые вы назначили. Проценты в макете условные — это не настоящие достижения учеников.")+
      '<div class="panel" style="margin-bottom:18px"><div class="panel-header"><div><div class="panel-title">Выберите назначение</div><div class="panel-sub">Результаты остаются закрытыми для одноклассников</div></div></div>'+
      '<div class="field" style="margin:0"><select id="result-assignment-filter"><option value="all">Все мои работы</option>'+state.assignments.map(a=>'<option value="'+a.id+'" '+(selectedResults===a.id?"selected":"")+'>'+esc(testName(a.testId))+' — '+esc(targetName(a))+'</option>').join("")+'</select></div></div>'+
      '<section class="list-panel"><div class="table-head"><div>Тест</div><div>Кому</div><div>Сдано</div><div>Средний результат</div><div>Доступ ученику</div></div>'+records+'</section>'+
      '<div class="two-col" style="margin-top:19px"><div class="panel"><div class="panel-title">Какие темы требуют внимания?</div><div class="panel-sub">Демонстрационный пример сводки по назначенным работам</div>'+
      '<div style="display:grid;gap:18px;margin-top:26px">'+
      [['Ионные уравнения',57],['Электролиты',78],['Химический эксперимент',69]].map(([n,p])=>'<div><div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;margin-bottom:9px"><span>'+n+'</span><span>'+p+'%</span></div><div class="progress-track"><div class="progress-fill '+(p>=70?"green":"")+'" style="width:'+p+'%"></div></div></div>').join("")+
      '</div></div><div class="panel">'+privacyNotice()+'<p class="subtle-note" style="margin:16px 0 0">Чтобы увидеть самостоятельную статистику конкретного ученика, нужно его отдельное отзываемое разрешение. Права друзей и одноклассников на эту статистику не распространяются.</p></div></div>'+demoReview;
  }
  function renderContributions(){
    const proposed=state.submissions.length;
    const accepted=state.submissions.filter(s=>s.status==="approved").length;
    return pageHeading("РАЗВИТИЕ ОБЩЕЙ БАЗЫ","Мой вклад в базу","Предлагать свои задания необязательно. В общую базу они попадут только с вашего разрешения и после экспертной проверки.",button("propose-question",icon("plus")+" Предложить задание"))+
      '<div class="split-cards" style="margin-bottom:18px"><div class="panel"><div class="panel-title">Отправлено на проверку</div><div class="count-highlight">'+proposed+'</div><div class="subtle-note">Только по вашему явному выбору</div></div><div class="panel"><div class="panel-title">Принято экспертами</div><div class="count-highlight green">'+accepted+'</div><div class="subtle-note">Доступны профессиональные достижения</div></div></div>'+
      '<div class="badge-showcase"><div class="badge-symbol">'+icon("trophy")+'</div><div style="flex:1"><h3>Автор заданий</h3><p>Профессиональное достижение за задания, принятые в общую базу после экспертной проверки.</p></div><span class="chip green">Получено</span></div>'+
      '<section class="panel" style="margin-top:18px"><div class="panel-header"><div><div class="panel-title">Приватность достижений</div><div class="panel-sub">По умолчанию достижения видны только вам</div></div></div>'+
      '<div class="toggle"><button type="button" role="switch" aria-checked="'+(state.publicAchievements?"true":"false")+'" aria-label="Публичный показ достижений" class="switch '+(state.publicAchievements?"on":"")+'" data-action="toggle-achievements"></button><div><strong style="font-size:12px">'+(state.publicAchievements?"Показ другим включён":"Показ другим выключен")+'</strong><small>Вы можете изменить решение в любой момент. Оценки учеников никогда не публикуются.</small></div></div></section>'+
      '<div class="panel" style="margin-top:18px"><div class="panel-header"><div><div class="panel-title">Предложенные задания</div><div class="panel-sub">Статусы экспертной проверки</div></div>'+button("add-own-question","Добавить своё задание","btn-subtle")+'</div><div class="submission-list">'+
      state.submissions.map(s=>'<div class="submission-row"><span class="submission-icon">'+icon("book")+'</span><div class="submission-info"><strong>'+esc(s.title)+'</strong><small>Авторская отправка · данные для демонстрации</small></div>'+statusBadge(s.status)+'</div>').join("")+
      '</div></div>'+
      '<div class="notice" style="margin-top:20px">'+icon("shield")+'<div><strong>Ваши обычные тесты остаются вашими.</strong><br>Мы видим только обезличенные метки тем для оценки пробелов в банке. Тексты заданий не используются для такой аналитики и не попадают в общую базу автоматически.</div></div>';
  }
  function studentAnswerMark(q,answer){
    if(q.type==="own"&&!questionChoices(q))return null;
    return window.OGE_ANSWER_UTILS.grade(q.answer,answer,q.answerMode||"auto");
  }
  const studentCabinet=window.OGE_STUDENT_CABINET;
  const studentViews=new Set(["student","student_home","student_assignments","student_stats","student_mistakes","student_theory"]);
  function studentAssignedWorks(){
    const candidates=[...guidedDemoAssignments,...state.assignments.filter(a=>a.targetType==="student"&&a.targetId==="s1"||a.targetType==="class"&&a.targetId==="cl-a")];
    return candidates.filter(a=>assignmentQuestions(a).length).map(a=>({
      id:a.id,title:a.title||testName(a.testId),mode:a.mode,count:assignmentQuestions(a).length,
      completed:Boolean(demoAttempt(a.id)?.completed)
    }));
  }
  function studentPageData(){return {
    approvedBank,progress:state.studentProgress||{},activity:state.studentActivity||[],
    assignments:studentAssignedWorks(),totalApproved:approvedBank.length,now:Date.now()
  }}
  function renderStudentTheoryPage(){
    const content='<div class="student-theory-wrap"><div class="student-theory-top"><span class="student-step-tag">История о веществах в воде</span><h2>От трёх стаканчиков до ионного уравнения</h2><p>Каждая мысль вытекает из предыдущей. Можно читать по одному небольшому шагу.</p></div>'+rioStoryMarkup()+
      '<details class="rio-story-original"><summary>Полный утверждённый материал</summary><article class="student-approved-theory">'+approvedLessonMarkup(window.OGE_APPROVED_RIO_THEORY||'Теория временно недоступна.')+'</article></details>'+
      '<div class="student-theory-bottom"><p>Хочешь проверить, что получилось понять?</p>'+button("student-start-daily","Потренироваться","btn-primary")+'</div></div>';
    return studentCabinet.shell("student_theory","Химия простыми словами","Без длинных лекций и резких переходов между темами.",content);
  }
  function renderStudentCabinet(){
    return currentView==="student_theory"?renderStudentTheoryPage():studentCabinet.render(currentView,studentPageData());
  }
  function openStudentPractice(kind="daily",onlyId=null,topic=null,line=null,recommendedIds=null){
    const eligible=approvedBank.filter(q=>Boolean(questionChoices({...q,type:"bank"}))||
      q.answerMode==="ordered"&&/^\d{2,5}$/.test(String(q.answer||"")));
    const canonical=t=>String(t||'').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');
    let pool=topic?eligible.filter(q=>canonical(q.topic)===canonical(topic)&&(!line||String(q.exam)===line)&&!['18','19'].includes(String(q.exam))):eligible;
    if(kind==="new"){const seen=new Set((state.studentActivity||[]).map(a=>a.questionId));pool=pool.filter(q=>!seen.has(q.id)&&!["18","19","20","21","22","23","24"].includes(String(q.exam)));}
    const selected=recommendedIds?recommendedIds.map(id=>pool.find(q=>q.id===id)).filter(Boolean):onlyId?pool.filter(q=>q.id===onlyId):studentCabinet.pickQuestions(pool,state.studentProgress||{},kind,Date.now(),5);
    if(!selected.length){toast(kind==="new"?"Новых заданий в доступной базе пока нет":"Пока нет вопросов для повторения",kind==="new"?"Можно закрепить уже изученное":"Попробуй ежедневную тренировку или вернись позже");return;}
    const titles={daily:"Ежедневная тренировка",mistakes:"Работа над ошибками",repeat:"Интервальное повторение",new:"Пора изучить новое"};
    const session={id:uid("practice"),title:kind==="new"&&topic?"Новые задания: "+topic:topic?"Закрепление: "+topic:onlyId?"Повторяем сложное задание":titles[kind]||titles.daily,
      mode:"practice",targetType:"student",targetId:"s1",questionOrder:selected.map(q=>"bank:"+q.id),
      originText:"Создано автоматически лично для тебя 💜",isStudentGenerated:true};
    if(!Array.isArray(state.studentPracticeSessions))state.studentPracticeSessions=[];
    state.studentPracticeSessions.unshift(session);save();startStudentDemo(session.id);
  }
  function recordStudentAnswer(attempt,question,index){
    if(!studentCabinet||!question||question.type!=="bank"||typeof attempt.marks[index]!=="boolean")return;
    if(attempt.statsRecorded?.[index])return;
    if(!state.studentProgress)state.studentProgress={};
    if(!state.studentActivity)state.studentActivity=[];
    studentCabinet.recordAnswer(state.studentProgress,state.studentActivity,question,attempt.marks[index]);
    if(studentDemo && assignmentForDemo(studentDemo.assignmentId)?.isStudentGenerated)window.EasyChemCloud?.recordPractice?.('oge',question,attempt.marks[index],attempt.answers?.[index]);
    if(!Array.isArray(attempt.statsRecorded))attempt.statsRecorded=[];
    attempt.statsRecorded[index]=true;
  }
  function startStudentDemo(id,restart=false){
    const assignment=assignmentForDemo(id);
    if(!assignment||!assignmentQuestions(assignment).length){
      toast("У этого теста пока нет доступных вопросов","Соберите новый тест из утверждённого каталога и назначьте его");
      return;
    }
    if(restart){
      if(!state.demoAttempts)state.demoAttempts={};
      delete state.demoAttempts[id];save();
    }
    closeModal();studentDemo={assignmentId:id,index:0,showTheory:false};navigate("student");
  }
  function studentBackButton(){return button("go-student-stats","К моей статистике","btn-subtle");}
  function studentIntro(showReturn=true){
    return '<div class="student-intro"><div class="student-intro-brand">'+icon("sparkle")+' Тренажёр ОГЭ · Химия</div>'+(showReturn?button("go-student-home","В кабинет ученика","btn-subtle"):'')+'</div>';
  }
  function questionChoices(q){
    if(q.answerMode==="ordered"||q.answerMode==="manual")return null;
    const expected=String(q.answer||"").replace(/\D/g,"");
    if(!expected||expected.length>5)return null;
    const lines=String(q.body||"").replace(/\r/g,"").split("\n");
    const first=lines.findIndex(line=>/^\s*1[.)](?:\s|$)/.test(line));
    if(first<0)return null;
    const items=[];
    for(const line of lines.slice(first)){
      const match=line.match(/^\s*(\d{1,2})[.)]\s*(.*)$/);
      if(match){items.push({number:match[1],text:match[2].trim()});continue}
      const text=line.trim();
      if(text&&items.length&&!/^(запишите|в ответе|укажите номера|ответ запишите)/i.test(text))items[items.length-1].text+=(items[items.length-1].text?" ":"")+text;
    }
    if(items.length<3||items.some((item,index)=>Number(item.number)!==index+1||!item.text))return null;
    return {stem:lines.slice(0,first).join(" ").trim(),items,required:expected.length};
  }
  function studentAnswerInput(q,answer){
    const choices=questionChoices(q);
    if(choices){
      const selected=String(answer||"").replace(/\D/g,"").split("").filter(Boolean);
      const options=choices.items.map(choice=>{
        const isSelected=selected.includes(choice.number);
        return '<button type="button" class="student-choice '+(isSelected?'selected':'')+'" data-action="student-toggle-option" data-value="'+choice.number+'" aria-pressed="'+String(isSelected)+'"><span class="student-choice-number">'+choice.number+'</span><span class="student-choice-text">'+chemDisplay(choice.text)+'</span><span class="student-choice-mark" aria-hidden="true">'+(isSelected?'✓':'')+'</span></button>';
      }).join("");
      return '<div class="student-answer-field student-choice-field"><label id="student-choices-label">Отметьте '+choices.required+' '+countNoun(choices.required,'вариант','варианта','вариантов')+' ответа</label><div class="student-choices" role="group" aria-labelledby="student-choices-label">'+options+'</div><input id="student-answer" type="hidden" value="'+esc(selected.join(""))+'"><p class="student-choice-count" aria-live="polite">Выбрано: '+selected.length+' из '+choices.required+'. Нажмите на вариант ещё раз, чтобы отменить выбор.</p></div>';
    }
    const numeric=q.type==="bank"&&/^\d[\d\s,;]*$/.test(String(q.answer||""));
    const ordered=q.answerMode==="ordered";
    return '<div class="student-answer-field"><label for="student-answer">Ваш ответ</label>'+
      (numeric?'<input id="student-answer" type="text" inputmode="numeric" data-ec-max-length="'+String(q.answer||"").replace(/\D/g,"").length+'" autocomplete="off" placeholder="'+(ordered?'Например, 231':'Например, 26')+'" value="'+esc(answer)+'" aria-describedby="student-answer-hint">':
      '<textarea id="student-answer" rows="3" data-chem-target placeholder="Введите ответ или уравнение реакции">'+esc(answer)+'</textarea>'+
      '<div class="student-chem-keys"><button type="button" data-action="chem-format" data-kind="sub" data-target="student-answer">₂ Индекс</button><button type="button" data-action="chem-format" data-kind="super" data-target="student-answer">²⁺ Заряд</button><button type="button" data-action="chem-insert" data-symbol="→" data-target="student-answer">→</button></div>')+
      '<p id="student-answer-hint">'+(ordered?'Запиши цифры по порядку: сначала для А, затем для Б и В. Порядок важен.':numeric?'Запишите номера выбранных ответов подряд.':'Можно вводить химические формулы с телефона.')+'</p></div>';
  }
  // Keep the complete exam question visible after checking an answer.
  // Approved task bodies and answer keys remain unchanged.
  function studentQuestionReview(q,showFeedback=false,given=""){
    const options=questionChoices(q);
    if(!showFeedback||!options)return chemDisplay(options&&!showFeedback?options.stem:q.body);
    const selected=String(given||"").replace(/\D/g,"").split("");
    const expected=String(q.answer||"").replace(/\D/g,"").split("");
    return '<div class="student-review-stem">'+chemDisplay(options.stem)+'</div>'+
      '<div class="student-review-options" role="list">'+options.items.map(item=>{
        const chosen=selected.includes(item.number),correct=expected.includes(item.number);
        return '<div class="student-review-option'+(chosen?' picked':'')+(correct?' correct':'')+'" role="listitem">'+
          '<span class="student-review-number">'+esc(item.number)+')</span>'+
          '<span class="student-review-text">'+chemDisplay(item.text)+'</span>'+
          '<span class="student-review-labels">'+
          (chosen?'<small class="student-review-picked">Твой выбор</small>':'')+
          (correct?'<small class="student-review-right">Верно</small>':'')+
          '</span></div>';
      }).join("")+'</div>';
  }
  function studentFeedback(q,attempt,i){
    const mark=attempt.marks[i];
    const heading=mark===true?'Верно!':mark===false?'Давай разберём ошибку':'Ответ записан';
    return '<section class="student-feedback '+(mark===true?'right':mark===false?'wrong':'manual')+'"><div class="student-feedback-icon">'+(mark===true?'✓':mark===false?'!':'•')+'</div><div><h3>'+heading+'</h3>'+
      (mark===null?'<p>Это авторский вопрос со свободным ответом. В прототипе он не оценивается автоматически.</p>':'')+
      window.EasyChemQuizUI.answerSummary(attempt.answers[i]||"—",q.answer||"Не указан",chemDisplay)+
      (q.explanation?'<div class="student-solution"><strong>Разбор по шагам</strong><p>'+chemDisplay(q.explanation)+'</p></div>':'<p>Для этого вопроса отдельный разбор ещё не добавлен.</p>')+
      (q.exam==="14"?button("open-rio-theory","Читать теорию по этому вопросу","btn-subtle"):'')+'</div></section>';
  }
  function studentCompletion(assignment,questions,attempt){
    const published=assignment.mode==="practice"||attempt.published||assignment.published;
    const checked=attempt.marks.filter(x=>x!==null).length;
    const correct=attempt.marks.filter(x=>x===true).length;
    const status=published?'Работа завершена':'Работа отправлена учителю';
    const details=published?'<section class="student-final-review"><h2>Разбор твоих ответов</h2>'+questions.map((q,i)=>{
      const mark=attempt.marks[i];
      return '<details><summary><span>Задание '+(i+1)+'</span><strong>'+(mark===true?'Верно':mark===false?'Есть ошибка':'Проверка учителем')+'</strong></summary><div><div class="student-review-original"><strong>Условие и варианты ответа</strong><div>'+studentQuestionReview(q,true,attempt.answers[i]||'')+'</div></div>'+window.EasyChemQuizUI.answerSummary(attempt.answers[i]||'—',q.answer||'—',chemDisplay)+(q.explanation?'<p>'+chemDisplay(q.explanation)+'</p>':'')+'</div></details>';
    }).join('')+'</section>':'';
    return studentIntro(false)+'<section class="student-finish"><div class="student-finish-symbol">'+(published?'✓':'✉')+'</div><span class="student-step-tag">'+assignedMode(assignment.mode)+'</span><h1>'+status+'</h1>'+
      '<p>'+(published?'Каждый маленький шаг ведёт тебя к большой цели. Посмотри, что уже получается, а что стоит повторить.':'Ответы сохранены. Пока преподаватель не опубликует результат, правильные ответы, баллы и разбор недоступны.')+'</p>'+
      (published?'<div class="student-finish-score"><strong>'+correct+' из '+checked+'</strong><span>автоматически проверенных заданий'+(checked<questions.length?' · остальные требуют учителя':'')+'</span></div>':'<div class="student-waiting">Ожидаем публикации преподавателя</div>')+
      '<div class="student-final-actions">'+studentBackButton()+button("go-student-home","На главную","btn-subtle")+(published?button("restart-student-demo","Пройти ещё раз","btn-primary"):'')+'</div></section>'+details+
      '<p class="student-demo-disclaimer">Это демонстрация интерфейса. Она не создаёт настоящую работу ученика и не изменяет его оценки.</p>';
  }
  function renderStudentMode(){
    const assignment=assignmentForDemo(studentDemo.assignmentId);
    if(!assignment)return studentIntro()+'<div class="student-finish"><h1>Выберите назначенную работу</h1><p>Откройте её из кабинета преподавателя.</p></div>';
    if(studentDemo.showTheory)return renderRioTheory();
    const questions=assignmentQuestions(assignment);
    const attempt=demoAttempt(assignment.id);
    if(attempt?.completed)return studentCompletion(assignment,questions,attempt);
    const index=Math.max(0,Math.min(studentDemo.index,questions.length-1));
    const q=questions[index];if(!q)return studentIntro()+'<p>Вопрос недоступен.</p>';
    const feedback=assignment.mode==="practice"&&Boolean(attempt?.revealed?.[index]);
    const answer=attempt?.answers?.[index]||"";
    const choices=questionChoices(q);
    const chosen=String(answer).replace(/\D/g,"").length;
    const submitDisabled=choices&&chosen!==choices.required?' disabled aria-disabled="true"':'';
    const progress=Math.round(100*(index+1)/questions.length);
    return studentIntro()+'<div class="student-lesson-layout"><section class="student-work-card"><div class="student-work-meta"><span class="student-step-tag">'+assignedMode(assignment.mode)+'</span><span>Задание '+(index+1)+' из '+questions.length+'</span></div>'+
      '<div class="student-work-progress" role="progressbar" aria-label="Прогресс выполнения" aria-valuenow="'+(index+1)+'" aria-valuemin="0" aria-valuemax="'+questions.length+'"><span style="width:'+progress+'%"></span></div>'+
      '<h1>'+esc(assignment.title||testName(assignment.testId))+'</h1><p class="student-motto">Каждый маленький шаг ведёт тебя к большой цели.</p>'+
      (assignment.originText?'<p class="student-personal-source">Источник: '+esc(assignment.originText)+'</p>':'')+
      '<div class="student-task-statement"><span>УСЛОВИЕ</span><div>'+studentQuestionReview(q,feedback,answer)+'</div></div>'+
      (feedback?studentFeedback(q,attempt,index):studentAnswerInput(q,answer))+
      '<div class="student-work-actions">'+(feedback?button("student-next-question",index===questions.length-1?'Завершить тренировку':'Следующее задание','btn-primary'):
      button("student-submit-answer",assignment.mode==="control"?(index===questions.length-1?'Отправить работу':'Сохранить и продолжить'):'Проверить ответ','btn-primary',submitDisabled))+'</div>'+
      (assignment.mode==="control"?'<p class="student-control-note">В контрольной правильные ответы и объяснения откроются только после публикации преподавателем. Рекламы здесь нет.</p>':
      '<p class="student-control-note">В тренировке разбор появляется сразу после ответа. Рекламы здесь нет.</p>')+'</section>'+
      '<aside class="student-work-side"><div class="student-side-card"><span>Твой маршрут</span><strong>'+questions.length+' '+countNoun(questions.length,'задание','задания','заданий')+'</strong><p>Решай в своём темпе. Важнее понять, чем угадать.</p></div><div class="student-side-card student-private"><span>Личные результаты</span><p>Одноклассники не увидят твои ответы или оценки. Делиться достижениями можно только по отдельному согласию.</p></div></aside></div>'+
      '<p class="student-demo-disclaimer">Демонстрационный экран внутри кабинета учителя. Настоящие результаты учеников здесь не используются.</p>';
  }
  function lessonInline(text){return esc(text).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');}
  function approvedLessonMarkup(raw){
    const lines=String(raw||"").split(/\r?\n/),parts=[];
    let kind="",buffer=[];
    function flush(){if(!buffer.length)return;parts.push(kind==="ul"?'<ul>'+buffer.map(x=>'<li>'+lessonInline(x)+'</li>').join('')+'</ul>':
      kind==="ol"?'<ol>'+buffer.map(x=>'<li>'+lessonInline(x)+'</li>').join('')+'</ol>':
      '<p>'+buffer.map(lessonInline).join('<br>')+'</p>');buffer=[];kind="";}
    for(const line of lines){
      const heading=line.match(/^(#{1,3})\s+(.+)$/),bullet=line.match(/^-\s+(.+)$/),number=line.match(/^\d+\.\s+(.+)$/);
      if(!line.trim()){flush();continue;}
      if(heading){flush();const level=Math.min(heading[1].length+1,4);parts.push('<h'+level+'>'+lessonInline(heading[2])+'</h'+level+'>');continue;}
      const next=bullet?"ul":number?"ol":"p";
      if(kind&&kind!==next)flush();kind=next;buffer.push(bullet?bullet[1]:number?number[1]:line);
    }
    flush();return parts.join('');
  }
  function beakerVisual(label,kind){
    const floating=kind==="ions"?'<circle cx="42" cy="69" r="10" fill="#c6ddfb"/><text x="42" y="73">Na⁺</text><circle cx="96" cy="82" r="10" fill="#e0d9ff"/><text x="96" y="86">Cl⁻</text><circle cx="65" cy="115" r="10" fill="#e0d9ff"/><text x="65" y="119">Cl⁻</text><circle cx="112" cy="120" r="10" fill="#c6ddfb"/><text x="112" y="124">Na⁺</text>':
      kind==="sugar"?'<circle cx="46" cy="80" r="12" fill="#ffd9be"/><circle cx="100" cy="108" r="12" fill="#ffd9be"/><circle cx="70" cy="128" r="12" fill="#ffd9be"/><text x="46" y="84">м</text><text x="100" y="112">м</text><text x="70" y="132">м</text>':
      '<circle cx="48" cy="147" r="8" fill="#c6af97"/><circle cx="63" cy="150" r="8" fill="#bd9e82"/><circle cx="80" cy="147" r="8" fill="#c6af97"/><circle cx="97" cy="150" r="8" fill="#bd9e82"/><circle cx="112" cy="147" r="8" fill="#c6af97"/>';
    return '<div class="student-cup"><svg role="img" aria-label="'+esc(label)+'" viewBox="0 0 160 175"><path d="M28 22 L28 146 Q28 159 42 159 H118 Q132 159 132 146 L132 22" fill="none" stroke="#8293ae" stroke-width="4" stroke-linecap="round"/><path d="M32 55 Q53 49 72 55 T128 55 L128 144 Q128 155 118 155 H42 Q32 155 32 144Z" fill="#e6f5fc"/><path d="M32 55 Q53 49 72 55 T128 55" fill="none" stroke="#98d1e7" stroke-width="2"/>'+floating+'</svg><strong>'+esc(label)+'</strong></div>';
  }
  function rioStoryBlock(block){
    if(block.type==="p")return '<p class="rio-story-thought">'+lessonInline(block.text)+'</p>';
    if(block.type==="takeaway")return '<div class="rio-story-takeaway"><span>САМОЕ ВАЖНОЕ</span><p>'+lessonInline(block.text)+'</p></div>';
    if(block.type==="answer")return '<div class="rio-story-answer">'+lessonInline(block.text)+'</div>';
    if(block.type==="equation")return '<div class="rio-story-equation"><span>'+esc(block.label)+'</span>'+block.text.split("\n").map(line=>'<div>'+chemDisplay(line)+'</div>').join("")+'</div>';
    if(block.type==="beakers")return '<div class="rio-story-beakers"><div class="student-cup-grid">'+beakerVisual('Песок — на дне','sediment')+beakerVisual('Сахар — молекулы','sugar')+beakerVisual('Соль — ионы','ions')+'</div></div>';
    if(block.type==="comparison")return '<div class="rio-story-comparison"><div><strong>'+esc(block.leftTitle)+'</strong><p>'+esc(block.leftText)+'</p></div><div><strong>'+esc(block.rightTitle)+'</strong><p>'+esc(block.rightText)+'</p></div></div>';
    return '';
  }
  function rioStoryMarkup(){
    const chapters=window.OGE_RIO_STORY||[];
    return '<div class="rio-story">'+chapters.map((chapter,index)=>'<section class="rio-story-chapter" aria-label="'+esc(chapter.title)+'"><div class="rio-story-chapter-head"><span>'+esc(chapter.step)+'</span><h2>'+esc(chapter.title)+'</h2></div><div class="rio-story-content">'+chapter.blocks.map(rioStoryBlock).join('')+'</div></section>'+(chapter.bridge?'<p class="rio-story-bridge">'+esc(chapter.bridge)+'</p>':'' )).join('')+'</div>';
  }
  function renderRioTheory(){
    return studentIntro()+'<section class="student-theory-wrap"><div class="student-theory-top"><span class="student-step-tag">Теория простыми словами</span><h1>История о трёх стаканчиках воды</h1><p>Пойдём по одной линии: от вещества в воде до решения ионного уравнения. Каждая следующая мысль вырастает из предыдущей.</p><div class="student-theory-buttons">'+button("close-rio-theory","Вернуться к заданию","btn-subtle")+button("reinforce-rio","Закрепить на примере","btn-primary")+'</div></div>'+
      rioStoryMarkup()+
      '<details class="rio-story-original"><summary>Исходный утверждённый полный материал и примеры</summary><p>Сохранили его без изменений — можно свериться с подробными объяснениями и всеми уравнениями.</p><article class="student-approved-theory">'+approvedLessonMarkup(window.OGE_APPROVED_RIO_THEORY||'Теория временно недоступна.')+'</article></details>'+
      '<div class="student-theory-bottom"><p>Прочитал? Теперь попробуй применить правило самостоятельно.</p>'+button("reinforce-rio","Закрепить на задании 47E570","btn-primary")+'</div></section>';
  }
  function render(){
    const main=$("#app-content");
    document.body.classList.toggle("student-mode",studentViews.has(currentView));
    const titles={overview:"Обзор",classes:"Мои классы",students:"Ученики",tests:"Сохранённые тесты",bank_review:"Проверка базы",assignments:"Назначенные работы",results:"Результаты",contributions:"Мой вклад",student:"Прохождение теста",student_home:"Кабинет ученика",student_assignments:"Задания учителя",student_stats:"Мой прогресс",student_mistakes:"Работа над ошибками",student_theory:"Теория"};
    $("#breadcrumb-title").textContent=titles[currentView]||"Обзор";
    $("#nav").innerHTML=navItems.map(n=>'<button type="button" class="nav-link '+(currentView===n.id?"active":"")+'" data-view="'+n.id+'" aria-current="'+(currentView===n.id?"page":"false")+'">'+icon(n.icon)+'<span>'+n.name+'</span>'+(n.id==="students"&&state.requests.length?'<span class="nav-count">'+state.requests.length+'</span>':"")+'</button>').join("");
    const renderers={overview:renderOverview,classes:renderClasses,students:renderStudents,tests:renderTests,bank_review:renderBankReview,assignments:renderAssignments,results:renderResults,contributions:renderContributions,student:renderStudentMode,student_home:renderStudentCabinet,student_assignments:renderStudentCabinet,student_stats:renderStudentCabinet,student_mistakes:renderStudentCabinet,student_theory:renderStudentCabinet};
    main.innerHTML=(renderers[currentView]||renderOverview)();
  }
  function navigate(view){
    currentView=view;document.body.classList.remove("sidebar-open");render();window.scrollTo({top:0,behavior:"smooth"});
    if(view==="bank_review"&&!reviewCatalog&&!reviewLoading&&!window.EASY_CHEM_PUBLIC_BUNDLE){
      reviewLoading=true;
      fetch("bank-review.json").then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.json()}).then(data=>{
        if(!Array.isArray(data.questions)||!data.total)throw new Error("Некорректный формат базы");
        reviewCatalog=data;reviewFailure="";
      }).catch(e=>{reviewFailure=e.message}).finally(()=>{reviewLoading=false;if(currentView==="bank_review")render()});
    }
  }
  function modal(title,subtitle,body,large=false){
    modalOpen=true;
    $("#modal-root").innerHTML='<div class="modal-backdrop" data-modal-backdrop><section class="modal '+(large?"large":"")+'" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="modal-head"><div><h2>'+esc(title)+'</h2><p>'+esc(subtitle)+'</p></div><button class="modal-close" data-action="close-modal" aria-label="Закрыть окно">×</button></div>'+body+'</section></div>';
    document.body.style.overflow="hidden";
    $(".modal input:not([type=checkbox]),.modal select,.modal textarea")?.focus();
  }
  function closeModal(){
    const returnToBuilder=editorReturnToTest&&Boolean($("#add-question-form"));
    editorReturnToTest=false;
    modalOpen=false;activeChemField=null;chemInputMode="normal";
    $("#modal-root").innerHTML="";document.body.style.overflow="";
    if(returnToBuilder)showCreateTest(pendingTestDraft);
  }
  function formActions(primary="Сохранить"){return '<div class="modal-actions">'+button("close-modal","Отмена","btn")+'<button type="submit" class="btn btn-primary">'+primary+'</button></div>';}
  function showCreateClass(){
    modal("Новый класс","Вы сможете пригласить учеников сразу после создания.",'<form id="create-class-form"><div class="field"><label for="class-name">Название класса</label><input id="class-name" name="name" placeholder="Например, 9В · Химия" required maxlength="70"></div><div class="select-note">Каждый ученик должен будет отправить запрос. Вы подтвердите его вручную.</div>'+formActions("Создать класс")+'</form>');
  }
  function showInviteClass(id){
    const c=byId(state.classes,id);
    if(!c)return;
    modal("Пригласить в класс",c.name,'<div class="field"><label>Код класса</label><input value="'+esc(c.code)+'" readonly id="invite-code"></div><div class="select-note">В настоящем приложении ученик вводит этот код или переходит по приглашению, а вы подтверждаете его заявку. Здесь используется демонстрационный код.</div><div class="modal-actions">'+button("simulate-request-class","Проверить сценарий входа","btn-subtle",'data-id="'+id+'"')+button("copy-invite","Скопировать код","btn-primary")+'</div>');
  }
  function showIndividualInvite(){
    modal("Индивидуальный ученик","Можно пригласить ученика без создания класса.",'<div class="field"><label>Личный код приглашения</label><input value="TUTOR-OGE-26" readonly id="invite-code"></div><div class="select-note">Подойдёт репетитору: ученик присоединится к вашему кабинету напрямую, после подтверждения. Участвовать в школьном классе для этого не требуется.</div><div class="modal-actions">'+button("simulate-request-individual","Проверить сценарий входа","btn-subtle")+button("copy-invite","Скопировать код","btn-primary")+'</div>');
  }
  function showViewClass(id){
    const c=byId(state.classes,id);
    if(!c)return;
    const ss=state.students.filter(s=>s.classId===id);
    modal(c.name,"Состав класса виден только вам — не самим одноклассникам.",'<div class="people-list">'+(ss.length?ss.map(s=>'<div class="person-row"><span class="avatar">'+esc(initials(s.name))+'</span><div class="person-main"><strong>'+esc(s.name)+'</strong><small>Личная статистика закрыта</small></div>'+button("assign-student","Тест","btn-mini btn-subtle",'data-id="'+s.id+'"')+'</div>').join(""):'<div class="empty-state">Класс пока пуст</div>')+'</div><div class="modal-actions">'+button("close-modal","Закрыть","btn")+button("invite-class","Пригласить ученика","btn-primary",'data-id="'+id+'"')+'</div>',true);
  }
  function captureTestDraft(){
    const form=$("#create-test-form");
    if(!form)return pendingTestDraft||{};
    return {
      title:$("#test-title").value,
      topic:$("#test-topic").value,
      bankQuestionIds:builderQuestionOrder.filter(k=>k.startsWith("bank:")).map(k=>k.slice(5)),
      ownQuestionIds:builderQuestionOrder.filter(k=>k.startsWith("own:")).map(k=>k.slice(4)),
      questionOrder:builderQuestionOrder.slice(),
      examFilter:$("#bank-exam-filter").value,
      bankSearch:$("#bank-search").value
    };
  }
  function bankCatalogCard(q){
    const key="bank:"+q.id;
    return '<article class="bank-catalog-item">'+
      '<label class="builder-question-choice bank-choice"><input type="checkbox" name="bankQuestionIds" value="'+esc(q.id)+'" '+(builderQuestionOrder.includes(key)?"checked":"")+'>'+
      '<span class="builder-question-info"><strong>№ '+esc(q.exam)+' · '+esc(q.code)+'</strong><small>'+chemDisplay(q.body.replace(/\s+/g," ").slice(0,165))+'</small></span></label>'+
      '<details class="bank-details"><summary>Посмотреть условие, ответ и разбор</summary>'+
      '<div class="bank-question-body">'+chemDisplay(q.body)+'</div>'+
      '<div class="bank-answer"><strong>Правильный ответ:</strong> '+esc(q.answer)+'</div>'+
      (q.explanation?'<div class="bank-solution"><strong>Разбор</strong><p>'+chemDisplay(q.explanation)+'</p></div>':'')+
      '<div class="bank-provenance">'+esc(q.provenance)+'</div></details></article>';
  }
  function renderBankCatalog(){
    const container=$("#bank-catalog");if(!container)return;
    const exam=$("#bank-exam-filter").value;
    const search=$("#bank-search").value.trim().toLocaleLowerCase("ru");
    const matching=approvedBank.filter(q=>(exam==="all"||q.exam===exam)&&
      (!search||(q.code+" "+q.topic+" "+q.body).toLocaleLowerCase("ru").includes(search)));
    container.innerHTML=matching.length?matching.map(bankCatalogCard).join(""):
      '<div class="builder-empty"><strong>По этому фильтру утверждённых заданий пока нет</strong><span>Выберите другой номер, измените поиск или добавьте свой вопрос.</span></div>';
    const count=$("#bank-match-count");if(count)count.textContent=countLabel(matching.length,"задание","задания","заданий");
  }
  function renderStudentPreview(){
    const container=$("#builder-student-preview");if(!container)return;
    container.hidden=!builderPreviewOpen;
    const toggle=$("#builder-preview-toggle");
    if(toggle){toggle.innerHTML=builderPreviewOpen?'Скрыть просмотр ученика':'Посмотреть глазами ученика';toggle.setAttribute("aria-expanded",String(builderPreviewOpen));}
    if(!builderPreviewOpen)return;
    container.innerHTML='<h4>Так увидит ученик</h4><p class="student-preview-note">Здесь показаны только условия. Правильные ответы и разборы скрыты.</p>'+
      builderQuestionOrder.map((key,i)=>{
        const q=questionByKey(key);if(!q)return "";
        return '<div class="student-preview-question"><span>Задание '+(i+1)+'</span><div class="bank-question-body">'+chemDisplay(q.body)+'</div></div>';
      }).join("");
  }
  function updateTestBuilderSummary(){
    const summary=$("#test-builder-summary");if(!summary)return;
    const bank=builderQuestionOrder.filter(k=>k.startsWith("bank:")).length;
    const own=builderQuestionOrder.length-bank;
    summary.textContent="Всего в тесте: "+builderQuestionOrder.length+" · Из проверенной базы: "+bank+" · Ваших заданий: "+own;
    const list=$("#builder-sequence");
    if(list)list.innerHTML=builderQuestionOrder.length?builderQuestionOrder.map((key,i)=>{
      const q=questionByKey(key);if(!q)return "";
      return '<div class="builder-sequence-row"><span class="sequence-number">'+(i+1)+'</span>'+
        '<div class="sequence-description"><strong>'+(q.type==="bank"?'№ '+esc(q.exam)+' · '+esc(q.code):'Моё задание · '+esc(q.topic))+'</strong>'+
        '<small>'+esc(q.body.replace(/\s+/g," ").slice(0,90))+'</small></div>'+
        '<div class="sequence-actions">'+
        '<button type="button" data-action="move-selected-up" data-key="'+esc(key)+'" aria-label="Поднять задание выше" '+(!i?'disabled':'')+'>↑</button>'+
        '<button type="button" data-action="move-selected-down" data-key="'+esc(key)+'" aria-label="Опустить задание ниже" '+(i===builderQuestionOrder.length-1?'disabled':'')+'>↓</button>'+
        '<button type="button" data-action="remove-selected" data-key="'+esc(key)+'" aria-label="Убрать задание из теста">×</button></div></div>';
    }).join(""):'<div class="builder-empty"><strong>Заданий пока нет</strong><span>Выберите вопросы из проверенной базы или своего личного банка.</span></div>';
    const button=$("#builder-preview-toggle");if(button)button.disabled=builderQuestionOrder.length===0;
    renderStudentPreview();
  }
  function showCreateTest(draft=null){
    const previous=draft||{title:"",topic:"Задание 14",bankQuestionIds:[],ownQuestionIds:[],questionOrder:[],examFilter:"all",bankSearch:""};
    const candidates=previous.questionOrder||[
      ...(previous.bankQuestionIds||[]).map(id=>"bank:"+id),
      ...(previous.ownQuestionIds||[]).map(id=>"own:"+id)
    ];
    builderQuestionOrder=[...new Set(candidates)].filter(key=>Boolean(questionByKey(key)));
    builderPreviewOpen=false;
    const selected=new Set(builderQuestionOrder);
    const ownList=state.ownQuestions.length?
      state.ownQuestions.map((q,index)=>
        '<label class="builder-question-choice"><input type="checkbox" name="ownQuestionIds" value="'+esc(q.id)+'" '+(selected.has("own:"+q.id)?"checked":"")+'>'+
        '<span class="builder-question-info"><strong>'+esc(q.topic)+' · Авторское задание '+(index+1)+'</strong><small>'+esc(q.body.slice(0,140))+'</small></span></label>'
      ).join(""):'<div class="builder-empty"><strong>У вас пока нет собственных заданий</strong><span>Можно написать первое прямо сейчас — оно автоматически добавится в этот тест.</span></div>';
    const html=[
      '<form id="create-test-form">',
      '<div class="field"><label for="test-title">Название теста</label><input id="test-title" name="title" placeholder="Например, Повторение: растворы" maxlength="90" required value="'+esc(previous.title||"")+'"></div>',
      '<div class="field"><label for="test-topic">Номер / тема</label><select id="test-topic" name="topic"><option>Задание 1</option><option>Задание 8</option><option>Задание 11</option><option>Задание 13</option><option>Задание 14</option><option>Задание 16</option><option>Задание 18</option><option>Смешанная тренировка</option></select></div>',
      '<section class="builder-source"><div class="builder-source-heading"><span class="builder-source-icon">'+icon("book")+'</span><div><strong>1. Задания из проверенной базы</strong><small>Выберите конкретные вопросы. В прототип подключены только экспертно утверждённые материалы.</small></div></div>',
      '<div class="bank-filters"><div class="field"><label for="bank-exam-filter">Номер ОГЭ</label><select id="bank-exam-filter"><option value="all">Все номера</option>'+[...new Set(approvedBank.map(q=>q.exam))].sort((a,b)=>Number(a)-Number(b)).map(n=>'<option value="'+esc(n)+'">№ '+esc(n)+'</option>').join("")+'</select></div>',
      '<div class="field"><label for="bank-search">Поиск по условию или коду</label><input id="bank-search" type="search" placeholder="Например, 47E570 или электролит" autocomplete="off"></div></div>',
      '<div class="bank-result-count" id="bank-match-count"></div><div class="bank-catalog" id="bank-catalog"></div></section>',
      '<section class="builder-source"><div class="builder-source-heading"><span class="builder-source-icon own">'+icon("tests")+'</span><div><strong>2. Мои задания</strong><small>Выберите свои вопросы или напишите новый</small></div></div>',
      '<div class="builder-question-list">'+ownList+'</div>',
      '<button class="btn btn-subtle builder-add-author" type="button" data-action="create-author-in-test">'+icon("plus")+' Написать своё задание</button>',
      '<div class="builder-private-note">'+icon("lock")+' Эти задания видите только вы и ученики, которым назначите тест. Они не отправляются в общую базу.</div></section>',
      '<section class="builder-source"><div class="builder-source-heading"><span class="builder-source-icon">'+icon("tests")+'</span><div><strong>3. Состав теста</strong><small>Меняйте порядок стрелками — это удобно и с телефона.</small></div></div>',
      '<div class="builder-sequence" id="builder-sequence"></div></section>',
      '<div class="builder-summary" id="test-builder-summary" aria-live="polite"></div>',
      '<button type="button" class="btn btn-subtle builder-student-preview-btn" id="builder-preview-toggle" data-action="toggle-student-preview" aria-expanded="false">Посмотреть глазами ученика</button>',
      '<div class="builder-student-preview" id="builder-student-preview" hidden></div>',
      formActions("Сохранить тест"),
      '</form>'
    ].join("");
    modal("Собрать тест","Можно сочетать задания из проверенной базы со своими авторскими вопросами.",html,true);
    $("#test-topic").value=previous.topic||"Задание 14";
    $("#bank-exam-filter").value=previous.examFilter||"all";
    $("#bank-search").value=previous.bankSearch||"";
    renderBankCatalog();
    updateTestBuilderSummary();
  }
  function recipientOptions(type,selected){
    const list=type==="class"?state.classes:state.students;
    return list.map(x=>'<option value="'+x.id+'" '+(selected===x.id?"selected":"")+'>'+esc(x.name)+(type==="student"&&x.type==="individual"?" · индивидуальный":"")+'</option>').join("");
  }
  function showAssign(testId=null,studentId=null){
    if(!state.tests.length){toast("Сначала создайте тест");return}
    const t=byId(state.tests,testId)||state.tests[0];
    const targetType=studentId?"student":"class";
    modal("Назначить тест","Выберите получателя и режим проверки.",'<form id="assign-form"><div class="field"><label for="assignment-test">Сохранённый тест</label><select id="assignment-test" name="testId">'+state.tests.map(x=>'<option value="'+x.id+'" '+(x.id===t.id?"selected":"")+'>'+esc(x.title)+' · '+esc(x.topic)+'</option>').join("")+'</select></div><div class="two-fields"><div class="field"><label for="recipient-type">Кому назначить</label><select id="recipient-type" name="targetType"><option value="class" '+(targetType==="class"?"selected":"") +'>Всему классу</option><option value="student" '+(targetType==="student"?"selected":"")+'>Одному ученику</option></select></div><div class="field"><label for="recipient-id">Получатель</label><select name="targetId" id="recipient-id">'+recipientOptions(targetType,studentId)+'</select></div></div><div class="two-fields"><div class="field"><label for="assignment-mode">Режим</label><select id="assignment-mode" name="mode"><option value="control">Контрольная — результаты после публикации</option><option value="practice">Тренировка — мгновенный разбор</option></select></div><div class="field"><label for="assignment-due">Срок выполнения</label><input name="due" type="date" id="assignment-due"></div></div><div class="select-note">В контрольной ученик не увидит баллы до вашей публикации. В назначенной работе рекламы нет.</div>'+formActions("Назначить работу")+'</form>',true);
  }
  function showInspectTest(id){
    const t=byId(state.tests,id);if(!t)return;
    const own=(t.ownQuestionIds||[]).map(qid=>byId(state.ownQuestions,qid)).filter(Boolean);
    const bank=t.bankQuestionIds?.length??t.bankCount??(t.source==="bank"?t.questions:0);
    const summary='<div class="flow-pills"><span class="flow-pill"><b>'+esc(t.topic)+'</b></span><span class="flow-pill">'+countLabel(t.questions,"вопрос","вопроса","вопросов")+'</span><span class="flow-pill">'+bank+' из проверенной базы</span><span class="flow-pill">'+countLabel(own.length,"авторское задание","авторских задания","авторских заданий")+'</span></div>';
    const selected=(t.questionOrder||[]).map(questionByKey).filter(Boolean);
    const authorSection=selected.length?'<div class="builder-preview-list"><div class="kicker">ВОПРОСЫ В СОХРАНЁННОМ ПОРЯДКЕ</div>'+
      selected.map((q,i)=>'<article class="builder-preview-question"><strong>'+(i+1)+'. '+(q.type==="bank"?'№ '+esc(q.exam)+' · '+esc(q.code):'Моё задание · '+esc(q.topic))+'</strong>'+
        '<p>'+chemDisplay(q.body)+'</p><details class="bank-details"><summary>Показать ответ и разбор</summary>'+
        '<div class="bank-answer"><strong>Правильный ответ:</strong> '+esc(q.answer)+'</div>'+
        (q.explanation?'<div class="bank-solution"><strong>Разбор</strong><p>'+chemDisplay(q.explanation)+'</p></div>':'')+'</details></article>').join("")+'</div>':
      own.length?'<div class="builder-preview-list"><div class="kicker">МОИ ЗАДАНИЯ В ЭТОМ ТЕСТЕ</div>'+
      own.map((q,i)=>'<div class="builder-preview-question"><strong>'+(i+1)+'. '+esc(q.topic)+'</strong><p>'+esc(q.body)+'</p></div>').join("")+'</div>':
      '<div class="select-note" style="margin-top:14px">Это демонстрационная карточка теста. В рабочем приложении здесь будет просмотр каждого вопроса из проверенной базы и личных материалов.</div>';
    modal(t.title,t.topic+' · '+countLabel(t.questions,"задание","задания","заданий"),summary+authorSection+
      '<div class="modal-actions">'+button("close-modal","Закрыть","btn")+button("assign-test","Назначить тест","btn-primary",'data-id="'+id+'"')+'</div>',true);
  }
  function getChemDraft(){
    try{return JSON.parse(localStorage.getItem(ownQuestionDraftKey))||{}}catch(_){return {}}
  }
  function saveChemDraft(){
    const form=$("#add-question-form");if(!form)return;
    try{
      localStorage.setItem(ownQuestionDraftKey,JSON.stringify({
        topic:$("#question-theme").value,
        body:$("#question-body").value,
        answer:$("#question-answer").value
      }));
      const status=$("#chem-draft-status");
      if(status)status.textContent="Черновик сохранён на этом устройстве";
    }catch(_){
      const status=$("#chem-draft-status");
      if(status)status.textContent="Автосохранение недоступно. Нажмите «Сохранить в личный банк».";
    }
  }
  function chemInlineBar(fieldId){
    return '<div class="chem-inline-toolbar" aria-label="Химические символы">'+
      '<button type="button" class="chem-shortcut chem-mode-button" data-action="chem-format" data-kind="sub" data-target="'+fieldId+'" title="Выделите цифру или включите режим индексов">₂ Индекс</button>'+
      '<button type="button" class="chem-shortcut chem-mode-button" data-action="chem-format" data-kind="super" data-target="'+fieldId+'" title="Выделите заряд или включите режим верхних знаков">²⁺ Заряд</button>'+
      '<button type="button" class="chem-shortcut" data-action="chem-insert" data-symbol="→" data-target="'+fieldId+'" aria-label="Вставить стрелку реакции">→</button>'+
      '<button type="button" class="chem-shortcut" data-action="chem-insert" data-symbol="↓" data-target="'+fieldId+'" aria-label="Вставить знак осадка">↓</button>'+
      '<button type="button" class="chem-shortcut" data-action="chem-insert" data-symbol="↑" data-target="'+fieldId+'" aria-label="Вставить знак газа">↑</button>'+
      '<button type="button" class="chem-shortcut chem-formula-shortcut" data-action="chem-show-formula" data-target="'+fieldId+'" aria-label="Быстро набрать химическую формулу">H₂O Формула</button>'+
      '</div>';
  }
  const chemKeySets={
    index:["₀","₁","₂","₃","₄","₅","₆","₇","₈","₉"],
    charge:["⁰","¹","²","³","⁴","⁵","⁶","⁷","⁸","⁹","⁺","⁻","¹⁺","²⁺","³⁺","⁴⁺","¹⁻","²⁻","³⁻","⁴⁻"],
    reaction:["→","⇄","+","↑","↓","·","(",")","[","]"]
  };
  function chemKeysHtml(){
    return (chemKeySets[chemTab]||chemKeySets.index).map(s=>
      '<button type="button" class="chem-key" data-action="chem-insert" data-symbol="'+esc(s)+'" aria-label="Вставить '+esc(s)+'">'+esc(s)+'</button>'
    ).join("");
  }
  function showOwnQuestion(){
    const draft=getChemDraft();
    chemTab="index";chemInputMode="normal";
    const form=[
      '<form id="add-question-form" class="chem-editor-form">',
      '<div class="field"><label for="question-theme">Тема</label><select id="question-theme" name="topic">',
      '<option>Ионные уравнения</option><option>Электролиты</option><option>ОВР</option>',
      '<option>Химический эксперимент</option><option>Расчётные задачи</option><option>Другая тема</option></select></div>',
      '<div class="field"><label for="question-body">Текст задания</label>',
      '<textarea id="question-body" name="body" data-chem-target placeholder="Запишите собственное условие задания" spellcheck="false" required>'+esc(draft.body||"")+'</textarea>',
      chemInlineBar("question-body"),
      '</div>',
      '<div class="field"><label for="question-answer">Правильный ответ / решение</label>',
      '<textarea id="question-answer" name="answer" data-chem-target class="chem-answer-input" placeholder="Введите ключ или уравнение реакции" spellcheck="false" required>'+esc(draft.answer||"")+'</textarea>',
      chemInlineBar("question-answer"),
      '</div>',
      '<div class="chem-mode-hint" id="chem-mode-hint">Режим ввода: обычные символы. Выделите цифру и нажмите «Индекс» или «Заряд», либо включите нужный режим перед вводом.</div>',
      '<details class="chem-tools-details" id="chem-tools-details"><summary>⌨ Полная химическая клавиатура и быстрый ввод формулы</summary>',
      '<div class="chem-tools-body"><div class="chem-tools-caption">СИМВОЛЫ ДЛЯ ВСТАВКИ</div>',
      '<div class="chem-tabs" role="tablist" aria-label="Категория химических символов">',
      '<button type="button" class="chem-tab active" data-action="chem-tab" data-tab="index" aria-selected="true">Индексы</button>',
      '<button type="button" class="chem-tab" data-action="chem-tab" data-tab="charge" aria-selected="false">Заряды</button>',
      '<button type="button" class="chem-tab" data-action="chem-tab" data-tab="reaction" aria-selected="false">Реакции</button>',
      '</div><div class="chem-key-grid" id="chem-key-grid">'+chemKeysHtml()+'</div>',
      '<div class="chem-quick-composer"><label for="chem-formula-raw">Быстрая запись формулы</label>',
      '<p>Напечатайте на обычной клавиатуре: <strong>H2SO4</strong>, <strong>Ba(OH)2</strong> или <strong>SO4^2-</strong>.</p>',
      '<input type="text" id="chem-formula-raw" placeholder="Например, Ba(OH)2" autocomplete="off" autocapitalize="off" spellcheck="false">',
      '<div class="chem-preview-line"><span>Получится:</span><output id="chem-formula-preview">Ba(OH)₂</output></div>',
      '<button type="button" class="btn btn-subtle chem-insert-formula-btn" data-action="chem-insert-formula">Вставить в текст у курсора '+icon("arrow")+'</button>',
      '</div></div></details>',
      '<div class="chem-draft-status" id="chem-draft-status">'+icon("check")+' '+(draft.body||draft.answer?"Черновик восстановлен с этого устройства":"Черновик сохраняется на этом устройстве автоматически")+'</div>',
      '<div class="select-note">'+(editorReturnToTest?'После сохранения задание появится в вашем личном банке и автоматически добавится в собираемый тест. ':'Задание остаётся только в вашем личном банке. ')+'Оно не отправляется экспертам и не передаётся в общую базу.</div>',
      formActions(editorReturnToTest?"Сохранить и добавить в тест":"Сохранить в личный банк"),
      '</form>'
    ].join("");
    modal(editorReturnToTest?"Новое задание для теста":"Добавить собственное задание","Удобный ввод формул с телефона: индексы, заряды и стрелки одним нажатием.",form,true);
    $("#question-theme").value=draft.topic||"Ионные уравнения";
    activeChemField=$("#question-body");
  }
  function activeEditor(targetId){
    const requested=targetId?$("#"+targetId):null;
    if(requested&&requested.matches("[data-chem-target]"))activeChemField=requested;
    if(!activeChemField?.isConnected)activeChemField=$("#question-body");
    return activeChemField;
  }
  function insertChemText(value,targetId){
    const field=activeEditor(targetId);if(!field)return;
    const start=field.selectionStart??field.value.length;
    const end=field.selectionEnd??start;
    field.setRangeText(value,start,end,"end");
    field.focus({preventScroll:true});
    field.dispatchEvent(new Event("input",{bubbles:true}));
  }
  function updateChemModeUI(){
    document.querySelectorAll(".chem-mode-button").forEach(btn=>{
      const active=btn.dataset.kind===chemInputMode && btn.dataset.target===activeChemField?.id;
      btn.classList.toggle("active",active);
      btn.setAttribute("aria-pressed",String(active));
    });
    const modeText={normal:"обычные символы",sub:"нижние индексы (₀–₉)",super:"верхние знаки (⁰–⁹, ⁺, ⁻)"};
    const hint=$("#chem-mode-hint");
    if(hint)hint.textContent="Режим ввода: "+modeText[chemInputMode]+". "+(chemInputMode==="normal"?"Выделите цифру и нажмите «Индекс» или «Заряд», либо включите нужный режим перед вводом.":"Набирайте обычные цифры на клавиатуре. Чтобы вернуться к обычному тексту, нажмите активную кнопку ещё раз.");
  }
  function applyChemFormat(kind,targetId){
    const field=activeEditor(targetId);if(!field)return;
    const start=field.selectionStart??0, end=field.selectionEnd??start;
    if(start!==end){
      const raw=field.value.slice(start,end);
      const converted=ChemUtils.convertChars(raw,kind);
      field.setRangeText(converted,start,end,"end");
      chemInputMode="normal";
      field.dispatchEvent(new Event("input",{bubbles:true}));
    }else{
      chemInputMode=chemInputMode===kind?"normal":kind;
    }
    field.focus({preventScroll:true});
    updateChemModeUI();
  }
  function changeChemTab(tab){
    if(!chemKeySets[tab])return;
    chemTab=tab;
    const grid=$("#chem-key-grid");
    if(grid)grid.innerHTML=chemKeysHtml();
    document.querySelectorAll(".chem-tab").forEach(b=>{
      const active=b.dataset.tab===tab;b.classList.toggle("active",active);b.setAttribute("aria-selected",String(active));
    });
  }
  function showProposeQuestion(){
    if(!state.ownQuestions.length){
      modal("Предложить задание","Для начала нужно создать хотя бы одно своё задание.",'<div class="empty-state"><strong>Личных заданий пока нет</strong><p>Нажмите «Добавить своё задание», укажите условие и правильный ответ. После этого сможете отдельно предложить его на проверку.</p></div><div class="modal-actions">'+button("close-modal","Позже","btn")+button("add-own-question","Добавить своё задание","btn-primary")+'</div>');
      return;
    }
    const available=state.ownQuestions.filter(q=>!q.proposed);
    if(!available.length){toast("Все добавленные задания уже предложены");return}
    modal("Предложить в общую базу","Отправляются только выбранные вами материалы.",'<form id="propose-form"><div class="field"><label for="propose-question-id">Ваше задание</label><select id="propose-question-id" name="questionId">'+available.map(q=>'<option value="'+q.id+'">'+esc(q.topic)+' · '+esc(q.body.slice(0,70))+'</option>').join("")+'</select></div><div class="notice">'+icon("shield")+'<div><strong>Обязательная экспертная проверка.</strong><br>Задание не публикуется сразу. Специалист проверит содержание, правильный ответ и права автора. Правки согласуются отдельно.</div></div><div style="margin-top:18px"><label class="check-line"><input type="checkbox" name="rights" required><span>Подтверждаю, что имею права на это задание и добровольно направляю его на экспертную проверку. Условия публикации будут согласованы отдельно.</span></label></div>'+formActions("Направить на проверку")+'</form>',true);
  }
  function showHelp(){
    modal("Как устроен этот макет","Можно безопасно нажимать кнопки и проверять сценарии.",'<div class="submission-list"><div class="select-note"><b>1.</b> Создайте класс, пригласите ученика и подтвердите его запрос.</div><div class="select-note"><b>2.</b> Соберите тест: отметьте конкретные утверждённые задания, посмотрите условия и решения, добавьте свои вопросы и проверьте вид для ученика.</div><div class="select-note"><b>3.</b> Назначьте тест классу или ученику и опубликуйте результаты контрольной после проверки.</div><div class="select-note"><b>4.</b> В разделе «Мой вклад в базу» можно отдельно и добровольно предложить авторский вопрос экспертам.</div></div><p class="subtle-note" style="margin-top:17px">Действия работают только в этом браузере. Серверных кабинетов, рассылок и настоящих учебных данных в прототипе пока нет.</p><div class="modal-actions">'+button("reset-demo","Сбросить демо-данные","btn-danger")+button("close-modal","Понятно","btn-primary")+'</div>');
  }
  function handleAction(action,el){
    const id=el.dataset.id;
    if(action==="review-filter-pilot"){
      reviewStatus="pilot";reviewExam="all";reviewSearch="";reviewShown=30;render();return;
    }
    if(action==="pilot-approve"||action==="pilot-hold"){
      const code=el.dataset.code;
      if(!pilotByCode.has(code))return;
      if(state.pilotSourceVersion!==pilotSourceVersion)state.pilotDecisions={};
      state.pilotSourceVersion=pilotSourceVersion;
      if(!state.pilotDecisions||typeof state.pilotDecisions!=="object")state.pilotDecisions={};
      state.pilotDecisions[code]=action==="pilot-approve"?"approved":"hold";
      syncPilotLocalApprovals();save();
      // Preserve the open card while refreshing its status and buttons.
      const card=el.closest("details.review-question"),allCards=[...document.querySelectorAll("#review-list details.review-question")];
      const cardIndex=allCards.indexOf(card);
      updateReviewList();
      if(cardIndex>=0)document.querySelectorAll("#review-list details.review-question")[cardIndex]?.setAttribute("open","");
      toast(action==="pilot-approve"?"Задание допущено локально":"Задание отложено",
        "Решение сохранено только в этом браузере. Ученикам по ссылке оно пока не передаётся.");
      return;
    }
    if(action==="pilot-export"){
      const decisions=Object.entries(pilotDecisions()).filter(([code])=>pilotByCode.has(code)).sort(([a],[b])=>a.localeCompare(b));
      if(!decisions.length){toast("Пока нет отмеченных решений","Сначала утвердите или отложите несколько вопросов");return;}
      const payload={sourceSha256:pilotSourceVersion,exportedAt:new Date().toISOString(),
        note:"Решения в демонстрационном кабинете; перед публикацией сверить с оригинальным PDF",
        decisions:decisions.map(([code,decision])=>({code,decision}))};
      const file=new Blob([JSON.stringify(payload,null,2)+"\n"],{type:"application/json;charset=utf-8"});
      const url=URL.createObjectURL(file),link=document.createElement("a");
      link.href=url;link.download="easy-chem-oge-pilot-decisions.json";document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      toast("Решения подготовлены","Пришлите этот файл, чтобы включить подтверждённые вопросы для всех учеников.");return;
    }
    if(action==="open-student-home"||action==="go-student-home"){navigate("student_home");return}
    if(action==="leave-student-home"){navigate("overview");return}
    if(action==="go-student-stats"||action==="student-go-stats"){navigate("student_stats");return}
    if(action==="student-go-assignments"){navigate("student_assignments");return}
    if(action==="student-go-mistakes"){navigate("student_mistakes");return}
    if(action==="student-go-theory"){navigate("student_theory");return}
    if(action==="student-start-daily"){openStudentPractice("daily");return}
    if(action==="student-start-repeat"){openStudentPractice("repeat");return}
    if(action==="student-start-mistakes"){openStudentPractice("mistakes");return}
    if(action==="student-repeat-one"){openStudentPractice("mistakes",id);return}
    if(action==="student-open-assignment"){startStudentDemo(id);return}
    if(action==="review-show-more"){reviewShown+=30;updateReviewList();return}
    if(action==="close-modal"){closeModal();return}
    if(action==="show-help"){showHelp();return}
    if(action==="create-class"){showCreateClass();return}
    if(action==="invite-class"){showInviteClass(id);return}
    if(action==="invite-individual"){showIndividualInvite();return}
    if(action==="simulate-request-class"||action==="simulate-request-individual"){
      const isClass=action==="simulate-request-class";
      state.requests.push({id:uid("req"),name:"Ученик по приглашению",type:isClass?"class":"individual",classId:isClass?id:null});
      save();closeModal();studentFilter="pending";navigate("students");toast("Создан демонстрационный запрос","Теперь можно подтвердить или отклонить присоединение");return;
    }
    if(action==="view-class"){showViewClass(id);return}
    if(action==="create-test"){showCreateTest();return}
    if(action==="toggle-student-preview"){
      if(!builderQuestionOrder.length)return;
      builderPreviewOpen=!builderPreviewOpen;
      renderStudentPreview();
      return;
    }
    if(action==="move-selected-up"||action==="move-selected-down"){
      const i=builderQuestionOrder.indexOf(el.dataset.key);
      const j=i+(action==="move-selected-up"?-1:1);
      if(i<0||j<0||j>=builderQuestionOrder.length)return;
      [builderQuestionOrder[i],builderQuestionOrder[j]]=[builderQuestionOrder[j],builderQuestionOrder[i]];
      updateTestBuilderSummary();
      return;
    }
    if(action==="remove-selected"){
      builderQuestionOrder=builderQuestionOrder.filter(key=>key!==el.dataset.key);
      $("#create-test-form")?.querySelectorAll('input[name="bankQuestionIds"],input[name="ownQuestionIds"]').forEach(input=>{
        const type=input.name==="bankQuestionIds"?"bank":"own";
        input.checked=builderQuestionOrder.includes(type+":"+input.value);
      });
      updateTestBuilderSummary();
      return;
    }
    if(action==="create-author-in-test"){
      pendingTestDraft=captureTestDraft();
      editorReturnToTest=true;
      showOwnQuestion();
      return;
    }
    if(action==="open-student-demo"){startStudentDemo(id);return}
    if(action==="leave-student-demo"){studentDemo.showTheory=false;navigate("assignments");return}
    if(action==="open-rio-theory"){studentDemo.showTheory=true;render();window.scrollTo(0,0);return}
    if(action==="close-rio-theory"){studentDemo.showTheory=false;render();window.scrollTo(0,0);return}
    if(action==="reinforce-rio"){startStudentDemo("demo-rio-practice",true);return}
    if(action==="restart-student-demo"){startStudentDemo(studentDemo.assignmentId,true);return}
    if(action==="student-toggle-option"){
      const a=assignmentForDemo(studentDemo.assignmentId),q=assignmentQuestions(a)[studentDemo.index];
      const choices=q?questionChoices(q):null;
      if(!a||!choices||demoAttempt(a.id)?.completed||demoAttempt(a.id)?.revealed?.[studentDemo.index])return;
      const option=el.dataset.value;
      const attempt=demoAttempt(a.id)||{answers:[],marks:[],revealed:[],completed:false,published:false};
      const selected=String(attempt.answers[studentDemo.index]||"").replace(/\D/g,"").split("").filter(Boolean);
      const next=selected.includes(option)?selected.filter(n=>n!==option):selected.length<choices.required?[...selected,option]:selected;
      if(next.length===selected.length&&!selected.includes(option)){toast("Выбрано нужное число вариантов","Чтобы заменить ответ, снимите отметку с одного из выбранных");return}
      attempt.answers[studentDemo.index]=next.join("");
      if(!state.demoAttempts)state.demoAttempts={};state.demoAttempts[a.id]=attempt;save();render();return;
    }
    if(action==="student-submit-answer"){
      const a=assignmentForDemo(studentDemo.assignmentId),questions=assignmentQuestions(a);
      const q=questions[studentDemo.index],input=$("#student-answer");
      if(!a||!q||!input)return;
      const value=input.value.trim();const choices=questionChoices(q);
      if(!value||(choices&&value.length!==choices.required)){toast(choices?"Выберите нужное число вариантов":"Запишите свой ответ",choices?"Отметьте все нужные ответы":"Пустой ответ нельзя отправить");input.focus();return}
      if(!state.demoAttempts)state.demoAttempts={};
      const attempt=state.demoAttempts[a.id]||{answers:[],marks:[],revealed:[],completed:false,published:false};
      attempt.answers[studentDemo.index]=value;
      attempt.marks[studentDemo.index]=studentAnswerMark(q,value);
      if(a.mode==="practice"){
        attempt.revealed[studentDemo.index]=true;
        recordStudentAnswer(attempt,q,studentDemo.index);
      }
      else if(studentDemo.index===questions.length-1)attempt.completed=true;
      else studentDemo.index++;
      state.demoAttempts[a.id]=attempt;save();render();window.scrollTo(0,0);return;
    }
    if(action==="student-next-question"){
      const a=assignmentForDemo(studentDemo.assignmentId),questions=assignmentQuestions(a);
      const attempt=demoAttempt(studentDemo.assignmentId);
      if(!a||!attempt?.revealed?.[studentDemo.index])return;
      if(studentDemo.index===questions.length-1){attempt.completed=true;save();}
      else studentDemo.index++;
      render();window.scrollTo(0,0);return;
    }
    if(action==="publish-student-demo"){
      const a=assignmentForDemo(id),attempt=demoAttempt(id);
      if(!a||a.mode!=="control"||!attempt?.completed)return;
      attempt.published=true;
      assignmentQuestions(a).forEach((q,index)=>recordStudentAnswer(attempt,q,index));
      save();render();toast("Демо-результат открыт","Теперь при повторном входе ученик увидит ответы и разбор");return;
    }
    if(action==="assign-any"){showAssign();return}
    if(action==="assign-test"){showAssign(id);return}
    if(action==="assign-student"){showAssign(null,id);return}
    if(action==="inspect-test"){showInspectTest(id);return}
    if(action==="add-own-question"){editorReturnToTest=false;pendingTestDraft=null;showOwnQuestion();return}
    if(action==="chem-format"){applyChemFormat(el.dataset.kind,el.dataset.target);return}
    if(action==="chem-tab"){changeChemTab(el.dataset.tab);return}
    if(action==="chem-insert"){insertChemText(el.dataset.symbol,el.dataset.target);return}
    if(action==="chem-show-formula"){
      activeEditor(el.dataset.target);
      const details=$("#chem-tools-details");if(details)details.open=true;
      const composer=$("#chem-formula-raw");
      composer?.scrollIntoView({behavior:"smooth",block:"nearest"});
      composer?.focus({preventScroll:true});
      return;
    }
    if(action==="chem-insert-formula"){
      const source=$("#chem-formula-raw");if(!source)return;
      const formatted=ChemUtils.formatFormula(source.value);
      if(!formatted){toast("Введите формулу","Например: Al2(SO4)3 или SO4^2-");source.focus();return}
      insertChemText(formatted);
      source.value="";
      $("#chem-formula-preview").textContent="Ba(OH)₂";
      return;
    }
    if(action==="propose-question"){showProposeQuestion();return}
    if(action==="student-filter"){studentFilter=id;render();return}
    if(action==="toggle-achievements"){state.publicAchievements=!state.publicAchievements;save();render();toast(state.publicAchievements?"Публичный показ достижений включён":"Достижения снова доступны только вам");return}
    if(action==="copy-test"){
      const t=byId(state.tests,id);if(!t)return;
      state.tests.unshift({...t,id:uid("t"),title:t.title+" · копия",edited:"Сегодня"});save();render();toast("Тест продублирован","Исходный тест и ранее назначенные работы не изменились");return;
    }
    if(action==="approve-request"||action==="reject-request"){
      const request=byId(state.requests,id);if(!request)return;
      state.requests=state.requests.filter(r=>r.id!==id);
      if(action==="approve-request"){
        const studentId=uid("s");
        state.students.push({id:studentId,name:request.name,type:request.type,classId:request.classId??null});
        if(request.classId){byId(state.classes,request.classId)?.studentIds.push(studentId)}
      }
      save();render();toast(action==="approve-request"?"Ученик подтверждён":"Запрос отклонён");return;
    }
    if(action==="publish-assignment"){
      const a=byId(state.assignments,id);if(!a||!isReviewable(a))return;
      a.published=true;save();render();toast("Результаты опубликованы","В настоящей системе ученик увидит итоги своей работы");return;
    }
    if(action==="copy-invite"){
      const v=$("#invite-code")?.value??"";
      if(navigator.clipboard?.writeText)navigator.clipboard.writeText(v).then(()=>toast("Код скопирован"),()=>toast("Код для приглашения: "+v));
      else toast("Код для приглашения: "+v);return;
    }
    if(action==="reset-demo"){
      if(confirm("Вернуть первоначальные демонстрационные данные? Изменения в этом браузере будут удалены.")){
        state=initialState();syncPilotLocalApprovals();save();closeModal();selectedResults="all";studentFilter="all";navigate("overview");toast("Демонстрационные данные восстановлены");
      }return;
    }
  }
  document.addEventListener("click",(e)=>{
    const navigation=e.target.closest("[data-view]");
    if(navigation){navigate(navigation.dataset.view);return;}
    const action=e.target.closest("[data-action]");
    if(action){handleAction(action.dataset.action,action);return;}
    if(e.target.matches("[data-modal-backdrop]"))closeModal();
  });
  document.addEventListener("change",(e)=>{
    if(e.target.id==="review-status"){reviewStatus=e.target.value;reviewShown=30;updateReviewList()}
    if(e.target.id==="review-exam"){reviewExam=e.target.value;reviewShown=30;updateReviewList()}
    if(e.target.id==="recipient-type"){
      $("#recipient-id").innerHTML=recipientOptions(e.target.value);
    }
    if(e.target.id==="result-assignment-filter"){selectedResults=e.target.value;render()}
    if(e.target.id==="bank-exam-filter")renderBankCatalog();
    if(e.target.name==="bankQuestionIds"||e.target.name==="ownQuestionIds"){
      const key=(e.target.name==="bankQuestionIds"?"bank:":"own:")+e.target.value;
      if(e.target.checked&&!builderQuestionOrder.includes(key))builderQuestionOrder.push(key);
      if(!e.target.checked)builderQuestionOrder=builderQuestionOrder.filter(item=>item!==key);
      updateTestBuilderSummary();
    }
    if(e.target.id==="question-theme")saveChemDraft();
  });
  document.addEventListener("focusin",(e)=>{
    if(e.target.matches("[data-chem-target]")){
      if(activeChemField!==e.target)chemInputMode="normal";
      activeChemField=e.target;updateChemModeUI();
    }
  });
  document.addEventListener("mousedown",(e)=>{
    if(e.target.closest(".chem-inline-toolbar button, .chem-key-grid button"))e.preventDefault();
  });
  document.addEventListener("beforeinput",(e)=>{
    if(!e.target.matches("[data-chem-target]")||chemInputMode==="normal"||e.inputType!=="insertText"||!e.data)return;
    const mapped=ChemUtils.convertChars(e.data,chemInputMode);
    if(mapped!==e.data){
      e.preventDefault();
      insertChemText(mapped,e.target.id);
    }
  });
  document.addEventListener("input",(e)=>{
    if(e.target.id==="review-search"){reviewSearch=e.target.value;reviewShown=30;updateReviewList()}
    if(e.target.id==="bank-search")renderBankCatalog();
    if(e.target.matches("[data-chem-target]"))saveChemDraft();
    if(e.target.id==="chem-formula-raw"){
      const preview=$("#chem-formula-preview");
      if(preview)preview.textContent=ChemUtils.formatFormula(e.target.value)||"Ba(OH)₂";
    }
  });
  document.addEventListener("submit",(e)=>{
    const form=e.target;
    if(!form.matches("form"))return;
    e.preventDefault();
    if(!form.reportValidity())return;
    const d=Object.fromEntries(new FormData(form).entries());
    if(form.id==="create-class-form"){
      const cls={id:uid("cl"),name:d.name.trim(),studentIds:[],code:"C-"+Math.random().toString(36).slice(2,7).toUpperCase()};
      state.classes.push(cls);save();closeModal();navigate("classes");toast("Класс создан","Теперь можно пригласить учеников");
    }
    if(form.id==="create-test-form"){
      const testDraft=captureTestDraft();
      const bankQuestionIds=testDraft.bankQuestionIds||[];
      const ownQuestionIds=testDraft.ownQuestionIds||[];
      const questionOrder=testDraft.questionOrder||[];
      if(!questionOrder.length){
        toast("Выберите хотя бы одно задание","Добавьте из проверенной базы или отметьте своё");
        return;
      }
      const source=bankQuestionIds.length&&ownQuestionIds.length?"mixed":ownQuestionIds.length?"own":"bank";
      state.tests.unshift({
        id:uid("t"),title:d.title.trim(),topic:d.topic,questions:questionOrder.length,
        bankCount:bankQuestionIds.length,bankQuestionIds,ownQuestionIds,questionOrder,source,edited:"Сегодня"
      });
      pendingTestDraft=null;
      save();closeModal();navigate("tests");toast("Тест сохранён","Его можно назначать классу или ученику");
    }
    if(form.id==="assign-form"){
      const total=d.targetType==="class"?state.students.filter(s=>s.classId===d.targetId).length:1;
      if(!total){toast("В классе пока нет учеников","Пригласите и подтвердите участников");return}
      const due=d.due?new Date(d.due+"T12:00:00").toLocaleDateString("ru-RU",{day:"numeric",month:"long"}):"Без срока";
      state.assignments.unshift({id:uid("as"),testId:d.testId,targetType:d.targetType,targetId:d.targetId,mode:d.mode,completed:0,total,published:false,due,created:"Сегодня"});
      save();closeModal();navigate("assignments");toast("Работа назначена","Демонстрационное назначение сохранено только здесь");
    }
    if(form.id==="add-question-form"){
      const newQuestion={id:uid("q"),topic:d.topic,body:d.body.trim(),answer:d.answer.trim(),proposed:false};
      state.ownQuestions.push(newQuestion);
      try{localStorage.removeItem(ownQuestionDraftKey)}catch(_){}
      save();
      if(editorReturnToTest){
        const draft=pendingTestDraft||{};
        draft.ownQuestionIds=[...new Set([...(draft.ownQuestionIds||[]),newQuestion.id])];
        draft.questionOrder=[...(draft.questionOrder||[]),"own:"+newQuestion.id];
        pendingTestDraft=draft;
        closeModal();
        toast("Задание добавлено в тест","Оно уже отмечено галочкой в разделе «Мои задания»");
      }else{
        closeModal();navigate("contributions");
        toast("Задание добавлено в личный банк","На экспертизу оно не отправлялось");
      }
    }
    if(form.id==="propose-form"){
      const question=byId(state.ownQuestions,d.questionId);if(!question||!d.rights)return;
      question.proposed=true;
      state.submissions.unshift({id:uid("sb"),title:question.topic+" · "+question.body.slice(0,55),status:"review"});
      save();closeModal();navigate("contributions");toast("Задание отмечено как предложенное","В демонстрации нет реальной отправки или экспертной проверки");
    }
  });
  document.addEventListener("keydown",(e)=>{if(e.key==="Escape"&&modalOpen)closeModal()});
  $("#menu-toggle").addEventListener("click",()=>document.body.classList.toggle("sidebar-open"));
  $("#mobile-backdrop").addEventListener("click",()=>document.body.classList.remove("sidebar-open"));
  if(routeParams.get("practice")==="new"&&routeParams.get("mode")==="student"){
    (async()=>{
      try{
        const cloud=window.EasyChemCloud, historyData=await cloud.newPracticeHistory("oge");
        if((cloud.user?.id||null)!==historyData.owner)throw Error("Account changed");
        state=readState();syncPilotLocalApprovals();render();
        const pool=approvedBank.filter(q=>!["18","19","20","21","22","23","24"].includes(String(q.exam))&&(Boolean(questionChoices({...q,type:"bank"}))||q.answerMode==="ordered"&&/^\d{2,5}$/.test(String(q.answer||""))));
        const chosen=cloud.chooseNewPractice(pool,historyData.ids,historyData.topics);
        if(chosen)openStudentPractice("new",null,chosen.topic,chosen.line,chosen.ids);
        else toast("Новых заданий в доступной базе пока нет","Можно закрепить изученное");
        history.replaceState(null,"",location.pathname);
      }catch(e){location.replace("/account/practice.html?exam=oge&history=unavailable");}
    })();
  }else if(routeParams.get("practice")==="topic"&&routeParams.get("mode")!=="teacher"){
    render();
    const topic=routeParams.get("topic"),line=routeParams.get("line")||null;
    if(topic&&topic.length<=200){openStudentPractice("daily",null,topic,line);history.replaceState(null,"",location.pathname);}
  }else render();
})();
