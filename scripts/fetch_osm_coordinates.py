"""Fetch coordinates for Hai Phong bus stations using OSM Nominatim (1 req/s policy)."""
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

RAW = Path(r'D:\Job\VuVanDat\data\raw')
OUT = RAW / 'nominatim_cache.json'

QUERIES = [
    'Bến xe Vĩnh Niệm, Lê Chân, Hải Phòng, Việt Nam',
    'Bến xe Thượng Lý, Hồng Bàng, Hải Phòng, Việt Nam',
    'Bến xe Vĩnh Bảo, Hải Phòng, Việt Nam',
    'Bến xe phía Bắc Thủy Nguyên, Hải Phòng, Việt Nam',
    'Bến xe Đồ Sơn, Hải Phòng, Việt Nam',
    'Bến xe Kiến Thụy, Hải Phòng, Việt Nam',
    'Bến xe Tiên Lãng, Hải Phòng, Việt Nam',
    'Bến xe Cát Bà, Cát Hải, Hải Phòng, Việt Nam',
    'KCN Hòa Khánh, Liên Chiểu, Đà Nẵng, Việt Nam',
    'KKT Dung Quất, Bình Sơn, Quảng Ngãi, Việt Nam',
    'KCN Điện Nam Điện Ngọc, Quảng Nam, Việt Nam',
    'Thọ Quang, Sơn Trà, Đà Nẵng, Việt Nam',
]

cache = {}
if OUT.exists():
    cache = json.loads(OUT.read_text(encoding='utf-8'))

for q in QUERIES:
    if q in cache:
        continue
    url = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode(
        {'q': q, 'format': 'json', 'limit': 1, 'accept-language': 'vi'}
    )
    req = urllib.request.Request(url, headers={'User-Agent': 'VDBus-Logistics-Demo/1.0 (contact@vdbus.vn)'})
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            data = json.load(resp)
        hit = data[0] if data else {}
        cache[q] = {
            'lat': float(hit['lat']) if hit else None,
            'lon': float(hit['lon']) if hit else None,
            'display_name': hit.get('display_name', ''),
        }
        print(f"OK  {q} -> {cache[q]['lat']}, {cache[q]['lon']}")
    except Exception as exc:  # noqa: BLE001
        cache[q] = {'lat': None, 'lon': None, 'display_name': str(exc)}
        print(f"ERR {q}: {exc}")
    OUT.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding='utf-8')
    time.sleep(1.2)  # Nominatim policy: max 1 req/s

print('Saved', OUT)
