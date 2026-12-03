// Offline regression tests against the actual cloud.js (no real Supabase requests).
const fs=require('node:fs');
const path=require('node:path');
async function testCloud(source){
  const results=[];
  const check=(v,msg)=>{if(!v)throw Error(msg)};
  async function test(name,fn){try{await fn();results.push({name,ok:true})}catch(e){results.push({name,ok:false,error:String(e)})}}
  async function setup(){
    class Storage{constructor(){this.m=new Map()}getItem(k){return this.m.has(k)?this.m.get(k):null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
    const local=new Storage(),session=new Storage(),rows=new Map(),events=[],hooks={};
    const key="oge-teacher-cabinet-demo-v1",owner="A";
    local.setItem("ec_progress_local_owner",owner);
    let onAuth,seq=0;
    const clone=x=>JSON.parse(JSON.stringify(x));
    const snap=(id,at)=>({studentProgress:{[id]:{seen:1,correct:1,lastAt:at}},studentActivity:[{questionId:id,at,correct:true}]});
    const mock={rows,events,hooks,snap,key,local,owner};
    class Query{
      constructor(table){this.table=table;this.op="select";this.filters={}}
      select(){return this}eq(k,v){this.filters[k]=v;return this}update(v){this.op="update";this.value=v;return this}
      insert(v){this.op="insert";this.value=v;return this}upsert(v){this.op="upsert";this.value=v;return this}
      maybeSingle(){return this.execute(true)}single(){return this.execute(true)}then(a,b){return this.execute(false).then(a,b)}
      async execute(single){
        if(hooks.before){const f=hooks.before;hooks.before=null;await f(this)}
        if(hooks.offline)return {data:null,error:{message:"offline"}};
        if(this.table==="ec_practice_events"){if(this.op==="upsert")events.push(...clone(this.value));return {data:null,error:null}}
        const k=(this.filters.user_id||this.value?.user_id)+":"+(this.filters.module||this.value?.module);
        if(this.op==="select"){let data=this.filters.module?rows.get(k)||null:[...rows.values()].filter(x=>x.user_id===this.filters.user_id);return {data:clone(data),error:null}}
        if(this.op==="update"){
          if(hooks.conflict){const f=hooks.conflict;hooks.conflict=null;f(this)}
          const r=rows.get(k);if(!r||r.updated_at!==this.filters.updated_at)return {data:null,error:null};
          rows.set(k,{...r,...clone(this.value)});return {data:{updated_at:this.value.updated_at},error:null}
        }
        if(this.op==="insert"){if(rows.has(k))return {data:null,error:{code:"23505",message:"duplicate"}};rows.set(k,clone(this.value));return {data:{updated_at:this.value.updated_at},error:null}}
        throw Error("Unexpected query");
      }
    }
    const client={auth:{getSession:async()=>({data:{session:{user:{id:owner}}}}),onAuthStateChange(fn){onAuth=fn}},from:t=>new Query(t)};
    const listeners={};const window={EASY_CHEM_PUBLIC_CONFIG:{url:"https://mock.supabase.co",publishableKey:"sb_publishable_mock"},supabase:{createClient:()=>client},dispatchEvent(){},addEventListener(k,f){listeners[k]=f}};
    const location={pathname:"/account/",search:"",reload(){throw Error("unexpected reload")}};
    new Function("window","Storage","localStorage","sessionStorage","location","setTimeout","clearTimeout","CustomEvent","crypto",source)(window,Storage,local,session,location,()=>++seq,()=>{},class{constructor(type,options){this.type=type;this.detail=options?.detail}}, {randomUUID:()=>String(++seq)});
    for(let i=0;i<20;i++)await Promise.resolve();
    mock.api=window.EasyChemCloud;mock.online=()=>listeners.online();mock.switchUser=id=>onAuth("SIGNED_IN",{user:{id}});
    return mock;
  }
  const put=(m,id,at)=>m.local.setItem(m.key,JSON.stringify(m.snap(id,at)));
  const remote=(m,id,at,stamp="2026-12-03T00:00:00.000Z")=>m.rows.set("A:oge",{user_id:"A",module:"oge",data:m.snap(id,at),updated_at:stamp});
  const rejected=async p=>{try{await p;return false}catch{return true}};
  await test("offline snapshot remains pending and retries without loss",async()=>{const m=await setup();put(m,"local",1);m.hooks.offline=true;check(await rejected(m.api.saveCurrent()),"offline save reported success");check(m.api.pendingSync().includes("oge"),"pending lost");m.hooks.offline=false;await m.api.saveCurrent();check(m.rows.get("A:oge").data.studentActivity.length===1,"not saved");check(!m.api.pendingSync().includes("oge"),"pending not cleared")});
  await test("concurrent CAS conflict rereads and merges both devices",async()=>{const m=await setup();remote(m,"remote",1);put(m,"local",2);m.hooks.conflict=()=>remote(m,"other",3,"2026-12-03T00:00:01.000Z");await m.api.saveCurrent();const ids=m.rows.get("A:oge").data.studentActivity.map(e=>e.questionId);check(ids.includes("local")&&ids.includes("other"),"concurrent history lost")});
  await test("owner marker switches while restore is in flight",async()=>{const m=await setup();remote(m,"A-data",1);put(m,"B-data",2);m.hooks.before=()=>m.local.setItem("ec_progress_local_owner","B");check(await rejected(m.api.restore({replace:true})),"restore not rejected");check(JSON.parse(m.local.getItem(m.key)).studentActivity[0].questionId==="B-data","foreign progress overwritten")});
  await test("stale owner cannot enqueue practice",async()=>{const m=await setup();m.local.setItem("ec_progress_local_owner","B");m.api.recordPractice("oge",{id:"B-question"},true,"");check(m.events.length===0&&m.local.getItem("ec-practice-queue-v1:A")===null,"foreign practice queued")});
  await test("restore does not replace local answer entered during fetch",async()=>{const m=await setup();remote(m,"remote",1);put(m,"before",2);m.hooks.before=()=>put(m,"during",3);const r=await m.api.restore({replace:true});check(r.skipped===1&&r.restored===0,"not skipped");check(JSON.parse(m.local.getItem(m.key)).studentActivity[0].questionId==="during","new answer lost");check(m.api.pendingSync().includes("oge"),"pending lost")});
  await test("practice network queue appears in pending status",async()=>{const m=await setup();m.hooks.offline=true;m.api.recordPractice("oge",{id:"question"},true,"");for(let i=0;i<10;i++)await Promise.resolve();check(m.api.pendingSync().includes("practice"),"queue not shown");m.hooks.offline=false;await m.api.flushPractice();check(m.events.length===1&&!m.api.pendingSync().includes("practice"),"practice retry failed")});
  await test("account switch during snapshot read prevents cloud write",async()=>{const m=await setup();put(m,"local",1);m.hooks.before=()=>m.switchUser("B");check(await rejected(m.api.saveCurrent()),"account switch reported success");check(!m.rows.has("A:oge")&&!m.rows.has("B:oge"),"unexpected write");check(m.local.getItem("ec_archive_A_oge")!==null,"archive lost")});
  await test("stale tab cannot overwrite another owner's local snapshot",async()=>{const m=await setup();put(m,"A-data",1);m.local.setItem("ec_progress_local_owner","B");put(m,"stale-A",2);check(JSON.parse(m.local.getItem(m.key)).studentActivity[0].questionId==="A-data","stale write was accepted")});
  await test("owner epoch detects A to B to A even when owner matches",async()=>{const m=await setup();put(m,"original",1);m.local.setItem("ec_progress_owner_epoch","new-generation");put(m,"stale",2);check(JSON.parse(m.local.getItem(m.key)).studentActivity[0].questionId==="original","stale generation wrote data");check(await rejected(m.api.saveCurrent()),"stale generation could sync")});
  return results;
}
(async()=>{const results=await testCloud(fs.readFileSync(path.join(__dirname,'../assets/cloud.js'),'utf8'));for(const r of results)console.log((r.ok?'PASS ':'FAIL ')+r.name+(r.error?' — '+r.error:''));if(results.some(r=>!r.ok))process.exitCode=1;})();
