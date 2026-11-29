/* One PWA shell for Easy-Chem, OGE, EGE and ChemFit. */
(() => {
  'use strict';
  let deferredInstall = null;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', {scope:'/'}).catch(() => {
        /* Installation may still be possible, and the site remains usable online. */
      });
    });
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredInstall = event;
  });
  window.addEventListener('appinstalled', () => {
    deferredInstall = null;
    document.documentElement.classList.add('easy-installed');
  });

  function makeDialog() {
    const dialog = document.createElement('dialog');
    dialog.className = 'easy-install-dialog';
    const content = document.createElement('div');
    content.className = 'easy-dialog-inner';
    dialog.append(content);
    document.body.append(dialog);
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    return {dialog, content};
  }

  function showGuide() {
    const {dialog, content} = makeDialog();
    const title = document.createElement('h2');
    title.textContent = 'Easy-Chem на главном экране';
    const intro = document.createElement('p');
    intro.textContent = isIOS()
      ? 'Откройте Easy-Chem в Safari, затем добавьте его как приложение:'
      : 'Если автоматическая установка недоступна, можно добавить сайт через меню браузера:';
    const steps = document.createElement('ol');
    const labels = isIOS()
      ? ['Нажмите «Поделиться» в Safari.', 'Выберите «На экран „Домой“».', 'Нажмите «Добавить».']
      : ['Откройте меню браузера.', 'Найдите «Установить приложение» или «Добавить на главный экран».', 'Подтвердите добавление.'];
    labels.forEach(label => {
      const item = document.createElement('li');
      item.textContent = label;
      steps.append(item);
    });
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Понятно';
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => dialog.remove());
    content.append(title, intro, steps, close);
    dialog.showModal();
    close.focus();
  }

  async function install() {
    if (standalone()) return;
    if (!deferredInstall) {
      showGuide();
      return;
    }
    const prompt = deferredInstall;
    deferredInstall = null;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch (_) {
      showGuide();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (standalone()) document.documentElement.classList.add('easy-installed');

    if (!document.body.hasAttribute('data-easy-home')) {
      const bar = document.createElement('div');
      bar.className = 'easy-module-bar';
      bar.setAttribute('role','navigation');
      bar.setAttribute('aria-label','Навигация Easy-Chem');
      const link = document.createElement('a');
      link.href = '/';
      link.textContent = '♡ Easy-Chem';
      const controls = document.createElement('div');
      controls.className = 'easy-module-controls';
      const examLabel = document.createElement('label');
      examLabel.textContent = 'Экзамен ';
      const examSelect = document.createElement('select');
      examSelect.setAttribute('aria-label','Выбор экзамена');
      [['oge','ОГЭ'],['ege','ЕГЭ']].forEach(([value,label]) => examSelect.add(new Option(label,value)));
      const roleLabel = document.createElement('label');
      roleLabel.textContent = 'Режим ';
      const roleSelect = document.createElement('select');
      roleSelect.setAttribute('aria-label','Ученик или преподаватель');
      [['student','Ученик'],['teacher','Преподаватель']].forEach(([value,label]) => roleSelect.add(new Option(label,value)));
      const routeParams = new URLSearchParams(location.search);
      const isTeacher = location.pathname.startsWith('/teacher/') || (location.pathname.startsWith('/oge/') && routeParams.get('mode') === 'teacher');
      examSelect.value = location.pathname.startsWith('/oge/') ? 'oge' : (routeParams.get('exam') === 'oge' ? 'oge' : 'ege');
      roleSelect.value = isTeacher ? 'teacher' : 'student';
      function switchSection() {
        const choice = {role:roleSelect.value,exam:examSelect.value};
        try { localStorage.setItem('easy-chem-entry-preference-v1',JSON.stringify(choice)); } catch (_) {}
        const target = choice.role === 'teacher' ? '/teacher/?exam='+choice.exam
          : choice.exam === 'ege' ? '/ege/' : '/oge/?mode=student';
        location.assign(target);
      }
      examSelect.addEventListener('change',switchSection);
      roleSelect.addEventListener('change',switchSection);
      examLabel.append(examSelect);
      roleLabel.append(roleSelect);
      controls.append(examLabel,roleLabel);
      const account=document.createElement('a');
      account.href='/account/';
      account.textContent='☁ Мой аккаунт';
      account.className='easy-account-link';
      controls.append(account);
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('data-install-app','');
      button.textContent = 'На главный экран';
      controls.append(button);
      bar.append(link,controls);
      document.body.prepend(bar);
    }

    document.querySelectorAll('[data-install-app]').forEach(button => {
      button.addEventListener('click', install);
    });
  });
})();
