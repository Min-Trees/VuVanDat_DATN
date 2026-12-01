"""Render cac trang co anh chup trong PDF BCTN de kiem tra truc quan."""

import re
from pathlib import Path

import pymupdf

PDF = Path(r"D:\Job\VuVanDat\docs\BCTN_VUVANDAT.pdf")
OUT = Path(r"D:\Job\VuVanDat\docs\images\verify")
OUT.mkdir(parents=True, exist_ok=True)

doc = pymupdf.open(PDF)

# Trang nao chua nhieu anh lon (anh chup giao dien)
image_pages: list[tuple[int, int, int]] = []  # (page_no, count, max_area)
for pno in range(doc.page_count):
    page = doc[pno]
    big = 0
    max_w = 0
    for img in page.get_images(full=True):
        xref = img[0]
        try:
            rects = page.get_image_rects(xref)
        except Exception:
            continue
        for r in rects:
            w, h = r.width, r.height
            if w > 200 and h > 120:
                big += 1
                max_w = max(max_w, w)
    if big > 0:
        image_pages.append((pno, big, max_w))

print(f"Tong so trang: {doc.page_count}")
print(f"Trang chua anh kich thuoc lon: {len(image_pages)}")
for pno, big, mw in image_pages:
    print(f"  trang {pno + 1:>3}: {big} anh, rong toi da {mw:.0f}pt")

# Render cac trang do
for pno, _, _ in image_pages:
    pix = doc[pno].get_pixmap(dpi=75)
    pix.save(OUT / f"page-{pno + 1:03d}.png")

print(f"\nDa render {len(image_pages)} trang vao {OUT}")
doc.close()
