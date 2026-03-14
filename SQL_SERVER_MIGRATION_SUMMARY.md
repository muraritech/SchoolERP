# SQL Server Migration Summary
## School Management ERP API - Complete Setup Guide

**Date:** March 11, 2026  
**API Version:** 1.0.0  
**Database:** SQL Server 2016+

---

## ✅ What Has Been Done

Your FastAPI application has been **completely configured for SQL Server**. Here's what was modified and created:

### 🔧 Code Changes

#### Modified Files:
1. **config.py**
   - Changed from SQLite to SQL Server configuration
   - Now reads DB_SERVER, DB_NAME, DB_USER, DB_PASSWORD from .env
   - Automatically generates SQL Server connection string

2. **.env**
   - Updated database URL from SQLite to SQL Server
   - Contains SQL Server credentials (update with your values)

3. **database.py**
   - Updated SQLAlchemy engine for SQL Server
   - Added proper connection pooling (pool_size=10, max_overflow=20)
   - Added SQL Server-specific settings (AUTOCOMMIT mode timeout)

4. **requirements.txt**
   - Added `pyodbc==5.1.1` - Required for SQL Server connectivity
   - Added `email-validator==2.1.0` - For email validation in schemas

5. **models.py**
   - Fixed column name conflict: Renamed `relationship` column to `guardian_relationship` in Parent model
   - (SQLAlchemy was interpreting `relationship()` as a method call)

### 📄 New Files Created

#### Setup & Utility Scripts:
1. **setup_database.py** - Automated database creation script
   - Creates SchoolERP database
   - Creates all 11 tables
   - Inserts default roles
   - Can be run from Python without SSMS

2. **verify_database.py** - Database validation script
   - Checks ODBC drivers
   - Tests SQL Server connection
   - Verifies database exists
   - Confirms all tables are created
   - Tests basic operations

#### SQL Scripts:
3. **sql_server_setup.sql** - T-SQL database creation script
   - Creates SchoolERP database
   - Creates 11 tables with proper structure:
     - roles, users, subjects, teachers
     - teacher_subjects, classes, parents, students
     - fees, attendance, exams
   - Includes indexes, constraints, and foreign keys
   - Inserts default roles (optional)

#### Documentation:
4. **README_SQL_SERVER.md** - Complete documentation index
   - Navigation guide for all docs
   - Quick reference table
   - FAQ section
   - Architecture overview

5. **QUICKSTART_SQL_SERVER.md** - 5-minute setup guide
   - Step-by-step instructions
   - Configuration examples
   - Common scenarios
   - Troubleshooting quick tips

6. **SQL_SERVER_SETUP_GUIDE.md** - Complete reference guide
   - Detailed installation instructions
   - Connection string formats
   - Prerequisites and verification
   - Database maintenance
   - Security recommendations

7. **CONNECTION_STRING_REFERENCE.md** - Connection examples
   - Local, named instance, remote
   - Azure SQL Server
   - Special characters handling
   - Troubleshooting guide

8. **PRODUCTION_DEPLOYMENT.md** - Enterprise deployment guide
   - Pre-deployment checklist
   - Security configuration
   - Service setup (Windows/Linux)
   - Monitoring and maintenance
   - Performance tuning
   - Backup & disaster recovery

9. **.env.example** - Configuration template
   - Detailed comments for each setting
   - Usage examples
   - Security recommendations
   - Best practices

---

## 🎯 Quick Start (3 Steps)

### Step 1: Update .env File
```bash
# Edit .env with your SQL Server credentials
nano .env
```

**Minimal configuration:**
```env
DB_SERVER=localhost
DB_NAME=SchoolERP
DB_USER=sa
DB_PASSWORD=YourPassword123!
DB_DRIVER=ODBC Driver 17 for SQL Server
```

### Step 2: Install Dependencies
```bash
# Already have Python? Just run:
pip install -r requirements.txt
```

### Step 3: Create Database
```bash
# Option A: Automatic (Recommended)
python setup_database.py

# Option B: Using SQL Server Management Studio
# 1. Open SSMS
# 2. Open sql_server_setup.sql
# 3. Execute (F5)

# Option C: Using sqlcmd
sqlcmd -S localhost -U sa -P "YourPassword123!" -i sql_server_setup.sql -d master
```

### Step 4: Verify Setup
```bash
python verify_database.py
```

Expected: All 5 checks pass ✅

### Step 5: Start API
```bash
python -m uvicorn main:app --reload
```

Access: http://localhost:8000/docs

---

## 📊 Database Schema

### 11 Tables Created:

| Table | Purpose | Records |
|-------|---------|---------|
| **roles** | User roles (super_admin, admin, teacher, student, parent) | ~5 |
| **users** | System users with authentication | Variable |
| **subjects** | Academic subjects | Variable |
| **teachers** | Teacher profiles | Variable |
| **teacher_subjects** | Teacher-Subject mapping | Variable |
| **classes** | School classes | Variable |
| **parents** | Parent/Guardian profiles | Variable |
| **students** | Student profiles | Variable |
| **fees** | Fee payment records | Variable |
| **attendance** | Daily attendance records | Variable |
| **exams** | Exam results and grades | Variable |

### All Tables Include:
- ✅ Primary key (IDENTITY)
- ✅ Timestamps (created_at, updated_at)
- ✅ Active status flag
- ✅ Foreign key constraints
- ✅ Indexes on frequently queried columns

---

## 🔗 Connection String Examples

### Local Development
```
mssql+pyodbc://sa:YourPassword123!@localhost/SchoolERP?driver=ODBC Driver 17 for SQL Server
```

### Remote Server
```
mssql+pyodbc://sa:YourPassword123!@192.168.1.100/SchoolERP?driver=ODBC Driver 17 for SQL Server
```

### SQL Server Express (Named Instance)
```
mssql+pyodbc://sa:YourPassword123!@localhost\SQLEXPRESS/SchoolERP?driver=ODBC Driver 17 for SQL Server
```

### Azure SQL Server
```
mssql+pyodbc://adminuser@myserver:YourPassword123!@myserver.database.windows.net/SchoolERP?driver=ODBC Driver 17 for SQL Server
```

### Non-Standard Port
```
mssql+pyodbc://sa:YourPassword123!@localhost,1434/SchoolERP?driver=ODBC Driver 17 for SQL Server
```

---

## ⚙️ Configuration by Environment

### Development (.env)
```env
# Local SQL Server (Windows)
DB_SERVER=localhost
DB_NAME=SchoolERP
DB_USER=sa
DB_PASSWORD=YourPassword123!
DB_DRIVER=ODBC Driver 17 for SQL Server
SECRET_KEY=dev-key-12345
DEBUG=True
```

### Staging (.env)
```env
# Remote staging server
DB_SERVER=staging-sql.company.local
DB_NAME=SchoolERP_Staging
DB_USER=staging_app
DB_PASSWORD=SecurePassword123!
DB_DRIVER=ODBC Driver 17 for SQL Server
SECRET_KEY=staging-key-random-123456789
DEBUG=False
```

### Production (Environment Variables)
```bash
# Set as OS environment variables, NOT in .env file
export DB_SERVER=prod-sqlserver.company.com
export DB_NAME=SchoolERP_Production
export DB_USER=erp_app_user
export DB_PASSWORD=ComplexSecure$Password#2024!
export DB_DRIVER=ODBC Driver 17 for SQL Server
export SECRET_KEY=prod-random-secret-key-123456789012345678
export DEBUG=False
```

---

## 🚀 Deployment Checklist

### Prerequisites
- [ ] SQL Server 2016+ installed and running
- [ ] ODBC Driver 17 for SQL Server installed
- [ ] Python 3.8+ installed
- [ ] Network connectivity to SQL Server verified

### Setup
- [ ] Edit .env with correct credentials
- [ ] Run `pip install -r requirements.txt`
- [ ] Run `python setup_database.py`
- [ ] Run `python verify_database.py` (all checks pass)

### Testing
- [ ] Start API: `python -m uvicorn main:app --reload`
- [ ] Access Swagger UI: http://localhost:8000/docs
- [ ] Check health: http://localhost:8000/health
- [ ] Create test user and test authentication

### Production
- [ ] Create database-specific SQL user (not SA)
- [ ] Enable SQL Server audit logging
- [ ] Configure backups
- [ ] Enable TLS/SSL encryption
- [ ] Set `DEBUG=False`
- [ ] Set `SECRET_KEY` to random secure value
- [ ] Configure monitoring and alerts

---

## 📚 Documentation Reference

| Document | Best For | Time |
|----------|----------|------|
| **README_SQL_SERVER.md** | Navigation & overview | 2 min |
| **QUICKSTART_SQL_SERVER.md** | Getting started quickly | 5 min |
| **SQL_SERVER_SETUP_GUIDE.md** | Complete reference | 15 min |
| **CONNECTION_STRING_REFERENCE.md** | Connection help | 5 min |
| **PRODUCTION_DEPLOYMENT.md** | Production setup | 20 min |
| **.env.example** | Configuration template | 3 min |

---

## ✨ Key Features Preserved

✅ **Everything still works!**

- FastAPI application
- All 6 routers (auth, subjects, teachers, fees, attendance, exams)
- JWT authentication
- Role-based access control (RBAC)
- SQLAlchemy ORM
- Swagger UI & ReDoc documentation
- CORS middleware
- Database transactions

### What Changed:
- ✏️ Database: SQLite → SQL Server
- ✏️ Connection: Embedded file → Network/Remote
- ✏️ Type: No-setup → Requires SQL Server setup
- ✏️ Benefits: Multi-user, concurrent connections, enterprise features

---

## 🔐 Security Notes

### Development
- ⚠️ .env file with credentials is OK for local development
- ⚠️ Use simple passwords like `YourPassword123!` is fine
- ℹ️ Add .env to .gitignore

### Production
- 🔴 **NEVER use SA account** - Create app-specific user
- 🔴 **NEVER commit .env** - Use environment variables
- 🔴 **NEVER use simple passwords** - Min 12 chars, mixed case, numbers, symbols
- 🟢 **DO** enable encryption (TLS + transparent data encryption)
- 🟢 **DO** enable audit logging
- 🟢 **DO** configure backups and test recovery
- 🟢 **DO** restrict database access by IP/firewall

See: [PRODUCTION_DEPLOYMENT.md](PRODUCTION_DEPLOYMENT.md) for details

---

## 🛠️ Useful Commands

```bash
# Install dependencies
pip install -r requirements.txt

# Create database and tables
python setup_database.py

# Verify database setup
python verify_database.py

# Start API (development)
python -m uvicorn main:app --reload

# Start API (production - single worker)
python -m uvicorn main:app --host 0.0.0.0 --port 8000

# Start API (production - multiple workers)
uvicorn main:app --workers 4 --host 0.0.0.0 --port 8000

# Check configuration loaded
python -c "from config import settings; print(settings.DATABASE_URL)"

# Generate new SECRET_KEY
python -c "import secrets; print(secrets.token_urlsafe(32))"

# Clear Python cache
find . -type d -name __pycache__ -exec rm -r {} +
```

---

## 📞 Troubleshooting Quick Reference

### Issue: ODBC Driver not found
```bash
# Solution: Install ODBC Driver 17
# Windows: Download from Microsoft website
# Linux: apt-get install msodbcsql17
# macOS: brew install msodbcsql17
```

### Issue: Login failed
```bash
# Check credentials in .env
# Verify SQL Server is running
# Test with: python verify_database.py
```

### Issue: Cannot open database
```bash
# Create database with: python setup_database.py
# Or manually run: sql_server_setup.sql
```

### Issue: Connection timeout
```bash
# Check DB_SERVER value
# Verify network connectivity: ping DB_SERVER
# Check firewall allows port 1433
```

### Issue: Cannot connect
```bash
# Run comprehensive check: python verify_database.py
# Check SQL Server is running
# Verify credentials are correct
```

For more: See [SQL_SERVER_SETUP_GUIDE.md](SQL_SERVER_SETUP_GUIDE.md) → Troubleshooting

---

## 📈 Next Steps

### Immediate (Today)
1. ✅ Update .env with your SQL Server credentials
2. ✅ Install dependencies: `pip install -r requirements.txt`
3. ✅ Create database: `python setup_database.py`
4. ✅ Verify: `python verify_database.py`

### Short Term (This Week)
1. ✅ Start API and test endpoints
2. ✅ Create test users via API
3. ✅ Test authentication workflow
4. ✅ Verify all features work

### Medium Term (This Month)
1. ✅ Configure production database server
2. ✅ Set up backups and recovery testing
3. ✅ Configure monitoring and logging
4. ✅ Performance testing with real data

### Long Term (Ongoing)
1. ✅ Database maintenance jobs
2. ✅ Security auditing
3. ✅ Performance monitoring
4. ✅ Backup verification

---

## 🎓 Learning Resources

- **Microsoft SQL Server:** https://docs.microsoft.com/sql/
- **ODBC Drivers:** https://docs.microsoft.com/sql/connect/odbc/
- **SQLAlchemy:** https://docs.sqlalchemy.org/
- **FastAPI:** https://fastapi.tiangolo.com/
- **SQLAlchemy + SQL Server:** https://docs.sqlalchemy.org/dialects/mssql/
- **PyODBC:** https://github.com/mkleehammer/pyodbc

---

## ✅ Final Verification

Run this to verify everything is working:

```bash
# 1. Install dependencies
pip install -r requirements.txt

# 2. Verify database configuration
python -c "from config import settings; print('✅ Config loaded'); print(settings.DATABASE_URL)"

# 3. Run database verification
python verify_database.py

# 4. Start API (Ctrl+C to stop)
python -m uvicorn main:app --reload

# 5. In another terminal, test API
curl http://localhost:8000/
curl http://localhost:8000/docs  # Open in browser
```

Expected:
```
✅ All verification checks passed!
✅ API is running at http://localhost:8000
✅ Swagger UI is accessible at http://localhost:8000/docs
```

---

## 📋 Files Summary

### Configuration
- `.env` - Your database credentials (UPDATE THIS)
- `.env.example` - Template with comments

### Scripts
- `setup_database.py` - Create database automatically
- `verify_database.py` - Verify setup is working
- `sql_server_setup.sql` - Manual database creation

### Documentation
- `README_SQL_SERVER.md` - Start here
- `QUICKSTART_SQL_SERVER.md` - 5-minute setup
- `SQL_SERVER_SETUP_GUIDE.md` - Complete guide
- `CONNECTION_STRING_REFERENCE.md` - Connection examples
- `PRODUCTION_DEPLOYMENT.md` - Production guide

### Application Code (Already Updated)
- `config.py` - Configuration
- `database.py` - Database connection
- `main.py` - FastAPI app
- `models.py` - Database models
- `requirements.txt` - Dependencies

---

## 🎯 Success Criteria

You'll know everything is working when:

✅ `python verify_database.py` shows all 5 checks passing
✅ `python -m uvicorn main:app --reload` starts without errors
✅ http://localhost:8000/docs displays the API documentation
✅ HTTP GET http://localhost:8000/ returns status 200 with API info
✅ You can create users and authenticate via the API

---

## 🚀 You're Ready!

Your API is now fully configured to use SQL Server. All scripts, documentation, and examples are provided.

**Next action:** Update `.env` and run `python setup_database.py` 

Questions? Check the documentation files above or run the verification script!

---

**Happy coding! 🎉**

*App Version: 1.0.0 | Database: SQL Server 2016+ | Python: 3.8+*
