const {test,expect}=require('@playwright/test');
async function demo(page,kind='it'){
 await page.addInitScript(()=>{for(const [k,v] of [['magenta-lab-intro-v2-ai-or-nay','1'],['ai-or-nay:setup-tour:v1','done'],['ai-or-nay:results-tour:v1','done']])localStorage.setItem(k,v);});
 await page.goto('/tools/ai-or-nay/');await page.locator('#guideDE').click();
 if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideDemo').click();await page.locator('#demoCasePicker [data-demo-case="'+kind+'"]').click();await page.locator('[data-demo-confirm]').click();
 await expect(page.locator('body')).toHaveClass(/guideResults/);
 await expect.poll(()=>page.evaluate(()=>window.latest.results.errors.length)).toBe(0);
}
const cell=(page,metric,scenario)=>page.locator('[data-direct-metric="'+metric+'"] [data-scenario="'+scenario+'"]');
const expected=page=>page.evaluate(()=>{
 const r=window.latest.results,q=window.roiSensitivityRuleModel(r),fmt=n=>new Intl.NumberFormat(window.appLanguage==='en'?'en-GB':'de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:2}).format(n);
 const delta=r.currentNet-q.net;
 return {rules:fmt(q.net),ai:fmt(r.currentNet),delta:(delta>0?'+':'')+fmt(delta),sign:Math.abs(delta)<1e-8?'neutral':delta>0?'positive':'negative'};
});
async function check(page){
 const e=await expected(page);await expect(cell(page,'net','rules')).toHaveText(e.rules);await expect(cell(page,'net','ai')).toHaveText(e.ai);
 await expect(page.locator('#directNetDelta')).toHaveText(e.delta);await expect(page.locator('#directNetDelta')).toHaveAttribute('data-sign',e.sign);
}
test('direct comparison uses same scenarios, leaves inputs intact, updates horizon and language',async({page},info)=>{
 await demo(page);const before=await page.evaluate(()=>JSON.stringify({input:serialize(),result:window.latest.results}));
 await page.locator('#compareDirect').click();await expect(page.locator('#compareDirect')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#compareToday')).toHaveAttribute('aria-pressed','false');await expect(page.locator('#compareRules')).toHaveAttribute('aria-pressed','false');
 expect(await page.evaluate(()=>JSON.stringify({input:serialize(),result:window.latest.results}))).toBe(before);
 await check(page);
 await page.locator('#cbHorizon').fill('24');await expect.poll(()=>page.evaluate(()=>window.latest.results.horizon)).toBe(24);await check(page);
 await page.locator('#guideEN').click();await expect(page.locator('#compareDirect')).toHaveText('AI vs. rules');await check(page);
 await page.screenshot({path:info.outputPath('desktop-direct-comparison.png'),animations:'disabled'});
 await page.locator('#directRulesDetails').click();await expect(page.locator('#compareRules')).toHaveAttribute('aria-pressed','true');
 await page.locator('#compareDirect').click();await page.locator('#directAiDetails').click();await expect(page.locator('#compareToday')).toHaveAttribute('aria-pressed','true');
});
test('direct comparison shows negative or zero results, retains mobile layout and supports persona switch',async({page},info)=>{
 await page.setViewportSize({width:390,height:844});await demo(page,'invoice');await page.locator('#compareDirect').click();await check(page);
 await page.locator('#customerPersonaOpen').click();await page.locator('#customerPersonaDialog [data-customer-role="cfo"]').click();await check(page);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 await page.screenshot({path:info.outputPath('mobile-direct-comparison.png'),animations:'disabled'});
});

test('zero-cost rules alternative has no ROI and delta stays signed',async({page})=>{
 await demo(page);await page.locator('#compareDirect').click();
 await page.evaluate(()=>{document.getElementById('rulesSetup').value='0';document.getElementById('rulesOpex').value='0';calculate();});
 await expect(cell(page,'roi','rules')).toHaveText('—');
 await check(page);
 const arithmetic=await page.evaluate(()=>{
  const r=window.latest.results,q=window.roiSensitivityRuleModel(r);
  const expectedRuleNet=(r.monthHumanBefore-q.human)*r.realization/100*r.horizon;
  return {ruleNet:q.net,expectedRuleNet,actual:r.currentNet-q.net,expected:r.currentValue-r.currentCost-expectedRuleNet};
 });
 expect(arithmetic.ruleNet).toBeCloseTo(arithmetic.expectedRuleNet,6);
 expect(arithmetic.actual).toBeCloseTo(arithmetic.expected,6);
});

test('qualitative comparison and conditional economic explanation are localized and accessible',async({page})=>{
 await demo(page);await page.locator('#compareDirect').click();
 await expect(page.locator('#directQualitative tbody tr')).toHaveCount(7);
 await expect(cell(page,'time-saved','rules')).not.toHaveText('—');
 await page.evaluate(()=>{document.getElementById('rulesSetup').value='9999999';calculate();});
 const button=page.locator('#directComparisonInfoButton'),panel=page.locator('#directComparisonInfoPanel');
 await expect(button).toBeVisible();await expect(panel).toBeHidden();
 await button.focus();await page.keyboard.press('Enter');await expect(button).toHaveAttribute('aria-expanded','true');await expect(panel).toBeVisible();
 await expect(panel).toContainText('Deterministische Lösungen');
 await page.locator('#guideEN').click();await expect(page.locator('#directQualitative')).toContainText('Reproducibility');await expect(panel).toContainText('Deterministic solutions');
 await button.click();await expect(panel).toBeHidden();
 await page.evaluate(()=>{document.getElementById('rulesSetup').value='0';document.getElementById('rulesOpex').value='0';for(const task of steps)task.rules=0;calculate();});
 await expect(page.locator('#directComparisonInfoButton')).toHaveCount(0);
});

test('direct comparison values open scenario-specific breakdowns and keep direct view',async({page},info)=>{
 await demo(page);await page.locator('#compareDirect').click();
 const expected=await page.evaluate(()=>{
  const r=window.latest.results,q=window.roiSensitivityRuleModel(r);
  return {rules:{net:q.net,roi:q.roi,'monthly-net':q.netMonth,minutes:q.breakdown.reduce((s,b)=>s+b.minutes,0),'time-saved':100*(r.before-q.breakdown.reduce((s,b)=>s+b.minutes,0))/r.before,total:q.human+q.tech,labor:q.human,tech:q.tech,setup:q.setup,investment:q.setup+q.opex*r.horizon,payback:q.netMonth>0?q.setup/q.netMonth:null},ai:{net:r.currentNet,roi:r.currentROI,'monthly-net':r.currentMonthNet,minutes:r.after,'time-saved':100*(r.before-r.after)/r.before,total:r.monthHumanAfter+r.monthTechAfter,labor:r.monthHumanAfter,tech:r.monthTechAfter,setup:r.costs.setup+r.portfolio.allocatedSetup,investment:r.currentCost,payback:r.currentPayback},delta:r.currentNet-q.net};
 });
 for(const scenario of ['rules','ai']){
  for(const metric of Object.keys(expected[scenario])){
   await cell(page,metric,scenario).locator('button').click();
   await expect(page.locator('#cbDialog')).toBeVisible();
   await expect(page.locator('#cbDialogTitle')).toContainText(scenario==='rules'?'Regeln':'KI');
   const actual=await page.locator('#cbMeasureTotal').getAttribute('data-value');
   if(expected[scenario][metric]===null)expect(actual).toBe('null');else expect(Number(actual)).toBeCloseTo(expected[scenario][metric],6);
   await page.locator('#cbDialogClose').click();await expect(page.locator('#cbDialog')).toBeHidden();
   await expect(page.locator('#compareDirect')).toHaveAttribute('aria-pressed','true');
  }
 }
 await page.locator('#directNetDelta button').click();
 await expect(page.locator('#cbDialogTitle')).toContainText('Zusätzlicher Nettonutzen');
 expect(Number(await page.locator('#cbMeasureTotal').getAttribute('data-value'))).toBeCloseTo(expected.delta,6);
 await page.locator('#cbDetailed [data-cb-child-scenario="rules"]').click();
 await expect(page.locator('#cbDialogTitle')).toContainText('Regeln');
 expect(Number(await page.locator('#cbMeasureTotal').getAttribute('data-value'))).toBeCloseTo(expected.rules.net,6);
 await page.locator('#cbDetailed [data-cb-action="drill-back"]').click();
 await page.locator('#cbDetailed [data-cb-child-scenario="ai"]').click();
 expect(Number(await page.locator('#cbMeasureTotal').getAttribute('data-value'))).toBeCloseTo(expected.ai.net,6);
 await page.screenshot({path:info.outputPath('direct-ai-net-breakdown.png'),animations:'disabled'});
 await page.keyboard.press('Escape');await expect(page.locator('#directNetDelta button')).toBeFocused();
});
test('direct rule setup editor recalculates both views on mobile',async({page})=>{
 await page.setViewportSize({width:390,height:844});await demo(page);await page.locator('#compareDirect').click();
 await cell(page,'setup','rules').locator('button').click();
 await page.locator('#cbDialog [data-cb-action="parameters"]').click();
 const field=page.locator('#guideQuick [data-qfield="rules:setup"]');await expect(field).toBeVisible();await field.fill('12345');await field.press('Tab');
 await expect.poll(()=>page.evaluate(()=>window.roiSensitivityRuleModel(window.latest.results).setup)).toBe(12345);
 await page.locator('#cbDialogClose').click();
 await expect(cell(page,'setup','rules')).toContainText('12.345');
 await expect(page.locator('#compareDirect')).toHaveAttribute('aria-pressed','true');
 await check(page);
});
