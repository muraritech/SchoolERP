"""Add database indexes for dashboard performance."""
import pyodbc

conn = pyodbc.connect(
    'DRIVER={ODBC Driver 17 for SQL Server};SERVER=VAARADHI007;DATABASE=SchoolERP;UID=sa;PWD=p@ssw0rd123!'
)
cursor = conn.cursor()

indexes = [
    ("IX_attendance_logs_date", "attendance_logs", "attendance_date"),
    ("IX_attendance_logs_date_status", "attendance_logs", "attendance_date, status"),
    ("IX_attendance_logs_student_date", "attendance_logs", "student_id, attendance_date"),
    ("IX_students_is_active", "students", "is_active"),
    ("IX_students_active_class", "students", "is_active, class_id"),
    ("IX_students_created_at", "students", "created_at DESC"),
]

for idx_name, table, columns in indexes:
    try:
        cursor.execute(f"""
            IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = '{idx_name}' AND object_id = OBJECT_ID('{table}'))
            CREATE NONCLUSTERED INDEX [{idx_name}] ON [{table}] ({columns})
        """)
        print(f"Created index {idx_name}")
    except Exception as e:
        print(f"Skipped {idx_name}: {e}")

conn.commit()
conn.close()
print("Index creation complete!")
