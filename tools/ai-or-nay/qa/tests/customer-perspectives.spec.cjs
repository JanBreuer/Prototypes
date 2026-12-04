const {test,expect}=require('@playwright/test');
async function demo(page,kind='it'){
 await page.addInitScript(()=>localStorage.setItem('magenta-lab-intro-v2-ai-or-nay','1'));
 await page.goto('/tools/ai-or-nay/');
 await expect(page.locator('#customerPerspective')).toBeHidden();
 await page.locator('#guideDE').click();
 await page.locator('#guideDemo').click();
 await page.locator('#demoCasePicker [data-demo-case="'+kind+'"]').click();
 await page.locator('[data-demo-confirm]').click();
 await expect(page.locator('#customerPerspective')).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.latest.results.errors.length)).toBe(0);
}
const orders={
 management:['finance','time','recurring','setup'],
 cfo:['finance','recurring','setup','time'],
 it:['setup','recurring','finance','time'],
 department:['time','recurring','finance','setup']
};
const order=page=>page.locator('#guideLeanResults [data-perspective-section]').evaluateAll(nodes=>nodes.map(n=>n.dataset.perspectiveSection));
const snapshot=page=>page.evaluate(()=>JSON.stringify({input:serialize(),result:window.latest.results}));
test('perspectives reorder results without modifying calculations or inputs',async({page})=>{
 await demo(page);
 const select=page.locator('#customerPerspective');
 await expect(select).toHaveValue('management');
 const base=await snapshot(page);
 for(const [role,expected] of Object.entries(orders)){
  await select.selectOption(role);
  expect(await order(page)).toEqual(expected);
  expect(await snapshot(page)).toBe(base);
  await expect(page.locator('[data-perspective-section="finance"] .guideTopKpi')).toHaveCount(2);
  await expect(page.locator('[data-perspective-section="time"]')).toBeVisible();
  await expect(page.locator('#guideLeanDetail')).toBeAttached();
 }
 await select.selectOption('it');
 await expect(page.locator('[data-perspective-section="recurring"] .guideLeanRow .label').first()).toHaveText('Technologie');
 await select.selectOption('cfo');
 await expect(page.locator('.guideTopKpiTitle').first()).toContainText('Nettonutzen');
 await page.locator('#compareRules').click();
 await expect(select).toHaveValue('cfo');
 const rulesBase=await snapshot(page);
 for(const role of Object.keys(orders)){
  await select.selectOption(role);
  expect(await snapshot(page)).toBe(rulesBase);
  expect(await order(page)).toEqual(orders[role]);
  await expect(page.locator('[data-perspective-section="time"] .future')).toContainText('Mit Regeln');
 }
 await page.locator('#guideEN').click();
 await expect(page.locator('#customerPerspectiveLabel')).toHaveText('Customer perspective');
 await expect(select).toHaveValue('department');
 await expect(select.locator('option[value="department"]')).toHaveText('Business unit');
 await expect(page.locator('[data-perspective-section="time"] h3')).toHaveText('Human processing effort');
 await page.locator('#compareToday').click();
 await expect(select).toHaveValue('department');
 await page.locator('#guideQuick [data-qfield="volume"]').fill('1300');
 await page.locator('#guideQuick [data-qfield="volume"]').press('Tab');
 await expect.poll(()=>page.evaluate(()=>window.latest.results.vol)).toBe(1300);
 expect(await order(page)).toEqual(orders.department);
});
test('negative result stays visible on mobile in every role',async({page},info)=>{
 await page.setViewportSize({width:390,height:844});
 await demo(page,'invoice');
 const base=await snapshot(page);
 for(const role of Object.keys(orders)){
  await page.locator('#customerPerspective').selectOption(role);
  expect(await snapshot(page)).toBe(base);
  await expect(page.locator('[data-perspective-section="finance"] .guideTopKpi.negative').first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 }
 await page.screenshot({path:info.outputPath('mobile-perspective.png'),animations:'disabled'});
});

test('start persona is optional and persists into demo picker, preview and results',async({page},info)=>{
 await page.addInitScript(()=>localStorage.setItem('magenta-lab-intro-v2-ai-or-nay','1'));
 await page.goto('/tools/ai-or-nay/');
 await page.locator('#guideDE').click();
 const start=page.locator('#customerPerspectiveStart');
 await expect(start).toBeVisible();
 await expect(start.locator('[data-customer-role="management"]')).toHaveAttribute('aria-pressed','true');
 await start.locator('[data-customer-role="cfo"]').click();
 await expect(start.locator('[data-customer-role="cfo"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('#guideEN').click();
 await expect(start.locator('[data-customer-role="department"]')).toContainText('Business unit');
 await expect(start.locator('[data-customer-role="cfo"]')).toHaveAttribute('aria-pressed','true');
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 await page.screenshot({path:info.outputPath('mobile-start-persona.png'),animations:'disabled'});
 await page.locator('#guideDemo').click();
 const demoSelect=page.locator('#customerPerspectiveDemo');
 await expect(demoSelect).toHaveValue('cfo');
 await demoSelect.selectOption('it');
 await page.locator('#demoCasePicker [data-demo-case="it"]').click();
 await expect(demoSelect).toHaveValue('it');
 await demoSelect.selectOption('department');
 await page.locator('[data-demo-confirm]').click();
 await expect(page.locator('#customerPerspective')).toHaveValue('department');
 expect(await order(page)).toEqual(orders.department);
 await expect(start).toBeHidden();
 await page.locator('#customerPerspective').selectOption('cfo');
 page.once('dialog',d=>d.accept());
 await page.locator('#guideNew').click();
 await expect(start).toBeVisible();
 await expect(start.locator('[data-customer-role="cfo"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('#guideDemo').click();
 await expect(demoSelect).toHaveValue('cfo');
 await page.locator('[data-demo-close]').click();
});
