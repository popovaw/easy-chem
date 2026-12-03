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

test('cloud extracts only personal progress before upload', () => {
  const source=read('assets/cloud.js');
  const start=source.indexOf('  function extract('),end=source.indexOf('  function merge(',start);
  assert.ok(start>=0&&end>start);
  const extract=new Function('safeParse',source.slice(start,end)+';return extract;')(JSON.parse);
  const personal=extract('oge',JSON.stringify({classes:[{name:'private class'}],students:[{name:'student name'}],studentProgress:{q1:{seen:1}},studentActivity:[{questionId:'q1'}]}));
  assert.deepEqual(personal.studentProgress,{q1:{seen:1}});
  assert.ok(!JSON.stringify(personal).includes('private class'));
  assert.ok(!JSON.stringify(personal).includes('student name'));
  const ege=extract('ege',JSON.stringify({progress:{'s1:q1':{seen:1},'s2:q2':{seen:1}},activity:[{studentId:'s1',id:'q1'},{studentId:'s2',id:'q2'}]}));
  assert.deepEqual(Object.keys(ege.progress),['s1:q1']);
  assert.equal(ege.activity.length,1);
  assert.equal(ege.activity[0].studentId,'s1');
});
