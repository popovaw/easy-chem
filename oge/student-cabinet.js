/* Student dashboard and spaced-review logic. No server or real pupil records. */
window.OGE_STUDENT_CABINET = (() => {
  "use strict";
  const DAY = 86400000;
  const INTERVALS = [1, 3, 7, 14, 30];
  const pages = [
    {id:"student_home",label:"Главная"},
    {id:"student_assignments",label:"Задания учителя"},
    {id:"student_stats",label:"Мой прогресс"},
    {id:"student_mistakes",label:"Работа над ошибками"},
    {id:"student_theory",label:"Теория"}
  ];
  const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[character]));
  const day = time => new Date(time).toISOString().slice(0, 10);
  const countNoun = (n,one,few,many) => n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?few:many;
  const button = (action, label, className="cabinet-button primary", extra="") =>
    '<button type="button" class="'+className+'" data-action="'+action+'" '+extra+'>'+label+'</button>';

  function recordAnswer(progress, activity, question, correct, now=Date.now()) {
    if(!question || !question.id || typeof correct !== "boolean") return null;
    const previous = progress[question.id] || {};
    const box = correct ? Math.min(5, (previous.box || 0) + 1) : 0;
    const interval = correct ? INTERVALS[box - 1] : 1;
    progress[question.id] = {
      box,
      seen: (previous.seen || 0) + 1,
      correct: (previous.correct || 0) + Number(correct),
      mistakes: (previous.mistakes || 0) + Number(!correct),
      lastCorrect: correct,
      lastAt: now,
      dueAt: now + interval * DAY,
      topic: question.topic || "Химия",
      exam: String(question.exam || "")
    };
    activity.push({questionId: question.id,topic:question.topic || "Химия",exam:String(question.exam || ""),correct,at:now});
    return progress[question.id];
  }

  function summary(progress={},activity=[],now=Date.now()) {
    const available = Object.entries(progress);
    const attempts = activity.length;
    const correct = activity.filter(a => a.correct).length;
    const due = available.filter(([,p]) => Number(p.dueAt) <= now).length;
    const mistakes = available.filter(([,p]) => p.mistakes > 0 && !p.lastCorrect).length;
    const recentDays = new Set(activity.map(a=>day(a.at)));
    let streak = 0;
    const today = new Date(day(now)+"T00:00:00Z").getTime();
    const start = recentDays.has(day(now)) ? today : today-DAY;
    while(recentDays.has(day(start-streak*DAY))) streak++;
    const week = Array.from({length:7},(_,index)=>{
      const date = day(today-(6-index)*DAY);
      return {date,answers:activity.filter(a=>day(a.at)===date).length};
    });
    return {attempts,correct,accuracy:attempts?Math.round(correct*100/attempts):0,learned:available.length,due,mistakes,streak,week};
  }

  function pickQuestions(questions, progress={}, mode="daily", now=Date.now(), limit=5) {
    const available = questions.filter(q=>q && q.id);
    const unique = [...new Map(available.map(q=>[q.id,q])).values()];
    const order = q => {
      const p=progress[q.id];
      if(mode==="mistakes") return p && p.mistakes && !p.lastCorrect ? 0 : 100;
      if(mode==="repeat") return p && p.dueAt<=now ? 0 : 100;
      if(mode==="new") return p ? 100 : 0;
      if(p && p.dueAt<=now) return 0;
      if(!p) return 1;
      if(p.mistakes && !p.lastCorrect) return 2;
      return 3;
    };
    const filtered=unique.filter(q=>order(q)<100);
    filtered.sort((a,b)=>order(a)-order(b) || (progress[a.id]?.lastAt||0)-(progress[b.id]?.lastAt||0) || a.id.localeCompare(b.id));
    return filtered.slice(0,Math.max(0,limit));
  }

  function tabbar(view) {
    return '<nav class="cabinet-tabs" aria-label="Разделы ученика">'+pages.map(page=>
      '<button type="button" data-action="student-nav" data-view="'+page.id+'" class="cabinet-tab '+(page.id===view?'current':'')+'" '+(page.id===view?'aria-current="page"':'')+'>'+page.label+'</button>'
    ).join('')+'</nav>';
  }

  function shell(view,title,subtitle,body,extra="") {
    return '<div class="cabinet-shell"><div class="cabinet-head"><div class="cabinet-logo"><span class="cabinet-logo-mark">✦</span><span>easy-chem <small>Тренажёр ОГЭ</small></span></div>'+button("leave-student-home","К кабинету учителя","cabinet-back")+'</div>'+tabbar(view)+
      '<div class="cabinet-heading"><div><span class="cabinet-eyebrow">ТВОЁ ЛИЧНОЕ ПРОСТРАНСТВО</span><h1>'+title+'</h1><p>'+subtitle+'</p></div>'+extra+'</div>'+body+
      '<p class="cabinet-disclaimer">Это демонстрационный кабинет. Пока прогресс сохраняется только в этом браузере; реальные данные учеников не передаются.</p></div>';
  }

  function barChart(week) {
    const max=Math.max(4,...week.map(w=>w.answers));
    const days=["Вс","Пн","Вт","Ср","Чт","Пт","Сб"];
    return '<div class="cabinet-week-bars" role="img" aria-label="Количество решённых вопросов за последние семь дней">'+week.map(w=>
      '<div class="cabinet-bar-col"><span>'+w.answers+'</span><div class="cabinet-bar-track"><i style="height:'+(w.answers?Math.max(5,Math.round(w.answers/max*100)):0)+'%"></i></div><small>'+days[new Date(w.date+"T00:00:00Z").getUTCDay()]+'</small></div>'
    ).join('')+'</div>';
  }

  function renderHome(data) {
    const s=summary(data.progress,data.activity,data.now);
    const goal=Math.min(5,data.activity.filter(a=>day(a.at)===day(data.now)).length);
    const showDue=s.due>0;
    const hero='<section class="cabinet-hero"><div class="cabinet-hero-copy"><span>Твой сегодняшний шаг</span><h2>'+(goal>=5?'Отличная работа!':'Продолжим разбираться в химии?')+'</h2><p>Каждый маленький шаг ведёт тебя к большой цели.</p><div class="cabinet-hero-actions">'+button("student-start-daily",goal>=5?'Потренироваться ещё':'Начать тренировку')+(showDue?button("student-start-repeat","Повторить сегодня","cabinet-button outline"):'')+'</div></div><div class="cabinet-goal"><span>Цель на день</span><strong>'+goal+' <small>/ 5</small></strong><div class="cabinet-goal-track"><i style="width:'+(goal/5*100)+'%"></i></div><small>Каждое задание — шаг вперёд</small></div></section>';
    const tiles='<div class="cabinet-action-grid">'+[
      ["student-go-assignments","Задания учителя",data.assignments.length+' '+countNoun(data.assignments.length,'работа','работы','работ'),"Сначала то, что назначил преподаватель","📚"],
      ["student-go-stats","Мой прогресс",s.learned+' из '+data.totalApproved+' вопросов','Посмотри, что уже получается',"📈"],
      ["student-go-mistakes","Мои ошибки",s.mistakes+' к повторению','Неудачные попытки помогают учиться',"💡"],
      ["student-go-theory","Учить с объяснениями","История о воде и веществах","Просто и последовательно", "🧪"]
    ].map(item=>'<button type="button" class="cabinet-action" data-action="'+item[0]+'"><span class="cabinet-action-icon">'+item[4]+'</span><strong>'+item[1]+'</strong><b>'+esc(item[2])+'</b><small>'+item[3]+'</small></button>').join('')+'</div>';
    const foot='<div class="cabinet-two-cols"><section class="cabinet-panel"><div class="cabinet-panel-title"><h2>Твоя неделя</h2><span>'+s.attempts+' всего ответов</span></div>'+barChart(s.week)+'</section><section class="cabinet-panel cabinet-next"><div class="cabinet-panel-title"><h2>Что повторить?</h2></div><p>'+(s.due?'Сегодня пора вернуться к '+s.due+' '+countNoun(s.due,'заданию','заданиям','заданиям')+'.':'Пока повторений на сегодня нет. Они появятся после тренировок.')+'</p>'+button(s.due?'student-start-repeat':'student-go-theory',s.due?'Начать повторение':'Почитать теорию','cabinet-button outline')+'</section></div>';
    return shell("student_home","Привет! У тебя всё получится 💜","Здесь можно учиться в своём темпе. Сравнивай себя только с собой вчерашним.",hero+tiles+foot);
  }

  function renderAssignments(data) {
    const cards=data.assignments.map(a=>'<article class="cabinet-assignment"><div><span class="cabinet-pill '+(a.mode==="control"?'amber':'')+'">'+(a.mode==="control"?'Контрольная':'Тренировка')+'</span><h2>'+esc(a.title)+'</h2><p>'+a.count+' '+(a.count===1?'вопрос':'вопросов')+' · '+(a.completed?'Работа уже выполнена':'Можно начать сейчас')+'</p></div>'+button("student-open-assignment",a.completed?'Посмотреть результат':'Открыть работу','cabinet-button primary','data-id="'+esc(a.id)+'"')+'</article>').join('');
    return shell("student_assignments","Задания учителя","Здесь только работы, доступные этому демонстрационному ученику.",'<div class="cabinet-list">'+(cards||'<div class="cabinet-empty">Пока нет назначенных работ. Можно потренироваться самостоятельно.</div>')+'</div>');
  }

  function renderStats(data) {
    const s=summary(data.progress,data.activity,data.now);
    const sections=new Map();
    for(const row of data.activity){const key=row.exam?'Задание №'+row.exam:row.topic;const item=sections.get(key)||{label:key,total:0,correct:0};item.total++;item.correct+=Number(row.correct);sections.set(key,item)}
    const statCards='<div class="cabinet-stats-grid">'+[
      [s.attempts,"Решено заданий"],[s.accuracy+'%',"Точность ответов"],[s.learned,"Изучено разных вопросов"],[s.streak,"Дней подряд"]
    ].map(([number,caption])=>'<div class="cabinet-metric"><strong>'+number+'</strong><span>'+caption+'</span></div>').join('')+'</div>';
    const byTopic=[...sections.values()].sort((a,b)=>b.total-a.total).map(item=>{
      const pct=Math.round(100*item.correct/item.total);
      return '<div class="cabinet-topic"><div><strong>'+esc(item.label)+'</strong><span>'+item.correct+' из '+item.total+' верно</span></div><div class="cabinet-topic-track"><i style="width:'+pct+'%"></i></div></div>';
    }).join('');
    const body=statCards+'<div class="cabinet-two-cols"><section class="cabinet-panel"><h2>Результаты по типам заданий</h2>'+(byTopic||'<p class="cabinet-muted">После первой тренировки здесь появятся результаты.</p>')+'</section><section class="cabinet-panel"><h2>Последние семь дней</h2>'+barChart(s.week)+'</section></div><div class="cabinet-inline-actions">'+button("student-go-mistakes","Посмотреть ошибки","cabinet-button outline")+button("student-start-daily","Продолжить тренировку")+'</div>';
    return shell("student_stats","Мой прогресс","Ошибки здесь не повод расстраиваться, а подсказка, что стоит повторить.",body);
  }

  function renderMistakes(data) {
    const wrong=data.approvedBank.filter(q=>data.progress[q.id]?.mistakes>0&&!data.progress[q.id]?.lastCorrect);
    const rows=wrong.map(q=>'<div class="cabinet-error-row"><div><span>Задание №'+esc(q.exam)+'</span><strong>'+esc(q.topic||'Химия')+'</strong><small>Можно попробовать ещё раз — без оценки и стыда.</small></div>'+button("student-repeat-one","Повторить","cabinet-button outline",'data-id="'+esc(q.id)+'"')+'</div>').join('');
    const body='<section class="cabinet-panel"><h2>'+(wrong.length?'Задания, которые пока не получились':'Ошибок для повторения пока нет')+'</h2><p class="cabinet-muted">'+(wrong.length?'После верного ответа задание перейдёт в интервальное повторение.':'Начни тренировку — здесь появятся вопросы, которые стоит закрепить.')+'</p>'+rows+'</section><div class="cabinet-inline-actions">'+button(wrong.length?'student-start-mistakes':'student-start-daily',wrong.length?'Повторить все ошибки':'Начать тренировку')+'</div>';
    return shell("student_mistakes","Работа над ошибками","Ошибаться нормально. Главное — вернуться к вопросу и разобраться.",body);
  }

  function render(view,data) {
    if(view==="student_assignments")return renderAssignments(data);
    if(view==="student_stats")return renderStats(data);
    if(view==="student_mistakes")return renderMistakes(data);
    return renderHome(data);
  }
  return {recordAnswer,summary,pickQuestions,render,shell,pages};
})();
