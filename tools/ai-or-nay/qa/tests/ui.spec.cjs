const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const URL='/tools/ai-or-nay/';
async function open(page) {
  await page.addInitScript(()=>{localStorage.setItem('magenta-lab-intro-v2-ai-or-nay','1');localStorage.setItem('ai-or-nay:setup-tour:v1','done');localStorage.setItem('ai-or-nay:results-tour:v1','done');});
  await page.goto(URL);
  await expect(page.locator('#guideTop')).toBeVisible();
}
async function demo(page) {
  await open(page);
  if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideDemo').click();
  await page.locator('#demoCasePicker [data-demo-case="it"]').click();
  await page.locator('[data-demo-confirm]').click();
  await expect(page.locator('body')).toHaveClass(/guideResults/);
  await expect.poll(()=>page.evaluate(()=>window.latest?.results?.errors?.length)).toBe(0);
}
async function download(page,action) {
  if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideSave').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideSave').click();
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('[data-file-action="'+action+'"]').click()]);
  return {file,bytes:await fs.readFile(await file.path())};
}
test('first visit intro opens and can be dismissed',async({page})=>{
  await page.goto(URL);
  const tour=page.locator('#uxResultTour[data-tour-mode="setup"]');
  await expect(tour).toBeVisible();
  await tour.locator('[data-tour="skip"]').click();
  await expect(tour).toBeHidden();
  await expect(page.locator('#guidedRoot')).toBeVisible();
});
test('intro dismissal persists across reload',async({page})=>{
  await page.goto(URL); await page.locator('#uxResultTour [data-tour="skip"]').click();
  await page.reload(); await expect(page.locator('#uxResultTour')).toBeHidden();
});
test('blank wizard blocks progression',async({page})=>{
  await open(page); await page.locator('#gNext').click();
  await expect(page.locator('[data-gfield="case"]')).toBeVisible();
  await expect(page.locator('#guideBasicVolume')).toBeHidden();
});
test('case name reveals volume and positive volume reveals horizon',async({page})=>{
  await open(page); await page.locator('[data-gfield="case"]').fill('Synthetic QA');
  await expect(page.locator('#guideBasicVolume')).toBeVisible();
  await page.locator('[data-gfield="volume"]').fill('1000');
  await expect(page.locator('#guideBasicHorizon')).toBeVisible();
});
test('switches German and English',async({page})=>{
  await open(page); await page.locator('#guideEN').click();
  await expect(page.locator('.guideTitle')).toContainText('Build your AI business case');
  await page.locator('#guideDE').click();
  await expect(page.locator('.guideTitle')).toContainText('KI-Business-Case');
});
test('demo reaches complete financial results without uncaught errors',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await demo(page); expect(await page.evaluate(()=>Number.isFinite(window.latest.results.currentNet))).toBe(true);
  expect(errors).toEqual([]);
});
test('rules scenario switches visible comparison and preserves the AI baseline',async({page})=>{
  await demo(page);
  await page.locator('#guideEN').click();
  const old=await page.evaluate(()=>window.latest.results.currentNet);
  await expect(page.locator('#guideLeanResults .guideTopKpiTitle').first()).toContainText('AI ROI vs. today');
  await page.locator('#compareRules').click();
  await expect(page.locator('#compareRules')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#guideLeanResults .guideTopKpiTitle').first()).toContainText('Rules ROI vs. today');
  await expect(page.locator('#guideLeanResults .guideLeanCol.future').first()).toContainText('With rules');
  // Rules vs. today is a separate presentation scenario; the engine retains the AI baseline.
  expect(await page.evaluate(()=>window.latest.comparisonMode)).toBe('today');
  expect(await page.evaluate(()=>window.latest.results.currentNet)).toBeCloseTo(old,6);
  await page.locator('#compareToday').click();
  await expect(page.locator('#compareToday')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#guideLeanResults .guideTopKpiTitle').first()).toContainText('AI ROI vs. today');
  expect(await page.evaluate(()=>window.latest.results.currentNet)).toBeCloseTo(old,6);
});
test('JSON save and reimport preserves completed case net',async({page})=>{
  await demo(page); const old=await page.evaluate(()=>window.latest.results.currentNet);
  const {file,bytes}=await download(page,'save-json');
  expect(file.suggestedFilename()).toMatch(/\.json$/i); expect(JSON.parse(bytes.toString('utf8'))).toBeTruthy();
  await page.locator('#guideDraftImport').setInputFiles({name:'case.json',mimeType:'application/json',buffer:bytes});
  await expect.poll(()=>page.evaluate(()=>window.latest?.results?.currentNet)).toBeCloseTo(old,6);
});
test('Excel export generates an XLSX archive',async({page})=>{
  await demo(page); const {file,bytes}=await download(page,'save-excel');
  expect(file.suggestedFilename()).toMatch(/\.xlsx$/i);
  expect(bytes.subarray(0,2).toString()).toBe('PK'); expect(bytes.length).toBeGreaterThan(500);
});
test('PDF export generates a PDF',async({page})=>{
  await demo(page); const {file,bytes}=await download(page,'report-pdf');
  expect(file.suggestedFilename()).toMatch(/\.pdf$/i); expect(bytes.subarray(0,5).toString()).toBe('%PDF-');
});
test('mobile wizard fits viewport',async({page})=>{
  await page.setViewportSize({width:390,height:844}); await open(page);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  await expect(page.locator('[data-gfield="case"]')).toBeVisible();
});
test('desktop and mobile demo screenshots for human review',async({page},info)=>{
  await demo(page);
  await page.screenshot({path:info.outputPath('desktop-results.png'),animations:'disabled'});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:info.outputPath('mobile-results.png'),animations:'disabled'});
});

const demoFixtures=[
 ['it',21603.2,'positive'],['meeting',6868,'positive'],['customer',55200,'positive'],['software',30970,'positive'],
 ['invoice',-1440,'borderline'],['ba',4011.25,'borderline'],['knowledge',-4528,'borderline'],['report',-5040,'borderline'],
 ['bid',-7081.5,'negative'],['contract',-23920,'negative'],['hr',-19224,'negative'],['quality',-36232,'negative']
];
for(const locale of ['DE','EN']){
 test('all twelve demo scenarios load with independently expected economics '+locale,async({page})=>{
  await open(page);await page.locator('#guide'+locale).click();
  for(const [id,net,band] of demoFixtures){
   if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideDemo').click();
   await expect(page.locator('#demoCasePicker [data-demo-case]')).toHaveCount(12);
   await expect(page.locator('#demoPickerTitle')).toContainText(locale==='EN'?'Choose a demo use case':'Demo-Use-Case auswählen');
   await page.locator('#demoCasePicker [data-demo-case="'+id+'"]').click();
   await expect(page.locator('#demoCasePicker')).toHaveAttribute('data-stage','preview');
   await expect(page.locator('[data-demo-confirm]')).toContainText(locale==='EN'?'Calculate AI potential':'KI-Potenzial berechnen');
   const expectedTeam={it:3,meeting:6,customer:6,software:6,invoice:3,ba:4,knowledge:10,report:3,bid:2,contract:3,hr:2,quality:4}[id];
   await expect(page.locator('.demoPersonas svg')).toHaveCount(expectedTeam);
   await expect(page.locator('[data-demo-metric="team"]')).toContainText(String(expectedTeam));
   const parseMetric=async key=>Number((await page.locator('[data-demo-metric="'+key+'"]').innerText()).replace(/[^\d,.]/g,'').replace(locale==='EN'?/,/g:/\./g,'').replace(',','.'));
   const totalHours=await parseMetric('hours'),totalCases=await parseMetric('volume');
   expect(await parseMetric('person-hours')).toBeCloseTo(totalHours/expectedTeam,0);
   expect(await parseMetric('person-volume')).toBeCloseTo(totalCases/expectedTeam,0);
   expect(await parseMetric('fte')).toBeCloseTo(totalHours/(40*52/12),1);
   expect(await parseMetric('share')).toBeLessThanOrEqual(65);
   await page.locator('[data-demo-confirm]').click();
   await expect(page.locator('body')).toHaveClass(/guideResults/);
   const r=await page.evaluate(()=>window.latest.results);
   expect(r.errors, id).toEqual([]);expect(r.currentNet,id).toBeCloseTo(net,2);
   // All catalog comparisons are calibrated, but no cap is applied to user-created cases.
   expect(r.currentROI).toBeLessThan(100);
   expect(100*r.rulesNet/r.rulesTotal).toBeLessThan(100);
   expect(r.rulesCompareROI).toBeLessThan(100);
   if(band==='positive')expect(r.currentROI).toBeGreaterThan(30);
   else if(band==='negative')expect(r.currentROI).toBeLessThan(-15);
   else expect(Math.abs(r.currentROI)).toBeLessThanOrEqual(15);
   await expect(page.locator('#description')).toHaveValue(new RegExp(locale==='EN'?'Illustrative assumptions':'Illustrative Annahmen'));
  }
 });
}
test('demo picker cancels without replacement and supports editing on mobile',async({page})=>{
 await page.setViewportSize({width:390,height:844});await demo(page);
 const old=await page.evaluate(()=>window.latest.results.currentNet);
 if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideDemo').click();
 await expect(page.locator('#demoCasePicker')).toBeVisible();
 expect(await page.evaluate(()=>document.querySelector('#demoCasePicker').scrollWidth)).toBeLessThanOrEqual(390);
 await page.keyboard.press('Escape');await expect(page.locator('#demoCasePicker')).not.toBeVisible();
 expect(await page.evaluate(()=>window.latest.results.currentNet)).toBeCloseTo(old,6);
 await page.locator('[data-cb-time="time-today"]').first().click();
 await page.locator('#cbDialog [data-cb-action="parameters"]').click();
 await page.locator('#cbAllParams').click();
 await page.locator('#guideQuick [data-qfield="volume"]').fill('1300');
 await page.locator('#cbDialogClose').click();
 await expect.poll(()=>page.evaluate(()=>window.latest.results.vol)).toBe(1300);
 expect(await page.evaluate(()=>window.latest.results.currentNet)).toBeGreaterThan(old);
 if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideDemo').click();
 await page.locator('#demoCasePicker [data-demo-case="it"]').click();
  await page.locator('[data-demo-confirm]').click();
 expect(await page.evaluate(()=>window.latest.results.vol)).toBe(1200);
});

test('demo preview shows baseline, does not overwrite until confirmation, and supports back',async({page})=>{
 await open(page);await page.locator('#guideDE').click();
 const before=await page.evaluate(()=>JSON.stringify(window.latest.inputs));
 if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideDemo').click();await page.locator('[data-demo-case="it"]').click();
 await expect(page.locator('#demoCasePicker')).toHaveAttribute('data-stage','preview');
 await expect(page.locator('[data-demo-metric="cost"]')).toContainText('12.600,00');
 await expect(page.locator('[data-demo-metric="volume"]')).toHaveText('1.200');
 await expect(page.locator('[data-demo-metric="hours"]')).toHaveText('300');
 await expect(page.locator('[data-demo-metric="minutes"]')).toHaveText('15 min');
 await expect(page.locator('.demoPreviewStep')).toHaveCount(2);
 expect(await page.evaluate(()=>JSON.stringify(window.latest.inputs))).toBe(before);
 await expect(page.locator('body')).not.toHaveClass(/guideResults/);
 await page.locator('[data-demo-back]').click();await expect(page.locator('[data-demo-case]')).toHaveCount(12);
 await page.locator('[data-demo-case="it"]').click();await page.keyboard.press('Escape');
 await expect(page.locator('#demoCasePicker')).not.toBeVisible();
 expect(await page.evaluate(()=>JSON.stringify(window.latest.inputs))).toBe(before);
 if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideDemo').click();await page.locator('[data-demo-case="it"]').click();
 await page.locator('[data-demo-confirm]').click();
 await expect(page.locator('body')).toHaveClass(/guideResults/);
 const result=await page.evaluate(()=>window.latest.results);
 expect(result.monthHumanBefore+result.monthTechBefore).toBeCloseTo(12600,2);
 expect(result.currentNet).toBeCloseTo(21603.2,2);
 // Cancel a different preview while viewing results.
 if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideDemo').click();await page.locator('[data-demo-case="hr"]').click();
 await page.locator('[data-demo-close]').click();
 expect(await page.evaluate(()=>window.latest.results.currentNet)).toBeCloseTo(21603.2,2);
});
test('demo baseline preview fits mobile and localizes',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);await page.locator('#guideEN').click();
 if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideDemo').click();await page.locator('[data-demo-case="it"]').click();
 await expect(page.locator('#demoPickerTitle')).toHaveText('IT ticket handling');
 await expect(page.locator('[data-demo-metric="cost"]')).toContainText('12,600.00');
 expect(await page.locator('#demoCasePicker').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
 await expect(page.locator('[data-demo-confirm]')).toBeInViewport();
 await expect(page.locator('[data-demo-metric="person-hours"]')).toHaveText('100 h');
 await expect(page.locator('[data-demo-metric="fte"]')).toHaveText('1.73 FTE');
 await expect(page.locator('[data-demo-metric="share"]')).toContainText('58 %');
 await page.locator('[data-demo-confirm]').click();await expect(page.locator('body')).toHaveClass(/guideResults/);
});

test('cost inspector progressively discloses calculations and live editor',async({page},info)=>{
 await demo(page);
 const inspector=page.locator('#costInspector'), dialog=page.locator('#cbDialog');
 await expect(inspector).toBeHidden();
 await expect(page.locator('#guideLeanResults .cb-link')).toHaveCount(0);
 await page.locator('#guideLeanResults [data-cb-open="roi"]').click();
 await expect(inspector).toBeVisible();
 await expect(dialog).toBeHidden();
 await expect(page.locator('#cbExplanation')).toContainText('ROI');
 await page.screenshot({path:info.outputPath('cost-inspector-overview.png')});
 await page.locator('#cbExplanation [data-cb-drill="roi"]').first().click();
 await expect(dialog).toBeVisible();
 await page.screenshot({path:info.outputPath('cost-inspector-modal.png')});
 const old=await page.evaluate(()=>window.latest.results.currentNet);
 await dialog.locator('[data-cb-action="parameters"]').click();
 await dialog.locator('[data-qfield="realization"]').fill('0');
 await expect.poll(()=>page.evaluate(()=>window.latest.results.currentNet)).toBeLessThan(old);
 await page.locator('#cbDialogClose').click();
 await expect(dialog).toBeHidden();await expect(inspector).toBeVisible();
 await page.locator('#guideLeanResults [data-cb-open="labor"]').first().click();
 const amount=page.locator('#cbExplanation [data-cb-drill="labor"]').first();
 await amount.hover();await expect(page.locator('#cbExplanation .cb-tooltip').first()).toBeVisible();
 await expect(page.locator('#cbExplanation .cb-tooltip').first()).toContainText('÷ 60');
 await page.screenshot({path:info.outputPath('cost-inspector-hover.png')});
 await amount.click();await expect(dialog.locator('.cb-task-choice').first()).toBeVisible();
 await dialog.locator('[data-cb-action="parameters"]').click();
 await dialog.locator('[data-cb-action="param-next"]').click();
 await expect(dialog.locator('[data-qfield$=":rate"]').first()).toBeVisible();
 await page.keyboard.press('Escape');await expect(dialog).toBeHidden();
 await page.locator('#guideEN').click();await expect(page.locator('#cbTitle')).toHaveText('Labor costs');
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 await page.locator('#cbExplanation [data-cb-drill="labor"]').first().click();await expect(dialog).toBeVisible();
 await page.locator('#cbDialogClose').click();await page.locator('#cbClose').click();
 await expect(inspector).toBeHidden();
});
test('cost inspector rules popup edits only rule scenario',async({page})=>{
 await demo(page);const old=await page.evaluate(()=>window.latest.results.currentNet);
 await page.locator('#compareRules').click();
 await page.locator('#guideLeanResults [data-cb-open="setup"]').first().click();
 await page.locator('#cbExplanation [data-cb-drill="setup"]').first().click();
 await page.locator('#cbDialog [data-cb-action="parameters"]').click();
 await expect(page.locator('#cbDialog [data-qfield="rules:setup"]')).toBeVisible();
 await expect(page.locator('#cbDialog [data-qfield="platform:setup"]')).not.toBeVisible();
 await page.locator('#cbDialog [data-qfield="rules:setup"]').fill('1234');
 await page.locator('#cbDialog [data-cb-action="overview"]').click();
 await expect(page.locator('#cbDetailed')).toContainText('1.234');
 expect(await page.evaluate(()=>window.latest.results.currentNet)).toBeCloseTo(old,6);
});

test('horizon and exact clicked measure stay consistent with engine and hover',async({page})=>{
 await demo(page);
 const horizon=page.locator('#cbHorizon');
 await expect(horizon).toBeVisible();
 const initial=await page.evaluate(()=>window.latest.results);
 await horizon.fill('12');
 await expect.poll(()=>page.evaluate(()=>window.latest.results.horizon)).toBe(12);
 const r=await page.evaluate(()=>window.latest.results);
 expect(r.currentMonthNet).toBeCloseTo(initial.currentMonthNet,6);
 expect(r.currentNet).toBeCloseTo(r.currentMonthNet*12-r.costs.setup-r.portfolio.allocatedSetup,6);
 expect(await page.locator('#cbPayback').innerText()).not.toBe('—');
 await page.locator('#guideLeanResults [data-cb-open="net"]').click();
 const value=page.locator('[data-cb-measure="labor-savings-horizon"]');
 await value.hover();
 const expected=r.monthHumanBenefitToday*12;
 await value.click();
 await expect(page.locator('#cbDialog')).toBeVisible();
 await expect(page.locator('#cbDialogTitle')).toContainText('Personalkostenvorteil');
 expect(Number(await page.locator('#cbMeasureTotal').getAttribute('data-value'))).toBeCloseTo(expected,6);
 await page.locator('#cbDialogClose').click();
 await page.locator('[data-cb-measure="operations-horizon"]').click();
 expect(Number(await page.locator('#cbMeasureTotal').getAttribute('data-value'))).toBeCloseTo(r.monthAiOpex*12,6);
 await page.locator('#cbDialogClose').click();
 await horizon.press('End');
 await expect.poll(()=>page.evaluate(()=>window.latest.results.horizon)).toBe(60);
 await page.locator('#guideEN').click();
 await expect(page.locator('#cbHorizonLabel')).toHaveText('Time horizon');
});

test('labor saving dialog shows concise tasks and a separate calculation view',async({page},info)=>{
 await demo(page);await page.locator('#guideLeanResults [data-cb-open="net"]').click();
 await page.locator('[data-cb-measure="labor-savings-horizon"]').click();
 const d=page.locator('#cbDialog');
 await expect(d.locator('#cbDetailed')).toBeVisible();await expect(d.locator('#guideQuick')).toBeHidden();
 await expect(d.locator('.cb-task-choice').first()).toBeVisible();
 await expect(d.locator('#cbDetailed')).not.toContainText('÷ 60');
 await page.screenshot({path:info.outputPath('cost-dialog-compact.png')});
 const zero=d.locator('.cb-task-neutral').first();
 if(await zero.count()){
  await zero.click();await expect(d.locator('.cb-neutral-note')).toBeVisible();
  await expect(d.locator('.cb-calc-steps')).toHaveCount(0);
  await d.locator('.cb-back').click();
 }
 const task=d.locator('.cb-task-choice:not(.cb-task-neutral)').first();
 await task.click();await expect(d.locator('.cb-time-grid')).toBeVisible();await expect(d.locator('.cb-calc-steps')).toBeVisible();
 await page.screenshot({path:info.outputPath('cost-dialog-task.png')});
 await d.locator('.cb-back').click();
 await d.locator('[data-cb-action="parameters"]').click();
 await expect(d.locator('#cbDetailed')).toBeHidden();
 await expect(d.locator('[data-qfield="volume"]')).toBeVisible();
 await expect(d.locator('[data-cb-action="param-next"]')).toBeVisible();
 await d.locator('[data-cb-action="param-next"]').click();
 await expect(d.locator('[data-qfield="volume"]')).toBeHidden();
 await page.setViewportSize({width:390,height:844});
 expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
});

test('task edit shortcuts jump directly to relevant parameters and return to calculation',async({page},info)=>{
 await demo(page);
 await page.locator('#guideLeanResults [data-cb-open="net"]').click();
 await page.locator('[data-cb-measure="labor-savings-horizon"]').click();
 const d=page.locator('#cbDialog');
 const task=d.locator('.cb-task-choice:not(.cb-task-neutral)').first();
 await task.click();
 await expect(d.locator('.cb-time-grid')).toBeVisible();
 await page.screenshot({path:info.outputPath('cost-dialog-edit-shortcuts.png')});
 const rate=d.locator('[data-cb-edit^="role:"][data-cb-edit$=":rate"]');
 const key=await rate.getAttribute('data-cb-edit');
 await rate.click();
 const rateInput=d.locator('[data-qfield="'+key+'"]');
 await expect(rateInput).toBeFocused();
 const old=Number(await rateInput.inputValue());
 const previous=await page.evaluate(()=>window.latest.results.currentNet);
 await rateInput.fill(String(old+10));
 await expect.poll(()=>page.evaluate(()=>window.latest.results.currentNet)).not.toBe(previous);
 await d.locator('[data-cb-action="edit-back"]').click();
 await expect(d.locator('.cb-time-grid')).toBeVisible();
 await d.locator('[data-cb-edit="volume"]').click();
 await expect(d.locator('[data-qfield="volume"]')).toBeFocused();
 await d.locator('[data-cb-action="edit-back"]').click();
 await expect(d.locator('.cb-time-grid')).toBeVisible();
 await d.locator('[data-cb-edit="horizon"]').click();
 await expect(d.locator('[data-qfield="horizon"]')).toBeFocused();
});

test('hover is exclusive and financial totals drill down within a single dialog',async({page},info)=>{
 await demo(page);await page.locator('#guideLeanResults [data-cb-open="net"]').click();
 const value=page.locator('#cbExplanation [data-cb-measure="value"]');
 const labor=page.locator('#cbExplanation [data-cb-measure="labor-savings-horizon"]');
 await value.focus();
 await expect(page.locator('#cbExplanation .cb-tooltip:visible')).toHaveCount(1);
 await labor.hover();
 await expect(page.locator('#cbExplanation .cb-tooltip:visible')).toHaveCount(1);
 await expect(page.locator('#cbExplanation .cb-tip-active .cb-tooltip')).toContainText('Personalkostenvorteil');
 await page.keyboard.press('Escape');
 await expect(page.locator('#cbExplanation .cb-tooltip:visible')).toHaveCount(0);
 await page.locator('#cbExplanation [data-cb-measure="net-total"]').first().click();
 const d=page.locator('#cbDialog');
 await expect(d.locator('#cbDialogTitle')).toHaveText('Nettonutzen');
 await d.locator('[data-cb-child-measure="value"]').click();
 await expect(d.locator('#cbDialogTitle')).toHaveText('Gesamtnutzen');
 await d.locator('[data-cb-child-measure="labor-savings-horizon"]').click();
 await expect(d.locator('.cb-task-choice').first()).toBeVisible();
 await d.locator('.cb-task-choice').first().click();
 await expect(d.locator('.cb-time-grid')).toBeVisible();
 await d.locator('[data-cb-action="overview"]').last().click();
 await d.locator('[data-cb-action="drill-back"]').click();
 await expect(d.locator('#cbDialogTitle')).toHaveText('Gesamtnutzen');
 await d.locator('[data-cb-action="drill-back"]').click();
 await d.locator('[data-cb-child-measure="investment"]').click();
 await expect(d.locator('#cbDialogTitle')).toHaveText('Investition');
 await page.screenshot({path:info.outputPath('cost-dialog-investment-drilldown.png')});
 await d.locator('[data-cb-child-measure="setup-total"]').click();
 await expect(d.locator('#cbDialogTitle')).toHaveText('Einführungskosten');
 await expect(page.locator('dialog[open]')).toHaveCount(1);
});
