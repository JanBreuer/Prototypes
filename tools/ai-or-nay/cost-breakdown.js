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
const titles={roi:['ROI','ROI'],net:['Nettonutzen','Net value'],recurring:['Laufende Kosten','Recurring costs'],labor:['Personalkosten','Labor costs'],tech:['Technologiekosten','Technology costs'],setup:['Einführungskosten','Setup costs'],time:['Bearbeitungszeit','Processing time'],all:['Alle Parameter','All parameters']};
const title=k=>t(...titles[k]);
let selected=null, modalKey=null, modalMeasure=null, ruleView=false, lastFieldSignature='', returnFocus=null;
let modalView='overview', overviewPage=0, paramPage=0, taskId=null, detailLine=null, editTarget=null, editReturn=null;
let modalTrail=[], directScenario=null;
left.id='costInspector';
left.setAttribute('aria-label',t('Ergebnisdetails','Result details'));
const head=document.createElement('section');
head.id='costInspectorHead';
head.innerHTML='<div class="cb-heading"><h2 id="cbTitle" tabindex="-1"></h2><button type="button" id="cbClose" class="cb-close">×</button></div><p id="cbHint" class="cb-hint"></p><div id="cbExplanation"></div>';
left.prepend(head);
const dialog=document.createElement('dialog');dialog.id='cbDialog';dialog.setAttribute('aria-labelledby','cbDialogTitle');
dialog.innerHTML='<div class="cb-dialog-head"><h2 id="cbDialogTitle" tabindex="-1"></h2><button type="button" class="cb-close" id="cbDialogClose">×</button></div><nav id="cbModalNav" class="cb-modal-nav" aria-label="Detailansicht"></nav><div id="cbDetailed"></div><h3 id="cbEditTitle"></h3><div id="cbFields"></div><div id="cbParamPager" class="cb-pager"></div><button id="cbAllParams" type="button" class="cb-link" data-cb-action="all-parameters" hidden></button>';
document.body.append(dialog);
for(const el of [quick,$('guideFullDetails'),$('guideFAQSummary')?.closest('details')])if(el)dialog.insertBefore(el,$('cbParamPager'));
dialog.addEventListener('close',()=>{modalKey=null;modalMeasure=null;lastFieldSignature='';const b=returnFocus;returnFocus=null;
 if(directScenario){directScenario=null;selected=null;const replacement=b?.dataset.directDrill&&result.querySelector('[data-direct-drill="'+CSS.escape(b.dataset.directDrill)+'"][data-direct-scenario="'+CSS.escape(b.dataset.directScenario)+'"]');(replacement||$('compareDirect'))?.focus();return;}
 if(b?.isConnected)b.focus();else if(selected){const replacement=b?.dataset?.cbDrill&&[...$('cbExplanation').querySelectorAll('[data-cb-drill]')].find(x=>x.getAttribute('aria-label')===b.getAttribute('aria-label'));(replacement||$('cbTitle')).focus();}});
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
function openModal(key,focus=true,measure=null){
 if(!selected)show(key==='all'?'roi':key,false);
 modalTrail=[];modalKey=key;modalMeasure=measure;modalView=key==='all'?'parameters':'overview';overviewPage=0;paramPage=0;taskId=null;detailLine=null;editTarget=null;editReturn=null;if(!dialog.open)returnFocus=document.activeElement;lastFieldSignature='';refresh();
 if(!dialog.open)dialog.showModal();
 if(focus)$('cbDialogTitle').focus({preventScroll:true});
}
window.openCostInspectorEditor=()=>openModal('all',false);
const horizonBar=document.createElement('section');horizonBar.className='cb-horizon';horizonBar.id='cbHorizonBar';
horizonBar.innerHTML='<div class="cb-horizon-control"><label for="cbHorizon" id="cbHorizonLabel"></label><output id="cbHorizonValue" for="cbHorizon"></output><input type="range" id="cbHorizon" min="6" max="60" step="1" value="6"><div class="cb-horizon-ticks" aria-hidden="true"><span>6</span><span>12</span><span>24</span><span>36</span><span>48</span><span>60</span></div></div><div class="cb-payback"><span id="cbPaybackLabel"></span><strong id="cbPayback"></strong><small id="cbPaybackStatus"></small><div class="cb-payback-track" aria-hidden="true"><div id="cbPaybackProgress"></div><i id="cbPaybackMarker"></i></div></div>';
result.before(horizonBar);
$('cbHorizon').addEventListener('input',e=>{setRange('horizon',Number(e.target.value));const q=quick.querySelector('[data-qfield="horizon"]');if(q)q.value=e.target.value;});
function updateHorizon(r,rule){
 const slider=$('cbHorizon'),h=r.horizon,valid=rule?rule.ready:!r.errors?.length&&r.hasAI;
 $('cbHorizonLabel').textContent=t('Betrachtungszeitraum','Time horizon');
 const horizonValid=finite(h)&&h>=6&&h<=60&&Number.isInteger(h);
 slider.value=String(horizonValid?h:6);
 const horizonText=horizonValid?fmt(h,0)+' '+t('Monate','months'):t('Keine Angabe','Not set');
 $('cbHorizonValue').textContent=horizonText;slider.setAttribute('aria-valuetext',horizonText);
 slider.style.setProperty('--cb-range-progress',((Number(slider.value)-6)/54*100)+'%');
 const q=quick.querySelector('[data-qfield="horizon"]');if(q&&document.activeElement!==q&&finite(h))q.value=String(h);
 const setup=rule?rule.setup:r.costs?.setup+(r.portfolio?.allocatedSetup??0),monthly=rule?rule.netMonth:r.currentMonthNet,net=rule?rule.net:r.currentNet;
 const reached=valid&&finite(net)&&net>=-1e-8;
 const payback=valid&&finite(setup)&&finite(monthly)?(setup===0&&monthly>=0?0:monthly>0?setup/monthly:null):null;
 $('cbPaybackLabel').textContent=t('Amortisation','Payback');
 $('cbPayback').textContent=!valid?'—':payback===null?t('Nicht erreicht','Not reached'):payback===0?t('Sofort','Immediate'):fmt(payback,1)+' '+t('Monate','months');
 let status=!valid?t('Angaben vervollständigen','Complete inputs'):payback===null?t('Kein positiver monatlicher Nettoeffekt','No positive monthly net benefit'):reached?t('Im Zeitraum amortisiert','Paid back within horizon'):t('Noch nicht amortisiert','Not yet paid back');
 if(valid&&finite(net))status+=' · '+t('Nettonutzen: ','Net value: ')+eur(net);
 $('cbPaybackStatus').textContent=status;
 horizonBar.dataset.status=!valid?'neutral':reached?'positive':'negative';
 const scale=Math.max(60,finite(h)?h:0,finite(payback)?payback:0);
 $('cbPaybackProgress').style.width=(finite(h)?h/scale*100:0)+'%';
 $('cbPaybackMarker').hidden=!finite(payback);$('cbPaybackMarker').style.left=(finite(payback)?payback/scale*100:0)+'%';
 $('cbPaybackMarker').title=t('Amortisationsgrenze','Break-even')+': '+$('cbPayback').textContent;
}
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
function close(focus=true){if(dialog.open)dialog.close();modalKey=null;modalMeasure=null;const key=selected;selected=null;document.body.classList.remove('cb-open');refreshTriggers();if(focus){const b=result.querySelector('button[data-cb-open="'+key+'"],button[data-cb-time]')||$('cbHorizon');b?.focus();}}
function trigger(parent,key,amount){
 if(!parent)return;parent.dataset.cbTarget=key;
 if(!amount||amount.querySelector('button[data-cb-open]'))return;
 const b=node('button',null,'cb-amount');b.type='button';b.dataset.cbOpen=key;
 b.setAttribute('aria-label',title(key)+': '+amount.textContent.trim()+' · '+t('Aufschlüsselung öffnen','Open breakdown'));
 while(amount.firstChild)b.append(amount.firstChild);amount.append(b);
}
function refreshTriggers(){
 horizonBar.hidden=!document.body.classList.contains('guideResults');
 if(window.roiSensitivityView?.()==='direct')return; // Direct amounts carry explicit scenario and measure identifiers.
 // The persona view can reorder both cards and cost rows. Use semantic keys, never positions.
 for(const key of ['roi','net']){
  const card=result.querySelector('.guideTopKpi[data-cost-key="'+key+'"]');
  trigger(card,key,card?.querySelector('.guideTopKpiNumber'));
 }
 const recurring=result.querySelector('[data-perspective-section="recurring"]');
 const setupBox=result.querySelector('[data-perspective-section="setup"]');
 if(recurring){
  for(const col of recurring.querySelectorAll('.guideLeanCol'))trigger(col,'recurring',col.querySelector('strong'));
  for(const key of ['labor','tech']){
   const row=recurring.querySelector('.guideLeanRow[data-cost-key="'+key+'"]');if(!row)continue;
   row.dataset.cbTarget=key;for(const cell of row.querySelectorAll('.guideLeanCell'))trigger(cell,key,cell.firstElementChild);
  }
  recurring.dataset.cbTarget='recurring';
 }
 if(setupBox){
  setupBox.dataset.cbTarget='setup';trigger(setupBox,'setup',setupBox.querySelector('.guideLeanCol.future strong'));
  for(const cell of setupBox.querySelectorAll('.guideLeanCell'))trigger(cell,'setup',cell.firstElementChild);
 }
 const time=result.querySelector('[data-perspective-section="time"]');
 if(time){
  const values=[...time.querySelectorAll('.guideLeanCol>strong,.guideLeanCell>div:first-child')];
  values.forEach((amount,i)=>{
   if(amount.querySelector('button')||amount.textContent.trim()==='—')return;
   const key=i%2?'time-future':'time-today',b=node('button',null,'cb-amount');
   b.type='button';b.dataset.cbTime=key;b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-controls','cbDialog');
   b.setAttribute('aria-label',(i%2?t('Bearbeitungszeit Zukunft','Future processing time'):t('Bearbeitungszeit heute','Current processing time'))+': '+amount.textContent.trim()+' · '+t('Aufschlüsselung öffnen','Open breakdown'));
   while(amount.firstChild)b.append(amount.firstChild);amount.append(b);
  });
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
  const group=grouped.get(role?.id??name)||{name,total:0,tasks:[]};group.total+=amount;group.tasks.push([b.name,amount,fmt(r.vol)+' × '+fmt(mins)+' min ÷ 60 × '+eur(b.rate)+'/h',b.id]);grouped.set(role?.id??name,group);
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
  g.tasks.push([b.name,amount,b.base===future?t('Keine Zeitersparnis','No time saved'):fmt(r.vol)+' × ('+fmt(b.base)+' − '+fmt(future)+') min ÷ 60 × '+eur(b.rate)+'/h × '+fmt(r.realization)+' % × '+fmt(months)+' '+t('Mon.','mo.'),b.id]);groups.set(role?.id??name,g);
 }
 return [...groups.values()].flatMap(g=>[[g.name,g.total,t('Rolle gesamt','Role total')],...g.tasks]);
}
// Minutes are sourced directly from the same per-task breakdown as the summary.
const minutes=n=>finite(n)?fmt(n)+' min':'—';
function timeMeasure(r,rule,key){
 if(key!=='time-today'&&key!=='time-future')return null;
 const future=key==='time-future',groups=new Map();
 for(const b of r.breakdown||[]){
  const task=steps.find(x=>x.id===b.id),role=staff.find(p=>String(p.id)===String(task?.role));
  const n=future?(rule?rule.breakdown?.find(x=>x.id===b.id)?.minutes:b.future):b.base;
  if(!finite(n))return null;
  const name=role?.name||t('Mitarbeitende','Employees'),id=role?.id??name;
  const group=groups.get(id)||{name,total:0,tasks:[]};
  group.total+=n;group.tasks.push([b.name,n,'',b.id]);groups.set(id,group);
 }
 const total=future?(rule?(rule.ready&&rule.breakdown?.length?rule.breakdown.reduce((sum,b)=>sum+b.minutes,0):null):r.after):r.before;
 if(!finite(total)||!groups.size)return null;
 return {label:future?(rule?t('Bearbeitungszeit mit Regeln','Processing time with rules'):t('Bearbeitungszeit mit KI','Processing time with AI')):t('Bearbeitungszeit heute','Current processing time'),total,unit:t('Minuten pro Vorgang','Minutes per case'),parts:[...groups.values()].flatMap(g=>[[g.name,g.total,t('Rolle gesamt','Role total')],...g.tasks]),minutes:true};
}
// A single tooltip owner, regardless of competing pointer and keyboard focus.
const explanation=$('cbExplanation');
function activeTip(wrap){
 for(const el of explanation.querySelectorAll('.cb-tip-active'))if(el!==wrap)el.classList.remove('cb-tip-active');
 if(wrap?.querySelector('.cb-tooltip'))wrap.classList.add('cb-tip-active');
}
explanation.addEventListener('pointerover',e=>{
 if(e.pointerType==='touch')return;
 const wrap=e.target.closest('.cb-drill-wrap');activeTip(wrap);
});
explanation.addEventListener('pointerout',e=>{
 const wrap=e.target.closest('.cb-drill-wrap');
 if(wrap&&!wrap.contains(e.relatedTarget))activeTip(null);
});
explanation.addEventListener('focusin',e=>activeTip(e.target.closest('.cb-drill-wrap')));
explanation.addEventListener('focusout',e=>{
 const wrap=e.target.closest('.cb-drill-wrap');if(wrap&&!wrap.contains(e.relatedTarget))activeTip(null);
});
explanation.addEventListener('click',()=>activeTip(null),true);
function compact(r,rule){
 const root=$('cbExplanation');root.replaceChildren();
 if(selected==='time'){
  for(const key of ['time-today','time-future']){
   const measure=timeMeasure(r,rule,key);if(!measure)continue;
   const line=add(root,'div',null,'cb-compact-row');add(line,'span',measure.label);
   const b=add(line,'button',minutes(measure.total),'cb-amount');b.type='button';b.dataset.cbDrill='time';b.dataset.cbMeasure=key;b.setAttribute('aria-haspopup','dialog');
  }
  add(root,'p',t('Effektive menschliche Bearbeitungszeit pro Vorgang. Zeitgewinn ist nicht automatisch finanzieller Nutzen.','Effective human processing time per case. Time saved is not automatically financial benefit.'),'cb-note');return;
 }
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
 function metric(label,n,key,parts=[],max=0,display=eur(n),measure=null){
  const line=add(root,'div',null,'cb-compact-row');add(line,'span',label);
  const wrap=add(line,'div',null,'cb-drill-wrap');const b=add(wrap,'button',display,'cb-amount cb-drill');b.type='button';b.dataset.cbDrill=key;if(measure)b.dataset.cbMeasure=measure;b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-label',label+': '+display+' · '+t('Details und Eingaben','Details and inputs'));
  if(parts.length){const tip=add(wrap,'div',null,'cb-tooltip');tip.id='cb-tooltip-'+(++tipCount);tip.setAttribute('role','tooltip');b.setAttribute('aria-describedby',tip.id);add(tip,'b',label);
   for(const [name,v,detail] of parts){const x=add(tip,'div',null,'cb-tip-row');if(detail===t('Rolle gesamt','Role total'))x.classList.add('cb-tip-subtotal');else if(detail)x.classList.add('cb-tip-component');add(x,'span',name);add(x,'strong',finite(v)?eur(v):detail||'—');if(detail&&finite(v))add(x,'small',detail);}
  }
  if(max>0&&finite(n)){const track=add(root,'div',null,'cb-track');track.setAttribute('aria-hidden','true');const fill=add(track,'div',null,n<0?'cb-negative':'');fill.style.width=Math.min(100,Math.abs(n)/max*100)+'%';}
 }
 if(rule?.assumed)add(root,'p',t('Regel-Szenario · vorläufige Annahmen','Rules scenario · provisional assumptions'),'cb-note');
 const mx=(...a)=>Math.max(1,...a.filter(finite).map(Math.abs));
 if(selected==='roi'||selected==='net'||selected==='all'){
  const hero=add(root,'div',null,'cb-hero');add(hero,'small',selected==='net'?t('Nettonutzen','Net value'):'ROI');
  const b=add(hero,'button',selected==='net'?eur(net):finite(roi)?fmt(roi,1)+' %':'—','cb-amount');b.type='button';b.dataset.cbDrill=selected==='net'?'net':'roi';b.dataset.cbMeasure=selected==='net'?'net-total':'roi-total';b.setAttribute('aria-haspopup','dialog');
  metric(t('Gesamtnutzen','Total value'),value,'roi',benefitParts,mx(value,investment),eur(value),'value');
  metric(t('Personalkostenvorteil','Labor cost benefit'),labor*h,'labor',laborSavingsParts(r,rule,h),0,eur(labor*h),'labor-savings-horizon');
  if(!rule)metric(t('Technologieeinsparung','Technology savings'),r.monthlyToolSaving*h,'tech',[[t('Bisherige Tools im Zeitraum','Previous tools over horizon'),oldTech*h],[t('Verbleibende Tools abziehen','Subtract retained tools'),-(newTech-op)*h]],0,eur(r.monthlyToolSaving*h),'tech-savings-horizon');
  metric(t('Investition','Investment'),investment,'roi',investmentParts,mx(value,investment),eur(investment),'investment');
  metric(t('Einführung','Setup'),setup,'setup',setupParts,0,eur(setup),'setup-total');
  metric(t('Betrieb im Zeitraum','Operations over horizon'),op*h,'tech',rule?[[t('Regelbetrieb im Zeitraum','Rules operations over horizon'),op*h]]:[[t('Eigener KI-Betrieb','Dedicated AI operations'),r.costs.opex*h],...(p.enabled?[[t('Plattformanteil','Platform allocation'),p.allocatedOpex*h]]:[]),[t('API-Kosten','API costs'),r.inference]],0,eur(op*h),'operations-horizon');
  metric(t('Nettonutzen','Net value'),net,'net',[[t('Nutzen','Value'),value],[t('Investition abziehen','Subtract investment'),-investment]],0,eur(net),'net-total');
  formula(root,t('ROI = Nettonutzen ÷ Investition × 100','ROI = net value ÷ investment × 100'),investment>0?eur(net)+' ÷ '+eur(investment)+' × 100 = '+fmt(roi,1)+' %':t('Nicht definiert bei 0 € Investition.','Undefined at zero investment.'));
 }else if(selected==='labor'||selected==='recurring'){
  const m=mx(before,after,oldTech,newTech);
  metric(t('Personal heute / Monat','Labor today / month'),before,'labor',laborParts(r,rule,false),m,eur(before),'labor-today');
  metric(t('Personalaufwand Zukunft / Monat','Future labor effort / month'),after,'labor',laborParts(r,rule,true),m,eur(after),'labor-future');
  if(selected==='recurring'){
   metric(t('Technologie heute / Monat','Technology today / month'),oldTech,'tech',[[t('Bestehende Tools','Existing tools'),oldTech]],m,eur(oldTech),'tech-today');
   metric(t('Technologie Zukunft / Monat','Technology future / month'),newTech,'tech',techParts,m,eur(newTech),'tech-future');
   metric(t('Gesamt heute / Monat','Total today / month'),before+oldTech,'recurring',[[t('Personal','Labor'),before],[t('Technologie','Technology'),oldTech]],0,eur(before+oldTech),'recurring-today');
   metric(t('Gesamt Zukunft / Monat','Total future / month'),after+newTech,'recurring',[[t('Personal','Labor'),after],[t('Technologie','Technology'),newTech]],0,eur(after+newTech),'recurring-future');
  }else{
   const gross=finite(before)&&finite(after)?before-after:null;
   row(root,t('Theoretischer Personalkostenvorteil / Monat','Theoretical labor cost benefit / month'),eur(gross));
   const rate=row(root,t('Wirtschaftlicher Realisierungsgrad','Economic realization rate'),fmt(r.realization)+' %',t('Anteil des Zeitgewinns, der wirtschaftlich genutzt werden kann.','Share of saved time that can be economically realized.'));
   rate.dataset.cbRealization='true';
   metric(t('Realisierbarer Vorteil / Monat','Realizable benefit / month'),labor,'labor',laborTip,0,eur(labor),'labor-savings-month');
   formula(root,t('Theoretischer Vorteil × Realisierungsgrad','Theoretical benefit × realization rate'),eur(gross)+' × '+fmt(r.realization)+' % = '+eur(labor));
  }
 }else if(selected==='tech'){
  metric(t('Heute / Monat','Today / month'),oldTech,'tech',[[t('Bestehende Tools','Existing tools'),oldTech]],mx(oldTech,newTech),eur(oldTech),'tech-today');
  metric(t('Zukunft / Monat','Future / month'),newTech,'tech',techParts,mx(oldTech,newTech),eur(newTech),'tech-future');
  for(const [i,[label,n]] of techParts.entries())metric(label,n,'tech',[[label,n]],0,eur(n),'tech-part-'+i);
 }else if(selected==='setup'){
  metric(t('Einführung einmalig','One-time setup'),setup,'setup',setupParts,mx(setup),eur(setup),'setup-total');
  for(const [i,[label,n]] of setupParts.entries())metric(label,n,'setup',[[label,n]],0,eur(n),'setup-part-'+i);
 }
}
// Hover and dialog share the exact same financial measure and period.
function measureDetails(r,rule,key){
 if(key?.startsWith('time-'))return timeMeasure(r,rule,key);
 const p=r.portfolio||{},h=r.horizon,before=r.monthHumanBefore,after=rule?rule.human:r.monthHumanAfter;
 const oldTech=r.monthTechBefore,newTech=rule?rule.tech:r.monthTechAfter,setup=rule?rule.setup:r.costs.setup+p.allocatedSetup,op=rule?rule.opex:r.monthAiOpex;
 const labor=rule?(before-after)*r.realization/100:r.monthHumanBenefitToday;
 const techParts=rule?[[t('Bestehende Tools','Existing tools'),oldTech],[t('Regelbetrieb','Rules operations'),op]]:[[t('Verbleibende Tools','Retained tools'),newTech-op],[t('Eigener KI-Betrieb','Dedicated AI operations'),r.costs.opex],...(p.enabled?[[t('Plattformanteil','Platform allocation'),p.allocatedOpex]]:[]),[t('API-Kosten','API costs'),r.inference/h]];
 const setupParts=rule?[[t('Regel-Einführung','Rules setup'),setup,rule.setupAssumed?fmt(rule.defaultDays)+' × '+eur(rule.dayRate):t('Eigene Angabe','User input')]]:[[t('Eigene Einführung','Dedicated setup'),r.costs.setup],...(p.enabled?[[t('Plattformanteil','Platform allocation'),p.allocatedSetup]]:[])];
 const month=t('pro Monat','per month'),period=fmt(h)+' '+t('Monate','months');
 const mk=(label,total,parts,unit,note='')=>({label,total,parts,unit,note});
 const value=rule?labor*h:r.currentValue,investment=rule?setup+op*h:r.currentCost,net=rule?rule.net:r.currentNet,roi=rule?rule.roi:r.currentROI;
 if(key==='direct-delta'){
  const q=window.roiSensitivityRuleModel(r);
  return mk(t('Zusätzlicher Nettonutzen durch KI','Additional net value from AI'),r.currentNet-q.net,[[t('Nettonutzen KI','AI net value'),r.currentNet],[t('Nettonutzen Regeln abziehen','Subtract rules net value'),-q.net]],period,eur(r.currentNet)+' − ('+eur(q.net)+') = '+eur(r.currentNet-q.net));
 }
 if(key==='monthly-net'){
  const monthly=rule?rule.netMonth:r.currentMonthNet;
  return mk(t('Nettoeffekt pro Monat','Net benefit per month'),monthly,[[t('Realisierbarer Personalkostenvorteil','Realizable labor cost benefit'),labor],...(!rule?[[t('Technologieeinsparung','Technology savings'),r.monthlyToolSaving],[t('Zusatznutzen','Additional benefit'),r.extra/h]]:[]),[t('Neuer Betrieb abziehen','Subtract new operations'),-op]],month,t('Monatlicher Nutzen minus neuer Betrieb, ohne einmalige Einführung.','Monthly value minus new operations, excluding one-time setup.'));
 }
 if(key==='payback'){
  const monthly=rule?rule.netMonth:r.currentMonthNet;
  const total=finite(setup)&&finite(monthly)?(setup===0&&monthly>=0?0:monthly>0?setup/monthly:null):null;
  return {...mk(t('Amortisation','Payback'),total,[[t('Einmalige Einführung','One-time setup'),setup],[t('Nettoeffekt pro Monat','Net benefit per month'),monthly]],t('Monate','months'),finite(total)?total===0?t('Keine Einführungskosten und kein monatlicher Verlust.','No setup costs and no monthly loss.'):eur(setup)+' ÷ '+eur(monthly)+' = '+fmt(total,1)+' '+t('Monate','months'):t('Bei nicht positivem monatlichem Nettoeffekt keine Amortisation.','No payback without a positive monthly net benefit.')),months:true};
 }
 if(key==='saved-percent'){
  const future=timeMeasure(r,rule,'time-future')?.total,base=r.before;
  const total=finite(base)&&base>0&&finite(future)?100*(base-future)/base:null;
  return {...mk(t('Zeitersparnis gegenüber heute','Time saved compared with today'),total,[[t('Bearbeitungszeit heute','Processing time today'),base],[t('Bearbeitungszeit Zukunft','Future processing time'),future]],t('Prozent','Percent'),finite(total)?'('+minutes(base)+' − '+minutes(future)+') ÷ '+minutes(base)+' × 100 = '+fmt(total,1)+' %':t('Nicht definiert bei 0 Minuten Ist-Zeit.','Undefined at zero baseline minutes.')),percent:true,partMinutes:true};
 }
 if(key==='net-total')return mk(t('Nettonutzen','Net value'),net,[[t('Gesamtnutzen','Total value'),value],[t('Investition abziehen','Subtract investment'),-investment]],period);
 if(key==='roi-total')return {...mk('ROI',roi,[[t('Nettonutzen','Net value'),net],[t('Investition','Investment'),investment]],period,investment>0?eur(net)+' ÷ '+eur(investment)+' × 100 = '+fmt(roi,1)+' %':t('Nicht definiert bei 0 € Investition.','Undefined at zero investment.')),percent:true};
 if(key==='setup-total')return mk(t('Einführungskosten','Setup costs'),setup,setupParts,t('einmalig','one-time'));
 if(key==='extra-horizon'&&!rule)return mk(t('Zusatznutzen','Additional benefit'),r.extra,[[t('Zusatznutzen pro Monat','Additional benefit per month'),r.extra/h,eur(r.extra/h)+' × '+fmt(h)+' '+t('Monate','months')]],period);
 if(key==='labor-savings-horizon'||key==='labor-savings-month'){
  const months=key.endsWith('horizon')?h:1;
  return mk(t('Realisierbarer Personalkostenvorteil','Realizable labor cost benefit'),labor*months,laborSavingsParts(r,rule,months),months===1?month:period,eur(before-after)+' / '+t('Monat','month')+' × '+fmt(r.realization)+' % × '+fmt(months)+' = '+eur(labor*months));
 }
 if(key==='labor-today'||key==='labor-future'){
  const future=key.endsWith('future');
  return mk(future?t('Personalkosten Zukunft','Future labor costs'):t('Personalkosten heute','Current labor costs'),future?after:before,laborParts(r,rule,future),month);
 }
 if(key==='tech-savings-horizon')return mk(t('Technologieeinsparung','Technology savings'),r.monthlyToolSaving*h,[[t('Bisherige Tools im Zeitraum','Previous tools over horizon'),oldTech*h],[t('Verbleibende Tools abziehen','Subtract retained tools'),-(newTech-op)*h]],period);
 if(key==='operations-horizon')return mk(t('Betrieb im Zeitraum','Operations over horizon'),op*h,rule?[[t('Regelbetrieb','Rules operations'),op*h]]:[[t('Eigener KI-Betrieb','Dedicated AI operations'),r.costs.opex*h],...(p.enabled?[[t('Plattformanteil','Platform allocation'),p.allocatedOpex*h]]:[]),[t('API-Kosten','API costs'),r.inference]],period);
 if(key==='value')return mk(t('Gesamtnutzen','Total value'),rule?labor*h:r.currentValue,[[t('Personalkostenvorteil','Labor cost benefit'),labor*h],...(!rule?[[t('Technologieeinsparung','Technology savings'),r.monthlyToolSaving*h],[t('Zusatznutzen','Additional benefit'),r.extra]]:[])],period);
 if(key==='investment')return mk(t('Investition','Investment'),rule?setup+op*h:r.currentCost,[[t('Einführung','Setup'),setup],[t('Betrieb im Zeitraum','Operations over horizon'),op*h]],period);
 if(key==='tech-today')return mk(t('Technologiekosten heute','Current technology costs'),oldTech,[[t('Bestehende Tools','Existing tools'),oldTech]],month);
 if(key==='tech-future')return mk(t('Technologiekosten Zukunft','Future technology costs'),newTech,techParts,month);
 if(key==='recurring-today'||key==='recurring-future'){
  const future=key.endsWith('future'),a=future?after:before,b=future?newTech:oldTech;
  return mk(future?t('Laufende Kosten Zukunft','Future recurring costs'):t('Laufende Kosten heute','Current recurring costs'),a+b,[[t('Personal','Labor'),a],[t('Technologie','Technology'),b]],month);
 }
 if(key?.startsWith('tech-part-')||key?.startsWith('setup-part-')){
  const isTech=key.startsWith('tech'),part=(isTech?techParts:setupParts)[Number(key.split('-').at(-1))];
  if(part)return mk(part[0],part[1],[part],isTech?month:t('einmalig','one-time'));
 }
 return null;
}
function button(parent,label,action,cls='cb-step-button'){
 const b=add(parent,'button',label,cls);b.type='button';b.dataset.cbAction=action;return b;
}
function pager(parent,index,count,kind){
 parent.replaceChildren();
 if(count<=1)return;
 const prev=button(parent,'‹ '+t('Zurück','Back'),kind+'-prev');prev.disabled=index===0;
 add(parent,'span',t('Seite','Page')+' '+(index+1)+' / '+count);
 const next=button(parent,t('Weiter','Next')+' ›',kind+'-next');next.disabled=index>=count-1;
}
function taskData(r,rule,id){
 const b=(r.breakdown||[]).find(x=>String(x.id)===String(id));if(!b)return null;
 const step=steps.find(s=>s.id===b.id),role=staff.find(p=>String(p.id)===String(step?.role));
 const future=rule?rule.breakdown?.find(x=>x.id===b.id)?.minutes:b.future;
 const saving=modalMeasure?.startsWith('labor-savings'),months=modalMeasure==='labor-savings-horizon'?r.horizon:1;
 const delta=b.base-future, mins=['labor-future','time-future'].includes(modalMeasure)?future:b.base;
 const hours=r.vol*(saving?delta:mins)/60;
 return {b,role,future,saving,months,delta,mins,hours,gross:hours*b.rate,amount:hours*b.rate*(saving?r.realization/100:1)*months};
}
function laborOverview(root,measure,r,rule){
 const format=measure.minutes?minutes:eur;
 if(modalMeasure?.startsWith('labor-savings')){const months=modalMeasure==='labor-savings-horizon'?r.horizon:1,before=r.monthHumanBefore,after=rule?rule.human:r.monthHumanAfter,gross=(before-after)*months;row(root,t('Theoretischer Personalkostenvorteil','Theoretical labor cost benefit'),eur(gross));editableRow(root,t('Wirtschaftlicher Realisierungsgrad','Economic realization rate'),fmt(r.realization)+' %','realization',t('Realisierungsgrad bearbeiten','Edit realization rate'));formula(root,t('Realisierbarer Vorteil','Realizable benefit'),eur(gross)+' × '+fmt(r.realization)+' % = '+eur(measure.total));}
 add(root,'p',measure.minutes?t('Wähle einen Task für die Zusammensetzung seiner Minuten. Rollenwerte sind Zwischensummen.','Select a task to see its time components. Role values are subtotals.'):t('Wähle einen Task für den Rechenweg. Rollenbeträge sind Zwischensummen.','Select a task to see its calculation. Role amounts are subtotals.'),'cb-short-hint');
 const groups=[];let group=null;
 for(const [label,n,detail,id] of measure.parts){
  if(id==null){group={label,n,tasks:[]};groups.push(group);}
  else if(group)group.tasks.push({label,n,id});
 }
 const pages=[];
 for(const g of groups){
  if(!g.tasks.length)pages.push({...g,tasks:[]});
  for(let i=0;i<g.tasks.length;i+=3)pages.push({...g,tasks:g.tasks.slice(i,i+3),continuation:i>0});
 }
 overviewPage=Math.max(0,Math.min(overviewPage,pages.length-1));
 const g=pages[overviewPage];
 if(g){
  row(root,g.label,format(g.n),t('Rolle gesamt','Role total')).classList.add('cb-tip-subtotal');
  for(const entry of g.tasks){
   const d=taskData(r,rule,entry.id);
   const desc=d?.saving?(d.delta===0?t('Unverändert · keine Zeitersparnis','Unchanged · no time saved'):fmt(d.b.base)+' → '+fmt(d.future)+' min · '+(d.delta>0?t('−','−'):'+')+fmt(Math.abs(d.delta))+' min'):fmt(d?.mins)+' '+t('min / Vorgang','min / case');
   const b=button(root,'','task','cb-task-choice');b.dataset.cbTask=String(entry.id);
   const words=add(b,'span',null,'cb-task-words');add(words,'b',entry.label);add(words,'small',desc);
   const amount=add(b,'span',null,'cb-task-amount');add(amount,'strong',format(entry.n));add(amount,'span','›','cb-chevron');
   if(d?.saving&&d.delta===0)b.classList.add('cb-task-neutral');
  }
 }
 const nav=add(root,'div',null,'cb-pager');pager(nav,overviewPage,pages.length,'overview');
}
function editIcon(parent,key,label){
 if(!key||(!quick.querySelector('[data-qfield="'+CSS.escape(key)+'"]')&&!$(key)))return;
 const b=button(parent,'','edit-field','cb-edit-icon');b.dataset.cbEdit=key;
 b.setAttribute('aria-label',label);b.title=label;
 b.innerHTML='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 3 5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14z"/></svg>';
}
function editableRow(parent,label,value,key,editLabel){
 const item=row(parent,label,value);item.classList.add('cb-edit-row');
 editIcon(item,key,editLabel||t(label+' bearbeiten','Edit '+label.toLowerCase()));
 return item;
}
function timeTaskDetail(root,r,rule){
 const d=taskData(r,rule,taskId);if(!d)return;
 const b=d.b,task=steps.find(x=>x.id===b.id),id=String(b.id),prefix='step:'+id+':';
 const staffMode=r.timeMode==='staff',futureSelected=modalMeasure==='time-future';
 const todayKey=staffMode?'role:'+d.role?.id+':amount':prefix+'before';
 const futureKey=rule?'rules:step:'+id:task?.mode==='rules'?prefix+(staffMode?'rulesSavedPct':'rules'):['assist','auto'].includes(task?.mode)?prefix+(staffMode?'savedPct':'aiSavedPct'):prefix+'mode';
 button(root,'‹ '+t('Zur Übersicht','Back to overview'),'overview','cb-back');
 add(root,'h3',b.name,'cb-task-title');if(d.role?.name)add(root,'small',d.role.name,'cb-role-label');
 const hero=add(root,'div',null,'cb-hero');add(hero,'small',t('Minuten pro Vorgang','Minutes per case'));add(hero,'strong',minutes(futureSelected?d.future:b.base));
 const grid=add(root,'div',null,'cb-time-grid');
 for(const [label,val,key] of [[t('Heute','Today'),b.base,todayKey],[rule?t('Mit Regeln','With rules'):t('Mit KI','With AI'),d.future,futureKey]]){
  const box=add(grid,'div');const top=add(box,'div',null,'cb-time-top');add(top,'small',label);editIcon(top,key,t(label+' bearbeiten','Edit '+label.toLowerCase()));add(box,'strong',minutes(val));
 }
 const data=add(root,'div',null,'cb-calc-steps');
 const timeRow=(label,n,detail)=>row(data,label,minutes(n),detail);
 if(!futureSelected){
  if(staffMode){
   timeRow(t('Zugeordnete Rollenzeit','Allocated role time'),b.base,t('Monatlicher Rollenaufwand ÷ Vorgänge × Task-Anteil','Monthly role effort ÷ cases × task share'));
   row(data,t('Effektiver Task-Anteil','Effective task share'),fmt(b.weight*100)+' %');
  }else{
   timeRow(t('Eingegebene Bearbeitungszeit','Entered processing time'),task?.before);
   timeRow(t('Erwartete Nacharbeit','Expected rework'),b.qualityBefore,b.qualityAssumedBefore?t('Standardannahme','Default assumption'):undefined);
  }
 }else if(rule){
  const entry=rule.breakdown?.find(x=>x.id===b.id);
  if(entry?.assumed){timeRow(t('Vorläufig: 75 % der heutigen Zeit','Provisional: 75% of current time'),entry.minutes,t('Illustrative Regelannahme: 25 % Zeitersparnis','Illustrative rules assumption: 25% time savings'));}
  else if(finite(task?.rules)){timeRow(t('Eingegebene Restzeit mit Regeln','Entered remaining time with rules'),task.rules);timeRow(t('Erwartete Nacharbeit','Expected rework'),b.qualityBefore);}
  else timeRow(t('Unveränderte Bearbeitungszeit','Unchanged processing time'),b.base);
 }else if(['assist','auto'].includes(task?.mode)&&finite(b.share)){
  const share=b.share,covered=staffMode?b.base*(1-task.savedPct/100):task.future;
  timeRow(t('Nicht durch KI abgedeckte Vorgänge','Cases not covered by AI'),(1-share)*b.base,fmt((1-share)*100)+' % × '+minutes(b.base));
  timeRow(t('Menschliche Restzeit bei KI-Nutzung','Human effort when using AI'),share*covered,fmt(share*100)+' % × '+minutes(covered));
  timeRow(t('Erwartete KI-Nacharbeit','Expected AI rework'),share*b.qualityAI,b.qualityAssumedAI?t('Standardannahme','Default assumption'):undefined);
  timeRow(t('Erwarteter Störungsaufwand','Expected disruption effort'),b.depAdded,b.depAssumed?t('Standardannahme','Default assumption'):undefined);
 }else if(task?.mode==='rules'){
  timeRow(t('Regelbasierte Restzeit einschließlich Nacharbeit','Remaining time with rules incl. rework'),b.rules);
  timeRow(t('Erwarteter Störungsaufwand','Expected disruption effort'),b.depAdded,b.depAssumed?t('Standardannahme','Default assumption'):undefined);
 }else timeRow(t('Unveränderte Bearbeitungszeit','Unchanged processing time'),b.base);
 add(root,'p',t('Effektive menschliche Zeit je Vorgang; Darstellung gerundet. Zeitersparnis ist nicht automatisch eine Geldeinsparung.','Effective human time per case; display rounded. Time saved is not automatically a cash saving.'),'cb-short-hint');
}
function taskDetail(root,r,rule){
 const d=taskData(r,rule,taskId);if(!d){modalView='overview';return;}
 button(root,'‹ '+t('Zur Übersicht','Back to overview'),'overview','cb-back');
 const task=steps.find(s=>s.id===d.b.id);
 const id=String(d.b.id),prefix='step:'+id+':';
 const rolePrefix='role:'+d.role?.id+':';
 const todayKey=timeMode==='staff'?rolePrefix+'amount':prefix+'before';
 const futureKey=ruleView?'rules:step:'+id:task?.mode==='rules'?prefix+'rules':['assist','auto'].includes(task?.mode)?prefix+'aiSavedPct':prefix+'mode';
 const heading=add(root,'div',null,'cb-task-heading');add(heading,'h3',d.b.name,'cb-task-title');editIcon(heading,futureKey,t('Task bearbeiten','Edit task'));
 if(d.role?.name)add(root,'small',d.role.name,'cb-role-label');
 const hero=add(root,'div',null,'cb-hero');add(hero,'small',d.saving?t('Realisierbarer Vorteil','Realizable benefit'):t('Personalkosten','Labor costs'));add(hero,'strong',eur(d.amount));
 const grid=add(root,'div',null,'cb-time-grid');
 for(const [label,val,key,editLabel] of [[t('Heute','Today'),d.b.base,todayKey,t('Heutige Bearbeitungszeit bearbeiten','Edit current processing time')],[t('Zukunft','Future'),d.future,futureKey,t('Künftige Bearbeitung anpassen','Edit future processing')]]){const box=add(grid,'div');const top=add(box,'div',null,'cb-time-top');add(top,'small',label);editIcon(top,key,editLabel);add(box,'strong',fmt(val)+' min');}
 if(d.saving&&d.delta===0){add(root,'p',t('Die Bearbeitungszeit bleibt gleich. Deshalb entsteht bei diesem Task kein Personalkostenvorteil.','Processing time stays the same, so this task generates no labor cost benefit.'),'cb-neutral-note');return;}
 const data=add(root,'div',null,'cb-calc-steps');
 row(data,d.saving?t('Zeitdifferenz pro Vorgang','Time difference per case'):t('Zeit pro Vorgang','Time per case'),fmt(d.saving?d.delta:d.mins)+' min');
 editableRow(data,t('Vorgänge pro Monat','Cases per month'),fmt(r.vol),'volume',t('Vorgänge pro Monat bearbeiten','Edit cases per month'));
 row(data,t('Zeit pro Monat','Time per month'),fmt(d.hours)+' h');
 editableRow(data,t('Stundensatz','Hourly rate'),eur(d.b.rate),rolePrefix+'rate',t('Vergütung der Rolle bearbeiten','Edit role compensation'));
 if(d.saving){editableRow(data,t('Realisierbarer Anteil','Realizable share'),fmt(r.realization)+' %','realization',t('Realisierbaren Anteil bearbeiten','Edit realizable share'));if(modalMeasure==='labor-savings-horizon')editableRow(data,t('Zeitraum','Horizon'),fmt(d.months)+' '+t('Mon.','mo.'),'horizon',t('Betrachtungszeitraum bearbeiten','Edit time horizon'));else row(data,t('Zeitraum','Horizon'),fmt(d.months)+' '+t('Mon.','mo.'));}
 add(root,'p',t('Berechnet mit effektiven Bearbeitungszeiten einschließlich ggf. Nacharbeit und Störungen.','Calculated using effective processing times, including rework and disruption where applicable.'),'cb-short-hint');
}
function lineDetail(root){
 button(root,'‹ '+t('Zur Übersicht','Back to overview'),'overview','cb-back');
 add(root,'h3',detailLine.label,'cb-task-title');const hero=add(root,'div',null,'cb-hero');add(hero,'strong',detailLine.value);
 add(root,'p',detailLine.detail,'cb-line-formula');
}
function compactOther(root){
 const children=[...root.children],fixed=children.filter(x=>x.classList.contains('cb-hero'));
 const blocks=[];
 for(const el of children){
  if(fixed.includes(el))continue;
  if(el.classList.contains('cb-track')&&blocks.length){blocks.at(-1).push(el);continue;}
  blocks.push([el]);
  if(el.classList.contains('cb-row')){
   const small=el.querySelector('small');
   if(small){const label=el.querySelector('span')?.textContent||'',value=el.querySelector('strong')?.textContent||'';
    const b=button(el.querySelector('div'),t('Rechenweg ›','Calculation ›'),'line','cb-inline-calc');b.dataset.cbLine=JSON.stringify({label,value,detail:small.textContent});small.remove();}
  }
 }
 const count=Math.max(1,Math.ceil(blocks.length/4));overviewPage=Math.max(0,Math.min(overviewPage,count-1));
 blocks.forEach((els,i)=>els.forEach(el=>el.classList.toggle('cb-page-hide',Math.floor(i/4)!==overviewPage)));
 const nav=add(root,'div',null,'cb-pager');pager(nav,overviewPage,count,'overview');
}
// Explicit, locale-independent routing for aggregate measures.
function childMeasure(parent,index,rule){
 const map={
  'direct-delta':[['net','net-total','ai'],['net','net-total','rules']],
  'payback':[['setup','setup-total'],['net','monthly-net']],
  'saved-percent':[['time','time-today'],['time','time-future']],
  'monthly-net':[['labor','labor-savings-month']],
  'roi-total':[['net','net-total'],['roi','investment']],
  'net-total':[['roi','value'],['roi','investment']],
  'value':[['labor','labor-savings-horizon'],['tech','tech-savings-horizon'],['roi','extra-horizon']],
  'investment':[['setup','setup-total'],['tech','operations-horizon']],
  'recurring-today':[['labor','labor-today'],['tech','tech-today']],
  'recurring-future':[['labor','labor-future'],['tech','tech-future']],
  'tech-future':(rule?2:4)>index?Array.from({length:4},(_,i)=>['tech','tech-part-'+i]):[],
  'setup-total':Array.from({length:2},(_,i)=>['setup','setup-part-'+i])
 };
 return map[parent]?.[index]||null;
}
function childRow(root,label,n,destination,format=eur){
 const b=button(root,'','drill-child','cb-task-choice cb-child-choice');b.dataset.cbChildKey=destination[0];b.dataset.cbChildMeasure=destination[1];if(destination[2])b.dataset.cbChildScenario=destination[2];
 const words=add(b,'span',null,'cb-task-words');add(words,'b',label);
 const value=add(b,'span',null,'cb-task-amount');add(value,'strong',format(n));add(value,'span','›','cb-chevron');
}
function explain(r,rule){
 const root=$('cbDetailed');root.replaceChildren();
 if(modalMeasure?.startsWith('time-')){
  const measure=timeMeasure(r,rule,modalMeasure);
  if(!measure){add(root,'p',t('Bearbeitungszeit noch nicht vollständig berechnet.','Processing time is not fully calculated yet.'),'cb-note');return;}
  if(modalView==='task'){timeTaskDetail(root,r,rule);return;}
  $('cbDialogTitle').textContent=measure.label;
  const hero=add(root,'div',null,'cb-hero');add(hero,'small',measure.unit);
  const amount=add(hero,'strong',minutes(measure.total));amount.id='cbMeasureTotal';amount.dataset.value=String(measure.total);
  laborOverview(root,measure,r,rule);return;
 }
 if(selected==='all'){add(root,'p',t('Alle bisherigen Eingaben und erweiterten Optionen bleiben hier verfügbar.','All previous inputs and advanced options remain available here.'));return;}
 const p=r.portfolio||{}, h=r.horizon, isRule=!!rule;
 const valid=isRule?rule.ready:!r.errors?.length&&r.hasAI;
 if(!valid){add(root,'p',t('Die Berechnung ist noch nicht vollständig. Bitte fehlende Pflichtangaben ergänzen.','Calculation is incomplete. Please complete the required inputs.'),'cb-note');return;}
 if(modalView==='task'){taskDetail(root,r,rule);return;}
 if(modalView==='line'&&detailLine){lineDetail(root);return;}
 const measure=measureDetails(r,rule,modalMeasure);
 if(measure){
  $('cbDialogTitle').textContent=measure.label;
  const hero=add(root,'div',null,'cb-hero');add(hero,'small',measure.unit);const amount=add(hero,'strong',measure.percent?(finite(measure.total)?fmt(measure.total,1)+' %':'—'):measure.months?(finite(measure.total)?fmt(measure.total,1)+' '+t('Monate','months'):t('Nicht erreicht','Not reached')):eur(measure.total));amount.id='cbMeasureTotal';amount.dataset.value=String(measure.total);
  if(modalMeasure?.startsWith('labor-')){laborOverview(root,measure,r,rule);return;}
  if(modalMeasure==='setup-part-0'){
   if(rule){editableRow(root,t('Regel-Einführung','Rules setup'),eur(measure.total),'rules:setup');}
   else if(p.enabled){editableRow(root,t('Eigene Einführung','Dedicated setup'),eur(measure.total),'caseSetupOverride');}
   else if(costMode==='advanced'){
    const fields=[['costDevelopment','Entwicklung','Development'],['costIntegration','Integration','Integration'],['costData','Daten','Data'],['costTraining','Schulung','Training'],['costGovernance','Governance','Governance']];
    for(const [id,de,english] of fields){const x=$(id);if(x)editableRow(root,t(de,english),x.value===''?'—':eur(Number(x.value)),id);}
   }else{
    editableRow(root,t('Komplexität','Complexity'),$('complexity')?.selectedOptions?.[0]?.textContent||'—','single:complexity');
    editableRow(root,t('Integrationen','Integrations'),$('integrations')?.value||'—','single:integrations');
    editableRow(root,t('Datenlage','Data readiness'),$('dataReadiness')?.selectedOptions?.[0]?.textContent||'—','single:data');
    editableRow(root,t('Tagessatz','Day rate'),$('dayRate')?.value?eur(Number($('dayRate').value)):'—','dayRate');
    editableRow(root,t('Zusätzliche Abstimmungstage','Additional coordination days'),$('extraCoordDays')?.value||'—','extraCoordDays');
   }
  }else if(modalMeasure==='setup-part-1'&&p.enabled&&!rule){
   editableRow(root,t('Plattform-Einführung gesamt','Total shared setup'),eur(p.setup),'platform:setup');
   editableRow(root,t('Kostenanteil','Cost share'),fmt(p.share*100)+' %','portfolioAllocation');
   if($('portfolioAllocation')?.value==='custom')editableRow(root,t('Individueller Anteil','Custom share'),fmt(p.share*100)+' %','portfolioCustomShare');
   editableRow(root,t('Anzahl Use Cases','Number of use cases'),$('portfolioCount')?.value||'—','platform:count');
  }else{
  for(const [i,[label,n,detail]] of measure.parts.entries()){const child=childMeasure(modalMeasure,i,rule),format=measure.partMinutes?minutes:eur;if(child)childRow(root,label,n,child,format);else row(root,label,format(n),detail);}
  }
  if(measure.note)formula(root,t('Rechenweg','Calculation'),measure.note);
  if(rule?.assumed)add(root,'p',t('Regel-Szenario · vorläufige Annahmen','Rules scenario · provisional assumptions'),'cb-note');
  return;
 }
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
 const financial=selected==='roi'||selected==='net',time=selected==='time';
 const rules=$('guideRulesQuick'),costs=$('guideCostModeQuick');
 quick.classList.toggle('cb-context',!isAll);
 for(const field of quick.querySelectorAll('.guideQfield')){
  const key=field.querySelector('[data-qfield]')?.dataset.qfield||'';
  let keep=isAll||((financial||labor)&&['volume','realization'].includes(key))||((financial||labor&&modalMeasure==='labor-savings-horizon')&&key==='horizon');
  if(time&&(key==='volume'||(key.startsWith('role:')&&key.endsWith(':amount')&&timeMode==='staff')))keep=true;
  if(time&&key.startsWith('step:')&&/:(name|mode|effortShare|savedPct|rulesSavedPct|aiSavedPct|before|share|rules)$/.test(key)){
   keep=(!ruleView||/:(name|mode|before|effortShare)$/.test(key))&&(timeMode!=='staff'||!key.endsWith(':before'));
  }
  if(time&&ruleView&&key.startsWith('rules:step:'))keep=true;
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
 for(const group of quick.querySelectorAll('.guideRoleGroup'))hide(group,!isAll&&!labor&&!time&&!(tech&&!ruleView));
 hide(rules,!isAll&&!(ruleView&&(labor||tech||setup||time)));hide(costs,!isAll&&(ruleView||!(tech||setup)));
 hide($('guideInfrastructureOptions'),!isAll);hide($('guideFullDetails'),!isAll);hide($('guideFAQSummary')?.closest('details'),!isAll);
 if(!isAll){if(rules&&!rules.classList.contains('cb-hide'))rules.open=true;if(costs&&!costs.classList.contains('cb-hide'))costs.open=true;}
 // Give existing quick controls an accessible name without altering their listeners.
 for(const field of quick.querySelectorAll('.guideQfield')){const label=field.querySelector('label'),input=field.querySelector('[data-qfield]');if(label&&input&&!input.hasAttribute('aria-label'))input.setAttribute('aria-label',label.textContent);}
}
function applyParameterPages(){
 const extra=$('cbFields'),nav=$('cbParamPager');
 const contextual=modalKey!=='all';
 const roots=[quick,extra];
 for(const root of roots){root.classList.remove('cb-page-hide');for(const el of root.querySelectorAll('.cb-page-hide'))el.classList.remove('cb-page-hide');}
 if(!contextual){$('cbEditTitle').textContent=t('Alle Parameter','All parameters');nav.replaceChildren();return;}
 // Use actual existing input elements; never duplicate their event handlers or model.
 const allFields=[...quick.querySelectorAll('.guideQfield'),...extra.querySelectorAll('.cb-extra')];
 const visible=allFields.filter(el=>!el.closest('.cb-hide'));
 // Keep groups ordered by original editor; global fields first, then roles/tasks, then advanced inputs.
 const groups=[];
 for(const field of visible){
  const task=field.closest('.guideTask'),role=field.closest('.guideRoleGroup');
  const scope=task||role||field.closest('#guideRulesQuick,#guideCostModeQuick')||field.parentElement===extra&&extra||quick;
  const last=groups.at(-1);
  if(last?.scope===scope&&last.fields.length<4)last.fields.push(field);else groups.push({scope,fields:[field]});
 }
 if(editTarget){const idx=groups.findIndex(g=>g.fields.some(f=>f.querySelector('[data-qfield="'+CSS.escape(editTarget)+'"],[data-cb-field="'+CSS.escape(editTarget)+'"]')));if(idx>=0)paramPage=idx;}
 paramPage=Math.max(0,Math.min(paramPage,groups.length-1));
 const current=groups[paramPage],shown=new Set(current?.fields||[]);
 allFields.forEach(el=>el.classList.toggle('cb-page-hide',!shown.has(el)));
 const containers=quick.querySelectorAll('.guideRoleGroup,.guideTask,#guideRulesQuick,#guideCostModeQuick,.guideContractQuick,.guideQuickGrid,.guideQuickSteps,.guideRoleBody,.guideRulesBody,.groupBody');
 for(const el of containers){
  if(el.tagName==='DETAILS')el.open=true;
  el.classList.toggle('cb-page-hide',![...shown].some(f=>el.contains(f)));
 }
 // Show a static role/task name, rather than a collapsible section.
 const role=current?.scope?.closest('.guideRoleGroup'),task=current?.scope?.closest('.guideTask');
 const roleName=role?.querySelector('summary b')?.textContent?.trim()||'';
 const taskName=task?.querySelector('[data-qfield$=":name"]')?.value||'';
 $('cbEditTitle').textContent=[roleName,taskName].filter(Boolean).join(' · ')||t('Relevante Parameter','Relevant parameters');
 quick.classList.toggle('cb-page-hide',!current||!current.fields.some(x=>quick.contains(x)));
 extra.classList.toggle('cb-page-hide',!current||!current.fields.some(x=>extra.contains(x)));
 pager(nav,paramPage,groups.length,'param');
}
function modalLayout(r,rule){
 const isAll=modalKey==='all',params=modalView==='parameters';
 dialog.classList.toggle('cb-context-dialog',!isAll);
 dialog.dataset.view=modalView;
 const nav=$('cbModalNav');nav.setAttribute('aria-label',t('Detailansicht','Detail view'));
 const navSig=[en(),isAll,params,!!editReturn].join('|');
 if(nav.dataset.sig!==navSig){
  nav.dataset.sig=navSig;nav.replaceChildren();
  if(!isAll){for(const [label,key,active] of [[t('Übersicht','Overview'),'overview',!params],[t('Parameter','Parameters'),'parameters',params]]){
   const b=button(nav,label,key,'cb-view-tab');b.setAttribute('aria-pressed',String(active));}
   if(params&&editReturn)button(nav,'‹ '+t('Zur Berechnung','Back to calculation'),'edit-back','cb-back cb-edit-back');}
 }
 $('cbAllParams').hidden=!params||isAll;$('cbAllParams').textContent=t('Weitere Parameter','More parameters');
 $('cbDetailed').hidden=params;
 for(const el of [$('cbEditTitle'),$('cbFields'),quick,$('cbParamPager')])el.hidden=!params;
 for(const el of [$('guideFullDetails'),$('guideFAQSummary')?.closest('details')])if(el)el.hidden=!params||!isAll;
 if(params){
  renderExtra(r);filterQuick();applyParameterPages();
 }else{
  explain(r,rule);
  if(!modalMeasure?.startsWith('labor-')&&!modalMeasure?.startsWith('time-')&&modalView==='overview')compactOther($('cbDetailed'));
  if(modalTrail.length&&modalView==='overview'){const prev=modalTrail.at(-1);const label=measureDetails(r,prev.scenario==='rules'?window.roiSensitivityRuleModel(r):prev.scenario?null:rule,prev.measure)?.label||title(prev.key);const back=button($('cbDetailed'),'‹ '+t('Zurück zu ','Back to ')+label,'drill-back','cb-back cb-drill-back');$('cbDetailed').prepend(back);}
 }
}
function refresh(){
 refreshTriggers();
 if(!document.body.classList.contains('guideResults'))return;
 const r=window.latest?.results;if(!r)return;
 ruleView=directScenario?directScenario==='rules':window.roiSensitivityView?.()==='rules';
 const rule=ruleView?window.roiSensitivityRuleModel?.(r):null;
 updateHorizon(r,rule);
 if(!selected)return;
 $('cbTitle').textContent=title(selected);$('cbClose').setAttribute('aria-label',t('Details schließen','Close details'));left.setAttribute('aria-label',t('Ergebnisdetails','Result details'));
 $('cbHint').textContent=t('Beträge auswählen, um Berechnung und Eingaben zu öffnen.','Select amounts to open calculations and inputs.');
 if(!directScenario)compact(r,rule);
 if(modalKey){
  const panelKey=selected;selected=modalKey;
  $('cbDialogTitle').textContent=title(selected);$('cbDialogClose').setAttribute('aria-label',t('Dialog schließen','Close dialog'));
  // Resolve the heading from the selected measure even when the editor is visible.
  const measure=modalMeasure?.startsWith('time-')?timeMeasure(r,rule,modalMeasure):(rule?rule.ready:!r.errors?.length&&r.hasAI)?measureDetails(r,rule,modalMeasure):null;if(measure)$('cbDialogTitle').textContent=measure.label;
  modalLayout(r,rule);if(directScenario&&directScenario!=='both')$('cbDialogTitle').textContent+=(directScenario==='rules'?' · '+t('Regeln','Rules'):' · '+t('KI','AI'));selected=panelKey;
 }

}
document.addEventListener('click',e=>{
 if(!document.body.classList.contains('guideResults'))return;
 const direct=e.target.closest('[data-direct-drill]');
 if(direct&&window.roiSensitivityView?.()==='direct'){
  const routes={delta:['net','direct-delta'],net:['net','net-total'],roi:['roi','roi-total'],'monthly-net':['net','monthly-net'],payback:['net','payback'],minutes:['time','time-future'],'time-saved':['time','saved-percent'],total:['recurring','recurring-future'],labor:['labor','labor-future'],tech:['tech','tech-future'],setup:['setup','setup-total'],investment:['roi','investment']};
  const route=routes[direct.dataset.directDrill];if(!route)return;
  e.preventDefault();e.stopImmediatePropagation();
  directScenario=direct.dataset.directScenario;selected=route[0];
  direct.focus({preventScroll:true});openModal(route[0],true,route[1]);return;
 }
 const timeButton=e.target.closest('[data-cb-time]');
 if(timeButton){e.preventDefault();e.stopImmediatePropagation();openModal('time',true,timeButton.dataset.cbTime);return;}
 const b=e.target.closest('[data-cb-open]');
 if(b){e.preventDefault();e.stopImmediatePropagation();if(b.dataset.cbOpen==='all')openModal('all');else show(b.dataset.cbOpen);return;}
 const action=e.target.closest('[data-cb-action]');if(action&&dialog.contains(action)){
  const key=action.dataset.cbAction;
  if(key==='all-parameters'){openModal('all');return;}
  if(key==='edit-field'){editTarget=action.dataset.cbEdit;editReturn={view:modalView,taskId};modalView='parameters';refresh();const field=quick.querySelector('[data-qfield="'+CSS.escape(editTarget)+'"]')||$('cb-field-'+editTarget);editTarget=null;dialog.scrollTop=0;if(field&&field.getClientRects().length){field.focus({preventScroll:true});}else $('cbEditTitle').focus();return;}
  if(key==='drill-child'){modalTrail.push({key:modalKey,measure:modalMeasure,page:overviewPage,scenario:directScenario});if(action.dataset.cbChildScenario)directScenario=action.dataset.cbChildScenario;modalKey=action.dataset.cbChildKey;modalMeasure=action.dataset.cbChildMeasure;modalView='overview';overviewPage=0;paramPage=0;taskId=null;editReturn=null;lastFieldSignature='';}
  else if(key==='drill-back'){const prev=modalTrail.pop();if(prev){directScenario=prev.scenario??null;modalKey=prev.key;modalMeasure=prev.measure;overviewPage=prev.page;modalView='overview';paramPage=0;taskId=null;editReturn=null;lastFieldSignature='';}}
  else if(key==='edit-back'){modalView=editReturn?.view||'overview';taskId=editReturn?.taskId??taskId;editReturn=null;}
  else if(key==='task'){taskId=action.dataset.cbTask;modalView='task';}
  else if(key==='line'){detailLine=JSON.parse(action.dataset.cbLine);modalView='line';}
  else if(key==='overview'||key==='parameters'){modalView=key;editReturn=null;}
  else if(key==='overview-prev')overviewPage--;else if(key==='overview-next')overviewPage++;
  else if(key==='param-prev')paramPage--;else if(key==='param-next')paramPage++;
  refresh();dialog.scrollTop=0;const focusTarget=key.startsWith('param-')?$('cbEditTitle'):key.startsWith('overview-')?$('cbDetailed'):$('cbDialogTitle');focusTarget?.setAttribute('tabindex','-1');focusTarget?.focus({preventScroll:true});return;
 }
 const drill=e.target.closest('[data-cb-drill]');if(drill){openModal(drill.dataset.cbDrill,true,drill.dataset.cbMeasure||null);return;}
 if(e.target.closest('#cbDialogClose')){dialog.close();return;}
 if(e.target.closest('#cbClose')){close();return;}
 const target=e.target.closest('[data-cb-target]');
 if(target&&!e.target.closest('button,a,input,select,summary'))show(target.dataset.cbTarget);
},true);
left.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();if(explanation.querySelector('.cb-tip-active'))activeTip(null);else close();}});
dialog.addEventListener('input',e=>{
 const id=e.target.dataset.cbField,src=id&&$(id);if(!src)return;
 if(e.target.validity?.badInput||e.target.validity?.rangeUnderflow||e.target.validity?.rangeOverflow)return;
 if(src.type==='checkbox')src.checked=e.target.checked;else src.value=e.target.value;
 src.dispatchEvent(new Event('input',{bubbles:true}));src.dispatchEvent(new Event('change',{bubbles:true}));
});
const resultObserver=new MutationObserver(refresh);resultObserver.observe(result,{childList:true});
const quickObserver=new MutationObserver(()=>{if(modalKey&&modalView==='parameters'){const panelKey=selected;selected=modalKey;filterQuick();applyParameterPages();selected=panelKey;}});quickObserver.observe(quick,{childList:true});
new MutationObserver(()=>{if(!document.body.classList.contains('guideResults')&&selected)close(false);refreshTriggers();}).observe(document.body,{attributes:true,attributeFilter:['class']});
refresh();
})();
