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

**Last Updated:** March 15, 2026  
**Deployment Guide Version:** 2.0  
**Target Environment:** Production SQL Server 2016+ / IIS on Windows

---

## 🖥️ Hosting FastAPI on IIS (Windows)

This section covers hosting the School ERP FastAPI backend on **IIS (Internet Information Services)** on a Windows laptop or server using **HttpPlatformHandler**, which proxies requests to uvicorn.

### Architecture

```
Browser → IIS (port 80/443) → HttpPlatformHandler → uvicorn (FastAPI)
                                                      ↓
React static files ← IIS serves directly         SQL Server
```

IIS acts as a **reverse proxy** — it receives HTTP requests and forwards them to the uvicorn process running your FastAPI app. IIS manages the process lifecycle (auto-start, crash recovery).

---

### Prerequisites

| Requirement | How to check | Install if missing |
|---|---|---|
| Windows 10/11 Pro or Server | `winver` | Home edition does NOT include IIS |
| IIS enabled | `Get-WindowsFeature Web-Server` (Server) or check Windows Features | See Step 1 |
| Python 3.10+ | `python --version` | [python.org](https://www.python.org/downloads/) |
| ODBC Driver 17 for SQL Server | `Get-OdbcDriver` | [Microsoft download](https://learn.microsoft.com/en-us/sql/connect/odbc/download-odbc-driver-for-sql-server) |
| SQL Server running | `Get-Service MSSQLSERVER` | Already configured per earlier steps |

---

### Step 1: Enable IIS on Windows

Open **PowerShell as Administrator**:

```powershell
# On Windows 10/11 (Desktop)
Enable-WindowsOptionalFeature -Online -FeatureName IIS-WebServerRole, `
  IIS-WebServer, IIS-CommonHttpFeatures, IIS-StaticContent, `
  IIS-DefaultDocument, IIS-HttpErrors, IIS-ApplicationDevelopment, `
  IIS-CGI, IIS-ISAPIExtensions, IIS-ISAPIFilter, `
  IIS-HealthAndDiagnostics, IIS-HttpLogging, IIS-RequestMonitor, `
  IIS-Security, IIS-RequestFiltering, IIS-Performance, `
  IIS-HttpCompressionStatic, IIS-ManagementConsole
```

**Or via GUI:**
1. Open **Control Panel → Programs → Turn Windows features on or off**
2. Check **Internet Information Services**
3. Expand and check: **Web Management Tools → IIS Management Console**
4. Expand **World Wide Web Services → Application Development Features** → check **CGI**
5. Click **OK** and wait for installation

Verify IIS is running:
```powershell
# Should show "Running"
Get-Service W3SVC

# Open http://localhost in browser — you should see the default IIS page
Start-Process "http://localhost"
```

---

### Step 2: Install HttpPlatformHandler

**HttpPlatformHandler** lets IIS proxy requests to any executable (like uvicorn/python).

1. Download from: https://www.iis.net/downloads/microsoft/httpplatformhandler
2. Run the installer (requires admin)
3. Restart IIS:

```powershell
iisreset
```

**Alternative — Install via Web Platform Installer:**
```powershell
# If you have Web Platform Installer
WebpiCmd.exe /Install /Products:HttpPlatformHandler
```

---

### Step 3: Prepare the Application Directory

Choose a permanent location for the app. Avoid paths with spaces if possible.

```powershell
# Create application directory
$AppDir = "C:\inetpub\SchoolERP"
New-Item -ItemType Directory -Path $AppDir -Force

# Copy your project files
Copy-Item -Path "C:\Users\oruga\OneDrive\Documents\Projects\WorkingCopies\SMS\*" `
  -Destination $AppDir -Recurse -Exclude @("__pycache__", ".git", "node_modules", "React")

# Create Python virtual environment
cd $AppDir
python -m venv venv

# Activate and install dependencies
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Verify it works standalone first
python -m uvicorn main:app --host 127.0.0.1 --port 8000
# Press Ctrl+C after confirming it starts
```

---

### Step 4: Build and Deploy React Frontend

```powershell
# Go to the React project
cd "C:\Users\oruga\OneDrive\Documents\Projects\WorkingCopies\SMS\React"

# Build production bundle
npm run build

# Copy the build output to IIS directory
$AppDir = "C:\inetpub\SchoolERP"
New-Item -ItemType Directory -Path "$AppDir\wwwroot" -Force
Copy-Item -Path ".\dist\*" -Destination "$AppDir\wwwroot" -Recurse -Force
```

---

### Step 5: Create web.config

Create `C:\inetpub\SchoolERP\web.config`:

```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>

    <!-- ====== API: FastAPI via HttpPlatformHandler ====== -->
    <handlers>
      <add name="httpPlatformHandler"
           path="api/*"
           verb="*"
           modules="httpPlatformHandler"
           resourceType="Unspecified" />
    </handlers>

    <httpPlatform processPath="C:\inetpub\SchoolERP\venv\Scripts\python.exe"
                  arguments="-m uvicorn main:app --host 127.0.0.1 --port %HTTP_PLATFORM_PORT%"
                  startupTimeLimit="60"
                  startupRetryCount="3"
                  requestTimeout="00:05:00"
                  stdoutLogEnabled="true"
                  stdoutLogFile=".\logs\stdout">
      <environmentVariables>
        <environmentVariable name="PYTHONPATH" value="C:\inetpub\SchoolERP" />
      </environmentVariables>
    </httpPlatform>

    <!-- ====== SPA Routing: Serve React from wwwroot ====== -->
    <rewrite>
      <rules>
        <!-- Don't rewrite API requests -->
        <rule name="API" stopProcessing="true">
          <match url="^api/(.*)" />
          <action type="None" />
        </rule>
        <!-- Don't rewrite files that exist (JS, CSS, images) -->
        <rule name="StaticFiles" stopProcessing="true">
          <match url=".*" />
          <conditions>
            <add input="{REQUEST_FILENAME}" matchType="IsFile" />
          </conditions>
          <action type="None" />
        </rule>
        <!-- SPA fallback: all other routes → index.html -->
        <rule name="SPA" stopProcessing="true">
          <match url=".*" />
          <action type="Rewrite" url="wwwroot/index.html" />
        </rule>
      </rules>
    </rewrite>

    <!-- Static file defaults -->
    <staticContent>
      <mimeMap fileExtension=".json" mimeType="application/json" />
      <mimeMap fileExtension=".woff2" mimeType="font/woff2" />
    </staticContent>

    <!-- Increase request size for file uploads (photos etc.) -->
    <security>
      <requestFiltering>
        <requestLimits maxAllowedContentLength="52428800" /> <!-- 50 MB -->
      </requestFiltering>
    </security>

  </system.webServer>
</configuration>
```

> **Note:** `%HTTP_PLATFORM_PORT%` is automatically set by IIS — HttpPlatformHandler picks a free port and tells uvicorn to listen on it, then proxies traffic to that port.

---

### Step 6: Configure the IIS Site

#### Option A: Using IIS Manager (GUI)

1. Open **IIS Manager** (search "IIS" in Start Menu, or run `inetmgr`)
2. In the left panel, expand **Sites**
3. Right-click **Sites → Add Website…**
   - **Site name:** `SchoolERP`
   - **Physical path:** `C:\inetpub\SchoolERP`
   - **Binding:** Type `http`, Port `80` (or `8080` if 80 is used by Default Web Site)
   - **Host name:** Leave blank for localhost, or enter your hostname
4. Click **OK**
5. If port 80 is already used, either:
   - Stop the **Default Web Site** (right-click → Stop)
   - Or use a different port (e.g., 8080)

#### Option B: Using PowerShell (Recommended)

```powershell
# Run as Administrator
Import-Module WebAdministration

# Stop default site if it uses port 80
Stop-Website -Name "Default Web Site"

# Create new Application Pool
New-WebAppPool -Name "SchoolERPPool"
Set-ItemProperty "IIS:\AppPools\SchoolERPPool" -Name "managedRuntimeVersion" -Value ""
# Empty string = "No Managed Code" (we're not running .NET)

# Create the website
New-Website -Name "SchoolERP" `
  -PhysicalPath "C:\inetpub\SchoolERP" `
  -ApplicationPool "SchoolERPPool" `
  -Port 80

# Verify
Get-Website -Name "SchoolERP"
```

---

### Step 7: Set Folder Permissions

IIS runs under the `IIS_IUSRS` group. Grant it read access (and write for logs/uploads):

```powershell
$AppDir = "C:\inetpub\SchoolERP"

# Read access to app directory
icacls $AppDir /grant "IIS_IUSRS:(OI)(CI)R" /T

# Write access for logs
New-Item -ItemType Directory -Path "$AppDir\logs" -Force
icacls "$AppDir\logs" /grant "IIS_IUSRS:(OI)(CI)M" /T

# Write access for uploads (student photos etc.)
New-Item -ItemType Directory -Path "$AppDir\uploads" -Force
icacls "$AppDir\uploads" /grant "IIS_IUSRS:(OI)(CI)M" /T

# Also grant the specific App Pool identity
icacls $AppDir /grant "IIS AppPool\SchoolERPPool:(OI)(CI)R" /T
icacls "$AppDir\logs" /grant "IIS AppPool\SchoolERPPool:(OI)(CI)M" /T
icacls "$AppDir\uploads" /grant "IIS AppPool\SchoolERPPool:(OI)(CI)M" /T
```

---

### Step 8: Configure the React API Base URL

Before building the React frontend, update the API base URL to point to the IIS-hosted backend.

Edit `React/src/services/api.ts`:

```typescript
// For IIS deployment, API is served from the same origin under /api
const api = axios.create({
  baseURL: '/api',  // Relative URL — works when frontend & backend are on same IIS site
});
```

Then rebuild:
```powershell
cd "C:\Users\oruga\OneDrive\Documents\Projects\WorkingCopies\SMS\React"
npm run build
Copy-Item -Path ".\dist\*" -Destination "C:\inetpub\SchoolERP\wwwroot" -Recurse -Force
```

---

### Step 9: Update FastAPI for IIS Sub-Path

Since IIS will forward requests to `/api/*`, configure FastAPI to use the `/api` prefix. Update `main.py`:

```python
# Add root_path for IIS reverse proxy
app = FastAPI(
    title="School Management ERP",
    root_path="/api"   # Add this line
)
```

Or alternatively, if all your routers already use `/api` prefix, no change is needed.

---

### Step 10: Install URL Rewrite Module (Required for SPA Routing)

The `web.config` rewrite rules require the **URL Rewrite** IIS module:

1. Download from: https://www.iis.net/downloads/microsoft/url-rewrite
2. Run the installer
3. Restart IIS:

```powershell
iisreset
```

---

### Step 11: Create a Startup Script (Alternative to web.config httpPlatform)

If HttpPlatformHandler gives issues, you can use a simple batch file approach:

Create `C:\inetpub\SchoolERP\start.bat`:

```batch
@echo off
cd /d C:\inetpub\SchoolERP
call venv\Scripts\activate.bat
python -m uvicorn main:app --host 127.0.0.1 --port %HTTP_PLATFORM_PORT%
```

Then in `web.config`, change `processPath` to:

```xml
<httpPlatform processPath="C:\inetpub\SchoolERP\start.bat"
              arguments=""
              ...>
```

---

### Step 12: Test the Deployment

```powershell
# Restart IIS to apply everything
iisreset

# Test API endpoint
Invoke-RestMethod -Uri "http://localhost/api/health" -Method GET

# Test in browser
Start-Process "http://localhost"
```

If using port 8080:
```powershell
Start-Process "http://localhost:8080"
```

---

### Step 13: Enable HTTPS (Recommended)

#### Self-Signed Certificate (for local/dev):

```powershell
# Create self-signed cert
$cert = New-SelfSignedCertificate -DnsName "localhost","schoolerp.local" `
  -CertStoreLocation "cert:\LocalMachine\My" `
  -FriendlyName "SchoolERP SSL"

# Add HTTPS binding
New-WebBinding -Name "SchoolERP" -Protocol "https" -Port 443 `
  -SslFlags 0

# Assign certificate to binding
$binding = Get-WebBinding -Name "SchoolERP" -Protocol "https"
$binding.AddSslCertificate($cert.Thumbprint, "My")

# Test
Start-Process "https://localhost"
```

#### With a Real Certificate (Let's Encrypt / purchased):

```powershell
# Install win-acme for Let's Encrypt
# Download from: https://www.win-acme.com/
# Run: wacs.exe --target iis --siteid <site-id> --installation iis
```

---

### Troubleshooting IIS Deployment

#### Issue: 500.0 Internal Server Error
```powershell
# Check stdout logs
Get-Content "C:\inetpub\SchoolERP\logs\stdout*.log" -Tail 50

# Common cause: Python not found or wrong path in web.config
# Fix: Verify processPath points to the correct python.exe inside venv
```

#### Issue: 502.3 Bad Gateway
```
# HttpPlatformHandler couldn't start the process
# Check:
# 1. Can you run uvicorn manually?
cd C:\inetpub\SchoolERP
.\venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 9000

# 2. Is the port blocked by firewall?
netsh advfirewall firewall show rule name=all | findstr "8000"

# 3. Check Windows Event Viewer → Windows Logs → Application
eventvwr.msc
```

#### Issue: 404 on API routes
```
# URL Rewrite module may not be installed
# Or web.config rewrite rules have wrong path patterns
# Test direct API: http://localhost/api/docs
```

#### Issue: Static files (CSS/JS) not loading
```powershell
# Check MIME types are registered
# In IIS Manager → SchoolERP → MIME Types
# Ensure .js = application/javascript, .css = text/css, .woff2 = font/woff2

# Or add to web.config <staticContent> section
```

#### Issue: Permission denied errors
```powershell
# Grant full control to app pool identity
icacls "C:\inetpub\SchoolERP" /grant "IIS AppPool\SchoolERPPool:(OI)(CI)F" /T
```

#### Issue: Database connection fails from IIS
```
# IIS runs as a different user than your login
# If using Windows Auth for SQL Server, configure the App Pool identity:
# IIS Manager → Application Pools → SchoolERPPool → Advanced Settings
#   → Identity → Custom Account → Set to a Windows user with SQL access

# Or use SQL Authentication (username/password in connection string)
```

#### Checking Logs
```powershell
# IIS request logs
Get-Content "C:\inetpub\logs\LogFiles\W3SVC*\*.log" -Tail 20

# Application stdout logs
Get-Content "C:\inetpub\SchoolERP\logs\stdout*.log" -Tail 50

# Windows Event Viewer
Get-EventLog -LogName Application -Newest 20 | Format-List
```

---

### Quick Reference: IIS Commands

```powershell
# Start/Stop/Restart IIS
iisreset
iisreset /stop
iisreset /start

# Start/Stop a specific site
Start-Website -Name "SchoolERP"
Stop-Website -Name "SchoolERP"

# Start/Stop an App Pool
Start-WebAppPool -Name "SchoolERPPool"
Stop-WebAppPool -Name "SchoolERPPool"

# View running sites
Get-Website

# View site bindings
Get-WebBinding -Name "SchoolERP"

# View App Pool status
Get-WebAppPoolState -Name "SchoolERPPool"

# Recycle App Pool (restarts the app without downtime)
Restart-WebAppPool -Name "SchoolERPPool"
```

---

### Complete Folder Structure After Deployment

```
C:\inetpub\SchoolERP\
├── web.config              ← IIS configuration
├── main.py                 ← FastAPI entry point  
├── config.py
├── database.py
├── models.py
├── schemas.py
├── auth.py
├── requirements.txt
├── venv\                   ← Python virtual environment
│   └── Scripts\
│       └── python.exe
├── routers\                ← API routers
│   ├── fees.py
│   ├── students.py
│   ├── attendance.py
│   └── ...
├── services\               ← Business logic
├── uploads\                ← Student photos, documents (writable)
├── logs\                   ← stdout logs from IIS (writable)
│   └── stdout_xxxx.log
└── wwwroot\                ← React production build
    ├── index.html
    ├── assets\
    │   ├── index-xxxx.js
    │   └── index-xxxx.css
    └── ...
```
