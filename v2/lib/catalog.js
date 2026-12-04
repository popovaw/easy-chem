/* Existing approved banks stay in their original, version-controlled files. */
const excludedEgeStatuses = new Set(["Предварительное решение","Из предыдущей базы; перепроверить"]);
const allowedEgeStatuses = new Set([
  "Проверено по тексту", "Проверено по PDF",
  "Проверено экспертом; ключ исправлен", "Утверждено экспертом; условие без изменений"
]);
function mapOge(q) {
  const mode = q.answerMode || (/Установите соответствие/i.test(q.body)?"ordered":"set");
  return {
    exam:"oge",id:String(q.id),number:Number(q.exam)||0,
    topic:q.topic||"Тема не указана",statement:String(q.body||""),
    answer:String(q.answer||""),answerMode:mode,
    explanation:q.explanation||"",status:"Допущено к пилоту",
    source:q.provenance||"ФИПИ",safeToGrade:/^\d{1,8}$/.test(String(q.answer||"")),
  };
}
function mapEge(q) {
  const mode = /Установите соответствие|расположите|определите последовательность|укажите последовательность/i.test(q.question)?"ordered":"set";
  return {
    exam:"ege",id:String(q.id),number:Number(q.exam_task_no)||0,
    topic:q.topic||"Тема не указана",statement:String(q.question||""),
    answer:String(q.answer||""),answerMode:mode,
    explanation:q.explanation||"",status:q.source_status||"На проверке",
    source:"ФИПИ",safeToGrade:/^[1-9]{1,8}$/.test(String(q.answer||"")) &&
      allowedEgeStatuses.has(q.source_status)
  };
}
export async function loadCatalog(exam) {
  if(exam==="oge"){
    const a=window.OGE_APPROVED_BANK||[],b=window.OGE_FIPI_APPROVED_BANK||[];
    const questions=[...a,...b].map(mapOge);
    if(questions.length===0)throw Error("Не загружена база ОГЭ");
    return questions;
  }
  if(exam==="ege"){
    const r=await fetch("/ege/questions.json",{cache:"default"});
    if(!r.ok)throw Error("Не удалось загрузить базу ЕГЭ");
    const data=await r.json();
    if(!Array.isArray(data.questions))throw Error("Неверный формат ЕГЭ");
    const questions=data.questions.filter(q=>!excludedEgeStatuses.has(q.source_status) && allowedEgeStatuses.has(q.source_status) &&
      !String(q.original_status||"").includes("Вероятна потеря схемы/таблицы")).map(mapEge);
    if(!questions.length)throw Error("Пока нет доступных заданий ЕГЭ");
    return questions;
  }
  throw Error("Неизвестное направление");
}
export function byNumber(questions) {
 const result=new Map();
 for(const q of questions) {
   const arr=result.get(q.number)||[];
   arr.push(q);result.set(q.number,arr);
 }
 return [...result].sort(([a],[b])=>a-b);
}
export function selectForSession(questions, progress, count=5) {
 const untouched=questions.filter(q=>!progress[q.exam+":"+q.id]);
 const needing=questions.filter(q=>progress[q.exam+":"+q.id]?.correct===false);
 return [...needing,...untouched,...questions].filter((q,i,a)=>a.findIndex(v=>v.id===q.id)===i).slice(0,count);
}