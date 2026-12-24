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
      const cloud=window.EasyChemCloud;
      const updateHome=()=>{link.href=cloud?.user&&!cloud.passwordRecovery?'/account/#home':'/';};
      updateHome();cloud?.onChange?.(updateHome);
      link.setAttribute('aria-label','Easy-Chem — на главную');
      const mark=document.createElement('span');mark.className='easy-brand-mark';mark.textContent='Ec';
      link.append(mark,document.createTextNode('Easy-Chem'));
      const title=document.createElement('span');title.className='easy-module-name';
      title.textContent=location.pathname.startsWith('/oge/')?'ОГЭ':location.pathname.startsWith('/ege/')?'ЕГЭ':location.pathname.startsWith('/chemfit/')?'ChemFit':'';
      bar.append(link,title);
      document.body.prepend(bar);
    }

    document.querySelectorAll('[data-install-app]').forEach(button => {
      button.addEventListener('click', install);
    });
  });
})();
