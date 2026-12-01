#!/usr/bin/env node

/**
 * Linter kiểm tra tuân thủ nguyên tắc Enterprise B2B SaaS:
 *
 * 1. Tuyệt đối KHÔNG có Emoji trong mã nguồn giao diện (web, packages, mobile).
 * 2. Cấm hardcode mã màu hex/rgb/rgba trong các file UI (phải dùng design token / CSS variables).
 * 3. Cấm tham chiếu tới CSS variable `var(--vdbus-*)` KHÔNG được định nghĩa trong
 *    design tokens (token chết -> thuộc tính rơi về giá trị mặc định, giao diện vỡ).
 * 4. Cấm dùng màu Material Flutter tĩnh (Colors.white / Colors.black12 / ...)
 *    trong mã nguồn Flutter - buộc dùng design token VDBusColors.
 */

const fs = require('fs');
const path = require('path');

// Regex phát hiện Emoji phổ biến
const EMOJI_REGEX =
  /[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F600}-\u{1F64F}]|[\u{1F680}-\u{1F6FF}]/u;

// Regex phát hiện hardcoded colors (#hex, rgb(), rgba())
const HARDCODED_COLOR_REGEX = /(#[0-9a-fA-F]{3,8}\b|rgba?\([^)]+\))/;

// Regex tham chiếu CSS variable của design system
const CSS_VAR_REGEX = /var\(\s*--vdbus-([a-z0-9-]+)\s*(?:,|\))/gi;

// Regex màu Material Flutter tĩnh (được phép trong file khai báo theme)
const FLUTTER_MATERIAL_COLOR_REGEX =
  /\bColors\.(white|black|black12|black26|black38|black45|black54|black87|grey|grey[0-9]{2,3}|blue|blue[0-9]{2,3}|green|green[0-9]{2,3}|red|red[0-9]{2,3}|orange|orange[0-9]{2,3}|amber|amber[0-9]{2,3}|yellow|yellow[0-9]{2,3}|teal|teal[0-9]{2,3}|indigo|indigo[0-9]{2,3}|purple|purple[0-9]{2,3}|pink|pink[0-9]{2,3}|brown|brown[0-9]{2,3}|cyan|cyan[0-9]{2,3}|lime|lime[0-9]{2,3}|deepOrange|deepPurple|lightBlue|lightGreen)\b/g;

const ROOT_DIR = path.resolve(__dirname, '..');
const SCAN_DIRS = ['packages/design-system/src', 'web', 'mobile/lib'];
const IGNORE_FILES = ['tokens.scss', 'theme.dart']; // Nơi duy nhất được định nghĩa token

const TOKENS_SCSS = path.join(ROOT_DIR, 'packages/design-system/src/tokens/tokens.scss');

let errorCount = 0;

/**
 * Đọc danh sách design token hợp lệ từ tokens.scss.
 * Token khai báo qua alias (`--vdbus-color-success: var(--vdbus-color-success-text)`)
 * vẫn được tính là hợp lệ vì bản thân nó đã được định nghĩa.
 */
function loadDefinedTokens() {
  if (!fs.existsSync(TOKENS_SCSS)) {
    console.error(`[FATAL] Không tìm thấy file design token: ${TOKENS_SCSS}`);
    process.exit(1);
  }
  const content = fs.readFileSync(TOKENS_SCSS, 'utf8');
  const tokens = new Set();
  const re = /^\s*--vdbus-([a-z0-9-]+)\s*:/gim;
  let m;
  while ((m = re.exec(content)) !== null) {
    tokens.add(m[1]);
  }
  return tokens;
}

function scanDirectory(dir, definedTokens) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== 'dist' && entry.name !== 'build') {
        scanDirectory(fullPath, definedTokens);
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      if (['.tsx', '.ts', '.jsx', '.js', '.dart', '.css', '.scss'].includes(ext)) {
        checkFile(fullPath, definedTokens);
      }
    }
  }
}

function checkFile(filePath, definedTokens) {
  const fileName = path.basename(filePath);
  if (IGNORE_FILES.includes(fileName)) return;

  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');

  lines.forEach((line, index) => {
    const lineNo = index + 1;
    const trimmed = line.trim();
    const isComment =
      trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*');

    // 1. Kiểm tra Emoji
    if (EMOJI_REGEX.test(line)) {
      console.error(`[ERROR: EMOJI DETECTED] ${filePath}:${lineNo}`);
      console.error(`  > ${trimmed}`);
      errorCount++;
    }

    // 2. Kiểm tra Hardcoded color trong JSX/TSX/CSS component (không áp dụng cho comment và file test)
    if (
      (filePath.endsWith('.tsx') ||
        filePath.endsWith('.css') ||
        filePath.endsWith('.scss') ||
        filePath.endsWith('.dart')) &&
      !filePath.includes('.test.') &&
      !filePath.includes('.stories.') &&
      !isComment
    ) {
      // Cho phép 'transparent', 'currentColor', 'inherit'
      if (
        HARDCODED_COLOR_REGEX.test(line) &&
        !line.includes('var(--vdbus-') &&
        !line.includes('// allow-color')
      ) {
        console.error(
          `[ERROR: HARDCODED COLOR] ${filePath}:${lineNo} - Phải sử dụng Design Token (var(--vdbus-*))`
        );
        console.error(`  > ${trimmed}`);
        errorCount++;
      }
    }

    // 3. Kiểm tra CSS variable chết (token không tồn tại trong tokens.css)
    if (!isComment) {
      CSS_VAR_REGEX.lastIndex = 0;
      let vm;
      while ((vm = CSS_VAR_REGEX.exec(line)) !== null) {
        const tokenName = vm[1];
        if (!definedTokens.has(tokenName)) {
          console.error(
            `[ERROR: UNDEFINED TOKEN] ${filePath}:${lineNo} - "--vdbus-${tokenName}" chưa được định nghĩa trong tokens.scss`
          );
          console.error(`  > ${trimmed}`);
          errorCount++;
        }
      }
    }

    // 4. Kiểm tra màu Material Flutter tĩnh (phải dùng VDBusColors)
    if (filePath.endsWith('.dart') && !isComment) {
      FLUTTER_MATERIAL_COLOR_REGEX.lastIndex = 0;
      let cm;
      while ((cm = FLUTTER_MATERIAL_COLOR_REGEX.exec(line)) !== null) {
        console.error(
          `[ERROR: MATERIAL COLOR] ${filePath}:${lineNo} - "Colors.${cm[1]}" cấm dùng, hãy dùng VDBusColors token`
        );
        console.error(`  > ${trimmed}`);
        errorCount++;
      }
    }
  });
}

const definedTokens = loadDefinedTokens();
console.log(
  `--- Đang quét vi phạm nguyên tắc giao diện Enterprise B2B SaaS (${definedTokens.size} design token hợp lệ) ---`
);
for (const scanDir of SCAN_DIRS) {
  scanDirectory(path.join(ROOT_DIR, scanDir), definedTokens);
}

if (errorCount > 0) {
  console.error(
    `\n[ERROR] Phat hien ${errorCount} loi vi pham nguyen tac (Emoji / Hardcoded Color / Undefined Token / Material Color). Vui long sua lai!`
  );
  process.exit(1);
} else {
  console.log(
    '[OK] Dat chuan: Khong co Emoji, khong co mau hardcode, khong tham chieu token chet trong thanh phan giao dien.\n'
  );
}
