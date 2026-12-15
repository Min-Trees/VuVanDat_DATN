"""Retry unresolved OSM queries with simpler names (1 req/s)."""
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

OUT = Path(r'D:\Job\VuVanDat\data\raw\nominatim_cache.json')
cache = json.loads(OUT.read_text(encoding='utf-8'))

RETRY = {
    'Bến xe Vĩnh Niệm, Lê Chân, Hải Phòng, Việt Nam': 'Vinh Niem, Le Chan, Hai Phong',
    'Bến xe phía Bắc Thủy Nguyên, Hải Phòng, Việt Nam': 'Thuy Nguyen, Hai Phong',
    'Bến xe Kiến Thụy, Hải Phòng, Việt Nam': 'Kien Thuy, Hai Phong',
    'Bến xe Tiên Lãng, Hải Phòng, Việt Nam': 'Tien Lang, Hai Phong',
    'Bến xe Cát Bà, Cát Hải, Hải Phòng, Việt Nam': 'Cat Ba, Cat Hai, Hai Phong',
    'KKT Dung Quất, Bình Sơn, Quảng Ngãi, Việt Nam': 'Dung Quat, Binh Son, Quang Ngai',
    'KCN Điện Nam Điện Ngọc, Quảng Nam, Việt Nam': 'Dien Nam, Dien Ban, Quang Nam',
}

for key, q in RETRY.items():
    if cache.get(key, {}).get('lat'):
        continue
    url = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode(
        {'q': q, 'format': 'json', 'limit': 1}
    )
    req = urllib.request.Request(url, headers={'User-Agent': 'VDBus-Logistics-Demo/1.0 (contact@vdbus.vn)'})
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            data = json.load(resp)
        hit = data[0] if data else {}
        cache[key] = {
            'lat': float(hit['lat']) if hit else None,
            'lon': float(hit['lon']) if hit else None,
            'display_name': hit.get('display_name', ''),
        }
        print(f"OK  {key} -> {cache[key]['lat']}, {cache[key]['lon']}")
    except Exception as exc:  # noqa: BLE001
        print(f"ERR {key}: {exc}")
    OUT.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding='utf-8')
    time.sleep(1.2)

print('Saved', OUT)
