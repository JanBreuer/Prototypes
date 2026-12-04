/* Presentation-only result navigation and guided tour. Never mutate inputs. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const t=(de,en)=>window.appLanguage==='en'?en:de;
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const key='ai-or-nay:results-tour:v1';
 let seen=false;
 try{seen=localStorage.getItem(key)==='done';}catch{}
 const steps=[
  {target:()=>document.querySelector('.comparisonSwitch .switch'),title:['KI oder feste Regeln?','AI or fixed rules?'],copy:['Wechsle zwischen KI vs. heute und Regeln vs. heute. Feste Regeln sind vorhersehbar; KI kann auch unstrukturierte Inhalte bearbeiten. Vergleiche beide Szenarien auf derselben Ist-Basis.','Switch between AI vs. today and rules vs. today. Fixed rules are predictable; AI can also process unstructured content. Compare both against the same current baseline.']},
  {target:()=>document.querySelector('[data-perspective-section="finance"]'),title:['Wirtschaftlichkeit im Überblick','Understand the economics'],copy:['ROI und Nettonutzen beziehen sich auf den gewählten Zeitraum. Freie Arbeitszeit zählt nur mit ihrem wirtschaftlich realisierbaren Anteil. Ein negativer ROI ist eine mögliche valide Entscheidung.','ROI and net value use the selected horizon. Freed time counts only to the financially realizable extent. Negative ROI can be a valid decision.']},
  {target:()=>document.querySelector('[data-perspective-section="recurring"]'),title:['Woher kommen die Kosten?','Where do costs come from?'],copy:['Personal und Technologie werden pro Monat getrennt ausgewiesen. Einmalige Einführungskosten stehen separat. Die Kostendetails erklären die Bestandteile und die zugrunde liegenden Eingaben.','Labor and technology are shown separately per month. One-time setup is separate. Cost details explain the components and underlying inputs.']},
  {target:()=>document.querySelector('#guideQuick .uxQuickCore')||$('guideQuick'),title:['Parameter direkt anpassen','Adjust inputs live'],copy:['Ändere Zeitraum, Volumen oder den wirtschaftlich realisierbaren Anteil im Szenario-Editor. Die Ergebnisse aktualisieren sich unmittelbar. Rollen, Tasks und Kostenmodelle bleiben ebenfalls bearbeitbar.','Change the horizon, volume or financially realizable share in the live editor. Results update immediately. Roles, tasks and cost models remain editable.']},
  {target:()=>$('roiSensitivityOpen'),title:['Die wichtigsten Hebel finden','Find the most important drivers'],copy:['Die Sensitivitätsanalyse zeigt, welche veränderbaren Annahmen für diesen Case am meisten bewirken. Variiere jeweils einen Hebel, statt den ROI durch beliebige Annahmen zu erhöhen.','Sensitivity analysis shows which adjustable assumptions matter most for this case. Change one driver at a time instead of inflating ROI with arbitrary assumptions.']}
 ];
 const dialog=document.createElement('dialog');dialog.id='uxResultTour';dialog.setAttribute('aria-labelledby','uxTourTitle');dialog.className='noPrint';
 const spot=document.createElement('div');spot.className='uxSpot';spot.setAttribute('aria-hidden','true');
 const card=document.createElement('div');card.className='uxTourCard';dialog.append(spot,card);document.body.append(dialog);
 let index=0, opener=null, scrollStart=0, savedScroll=null;
 const nav=document.createElement('nav');nav.id='uxResultNav';nav.className='noPrint';
 const labels=[
  ['roi','ROI','ROI'],
  ['net','Nettonutzen','Net value'],
  ['recurring','Laufende Kosten','Recurring costs'],
  ['setup','Einführung','Setup'],
  ['time','Zeitaufwand','Processing time']
 ];
 function ensureNav(){
  const lean=$('guideLeanResults');if(!lean)return;
  if(!nav.isConnected)lean.before(nav);
  const lang=window.appLanguage==='en'?'en':'de';if(nav.dataset.lang===lang)return;
  nav.dataset.lang=lang;nav.setAttribute('aria-label',t('Ergebnisnavigation','Result navigation'));
  nav.replaceChildren();
  for(const [section,de,en] of labels){
   const b=document.createElement('button');b.type='button';b.textContent=t(de,en);
   b.addEventListener('click',()=>{const el=section==='roi'||section==='net'?[...document.querySelectorAll('[data-perspective-section="finance"] .guideTopKpi')].find(card=>section==='roi'?/ROI/i.test(card.querySelector('.guideTopKpiTitle')?.textContent||''):/Nettonutzen|Net value/i.test(card.querySelector('.guideTopKpiTitle')?.textContent||'')):document.querySelector('[data-perspective-section="'+section+'"]');if(!el)return;el.scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'});el.tabIndex=-1;el.focus({preventScroll:true});});
   nav.append(b);
  }
  const b=document.createElement('button');b.type='button';b.className='uxTourStart';b.textContent=t('ⓘ Tour','ⓘ Tour');b.setAttribute('aria-label',t('Ergebnis-Tutorial starten','Start result tutorial'));b.setAttribute('aria-haspopup','dialog');b.onclick=start;nav.append(b);
 }
 function ensureCore(){
  const quick=$('guideQuick');if(!quick||quick.querySelector('.uxQuickCore'))return;
  const fields=['case','volume','horizon','realization'].map(key=>quick.querySelector('[data-qfield="'+key+'"]')?.closest('.guideQfield'));
  if(fields.some(el=>!el||el.parentElement!==quick))return;
  const core=document.createElement('section');core.className='uxQuickCore';
  const heading=document.createElement('h3');heading.textContent=t('Relevante Parameter','Key parameters');core.append(heading);
  fields[0].before(core);core.append(fields[0]);
  const grid=document.createElement('div');grid.className='guideQuickGrid';core.append(grid);grid.append(...fields.slice(1));
 }
 function position(){
  if(!dialog.open)return;
  const target=steps[index].target();
  if(!target||!target.getClientRects().length){spot.style.cssText='inset:50% auto auto 50%;width:0;height:0';dialog.dataset.position='bottom';return;}
  const r=target.getBoundingClientRect();
  const x=Math.max(4,r.left-5), y=Math.max(4,r.top-5), w=Math.max(0,Math.min(innerWidth-4,r.right+5)-x), h=Math.max(0,Math.min(innerHeight-4,r.bottom+5)-y);
  spot.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';
  dialog.dataset.position=(y+h/2>innerHeight/2)?'top':'bottom';
 }
 function render(){
  const step=steps[index];
  card.innerHTML='<div class="uxTourHead"><span>'+t('Ergebnis-Tutorial','Result tutorial')+' · '+(index+1)+' / '+steps.length+'</span><button type="button" data-tour="skip">'+t('Überspringen','Skip')+'</button></div><div class="uxTourTrack" aria-hidden="true"><span style="width:'+100*(index+1)/steps.length+'%"></span></div><h2 id="uxTourTitle" tabindex="-1">'+t(...step.title)+'</h2><p>'+t(...step.copy)+'</p><div class="uxTourActions"><button type="button" data-tour="prev" '+(index===0?'disabled':'')+'>'+t('Zurück','Back')+'</button><button type="button" class="primary" data-tour="next">'+(index===steps.length-1?t('Fertig','Done'):t('Weiter','Next'))+'</button></div>';
  card.querySelector('[data-tour=skip]').onclick=()=>dialog.close();
  card.querySelector('[data-tour=prev]').onclick=()=>{index--;render();};
  card.querySelector('[data-tour=next]').onclick=()=>{if(index===steps.length-1)dialog.close();else{index++;render();}};
  const target=step.target();
  if(target&&target!==$('roiSensitivityOpen'))target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  $('uxTourTitle').focus({preventScroll:true});position();
  requestAnimationFrame(position);
 }
 function start(){
  if(dialog.open||!document.body.classList.contains('guideResults')||document.querySelector('dialog[open]'))return;
  opener=document.activeElement;scrollStart=window.scrollY;savedScroll=[...document.querySelectorAll('#inputView>.right,#inputView>.left')].map(el=>[el,el.scrollTop]);
  index=0;dialog.showModal();render();
 }
 dialog.addEventListener('close',()=>{
  seen=true;try{localStorage.setItem(key,'done');}catch{}
  if(savedScroll){window.scrollTo({top:scrollStart,behavior:'instant'});for(const [el,top] of savedScroll)el.scrollTop=top;savedScroll=null;}
  if(opener?.isConnected&&opener!==document.body&&opener.getClientRects().length)opener.focus({preventScroll:true});else nav.querySelector('.uxTourStart')?.focus({preventScroll:true});
 });
 dialog.addEventListener('keydown',e=>{if(e.key==='Enter')e.stopPropagation();});
 window.addEventListener('resize',position,{passive:true});
 window.addEventListener('scroll',position,{passive:true,capture:true});
 let queued=false;
 function refresh(){
  queued=false;
  if(!document.body.classList.contains('guideResults')){nav.hidden=true;if(dialog.open)dialog.close();return;}
  ensureCore();ensureNav();nav.hidden=false;
  if(!seen&&!dialog.open&&!document.querySelector('dialog[open]'))start();
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(refresh);}}
 new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});
 const quick=$('guideQuick');if(quick)new MutationObserver(schedule).observe(quick,{childList:true});
 document.addEventListener('close',schedule,true);
 $('guideDE')?.addEventListener('click',schedule);$('guideEN')?.addEventListener('click',schedule);
 schedule();
})();
