'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const get = file => fs.readFileSync(path.join(root, file), 'utf8');

test('manifest is complete and keeps one site-wide PWA identity', () => {
  const manifest = JSON.parse(get('manifest.webmanifest'));
  assert.equal(manifest.id, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');
  assert.deepEqual(manifest.icons.map(x => x.sizes), ['192x192', '512x512']);
  manifest.icons.forEach(icon => assert.ok(fs.existsSync(path.join(root, icon.src.slice(1)))));
});

test('all educational modules are present without replacing source', () => {
  ['index.html','oge/index.html','ege/index.html','chemfit/index.html','student/index.html','teacher/index.html'].forEach(f => {
    assert.ok(fs.existsSync(path.join(root, f)), f);
  });
  assert.ok(get('oge/index.html').includes('bank-approved.js'));
  assert.ok(get('oge/index.html').includes('student-cabinet.js'));
  assert.ok(get('chemfit/index.html').includes('ChemFit 0.55'));
});

test('every directly installable module points at one root manifest', () => {
  ['index.html','oge/index.html','ege/index.html','chemfit/index.html','student/index.html','teacher/index.html'].forEach(f => {
    assert.match(get(f), /href="\/manifest\.webmanifest"/, f);
    assert.match(get(f), /\/assets\/pwa-ui\.js/, f);
  });
});

test('unreviewed question catalog is excluded from public files', () => {
  assert.equal(fs.existsSync(path.join(root, 'oge/bank-review.json')), false);
  assert.match(get('oge/app.js'), /Каталог неподтверждённых заданий не включён/);
  assert.match(get('oge/index.html'), /EASY_CHEM_PUBLIC_BUNDLE/);
});

test('service worker does not cache private submission or draft catalog', () => {
  const worker = get('sw.js');
  assert.match(worker, /bank-review/);
  assert.match(worker, /\/api\//);
  assert.match(worker, /\/auth\//);
  assert.doesNotMatch(worker, /bank-review\.json['"]/);
});

test('there are no injected secret keys or third-party trackers', () => {
  const files = ['index.html','assets/pwa-ui.js','assets/site.css','assets/brand-overrides.css','assets/home-progress.js','ege/index.html'];
  const content = files.map(get).join('\n');
  assert.doesNotMatch(content, /sb_secret_|service_role|googletagmanager|metrika\.yandex/);
});

test('home prioritizes OGE/EGE and mentor choices with honest progress', () => {
  const home = get('index.html');
  const examPosition = home.indexOf('class="exam-entry"');
  const heroPosition = home.indexOf('class="hero"');
  assert.ok(examPosition > 0 && examPosition < heroPosition);
  assert.match(home, /ОГЭ по химии/);
  assert.match(home, /ЕГЭ по химии/);
  assert.match(home, /Я преподаватель/);
  assert.match(home, /data-home-progressbar/);
  assert.match(home, /data-topic-filter="oge"/);
  assert.match(home, /демонстрац|демоверси/i);
  assert.match(get('assets/home-progress.js'), /oge-teacher-cabinet-demo-v1/);
  assert.doesNotMatch(home, /три стакан|трёх стакан/i);
  assert.ok(fs.existsSync(path.join(root, 'assets/heritage-logo.jpeg')));
});

test('deep links only expose safe student views without altering teacher mode', () => {
  const app = get('oge/app.js');
  assert.match(app, /allowedStudentRoutes/);
  assert.match(app, /student_theory/);
  assert.match(app, /student_stats/);
  assert.match(app, /requestedMode==="teacher"\?"overview"/);
});

test('shared student and mentor hubs offer both exam tracks without simulated server accounts', () => {
  const student = get('student/index.html');
  const teacher = get('teacher/index.html');
  assert.doesNotMatch(student, /http-equiv="refresh"/);
  assert.doesNotMatch(teacher, /http-equiv="refresh"/);
  assert.match(student, /href="\/oge\/\?mode=student"/);
  assert.match(student, /href="\/ege\/"/);
  assert.match(student, /entry-preferences\.js/);
  assert.match(student, /data-entry-exam="ege"/);
  assert.match(teacher, /href="\/oge\/\?mode=teacher"/);
  assert.match(teacher, /репетитору/);
  assert.match(teacher, /между|разных устройств/);
  assert.match(teacher, /data-role-switch/);
  assert.match(teacher, /data-exam-switch/);
  assert.ok(fs.existsSync(path.join(root, 'assets/hub.css')));
});

test('one-time local choice routes returning people directly to their section', () => {
  const source = get('assets/entry-preferences.js');
  function simulate(pathname,search,preference) {
    const events = [];
    const values = new Map();
    if(preference) values.set('easy-chem-entry-preference-v1',JSON.stringify(preference));
    const context = {
      URLSearchParams,
      location:{pathname,search,replace:value=>events.push(['replace',value]),assign:value=>events.push(['assign',value])},
      localStorage:{getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)},
      document:{addEventListener(){}},
      window:{}
    };
    vm.runInNewContext(source,context);
    return {events,context,values};
  }
  const newVisitor=simulate('/','',null);
  assert.equal(newVisitor.events.length,0);
  assert.equal(newVisitor.context.window.EasyChemEntry.route({role:'student',exam:'ege'}),'/ege/');
  assert.equal(newVisitor.context.window.EasyChemEntry.route({role:'teacher',exam:'oge'}),'/teacher/?exam=oge');
  assert.deepEqual(simulate('/','',{role:'student',exam:'oge'}).events,[['replace','/oge/?mode=student']]);
  assert.deepEqual(simulate('/','',{role:'teacher',exam:'ege'}).events,[['replace','/teacher/?exam=ege']]);
  assert.deepEqual(simulate('/','?choose=1',{role:'teacher',exam:'ege'}).events,[]);
  assert.deepEqual(simulate('/student/','',{role:'teacher',exam:'ege'}).events,[['replace','/ege/']]);
});

test('OGE offers exactly the four main routes and number-specific verified questions', () => {
  const cab = get('oge/student-cabinet.js');
  const app = get('oge/app.js');
  ['Задания от учителя','Решать тесты по номерам','Пора повторить','Пора изучить новое'].forEach(label => assert.match(cab,new RegExp(label)));
  assert.match(cab,/data-number/);
  assert.match(cab,/data\.approvedBank/);
  assert.match(app,/student_numbers/);
  assert.match(app,/student_repeat/);
  assert.match(app,/student_new/);
  assert.match(app,/kind==="number"/);
  assert.match(app,/eligible\.filter\(q=>String\(q\.exam\)===String\(examNumber\)\)/);
  const context={window:{}};
  vm.runInNewContext(cab,context);
  const dashboard=context.window.OGE_STUDENT_CABINET.render('student_home',{progress:{},activity:[],now:Date.now(),assignments:[],approvedBank:[{id:'v1',exam:'13',topic:'Ионы'}],totalApproved:1});
  assert.match(dashboard,/Решать тесты по номерам/);
  const numbers=context.window.OGE_STUDENT_CABINET.render('student_numbers',{progress:{},activity:[],now:Date.now(),assignments:[],approvedBank:[{id:'v1',exam:'13',topic:'Ионы'}],totalApproved:1});
  assert.match(numbers,/№ 13/);
  assert.doesNotMatch(numbers,/№ 17/);
});

test('EGE has matching four routes plus its own ChemFit card with truthful statuses', () => {
  const ege=get('ege/index.html');
  ['Задания от учителя','Решать тесты по номерам','Пора повторить','Пора изучить новое'].forEach(label => assert.match(ege,new RegExp(label)));
  assert.match(ege,/Карточки <em>ChemFit<\/em>/);
  assert.match(ege,/Общие ошибки и сроки повторений ЕГЭ подключим позже/);
  assert.match(ege,/data-exam-switch/);
  assert.match(ege,/data-role-switch/);
  assert.match(ege,/База наполняется/);
  assert.doesNotMatch(ege,/data-home-progressbar/);
});

test('navigation contract preserves four parallel sections and a separate EGE ChemFit', () => {
  const contract=JSON.parse(get('content/navigation-schema-v1.json'));
  assert.equal(contract.onboarding.actual_registration_enabled,false);
  assert.equal(contract.onboarding.persistence,'device_local_only');
  assert.deepEqual(contract.shared_student_sections.map(section=>section.id),[
    'teacher_assignments','exam_numbers','due_review','guided_learning'
  ]);
  assert.equal(contract.ege_extra_section.id,'flashcards');
  assert.deepEqual(contract.shared_student_sections.find(section=>section.id==='due_review').oge.interval_days,[1,3,7,14,30]);
  const oge=get('oge/app.js');
  const ege=get('ege/index.html');
  contract.shared_student_sections.forEach(section=>{
    assert.match(oge,new RegExp(section.oge.route.split('view=')[1]));
    assert.match(ege,new RegExp('id="'+section.ege.route.split('#')[1]+'"'));
  });
  assert.match(ege,/id="flashcards"/);
});

test('module registry identifies separate OGE, EGE, ChemFit sources and honest statuses', () => {
  const registry = JSON.parse(get('content/module-index.json'));
  assert.equal(registry.student_hub, '/student/');
  assert.equal(registry.mentor_hub, '/teacher/');
  assert.deepEqual(registry.modules.map(module => module.id), ['oge', 'chemfit', 'ege']);
  assert.deepEqual(registry.modules.map(module => module.production_ready), [false, false, false]);
  assert.equal(registry.modules.find(module => module.id === 'oge').active_public_bank_size_at_snapshot, 23);
  registry.modules.forEach(module => {
    assert.ok(fs.existsSync(path.join(root, module.entry.slice(1), 'index.html')), module.id);
    assert.notEqual(module.source_review_state, 'approved');
  });
});

test('the previously verified educational sources remain byte-for-byte unchanged', () => {
  const frozen = {
    'oge/bank-approved.js': '59fe6426e7b78d9bf95c41b56ad079505d0dd6a7a4be1a8d3f5ad1562f051257',
    'oge/rio-story.js': 'd36a96cc68e580ff1a513ffd353bc97bc631069f26671aebe6c2adf8565cf01c',
    'chemfit/index.html': '36ac7bb9f096c8e4a7a1a83c20ed6bda79eeeeeb73de6a338a587d3eab8fb5c1'
  };
  for (const [file, hash] of Object.entries(frozen)) {
    const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');
    assert.equal(actual, hash, file);
  }
});
