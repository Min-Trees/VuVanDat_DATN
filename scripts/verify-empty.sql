SELECT 'Users' AS t, count(*) FROM "Users"
UNION ALL SELECT 'Vehicles', count(*) FROM "Vehicles"
UNION ALL SELECT 'TelemetryRecords', count(*) FROM "TelemetryRecords"
UNION ALL SELECT 'Tenants', count(*) FROM "Tenants"
UNION ALL SELECT 'Orders', count(*) FROM "Orders"
UNION ALL SELECT 'Trips', count(*) FROM "Trips"
UNION ALL SELECT 'AuditLogs', count(*) FROM "AuditLogs";
