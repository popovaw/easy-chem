(() => {
  'use strict';
  const cloud = window.EasyChemCloud;
  const $ = id => document.getElementById(id);
  const client = cloud?.client;
  const params = new URLSearchParams(location.search);
  let tab = 'signup', profile = null, loadedUser = null, busy = false;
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
  function renderTeacherPage(){const teacher=profile?.role==='teacher';const settings=teacher&&location.hash==='#profile-settings',students=teacher&&location.hash==='#link-section';$('teacher-home').hidden=!teacher||settings||students;$('link-section').hidden=teacher&&!students;$('profile-settings').hidden=teacher&&!settings;$('profile-settings').open=!teacher||settings;}
  function show(id) {
    ['not-configured','auth-view','profile-view','recovery-view'].forEach(key => $(key).hidden = key !== id);
    const teacher=id==='profile-view'&&profile?.role==='teacher';document.body.classList.toggle('teacher-account',teacher);$('teacher-nav').hidden=!teacher;renderTeacherPage();
  }
  window.addEventListener('hashchange',()=>{if(profile?.role==='teacher'){renderTeacherPage();}});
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
    const user = cloud.user;
    if (cloud.passwordRecovery && user) {show('recovery-view');return;}
    if (!user) { loadedUser = null; profile = null; show('auth-view');return; }
    if (loadedUser === user.id && profile) { show('profile-view');return; }
    loadedUser = user.id;
    profile = await cloud.getProfile();
    if (!profile) {
      const metadata = user.user_metadata || {};
      await cloud.updateProfile({full_name:metadata.full_name||'Ученик',
        role:metadata.role||role, target_exam:metadata.target_exam||exam});
      profile = await cloud.getProfile();
    }
    $('greeting').textContent = 'Привет, ' + (profile.full_name || 'друг') + '!';
    $('account-email').textContent = user.email || '';
    $('profile-name').value = profile.full_name || '';
    $('profile-exam').value = profile.target_exam || 'oge';
    $('profile-role').value = profile.role || 'student';$('profile-exam-label').hidden=profile.role==='teacher';
    $('student-works-link').hidden=profile.role==='teacher';
    $('teacher-builder-link').hidden=true;
    $('profile-settings').open=profile.role!=='teacher';
    try { localStorage.setItem('easy-chem-entry-preference-v1',JSON.stringify({role:profile.role,exam:profile.target_exam})); } catch (_) {}
    $('continue-link').href = profile.role === 'teacher' ? '/teacher/' :
      profile.target_exam === 'ege' ? '/ege/' : '/oge/?mode=student';
    show('profile-view');
    if(profile.role==='teacher'){renderTeacherPage();}
    await renderLinks();
  }

  $('profile-role').addEventListener('change',()=>{$('profile-exam-label').hidden=$('profile-role').value==='teacher';});
  $('profile-form').addEventListener('submit', event => {
    event.preventDefault();
    run(event.submitter,async () => {
      await cloud.updateProfile({full_name:$('profile-name').value,role:$('profile-role').value,
        target_exam:$('profile-role').value==='teacher'?(profile.target_exam||'oge'):$('profile-exam').value});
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
    profile=null;loadedUser=null;
    show('auth-view');
    message('Вы вышли из аккаунта. Личный прогресс отделён от гостевого режима.');
  }));

  const element = (tag, text, className) => {
    const node=document.createElement(tag);
    if (text !== undefined) node.textContent=text;
    if (className) node.className=className;
    return node;
  };
  function actionButton(title, handler) {
    const btn=element('button',title,'button muted');
    btn.type='button';btn.addEventListener('click',()=>run(btn,handler));return btn;
  }
  async function renderLinks() {
    const section = $('link-section');
    section.replaceChildren();
    section.append(element('h3',profile.role === 'teacher'?'Мои ученики':'Мои преподаватели и репетиторы'));
    const help = element('p',profile.role === 'teacher'
      ? 'Создайте одно приглашение для ОГЭ и ЕГЭ. Ученик сам выбирает направление подготовки, а вы подтверждаете заявку.'
      : 'Введите код своего учителя или репетитора. Преподаватель подтвердит заявку. Самостоятельные тренировки остаются личными.','small');
    section.append(help);
    section.append(actionButton('Обновить список',async()=>{await renderLinks();message('Список обновлён.');}));
    if (profile.role === 'teacher') {
      const invites=await client.from('ec_teacher_invites').select('code,exam_type,expires_at').order('created_at',{ascending:false}).limit(10);
      if (invites.error) throw invites.error;
      const inviteRow=element('div',undefined,'link-row');
      inviteRow.append(actionButton('Создать приглашение',async () => {
        const bytes=crypto.getRandomValues(new Uint8Array(10));
        const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        const code='EC-'+Array.from(bytes,n=>alphabet[n%alphabet.length]).join('');
        const {error}=await client.from('ec_teacher_invites').insert({code,teacher_id:cloud.user.id,exam_type:'any'});
        if(error)throw error;await renderLinks();message('Приглашение создано. Скопируйте ссылку или код.');
      }));section.append(inviteRow);
      (invites.data||[]).filter(row=>new Date(row.expires_at)>new Date()).forEach(row=>{
        const div=element('div',undefined,'link-row');
        div.append(element('span',row.code+' · '+(row.exam_type==='any'?'Любой экзамен':examName(row.exam_type)),'code'));
        div.append(actionButton('Скопировать код',async()=>{await navigator.clipboard.writeText(row.code);message('Код скопирован.')}));
        div.append(actionButton('Скопировать ссылку для ученика',async()=>{
          const url=new URL('/account/',location.origin);url.searchParams.set('role','student');if(row.exam_type!=='any')url.searchParams.set('exam',row.exam_type);url.searchParams.set('invite',row.code);
          await navigator.clipboard.writeText(url.href);message('Ссылка скопирована. Передайте её ученику лично.');
        }));
        div.append(actionButton('Отозвать приглашение',async()=>{if(!confirm('Отозвать эту ссылку? Уже подтверждённые связи сохранятся.'))return;const {error}=await client.from('ec_teacher_invites').delete().eq('code',row.code).eq('teacher_id',cloud.user.id);if(error)throw error;await renderLinks();message('Приглашение отозвано.');}));
        section.append(div);
      });
    } else {
      const row=element('div',undefined,'link-row');
      const input=element('input');input.placeholder='EC-XXXXXXXXXX';input.maxLength=13;input.setAttribute('aria-label','Код приглашения');input.value=validInvite || (/^EC-[A-Z0-9]{10}$/.test(cloud.user?.user_metadata?.invite_code||'') ? cloud.user.user_metadata.invite_code : '');input.autocomplete='off';input.autocapitalize='characters';
      const examLabel=element('label','Направление подготовки');const chosenExam=examSelect(profile.target_exam);examLabel.append(chosenExam);
      row.append(input,examLabel,actionButton('Отправить заявку',async () => {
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
      section.append(row);
    }
    const links=await client.from('ec_teacher_links').select('teacher_id,student_id,exam_type,teacher_name,student_name,status').eq(profile.role==='teacher'?'teacher_id':'student_id',cloud.user.id).order('requested_at',{ascending:false});
    if(links.error)throw links.error;
    if(!links.data?.length)section.append(element('p','Связанных кабинетов пока нет.','small'));
    if(profile.role==='teacher')section.append(element('h4','Новые заявки и все связанные ученики'));
    const consent=await client.from('ec_practice_sharing').select('teacher_id,student_id,exam_type,scope').eq(profile.role==='teacher'?'teacher_id':'student_id',cloud.user.id);
    if(consent.error)throw consent.error;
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
      if(profile.role==='teacher'&&link.status==='pending'){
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
      }));if(profile.role==='teacher'&&link.status==='accepted'){const detail=element('details');detail.className='student-profile';detail.append(element('summary',(name||'Ученик')+' · '+examName(link.exam_type)),row);section.append(detail);}else section.append(row);
    }
    await renderClasses(section,links.data||[]);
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
  async function renderClasses(section,links) {
    const uid=cloud.user.id;
    const teacher=profile.role==='teacher';
    const classQuery=client.from('ec_classes').select('id,teacher_id,exam_type,name').order('name');
    const memberQuery=client.from('ec_class_members').select('class_id,teacher_id,student_id,exam_type');
    const [classes,members]=await Promise.all([
      teacher?classQuery.eq('teacher_id',uid):classQuery,
      teacher?memberQuery.eq('teacher_id',uid):memberQuery.eq('student_id',uid)
    ]);
    if(classes.error)throw classes.error;if(members.error)throw members.error;
    const groups=classes.data||[], entries=members.data||[];
    const confirmed=links.filter(l=>l.status==='accepted');
    const panel=element('div',undefined,'section');
    panel.append(element('h3',teacher?'Мои классы':'Мои учебные группы'));
    section.append(panel);
    if(teacher){
      const name=element('input');name.placeholder='Например, 9А или группа ЕГЭ';name.maxLength=100;name.setAttribute('aria-label','Название класса');
      const track=examSelect('oge');
      const row=element('div',undefined,'link-row');
      row.append(name,track,actionButton('Создать класс',async()=>{
        const value=name.value.trim();if(!value)throw new Error('Введите название класса.');
        const {error}=await client.from('ec_classes').insert({teacher_id:uid,exam_type:track.value,name:value});
        if(error)throw error;await renderLinks();message('Класс создан.');
      }));
      panel.append(row);
    }
    if(!groups.length)panel.append(element('p',teacher?'Классов пока нет. Для индивидуальных занятий создавать класс не нужно.':'Вы пока не состоите в учебной группе.','small'));
    for(const group of groups){
      const own=entries.filter(m=>m.class_id===group.id);
      const block=element('div',undefined,'section');
      block.append(element('h4',group.name+' · '+examName(group.exam_type)));
      if(teacher){
        block.append(element('p','Учеников: '+own.length,'small'));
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
    if(teacher){
      const individual=confirmed.filter(l=>!entries.some(m=>m.student_id===l.student_id&&m.exam_type===l.exam_type));
      panel.append(element('h3','Индивидуальные ученики'));
      if(!individual.length)panel.append(element('p','Пока нет учеников вне классов.','small'));
      for(const l of individual)panel.append(element('p',(l.student_name||'Ученик')+' · '+examName(l.exam_type),'small'));
    }
  }
  if (!cloud?.configured) show('not-configured');
  else {
    show('auth-view');setTab('signup');
    let loadTimer;
    cloud.onChange(()=>{
      clearTimeout(loadTimer);
      loadTimer=setTimeout(()=>{
        const user=cloud.user;
        if(cloud.passwordRecovery && user){show('recovery-view');return;}
        if(!user && loadedUser){loadedUser=null;profile=null;show('auth-view');}
        if(user && !busy && loadedUser!==user.id)loadUser().catch(e=>{loadedUser=null;message(e.message,true);});
      },0);
    });
  }
})();
