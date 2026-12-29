ALTER TABLE public."TelemetryRecords"
    ADD COLUMN IF NOT EXISTS "TripDistanceKm" numeric(12,4) NOT NULL DEFAULT 0;

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'TelemetryRecords' AND column_name = 'TripDistanceKm';
