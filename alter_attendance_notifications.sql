-- Add SMS and WhatsApp notification tracking columns to attendance_logs
-- Run this on the SQL Server database

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('attendance_logs') AND name = 'sms_sent')
BEGIN
    ALTER TABLE attendance_logs ADD sms_sent BIT DEFAULT 0 NOT NULL;
    PRINT 'Added sms_sent column';
END
ELSE
    PRINT 'sms_sent column already exists';

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('attendance_logs') AND name = 'whatsapp_sent')
BEGIN
    ALTER TABLE attendance_logs ADD whatsapp_sent BIT DEFAULT 0 NOT NULL;
    PRINT 'Added whatsapp_sent column';
END
ELSE
    PRINT 'whatsapp_sent column already exists';
