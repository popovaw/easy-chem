/* Local-only adapter. The learning content and expert gate are unchanged. */
(() => {
  const rxKey='chemfit-reactions-progress-v1';
  const guideKey=typeof CF88_GUIDE_KEY==='string'?CF88_GUIDE_KEY:null;
  const originalImport=importProgress;
  exportProgress=function(){
    try {
      const extras={};
      for(const key of [rxKey,guideKey].filter(Boolean)){
        const item=localStorage.getItem(key);
        if(item!==null) extras[key]=JSON.parse(item);
      }
      ChemFitAndroid.saveProgress(JSON.stringify({format:'chemfit-progress-v1',data:progress,chemfitExtras:extras},null,2));
    } catch(e){alert('Не удалось подготовить статистику: '+e.message)}
  };
  importProgress=async function(file){
    if(!file)return;
    try {
      const raw=JSON.parse(await file.text());
      if(raw.format!=='chemfit-progress-v1'||!raw.data||!Array.isArray(raw.data.sessions)||!Array.isArray(raw.data.events))throw Error('Неверный формат');
      const old=JSON.parse(localStorage.getItem(rxKey)||'{}');
      const extra=raw.chemfitExtras?.[rxKey];
      if(extra&&typeof extra==='object'&&!Array.isArray(extra)){
        const allowed=new Set((window.CF_RX_DATA||[]).map(r=>r.id));
        for(const id of Object.keys(extra))if(allowed.has(id)&&extra[id]&&typeof extra[id]==='object'&&!Array.isArray(extra[id])){
          const entry=extra[id];
          // Import only progress attributes, never the reaction, its ID or its answer.
          const clean={};
          for(const k of ['level','hard','due','lastCorrect','bankRevision','lastStudy'])if(['number','string','boolean'].includes(typeof entry[k]))clean[k]=entry[k];
          if(!old[id] || (String(clean.lastStudy||clean.due||'')>=String(old[id].lastStudy||old[id].due||'')))old[id]=clean;
        }
        localStorage.setItem(rxKey,JSON.stringify(old));
      }
      // Existing export/import format stays compatible; guide restores only with its own valid shape.
      if(guideKey && raw.chemfitExtras?.[guideKey] && Array.isArray(raw.chemfitExtras[guideKey].batch)){
        localStorage.setItem(guideKey,JSON.stringify(raw.chemfitExtras[guideKey]));
        if(typeof cf88Guide==='object')cf88Guide={...cf88Guide,...raw.chemfitExtras[guideKey]};
      }
      await originalImport(file);
    }catch(e){alert('Не удалось восстановить файл статистики: '+e.message)}
  };
  window.CFAndroidBack=function(){
    const modal=document.getElementById('modal-root');
    if(modal?.innerHTML){modal.innerHTML='';return true;}
    const rx=document.querySelector('.rx-page');
    if(rx){
      const exit=rx.querySelector('[data-rx-action="exit"], [data-rx-action="back"]');
      if(exit)exit.click();else renderHome();
      return true;
    }
    if(ui.page!=='home'){session=null;renderHome();return true;}
    return false;
  };
})();
