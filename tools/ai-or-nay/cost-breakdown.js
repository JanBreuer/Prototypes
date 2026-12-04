/* Contextual result inspector. The existing engine and quick editor remain the source of truth. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const result=$('guideLeanResults'), left=document.querySelector('#inputView>.left'), quick=$('guideQuick');
if(!result||!left||!quick)return;
const en=()=>window.appLanguage==='en', t=(de,english)=>en()?english:de;
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const fmt=(n,d=2)=>finite(n)?new Intl.NumberFormat(en()?'en-GB':'de-DE',{maximumFractionDigits:d}).format(n):'—';
const eur=n=>finite(n)?new Intl.NumberFormat(en()?'en-GB':'de-DE',{style:'currency',currency:'EUR'}).format(n):'—';
const times=(a,b)=>finite(a)&&finite(b)?a*b:null;
const titles={roi:['ROI','ROI'],net:['Nettonutzen','Net value'],recurring:['Laufende Kosten','Recurring costs'],labor:['Personalkosten','Labor costs'],tech:['Technologiekosten','Technology costs'],setup:['Einführungskosten','Setup costs'],all:['Alle Parameter','All parameters']};
const title=k=>t(...titles[k]);
let selected=null, modalKey=null, ruleView=false, lastFieldSignature='', returnFocus=null;
left.id='costInspector';
left.setAttribute('aria-label',t('Ergebnisdetails','Result details'));
const head=document.createElement('section');
head.id='costInspectorHead';
head.innerHTML='<div class="cb-heading"><h2 id="cbTitle" tabindex="-1"></h2><button type="button" id="cbClose" class="cb-close">×</button></div><p id="cbHint" class="cb-hint"></p><div id="cbExplanation"></div>';
left.prepend(head);
const dialog=document.createElement('dialog');dialog.id='cbDialog';dialog.setAttribute('aria-labelledby','cbDialogTitle');
dialog.innerHTML='<div class="cb-dialog-head"><h2 id="cbDialogTitle" tabindex="-1"></h2><button type="button" class="cb-close" id="cbDialogClose">×</button></div><div id="cbDetailed"></div><h3 id="cbEditTitle"></h3><div id="cbFields"></div>';
document.body.append(dialog);
for(const el of [quick,$('guideFullDetails'),$('guideFAQSummary')?.closest('details')])if(el)dialog.append(el);
dialog.addEventListener('close',()=>{modalKey=null;lastFieldSignature='';const b=returnFocus;returnFocus=null;if(b?.isConnected)b.focus();else if(selected){const replacement=b?.dataset?.cbDrill&&[...$('cbExplanation').querySelectorAll('[data-cb-drill]')].find(x=>x.getAttribute('aria-label')===b.getAttribute('aria-label'));(replacement||$('cbTitle')).focus();}});
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
function openModal(key,focus=true){
 if(!selected)show(key==='all'?'roi':key,false);
 modalKey=key;returnFocus=document.activeElement;lastFieldSignature='';refresh();
 if(!dialog.open)dialog.showModal();
 if(focus)$('cbDialogTitle').focus({preventScroll:true});
}
window.openCostInspectorEditor=()=>openModal('all',false);
const toolbar=document.createElement('div');toolbar.className='cb-toolbar';
const all=document.createElement('button');all.type='button';all.dataset.cbOpen='all';all.className='cb-link';toolbar.append(all);result.before(toolbar);
function node(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
function add(parent,tag,text,cls){const n=node(tag,text,cls);parent.append(n);return n;}
function row(parent,label,value,detail){const r=add(parent,'div',null,'cb-row');const words=add(r,'div');add(words,'span',label);if(detail)add(words,'small',detail);add(r,'strong',value);return r;}
function bars(parent,items){const max=Math.max(1,...items.map(x=>finite(x[1])?Math.abs(x[1]):0));for(const [label,value] of items){row(parent,label,eur(value));if(finite(value)){const track=add(parent,'div',null,'cb-track');track.setAttribute('aria-hidden','true');const fill=add(track,'div',null,value<0?'cb-negative':'');fill.style.width=(Math.abs(value)/max*100)+'%';}}}
function formula(parent,label,value){const f=add(parent,'div',null,'cb-formula');add(f,'small',label);add(f,'strong',value);}
function show(key,focus=true){
 selected=key;document.body.classList.add('cb-open');left.scrollTop=0;lastFieldSignature='';
 refresh();
 if(focus){$('cbTitle').focus({preventScroll:true});if(matchMedia('(max-width:1000px)').matches)left.scrollIntoView({block:'start'});}
}
function close(focus=true){if(dialog.open)dialog.close();modalKey=null;const key=selected;selected=null;document.body.classList.remove('cb-open');refreshTriggers();if(focus){const b=result.querySelector('button[data-cb-open="'+key+'"]')||all;b.focus();}}
function trigger(parent,key,amount){
 if(!parent)return;parent.dataset.cbTarget=key;
 if(!amount||amount.querySelector('button[data-cb-open]'))return;
 const b=node('button',null,'cb-amount');b.type='button';b.dataset.cbOpen=key;
 b.setAttribute('aria-label',title(key)+': '+amount.textContent.trim()+' · '+t('Aufschlüsselung öffnen','Open breakdown'));
 while(amount.firstChild)b.append(amount.firstChild);amount.append(b);
}
function refreshTriggers(){
 all.textContent=t('Parameter bearbeiten','Edit parameters');all.setAttribute('aria-haspopup','dialog');
 toolbar.hidden=!document.body.classList.contains('guideResults');
 const cards=result.querySelectorAll('.guideTopKpi');
 trigger(cards[0],'roi',cards[0]?.querySelector('.guideTopKpiNumber'));
 trigger(cards[1],'net',cards[1]?.querySelector('.guideTopKpiNumber'));
 const boxes=result.querySelectorAll('.guideLeanBox');
 if(boxes[0]){
  for(const col of boxes[0].querySelectorAll('.guideLeanCol'))trigger(col,'recurring',col.querySelector('strong'));
  const rows=boxes[0].querySelectorAll('.guideLeanRow');
  for(const [i,key] of [[0,'labor'],[1,'tech']])if(rows[i]){
   rows[i].dataset.cbTarget=key;
   for(const cell of rows[i].querySelectorAll('.guideLeanCell'))trigger(cell,key,cell.firstElementChild);
  }
  boxes[0].dataset.cbTarget='recurring';
 }
 if(boxes[1]){
  boxes[1].dataset.cbTarget='setup';
  trigger(boxes[1],'setup',boxes[1].querySelector('.guideLeanCol.future strong'));
  for(const cell of boxes[1].querySelectorAll('.guideLeanCell'))trigger(cell,'setup',cell.firstElementChild);
 }
 const rules=$('guideOpenRules');if(rules)rules.dataset.cbOpen='all';
 result.querySelectorAll('[data-cb-target]').forEach(el=>el.classList.toggle('cb-selected',el.dataset.cbTarget===selected));
 document.querySelectorAll('[data-cb-open]').forEach(b=>{b.setAttribute('aria-controls',b.dataset.cbOpen==='all'?'cbDialog':'costInspector');b.setAttribute('aria-expanded',String(selected===b.dataset.cbOpen));});
}
function laborParts(r,rule,future){
 const grouped=new Map();
 for(const b of r.breakdown||[]){
  const step=steps.find(s=>s.id===b.id),role=staff.find(p=>String(p.id)===String(step?.role));
  const name=role?.name||t('Mitarbeitende','Employees');
  const mins=future?(rule?rule.breakdown?.find(x=>x.id===b.id)?.minutes:b.future):b.base;
  if(![r.vol,mins,b.rate].every(finite))continue;
  const amount=r.vol*mins/60*b.rate;
  const group=grouped.get(role?.id??name)||{name,total:0,tasks:[]};group.total+=amount;group.tasks.push([b.name,amount,fmt(r.vol)+' × '+fmt(mins)+' min ÷ 60 × '+eur(b.rate)+'/h']);grouped.set(role?.id??name,group);
 }
 return [...grouped.values()].flatMap(g=>[[g.name,g.total,t('Rolle gesamt','Role total')],...g.tasks]);
}
function laborSavingsParts(r,rule,months){
 const groups=new Map();
 for(const b of r.breakdown||[]){
  const step=steps.find(s=>s.id===b.id),role=staff.find(p=>String(p.id)===String(step?.role));
  const future=rule?rule.breakdown?.find(x=>x.id===b.id)?.minutes:b.future;
  if(![r.vol,b.base,future,b.rate,r.realization,months].every(finite))continue;
  const amount=r.vol*(b.base-future)/60*b.rate*r.realization/100*months;
  const name=role?.name||t('Mitarbeitende','Employees');
  const g=groups.get(role?.id??name)||{name,total:0,tasks:[]};g.total+=amount;
  g.tasks.push([b.name,amount,fmt(r.vol)+' × ('+fmt(b.base)+' − '+fmt(future)+') min ÷ 60 × '+eur(b.rate)+'/h × '+fmt(r.realization)+' % × '+fmt(months)+' '+t('Mon.','mo.')]);groups.set(role?.id??name,g);
 }
 return [...groups.values()].flatMap(g=>[[g.name,g.total,t('Rolle gesamt','Role total')],...g.tasks]);
}
function compact(r,rule){
 const root=$('cbExplanation');root.replaceChildren();
 const valid=rule?rule.ready:!r.errors?.length&&r.hasAI;
 if(!valid){add(root,'p',t('Berechnung unvollständig. Fehlende Angaben ergänzen.','Calculation incomplete. Complete required inputs.'));return;}
 const p=r.portfolio||{}, h=r.horizon, before=r.monthHumanBefore, after=rule?rule.human:r.monthHumanAfter;
 const oldTech=r.monthTechBefore,newTech=rule?rule.tech:r.monthTechAfter;
 const setup=rule?rule.setup:r.costs.setup+p.allocatedSetup, op=rule?rule.opex:r.monthAiOpex;
 const labor=rule?(before-after)*r.realization/100:r.monthHumanBenefitToday;
 const value=rule?labor*h:r.currentValue, investment=rule?setup+op*h:r.currentCost, net=rule?rule.net:r.currentNet, roi=rule?rule.roi:r.currentROI;
 const techParts=rule?[[t('Bestehende Tools','Existing tools'),oldTech],[t('Regelbetrieb','Rules operations'),op]]:[[t('Verbleibende Tools','Retained tools'),newTech-op],[t('Eigener KI-Betrieb','Dedicated AI operations'),r.costs.opex],...(p.enabled?[[t('Plattformanteil','Platform allocation'),p.allocatedOpex]]:[]),[t('API-Kosten','API costs'),r.inference/h]];
 const setupParts=rule?[[t('Regel-Einführung','Rules setup'),setup,rule.setupAssumed?fmt(rule.defaultDays)+' × '+eur(rule.dayRate):t('Eigene Angabe','User input')]]:[[t('Eigene Einführung','Dedicated setup'),r.costs.setup],...(p.enabled?[[t('Plattformanteil','Platform allocation'),p.allocatedSetup]]:[])];
 const laborTip=laborSavingsParts(r,rule,1);
 const benefitParts=[[t('Personalkostenvorteil','Labor cost benefit'),labor*h],...(!rule?[[t('Technologieeinsparung','Technology savings'),r.monthlyToolSaving*h],[t('Zusatznutzen','Additional benefit'),r.extra]]:[])];
 const investmentParts=[[t('Einführung','Setup'),setup],[t('Betrieb im Zeitraum','Operations over horizon'),op*h]];
 let tipCount=0;
 function metric(label,n,key,parts=[],max=0,display=eur(n)){
  const line=add(root,'div',null,'cb-compact-row');add(line,'span',label);
  const wrap=add(line,'div',null,'cb-drill-wrap');const b=add(wrap,'button',display,'cb-amount cb-drill');b.type='button';b.dataset.cbDrill=key;b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-label',label+': '+display+' · '+t('Details und Eingaben','Details and inputs'));
  if(parts.length){const tip=add(wrap,'div',null,'cb-tooltip');tip.id='cb-tooltip-'+(++tipCount);tip.setAttribute('role','tooltip');b.setAttribute('aria-describedby',tip.id);add(tip,'b',label);
   for(const [name,v,detail] of parts){const x=add(tip,'div',null,'cb-tip-row');add(x,'span',name);add(x,'strong',finite(v)?eur(v):detail||'—');if(detail&&finite(v))add(x,'small',detail);}
  }
  if(max>0&&finite(n)){const track=add(root,'div',null,'cb-track');track.setAttribute('aria-hidden','true');const fill=add(track,'div',null,n<0?'cb-negative':'');fill.style.width=Math.min(100,Math.abs(n)/max*100)+'%';}
 }
 if(rule?.assumed)add(root,'p',t('Regel-Szenario · vorläufige Annahmen','Rules scenario · provisional assumptions'),'cb-note');
 const mx=(...a)=>Math.max(1,...a.filter(finite).map(Math.abs));
 if(selected==='roi'||selected==='net'||selected==='all'){
  const hero=add(root,'div',null,'cb-hero');add(hero,'small',selected==='net'?t('Nettonutzen','Net value'):'ROI');
  const b=add(hero,'button',selected==='net'?eur(net):finite(roi)?fmt(roi,1)+' %':'—','cb-amount');b.type='button';b.dataset.cbDrill=selected==='net'?'net':'roi';b.setAttribute('aria-haspopup','dialog');
  metric(t('Gesamtnutzen','Total value'),value,'roi',benefitParts,mx(value,investment));
  metric(t('Personalkostenvorteil','Labor cost benefit'),labor*h,'labor',laborSavingsParts(r,rule,h));
  if(!rule)metric(t('Technologieeinsparung','Technology savings'),r.monthlyToolSaving*h,'tech',[[t('Bisherige Tools im Zeitraum','Previous tools over horizon'),oldTech*h],[t('Verbleibende Tools abziehen','Subtract retained tools'),-(newTech-op)*h]]);
  metric(t('Investition','Investment'),investment,'roi',investmentParts,mx(value,investment));
  metric(t('Einführung','Setup'),setup,'setup',setupParts);
  metric(t('Betrieb im Zeitraum','Operations over horizon'),op*h,'tech',rule?[[t('Regelbetrieb im Zeitraum','Rules operations over horizon'),op*h]]:[[t('Eigener KI-Betrieb','Dedicated AI operations'),r.costs.opex*h],...(p.enabled?[[t('Plattformanteil','Platform allocation'),p.allocatedOpex*h]]:[]),[t('API-Kosten','API costs'),r.inference]]);
  metric(t('Nettonutzen','Net value'),net,'net',[[t('Nutzen','Value'),value],[t('Investition abziehen','Subtract investment'),-investment]]);
  formula(root,t('ROI = Nettonutzen ÷ Investition × 100','ROI = net value ÷ investment × 100'),investment>0?eur(net)+' ÷ '+eur(investment)+' × 100 = '+fmt(roi,1)+' %':t('Nicht definiert bei 0 € Investition.','Undefined at zero investment.'));
 }else if(selected==='labor'||selected==='recurring'){
  const m=mx(before,after,oldTech,newTech);
  metric(t('Personal heute / Monat','Labor today / month'),before,'labor',laborParts(r,rule,false),m);
  metric(t('Personal Zukunft / Monat','Labor future / month'),after,'labor',laborParts(r,rule,true),m);
  if(selected==='recurring'){
   metric(t('Technologie heute / Monat','Technology today / month'),oldTech,'tech',[[t('Bestehende Tools','Existing tools'),oldTech]],m);
   metric(t('Technologie Zukunft / Monat','Technology future / month'),newTech,'tech',techParts,m);
   metric(t('Gesamt heute / Monat','Total today / month'),before+oldTech,'recurring',[[t('Personal','Labor'),before],[t('Technologie','Technology'),oldTech]]);
   metric(t('Gesamt Zukunft / Monat','Total future / month'),after+newTech,'recurring',[[t('Personal','Labor'),after],[t('Technologie','Technology'),newTech]]);
  }else metric(t('Realisierbarer Vorteil / Monat','Realizable benefit / month'),labor,'labor',laborTip);
 }else if(selected==='tech'){
  metric(t('Heute / Monat','Today / month'),oldTech,'tech',[[t('Bestehende Tools','Existing tools'),oldTech]],mx(oldTech,newTech));
  metric(t('Zukunft / Monat','Future / month'),newTech,'tech',techParts,mx(oldTech,newTech));
  for(const [label,n] of techParts)metric(label,n,'tech',techParts);
 }else if(selected==='setup'){
  metric(t('Einführung einmalig','One-time setup'),setup,'setup',setupParts,mx(setup));
  for(const [label,n] of setupParts)metric(label,n,'setup',setupParts);
 }
}
function explain(r,rule){
 const root=$('cbDetailed');root.replaceChildren();
 if(selected==='all'){add(root,'p',t('Alle bisherigen Eingaben und erweiterten Optionen bleiben hier verfügbar.','All previous inputs and advanced options remain available here.'));return;}
 const p=r.portfolio||{}, h=r.horizon, isRule=!!rule;
 const valid=isRule?rule.ready:!r.errors?.length&&r.hasAI;
 if(!valid){add(root,'p',t('Die Berechnung ist noch nicht vollständig. Bitte fehlende Pflichtangaben ergänzen.','Calculation is incomplete. Please complete the required inputs.'),'cb-note');return;}
 const before=r.monthHumanBefore, after=isRule?rule.human:r.monthHumanAfter;
 const oldTech=r.monthTechBefore,newTech=isRule?rule.tech:r.monthTechAfter;
 const setup=isRule?rule.setup:r.costs.setup+p.allocatedSetup;
 const op=isRule?rule.opex:r.monthAiOpex;
 const investment=isRule?setup+op*h:r.currentCost;
 const laborBenefit=isRule?(before-after)*r.realization/100:r.monthHumanBenefitToday;
 const toolSaving=isRule?0:r.monthlyToolSaving;
 const extra=isRule?0:r.extra;
 const value=isRule?laborBenefit*h:r.currentValue;
 const net=isRule?rule.net:r.currentNet;
 const roi=isRule?rule.roi:r.currentROI;
 if(isRule&&rule.assumed)add(root,'p',t('Regel-Szenario: enthält vorläufige, nicht validierte Annahmen.','Rules scenario: includes provisional, unvalidated assumptions.'),'cb-note');
 if(selected==='roi'||selected==='net'){
  add(root,'p',t('Nutzen und Investition über den gewählten Zeitraum. Freie Arbeitszeit zählt nur mit dem finanziell realisierbaren Anteil.','Value and investment over the selected horizon. Saved time counts only to the financially realizable extent.'));
  row(root,t('Personalkostenvorteil','Labor cost benefit'),eur(times(laborBenefit,h)),eur(before-after)+' / '+t('Monat','month')+' × '+fmt(r.realization)+' % × '+fmt(h)+' '+t('Monate','months'));
  if(!isRule){row(root,t('Technologieeinsparung','Technology savings'),eur(times(toolSaving,h)),eur(toolSaving)+' × '+fmt(h));row(root,t('Zusatznutzen (aktiviert)','Additional benefit (enabled)'),eur(extra));}
  row(root,t('Einführung','Setup'),eur(setup));row(root,t('Betrieb im Zeitraum','Operations over horizon'),eur(times(op,h)),eur(op)+' × '+fmt(h));
  bars(root,[[t('Gesamtnutzen','Total value'),value],[t('Investition','Investment'),investment]]);
  formula(root,t('Nettonutzen = Nutzen − Investition','Net value = value − investment'),eur(value)+' − '+eur(investment)+' = '+eur(net));
  if(selected==='roi')formula(root,t('ROI = Nettonutzen ÷ Investition × 100','ROI = net value ÷ investment × 100'),investment>0?eur(net)+' ÷ '+eur(investment)+' × 100 = '+fmt(roi,1)+' %':t('Nicht definiert bei 0 € Investition.','Undefined at zero investment.'));
 }else if(selected==='labor'){
  add(root,'p',t('Jeder Task: Vorgänge pro Monat × effektive Minuten je Vorgang ÷ 60 × Stundensatz. In den effektiven Zeiten steckt ggf. Nacharbeit und Ausfallaufwand.','Each task: monthly cases × effective minutes per case ÷ 60 × hourly rate. Effective times may include rework and disruption.'));
  for(const b of r.breakdown||[]){
   const future=isRule?rule.breakdown?.find(x=>x.id===b.id)?.minutes:b.future;
   add(root,'h4',b.name);
   for(const [label,mins] of [[t('Heute','Today'),b.base],[isRule?t('Mit Regeln','With rules'):t('Mit KI','With AI'),future]]){
    const amount=[r.vol,mins,b.rate].every(finite)?r.vol*mins/60*b.rate:null;
    row(root,label,eur(amount),fmt(r.vol)+' × '+fmt(mins)+' min ÷ 60 × '+eur(b.rate)+'/h');
   }
  }
  bars(root,[[t('Heute pro Monat','Today per month'),before],[t('Zukunft pro Monat','Future per month'),after]]);
  formula(root,t('Finanziell realisierbarer Vorteil pro Monat','Financially realizable benefit per month'),eur(before-after)+' × '+fmt(r.realization)+' % = '+eur(laborBenefit));
 }else if(selected==='tech'){
  add(root,'p',t('Bestehende Tools plus neue Betriebskosten. Plattformkosten werden nur anteilig zugerechnet.','Existing tools plus new running costs. Shared platform costs are allocated only once.'));
  row(root,t('Bestehende Tools heute','Existing tools today'),eur(oldTech));
  if(isRule){row(root,t('Bestehende Tools bleiben','Existing tools retained'),eur(oldTech));row(root,t('Regelbetrieb','Rules operations'),eur(op));}
  else{
   row(root,t('Verbleibende Tools','Retained tools'),eur(newTech-op),$('remainingTechMonthly')?.value===''?t('Annahme: unverändert','Assumption: unchanged'):null);
   row(root,t('Eigener KI-Betrieb (inkl. separatem Vertrag)','Dedicated AI operations (incl. separate contract)'),eur(r.costs.opex));
   if(p.enabled)row(root,t('Anteiliger Plattformbetrieb','Allocated platform operations'),eur(p.allocatedOpex),eur(p.opex)+' × '+fmt(p.share*100)+' %');
   row(root,t('Variable API-Kosten','Variable API costs'),eur(r.inference/h),fmt(r.vol)+' × '+fmt(r.requestPerProcess,8)+' € '+t('pro Vorgang (gerundet)','per case (rounded)'));
  }
  bars(root,[[t('Heute pro Monat','Today per month'),oldTech],[t('Zukunft pro Monat','Future per month'),newTech]]);
  formula(root,t('Technologiekosten pro Monat','Technology costs per month'),eur(newTech));
 }else if(selected==='setup'){
  add(root,'p',t('Einmalige Investition, unabhängig vom monatlichen Betrieb.','One-time investment, separate from monthly operations.'));
  if(isRule){row(root,t('Einführung Regeln','Rules setup'),eur(setup),rule.setupAssumed?fmt(rule.defaultDays)+' × '+eur(rule.dayRate)+'/ '+t('Tag (Annahme)','day (assumption)'):t('Eigene Angabe','User input'));}
  else{
   row(root,t('Eigene Einführung','Dedicated setup'),eur(r.costs.setup));
   if(p.enabled)row(root,t('Plattformanteil','Allocated platform setup'),eur(p.allocatedSetup),eur(p.setup)+' × '+fmt(p.share*100)+' %');
   if(!p.enabled&&costMode==='assisted'){
    const parts=r.costs.parts||[];
    if(parts.length>=4&&parts.slice(0,4).every(x=>finite(x.value))){
     const [a,b,c,d]=parts;row(root,t('Basis + Integration + Daten × Tagessatz','Base + integration + data × day rate'),eur((a.value+b.value+c.value)*d.value),'('+fmt(a.value)+' + '+fmt(b.value)+' + '+fmt(c.value)+') '+t('Tage','days')+' × '+eur(d.value));
     const dep=parts.find(x=>x.label==='Abstimmungszuschlag');if(dep)row(root,t('Zusätzliche IT-Abstimmung','Additional IT coordination'),eur(dep.value));
     add(root,'small',t('Interne Schätzannahmen, keine Marktbenchmarks.','Internal planning assumptions, not market benchmarks.'));
    }
   }
   if(!p.enabled&&costMode==='advanced'){
    const fields=[['costDevelopment','Entwicklung','Development'],['costIntegration','Integration','Integration'],['costData','Daten','Data'],['costTraining','Schulung','Training'],['costGovernance','Governance','Governance']];
    for(const [id,de,english] of fields){const x=$(id);if(x&&x.value!=='')row(root,t(de,english),eur(Number(x.value)));}
   }
  }
  bars(root,[[t('Heute','Today'),0],[t('Einführung Zukunft','Future setup'),setup]]);
  formula(root,t('Summe einmalig','One-time total'),eur(setup));
 }else{
  add(root,'p',t('Laufende Personalkosten und Technologiekosten je Monat, ohne Einmalinvestition.','Monthly labor and technology costs, excluding one-time investment.'));
  row(root,t('Heute: Personal + Technologie','Today: labor + technology'),eur(before+oldTech),eur(before)+' + '+eur(oldTech));
  row(root,t('Zukunft: Personal + Technologie','Future: labor + technology'),eur(after+newTech),eur(after)+' + '+eur(newTech));
  bars(root,[[t('Heute','Today'),before+oldTech],[t('Zukunft','Future'),after+newTech]]);
  formula(root,t('Rechnerische Kostendifferenz (vor Realisierung)','Calculated cost difference (before realization)'),eur(before+oldTech-after-newTech));
 }
}
const extraFields={
 labor:['dayHours','fulltime','grossLoad'],
 tech:['remainingTechMonthly','portfolioAllocation','portfolioCustomShare','caseOpexOverride','costHosting','costLicense','costMaintenance','costMonitoring','costOperations','extraDependencyOpex','fx','dayRate'],
 setup:['portfolioAllocation','portfolioCustomShare','caseSetupOverride','dayRate','costDevelopment','costIntegration','costData','costTraining','costGovernance','itAutonomy','externalApproval','extraCoordDays','extraCoordRate'],
 recurring:['remainingTechMonthly','portfolioAllocation','portfolioCustomShare','caseOpexOverride','dayRate'],
 roi:['includeExtra','cashExtra'],net:['includeExtra','cashExtra']
};
const labels={remainingTechMonthly:['Verbleibende Tools (€ / Monat)','Retained tools (€ / month)'],caseOpexOverride:['Zusätzlicher Use-Case-Betrieb (€ / Monat)','Additional use-case operations (€ / month)'],caseSetupOverride:['Zusätzliche Use-Case-Einführung (€)','Additional use-case setup (€)'],cashExtra:['Zusatznutzen (€ / Monat)','Additional benefit (€ / month)'],includeExtra:['Zusatznutzen einrechnen','Include additional benefit'],dayRate:['Tagessatz (€ / Tag)','Day rate (€ / day)'],dayHours:['Stunden je Arbeitstag','Hours per working day'],fulltime:['Vollzeitstunden je Woche','Full-time hours per week'],grossLoad:['Lohnnebenkosten (%)','Employer overhead (%)'],portfolioAllocation:['Plattform-Kostenverteilung','Platform cost allocation'],portfolioCustomShare:['Eigener Kostenanteil (%)','Own cost share (%)'],fx:['USD/EUR Umrechnung','USD/EUR conversion'],extraDependencyOpex:['Abhängigkeitsbetrieb (€ / Monat)','Dependency operations (€ / month)'],extraCoordDays:['Zusätzliche Abstimmungstage','Additional coordination days'],extraCoordRate:['Tagessatz Abstimmung (€)','Coordination day rate (€)'],itAutonomy:['IT-Eigenständigkeit','IT autonomy'],externalApproval:['Freigaben','Approvals'],costDevelopment:['Entwicklung (€)','Development (€)'],costIntegration:['Integration (€)','Integration (€)'],costData:['Daten (€)','Data (€)'],costTraining:['Schulung (€)','Training (€)'],costGovernance:['Governance (€)','Governance (€)'],costHosting:['Hosting (€ / Monat)','Hosting (€ / month)'],costLicense:['Lizenzen (€ / Monat)','Licenses (€ / month)'],costMaintenance:['Wartung (€ / Monat)','Maintenance (€ / month)'],costMonitoring:['Monitoring (€ / Monat)','Monitoring (€ / month)'],costOperations:['Betrieb (€ / Monat)','Operations (€ / month)']};
function renderExtra(r){
 const root=$('cbFields'),shared=!!r.portfolio?.enabled;
 const ids=(extraFields[selected]||[]).filter(id=>{
  if(ruleView&&!['dayHours','fulltime','grossLoad'].includes(id))return false;
  if(/^portfolio|^case/.test(id)&&!shared)return false;
  if(id==='portfolioCustomShare'&&$('portfolioAllocation')?.value!=='custom')return false;
  if(shared&&(/^(cost|extraCoord|extraDependency|itAutonomy|externalApproval|dayRate)/.test(id)))return false;
  if(/^cost[A-Z]/.test(id)&&costMode!=='advanced')return false;
  if(id==='dayRate'&&costMode==='advanced')return false;
  return !!$(id);
 });
 const sig=[selected,en(),ruleView,...ids].join('|');
 if(sig!==lastFieldSignature){
  root.replaceChildren();lastFieldSignature=sig;
  for(const id of ids){
   const src=$(id), wrap=add(root,'label',null,'cb-extra');add(wrap,'span',t(...labels[id]));
   const input=src.cloneNode(true);input.id='cb-field-'+id;input.removeAttribute('name');input.removeAttribute('hidden');input.removeAttribute('style');input.dataset.cbField=id;wrap.append(input);
  }
 }
 for(const id of ids){const input=$('cb-field-'+id),src=$(id);if(document.activeElement!==input){input.value=src.value;input.checked=src.checked;}}
}
const hide=(el,yes)=>el?.classList.toggle('cb-hide',yes);
function filterQuick(){
 const isAll=selected==='all', labor=selected==='labor'||selected==='recurring', tech=selected==='tech'||selected==='recurring', setup=selected==='setup';
 const financial=selected==='roi'||selected==='net';
 const rules=$('guideRulesQuick'),costs=$('guideCostModeQuick');
 quick.classList.toggle('cb-context',!isAll);
 for(const field of quick.querySelectorAll('.guideQfield')){
  const key=field.querySelector('[data-qfield]')?.dataset.qfield||'';
  let keep=isAll||((financial||labor)&&['volume','realization'].includes(key))||(financial&&key==='horizon');
  if(labor&&key.startsWith('role:'))keep=true;
  if(labor&&key.startsWith('step:')&&!/:(billing|model)$/.test(key)&&(!ruleView||/:(before|mode|name)$/.test(key)))keep=true;
  if(!ruleView&&tech&&key.startsWith('step:')&&/:(name|billing|model)$/.test(key))keep=true;
  if(ruleView&&labor&&key.startsWith('rules:step:'))keep=true;
  if(ruleView&&tech&&key==='rules:opex')keep=true;
  if(ruleView&&setup&&key==='rules:setup')keep=true;
  if(!ruleView&&(tech||setup)&&key.startsWith('platform:'))keep=key==='platform:mode'||key==='platform:count'||(setup&&key==='platform:setup')||(tech&&key==='platform:opex');
  if(!ruleView&&(tech||setup)&&key.startsWith('single:'))keep=true;
  if(!ruleView&&tech&&(key==='tech:current'||key.startsWith('contract:')))keep=true;
  if(!ruleView&&tech&&key==='volume')keep=true;
  hide(field,!keep);
 }
 for(const group of quick.querySelectorAll('.guideRoleGroup'))hide(group,!isAll&&!labor&&!(tech&&!ruleView));
 hide(rules,!isAll&&!(ruleView&&(labor||tech||setup)));hide(costs,!isAll&&(ruleView||!(tech||setup)));
 hide($('guideInfrastructureOptions'),!isAll);hide($('guideFullDetails'),!isAll);hide($('guideFAQSummary')?.closest('details'),!isAll);
 if(!isAll){if(rules&&!rules.classList.contains('cb-hide'))rules.open=true;if(costs&&!costs.classList.contains('cb-hide'))costs.open=true;}
 // Give existing quick controls an accessible name without altering their listeners.
 for(const field of quick.querySelectorAll('.guideQfield')){const label=field.querySelector('label'),input=field.querySelector('[data-qfield]');if(label&&input&&!input.hasAttribute('aria-label'))input.setAttribute('aria-label',label.textContent);}
}
function refresh(){
 refreshTriggers();
 if(!selected||!document.body.classList.contains('guideResults'))return;
 const r=window.latest?.results;if(!r)return;
 ruleView=window.roiSensitivityView?.()==='rules';
 const rule=ruleView?window.roiSensitivityRuleModel?.(r):null;
 $('cbTitle').textContent=title(selected);$('cbClose').setAttribute('aria-label',t('Details schließen','Close details'));left.setAttribute('aria-label',t('Ergebnisdetails','Result details'));
 $('cbHint').textContent=t('Beträge auswählen, um Berechnung und Eingaben zu öffnen.','Select amounts to open calculations and inputs.');
 compact(r,rule);
 if(modalKey){
  const panelKey=selected;selected=modalKey;
  $('cbDialogTitle').textContent=title(selected);$('cbDialogClose').setAttribute('aria-label',t('Dialog schließen','Close dialog'));
  $('cbEditTitle').textContent=selected==='all'?'':t('Relevante Parameter bearbeiten','Edit relevant parameters');
  explain(r,rule);renderExtra(r);filterQuick();selected=panelKey;
 }

}
document.addEventListener('click',e=>{
 if(!document.body.classList.contains('guideResults'))return;
 const b=e.target.closest('[data-cb-open]');
 if(b){e.preventDefault();e.stopImmediatePropagation();if(b.dataset.cbOpen==='all')openModal('all');else show(b.dataset.cbOpen);return;}
 const drill=e.target.closest('[data-cb-drill]');if(drill){openModal(drill.dataset.cbDrill);return;}
 if(e.target.closest('#cbDialogClose')){dialog.close();return;}
 if(e.target.closest('#cbClose')){close();return;}
 const target=e.target.closest('[data-cb-target]');
 if(target&&!e.target.closest('button,a,input,select,summary'))show(target.dataset.cbTarget);
},true);
left.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}});
dialog.addEventListener('input',e=>{
 const id=e.target.dataset.cbField,src=id&&$(id);if(!src)return;
 if(e.target.validity?.badInput||e.target.validity?.rangeUnderflow||e.target.validity?.rangeOverflow)return;
 if(src.type==='checkbox')src.checked=e.target.checked;else src.value=e.target.value;
 src.dispatchEvent(new Event('input',{bubbles:true}));src.dispatchEvent(new Event('change',{bubbles:true}));
});
const resultObserver=new MutationObserver(refresh);resultObserver.observe(result,{childList:true});
const quickObserver=new MutationObserver(()=>{if(modalKey){const panelKey=selected;selected=modalKey;filterQuick();selected=panelKey;}});quickObserver.observe(quick,{childList:true});
new MutationObserver(()=>{if(!document.body.classList.contains('guideResults')&&selected)close(false);refreshTriggers();}).observe(document.body,{attributes:true,attributeFilter:['class']});
refreshTriggers();
})();
