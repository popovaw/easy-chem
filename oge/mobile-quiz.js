/* Easy-Chem OGE mobile: interface-only enhancement, no task/grade changes. */
(() => {
  "use strict";
  const root = document.querySelector("#app-content");
  if (!root) return;
  const one = (s, p=root) => p.querySelector(s);
  const esc = x => String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function parseMatch(text) {
    const lines = String(text||"").replace(/\r/g,"").split("\n");
    const first = lines.findIndex(s => /^\s*А\)\s*/.test(s));
    if (first < 0 || /\n\s*𝑡\s*\n|\n\s*°\s*\n|\n\s*\d\s{2,}→/.test(text)) return null;
    const left=[], right=[],bad=[];
    for(const line of lines.slice(first)){
      if(/^\s*Запишите(?:\s|$)/i.test(line)||/^\s*А\s+Б\s+В\s*$/.test(line)) break;
      if(!line.trim())continue;
      const a=line.match(/^\s*([АБВГ])\)\s*(.*?)(?=\s{2,}\d+[).]\s*|$)/);
      const b=line.match(/(?:^|\s{2,})(\d+)[).]\s*(.*)$/);
      if(a)left.push({label:a[1],text:a[2].trim()});
      if(b)right.push({label:b[1],text:b[2].trim()});
      if(!a&&!b)bad.push(line);
    }
    if(left.length!==3||right.length<4||right.length>5||bad.length||
       left.some(x=>!x.text)||right.some(x=>!x.text)||
       right.some((x,i)=>Number(x.label)!==i+1))return null;
    const instruction=lines.slice(0,first).filter(s=>s.trim()&&!/(?:ВЕЩЕСТВ|РЕАГЕНТЫ|ПРОДУКТ|ИСХОДНЫЕ)/.test(s)).join(" ");
    return {instruction,left,right};
  }
  function updateSubmit(card,input){
    const submit=one('[data-action="student-submit-answer"]',card);
    if(submit&&one(".easy-match-answer-list",card))submit.disabled=!/^\d{3}$/.test(input.value);
  }
  function formatMatch(card,body,input){
    const original=body.textContent||"",match=parseMatch(original);
    if(!match||!/^\d{0,3}$/.test(input.value.trim()))return false;
    const value=input.value.padEnd(3,"?").slice(0,3);
    const options=match.right.map(x=>'<li><b>'+esc(x.label)+')</b><span>'+esc(x.text)+'</span></li>').join("");
    const rows=match.left.map((x,i)=>{
      const buttons=match.right.map(v=>'<button type="button" data-easy-match-index="'+i+'" data-easy-match-digit="'+esc(v.label)+'" class="easy-match-digit'+(value[i]===v.label?" selected":"")+'" aria-pressed="'+(value[i]===v.label)+'" aria-label="'+esc(x.label)+': вариант '+esc(v.label)+'">'+esc(v.label)+'</button>').join("");
      return '<div class="easy-match-row"><div class="easy-match-left"><b>'+esc(x.label)+')</b><span>'+esc(x.text)+'</span></div><div class="easy-match-digits" role="group" aria-label="Ответ для '+esc(x.label)+'">'+buttons+'</div></div>';
    }).join("");
    body.classList.add("easy-match-body");
    body.innerHTML='<div class="easy-match-lead">'+esc(match.instruction)+'</div><div class="easy-match-options"><b>Варианты ответа</b><ol>'+options+'</ol></div>'+
      '<div class="easy-match-answer-list"><b>Выбери цифру для каждой буквы</b><p>Нажимай на цифры прямо рядом с веществами — клавиатура не нужна.</p>'+rows+'</div>'+
      '<details class="easy-match-original"><summary>Посмотреть исходную запись</summary><div>'+esc(original)+'</div></details>';
    input.type="hidden";input.value=value;
    const field=input.closest(".student-answer-field");if(field)field.classList.add("easy-match-input");
    updateSubmit(card,input);
    return true;
  }
  function enhance(){
    const card=one(".student-work-card");
    if(!card||card.dataset.easyReady)return false;
    card.dataset.easyReady="1";
    const input=one("#student-answer",card),body=one(".student-task-statement>div",card);
    if(!input||!body)return true;
    if(input.type==="text"&&/^\s*А\)\s/m.test(body.textContent||"")&&formatMatch(card,body,input))return true;
    return true;
  }
  // OGE-specific matching only; mobile keypad/scroll live in the shared component.
  root.addEventListener("click",event=>{
    const button=event.target.closest("[data-easy-match-index]");
    if(!button)return;
    const input=one("#student-answer");
    if(!input||input.type!=="hidden")return;
    const index=Number(button.dataset.easyMatchIndex);
    const chars=(input.value||"???").padEnd(3,"?").slice(0,3).split("");
    chars[index]=button.dataset.easyMatchDigit;input.value=chars.join("");
    root.querySelectorAll('[data-easy-match-index="'+index+'"]').forEach(option=>{
      const selected=option.dataset.easyMatchDigit===chars[index];
      option.classList.toggle("selected",selected);
      option.setAttribute("aria-pressed",String(selected));
    });
    updateSubmit(one(".student-work-card"),input);
    input.dispatchEvent(new Event("input",{bubbles:true}));
  });
  const observer=new MutationObserver(enhance);
  observer.observe(root,{childList:true,subtree:true});
  enhance();
})();
