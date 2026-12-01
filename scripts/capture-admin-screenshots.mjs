// Script chup anh giao dien Web Admin cho BCTN.
// Chay: node scripts/capture-admin-screenshots.mjs
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'D:/Job/VuVanDat/docs/images/bctn';
const BASE = 'http://localhost:3000';
const API = 'http://localhost:5000/api/v1';
const CHROME =
  'C:/Users/npmin/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe';

if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });

// [ten file, ten hien thi tren menu, ten tien do]
const FIGURES = [
  ['5.12-ban-dieu-hanh-tong-quan', 'Tổng quan', 'Ban dieu hanh tong quan'],
  ['5.13-quan-ly-don-hang', 'Đơn hàng', 'Quan ly don hang'],
  ['5.14-ban-dieu-phoi-chuyen', 'Bàn điều phối', 'Ban dieu phoi chuyen'],
  ['5.15-ban-do-giam-sat-doi-xe', 'Bản đồ giám sát', 'Ban do giam sat doi xe'],
  ['5.16-chuoi-lanh-tpms', 'Chuỗi lạnh', 'Chuoi lanh & TPMS'],
  ['5.17-gio-lai-dung-cho', 'Giờ lái', 'Gio lai & thoi gian dung cho'],
  ['5.18-mo-phong-tai-truc', 'Phân bổ tải trục', 'Mo phong tai truc xe'],
  ['5.19-quan-ly-khach-hang', 'Khách hàng', 'Quan ly khach hang'],
  ['5.20-quan-ly-doi-xe', 'Đội xe', 'Quan ly doi xe'],
  ['5.21-quan-ly-tai-xe', 'Tài xế', 'Quan ly tai xe'],
  ['5.22-nhien-lieu-bao-duong', 'Nhiên liệu', 'Nhien lieu & bao duong'],
  ['5.23-hoa-don-doi-soat', 'Hóa đơn', 'Hoa don & doi soat cuoc'],
  ['5.24-bao-cao-pnl', 'Báo cáo P&L', 'Bao cao lai lo theo chuyen'],
  ['5.25-ai-copilot-thue-bao', 'Gói thuê bao', 'AI Copilot & quan ly thue bao'],
  ['5.26-quy-dinh-giao-thong', 'Quy định cấm giờ', 'Quan ly quy dinh giao thong'],
  ['5.27-doi-soat-bot', 'Thu phí tự động', 'Doi soat phi tram BOT'],
];

const run = async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 1,
    locale: 'vi-VN',
  });
  const page = await ctx.newPage();

  const res = await page.request.post(`${API}/auth/login`, {
    data: { email: 'admin@vdbus.vn', password: 'AdminPassword123!' },
  });
  const body = await res.json();
  const token = body.accessToken || (body.data && body.data.accessToken);
  await page.addInitScript((t) => {
    localStorage.setItem('vdbus_access_token', t);
    localStorage.setItem('vdbus_refresh_token', t);
  }, token);

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 45000 });
  await page.waitForTimeout(2500);

  for (const [name, menuLabel, label] of FIGURES) {
    try {
      // Click truc tiep bang DOM: tim span link-text chua tu khoa, roi click vao button cha
      const clicked = await page.evaluate((key) => {
        const spans = Array.from(document.querySelectorAll('.vdbus-sidebar__link-text'));
        const hit = spans.find((s) => (s.textContent || '').trim().includes(key));
        if (!hit) return false;
        const btn = hit.parentElement;
        if (!btn) return false;
        // Sidebar co overflow auto: cuon nav den vi tri item thay vi dung scrollIntoView
        const nav = document.querySelector('.vdbus-sidebar__nav');
        if (nav) {
          const offset = hit.offsetTop - nav.clientHeight / 2;
          nav.scrollTop = offset > 0 ? offset : 0;
        }
        btn.click();
        return true;
      }, menuLabel);

      if (!clicked) {
        console.log(`FAIL ${label} -> khong tim thay menu "${menuLabel}"`);
        continue;
      }

      await page.waitForTimeout(2600);
      await page.screenshot({ path: join(OUT, `${name}.png`) });
      console.log(`OK   ${label} -> ${name}.png`);
    } catch (e) {
      console.log(`FAIL ${label} -> ${e.message.split('\n')[0]}`);
    }
  }

  await browser.close();
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
