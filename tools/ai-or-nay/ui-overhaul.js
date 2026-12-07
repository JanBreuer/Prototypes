/* Guided setup and result tours, scoped to AI or Nay. No scenario writes. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const t=(de,en)=>window.appLanguage==='en'?en:de;
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const keys={setup:'ai-or-nay:setup-tour:v1',results:'ai-or-nay:results-tour:v1'};
 const seen={setup:false,results:false};
 // Completed/skipped tours persist per origin; opened tours also stay quiet for this tab session.
 for(const mode of Object.keys(keys)){
  try{seen[mode]=localStorage.getItem(keys[mode])==='done';}catch{}
  try{seen[mode]=seen[mode]||sessionStorage.getItem(keys[mode])==='seen';}catch{}
 }
 let forceSetup=new URLSearchParams(location.search).get('intro')==='1';
 const step=(id,target,title,copy)=>({id,target,title,copy});
 const tours={
 setup:[
 step('welcome',()=>document.querySelector('.guideBrand'),['Willkommen bei AI or Nay','Welcome to AI or Nay'],['Bewerte, ob KI wirtschaftlich sinnvoll ist. Das Tool vergleicht Personal-, Prozess- und Technologiekosten mit einer KI- oder Regelalternative. Die Ergebnisse hängen von deinen Annahmen ab.','Evaluate whether AI makes economic sense. Compare staffing, process and technology costs with AI or a rules-based alternative. Results depend on your assumptions.']),
 step('demo',()=>$('caseLibraryMenuTitle')||$('guideDemo'),['Mit einem Beispiel starten','Start with an example'],['Öffne das Menü und wähle einen vorbereiteten Use Case. Du siehst zuerst den heutigen Prozess und die Teamkosten. Erst nach Bestätigung wird gerechnet.','Open the menu and choose a prepared use case. You first see the current process and team costs. Calculation starts only after confirmation.']),
 step('inputs',()=>document.querySelector('#guidedRoot .guideProgressPanel')||$('guideQuestionBody'),['Eigenen Business Case erfassen','Build your own business case'],['Gib den Use Case, das monatliche Volumen und den Zeitraum an. Danach folgen Rollen, Tasks, Zeitaufwand und Kosten. Pflichtangaben sind markiert; unbekannte optionale Werte können offenbleiben.','Enter the use case, monthly volume and horizon. Then add roles, tasks, effort and costs. Required inputs are marked; unknown optional values may remain blank.']),
 step('persona',()=>$('customerPersonaOpen'),['Perspektive wählen','Choose a perspective'],['CFO, IT, Fachbereich oder Management: Die Perspektive ändert die Ergebnisansichten und priorisierten Kennzahlen, nicht die Berechnung. Du kannst sie jederzeit wechseln.','CFO, IT, business unit or management: the perspective changes result views and prioritized metrics, not the calculation. Switch at any time.']),
 step('files',()=>$('caseLibraryMenuTitle')||$('guideImport'),['Cases speichern und laden','Save and load cases'],['Öffne das Menü, um Use Cases zu speichern oder zu laden. JSON- und Excel-Export bleiben verfügbar. So kannst du später weiterarbeiten.','Open the menu to save or load use cases. JSON and Excel exports remain available. Continue later without starting over.']),
 step('briefing',()=>$('caseLibraryMenuTitle')||$('operatorOpen'),['Für die Kundendemo vorbereitet','Prepare for a customer demo'],['Das Demo-Briefing hilft bei plausiblen Annahmen, typischen Fehlern und der Einordnung negativer Ergebnisse. Die Ergebnis-Tour erklärt später die Auswertung.','The demo briefing helps with plausible assumptions, common mistakes and negative results. The result tour explains the analysis later.'])
 ],
 results:[
 step('comparison',()=>document.querySelector('.comparisonSwitch .switch'),['KI oder feste Regeln?','AI or fixed rules?'],['Wechsle zwischen KI vs. heute, Regeln vs. heute und KI vs. Regeln. Feste Regeln sind vorhersehbar; KI kann auch unstrukturierte Inhalte bearbeiten. Der direkte Vergleich zeigt den zusätzlichen Nettonutzen.','Switch between AI vs. today, rules vs. today and AI vs. rules. Fixed rules are predictable; AI can also process unstructured content. The direct comparison shows additional net value.']),
 step('horizon',()=>$('cbHorizonBar'),['Zeitraum und Amortisation','Horizon and payback'],['Öffne die Eingabemaske für den Betrachtungszeitraum (6–60 Monate). Die Amortisationsanzeige zeigt, wann die Einführungskosten durch den monatlichen Nettoeffekt gedeckt sind.','Open the time-horizon editor (6–60 months). Payback shows when monthly net benefits cover setup costs.']),
 step('finance',()=>document.querySelector('#guideLeanResults [data-cost-key="roi"]'),['Wirtschaftlichkeit im Überblick','Understand the economics'],['ROI und Nettonutzen beziehen sich auf den gewählten Zeitraum. Klicke einen Betrag an, um die Berechnung im Detailbereich zu sehen. Freie Arbeitszeit ist nicht automatisch finanzieller Nutzen.','ROI and net value use the selected horizon. Select an amount to see its calculation in the detail panel. Freed time is not automatically financial benefit.']),
 step('costs',()=>document.querySelector('#guideLeanResults [data-cost-key="labor"]')||document.querySelector('[data-perspective-section="recurring"]'),['Woher kommen die Kosten?','Where do costs come from?'],['Klicke auf Personal- oder Technologiekosten. Die Aufschlüsselung trennt monatlichen Betrieb und einmalige Einführung. Einzelbeträge führen zu Rechenschritten, Rollen und Tasks.','Select labor or technology costs. The breakdown separates monthly operations from one-time setup. Individual amounts reveal calculation steps, roles and tasks.']),
 step('parameters',()=>document.querySelector('[data-perspective-section="time"]'),['Parameter direkt anpassen','Adjust inputs live'],['Klicke auf die Minuten oder auf einen Kostenbetrag. Du siehst die Zusammensetzung und kannst in den Details zu den relevanten Eingaben springen. Änderungen aktualisieren die Ergebnisse sofort.','Select the minutes or a cost amount. See its components and jump to the relevant inputs from the details. Changes update results immediately.']),
 step('sensitivity',()=>$('roiSensitivityOpen'),['Die wichtigsten Hebel finden','Find the most important drivers'],['Die Sensitivitätsanalyse zeigt, welche veränderbaren Annahmen für diesen Case am meisten bewirken. Variiere jeweils einen Hebel, statt den ROI durch beliebige Annahmen zu erhöhen.','Sensitivity analysis shows which adjustable assumptions matter most for this case. Change one driver at a time instead of inflating ROI with arbitrary assumptions.'])
 ]};
 const dialog=document.createElement('dialog');dialog.id='uxResultTour';dialog.setAttribute('aria-labelledby','uxTourTitle');dialog.className='noPrint';
 const spot=document.createElement('div');spot.className='uxSpot';spot.setAttribute('aria-hidden','true');
 const card=document.createElement('div');card.className='uxTourCard';dialog.append(spot,card);document.body.append(dialog);
 let mode='setup',index=0,opener=null,scrollStart=0,savedScroll=null;
 const nav=document.createElement('nav');nav.id='uxResultNav';nav.className='noPrint';
 const resultTourOpen=document.createElement('button');resultTourOpen.type='button';resultTourOpen.id='uxResultTourOpen';resultTourOpen.className='uxTourStart noPrint';resultTourOpen.setAttribute('aria-haspopup','dialog');resultTourOpen.setAttribute('aria-controls',dialog.id);resultTourOpen.onclick=()=>{window.bvShowFinance?.();start('results');};
 const tourStyle=document.createElement('style');tourStyle.textContent='body.guideResults #roiSensitivity{display:flex;flex-direction:column;align-items:flex-start;gap:6px}#uxResultTourOpen{display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:8px 14px;border:1px solid #e20074;border-radius:12px;background:white;color:#a20056;box-shadow:0 4px 18px #0001;cursor:pointer;font:750 12px/1.2 system-ui,Arial,sans-serif;white-space:nowrap}#uxResultTourOpen:hover{background:#fff0f7}#uxResultTourOpen[hidden],body.guideResults:not(.bv-finance-active) #uxResultNav{display:none!important}@media print{#uxResultTourOpen{display:none!important}}';document.head.append(tourStyle);
 const setupOpen=document.createElement('button');setupOpen.type='button';setupOpen.id='uxSetupTourOpen';setupOpen.className='tool-intro-reopen noPrint';setupOpen.setAttribute('aria-haspopup','dialog');setupOpen.setAttribute('aria-controls',dialog.id);setupOpen.onclick=()=>start('setup');document.body.append(setupOpen);
 window.MAGENTA_OPEN_TOOL_INTRO=()=>start(document.body.classList.contains('guideResults')?'results':'setup');
 const labels=[['roi','ROI','ROI'],['net','Nettonutzen','Net value'],['recurring','Laufende Kosten','Recurring costs'],['setup','Einführung','Setup'],['time','Zeitaufwand','Processing time']];
 function ensureNav(){
  const lean=$('guideLeanResults');if(!lean)return;
  if(!nav.isConnected)lean.before(nav);
  const lang=window.appLanguage==='en'?'en':'de';if(nav.dataset.lang===lang)return;
  nav.dataset.lang=lang;nav.setAttribute('aria-label',t('Ergebnisnavigation','Result navigation'));nav.replaceChildren();
  for(const [section,de,en] of labels){
   const b=document.createElement('button');b.type='button';b.textContent=t(de,en);
   b.addEventListener('click',()=>{const el=section==='roi'||section==='net'?lean.querySelector('.guideTopKpi[data-cost-key="'+section+'"]'):lean.querySelector('[data-perspective-section="'+section+'"]');if(!el)return;el.scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'});el.tabIndex=-1;el.focus({preventScroll:true});});
   nav.append(b);
  }
  // The result tour is a fixed utility, not a financial navigation item.
 }
 function position(){
  if(!dialog.open)return;
  const target=tours[mode][index].target();
  if(!target||!target.getClientRects().length){spot.style.cssText='inset:50% auto auto 50%;width:0;height:0';dialog.dataset.position='bottom';return;}
  const r=target.getBoundingClientRect();
  const x=Math.max(4,r.left-5),y=Math.max(4,r.top-5),w=Math.max(0,Math.min(innerWidth-4,r.right+5)-x),h=Math.max(0,Math.min(innerHeight-4,r.bottom+5)-y);
  spot.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';
  dialog.dataset.position=(y+h/2>innerHeight/2)?'top':'bottom';
 }
 function render(){
  const steps=tours[mode],step=steps[index];dialog.dataset.tourMode=mode;dialog.dataset.tourTarget=step.id;
  card.innerHTML='<div class="uxTourHead"><span>'+(mode==='setup'?t('Einstiegstour','Getting started'):t('Ergebnis-Tutorial','Result tutorial'))+' · '+(index+1)+' / '+steps.length+'</span><button type="button" data-tour="skip">'+t('Überspringen','Skip')+'</button></div><div class="uxTourTrack" aria-hidden="true"><span style="width:'+100*(index+1)/steps.length+'%"></span></div><h2 id="uxTourTitle" tabindex="-1">'+t(...step.title)+'</h2><p>'+t(...step.copy)+'</p><div class="uxTourActions"><button type="button" data-tour="prev" '+(index===0?'disabled':'')+'>'+t('Zurück','Back')+'</button><button type="button" class="primary" data-tour="next">'+(index===steps.length-1?t('Fertig','Done'):t('Weiter','Next'))+'</button></div>'+(mode==='setup'?'<div class="uxTourFooter"><small>'+t('Sprache','Language')+'</small><div class="uxTourLanguages" role="group" aria-label="'+t('Sprache','Language')+'"><button type="button" data-tour-lang="de" aria-pressed="'+(window.appLanguage!=='en')+'">DE</button><button type="button" data-tour-lang="en" aria-pressed="'+(window.appLanguage==='en')+'">EN</button></div></div>':'');
  card.querySelector('[data-tour=skip]').onclick=()=>dialog.close();
  card.querySelector('[data-tour=prev]').onclick=()=>{index--;render();};
  card.querySelector('[data-tour=next]').onclick=()=>{if(index===steps.length-1)dialog.close();else{index++;render();}};
  for(const b of card.querySelectorAll('[data-tour-lang]'))b.onclick=()=>{$(b.dataset.tourLang==='en'?'guideEN':'guideDE')?.click();render();};
  const target=step.target();
  if(target&&target!==$('roiSensitivityOpen')&&target!==$('customerPersonaOpen'))target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  $('uxTourTitle').focus({preventScroll:true});position();requestAnimationFrame(position);
 }
 function start(nextMode){
  if(dialog.open||document.querySelector('dialog[open]'))return;
  if(nextMode==='results'&&!document.body.classList.contains('guideResults'))return;
  if(nextMode==='setup'&&!document.body.classList.contains('guideWizard'))return;
  mode=nextMode;forceSetup=false;opener=document.activeElement;scrollStart=window.scrollY;
  savedScroll=[...document.querySelectorAll('#inputView>.right,#inputView>.left,#guideTop .guideActions')].map(el=>[el,el.scrollTop,el.scrollLeft]);
  index=0;dialog.showModal();seen[mode]=true;
  try{sessionStorage.setItem(keys[mode],'seen');}catch{}
  render();
 }
 dialog.addEventListener('close',()=>{
  seen[mode]=true;try{localStorage.setItem(keys[mode],'done');if(mode==='setup')localStorage.setItem('magenta-lab-intro-v2-ai-or-nay','1');}catch{}
  if(savedScroll){window.scrollTo({top:scrollStart,behavior:'instant'});for(const [el,top,left] of savedScroll){el.scrollTop=top;el.scrollLeft=left;}savedScroll=null;}
  if(opener?.isConnected&&opener!==document.body&&opener.getClientRects().length)opener.focus({preventScroll:true});else (mode==='setup'?setupOpen:resultTourOpen)?.focus({preventScroll:true});
 });
 dialog.addEventListener('keydown',e=>{if(e.key==='Enter')e.stopPropagation();});
 window.addEventListener('resize',position,{passive:true});
 // The sticky header may reflow after initial render, including web fonts and late-loaded navigation.
 if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(()=>{if(dialog.open)requestAnimationFrame(position);});for(const el of [document.querySelector('#guideTop'),document.querySelector('.guideBrand')])if(el)observer.observe(el);}
 document.fonts?.ready.then(()=>{if(dialog.open)requestAnimationFrame(position);});
 window.addEventListener('scroll',position,{passive:true,capture:true});
 const header=$('guideTop');
 const headerReady=()=>document.readyState!=='loading'&&(!document.querySelector('script[src="saved-cases.js"]')||!!$('caseLibraryMenuTitle')||document.readyState==='complete');
 let queued=false;
 function refresh(){
  queued=false;
  const results=document.body.classList.contains('guideResults'),wizard=document.body.classList.contains('guideWizard');
  setupOpen.hidden=!wizard;setupOpen.textContent=t('ⓘ Einstiegstour','ⓘ Getting started');
  if(results){ensureNav();const dock=$('roiSensitivity');if(dock&&resultTourOpen.parentElement!==dock)dock.append(resultTourOpen);}nav.hidden=!results;resultTourOpen.hidden=!results;resultTourOpen.textContent=t('ⓘ Ergebnistour','ⓘ Result tour');resultTourOpen.setAttribute('aria-label',t('Ergebnis-Tutorial starten','Start result tutorial'));
  if(dialog.open){position();return;}
  if(!headerReady()||document.querySelector('dialog[open]'))return;
  if(wizard&&(!seen.setup||forceSetup))start('setup');
  else if(results&&!seen.results)start('results');
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(refresh);}}
 new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});
 document.addEventListener('close',schedule,true);
 document.addEventListener('DOMContentLoaded',schedule,{once:true});window.addEventListener('load',schedule,{once:true});
 document.addEventListener('ai-or-nay:header-ready',schedule);
 $('guideDE')?.addEventListener('click',schedule);$('guideEN')?.addEventListener('click',schedule);
 schedule();
})();
