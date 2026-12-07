"""Kiem tra chinh xac trang Web Admin nao goi API that.

Phat hien ca 2 kieu goi:
  1. Service client co ban:  ordersService.getOrders() ...
  2. apiClient truc tiep:     apiClient.get('/vehicles')
  3. fetch truc tiep:         fetch(`${base}/...`)

Trang chi hien thi du lieu gia lap se khong co ket qua nao.
"""

import re
from pathlib import Path

SRC = Path(r"D:\Job\VuVanDat\web\admin\src")
PAGES = SRC / "pages"

svc_call = re.compile(r"\b\w+Service\.\w+\s*\(")
api_client = re.compile(r"\bapiClient\.\w+\s*\(")
raw_fetch = re.compile(r"\bfetch\s*\(")
use_effect = re.compile(r"\buseEffect\s*\(")
svc_import = re.compile(r"from '\.\./services/apiService'")

rows = []
for f in sorted(PAGES.glob("*.tsx")):
    if ".test." in f.name:
        continue
    t = f.read_text(encoding="utf-8")
    n_svc = len(svc_call.findall(t))
    n_cli = len(api_client.findall(t))
    n_fetch = len(raw_fetch.findall(t))
    n_eff = len(use_effect.findall(t))
    total_api = n_svc + n_cli + n_fetch
    # co fallback gia lap khong?
    has_fallback = bool(re.search(r"fallback\w*\s*[:=]|initial\w*\s*[:=]\s*\[", t))
    rows.append((f.name, n_svc, n_cli, n_fetch, n_eff, total_api, has_fallback))

print(f"{'TRANG':<36} {'svc':<5}{'cli':<5}{'fetch':<6}{'eff':<5}{'TONG':<6} FALLBACK")
print("-" * 84)
for name, s, c, fe, e, tot, fb in rows:
    mark = "  <-- MOCK" if fb and tot == 0 else ""
    print(f"{name:<36} {s:<5}{c:<5}{fe:<6}{e:<5}{tot:<6} {'YES' if fb else 'no':<4}{mark}")

print("\n" + "=" * 84)
no_api = [r for r in rows if r[5] == 0]
with_fallback = [r for r in rows if r[5] == 0 and r[6]]
print(f"Tong trang: {len(rows)}")
print(f"Trang KHONG co bat ky loi goi API nao: {len(no_api)}")
for r in no_api:
    print(f"  - {r[0]}")
print(f"\nTrang co du lieu gia lap TAI THOI (fallback) nhung van co fetch: {len(with_fallback) - len(no_api)}")
for r in rows:
    if r[5] > 0 and r[6]:
        print(f"  - {r[0]} (fetch={r[5]}, co fallback)")
