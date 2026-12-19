SELECT 'Swaps' AS k, count(*)::text AS v, count(*) FILTER (WHERE "Status" = 'Pending')::text AS pending FROM "ShiftSwapRequests";
SELECT 'Shifts' AS k, count(*)::text AS v FROM "DriverShifts" WHERE NOT "IsDeleted";
