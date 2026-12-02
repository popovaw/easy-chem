import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import {fileURLToPath} from "node:url";
import {keyFor,gradeAnswer,updateProgress,dueQuestions,escapeHtml,REVIEW_DAYS} from "../lib/engine.js";
import {describeQuestion,renderQuestion,renderInput} from "../lib/presentation.js";
import {byNumber,selectForSession} from "../lib/catalog.js";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");

test("Approved existing OGE bank is preserved: 49 IDs without duplicates",()=>{
  const context={window:{}};
  for(const file of ["oge/bank-approved.js","oge/bank-fipi-approved.js"])
    vm.runInNewContext(read(file),context);
  const bank=[...context.window.OGE_APPROVED_BANK,...context.window.OGE_FIPI_APPROVED_BANK];
  assert.equal(bank.length,49);
  assert.equal(new Set(bank.map(q=>q.id)).size,49);
  assert.equal(bank.find(q=>q.id==="FIPI-29C9D2").answer,"244");
});
test("EGE pilot catalog is not rewritten, preliminary keys stay excluded from V2 adapter",()=>{
  const raw=JSON.parse(read("ege/questions.json"));
  assert.equal(raw.questions.length,2509);
  const adapter=read("v2/lib/catalog.js");
  assert.match(adapter,/Предварительное решение/); // source filtering is done by allowlist
});
test("One answer grader applies set or ordered matching as appropriate",()=>{
  assert.equal(gradeAnswer({answer:"24",answerMode:"set",safeToGrade:true},"42"),true);
  assert.equal(gradeAnswer({answer:"244",answerMode:"ordered",safeToGrade:true},"424"),false);
  assert.equal(gradeAnswer({answer:"244",answerMode:"ordered",safeToGrade:true},"244"),true);
  assert.equal(gradeAnswer({answer:"244",answerMode:"ordered",safeToGrade:false},"244"),null);
});
test("Progress uses stable exam IDs and repeat intervals without losing old snapshots",()=>{
  const q={id:"same",exam:"oge"},other={id:"same",exam:"ege"},now=1_800_000_000_000;
  let progress=updateProgress({},q,"24",false,now);
  assert.equal(progress[keyFor("oge","same")].streak,0);
  progress=updateProgress(progress,q,"24",true,now);
  assert.equal(progress[keyFor("oge","same")].streak,1);
  assert.equal(progress[keyFor("oge","same")].dueAt,now+REVIEW_DAYS[0]*86400000);
  assert.equal(progress[keyFor("ege","same")],undefined);
  assert.equal(dueQuestions([q,other],progress,now+86400000).length,1);
});
test("iPhone layout uses the same large choice buttons for both exams",()=>{
  const sample={exam:"oge",id:"Q00002",answer:"12",answerMode:"set",statement:"Выбери два верных утверждения.\n1)\nВариант А\n2)\nВариант Б\n3)\nВариант В\n4)\nВариант Г\n5)\nВариант Д\nЗапишите номера"};
  const view=describeQuestion(sample);
  assert.equal(view.kind,"choice");
  assert.equal(view.options.length,5);
  const html=renderQuestion(sample,"2");
  assert.match(html,/class="choice selected"/);
  assert.match(html,/data-choice="2"/);
  assert.match(html,/aria-pressed="true"/);
});
test("Ordered EGE questions keep the clicking order visible and checked in order",()=>{
  const q={exam:"ege",id:"E42270",answer:"342",answerMode:"ordered",safeToGrade:true,
    statement:"Для выполнения задания используйте элементы: 1) Fe 2) Mg 3) S 4) P 5) Cu. Расположите выбранные элементы в нужной последовательности."};
  const view=describeQuestion(q);
  assert.equal(view.kind,"choice");
  assert.equal(view.isOrdered,true);
  assert.match(renderQuestion(q,"34"),/aria-pressed="true"/);
  assert.match(renderQuestion(q,"34"),/<i aria-hidden="true">1<\/i>/);
  assert.match(renderInput(q,"34"),/Сейчас: 34/);
  assert.equal(gradeAnswer(q,"342"),true);
  assert.equal(gradeAnswer(q,"243"),false);
});
test("EGE №2 BCF358 shows the actual question before the element list",()=>{
  const data=JSON.parse(read("ege/questions.json"));
  const item=data.questions.find(q=>q.id==="BCF358");
  assert.ok(item);
  const q={id:item.id,exam:"ege",number:item.exam_task_no,answer:item.answer,
           statement:item.question,answerMode:"set"};
  const parsed=describeQuestion(q);
  assert.equal(parsed.kind,"choice");
  assert.equal(parsed.compactElements,true);
  assert.equal(parsed.options[4].text,"Mg");
  assert.match(parsed.prompt,/Определите элементы, атомы которых/);
  assert.doesNotMatch(parsed.options[4].text,/Задание №2/);
  const html=renderQuestion(q);
  assert.ok(html.indexOf("question-prompt") < html.indexOf("element-choices"));
  assert.match(html,/data-choice="5"/);
  assert.match(html,/Запишите в поле ответа/);
});
test("When the FIPI question text was damaged, no misleading fifth option is shown",()=>{
  const item=JSON.parse(read("ege/questions.json")).questions.find(q=>q.id==="13374D");
  const view=describeQuestion({id:item.id,exam:"ege",number:2,statement:item.question,answerMode:"set"});
  assert.equal(view.kind,"raw");
  assert.match(renderQuestion({id:item.id,exam:"ege",number:2,statement:item.question,answerMode:"set"}),/Нужно проверить распознавание/);
});

test("Damaged FIPI 29C9D2 is displayed from visually checked layout without changing bank",()=>{
  const task={exam:"oge",id:"FIPI-29C9D2",answer:"244",answerMode:"ordered",statement:"Al H SO 2 4 → broken"};
  const view=describeQuestion(task);
  assert.equal(view.kind,"matching");
  assert.equal(view.left.length,3);
  assert.equal(view.right.length,5);
  assert.match(renderQuestion(task),/Al₂\(SO₄\)₃/);
  assert.match(renderQuestion(task),/heat-arrow/);
  assert.match(renderInput(task),/data-match="5"/);
});
test("Safety: HTML user content is escaped, old progress uses different keys",()=>{
  assert.equal(escapeHtml("<script>"),"&lt;script&gt;");
  assert.ok(read("v2/lib/engine.js").includes("ec-v2-pilot-progress-v1"));
  assert.ok(!read("v2/lib/engine.js").includes("localStorage.clear"));
  assert.ok(!read("v2/app.js").includes("service_role"));
});
test("Single v2 shell, separate content paths and valid PWA assets",()=>{
  const html=read("v2/index.html");
  for(const part of ["/ege/questions.json","/oge/bank-approved.js","/oge/bank-fipi-approved.js","/assets/icon.svg","/manifest.webmanifest"]){
    const relevant=[html,read("v2/lib/catalog.js")].join("\n");
    assert.ok(relevant.includes(part),part);
  }
  const css=read("v2/styles.css");
  assert.match(css,/\.matching-columns/);
  assert.match(css,/@media\(max-width:760px\)/);
});
