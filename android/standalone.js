/* Android-only compact presentation. Use the original expert-reviewed tasks and grading. */
(() => {
  const letters='АБВГДЕ';
  const scrollToQuiz=()=>{window.scrollTo({top:0,behavior:'instant'});};
  const previousTraining=renderTraining;
  renderTraining=function(){previousTraining();if(session?.mode==='test')scrollToQuiz();};
  const previousHome=renderHome;
  renderHome=function(){
    previousHome();
    const row=app.querySelector('.stat-row'),chart=row?.querySelector('#chart');
    if(row&&chart){
      const details=document.createElement('details');
      details.className='cf-mobile-week';
      details.innerHTML='<summary>Статистика за 7 дней</summary>';
      details.appendChild(chart);row.appendChild(details);
    }
  };
  function quizHeader(title,index,total,kind){
    return '<div class="mobile-quiz-head"><div>'+ (kind?'<small>'+encode(kind)+'</small>':'')+'<h3>'+encode(title)+'</h3></div><span class="pill">'+index+' из '+total+'</span></div>';
  }
  function rowTabs(rows,answers,active,action,attr){
    return '<div class="mobile-answer-tabs" role="group" aria-label="Позиция задания">'+rows.map((r,i)=>'<button type="button" class="mobile-answer-tab '+(active===i?'is-active':'')+(answers[i]?' is-filled':'')+'" data-action="'+action+'" '+attr+'="'+i+'" aria-pressed="'+(active===i)+'"><span>'+letters[i]+'</span><strong>'+(answers[i]||'—')+'</strong></button>').join('')+'</div>';
  }
  function optionsMarkup(options,selected,action,attr){
    const hasImages=options.some(o=>o.html.includes('nq-formula-img'));
    return '<div class="mobile-options '+(hasImages?'has-images':'')+'">'+options.map((o,i)=>{
      const image=o.html.includes('nq-formula-img');
      const content=image?o.html.replace(/<button\b[^>]*class="nq-formula-zoom"[^>]*>/g,'<span class="nq-formula-zoom">').replace(/<\/button>/g,'</span>'):o.html;
      return '<div role="button" tabindex="0" class="mobile-option nq-choice-card '+(selected===String(i+1)?'is-current':'')+'" data-action="'+action+'" '+attr+'="'+i+'" aria-pressed="'+(selected===String(i+1))+'" aria-label="Вариант '+(i+1)+'"><span class="mobile-number">'+(i+1)+'</span><span class="mobile-option-content nq-option-content">'+content+'</span>'+(image?'<button type="button" class="mobile-zoom" data-action="nq-enlarge" aria-label="Увеличить формулу">⤢</button>':'')+'</div>';
    }).join('')+'</div>';
  }
  function feedbackMarkup(rows,answers,expected){
    const correct=rows.filter((r,i)=>answers[i]===expected[i]).length;
    return '<div class="mobile-feedback"><h3>Верно '+correct+' из '+rows.length+'</h3>'+rows.map((r,i)=>{
      const ok=answers[i]===expected[i];
      return '<div class="mobile-feedback-row"><span class="'+(ok?'ok':'bad')+'">'+(ok?'✓':'×')+'</span><div><strong>'+letters[i]+' — '+expected[i]+'</strong>'+(!ok?'<small>Твой ответ: '+encode(answers[i]||'—')+'</small>':'')+'<div class="mobile-feedback-prompt">'+(r.prompt||'')+'</div>'+(r.explain?'<p>'+encode(r.explain)+'</p>':'')+'</div></div>';
    }).join('')+'</div>';
  }
  // Keep the original question generator and nqCheck/nqNext. Only replace presentation.
  nqRender=function(root){
    if(!root||!nqState)return;
    if(nqState.completed){nqRenderDone(root);return;}
    const q=nqState.questions[nqState.index],idx=nqState.index,total=nqState.questions.length;
    const complete=q.answers.every(Boolean);
    if(!q.checked&&!Number.isInteger(q.activeRow))q.activeRow=complete?q.rows.length-1:Math.max(0,q.answers.findIndex(v=>!v));
    const active=q.activeRow??0;
    const generic='Установите соответствие: к каждой позиции, обозначенной буквой, подберите соответствующую позицию, обозначенную цифрой.';
    const prompt=q.instructions===generic?'Выбери соответствия. Цифры могут повторяться.':q.instructions;
    let html='<section class="panel nq-question mobile-quiz" style="--nq-optical-scale:'+ (nqImageHeight/136).toFixed(3)+'">'+quizHeader(q.title,idx+1,total,nqState.variant==='ege'?'В формате ЕГЭ':'')+'<div class="progress"><div style="width:'+((idx/total)*100)+'%"></div></div>';
    if(q.checked){
      html+=feedbackMarkup(q.rows,q.answers,q.rows.map(r=>r.right));
      html+='<div class="mobile-actions"><button class="btn primary" data-action="nq-next">'+(idx+1===total?'Завершить тренировку':'Следующее задание')+'</button></div></section>';
    }else{
      html+='<p class="mobile-instruction">'+encode(prompt)+'</p>'+cf41SourceHtml(q)+rowTabs(q.rows,q.answers,active,'nq-row','data-index');
      html+='<div class="mobile-prompt"><div class="mobile-prompt-label">'+letters[active]+' · '+encode(q.leftTitle||'Вещество')+'</div><div class="nq-row-prompt mobile-prompt-content">'+q.rows[active].prompt+'</div></div>';
      html+='<div class="mobile-choices-heading"><strong>'+encode(q.rightTitle||'Варианты ответа')+'</strong><button class="plain-link" data-action="cf79-clear" data-index="all">Сбросить</button></div>';
      html+=optionsMarkup(q.options,q.answers[active],'nq-pick','data-option')+'<div class="mobile-actions"><button class="btn primary" data-action="nq-check" '+(complete?'':'disabled')+'>Проверить ответ</button></div></section>';
    }
    root.innerHTML=html;
    // Scroll stays stable on each answer; compact result and next question restart at the top.
    if(q.checked)scrollToQuiz();
  };
  // Apply the same one-position workflow to the qualitative-reaction EGE matching test.
  renderMatching=function(root){
    const questions=EXAM.filter(q=>q.group===ui.group);
    if(!questions.length){root.innerHTML='<div class="empty-note">Пока нет заданий для этой темы.</div>';return;}
    if(!matchingState||matchingState.group!==ui.group)matchingState={group:ui.group,index:0,answers:['','','',''],checked:false,activeRow:0};
    if(!matchingState.shuffled)matchingState.shuffled=cf50ShuffleMatchingQuestion(questions[matchingState.index%questions.length]);
    const q=matchingState.shuffled;
    const complete=matchingState.answers.slice(0,q.pairs.length).every(Boolean);
    if(!matchingState.checked&&!Number.isInteger(matchingState.activeRow))matchingState.activeRow=complete?q.pairs.length-1:Math.max(0,matchingState.answers.findIndex(v=>!v));
    const active=matchingState.activeRow??0,rows=q.pairs.map((p,i)=>({prompt:encode(p),explain:q.why[i]}));
    let html='<section class="panel nq-question mobile-quiz cf81-exam">'+quizHeader('Установи соответствие',matchingState.index%questions.length+1,questions.length,'В формате ЕГЭ');
    if(matchingState.checked){
      html+=feedbackMarkup(rows,matchingState.answers,[...q.answer])+'<div class="mobile-actions"><button class="btn primary" data-action="match-next">Следующее задание</button></div>'+cf77Results(matchingState.answers.join('')===q.answer?1:0,1,matchingState.answers.join('')===q.answer?0:1);
    }else{
      html+='<p class="mobile-instruction">Выбери ответ для каждой буквы. Цифры могут повторяться.</p>'+rowTabs(rows,matchingState.answers,active,'cf81-row','data-row')+'<div class="mobile-prompt"><div class="mobile-prompt-label">'+letters[active]+' · Вещества и реакции</div><div class="mobile-prompt-content">'+rows[active].prompt+'</div></div><div class="mobile-choices-heading"><strong>Варианты ответа</strong><button class="plain-link" data-action="cf81-clear" data-row="all">Сбросить</button></div>'+optionsMarkup(q.options.map(o=>({html:encode(o)})),matchingState.answers[active],'cf81-pick','data-option')+'<div class="mobile-actions"><button class="btn primary" data-action="match-check" '+(complete?'':'disabled')+'>Проверить ответ</button></div>';
    }
    root.innerHTML=html+'</section>';
    if(matchingState.checked)scrollToQuiz();
  };
  // A separate zoom control never selects an answer. Existing click/grade handlers remain.
  document.addEventListener('keydown',e=>{
    const el=e.target.closest?.('.mobile-option[data-action="cf81-pick"]');
    if(el&&e.target===el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();el.click();}
  });
  window.CFAndroidBack=function(){
    const modal=document.getElementById('modal-root');
    if(modal?.innerHTML){modal.innerHTML='';return true;}
    const rx=document.querySelector('.rx-page');
    if(rx){const exit=rx.querySelector('[data-rx-action="exit"],[data-rx-action="back"]');if(exit)exit.click();else renderHome();return true;}
    if(ui.page!=='home'){session=null;renderHome();return true;}
    return false;
  };
  renderHome();
})();
