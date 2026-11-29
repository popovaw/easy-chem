const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname,'..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const exists = p => fs.existsSync(path.join(root,p));

test('one installable web app includes the three live trainers and account entry', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.ok(manifest.icons.length >= 2);
  for (const file of ['index.html','oge/index.html','ege/index.html','chemfit/index.html','account/index.html']) {
    assert.match(read(file),/\/manifest\.webmanifest/);
    assert.match(read(file),/\/assets\/cloud\.js/);
  }
  assert.ok(exists('chemfit/reactions-trainer.js'));
  assert.ok(exists('chemfit/reactions-808.js'));
  assert.ok(read('chemfit/index.html').length > 1e6);
});

test('OGE publishes precisely the 49 reviewed auto-test questions, not the expert queue', () => {
  const context = {window:{}};
  for (const file of ['oge/bank-approved.js','oge/bank-fipi-approved.js']) vm.runInNewContext(read(file),context);
  const bank = [...context.window.OGE_APPROVED_BANK,...context.window.OGE_FIPI_APPROVED_BANK];
  assert.equal(bank.length,49);
  assert.equal(new Set(bank.map(x=>x.id)).size,49);
  assert.ok(!exists('oge/bank-review.json'));
  assert.ok(!exists('oge/pilot-candidates.js'));
  assert.ok(!exists('oge/data/fipi-bank.json'));
  assert.ok(!read('oge/index.html').includes('pilot-candidates.js'));
  assert.match(read('oge/app.js'),/EASY_CHEM_PUBLIC_BUNDLE/);
});

test('EGE source keeps stable IDs and excludes provisional answers from automatic grading', () => {
  const data=JSON.parse(read('ege/questions.json'));
  assert.equal(data.questions.length,2509);
  assert.equal(new Set(data.questions.map(q=>q.id)).size,2509);
  const uncertain=data.questions.filter(q=>['Предварительное решение','Из предыдущей базы; перепроверить'].includes(q.source_status));
  assert.equal(uncertain.length,190);
  const eligible=data.questions.filter(q=>!String(q.original_status).includes('Вероятна потеря схемы/таблицы') &&
    !['Предварительное решение','Из предыдущей базы; перепроверить'].includes(q.source_status));
  assert.equal(eligible.length,2121);
  const app=read('ege/ege.js');
  assert.match(app,/Предварительное решение/);
  assert.match(app,/!\["Предварительное решение","Из предыдущей базы; перепроверить"\]/);
  assert.match(app,/CHEMFIT = "\/chemfit\/"/);
  assert.ok(!app.includes('bank.length!==2509'));
});

test('ChemFit latest HTML includes revised personal training and complex reactions', () => {
  const html=read('chemfit/index.html');
  assert.match(html,/chemfit-personal-progress-v1/);
  assert.match(html,/chemfit-guided-learning-v1/);
  assert.match(html,/reactions-808\.js/);
  assert.match(html,/reactions-trainer\.js/);
});

test('configuration contains no server-grade Supabase credential', () => {
  const config=read('assets/cloud-config.js');
  assert.ok(config.includes('dzxxropqywnkvuxpwpum.supabase.co'));
  assert.match(config,/publishableKey: 'sb_publishable_[A-Za-z0-9_-]+'/);
  const actual=config.match(/sb_secret_[A-Za-z0-9_-]+|service_role\s*:\s*['"]eyJ/g);
  assert.equal(actual,null);
  const sql=read('supabase/001_easy_chem_pilot.sql');
  for(const table of ['ec_profiles','ec_progress_snapshots','ec_teacher_invites','ec_teacher_links']){
    assert.match(sql,new RegExp('alter table public\\.'+table+' enable row level security'));
  }
  assert.match(sql,/security definer\s+set search_path = ''/);
  assert.match(sql,/revoke all on function public\.ec_redeem_invite/);
  assert.match(sql,/status text not null default 'pending'/);
  assert.match(sql,/ec_links_teacher_approves/);
  assert.match(read('account/account.js'),/Подтвердить ученика/);
});

test('cloud sync never sends demonstration classes or teacher-only materials', async () => {
  class Store {
    constructor(){this.values=new Map()}
    setItem(k,v){this.values.set(k,String(v))}
    getItem(k){return this.values.get(k)??null}
    removeItem(k){this.values.delete(k)}
  }
  const localStorage=new Store(),sessionStorage=new Store();
  const uploads=[];
  const user={id:'test-user'};
  const mockClient={
    auth:{getSession:async()=>({data:{session:{user}}}),onAuthStateChange:()=>{},signOut:async()=>{}},
    from(table){assert.equal(table,'ec_progress_snapshots');return {
      upsert:async data=>{uploads.push(data);return {error:null}},
      select:()=>({data:[],error:null})
    }}
  };
  const window={
    EASY_CHEM_PUBLIC_CONFIG:{url:'https://dzxxropqywnkvuxpwpum.supabase.co',publishableKey:'sb_publishable_test'},
    supabase:{createClient:()=>mockClient},
    dispatchEvent:()=>{}
  };
  const context={window,Storage:Store,localStorage,sessionStorage,CustomEvent:class{},location:{reload(){}},
    setTimeout,clearTimeout};
  vm.runInNewContext(read('assets/cloud.js'),context);
  await Promise.resolve();await Promise.resolve();
  localStorage.setItem('oge-teacher-cabinet-demo-v1',JSON.stringify({
    classes:[{name:'private class'}],students:[{name:'student name'}],studentProgress:{q1:{seen:1}},studentActivity:[{id:'q1'}]
  }));
  await window.EasyChemCloud.refresh();
  await window.EasyChemCloud.saveCurrent();
  const oge=uploads.find(x=>x.module==='oge');
  assert.ok(oge);
  assert.equal(oge.data.studentProgress.q1.seen,1);
  assert.ok(!JSON.stringify(oge.data).includes('private class'));
  assert.ok(!JSON.stringify(oge.data).includes('student name'));
});
