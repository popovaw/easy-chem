/* Conservative, shared question rendering. Keep the original bank text unchanged. */
import {escapeHtml as h} from "./engine.js";
function parseSimpleChoices(original) {
  const text=String(original||"").replace(/\r/g,"");
  // Keep the original order. Markers must form exactly 1,2,3,4[,5].
  // Accept options split across lines (ОГЭ) and inline lists (ЕГЭ).
  const matches=[...text.matchAll(/(^|\s)([1-9])\)\s*/gm)];
  if(![4,5].includes(matches.length)||matches.some((m,i)=>Number(m[2])!==i+1))return null;
  const options=matches.map((m,i)=>{
    const a=m.index+m[0].length,b=i+1<matches.length?matches[i+1].index:text.length;
    return {n:m[2],text:text.slice(a,b).trim()};
  });
  const stem=text.slice(0,matches[0].index).trim();
  if(!stem||options.some(o=>!o.text||o.text.length>600))return null;
  const last=options.at(-1);
  let closing="";
  const tail=last.text.match(/\s+(?=(?:Запишите|Ответом|В ответе|Заполните|Впишите|Укажите номера|Укажите номер)(?:\s|\.))/i);
  if(tail&&tail.index>0){
    closing=last.text.slice(tail.index).trim();
    last.text=last.text.slice(0,tail.index).trim();
  }
  if(!last.text)return null;
  return {stem,options,closing};
}

// ЕГЭ №1–3: the source sometimes places the actual question AFTER the
// list of elements. This moves only visually unambiguous text; bank unchanged.
function promoteExamPrompt(view,q){
  if(q.exam!=="ege" || q.number<1 || q.number>3 ||
     !/ряд химических элементов|следующий ряд химических элементов/i.test(view.stem) ||
     !view.options?.length || !view.options.every(o=>/^[A-Z][a-z]?$/.test(o.text.trim()))) {
    // In some records the final option contains the task and therefore is not
    // a bare chemical symbol yet; inspect it separately below.
    if(q.exam!=="ege" || q.number<1 || q.number>3 ||
       !/химических элементов/i.test(view.stem) || view.options?.length!==5 ||
       !view.options.slice(0,4).every(o=>/^[A-Z][a-z]?$/.test(o.text.trim()))) return view;
  }
  const last=view.options[view.options.length-1];
  // The generic parser may have moved "Впишите правильный ответ" into
  // closing. Rejoin for analysis, then split at the explicit task marker.
  const originalTail=last.text+(view.closing?" "+view.closing:"");
  const marker=originalTail.match(/(?:\n\s*\n|\.\s+|\s+)(?:[–—-]\s*)?Задание\s*№\s*(\d+)\.\s*/iu);
  if(!marker || marker.index===undefined || Number(marker[1])!==Number(q.number))return view;
  const before=originalTail.slice(0,marker.index).trim();
  const after=originalTail.slice(marker.index+marker[0].length).trim();
  // The element symbol must remain intact; reject ambiguous source fragments.
  const symbol=before.match(/^([A-Z][a-z]?)([\s\S]*)$/);
  if(!symbol || !after || after.length<20 || after.length>2000)return view;
  let supplementary=symbol[2].trim();
  if(supplementary && !/^(?:Ответом\s+в\s+заданиях|Ответом\s+в\s+задании|Задание\s*№|Для\s+заданий)/i.test(supplementary))
    return view;
  const prompt=after.replace(/^Впишите\s+правильный\s+ответ\s*\.\s*/iu,"").trim();
  if(prompt.length<20 || !/^(?:Определите|Из\s+указанных|Из\s+числа|Выберите|Расположите|Укажите|Какие|В\s+каком|Сколько|Какое|Какой|Установите)/iu.test(prompt))
    return view;
  const options=view.options.map((entry,i)=>i===view.options.length-1?{...entry,text:symbol[1]}:entry);
  return {...view,options,prompt,context:view.stem,supplementary,closing:"",compactElements:true};
}
function parseMatching(original) {
  const lines = String(original || "").split("\n").map(s=>s.trim()).filter(Boolean);
  let left = [],right = [];
  for (const line of lines) {
    const a=line.match(/^([АБВГ])\)\s*(.+)$/);
    const b=line.match(/^([1-5])\)\s*(.+)$/);
    if (a) left.push({n:a[1],text:a[2]});
    else if (b)right.push({n:b[1],text:b[2]});
  }
  // Only recognize clearly separated matching columns.
  if(left.length!==3||right.length<4||right.length>5||right.some((v,i)=>Number(v.n)!==i+1))return null;
  return {left,right};
}
const verified = Object.freeze({
  // Checked visually against original FIPI OGE 121.pdf, page 2.
  "oge:FIPI-29C9D2": {
    kind:"matching",
    intro:"Установите соответствие между реагирующими веществами и продуктами их взаимодействия.",
    leftTitle:"Реагирующие вещества", rightTitle:"Продукты взаимодействия",
    left:[
      {n:"А",text:"Al + H₂SO₄(конц.)",heat:true},
      {n:"Б",text:"Al₂O₃ + H₂SO₄(р-р)"},
      {n:"В",text:"Al(OH)₃ + H₂SO₄(р-р)"}
    ],
    right:[
      {n:"1",text:"Al₂S₃ + H₂O"},{n:"2",text:"Al₂(SO₄)₃ + H₂S + H₂O"},
      {n:"3",text:"Al₂(SO₄)₃ + H₂"},{n:"4",text:"Al₂(SO₄)₃ + H₂O"},
      {n:"5",text:"Al₂S₃ + SO₂ + H₂O"}
    ],
    provenance:"ФИПИ ОГЭ, 121.pdf, с. 2"
  }
});
export function describeQuestion(q) {
  const verifiedView = verified[q.exam+":"+q.id];
  if (verifiedView) return {...verifiedView, verified:true};
  const options=parseSimpleChoices(q.statement);
  if(options) {
    const choice=promoteExamPrompt({kind:"choice",isOrdered:q.answerMode==="ordered",...options},q);
    // A damaged PDF tail must not masquerade as selectable option 5.
    if(q.exam==="ege" && !choice.prompt && /Задание\s*№\s*\d+/iu.test(choice.options.at(-1)?.text||""))
      return {kind:"raw",caution:"Нужно проверить распознавание задания по первоисточнику.",statement:q.statement};
    return choice;
  }
  if(q.answerMode==="ordered") {
    const matching=parseMatching(q.statement);
    if(matching)return {kind:"matching",intro:q.statement.split("\n")[0],leftTitle:"Позиции А–В",rightTitle:"Варианты 1–5",...matching};
    return {kind:"raw",caution:"Исходное оформление этого задания необходимо сверить с PDF.",statement:q.statement};
  }
  return {kind:"raw",statement:q.statement};
}
function matchingRows(items) {
 return items.map(item=>'<div class="match-item"><b>'+h(item.n)+')</b><span>'+h(item.text)+
 (item.heat?'<span class="heat-arrow"><small>t°</small>→</span>':item.arrow?' →':'')+
 "</span></div>").join("");
}
export function renderQuestion(q, chosen = "") {
  const view = describeQuestion(q);
  if(view.kind==="matching") {
    return '<div class="question-stem">'+h(view.intro||"")+'</div>'+
      '<div class="matching-columns"><section><h3>'+h(view.leftTitle)+'</h3>'+matchingRows(view.left)+
      '</section><section><h3>'+h(view.rightTitle)+'</h3>'+matchingRows(view.right)+
      '</section></div>';
  }
  if(view.kind==="choice"){
    return (view.prompt?'<div class="question-prompt" role="heading" aria-level="2">'+h(view.prompt)+'</div>'+
      '<div class="question-context"><div class="question-context-label">Используй ряд элементов</div><p>'+h(view.context)+'</p>'+
      (view.supplementary?'<p>'+h(view.supplementary)+'</p>':'')+'</div>':
      '<div class="question-stem">'+h(view.stem)+'</div>')+
      '<div class="choice-list'+(view.compactElements?' element-choices':'')+'">'+view.options.map(item=>
      '<button type="button" class="choice'+(chosen.includes(item.n)?" selected":"")+
      '" data-choice="'+item.n+'" aria-pressed="'+Boolean(chosen.includes(item.n))+'">'+
      '<b>'+h(item.n)+'</b><span>'+h(item.text)+'</span><i aria-hidden="true">'+(chosen.includes(item.n)?(view.isOrdered?chosen.indexOf(item.n)+1:"✓"):"")+'</i></button>'
    ).join("")+'</div>'+(view.closing?'<p class="question-closing">'+h(view.closing)+'</p>':"");
  }
  return '<div class="question-raw">'+h(q.statement)+'</div>'+
    (view.caution?'<p class="notice">'+h(view.caution)+'</p>':"");
}
export function renderInput(q, chosen = "") {
 const view=describeQuestion(q);
 if(view.kind==="matching") {
   return '<h3 class="answer-title">Выбери цифру для каждой буквы</h3><div class="match-answers">'+view.left.map((item,i)=>
     '<div class="match-answer"><div class="match-answer-heading">'+h(item.n)+') '+h(item.text)+'</div>'+
     '<div class="match-digits" data-index="'+i+'">'+view.right.map(option=>
       '<button type="button" data-match="'+option.n+'" data-index="'+i+
       '" class="'+(chosen[i]===option.n?"selected":"")+'" aria-pressed="'+Boolean(chosen[i]===option.n)+'">'+option.n+'</button>'
     ).join("")+'</div></div>').join("")+'</div>';
 }
 if(view.kind==="choice")return '<p class="answer-hint" id="choice-progress">'+
   (view.isOrdered?'Выбирай '+q.answer.length+' цифры в нужном порядке. Сейчас: '+(chosen||"—"):
   'Выбери '+q.answer.length+' '+(q.answer.length===1?"вариант":"варианта")+'. Можно изменить выбор до проверки.')+'</p>';
 const digits = /^\d{1,8}$/.test(q.answer) && q.safeToGrade;
 if(digits)return '<h3 class="answer-title">Твой ответ</h3><output class="answer-output">'+h(chosen||"Нажимай на цифры")+
   '</output><div class="digit-pad">'+[1,2,3,4,5,6,7,8,9,0].map(n=>'<button data-digit="'+n+'">'+n+'</button>').join("")+
   '<button data-back>⌫</button><button data-clear>Очистить</button></div>';
 return '<h3 class="answer-title">Твой ответ</h3><textarea id="free-answer" rows="3" placeholder="Запиши ответ или решение">'+h(chosen)+'</textarea>';
}
