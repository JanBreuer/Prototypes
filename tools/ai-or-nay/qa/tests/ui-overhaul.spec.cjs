const {test,expect}=require('@playwright/test');
const URL='/tools/ai-or-nay/';
const key='ai-or-nay:results-tour:v1';
async function open(page){
 await page.addInitScript(()=>{localStorage.setItem('magenta-lab-intro-v2-ai-or-nay','1');localStorage.setItem('ai-or-nay:setup-tour:v1','done');localStorage.setItem('magenta-lab-lang','de');});
 await page.goto(URL);await expect(page.locator('#guideTop')).toBeVisible();
}
async function load(page){
 await page.locator('#guideDemo').click();
 await expect(page.locator('#demoCasePicker .uxDemoIcon svg')).toHaveCount(12);
 await page.locator('#demoCasePicker [data-demo-case="it"]').click();
 await expect(page.locator('#demoCasePicker')).toHaveAttribute('data-stage','preview');
 await page.locator('[data-demo-confirm]').click();
 await expect(page.locator('body')).toHaveClass(/guideResults/);
}
test('first result tour is optional, highlights existing controls and preserves economics',async({page},info)=>{
 await open(page);await load(page);
 const tour=page.locator('#uxResultTour');
 await expect(tour).toBeVisible();
 const snapshot=()=>page.evaluate(()=>JSON.stringify({input:serialize(),result:window.latest.results}));
 const baseline=await snapshot();
 await expect(tour.locator('h2')).toHaveText('KI oder feste Regeln?');
 await expect(tour.locator('.uxSpot')).toBeVisible();
 for(let i=0;i<5;i++){await page.screenshot({path:info.outputPath('tour-step-'+(i+1)+'.png'),animations:'disabled'});await tour.locator('[data-tour=next]').click();}
 await expect(tour.locator('h2')).toHaveText('Die wichtigsten Hebel finden');
 await tour.locator('[data-tour=prev]').click();
 await expect(tour.locator('h2')).toHaveText('Parameter direkt anpassen');
 await tour.locator('[data-tour=skip]').click();await expect(tour).toBeHidden();
 expect(await snapshot()).toBe(baseline);
 await expect.poll(()=>page.evaluate(k=>localStorage.getItem(k),key)).toBe('done');
 await page.reload();await load(page);await expect(tour).toBeHidden();
 await page.locator('#guideEN').click();await page.locator('.uxTourStart').click();
 await expect(tour.locator('h2')).toHaveText('AI or fixed rules?');
 await page.keyboard.press('Escape');await expect(tour).toBeHidden();
});
test('required blank field is identified and focused without changing validation rules',async({page})=>{
 await open(page);const input=page.locator('[data-gfield="case"]');
 await expect(input).toHaveAttribute('aria-invalid','true');
 await page.locator('#gNext').click();await expect(input).toBeFocused();
 await expect(page.locator('#guideBasicVolume')).toBeHidden();
 await input.fill('Synthetic case');await expect(input).not.toHaveAttribute('aria-invalid','true');
 await expect(page.locator('[data-gfield="volume"]')).toHaveAttribute('aria-invalid','true');
});
test('mobile demo, tour, navigation and live parameters fit the viewport',async({page},info)=>{
 await page.setViewportSize({width:390,height:844});await open(page);await load(page);
 const tour=page.locator('#uxResultTour');await expect(tour).toBeVisible();
 const box=await tour.boundingBox();expect(box.width).toBeLessThanOrEqual(390);
 await page.screenshot({path:info.outputPath('mobile-result-tour.png'),animations:'disabled'});
 await tour.locator('[data-tour=skip]').click();
 const nav=page.locator('#uxResultNav');await expect(nav).toBeVisible();
 const y=await nav.locator('button').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
 expect(Math.max(...y)-Math.min(...y)).toBeLessThanOrEqual(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 await page.locator('.cb-toolbar [data-cb-open="all"]').click();
 const editor=page.locator('#cbDialog #guideQuick');await expect(editor).toBeVisible();
 const volume=editor.locator('[data-qfield="volume"]');
 await expect(volume).toHaveAccessibleName('Vorgänge pro Monat');
 await volume.fill('1300');await volume.press('Tab');
 await expect.poll(()=>page.evaluate(()=>window.latest.results.vol)).toBe(1300);
 await page.locator('#cbDialogClose').click();
 await page.locator('#operatorOpen').click();
 await expect(page.locator('#operatorBriefing details')).toHaveCount(0);
 await page.locator('#opDetailOpen').click();await expect(page.locator('.opDetailText')).toBeVisible();
 await page.locator('#opDetailBack').click();await expect(page.locator('.opFormula')).toBeVisible();
});

test('setup tour replaces old info, is localized and can be reopened without editing the case',async({page},info)=>{
 await page.setViewportSize({width:390,height:844});await page.goto(URL);
 const tour=page.locator('#uxResultTour[data-tour-mode="setup"]');
 await expect(tour).toBeVisible();
 await expect(page.locator('.intro-overlay')).toHaveCount(0);
 const snapshot=await page.evaluate(()=>JSON.stringify(window.aiGuidedSnapshot()));
 await tour.locator('[data-tour-lang="en"]').click();await expect(tour.locator('h2')).toHaveText('Welcome to AI or Nay');
 await tour.locator('[data-tour-lang="de"]').click();await expect(tour.locator('h2')).toHaveText('Willkommen bei AI or Nay');
 for(const id of ['welcome','demo','inputs','persona','files','briefing']){
  await expect(tour).toHaveAttribute('data-tour-target',id);
  await page.screenshot({path:info.outputPath('setup-'+id+'.png'),animations:'disabled'});
  await tour.locator('[data-tour="next"]').click();
 }
 await expect(tour).toBeHidden();
 expect(await page.evaluate(()=>JSON.stringify(window.aiGuidedSnapshot()))).toBe(snapshot);
 await page.reload();await expect(page.locator('#uxResultTour')).toBeHidden();
 await page.locator('#uxSetupTourOpen').click();await expect(tour).toBeVisible();
 await page.keyboard.press('Escape');await expect(tour).toBeHidden();
 await expect(page.locator('#uxSetupTourOpen')).toBeFocused();
});
