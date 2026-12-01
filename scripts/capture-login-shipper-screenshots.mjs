// Script chup anh giao dien dang nhap Web Admin + tra cuu hang nguoi cho BCTN.
// Chay: node scripts/capture-login-shipper-screenshots.mjs
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'D:/Job/VuVanDat/docs/images/bctn';
const CHROME =
  'C:/Users/npmin/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe';

if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });

const run = async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 1,
    locale: 'vi-VN',
  });
  const page = await ctx.newPage();

  // 5.11 Giao dien dang nhap Web Admin (chua dang nhap)
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 45000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: join(OUT, '5.11-dang-nhap-web-admin.png') });
  console.log('OK   5.11 Giao dien dang nhap Web Admin');

  // 5.28 Giao dien tra cuu hanh trinh don hang (Shipper portal)
  await page.goto('http://localhost:3001/', { waitUntil: 'networkidle', timeout: 45000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: join(OUT, '5.28-tra-cuu-hanh-trinh-don-hang.png') });
  console.log('OK   5.28 Giao dien tra cuu hanh trinh don hang');

  // Thu nhap ma tra cuu neu trang co o nhap
  const input = page.locator('input').first();
  if (await input.count()) {
    const token = 'TRK-VNM-20261101001';
    await input.fill(token);
    await page.waitForTimeout(500);
    // Bam nut tra cuu
    const btn = page.locator('button', { hasText: /tra cứu|Tra cứu/i }).first();
    if (await btn.count()) {
      await btn.click();
      await page.waitForTimeout(2500);
    }
    await page.screenshot({ path: join(OUT, '5.28-tra-cuu-hanh-trinh-don-hang.png') });
    console.log('OK   5.28 (co du lieu tra cuu)');
  }

  await browser.close();
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
