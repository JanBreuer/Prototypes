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
let tab='finance', section, editing=null, lastRole=null, editDialog=null, editKind=null, listDimension=null;
// KPI monetization is temporarily disabled in the application; preserve historical input data.
const result=()=>{const r=window.latest?.results;if(!r)return null;const v=M.normalize(state());for(const k of Object.keys(v.impact))v.impact[k].confirmed=false;return M.evaluate(r,window.roiSensitivityRuleModel?.(r),v,!!$('includeExtra')?.checked&&Number($('cashExtra')?.value)!==0);};
function change(fn){const s=state();fn(s);window.businessValueState=M.normalize(s);render();}
function card(label,value,detail){return el('div','bv-kpi',node('small',label),node('strong',value),node('small',detail));}
function grid(...items){return el('div','bv-grid',...items);}
function title(label,sub){return el('div','bv-heading',node('h3',label),node('p',sub));}
function block(...children){return el('section','bv-block',...children);}
function note(txt){return node('p',txt,'bv-note');}
function detail(label,...children){return el('div','bv-details',node('h4',label),...children);}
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
field(t('Qualitätsaufwand erfassen als','Quality effort input'),select([['percent',t('% des Bruttozeitgewinns','% of gross time saved')],['hours',t('Stunden pro Monat','Hours per month')]],cfg.mode,v=>{change(x=>{x[key].mode=v;x[key].quality=0;});drawEditor();})),
field(cfg.mode==='hours'?t('Zusätzliche Stunden / Monat','Additional hours / month'):t('Qualitätsreinvestition (%)','Quality reinvestment (%)'),number(cfg.quality,v=>change(x=>x[key].quality=v??0),0,cfg.mode==='hours'?1e8:100)),
field(t('Andere Aufgaben (% der Restersparnis)','Other tasks (% of remaining savings)'),number(cfg.other,v=>change(x=>x[key].other=v??0),0,100))));}
function capacityPanel(data,s){
const out=el('div','bv-stack');const keys=mode()==='direct'?['ai','rules']:[mode()];
for(const k of keys){const c=data?.[k]?.capacity;if(c){out.append(block(title(named[k](),t('Kapazität in Stunden pro Monat','Capacity in hours per month')),grid(card(t('Bruttozeitgewinn','Gross time saved'),h(c.gross),t('Vor Reinvestition','Before reinvestment')),card(t('Reinvestierte Zeit','Reinvested time'),h(c.quality+c.other),t('Qualität + andere Aufgaben','Quality + other tasks')),card(t('Finanziell genutzt','Financially used'),h(c.financial),t('Anteil der verbleibenden Kapazität','Share of remaining capacity')),card(t('Freie Kapazität','Free capacity'),h(c.free),t('Nicht verplant / monetarisiert','Unallocated / not monetized'))),sankey(c),note(t('Nettozeitgewinn: ','Net time saved: ')+h(c.net)+'. '+t('Zusätzlicher Qualitätsaufwand: ','Additional quality effort: ')+h(c.quality)+'. '+t('Ist-Aufwand minus Restaufwand minus beide Reinvestitionen = Nettozeitgewinn.','Current effort minus remaining work minus both reinvestments = net time saved.'))));}
else out.append(note(t('Kapazitätsberechnung noch nicht verfügbar.','Capacity calculation not available yet.')));
out.append(button(t('Kapazitätsannahmen bearbeiten','Edit capacity assumptions'),()=>openEditor('capacity',k),'bv-edit-action'));}
if(data?.ruleAssumed&&mode()!=='ai')out.append(note(t('Regel-Szenario verwendet teilweise vorläufige Annahmen.','Rules scenario uses provisional assumptions in part.')));
out.append(note(t('Der bestehende finanzielle Realisierungsgrad wird auf die nach Reinvestition verbleibende Zeit angewendet. Eine negative Nettoersparnis ist zusätzlicher Bedarf, keine freie Kapazität.','The existing financial realization factor applies to time remaining after reinvestment. Negative net savings are additional demand, not free capacity.')));
return out;}
function financialPanel(data){
const out=el('div','bv-stack');if(!data)return out;
const keys=mode()==='direct'?['ai','rules']:[mode()];
const vals=keys.map(k=>[k,data[k]?.financial]).filter(x=>x[1]);
if(!vals.some(x=>x[1].active))return out;
out.append(title(t('Bereinigter finanzieller Business Case','Adjusted financial business case'),t('Zusätzlich zur bisherigen ROI-Rechnung, mit Qualitätsaufwand und Reinvestitionen.','In addition to the baseline ROI calculation, accounting for quality effort and reinvestment.')));
for(const [k,f] of vals){
out.append(block(title(named[k](),fmt(data.horizon)+' '+t('Monate','months')),grid(card(t('Bereinigter ROI','Adjusted ROI'),pct(f.roi),t('Ausgangswert: ','Baseline: ')+pct(f.baselineROI)),card(t('Bereinigter Nettonutzen','Adjusted net value'),eur(f.net),t('Ausgangswert: ','Baseline: ')+eur(f.baselineNet)),card(t('Bereinigter Payback','Adjusted payback'),finite(f.payback)?fmt(f.payback)+' '+t('Mon.','mo.'):'—','')),
detail(t('Berechnung und Annahmen','Calculation and assumptions'),note(t('Zusätzliche Qualität pro Monat (verteilte Ist-Rollenzeit): ','Additional quality per month (allocated baseline role time): ')+eur(f.qualityCost)+' · '+eur(f.rate)+'/h'),note(t('Finanzieller Arbeitszeitwert vorher → bereinigt: ','Financial labor value baseline → adjusted: ')+eur(f.oldLabor)+' → '+eur(f.realized)),note(t('Monatliche Korrektur: ','Monthly adjustment: ')+eur(f.correction)),note(eur(f.baselineNet)+' + '+eur(f.correction)+' × '+fmt(data.horizon)+' = '+eur(f.net)),note(t('ROI = bereinigter Nettonutzen / ursprüngliche Projektinvestition. Qualität reduziert den finanziellen Zeitwert; Mehrbedarf wird voll belastet.','ROI = adjusted net value / original project investment. Quality reduces the financial value of saved time; extra labor demand is charged in full.')))));}
if(mode()==='direct'&&vals.length===2)out.append(card(t('Zusätzlicher bereinigter Nettonutzen KI vs. Regeln','Additional adjusted AI net value vs. rules'),eur(data.ai.financial.net-data.rules.financial.net),''));
if(Object.values(state().impact).some(v=>v.confirmed&&finite(v.money)))out.append(note(t('Frühere KPI-Monetarisierungsangaben bleiben gespeichert, werden aber derzeit nicht eingerechnet.','Previous KPI monetization inputs are retained but are currently excluded from calculation.')));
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
const kpiQuestions={
  "quality": [
    "Wie gut erfüllt das Ergebnis die festgelegten Qualitätskriterien (0 = keines, 100 = alle vollständig erfüllt)?",
    "How well does the output meet predefined quality criteria (0 = none, 100 = all fully met)?",
    "Wie bewertest du die Qualität der Ergebnisse anhand derselben Kriterien?",
    "How do you rate output quality using the same criteria?"
  ],
  "errors": [
    "Bei wie viel Prozent aller bearbeiteten Fälle tritt mindestens ein fachlicher oder formaler Fehler auf?",
    "What percentage of processed cases contains at least one substantive or formal error?",
    "Wie zufriedenstellend ist die Fehlerfreiheit der bearbeiteten Fälle?",
    "How satisfactory is the error-free performance of processed cases?"
  ],
  "standard": [
    "Wie viel Prozent aller bearbeiteten Fälle folgen vollständig einem definierten, einheitlichen Prozessstandard?",
    "What percentage of processed cases fully follows a defined, consistent process standard?",
    "Wie einheitlich wird der definierte Prozessstandard eingehalten?",
    "How consistently is the defined process standard followed?"
  ],
  "speed": [
    "Wie viele Stunden vergehen durchschnittlich vom Eingang eines Falls bis zu seinem Abschluss, einschließlich Wartezeiten?",
    "How many hours on average elapse from case receipt to completion, including waiting time?",
    "Wie zufriedenstellend ist die gesamte Durchlaufzeit einschließlich Wartezeiten?",
    "How satisfactory is total lead time, including waiting time?"
  ],
  "csat": [
    "Wie zufrieden sind die Empfänger des Ergebnisses laut vergleichbarer Befragung auf einer Skala von 0 bis 100 Punkten?",
    "How satisfied are recipients of the output on a comparable survey scale from 0 to 100 points?",
    "Wie zufrieden sind die internen oder externen Empfänger mit dem Ergebnis?",
    "How satisfied are internal or external recipients with the output?"
  ],
  "response": [
    "Wie viele Minuten vergehen durchschnittlich vom Eingang einer Anfrage bis zur ersten fachlich hilfreichen Antwort?",
    "How many minutes on average elapse from a request to the first useful response?",
    "Wie zufriedenstellend ist die Zeit bis zur ersten hilfreichen Antwort?",
    "How satisfactory is the time to the first useful response?"
  ],
  "personal": [
    "Bei wie viel Prozent der relevanten Fälle wird das Ergebnis an den individuellen Bedarf des Empfängers angepasst?",
    "In what percentage of relevant cases is the output tailored to the recipient’s needs?",
    "Wie gut werden die Ergebnisse an individuelle Bedürfnisse angepasst?",
    "How well are outputs tailored to individual needs?"
  ],
  "access": [
    "Wie viele Stunden pro Woche ist der Prozess bzw. sein Service tatsächlich für Anfragen nutzbar (maximal 168 Stunden)?",
    "How many hours per week is the service actually available to handle requests (maximum 168 hours)?",
    "Wie gut ist der Prozess oder Service bei Bedarf erreichbar?",
    "How available is the service when needed?"
  ],
  "satisfaction": [
    "Wie zufrieden sind die beteiligten Mitarbeitenden laut vergleichbarer Befragung auf einer Skala von 0 bis 100 Punkten?",
    "How satisfied are participating employees on a comparable survey scale from 0 to 100 points?",
    "Wie zufrieden sind die am Prozess beteiligten Mitarbeitenden mit ihrer Arbeit?",
    "How satisfied are participating employees with their work?"
  ],
  "workload": [
    "Wie hoch ist die wahrgenommene Arbeitsbelastung im Prozess (0 = keine Belastung, 100 = maximal vorstellbare Belastung)?",
    "How high is perceived workload (0 = none, 100 = maximum conceivable workload)?",
    "Wie gut ist die Arbeitsbelastung im Prozess bewältigbar?",
    "How manageable is the workload?"
  ],
  "knowledge": [
    "Wie viele Minuten benötigen Mitarbeitende durchschnittlich, um eine benötigte, verlässliche Information zu finden?",
    "How many minutes on average do employees need to find required, reliable information?",
    "Wie einfach finden Mitarbeitende benötigte, verlässliche Informationen?",
    "How easily do employees find required, reliable information?"
  ],
  "skills": [
    "Wie gut beherrschen die Mitarbeitenden die erforderlichen Kompetenzen (0 = keine, 100 = alle vollständig beherrscht)?",
    "How well do employees master required skills (0 = none, 100 = full mastery)?",
    "Wie gut beherrschen Mitarbeitende die für diesen Prozess benötigten Kompetenzen?",
    "How well do employees master the skills required for this process?"
  ],
  "compliance": [
    "Wie viele Verstöße gegen geltende rechtliche oder interne Vorgaben werden im Prozess pro Jahr erwartet bzw. festgestellt?",
    "How many violations of applicable legal or internal requirements are expected or observed per year?",
    "Wie zuverlässig hält der Prozess die geltenden rechtlichen und internen Vorgaben ein?",
    "How reliably does the process comply with applicable requirements?"
  ],
  "risk": [
    "Wie viele relevante Risikoereignisse (z. B. Sicherheits- oder Prozessvorfälle) werden pro Jahr erwartet bzw. festgestellt?",
    "How many relevant risk events (e.g. security or process incidents) are expected or observed per year?",
    "Wie gut werden relevante Risiken des Prozesses beherrscht?",
    "How well are relevant process risks controlled?"
  ],
  "scale": [
    "Wie viele Fälle pro Monat kann der Prozess mit den angenommenen Ressourcen bei unverändertem Qualitätsstandard bewältigen?",
    "How many cases per month can the process handle with assumed resources at the same quality standard?",
    "Wie gut kann der Prozess ein höheres Fallvolumen ohne Qualitätsverlust bewältigen?",
    "How well can the process handle higher case volumes without loss of quality?"
  ],
  "resilience": [
    "Wie viele Stunden pro Jahr fällt der betrachtete Prozess oder Service voraussichtlich ungeplant aus?",
    "How many hours per year is the service expected to be unavailable due to unplanned outages?",
    "Wie zuverlässig bleibt der Service bei Störungen verfügbar?",
    "How reliably does the service remain available during disruptions?"
  ],
  "innovation": [
    "Wie viele neue, fachlich validierte Lösungsansätze oder Prozessverbesserungen werden im betrachteten Bereich pro Jahr umgesetzt?",
    "How many validated new solutions or process improvements are implemented annually in this area?",
    "Wie gut ermöglicht der Prozess die Umsetzung neuer Lösungsansätze?",
    "How well does the process enable implementation of new solutions?"
  ],
  "decisions": [
    "Wie viel Prozent der Entscheidungen erfüllen vorab definierte fachliche Kriterien bei nachträglicher Prüfung?",
    "What percentage of decisions meets predefined professional criteria when reviewed retrospectively?",
    "Wie gut erfüllen die Entscheidungen die festgelegten fachlichen Kriterien?",
    "How well do decisions meet established professional criteria?"
  ],
  "market": [
    "Wie viele Kalendertage vergehen durchschnittlich von der freigegebenen Idee bis zur produktiven Bereitstellung oder Markteinführung?",
    "How many calendar days on average elapse from approved idea to production release or market launch?",
    "Wie zufriedenstellend ist die Zeit von der freigegebenen Idee bis zur produktiven Bereitstellung?",
    "How satisfactory is the time from approved idea to production release?"
  ],
  "sustain": [
    "Wie viele Kilogramm CO₂-Äquivalente verursacht der Prozess pro Monat bei gleicher Systemgrenze und vergleichbarem Fallvolumen?",
    "How many kilograms of CO₂ equivalent does the process generate per month using the same system boundary and comparable case volume?",
    "Wie gut schneidet der Prozess hinsichtlich seiner Emissionen bei gleicher Systemgrenze ab?",
    "How well does the process perform regarding emissions using the same system boundary?"
  ]
};
function kpiQuestion(id,qual){const q=kpiQuestions[id];return q?t(q[qual?2:0],q[qual?3:1]):name(id);}
function editor(s,id){const c=M.categories.find(c=>c[0]===id),v=s.impact[id],isQual=v.mode==='qual';const write=(k,val)=>change(x=>x.impact[id][k]=val);
const form=block(node('p',kpiQuestion(id,isQual),'bv-kpi-question'),
grid(field(t('Bewertung','Assessment'),select([['quant',t('Quantitativ','Quantitative')],['qual',t('Qualitativ (1–5)','Qualitative (1–5)')]],v.mode,x=>{change(y=>Object.assign(y.impact[id],{mode:x,today:null,rules:null,ai:null,target:null,money:null,confirmed:false}));drawEditor();})),
field(t('Wichtigkeit','Importance'),select(['low','medium','high'].map(x=>[x,impName(x)]),v.importance,x=>write('importance',x))),
field(t('Datengrundlage','Evidence'),select(['estimate','pilot','measured'].map(x=>[x,evidenceName(x)]),v.evidence,x=>write('evidence',x)))));
const n=(k,label)=>field(label,number(v[k],x=>write(k,x),isQual?1:0,isQual?5:['%','score 0–100'].includes(c[4])?100:null,isQual?1:'any'));
form.append(grid(n('today',t('Heute','Today')),n('rules',t('Mit Regeln','With rules')),n('ai',t('Mit KI','With AI')),...(isQual?[]:[n('target',t('Angestrebter Zielwert','Desired target'))])),note(isQual?t('1 = sehr schlecht, 5 = sehr gut.','1 = very poor, 5 = very good.'):t('Einheit: ','Unit: ')+localizedUnit({id,mode:v.mode})+' · '+(c[5]>0?t('höher = besser','higher = better'):t('niedriger = besser','lower = better'))+'. '+t('Der Zielwert muss gegenüber Heute eine Verbesserung sein.','The target must improve on today.')),note(t('Für alle drei Szenarien dieselbe Bezugsgröße und Bewertungsmethode verwenden. Unbekannte Werte leer lassen.','Use the same reference population and assessment method in all three scenarios. Leave unknown values blank.')));
return form;}

const navByRole={management:['finance','impact','strategy','capacity','matrix'],cfo:['finance','capacity','impact','strategy','matrix'],it:['technology','quality','finance','matrix','capacity'],department:['capacity','quality','people','customer','impact','finance']};
const labels={finance:()=>t('Finanzen','Financial value'),capacity:()=>t('Kapazität','Capacity value'),impact:()=>t('Business Impact','Business impact'),radar:()=>t('Radar','Radar'),matrix:()=>t('Impact-Matrix','Impact matrix'),quality:()=>t('Qualität','Quality'),customer:()=>t('Kunden','Customer'),people:()=>t('Personal','People'),technology:()=>t('IT & Betrieb','IT & operations'),strategy:()=>t('Strategie','Strategy')};
const iconPaths={finance:'M3 19V5m0 14h18M7 15l4-4 3 2 6-7m-5 0h5v5',capacity:'M12 3v9l6 3M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',impact:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',radar:'M12 2l10 7-4 12H6L2 9zM12 7l5 4-2 6H9l-2-6zM12 2v5M22 9l-5 2M18 21l-3-4M6 21l3-4M2 9l5 2',matrix:'M3 3h18v18H3zM12 3v18M3 12h18M6 7h3m6 10h3',quality:'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8 12l3 3 5-6',customer:'M4 20v-3a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v3M12 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',people:'M3 21v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM17 14a4 4 0 0 1 4 4v3M16 3a4 4 0 0 1 0 7',technology:'M3 4h18v13H3zM8 21h8m-4-4v4M7 8h4m-4 4h9',strategy:'M12 21V3m0 1h8l-3 4 3 4h-8M12 7H4l3 4-3 4h8'};
function navIcon(key){const i=svg('svg',{viewBox:'0 0 24 24',width:22,height:22,fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'});i.append(svg('path',{d:iconPaths[key]}));return i;}
function roleTabs(){return navByRole[role()]||navByRole.management;}
function roleMetrics(sc){const wanted={cfo:['technology','strategy','quality'],it:['technology','quality'],department:['quality','people','customer'],management:null}[role()];return wanted?sc.metrics.filter(m=>wanted.includes(m.dimension)):sc.metrics;}
function catalog(s){const out=block(title(t('Nutzenpotenziale auswählen','Select potential benefits'),t('Alle 20 Kennzahlen bleiben unabhängig von der Persona bearbeitbar.','All 20 metrics remain editable regardless of persona.')));
for(const [d,label] of dims()){out.append(node('h4',label));const g=el('div','bv-grid');for(const c of M.categories.filter(x=>x[1]===d)){const active=!!s.impact[c[0]],b=button((active?'✓ ':'＋ ')+name(c[0]),()=>{if(!active)change(x=>x.impact[c[0]]={});openEditor('metric',c[0]);},'bv-category');b.setAttribute('aria-pressed',String(active));const wrap=el('div','bv-category-wrap',b);if(active){const rm=button('×',()=>{change(x=>delete x.impact[c[0]]);drawEditor();},'bv-remove');rm.setAttribute('aria-label',t('Entfernen: ','Remove: ')+name(c[0]));wrap.append(rm);}g.append(wrap);}out.append(g);}return out;}
function drawEditor(){if(!editDialog)return;const s=state();const heading=node('h2',editKind==='capacity'?t('Kapazitätsannahmen','Capacity assumptions'):editKind==='metric'?name(editing):editKind==='list'?t('Kennzahlen im Detail','Metric details'):t('Business-Impact-Eingaben','Business impact inputs'));heading.id='bvEditTitle';
const close=button('×',()=>editDialog.close(),'bv-dialog-close');close.setAttribute('aria-label',t('Schließen','Close'));
let content;if(editKind==='capacity')content=scenarioSelector(named[editing](),editing,s);else if(editKind==='metric'&&s.impact[editing])content=editor(s,editing);else if(editKind==='list')content=metricList(s,listDimension);else content=el('div','bv-stack',field(t('Gesamtscore anzeigen','Show overall score'),check(s.showScore,v=>change(x=>x.showScore=v))),catalog(s));
const actions=el('div','bv-dialog-actions');if(editKind==='metric')actions.append(button(t('← Zur KPI-Liste','← Back to metrics'),()=>openEditor('list')));if(editKind==='list')actions.append(button(t('KPIs auswählen','Select KPIs'),()=>openEditor('catalog')));actions.append(button(t('Fertig','Done'),()=>editDialog.close(),'guideAccent'));
editDialog.replaceChildren(el('div','bv-dialog-head',heading,close),content,actions);}
function openEditor(kind,id=null){if(!editDialog){editDialog=node('dialog',null,'bv-edit-dialog');editDialog.id='bvEditDialog';editDialog.setAttribute('aria-labelledby','bvEditTitle');document.body.append(editDialog);editDialog.addEventListener('close',()=>{editing=null;editKind=null;});}editing=id;editKind=kind;drawEditor();if(!editDialog.open)editDialog.showModal();}

function localizedUnit(m){if(m.mode==='qual')return '/5';const c=M.categories.find(x=>x[0]===m.id);const u=c?.[4]||'';return ({'score 0–100':t('Punkte','points'),'count/year':t('pro Jahr','per year'),'count/month':t('pro Monat','per month'),'h/week':t('h/Woche','h/week'),'h/year':t('h/Jahr','h/year'),'days':t('Tage','days'),'kg CO₂e/month':t('kg CO₂e/Monat','kg CO₂e/month')})[u]||u;}
function pencil(){const i=svg('svg',{viewBox:'0 0 24 24',width:18,height:18,fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'});i.append(svg('path',{d:'M12 20H4v-4L16 4l4 4-12 12M14 6l4 4'}));return i;}
function currentImpact(s,data=result()){return data?.impact?.[mode()]||M.impact(s,mode()==='direct'?'rules':'today',mode()==='rules'?'rules':'ai');}
function metricList(s,dimension){const sc=currentImpact(s),metrics=dimension?sc.metrics.filter(m=>m.dimension===dimension):roleMetrics(sc);const out=el('div','bv-metric-list');out.append(note(named[mode()]()));if(!metrics.length)out.append(note(t('Keine Kennzahlen ausgewählt.','No metrics selected.')));
for(const m of orderMetrics(metrics)){const c=M.categories.find(x=>x[0]===m.id),sign=m.mode==='qual'?1:c[5],direction=finite(m.delta)?Math.sign(m.delta*sign):0;const changeLabel=finite(m.delta)?(m.delta>0?'+':'')+fmt(m.delta):'—';
const edit=button('',()=>openEditor('metric',m.id),'bv-pencil');edit.append(pencil());edit.setAttribute('aria-label',name(m.id)+' · '+t('Bearbeiten','Edit'));edit.title=edit.getAttribute('aria-label');
const desc=el('div','bv-metric-desc',node('strong',name(m.id)),node('small',impName(m.importance)+' · '+evidenceName(m.evidence)));
const value=el('div','bv-metric-value',node('strong',fmt(m.from)+' → '+fmt(m.to)),node('small',localizedUnit(m)));
const delta=el('div','bv-metric-delta '+(direction>0?'bv-up':direction<0?'bv-down':''),node('strong',changeLabel),node('small',t('Änderung','Change')));
out.append(el('div','bv-metric-row',desc,value,delta,edit));}
return out;}
function showMetricList(d=null){listDimension=d;openEditor('list');}
function impactPanel(data,s){const out=el('div','bv-stack'),sc=currentImpact(s,data),isDim=dims().some(d=>d[0]===tab),metrics=isDim?sc.metrics.filter(m=>m.dimension===tab):roleMetrics(sc);
out.append(title(labels[tab](),t('Nichtfinanzieller Zielerreichungsindex über alle ausgewählten und bewertbaren KPIs.','Non-financial target-attainment index across all selected, scorable metrics.')),button(t('Kennzahlen ansehen & bearbeiten','View & edit metrics'),()=>showMetricList(isDim?tab:null),'bv-edit-action'));
if(!isDim)out.append(scoreLine(sc,s.showScore));
if(tab==='impact'||tab==='radar'){
out.append(radar([{...sc,label:named[mode()]()}]));
const summary=el('div','bv-dim-list');
for(const d of sc.dimensions){const label=dims().find(x=>x[0]===d.id)[1],row=button('',()=>showMetricList(d.id),'bv-dim-row');row.append(node('span',label),node('strong',fmt(d.score,0)+' / 100'),node('small',d.scored+'/'+d.total),node('span','›'));summary.append(row);}out.append(summary);
}else if(tab==='matrix')out.append(matrix([{...sc,metrics,label:named[mode()]()}]),table([t('KPI','KPI'),t('Wichtigkeit','Importance'),t('Score','Score')],metrics.map(m=>[name(m.id),impName(m.importance),fmt(m.score,0)])));
else if(isDim){const d=sc.dimensions.find(x=>x.id===tab);if(d)out.append(grid(card(t('Dimensionsscore','Dimension score'),fmt(d.score,0)+' / 100',t('Bewertungsabdeckung','Assessment coverage')+': '+d.scored+'/'+d.total)));out.append(note(t('Öffne die KPI-Liste für Einzelwerte und gezielte Bearbeitung.','Open the metric list for individual values and targeted editing.')));}
out.append(note(t('Gewichte: niedrig 1, mittel 2, hoch 3. 50 = keine Veränderung; 100 = Ziel erreicht. Fehlende oder ungültige Werte werden nicht bewertet. Kein validierter Index, kein ROI.','Weights: low 1, medium 2, high 3. 50 = no change; 100 = target met. Missing or invalid values are unscored. Not a validated index or ROI.')));return out;}
function setupHorizon(){const slider=$('cbHorizon'),bar=$('cbHorizonBar');if(!slider||!bar||$('bvHorizonOpen'))return;const ticks=bar.querySelector('.cb-horizon-ticks');const d=node('dialog',null,'bv-edit-dialog');d.id='bvHorizonDialog';d.setAttribute('aria-labelledby','bvHorizonTitle');const heading=node('h2',t('Betrachtungszeitraum','Time horizon'));heading.id='bvHorizonTitle';const done=button(t('Fertig','Done'),()=>d.close(),'guideAccent');const value=node('p','');const sync=()=>value.textContent=slider.value+' '+t('Monate','months');slider.setAttribute('aria-label',t('Betrachtungszeitraum','Time horizon'));slider.addEventListener('input',sync);const b=button(t('Zeitraum bearbeiten','Edit horizon'),()=>{heading.textContent=t('Betrachtungszeitraum','Time horizon');done.textContent=t('Fertig','Done');slider.setAttribute('aria-label',heading.textContent);sync();d.showModal();});b.id='bvHorizonOpen';b.setAttribute('aria-haspopup','dialog');slider.before(b);d.append(heading,value,slider);if(ticks)d.append(ticks);d.append(done);document.body.append(d);}
function render(){const active=document.body.classList.contains('guideResults');if(!active){if(section)section.hidden=true;lastRole=null;return;}const lean=$('guideLeanResults');if(!lean)return;
if(!section){section=el('section','bv-root');section.id='businessValue';lean.before(section);}
section.hidden=false;const s=state(),data=result(),panel=lean.parentElement,keys=roleTabs();
if(lastRole!==role()||!keys.includes(tab)){tab=keys[0];lastRole=role();}
panel.classList.add('bv-has-rail');panel.classList.toggle('bv-nonfinance',tab!=='finance');document.body.classList.toggle('bv-finance-active',tab==='finance');
const nav=el('nav','bv-persona-nav');nav.setAttribute('aria-label',t('Ergebnisnavigation','Results navigation'));
for(const key of keys){const b=button('',()=>{tab=key;render();section.querySelector('[data-bv-tab="'+key+'"]')?.focus({preventScroll:true});});b.dataset.bvTab=key;b.setAttribute('aria-pressed',String(tab===key));b.setAttribute('aria-label',labels[key]());b.title=labels[key]();b.append(navIcon(key==='impact'?'radar':key),node('span',labels[key](),'bv-nav-label'));nav.append(b);}
section.replaceChildren(el('div','bv-persona-rail noPrint',nav),tab==='capacity'?capacityPanel(data,s):tab==='finance'?financialPanel(data):impactPanel(data,s));positionRail();setupHorizon();const hb=$('bvHorizonOpen');if(hb)hb.textContent=t('Zeitraum bearbeiten','Edit horizon');}
window.bvShowFinance=()=>{tab='finance';render();};
function positionRail(){const rail=section?.querySelector('.bv-persona-rail');if(!rail||!document.body.classList.contains('guideResults'))return;rail.style.setProperty('--bv-rail-x',rail.getBoundingClientRect().left+'px');}
window.addEventListener('resize',positionRail,{passive:true});
const css=node('style');css.textContent='.bv-persona-nav{display:flex;align-items:center;gap:4px;padding:4px;border:1px solid #e5dbe7;border-radius:12px;background:#fff;flex-wrap:wrap}.bv-persona-nav button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-width:44px;min-height:44px;padding:9px;color:#62546a;border:0;background:transparent;border-radius:8px}.bv-persona-nav button[aria-pressed=true]{background:#a4005b;color:#fff}.bv-nav-label{display:none;white-space:nowrap}.bv-persona-nav:hover .bv-nav-label,.bv-persona-nav:focus-visible .bv-nav-label,.bv-persona-nav:has(button:focus-visible) .bv-nav-label{display:inline}.bv-edit-action{justify-self:start}.bv-edit-dialog{box-sizing:border-box;width:min(680px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;border:1px solid #e3d9e8;border-radius:16px;padding:20px;background:#fff;color:#39263f}.bv-edit-dialog::backdrop{background:#24182c70}.bv-dialog-head,.bv-dialog-actions{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px}.bv-dialog-actions{margin:12px 0 0;justify-content:flex-end}.bv-dialog-close{font-size:21px;min-width:40px}.bv-edit-dialog .bv-details h4{margin:0 0 8px}.bv-edit-dialog .bv-details>*+*{margin-top:8px}#bvHorizonDialog input{display:block;width:100%;accent-color:#e20074;margin:16px 0}#bvHorizonDialog .cb-horizon-ticks{display:flex;justify-content:space-between;margin-bottom:18px}@media print{.bv-persona-nav,.bv-edit-action,#bvHorizonOpen{display:none!important}}';css.textContent+="\n/* Vertical result navigation: reserved icon rail; hover expands over the content without reflow. */\nbody.guideResults .resultsPanel.bv-has-rail{position:relative;padding-left:88px;min-height:338px}\n.bv-persona-rail{position:absolute;inset:20px auto 20px 14px;width:54px;z-index:15;pointer-events:none}\n.bv-persona-rail .bv-persona-nav{position:sticky;top:8px;display:flex;flex-direction:column;align-items:stretch;flex-wrap:nowrap;width:54px;box-sizing:border-box;pointer-events:auto}\n.bv-persona-rail .bv-persona-nav button{flex:none;min-width:44px;min-height:44px;padding:9px;justify-content:center}\n.bv-persona-rail .bv-persona-nav button svg{flex:0 0 22px}\n.bv-persona-rail .bv-persona-nav .bv-nav-label{display:none}\n@media(hover:hover){.bv-persona-rail .bv-persona-nav:hover{width:max-content;min-width:54px;box-shadow:0 8px 26px #38233a22}.bv-persona-rail .bv-persona-nav:hover button{justify-content:flex-start}.bv-persona-rail .bv-persona-nav:hover .bv-nav-label{display:inline}}\n.bv-persona-rail .bv-persona-nav:has(button:focus-visible){width:max-content;min-width:54px;box-shadow:0 8px 26px #38233a22}\n.bv-persona-rail .bv-persona-nav:has(button:focus-visible) button{justify-content:flex-start}\n.bv-persona-rail .bv-persona-nav:has(button:focus-visible) .bv-nav-label{display:inline}\n@media(max-width:600px){body.guideResults .resultsPanel.bv-has-rail{padding:14px 10px 14px 65px}.bv-persona-rail{inset:14px auto 14px 7px;width:50px}.bv-persona-rail .bv-persona-nav{width:50px;padding:2px}.bv-persona-rail .bv-persona-nav button{padding:7px}.bv-persona-rail .bv-persona-nav:has(button:focus-visible){min-width:50px}}\n@media print{.bv-persona-rail{display:none!important}body.guideResults .resultsPanel.bv-has-rail{padding-left:0!important;min-height:0}}\n";css.textContent+="\n/* Center the icon rail relative to the viewport, not to the result heading. */\nbody.guideResults .bv-persona-rail .bv-persona-nav{position:fixed;top:50%;left:var(--bv-rail-x,38px);right:auto;bottom:auto;transform:translateY(-50%);max-height:calc(100dvh - 24px);overflow-y:auto;overscroll-behavior:contain}\n@media print{body.guideResults .bv-persona-rail .bv-persona-nav{display:none!important}}\n";css.textContent+="\n/* Distinct hover and selected states on the navigation rail. */\n.bv-persona-rail .bv-persona-nav button{transition:background-color .12s ease,color .12s ease,box-shadow .12s ease}\n@media(hover:hover){\n.bv-persona-rail .bv-persona-nav button[aria-pressed=false]:hover{background:#f9e3ef;color:#a4005b;box-shadow:inset 0 0 0 1px #e8b3d0}\n.bv-persona-rail .bv-persona-nav button[aria-pressed=true]:hover{background:#820047;color:#fff}\n}\n.bv-persona-rail .bv-persona-nav button:focus-visible{outline:2px solid #a4005b;outline-offset:-2px}\n@media(prefers-reduced-motion:reduce){.bv-persona-rail .bv-persona-nav button{transition:none}}\n";css.textContent+="\nbody.guideResults .resultsPanel.bv-has-rail{padding-left:88px!important}\nbody.guideResults .resultsPanel.bv-nonfinance #uxResultNav,body.guideResults .resultsPanel.bv-nonfinance #guideCostMix{display:none!important}\n.bv-metric-list,.bv-dim-list{display:grid;gap:6px;min-width:0}\n.bv-metric-row{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,.65fr) 40px;align-items:center;gap:10px;padding:12px 8px;border-bottom:1px solid #e5dbe7}\n.bv-metric-row>div{min-width:0;display:grid;gap:3px;overflow-wrap:anywhere;white-space:normal}\n.bv-metric-row small{color:#685d70;font-size:11px;font-weight:450}\n.bv-metric-value strong,.bv-metric-delta strong{font-variant-numeric:tabular-nums;font-size:14px}\n.bv-metric-delta.bv-up strong{color:#11684b}.bv-metric-delta.bv-down strong{color:#a52f51}\n.bv-pencil{display:grid;place-items:center;min-height:40px;padding:7px;color:#a4005b}\n.bv-dim-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto 12px;gap:12px;align-items:center;text-align:left;white-space:normal;min-height:46px;padding:10px 12px;font-weight:600;overflow-wrap:anywhere}\n.bv-dim-row small{color:#685d70}.bv-dim-row:hover{background:#fff0f7}\n.bv-kpi,.bv-kpi small,.bv-kpi strong{white-space:normal;overflow-wrap:anywhere;min-width:0}\n.bv-edit-dialog{width:min(760px,calc(100vw - 24px))}\n@media(max-width:600px){body.guideResults .resultsPanel.bv-has-rail{padding-left:65px!important}.bv-metric-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr) 40px;gap:6px}.bv-metric-desc{grid-column:1/3}.bv-pencil{grid-column:3;grid-row:1/3}.bv-dim-row{gap:6px;font-size:11px}}\n@media print{body.guideResults .resultsPanel.bv-has-rail{padding-left:0!important}}\n";css.textContent+='.bv-kpi-question{font-size:14px;line-height:1.55;font-weight:650;margin:0 0 6px;overflow-wrap:anywhere}';document.head.append(css);
function flattenEditor(){const d=$('cbDialog');if(!d)return;for(const item of d.querySelectorAll('details')){if(!item.open)item.open=true;const sm=item.querySelector(':scope > summary');if(sm){sm.style.cursor='default';sm.setAttribute('aria-disabled','true');sm.tabIndex=-1;}}}
document.addEventListener('click',e=>{if(e.target.closest('#cbDialog details > summary')&&!e.target.closest('button,input,select,a'))e.preventDefault();},true);
const financialDialog=$('cbDialog');if(financialDialog){new MutationObserver(flattenEditor).observe(financialDialog,{childList:true,subtree:true});flattenEditor();}
window.businessValueSummary=function(){const d=result();if(!d)return null;const keep=x=>x?{capacity:x.capacity,financial:x.financial}:null;return {version:1,horizon:d.horizon,ai:keep(d.ai),rules:keep(d.rules),ruleAssumed:d.ruleAssumed,impact:d.impact,showScore:d.showScore};};
window.businessValueReset=function(){window.businessValueState=M.normalize(null);tab='finance';lastRole=null;editing=null;if(editDialog?.open)editDialog.close();};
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
