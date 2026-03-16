#!/usr/bin/env python3
"""
Fix student table schema - make roll_number nullable
"""

import pyodbc
from config import settings

def fix_schema():
    """Fix the students table schema."""
    print("=" * 60)
    print("Fixing Student Table Schema")
    print("=" * 60)
    
    conn_str = (
        f"Driver={{ODBC Driver 17 for SQL Server}};"
        f"Server={settings.DB_SERVER};"
        f"Database={settings.DB_NAME};"
        f"UID={settings.DB_USER};"
        f"PWD={settings.DB_PASSWORD};"
    )
    
    try:
        conn = pyodbc.connect(conn_str)
        cursor = conn.cursor()
        
        # Check current NULL constraint
        cursor.execute("""
            SELECT IS_NULLABLE 
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_NAME = 'students' AND COLUMN_NAME = 'roll_number'
        """)
        result = cursor.fetchone()
        
        if result:
            is_nullable = result[0]
            print(f"Current roll_number nullable: {is_nullable}")
            
            if is_nullable == 'NO':
                # Drop all constraints related to this column and recreate
                print("[*] Altering roll_number to allow NULL values...")
                
                cursor.execute("""
                    ALTER TABLE students
                    ALTER COLUMN roll_number VARCHAR(20) NULL
                """)
                conn.commit()
                print("[OK] roll_number column updated to allow NULL")
            else:
                print("[OK] roll_number already allows NULL")
        
        cursor.close()
        conn.close()
        
    except Exception as e:
        print(f"[ERROR] {e}")
        return False
    
    print("=" * 60)
    return True

if __name__ == "__main__":
    fix_schema()
