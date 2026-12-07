/* Optional business-value model. Baseline ROI engine remains unchanged.
   All time figures in hours/month, money in EUR, importance low/medium/high = 1/2/3.
   An index of 50 means no change; 100 = target met; 0 = equally large deterioration. */
(function(root,factory){const model=factory();if(typeof module==='object'&&module.exports)module.exports=model;else root.BusinessValue=model;})(globalThis,function(){
'use strict';
const categories=[
['quality','quality','Ergebnisqualität','Output quality','score 0–100',1],
['errors','quality','Fehlerreduktion','Error reduction','%',-1],
['standard','quality','Standardisierung','Standardization','%',1],
['speed','quality','Durchlaufzeit','Lead time','h',-1],
['csat','customer','Kundenzufriedenheit','Customer satisfaction','score 0–100',1],
['response','customer','Reaktionsgeschwindigkeit','Response time','min',-1],
['personal','customer','Personalisierung','Personalization','%',1],
['access','customer','Erreichbarkeit','Availability','h/week',1],
['satisfaction','people','Mitarbeiterzufriedenheit','Employee satisfaction','score 0–100',1],
['workload','people','Arbeitsentlastung','Workload','score 0–100',-1],
['knowledge','people','Wissenszugänglichkeit','Knowledge access','min',-1],
['skills','people','Kompetenzentwicklung','Skill development','score 0–100',1],
['compliance','technology','Compliance','Compliance','count/year',-1],
['risk','technology','Risikoreduktion','Risk reduction','count/year',-1],
['scale','technology','Skalierbarkeit','Scalability','count/month',1],
['resilience','technology','Systemresilienz','System resilience','h/year',-1],
['innovation','strategy','Innovationsfähigkeit','Innovation','count/year',1],
['decisions','strategy','Entscheidungsqualität','Decision quality','%',1],
['market','strategy','Markteinführungsgeschwindigkeit','Time to market','days',-1],
['sustain','strategy','Nachhaltigkeit','Sustainability','kg CO₂e/month',-1]];
const dimensions=[['quality','Prozess & Qualität','Process & quality'],['customer','Customer Experience','Customer experience'],['people','Mitarbeitende & Organisation','People & organization'],['technology','Technologie & Sicherheit','Technology & security'],['strategy','Strategie & Wachstum','Strategy & growth']];
const finite=Number.isFinite, clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), num=v=>typeof v==='number'&&finite(v)?v:null;
const nonneg=v=>num(v)!==null&&v>=0?v:null;
function config(v={}){return {mode:v?.mode==='hours'?'hours':'percent',quality:Math.min(v?.mode==='hours'?1e8:100,nonneg(v?.quality)??0),other:clamp(nonneg(v?.other)??0,0,100)};}
function normalize(s){const o={ai:config(s?.ai),rules:config(s?.rules),impact:{},showScore:s?.showScore!==false};
for(const c of categories){const v=s?.impact?.[c[0]];if(!v||typeof v!=='object')continue;const mode=v.mode==='qual'?'qual':'quant', val=x=>{const n=num(x);if(n===null)return null;if(mode==='qual')return n>=1&&n<=5&&Number.isInteger(n)?n:null;return n>=0&&(!['%','score 0–100'].includes(c[4])||n<=100)?n:null;};
o.impact[c[0]]={mode,importance:['low','medium','high'].includes(v.importance)?v.importance:'medium',today:val(v.today),rules:val(v.rules),ai:val(v.ai),target:val(v.target),evidence:['estimate','pilot','measured'].includes(v.evidence)?v.evidence:'estimate',money:nonneg(v.money),confirmed:v.confirmed===true,note:typeof v.note==='string'?v.note.slice(0,200):''};}return o;}
const weight=x=>({low:1,medium:2,high:3}[x]??2);
function capacity(before,after,real,cfg){if(![before,after,real].every(finite)||before<0||after<0||real<0||real>100)return null;cfg=config(cfg);
const gross=before-after,quality=cfg.mode==='hours'?cfg.quality:Math.max(0,gross)*cfg.quality/100;
const residual=gross-quality,other=Math.max(0,residual)*cfg.other/100,net=residual-other,financial=Math.max(0,net)*real/100,free=Math.max(0,net)-financial;
return {before,after,gross,quality,other,net,financial,free,deficit:Math.max(0,-net),final:after+quality+other};}
function metric(c,v,from,to){if(!v||num(v[from])===null||num(v[to])===null)return null;const delta=v[to]-v[from],sign=v.mode==='qual'?1:c[5];let denominator;
if(v.mode==='qual')denominator=4;else{if(num(v.today)===null||num(v.target)===null||sign*(v.target-v.today)<=0)return {delta,score:null};denominator=Math.abs(v.target-v.today);}
return {delta,score:clamp(50+50*sign*delta/denominator,0,100)};}
function impact(state,from,to){state=normalize(state);const metrics=categories.filter(c=>state.impact[c[0]]).map(c=>{const v=state.impact[c[0]],m=metric(c,v,from,to);return {id:c[0],dimension:c[1],mode:v.mode,importance:v.importance,evidence:v.evidence,from:v[from],to:v[to],target:v.target,delta:m?.delta??null,score:m?.score??null};});
function average(a){const b=a.filter(m=>finite(m.score)),w=b.reduce((s,m)=>s+weight(m.importance),0);return {score:w?b.reduce((s,m)=>s+m.score*weight(m.importance),0)/w:null,scored:b.length,total:a.length};}
return {...average(metrics),metrics,dimensions:dimensions.map(d=>({id:d[0],...average(metrics.filter(m=>m.dimension===d[0]))}))};}
function money(state,to,existingExtra=false){state=normalize(state);const items=[];if(existingExtra)return {total:0,items,blocked:true};for(const c of categories){const v=state.impact[c[0]];if(!v||v.mode!=='quant'||!v.confirmed||!v.note.trim()||num(v.money)===null||num(v.today)===null||num(v[to])===null)continue;const amount=(v[to]-v.today)*c[5]*v.money;if(finite(amount))items.push({id:c[0],amount});}return {total:items.reduce((s,v)=>s+v.amount,0),items,blocked:false};}
function scenario({before,after,baseLabor,targetLabor,real,net,investment,monthNet,horizon,cfg,extra=0}){
const cap=capacity(before,after,real,cfg);if(!cap||![baseLabor,targetLabor,net,investment,monthNet,horizon,extra].every(finite)||horizon<=0)return {capacity:cap,financial:null};cfg=config(cfg);
const rate=before>0?baseLabor/before:after>0?targetLabor/after:null;
// Extra quality time is allocated across baseline roles in proportion to their time.
// The baseline weighted rate is therefore exact for that explicit allocation assumption.
if(cap.quality>0&&rate===null)return {capacity:cap,financial:null};
const qualityCost=cap.quality*(rate??0),oldLabor=(baseLabor-targetLabor)*real/100,remaining=baseLabor-targetLabor-qualityCost;
const active=cfg.quality>0||cfg.other>0;
const realized=active?(remaining>=0?remaining*(1-cfg.other/100)*real/100:remaining):oldLabor;
const correction=realized-oldLabor+extra,adjustedNet=net+correction*horizon,adjustedMonth=monthNet+correction,setup=monthNet*horizon-net;
return {capacity:cap,financial:{baselineNet:net,baselineROI:investment>0?net/investment*100:null,net:adjustedNet,roi:investment>0?adjustedNet/investment*100:null,payback:adjustedMonth>0&&setup>=0?setup/adjustedMonth:null,monthNet:adjustedMonth,investment,qualityCost,rate,oldLabor,realized,extra,correction,active:active||extra!==0}};}
function evaluate(r,rule,state,existingExtra=false){state=normalize(state);if(!r||r.errors?.length||!finite(r.vol)||!finite(r.horizon))return null;
const hours=x=>finite(x)?x*r.vol/60:null;
const common={before:hours(r.before),baseLabor:r.monthHumanBefore,real:r.realization,horizon:r.horizon};
const aiMoney=money(state,'ai',existingExtra),ruleMoney=money(state,'rules',existingExtra);
const ai=r.hasAI?scenario({...common,after:hours(r.after),targetLabor:r.monthHumanAfter,net:r.currentNet,investment:r.currentCost,monthNet:r.currentMonthNet,cfg:state.ai,extra:aiMoney.total}):null;
const rules=rule?.ready?scenario({...common,after:hours(rule.breakdown?.reduce((s,b)=>s+b.minutes,0)),targetLabor:rule.human,net:rule.net,investment:rule.setup+rule.opex*r.horizon,monthNet:rule.netMonth,cfg:state.rules,extra:ruleMoney.total}):null;
return {ai,rules,aiMoney,ruleMoney,ruleAssumed:!!rule?.assumed,horizon:r.horizon,impact:{ai:impact(state,'today','ai'),rules:impact(state,'today','rules'),direct:impact(state,'rules','ai')},showScore:state.showScore};}
return {categories,dimensions,normalize,capacity,metric,impact,money,scenario,evaluate,weight};
});
