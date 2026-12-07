const {test,expect}=require('@playwright/test');
const URL='/tools/ai-or-nay/';
const key='ai-or-nay:results-tour:v1';
async function open(page){
 await page.addInitScript(()=>{localStorage.setItem('magenta-lab-intro-v2-ai-or-nay','1');localStorage.setItem('ai-or-nay:setup-tour:v1','done');localStorage.setItem('magenta-lab-lang','de');});
 await page.goto(URL);await expect(page.locator('#guideTop')).toBeVisible();
}
async function load(page){
 if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#guideDemo').click();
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
 await page.locator('[data-cb-time="time-today"]').first().click();
 await page.locator('#cbDialog [data-cb-action="parameters"]').click();
 await page.locator('#cbAllParams').click();
 const editor=page.locator('#cbDialog #guideQuick');await expect(editor).toBeVisible();
 const volume=editor.locator('[data-qfield="volume"]');
 await expect(volume).toHaveAccessibleName('Vorgänge pro Monat');
 await volume.fill('1300');await volume.press('Tab');
 await expect.poll(()=>page.evaluate(()=>window.latest.results.vol)).toBe(1300);
 await page.locator('#cbDialogClose').click();
 if(await page.locator('#caseLibraryMenuTitle').count()&&!(await page.locator('#operatorOpen').isVisible()))await page.locator('#caseLibraryMenuTitle').click();await page.locator('#operatorOpen').click();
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

test('minutes drill down in every perspective and match exact engine times for AI and rules',async({page},info)=>{
 await open(page);await load(page);await page.locator('#uxResultTour [data-tour=skip]').click();
 await expect(page.locator('.cb-toolbar')).toHaveCount(0);
 const dialog=page.locator('#cbDialog'),time=page.locator('[data-perspective-section="time"]');
 for(const role of ['management','cfo','it','department']){
  await page.locator('#customerPersonaOpen').click();await page.locator('[data-customer-role="'+role+'"]').click();
  for(const future of [false,true]){
   const expected=await page.evaluate(future=>future?window.latest.results.after:window.latest.results.before,future);
   const key=future?'time-future':'time-today';
   await expect(time.locator('[data-cb-time="'+key+'"]')).toHaveCount(2);
   await time.locator('[data-cb-time="'+key+'"]').first().click();
   await expect(dialog).toBeVisible();
   expect(Number(await dialog.locator('#cbMeasureTotal').getAttribute('data-value'))).toBeCloseTo(expected,8);
   await expect(dialog.locator('.cb-task-choice').first()).toBeVisible();
   await dialog.locator('.cb-task-choice').first().click();
   await expect(dialog.locator('.cb-time-grid')).toBeVisible();
   await expect(dialog.locator('.cb-calc-steps')).toContainText('min');
   if(role==='management'&&future)await page.screenshot({path:info.outputPath('management-time-task.png'),animations:'disabled'});
   await dialog.locator('#cbDialogClose').click();
   if(await page.locator('#cbClose').isVisible())await page.locator('#cbClose').click();
  }
 }
 await page.locator('#compareRules').click();
 const expected=await page.evaluate(()=>window.roiSensitivityRuleModel(window.latest.results).breakdown.reduce((sum,b)=>sum+b.minutes,0));
 await time.locator('[data-cb-time="time-future"]').last().click();
 expect(Number(await dialog.locator('#cbMeasureTotal').getAttribute('data-value'))).toBeCloseTo(expected,8);
 await dialog.locator('.cb-task-choice').first().click();await expect(dialog.locator('.cb-time-grid')).toContainText('Mit Regeln');
 await dialog.locator('#cbDialogClose').click();
 if(await page.locator('#cbClose').isVisible())await page.locator('#cbClose').click();
 await page.locator('#guideEN').click();await time.locator('[data-cb-time="time-future"]').first().click();
 await expect(dialog.locator('#cbDialogTitle')).toHaveText('Processing time with rules');
 await page.keyboard.press('Escape');
});
test('horizon range has exact limits, updates live and is keyboard accessible',async({page},info)=>{
 await page.setViewportSize({width:390,height:844});await open(page);await load(page);await page.locator('#uxResultTour [data-tour=skip]').click();
 const range=page.locator('#cbHorizon');
 await expect(range).toHaveAttribute('type','range');await expect(range).toHaveAttribute('min','6');await expect(range).toHaveAttribute('max','60');await expect(range).toHaveAttribute('step','1');
 const monthNet=await page.evaluate(()=>window.latest.results.currentMonthNet);
 await range.fill('59');await expect(range).toHaveAttribute('aria-valuetext','59 Monate');await expect(page.locator('#cbHorizonValue')).toHaveText('59 Monate');
 await range.press('ArrowRight');await expect.poll(()=>page.evaluate(()=>window.latest.results.horizon)).toBe(60);
 expect(await page.evaluate(()=>window.latest.results.currentMonthNet)).toBeCloseTo(monthNet,8);
 await range.press('Home');await expect.poll(()=>page.evaluate(()=>window.latest.results.horizon)).toBe(6);
 await page.locator('#guideEN').click();await expect(range).toHaveAttribute('aria-valuetext','6 months');
 await page.screenshot({path:info.outputPath('mobile-horizon-range.png'),animations:'disabled'});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});

test('opened tours stay dismissed after reload in the same tab, independently of completion',async({page})=>{
 await page.goto(URL);
 const tour=page.locator('#uxResultTour');
 await expect(tour).toBeVisible();
 await expect(tour).toHaveAttribute('data-tour-mode','setup');
 await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('ai-or-nay:setup-tour:v1'))).toBe('seen');
 await page.reload();await expect(page.locator('#guideTop')).toBeVisible();
 await expect(tour).toBeHidden();
 await load(page);
 await expect(tour).toBeVisible();await expect(tour).toHaveAttribute('data-tour-mode','results');
 await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('ai-or-nay:results-tour:v1'))).toBe('seen');
 await page.reload();await load(page);await expect(tour).toBeHidden();
 await page.locator('.uxTourStart').click();await expect(tour).toBeVisible();
 await tour.locator('[data-tour=skip]').click();await expect(tour).toBeHidden();
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem('ai-or-nay:results-tour:v1'))).toBe('done');
});

for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 test('first setup spotlight waits for final header '+viewport.width,async({page},info)=>{
  await page.setViewportSize(viewport);
  let release;const gate=new Promise(resolve=>{release=resolve;});let requested=false;
  await page.route('**/case-data.mjs',async route=>{requested=true;await gate;await route.continue();});
  const navigation=page.goto(URL,{waitUntil:'domcontentloaded'});
  try{await expect.poll(()=>requested).toBe(true);await expect(page.locator('#guideTop')).toBeVisible();await expect(page.locator('#uxResultTour[open]')).toHaveCount(0);}finally{release();}
  await navigation;
  const tour=page.locator('#uxResultTour');await expect(tour).toBeVisible();await expect(tour).toHaveAttribute('data-tour-target','welcome');await expect(page.locator('#caseLibraryMenuTitle')).toBeVisible();
  async function checkSpot(selector){await expect.poll(()=>page.evaluate(sel=>{const target=document.querySelector(sel),spot=document.querySelector('#uxResultTour .uxSpot');if(!target||!spot)return Infinity;const r=target.getBoundingClientRect(),s=spot.getBoundingClientRect();const x=Math.max(4,r.left-5),y=Math.max(4,r.top-5);return Math.max(Math.abs(s.left-x),Math.abs(s.top-y),Math.abs(s.width-(Math.min(innerWidth-4,r.right+5)-x)),Math.abs(s.height-(Math.min(innerHeight-4,r.bottom+5)-y)));},selector)).toBeLessThan(2);}
  await checkSpot('.guideBrand');await page.screenshot({path:info.outputPath('first-welcome-'+viewport.width+'.png'),animations:'disabled'});
  await tour.locator('[data-tour=next]').click();await checkSpot('#caseLibraryMenuTitle');await tour.locator('[data-tour=prev]').click();await checkSpot('.guideBrand');
  await tour.locator('[data-tour-lang=en]').click();await checkSpot('.guideBrand');await tour.locator('[data-tour=skip]').click();await page.locator('#uxSetupTourOpen').click();await checkSpot('.guideBrand');await tour.locator('[data-tour=skip]').click();
 });
}
