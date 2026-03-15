# IIS Hosting Guide — School ERP (FastAPI + React)

> **Copy-paste steps** to host the FastAPI backend and React frontend on IIS (Windows 10/11 Pro or Windows Server).

---

## Architecture

```
Browser ──► IIS (port 80/443)
                ├── /api/*  ──► HttpPlatformHandler ──► uvicorn (FastAPI) ──► SQL Server
                └── /*      ──► wwwroot/index.html (React SPA)
```

---

## Step 1 — Enable IIS + CGI

Open **PowerShell as Administrator** and run:

```powershell
Enable-WindowsOptionalFeature -Online -FeatureName `
  IIS-WebServerRole, `
  IIS-WebServer, `
  IIS-CommonHttpFeatures, `
  IIS-StaticContent, `
  IIS-DefaultDocument, `
  IIS-HttpErrors, `
  IIS-ApplicationDevelopment, `
  IIS-CGI, `
  IIS-ISAPIExtensions, `
  IIS-ISAPIFilter, `
  IIS-HealthAndDiagnostics, `
  IIS-HttpLogging, `
  IIS-RequestMonitor, `
  IIS-Security, `
  IIS-RequestFiltering, `
  IIS-Performance, `
  IIS-HttpCompressionStatic, `
  IIS-ManagementConsole
```

Verify:

```powershell
Get-Service W3SVC
# Should show "Running"
```

---

## Step 2 — Install HttpPlatformHandler

Download and install from:  
**https://www.iis.net/downloads/microsoft/httpplatformhandler**

Then restart IIS:

```powershell
iisreset
```

---

## Step 3 — Install URL Rewrite Module

Download and install from:  
**https://www.iis.net/downloads/microsoft/url-rewrite**

Then restart IIS:

```powershell
iisreset
```

---

## Step 4 — Create App Folder & Copy Files

```powershell
# Create the deployment directory
$AppDir = "C:\inetpub\SchoolERP"
New-Item -ItemType Directory -Path $AppDir -Force
New-Item -ItemType Directory -Path "$AppDir\logs" -Force
New-Item -ItemType Directory -Path "$AppDir\uploads" -Force

# Copy project files (excludes React source, node_modules, git, pycache)
$Source = "C:\Users\oruga\OneDrive\Documents\Projects\WorkingCopies\SMS"
Copy-Item -Path "$Source\*.py"   -Destination $AppDir -Force
Copy-Item -Path "$Source\*.txt"  -Destination $AppDir -Force
Copy-Item -Path "$Source\*.sql"  -Destination $AppDir -Force
Copy-Item -Path "$Source\routers"  -Destination $AppDir -Recurse -Force
Copy-Item -Path "$Source\services" -Destination $AppDir -Recurse -Force
```

---

## Step 5 — Create Virtual Environment & Install Dependencies

```powershell
cd C:\inetpub\SchoolERP

python -m venv venv

.\venv\Scripts\Activate.ps1

pip install -r requirements.txt
```

---

## Step 6 — Verify FastAPI Runs Standalone

```powershell
cd C:\inetpub\SchoolERP
.\venv\Scripts\Activate.ps1

python -m uvicorn main:app --host 127.0.0.1 --port 9000
```

Open **http://127.0.0.1:9000/docs** in a browser. If the Swagger page loads, press **Ctrl+C** to stop and continue.

---

## Step 7 — Build & Deploy React Frontend

```powershell
cd "C:\Users\oruga\OneDrive\Documents\Projects\WorkingCopies\SMS\React"

npm run build

# Copy build output into IIS site
$AppDir = "C:\inetpub\SchoolERP"
New-Item -ItemType Directory -Path "$AppDir\wwwroot" -Force
Copy-Item -Path ".\dist\*" -Destination "$AppDir\wwwroot" -Recurse -Force
```

---

## Step 8 — Create `web.config`

Create the file **C:\inetpub\SchoolERP\web.config** with this exact content:

```powershell
@'
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>

    <!-- FastAPI via HttpPlatformHandler -->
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

    <!-- URL Rewrite for SPA routing -->
    <rewrite>
      <rules>
        <rule name="API" stopProcessing="true">
          <match url="^api/(.*)" />
          <action type="None" />
        </rule>
        <rule name="StaticFiles" stopProcessing="true">
          <match url=".*" />
          <conditions>
            <add input="{REQUEST_FILENAME}" matchType="IsFile" />
          </conditions>
          <action type="None" />
        </rule>
        <rule name="SPA" stopProcessing="true">
          <match url=".*" />
          <action type="Rewrite" url="wwwroot/index.html" />
        </rule>
      </rules>
    </rewrite>

    <!-- MIME types for static assets -->
    <staticContent>
      <remove fileExtension=".json" />
      <mimeMap fileExtension=".json" mimeType="application/json" />
      <remove fileExtension=".woff2" />
      <mimeMap fileExtension=".woff2" mimeType="font/woff2" />
    </staticContent>

    <!-- Allow uploads up to 50 MB -->
    <security>
      <requestFiltering>
        <requestLimits maxAllowedContentLength="52428800" />
      </requestFiltering>
    </security>

  </system.webServer>
</configuration>
'@ | Set-Content -Path "C:\inetpub\SchoolERP\web.config" -Encoding UTF8
```

> **`%HTTP_PLATFORM_PORT%`** is set automatically by IIS — it picks a free port and tells uvicorn to listen there.

---

## Step 9 — Set Folder Permissions

```powershell
$AppDir = "C:\inetpub\SchoolERP"

# Read access for IIS
icacls $AppDir /grant "IIS_IUSRS:(OI)(CI)R" /T

# Write access for logs and uploads
icacls "$AppDir\logs"    /grant "IIS_IUSRS:(OI)(CI)M" /T
icacls "$AppDir\uploads" /grant "IIS_IUSRS:(OI)(CI)M" /T

# Grant the specific App Pool identity too
icacls $AppDir           /grant "IIS AppPool\SchoolERPPool:(OI)(CI)R" /T
icacls "$AppDir\logs"    /grant "IIS AppPool\SchoolERPPool:(OI)(CI)M" /T
icacls "$AppDir\uploads" /grant "IIS AppPool\SchoolERPPool:(OI)(CI)M" /T
```

---

## Step 10 — Create IIS App Pool + Website

```powershell
Import-Module WebAdministration

# Stop Default Web Site so port 80 is free
Stop-Website -Name "Default Web Site"

# Create App Pool (No Managed Code — not .NET)
New-WebAppPool -Name "SchoolERPPool"
Set-ItemProperty "IIS:\AppPools\SchoolERPPool" -Name "managedRuntimeVersion" -Value ""

# Create the website on port 80
New-Website -Name "SchoolERP" `
  -PhysicalPath "C:\inetpub\SchoolERP" `
  -ApplicationPool "SchoolERPPool" `
  -Port 80

# Start it
Start-Website -Name "SchoolERP"

# Verify
Get-Website -Name "SchoolERP"
```

If port 80 is busy (e.g. another app), change `-Port 80` to `-Port 8080`.

---

## Step 11 — Restart & Test

```powershell
iisreset

# Test the API
Invoke-RestMethod -Uri "http://localhost/api/docs" -Method GET

# Open in browser
Start-Process "http://localhost"
```

You should see the React login page. The API is available at `http://localhost/api/docs`.

---

## Step 12 — Update React API Base URL (if needed)

If your React code currently points to `http://localhost:8000/api`, update it to use a relative URL so it works through IIS.

Edit **React/src/services/api.ts** — change `baseURL`:

```typescript
const api = axios.create({
  baseURL: '/api',   // relative — works when React & API are on the same IIS site
});
```

Then rebuild and redeploy:

```powershell
cd "C:\Users\oruga\OneDrive\Documents\Projects\WorkingCopies\SMS\React"
npm run build
Copy-Item -Path ".\dist\*" -Destination "C:\inetpub\SchoolERP\wwwroot" -Recurse -Force
iisreset
```

---

## Step 13 — Enable HTTPS (Optional but Recommended)

```powershell
# Create self-signed certificate
$cert = New-SelfSignedCertificate `
  -DnsName "localhost","schoolerp.local" `
  -CertStoreLocation "cert:\LocalMachine\My" `
  -FriendlyName "SchoolERP SSL"

# Add HTTPS binding
New-WebBinding -Name "SchoolERP" -Protocol "https" -Port 443 -SslFlags 0

# Assign certificate
$binding = Get-WebBinding -Name "SchoolERP" -Protocol "https"
$binding.AddSslCertificate($cert.Thumbprint, "My")

# Test
Start-Process "https://localhost"
```

---

## Troubleshooting

### 500.0 Internal Server Error

```powershell
Get-Content "C:\inetpub\SchoolERP\logs\stdout*.log" -Tail 50
```

Common cause: wrong `processPath` in web.config. Verify:

```powershell
Test-Path "C:\inetpub\SchoolERP\venv\Scripts\python.exe"
# Must return True
```

### 502.3 Bad Gateway

HttpPlatformHandler couldn't start uvicorn. Test manually:

```powershell
cd C:\inetpub\SchoolERP
.\venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 9000
```

If this fails, fix the error first (missing dependency, bad config, etc.)

### 404 on API Routes

URL Rewrite module may not be installed. Re-run Step 3.

### Static Files (CSS/JS) Not Loading

Check MIME types are registered in IIS Manager → SchoolERP → MIME Types. Ensure `.js = application/javascript`, `.css = text/css`.

### Permission Denied

Grant full control as a last resort:

```powershell
icacls "C:\inetpub\SchoolERP" /grant "IIS AppPool\SchoolERPPool:(OI)(CI)F" /T
```

### Database Connection Fails

IIS runs as a different Windows user. If using Windows Auth for SQL Server, set the App Pool identity:

**IIS Manager → Application Pools → SchoolERPPool → Advanced Settings → Identity → Custom Account** — set to a Windows user with SQL Server access.

Or use SQL Authentication (username/password in your connection string in `config.py`).

### View Logs

```powershell
# Application stdout logs
Get-Content "C:\inetpub\SchoolERP\logs\stdout*.log" -Tail 50

# IIS request logs
Get-Content "C:\inetpub\logs\LogFiles\W3SVC*\*.log" -Tail 20

# Windows Event Viewer
Get-EventLog -LogName Application -Newest 20 | Format-List
```

---

## Quick Reference Commands

```powershell
iisreset                                      # Restart IIS
Start-Website -Name "SchoolERP"               # Start site
Stop-Website -Name "SchoolERP"                # Stop site
Restart-WebAppPool -Name "SchoolERPPool"      # Recycle app pool (no downtime)
Get-Website                                   # List all sites
Get-WebBinding -Name "SchoolERP"              # Show bindings
Get-WebAppPoolState -Name "SchoolERPPool"     # App pool status
```

---

## Deployed Folder Structure

```
C:\inetpub\SchoolERP\
├── web.config              ← IIS configuration
├── main.py                 ← FastAPI entry point
├── config.py               ← DB connection string, secrets
├── database.py
├── models.py
├── schemas.py
├── auth.py
├── requirements.txt
├── venv\                   ← Python virtual environment
│   └── Scripts\python.exe
├── routers\                ← API route handlers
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
