#!/usr/bin/env python3
"""
SQL Server Authentication User Verification Script
Tests the connection with the newly created SQL user
"""

import sys
import subprocess
from pathlib import Path

try:
    import pyodbc
except ImportError:
    print("ERROR: pyodbc is not installed")
    print("Install it with: pip install pyodbc")
    sys.exit(1)

def run_sql_script():
    """Execute the SQL script to create the user"""
    script_path = Path("create_sql_user.sql")
    
    if not script_path.exists():
        print(f"ERROR: {script_path} not found")
        return False
    
    print("=" * 60)
    print("SQL Server User Creation Script")
    print("=" * 60)
    print()
    
    try:
        # Run PowerShell script if on Windows
        import platform
        if platform.system() == "Windows":
            ps_script = Path("setup_user.ps1")
            if ps_script.exists():
                print("Found PowerShell setup script. Running...")
                result = subprocess.run(
                    ["powershell", "-ExecutionPolicy", "Bypass", "-File", str(ps_script)],
                    capture_output=False
                )
                return result.returncode == 0
            else:
                print("ERROR: setup_user.ps1 not found")
                return False
        else:
            print("This script is designed for Windows with SQL Server Management Tools")
            return False
    except Exception as e:
        print(f"ERROR: {e}")
        return False

def test_connection(server, database, username, password):
    """Test the database connection"""
    print("=" * 60)
    print("Testing Database Connection")
    print("=" * 60)
    print()
    
    try:
        conn_str = (
            f"Driver={{ODBC Driver 17 for SQL Server}};"
            f"Server={server};"
            f"Database={database};"
            f"UID={username};"
            f"PWD={password};"
        )
        
        print(f"Attempting to connect to {server}/{database} as {username}...")
        connection = pyodbc.connect(conn_str)
        
        cursor = connection.cursor()
        cursor.execute("SELECT @@VERSION")
        version = cursor.fetchone()[0]
        
        print("✓ Connection successful!")
        print(f"✓ SQL Server version: {version[:50]}...")
        
        # Test query
        cursor.execute("SELECT DB_NAME()")
        db_name = cursor.fetchone()[0]
        print(f"✓ Connected to database: {db_name}")
        
        # Check user permissions
        cursor.execute("""
            SELECT CURRENT_USER
        """)
        current_user = cursor.fetchone()[0]
        print(f"✓ Current user: {current_user}")
        
        connection.close()
        return True
        
    except pyodbc.Error as e:
        print(f"✗ Connection failed: {e}")
        return False
    except Exception as e:
        print(f"✗ Error: {e}")
        return False

def main():
    """Main function"""
    print()
    print("SQL Server Authentication User Setup - Python Verification")
    print()
    
    # Configuration from config.py
    config = {
        "server": "VAARADHI007",
        "database": "SchoolERP",
        "new_user": "erp_user",
        "new_password": "p@ssw0rd123!",
    }
    
    print("Configuration:")
    print(f"  Server: {config['server']}")
    print(f"  Database: {config['database']}")
    print(f"  New User: {config['new_user']}")
    print()
    
    # Ask if user wants to create the SQL user
    response = input("Do you want to create the SQL authentication user? (y/n): ").strip().lower()
    
    if response == 'y':
        print()
        if run_sql_script():
            print()
            print("✓ SQL script executed successfully")
        else:
            print()
            print("✗ Failed to execute SQL script")
            sys.exit(1)
    
    # Test connection
    print()
    response = input("Test the connection with new credentials? (y/n): ").strip().lower()
    
    if response == 'y':
        print()
        success = test_connection(
            config["server"],
            config["database"],
            config["new_user"],
            config["new_password"]
        )
        
        if success:
            print()
            print("=" * 60)
            print("SUCCESS: Everything is configured correctly!")
            print("=" * 60)
            print()
            print("You can now update your connection strings to use:")
            print(f"  User: {config['new_user']}")
            print(f"  Password: {config['new_password']}")
        else:
            print()
            print("=" * 60)
            print("WARNING: Connection test failed")
            print("=" * 60)
            print("Make sure the SQL user was created successfully")
            sys.exit(1)

if __name__ == "__main__":
    main()
