#!/usr/bin/env python
"""
SQL Server Connection Verification Script
Tests connectivity and verifies database setup
Usage: python verify_database.py
"""

import os
import sys
from pathlib import Path
from typing import Tuple

# Add project root to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from config import settings
import pyodbc
from sqlalchemy import create_engine, inspect, text


def verify_odbc_drivers() -> bool:
    """Verify ODBC drivers are installed."""
    print("\n📋 Checking ODBC Drivers:")
    print("-" * 60)
    
    try:
        drivers = pyodbc.drivers()
        print(f"   ✅ Total drivers found: {len(drivers)}")
        
        mssql_drivers = [d for d in drivers if 'SQL Server' in d or 'ODBC' in d]
        print(f"   Relevant drivers:")
        for driver in mssql_drivers:
            print(f"      • {driver}")
        
        if any('17' in d for d in mssql_drivers):
            print("   ✅ ODBC Driver 17 found (Recommended)")
            return True
        elif any('13' in d for d in mssql_drivers):
            print("   ⚠️  Only ODBC Driver 13 found (Consider upgrading to 17)")
            return True
        else:
            print("   ❌ No ODBC Drivers for SQL Server found!")
            print("      Download from: https://docs.microsoft.com/sql/connect/odbc/download-odbc-driver-for-sql-server")
            return False
    except Exception as e:
        print(f"   ❌ Error checking drivers: {e}")
        return False


def verify_connection() -> Tuple[bool, str]:
    """Verify SQL Server connection."""
    print("\n🔌 Testing SQL Server Connection:")
    print("-" * 60)
    
    print(f"   Server: {settings.DB_SERVER}")
    print(f"   User: {settings.DB_USER}")
    print(f"   Driver: {settings.DB_DRIVER}")
    
    try:
        connection_string = (
            f"DRIVER={settings.DB_DRIVER};"
            f"SERVER={settings.DB_SERVER};"
            f"UID={settings.DB_USER};"
            f"PWD={settings.DB_PASSWORD};"
        )
        
        conn = pyodbc.connect(connection_string, timeout=10)
        cursor = conn.cursor()
        
        # Get server version
        cursor.execute("SELECT @@VERSION")
        version = cursor.fetchone()[0]
        print(f"   ✅ Connection successful!")
        print(f"      SQL Server Version: {version.split('-')[0]}")
        
        conn.close()
        return True, "Connection successful"
        
    except pyodbc.Error as e:
        error_msg = str(e)
        print(f"   ❌ Connection failed!")
        print(f"      Error: {error_msg}")
        
        # Provide helpful suggestions
        if "Login failed" in error_msg:
            print(f"      💡 Tip: Check your username and password")
        elif "not found" in error_msg or "server not found" in error_msg:
            print(f"      💡 Tip: Check server address and network connectivity")
        elif "ODBC" in error_msg or "Driver" in error_msg:
            print(f"      💡 Tip: Make sure ODBC Driver 17 for SQL Server is installed")
        
        return False, error_msg


def verify_database_exists() -> bool:
    """Verify SchoolERP database exists."""
    print("\n🗄️  Checking Database:")
    print("-" * 60)
    
    print(f"   Database: {settings.DB_NAME}")
    
    try:
        engine = create_engine(settings.DATABASE_URL, connect_args={"timeout": 10})
        
        with engine.connect() as conn:
            inspector = inspect(engine)
            tables = inspector.get_table_names()
            
            if tables:
                print(f"   ✅ Database '{settings.DB_NAME}' exists!")
                return True
            else:
                print(f"   ⚠️  Database exists but no tables found")
                print(f"      Run: python setup_database.py")
                return False
                
    except Exception as e:
        error_msg = str(e)
        if "Cannot open database" in error_msg:
            print(f"   ❌ Database '{settings.DB_NAME}' does not exist!")
            print(f"      Run: python setup_database.py")
            return False
        else:
            print(f"   ❌ Error: {error_msg}")
            return False


def verify_tables() -> bool:
    """Verify all required tables exist."""
    print("\n📊 Checking Database Tables:")
    print("-" * 60)
    
    required_tables = [
        'roles', 'users', 'subjects', 'teachers', 'teacher_subjects',
        'classes', 'parents', 'students', 'fees', 'attendance', 'exams'
    ]
    
    try:
        engine = create_engine(settings.DATABASE_URL, connect_args={"timeout": 10})
        inspector = inspect(engine)
        existing_tables = inspector.get_table_names()
        
        print(f"   Found {len(existing_tables)} tables:")
        
        missing_tables = []
        for table in required_tables:
            if table in existing_tables:
                print(f"      ✅ {table}")
            else:
                print(f"      ❌ {table} (MISSING)")
                missing_tables.append(table)
        
        if missing_tables:
            print(f"\n   ⚠️  {len(missing_tables)} required tables are missing!")
            print(f"      Run: python setup_database.py")
            return False
        else:
            print(f"\n   ✅ All required tables exist!")
            return True
            
    except Exception as e:
        print(f"   ❌ Error checking tables: {e}")
        return False


def verify_sample_operations() -> bool:
    """Verify basic database operations work."""
    print("\n⚙️  Testing Basic Operations:")
    print("-" * 60)
    
    try:
        engine = create_engine(settings.DATABASE_URL, connect_args={"timeout": 10})
        
        with engine.connect() as conn:
            # Test SELECT
            result = conn.execute(text("SELECT COUNT(*) FROM roles"))
            role_count = result.scalar()
            print(f"   ✅ SELECT operation: Found {role_count} roles")
            
            # Test database configuration
            result = conn.execute(text("SELECT @@SERVERNAME"))
            server = result.scalar()
            print(f"   ✅ Server name: {server}")
            
            # Test database name
            result = conn.execute(text("SELECT DB_NAME()"))
            db_name = result.scalar()
            print(f"   ✅ Current database: {db_name}")
            
            return True
            
    except Exception as e:
        print(f"   ❌ Operation failed: {e}")
        return False


def main():
    """Run all verification checks."""
    print("=" * 70)
    print("🔍 SQL Server Database Verification")
    print("=" * 70)
    print(f"   Configuration file: .env")
    print(f"   API Version: 1.0.0")
    print(f"   Database: SchoolERP")
    
    results = []
    
    # Run checks
    results.append(("ODBC Drivers", verify_odbc_drivers()))
    
    conn_ok, msg = verify_connection()
    results.append(("Connection", conn_ok))
    
    if conn_ok:
        results.append(("Database Exists", verify_database_exists()))
        results.append(("All Tables Found", verify_tables()))
        results.append(("Sample Operations", verify_sample_operations()))
    
    # Print summary
    print("\n" + "=" * 70)
    print("📋 Verification Summary:")
    print("=" * 70)
    
    passed = sum(1 for _, result in results if result)
    total = len(results)
    
    for check_name, result in results:
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"   {status}: {check_name}")
    
    print(f"\n   Result: {passed}/{total} checks passed")
    
    if passed == total:
        print("\n✅ All verification checks passed!")
        print("   Run: python -m uvicorn main:app --reload")
        return True
    else:
        print("\n❌ Some checks failed. Please see above for details.")
        return False


if __name__ == "__main__":
    try:
        success = main()
        sys.exit(0 if success else 1)
    except KeyboardInterrupt:
        print("\n⚠️  Verification cancelled by user")
        sys.exit(1)
    except Exception as e:
        print(f"\n❌ Unexpected error: {e}")
        sys.exit(1)
