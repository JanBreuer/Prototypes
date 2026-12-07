const { test, expect } = require('@playwright/test');
const { Buffer } = require('node:buffer');
async function open(page) {
 await page.addInitScript(()=>{localStorage.setItem('magenta-lab-intro-v2-ai-or-nay','1');localStorage.setItem('ai-or-nay:setup-tour:v1','done');localStorage.setItem('ai-or-nay:results-tour:v1','done');});
 await page.goto('/tools/ai-or-nay/');
 await page.locator('#guideDE').click();
}
test('feedback: screenshot, explicit submission and focus return', async({page})=>{
 let payload;
 await page.route('**/api/feedback', async route=>{payload=route.request().postDataJSON();await route.fulfill({status:201,contentType:'application/json',body:JSON.stringify({ok:true,id:'synthetic'})});});
 await open(page);
 await page.locator('#aonFeedbackOpen').click();
 const d=page.locator('#aonFeedback');
 await expect(d).toBeVisible();
 await d.locator('#aonFeedbackKind').selectOption('bug');
 await d.locator('#aonFeedbackDescription').fill('Synthetic bug, no customer information');
 const img=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=100;c.height=100;return c.toDataURL('image/png').split(',')[1]});
 await d.locator('#aonFeedbackFile').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(img,'base64')});
 await expect(d.locator('[data-preview]')).toBeVisible();
 await d.locator('[data-remove]').click();
 await expect(d.locator('[data-preview]')).toBeHidden();
 await d.locator('#aonFeedbackFile').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(img,'base64')});
 await expect(d.locator('[data-preview]')).toBeVisible();
 expect(payload).toBeUndefined();
 await d.locator('[data-send]').click();
 await expect(d.locator('[data-status]')).toContainText('gespeichert');
 expect(payload.kind).toBe('bug');expect(payload.screenshot).toMatch(/^data:image\/jpeg;base64,/);expect(Object.keys(payload).sort()).toEqual(['description','kind','language','screen','screenshot']);
 await page.keyboard.press('Escape');
 await expect(d).toBeHidden();await expect(page.locator('#aonFeedbackOpen')).toBeFocused();
});
test('feedback: English mobile error preserves input and retries without attachment',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);await page.locator('#guideEN').click();
 let calls=0;
 await page.route('**/api/feedback',async route=>{calls++;expect(route.request().postDataJSON().screenshot).toBeNull();await route.fulfill({status:calls===1?503:201,contentType:'application/json',body:JSON.stringify(calls===1?{ok:false}:{ok:true,id:'synthetic'})});});
 await page.locator('#aonFeedbackOpen').click();const d=page.locator('#aonFeedback');
 await expect(d.getByRole('heading')).toHaveText('Give feedback');
 await d.locator('#aonFeedbackDescription').fill('Synthetic improvement');
 await d.locator('[data-send]').click();await expect(d.locator('[data-status]')).toContainText('Sending failed');
 await expect(d.locator('#aonFeedbackDescription')).toHaveValue('Synthetic improvement');
 await d.locator('[data-send]').click();await expect(d.locator('[data-status]')).toContainText('saved');
});