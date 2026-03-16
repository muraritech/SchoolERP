"""Fix the UNIQUE constraint on roll_number column in students table."""

from config import settings
import pyodbc

def fix_unique_constraint():
    """Remove the unique constraint from roll_number column."""
    try:
        connection_string = (
            f"Driver={{ODBC Driver 17 for SQL Server}};"
            f"Server={settings.DB_SERVER};"
            f"Database={settings.DB_NAME};"
            f"Uid={settings.DB_USER};"
            f"Pwd={settings.DB_PASSWORD};"
        )
        
        with pyodbc.connect(connection_string) as conn:
            cursor = conn.cursor()
            
            # Drop the specific unique constraint on roll_number
            constraint_name = "UQ__students__819178F78477BEB2"
            print(f"Dropping UNIQUE constraint: {constraint_name}")
            
            drop_sql = f"ALTER TABLE students DROP CONSTRAINT {constraint_name}"
            print(f"Executing: {drop_sql}")
            cursor.execute(drop_sql)
            conn.commit()
            print("✓ UNIQUE constraint removed successfully!")
                
    except Exception as e:
        print(f"✗ Error: {e}")
        import traceback
        traceback.print_exc()


if __name__ == "__main__":
    fix_unique_constraint()
