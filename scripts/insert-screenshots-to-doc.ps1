# Chen 28 anh giao dien vao BCTN_VUVANDAT.docx tai cac vi tri placeholder.
# Chi so doan da duoc xac nhan truoc do, xu ly tu cuoi ve dau de khong lech vi tri.
# Usage: powershell -ExecutionPolicy Bypass -File scripts/insert-screenshots-to-doc.ps1

$ErrorActionPreference = 'Stop'

$docPath = 'C:\Users\npmin\Downloads\BCTN_VUVANDAT.docx'
$imgDir = 'D:\Job\VuVanDat\docs\images\bctn'

# Chi so doan (1-based) chua placeholder, theo thu tu trong tai lieu.
$paraIdx = @(2468, 2472, 2476, 2480, 2484, 2488, 2492, 2496, 2500, 2504,
              2509, 2513, 2517, 2521, 2525, 2529, 2533, 2537, 2541, 2545,
              2549, 2553, 2557, 2561, 2565, 2569, 2573, 2578)

$figures = @(
  '5.01-dang-nhap-tai-xe.png',
  '5.02-chuyen-xe.png',
  '5.03-buong-lai-di-dong.png',
  '5.04-buong-lai-so-gio-lai-xe.png',
  '5.05-de-xuat-chuyen-xe.png',
  '5.06-dan-duong-tai-xe.png',
  '5.07-xac-nhan-giao-hang-epod.png',
  '5.08-vi-xe-so-chi-phi.png',
  '5.09-vi-giay-to-xe-tai-xe.png',
  '5.10-ghi-nhan-nhien-lieu.png',
  '5.11-dang-nhap-web-admin.png',
  '5.12-ban-dieu-hanh-tong-quan.png',
  '5.13-quan-ly-don-hang.png',
  '5.14-ban-dieu-phoi-chuyen.png',
  '5.15-ban-do-giam-sat-doi-xe.png',
  '5.16-chuoi-lanh-tpms.png',
  '5.17-gio-lai-dung-cho.png',
  '5.18-mo-phong-tai-truc.png',
  '5.19-quan-ly-khach-hang.png',
  '5.20-quan-ly-doi-xe.png',
  '5.21-quan-ly-tai-xe.png',
  '5.22-nhien-lieu-bao-duong.png',
  '5.23-hoa-don-doi-soat.png',
  '5.24-bao-cao-pnl.png',
  '5.25-ai-copilot-thue-bao.png',
  '5.26-quy-dinh-giao-thong.png',
  '5.27-doi-soat-bot.png',
  '5.28-tra-cuu-hanh-trinh-don-hang.png'
)

$missing = @()
foreach ($f in $figures) {
  if (-not (Test-Path (Join-Path $imgDir $f))) { $missing += $f }
}
if ($missing.Count -gt 0) { throw "Thieu anh: $($missing -join ', ')" }

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0

try {
  $doc = $word.Documents.Open($docPath)
  $pageWidth = $doc.PageSetup.PageWidth - $doc.PageSetup.LeftMargin - $doc.PageSetup.RightMargin

  for ($k = $paraIdx.Count - 1; $k -ge 0; $k--) {
    $i = $paraIdx[$k]
    $imgPath = Join-Path $imgDir $figures[$k]

    $rng = $doc.Paragraphs.Item($i).Range
    $txt = $rng.Text.Trim()

    if ($txt -notlike '*giao di*n*') {
      throw "Doan $i khong phai placeholder (noi dung: '$txt'). Dung lai chi so."
    }

    # Xoa noi dung placeholder, giu nguyen paragraph mark
    $rng.MoveEnd(1, -1) | Out-Null
    $rng.Delete() | Out-Null

    # Chen anh
    $rng = $doc.Paragraphs.Item($i).Range
    $rng.Collapse(1) | Out-Null
    $shape = $doc.InlineShapes.AddPicture($imgPath, $false, $true, $rng)
    $shape.Range.ParagraphFormat.Alignment = 1

    # Resize giu ti le
    $ratio = $shape.Height / $shape.Width
    $newWidth = [Math]::Min($pageWidth, 460)
    $shape.Width = $newWidth
    $shape.Height = $newWidth * $ratio

    Write-Host "OK   $($figures[$k]) -> doan $i"
  }

  $doc.Save()
  Write-Host "Da luu: $docPath"
  $doc.Close(0)
}
finally {
  $word.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
}
