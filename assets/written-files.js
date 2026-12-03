(()=>{
'use strict';
const BUCKET='ec-written-solutions',MARKER='__ec_written_file_v1__',LIMIT=2000000;
const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'};
const path=(student,work,id)=>[student,work,id].join('/');
async function identify(blob){
 if(!blob||blob.size<5||blob.size>LIMIT)throw Error('Файл должен быть не больше 2 МБ и не пустым.');
 const a=new Uint8Array(await blob.slice(0,12).arrayBuffer());
 if(a[0]===255&&a[1]===216&&a[2]===255)return 'image/jpeg';
 if(a[0]===137&&a[1]===80&&a[2]===78&&a[3]===71&&a[4]===13&&a[5]===10&&a[6]===26&&a[7]===10)return 'image/png';
 if(String.fromCharCode(...a.slice(0,4))==='RIFF'&&String.fromCharCode(...a.slice(8,12))==='WEBP')return 'image/webp';
 if(String.fromCharCode(...a.slice(0,5))==='%PDF-')return 'application/pdf';
 throw Error('Выберите JPEG, PNG, WebP или PDF. HEIC можно предварительно преобразовать в JPEG.');
}
async function upload(client,student,work,id,file){
 const type=await identify(file);
 const blob=new Blob([file],{type});
 const {error}=await client.storage.from(BUCKET).upload(path(student,work,id),blob,{contentType:type,upsert:false});
 if(error)throw Error('Файл не загружен. Проверьте размер, соединение и отсутствие ранее прикреплённого файла.');
}
async function remove(client,student,work,id){
 const {error}=await client.storage.from(BUCKET).remove([path(student,work,id)]);
 if(error)throw Error('Не удалось удалить файл. Обновите работу и повторите попытку.');
}
async function list(client,student,work){
 const {data,error}=await client.storage.from(BUCKET).list(student+'/'+work,{limit:100});
 if(error)throw Error('Не удалось получить список прикреплённых файлов.');
 return new Set((data||[]).filter(x=>/^\d+$/.test(x.name)).map(x=>x.name));
}
let previewUrls=new Set();
function resetPreviews(){for(const url of previewUrls)URL.revokeObjectURL(url);previewUrls.clear();}
function appendViewer(parent,client,student,work,id,isCurrent=()=>true,onLoaded=()=>{}){
 const button=document.createElement('button');button.type='button';button.className='button muted';button.textContent='Открыть решение';
 const area=document.createElement('div');area.setAttribute('role','status');parent.append(button,area);
 button.onclick=async()=>{
  button.disabled=true;area.textContent='Загрузка файла…';
  try{
   const {data,error}=await client.storage.from(BUCKET).download(path(student,work,id));
   if(!isCurrent()||!parent.isConnected)return;
   if(error||!data)throw Error('Файл недоступен. Проверьте права доступа и подключение.');
   const type=await identify(data);
   if(!isCurrent()||!parent.isConnected)return;
   const url=URL.createObjectURL(new Blob([data],{type}));previewUrls.add(url);area.replaceChildren();
   if(type.startsWith('image/')){const img=document.createElement('img');img.src=url;img.alt='Письменное решение';img.style.cssText='max-width:100%;max-height:65vh;object-fit:contain;display:block';area.append(img);}
   const a=document.createElement('a');a.href=url;a.download='reshenie-'+id+'.'+types[type];a.textContent=type==='application/pdf'?'Скачать PDF для просмотра':'Скачать изображение';a.className='button muted';area.append(a);button.hidden=true;onLoaded();
  }catch(e){if(isCurrent()&&parent.isConnected)area.textContent=e.message||'Не удалось открыть файл.';}
  finally{button.disabled=false;}
 };
 return area;
}
window.EasyChemWrittenFiles=Object.freeze({BUCKET,MARKER,LIMIT,identify,upload,remove,list,appendViewer,resetPreviews,path});
})();