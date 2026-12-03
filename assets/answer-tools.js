(function(root){
'use strict';
function changeText(value,start,end,action){
 const subs={'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉'},sup={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','−':'⁻'};
 const selected=value.slice(start,end);
 if((action==='sub'||action==='super')&&start===end)return null;
 const table=action==='sub'?subs:action==='super'?sup:null;
 const inserted=table?[...selected].map(ch=>table[ch]||ch).join(''):action;
 return {value:value.slice(0,start)+inserted+value.slice(end),caret:start+inserted.length};
}
function attach(field,container){
 if(!field||!container||field.readOnly||field.disabled)return;
 const bar=document.createElement('div');bar.className='chem-answer-tools';bar.setAttribute('role','group');bar.setAttribute('aria-label','Ввод химических формул');
 const hint=document.createElement('small');hint.className='chem-answer-hint';hint.textContent='Выдели цифры или заряд, затем нажми нужную кнопку.';hint.setAttribute('aria-live','polite');
 let from=field.selectionStart||0,to=field.selectionEnd||0;
 const remember=()=>{from=field.selectionStart??from;to=field.selectionEnd??to;};
 for(const event of ['select','keyup','click','input','blur','focus'])field.addEventListener(event,remember);
 for(const [action,label,description] of [['sub','₂ Индекс','Нижний индекс'],['super','²⁺ Заряд','Верхний индекс или заряд'],['→','→','Стрелка реакции'],['⇄','⇄','Обратимая реакция'],['↑','↑','Выделение газа'],['↓','↓','Осадок'],['·','·','Средняя точка']]){
  const button=document.createElement('button');button.type='button';button.className='button muted chem-answer-key';button.textContent=label;button.setAttribute('aria-label',description);
  button.addEventListener('mousedown',e=>e.preventDefault());
  button.addEventListener('click',()=>{
   if(field.readOnly||field.disabled)return;
   const start=Math.min(from,field.value.length),end=Math.min(to,field.value.length);
   const next=changeText(field.value,start,end,action);
   if(!next){hint.textContent='Сначала выдели цифры или знак заряда.';field.focus();return;}
   if(field.maxLength>=0&&next.value.length>field.maxLength){hint.textContent='Достигнута максимальная длина ответа.';return;}
   field.value=next.value;field.focus();field.setSelectionRange(next.caret,next.caret);from=to=next.caret;
   hint.textContent='Выдели цифры или заряд, затем нажми нужную кнопку.';field.dispatchEvent(new Event('input',{bubbles:true}));
  });bar.append(button);
 }
 container.append(bar,hint);
}

function parseChoices(body){
 const lines=String(body||'').replace(/\r/g,'').split('\n');
 const first=lines.findIndex(l=>/^\s*1[.)](?:\s|$)/.test(l));
 if(first<0)return null;
 const stem=lines.slice(0,first).join('\n').trim();
 const count=stem.match(/(?:выберите|укажите|определите)\s+(один|одно|одну|два|две|три|четыре|пять|[1-5])\s/i);
 if(!count||/соответств|последовательност|порядке/i.test(stem))return null;
 const required=({один:1,одно:1,одну:1,два:2,две:2,три:3,четыре:4,пять:5})[count[1].toLowerCase()]||Number(count[1]);
 const items=[],tail=[];
 for(const line of lines.slice(first)){
  if(tail.length||/^\s*(запишите|в ответе|ответ запишите|укажите номера)/i.test(line)){tail.push(line);continue;}
  const m=line.match(/^\s*([1-9])[.)]\s*(.*)$/);
  if(m)items.push({number:m[1],text:m[2]});
  else if(items.length)items[items.length-1].text+=' '+line.trim();
 }
 if(items.length<2||required>=items.length||items.some((v,i)=>Number(v.number)!==i+1||!v.text.trim()||/\s[1-9][.)]\s/.test(v.text)))return null;
 return {stem,items,required,tail:tail.join('\n')};
}

function parseMatching(body){
 const original=String(body||'');
 if(!/установите соответствие/i.test(original))return null;
 const markers=[...original.matchAll(/(^|\s)([А-ГД]|[1-9])\)(?=\s)/gu)];
 const entries=markers.map((m,i)=>({number:m[2],text:original.slice(m.index+m[0].length,markers[i+1]?.index??original.length).trim()}));
 const letters=entries.filter(x=>/^[А-ГД]$/.test(x.number)),items=entries.filter(x=>/^\d$/.test(x.number));
 if(letters.length<2||items.length<2||entries.some(x=>!x.text)||letters.some((x,i)=>x.number!=='АБВГД'[i])||items.some((x,i)=>Number(x.number)!==i+1))return null;
 const last=entries[entries.length-1],tail=last.text.match(/\s+(?=(?:Запишите|Заполните|В ответе|Ответом)\s)/i);
 if(tail)last.text=last.text.slice(0,tail.index).trim();
 return {letters,items};
}
function attachMatching(field,box,parsed){
 const saved=String(field.value||'');const selects=[];
 field.hidden=true;field.style.display='none';field.dataset.ecMatching='true';
 const group=document.createElement('div');group.style.cssText='display:grid;gap:10px;margin:12px 0';
 const update=()=>{field.value=selects.map(x=>x.value||'_').join('');field.dispatchEvent(new Event('input',{bubbles:true}));};
 for(const [i,item] of parsed.letters.entries()){
  const label=document.createElement('label');label.textContent=item.number+') '+item.text;
  const select=document.createElement('select');select.add(new Option('Выбери вариант',''));
  for(const opt of parsed.items)select.add(new Option(opt.number+') '+opt.text,opt.number));
  select.value=saved[i]&&saved[i]!=='_'?saved[i]:'';select.addEventListener('change',update);selects.push(select);label.append(select);group.append(label);
 }
 const reset=document.createElement('button');reset.type='button';reset.className='button muted';reset.textContent='Сбросить выбор';reset.onclick=()=>{selects.forEach(x=>x.value='');update();};group.append(reset);box.append(group);
}

function parseSequence(body){
 const original=String(body||'');
 const markers=[...original.matchAll(/(^|\s)([1-9])\)(?=\s)/gu)];
 if(markers.length<2||markers.length>9)return null;
 const stem=original.slice(0,markers[0].index).trim();
 if(!/расположите|установите последовательность|расставьте/i.test(stem)||!/поряд|последовательност|возрастан|убыван|увеличен|уменьшен/i.test(stem)||/соответств/i.test(stem))return null;
 const items=markers.map((m,i)=>({number:m[2],text:original.slice(m.index+m[0].length,markers[i+1]?.index??original.length).trim()}));
 const last=items[items.length-1];const tail=last.text.match(/\s+(?=(?:Запишите|В ответе|Ответом)\s)/i);if(tail)last.text=last.text.slice(0,tail.index).trim();
 if(items.some((x,i)=>Number(x.number)!==i+1||!x.text))return null;
 return {items};
}
function attachSequence(field,box,parsed){
 const selected=[...new Set(String(field.value||'').split('').filter(n=>parsed.items.some(x=>x.number===n)))];
 field.hidden=true;field.style.display='none';field.dataset.ecSequence=String(parsed.items.length);
 const group=document.createElement('div');group.style.cssText='display:grid;gap:8px;margin:12px 0';
 const status=document.createElement('p');status.setAttribute('aria-live','polite');const buttons=[];
 function render(){for(const [item,b] of buttons){const i=selected.indexOf(item.number);b.textContent=(i<0?'':(i+1)+'-е место · ')+item.number+') '+item.text;b.setAttribute('aria-pressed',String(i>=0));b.style.background=i>=0?'#eee6fc':'#fff';}status.textContent='Порядок: '+(selected.join(' → ')||'не выбран');}
 function update(){field.value=selected.join('');render();field.dispatchEvent(new Event('input',{bubbles:true}));}
 for(const item of parsed.items){const b=document.createElement('button');b.type='button';b.className='button muted';b.style.cssText='text-align:left;white-space:normal';b.onclick=()=>{const i=selected.indexOf(item.number);if(i>=0)selected.splice(i,1);else selected.push(item.number);update();};buttons.push([item,b]);group.append(b);}
 const reset=document.createElement('button');reset.type='button';reset.className='button muted';reset.textContent='Сбросить порядок';reset.onclick=()=>{selected.length=0;update();};box.append(group,status,reset);render();
}
function attachStudent(field,box,bodyNode,q){
 const sequence=parseSequence(q.body);if(sequence&&q.answerMode==='ordered'){attachSequence(field,box,sequence);return;}
 const matching=parseMatching(q.body);if(matching&&q.answerMode!=='manual'){attachMatching(field,box,matching);return;}
 const parsed=parseChoices(q.body);
 if(!parsed||q.answerMode==='manual'||q.answerMode==='ordered'){
  field.rows=1;field.placeholder='Введи ответ';if(/(?:рассчитайте|вычислите|определите массу|определите объ[её]м|ответ.*(?:граммах|литрах|процентах))/i.test(q.body||'')&&!/соответств|уравнени/i.test(q.body||'')){field.inputMode='decimal';}return;
 }
 const selected=new Set(String(field.value||'').split('').filter(v=>parsed.items.some(x=>x.number===v)));
 if(selected.size>parsed.required)selected.clear();
 bodyNode.textContent=parsed.stem;
 field.hidden=true;field.style.display='none';
 const group=document.createElement('div');group.setAttribute('role','group');group.setAttribute('aria-label','Варианты ответа');group.style.cssText='display:grid;gap:8px;margin:12px 0';
 const status=document.createElement('p');status.setAttribute('aria-live','polite');
 const buttons=[];
 function render(){for(const [n,b] of buttons){const on=selected.has(n);b.setAttribute('aria-pressed',String(on));b.style.background=on?'#eee6fc':'#fff';b.style.borderColor=on?'#6845b6':'#d9cdea';}status.textContent='Выбрано: '+selected.size+' из '+parsed.required;}
 for(const item of parsed.items){const b=document.createElement('button');b.type='button';b.className='button muted';b.style.cssText='width:100%;text-align:left;white-space:normal;line-height:1.5;padding:12px;border:1px solid #d9cdea;border-radius:12px;color:#252137';b.textContent=item.number+') '+item.text.trim();b.onclick=()=>{if(selected.has(item.number))selected.delete(item.number);else if(parsed.required===1){selected.clear();selected.add(item.number);}else if(selected.size<parsed.required)selected.add(item.number);else return;field.value=[...selected].sort().join('');render();field.dispatchEvent(new Event('input',{bubbles:true}));};buttons.push([item.number,b]);group.append(b);}
 const reset=document.createElement('button');reset.type='button';reset.className='button muted';reset.textContent='Сбросить выбор';reset.onclick=()=>{selected.clear();field.value='';render();field.dispatchEvent(new Event('input',{bubbles:true}));};
 box.append(group);if(parsed.tail){const tail=document.createElement('p');tail.textContent=parsed.tail;box.append(tail);}box.append(status,reset);render();
}
function submissionValue(field){const v=field.value.trim();return (field.dataset.ecMatching==='true'&&v.includes('_'))||(field.dataset.ecSequence&&v.length!==Number(field.dataset.ecSequence))?'':v;}
root.EasyChemAnswerTools=Object.freeze({attach,changeText,parseChoices,parseMatching,parseSequence,attachStudent,submissionValue});
})(typeof window!=='undefined'?window:globalThis);
