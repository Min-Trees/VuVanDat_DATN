DO $$
DECLARE
  r record;
  n bigint;
BEGIN
  FOR r IN
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
      AND table_name NOT LIKE 'EFMigration%'
    ORDER BY table_name
  LOOP
    EXECUTE format('SELECT count(*) FROM %I', r.table_name) INTO n;
    RAISE NOTICE '%|%', r.table_name, n;
  END LOOP;
END $$;
