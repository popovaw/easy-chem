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
root.EasyChemAnswerTools=Object.freeze({attach,changeText});
})(typeof window!=='undefined'?window:globalThis);
