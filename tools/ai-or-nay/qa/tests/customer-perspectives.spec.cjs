const {test,expect}=require('@playwright/test');
const orders={management:['finance','time','recurring','setup'],cfo:['finance','recurring','setup','time'],it:['setup','recurring','finance','time'],department:['time','recurring','finance','setup']};
const order=page=>page.locator('#guideLeanResults [data-perspective-section]').evaluateAll(nodes=>nodes.map(n=>n.dataset.perspectiveSection));
const snapshot=page=>page.evaluate(()=>JSON.stringify({input:serialize(),result:window.latest.results}));
const launch=page=>page.locator('#customerPersonaOpen');
const popup=page=>page.locator('#customerPersonaDialog');
async function open(page){
 await page.addInitScript(()=>{localStorage.setItem('magenta-lab-intro-v2-ai-or-nay','1');localStorage.setItem('ai-or-nay:setup-tour:v1','done');localStorage.setItem('ai-or-nay:results-tour:v1','done');});
 await page.goto('/tools/ai-or-nay/');
 await page.locator('#guideDE').click();
 await expect(launch(page)).toBeVisible();
}
async function choose(page,role){
 await launch(page).click();
 await expect(popup(page)).toBeVisible();
 await popup(page).locator('[data-customer-role="'+role+'"]').click();
 await expect(popup(page)).toBeHidden();
 await expect(launch(page)).toHaveAttribute('data-perspective',role);
}
async function demo(page,kind='it'){
 await open(page);
 if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideDemo').click();
 await page.locator('#demoCasePicker [data-demo-case="'+kind+'"]').click();
 await page.locator('[data-demo-confirm]').click();
 await expect(page.locator('body')).toHaveClass(/guideResults/);
 await expect.poll(()=>page.evaluate(()=>window.latest.results.errors.length)).toBe(0);
}
test('perspectives reorder results without modifying calculations or inputs',async({page})=>{
 await demo(page);
 await expect(launch(page)).toHaveAttribute('data-perspective','management');
 const base=await snapshot(page);
 for(const [role,expected] of Object.entries(orders)){
  await choose(page,role);expect(await order(page)).toEqual(expected);expect(await snapshot(page)).toBe(base);
  await expect(page.locator('[data-perspective-section="finance"] .guideTopKpi')).toHaveCount(2);
  await expect(page.locator('[data-perspective-section="time"]')).toBeVisible();
  await expect(page.locator('#guideLeanDetail')).toBeAttached();
 }
 await choose(page,'it');await expect(page.locator('[data-perspective-section="recurring"] .guideLeanRow .label').first()).toHaveText('Technologie');
 await choose(page,'cfo');await expect(page.locator('.guideTopKpiTitle').first()).toContainText('Nettonutzen');
 await page.locator('#compareRules').click();await expect(launch(page)).toHaveAttribute('data-perspective','cfo');
 const rulesBase=await snapshot(page);
 for(const role of Object.keys(orders)){
  await choose(page,role);expect(await snapshot(page)).toBe(rulesBase);expect(await order(page)).toEqual(orders[role]);
  await expect(page.locator('[data-perspective-section="time"] .future')).toContainText('Mit Regeln');
 }
 await page.locator('#guideEN').click();await expect(launch(page)).toHaveAttribute('aria-label','Change customer perspective: Business unit');
 await expect(page.locator('[data-perspective-section="time"] h3')).toHaveText('Human processing effort');
 await page.locator('#compareToday').click();
 await page.locator('[data-cb-time="time-today"]').first().click();
 await page.locator('#cbDialog [data-cb-action="parameters"]').click();
 await page.locator('#cbAllParams').click();
 await page.locator('#guideQuick [data-qfield="volume"]').fill('1300');
 await page.locator('#guideQuick [data-qfield="volume"]').press('Tab');
 await expect.poll(()=>page.evaluate(()=>window.latest.results.vol)).toBe(1300);
 await page.locator('#cbDialogClose').click();
 expect(await order(page)).toEqual(orders.department);
});
test('negative result stays visible on mobile in every role',async({page},info)=>{
 await page.setViewportSize({width:390,height:844});await demo(page,'invoice');
 const base=await snapshot(page);
 for(const role of Object.keys(orders)){
  await choose(page,role);expect(await snapshot(page)).toBe(base);
  await expect(page.locator('[data-perspective-section="finance"] .guideTopKpi.negative').first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 }
 const before=await launch(page).boundingBox();
 await page.evaluate(()=>{window.scrollTo(0,500);document.querySelector('#inputView>.right').scrollTop=500;});
 const after=await launch(page).boundingBox();expect(after.x).toBeCloseTo(before.x,0);expect(after.y).toBeCloseTo(before.y,0);
 await page.screenshot({path:info.outputPath('mobile-perspective.png'),animations:'disabled'});
});
test('floating persona works before and inside demo dialogs without closing them',async({page},info)=>{
 await open(page);
 await launch(page).click();await expect(popup(page).locator('[data-customer-role="management"]')).toHaveAttribute('aria-pressed','true');
 await expect(popup(page).locator('.personaCard svg')).toHaveCount(4);
 await popup(page).locator('[data-customer-role="cfo"]').click();
 await page.locator('#guideEN').click();
 await launch(page).click();await expect(popup(page).locator('[data-customer-role="department"]')).toContainText('Business unit');
 await expect(popup(page).locator('[data-customer-role="cfo"]')).toHaveAttribute('aria-pressed','true');
 await page.screenshot({path:info.outputPath('desktop-persona-dialog.png'),animations:'disabled'});
 await page.keyboard.press('Escape');await expect(popup(page)).toBeHidden();await expect(launch(page)).toBeFocused();
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideDemo').click();
  await expect(page.locator('#demoCasePicker #customerPersonaOpen')).toBeVisible();
  await choose(page,'it');await expect(page.locator('#demoCasePicker')).toBeVisible();
  await page.locator('#demoCasePicker [data-demo-case="it"]').click();
  await expect(page.locator('#demoCasePicker #customerPersonaOpen')).toBeVisible();
  await choose(page,'department');await expect(page.locator('[data-demo-confirm]')).toBeVisible();
  await page.locator('[data-demo-close]').click();
  await expect(page.locator('#demoCasePicker')).toBeHidden();
  await expect(launch(page)).toHaveAttribute('data-perspective','department');
 }
 if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideDemo').click();await page.locator('#demoCasePicker [data-demo-case="it"]').click();
 await page.locator('[data-demo-confirm]').click();
 await expect(launch(page)).toHaveAttribute('data-perspective','department');expect(await order(page)).toEqual(orders.department);
 await page.locator('#roiSensitivityOpen').click();
 await expect(page.locator('#roiSensitivityDialog #customerPersonaOpen')).toBeVisible();
 await choose(page,'cfo');await expect(page.locator('#roiSensitivityDialog')).toBeVisible();
 await page.locator('#roiSensitivityDialog .ssClose').click();
 page.once('dialog',d=>d.accept());await page.locator('#guideNew').click();
 await expect(launch(page)).toHaveAttribute('data-perspective','cfo');
});

test('cost drilldowns follow semantic metrics after persona reordering',async({page})=>{
 await demo(page);
 for(const role of Object.keys(orders)){
  await choose(page,role);
  for(const key of ['roi','net','labor','tech']){
   const source=page.locator('[data-cost-key="'+key+'"] [data-cb-open="'+key+'"]').first();
   await expect(source).toBeVisible();await source.click();
   await expect(page.locator('#cbTitle')).toHaveText({roi:'ROI',net:'Nettonutzen',labor:'Personalkosten',tech:'Technologiekosten'}[key]);
   await page.locator('#cbClose').click();
  }
  await expect(page.locator('[data-perspective-section="time"] [data-cb-open]')).toHaveCount(0);
 }
});
