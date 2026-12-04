/* Easy-Chem: opt-in account and progress backup. No teacher demo or PII is synced. */
(() => {
  'use strict';
  const config = window.EASY_CHEM_PUBLIC_CONFIG || {};
  const KEY_BY_MODULE = Object.freeze({
    oge:'oge-teacher-cabinet-demo-v1',
    ege:'easy-chem-ege-2027-local-pilot-v1',
    chemfit:'chemfit-personal-progress-v1',
    reactions:'chemfit-reactions-progress-v1',
    guide:'chemfit-guided-learning-v1'
  });
  const MODULE_BY_KEY = Object.fromEntries(Object.entries(KEY_BY_MODULE).map(([module, key]) => [key, module]));
  const configured = /^https:\/\/[^/]+\.supabase\.co$/.test(config.url || '') &&
    /^(sb_publishable_|eyJ)/.test(config.publishableKey || '') &&
    typeof window.supabase?.createClient === 'function';
  let passwordRecovery = false;
  const client = configured ? window.supabase.createClient(config.url, config.publishableKey) : null;
  let user = null, loading = false, ignoreChanges = false;
  const OWNER_KEY='ec_progress_local_owner';
  const EPOCH_KEY='ec_progress_owner_epoch';
  let pageOwner=localStorage.getItem(OWNER_KEY), pageEpoch=localStorage.getItem(EPOCH_KEY), stalePage=false;
  const pageMatches=()=>!stalePage&&pageOwner===localStorage.getItem(OWNER_KEY)&&pageEpoch===localStorage.getItem(EPOCH_KEY);
  const accountPage=()=>location.pathname.startsWith('/account/');
  function invalidatePage(){if(stalePage)return;stalePage=true;syncError('Аккаунт изменился. Обновите страницу перед продолжением.');if(!accountPage())setTimeout(()=>location.reload(),0);}
  const timers = new Map();
  const dirty = new Set();
  const listeners = new Set();
  const safeParse = raw => { try { return JSON.parse(raw); } catch (_) { return null; } };
  const emit = () => listeners.forEach(fn => { try { fn({user, configured, loading}); } catch (_) {} });

  function extract(module, raw) {
    const source = safeParse(raw);
    if (!source || typeof source !== 'object' || Array.isArray(source)) return null;
    if (module === 'oge') {
      return {studentProgress:source.studentProgress || {}, studentActivity:source.studentActivity || []};
    }
    if (module === 'ege') {
      const progress = Object.fromEntries(Object.entries(source.progress || {}).filter(([key]) => key.startsWith('s1:')));
      const activity = (source.activity || []).filter(a => a?.studentId === 's1');
      return {progress, activity};
    }
    if (module === 'chemfit') {
      return {events:source.events || [], sessions:source.sessions || [], totalTrainings:source.totalTrainings || 0,
        hard:source.hard || [], hardMatching:source.hardMatching || []};
    }
    if (module === 'reactions') return source;
    if (module === 'guide') return {batch:source.batch || [], ...source};
    return null;
  }
  function merge(module, raw, data) {
    const local = safeParse(raw) || {};
    if (module === 'oge') return JSON.stringify({...local,studentProgress:data.studentProgress||{},studentActivity:data.studentActivity||[]});
    if (module === 'ege') return JSON.stringify({...local,progress:{...(local.progress||{}),...(data.progress||{})},
      activity:[...(local.activity||[]).filter(a=>a.studentId!=='s1'),...(data.activity||[])]});
    if (module === 'chemfit' || module === 'reactions' || module === 'guide') return JSON.stringify(data);
    return raw;
  }

function mergeExam(module,local={},remote={}){
 const pk=module==='oge'?'studentProgress':'progress',ak=module==='oge'?'studentActivity':'activity';
 const eventId=e=>JSON.stringify([String(module==='oge'?e.questionId:e.id),Number(e.at),Boolean(e.correct),module==='ege'?String(e.studentId):'']);
 const events=new Map();
 for(const e of [...(remote[ak]||[]),...(local[ak]||[])])if(e&&typeof e.correct==='boolean'&&Number.isFinite(Number(e.at))&&(module==='oge'?e.questionId!=null:e.id!=null&&e.studentId==='s1'))events.set(eventId(e),e);
 const activity=[...events.values()].sort((a,b)=>Number(a.at)-Number(b.at));
 const progress={};
 for(const source of [remote[pk]||{},local[pk]||{}])for(const [id,p] of Object.entries(source)){
   if(!p||typeof p!=='object'||module==='ege'&&!id.startsWith('s1:'))continue;
   const prev=progress[id];if(!prev){progress[id]={...p};continue;}
   const latest=Number(p.lastAt||0)>=Number(prev.lastAt||0)?p:prev;
   progress[id]={...prev,...p,...latest,seen:Math.max(Number(prev.seen||0),Number(p.seen||0)),correct:Math.max(Number(prev.correct||0),Number(p.correct||0))};
   if(module==='oge')progress[id].mistakes=Math.max(Number(prev.mistakes||0),Number(p.mistakes||0));
 }
 const totals=new Map();
 for(const a of activity){const id=module==='oge'?String(a.questionId):'s1:'+String(a.id);const t=totals.get(id)||{seen:0,correct:0};t.seen++;t.correct+=Number(a.correct);totals.set(id,t);}
 for(const [id,t] of totals){const p=progress[id];if(p){p.seen=Math.max(p.seen||0,t.seen);p.correct=Math.max(p.correct||0,t.correct);if(module==='oge')p.mistakes=Math.max(p.mistakes||0,t.seen-t.correct);}}
 return {[pk]:progress,[ak]:activity};
}
function stable(value){if(Array.isArray(value))return '['+value.map(stable).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stable(value[k])).join(',')+'}';return JSON.stringify(value);}
  const syncing=new Map();
  const revisions=new Map();
  const pendingKey=(owner,module)=>'ec-sync-pending-v1:'+owner+':'+module;
  const baselineKey=(owner,module)=>'ec-sync-baseline-v1:'+owner+':'+module;
  function currentOwner(owner){return !!owner&&user?.id===owner&&!passwordRecovery&&pageMatches()&&localStorage.getItem(OWNER_KEY)===owner;}
  function syncError(message){window.dispatchEvent(new CustomEvent('easychem-sync-error',{detail:String(message)}));}
  function pendingModules(owner){return Object.keys(KEY_BY_MODULE).filter(m=>localStorage.getItem(pendingKey(owner,m))==='1');}
  async function persist(module) {
    if(!client||!user||ignoreChanges||passwordRecovery)return;
    const owner=user.id,key=owner+':'+module;
    if(!currentOwner(owner))return;
    if(syncing.has(key))return syncing.get(key);
    const run=(async()=>{
      const data=extract(module,localStorage.getItem(KEY_BY_MODULE[module]));
      if(!data)return;
      const revision=revisions.get(key)||0;
      const fingerprint=stable(data);
      for(let attempt=0;attempt<3;attempt++){
        if(!currentOwner(owner))return;
        const row=await client.from('ec_progress_snapshots').select('data,updated_at').eq('user_id',owner).eq('module',module).maybeSingle();
        if(!currentOwner(owner))return;
        if(row.error)throw row.error;
        const remote=row.data?.data;
        const exam=module==='oge'||module==='ege';
        const baseline=localStorage.getItem(baselineKey(owner,module));
        let payload=data;
        if(remote){
          if(exam)payload=mergeExam(module,data,remote);
          else if(stable(remote)!==fingerprint&&baseline!==row.data.updated_at){
            throw Error('Есть другая облачная копия прогресса ('+module+'). Обе копии сохранены. Откройте кабинет перед восстановлением.');
          }
        }
        if(!currentOwner(owner))return;
        const stamp=new Date(Math.max(Date.now(),Date.parse(row.data?.updated_at||'')+1||0)).toISOString();
        let saved;
        if(row.data){
          saved=await client.from('ec_progress_snapshots').update({data:payload,updated_at:stamp}).eq('user_id',owner).eq('module',module).eq('updated_at',row.data.updated_at).select('updated_at').maybeSingle();
          if(saved.error)throw saved.error;
          if(!saved.data)continue;
        }else{
          saved=await client.from('ec_progress_snapshots').insert({user_id:owner,module,data:payload,updated_at:stamp}).select('updated_at').single();
          if(saved.error?.code==='23505')continue;
          if(saved.error)throw saved.error;
        }
        localStorage.setItem(baselineKey(owner,module),saved.data.updated_at);
        if(currentOwner(owner)&&(revisions.get(key)||0)===revision&&stable(extract(module,localStorage.getItem(KEY_BY_MODULE[module])))===fingerprint){
          localStorage.removeItem(pendingKey(owner,module));dirty.delete(module);
        }
        return;
      }
      throw Error('Прогресс изменился на другом устройстве. Локальная копия сохранена; повторите синхронизацию.');
    })();
    syncing.set(key,run);
    try{await run;}catch(error){syncError(error.message);throw error;}finally{
      syncing.delete(key);

    }
  }
  function changed(module) {
    if(!user||ignoreChanges||passwordRecovery||!currentOwner(user.id))return;
    const owner=user.id,key=owner+':'+module;
    dirty.add(module);revisions.set(key,(revisions.get(key)||0)+1);
    localStorage.setItem(pendingKey(owner,module),'1');
    clearTimeout(timers.get(module));
    timers.set(module,setTimeout(async()=>{
      try{if(syncing.has(key))await syncing.get(key);if(currentOwner(owner))await persist(module);}catch(_){}
    },900));
  }
  // Intercept only five known legacy progress keys. Supabase auth keys and
  // unrelated local data are not touched, read or uploaded.
  const originalSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function(key, value) {
    if(this===localStorage&&MODULE_BY_KEY[key]&&!ignoreChanges&&!pageMatches()){invalidatePage();return;}
    originalSetItem.call(this, key, value);
    if (this === localStorage && MODULE_BY_KEY[key]) changed(MODULE_BY_KEY[key]);
  };

  window.addEventListener?.('storage',e=>{if((e.key===OWNER_KEY||e.key===EPOCH_KEY)&&!pageMatches())invalidatePage();});
  // Prevent progress from one logged-in account silently appearing in another.
  // Local guest progress (with no owner marker) can still be adopted at signup.
  function bindOwner(nextId) {
    const oldId = localStorage.getItem(OWNER_KEY);
    if (oldId === nextId) return;
    const wasCurrent=pageMatches();
    if (oldId) { for (const timer of timers.values()) clearTimeout(timer); timers.clear(); dirty.clear(); }
    ignoreChanges = true;
    try {
      if (oldId) for (const [module,key] of Object.entries(KEY_BY_MODULE)) {
        const value=localStorage.getItem(key);
        if (value) localStorage.setItem('ec_archive_'+oldId+'_'+module,value);
        localStorage.removeItem(key);
      }
      if (nextId) {
        for (const [module,key] of Object.entries(KEY_BY_MODULE)) {
          const saved=localStorage.getItem('ec_archive_'+nextId+'_'+module);
          if (saved) localStorage.setItem(key,saved);
        }
        localStorage.setItem('ec_progress_local_owner',nextId);
      } else localStorage.removeItem(OWNER_KEY);
      localStorage.setItem(EPOCH_KEY,crypto.randomUUID());
      if(accountPage()&&wasCurrent){pageOwner=nextId;pageEpoch=localStorage.getItem(EPOCH_KEY);}else invalidatePage();
    } finally { ignoreChanges = false; }
  }

  async function restore({replace = false} = {}) {
    if (!client || !user) return {restored:0, skipped:0};
    const owner=user.id;
    if(!currentOwner(owner))throw Error('Аккаунт изменился. Откройте кабинет заново.');
    const before=new Map(Object.entries(KEY_BY_MODULE).map(([m,k])=>[m,localStorage.getItem(k)]));
    const activeAtStart=new Set(Object.keys(KEY_BY_MODULE).filter(m=>syncing.has(owner+':'+m)));
    loading = true; emit();
    try {
      const {data, error} = await client.from('ec_progress_snapshots').select('module,data,updated_at').eq('user_id',owner);
      if (error) throw error;
      if(!currentOwner(owner))throw Error('Аккаунт изменился. Восстановление остановлено.');
      let restored = 0, skipped = 0;
      ignoreChanges = true;
      try {
        for (const row of data || []) {
          const key = KEY_BY_MODULE[row.module];
          if (!key) continue;
          const raw = localStorage.getItem(key);
          if(replace&&(activeAtStart.has(row.module)||syncing.has(owner+':'+row.module)||before.get(row.module)!==raw)){skipped++;continue;}
          const local=extract(row.module,raw);
          const isExam=row.module==='oge'||row.module==='ege';
          if(raw&&!replace){
            if(!isExam){if(stable(local)===stable(row.data))localStorage.setItem(baselineKey(owner,row.module),row.updated_at);skipped++;continue;}
            const combined=mergeExam(row.module,local||{},row.data||{});
            if(stable(combined)===stable(local)){localStorage.setItem(baselineKey(owner,row.module),row.updated_at);skipped++;continue;}
            localStorage.setItem(key,merge(row.module,raw,combined));
          }else{
            if(raw&&replace&&stable(local)!==stable(row.data))localStorage.setItem('ec-sync-before-restore:'+owner+':'+row.module,raw);
            localStorage.setItem(key,merge(row.module,raw,row.data||{}));
            if(replace){clearTimeout(timers.get(row.module));timers.delete(row.module);dirty.delete(row.module);localStorage.removeItem(pendingKey(owner,row.module));}
          }
          localStorage.setItem(baselineKey(owner,row.module),row.updated_at);
          restored++;
        }
      } finally { ignoreChanges = false; }
      return {restored,skipped};
    } finally { loading = false; emit(); }
  }
  async function saveCurrent() {
    if (!user) throw new Error('Сначала войдите в аккаунт');
    const owner=user.id;
    if(!currentOwner(owner))throw Error('Проверьте вход в аккаунт.');
    const modules=Object.keys(KEY_BY_MODULE).filter(m=>extract(m,localStorage.getItem(KEY_BY_MODULE[m])));
    const result=await Promise.allSettled(modules.map(async m=>{
      localStorage.setItem(pendingKey(owner,m),'1');
      if(syncing.has(owner+':'+m))await syncing.get(owner+':'+m);
      if(!currentOwner(owner))throw Error('Аккаунт изменился');
      await persist(m);
      if(localStorage.getItem(pendingKey(owner,m))==='1')throw Error('Есть несохранённые изменения');
    }));
    if(!currentOwner(owner))throw Error('Аккаунт изменился. Проверьте результаты после входа.');
    const failed=modules.filter((_,i)=>result[i].status==='rejected');
    if(failed.length)throw Error('Не все разделы отправлены: '+failed.join(', ')+'. Локальные копии сохранены. При конфликте не заменяйте прогресс без проверки.');
    return {saved:modules.length};
  }
  async function getProfile() {
    if (!user) return null;
    const {data,error} = await client.from('ec_profiles').select('*').eq('user_id',user.id).maybeSingle();
    if (error) throw error;
    return data;
  }
  async function updateProfile(fields) {
    if (!user) throw new Error('Сначала войдите в аккаунт');
    const update = {user_id:user.id,full_name:String(fields.full_name||'').trim().slice(0,100),
      role:fields.role==='teacher'?'teacher':'student',target_exam:fields.target_exam==='ege'?'ege':'oge',
      updated_at:new Date().toISOString()};
    const {error} = await client.from('ec_profiles').upsert(update,{onConflict:'user_id'});
    if (error) throw error;
  }
  async function initialize() {
    if (!client) {emit(); return;}
    try {
      const {data,error} = await client.auth.getSession();
      if (error) throw error;
      user = data.session?.user || null;
      bindOwner(user?.id || null);
      emit();
      if (user && !passwordRecovery) {
        const result = await restore();
        // Modules read localStorage once at startup; reload only after a real restore.
        if (result.restored && !location.pathname.startsWith('/account/') && new URLSearchParams(location.search).get('practice')!=='new' && !sessionStorage.getItem('ec-cloud-restored-once')) {
          sessionStorage.setItem('ec-cloud-restored-once','1');
          location.reload();
        }
      }
    } catch (error) {
      window.dispatchEvent(new CustomEvent('easychem-sync-error',{detail:error.message}));
    }
  }
  const practiceBusy=new Set();
  function practiceQueue(uid){return 'ec-practice-queue-v1:'+uid;}
function chooseNewPractice(bank,seenIds=[],seenTopics=[],limit=5){
  const normalize=t=>String(t||'').normalize('NFKC').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');
  const seen=new Set(seenIds.map(String)), known=new Set(seenTopics.map(normalize));
  const groups=new Map();
  for(const q of bank){if(!q||q.id==null)continue;const topic=normalize(q.topic);if(seen.has(String(q.id))&&topic)known.add(topic);}
  for(const q of bank){
    if(!q||q.id==null||seen.has(String(q.id)))continue;
    const topic=normalize(q.topic),line=String(q.exam_task_no??q.exam??'');
    if(!topic||['без темы','тема требует проверки','свое задание'].includes(topic))continue;
    const key=JSON.stringify([topic,line]);
    if(!groups.has(key))groups.set(key,{topic:q.topic,line,unseenTopic:!known.has(topic),ids:[]});
    const group=groups.get(key);if(!group.ids.includes(String(q.id)))group.ids.push(String(q.id));
  }
  const sorted=[...groups.values()].sort((a,b)=>Number(b.unseenTopic)-Number(a.unseenTopic)||(Number(a.line)||999)-(Number(b.line)||999)||b.ids.length-a.ids.length||String(a.topic).localeCompare(String(b.topic),'ru'));
  const first=sorted[0];return first?{...first,ids:first.ids.sort().slice(0,limit)}:null;
}
  function snapshotSeen(exam,data){
  const ids=new Set(),topics=new Set();
  if(!data||typeof data!=='object')return {ids:[],topics:[]};
  const progress=exam==='oge'?data.studentProgress:data.progress;
  for(const [key,p] of Object.entries(progress||{})){
    if(exam==='ege'&&!key.startsWith('s1:'))continue;
    ids.add(exam==='oge'?key:key.slice(3));if(p?.topic)topics.add(String(p.topic));
  }
  for(const a of (exam==='oge'?data.studentActivity:data.activity)||[]){
    if(exam==='ege'&&a.studentId!=='s1')continue;
    const id=exam==='oge'?a.questionId:a.id;
    if(id!=null)ids.add(String(id));if(a.topic)topics.add(String(a.topic));
  }
  return {ids:[...ids],topics:[...topics]};
}
  async function newPracticeHistory(exam){
    if(!['oge','ege'].includes(exam))throw Error('Unknown exam');
    await startup;
    if(passwordRecovery)throw Error('Account recovery');
    if(client){
      const session=await client.auth.getSession();
      if(session.error)throw session.error;
      if((session.data.session?.user?.id||null)!==(user?.id||null))throw Error('Account changed');
    }
    const uid=user?.id||null;
    const guard=()=>{if((user?.id||null)!==uid||passwordRecovery||(localStorage.getItem('ec_progress_local_owner')||null)!==uid)throw Error('Account changed');};
    guard();
    if(!pageMatches())throw Error('Account changed');
    const local=snapshotSeen(exam,extract(exam,localStorage.getItem(KEY_BY_MODULE[exam])));
    const ids=new Set(local.ids),topics=new Set(local.topics);
    const add=values=>{for(const v of values.ids)ids.add(v);for(const v of values.topics)topics.add(v);};
    if(uid){
      const collect=()=>{const pending=safeParse(localStorage.getItem(practiceQueue(uid)))||[];for(const e of pending)if(e.student_id===uid&&e.exam_type===exam){ids.add(String(e.question_id));topics.add(String(e.topic||''));}};
      collect();
      const snap=await client.from('ec_progress_snapshots').select('data').eq('user_id',uid).eq('module',exam).maybeSingle();
      guard();if(snap.error)throw snap.error;add(snapshotSeen(exam,snap.data?.data));
      let cursor=null;
      for(;;){
        let query=client.from('ec_practice_events').select('event_id,question_id,topic').eq('student_id',uid).eq('exam_type',exam).order('event_id',{ascending:true}).limit(500);
        if(cursor!==null)query=query.gt('event_id',cursor);
        const {data,error}=await query;guard();if(error)throw error;
        if(!data?.length)break;
        for(const e of data){ids.add(String(e.question_id));topics.add(String(e.topic||''));}
        const next=data[data.length-1].event_id;if(next===cursor)throw Error('History pagination stalled');cursor=next;
      }
      collect();
    }
    guard();add(snapshotSeen(exam,extract(exam,localStorage.getItem(KEY_BY_MODULE[exam]))));
    return {ids:[...ids],topics:[...topics],owner:uid,cloud:!!uid};
  }

  async function flushPractice(){
    const uid=user?.id;if(!uid||!client||!currentOwner(uid)||practiceBusy.has(uid))return;
    practiceBusy.add(uid);
    try{
      const key=practiceQueue(uid);
      while(currentOwner(uid)){
        const pending=safeParse(localStorage.getItem(key))||[];
        if(!pending.length)break;
        const batch=pending.slice(0,100);
        const {error}=await client.from('ec_practice_events').upsert(batch,{onConflict:'student_id,exam_type,event_id',ignoreDuplicates:true});
        if(error)throw error;
        const sent=new Set(batch.map(e=>e.event_id));
        const current=safeParse(localStorage.getItem(key))||[];
        localStorage.setItem(key,JSON.stringify(current.filter(e=>!sent.has(e.event_id))));
      }
    }finally{practiceBusy.delete(uid);}
  }
  function recordPractice(exam,q,correct,response){
    const uid=user?.id;
    if(!uid||!currentOwner(uid)||!['oge','ege'].includes(exam)||typeof correct!=='boolean'||!q?.id)return;
    const event={student_id:uid,exam_type:exam,event_id:crypto.randomUUID(),question_id:String(q.id).slice(0,120),topic:String(q.topic||'Без темы').slice(0,200),task_no:String(q.exam_task_no||q.exam||'').slice(0,30),correct,attempted_at:new Date().toISOString(),response:correct?null:String(response??'').slice(0,8000)};
    try{
      const key=practiceQueue(uid),pending=safeParse(localStorage.getItem(key))||[];
      pending.push(event);localStorage.setItem(key,JSON.stringify(pending));
      flushPractice().catch(e=>window.dispatchEvent(new CustomEvent('easychem-sync-error',{detail:e.message})));
    }catch(e){window.dispatchEvent(new CustomEvent('easychem-sync-error',{detail:e.message}));}
  }
  window.EasyChemCloud = {
    configured, client, get user(){return user;}, get passwordRecovery(){return passwordRecovery;},
    onChange(fn){listeners.add(fn); fn({user,configured,loading}); return ()=>listeners.delete(fn);},
    async refresh({restoreProgress=false}={}){
      if(!client)return null;
      const {data,error}=await client.auth.getSession();if(error)throw error;
      user=data.session?.user||null;bindOwner(user?.id||null);emit();
      const owner=user?.id;
      if(restoreProgress&&owner&&!passwordRecovery){
        try{
          if(!currentOwner(owner))throw Error('Аккаунт изменился. Обновите кабинет.');
          await restore();
          if(currentOwner(owner)){for(const module of pendingModules(owner))persist(module).catch(()=>{});flushPractice().catch(e=>syncError(e.message));}
        }catch(e){syncError('Не удалось восстановить облачный прогресс: '+e.message);}
      }
      return user;
    },
    restore,saveCurrent,getProfile,updateProfile,recordPractice,flushPractice,newPracticeHistory,chooseNewPractice,
    pendingSync(){if(!user||!currentOwner(user.id))return [];const modules=pendingModules(user.id);if((safeParse(localStorage.getItem(practiceQueue(user.id)))||[]).length)modules.push('practice');return modules;},
    async signOut(){if(!client)return;const {error}=await client.auth.signOut();if(error)throw error;passwordRecovery=false;user=null;bindOwner(null);emit();sessionStorage.removeItem('ec-cloud-restored-once');},
    moduleKeys:KEY_BY_MODULE
  };
  if (client) client.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY' && session)passwordRecovery=true;if(event==='SIGNED_OUT')passwordRecovery=false;user=session?.user||null;bindOwner(user?.id||null);emit();if(user&&!passwordRecovery)setTimeout(()=>flushPractice().catch(()=>{}),0);});
  window.addEventListener?.('online',()=>{
    if(!user) return;
    flushPractice().catch(()=>{});
    for(const module of pendingModules(user.id)) persist(module).catch(()=>{});
  });
  const startup=initialize();
  startup.then(()=>{flushPractice().catch(()=>{});if(user&&!passwordRecovery)for(const m of pendingModules(user.id))persist(m).catch(()=>{});}).catch(()=>{});
})();
