/* Easy-Chem bank update. Usage:
   node tools/import-ege.mjs /path/to/new-ege.json          (preview)
   node tools/import-ege.mjs /path/to/new-ege.json --apply  (write)
   This only replaces EGE content: auth, PWA, progress are untouched.
*/
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const siteRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const target=path.join(siteRoot,'ege/questions.json');
const source=process.argv[2];
const apply=process.argv.includes('--apply');
if(!source) {
  console.error('Укажите путь к обновлённому JSON ЕГЭ. Без --apply ничего не изменится.');
  process.exit(2);
}
function validate(data) {
  if(!data || !String(data.exam||'').startsWith('ЕГЭ') || !Array.isArray(data.questions)) throw Error('Ожидается JSON банка ЕГЭ с questions[]');
  if(data.questions.length===0) throw Error('Пустой банк не заменит рабочую базу');
  const ids=new Set();
  for(const [index,q] of data.questions.entries()) {
    if(typeof q.id!=='string'||!q.id.trim()||ids.has(q.id)) throw Error('Пропущен/повторяется ID в строке '+(index+1));
    ids.add(q.id);
    if(!Number.isInteger(Number(q.exam_task_no))||q.exam_task_no<1||q.exam_task_no>34)
      throw Error('Некорректный номер ЕГЭ: '+q.id);
    if(typeof q.question!=='string'||!q.question.trim()) throw Error('Пустое условие: '+q.id);
    if(typeof q.answer!=='string'||!q.answer.trim()) throw Error('Нет ключа (оставьте запись на экспертизе): '+q.id);
    if(typeof q.source_status!=='string'||!q.source_status.trim()) throw Error('Нет статуса проверки: '+q.id);
  }
  return ids;
}
try {
  const fresh=JSON.parse(fs.readFileSync(path.resolve(source),'utf8'));
  const old=JSON.parse(fs.readFileSync(target,'utf8'));
  const ids=validate(fresh),original=validate(old);
  const removed=[...original].filter(id=>!ids.has(id));
  const added=[...ids].filter(id=>!original.has(id));
  const provisional=fresh.questions.filter(q=>['Предварительное решение','Из предыдущей базы; перепроверить'].includes(q.source_status)).length;
  console.log(`Сейчас: ${old.questions.length}; в новом файле: ${fresh.questions.length}; новых ID: ${added.length}; исчезло: ${removed.length}; предварительных ключей: ${provisional}.`);
  if(removed.length) throw Error('Обновление меняет/удаляет существующие ID. Нужна ручная сверка; первые: '+removed.slice(0,8).join(', '));
  if(!apply) console.log('Это только проверка. Для применения добавьте --apply.');
  else {
    fs.writeFileSync(target,JSON.stringify({...fresh,question_count:fresh.questions.length},null,2)+'\n');
    console.log('Банк ЕГЭ обновлён. Затем запустите node --test tests/integration-v5.test.cjs и проверьте изменения перед публикацией.');
  }
} catch(error) {
  console.error('ОБНОВЛЕНИЕ ОСТАНОВЛЕНО: '+error.message);
  process.exitCode=1;
}
