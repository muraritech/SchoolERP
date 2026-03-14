-- =====================================================================================
-- SQL Server Setup Script for School Management ERP Database
-- =====================================================================================
-- This script creates the SchoolERP database and all required tables
-- Run this script on SQL Server as a system administrator (sa) account
-- 
-- Prerequisites:
-- - SQL Server 2016 or later
-- - ODBC Driver 17 for SQL Server installed on the application server
-- =====================================================================================

-- Create Database
IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = 'SchoolERP')
BEGIN
    CREATE DATABASE SchoolERP;
    PRINT 'Database SchoolERP created successfully.';
END
ELSE
    PRINT 'Database SchoolERP already exists.';

GO

-- Use the SchoolERP database
USE SchoolERP;

GO

-- =====================================================================================
-- Create Roles Table
-- =====================================================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE id = object_id(N'[dbo].[roles]') AND OBJECTPROPERTY(id, N'IsUserTable') = 1)
BEGIN
    CREATE TABLE [dbo].[roles] (
        [id] INT PRIMARY KEY IDENTITY(1,1),
        [name] VARCHAR(50) UNIQUE NOT NULL,
        [description] VARCHAR(255),
        [created_at] DATETIME DEFAULT GETUTCDATE(),
        INDEX [ix_roles_name] ([name])
    );
    PRINT 'Table [roles] created successfully.';
END
ELSE
    PRINT 'Table [roles] already exists.';

GO

-- =====================================================================================
-- Create Users Table
-- =====================================================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE id = object_id(N'[dbo].[users]') AND OBJECTPROPERTY(id, N'IsUserTable') = 1)
BEGIN
    CREATE TABLE [dbo].[users] (
        [id] INT PRIMARY KEY IDENTITY(1,1),
        [email] VARCHAR(100) UNIQUE NOT NULL,
        [username] VARCHAR(50) UNIQUE NOT NULL,
        [hashed_password] VARCHAR(255) NOT NULL,
        [full_name] VARCHAR(100) NOT NULL,
        [phone] VARCHAR(15),
        [is_active] BIT DEFAULT 1,
        [role_id] INT NOT NULL,
        [created_at] DATETIME DEFAULT GETUTCDATE(),
        [updated_at] DATETIME DEFAULT GETUTCDATE(),
        CONSTRAINT [fk_users_role_id] FOREIGN KEY ([role_id]) REFERENCES [dbo].[roles]([id]),
        INDEX [ix_users_email] ([email]),
        INDEX [ix_users_username] ([username]),
        INDEX [ix_users_role_id] ([role_id])
    );
    PRINT 'Table [users] created successfully.';
END
ELSE
    PRINT 'Table [users] already exists.';

GO

-- =====================================================================================
-- Create Subjects Table
-- =====================================================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE id = object_id(N'[dbo].[subjects]') AND OBJECTPROPERTY(id, N'IsUserTable') = 1)
BEGIN
    CREATE TABLE [dbo].[subjects] (
        [id] INT PRIMARY KEY IDENTITY(1,1),
        [name] VARCHAR(100) NOT NULL,
        [code] VARCHAR(20) UNIQUE NOT NULL,
        [description] TEXT,
        [is_active] BIT DEFAULT 1,
        [created_at] DATETIME DEFAULT GETUTCDATE(),
        [updated_at] DATETIME DEFAULT GETUTCDATE(),
        INDEX [ix_subjects_code] ([code])
    );
    PRINT 'Table [subjects] created successfully.';
END
ELSE
    PRINT 'Table [subjects] already exists.';

GO

-- =====================================================================================
-- Create Teachers Table
-- =====================================================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE id = object_id(N'[dbo].[teachers]') AND OBJECTPROPERTY(id, N'IsUserTable') = 1)
BEGIN
    CREATE TABLE [dbo].[teachers] (
        [id] INT PRIMARY KEY IDENTITY(1,1),
        [user_id] INT UNIQUE NOT NULL,
        [employee_id] VARCHAR(20) UNIQUE NOT NULL,
        [qualification] VARCHAR(100) NOT NULL,
        [experience_years] INT DEFAULT 0,
        [specialization] VARCHAR(100),
        [is_active] BIT DEFAULT 1,
        [created_at] DATETIME DEFAULT GETUTCDATE(),
        [updated_at] DATETIME DEFAULT GETUTCDATE(),
        CONSTRAINT [fk_teachers_user_id] FOREIGN KEY ([user_id]) REFERENCES [dbo].[users]([id]),
        INDEX [ix_teachers_employee_id] ([employee_id]),
        INDEX [ix_teachers_user_id] ([user_id])
    );
    PRINT 'Table [teachers] created successfully.';
END
ELSE
    PRINT 'Table [teachers] already exists.';

GO

-- =====================================================================================
-- Create TeacherSubject Association Table
-- =====================================================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE id = object_id(N'[dbo].[teacher_subjects]') AND OBJECTPROPERTY(id, N'IsUserTable') = 1)
BEGIN
    CREATE TABLE [dbo].[teacher_subjects] (
        [id] INT PRIMARY KEY IDENTITY(1,1),
        [teacher_id] INT NOT NULL,
        [subject_id] INT NOT NULL,
        [assigned_at] DATETIME DEFAULT GETUTCDATE(),
        CONSTRAINT [fk_teacher_subjects_teacher_id] FOREIGN KEY ([teacher_id]) REFERENCES [dbo].[teachers]([id]),
        CONSTRAINT [fk_teacher_subjects_subject_id] FOREIGN KEY ([subject_id]) REFERENCES [dbo].[subjects]([id]),
        INDEX [ix_teacher_subjects_teacher_id] ([teacher_id]),
        INDEX [ix_teacher_subjects_subject_id] ([subject_id])
    );
    PRINT 'Table [teacher_subjects] created successfully.';
END
ELSE
    PRINT 'Table [teacher_subjects] already exists.';

GO

-- =====================================================================================
-- Create Classes Table
-- =====================================================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE id = object_id(N'[dbo].[classes]') AND OBJECTPROPERTY(id, N'IsUserTable') = 1)
BEGIN
    CREATE TABLE [dbo].[classes] (
        [id] INT PRIMARY KEY IDENTITY(1,1),
        [name] VARCHAR(50) NOT NULL,
        [teacher_id] INT,
        [capacity] INT DEFAULT 50,
        [is_active] BIT DEFAULT 1,
        [created_at] DATETIME DEFAULT GETUTCDATE(),
        CONSTRAINT [fk_classes_teacher_id] FOREIGN KEY ([teacher_id]) REFERENCES [dbo].[teachers]([id]),
        INDEX [ix_classes_teacher_id] ([teacher_id])
    );
    PRINT 'Table [classes] created successfully.';
END
ELSE
    PRINT 'Table [classes] already exists.';

GO

-- =====================================================================================
-- Create Parents Table
-- =====================================================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE id = object_id(N'[dbo].[parents]') AND OBJECTPROPERTY(id, N'IsUserTable') = 1)
BEGIN
    CREATE TABLE [dbo].[parents] (
        [id] INT PRIMARY KEY IDENTITY(1,1),
        [user_id] INT UNIQUE NOT NULL,
        [guardian_relationship] VARCHAR(50) NOT NULL,
        [occupation] VARCHAR(100),
        [is_active] BIT DEFAULT 1,
        [created_at] DATETIME DEFAULT GETUTCDATE(),
        [updated_at] DATETIME DEFAULT GETUTCDATE(),
        CONSTRAINT [fk_parents_user_id] FOREIGN KEY ([user_id]) REFERENCES [dbo].[users]([id]),
        INDEX [ix_parents_user_id] ([user_id])
    );
    PRINT 'Table [parents] created successfully.';
END
ELSE
    PRINT 'Table [parents] already exists.';

GO

-- =====================================================================================
-- Create Students Table
-- =====================================================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE id = object_id(N'[dbo].[students]') AND OBJECTPROPERTY(id, N'IsUserTable') = 1)
BEGIN
    CREATE TABLE [dbo].[students] (
        [id] INT PRIMARY KEY IDENTITY(1,1),
        [user_id] INT UNIQUE NOT NULL,
        [roll_number] VARCHAR(20) UNIQUE NOT NULL,
        [class_id] INT NOT NULL,
        [parent_id] INT NOT NULL,
        [date_of_birth] DATE NOT NULL,
        [admission_date] DATE NOT NULL,
        [is_active] BIT DEFAULT 1,
        [created_at] DATETIME DEFAULT GETUTCDATE(),
        [updated_at] DATETIME DEFAULT GETUTCDATE(),
        CONSTRAINT [fk_students_user_id] FOREIGN KEY ([user_id]) REFERENCES [dbo].[users]([id]),
        CONSTRAINT [fk_students_class_id] FOREIGN KEY ([class_id]) REFERENCES [dbo].[classes]([id]),
        CONSTRAINT [fk_students_parent_id] FOREIGN KEY ([parent_id]) REFERENCES [dbo].[parents]([id]),
        INDEX [ix_students_roll_number] ([roll_number]),
        INDEX [ix_students_user_id] ([user_id]),
        INDEX [ix_students_class_id] ([class_id]),
        INDEX [ix_students_parent_id] ([parent_id])
    );
    PRINT 'Table [students] created successfully.';
END
ELSE
    PRINT 'Table [students] already exists.';

GO

-- =====================================================================================
-- Create Fees Table
-- =====================================================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE id = object_id(N'[dbo].[fees]') AND OBJECTPROPERTY(id, N'IsUserTable') = 1)
BEGIN
    CREATE TABLE [dbo].[fees] (
        [id] INT PRIMARY KEY IDENTITY(1,1),
        [student_id] INT NOT NULL,
        [amount] FLOAT NOT NULL,
        [status] VARCHAR(20) DEFAULT 'pending',
        [month] VARCHAR(20) NOT NULL,
        [due_date] DATE NOT NULL,
        [payment_date] DATE,
        [notes] TEXT,
        [created_at] DATETIME DEFAULT GETUTCDATE(),
        [updated_at] DATETIME DEFAULT GETUTCDATE(),
        CONSTRAINT [fk_fees_student_id] FOREIGN KEY ([student_id]) REFERENCES [dbo].[students]([id]),
        INDEX [ix_fees_student_id] ([student_id]),
        INDEX [ix_fees_status] ([status])
    );
    PRINT 'Table [fees] created successfully.';
END
ELSE
    PRINT 'Table [fees] already exists.';

GO

-- =====================================================================================
-- Create Attendance Table
-- =====================================================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE id = object_id(N'[dbo].[attendance]') AND OBJECTPROPERTY(id, N'IsUserTable') = 1)
BEGIN
    CREATE TABLE [dbo].[attendance] (
        [id] INT PRIMARY KEY IDENTITY(1,1),
        [student_id] INT NOT NULL,
        [class_id] INT NOT NULL,
        [attendance_date] DATE NOT NULL,
        [status] VARCHAR(20) NOT NULL,
        [remarks] VARCHAR(255),
        [created_at] DATETIME DEFAULT GETUTCDATE(),
        [updated_at] DATETIME DEFAULT GETUTCDATE(),
        CONSTRAINT [fk_attendance_student_id] FOREIGN KEY ([student_id]) REFERENCES [dbo].[students]([id]),
        CONSTRAINT [fk_attendance_class_id] FOREIGN KEY ([class_id]) REFERENCES [dbo].[classes]([id]),
        INDEX [ix_attendance_student_id] ([student_id]),
        INDEX [ix_attendance_attendance_date] ([attendance_date]),
        INDEX [ix_attendance_class_id] ([class_id])
    );
    PRINT 'Table [attendance] created successfully.';
END
ELSE
    PRINT 'Table [attendance] already exists.';

GO

-- =====================================================================================
-- Create Exams Table
-- =====================================================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE id = object_id(N'[dbo].[exams]') AND OBJECTPROPERTY(id, N'IsUserTable') = 1)
BEGIN
    CREATE TABLE [dbo].[exams] (
        [id] INT PRIMARY KEY IDENTITY(1,1),
        [student_id] INT NOT NULL,
        [subject_id] INT NOT NULL,
        [exam_name] VARCHAR(100) NOT NULL,
        [exam_date] DATE NOT NULL,
        [marks_obtained] FLOAT NOT NULL,
        [total_marks] FLOAT DEFAULT 100,
        [grade] VARCHAR(3),
        [comments] TEXT,
        [created_at] DATETIME DEFAULT GETUTCDATE(),
        [updated_at] DATETIME DEFAULT GETUTCDATE(),
        CONSTRAINT [fk_exams_student_id] FOREIGN KEY ([student_id]) REFERENCES [dbo].[students]([id]),
        CONSTRAINT [fk_exams_subject_id] FOREIGN KEY ([subject_id]) REFERENCES [dbo].[subjects]([id]),
        INDEX [ix_exams_student_id] ([student_id]),
        INDEX [ix_exams_subject_id] ([subject_id])
    );
    PRINT 'Table [exams] created successfully.';
END
ELSE
    PRINT 'Table [exams] already exists.';

GO

-- =====================================================================================
-- Insert Default Roles (Optional - for quick testing)
-- =====================================================================================
IF NOT EXISTS (SELECT * FROM [dbo].[roles] WHERE [name] = 'super_admin')
BEGIN
    INSERT INTO [dbo].[roles] ([name], [description]) VALUES 
    ('super_admin', 'Super Administrator with full access'),
    ('admin', 'Administrator with management access'),
    ('teacher', 'Teacher with class and student management'),
    ('student', 'Student with personal record access'),
    ('parent', 'Parent with student progress access');
    
    PRINT 'Default roles inserted successfully.';
END
ELSE
    PRINT 'Roles already exist.';

GO

PRINT '========================================';
PRINT 'Database setup completed successfully!';
PRINT '========================================';
