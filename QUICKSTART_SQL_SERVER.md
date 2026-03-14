# SQL Server Setup - Quick Start Guide

## 🚀 5-Minute Quick Start

### Prerequisites Checklist
- [ ] SQL Server 2016+ installed and running
- [ ] ODBC Driver 17 for SQL Server installed
- [ ] Python 3.8+ with pip
- [ ] Git (optional, for cloning)

---

## ⚡ Quick Setup (3 Steps)

### Step 1: Update Configuration (.env file)

Edit `.env` file in your project root with your SQL Server credentials:

```env
DB_SERVER=localhost
DB_NAME=SchoolERP
DB_USER=sa
DB_PASSWORD=YourPassword123!
DB_DRIVER=ODBC Driver 17 for SQL Server
```

**Replace with your actual values:**
- `DB_SERVER`: Your SQL Server hostname or IP
- `DB_USER`: SQL Server login username
- `DB_PASSWORD`: SQL Server login password

---

### Step 2: Install Dependencies

```bash
# Install Python packages including pyodbc
pip install -r requirements.txt

# Alternative - just install pyodbc if requirements already installed
pip install pyodbc
```

---

### Step 3: Setup Database

Choose ONE method:

#### Option A: Using Python Script (Recommended)
```bash
# This creates the database and all tables automatically
python setup_database.py
```

#### Option B: Using SQL Server Management Studio
1. Open SQL Server Management Studio (SSMS)
2. Connect to your SQL Server instance
3. Open the file: `sql_server_setup.sql`
4. Execute the script (F5)

#### Option C: Using sqlcmd Command Line
```bash
sqlcmd -S localhost -U sa -P "YourPassword123!" -i sql_server_setup.sql -d master
```

---

## ✅ Verify Setup

Run verification script to ensure everything is working:

```bash
python verify_database.py
```

Expected output:
```
✅ PASS: ODBC Drivers
✅ PASS: Connection
✅ PASS: Database Exists
✅ PASS: All Tables Found
✅ PASS: Sample Operations

Result: 5/5 checks passed

✅ All verification checks passed!
Run: python -m uvicorn main:app --reload
```

---

## 🎯 Start the API

```bash
# Start with auto-reload (development)
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000

# Or in production (single worker)
python -m uvicorn main:app --host 0.0.0.0 --port 8000

# Or with multiple workers (production)
uvicorn main:app --workers 4 --host 0.0.0.0 --port 8000
```

---

## 📚 Access the API

- **Swagger UI (Interactive API Docs):** http://localhost:8000/docs
- **ReDoc (Alternative Docs):** http://localhost:8000/redoc
- **Health Check:** http://localhost:8000/

---

## 🔧 Common Configuration Scenarios

### Local Development (Windows)
```env
DB_SERVER=localhost
DB_NAME=SchoolERP
DB_USER=sa
DB_PASSWORD=YourPassword123!
DB_DRIVER=ODBC Driver 17 for SQL Server
```

### SQL Server Express (Named Instance)
```env
DB_SERVER=localhost\SQLEXPRESS
DB_NAME=SchoolERP
DB_USER=sa
DB_PASSWORD=YourPassword123!
DB_DRIVER=ODBC Driver 17 for SQL Server
```

### Remote Server
```env
DB_SERVER=192.168.1.100
DB_NAME=SchoolERP
DB_USER=AppUser
DB_PASSWORD=ComplexPassword123!
DB_DRIVER=ODBC Driver 17 for SQL Server
```

### Non-Standard Port
```env
DB_SERVER=localhost,1434
DB_NAME=SchoolERP
DB_USER=sa
DB_PASSWORD=YourPassword123!
DB_DRIVER=ODBC Driver 17 for SQL Server
```

### Azure SQL Server
```env
DB_SERVER=myserver.database.windows.net
DB_NAME=SchoolERP
DB_USER=adminuser@myserver
DB_PASSWORD=YourComplexPassword123!
DB_DRIVER=ODBC Driver 17 for SQL Server
```

---

## ❓ Troubleshooting

### Problem: "ODBC Driver 17 for SQL Server not found"
**Solution:** Install ODBC Driver
- Download from: https://docs.microsoft.com/en-us/sql/connect/odbc/download-odbc-driver-for-sql-server
- Install and restart Python

### Problem: "Login failed for user 'sa'"
**Solution:** Check credentials
```bash
# Verify SQL Server is running
# Check DB_USER and DB_PASSWORD in .env
# Run verification script: python verify_database.py
```

### Problem: "Cannot open database 'SchoolERP'"
**Solution:** Create database
```bash
python setup_database.py
```

### Problem: Connection timeout
**Solution:** Check connectivity
- Verify `DB_SERVER` is reachable
- Check SQL Server is running
- Verify firewall allows port 1433

---

## 📋 File Reference

| File | Purpose |
|------|---------|
| `.env` | Configuration - Edit with your SQL Server credentials |
| `sql_server_setup.sql` | SQL Server database creation script |
| `setup_database.py` | Python script to create database and tables |
| `verify_database.py` | Script to verify database setup |
| `config.py` | Python configuration loading from .env |
| `database.py` | SQLAlchemy database connection setup |
| `SQL_SERVER_SETUP_GUIDE.md` | Detailed setup documentation |
| `CONNECTION_STRING_REFERENCE.md` | Connection string examples |

---

## 🛠️ Additional Commands

### Check Database Tables
```bash
# Run in Python
python verify_database.py

# Or run in SQL Server Management Studio
USE SchoolERP;
SELECT * FROM INFORMATION_SCHEMA.TABLES;
```

### View Current Configuration
```bash
# Check what configuration is loaded
python -c "from config import settings; print(settings.DATABASE_URL)"
```

### Test Connection
```bash
python -c "from database import engine; print('✅ Connection OK' if engine.execute('SELECT 1') else '❌ Connection failed')"
```

---

## 🔒 Security Notes

⚠️ **For Production:**

1. **Never use default `sa` account**
   ```sql
   -- Create application-specific user
   CREATE LOGIN AppUser WITH PASSWORD = 'ComplexPassword123!';
   USE SchoolERP;
   CREATE USER AppUser FOR LOGIN AppUser;
   GRANT db_datawriter, db_datareader TO AppUser;
   ```

2. **Use strong passwords** (minimum 12 characters with mixed case, numbers, special chars)

3. **Store secrets in environment variables**, not in code

4. **Enable encryption** between application and database

5. **Restrict database access** by IP/firewall

---

## 📞 Support Resources

- **Microsoft SQL Server Docs:** https://docs.microsoft.com/sql/
- **ODBC Driver Info:** https://docs.microsoft.com/sql/connect/odbc/
- **SQLAlchemy SQL Server:** https://docs.sqlalchemy.org/dialects/mssql/
- **PyODBC Documentation:** https://github.com/mkleehammer/pyodbc/wiki

---

## 🎓 Next Steps After Setup

1. ✅ Run `verify_database.py` to confirm setup
2. ✅ Start the API server
3. ✅ Visit http://localhost:8000/docs
4. ✅ Create first user via API endpoints
5. ✅ Test authentication and endpoints

---

**Happy Coding! 🚀**

Last Updated: March 11, 2026  
API Version: 1.0.0  
Supported: SQL Server 2016+
