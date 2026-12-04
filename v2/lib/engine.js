/* Easy-Chem v2. Pure training and progress rules; no browser dependencies. */
export const REVIEW_DAYS = Object.freeze([1, 3, 7, 14, 30]);
export const PROGRESS_KEY = "ec-v2-pilot-progress-v1";
export const ROUTE_KEY = "ec-v2-entry-v1";
export const DAY = 86400000;

export function keyFor(exam, id) {
  if (!["oge", "ege", "chemfit"].includes(exam) || !String(id || "")) throw Error("Invalid question key");
  return exam + ":" + id;
}
export function cleanDigits(value) { return String(value ?? "").replace(/[^0-9]/g, ""); }
export function gradeAnswer(question, value) {
  if (!question?.safeToGrade) return null;
  const given = cleanDigits(value), expected = cleanDigits(question.answer);
  if (!given || !expected) return null;
  return question.answerMode === "ordered"
    ? given === expected
    : [...given].sort().join("") === [...expected].sort().join("");
}
export function updateProgress(state, question, answer, correct, now = Date.now()) {
  const id = keyFor(question.exam, question.id);
  const previous = state[id] || { attempts: 0, streak: 0 };
  const streak = correct === true ? Math.min(REVIEW_DAYS.length, previous.streak + 1) : 0;
  const days = correct === true ? REVIEW_DAYS[Math.max(0, streak - 1)] : 1;
  return {
    ...state,
    [id]: {
      attempts: previous.attempts + 1,
      streak,
      correct: correct === true,
      lastAnswer: String(answer ?? ""),
      updatedAt: now,
      dueAt: now + DAY * days
    }
  };
}
export function dueQuestions(questions, progress, now = Date.now()) {
  return questions.filter(q => {
    const p = progress[keyFor(q.exam, q.id)];
    return p && (p.dueAt <= now || p.correct === false);
  });
}
export function studyCounts(questions, progress) {
  const studied = questions.filter(q => progress[keyFor(q.exam, q.id)]);
  const correct = studied.filter(q => progress[keyFor(q.exam, q.id)]?.correct);
  return { total: questions.length, studied: studied.length, correct: correct.length };
}
export function safeParse(value, fallback = {}) {
  try { const obj = JSON.parse(value); return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : fallback; }
  catch { return fallback; }
}
export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[c]));
}
export function formatFormulaText(text) {
  // Use conservative plain text; never rewrite a formula automatically.
  return escapeHtml(text).replace(/\n/g, "<br>");
}