(()=>{
'use strict';
const $=id=>document.getElementById(id), notice=s=>$('notice').textContent=s;
const token=location.hash.slice(1),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const config=window.EASY_CHEM_PUBLIC_CONFIG||{};
if(!uuid.test(token)||!window.supabase||!config.url||!config.publishableKey){notice('Ссылка недоступна. Попроси преподавателя прислать её ещё раз.');return;}
const client=window.supabase.createClient(config.url,config.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const mk=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
let data,name,attempt,busy=false,inputs=[];
const storageKey='ec-guest-attempt-'+token;
function store(value){try{sessionStorage.setItem(storageKey,JSON.stringify(value));}catch(_){}}
function read(){try{return JSON.parse(sessionStorage.getItem(storageKey)||'null');}catch(_){return null;}}
function done(){ $('entry').hidden=true;$('work').hidden=true;$('done').hidden=false;notice('Каждый маленький шаг ведёт тебя к большой цели.');}
async function init(){
 const old=read();if(old?.sent){done();return;}
 const {data:work,error}=await client.rpc('ec_guest_load',{p_token:token});if(error)throw error;data=work;
 if(!Array.isArray(data.questions)||!data.questions.length)throw Error('Работа пока недоступна.');
 $('title').textContent=data.title;notice((data.exam_type==='ege'?'ЕГЭ':'ОГЭ')+' · '+data.questions.length+' заданий. Проверка преподавателем.');
 $('entry').hidden=false;
 if(old?.attempt&&uuid.test(old.attempt)&&typeof old.name==='string'){$('name').value=old.name;start(old.name,old.attempt,old.answers||{});}
}
function start(n,id,saved={}){
 name=n;attempt=id;inputs=[];const root=$('questions');root.replaceChildren();
 // Keep source order until linked question groups can be safely shuffled.
 for(const [i,q] of data.questions.entries()){
 const box=mk('div',undefined,'builder-item'),label=mk('label','Задание '+(i+1)+(q.line?' · № '+q.line:'')),field=mk('textarea');
 field.rows=2;field.maxLength=8000;field.placeholder='Введи ответ';field.value=typeof saved[q.id]==='string'?saved[q.id]:'';label.append(field);
 const bodyNode=mk('p',q.body,'builder-body');box.append(bodyNode,label);window.EasyChemAnswerTools?.attachStudent(field,box,bodyNode,q);root.append(box);inputs.push([q.id,field]);field.addEventListener('input',save);
 }
 $('entry').hidden=true;$('work').hidden=false;save();
}
function collect(submit=false){return Object.fromEntries(inputs.map(([id,field])=>[id,submit?(window.EasyChemAnswerTools?.submissionValue?.(field)??field.value.trim()):field.value.trim()]));}
function save(){store({attempt,name,answers:collect(),sent:false});}
$('start').onsubmit=e=>{e.preventDefault();const n=$('name').value.trim();if(!n){notice('Напиши своё имя.');return;}start(n,crypto.randomUUID());};
$('answers').onsubmit=async e=>{e.preventDefault();if(busy||!attempt)return;if(inputs.some(([,f])=>!(window.EasyChemAnswerTools?.submissionValue?.(f)??f.value.trim()))&&!confirm('Есть задания без ответа. Всё равно отправить?'))return;busy=true;$('send').disabled=true;save();try{const {data:ok,error}=await client.rpc('ec_guest_submit',{p_token:token,p_attempt:attempt,p_name:name,p_answers:collect(true)});if(error||ok!==true)throw error||Error('Не удалось отправить работу');store({sent:true});done();}catch(e){notice(e.message||'Не удалось отправить работу. Попробуй ещё раз.');}finally{busy=false;$('send').disabled=false;}};
init().catch(e=>notice(e.message||'Не удалось открыть работу.'));
})();