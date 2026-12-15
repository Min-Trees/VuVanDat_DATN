"""Sinh SQL seed cho mọi bảng public đang có 0 dòng (2 query duy nhất)."""
import subprocess, os
from pathlib import Path

PSQL = r'C:\Program Files\PostgreSQL\17\bin\psql.exe'
ENV = dict(os.environ, PGPASSWORD='vdbus_secret_password_change_in_prod')
ARGS = [PSQL, '-h', 'localhost', '-p', '5432', '-U', 'vdbus_admin', '-d', 'vdbus_logistics',
        '-A', '-F', '|', '-t']

def run(sql):
    r = subprocess.run(ARGS + ['-c', sql], capture_output=True, text=True, encoding='utf-8', env=ENV)
    if r.returncode:
        raise RuntimeError(r.stderr[-1200:])
    return [l.strip() for l in r.stdout.splitlines() if l.strip()]

# Bảng + estimated rows (đủ để chọn; sau check exact cho suspicious)
rows = run("""SELECT c.relname, c.n_live_tup FROM pg_stat_user_tables c
JOIN pg_tables t ON t.tablename=c.relname AND t.schemaname='public'
ORDER BY c.relname;""")
tables = [(l.split('|')[0], int(l.split('|')[1])) for l in rows]
empty = [t for t, n in tables if n == 0]
print('Empty tables:', len(empty))

# Tất cả columns một query
schema_rows = run("""SELECT table_name, column_name, data_type, is_nullable,
    CASE WHEN column_default LIKE 'nextval%' OR is_identity='YES' THEN 'IDENT' ELSE '' END
FROM information_schema.columns WHERE table_schema='public'
ORDER BY table_name, ordinal_position;""")
schema = {}
for l in schema_rows:
    p = l.split('|')
    schema.setdefault(p[0], []).append((p[1], p[2], p[3], p[4]))

def lit(c, typ, i, table):
    c = c.lower()
    # Kiểu dữ liệu quyết định trước; tránh gán text cho cột uuid/array/bool.
    if typ == 'ARRAY': return "'{}'"
    if typ.startswith('json'): return "'{}'"
    if typ == 'boolean': return 'false'
    if typ == 'uuid':
        if c == 'tenantid': return "'a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0'"
        if c == 'driverid': return "'d1000000-0000-0000-0000-000000000001'"
        if c == 'vehicleid': return "'e1000000-0000-0000-0000-000000000001'"
        if c == 'tripid': return "'b1000000-0000-0000-0000-000000000001'"
        if c == 'orderid': return "'0a000000-0000-0000-0000-000000000001'"
        if 'userid' in c: return "'20000000-0000-0000-0000-000000000002'"
        if c == 'id' or c.endswith('id'): return 'gen_random_uuid()'
        return 'NULL'
    if typ.startswith('numeric') or typ in ('integer','bigint','smallint','double precision','real'):
        if any(k in c for k in ('amount','price','cost','value','revenue','budget','fee','salary')):
            return str(1500000*(i+1))
        if any(k in c for k in ('latitude','longitude')):
            return str((16.08 if 'latitude' in c else 108.15) + i*0.01)
        if any(k in c for k in ('status','type','level','severity','priority','channel','category','source','point','score','rate','percent')):
            return '1'
        if any(k in c for k in ('weight','quantity','count','volume','duration','distance')):
            return str(10*(i+1))
        return str(i+1)
    if typ.startswith('timestamp') or typ == 'date':
        return f"now() - interval '{i+1} days'"
    if c == 'id': return f"'{table.lower()}-{i+1}'"
    if c.endswith('code') or c.endswith('number'): return f"'{table[:3].upper()}-2026{i+1:03d}'"
    if 'name' in c or c == 'title': return f"'Dữ liệu mẫu {table} {i+1}'"
    if 'phone' in c: return f"'09{i+1:08d}'"
    if 'email' in c: return f"'sample{i+1}@vdbus.vn'"
    if 'address' in c: return "'Đà Nẵng, Việt Nam'"
    if any(k in c for k in ('description','note','message','content','body','remark')):
        return f"'Dữ liệu minh họa {table} bản ghi {i+1}'"
    if 'url' in c: return "'https://vdbus.vn/evidence/sample.jpg'"
    if c == 'year': return "'2026'"
    if c == 'month': return str(i+1)
    if typ.startswith('text') or typ.startswith('character'): return f"'{table}_{i+1}'"
    return 'NULL'

lines = ['-- Auto-generated seed for all empty public tables.']
for t in empty:
    cols = [x for x in schema.get(t, []) if not (x[0] == 'Id' and x[3] == 'IDENT')]
    if not cols: continue
    notnull = {c for c, ty, nn, ident in cols if nn == 'YES'}
    for i in range(2):
        vals = []
        for c, ty, nn, ident in cols:
            v = lit(c, ty, i, t)
            if v == 'NULL' and c in notnull:
                v = "'%s_%d'" % (t, i+1) if ('text' in ty or 'character' in ty) else '1'
            vals.append(v)
        lines.append(f'INSERT INTO public."{t}" ({", ".join(chr(34)+c+chr(34) for c, _, _, _ in cols)}) VALUES ({", ".join(vals)});')

out = Path(r'D:\Job\VuVanDat\scripts\seed-all-empty-auto.sql')
out.write_text('\n'.join(lines), encoding='utf-8')
print('Wrote', out, 'statements:', len(lines)-1)
