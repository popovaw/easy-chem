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

  async function persist(module) {
    if (!client || !user || ignoreChanges) return;
    const data = extract(module, localStorage.getItem(KEY_BY_MODULE[module]));
    if (!data) return;
    const {error} = await client.from('ec_progress_snapshots').upsert(
      {user_id:user.id, module, data, updated_at:new Date().toISOString()},
      {onConflict:'user_id,module'}
    );
    if (error) {
      window.dispatchEvent(new CustomEvent('easychem-sync-error',{detail:error.message}));
      throw error;
    }
    dirty.delete(module);
  }
  function changed(module) {
    if (!user || ignoreChanges) return;
    dirty.add(module);
    clearTimeout(timers.get(module));
    timers.set(module, setTimeout(() => persist(module).catch(()=>{}), 900));
  }
  // Intercept only five known legacy progress keys. Supabase auth keys and
  // unrelated local data are not touched, read or uploaded.
  const originalSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function(key, value) {
    originalSetItem.call(this, key, value);
    if (this === localStorage && MODULE_BY_KEY[key]) changed(MODULE_BY_KEY[key]);
  };

  // Prevent progress from one logged-in account silently appearing in another.
  // Local guest progress (with no owner marker) can still be adopted at signup.
  function bindOwner(nextId) {
    const oldId = localStorage.getItem('ec_progress_local_owner');
    if (oldId === nextId) return;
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
      } else localStorage.removeItem('ec_progress_local_owner');
    } finally { ignoreChanges = false; }
  }

  async function restore({replace = false} = {}) {
    if (!client || !user) return {restored:0, skipped:0};
    const owner=user.id;
    loading = true; emit();
    try {
      const {data, error} = await client.from('ec_progress_snapshots').select('module,data').eq('user_id',owner);
      if (error) throw error;
      if(user?.id!==owner||passwordRecovery)return {restored:0,skipped:0};
      let restored = 0, skipped = 0;
      ignoreChanges = true;
      try {
        if (replace) { for (const timer of timers.values()) clearTimeout(timer); timers.clear(); dirty.clear(); }
        for (const row of data || []) {
          const key = KEY_BY_MODULE[row.module];
          if (!key) continue;
          const raw = localStorage.getItem(key);
          if (raw && !replace) { skipped++; continue; }
          localStorage.setItem(key, merge(row.module, raw, row.data || {}));
          restored++;
        }
      } finally { ignoreChanges = false; }
      return {restored,skipped};
    } finally { loading = false; emit(); }
  }
  async function saveCurrent() {
    if (!user) throw new Error('Сначала войдите в аккаунт');
    await Promise.all(Object.keys(KEY_BY_MODULE).map(persist));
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
    const uid=user?.id;if(!uid||!client||passwordRecovery||practiceBusy.has(uid))return;
    practiceBusy.add(uid);
    try{
      const key=practiceQueue(uid);
      while(user?.id===uid){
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
    if(!uid||passwordRecovery||!['oge','ege'].includes(exam)||typeof correct!=='boolean'||!q?.id)return;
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
    async refresh(){const {data,error}=await client.auth.getSession();if(error)throw error;user=data.session?.user||null;bindOwner(user?.id||null);emit();return user;},
    restore,saveCurrent,getProfile,updateProfile,recordPractice,flushPractice,newPracticeHistory,chooseNewPractice,
    async signOut(){if(!client)return;const {error}=await client.auth.signOut();if(error)throw error;passwordRecovery=false;user=null;bindOwner(null);emit();sessionStorage.removeItem('ec-cloud-restored-once');},
    moduleKeys:KEY_BY_MODULE
  };
  if (client) client.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY' && session)passwordRecovery=true;if(event==='SIGNED_OUT')passwordRecovery=false;user=session?.user||null;bindOwner(user?.id||null);emit();if(user&&!passwordRecovery)setTimeout(()=>flushPractice().catch(()=>{}),0);});
  window.addEventListener?.('online',()=>{
    if(!user) return;
    flushPractice().catch(()=>{});
    for(const module of dirty) persist(module).catch(()=>{});
  });
  const startup=initialize();
  startup.then(()=>flushPractice()).catch(()=>{});
})();
