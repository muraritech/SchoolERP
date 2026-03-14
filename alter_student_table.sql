-- ============================================================================
-- ALTER TABLE SCRIPTS FOR STUDENT MODULE
-- School Management System - Student and Class Table Migration
-- ============================================================================
-- Run this script to migrate existing tables to the new structure
-- Based on CSV import requirements
-- ============================================================================

-- ============================================================================
-- STEP 1: ALTER CLASSES TABLE
-- ============================================================================
-- Add new columns to classes table (class_name and section_name)
-- Remove the old 'name' column

-- First, add the new columns
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('classes') AND name = 'class_name')
BEGIN
    ALTER TABLE classes ADD class_name NVARCHAR(50) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('classes') AND name = 'section_name')
BEGIN
    ALTER TABLE classes ADD section_name NVARCHAR(20) NULL;
END
GO

-- Migrate data from 'name' column to new columns (if 'name' column exists)
-- This assumes format like "10-A" where "10" is class and "A" is section
IF EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('classes') AND name = 'name')
BEGIN
    UPDATE classes 
    SET class_name = CASE 
            WHEN CHARINDEX('-', name) > 0 THEN LEFT(name, CHARINDEX('-', name) - 1)
            ELSE name
        END,
        section_name = CASE 
            WHEN CHARINDEX('-', name) > 0 THEN SUBSTRING(name, CHARINDEX('-', name) + 1, LEN(name))
            ELSE 'A'
        END
    WHERE class_name IS NULL OR section_name IS NULL;
END
GO

-- Make columns NOT NULL after migration
ALTER TABLE classes ALTER COLUMN class_name NVARCHAR(50) NOT NULL;
ALTER TABLE classes ALTER COLUMN section_name NVARCHAR(20) NOT NULL;
GO

-- Create indexes for search optimization
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_classes_class_name' AND object_id = OBJECT_ID('classes'))
BEGIN
    CREATE INDEX IX_classes_class_name ON classes(class_name);
END
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_classes_section_name' AND object_id = OBJECT_ID('classes'))
BEGIN
    CREATE INDEX IX_classes_section_name ON classes(section_name);
END
GO

-- Drop old 'name' column if it exists (optional - uncomment if you want to remove)
-- IF EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('classes') AND name = 'name')
-- BEGIN
--     ALTER TABLE classes DROP COLUMN name;
-- END
-- GO

-- ============================================================================
-- STEP 2: ALTER STUDENTS TABLE - ADD NEW COLUMNS
-- ============================================================================

-- Basic Identification
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'admission_number')
BEGIN
    ALTER TABLE students ADD admission_number NVARCHAR(50) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'rfid_id')
BEGIN
    ALTER TABLE students ADD rfid_id NVARCHAR(50) NULL;
END
GO

-- Personal Details
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'first_name')
BEGIN
    ALTER TABLE students ADD first_name NVARCHAR(100) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'surname')
BEGIN
    ALTER TABLE students ADD surname NVARCHAR(100) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'gender')
BEGIN
    ALTER TABLE students ADD gender NVARCHAR(20) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'blood_group')
BEGIN
    ALTER TABLE students ADD blood_group NVARCHAR(10) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'caste')
BEGIN
    ALTER TABLE students ADD caste NVARCHAR(50) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'aadhaar_number')
BEGIN
    ALTER TABLE students ADD aadhaar_number NVARCHAR(20) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'photo_url')
BEGIN
    ALTER TABLE students ADD photo_url NVARCHAR(500) NULL;
END
GO

-- Contact Information
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'mobile_number')
BEGIN
    ALTER TABLE students ADD mobile_number NVARCHAR(15) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'phone_number')
BEGIN
    ALTER TABLE students ADD phone_number NVARCHAR(15) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'email')
BEGIN
    ALTER TABLE students ADD email NVARCHAR(100) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'address')
BEGIN
    ALTER TABLE students ADD address NVARCHAR(MAX) NULL;
END
GO

-- Parent/Guardian Details
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'father_guardian_name')
BEGIN
    ALTER TABLE students ADD father_guardian_name NVARCHAR(200) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'mother_name')
BEGIN
    ALTER TABLE students ADD mother_name NVARCHAR(200) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'parent_login_username')
BEGIN
    ALTER TABLE students ADD parent_login_username NVARCHAR(100) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'parent_login_password')
BEGIN
    ALTER TABLE students ADD parent_login_password NVARCHAR(255) NULL;
END
GO

-- Academic Details
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('students') AND name = 'session_timings')
BEGIN
    ALTER TABLE students ADD session_timings NVARCHAR(100) NULL;
END
GO

-- ============================================================================
-- STEP 3: MODIFY EXISTING COLUMNS TO ALLOW NULL (for backward compatibility)
-- ============================================================================

-- Make user_id nullable (students can be created without user account)
ALTER TABLE students ALTER COLUMN user_id INT NULL;
GO

-- Make parent_id nullable (parent info is now embedded in student)
ALTER TABLE students ALTER COLUMN parent_id INT NULL;
GO

-- Make class_id nullable
ALTER TABLE students ALTER COLUMN class_id INT NULL;
GO

-- Make date_of_birth nullable
ALTER TABLE students ALTER COLUMN date_of_birth DATE NULL;
GO

-- Make admission_date nullable
ALTER TABLE students ALTER COLUMN admission_date DATE NULL;
GO

-- ============================================================================
-- STEP 4: DROP OLD CONSTRAINTS IF THEY EXIST
-- ============================================================================

-- Drop unique constraint on roll_number if it exists (we're using admission_number now)
DECLARE @constraintName NVARCHAR(200);
SELECT @constraintName = name 
FROM sys.indexes 
WHERE object_id = OBJECT_ID('students') 
AND is_unique = 1 
AND name LIKE '%roll_number%';

IF @constraintName IS NOT NULL
BEGIN
    EXEC('ALTER TABLE students DROP CONSTRAINT ' + @constraintName);
END
GO

-- ============================================================================
-- STEP 5: CREATE NEW INDEXES FOR SEARCH OPTIMIZATION
-- ============================================================================

-- Index on admission_number (unique)
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'UX_students_admission_number' AND object_id = OBJECT_ID('students'))
BEGIN
    CREATE UNIQUE INDEX UX_students_admission_number ON students(admission_number) WHERE admission_number IS NOT NULL;
END
GO

-- Index on aadhaar_number for filtering
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_students_aadhaar_number' AND object_id = OBJECT_ID('students'))
BEGIN
    CREATE INDEX IX_students_aadhaar_number ON students(aadhaar_number) WHERE aadhaar_number IS NOT NULL;
END
GO

-- Index on mobile_number for filtering
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_students_mobile_number' AND object_id = OBJECT_ID('students'))
BEGIN
    CREATE INDEX IX_students_mobile_number ON students(mobile_number) WHERE mobile_number IS NOT NULL;
END
GO

-- Index on rfid_id for filtering
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_students_rfid_id' AND object_id = OBJECT_ID('students'))
BEGIN
    CREATE INDEX IX_students_rfid_id ON students(rfid_id) WHERE rfid_id IS NOT NULL;
END
GO

-- ============================================================================
-- STEP 6: MIGRATE EXISTING DATA (if any)
-- ============================================================================

-- Migrate roll_number to admission_number if admission_number is empty
UPDATE students 
SET admission_number = roll_number 
WHERE admission_number IS NULL AND roll_number IS NOT NULL;
GO

-- Set a default value for first_name if it's empty (can pull from user table if linked)
UPDATE s
SET s.first_name = ISNULL(u.full_name, 'Unknown')
FROM students s
LEFT JOIN users u ON s.user_id = u.id
WHERE s.first_name IS NULL;
GO

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Check the new structure of students table
SELECT 
    COLUMN_NAME,
    DATA_TYPE,
    CHARACTER_MAXIMUM_LENGTH,
    IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'students'
ORDER BY ORDINAL_POSITION;
GO

-- Check the new structure of classes table
SELECT 
    COLUMN_NAME,
    DATA_TYPE,
    CHARACTER_MAXIMUM_LENGTH,
    IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'classes'
ORDER BY ORDINAL_POSITION;
GO

-- ============================================================================
-- ROLLBACK SCRIPT (in case you need to undo changes)
-- ============================================================================
/*
-- WARNING: This will delete new columns and their data!

-- Drop new indexes
DROP INDEX IF EXISTS UX_students_admission_number ON students;
DROP INDEX IF EXISTS IX_students_aadhaar_number ON students;
DROP INDEX IF EXISTS IX_students_mobile_number ON students;
DROP INDEX IF EXISTS IX_students_rfid_id ON students;
DROP INDEX IF EXISTS IX_classes_class_name ON classes;
DROP INDEX IF EXISTS IX_classes_section_name ON classes;

-- Drop new columns from students (uncomment to execute)
-- ALTER TABLE students DROP COLUMN admission_number;
-- ALTER TABLE students DROP COLUMN rfid_id;
-- ALTER TABLE students DROP COLUMN first_name;
-- ALTER TABLE students DROP COLUMN surname;
-- ALTER TABLE students DROP COLUMN gender;
-- ALTER TABLE students DROP COLUMN blood_group;
-- ALTER TABLE students DROP COLUMN caste;
-- ALTER TABLE students DROP COLUMN aadhaar_number;
-- ALTER TABLE students DROP COLUMN photo_url;
-- ALTER TABLE students DROP COLUMN mobile_number;
-- ALTER TABLE students DROP COLUMN phone_number;
-- ALTER TABLE students DROP COLUMN email;
-- ALTER TABLE students DROP COLUMN address;
-- ALTER TABLE students DROP COLUMN father_guardian_name;
-- ALTER TABLE students DROP COLUMN mother_name;
-- ALTER TABLE students DROP COLUMN parent_login_username;
-- ALTER TABLE students DROP COLUMN parent_login_password;
-- ALTER TABLE students DROP COLUMN session_timings;

-- Drop new columns from classes (uncomment to execute)
-- ALTER TABLE classes DROP COLUMN class_name;
-- ALTER TABLE classes DROP COLUMN section_name;
*/

PRINT 'Migration completed successfully!';
GO
