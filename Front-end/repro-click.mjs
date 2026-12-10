import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
const page = await browser.newPage();
await page.addInitScript(() => {
  localStorage.setItem(
    'giapha_current_user',
    JSON.stringify({ id: '1', username: 'admin', hoTen: 'QT', role: 'admin', isActive: true })
  );
});
await page.goto('http://localhost:4200/person/detail/15/edit', { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);

const chaInput = page.locator('mat-form-field').filter({ has: page.locator('mat-label', { hasText: /^Cha$/ }) }).locator('input');

const read = async (tag) => {
  const v = await chaInput.inputValue();
  const lock = await page.locator('.doi-lock-hint').count();
  const stepVal = await page.locator('.step-val').textContent();
  console.log(tag, JSON.stringify({ giaTri: v, khoaDoi: lock > 0, doi: stepVal }));
};

await read('Ban dau:');
await chaInput.click();
await page.waitForTimeout(600);
await read('Sau lan bam 1:');
await chaInput.click();
await page.waitForTimeout(600);
await read('Sau lan bam 2:');
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
// chọn lại người khác rồi chọn lại bố
await chaInput.click();
await page.waitForTimeout(500);
const opt = page.locator('mat-option').filter({ hasText: 'Tô Long' }).first();
if (await opt.count()) { await opt.click(); await page.waitForTimeout(500); }
await read('Sau khi chon lai Tô Long:');
await browser.close();