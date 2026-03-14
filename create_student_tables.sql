-- ============================================================================
-- CREATE TABLE SCRIPTS FOR STUDENT MODULE
-- School Management System - Fresh Student and Class Tables
-- ============================================================================
-- Run this script to create new tables from scratch
-- Based on CSV import requirements
-- ============================================================================

-- ============================================================================
-- CLASSES TABLE (Create from scratch)
-- ============================================================================

IF OBJECT_ID('classes', 'U') IS NULL
BEGIN
    CREATE TABLE classes (
        id INT IDENTITY(1,1) PRIMARY KEY,
        class_name NVARCHAR(50) NOT NULL,           -- e.g., "1 CLASS", "2 CLASS"
        section_name NVARCHAR(20) NOT NULL,          -- e.g., "A", "B", "BB"
        teacher_id INT NULL,
        capacity INT DEFAULT 50,
        is_active BIT DEFAULT 1,
        created_at DATETIME2 DEFAULT GETUTCDATE(),
        
        CONSTRAINT FK_classes_teacher FOREIGN KEY (teacher_id) REFERENCES teachers(id)
    );
    
    -- Create indexes
    CREATE INDEX IX_classes_class_name ON classes(class_name);
    CREATE INDEX IX_classes_section_name ON classes(section_name);
    CREATE INDEX IX_classes_teacher_id ON classes(teacher_id);
    
    PRINT 'Created classes table successfully.';
END
ELSE
BEGIN
    PRINT 'Classes table already exists.';
END
GO

-- ============================================================================
-- STUDENTS TABLE (Create from scratch)
-- ============================================================================

IF OBJECT_ID('students', 'U') IS NULL
BEGIN
    CREATE TABLE students (
        id INT IDENTITY(1,1) PRIMARY KEY,
        
        -- Basic Identification
        admission_number NVARCHAR(50) NOT NULL,      -- Admission No (unique identifier)
        rfid_id NVARCHAR(50) NULL,                   -- RFID / FACE / Finger print ID
        
        -- Personal Details
        first_name NVARCHAR(100) NOT NULL,           -- Student Name
        surname NVARCHAR(100) NULL,                  -- Student Surname
        date_of_birth DATE NULL,                     -- Date of Birth
        gender NVARCHAR(20) NULL,                    -- Gender (Male/Female/Other)
        blood_group NVARCHAR(10) NULL,               -- Blood Group
        caste NVARCHAR(50) NULL,                     -- Caste
        aadhaar_number NVARCHAR(20) NULL,            -- Adhar Card Number
        photo_url NVARCHAR(500) NULL,                -- Photo URL
        
        -- Contact Information
        mobile_number NVARCHAR(15) NULL,             -- Primary Mobile Number
        phone_number NVARCHAR(15) NULL,              -- Alternative Phone Number
        email NVARCHAR(100) NULL,                    -- Email id
        address NVARCHAR(MAX) NULL,                  -- Address
        
        -- Parent/Guardian Details
        father_guardian_name NVARCHAR(200) NULL,     -- Father's or Guardian's Name
        mother_name NVARCHAR(200) NULL,              -- Mother's Name
        parent_login_username NVARCHAR(100) NULL,    -- Login Username For Parent
        parent_login_password NVARCHAR(255) NULL,    -- Login Password For Parent (hashed)
        
        -- Academic Details
        class_id INT NULL,                           -- Foreign key to classes table
        session_timings NVARCHAR(100) NULL,          -- Sessions (Student Timings)
        admission_date DATE NULL,                    -- Admission Date
        
        -- Legacy fields (for backward compatibility)
        user_id INT NULL UNIQUE,                     -- Link to users table
        parent_id INT NULL,                          -- Link to parents table
        roll_number NVARCHAR(20) NULL,               -- Legacy roll number
        
        -- Status and timestamps
        is_active BIT DEFAULT 1,
        created_at DATETIME2 DEFAULT GETUTCDATE(),
        updated_at DATETIME2 DEFAULT GETUTCDATE(),
        
        -- Foreign key constraints
        CONSTRAINT FK_students_class FOREIGN KEY (class_id) REFERENCES classes(id),
        CONSTRAINT FK_students_user FOREIGN KEY (user_id) REFERENCES users(id),
        CONSTRAINT FK_students_parent FOREIGN KEY (parent_id) REFERENCES parents(id)
    );
    
    -- Create indexes for searchable fields
    CREATE UNIQUE INDEX UX_students_admission_number ON students(admission_number);
    CREATE INDEX IX_students_rfid_id ON students(rfid_id) WHERE rfid_id IS NOT NULL;
    CREATE INDEX IX_students_aadhaar_number ON students(aadhaar_number) WHERE aadhaar_number IS NOT NULL;
    CREATE INDEX IX_students_mobile_number ON students(mobile_number) WHERE mobile_number IS NOT NULL;
    CREATE INDEX IX_students_class_id ON students(class_id);
    CREATE INDEX IX_students_roll_number ON students(roll_number) WHERE roll_number IS NOT NULL;
    CREATE INDEX IX_students_is_active ON students(is_active);
    
    PRINT 'Created students table successfully.';
END
ELSE
BEGIN
    PRINT 'Students table already exists.';
END
GO

-- ============================================================================
-- SAMPLE DATA - CLASSES
-- ============================================================================

-- Insert sample classes (if table is empty)
IF NOT EXISTS (SELECT 1 FROM classes)
BEGIN
    INSERT INTO classes (class_name, section_name, capacity) VALUES
    ('1 CLASS', 'A', 40),
    ('1 CLASS', 'B', 40),
    ('2 CLASS', 'A', 40),
    ('2 CLASS', 'B', 40),
    ('2 CLASS', 'BB', 35),
    ('3 CLASS', 'A', 40),
    ('3 CLASS', 'B', 40),
    ('4 CLASS', 'A', 45),
    ('4 CLASS', 'B', 45),
    ('5 CLASS', 'A', 45),
    ('5 CLASS', 'B', 45),
    ('6 CLASS', 'A', 50),
    ('6 CLASS', 'B', 50),
    ('7 CLASS', 'A', 50),
    ('7 CLASS', 'B', 50),
    ('8 CLASS', 'A', 50),
    ('8 CLASS', 'B', 50),
    ('9 CLASS', 'A', 50),
    ('9 CLASS', 'B', 50),
    ('10 CLASS', 'A', 50),
    ('10 CLASS', 'B', 50);
    
    PRINT 'Inserted sample classes.';
END
GO

-- ============================================================================
-- VERIFICATION
-- ============================================================================

-- Show table structure
PRINT 'Students Table Structure:';
SELECT 
    COLUMN_NAME,
    DATA_TYPE,
    CHARACTER_MAXIMUM_LENGTH,
    IS_NULLABLE,
    COLUMN_DEFAULT
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'students'
ORDER BY ORDINAL_POSITION;

PRINT '';
PRINT 'Classes Table Structure:';
SELECT 
    COLUMN_NAME,
    DATA_TYPE,
    CHARACTER_MAXIMUM_LENGTH,
    IS_NULLABLE,
    COLUMN_DEFAULT
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'classes'
ORDER BY ORDINAL_POSITION;

PRINT '';
PRINT 'Tables created/verified successfully!';
GO
