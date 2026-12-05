/* Shared use cases: no account, explicit public upload. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id), t=(de,en)=>window.appLanguage==='en'?en:de;
 const node=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;};
 const btn=(txt,fn,cls)=>{const e=node('button',txt,cls);e.type='button';e.onclick=fn;return e;};
 const dialog=node('dialog',null,'caseLibrary noPrint');dialog.id='caseLibrary';dialog.setAttribute('aria-labelledby','caseLibraryTitle');document.body.append(dialog);
 let active=null,opener=null,seq=0;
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
  seq++;dialog.replaceChildren();const head=node('header'),h=node('h2',title);h.id='caseLibraryTitle';const close=btn(t('Schließen','Close'),()=>dialog.close());close.id='caseLibraryClose';head.append(h,close);dialog.append(head,node('p',t('Öffentlich für alle lesbar. Keine echten Kundendaten, personenbezogenen oder vertraulichen Angaben speichern. Verwende ein Kürzel.','Publicly readable by everyone. Do not store real customer, personal or confidential information. Use an alias.'),'caseWarning'));
  if(!dialog.open){opener=document.activeElement;dialog.showModal();}
 }
 dialog.addEventListener('close',()=>{seq++;opener?.focus();});dialog.addEventListener('keydown',e=>e.stopPropagation());
 function status(){const p=node('p');p.setAttribute('role','status');dialog.append(p);return p;}
 function field(form,label,value='',max=120,required=true,tag='input'){const l=node('label',label),i=node(tag);i.required=required;i.maxLength=max;i.value=value;l.append(i);form.append(l);return i;}
 function snapshot(){return document.body.classList.contains('guideWizard')?{format:'AI-or-Nay-guided-v3.3',guidedDraft:window.aiGuidedSnapshot()}:{format:'AI-or-Nay-engine-v3.3',...serialize()};}
 function summary(){const r=window.latest?.results;if(!document.body.classList.contains('guideResults')||!r||r.errors?.length)return null;return Object.fromEntries(Object.entries({roi:r.currentROI,net:r.currentNet,payback:r.currentPayback,horizon:r.horizon}).map(([k,v])=>[k,Number.isFinite(v)?v:null]));}
 function saveDialog(copy=false){
  shell(t('Use Case speichern','Save use case'));const payload=snapshot(),metrics=summary(),prior=copy?null:active,key=prior?keyFor(prior.id):'';
  const form=node('form');dialog.append(form);const author=field(form,t('Dein Kürzel','Your alias'),prior?.author||'',80),name=field(form,t('Use-Case-Name','Use case name'),prior?.title||payload.guidedDraft?.case||payload.inputs?.caseName||'',160),desc=field(form,t('Beschreibung (optional)','Description (optional)'),prior?.description||'',500,false,'textarea');
  const label=node('label',null,'caseConsent'),consent=node('input');consent.type='checkbox';consent.required=true;label.append(consent,node('span',t('Ich bestätige, dass diese Angaben öffentlich sein dürfen.','I confirm these details may be public.')));form.append(label);
  const actions=node('div',null,'caseActions'),save=node('button',key?t('Änderungen speichern','Save changes'):t('Speichern','Save'),'guideAccent');save.type='submit';save.id='caseLibrarySubmit';actions.append(save);if(key)actions.append(btn(t('Als Kopie speichern','Save a copy'),()=>saveDialog(true)));form.append(actions);const msg=status();
  form.onsubmit=async e=>{e.preventDefault();save.disabled=true;msg.textContent=t('Wird gespeichert …','Saving …');try{
   const body={author:author.value.trim(),title:name.value.trim(),description:desc.value.trim(),payload,summary:metrics,version:window.latest?.version||'2.9',publicConsent:true};
   if(!body.author||!body.title)throw Error(t('Kürzel und Name erforderlich.','Alias and name required.'));
   const result=await api(key?'/'+encodeURIComponent(prior.id):'',{method:key?'PUT':'POST',headers:key?{'X-Edit-Key':key}:{},body:JSON.stringify(body)});
   active=result.case;if(result.editKey)remember(active.id,result.editKey);
   shell(t('Use Case gespeichert','Use case saved'));dialog.append(node('p',active.title));
   if(result.editKey){const l=node('label',t('Bearbeitungsschlüssel sicher aufbewahren.','Keep this edit key safe.')),i=node('input');i.value=result.editKey;i.readOnly=true;l.append(i);dialog.append(l);}
   dialog.append(btn(t('Zur Bibliothek','Open library'),openLibrary,'guideAccent'));
  }catch(e){msg.textContent=e.message||unavailable();save.disabled=false;}};
 }
 function fmt(v,unit){if(v==null)return '—';return new Intl.NumberFormat(window.appLanguage==='en'?'en-IE':'de-DE',unit==='EUR'?{style:'currency',currency:'EUR',maximumFractionDigits:0}:{maximumFractionDigits:1}).format(v)+(unit==='EUR'?'':' '+unit);}
 function openLibrary(){
  shell(t('Gespeicherte Use Cases','Saved use cases'));const form=node('form',null,'caseFilters'),author=field(form,t('Ersteller / Kürzel','Creator / alias'),'',80,false),search=field(form,t('Use Case suchen','Search use cases'),'',160,false),submit=node('button',t('Filtern','Filter'));submit.type='submit';form.append(submit);dialog.append(form);
  const msg=status(),list=node('div',null,'caseList'),pager=node('div',null,'caseActions');dialog.append(list,pager);let page=0;
  async function load(){const current=++seq;msg.textContent=t('Wird geladen …','Loading …');list.replaceChildren();pager.replaceChildren();try{
   const data=await api('?'+new URLSearchParams({author:author.value.trim(),q:search.value.trim(),page:String(page)}));if(current!==seq||!dialog.open)return;
   msg.textContent=data.items.length?t('Gespeicherte Use Cases','Saved use cases'):t('Keine passenden Use Cases.','No matching use cases.');
   for(const c of data.items){
    const card=node('article',null,'caseCard');card.append(node('h3',c.title),node('p',c.author+' · '+new Date(c.updatedAt).toLocaleDateString(window.appLanguage==='en'?'en-GB':'de-DE')));
    if(c.description)card.append(node('p',c.description));const metrics=node('div',null,'caseMetrics'),s=c.summary||{};
    for(const [label,value] of [['ROI',fmt(s.roi,'%')],[t('Nettonutzen','Net value'),fmt(s.net,'EUR')],[t('Amortisation','Payback'),fmt(s.payback,t('Mon.','mo.'))]]){const m=node('div');m.append(node('small',label),node('strong',value));metrics.append(m);}
    card.append(metrics,node('small',t('KI vs. heute · ungeprüfte Nutzereingabe','AI vs. today · user-provided estimate')+(s.horizon?' · '+s.horizon+' '+t('Monate','months'):'')));
    const a=node('div',null,'caseActions');a.append(btn(t('Öffnen','Open'),()=>openCase(c,false,msg),'guideAccent'),btn(t('Duplizieren','Duplicate'),()=>openCase(c,true,msg)));
    if(keyFor(c.id))a.append(btn(t('Löschen','Delete'),async()=>{if(!confirm(t('Use Case löschen?','Delete use case?')))return;try{await api('/'+encodeURIComponent(c.id),{method:'DELETE',headers:{'X-Edit-Key':keyFor(c.id)}});remember(c.id,'');if(active?.id===c.id)active=null;load();}catch(e){msg.textContent=e.message;}}));
    else a.append(btn(t('Schlüssel eingeben','Enter edit key'),()=>{const key=prompt(t('Bearbeitungsschlüssel','Edit key'));if(key){remember(c.id,key.trim());load();}}));
    card.append(a);list.append(card);
   }
   if(page>0)pager.append(btn(t('Zurück','Previous'),()=>{page--;load();}));if(data.more)pager.append(btn(t('Weiter','Next'),()=>{page++;load();}));
  }catch(e){if(current===seq)msg.textContent=e.message||unavailable();}}
  form.onsubmit=e=>{e.preventDefault();page=0;load();};load();
 }
 async function openCase(c,copy,msg){
  if(!confirm(t('Aktuelle Eingaben durch diesen Case ersetzen?','Replace current inputs with this case?')))return;
  try{const data=await api('/'+encodeURIComponent(c.id));window.aiOpenCase(data.case.payload);active=copy?null:data.case;dialog.close();if(copy)saveDialog(true);}catch(e){msg.textContent=e.message||unavailable();}
 }
 const group=document.querySelector('#guideTop .guideActions');if(!group)return;const open=btn('',openLibrary),save=btn('',()=>saveDialog());open.id='caseLibraryOpen';save.id='caseLibrarySave';group.prepend(open,save);
 function labels(){open.textContent=t('Use Cases','Use cases');save.textContent=t('Case speichern','Save case');}
 for(const id of ['guideDE','guideEN'])$(id)?.addEventListener('click',labels);
 for(const id of ['guideNew','guideDemo','guideImport'])$(id)?.addEventListener('click',()=>{active=null;});labels();
})();