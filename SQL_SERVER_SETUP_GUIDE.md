# SQL Server Setup Guide for School Management ERP API

## Prerequisites

### 1. SQL Server Installation
- SQL Server 2016 or later (Express, Developer, Standard, or Enterprise Edition)
- Download from: https://www.microsoft.com/en-us/sql-server/sql-server-downloads

### 2. ODBC Driver Installation
The application uses **ODBC Driver 17 for SQL Server** for connectivity.

#### Installation Steps:

**On Windows:**
1. Download from: https://docs.microsoft.com/en-us/sql/connect/odbc/download-odbc-driver-for-sql-server
2. Run the installer: `msodbcsql.msi` (for ODBC Driver 17)
3. Follow the installation wizard
4. Restart your computer after installation

**On Linux (if deploying to Linux server):**
```bash
# Ubuntu/Debian
sudo apt-get install odbc-mssql

# Or using Microsoft's repository
curl https://packages.microsoft.com/keys/microsoft.asc | apt-key add -
curl https://packages.microsoft.com/config/ubuntu/18.04/prod.list | tee /etc/apt/sources.list.d/msprod.list
sudo apt-get update
sudo apt-get install msodbcsql17
```

---

## Database Setup

### Step 1: Create the Database and Tables

1. Open **SQL Server Management Studio (SSMS)** on your SQL Server machine
2. Connect to your SQL Server instance
3. Open the provided `sql_server_setup.sql` script
4. Execute the script to create:
   - SchoolERP database
   - All required tables
   - Indexes for performance
   - Default roles (optional)

**Alternative: Using T-SQL Command Line:**
```bash
# Using sqlcmd utility
sqlcmd -S localhost -U sa -P YourPassword123! -i sql_server_setup.sql -d master
```

### Step 2: Verify Database Creation

```sql
-- Run in SSMS to verify
SELECT * FROM sys.databases WHERE name = 'SchoolERP';
USE SchoolERP;
SELECT * FROM INFORMATION_SCHEMA.TABLES;
```

---

## Application Configuration

### Step 1: Update Environment Variables

Edit the `.env` file in your project root:

```env
# SQL Server Database Configuration
DB_SERVER=your-sql-server-address
DB_NAME=SchoolERP
DB_USER=sa
DB_PASSWORD=YourPassword123!
DB_DRIVER=ODBC Driver 17 for SQL Server
```

**Configuration Options:**

| Setting | Value | Example |
|---------|-------|---------|
| DB_SERVER | SQL Server hostname or IP | `localhost`, `192.168.1.100`, `sqlserver.company.com` |
| DB_NAME | Database name | `SchoolERP` |
| DB_USER | SQL Server user | `sa`, `eadmin` |
| DB_PASSWORD | SQL Server password | Your secure password |
| DB_DRIVER | ODBC Driver version | `ODBC Driver 17 for SQL Server` |

### Step 2: Connection String Formats

The application automatically generates the connection string in the format:
```
mssql+pyodbc://username:password@server/database?driver=driver_name
```

**Examples:**

**Local SQL Server (Windows Authentication Alternative):**
```python
# For Windows Authentication (if not using sa account):
DATABASE_URL = "mssql+pyodbc://user:password@localhost/SchoolERP?driver=ODBC Driver 17 for SQL Server"
```

**Remote SQL Server:**
```python
DATABASE_URL = "mssql+pyodbc://sa:YourPassword123!@192.168.1.100/SchoolERP?driver=ODBC Driver 17 for SQL Server"
```

**With Specific Port:**
```python
DATABASE_URL = "mssql+pyodbc://sa:YourPassword123!@localhost,1433/SchoolERP?driver=ODBC Driver 17 for SQL Server"
```

---

## Running the Application

### Step 1: Install Python Dependencies

```bash
pip install -r requirements.txt
pip install pyodbc  # Required for SQL Server
```

### Step 2: Start the API

```bash
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Step 3: Verify Connection

Access the Swagger UI:
```
http://localhost:8000/docs
```

---

## Troubleshooting

### Connection Issues

**Error: "ODBC Driver 17 for SQL Server not found"**
- Solution: Install ODBC Driver 17 from Microsoft's website
- Verify installation: Check ODBC Data Source Administrator

**Error: "Login failed for user 'sa'"**
- Solution: Verify SQL Server credentials in `.env`
- Check SQL Server is running: `net start MSSQLSERVER`

**Error: "Named Pipes Provider, error: 40"**
- Solution: SQL Server service may not be running
- Start service: `net start MSSQLSERVER` (on Windows)

### Performance Issues

If experiencing slow queries:

1. Update `.env` to set `DEBUG=False` for production
2. Create indexes on frequently queried columns (already included in setup script)
3. Configure connection pooling (configured in `database.py`)

---

## Database Maintenance

### Backup Database

```sql
BACKUP DATABASE SchoolERP 
TO DISK = 'C:\Backup\SchoolERP_backup.bak'
WITH FORMAT, MEDIANAME = 'SchoolERP_Backup';
```

### Restore Database

```sql
RESTORE DATABASE SchoolERP 
FROM DISK = 'C:\Backup\SchoolERP_backup.bak'
WITH REPLACE;
```

### Check Database Integrity

```sql
USE SchoolERP;
DBCC CHECKDB (SchoolERP);
```

---

## Security Recommendations

⚠️ **For Production Deployment:**

1. **Change SA Password:** Use a strong, unique password
2. **Disable SA Login:** Create database-specific user accounts
3. **Enable SQL Server Authentication:** Use SQL login with limited privileges
4. **Use Environment Variables:** Store passwords in secure environment variables, not in code
5. **SSL/TLS Encryption:** Enable encryption between application and SQL Server
6. **Network Security:** Restrict SQL Server port access (default 1433)

### Create Application User (Recommended)

```sql
-- Create a limited-privilege user for the application
USE master;
CREATE LOGIN AppUser WITH PASSWORD = 'ComplexPassword123!';

USE SchoolERP;
CREATE USER AppUser FOR LOGIN AppUser;

-- Grant necessary permissions
ALTER ROLE db_datawriter ADD MEMBER AppUser;
ALTER ROLE db_datareader ADD MEMBER AppUser;
```

Update `.env`:
```env
DB_USER=AppUser
DB_PASSWORD=ComplexPassword123!
```

---

## Migration from SQLite

If migrating from SQLite to SQL Server:

1. Run the `sql_server_setup.sql` script to create new tables
2. Update `.env` with SQL Server credentials
3. Restart the application - SQLAlchemy will not attempt to override existing tables
4. Data migration can be done using SQL Migration tools or custom scripts

---

## Additional Resources

- [Microsoft SQL Server Documentation](https://docs.microsoft.com/en-us/sql/sql-server/)
- [ODBC Driver for SQL Server](https://docs.microsoft.com/en-us/sql/connect/odbc/microsoft-odbc-driver-for-sql-server)
- [SQLAlchemy SQL Server Documentation](https://docs.sqlalchemy.org/en/14/dialects/mssql.html)
- [PyODBC Documentation](https://github.com/mkleehammer/pyodbc/wiki)

---

## Support Commands

### Check SQL Server Status (Windows)
```powershell
Get-Service MSSQLSERVER
```

### Start SQL Server Service (Windows)
```powershell
Start-Service MSSQLSERVER
```

### Test Connection (Command Line)
```bash
# Using sqlcmd
sqlcmd -S localhost -U sa -P "YourPassword123!" -Q "SELECT @@VERSION"
```

---

**Setup Date:** March 11, 2026  
**API Version:** 1.0.0  
**Database Version:** SQL Server 2016+
