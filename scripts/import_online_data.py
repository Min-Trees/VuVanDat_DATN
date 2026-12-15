"""Import supplemental real-world data into VDBus DB.

Sources (no API key required):
  - Hai Phong Open Data portal: bus station names/addresses (XLSX, downloaded to data/raw)
  - OSM Nominatim: real coordinates for those locations (data/raw/nominatim_cache.json)
  - OD Mekong Datahub: national vehicle-stock statistics (context only, not per-vehicle)

Telemetry rows generated along routes between those real locations are explicitly
marked IsSimulated = true (no paid GPS feed / API key available).
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import uuid
from pathlib import Path

import psycopg2
from psycopg2.extras import execute_values

ROOT = Path(r'D:\Job\VuVanDat')
CACHE = ROOT / 'data' / 'raw' / 'nominatim_cache.json'
DSN = dict(
    host='localhost', port=5432, dbname='vdbus_logistics',
    user='vdbus_admin', password='vdbus_secret_password_change_in_prod',
)

GEOFENCES = [
    ('Bến xe Vĩnh Niệm (Hải Phòng)', 'Bến xe Vĩnh Niệm, Lê Chân, Hải Phòng, Việt Nam', 2, 300),
    ('Bến xe Thượng Lý (Hải Phòng)', 'Bến xe Thượng Lý, Hồng Bàng, Hải Phòng, Việt Nam', 2, 250),
    ('Bến xe Vĩnh Bảo (Hải Phòng)', 'Bến xe Vĩnh Bảo, Hải Phòng, Việt Nam', 2, 200),
    ('Bến xe phía Bắc Thủy Nguyên', 'Bến xe phía Bắc Thủy Nguyên, Hải Phòng, Việt Nam', 2, 300),
    ('Bến xe Đồ Sơn', 'Bến xe Đồ Sơn, Hải Phòng, Việt Nam', 2, 200),
    ('Bến xe Kiến Thụy', 'Bến xe Kiến Thụy, Hải Phòng, Việt Nam', 2, 200),
    ('Bến xe Tiên Lãng', 'Bến xe Tiên Lãng, Hải Phòng, Việt Nam', 2, 200),
    ('Bến xe Cát Bà', 'Bến xe Cát Bà, Cát Hải, Hải Phòng, Việt Nam', 2, 200),
    ('KCN Hòa Khánh (Đà Nẵng)', 'KCN Hòa Khánh, Liên Chiểu, Đà Nẵng, Việt Nam', 1, 500),
    ('KKT Dung Quất (Quảng Ngãi)', 'KKT Dung Quất, Bình Sơn, Quảng Ngãi, Việt Nam', 1, 600),
    ('Thọ Quang - Sơn Trà (Đà Nẵng)', 'Thọ Quang, Sơn Trà, Đà Nẵng, Việt Nam', 1, 400),
]
# GeofenceType: 1=Port/Warehouse, 2=TollBooth? -> use 1 for warehouse/port, 3 for customer/bus station
# We use 1 = CustomerWarehouse for all (matching backend enum default) except toll booths (2).


def haversine(a, b):
    lat1, lon1 = math.radians(a[0]), math.radians(a[1])
    lat2, lon2 = math.radians(b[0]), math.radians(b[1])
    dlat, dlon = lat2 - lat1, lon2 - lon1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 6371.0 * 2 * math.asin(math.sqrt(h))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    args = ap.parse_args()

    cache = json.loads(CACHE.read_text(encoding='utf-8'))
    points = []
    for name, key, _gtype, radius in GEOFENCES:
        hit = cache.get(key, {})
        if hit.get('lat') is None:
            print(f'SKIP (no coords): {name}')
            continue
        points.append((name, float(hit['lat']), float(hit['lon']), radius))

    conn = psycopg2.connect(**DSN)
    cur = conn.cursor()
    cur.execute('SELECT "Id" FROM "Tenants" ORDER BY "CreatedAtUtc" LIMIT 1')
    tenant = cur.fetchone()[0]
    cur.execute('SELECT "Id", "LicensePlate" FROM "Vehicles" ORDER BY "LicensePlate"')
    vehicles = cur.fetchall()
    print(f'Tenant={tenant}, vehicles={len(vehicles)}, geofences={len(points)}')

    now = dt.datetime.now(dt.timezone.utc)
    gf_rows = [
        (str(uuid.uuid4()), tenant, name, 1, None, lat, lon, radius, None, 60, 150000, True, now, now)
        for name, lat, lon, radius in points
    ]
    print(f'Geofences to insert: {len(gf_rows)}')

    # Telemetry: for each of first 3 seeded vehicles, generate history along a
    # real-coordinate route between two real locations (interpolated straight line
    # between real points, clearly flagged simulated).
    tel_rows = []
    for vi, (vid, plate) in enumerate(vehicles[:3]):
        start = points[vi % len(points)]
        end = points[(vi + 2) % len(points)]
        dist_km = haversine((start[1], start[2]), (end[1], end[2]))
        steps = 20
        for s in range(steps):
            t = s / (steps - 1)
            lat = start[1] + (end[1] - start[1]) * t
            lon = start[2] + (end[2] - start[2]) * t
            recorded = now - dt.timedelta(hours=2 - vi) + dt.timedelta(minutes=3 * s)
            heading = (math.degrees(math.atan2(end[2] - start[2], end[1] - start[1])) + 90) % 360
            tel_rows.append((
                str(uuid.uuid4()), tenant, None, vid, recorded,
                round(lat, 6), round(lon, 6), round(45 + 5 * math.sin(t * math.pi), 1),
                round(heading, 1), -18.6 if vi == 2 else None, 85 if vi == 2 else None,
                75 - t * 5, None, False, True, now, now,
            ))
    print(f'Telemetry to insert: {len(tel_rows)} (simulated, real anchor coordinates)')

    cfg_rows = [(
        str(uuid.uuid4()), now, now, tenant, '', '',
        json.dumps({
            'source': 'Hai Phong Open Data + OSM Nominatim',
            'urls': [
                'https://data.haiphong.gov.vn/en/group/giao-thong-van-tai',
                'https://nominatim.openstreetmap.org/',
                'https://data.vietnam.opendevelopmentmekong.net/en/dataset/the-transportation-vehicles-in-vietnam',
            ],
            'license': 'CC BY-SA / ODbL',
            'note': 'Không có API key quanlyxe.vn; telemetry mẫu được đánh dấu IsSimulated=true.',
        }, ensure_ascii=False),
        False, '', now, 'OpenData VN',
        'Dữ liệu bến xe từ cổng mở Hải Phòng + tọa độ OSM; telemetry mẫu', 2, 1, ['geofence', 'telemetry'],
    )]

    if args.dry_run:
        print('DRY RUN - nothing written.')
        conn.close()
        return

    execute_values(cur, '''
        INSERT INTO "Geofences" ("Id","TenantId","Name","GeofenceType","CustomerId",
            "CenterLatitude","CenterLongitude","RadiusMeters","PolygonCoordinatesJson",
            "FreeTimeMinutes","DetentionRatePerHourVnd","IsActive","CreatedAtUtc","UpdatedAtUtc")
        VALUES %s ON CONFLICT DO NOTHING''', gf_rows)
    execute_values(cur, '''
        INSERT INTO "TelemetryRecords" ("Id","TenantId","DeviceId","VehicleId","RecordedAtUtc",
            "Latitude","Longitude","SpeedKmh","HeadingDegrees","TemperatureCelsius",
            "HumidityPercentage","FuelLevelPercentage","TirePressuresJson","IsDoorOpen",
            "IsSimulated","CreatedAtUtc","UpdatedAtUtc")
        VALUES %s ON CONFLICT DO NOTHING''', tel_rows)
    # IntegrationConfigs columns: Id, CreatedAtUtc, UpdatedAtUtc, TenantId, ApiKey, BaseUrl,
    # ConfigJson, IsSandbox, LastErrorMessage, LastSyncAtUtc, Name, Notes, Status, Type, SupportedFeatures
    for cfg in cfg_rows:
        cur.execute('''
            INSERT INTO "IntegrationConfigs" ("Id","CreatedAtUtc","UpdatedAtUtc","TenantId",
                "ApiKey","BaseUrl","ConfigJson","IsSandbox","LastErrorMessage","LastSyncAtUtc",
                "Name","Notes","Status","Type","SupportedFeatures")
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
            ON CONFLICT DO NOTHING''', cfg)
    conn.commit()
    print('Committed.')
    conn.close()


if __name__ == '__main__':
    main()
