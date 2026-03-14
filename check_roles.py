import pyodbc

server = "VAARADHI007"
database = "SchoolERP"
username = "sa"
password = "p@ssw0rd123!"
driver = "ODBC Driver 17 for SQL Server"

try:
    conn = pyodbc.connect(f'DRIVER={{{driver}}};SERVER={server};DATABASE={database};UID={username};PWD={password}')
    cursor = conn.cursor()
    
    # Check roles
    cursor.execute("SELECT id, name FROM roles ORDER BY id")
    rows = cursor.fetchall()
    
    if rows:
        print("Available roles in database:")
        for row in rows:
            print(f"  ID: {row[0]}, Name: {row[1]}")
    else:
        print("No roles found! Inserting default roles...")
        
        # Insert default roles
        default_roles = [
            ('super_admin', 'Super Administrator'),
            ('admin', 'Administrator'),
            ('teacher', 'Teacher'),
            ('student', 'Student'),
            ('parent', 'Parent/Guardian')
        ]
        
        for name, desc in default_roles:
            cursor.execute(
                "INSERT INTO roles (name, description, is_active, created_at, updated_at) VALUES (?, ?, 1, GETDATE(), GETDATE())",
                (name, desc)
            )
        
        conn.commit()
        print("Default roles inserted successfully!")
        
        # Show inserted roles
        cursor.execute("SELECT id, name FROM roles ORDER BY id")
        rows = cursor.fetchall()
        print("\nInserted roles:")
        for row in rows:
            print(f"  ID: {row[0]}, Name: {row[1]}")
    
    conn.close()
except Exception as e:
    print(f"Error: {e}")
