/* Visual-only parsing of the original EGE question text. Never rewrites the bank. */
(() => {
  "use strict";
  const prefacePattern = /^(Выберите один или несколько правильных ответов\.|Установите соответствие и впишите ответ\.|Впишите правильный ответ\.)\s*/iu;
  const markerPattern = /(^|\s)([1-9]|[А-Г])\)(?=\s)/gu;
  const finalInstructionPattern = /\s+(?=(?:Запишите|Заполните|Ответом|В ответе запишите|Впишите в ответ|Задание\s*№\s*\d)(?:\s|\.|$))/iu;

  function parse(source) {
    const original = String(source ?? "");
    const found = [...original.matchAll(markerPattern)];
    const numericCount = found.filter(m => /\d/.test(m[2])).length;
    const letterCount = found.length - numericCount;
    const hasList = numericCount >= 2 || (numericCount >= 1 && letterCount >= 2);
    const firstMarkerAt = hasList ? found[0].index + found[0][1].length : original.length;
    let lead = original.slice(0, firstMarkerAt).trim();
    const prefaceMatch = lead.match(prefacePattern);
    const preface = prefaceMatch ? prefaceMatch[1] : "";
    if (prefaceMatch) lead = lead.slice(prefaceMatch[0].length).trim();

    const entries = [];
    if (hasList) {
      for (let i = 0; i < found.length; i++) {
        const marker = found[i];
        const start = marker.index + marker[0].length;
        const end = i + 1 < found.length ? found[i + 1].index : original.length;
        entries.push({label: marker[2], text: original.slice(start, end).trim(), kind: /\d/.test(marker[2]) ? "number" : "letter"});
      }
    }

    let closing = "";
    if (entries.length) {
      const last = entries[entries.length - 1];
      const tail = last.text.match(finalInstructionPattern);
      if (tail && tail.index > 0) {
        closing = last.text.slice(tail.index).trim();
        last.text = last.text.slice(0, tail.index).trim();
      }
    }

    return {
      preface, lead, entries, closing,
      isMatching: letterCount >= 2,
      hasAmbiguousEntries: entries.some(e => !e.text),
      hasFollowupQuestion: /Задание\s*№\s*\d/iu.test(closing),
      isChoice: /^Выберите один или несколько правильных ответов\./iu.test(preface) && numericCount >= 3 && letterCount === 0
    };
  }

  const api = { parse };
  if (typeof window !== "undefined") window.EgeQuestionLayout = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
