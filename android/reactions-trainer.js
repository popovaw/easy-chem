/* ChemFit — «Самые сложные реакции. И не только»; банк из Excel Easy-Chem.
   В тренировку включаются только строки с решением эксперта «Утвердить». */
(() => {
  'use strict';
  // Банк утверждён экспертом; уровень и допуск определены в таблице, а не эвристикой.
  const allowedLevels=new Set(['easy','medium','pleasant']);
  // Fail closed: only the exact expert-approved manifest may enter exercises,
  // alternatives or the review queue. Never construct this manifest from an import.
  const policy=window.CF_RX_POLICY;
  const validPolicy=policy && Array.isArray(policy.excludedIds) && Array.isArray(policy.fields) && policy.approved;
  const excludedIds=new Set(validPolicy?policy.excludedIds:[]);
  const approved=validPolicy?policy.approved:{};
  const candidate=window.CF_RX_DATA;
  const seenIds=new Set(),seenNumbers=new Set();
  const validRow=r=>{
    if(!r || excludedIds.has(r.id) || !Object.prototype.hasOwnProperty.call(approved,r.id)
      || r.verified!==true || r.expert!=='Утвердить' || !r.equation || !r.prompt
      || !allowedLevels.has(r.level) || seenIds.has(r.id) || seenNumbers.has(r.n)
      || JSON.stringify(policy.fields.map(k=>r[k]))!==JSON.stringify(approved[r.id])) return false;
    seenIds.add(r.id);seenNumbers.add(r.n);return true;
  };
  const validBank=validPolicy && Array.isArray(candidate) &&
    candidate.length===Object.keys(approved).length && candidate.every(validRow);
  if(!validBank) console.error('ChemFit: банк отклонён — не совпадает с утверждённым эталоном.');
  window.CF_RX_DATA=validBank?candidate:[];
  const all=window.CF_RX_DATA.map(r=>({...r,rxLevel:r.level}));
  const levels=[['easy','Попроще','Начни с понятных реакций'],['medium','Средненькие','Чуть больше условий и превращений'],['pleasant','Самые приятные','Для любителей химических головоломок']];
  const topics = ['Все темы','1 группа','2 группа','Алюминий','Цинк','Железо','Хром','Марганец','Другие металлы','Галогены','Сера','Азот','Фосфор','Углерод','Кремний','Кислород','Водород'];
  const storeKey = 'chemfit-reactions-progress-v1';
  const intervals = [1,3,7,14,30,60];
  let topic = 'Все темы', difficulty = 'easy', session = null;
  let progress = {};
  const today = () => { const d = new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
  const addDays = (s,n) => { const d = new Date(s+'T12:00:00'); d.setDate(d.getDate()+n); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
  const readProgress=()=>{try{const data=JSON.parse(localStorage.getItem(storeKey)||'{}');return data&&typeof data==='object'&&!Array.isArray(data)?data:{}}catch(_){return {}}};
  const save = () => { try { localStorage.setItem(storeKey,JSON.stringify(progress)); } catch (_) {} };
  const escape = s => String(s??'').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const equation = s => escape(String(s??'').replace(/[↑↓]/g,'')).replace(/([A-Za-zА-Яа-я)\]])([0-9]+)/g,'$1<sub>$2</sub>');
  // Сравниваем полные уравнения независимо от порядка реагентов/продуктов,
  // лишних пробелов, стрелок и общего кратного коэффициентов.
  const subDigits='₀₁₂₃₄₅₆₇₈₉';
  function rxParts(raw) {
    // Условия указаны в задании; ученик может не повторять их в поле ответа.
    // Удаляем только известные служебные пометки, сохраняя скобки и регистр формул.
    const notes=/\((?:конц\.?|разб\.?|изб\.?|нед\.?|р-?р|тв\.?|газ|ж|т|aq|s|l|g)(?:,(?:конц\.?|разб\.?|изб\.?|нед\.?|р-?р|тв\.?|газ|ж|т|aq|s|l|g))*\)/gi;
    const cleaned=String(raw||'').replace(/[₀-₉]/g,c=>String(subDigits.indexOf(c)))
      .replace(/⟶|⟹|-->|->|⇒|=/g,'→').replace(/\s+/g,'')
      .replace(/→\[(?:t°?|нагревание|охлаждение|сплавление|расплав|электролиз|кат\.?|t°,расплав)\]/gi,'→')
      .replace(/[↑↓]/g,'').replace(notes,'');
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
      return sides.map(side=>side.map(x=>[x.formula,x.coef/divisor]).sort((x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:x[1]-y[1]));
    };
    return JSON.stringify(normalize(a))===JSON.stringify(normalize(b));
  }
  window.CF_RX_COMPARE=rxCompare;
  const topicMatches=(x,t=topic)=>t==='Все темы'||x.topic===t||String(x.extra||'').split(';').some(tag=>tag.trim()===t);
  const eligible = () => all.filter(x => topicMatches(x)&&x.rxLevel===difficulty);
  const promptKey=x=>String(x.prompt).split('→')[0].replace(/\s+/g,'').split('+').sort().join('+')+'|'+String(x.conditions||'').trim().toLowerCase();
  const promptGroups=new Map();
  for(const x of all){const key=promptKey(x);if(!promptGroups.has(key))promptGroups.set(key,[]);promptGroups.get(key).push(x);}
  function approvedAlternatives(x){
    // Только уже утверждённые эталоны с теми же реагентами и условиями.
    const distinct=[x];
    for(const candidate of promptGroups.get(promptKey(x))||[]){
      if(!distinct.some(r=>rxCompare(candidate.equation,r.equation)))distinct.push(candidate);
    }
    return distinct;
  }
  const conditionText=x=>x.conditions&&!x.prompt.includes(x.conditions)?x.conditions:'';
  const matchesApproved=(input,x)=>approvedAlternatives(x).some(r=>rxCompare(input,r.equation));
  // Product mode compares formula multisets, not stoichiometric coefficients.
  function rxCompareProducts(attempt,reference){
    const a=rxParts(attempt),b=rxParts(reference);if(!a||!b)return false;
    const formulas=parts=>parts.map(side=>side.map(x=>x.formula).sort());
    return JSON.stringify(formulas(a))===JSON.stringify(formulas(b));
  }
  window.CF_RX_COMPARE_PRODUCTS=rxCompareProducts;
  // Do not equate case-sensitive chemical formulas (CO and Co are different).
  // Give a targeted diagnostic without expanding the expert-approved answer bank.
  function rxDiagnostic(input,refs,products){
    const a=rxParts(input);
    if(!a)return 'Проверь запись: формулы разделяются знаком +, а реагенты и продукты — стрелкой.';
    const norm=(s,lower=false)=>s.map(side=>side.map(x=>lower?x.formula.toLowerCase():x.formula).sort().join('|')).join('→');
    const valid=refs.map(r=>rxParts(typeof r==='string'?r:r.equation)).filter(Boolean);
    if(valid.some(b=>norm(a,true)===norm(b,true)&&norm(a)!==norm(b))){
      return 'Проверь заглавные и строчные буквы в символах элементов. Например: NaBr, а не nabr. Регистр важен: CO и Co — разные вещества.';
    }
    if(valid.some(b=>norm(a)===norm(b))&&!products)return 'Формулы верные, но коэффициенты не совпали. Проверь баланс атомов по обеим сторонам.';
    const cyr=/[А-Яа-яЁё]/;
    if(a.some(side=>side.some(x=>cyr.test(x.formula))))return 'Похоже, в формуле есть русские буквы. Используй латинские символы элементов.';
    const react=s=>s[0].map(x=>x.formula).sort().join('|');
    if(!valid.some(b=>react(a)===react(b)))return 'Изменились исходные вещества; проверь левую часть реакции.';
    return 'Проверь формулы и набор продуктов: один или несколько продуктов не совпали с утверждённым вариантом.';
  }
  window.CF_RX_DIAGNOSTIC=rxDiagnostic;
  const prefill=x=>{
    // The prompt is itself approved. Strip any leading stoichiometric coefficients only.
    const left=String(x.prompt).split('→')[0].trim().split('+').map(p=>p.trim().replace(/^\d+\s*(?=[A-ZА-Я(])/,'')).join(' + ');
    return left+' → ';
  };
  const matchesProducts=(input,x)=>approvedAlternatives(x).some(r=>rxCompareProducts(input,r.equation));
  // При переходе с банка 29.11.2026 изменились 30 показанных эталонов.
  // Сохраняем старый прогресс, но предлагаем перепроверить эти реакции один раз.
  const bankRevision='2026-12-16';
  const revisedIds=new Set(["EC-CH-0004","EC-CH-0033","EC-CH-0034","EC-CH-0036","EC-CH-0044","EC-CH-0050","EC-CH-0118","EC-CH-0146","EC-CH-0174","EC-CH-0181","EC-CH-0218","EC-CH-0228","EC-CH-0229","EC-CH-0230","EC-CH-0231","EC-CH-0241","EC-CH-0247","EC-CH-0260","EC-CH-0261","EC-CH-0262","EC-CH-0282","EC-CH-0283","EC-CH-0295","EC-CH-0527","EC-CH-0541","EC-CH-0665","EC-CH-0670","EC-CH-0737","EC-CH-0789","EC-CH-0792"]);
  const needsRevision=x=>revisedIds.has(x.id)&&progress[x.id]&&progress[x.id].bankRevision!==bankRevision;
  const due = x => progress[x.id] && !progress[x.id].retired && (needsRevision(x)||progress[x.id].hard || (progress[x.id].due && progress[x.id].due<=today()));
  const countDue = () => all.filter(due).length;
  // Учитываем восстановление прогресса и другую вкладку перед новым занятием.
  const refreshProgress=()=>{progress=readProgress();};
  // Topic mastery: unique reactions last answered correctly or explicitly mastered.
  const rxMastery=(items,mode)=>items.length?Math.round(100*items.filter(x=>{
    const p=progress[x.id];if(!p)return false;
    return mode ? p.modes?.[mode]===true : p.retired===true || (!p.hard && !!p.lastCorrect);
  }).length/items.length):0;
  const rxRing=p=>'<span class="cf-mastery-mini" style="--mastery:'+p+'%" title="Освоено '+p+'%" aria-label="Освоено '+p+'%"><b>'+p+'%</b></span>';
  window.CF_RX_MASTERY=()=>{refreshProgress();return rxMastery(all);};
  window.CF_RX_REVIEW_COUNT=()=>{refreshProgress();return countDue();};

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
   .rx-modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin:25px 0}.rx-mode{border:1px solid #ded4ef;border-radius:21px;background:white;min-height:170px;text-align:left;padding:25px;cursor:pointer;color:#302b36}
   .rx-mode:hover,.rx-mode:focus-visible{border-color:#7951d1;background:#f9f6ff}.rx-mode strong{display:block;font-size:22px;margin:8px 0}.rx-mode span{font-size:15px;color:#81798d}
   .rx-progress{height:7px;border-radius:8px;background:#eee8f7;margin:15px 0 32px;overflow:hidden}.rx-progress i{display:block;height:100%;background:#8053d2}
   .rx-card{border:1px solid #ded8e9;border-radius:25px;background:white;padding:35px 30px;text-align:center;min-height:320px}
   .rx-kicker{font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#8764c6}.rx-eq{font-size:clamp(21px,3.2vw,32px);font-weight:650;line-height:1.55;overflow-x:auto;padding:18px 0;white-space:normal;overflow-wrap:anywhere}
   .rx-condition{font-size:16px;color:#5d497d;font-weight:650;margin:0 0 16px}.rx-full+.rx-full{margin-top:10px}.rx-alternative{font:600 14px/1.4 system-ui,sans-serif;margin:3px 0 8px;color:#5d497d}.rx-mode:disabled{opacity:.55;cursor:not-allowed}.rx-eq sub{font-size:.65em}.rx-full{background:#f4effd;border-radius:16px;padding:17px;margin:10px 0 20px;color:#342657}.rx-actions{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin:25px 0}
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
    refreshProgress();originalHome();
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
    refreshProgress();
    if(countDue()){start('cards',true);return}
    originalReview();
  };
  const root = () => document.getElementById('app');
  function home(){session=null;refreshProgress();root().innerHTML=`<div class="rx-page"><button class="rx-back" data-rx-action="back">← Главная ChemFit</button><div class="rx-kicker">CHEMFIT · ЕГЭ</div><h1 class="rx-heading">Самые сложные реакции</h1><p class="rx-lead">Какой шаг будет следующим?</p><div class="rx-levels" role="group" aria-label="Уровень сложности">${levels.map(([id,name,desc])=>`<button class="rx-level" type="button" data-rx-action="level" data-level="${id}" aria-pressed="${difficulty===id}"><strong>${name} · ${all.filter(r=>r.rxLevel===id&&topicMatches(r)).length}</strong>${rxRing(rxMastery(all.filter(r=>r.rxLevel===id&&topicMatches(r))))}<small>${desc}</small></button>`).join('')}</div><div class="rx-select"><label for="rx-topic">Тема</label><select id="rx-topic">${topics.map(t=>`<option value="${escape(t)}" ${t===topic?'selected':''}>${escape(t)}</option>`).join('')}</select>${rxRing(rxMastery(all.filter(r=>topicMatches(r))))}</div><div class="rx-modes"><button class="rx-mode" data-rx-action="start" data-mode="cards" ${eligible().length?'':'disabled'}><div>🧪</div><strong>Карточки</strong><span>Посмотри на реагенты, вспомни продукты, открой решение.</span>${rxRing(rxMastery(eligible(),'cards'))}</button><button class="rx-mode" data-rx-action="start" data-mode="products" ${eligible().length?'':'disabled'}><div>✍</div><strong>Допиши продукты</strong><span>Реагенты уже записаны. Коэффициенты не проверяются.</span>${rxRing(rxMastery(eligible(),'products'))}</button><button class="rx-mode" data-rx-action="start" data-mode="ege" ${eligible().length?'':'disabled'}><div>✍</div><strong>Напиши и уравняй</strong><span>Допиши продукты и расставь коэффициенты. Реагенты уже записаны.</span>${rxRing(rxMastery(eligible(),'ege'))}</button></div><p class="rx-note">${eligible().length?'В выбранном уровне на повторение: '+eligible().filter(due).length+'.':'В этом сочетании темы и уровня пока нет утверждённых реакций.'}</p></div>`;window.scrollTo(0,0)}
  function start(mode,reviewOnly=false){
    refreshProgress();
    const pool=reviewOnly?all.filter(due):eligible();
    if(!pool.length){if(reviewOnly)renderHome();return;}
    const d=pool.filter(due),fresh=pool.filter(x=>!progress[x.id]&&!due(x));
    const rest=pool.filter(x=>!due(x)&&progress[x.id]).sort((a,b)=>
      String(progress[a.id].lastCorrect||'').localeCompare(String(progress[b.id].lastCorrect||'')));
    const items=[...d,...fresh,...rest].slice(0,10);
    session={items,index:0,mode,reviewOnly,revealed:false,checked:false,input:'',match:false,known:0,again:0};show();
  }
  function show(){
    if(!session)return;
    if(session.index>=session.items.length){finish();return}
    const x=session.items[session.index];
    const typing=session.mode!=='cards',products=session.mode==='products';
    if(typing&&!session.checked&&session.input==='')session.input=prefill(x);
    const exercise=typing?`<div class="rx-input-wrap"><label for="rx-answer">${products?'Допиши продукты. Коэффициенты не нужны.':'Допиши продукты и расставь коэффициенты с обеих сторон.'}</label><textarea id="rx-answer" class="rx-answer" ${session.checked?'readonly':''} placeholder="Допиши продукты" spellcheck="false" autocapitalize="off">${escape(session.input)}</textarea>${!session.checked?'<div class="rx-symbols"><button type="button" data-rx-action="symbol" data-symbol="+" aria-label="Добавить плюс">+</button></div>':''}</div>`:'';
    const alternatives=approvedAlternatives(x);
    const shownCondition=conditionText(x);
    const solutions=alternatives.map((r,i)=>`<div class="rx-full rx-eq">${alternatives.length>1?`<div class="rx-alternative">Утверждённый вариант ${i+1}</div>`:''}${equation(r.equation)}</div>`).join('');
    const feedback=typing&&session.checked?`<div class="rx-feedback ${session.match?'good':''}"><strong>${session.match?(products?'Верно! Продукты совпали.':'Верно! Формулы и коэффициенты совпали.'):'Ответ пока не совпал с эталоном.'}</strong>${session.match?'Можешь переходить дальше.':escape(rxDiagnostic(session.input,alternatives,products))}</div>`:'';
    const controls=typing?(session.checked?'<button class="rx-btn primary" data-rx-action="grade" data-known="yes">Засчитать как верное</button><button class="rx-btn" data-rx-action="grade" data-known="no">Повторить</button><button class="rx-btn rx-never" data-rx-action="grade" data-known="retire">Не возвращать повторно</button>':'<button class="rx-btn primary" data-rx-action="check">Проверить ответ</button>'):(session.revealed?'<button class="rx-btn primary" data-rx-action="grade" data-known="yes">Вспомнил(а)</button><button class="rx-btn" data-rx-action="grade" data-known="no">Повторить</button><button class="rx-btn rx-never" data-rx-action="grade" data-known="retire">Не возвращать повторно</button>':'<button class="rx-btn primary" data-rx-action="reveal">Показать уравнение</button>');
    root().innerHTML=`<div class="rx-page"><button class="rx-back" data-rx-action="exit">← Закончить занятие</button><div class="rx-kicker">${escape(x.topic)} · № ${x.n} из сборника</div><div class="rx-progress"><i style="width:${Math.round(session.index/session.items.length*100)}%"></i></div><div class="rx-card"><div class="rx-kicker">${typing?(products?'Допиши продукты':'Напиши и уравняй'):'Какие продукты образуются?'}</div><div class="rx-eq">${equation(x.prompt)}</div>${shownCondition?`<p class="rx-condition">Условие: ${escape(shownCondition)}</p>`:''}${exercise}${feedback}${session.revealed?solutions:typing?'':'<p class="rx-note">Попробуй сначала вспомнить ответ самостоятельно.</p>'}</div><div class="rx-actions">${controls}</div></div>`;if(typing&&!session.checked){const field=document.getElementById("rx-answer");field?.setSelectionRange(field.value.length,field.value.length);}window.scrollTo(0,0);
  }
  function grade(known,retire=false){
    if(!session||!session.revealed)return;
    refreshProgress();
    const x=session.items[session.index],day=today(),old=progress[x.id]||{level:0,hard:false};
    const modes={...old.modes,[session.mode]:known};
    if(known){
      const advancing=old.lastCorrect!==day;
      const level=Math.min((old.level||0)+(advancing?1:0),intervals.length);
      progress[x.id]={...old,level,hard:false,lastCorrect:day,due:addDays(day,intervals[Math.max(0,level-1)]||1),bankRevision,modes,retired:old.retired===true||retire};session.known++;
    }else{progress[x.id]={...old,level:0,hard:true,lastCorrect:null,due:addDays(day,1),bankRevision,modes,retired:old.retired===true};session.again++}
    save();session.index++;session.revealed=false;session.checked=false;session.input='';session.match=false;show();
  }
  function finish(){
    root().innerHTML=`<div class="rx-page"><div class="rx-card"><div class="rx-kicker">Тренировка завершена</div><h1 class="rx-heading">Ты на ещё один шаг ближе к своей цели.</h1><p>Вспомнил(а): <strong>${session.known}</strong> · На повторение: <strong>${session.again}</strong></p><div class="rx-actions"><button class="rx-btn primary" data-rx-action="again">${session.reviewOnly?'Продолжить повторение':'Ещё 10 реакций'}</button><button class="rx-btn" data-rx-action="menu">Выбрать тему</button><button class="rx-btn" data-rx-action="back">Главная</button></div></div></div>`;
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-rx-action]');if(!el)return;
    const a=el.dataset.rxAction;
    if(a==='open'||a==='menu'||a==='exit'){home()}
    else if(a==='level'){difficulty=el.dataset.level;home()}
    else if(a==='back'){renderHome()}
    else if(a==='start'){start(el.dataset.mode)}
    else if(a==='reveal'&&session){session.revealed=true;show()}
    else if(a==='check'&&session&&session.mode!=='cards'&&!session.checked){
      const input=document.getElementById('rx-answer');session.input=input?.value||'';
      if(!session.input.split(/→|->|=/)[1]?.trim()){let note=document.querySelector('.rx-entry-error');if(!note){note=document.createElement('p');note.className='rx-entry-error';note.setAttribute('role','alert');input?.insertAdjacentElement('afterend',note);}note.textContent='Допиши продукты после стрелки.';input?.focus();return}
      session.match=(session.mode==='products'?matchesProducts:matchesApproved)(session.input,session.items[session.index]);
      session.checked=true;session.revealed=true;show();
    }
    else if(a==='symbol'&&session&&session.mode!=='cards'){
      const field=document.getElementById('rx-answer');if(!field)return;
      const p=field.selectionStart,q=field.selectionEnd,v=el.dataset.symbol;
      field.value=field.value.slice(0,p)+v+field.value.slice(q);field.focus();field.setSelectionRange(p+v.length,p+v.length);
    }
    else if(a==='grade'){grade(el.dataset.known!=='no',el.dataset.known==='retire')}
    else if(a==='again'&&session){start(session.mode,session.reviewOnly)}
  });
  document.addEventListener('change',e=>{if(e.target.id==='rx-topic'){topic=e.target.value;home()}});
  renderHome();
})();
