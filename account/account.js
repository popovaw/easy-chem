(() => {
  'use strict';
  const cloud = window.EasyChemCloud;
  const $ = id => document.getElementById(id);
  const client = cloud?.client;
  const params = new URLSearchParams(location.search);
  let tab = 'signin', profile = null, loadedUser = null, busy = false, homeEpoch = 0, linkEpoch = 0;
  const exam = params.get('exam') === 'ege' ? 'ege' : 'oge';
  const role = params.get('role') === 'teacher' ? 'teacher' : 'student';
  const inviteCode = String(params.get('invite') || '').trim().toUpperCase();
  const validInvite = /^EC-[A-Z0-9]{10}$/.test(inviteCode) ? inviteCode : '';
  document.querySelector(`input[name="exam"][value="${exam}"]`).checked = true;
  document.querySelector(`input[name="role"][value="${role}"]`).checked = true;
  function syncSignupExam(){ $("signup-exam").hidden=document.querySelector('input[name="role"]:checked').value==="teacher"; }
  document.querySelectorAll('input[name="role"]').forEach(e=>e.addEventListener("change",syncSignupExam));syncSignupExam();

  function message(text, error = false) {
    const el = $('notice');
    el.hidden = !text;
    el.textContent = text;
    el.classList.toggle('error', error);
  }
  window.addEventListener('easychem-sync-error',event=>{if(cloud?.user&&!cloud.passwordRecovery)message(String(event.detail||'Облачная синхронизация не завершена. Локальный прогресс сохранён.'),true);});
  function accountPage(role, hash) {
    if(hash==='#profile-settings')return 'settings-page';
    if(hash==='#link-section')return 'links-page';
    if(role==='student'&&hash==='#study')return 'study-page';
    return role==='teacher'?'teacher-home':'student-home';
  }
  function currentOwner(uid,role){return !!uid&&cloud.user?.id===uid&&profile?.role===role&&loadedUser===uid&&!cloud.passwordRecovery;}
  function renderAccountPage(){
    const role=profile?.role;
    const page=role?accountPage(role,location.hash):null;
    for(const id of ['teacher-home','student-home','study-page','settings-page','links-page'])$(id).hidden=id!==page;
    $('portal-home-link').href=role?'#home':'/?choose=1';
    $('portal-profile-link').hidden=!role||page==='settings-page';
    $('personal-tools').hidden=role!=='student';
    $('cloud-tools').hidden=role!=='student';
    $('profile-settings').open=true;
    return page;
  }
  async function activatePage(){
    const page=renderAccountPage();
    if(!page||!cloud.user)return;
    if(page==='links-page')await renderLinks();
    else if(page==='student-home')await renderStudentHome();
    else if(page==='teacher-home')await renderTeacherHome();
  }
  function show(id) {
    ['not-configured','auth-view','profile-view','recovery-view'].forEach(key => $(key).hidden = key !== id);
    const signedIn=id==='profile-view'&&profile;document.body.classList.toggle('teacher-account',!!signedIn&&profile.role==='teacher');
    if(!signedIn){$('portal-home-link').href='/?choose=1';$('portal-profile-link').hidden=true;}
    else renderAccountPage();
  }
  window.addEventListener('hashchange',()=>{if(profile&&cloud.user)activatePage().catch(e=>message(e.message,true));});
  window.addEventListener('pageshow',event=>{if(event.persisted&&profile&&cloud.user)activatePage().catch(e=>message(e.message,true));});
  function setTab(next) {
    tab = next;
    document.querySelectorAll('[data-tab]').forEach(el => el.classList.toggle('active',el.dataset.tab === next));
    $('signup-fields').hidden = next === 'signin';
    $('full-name').required = next === 'signup';
    $('forgot-password').hidden = next !== 'signin';
    $('password').autocomplete = next === 'signin' ? 'current-password' : 'new-password';
    $('submit-auth').textContent = next === 'signin' ? 'Войти' : 'Зарегистрироваться';
    message('');
  }
  document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click',()=>setTab(button.dataset.tab)));

  async function run(button, work) {
    if (busy) return;
    busy = true; message('');
    if (button) button.disabled = true;
    try { await work(); }
    catch (error) { message(error.message || 'Не получилось. Попробуйте позже.', true); }
    finally { busy = false; if (button) button.disabled = false; }
  }
  $('forgot-password').addEventListener('click',event=>run(event.currentTarget,async()=>{
    const email=$('email');
    if(!email.value.trim() || !email.checkValidity()){email.focus();throw new Error('Введите адрес электронной почты, указанный при регистрации.');}
    const {error}=await client.auth.resetPasswordForEmail(email.value.trim(),{redirectTo:location.origin+'/account/'});
    if(error)throw new Error('Не удалось отправить запрос. Попробуйте позже.');
    message('Если аккаунт с такой почтой существует, на неё придёт ссылка для восстановления пароля.');
  }));
  $('recovery-form').addEventListener('submit',event=>{
    event.preventDefault();
    run(event.submitter,async()=>{
      if(!cloud.passwordRecovery || !cloud.user)throw new Error('Ссылка восстановления недействительна. Запросите новую.');
      const password=$('new-password').value;
      if(password.length<8)throw new Error('Пароль должен содержать не менее 8 символов.');
      if(password!==$('repeat-password').value)throw new Error('Пароли не совпадают.');
      const {error}=await client.auth.updateUser({password});
      if(error)throw error;
      $('recovery-form').reset();
      await cloud.signOut();
      loadedUser=null;profile=null;
      setTab('signin');show('auth-view');
      message('Пароль обновлён. Войдите с новым паролем.');
    });
  });
  $('cancel-recovery').addEventListener('click',event=>run(event.currentTarget,async()=>{
    await cloud.signOut();loadedUser=null;profile=null;
    $('recovery-form').reset();setTab('signin');show('auth-view');
  }));
  $('auth-form').addEventListener('submit', event => {
    event.preventDefault();
    run($('submit-auth'), async () => {
      const form = new FormData(event.currentTarget);
      const email = String(form.get('email')||'').trim();
      const password = String(form.get('password')||'');
      if (tab === 'signup') {
        const full_name = String(form.get('full_name')||'').trim().slice(0,100);
        if (!full_name) throw new Error('Напишите имя, как к вам обращаться.');
        const options = {data:{full_name,role:form.get('role'),target_exam:form.get('role')==='teacher'?'oge':form.get('exam'),invite_code:validInvite||undefined},
          emailRedirectTo:location.origin+'/account/'};
        const {data,error} = await client.auth.signUp({email,password,options});
        if (error) throw error;
        if (!data.session) message('Проверьте почту: подтвердите адрес по ссылке, затем войдите здесь.');
        else { await cloud.refresh({restoreProgress:true}); await loadUser(); }
      } else {
        const {error} = await client.auth.signInWithPassword({email,password});
        if (error) throw error;
        await cloud.refresh({restoreProgress:true});
        await loadUser();
      }
    });
  });

  async function loadUser() {
    const user=cloud.user;
    if(cloud.passwordRecovery&&user){show('recovery-view');return;}
    if(!user){loadedUser=null;profile=null;homeEpoch++;linkEpoch++;$('link-section').replaceChildren();show('auth-view');return;}
    if(loadedUser===user.id&&profile){show('profile-view');await activatePage();return;}
    const owner=user.id;
    loadedUser=owner;
    profile=null;homeEpoch++;linkEpoch++;$('link-section').replaceChildren();$('student-work-preview').replaceChildren();$('student-completion').replaceChildren();$('student-completion').hidden=true;
    let loaded=await cloud.getProfile();
    if(cloud.user?.id!==owner||loadedUser!==owner)return;
    if(!loaded){
      const metadata=user.user_metadata||{};
      await cloud.updateProfile({full_name:metadata.full_name||'Ученик',role:metadata.role||role,target_exam:metadata.target_exam||exam});
      if(cloud.user?.id!==owner||loadedUser!==owner)return;
      loaded=await cloud.getProfile();
    }
    if(cloud.user?.id!==owner||loadedUser!==owner)return;
    if(!loaded)throw Error('Не удалось загрузить профиль. Попробуйте войти ещё раз.');
    profile=loaded;
    $('student-greeting').textContent='Привет, '+(profile.full_name||'друг')+'!';
    $('teacher-greeting').textContent=profile.full_name||'';
    $('account-email').textContent=user.email||'';
    $('profile-name').value=profile.full_name||'';
    $('profile-exam').value=profile.target_exam||'oge';
    $('profile-role').value=profile.role||'student';
    $('profile-exam-label').hidden=profile.role==='teacher';
    $('student-progress-link').href='/account/practice.html?exam='+(profile.target_exam==='ege'?'ege':'oge');
    $('study-oge').classList.toggle('ec-primary',profile.target_exam!=='ege');
    $('study-ege').classList.toggle('ec-primary',profile.target_exam==='ege');
    $('continue-link').href=profile.target_exam==='ege'?'/ege/?mode=student':'/oge/?mode=student';
    try{localStorage.setItem('easy-chem-entry-preference-v1',JSON.stringify({role:profile.role,exam:profile.target_exam}));}catch(_){}
    if(profile.role==='student'&&validInvite&&location.hash!=='#link-section')history.replaceState(null,'','#link-section');
    show('profile-view');await activatePage();
  }

  $('profile-form').addEventListener('submit', event => {
    event.preventDefault();
    run(event.submitter,async () => {
      await cloud.updateProfile({full_name:$('profile-name').value,role:profile.role,
        target_exam:profile.role==='teacher'?(profile.target_exam||'oge'):$('profile-exam').value});
      profile = null;loadedUser = null;
      await loadUser();
      message('Профиль сохранён.');
    });
  });
  $('backup-button').addEventListener('click',event => run(event.currentTarget,async () => {
    const result=await cloud.saveCurrent();
    message(result.saved?'Сохранено разделов: '+result.saved+'.':'На этом устройстве пока нет результатов для отправки.');
  }));
  $('restore-button').addEventListener('click',event => {
    if (!confirm('Восстановить облачную копию? Текущий локальный прогресс будет заменён; перед заменой на этом устройстве сохраняется резервная копия. Если есть неотправленные ответы, сначала сохраните их.')) return;
    run(event.currentTarget,async () => {
      const result = await cloud.restore({replace:true});
      message('Восстановлено разделов: '+result.restored+'. Страница обновится.');
      setTimeout(()=>location.reload(),700);
    });
  });
  $('signout-button').addEventListener('click',event => run(event.currentTarget,async () => {
    if(cloud.pendingSync?.().length&&!confirm('Есть ещё не отправленные в облако результаты. Они останутся на этом устройстве и будут повторно отправлены после входа в тот же аккаунт. Выйти?'))return;
    await cloud.signOut();
    profile=null;loadedUser=null;homeEpoch++;linkEpoch++;$('link-section').replaceChildren();$('student-work-preview').replaceChildren();$('student-completion').replaceChildren();
    setTab('signin');show('auth-view');
    message('Вы вышли из аккаунта. Личный прогресс отделён от гостевого режима.');
  }));

  const element = (tag, text, className) => {
    const node=document.createElement(tag);
    if (text !== undefined) node.textContent=text;
    if (className) node.className=className;
    return node;
  };
  function dashboardWork(row,done){
    const link=element('a',undefined,'ec-list-link');
    link.href='/account/works.html?work='+encodeURIComponent(row.id);
    const label=element('div');
    label.append(element('strong',row.title),element('p',examName(row.exam_type)+(done?' · выполнено':''),'ec-quiet'));
    link.append(label,element('span',done?'Результат →':'Начать →'));
    return link;
  }
  async function renderStudentHome(){
    const owner=cloud.user?.id,epoch=++homeEpoch,area=$('student-work-preview'),completion=$('student-completion');
    const active=()=>currentOwner(owner,'student')&&epoch===homeEpoch&&accountPage('student',location.hash)==='student-home';
    if(!active())return;
    area.replaceChildren(element('p','Загружаем задания…','ec-note'));completion.hidden=true;completion.replaceChildren();
    const [a,b,c]=await Promise.all([
      client.from('ec_assigned_works').select('id,title,exam_type,created_at').eq('student_id',owner).order('created_at',{ascending:false}).limit(200),
      client.from('ec_work_submissions').select('work_id,submitted_at').eq('student_id',owner).order('submitted_at',{ascending:false}).limit(200),
      client.from('ec_teacher_links').select('teacher_id,status').eq('student_id',owner)
    ]);
    if(!active())return;
    for(const r of [a,b,c])if(r.error)throw r.error;
    const all=a.data||[],submissions=b.data||[],done=new Set(submissions.map(x=>x.work_id)),pending=all.filter(w=>!done.has(w.id));
    area.replaceChildren();
    if(pending.length){for(const w of pending.slice(0,3))area.append(dashboardWork(w,false));if(pending.length>3)area.append(element('p','Ещё работ: '+(pending.length-3),'ec-note'));}
    else area.append(element('p','Новых заданий нет.','ec-note'));
    if(!(c.data||[]).some(x=>x.status==='accepted')){
      const invite=element('a','Подключить преподавателя','ec-link');invite.href='#link-section';area.append(invite);
    }
    const completedParam=new URLSearchParams(location.search).get('completed');
    const last=(completedParam&&all.find(w=>w.id===completedParam&&done.has(w.id)))||submissions.map(x=>all.find(w=>w.id===x.work_id)).find(Boolean);
    if(last){
      const result=await client.rpc('ec_student_work_result',{p_work:last.id});
      if(!active())return;
      const data=result.error?null:result.data;
      const label=completedParam===last.id?'Работа отправлена':'Последняя выполненная работа';
      completion.append(element('strong',label),element('p',last.title+' · '+examName(last.exam_type)));
      if(data&&['published','provisional'].includes(data.state)){
        const items=(data.items||[]).filter(i=>i.status!=='excluded');
        const scored=items.filter(i=>Number.isInteger(i.earned_points)&&Number.isInteger(i.max_points)&&i.max_points>0);
        const total=scored.reduce((n,i)=>n+i.max_points,0),earned=scored.reduce((n,i)=>n+i.earned_points,0);
        if(total)completion.append(element('p',(data.state==='provisional'||scored.length<items.length?'Проверенная часть: ':'Баллы: ')+earned+' из '+total));
        else if(data.state==='provisional')completion.append(element('p','Ожидает проверки преподавателем.'));
      }else if(data?.state==='waiting')completion.append(element('p','Ожидает проверки преподавателем.'));
      const more=element('a','Посмотреть результат','ec-link');more.href='/account/works.html?work='+encodeURIComponent(last.id);completion.append(more);completion.hidden=false;
    }
  }
  async function renderTeacherHome(){
    const owner=cloud.user?.id,epoch=++homeEpoch;
    const active=()=>currentOwner(owner,'teacher')&&epoch===homeEpoch&&accountPage('teacher',location.hash)==='teacher-home';
    if(!active())return;
    $('teacher-queue-summary').textContent='Письменные решения';
    $('teacher-student-summary').textContent='→';
    const [r,l]=await Promise.all([
      client.from('ec_teacher_results').select('submission_id').eq('teacher_id',owner).eq('written_file',true).eq('status','pending').limit(1000),
      client.from('ec_teacher_links').select('student_id,status').eq('teacher_id',owner).limit(1000)
    ]);
    if(!active())return;
    if(!r.error){const count=new Set((r.data||[]).map(x=>x.submission_id)).size;$('teacher-queue-summary').textContent=count?'Работ на проверку: '+count:'Письменные решения и публикация';}
    if(!l.error){const count=new Set((l.data||[]).filter(x=>x.status==='accepted').map(x=>x.student_id)).size;const pending=new Set((l.data||[]).filter(x=>x.status==='pending').map(x=>x.student_id)).size;$('teacher-student-summary').textContent=(pending?'Новые заявки: '+pending:'Ученики: '+count)+' →';}
  }
  function actionButton(title, handler) {
    const btn=element('button',title,'button muted');
    btn.type='button';btn.addEventListener('click',()=>run(btn,handler));return btn;
  }
  function invitationDetails(title, className='compact-details') {
    const details=element('details',undefined,className);
    details.append(element('summary',title));
    return details;
  }
  async function renderTeacherInvites(section,activeCheck=()=>true) {
    const uid=cloud.user.id;
    const invites=await client.from('ec_teacher_invites').select('code,exam_type,expires_at')
      .eq('teacher_id',uid).gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false});
    if(!activeCheck())return;if(invites.error)throw invites.error;
    const active=(invites.data||[]).filter(row=>new Date(row.expires_at)>new Date());
    const current=active.find(row=>row.exam_type==='any');
    const card=element('div',undefined,'invite-card');
    const status=element('p',undefined,'small invite-status');status.setAttribute('role','status');status.hidden=true;
    const feedback=text=>{status.hidden=false;status.textContent=text;};
    function copyCode(row){
      const button=actionButton(row.code,async()=>{
        await navigator.clipboard.writeText(row.code);feedback('Код скопирован.');
      });
      button.className='invite-code';button.title='Скопировать код';button.setAttribute('aria-label','Скопировать код '+row.code);
      return button;
    }
    function copyLink(row,primary=false){
      const button=actionButton('Скопировать ссылку',async()=>{
        const url=new URL('/account/',location.origin);
        url.searchParams.set('role','student');
        if(row.exam_type!=='any')url.searchParams.set('exam',row.exam_type);
        url.searchParams.set('invite',row.code);
        await navigator.clipboard.writeText(url.href);feedback('Ссылка скопирована. Передайте её ученику лично.');
      });
      if(primary)button.className='button primary';
      return button;
    }
    function revoke(row){
      const button=actionButton('Отозвать',async()=>{
        if(!confirm('Отозвать это приглашение? Уже подтверждённые связи сохранятся.'))return;
        const {error}=await client.from('ec_teacher_invites').delete().eq('code',row.code).eq('teacher_id',uid);
        if(error)throw error;await renderLinks();message('Приглашение отозвано.');
      });
      button.className='compact-action danger-action';return button;
    }
    card.append(element('h4','Приглашение ученика'));
    if(current){

      const row=element('div',undefined,'invite-main');
      row.append(copyCode(current),copyLink(current,true));card.append(row);
    }else{
      const create=actionButton('Создать приглашение',async()=>{
        const bytes=crypto.getRandomValues(new Uint8Array(10));
        const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        const code='EC-'+Array.from(bytes,n=>alphabet[n%alphabet.length]).join('');
        const {error}=await client.from('ec_teacher_invites').insert({code,teacher_id:uid,exam_type:'any'});
        if(error)throw error;await renderLinks();message('Приглашение создано.');
      });
      create.className='button primary';
      card.append(create);
    }
    if(active.length){
      const management=invitationDetails('Управление приглашениями');
      if(current){
        const row=element('div',undefined,'invite-secondary');
        row.append(element('span','Основное приглашение'),revoke(current));management.append(row);
      }
      for(const invite of active.filter(row=>row!==current)){
        const row=element('div',undefined,'invite-secondary');
        row.append(element('span',invite.exam_type==='any'?'ОГЭ и ЕГЭ':examName(invite.exam_type),'small'),copyCode(invite),copyLink(invite),revoke(invite));
        management.append(row);
      }
      card.append(management);
    }
    card.append(status);section.append(card);
  }
  async function renderLinks() {
    const section=$('link-section'),uid=cloud.user?.id,activeRole=profile?.role,epoch=++linkEpoch;
    const active=()=>currentOwner(uid,activeRole)&&epoch===linkEpoch;
    if(!active())return;section.replaceChildren();
    const teacher=activeRole==='teacher';
    if(teacher){
      const header=element('div',undefined,'students-heading');
      header.append(element('h3','Ученики и классы'));section.append(header);
      await renderTeacherInvites(section,active);if(!active())return;
    } else {
      section.append(element('h3','Мои преподаватели'));
      const inviteDetails=invitationDetails('Подключить преподавателя');inviteDetails.open=!!validInvite;
      const row=element('div',undefined,'link-row');
      const input=element('input');input.placeholder='EC-XXXXXXXXXX';input.maxLength=13;input.setAttribute('aria-label','Код приглашения');input.value=validInvite || (/^EC-[A-Z0-9]{10}$/.test(cloud.user?.user_metadata?.invite_code||'') ? cloud.user.user_metadata.invite_code : '');input.autocomplete='off';input.autocapitalize='characters';
      const examLabel=element('label','Направление подготовки');const chosenExam=examSelect(profile.target_exam);examLabel.append(chosenExam);
      row.append(input,examLabel,actionButton('Подключить',async () => {
        const code=input.value.trim().toUpperCase();
        if(!/^EC-[A-Z0-9]{10}$/.test(code))throw new Error('Проверьте код: EC- и 10 букв или цифр.');
        if(!confirm('Отправить преподавателю заявку с вашим именем? Самостоятельная подготовка останется личной.'))return;
        const requestOwner=cloud.user?.id;if(!requestOwner||profile.role!=='student')throw new Error('Войдите как ученик.');
        if(chosenExam.value!==profile.target_exam){await cloud.updateProfile({full_name:profile.full_name,role:'student',target_exam:chosenExam.value});profile=await cloud.getProfile();if(cloud.user?.id!==requestOwner||profile?.role!=='student')return;$('profile-exam').value=profile.target_exam;$('continue-link').href=profile.target_exam==='ege'?'/ege/':'/oge/?mode=student';try{localStorage.setItem('easy-chem-entry-preference-v1',JSON.stringify({role:'student',exam:profile.target_exam}));}catch(_){} }
        const {data,error}=await client.rpc('ec_redeem_invite',{p_code:code});
        if(error)throw error;
        if(cloud.user?.id!==requestOwner)return;
        message('Преподаватель: '+data+'. Статус заявки указан ниже.');
        await renderLinks();
      }));
      inviteDetails.append(row);section.append(inviteDetails);
    }
    const links=await client.from('ec_teacher_links').select('teacher_id,student_id,exam_type,teacher_name,student_name,status').eq(teacher?'teacher_id':'student_id',uid).order('requested_at',{ascending:false});
    if(!active())return;if(links.error)throw links.error;
    const allLinks=links.data||[];
    const pending=allLinks.filter(link=>link.status==='pending'),accepted=allLinks.filter(link=>link.status==='accepted');
    if(!teacher&&!allLinks.length)section.append(element('p','Связанных кабинетов пока нет.','small'));
    const pendingPanel=element('div',undefined,'student-list');
    const acceptedPanel=element('div',undefined,'student-list');
    const summaries=new Map();
    if(teacher){
      if(pending.length){pendingPanel.append(element('h4','Новые заявки'));section.append(pendingPanel);}
      acceptedPanel.append(element('h4','Ученики'));
      if(!accepted.length)acceptedPanel.append(element('p','Пока нет подтверждённых учеников.','small'));
      section.append(acceptedPanel);
    }
    const consent=await client.from('ec_practice_sharing').select('teacher_id,student_id,exam_type,scope').eq(teacher?'teacher_id':'student_id',uid);
    if(!active())return;if(consent.error)throw consent.error;
    for(const link of links.data||[]) {
      const row=element('div',undefined,'link-row');
      const name=profile.role==='teacher'?link.student_name:link.teacher_name;
      row.append(element('span',(name||'Участник')+' · '+(link.exam_type==='ege'?'ЕГЭ':'ОГЭ')+
        ' · '+(link.status==='accepted'?'Подтверждено':'Ожидает подтверждения')));
      if(link.status==='accepted'){
        const grant=(consent.data||[]).find(c=>c.teacher_id===link.teacher_id&&c.student_id===link.student_id&&c.exam_type===link.exam_type);
        if(profile.role==='student'){
          const label=element('label','Самостоятельные тренировки:');
          const select=element('select');
          for(const [value,title] of [['none','Оставить личными'],['summary','Делиться статистикой'],['all','Делиться статистикой и ошибками']]){
            const option=element('option',title);option.value=value;select.append(option);
          }
          select.value=grant?.scope||'none';label.append(select);row.append(label);
          row.append(actionButton('Сохранить доступ',async()=>{
            const keys={teacher_id:link.teacher_id,student_id:cloud.user.id,exam_type:link.exam_type};
            if(select.value==='none'){
              const {error}=await client.from('ec_practice_sharing').delete().match(keys);if(error)throw error;
            }else{
              if(!confirm('Разрешить этому преподавателю видеть выбранные данные самостоятельной подготовки '+examName(link.exam_type)+'? Доступ можно отозвать.'))return;
              const change={scope:select.value,updated_at:new Date().toISOString()};const write=grant?client.from('ec_practice_sharing').update(change).match(keys):client.from('ec_practice_sharing').insert({...keys,...change});const {data,error}=await write.select('scope').single();if(error)throw error;if(!data)throw new Error('Настройки не сохранены. Обновите список.');
            }
            await renderLinks();message('Настройки доступа сохранены.');
          }));
        }else if(grant){
          const a=element('a','Самостоятельные тренировки ученика','button muted');
          a.href='/account/practice.html?student='+encodeURIComponent(link.student_id)+'&exam='+link.exam_type;row.append(a);
        }else row.append(element('p','Самостоятельные тренировки остаются личными.','small'));
      }
      if(teacher&&link.status==='pending'){
        row.append(actionButton('Подтвердить ученика',async()=>{
          const {data,error}=await client.from('ec_teacher_links')
            .update({status:'accepted',accepted_at:new Date().toISOString()})
            .eq('teacher_id',cloud.user.id).eq('student_id',link.student_id).eq('exam_type',link.exam_type).eq('status','pending').select('status');
          if(error)throw error;if(!data?.length){await renderLinks();throw new Error('Заявка уже изменилась. Список обновлён.');}await renderLinks();message('Ученик подтверждён.');
        }));
      }
      row.append(actionButton(link.status==='pending'?(profile.role==='teacher'?'Отклонить заявку':'Отменить заявку'):'Разорвать связь',async()=>{
        if(!confirm('Удалить '+(link.status==='pending'?'заявку':'связь')+' с '+(name||'участником')+'?'))return;
        const {error}=await client.from('ec_teacher_links').delete()
          .eq('teacher_id',link.teacher_id).eq('student_id',link.student_id).eq('exam_type',link.exam_type);
        if(error)throw error;await renderLinks();message('Связь удалена.');
      }));
      if(teacher&&link.status==='accepted'){
        const detail=element('details',undefined,'student-profile');
        const summary=element('summary',(name||'Ученик')+' · '+examName(link.exam_type));
        detail.append(summary,row);acceptedPanel.append(detail);
        summaries.set(link.student_id+':'+link.exam_type,summary);
      }else if(teacher)pendingPanel.append(row);
      else {const detail=invitationDetails((name||'Преподаватель')+' · '+examName(link.exam_type)+(link.status==='pending'?' · заявка':''),'student-profile');detail.append(row);section.append(detail);}
    }
    await renderClasses(section,allLinks,summaries,active);
  }
  function examSelect(value) {
    const select=element('select');
    select.setAttribute('aria-label','Экзамен');
    for(const [key,label] of [['oge','ОГЭ'],['ege','ЕГЭ']]){
      const option=element('option',label);option.value=key;select.append(option);
    }
    select.value=value==='ege'?'ege':'oge';return select;
  }
  const examName=value=>value==='ege'?'ЕГЭ':'ОГЭ';
  async function renderClasses(section,links,summaries,active=()=>true) {
    const uid=cloud.user.id;
    const teacher=profile.role==='teacher';
    const classQuery=client.from('ec_classes').select('id,teacher_id,exam_type,name').order('name');
    const memberQuery=client.from('ec_class_members').select('class_id,teacher_id,student_id,exam_type');
    const [classes,members]=await Promise.all([
      teacher?classQuery.eq('teacher_id',uid):classQuery,
      teacher?memberQuery.eq('teacher_id',uid):memberQuery.eq('student_id',uid)
    ]);
    if(!active())return;if(classes.error)throw classes.error;if(members.error)throw members.error;
    const entries=members.data||[],groups=(classes.data||[]).filter(g=>teacher?g.teacher_id===uid:entries.some(m=>m.class_id===g.id&&m.student_id===uid));
    const confirmed=links.filter(l=>l.status==='accepted');
    const panel=element('div',undefined,'section');
    panel.append(element('h3',teacher?'Мои классы':'Мои учебные группы'));
    section.append(panel);
    if(teacher){
      const name=element('input');name.placeholder='Например, 9А или группа ЕГЭ';name.maxLength=100;name.setAttribute('aria-label','Название класса');
      const track=examSelect('oge');
      const create=invitationDetails('＋ Создать класс');
      const row=element('div',undefined,'class-create-form');
      row.append(name,track,actionButton('Создать',async()=>{
        const value=name.value.trim();if(!value)throw new Error('Введите название класса.');
        const {error}=await client.from('ec_classes').insert({teacher_id:uid,exam_type:track.value,name:value});
        if(error)throw error;await renderLinks();message('Класс создан.');
      }));
      create.append(row);panel.append(create);
    }
    if(!groups.length)panel.append(element('p',teacher?'Классов пока нет.':'Вы пока не состоите в учебной группе.','small'));
    for(const group of groups){
      const own=entries.filter(m=>m.class_id===group.id);
      const block=teacher?invitationDetails(group.name+' · '+examName(group.exam_type)+' · '+own.length+' уч.','student-profile'):element('div',undefined,'section');
      if(!teacher)block.append(element('h4',group.name+' · '+examName(group.exam_type)));
      if(teacher){
        for(const m of own){
          const link=confirmed.find(l=>l.student_id===m.student_id&&l.exam_type===group.exam_type);
          const row=element('div',undefined,'link-row');row.append(element('span',link?.student_name||'Ученик'));
          row.append(actionButton('Убрать из класса',async()=>{
            if(!confirm('Убрать ученика из класса? Связь с преподавателем сохранится.'))return;
            const {error}=await client.from('ec_class_members').delete().eq('class_id',group.id).eq('student_id',m.student_id).eq('teacher_id',uid);
            if(error)throw error;await renderLinks();message('Ученик исключён из класса.');
          }));block.append(row);
        }
        const available=confirmed.filter(l=>l.exam_type===group.exam_type&&!own.some(m=>m.student_id===l.student_id));
        if(available.length){
          const picker=element('select');picker.setAttribute('aria-label','Ученик для добавления');
          for(const l of available){const opt=element('option',l.student_name||'Ученик');opt.value=l.student_id;picker.append(opt);}
          const add=element('div',undefined,'link-row');add.append(picker,actionButton('Добавить в класс',async()=>{
            const {error}=await client.from('ec_class_members').insert({class_id:group.id,teacher_id:uid,student_id:picker.value,exam_type:group.exam_type});
            if(error)throw error;await renderLinks();message('Ученик добавлен.');
          }));block.append(add);
        }else block.append(element('p','Нет других подтверждённых учеников этого направления.','small'));
        const actions=element('div',undefined,'link-row');
        actions.append(actionButton('Переименовать',async()=>{
          const value=prompt('Новое название класса',group.name);if(value===null)return;
          const name=value.trim();if(!name||name.length>100)throw new Error('Название должно содержать от 1 до 100 символов.');
          const {data,error}=await client.from('ec_classes').update({name}).eq('id',group.id).eq('teacher_id',uid).select('id');
          if(error)throw error;if(!data?.length)throw new Error('Класс не найден.');
          await renderLinks();message('Название изменено.');
        }),actionButton('Удалить класс',async()=>{
          if(!confirm('Удалить класс? Связи с учениками сохранятся.'))return;
          const {error}=await client.from('ec_classes').delete().eq('id',group.id).eq('teacher_id',uid);
          if(error)throw error;await renderLinks();message('Класс удалён.');
        }));block.append(actions);
      }else{
        const link=confirmed.find(l=>l.teacher_id===group.teacher_id&&l.exam_type===group.exam_type);
        block.append(element('p','Преподаватель: '+(link?.teacher_name||'Преподаватель'),'small'));
        block.append(actionButton('Покинуть группу',async()=>{
          if(!confirm('Покинуть группу? Связь с преподавателем сохранится.'))return;
          const {error}=await client.from('ec_class_members').delete().eq('class_id',group.id).eq('student_id',uid);
          if(error)throw error;await renderLinks();message('Вы покинули группу.');
        }));
      }
      panel.append(block);
    }
    if(teacher&&groups.length){
      for(const link of confirmed){
        const groupIds=entries.filter(m=>m.student_id===link.student_id&&m.exam_type===link.exam_type).map(m=>m.class_id);
        const names=groups.filter(group=>groupIds.includes(group.id)).map(group=>group.name);
        const summary=summaries.get(link.student_id+':'+link.exam_type);
        if(summary)summary.append(element('span',names.length?names.join(', '):'Без класса','student-group'));
      }
    }
  }
  if (!cloud?.configured) show('not-configured');
  else {
    show('auth-view');setTab(validInvite?'signup':'signin');
    let loadTimer;
    cloud.onChange(()=>{
      clearTimeout(loadTimer);
      loadTimer=setTimeout(()=>{
        const user=cloud.user;
        if(cloud.passwordRecovery && user){show('recovery-view');return;}
        if(!user && loadedUser){loadedUser=null;profile=null;homeEpoch++;linkEpoch++;$('link-section').replaceChildren();$('student-work-preview').replaceChildren();$('student-completion').replaceChildren();show('auth-view');}
        if(user && !busy && loadedUser!==user.id)loadUser().catch(e=>{loadedUser=null;message(e.message,true);});
      },0);
    });
  }
})();
