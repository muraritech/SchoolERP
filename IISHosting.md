# IIS Hosting Guide — School Management System (FastAPI)

> **Tested & working steps** to host the FastAPI backend on IIS (Windows 10/11 Pro or Windows Server).
> Last verified: **March 2026** on Windows with Python 3.12.9, IIS 10.

---

## Architecture

```
Browser ──► IIS (port 1100)
                └── /*  ──► HttpPlatformHandler ──► uvicorn (FastAPI) ──► SQL Server
```

**Key details for this deployment:**

| Setting          | Value                                    |
|------------------|------------------------------------------|
| IIS Site Name    | `SMS`                                    |
| App Pool Name    | `SMS`                                    |
| Port             | `1100`                                   |
| Physical Path    | `C:\inetpub\SMS`                         |
| Python (system)  | `C:\Python312`                           |
| Venv             | `C:\inetpub\SMS\venv`                    |
| Database         | SQL Server (SQL Auth via `config.py`)    |

---

## Prerequisites

- **Python 3.12+** installed (user or system-wide)
- **IIS** enabled with **HttpPlatformHandler** module
- **SQL Server** with ODBC Driver 17 installed
- **PowerShell as Administrator** for all steps below

---

## Step 1 — Enable IIS Features

Open **PowerShell as Administrator**:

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

## Step 3 — Copy Python to a System-Accessible Location

> **⚠️ CRITICAL:** If Python is installed in your user profile (e.g. `C:\Users\<you>\AppData\Local\Programs\Python\Python312`), the IIS App Pool identity **cannot access it**. You MUST copy Python to a system path.

```powershell
# Copy Python installation to C:\Python312
Copy-Item "C:\Users\oruga\AppData\Local\Programs\Python\Python312" "C:\Python312" -Recurse -Force

# Verify
& "C:\Python312\python.exe" --version
# Should output: Python 3.12.x
```

> If Python is already installed system-wide (e.g. `C:\Python312` or `C:\Program Files\Python312`), skip this step.

---

## Step 4 — Create Deployment Folder & Copy Files

```powershell
# Create the deployment directory
$AppDir = "C:\inetpub\SMS"
New-Item -ItemType Directory -Path $AppDir -Force
New-Item -ItemType Directory -Path "$AppDir\logs" -Force
New-Item -ItemType Directory -Path "$AppDir\uploads" -Force
New-Item -ItemType Directory -Path "$AppDir\uploads\logos" -Force

# Copy project files from source
$Source = "C:\Users\oruga\OneDrive\Documents\Projects\WorkingCopies\SMS"
Copy-Item -Path "$Source\*.py"   -Destination $AppDir -Force
Copy-Item -Path "$Source\requirements.txt" -Destination $AppDir -Force
Copy-Item -Path "$Source\routers"  -Destination $AppDir -Recurse -Force
Copy-Item -Path "$Source\services" -Destination $AppDir -Recurse -Force

# Copy uploads if any exist
Copy-Item -Path "$Source\uploads\*" -Destination "$AppDir\uploads" -Recurse -Force -ErrorAction SilentlyContinue
```

---

## Step 5 — Create Virtual Environment with `--copies`

> **⚠️ CRITICAL:** You MUST use the `--copies` flag. Without it, Python creates a venv with a small launcher `.exe` that redirects to the base Python installation. The IIS App Pool identity can't follow that redirect if the base install is in a user profile. `--copies` embeds the actual `python.exe` binary.

```powershell
cd C:\inetpub\SMS

# Create venv with --copies (embeds real python.exe, not a launcher)
& "C:\Python312\python.exe" -m venv venv --copies
```

### Patch `pyvenv.cfg` to Reference System Python

After creation, the venv's config still references the source Python path. Update it to point to the system copy:

```powershell
$cfg = Get-Content "C:\inetpub\SMS\venv\pyvenv.cfg"
$cfg = $cfg -replace [regex]::Escape("C:\Users\oruga\AppData\Local\Programs\Python\Python312"), "C:\Python312"
Set-Content "C:\inetpub\SMS\venv\pyvenv.cfg" $cfg

# Verify — all paths should show C:\Python312
Get-Content "C:\inetpub\SMS\venv\pyvenv.cfg"
```

Expected output:

```
home = C:\Python312
include-system-site-packages = false
version = 3.12.9
executable = C:\Python312\python.exe
command = C:\Python312\python.exe -m venv C:\inetpub\SMS\venv
```

---

## Step 6 — Install Dependencies

```powershell
& "C:\inetpub\SMS\venv\Scripts\pip.exe" install -r "C:\inetpub\SMS\requirements.txt"
```

**Ensure `requirements.txt` includes all of these:**

```
fastapi==0.109.0
uvicorn[standard]==0.27.0
sqlalchemy==2.0.25
python-dotenv==1.0.0
pydantic==2.6.0
pydantic-settings==2.2.1
python-jose[cryptography]==3.3.0
passlib[bcrypt]==1.7.4
PyJWT==2.11.0
pyodbc==5.2.0
email-validator==2.1.0
httpx==0.28.1
Pillow>=10.0.0
python-multipart>=0.0.6
```

> **Note:** `python-multipart` is required by FastAPI for file uploads and form data. Without it, the app will crash on startup with `RuntimeError`.

Verify key packages:

```powershell
& "C:\inetpub\SMS\venv\Scripts\pip.exe" list | Select-String "fastapi|uvicorn|multipart|pyodbc"
```

---

## Step 7 — Verify FastAPI Runs Standalone

```powershell
cd C:\inetpub\SMS
& ".\venv\Scripts\python.exe" -m uvicorn main:app --host 127.0.0.1 --port 9000
```

Open **http://127.0.0.1:9000/docs** in a browser. If Swagger loads, press **Ctrl+C** to stop and continue.

---

## Step 8 — Create `web.config`

Create the file **C:\inetpub\SMS\web.config**:

```powershell
@'
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <handlers>
      <add name="httpPlatformHandler"
           path="*"
           verb="*"
           modules="httpPlatformHandler"
           resourceType="Unspecified" />
    </handlers>
    <httpPlatform processPath="C:\inetpub\SMS\venv\Scripts\python.exe"
                  arguments="-m uvicorn main:app --host 127.0.0.1 --port %HTTP_PLATFORM_PORT%"
                  startupTimeLimit="60"
                  startupRetryCount="3"
                  requestTimeout="00:05:00"
                  stdoutLogEnabled="true"
                  stdoutLogFile=".\logs\stdout">
      <environmentVariables>
        <environmentVariable name="PYTHONPATH" value="C:\inetpub\SMS" />
      </environmentVariables>
    </httpPlatform>

    <!-- Allow uploads up to 50 MB -->
    <security>
      <requestFiltering>
        <requestLimits maxAllowedContentLength="52428800" />
      </requestFiltering>
    </security>

  </system.webServer>
</configuration>
'@ | Set-Content -Path "C:\inetpub\SMS\web.config" -Encoding UTF8
```

> **`%HTTP_PLATFORM_PORT%`** is set automatically by IIS — it picks a free port and tells uvicorn to listen there.

---

## Step 9 — Create IIS App Pool + Website

```powershell
Import-Module WebAdministration

# Create App Pool (No Managed Code — not .NET)
New-WebAppPool -Name "SMS"
Set-ItemProperty "IIS:\AppPools\SMS" -Name "managedRuntimeVersion" -Value ""

# Create the website on port 1100
New-Website -Name "SMS" `
  -PhysicalPath "C:\inetpub\SMS" `
  -ApplicationPool "SMS" `
  -Port 1100

# Start it
Start-Website -Name "SMS"

# Verify
Get-Website -Name "SMS"
```

---

## Step 10 — Set Folder Permissions

> **⚠️ CRITICAL:** The IIS App Pool runs as a virtual identity `IIS APPPOOL\SMS` which has no default access to your deployment files. You must explicitly grant permissions.

```powershell
# Full control for the App Pool identity on the entire deployment
C:\Windows\System32\icacls.exe "C:\inetpub\SMS" /grant "IIS APPPOOL\SMS:(OI)(CI)(F)" /T

# Read/Execute access to the system Python copy
C:\Windows\System32\icacls.exe "C:\Python312" /grant "IIS APPPOOL\SMS:(OI)(CI)(RX)" /T

# Also grant IIS built-in accounts
C:\Windows\System32\icacls.exe "C:\inetpub\SMS" /grant "NT AUTHORITY\IUSR:(OI)(CI)(F)" /T
C:\Windows\System32\icacls.exe "C:\inetpub\SMS" /grant "BUILTIN\IIS_IUSRS:(OI)(CI)(F)" /T
```

Verify permissions:

```powershell
C:\Windows\System32\icacls.exe "C:\inetpub\SMS"
# Should show: IIS APPPOOL\SMS:(OI)(CI)(F)
```

---

## Step 11 — Restart IIS & Test

```powershell
iisreset

# Test the API
Invoke-RestMethod -Uri "http://localhost:1100/" -Method GET

# Or open in browser
Start-Process "http://localhost:1100/docs"
```

You should see the FastAPI Swagger docs page at **http://localhost:1100/docs**.

---

## Updating the Deployment

When you make code changes, run these commands in **Admin PowerShell**:

```powershell
# 1. Stop IIS
C:\Windows\System32\inetsrv\iisreset.exe /stop

# 2. Copy updated files
$Source = "C:\Users\oruga\OneDrive\Documents\Projects\WorkingCopies\SMS"
$AppDir = "C:\inetpub\SMS"
Copy-Item -Path "$Source\*.py"   -Destination $AppDir -Force
Copy-Item -Path "$Source\requirements.txt" -Destination $AppDir -Force
Copy-Item -Path "$Source\routers"  -Destination $AppDir -Recurse -Force
Copy-Item -Path "$Source\services" -Destination $AppDir -Recurse -Force

# 3. Install any new dependencies
& "C:\inetpub\SMS\venv\Scripts\pip.exe" install -r "C:\inetpub\SMS\requirements.txt"

# 4. Start IIS
C:\Windows\System32\inetsrv\iisreset.exe /start
```

---

## Enable HTTPS (Optional)

```powershell
# Create self-signed certificate
$cert = New-SelfSignedCertificate `
  -DnsName "localhost","sms.local" `
  -CertStoreLocation "cert:\LocalMachine\My" `
  -FriendlyName "SMS SSL"

# Add HTTPS binding
New-WebBinding -Name "SMS" -Protocol "https" -Port 1443 -SslFlags 0

# Assign certificate
$binding = Get-WebBinding -Name "SMS" -Protocol "https"
$binding.AddSslCertificate($cert.Thumbprint, "My")

# Test
Start-Process "https://localhost:1443/docs"
```

---

## Troubleshooting

### Check Stdout Logs First

```powershell
Get-ChildItem "C:\inetpub\SMS\logs\stdout*.log" | Sort-Object LastWriteTime -Descending | Select-Object -First 3 | ForEach-Object { Write-Host "`n=== $($_.Name) ===" -ForegroundColor Cyan; Get-Content $_.FullName }
```

### "No Python at '...python.exe'"

**Cause:** The venv's `pyvenv.cfg` points to a Python installation the IIS App Pool can't access (typically a user-profile path).

**Fix:**
1. Copy Python to `C:\Python312` (see Step 3)
2. Recreate venv with `--copies` flag (see Step 5)
3. Patch `pyvenv.cfg` to reference `C:\Python312`
4. Re-apply permissions (see Step 10)

### 500.0 / Process Crash (-2147023829)

**Cause:** Could be missing packages, permission issues, or venv problems.

```powershell
# Test manually
cd C:\inetpub\SMS
& ".\venv\Scripts\python.exe" -m uvicorn main:app --host 127.0.0.1 --port 9000
```

If this fails, the error message will tell you what's wrong.

### RuntimeError: python-multipart Not Installed

```powershell
C:\Windows\System32\inetsrv\iisreset.exe /stop
& "C:\inetpub\SMS\venv\Scripts\pip.exe" install "python-multipart>=0.0.6"
C:\Windows\System32\inetsrv\iisreset.exe /start
```

### Access Denied on pip install

IIS locks files in the venv. Stop IIS first:

```powershell
C:\Windows\System32\inetsrv\iisreset.exe /stop
# Now run pip install
& "C:\inetpub\SMS\venv\Scripts\pip.exe" install -r "C:\inetpub\SMS\requirements.txt"
C:\Windows\System32\inetsrv\iisreset.exe /start
```

### Permission Denied in Logs

Re-run the icacls commands from Step 10. Use full paths for the commands:

```powershell
C:\Windows\System32\icacls.exe "C:\inetpub\SMS" /grant "IIS APPPOOL\SMS:(OI)(CI)(F)" /T
```

### Database Connection Fails

IIS runs as `IIS APPPOOL\SMS`, not your Windows user. Use **SQL Authentication** (username/password) in `config.py`, not Windows Authentication.

### 502.3 Bad Gateway / Timeout

HttpPlatformHandler couldn't start uvicorn within `startupTimeLimit`. Increase it in `web.config` or check that the app starts manually (Step 7).

---

## Quick Reference Commands

```powershell
# All commands in Admin PowerShell
iisreset                                      # Restart all of IIS
C:\Windows\System32\inetsrv\iisreset.exe /stop   # Stop IIS
C:\Windows\System32\inetsrv\iisreset.exe /start  # Start IIS
Start-Website -Name "SMS"                     # Start site only
Stop-Website -Name "SMS"                      # Stop site only
Restart-WebAppPool -Name "SMS"                # Recycle app pool
Get-Website                                   # List all sites
Get-WebBinding -Name "SMS"                    # Show bindings
Get-WebAppPoolState -Name "SMS"               # App pool status
```

---

## Deployed Folder Structure

```
C:\inetpub\SMS\
├── web.config              ← IIS configuration
├── main.py                 ← FastAPI entry point
├── config.py               ← DB connection string, secrets
├── database.py
├── models.py
├── schemas.py
├── auth.py
├── requirements.txt
├── venv\                   ← Python virtual environment (--copies)
│   ├── pyvenv.cfg          ← Must reference C:\Python312
│   └── Scripts\
│       ├── python.exe      ← Real binary (not a launcher)
│       └── pip.exe
├── routers\                ← API route handlers
│   ├── fees.py
│   ├── students.py
│   ├── attendance.py
│   ├── sms.py
│   ├── whatsapp.py
│   └── ...
├── services\               ← Business logic
│   └── auth_service.py
├── uploads\                ← Student photos, logos (writable)
│   └── logos\
└── logs\                   ← stdout logs from IIS (writable)
    └── stdout_xxxx.log

C:\Python312\               ← System-accessible Python copy
├── python.exe
├── Lib\
├── DLLs\
└── ...
```

---

## Common Pitfalls Summary

| Pitfall | Symptom | Fix |
|---------|---------|-----|
| Venv without `--copies` | "No Python at ..." in logs | Recreate venv with `python -m venv venv --copies` |
| Python in user profile | IIS can't start process | Copy Python to `C:\Python312` |
| `pyvenv.cfg` wrong path | "No Python at ..." in logs | Patch cfg to reference `C:\Python312` |
| Missing `python-multipart` | RuntimeError on startup | `pip install python-multipart>=0.0.6` |
| No folder permissions | Access denied / empty logs | `icacls` grant for `IIS APPPOOL\SMS` |
| pip fails (files locked) | Access denied during install | Stop IIS first with `iisreset /stop` |
| Using `icacls` without full path | "icacls not recognized" | Use `C:\Windows\System32\icacls.exe` |

to run the code
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
