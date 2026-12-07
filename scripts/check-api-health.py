"""Kiem tra cac endpoint API co phan hoi 5xx/404 hay khong (phat hien feature chua hoan thien)."""

import json
import urllib.error
import urllib.request

BASE = "http://localhost:5000/api/v1"


def call(method, path, token=None, body=None):
    url = f"{BASE}{path}"
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, r.read()[:120]
    except urllib.error.HTTPError as e:
        return e.code, e.read()[:160]
    except Exception as e:  # noqa: BLE001
        return 0, str(e)[:160]


s, b = call("POST", "/auth/login", body={"email": "admin@vdbus.vn", "password": "AdminPassword123!"})
if s != 200:
    print(f"LOGIN FAIL {s} {b}")
    raise SystemExit(1)
token = json.loads(b"") if False else None

# Lay token day du
req = urllib.request.Request(
    f"{BASE}/auth/login",
    data=json.dumps({"email": "admin@vdbus.vn", "password": "AdminPassword123!"}).encode(),
    headers={"Content-Type": "application/json"},
    method="POST",
)
with urllib.request.urlopen(req, timeout=20) as r:
    token = json.loads(r.read())["accessToken"]

ROUTES = [
    ("GET", "/dashboard/summary"),
    ("GET", "/orders"),
    ("GET", "/orders/track/TRK-VNM-20261101001"),
    ("GET", "/trips"),
    ("GET", "/trips/driver/active"),
    ("GET", "/vehicles"),
    ("GET", "/drivers"),
    ("GET", "/customers"),
    ("GET", "/commerce/quotations"),
    ("GET", "/commerce/contracts"),
    ("GET", "/commerce/pricing"),
    ("GET", "/operations/plans"),
    ("GET", "/operations/routes"),
    ("GET", "/operations/stops"),
    ("GET", "/delivery/pods"),
    ("GET", "/delivery/manifests"),
    ("GET", "/fleet/vehicles"),
    ("GET", "/fleet/assets"),
    ("GET", "/fleet/alerts"),
    ("GET", "/fleet/tyres"),
    ("GET", "/driver-management/drivers"),
    ("GET", "/driver-management/attendance"),
    ("GET", "/driver-management/payroll"),
    ("GET", "/safety/alerts"),
    ("GET", "/safety/incidents"),
    ("GET", "/safety/workflows"),
    ("GET", "/safety/insurance"),
    ("GET", "/safety/sos"),
    ("GET", "/partners/suppliers"),
    ("GET", "/partners/contracts"),
    ("GET", "/partners/rentals"),
    ("GET", "/partners/reconciliations"),
    ("GET", "/finance/receivables"),
    ("GET", "/finance/payables"),
    ("GET", "/finance/settlements"),
    ("GET", "/finance/budgets"),
    ("GET", "/finance/invoices"),
    ("GET", "/invoices"),
    ("GET", "/pnl/summary"),
    ("GET", "/fuel/records"),
    ("GET", "/fuel/summary"),
    ("GET", "/fuel/maintenance"),
    ("GET", "/tolls/transactions"),
    ("GET", "/tolls/reconciliation"),
    ("GET", "/regulations/rules"),
    ("GET", "/copilot/usage"),
    ("GET", "/copilot/plans"),
    ("GET", "/copilot/conversations"),
    ("GET", "/metering/readings"),
    ("GET", "/telematics/fleet"),
    ("GET", "/hos/compliance"),
    ("GET", "/hos/detention"),
    ("GET", "/axle-load/simulations"),
    ("GET", "/geofences"),
    ("GET", "/admin/users"),
    ("GET", "/admin/roles"),
    ("GET", "/admin/settings"),
    ("GET", "/admin/catalogs"),
    ("GET", "/admin/webhooks"),
    ("GET", "/admin/notifications"),
    ("GET", "/audit/logs"),
    ("GET", "/audit/summary"),
    ("GET", "/subscriptions/plans"),
    ("GET", "/subscriptions/usage"),
]

print(f"{'STATUS':<8} {'METHOD':<6} PATH")
print("-" * 70)
bad = []
for method, path in ROUTES:
    s, b = call(method, path, token=token)
    flag = ""
    if s == 0:
        flag = "  <- KHONG PHAN HOI"
        bad.append((method, path, s, b))
    elif s >= 500:
        flag = "  <- LOI 5xx"
        bad.append((method, path, s, b))
    elif s == 404:
        flag = "  <- KHONG TON TAI"
        bad.append((method, path, s, b))
    elif s == 401:
        flag = "  <- CHUA DANG NHAP"
    print(f"{s:<8} {method:<6} {path}{flag}")

print("\n" + "=" * 70)
print(f"Tong so route kiem tra: {len(ROUTES)}")
print(f"Route co van de: {len(bad)}")
for m, p, s, b in bad:
    print(f"  {s} {m} {p} :: {b.decode('utf-8', 'replace')[:120]}")
