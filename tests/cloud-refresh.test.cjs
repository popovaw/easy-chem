const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../assets/cloud.js'),'utf8');
const body=src.slice(src.indexOf('async refresh({restoreProgress=false}={})'),src.indexOf('    restore,saveCurrent'));
(async()=>{
 for(const scenario of ['normal','recovery','failed','stale','plain']){
  const calls=[];
  const client={auth:{getSession:async()=>({data:{session:{user:{id:'test'}}}})}};
  const args=[client,id=>calls.push('bind:'+id),()=>calls.push('emit'),id=>scenario!=='stale'&&id==='test',async()=>{calls.push('restore');if(scenario==='failed')throw Error('synthetic');},()=>['oge'],async m=>calls.push('persist:'+m),async()=>calls.push('flush'),()=>calls.push('error'),scenario==='recovery'];
  const f=new Function('client','bindOwner','emit','currentOwner','restore','pendingModules','persist','flushPractice','syncError','passwordRecovery','let user=null;return ({'+body+'}).refresh;')(...args);
  const u=await f({restoreProgress:scenario!=='plain'});
  const expected=scenario==='normal'?['bind:test','emit','restore','persist:oge','flush']:scenario==='failed'?['bind:test','emit','restore','error']:scenario==='stale'?['bind:test','emit','error']:['bind:test','emit'];
  assert.deepEqual(calls,expected,scenario);assert.equal(u.id,'test');
 }
 console.log('Cloud refresh regression checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
