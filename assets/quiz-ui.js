/* Easy-Chem shared quiz UI v1: works with the OGE and EGE adapters.
   This file never changes task statements, answers, scoring or saved progress. */
(() => {
  "use strict";
  const root = document.getElementById("app-content");
  if (!root) return;
  const touch = () => window.matchMedia?.("(pointer: coarse)").matches === true;
  const numeric = text => String(text ?? "").replace(/\D/g, "");
  let pending = null;

  function enhanceInput(input) {
    if (input.dataset.ecPadReady === "1" || !touch()) return;
    const marked = input.hasAttribute("data-ec-keypad");
    const ogeNumeric = input.id === "student-answer" &&
      input.type === "text" && input.getAttribute("inputmode") === "numeric";
    if (!marked && !ogeNumeric) return;
    const digits = (input.dataset.ecDigits || "1234567890")
      .replace(/[^0-9]/g,"");
    if (!digits) return;
    const max = Math.min(12, Math.max(1, Number(input.dataset.ecMaxLength || 12) || 12));
    input.dataset.ecPadReady = "1";
    input.dataset.ecPadLimit = String(max);
    input.readOnly = true;
    input.setAttribute("inputmode","none");
    const pad = document.createElement("div");
    pad.className = "ec-number-pad";
    pad.setAttribute("role", "group");
    pad.setAttribute("aria-label", "Цифровой ввод ответа");
    pad.innerHTML = '<p class="ec-number-pad-hint">Выбирай цифры кнопками — клавиатура не нужна.</p>' +
      '<div class="ec-number-pad-keys">' +
      [...new Set(digits)].map(d => '<button type="button" data-ec-digit="'+d+'" aria-label="Цифра '+d+'">'+d+'</button>').join("") +
      '<button type="button" data-ec-back aria-label="Удалить последнюю цифру">⌫</button>' +
      '<button type="button" data-ec-clear>Очистить</button></div>';
    input.insertAdjacentElement("afterend", pad);
  }

  function enhance() {
    root.querySelectorAll('#student-answer, #q-answer[data-ec-keypad]').forEach(enhanceInput);
  }

  root.addEventListener("click", event => {
    const button = event.target.closest("[data-ec-digit], [data-ec-back], [data-ec-clear]");
    if (!button || !root.contains(button)) return;
    const pad = button.closest(".ec-number-pad");
    const input = pad?.previousElementSibling;
    if (!input || input.dataset.ecPadReady !== "1") return;
    const limit = Number(input.dataset.ecPadLimit || 12);
    if (button.hasAttribute("data-ec-digit") && numeric(input.value).length < limit) {
      input.value += button.dataset.ecDigit;
    } else if (button.hasAttribute("data-ec-back")) {
      input.value = input.value.slice(0,-1);
    } else if (button.hasAttribute("data-ec-clear")) {
      input.value = "";
    } else return;
    // In EGE this fires the existing draft-saving listener; OGE reads the field at submit.
    input.dispatchEvent(new Event("input", {bubbles:true}));
  });

  const actions = new Set([
    "student-submit-answer", "student-next-question", "quiz-submit", "quiz-next"
  ]);
  document.addEventListener("click", event => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (!actions.has(action) || !root.contains(event.target)) return;
    const ticket = {action, previous:root.firstElementChild};
    pending = ticket;
    // A validation error may prevent rendering; do not unexpectedly scroll later.
    window.setTimeout(() => { if (pending === ticket) pending = null; }, 750);
  }, true);

  function scrollToCurrent(action) {
    const finished = root.querySelector(".student-finish, .eg-finish");
    const question = root.querySelector(".student-task-statement, .eg-task-content");
    const feedback = root.querySelector(".student-feedback, .eg-result");
    // Preserve the entire statement and options in the reading flow after checking.
    const target = finished || question || feedback ||
      root.querySelector(".student-work-card, .eg-task");
    if (!target) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const offset = 12;
      const top = window.scrollY + target.getBoundingClientRect().top - offset;
      window.scrollTo({top:Math.max(0,top),behavior:"instant"});
    }));
  }

  const observer = new MutationObserver(() => {
    enhance();
    if (!pending || root.firstElementChild === pending.previous) return;
    const action = pending.action;
    pending = null;
    scrollToCurrent(action);
  });
  observer.observe(root,{childList:true,subtree:true});
  enhance();
  // The same answer/solution summary for both exams. Callers supply an HTML-escaping
  // chemistry formatter (chemDisplay/chem), never raw untrusted HTML.
  function answerSummary(given,expected,format) {
    const safe = typeof format === "function" ? format :
      value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    return '<div class="ec-answer-summary">' +
      '<div><span>Твой ответ</span><strong>'+safe(given??"—")+'</strong></div>' +
      '<div><span>Правильный ответ</span><strong>'+safe(expected??"—")+'</strong></div></div>';
  }
  window.EasyChemQuizUI = Object.freeze({version:"1.1", enhance, answerSummary});
})();