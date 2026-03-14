# SQL Server Configuration - Quick Reference Card

```
╔═══════════════════════════════════════════════════════════════════════════╗
║      SCHOOL MANAGEMENT ERP - SQL SERVER QUICK SETUP GUIDE                 ║
║                    (Print this page or save as PDF)                       ║
╚═══════════════════════════════════════════════════════════════════════════╝
```

## ⚡ 5-MINUTE SETUP

```
1. EDIT .env FILE
   ────────────────────────────────────────────────────────────────
   DB_SERVER=localhost
   DB_NAME=SchoolERP
   DB_USER=sa
   DB_PASSWORD=YourPassword123!
   DB_DRIVER=ODBC Driver 17 for SQL Server

2. INSTALL PACKAGES
   ────────────────────────────────────────────────────────────────
   pip install -r requirements.txt

3. CREATE DATABASE
   ────────────────────────────────────────────────────────────────
   python setup_database.py

4. VERIFY SETUP
   ────────────────────────────────────────────────────────────────
   python verify_database.py

5. START API
   ────────────────────────────────────────────────────────────────
   python -m uvicorn main:app --reload

6. ACCESS API
   ────────────────────────────────────────────────────────────────
   http://localhost:8000/docs
```

---

## 🔗 COMMON CONNECTION STRINGS

| Scenario | Connection String |
|----------|------------------|
| **Local SQL Server** | `mssql+pyodbc://sa:password@localhost/SchoolERP?driver=ODBC Driver 17 for SQL Server` |
| **Named Instance** | `mssql+pyodbc://sa:password@localhost\SQLEXPRESS/SchoolERP?driver=ODBC Driver 17 for SQL Server` |
| **Remote Server** | `mssql+pyodbc://sa:password@192.168.1.100/SchoolERP?driver=ODBC Driver 17 for SQL Server` |
| **Azure SQL** | `mssql+pyodbc://user@server:password@server.database.windows.net/SchoolERP?driver=ODBC Driver 17 for SQL Server` |
| **Non-Std Port** | `mssql+pyodbc://sa:password@localhost,1434/SchoolERP?driver=ODBC Driver 17 for SQL Server` |

---

## .env TEMPLATE

```bash
# DATABASE CONNECTION
DB_SERVER=localhost          # or IP, hostname, Azure, etc.
DB_NAME=SchoolERP            # Database name
DB_USER=sa                   # SQL login user
DB_PASSWORD=YourPassword123! # SQL login password
DB_DRIVER=ODBC Driver 17 for SQL Server

# SECURITY (Change for production!)
SECRET_KEY=your-secret-key-change-this
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# APPLICATION
APP_NAME=School Management ERP
APP_VERSION=1.0.0
DEBUG=True  # FALSE for production!
```

---

## ✅ VERIFICATION CHECKLIST

```
□ SQL Server 2016+ installed
□ ODBC Driver 17 installed
□ Python 3.8+ with pip
□ .env file updated with credentials
□ Ran: pip install -r requirements.txt
□ Ran: python setup_database.py (no errors)
□ Ran: python verify_database.py (all 5 checks pass)
□ Ran: python -m uvicorn main:app --reload (starts)
□ Accessed: http://localhost:8000/docs (page loads)
□ Health check: http://localhost:8000/ (returns JSON)
```

---

## 🛠️ COMMAND REFERENCE

```bash
# Setup
pip install -r requirements.txt       # Install dependencies
python setup_database.py              # Create database & tables
python verify_database.py             # Verify all setup

# Running
python -m uvicorn main:app --reload   # Development (auto-reload)
python -m uvicorn main:app            # Production (single worker)
uvicorn main:app --workers 4          # Production (4 workers)

# Utilities
python -c "from config import settings; print(settings.DATABASE_URL)"
python -c "import secrets; print(secrets.token_urlsafe(32))"

# Database Cleanup
rd /s __pycache__                      # Windows
find . -type d -name __pycache__ -exec rm -r {} +  # Linux/Mac
```

---

## 📂 IMPORTANT FILES

| File | Purpose |
|------|---------|
| `.env` | **YOUR CONFIG** - Update with credentials |
| `sql_server_setup.sql` | SQL script to create database manually |
| `setup_database.py` | Auto-create database from Python |
| `verify_database.py` | Check if everything is working |
| `README_SQL_SERVER.md` | Full documentation index |
| `QUICKSTART_SQL_SERVER.md` | 5-min setup guide |

---

## ❌ COMMON ERRORS & FIXES

```
Error: "ODBC Driver 17 for SQL Server not found"
→ Install from: https://docs.microsoft.com/sql/connect/odbc/

Error: "Login failed for user 'sa'"
→ Check DB_USER and DB_PASSWORD in .env

Error: "Cannot open database 'SchoolERP'"
→ Run: python setup_database.py

Error: "Connection timeout"
→ Check DB_SERVER is correct and reachable
→ Verify SQL Server is running
→ Check firewall allows port 1433

Error: "No module named pyodbc"
→ Run: pip install pyodbc
```

---

## 🔐 SECURITY CHECKLIST

### Development ✅
- [ ] .env file created with credentials
- [ ] .env added to .gitignore

### Production 🔴
- [ ] Create app-specific database user (not SA)
- [ ] Use strong password (12+ chars, mixed case, numbers, symbols)
- [ ] Set DEBUG=False
- [ ] Generate new random SECRET_KEY
- [ ] Use environment variables, NOT .env file
- [ ] Enable SQL Server audit logging
- [ ] Configure backups and test recovery
- [ ] Enable TLS/SSL encryption
- [ ] Restrict database access by IP/firewall

---

## 📊 API ENDPOINTS (Sample)

```
GET    /                              # Health check
GET    /docs                          # Swagger UI documentation
GET    /redoc                         # ReDoc documentation
POST   /auth/register                 # Register user
POST   /auth/login                    # Login (get token)
GET    /subjects                      # List subjects
GET    /teachers                      # List teachers
GET    /students                      # List students
GET    /fees                          # List fees
GET    /attendance                    # List attendance
GET    /exams                         # List exams
```

---

## 🚀 PRODUCTION DEPLOYMENT (Quick Steps)

```
1. Create app-specific database user
   SECURITY CRITICAL - Don't use SA account!

2. Configure backups
   Daily full + hourly transaction log backups

3. Update .env (or use environment variables)
   Set all production credentials
   Set DEBUG=False
   Set random SECRET_KEY

4. Install dependencies
   pip install -r requirements.txt

5. Setup database
   python setup_database.py

6. Run verification
   python verify_database.py

7. Start API service
   Via systemd (Linux) or NSSM (Windows)

8. Configure monitoring
   Monitor application & database performance

9. Test backup/recovery
   Verify backups work before going live
```

---

## 📍 CONFIGURATIONS BY ENVIRONMENT

### Development
```env
DB_SERVER=localhost
DB_USER=sa
DEBUG=True
```

### Staging
```env
DB_SERVER=staging-sql.company.local
DB_USER=app_user
DEBUG=False
```

### Production
```env
DB_SERVER=prod-sqlserver.company.com
DB_USER=erp_app_user (LIMITED PRIVILEGES)
DEBUG=False
# Note: HIGHLY RECOMMENDED to use environment variables instead
```

---

## 📞 NEED HELP?

```
Documentation:
  • README_SQL_SERVER.md ..................... Start here
  • QUICKSTART_SQL_SERVER.md ................ 5-min guide
  • SQL_SERVER_SETUP_GUIDE.md ............... Detailed guide
  • CONNECTION_STRING_REFERENCE.md ......... Connection help
  • PRODUCTION_DEPLOYMENT.md ............... Production setup

Verification:
  • python verify_database.py .............. Check setup
  • python -c "from config import settings; print(settings.DATABASE_URL)"

Troubleshooting:
  • Check SQL Server is running
  • Verify credentials in .env
  • Run verify_database.py
  • Check firewall/network access
  • Verify ODBC driver is installed (ODBC Driver 17)
```

---

## ⏱️ TIMING REFERENCE

```
Install ODBC driver ............... 5-10 minutes
Install Python packages ........... 2-3 minutes
Setup database (script) ........... 1-2 minutes
Verify setup ...................... 1 minute
Start API server .................. Immediate
Total time to working API ......... 20-30 minutes
```

---

## 🎯 SUCCESS INDICATORS

```
✅ verify_database.py shows 5/5 checks passing
✅ API starts without connection errors
✅ http://localhost:8000/docs loads
✅ http://localhost:8000/ returns JSON
✅ Can create users via /auth/register
✅ Can login via /auth/login
✅ All endpoints return data
```

---

## 📋 DATABASE TABLES (11 Total)

```
roles ..................... User roles
users ..................... System users
subjects .................. Academic subjects
teachers .................. Teacher profiles
teacher_subjects .......... Teacher-subject mapping
classes ................... School classes
parents ................... Parent/guardian profiles
students .................. Student profiles
fees ....................... Fee records
attendance ................ Attendance records
exams ...................... Exam results
```

---

## 🔄 WORKFLOW

```
     UPDATE .env
         ↓
    Install packages
    (pip install -r requirements.txt)
         ↓
    Create database
    (python setup_database.py)
         ↓
    Verify setup
    (python verify_database.py)
         ↓
    All checks pass? ──→ NO ──→ Fix issues, rerun verification
         │
        YES
         ↓
    Start API
    (python -m uvicorn main:app --reload)
         ↓
    Open http://localhost:8000/docs
         ↓
    Test API endpoints
```

---

## 💾 BACKUP YOUR CREDENTIALS

**Important:** Keep a backup of your .env file in a SECURE location!

```
✅ Cloud: Encrypted password manager (1Password, Bitwarden, LastPass)
✅ Paper: Write down passwords in a locked safe
❌ Email: Never send passwords via email
❌ Slack: Never share credentials in chat
❌ GitHub: Never commit credentials to version control
```

---

## 📱 QUICK LINKS

| Resource | URL |
|----------|-----|
| ODBC Driver Download | https://docs.microsoft.com/sql/connect/odbc/ |
| SQL Server Download | https://www.microsoft.com/sql-server/download |
| FastAPI Docs | https://fastapi.tiangolo.com/ |
| SQLAlchemy Docs | https://docs.sqlalchemy.org/ |
| Microsoft SQL Docs | https://docs.microsoft.com/sql/ |

---

```
╔═══════════════════════════════════════════════════════════════════════════╗
║  REMEMBER: .env contains sensitive data - Never commit to version control!║
║           For production: Use environment variables or secrets manager    ║
╚═══════════════════════════════════════════════════════════════════════════╝
```

**Last Updated:** March 11, 2026
**Version:** 1.0.0
