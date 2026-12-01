#!/usr/bin/env node

/**
 * Kiem tra tinh nhat quan giua 2 bo tu dien (`vi` va `en`).
 *
 * Loi se duoc bao cao khi:
 * 1. Mot khoa chi co trong `vi` (chua dich sang tieng Anh).
 * 2. Mot khoa chi co trong `en` (thua khoa khong dung).
 * 3. Mot khoa co gia tri rong.
 *
 * Chay: node scripts/check-i18n-parity.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const I18N_FILE = path.join(ROOT, 'web/admin/src/i18n/i18nContext.tsx');

if (!fs.existsSync(I18N_FILE)) {
  console.error(`[FATAL] Khong tim thay file i18n: ${I18N_FILE}`);
  process.exit(1);
}

const source = fs.readFileSync(I18N_FILE, 'utf8');

/**
 * Trich cac khoa trong mot khoi `const <ten>: Record<string, string> = { ... }`.
 * Khoi duoc tach bang dau `}` o dau dong (khong phai `};` cuoi file).
 */
function extractBlock(varname) {
  const startRe = new RegExp(`const\\s+${varname}\\s*:\\s*Record<string,\\s*string>\\s*=\\s*\\{`);
  const m = startRe.exec(source);
  if (!m) return null;

  const startIdx = m.index + m[0].length;
  let depth = 1;
  let i = startIdx;
  while (i < source.length && depth > 0) {
    const ch = source[i];
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    i++;
  }
  return source.slice(startIdx, i - 1);
}

function parseKeys(block) {
  const keys = new Set();
  const values = new Map();
  if (!block) return { keys, values };

  const re = /'([^']+)'\s*:\s*'((?:[^'\\]|\\.)*)'/g;
  let m;
  while ((m = re.exec(block)) !== null) {
    keys.add(m[1]);
    values.set(m[1], m[2]);
  }
  return { keys, values };
}

const viBlock = extractBlock('vi');
const enBlock = extractBlock('en');

if (!viBlock || !enBlock) {
  console.error('[FATAL] Khong tim thay khoi dich `vi` hoac `en` trong i18nContext.tsx');
  process.exit(1);
}

const vi = parseKeys(viBlock);
const en = parseKeys(enBlock);

let errors = 0;

// 1. Khoa chi co trong `vi`
const missingInEn = [...vi.keys].filter((k) => !en.keys.has(k)).sort();
for (const key of missingInEn) {
  console.error(`[ERROR: MISSING EN] "${key}" chua co ban dich tieng Anh`);
  errors++;
}

// 2. Khoa chi co trong `en`
const missingInVi = [...en.keys].filter((k) => !vi.keys.has(k)).sort();
for (const key of missingInVi) {
  console.error(`[ERROR: MISSING VI] "${key}" chua co ban dich tieng Viet`);
  errors++;
}

// 3. Gia tri rong
for (const [locale, parsed] of [['vi', vi], ['en', en]]) {
  for (const [key, value] of parsed.values) {
    if (!value.trim()) {
      console.error(`[ERROR: EMPTY VALUE] "${key}" trong locale ${locale} co gia tri rong`);
      errors++;
    }
  }
}

const total = vi.keys.size;
if (errors > 0) {
  console.error(
    `\n[ERROR] Phat hien ${errors} loi tu dien. Tong so khoa: ${total}. Vui long bo sung day du ca vi va en!`
  );
  process.exit(1);
}

console.log(
  `[OK] Tu dien i18n nhat quan: ${total} khoa, day du ca tieng Viet va tieng Anh.\n`
);
