const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");

test("ОГЭ и ЕГЭ используют общие файлы оформления и ввода",()=>{
  for(const exam of ["oge","ege"]){
    const html=read(exam+"/index.html");
    assert.match(html,/\/assets\/quiz-ui\.css/);
    assert.match(html,/\/assets\/quiz-ui\.js/);
    const script=exam==="oge"?"app.js":"ege.js";
    assert.ok(html.indexOf("/assets/quiz-ui.js")<html.indexOf('src="'+script+'"'));
  }
  assert.match(read("oge/app.js"),/EasyChemQuizUI\.answerSummary/);
  assert.match(read("ege/ege.js"),/EasyChemQuizUI\.answerSummary/);
});

test("Обе версии используют единую цифровую панель без принудительного фокуса",()=>{
  const shared=read("assets/quiz-ui.js");
  const oge=read("oge/mobile-quiz.js"),ege=read("ege/ege.js");
  assert.match(shared,/function enhanceInput/);
  assert.match(shared,/new Event\("input"/);
  assert.doesNotMatch(oge,/function keypad\(/);
  assert.doesNotMatch(ege,/action==="digit"/);
  assert.match(ege,/data-ec-keypad/);
  assert.match(read("oge/app.js"),/data-ec-max-length/);
});

test("Блок ответов экранирует произвольный ввод пользователя",()=>{
  const source=read("assets/quiz-ui.js");
  const element={querySelectorAll:()=>[],addEventListener:()=>{}};
  const document={getElementById:()=>element,addEventListener:()=>{}};
  const context={
    document,
    window:{matchMedia:()=>({matches:false}),setTimeout:()=>0},
    MutationObserver:class {observe(){}},
    Event:class {},
    requestAnimationFrame:()=>0,
  };
  vm.runInNewContext(source,context);
  const summary=context.window.EasyChemQuizUI.answerSummary("<script>",'CuSO4');
  assert.match(summary,/&lt;script&gt;/);
  assert.doesNotMatch(summary,/<script>/);
  assert.match(summary,/Правильный ответ/);
});

test("Контрольные работы не раскрывают ответы сразу",()=>{
  const ege=read("ege/ege.js");
  const oge=read("oge/app.js");
  assert.match(ege,/const review=!control\?/);
  assert.match(ege,/if\(session\.mode==="control"\)/);
  assert.match(oge,/const published=assignment\.mode==="practice"/);
  assert.match(oge,/feedback=assignment\.mode==="practice"/);
});

test("Оригинальные утверждённые банки остаются отдельными файлами",()=>{
  for(const file of ["oge/bank-approved.js","oge/bank-fipi-approved.js","ege/questions.json","chemfit/index.html"]) {
    assert.ok(fs.existsSync(path.join(root,file)),file);
  }
  const sw=read("sw.js");
  assert.match(sw,/easy-chem-static-v10/);
  assert.match(sw,/\/assets\/quiz-ui\.css/);
  assert.match(sw,/\/assets\/quiz-ui\.js/);
});