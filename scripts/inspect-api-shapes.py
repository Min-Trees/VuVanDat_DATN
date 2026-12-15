"""In ra shape du lieu cua cac endpoint de viet code frontend chinh xac."""

import json
import urllib.request

BASE = "http://localhost:5000/api/v1"

req = urllib.request.Request(
    f"{BASE}/auth/login",
    data=json.dumps({"email": "admin@vdbus.vn", "password": "AdminPassword123!"}).encode(),
    headers={"Content-Type": "application/json"},
    method="POST",
)
with urllib.request.urlopen(req, timeout=20) as r:
    token = json.loads(r.read())["accessToken"]


def get(path):
    r = urllib.request.Request(f"{BASE}{path}")
    r.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(r, timeout=20) as resp:
            return json.loads(resp.read())
    except Exception as e:  # noqa: BLE001
        return {"__error__": str(e)[:120]}


def shape(obj, depth=0, prefix=""):
    """In ra cau truc du lieu dang cay."""
    if depth > 3:
        return
    if isinstance(obj, list):
        print(f"{prefix}[] len={len(obj)}")
        if obj:
            shape(obj[0], depth + 1, prefix + "  [0].")
        return
    if isinstance(obj, dict):
        for k, v in obj.items():
            if isinstance(v, (dict, list)):
                print(f"{prefix}{k}:")
                shape(v, depth + 1, prefix + "  ")
            else:
                print(f"{prefix}{k}: {type(v).__name__} = {str(v)[:60]!r}")
        return
    print(f"{prefix}{obj!r}")


PATHS = [
    "/PnL/summary",
    "/PnL/by-vehicle",
    "/PnL/by-customer",
    "/PnL/by-trip",
    "/PnL/by-route",
    "/Hos/fleet-overview",
    "/Geofences/detention-records",
    "/Telematics/fleet-live",
    "/Fuel",
    "/Fuel/summary?vehicleId=e1000000-0000-0000-0000-000000000008&fromDate=2026-01-01&toDate=2026-12-31",
    "/Maintenance/orders",
    "/fleet/tires",
    "/fleet/documents/expiring",
    "/safety/alerts",
    "/safety/accidents",
    "/Trips",
    "/Orders",
]

for p in PATHS:
    print("=" * 78)
    print(f"GET {p}")
    print("=" * 78)
    data = get(p)
    if isinstance(data, dict) and "__error__" in data:
        print(f"  ERROR: {data['__error__']}")
        continue
    shape(data)
    print()
