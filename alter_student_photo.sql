-- Migration: Replace photo_url with photo_data and photo_thumbnail columns
-- Run this against the SchoolERP database

-- Add new columns for base64 photo storage
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE Name = 'photo_data' AND Object_ID = Object_ID('students'))
BEGIN
    ALTER TABLE students ADD photo_data NVARCHAR(MAX) NULL;
    PRINT 'Added photo_data column';
END

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE Name = 'photo_thumbnail' AND Object_ID = Object_ID('students'))
BEGIN
    ALTER TABLE students ADD photo_thumbnail NVARCHAR(MAX) NULL;
    PRINT 'Added photo_thumbnail column';
END

-- Optionally drop old photo_url column (uncomment if ready)
-- IF EXISTS (SELECT 1 FROM sys.columns WHERE Name = 'photo_url' AND Object_ID = Object_ID('students'))
-- BEGIN
--     ALTER TABLE students DROP COLUMN photo_url;
--     PRINT 'Dropped photo_url column';
-- END

PRINT 'Migration complete.';
