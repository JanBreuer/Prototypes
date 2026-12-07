import {hasCaseData} from './case-data.mjs';
/* Shared use cases: no account, explicit public upload. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id), t=(de,en)=>window.appLanguage==='en'?en:de;
 const node=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;};
 const btn=(txt,fn,cls)=>{const e=node('button',txt,cls);e.type='button';e.onclick=fn;return e;};
 const icons={menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',edit:'<path d="m16 3 5 5M4 20l5-1 12-12a2 2 0 0 0-5-5L4 14z"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',trash:'<path d="M3 6h18M9 6V3h6v3m4 0-1 14H6L5 6m5 4v6m4-6v6"/>',chevron:'<path d="m9 18 6-6-6-6"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>'};
 function iconButton(icon,label,fn,cls=''){const b=btn('',fn,'caseIcon '+cls);b.setAttribute('aria-label',label);b.title=label;b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[icon]+'</svg>';return b;}
 const dialog=node('dialog',null,'caseLibrary noPrint');dialog.id='caseLibrary';dialog.setAttribute('aria-labelledby','caseLibraryTitle');document.body.append(dialog);
 let active=null,activeEditKey='',opener=null,seq=0;
 let filterAuthor='',filterSearch='';
 const keyFor=id=>{try{return localStorage.getItem('ai-or-nay:edit:'+id)||'';}catch{return '';}};
 const remember=(id,key)=>{try{localStorage.setItem('ai-or-nay:edit:'+id,key);}catch{}};
 const unavailable=()=>t('Bibliothek momentan nicht verfügbar. Deine Eingaben bleiben erhalten. JSON-Export weiterhin möglich.','Library unavailable. Your inputs are unchanged. JSON export remains available.');
 async function api(path='',options={}){
  const res=await fetch('/api/ai-or-nay/cases'+path,{...options,headers:{'Content-Type':'application/json',...options.headers},cache:'no-store'});
  if(res.status===429||res.status===409)throw Error(t('Speicherlimit erreicht. Bitte exportiere den Case als JSON.','Storage limit reached. Please export the case as JSON.'));
  if(res.status===400||res.status===413)throw Error(t('Dieser Case enthält nicht unterstützte Daten oder ist zu groß. JSON-Export bleibt möglich.','This case contains unsupported data or is too large. JSON export remains available.'));
  if(res.status===403)throw Error(t('Bearbeitungsschlüssel ungültig.','Invalid edit key.'));
  if(!res.ok||!res.headers.get('content-type')?.includes('application/json'))throw Error(unavailable());
  return res.json();
 }
 function shell(title){
  seq++;dialog.replaceChildren();const head=node('header'),heading=node('div'),h=node('h2',title);h.id='caseLibraryTitle';heading.append(node('span','Use Cases','caseEyebrow'),h);const close=iconButton('close',t('Schließen','Close'),()=>dialog.close());close.id='caseLibraryClose';head.append(heading,close);dialog.append(head,node('p',t('Öffentlich für alle lesbar. Keine echten Kundendaten, personenbezogenen oder vertraulichen Angaben speichern. Verwende ein Kürzel.','Publicly readable by everyone. Do not store real customer, personal or confidential information. Use an alias.'),'caseWarning'));
  if(!dialog.open){opener=document.activeElement;dialog.showModal();}
 }
 dialog.addEventListener('close',()=>{seq++;opener?.focus();});dialog.addEventListener('keydown',e=>e.stopPropagation());
 function status(){const p=node('p');p.setAttribute('role','status');dialog.append(p);return p;}
 function field(form,label,value='',max=120,required=true,tag='input'){const l=node('label',label),i=node(tag);i.required=required;i.maxLength=max;i.value=value;l.append(i);form.append(l);return i;}
 function snapshot(){return document.body.classList.contains('guideWizard')?{format:'AI-or-Nay-guided-v3.3',guidedDraft:window.aiGuidedSnapshot()}:{format:'AI-or-Nay-engine-v3.3',...serialize()};}
 const emptyMessage=()=>t('Noch keine Use-Case-Daten vorhanden. Gib zuerst mindestens eine Angabe in die Eingabemaske ein.','No use case data yet. Enter at least one detail in the input form first.');
 window.aiRequireCaseData=()=>{if(hasCaseData(snapshot()))return true;alert(emptyMessage());return false;};
 function summary(){const r=window.latest?.results;if(!document.body.classList.contains('guideResults')||!r||r.errors?.length)return null;const bv=window.businessValueSummary?.(),f=bv?.ai?.financial;return {...Object.fromEntries(Object.entries({roi:f?.active?f.roi:r.currentROI,net:f?.active?f.net:r.currentNet,payback:f?.active?f.payback:r.currentPayback,horizon:r.horizon}).map(([k,v])=>[k,Number.isFinite(v)?v:null])),...(bv?{businessValue:bv}:{})};}
 function saveDialog(copy=false){
  const payload=snapshot();if(!hasCaseData(payload)){shell(t('Use Case speichern','Save use case'));status().textContent=emptyMessage();return;}
  shell(t('Use Case speichern','Save use case'));const metrics=summary(),prior=copy?null:active,key=prior?activeEditKey:'';
  const form=node('form');dialog.append(form);const author=field(form,t('Dein Kürzel','Your alias'),prior?.author||'',80),name=field(form,t('Use-Case-Name','Use case name'),prior?.title||payload.guidedDraft?.case||payload.inputs?.caseName||'',160),desc=field(form,t('Beschreibung (optional)','Description (optional)'),prior?.description||'',500,false,'textarea');
  const label=node('label',null,'caseConsent'),consent=node('input');consent.type='checkbox';consent.required=true;label.append(consent,node('span',t('Ich bestätige, dass diese Angaben öffentlich sein dürfen.','I confirm these details may be public.')));form.append(label);
  const actions=node('div',null,'caseActions'),save=node('button',key?t('Änderungen speichern','Save changes'):t('Speichern','Save'),'guideAccent');save.type='submit';save.id='caseLibrarySubmit';actions.append(save);if(key)actions.append(btn(t('Als Kopie speichern','Save a copy'),()=>saveDialog(true)));form.append(actions);const msg=status();
  form.onsubmit=async e=>{e.preventDefault();save.disabled=true;msg.textContent=t('Wird gespeichert …','Saving …');try{
   const body={author:author.value.trim(),title:name.value.trim(),description:desc.value.trim(),payload,summary:metrics,version:window.latest?.version||'2.9',publicConsent:true};
   if(!body.author||!body.title)throw Error(t('Kürzel und Name erforderlich.','Alias and name required.'));
   const result=await api(key?'/'+encodeURIComponent(prior.id):'',{method:key?'PUT':'POST',headers:key?{'X-Edit-Key':key}:{},body:JSON.stringify(body)});
   active=result.case;activeEditKey=result.editKey||key;if(result.editKey)remember(active.id,result.editKey);
   shell(t('Use Case gespeichert','Use case saved'));dialog.append(node('p',active.title));
   if(result.editKey){const l=node('label',t('Bearbeitungsschlüssel','Edit key')),i=node('input');i.value=result.editKey;i.readOnly=true;l.append(i);dialog.append(l,node('p',t('Bewahre diesen Schlüssel auf. Du benötigst ihn beim Bearbeiten und Löschen.','Keep this key. It is required to edit or delete the case.'),'caseKeyHint'));const copyKey=iconButton('copy',t('Schlüssel kopieren','Copy key'),async()=>{try{await navigator.clipboard.writeText(i.value);copyKey.title=t('Kopiert','Copied');}catch{i.focus();i.select();}});const keyRow=node('div',null,'caseActions');keyRow.append(copyKey);dialog.append(keyRow);}
   dialog.append(btn(t('Zur Bibliothek','Open library'),openLibrary,'guideAccent'));
  }catch(e){msg.textContent=e.message||unavailable();save.disabled=false;}};
 }
 function fmt(v,unit){if(v==null)return '—';return new Intl.NumberFormat(window.appLanguage==='en'?'en-IE':'de-DE',unit==='EUR'?{style:'currency',currency:'EUR',maximumFractionDigits:0}:{maximumFractionDigits:1}).format(v)+(unit==='EUR'?'':' '+unit);}
 function openLibrary(){
  shell(t('Gespeicherte Use Cases','Saved use cases'));const form=node('form',null,'caseFilters'),author=field(form,t('Ersteller / Kürzel','Creator / alias'),filterAuthor,80,false),search=field(form,t('Use Case suchen','Search use cases'),filterSearch,160,false),submit=node('button',t('Filtern','Filter'));submit.type='submit';form.append(submit);dialog.append(form);
  const msg=status(),list=node('div',null,'caseList'),pager=node('div',null,'caseActions');dialog.append(list,pager);let page=0;
  async function load(){const current=++seq;msg.textContent=t('Wird geladen …','Loading …');list.replaceChildren();pager.replaceChildren();dialog.querySelector("#businessValuePortfolio")?.remove();try{
   const data=await api('?'+new URLSearchParams({author:author.value.trim(),q:search.value.trim(),page:String(page)}));if(current!==seq||!dialog.open)return;
   msg.textContent=data.items.length?t('Klicke auf eine Kachel, um den Use Case zu öffnen.','Select a card to open its use case.'):t('Keine passenden Use Cases.','No matching use cases.');
   window.businessValueLibrary?.(list,data.items);
   for(const c of data.items){
    const card=node('article',null,'caseCard'),head=node('h3'),open=btn(c.title,()=>openCase(c,false,msg),'caseCardOpen');open.setAttribute('aria-label',t('Use Case öffnen: ','Open use case: ')+c.title);head.append(open);card.addEventListener('click',e=>{if(!e.target.closest('button'))openCase(c,false,msg);});card.append(head,node('p',c.author+' · '+new Date(c.updatedAt).toLocaleDateString(window.appLanguage==='en'?'en-GB':'de-DE')));
    if(c.description)card.append(node('p',c.description));const metrics=node('div',null,'caseMetrics'),s=c.summary||{};
    for(const [label,value] of [[s.businessValue?.ai?.financial?.active?t('ROI bereinigt','Adjusted ROI'):'ROI',fmt(s.roi,'%')],[t('Nettonutzen','Net value'),fmt(s.net,'EUR')],[t('Amortisation','Payback'),fmt(s.payback,t('Mon.','mo.'))]]){const m=node('div');m.append(node('small',label),node('strong',value));metrics.append(m);}
    card.append(metrics,node('small',t('KI vs. heute · ungeprüfte Nutzereingabe','AI vs. today · user-provided estimate')+(s.horizon?' · '+s.horizon+' '+t('Monate','months'):'')));
    const a=node('div',null,'caseActions caseCardActions');
    a.append(iconButton('edit',t('Bearbeiten','Edit'),()=>keyDialog(c,'edit')),iconButton('copy',t('Duplizieren','Duplicate'),()=>openCase(c,true,msg)),iconButton('trash',t('Löschen','Delete'),()=>keyDialog(c,'delete'),'caseDelete'));
    card.append(a);list.append(card);
   }
   if(page>0)pager.append(btn(t('Zurück','Previous'),()=>{page--;load();}));if(data.more)pager.append(btn(t('Weiter','Next'),()=>{page++;load();}));
  }catch(e){if(current===seq)msg.textContent=e.message||unavailable();}}
  form.onsubmit=e=>{e.preventDefault();filterAuthor=author.value.trim();filterSearch=search.value.trim();page=0;load();};load();
 }
 function keyDialog(c,action){
  const deleting=action==='delete';
  shell(deleting?t('Use Case löschen','Delete use case'):t('Use Case bearbeiten','Edit use case'));
  dialog.append(node('p',c.title),node('p',deleting?t('Zum endgültigen Löschen ist der Bearbeitungsschlüssel erforderlich.','The edit key is required to permanently delete this use case.'):t('Gib den beim Speichern erhaltenen Bearbeitungsschlüssel ein, um Änderungen zu speichern.','Enter the key received when saving to enable changes.')));
  const form=node('form');dialog.append(form);const input=field(form,t('Bearbeitungsschlüssel','Edit key'),'',64);input.type='password';input.autocomplete='off';input.spellcheck=false;input.pattern='[a-fA-F0-9]{64}';input.title=t('64 hexadezimale Zeichen','64 hexadecimal characters');
  const stored=keyFor(c.id);if(stored)form.append(btn(t('Gespeicherten Schlüssel einsetzen','Use saved key'),()=>{input.value=stored;input.focus();}));
  const actions=node('div',null,'caseActions'),submit=node('button',deleting?t('Endgültig löschen','Delete permanently'):t('Bearbeitung starten','Start editing'),deleting?'caseDanger':'guideAccent');submit.type='submit';actions.append(btn(t('Zurück','Back'),openLibrary),submit);form.append(actions);const msg=status();
  form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;const key=input.value.trim().toLowerCase();try{
   if(deleting){await api('/'+encodeURIComponent(c.id),{method:'DELETE',headers:{'X-Edit-Key':key}});remember(c.id,'');if(active?.id===c.id){active=null;activeEditKey='';}openLibrary();}
   else {if(!confirm(t('Aktuelle Eingaben durch diesen Case ersetzen?','Replace current inputs with this case?'))){submit.disabled=false;return;}const data=await api('/'+encodeURIComponent(c.id),{headers:{'X-Edit-Key':key}});window.aiOpenCase(data.case.payload);active=data.case;activeEditKey=key;remember(c.id,key);dialog.close();}
  }catch(e){msg.textContent=e.message||unavailable();submit.disabled=false;}};
 }
 async function openCase(c,copy,msg){
  if(!confirm(t('Aktuelle Eingaben durch diesen Case ersetzen?','Replace current inputs with this case?')))return;
  try{const data=await api('/'+encodeURIComponent(c.id));window.aiOpenCase(data.case.payload);active=copy?null:data.case;activeEditKey='';dialog.close();if(copy)saveDialog(true);}catch(e){msg.textContent=e.message||unavailable();}
 }
 const group=document.querySelector('#guideTop .guideActions');if(!group)return;
 const top=$('guideTop'),brand=top.querySelector('.guideBrand'),left=node('div',null,'caseHeaderLeft'),menu=node('div',null,'caseHeaderMenu');menu.id='caseLibraryMenu';
 const menuTitle=iconButton('menu',t('Menü öffnen','Open menu'),()=>setMenu(panel.hidden));menuTitle.id='caseLibraryMenuTitle';menuTitle.setAttribute('aria-controls','caseHeaderPanel');menuTitle.setAttribute('aria-expanded','false');
 const panel=node('nav',null,'caseHeaderPanel');panel.id='caseHeaderPanel';panel.hidden=true;
 const setMenu=show=>{panel.hidden=!show;menuTitle.setAttribute('aria-expanded',String(show));menuTitle.setAttribute('aria-label',show?t('Menü schließen','Close menu'):t('Menü öffnen','Open menu'));menuTitle.title=menuTitle.getAttribute('aria-label');if(!show){for(const d of panel.querySelectorAll('details[open]'))d.open=false;}};
 const open=btn('',()=>openLibrary()),save=btn('',()=>saveDialog());open.id='caseLibraryOpen';save.id='caseLibrarySave';
 for(const id of ['guideDemo','guideLoadMenu','guideSaveMenu','operatorOpen']){const item=$(id);if(item)panel.append(item);}
 const separator=node('hr');panel.append(separator,open,save);menu.append(menuTitle,panel);top.insertBefore(left,brand);left.append(menu,brand);
 panel.addEventListener('click',e=>{const b=e.target.closest('button');if(b){setMenu(false);menuTitle.focus({preventScroll:true});}},true);
 document.addEventListener('click',e=>{if(!panel.hidden&&!menu.contains(e.target))setMenu(false);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();e.stopPropagation();setMenu(false);menuTitle.focus();}},true);
 function labels(){open.textContent=t('Gespeicherte Use Cases','Saved use cases');save.textContent=t('Use Case speichern','Save use case');panel.setAttribute('aria-label',t('Navigation','Navigation'));menuTitle.setAttribute('aria-label',panel.hidden?t('Menü öffnen','Open menu'):t('Menü schließen','Close menu'));menuTitle.title=menuTitle.getAttribute('aria-label');}
 for(const id of ['guideDE','guideEN'])$(id)?.addEventListener('click',labels);
 for(const id of ['guideNew','guideDemo','guideImport'])$(id)?.addEventListener('click',()=>{active=null;activeEditKey='';});labels();
 document.dispatchEvent(new Event('ai-or-nay:header-ready'));
})();