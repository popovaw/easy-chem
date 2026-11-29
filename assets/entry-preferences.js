/* Local navigation preference only. This is not registration or authentication. */
(() => {
  'use strict';
  const KEY = 'easy-chem-entry-preference-v1';
  const exams = new Set(['oge', 'ege']);
  const roles = new Set(['student', 'teacher']);
  const params = new URLSearchParams(location.search);

  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY));
      return value && roles.has(value.role) && exams.has(value.exam)
        ? {role:value.role, exam:value.exam} : null;
    } catch (_) { return null; }
  }
  function save(value) {
    const next = {role:roles.has(value.role)?value.role:'student', exam:exams.has(value.exam)?value.exam:'oge'};
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (_) { /* Private storage may be unavailable. */ }
    return next;
  }
  function route(value) {
    return value.role === 'teacher'
      ? '/teacher/?exam=' + value.exam
      : value.exam === 'ege' ? '/ege/' : '/oge/?mode=student';
  }
  const saved = read();
  const path = location.pathname;
  if (path === '/' || path === '/index.html') {
    if (saved && params.get('choose') !== '1') {
      location.replace(route(saved));
      return;
    }
  }
  if (path === '/student/' || path === '/student/index.html') {
    if (saved) {
      location.replace(route({...saved,role:'student'}));
      return;
    }
  }

  function current() {
    const role = path.startsWith('/teacher/') || (path.startsWith('/oge/') && params.get('mode') === 'teacher')
      ? 'teacher' : 'student';
    const exam = path.startsWith('/oge/') ? 'oge' : path.startsWith('/ege/') || path.startsWith('/chemfit/') ? 'ege'
      : exams.has(params.get('exam')) ? params.get('exam') : saved?.exam || 'oge';
    return {role,exam};
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-entry-role]').forEach(link => {
      link.addEventListener('click', event => {
        event.preventDefault();
        const selected = save({role:link.dataset.entryRole,exam:link.dataset.entryExam || 'oge'});
        location.assign(link.pathname.startsWith('/account/') ? link.href : route(selected));
      });
    });

    const active = current();
    document.querySelectorAll('[data-exam-switch]').forEach(input => {
      input.value = active.exam;
      input.addEventListener('change', () => location.assign(route(save({...active,exam:input.value}))));
    });
    document.querySelectorAll('[data-role-switch]').forEach(input => {
      input.value = active.role;
      input.addEventListener('change', () => location.assign(route(save({...active,role:input.value}))));
    });
    document.querySelectorAll('[data-exam-name]').forEach(node => {
      node.textContent = active.exam === 'ege' ? 'ЕГЭ' : 'ОГЭ';
    });
    document.querySelectorAll('[data-exam-panel]').forEach(panel => {
      panel.hidden = panel.dataset.examPanel !== active.exam;
    });
  });
  window.EasyChemEntry = {read,save,route};
})();
