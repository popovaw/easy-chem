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
    loading = true; emit();
    try {
      const {data, error} = await client.from('ec_progress_snapshots').select('module,data');
      if (error) throw error;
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
        if (result.restored && !location.pathname.startsWith('/account/') && !sessionStorage.getItem('ec-cloud-restored-once')) {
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
    restore,saveCurrent,getProfile,updateProfile,recordPractice,flushPractice,
    async signOut(){if(!client)return;const {error}=await client.auth.signOut();if(error)throw error;passwordRecovery=false;user=null;bindOwner(null);emit();sessionStorage.removeItem('ec-cloud-restored-once');},
    moduleKeys:KEY_BY_MODULE
  };
  if (client) client.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY' && session)passwordRecovery=true;if(event==='SIGNED_OUT')passwordRecovery=false;user=session?.user||null;bindOwner(user?.id||null);emit();if(user&&!passwordRecovery)setTimeout(()=>flushPractice().catch(()=>{}),0);});
  window.addEventListener?.('online',()=>{
    if(!user) return;
    flushPractice().catch(()=>{});
    for(const module of dirty) persist(module).catch(()=>{});
  });
  initialize().then(()=>flushPractice()).catch(()=>{});
})();
