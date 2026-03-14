# SQL Server Connection String Reference
# Copy and modify the appropriate connection string for your environment

# ============================================================================
# LOCAL SQL SERVER (Development)
# ============================================================================
# Default instance on localhost
DB_SERVER=localhost
DB_NAME=SchoolERP
DB_USER=sa
DB_PASSWORD=YourPassword123!
DB_DRIVER=ODBC Driver 17 for SQL Server
# Connection String: mssql+pyodbc://sa:YourPassword123!@localhost/SchoolERP?driver=ODBC Driver 17 for SQL Server


# ============================================================================
# NAMED INSTANCE (if using non-default instance)
# ============================================================================
# DB_SERVER=localhost\SQLEXPRESS
# DB_NAME=SchoolERP
# DB_USER=sa
# DB_PASSWORD=YourPassword123!
# DB_DRIVER=ODBC Driver 17 for SQL Server
# Connection String: mssql+pyodbc://sa:YourPassword123!@localhost\SQLEXPRESS/SchoolERP?driver=ODBC Driver 17 for SQL Server


# ============================================================================
# REMOTE SQL SERVER (Production)
# ============================================================================
# Remote server with IP address
# DB_SERVER=192.168.1.100
# DB_NAME=SchoolERP
# DB_USER=sa
# DB_PASSWORD=ComplexPassword123!
# DB_DRIVER=ODBC Driver 17 for SQL Server
# Connection String: mssql+pyodbc://sa:ComplexPassword123!@192.168.1.100/SchoolERP?driver=ODBC Driver 17 for SQL Server


# ============================================================================
# REMOTE SQL SERVER (By Hostname)
# ============================================================================
# Remote server by hostname/FQDN
# DB_SERVER=sqlserver.company.com
# DB_NAME=SchoolERP
# DB_USER=AppUser
# DB_PASSWORD=SecurePassword123!
# DB_DRIVER=ODBC Driver 17 for SQL Server
# Connection String: mssql+pyodbc://AppUser:SecurePassword123!@sqlserver.company.com/SchoolERP?driver=ODBC Driver 17 for SQL Server


# ============================================================================
# SQL SERVER WITH SPECIFIC PORT (Non-default)
# ============================================================================
# Note: Include port number in SERVER value
# DB_SERVER=localhost,1434
# DB_NAME=SchoolERP
# DB_USER=sa
# DB_PASSWORD=YourPassword123!
# DB_DRIVER=ODBC Driver 17 for SQL Server
# Connection String: mssql+pyodbc://sa:YourPassword123!@localhost,1434/SchoolERP?driver=ODBC Driver 17 for SQL Server


# ============================================================================
# AZURE SQL SERVER
# ============================================================================
# DB_SERVER=servername.database.windows.net
# DB_NAME=SchoolERP
# DB_USER=adminuser@servername
# DB_PASSWORD=YourComplexPassword123!
# DB_DRIVER=ODBC Driver 17 for SQL Server
# Connection String: mssql+pyodbc://adminuser@servername:YourComplexPassword123!@servername.database.windows.net/SchoolERP?driver=ODBC Driver 17 for SQL Server


# ============================================================================
# WINDOWS AUTHENTICATION (Integrated Security)
# ============================================================================
# Note: Only works on networks with Active Directory
# For Windows Auth, use this connection string directly:
# mssql+pyodbc:///?driver=ODBC Driver 17 for SQL Server;SERVER=localhost;DATABASE=SchoolERP;Trusted_Connection=yes;


# ============================================================================
# VERIFY ODBC DRIVERS
# ============================================================================
# To check available ODBC drivers on your system:
# 
# Windows (PowerShell):
#   Get-OdbcDriver -Platform 64-bit
# 
# Linux (Terminal):
#   odbcinst -q -d
# 
# Common ODBC Drivers:
#   - ODBC Driver 17 for SQL Server (Recommended)
#   - ODBC Driver 13.1 for SQL Server
#   - SQL Server Native Client 11.0 (Deprecated)


# ============================================================================
# IMPORTANT: PASSWORD SPECIAL CHARACTERS
# ============================================================================
# If your password contains special characters, URL-encode them:
# ! = %21
# @ = %40
# # = %23
# $ = %24
# % = %25
# & = %26
# 
# Example: If password is "Pass@123!", use "Pass%40123%21"
# 
# Or use the config.py approach which handles encoding automatically


# ============================================================================
# TROUBLESHOOTING GUIDE
# ============================================================================
# 
# Error: "ODBC Driver 17 for SQL Server not found"
# → Install ODBC Driver from: https://docs.microsoft.com/sql/connect/odbc/download-odbc-driver-for-sql-server
#
# Error: "Login failed for user"
# → Verify DB_USER and DB_PASSWORD
# → Check SQL Server is running
#
# Error: "Named Pipes Provider, error: 40"
# → Check DB_SERVER is correct
# → Verify SQL Server TCP/IP protocol is enabled
# → Check firewall allows SQL Server port (1433)
#
# Error: "Cannot open database"
# → Ensure database was created with setup_database.py
# → Verify DB_NAME spelling matches
#
# Connection timeout
# → Check network connectivity to SQL Server
# → Verify firewall rules
# → Increase timeout: connect_args={"timeout": 60}


# ============================================================================
# TESTING CONNECTION (T-SQL)
# ============================================================================
# 
# In SQL Server Management Studio, run:
#   SELECT @@VERSION;
#   SELECT @@SERVERNAME;
#   USE SchoolERP;
#   SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES;
#
