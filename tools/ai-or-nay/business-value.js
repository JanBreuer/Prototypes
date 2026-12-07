/* Business Value: optional inputs, accessible charts, comparison of saved cases. */
(function(){
'use strict';
const M=window.BusinessValue;if(!M)return;
const $=id=>document.getElementById(id), t=(de,en)=>window.appLanguage==='en'?en:de;
const finite=Number.isFinite, fmt=(n,d=1)=>finite(n)?new Intl.NumberFormat(t('de-DE','en-GB'),{maximumFractionDigits:d}).format(n):'—';
const eur=n=>finite(n)?new Intl.NumberFormat(t('de-DE','en-GB'),{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n):'—';
const h=n=>finite(n)?fmt(n)+' h':'—', pct=n=>finite(n)?fmt(n)+' %':'—';
const node=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;};
const el=(tag,cls,...kids)=>{const e=node(tag,null,cls);e.append(...kids);return e;};
const button=(txt,fn,cls='')=>{const b=node('button',txt,cls);b.type='button';b.onclick=fn;return b;};
const field=(label,input)=>el('label','bv-field',node('span',label),input);
const select=(options,value,fn)=>{const e=node('select');for(const [v,label] of options){const o=node('option',label);o.value=v;e.append(o);}e.value=value;e.onchange=()=>fn(e.value);return e;};
const number=(value,fn,min=0,max=null,step='any')=>{const e=node('input');e.type='number';e.min=String(min);if(max!==null)e.max=String(max);e.step=step;e.value=value??'';e.onchange=()=>{if(!e.checkValidity()){e.reportValidity();return;}fn(e.value===''?null:Number(e.value));};return e;};
const check=(value,fn)=>{const e=node('input');e.type='checkbox';e.checked=!!value;e.onchange=()=>fn(e.checked);return e;};
const state=()=>window.businessValueState=M.normalize(window.businessValueState);
const mode=()=>window.roiSensitivityView?.()||'ai';
const role=()=>$('customerPersonaOpen')?.dataset.perspective||'management';
const named={ai:()=>t('KI vs. heute','AI vs. today'),rules:()=>t('Regeln vs. heute','Rules vs. today'),direct:()=>t('KI vs. Regeln','AI vs. rules')};
const dims=()=>M.dimensions.map(d=>[d[0],t(d[1],d[2])]);
const name=id=>{const c=M.categories.find(c=>c[0]===id);return c?t(c[2],c[3]):id;};
const impName=x=>({low:t('Niedrig','Low'),medium:t('Mittel','Medium'),high:t('Hoch','High')}[x]||'—');
const evidenceName=x=>({estimate:t('Schätzung','Estimate'),pilot:t('Pilotmessung','Pilot measurement'),measured:t('Gemessen','Measured')}[x]||'—');
let tab='finance', chart='dashboard', section, body, editing=null;
const result=()=>{const r=window.latest?.results;if(!r)return null;return M.evaluate(r,window.roiSensitivityRuleModel?.(r),state(),!!$('includeExtra')?.checked&&Number($('cashExtra')?.value)!==0);};
function change(fn){const s=state();fn(s);window.businessValueState=M.normalize(s);render();}
function card(label,value,detail){return el('div','bv-kpi',node('small',label),node('strong',value),node('small',detail));}
function grid(...items){return el('div','bv-grid',...items);}
function title(label,sub){return el('div','bv-heading',node('h3',label),node('p',sub));}
function block(...children){return el('section','bv-block',...children);}
function note(txt){return node('p',txt,'bv-note');}
function detail(label,...children){const d=el('details','bv-details',node('summary',label),...children);return d;}
const NS='http://www.w3.org/2000/svg';
function svg(tag,attrs={},txt){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(txt!=null)e.textContent=txt;return e;}
function plot(w,h,label){return svg('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':label,class:'bv-svg'});}
const palette=['#a4005b','#7750b0','#147b83','#b46d19','#53677a'];
function sankey(cap){
const labels=[t('Restaufwand','Remaining work'),t('Qualitätsaufwand','Quality effort'),t('Andere Aufgaben','Other tasks'),t('Finanziell genutzt','Financially used'),t('Freie Kapazität','Free capacity')];
const values=[cap.after,cap.quality,cap.other,cap.financial,cap.free],total=Math.max(cap.before,cap.final,1),p=plot(360,190,t('Arbeitszeitflüsse in Stunden pro Monat','Worktime flows in hours per month'));
const scale=95/total;const source=svg('rect',{x:12,y:14,width:9,height:scale*cap.before,rx:2,fill:'#53677a'});p.append(source);if(cap.deficit>0)p.append(svg('rect',{x:12,y:14+scale*cap.before,width:9,height:scale*cap.deficit,fill:'#a4005b'}));
let y=14,dest=14;values.forEach((v,i)=>{const w=scale*v;const path='M21 '+y+' C70 '+y+' 95 '+dest+' 135 '+dest+' L135 '+(dest+w)+' C95 '+(dest+w)+' 70 '+(y+w)+' 21 '+(y+w)+' Z';if(w>0)p.append(svg('path',{d:path,fill:palette[i],opacity:'.36'}),svg('rect',{x:135,y:dest,width:6,height:w,fill:palette[i],rx:1}));p.append(svg('text',{x:150,y:dest+w/2+4,fill:'currentColor','font-size':11},labels[i]+' · '+h(v)));y+=w;dest+=w+13;});
if(cap.deficit>0)p.append(svg('text',{x:12,y:184,fill:'#a4005b','font-size':11},t('Mehrbedarf: ','Additional demand: ')+h(cap.deficit)));
return p;
}
function scenarioSelector(label,key,s){const cfg=s[key];return block(title(label,t('Nur zusätzlicher Aufwand, der nicht bereits in den Restzeiten steckt.','Only additional effort not already included in remaining processing times.')),grid(
field(t('Qualitätsaufwand erfassen als','Quality effort input'),select([['percent',t('% des Bruttozeitgewinns','% of gross time saved')],['hours',t('Stunden pro Monat','Hours per month')]],cfg.mode,v=>change(x=>{x[key].mode=v;x[key].quality=0;}))),
field(cfg.mode==='hours'?t('Zusätzliche Stunden / Monat','Additional hours / month'):t('Qualitätsreinvestition (%)','Quality reinvestment (%)'),number(cfg.quality,v=>change(x=>x[key].quality=v??0),0,cfg.mode==='hours'?1e8:100)),
field(t('Andere Aufgaben (% der Restersparnis)','Other tasks (% of remaining savings)'),number(cfg.other,v=>change(x=>x[key].other=v??0),0,100))));}
function capacityPanel(data,s){
const out=el('div','bv-stack');const keys=mode()==='direct'?['ai','rules']:[mode()];
for(const k of keys){const c=data?.[k]?.capacity;if(c){out.append(block(title(named[k](),t('Kapazität in Stunden pro Monat','Capacity in hours per month')),grid(card(t('Bruttozeitgewinn','Gross time saved'),h(c.gross),t('Vor Reinvestition','Before reinvestment')),card(t('Reinvestierte Zeit','Reinvested time'),h(c.quality+c.other),t('Qualität + andere Aufgaben','Quality + other tasks')),card(t('Finanziell genutzt','Financially used'),h(c.financial),t('Anteil der verbleibenden Kapazität','Share of remaining capacity')),card(t('Freie Kapazität','Free capacity'),h(c.free),t('Nicht verplant / monetarisiert','Unallocated / not monetized'))),sankey(c),note(t('Nettozeitgewinn: ','Net time saved: ')+h(c.net)+'. '+t('Zusätzlicher Qualitätsaufwand: ','Additional quality effort: ')+h(c.quality)+'. '+t('Ist-Aufwand minus Restaufwand minus beide Reinvestitionen = Nettozeitgewinn.','Current effort minus remaining work minus both reinvestments = net time saved.'))));}
else out.append(note(t('Kapazitätsberechnung noch nicht verfügbar.','Capacity calculation not available yet.')));
out.append(scenarioSelector(named[k](),k,s));}
if(data?.ruleAssumed&&mode()!=='ai')out.append(note(t('Regel-Szenario verwendet teilweise vorläufige Annahmen.','Rules scenario uses provisional assumptions in part.')));
out.append(note(t('Der bestehende finanzielle Realisierungsgrad wird auf die nach Reinvestition verbleibende Zeit angewendet. Eine negative Nettoersparnis ist zusätzlicher Bedarf, keine freie Kapazität.','The existing financial realization factor applies to time remaining after reinvestment. Negative net savings are additional demand, not free capacity.')));
return out;}
function financialPanel(data){
const out=el('div','bv-stack');if(!data)return out;
const keys=mode()==='direct'?['ai','rules']:[mode()];
const vals=keys.map(k=>[k,data[k]?.financial]).filter(x=>x[1]);
if(!vals.some(x=>x[1].active))return out;
out.append(title(t('Bereinigter finanzieller Business Case','Adjusted financial business case'),t('Zusätzlich zur bisherigen ROI-Rechnung, mit Qualitätsaufwand, Reinvestitionen und bestätigten weiteren Nutzenpotenzialen.','In addition to the baseline ROI calculation, accounting for quality effort, reinvestment and confirmed additional benefits.')));
for(const [k,f] of vals){
out.append(block(title(named[k](),fmt(data.horizon)+' '+t('Monate','months')),grid(card(t('Bereinigter ROI','Adjusted ROI'),pct(f.roi),t('Ausgangswert: ','Baseline: ')+pct(f.baselineROI)),card(t('Bereinigter Nettonutzen','Adjusted net value'),eur(f.net),t('Ausgangswert: ','Baseline: ')+eur(f.baselineNet)),card(t('Bereinigter Payback','Adjusted payback'),finite(f.payback)?fmt(f.payback)+' '+t('Mon.','mo.'):'—','')),
detail(t('Berechnung und Annahmen','Calculation and assumptions'),note(t('Zusätzliche Qualität pro Monat (verteilte Ist-Rollenzeit): ','Additional quality per month (allocated baseline role time): ')+eur(f.qualityCost)+' · '+eur(f.rate)+'/h'),note(t('Finanzieller Arbeitszeitwert vorher → bereinigt: ','Financial labor value baseline → adjusted: ')+eur(f.oldLabor)+' → '+eur(f.realized)),note(t('Bestätigter weiterer Nutzen pro Monat: ','Confirmed additional value per month: ')+eur(f.extra)),note(t('Monatliche Korrektur: ','Monthly adjustment: ')+eur(f.correction)),note(eur(f.baselineNet)+' + '+eur(f.correction)+' × '+fmt(data.horizon)+' = '+eur(f.net)),note(t('ROI = bereinigter Nettonutzen / ursprüngliche Projektinvestition. Qualität reduziert den finanziellen Zeitwert; Mehrbedarf wird voll belastet.','ROI = adjusted net value / original project investment. Quality reduces the financial value of saved time; extra labor demand is charged in full.')))));}
if(mode()==='direct'&&vals.length===2)out.append(card(t('Zusätzlicher bereinigter Nettonutzen KI vs. Regeln','Additional adjusted AI net value vs. rules'),eur(data.ai.financial.net-data.rules.financial.net),''));
if(data.aiMoney.blocked)out.append(note(t('KPI-Monetarisierung deaktiviert, solange der bestehende finanzielle Zusatznutzen befüllt ist (Doppelzählungsschutz).','KPI monetization disabled while the existing additional financial benefit is populated (double-counting prevention).')));
out.append(note(t('Die folgenden ursprünglichen Kennzahlen und Sensitivitäten beziehen sich auf das Basismodell ohne diese Anpassungen.','The original KPIs and sensitivities below refer to the baseline model without these adjustments.')));
return out;}
function scoreLine(score,show){return grid(card(t('Business Impact','Business impact'),show&&finite(score.score)?fmt(score.score,0)+' / 100':'—',t('50 = keine Veränderung; 100 = Ziel erreicht','50 = no change; 100 = target met')),card(t('Bewertungsabdeckung','Assessment coverage'),score.scored+' / '+score.total,t('Mit normiertem Score / ausgewählt','With normalized score / selected')));}
function radar(series){
const p=plot(330,260,t('Radar: fünf Nutzendimensionen, 0 bis 100; fehlende Werte ohne Punkt','Radar: five benefit dimensions, 0 to 100; missing values have no point'));
const pt=(i,v)=>{const a=-Math.PI/2+i*Math.PI*2/5;return [165+v*80*Math.cos(a),118+v*80*Math.sin(a)];};
for(const scale of [.25,.5,.75,1])p.append(svg('polygon',{points:dims().map((_,i)=>pt(i,scale).join(',')).join(' '),fill:'none',stroke:'#cbbfcb'}));
dims().forEach((d,i)=>{const a=pt(i,1),b=pt(i,1.35);p.append(svg('line',{x1:165,y1:118,x2:a[0],y2:a[1],stroke:'#cbbfcb'}),svg('text',{x:b[0],y:b[1]+4,'font-size':10,'text-anchor':i===1||i===2?'start':i===3||i===4?'end':'middle',fill:'currentColor'},[t('Qualität','Quality'),t('Kunden','Customer'),t('Personal','People'),t('IT','IT'),t('Strategie','Strategy')][i]));});
series.forEach((s,j)=>{const v=s.dimensions.map(d=>d.score),color=palette[j%palette.length];if(v.every(finite))p.append(svg('polygon',{points:v.map((n,i)=>pt(i,n/100).join(',')).join(' '),stroke:color,fill:color,'fill-opacity':'.08','stroke-width':2}));v.forEach((n,i)=>{if(finite(n)){const [x,y]=pt(i,n/100);p.append(svg('circle',{cx:x,cy:y,r:4,fill:color},null));}});});
return p;}
function matrix(series){const p=plot(350,205,t('Impact-Matrix: Effekt 0–100, Wichtigkeit niedrig bis hoch','Impact matrix: effect 0–100, importance low to high'));
p.append(svg('rect',{x:50,y:15,width:280,height:145,fill:'#faf5f9',stroke:'#d6c6d3'}),svg('line',{x1:190,y1:15,x2:190,y2:160,stroke:'#bfb2bf','stroke-dasharray':'4 4'}));
for(const [i,l] of [t('Hoch','High'),t('Mittel','Medium'),t('Niedrig','Low')].entries())p.append(svg('text',{x:45,y:34+54*i,'font-size':10,'text-anchor':'end',fill:'currentColor'},l));
for(const [x,l] of [[50,'0'],[190,'50'],[330,'100']])p.append(svg('text',{x,y:177,'text-anchor':'middle','font-size':10,fill:'currentColor'},l));
p.append(svg('text',{x:190,y:195,'text-anchor':'middle','font-size':11,fill:'currentColor'},t('Normierter Effekt','Normalized effect')));
series.forEach((s,j)=>s.metrics.filter(m=>finite(m.score)).forEach(m=>{const c=svg('circle',{cx:50+2.8*m.score,cy:30+54*(3-M.weight(m.importance)),r:6,fill:palette[j%palette.length],stroke:'#fff','stroke-width':1});c.append(svg('title',{},s.label+': '+name(m.id)+' · '+fmt(m.score,0)));p.append(c);}));
return p;}
function table(headers,rows){const tab=node('table',null,'bv-table');const tr=node('tr');headers.forEach(x=>tr.append(node('th',x)));tab.append(el('thead','',tr));const b=node('tbody');rows.forEach(row=>{const r=node('tr');row.forEach((v,i)=>r.append(node(i===0?'th':'td',v)));b.append(r);});tab.append(b);return el('div','bv-scroll',tab);}
function metricText(m){if(!m||!finite(m.delta))return '—';const c=M.categories.find(x=>x[0]===m.id);if(!c)return '—';return fmt(m.from)+' → '+fmt(m.to)+' '+(m.mode==='qual'?'/5':c[4])+' ('+(m.delta>0?'+':'')+fmt(m.delta)+')';}
function orderMetrics(metrics){const priority={cfo:['technology','strategy','quality'],it:['technology','quality','strategy'],department:['quality','people','customer'],management:['strategy','customer','quality']}[role()]||[];return [...metrics].sort((a,b)=>(priority.includes(a.dimension)?priority.indexOf(a.dimension):9)-(priority.includes(b.dimension)?priority.indexOf(b.dimension):9)||M.weight(b.importance)-M.weight(a.importance));}
function editor(s,id){const c=M.categories.find(c=>c[0]===id),v=s.impact[id],isQual=v.mode==='qual';const write=(k,val)=>change(x=>x.impact[id][k]=val);
const form=block(title(name(id),t('Ist- und Zukunftswerte sind optional. Fehlende Werte bleiben unbekannt.','Current and future values are optional. Missing values remain unknown.')),
grid(field(t('Bewertung','Assessment'),select([['quant',t('Quantitativ','Quantitative')],['qual',t('Qualitativ (1–5)','Qualitative (1–5)')]],v.mode,x=>change(y=>Object.assign(y.impact[id],{mode:x,today:null,rules:null,ai:null,target:null,money:null,confirmed:false})))),
field(t('Wichtigkeit','Importance'),select(['low','medium','high'].map(x=>[x,impName(x)]),v.importance,x=>write('importance',x))),
field(t('Datengrundlage','Evidence'),select(['estimate','pilot','measured'].map(x=>[x,evidenceName(x)]),v.evidence,x=>write('evidence',x)))));
const n=(k,label)=>field(label,number(v[k],x=>write(k,x),isQual?1:0,isQual?5:['%','score 0–100'].includes(c[4])?100:null,isQual?1:'any'));
form.append(grid(n('today',t('Heute','Today')),n('rules',t('Mit Regeln','With rules')),n('ai',t('Mit KI','With AI')),...(isQual?[]:[n('target',t('Positiver Zielwert','Beneficial target'))])),note(isQual?t('1 = sehr schlecht, 5 = sehr gut; gleiche Skala für alle Szenarien.','1 = very poor, 5 = very good; same scale for all scenarios.'):t('Einheit: ','Unit: ')+c[4]+' · '+(c[5]>0?t('höher = besser','higher = better'):t('niedriger = besser','lower = better'))));
if(!isQual){if($('includeExtra')?.checked&&Number($('cashExtra')?.value)!==0)form.append(note(t('Bestehender finanzieller Zusatznutzen aktiv: KPI-Monetarisierung bleibt zur Vermeidung von Doppelzählungen ausgeschlossen.','Existing financial extra benefit is active: KPI monetization is excluded to avoid double counting.')));const memo=node('input');memo.type='text';memo.maxLength=200;memo.value=v.note;memo.onchange=()=>write('note',memo.value.replace(/[<>&"'\x60]/g,''));
form.append(detail(t('Optionale Monetarisierung','Optional monetization'),note(t('EUR je KPI-Einheit und Monat, inklusive Umrechnung von Jahreswerten oder Quoten. Beispiel: Fehlerquote × 10 Fälle je Prozentpunkt × 25 EUR = 250 EUR je Prozentpunkt/Monat.','EUR per KPI unit per month, including conversion of annual values or rates. Example: error rate × 10 cases per percentage point × EUR 25 = EUR 250 per percentage point/month.')),field(t('EUR pro Einheit / Monat','EUR per unit / month'),number(v.money,x=>write('money',x))),field(t('Berechnungsgrundlage (Pflicht zur Monetarisierung)','Calculation basis (required for monetization)'),memo),field(t('Keine Überschneidung mit Zeitwert, bestehenden Zusatznutzen oder anderen KPIs','No overlap with labor value, existing extra benefits or other KPIs'),check(v.confirmed,x=>write('confirmed',x)))));}
form.append(button(t('Fertig','Done'),()=>{editing=null;render();},'guideAccent'));return form;}
function impactPanel(data,s){const out=el('div','bv-stack'),sc=data?.impact?.[mode()]||M.impact(s,mode()==='direct'?'rules':'today',mode()==='rules'?'rules':'ai');
out.append(title(t('Business Impact','Business impact'),t('Nichtfinanzieller, gewichteter Zielerreichungsindex. Kein validierter Index, kein ROI.','Non-financial weighted target-attainment index. Not a validated index or ROI.')),field(t('Gesamtscore anzeigen','Show overall score'),check(s.showScore,v=>change(x=>x.showScore=v))),scoreLine(sc,s.showScore));
if(sc.metrics.length){const tabs=el('div','bv-tabs');for(const [id,label] of [['dashboard',t('KPIs','KPIs')],['radar','Radar'],['matrix',t('Impact-Matrix','Impact matrix')]]){const b=button(label,()=>{chart=id;render();});b.setAttribute('aria-pressed',String(chart===id));tabs.append(b);}out.append(tabs);
if(chart==='radar')out.append(radar([{...sc,label:named[mode()]()}]),table([t('Dimension','Dimension'),t('Score','Score'),t('Abdeckung','Coverage')],sc.dimensions.map(d=>[dims().find(x=>x[0]===d.id)[1],fmt(d.score,0),d.scored+'/'+d.total])));
else if(chart==='matrix')out.append(matrix([{...sc,label:named[mode()]()}]),table([t('KPI','KPI'),t('Wichtigkeit','Importance'),t('Score','Score')],sc.metrics.map(m=>[name(m.id),impName(m.importance),fmt(m.score,0)])));
else out.append(grid(...orderMetrics(sc.metrics).map(m=>{const b=button('',()=>{editing=m.id;render();},'bv-kpi bv-kpi-button');b.append(node('small',name(m.id)),node('strong',metricText(m)),node('small',impName(m.importance)+' · '+evidenceName(m.evidence)));return b;})));}
out.append(detail(t('Wie entsteht der Score?','How is the score calculated?'),note(t('Gewichte: niedrig 1, mittel 2, hoch 3. Quantitativ: 50 + 50 × gerichtete Veränderung / Abstand vom Ist zum positiven Ziel, begrenzt auf 0–100. Qualitativ: gleiche Formel mit maximaler Skalenänderung 4. Fehlende oder ungültige Werte werden nicht bewertet. Der Gesamtwert ist der gewichtete Mittelwert der bewertbaren KPIs; die Abdeckung wird ausgewiesen.','Weights: low 1, medium 2, high 3. Quantitative: 50 + 50 × directional change / distance from baseline to beneficial target, clipped to 0–100. Qualitative: same formula with maximum scale change 4. Missing or invalid values are unscored. Overall score is the weighted mean of scorable KPIs; coverage is shown.'))));
const catalog=block(title(t('20 Nutzenpotenziale auswählen','Select from 20 potential benefits'),t('Alle optional, nach fünf Dimensionen gruppiert.','All optional, grouped into five dimensions.')));
for(const [d,label] of dims()){catalog.append(node('h4',label));const g=el('div','bv-grid');for(const c of M.categories.filter(x=>x[1]===d)){const active=!!s.impact[c[0]],b=button((active?'✓ ':'＋ ')+name(c[0]),()=>{if(active){editing=c[0];render();}else{editing=c[0];change(x=>x.impact[c[0]]={});}},'bv-category');b.setAttribute('aria-pressed',String(active));const wrap=el('div','bv-category-wrap',b);if(active)wrap.append(button('×',()=>{editing=null;change(x=>delete x.impact[c[0]]);},'bv-remove'));wrap.lastChild.setAttribute('aria-label',active?t('Entfernen: ','Remove: ')+name(c[0]):name(c[0]));g.append(wrap);}catalog.append(g);}
if(editing&&s.impact[editing])out.append(editor(s,editing));out.append(catalog);return out;}
function render(){if(!document.body.classList.contains('guideResults')){if(section)section.hidden=true;return;}const lean=$('guideLeanResults');if(!lean)return;
if(!section){section=el('section','bv-root');section.id='businessValue';lean.before(section);}
section.hidden=false;const s=state(),data=result(),panel=lean.parentElement;panel.classList.toggle('bv-nonfinance',tab!=='finance');
const tabs=el('div','bv-tabs');for(const [key,label] of [['finance',t('Finanzen','Financial value')],['capacity',t('Kapazität','Capacity value')],['impact',t('Business Impact','Business impact')]]){const b=button(label,()=>{tab=key;editing=null;render();});b.dataset.bvTab=key;b.setAttribute('aria-pressed',String(tab===key));tabs.append(b);}
const openDetails=[...section.querySelectorAll('details[open] > summary')].map(e=>e.textContent);const priorFocus=document.activeElement,focusables=[...section.querySelectorAll('input,select')],focusIndex=focusables.indexOf(priorFocus);section.replaceChildren(tabs,tab==='capacity'?capacityPanel(data,s):tab==='impact'?impactPanel(data,s):financialPanel(data));for(const d of section.querySelectorAll('details'))if(openDetails.includes(d.querySelector('summary')?.textContent))d.open=true;if(focusIndex>=0){const next=section.querySelectorAll('input,select')[focusIndex];if(next&&next.tagName===priorFocus.tagName&&next.type===priorFocus.type)next.focus({preventScroll:true});}
}
window.businessValueSummary=function(){const d=result();if(!d)return null;const keep=x=>x?{capacity:x.capacity,financial:x.financial}:null;return {version:1,horizon:d.horizon,ai:keep(d.ai),rules:keep(d.rules),ruleAssumed:d.ruleAssumed,impact:d.impact,showScore:d.showScore};};
window.businessValueReset=function(){window.businessValueState=M.normalize(null);tab='finance';editing=null;};
function comparable(series){const sig=s=>JSON.stringify(s.metrics.filter(m=>finite(m.score)).map(m=>[m.id,m.mode,m.importance]).sort((a,b)=>a[0].localeCompare(b[0])));return series.length>1&&series.every(s=>sig(s)===sig(series[0])&&s.scored>0);}
window.businessValueLibrary=function(host,items){if(!items.length)return;const selected=new Set(items.slice(0,3).map(c=>c.id)),wrap=block(title(t('Use Cases vergleichen','Compare use cases'),t('Bis zu fünf Fälle aus dieser gefilterten Seite. Fehlende Werte werden nicht geschätzt.','Up to five cases from this filtered page. Missing values are not estimated.')));wrap.id='businessValuePortfolio';const picks=el('div','bv-grid'),view=node('div');let kind='dashboard',compare='ai';
for(const c of items){const cb=check(selected.has(c.id),v=>{if(v&&selected.size>=5){cb.checked=false;return;}if(v)selected.add(c.id);else selected.delete(c.id);draw();});picks.append(field(String(c.title),cb));}
wrap.append(picks,grid(field(t('Vergleich','Comparison'),select([['ai',named.ai()],['rules',named.rules()],['direct',named.direct()]],compare,v=>{compare=v;draw();})),field(t('Visualisierung','Visualization'),select([['dashboard',t('KPI Dashboard','KPI dashboard')],['radar','Radar'],['matrix',t('Impact-Matrix','Impact matrix')]],kind,v=>{kind=v;draw();}))),view);
function draw(){const cases=items.filter(c=>selected.has(c.id)),series=cases.map((c,i)=>({...c.summary?.businessValue?.impact?.[compare],label:String(c.title),caseId:c.id,color:palette[i]})).filter(s=>Array.isArray(s.metrics)&&Array.isArray(s.dimensions));
view.replaceChildren();if(!cases.length){view.append(note(t('Wähle Use Cases aus.','Select use cases.')));return;}
const cdata=c=>c.summary?.businessValue;const fin=c=>compare==='direct'?null:cdata(c)?.[compare]?.financial;
view.append(table([t('Use Case','Use case'),t('ROI bereinigt','Adjusted ROI'),t('Nettonutzen / Monat','Net value / month'),t('Freie h / Monat','Free h / month'),t('Impact (Abdeckung)','Impact (coverage)')],cases.map(c=>{const d=cdata(c),f=fin(c),s=d?.impact?.[compare],delta=compare==='direct'&&finite(d?.ai?.financial?.monthNet)&&finite(d?.rules?.financial?.monthNet)?d.ai.financial.monthNet-d.rules.financial.monthNet:null;return [String(c.title),pct(f?.roi??(compare==='ai'?c.summary?.roi:null)),eur(compare==='direct'?delta:f?.monthNet),compare==='direct'?'—':h(d?.[compare]?.capacity?.free),s?((d.showScore!==false?fmt(s.score,0):'—')+' ('+s.scored+'/'+s.total+')'):'—'];})));
view.append(note(t('Monatlicher Nettovorteil vor einmaligen Einführungskosten. ROI bezieht sich auf den jeweiligen Zeitraum; bei Altfällen ursprünglicher ROI. Keine Rangliste.','Monthly net value before one-time setup. ROI refers to each case’s own horizon; legacy cases show baseline ROI. Not a ranking.')));
if(series.length>1&&!comparable(series))view.append(note(t('Unterschiedliche bewertete KPIs, Methoden oder Gewichte: Scores sind nicht direkt vergleichbar. Auch gleiche KPI-Auswahl bedeutet keine objektive Rangfolge, da Zielwerte variieren können.','Different assessed KPIs, methods or weights: scores are not directly comparable. Even matching KPI selections do not imply an objective ranking because targets may vary.')));
if(kind==='radar'&&series.length)view.append(radar(series));
if(kind==='matrix'&&series.length)view.append(matrix(series));
if(kind!=='dashboard'&&series.length){view.append(el('div','bv-legend',...series.map((s,i)=>{const sw=node('span','●');sw.style.color=palette[i];return el('span','',sw,node('span',s.label));})));}
const ids=M.categories.filter(c=>series.some(s=>s.metrics.some(m=>m.id===c[0]))).map(c=>c[0]);if(ids.length)view.append(table([t('KPI','KPI'),...cases.map(c=>String(c.title))],ids.map(id=>[name(id),...cases.map(c=>{const s=series.find(s=>s.caseId===c.id),m=s?.metrics.find(x=>x.id===id);return metricText(m)+(finite(m?.score)?' · '+fmt(m.score,0)+'/100':'');})])));
}
host.before(wrap);draw();};
const old=calculate;calculate=function(){old.apply(this,arguments);render();};
document.addEventListener('click',e=>{if(e.target.closest('#guideDE,#guideEN,[data-customer-role],#compareToday,#compareRules,#compareDirect'))queueMicrotask(render);});
const observer=new MutationObserver(render);observer.observe(document.body,{attributes:true,attributeFilter:['class']});
render();
})();
