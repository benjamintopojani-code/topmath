/* Top'Math bridge — utilise exclusivement l'ancien moteur enseignant pour conserver données, calculs et PDF. */
(()=>{'use strict';
const iframe=document.querySelector('#legacyTool');
const requested=document.body.dataset.section||'classes';
const status=document.querySelector('#legacyStatus');
const map={classes:'classes',evaluations:'due',tracking:'tracking',open:'open',official:'tracking'};
function info(text){if(status)status.textContent=text}
function frameDocument(){try{return iframe?.contentDocument||null}catch{return null}}
function navigate(){
const doc=frameDocument();if(!doc){info('Impossible d’ouvrir le module enseignant.');return false}
const target=map[requested]||'classes';
const tab=doc.querySelector('[data-tab="'+target+'"]');
if(!tab){info('L’outil historique ne présente pas encore cette section.');return false}
tab.click();
info('Module enseignant chargé : données et fiche officielle d’origine.');
return true;
}

/* Classes: the tactile tiles mirror clickable class cards from the original teacher
   UI. No duplicate roster is stored; the old engine remains the source of truth. */
let classObserver=null;
function syncClassTiles(){
 if(requested!=='classes')return;
 const doc=frameDocument(),tiles=document.querySelector('#classTiles'),notice=document.querySelector('#classTilesNotice');
 if(!doc||!tiles||!notice)return;
 const cards=[...doc.querySelectorAll('#classesGrid [data-ped-class]')];
 const gate=doc.querySelector('#teacherGate');
 const locked=!!(gate && getComputedStyle(gate).display!=='none');
 tiles.replaceChildren();
 if(locked){tiles.hidden=true;notice.hidden=false;notice.textContent='Connecte-toi au module enseignant ci-dessous pour afficher les classes.';return;}
 const names=new Set();
 cards.forEach((card,index)=>{
   const name=card.getAttribute('data-ped-class')?.trim()||'';
   if(!name||names.has(name))return;
   names.add(name);
   const detail=card.querySelector('.muted')?.textContent?.trim()||'Ouvrir cette classe';
   const button=document.createElement('button');button.type='button';button.className='tactile-tile';button.dataset.accent=['blue','mint','gold','violet'][index%4];
   const symbol=document.createElement('span');symbol.className='tile-icon';symbol.textContent='▦';symbol.setAttribute('aria-hidden','true');
   const title=document.createElement('span');title.className='tile-title';title.textContent=name;
   const subtitle=document.createElement('span');subtitle.className='tile-subtitle';subtitle.textContent=detail;
   const arrow=document.createElement('span');arrow.className='tile-arrow';arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');
   button.append(symbol,title,subtitle,arrow);
   button.addEventListener('click',()=>{
     doc.querySelector('[data-tab="classes"]')?.click();
     const target=[...doc.querySelectorAll('#classesGrid [data-ped-class]')].find(x=>x.getAttribute('data-ped-class')===name);
     if(!target){info('Cette classe a changé. Actualise les tuiles.');syncClassTiles();return;}
     target.click();
     document.getElementById('legacyModule')?.scrollIntoView({behavior:'smooth',block:'start'});
     info('Classe ouverte : '+name);
   });
   tiles.append(button);
 });
 tiles.hidden=!names.size;notice.hidden=!!names.size;
 if(!names.size)notice.textContent='Aucune classe disponible ou connexion enseignant en attente. Utilise le module ci-dessous.';
}
function watchClassTiles(){
 if(requested!=='classes')return;
 classObserver?.disconnect();
 const doc=frameDocument();if(!doc)return;
 const grid=doc.getElementById('classesGrid');
 if(grid&&typeof MutationObserver!=='undefined'){
  classObserver=new MutationObserver(()=>syncClassTiles());
  classObserver.observe(grid,{childList:true});
 }
 // Login is handled inside the embedded original teacher application.
 const gate=doc.getElementById('teacherGate');
 if(gate&&typeof MutationObserver!=='undefined'){
  const gateObserver=new MutationObserver(()=>syncClassTiles());
  gateObserver.observe(gate,{attributes:true,attributeFilter:['style','class']});
 }
 syncClassTiles();
}

iframe?.addEventListener('load',()=>{navigate();watchClassTiles()});
document.querySelector('#officialPreview')?.addEventListener('click',()=>{
const doc=frameDocument();
if(!doc||!doc.querySelector('#previewPdf')){info('Ouvrez d’abord le module enseignant.');return}
const btn=doc.querySelector('#previewPdf');btn.click();info('Fiche officielle ouverte dans l’outil historique. Utilisez Télécharger dans la fenêtre PDF.');
});
document.querySelector('#officialTracking')?.addEventListener('click',()=>{const doc=frameDocument();doc?.querySelector('[data-tab="tracking"]')?.click();info('Sélectionnez une classe et un élève pour consulter les passages officiels.')});
})();