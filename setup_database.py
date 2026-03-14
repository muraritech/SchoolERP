#!/usr/bin/env python
"""
Database Initialization Script for SQL Server
This script creates the SchoolERP database and tables.
Usage: python setup_database.py
"""

import os
import sys
from pathlib import Path

# Add the project root to the path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from config import settings
import pyodbc
from sqlalchemy import text, create_engine
from sqlalchemy.pool import StaticPool


def read_sql_script(script_path: str) -> list[str]:
    """Read SQL script and split into individual statements."""
    with open(script_path, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Split by GO statements and filter out empty ones
    statements = [stmt.strip() for stmt in content.split('GO') if stmt.strip()]
    return statements


def create_master_connection():
    """Create connection to master database (for database creation)."""
    try:
        connection_string = (
            f"DRIVER={settings.DB_DRIVER};"
            f"SERVER={settings.DB_SERVER};"
            f"UID={settings.DB_USER};"
            f"PWD={settings.DB_PASSWORD};"
        )
        conn = pyodbc.connect(connection_string)
        conn.autocommit = True
        return conn
    except pyodbc.Error as e:
        print(f"❌ Connection Error: {e}")
        print(f"\nPlease verify your SQL Server credentials in .env file:")
        print(f"  DB_SERVER: {settings.DB_SERVER}")
        print(f"  DB_USER: {settings.DB_USER}")
        print(f"  DB_DRIVER: {settings.DB_DRIVER}")
        return None


def setup_database():
    """Main function to set up the database."""
    print("=" * 70)
    print("🚀 School Management ERP - SQL Server Database Setup")
    print("=" * 70)
    print(f"\n📝 Configuration:")
    print(f"   Server: {settings.DB_SERVER}")
    print(f"   Database: {settings.DB_NAME}")
    print(f"   User: {settings.DB_USER}")
    print(f"   Driver: {settings.DB_DRIVER}")
    print()
    
    # Step 1: Connect to master database
    print("Step 1: Connecting to SQL Server...")
    conn = create_master_connection()
    if not conn:
        print("❌ Failed to connect to SQL Server")
        return False
    print("✅ Connected to SQL Server")
    
    try:
        cursor = conn.cursor()
        
        # Step 2: Create database if not exists
        print(f"\nStep 2: Creating database '{settings.DB_NAME}'...")
        try:
            # Drop existing database if exists (optional)
            cursor.execute(f"DROP DATABASE IF EXISTS [{settings.DB_NAME}]")
            print(f"   ⚠️  Dropped existing database '{settings.DB_NAME}'")
        except Exception as e:
            print(f"   ℹ️  Info: {str(e)[:100]}")
        
        # Create database
        cursor.execute(f"CREATE DATABASE [{settings.DB_NAME}]")
        print(f"✅ Database '{settings.DB_NAME}' created successfully")
        
        conn.close()
        
        # Step 3: Connect to new database and create tables
        print(f"\nStep 3: Connecting to '{settings.DB_NAME}' database...")
        try:
            # Use SQLAlchemy to connect to the new database
            engine = create_engine(
                settings.DATABASE_URL,
                connect_args={"timeout": 30},
                isolation_level="AUTOCOMMIT",
                echo=False
            )
            
            with engine.connect() as db_conn:
                print(f"✅ Connected to '{settings.DB_NAME}' database")
                
                # Read and execute SQL script
                print(f"\nStep 4: Creating tables...")
                script_path = os.path.join(os.path.dirname(__file__), 'sql_server_setup.sql')
                
                if not os.path.exists(script_path):
                    print(f"❌ SQL script not found: {script_path}")
                    return False
                
                sql_statements = read_sql_script(script_path)
                
                for i, statement in enumerate(sql_statements, 1):
                    if statement.strip():
                        try:
                            db_conn.execute(text(statement))
                            print(f"   ✅ Statement {i} executed")
                        except Exception as e:
                            error_msg = str(e)
                            if "already exists" in error_msg or "Violation" in error_msg:
                                print(f"   ℹ️  Statement {i}: {error_msg.split(chr(10))[0][:60]}")
                            else:
                                print(f"   ⚠️  Statement {i}: {error_msg.split(chr(10))[0][:60]}")
                
                db_conn.commit()
        
        except Exception as e:
            print(f"❌ Error creating tables: {e}")
            return False
        
        print("\n✅ Database setup completed successfully!")
        print("=" * 70)
        print("\n📌 Next Steps:")
        print("   1. Start the API: python -m uvicorn main:app --reload")
        print("   2. Access Swagger UI: http://localhost:8000/docs")
        print("   3. Check ReDoc: http://localhost:8000/redoc")
        print("\n")
        return True
        
    except Exception as e:
        print(f"❌ Error during setup: {e}")
        return False
    
    finally:
        if conn:
            conn.close()


if __name__ == "__main__":
    try:
        success = setup_database()
        sys.exit(0 if success else 1)
    except KeyboardInterrupt:
        print("\n\n⚠️  Setup cancelled by user")
        sys.exit(1)
    except Exception as e:
        print(f"\n❌ Unexpected error: {e}")
        sys.exit(1)
