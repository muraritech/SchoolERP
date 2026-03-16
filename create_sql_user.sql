-- ============================================================================
-- SQL Server Authentication User Setup Script
-- School ERP Database
-- ============================================================================
-- Run this script as SA or with admin privileges on your SQL Server instance
-- ============================================================================

USE master
GO

-- 1. Create SQL Server Login (if it doesn't exist)
IF NOT EXISTS (SELECT 1 FROM sys.sql_logins WHERE name = 'erp_user')
BEGIN
    CREATE LOGIN erp_user WITH PASSWORD = 'p@ssw0rd123!'
    PRINT 'Login ''erp_user'' created successfully'
END
ELSE
BEGIN
    PRINT 'Login ''erp_user'' already exists'
END
GO

-- 2. Enable SQL Server Authentication (if needed)
-- Note: This requires SQL Server to be in Mixed Authentication Mode
-- If you're in Windows Authentication only, you'll need to enable it separately

-- 3. Switch to SchoolERP database
USE SchoolERP
GO

-- 4. Create Database User (if it doesn't exist)
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'erp_user')
BEGIN
    CREATE USER erp_user FOR LOGIN erp_user
    PRINT 'Database user ''erp_user'' created successfully'
END
ELSE
BEGIN
    PRINT 'Database user ''erp_user'' already exists'
END
GO

-- 5. Grant permissions to the user
-- Grant db_owner role for full database access (for development)
-- For production, consider using more restrictive permissions
ALTER ROLE db_owner ADD MEMBER erp_user
PRINT 'User ''erp_user'' added to db_owner role'
GO

-- 6. Verify user creation
SELECT 
    'Login' AS Principal_Type,
    name AS Principal_Name,
    type_desc AS Type,
    create_date AS Created_Date
FROM sys.sql_logins
WHERE name = 'erp_user'
UNION ALL
SELECT 
    'Database User' AS Principal_Type,
    name AS Principal_Name,
    type_desc AS Type,
    create_date AS Created_Date
FROM sys.database_principals
WHERE name = 'erp_user' AND type_desc = 'SQL_USER'
GO

-- 7. Test the connection (optional)
-- Verify permissions by checking what the user can do
PRINT ''
PRINT '========== User Permissions =========='
SELECT 
    dp.name AS UserName,
    rp.name AS RoleName
FROM sys.database_principals dp
LEFT JOIN sys.database_role_members drm ON dp.principal_id = drm.member_principal_id
LEFT JOIN sys.database_principals rp ON drm.role_principal_id = rp.principal_id
WHERE dp.name = 'erp_user'
GO

PRINT ''
PRINT 'SQL Authentication user ''erp_user'' setup completed!'
PRINT 'You can now use the following credentials:'
PRINT '  Server: VAARADHI007'
PRINT '  Database: SchoolERP'
PRINT '  User: erp_user'
PRINT '  Password: p@ssw0rd123!'
