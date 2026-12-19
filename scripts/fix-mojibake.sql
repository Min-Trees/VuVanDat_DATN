-- =============================================================================
-- SUA MOJIBAKE (mo rong): van ban UTF-8 bi doc nhu Latin-1 truoc khi luu.
-- Vi du: "Nguyễn" -> "Nguyá»…n", "Hòa Khánh" -> "HÃ²a KhÃ¡nh".
-- Cach sua: ma hoa lai thanh LATIN1 lay byte UTF-8 goc, roi decode UTF-8.
-- Chi cap nhat neu roundtrip thanh cong va khac ban goc (idempotent).
-- =============================================================================
CREATE OR REPLACE FUNCTION vdbus_try_fix_mojibake(p_text text)
RETURNS text AS $$
DECLARE v text;
BEGIN
    IF p_text IS NULL THEN RETURN NULL; END IF;
    -- Mojibake kieu Latin-1: "HÃ²a"
    BEGIN
        v := convert_from(convert_to(p_text, 'LATIN1'), 'UTF8');
        IF v <> p_text THEN RETURN v; END IF;
    EXCEPTION WHEN others THEN NULL;
    END;
    -- Mojibake kieu Windows-1252: "Nguyá»…n" (byte 0x85 -> dau ba cham)
    BEGIN
        v := convert_from(convert_to(p_text, 'WIN1252'), 'UTF8');
        IF v <> p_text THEN RETURN v; END IF;
    EXCEPTION WHEN others THEN NULL;
    END;
    RETURN p_text;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

DO $$
DECLARE
    r record;
    n int;
    total int := 0;
BEGIN
    FOR r IN
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND data_type IN ('text', 'character varying')
    LOOP
        BEGIN
            EXECUTE format($f$
                UPDATE %I
                SET %I = vdbus_try_fix_mojibake(%I)
                WHERE %I IS NOT NULL
                  AND vdbus_try_fix_mojibake(%I) <> %I
            $f$, r.table_name, r.column_name, r.column_name,
                 r.column_name, r.column_name, r.column_name);
            GET DIAGNOSTICS n = ROW_COUNT;
            IF n > 0 THEN
                RAISE NOTICE '% .% : fixed % rows', r.table_name, r.column_name, n;
                total := total + n;
            END IF;
        EXCEPTION WHEN others THEN
            NULL;
        END;
    END LOOP;
    RAISE NOTICE 'TOTAL fixed rows: %', total;
END $$;
