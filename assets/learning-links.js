(function(root){
'use strict';
const normalize=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim();
const lessons=[
 {id:'permanganate-media',title:'Перманганат калия: продукты восстановления в разных средах',href:'/theory/permanganate.html',match:(t,b)=>/перманганат|kmno4|mno4/.test(t+' '+b)&&/восстанов|сред[а-я]|обесцвеч|окислительно-восстанов/.test(t+' '+b)},
 {id:'ionic-equations',title:'От трёх стаканчиков до ионного уравнения',href:'/oge/?mode=student&view=student_theory',match:(t,b)=>/ионн[а-я]*\s+уравнен|ионн[а-я]*\s+обмен|электролитическ[а-я]*\s+диссоциац/.test(t+' '+b)}
];
function theory(topic,body=''){return lessons.filter(l=>l.match(normalize(topic),normalize(body))).map(({id,title,href})=>({id,title,href}));}
function practice(exam,topic,line=''){
 const t=String(topic||'').trim(),n=String(line||'');
 if(!['oge','ege'].includes(exam)||!t||t.length>200||['без темы','тема требует проверки','свое задание'].includes(normalize(t)))return null;
 if(exam==='oge'&&['18','19','20','21','22','23','24'].includes(n)||exam==='ege'&&Number(n)>=29)return null;
 return '/'+exam+'/?mode=student&practice=topic&topic='+encodeURIComponent(t)+'&line='+encodeURIComponent(n);
}
function append(container,{exam,topic,body='',line='',allowPractice=true}){
 const hits=theory(topic,body),url=allowPractice?practice(exam,topic,line):null;
 const section=document.createElement('div');section.className='learning-next';
 const title=document.createElement('strong');title.textContent='Что поможет разобраться';section.append(title);
 for(const hit of hits){const a=document.createElement('a');a.className='button muted';a.href=hit.href;a.textContent='Разобраться в теории: '+hit.title;section.append(a);}
 if(!hits.length){const p=document.createElement('p');p.className='small';p.textContent='Отдельный урок по этой теме пока не добавлен.';section.append(p);}
 if(url){const a=document.createElement('a');a.className='button primary';a.href=url;a.textContent='Закрепить тему · до 5 заданий';section.append(a);}
 container.append(section);
}
root.EasyChemLearning=Object.freeze({theory,practice,append});
})(typeof window!=='undefined'?window:globalThis);