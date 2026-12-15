-- Reset toàn bộ dữ liệu public schema (giữ nguyên schema)
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname='public') LOOP
    EXECUTE 'TRUNCATE TABLE public."' || r.tablename || '" RESTART IDENTITY CASCADE';
  END LOOP;
END $$;

SELECT count(*) AS remaining_nonempty FROM (
  SELECT relname, n_live_tup FROM pg_stat_user_tables WHERE n_live_tup > 0
) t;
