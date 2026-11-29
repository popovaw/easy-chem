/* ChemFit — «Самые сложные реакции. И не только»; банк из Excel Easy-Chem.
   Пять строк с неподтверждёнными условиями не показываются ученикам. */
(() => {
  'use strict';
  // Первичная педагогическая группировка: число веществ, коэффициенты,
  // сложные формулы и окислители. Уровень можно переопределить вручную.
  const levelOverrides = {};
  function levelOf(r) {
    if (levelOverrides[r.n]) return levelOverrides[r.n];
    const sides = r.equation.replace(/[↑↓]/g,'').split('→');
    if (sides.length !== 2) return 'medium';
    const left=sides[0].split(/\s+\+\s+/),right=sides[1].split(/\s+\+\s+/);
    const count=left.length+right.length;
    const max=Math.max(...[...left,...right].map(s=>Number(s.trim().match(/^\d+/)?.[0]||1)));
    const nested=(r.equation.match(/\([^)]+\)\d|\[[^\]]+\]/g)||[]).length;
    const unusual=/(?:MnO4|Cr2O7|CrO4|ClO3|HNO3|H2SO4|H2O2|Na2O2|K2O2|Fe3O4)/.test(r.equation);
    const score=(count-3)*1.4+(max>=5?1.3:0)+(max>=8?1:0)+Math.min(2,nested)*0.65+(unusual?0.9:0)+(left.length>=3?1.5:0);
    return score<2.1?'easy':score<4.5?'medium':'pleasant';
  }
  const all = (window.CF_RX_DATA || []).filter(r => r.verified).map(original=>{
    // Авторская замена исходной реакции № 673 с пероксидом стронция.
    // Na₂O₂ + 2NO₂ → 2NaNO₃: коэффициенты и атомы проверены.
    const r=original.n===673?{...original,equation:'Na2O2 + 2NO2 → 2NaNO3',prompt:'Na2O2 + NO2 →',source:'Авторская адаптация: пероксид натрия вместо пероксида стронция'}:original;
    return {...r,rxLevel:levelOf(r)};
  });
  const levels=[['easy','Попроще','Начни с понятных реакций'],['medium','Средненькие','Чуть больше условий и превращений'],['pleasant','Самые приятные','Для любителей химических головоломок']];
  const topics = ['Все темы','1 группа','2 группа','Алюминий','Цинк','Железо','Хром','Марганец','Другие металлы','Галогены','Сера','Азот','Фосфор','Углерод','Кремний','Кислород','Водород'];
  const storeKey = 'chemfit-reactions-progress-v1';
  const intervals = [1,3,7,14,30,60];
  let topic = 'Все темы', difficulty = 'easy', session = null;
  let progress = {};
  try { const saved = JSON.parse(localStorage.getItem(storeKey) || '{}'); if(saved && typeof saved === 'object') progress = saved; } catch (_) {}
  const today = () => { const d = new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
  const addDays = (s,n) => { const d = new Date(s+'T12:00:00'); d.setDate(d.getDate()+n); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
  const save = () => { try { localStorage.setItem(storeKey,JSON.stringify(progress)); } catch (_) {} };
  const escape = s => String(s??'').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const equation = s => escape(s).replace(/([A-Za-zА-Яа-я\)])([0-9]+)/g,'$1<sub>$2</sub>');
  // Сравниваем полные уравнения независимо от порядка реагентов/продуктов,
  // лишних пробелов, стрелок и общего кратного коэффициентов.
  const subDigits='₀₁₂₃₄₅₆₇₈₉';
  function rxParts(raw) {
    const cleaned=String(raw||'').replace(/[₀-₉]/g,c=>String(subDigits.indexOf(c)))
      .replace(/⟶|⟹|-->|->|⇒|=/g,'→').replace(/[↑↓]/g,'')
      .replace(/\s+/g,'').replace(/\((?:конц\.?|разб\.?|р-?р|тв\.?|газ|ж|т|aq)\)/gi,'')
      .replace(/\[(?:t|кат\.)\]/gi,'');
    const sides=cleaned.split('→');if(sides.length!==2||!sides[0]||!sides[1])return null;
    const parseSide=side=>side.split('+').map(piece=>{
      const found=piece.match(/^(\d+)?(.+)$/);if(!found)return null;
      const formula=found[2].replace(/[·∙]/g,'⋅');return {formula,coef:Number(found[1]||1)};
    });
    const left=parseSide(sides[0]),right=parseSide(sides[1]);
    if([...left,...right].some(x=>!x||!x.formula||!Number.isSafeInteger(x.coef)||x.coef<=0))return null;
    return [left,right];
  }
  const gcd=(a,b)=>b?gcd(b,a%b):a;
  function rxCompare(attempt,reference) {
    const a=rxParts(attempt),b=rxParts(reference);if(!a||!b)return false;
    const normalize=sides=>{
      const coefficients=sides.flatMap(side=>side.map(x=>x.coef));
      const divisor=coefficients.reduce((p,n)=>gcd(p,n),coefficients[0]);
      return sides.map(side=>side.map(x=>[x.formula.toLowerCase(),x.coef/divisor]).sort((x,y)=>x[0].localeCompare(y[0])));
    };
    return JSON.stringify(normalize(a))===JSON.stringify(normalize(b));
  }
  window.CF_RX_COMPARE=rxCompare;
  const eligible = () => all.filter(x => (topic==='Все темы'||x.topic===topic)&&x.rxLevel===difficulty);
  const due = x => progress[x.id] && (progress[x.id].hard || (progress[x.id].due && progress[x.id].due<=today()));
  const countDue = () => all.filter(due).length;
  const css = document.createElement('style');
  css.textContent = `
   .home .modules-grid{grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch}
   .home .modules-grid>.module{height:100%;min-width:0;min-height:275px}
   .home .cf-module-title{font-size:clamp(20px,2.1vw,27px)}
   .rx-module .module-mark{color:#7652cc}
   .rx-module .module-mark svg{width:36px;height:36px;display:block;overflow:visible}
   @media(max-width:1060px){.home .modules-grid{grid-template-columns:1fr}.home .modules-grid>.module{min-height:185px}}
   .rx-page{max-width:980px;margin:36px auto 70px;padding:0 18px}.rx-back{border:0;background:none;color:#6d52b4;font-size:16px;cursor:pointer;margin-bottom:24px}
   .rx-heading{font-size:clamp(30px,5vw,44px);line-height:1.13;margin:0 0 12px}.rx-lead{color:#77717f;font-size:17px;margin:0 0 25px}
   .rx-select{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:20px 0}.rx-select select{font:inherit;border:1px solid #d5cce9;border-radius:12px;padding:12px;background:white;min-width:230px}
   .rx-levels{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:24px 0 16px}.rx-level{background:#fff;border:2px solid #e6e0ed;border-radius:18px;padding:18px 15px;text-align:left;cursor:pointer;color:#302b36;font:inherit}.rx-level strong{display:block;font-size:19px;margin-bottom:8px}.rx-level small{display:block;color:#797181;line-height:1.4;font-size:13px}.rx-level[aria-pressed="true"]{border-color:#7950d2;background:#f4efff}.rx-level:focus-visible{outline:3px solid #aa8de8;outline-offset:2px}
   .rx-modes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin:25px 0}.rx-mode{border:1px solid #ded4ef;border-radius:21px;background:white;min-height:170px;text-align:left;padding:25px;cursor:pointer;color:#302b36}
   .rx-mode:hover,.rx-mode:focus-visible{border-color:#7951d1;background:#f9f6ff}.rx-mode strong{display:block;font-size:22px;margin:8px 0}.rx-mode span{font-size:15px;color:#81798d}
   .rx-progress{height:7px;border-radius:8px;background:#eee8f7;margin:15px 0 32px;overflow:hidden}.rx-progress i{display:block;height:100%;background:#8053d2}
   .rx-card{border:1px solid #ded8e9;border-radius:25px;background:white;padding:35px 30px;text-align:center;min-height:320px}
   .rx-kicker{font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#8764c6}.rx-eq{font-size:clamp(21px,3.2vw,32px);font-weight:650;line-height:1.55;overflow-x:auto;padding:18px 0;white-space:normal;overflow-wrap:anywhere}
   .rx-eq sub{font-size:.65em}.rx-full{background:#f4effd;border-radius:16px;padding:17px;margin:10px 0 20px;color:#342657}.rx-actions{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin:25px 0}
   .rx-input-wrap{margin:14px auto 4px;max-width:760px;text-align:left}.rx-input-wrap label{display:block;color:#6e617e;margin-bottom:10px;font-weight:600;font-size:16px}
   .rx-answer{width:100%;min-height:108px;padding:18px;border:2px solid #d8cbea;border-radius:16px;font:21px/1.5 'Segoe UI',Arial,sans-serif;resize:vertical;color:#272431;background:#fff}
   .rx-answer:focus{border-color:#7950d2;outline:3px solid #e9defe}.rx-symbols{display:flex;gap:9px;margin-top:11px;flex-wrap:wrap}.rx-symbols button{padding:8px 15px;border:1px solid #ded1ef;border-radius:10px;background:#f8f5ff;font-size:19px;cursor:pointer}
   .rx-feedback{padding:15px 18px;border-radius:16px;background:#fff7e9;border:1px solid #efd2a2;margin:18px auto;max-width:760px;text-align:left}.rx-feedback.good{background:#edf8f0;border-color:#b9d9c2}.rx-feedback strong{display:block;margin-bottom:5px}
   .rx-btn{border:1px solid #cfbde8;background:white;color:#433168;padding:13px 22px;border-radius:14px;cursor:pointer;font:inherit;font-weight:600}.rx-btn.primary{background:#7950d2;color:white;border-color:#7950d2}.rx-note{color:#898193;font-size:15px;margin-top:15px}
   @media(max-width:600px){.rx-modes,.rx-levels{grid-template-columns:1fr}.rx-card{padding:24px 16px}}
  `;
  document.head.appendChild(css);

  const originalHome = renderHome;
  renderHome = function() {
    originalHome();
    const entry = document.createElement('button');
    entry.className='module cf-module rx-module';entry.type='button';entry.dataset.rxAction='open';
    entry.innerHTML=`<span class="module-mark" aria-hidden="true"><svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><path d="M32 8C34 19 25 24 25 33C21 30 20 24 22 20C12 29 12 42 19 50C28 61 46 57 50 44C53 35 47 26 41 21C43 30 40 33 37 34C37 23 34 16 32 8Z" fill="#7950D2"/><path d="M33 32C36 39 29 40 30 47C33 52 41 50 41 44C41 39 37 36 33 32Z" fill="#F0E9FD"/></svg></span><span class="cf-module-title">Самые сложные реакции</span><span class="cf-module-desc">И не только</span><span class="cf-module-foot"><span>${all.length} реакций</span><span class="cf-round-arrow">›</span></span>`;
    const modules=document.querySelector('.modules-grid');if(modules)modules.appendChild(entry);
    const count=document.querySelector('.cf87-review-count');if(count){const total=cf87Reviewable().length+countDue();count.textContent=total||'▶'}
  };
  // Общая кнопка «Пора повторить» охватывает и сложные реакции.
  const originalReview=cf87ReviewStart;
  cf87ReviewStart=function(){
    if(cf87Reviewable().length)return originalReview();
    if(countDue()){const first=all.find(due);topic='Все темы';difficulty=first.rxLevel;start('cards');return}
    originalReview();
  };
  const root = () => document.getElementById('app');
  function home(){session=null;root().innerHTML=`<div class="rx-page"><button class="rx-back" data-rx-action="back">← Главная ChemFit</button><div class="rx-kicker">CHEMFIT · ЕГЭ</div><h1 class="rx-heading">Самые сложные реакции</h1><p class="rx-lead">И не только. Выбери уровень сложности и тему, затем способ тренировки.</p><div class="rx-levels" role="group" aria-label="Уровень сложности">${levels.map(([id,name,desc])=>`<button class="rx-level" type="button" data-rx-action="level" data-level="${id}" aria-pressed="${difficulty===id}"><strong>${name} · ${all.filter(r=>r.rxLevel===id&&(topic==='Все темы'||r.topic===topic)).length}</strong><small>${desc}</small></button>`).join('')}</div><div class="rx-select"><label for="rx-topic">Тема</label><select id="rx-topic">${topics.map(t=>`<option value="${escape(t)}" ${t===topic?'selected':''}>${escape(t)}</option>`).join('')}</select></div><div class="rx-modes"><button class="rx-mode" data-rx-action="start" data-mode="cards"><div>🧪</div><strong>Карточки</strong><span>Посмотри на реагенты, вспомни продукты, открой решение.</span></button><button class="rx-mode" data-rx-action="start" data-mode="ege"><div>✍</div><strong>Напиши и уравняй</strong><span>Введи полное уравнение реакции. ChemFit проверит формулы и коэффициенты.</span></button></div><p class="rx-note">В выбранном уровне на повторение: ${eligible().filter(due).length}. Результаты хранятся в этом браузере.</p></div>`;window.scrollTo(0,0)}
  function start(mode){
    const pool=eligible();if(!pool.length)return;
    const d=pool.filter(due),fresh=pool.filter(x=>!progress[x.id]&&!d.includes(x));
    const rest=pool.filter(x=>!d.includes(x)&&!fresh.includes(x));
    const items=[...d,...fresh,...rest].slice(0,10);
    session={items,index:0,mode,revealed:false,checked:false,input:'',match:false,known:0,again:0};show();
  }
  function show(){
    if(!session)return;
    if(session.index>=session.items.length){finish();return}
    const x=session.items[session.index];
    const typing=session.mode==='ege';
    const exercise=typing?`<div class="rx-input-wrap"><label for="rx-answer">Запиши уравнение целиком с коэффициентами</label><textarea id="rx-answer" class="rx-answer" ${session.checked?'readonly':''} placeholder="Например: 2H2 + O2 → 2H2O" spellcheck="false" autocapitalize="off">${escape(session.input)}</textarea>${!session.checked?'<div class="rx-symbols"><button type="button" data-rx-action="symbol" data-symbol="→">→</button><button type="button" data-rx-action="symbol" data-symbol="+">+</button><button type="button" data-rx-action="symbol" data-symbol="↑">↑</button><button type="button" data-rx-action="symbol" data-symbol="↓">↓</button></div>':''}</div>`:'';
    const feedback=typing&&session.checked?`<div class="rx-feedback ${session.match?'good':''}"><strong>${session.match?'Верно! Формулы и коэффициенты совпали.':'Ответ пока не совпал с эталоном.'}</strong>${session.match?'Можешь переходить дальше.':'Сравни свой ответ с полным уравнением ниже. Если знаешь другой допустимый вариант реакции, можешь отметить его самостоятельно.'}</div>`:'';
    const controls=typing?(session.checked?'<button class="rx-btn primary" data-rx-action="grade" data-known="yes">Засчитать как верное</button><button class="rx-btn" data-rx-action="grade" data-known="no">Нужно повторить</button>':'<button class="rx-btn primary" data-rx-action="check">Проверить уравнение</button>'):(session.revealed?'<button class="rx-btn primary" data-rx-action="grade" data-known="yes">Вспомнил(а)</button><button class="rx-btn" data-rx-action="grade" data-known="no">Нужно повторить</button>':'<button class="rx-btn primary" data-rx-action="reveal">Показать уравнение</button>');
    root().innerHTML=`<div class="rx-page"><button class="rx-back" data-rx-action="exit">← Закончить занятие</button><div class="rx-kicker">${escape(x.topic)} · № ${x.n} из сборника</div><div class="rx-progress"><i style="width:${Math.round(session.index/session.items.length*100)}%"></i></div><div class="rx-card"><div class="rx-kicker">${typing?'Составь и уравняй реакцию':'Какие продукты образуются?'}</div><div class="rx-eq">${equation(x.prompt)}</div>${exercise}${feedback}${session.revealed?`<div class="rx-full rx-eq">${equation(x.equation)}</div>`:typing?'':'<p class="rx-note">Попробуй сначала вспомнить ответ самостоятельно.</p>'}</div><div class="rx-actions">${controls}</div></div>`;window.scrollTo(0,0);
  }
  function grade(known){
    if(!session||!session.revealed)return;
    const x=session.items[session.index],day=today(),old=progress[x.id]||{level:0,hard:false};
    if(known){
      const advancing=old.lastCorrect!==day;
      const level=Math.min((old.level||0)+(advancing?1:0),intervals.length);
      progress[x.id]={level,hard:false,lastCorrect:day,due:addDays(day,intervals[Math.max(0,level-1)]||1)};session.known++;
    }else{progress[x.id]={level:0,hard:true,lastCorrect:null,due:addDays(day,1)};session.again++}
    save();session.index++;session.revealed=false;session.checked=false;session.input='';session.match=false;show();
  }
  function finish(){
    root().innerHTML=`<div class="rx-page"><div class="rx-card"><div class="rx-kicker">Тренировка завершена</div><h1 class="rx-heading">Молодец, что потренировался!</h1><p>Вспомнил(а): <strong>${session.known}</strong> · На повторение: <strong>${session.again}</strong></p><p class="rx-note">Каждый маленький шаг ведёт тебя к большой цели.</p><div class="rx-actions"><button class="rx-btn primary" data-rx-action="again">Ещё 10 реакций</button><button class="rx-btn" data-rx-action="menu">Выбрать тему</button><button class="rx-btn" data-rx-action="back">Главная</button></div></div></div>`;
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-rx-action]');if(!el)return;
    const a=el.dataset.rxAction;
    if(a==='open'||a==='menu'||a==='exit'){home()}
    else if(a==='level'){difficulty=el.dataset.level;home()}
    else if(a==='back'){renderHome()}
    else if(a==='start'){start(el.dataset.mode)}
    else if(a==='reveal'&&session){session.revealed=true;show()}
    else if(a==='check'&&session&&session.mode==='ege'&&!session.checked){
      const input=document.getElementById('rx-answer');session.input=input?.value||'';
      if(!session.input.trim()){input?.focus();return}
      session.match=rxCompare(session.input,session.items[session.index].equation);
      session.checked=true;session.revealed=true;show();
    }
    else if(a==='symbol'&&session&&session.mode==='ege'){
      const field=document.getElementById('rx-answer');if(!field)return;
      const p=field.selectionStart,q=field.selectionEnd,v=el.dataset.symbol;
      field.value=field.value.slice(0,p)+v+field.value.slice(q);field.focus();field.setSelectionRange(p+v.length,p+v.length);
    }
    else if(a==='grade'){grade(el.dataset.known==='yes')}
    else if(a==='again'&&session){start(session.mode)}
  });
  document.addEventListener('change',e=>{if(e.target.id==='rx-topic'){topic=e.target.value;home()}});
  renderHome();
})();
