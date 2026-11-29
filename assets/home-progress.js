/* Homepage preview of genuine daily OGE progress; no tracker or third-party calls. */
(() => {
  'use strict';
  const storageKey = 'oge-teacher-cabinet-demo-v1';
  const day = value => new Date(value).toISOString().slice(0, 10);

  function refreshDailyProgress() {
    const countNode = document.querySelector('[data-home-daily-count]');
    const fill = document.querySelector('[data-home-progress-fill]');
    const bar = document.querySelector('[data-home-progressbar]');
    const message = document.querySelector('[data-home-progress-message]');
    if (!countNode || !fill || !bar || !message) return;
    let count = 0;
    try {
      const state = JSON.parse(localStorage.getItem(storageKey));
      const activities = Array.isArray(state?.studentActivity) ? state.studentActivity : [];
      const today = day(Date.now());
      count = Math.min(5, activities.filter(item => typeof item.at === 'number' && day(item.at) === today).length);
    } catch (_) {
      /* No saved OGE answers in this browser yet. */
    }
    countNode.textContent = String(count);
    fill.style.width = `${count * 20}%`;
    bar.setAttribute('aria-valuenow', String(count));
    message.textContent = count === 0 ? 'Одно решённое задание — уже шаг вперёд.' :
      count === 5 ? 'Цель достигнута! Ты можешь собой гордиться. 💜' :
      `Уже ${count} из 5. Ты движешься вперёд — в своём темпе.`;
  }

  function initFilters() {
    const filters = [...document.querySelectorAll('[data-topic-filter]')];
    const cards = [...document.querySelectorAll('[data-topic-group]')];
    filters.forEach(button => button.addEventListener('click', () => {
      const selected = button.dataset.topicFilter;
      filters.forEach(item => {
        const active = item === button;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      cards.forEach(card => {
        card.hidden = selected !== 'all' && !card.dataset.topicGroup.split(' ').includes(selected);
      });
    }));
  }

  document.addEventListener('DOMContentLoaded', () => {
    refreshDailyProgress();
    initFilters();
  });
  window.addEventListener('pageshow', refreshDailyProgress);
})();
