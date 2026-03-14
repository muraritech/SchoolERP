# SQL Server Production Deployment Guide

## 📋 Pre-Deployment Checklist

### Database Server
- [ ] SQL Server 2016 or later installed
- [ ] SQL Server Agent running (for maintenance jobs)
- [ ] Backups configured and tested
- [ ] Maintenance plans created
- [ ] Security patches applied
- [ ] SSL/TLS certificates installed (if using encryption)

### Network & Security
- [ ] SQL Server configured to use TCP/IP only
- [ ] Firewall rules configured (port 1433 for SQL Server)
- [ ] Application server can reach SQL Server
- [ ] Anti-virus exclusions set for SQL Server processes
- [ ] Network monitoring enabled

### Application Server
- [ ] Python 3.8+ installed
- [ ] ODBC Driver 17 for SQL Server installed
- [ ] All dependencies installed from requirements.txt
- [ ] Application configured to use SQL Server
- [ ] Logging configured
- [ ] Monitoring tools installed

---

## 🔐 Security Configuration

### Step 1: Create Database-Specific User

**DO NOT use SA account in production!**

```sql
-- In SQL Server Master database as SA (System Admin)
USE master;

-- Create SQL Server login with strong password
CREATE LOGIN ERP_AppUser WITH PASSWORD = 'P@ssw0rd!Complex#Secure$2024';

-- Use SchoolERP database
USE SchoolERP;

-- Create database user mapped to login
CREATE USER ERP_AppUser FOR LOGIN ERP_AppUser;

-- Grant minimum required permissions
ALTER ROLE db_datawriter ADD MEMBER ERP_AppUser;
ALTER ROLE db_datareader ADD MEMBER ERP_AppUser;

-- Grant specific stored procedure permissions (if using SPs)
-- GRANT EXECUTE ON SCHEMA::dbo TO ERP_AppUser;

-- Verify permissions
EXEC sp_user_permissions ERP_AppUser;
```

### Step 2: Configure Application User in .env

```env
# Production Configuration
DB_SERVER=prod-sqlserver.company.com
DB_NAME=SchoolERP
DB_USER=ERP_AppUser
DB_PASSWORD=P@ssw0rd!Complex#Secure$2024
DB_DRIVER=ODBC Driver 17 for SQL Server
```

### Step 3: Enable SQL Server Audit (Recommended)

```sql
-- Create audit specification for logins
USE master;

CREATE SERVER AUDIT ProductionAudit
TO FILE (FILEPATH = 'C:\Program Files\Microsoft SQL Server\MSSQL15.MSSQLSERVER\MSSQL\LOG\',
         MAXSIZE = 100 MB,
         MAX_ROLLOVER_FILES = 10);

ALTER SERVER AUDIT ProductionAudit WITH (STATE = ON);

CREATE SERVER AUDIT SPECIFICATION LoginAudit
FOR SERVER AUDIT ProductionAudit
ADD (FAILED_LOGIN_GROUP),
ADD (SUCCESSFUL_LOGIN_GROUP)
WITH (STATE = ON);
```

### Step 4: Enable Encryption

```sql
-- Enable Transparent Data Encryption (TDE)
USE master;
CREATE MASTER KEY ENCRYPTION BY PASSWORD = 'YourComplexPassword123!';
CREATE CERTIFICATE BackupCert WITH SUBJECT = 'Backup cert';
BACKUP CERTIFICATE BackupCert TO FILE = 'C:\Certificates\BackupCert.cer'
    WITH PRIVATE KEY (FILE = 'C:\Certificates\BackupCert.pvk',
                      ENCRYPTION BY PASSWORD = 'YourComplexPassword123!');

USE SchoolERP;
CREATE DATABASE ENCRYPTION KEY
WITH ALGORITHM = AES_256
ENCRYPTION BY SERVER CERTIFICATE BackupCert;

ALTER DATABASE SchoolERP SET ENCRYPTION ON;
```

---

## 🚀 Deployment Steps

### Step 1: Deploy Application Code

```bash
# Clone or copy code to production server
cd /opt/school-erp
git clone <your-repo> .  # Or copy files

# Create Python virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

### Step 2: Install Dependencies

```bash
# Install required packages
pip install -r requirements.txt

# Verify installation
python -m pip list | grep -E "fastapi|sqlalchemy|pyodbc"
```

### Step 3: Verify Database Connection

```bash
# Test connection before starting application
python verify_database.py
```

Expected output should show all checks passing.

### Step 4: Configure Environment Secrets

```bash
# Create secure .env file (not in version control)
# Make sure file permissions are restrictive
chmod 600 .env

# Content:
DB_SERVER=prod-sqlserver.company.com
DB_NAME=SchoolERP
DB_USER=ERP_AppUser
DB_PASSWORD=P@ssw0rd!Complex#Secure$2024
DB_DRIVER=ODBC Driver 17 for SQL Server
SECRET_KEY=YourVeryLongRandomSecretKey123456789
DEBUG=False
```

### Step 5: Setup Application Service

#### On Windows (Using NSSM - Non-Sucking Service Manager)

```powershell
# Download NSSM from https://nssm.cc/

# Install service
nssm install SchoolERP "C:\Python\python.exe" "-m uvicorn main:app --host 0.0.0.0 --port 8000"
nssm set SchoolERP AppDirectory "C:\school-erp"
nssm set SchoolERP AppEnvironmentExtra PATH=C:\Python\Scripts
nssm start SchoolERP

# Verify service
Get-Service SchoolERP
```

#### On Linux (Using Systemd)

```bash
# Create systemd service file
sudo nano /etc/systemd/system/school-erp.service
```

```ini
[Unit]
Description=School Management ERP API
After=network.target

[Service]
Type=notify
User=www-data
WorkingDirectory=/opt/school-erp
ExecStart=/opt/school-erp/venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

```bash
# Enable and start service
sudo systemctl daemon-reload
sudo systemctl enable school-erp
sudo systemctl start school-erp

# Check status
sudo systemctl status school-erp
```

---

## 📊 Monitoring & Maintenance

### Database Maintenance

```sql
-- Create maintenance job: Full backup daily
BACKUP DATABASE SchoolERP 
TO DISK = '\\backup-server\sql_backups\SchoolERP_full_$(TIMESTAMP).bak'
WITH FORMAT, COMPRESSION;

-- Create maintenance job: Transaction log backup every 15 minutes
BACKUP LOG SchoolERP
TO DISK = '\\backup-server\sql_backups\SchoolERP_log_$(TIMESTAMP).trn'
WITH COMPRESSION;

-- Create maintenance job: Index maintenance weekly
ALTER INDEX ALL ON [dbo].[users] REBUILD;
ALTER INDEX ALL ON [dbo].[students] REBUILD;
-- ... repeat for all tables

-- Monitor index fragmentation
SELECT 
    OBJECT_NAME(ips.object_id) AS TableName,
    i.name AS IndexName,
    ips.avg_fragmentation_in_percent
FROM sys.dm_db_index_physical_stats(DB_ID(), NULL, NULL, NULL, 'LIMITED') AS ips
JOIN sys.indexes i ON ips.object_id = i.object_id
WHERE ips.avg_fragmentation_in_percent > 10
ORDER BY ips.avg_fragmentation_in_percent DESC;
```

### Application Monitoring

```python
# Add to main.py for health checks
from datetime import datetime
from database import engine

@app.get("/health", tags=["Health"])
async def health_check():
    """Application health check endpoint."""
    try:
        # Test database connectivity
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        
        return {
            "status": "healthy",
            "timestamp": datetime.utcnow(),
            "database": "connected"
        }
    except Exception as e:
        return {
            "status": "unhealthy",
            "timestamp": datetime.utcnow(),
            "error": str(e)
        }, 503
```

### Log Monitoring

Configure logging for the application:

```python
# logging.conf
[loggers]
keys=root,school_erp

[handlers]
keys=console,file

[formatters]
keys=detailed

[logger_root]
level=INFO
handlers=console,file

[logger_school_erp]
level=DEBUG
handlers=console,file
qualname=school_erp

[handler_console]
class=StreamHandler
level=INFO
formatter=detailed
args=(sys.stdout,)

[handler_file]
class=FileHandler
level=DEBUG
formatter=detailed
args=('app.log', 'a')

[formatter_detailed]
format=%(asctime)s - %(name)s - %(levelname)s - %(message)s
```

---

## 📈 Performance Tuning

### Database Connection Pooling

The application already has optimal settings in `database.py`:

```python
pool_size=10           # Number of connections to keep ready
max_overflow=20        # Max additional connections when busy
pool_pre_ping=True     # Test connections before reusing
```

Adjust these based on load testing.

### SQL Server Configuration

```sql
-- Increase max server memory (leave 1-2GB for OS)
EXEC sp_configure 'max server memory', 8192;
RECONFIGURE;

-- Enable read-ahead for sequential table scans
EXEC sp_configure 'Show Advanced Options', 1;
EXEC sp_configure 'Read Ahead (pages)', -1;
RECONFIGURE;

-- Optimize for ad-hoc queries
EXEC sp_configure 'optimize for ad hoc workloads', 1;
RECONFIGURE;
```

### Database Statistics

```sql
-- Update statistics regularly
EXEC sp_updatestats;

-- Or create a job to run periodically
EXEC sp_AddScheduledTask 
    @schedule_name = 'UpdateStats',
    @description = 'Update database statistics daily',
    @schedule_frequency = 'Daily',
    @schedule_interval = '02:00:00'
```

---

## 🆘 Troubleshooting Production Issues

### Issue: High Database CPU Usage

```sql
-- Find expensive queries
SELECT TOP 10
    st.text,
    sp.execution_count,
    sp.total_worker_time,
    sp.last_execution_time
FROM sys.dm_exec_query_stats sp
CROSS APPLY sys.dm_exec_sql_text(sp.sql_handle) st
ORDER BY sp.total_worker_time DESC;
```

### Issue: Connection Pool Exhausted

- Monitor error logs for connection timeouts
- Increase `pool_size` in database.py
- Check for long-running queries blocking connections
- Implement query timeout limits

### Issue: Slow Query Performance

```sql
-- Enable query execution plans
SET STATISTICS IO ON;
SET STATISTICS TIME ON;

-- Run slow query and check plan
SELECT * FROM students WHERE is_active = 1 AND created_at > '2024-01-01';

-- Check if indexes exist on frequently queried columns
SELECT * FROM sys.indexes WHERE object_id = OBJECT_ID('students');
```

---

## 🔄 Backup & Disaster Recovery

### Automated Backup Strategy

```sql
-- Full backup: Daily at 2 AM
BACKUP DATABASE SchoolERP 
TO DISK = '\\backup\SchoolERP_FULL_$(datetime).bak'
WITH COMPRESSION, CHECKSUM;

-- Transaction log: Every 15 minutes
BACKUP LOG SchoolERP
TO DISK = '\\backup\SchoolERP_LOG_$(datetime).trn'
WITH COMPRESSION;

-- Differential: Daily at 6 AM
BACKUP DATABASE SchoolERP 
TO DISK = '\\backup\SchoolERP_DIFF_$(datetime).bak'
WITH DIFFERENTIAL, COMPRESSION;
```

### Recovery Testing

```sql
-- Test restore on development server monthly
RESTORE DATABASE SchoolERP_Test 
FROM DISK = '\\backup\SchoolERP_FULL_latest.bak'
WITH MOVE 'SchoolERP' TO 'D:\Data\SchoolERP_Test.mdf',
     MOVE 'SchoolERP_log' TO 'L:\Log\SchoolERP_Test_log.ldf';
```

---

## 📞 Enterprise Support

For enterprise deployments, consider:
- [ ] Azure SQL Database for managed hosting
- [ ] SQL Server Always On Availability Groups for HA
- [ ] Azure Application Insights for APM
- [ ] SQL Server Enterprise Edition features
- [ ] Professional DBA support

---

**Last Updated:** March 11, 2026  
**Deployment Guide Version:** 1.0  
**Target Environment:** Production SQL Server 2016+
