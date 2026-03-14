"""Run photo column migration on the students table."""
import pyodbc

conn = pyodbc.connect(
    'DRIVER={ODBC Driver 17 for SQL Server};SERVER=VAARADHI007;DATABASE=SchoolERP;UID=sa;PWD=p@ssw0rd123!'
)
cursor = conn.cursor()

# Check and add photo_data
cursor.execute(
    "SELECT COUNT(*) FROM sys.columns WHERE Name = 'photo_data' AND Object_ID = Object_ID('students')"
)
if cursor.fetchone()[0] == 0:
    cursor.execute('ALTER TABLE students ADD photo_data NVARCHAR(MAX) NULL')
    print('Added photo_data column')
else:
    print('photo_data column already exists')

# Check and add photo_thumbnail
cursor.execute(
    "SELECT COUNT(*) FROM sys.columns WHERE Name = 'photo_thumbnail' AND Object_ID = Object_ID('students')"
)
if cursor.fetchone()[0] == 0:
    cursor.execute('ALTER TABLE students ADD photo_thumbnail NVARCHAR(MAX) NULL')
    print('Added photo_thumbnail column')
else:
    print('photo_thumbnail column already exists')

conn.commit()
conn.close()
print('Migration complete!')
