"""Phat hien service API khong duoc trang nao su dung (chi tinh len goi ham that, khong tinh import)."""

import re
from pathlib import Path

SRC = Path(r"D:\Job\VuVanDat\web\admin\src")

api = (SRC / "services" / "apiService.ts").read_text(encoding="utf-8")
services = re.findall(r"^export const (\w+) = \{", api, re.M)

# Lay danh sach method cua tung service
methods: dict[str, list[str]] = {}
for svc in services:
    start = api.index(f"export const {svc} = {{")
    # tim dong ket thuc service (dong "};" sau do)
    end = api.index("\n};", start)
    body = api[start:end]
    methods[svc] = re.findall(r"^\s+(?:async\s+)?(\w+)\s*\(", body, re.M)

# Dem so file trang nao goi method that
page_files = list((SRC / "pages").glob("*.tsx"))
page_text = {f: f.read_text(encoding="utf-8") for f in page_files}

print(f"{'SERVICE':<22} {'METHODS':<9} {'DUOC DUNG':<10} {'UNUSED METHODS'}")
print("-" * 90)

unused_total = []
for svc in services:
    used, unused = [], []
    for m in methods[svc]:
        pat = re.compile(rf"\b{svc}\.{m}\s*\(")
        hits = [f.name for f, t in page_text.items() if pat.search(t)]
        if hits:
            used.append((m, hits))
        else:
            unused.append(m)
    status = f"{len(used)}/{len(methods[svc])}"
    print(f"{svc:<22} {len(methods[svc]):<9} {status:<10} {', '.join(unused) if unused else '-'}")
    for m in unused:
        unused_total.append(f"{svc}.{m}")

print("\n" + "=" * 90)
print(f"Tong so method chua duoc trang nao goi: {len(unused_total)}")
for u in unused_total:
    print(f"  - {u}")
