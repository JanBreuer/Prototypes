const {test,expect}=require('@playwright/test');
const M=require('../../business-value-model.js');
test('capacity conserves time and does not invent available time',()=>{
 const c=M.capacity(1000,600,50,{mode:'hours',quality:80,other:25});
 expect(c.gross).toBe(400);expect(c.quality).toBe(80);expect(c.other).toBe(80);expect(c.net).toBe(240);
 expect(c.financial).toBe(120);expect(c.free).toBe(120);expect(c.after+c.quality+c.other+c.financial+c.free).toBe(1000);
 const d=M.capacity(1000,600,50,{mode:'hours',quality:450,other:25});
 expect(d.net).toBe(-50);expect(d.free).toBe(0);expect(d.deficit).toBe(50);
});
test('adjusted ROI accounts for reinvestment and preserves inactive baseline',()=>{
 const base={before:1000,after:600,baseLabor:50000,targetLabor:30000,real:50,net:100000,investment:20000,monthNet:10000,horizon:12};
 const f=M.scenario({...base,cfg:{mode:'hours',quality:80,other:25}}).financial;
 expect(f.qualityCost).toBe(4000);expect(f.realized).toBe(6000);expect(f.correction).toBe(-4000);
 expect(f.net).toBe(52000);expect(f.roi).toBe(260);
 expect(M.scenario({...base,cfg:{}}).financial.net).toBe(base.net);
});
test('impact normalizes directional change, excludes unknown values and ROI',()=>{
 const s={impact:{errors:{today:12,ai:3,target:3,importance:'high'},quality:{today:60,ai:60,target:80,importance:'low'},csat:{today:70},roi:{today:0,ai:500,target:100}}};
 const a=M.impact(s,'today','ai');
 expect(a.score).toBe(87.5);expect(a.total).toBe(3);expect(a.scored).toBe(2);
 expect(M.impact(s,'rules','ai').score).toBeNull();
 expect(M.impact({impact:{errors:{today:12,ai:21,target:3}}},'today','ai').score).toBe(0);
});
test('monetary conversion is opt-in and existing extra benefit blocks double counting',()=>{
 const s={impact:{errors:{today:12,ai:3,money:250,confirmed:true,note:'10 cases x 25 EUR'}}};
 expect(M.money(s,'ai').total).toBe(2250);
 expect(M.money(s,'rules').total).toBe(0);expect(M.money(s,'ai',true).total).toBe(0);
 expect(M.money({impact:{errors:{today:12,ai:3,money:250,confirmed:false,note:'basis'}}},'ai').total).toBe(0);
});
test('business value tabs and persistence work on mobile and desktop',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('magenta-lab-intro-v2-ai-or-nay','1');localStorage.setItem('ai-or-nay:setup-tour:v1','done');localStorage.setItem('ai-or-nay:results-tour:v1','done');});
 await page.goto('/tools/ai-or-nay/');await page.locator('#guideDE').click();
 if(!(await page.locator('#guideDemo').isVisible()))await page.locator('#caseLibraryMenuTitle').click();
 await page.locator('#guideDemo').click();await page.locator('#demoCasePicker [data-demo-case="it"]').click();await page.locator('[data-demo-confirm]').click();
 await expect(page.locator('#businessValue')).toBeVisible();
 await page.locator('[data-bv-tab="capacity"]').click();await expect(page.locator('#businessValue svg')).toBeVisible();
 await page.locator('[data-bv-tab="impact"]').click();await expect(page.locator('.bv-category')).toHaveCount(20);
 await page.locator('.bv-category').first().click();await expect(page.getByText('Bewertungsabdeckung',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>serialize().businessValue.impact.quality)).toBeTruthy();
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 await page.locator('#guideEN').click();await expect(page.locator('[data-bv-tab="capacity"]')).toHaveText('Capacity value');
 await page.locator('[data-bv-tab="finance"]').click();await expect(page.locator('#guideLeanResults')).toBeVisible();
});