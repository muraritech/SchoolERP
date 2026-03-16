"""Check all UNIQUE constraints on students table."""

from config import settings
import pyodbc

def check_constraints():
    """List all unique constraints on students table."""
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
            
            # Get all unique constraints on students table
            cursor.execute("""
                SELECT 
                    ac.name AS constraint_name,
                    c.name AS column_name,
                    i.type_desc
                FROM sys.indexes i
                JOIN sys.index_columns ic ON i.object_id = ic.object_id AND i.index_id = ic.index_id
                JOIN sys.columns c ON ic.object_id = c.object_id AND ic.column_id = c.column_id
                JOIN sys.objects o ON i.object_id = o.object_id
                LEFT JOIN sys.key_constraints ac ON i.name = ac.name
                WHERE o.name = 'students' 
                  AND (i.is_unique = 1 OR i.type_desc LIKE '%UNIQUE%')
                ORDER BY i.name
            """)
            
            rows = cursor.fetchall()
            print("\\nAll UNIQUE constraints on students table:")
            print("-" * 80)
            for row in rows:
                print(f"Constraint: {row[0]:<40} Column: {row[1]:<20} Type: {row[2]}")
            
    except Exception as e:
        print(f"✗ Error: {e}")
        import traceback
        traceback.print_exc()


if __name__ == "__main__":
    check_constraints()
