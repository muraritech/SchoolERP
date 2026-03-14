"""Regenerate all student photo thumbnails with improved quality (64x64, quality 50)."""
import pyodbc
import base64
import io
from PIL import Image

conn = pyodbc.connect(
    'DRIVER={ODBC Driver 17 for SQL Server};SERVER=VAARADHI007;DATABASE=SchoolERP;UID=sa;PWD=p@ssw0rd123!'
)
cursor = conn.cursor()

cursor.execute("SELECT id, photo_data FROM students WHERE photo_data IS NOT NULL AND LEN(photo_data) > 0")
rows = cursor.fetchall()
print(f"Found {len(rows)} students with photos to regenerate thumbnails")

updated = 0
for row in rows:
    student_id, photo_data = row
    try:
        if ',' in photo_data:
            raw = photo_data.split(',', 1)[1]
        else:
            raw = photo_data
        img_bytes = base64.b64decode(raw)
        img = Image.open(io.BytesIO(img_bytes))
        img = img.convert('RGB')
        img.thumbnail((64, 64), Image.LANCZOS)
        buffer = io.BytesIO()
        img.save(buffer, format='JPEG', quality=50, optimize=True)
        thumb_b64 = base64.b64encode(buffer.getvalue()).decode('utf-8')
        thumbnail = f"data:image/jpeg;base64,{thumb_b64}"
        cursor.execute("UPDATE students SET photo_thumbnail = ? WHERE id = ?", thumbnail, student_id)
        updated += 1
    except Exception as e:
        print(f"  Skipped student {student_id}: {e}")

conn.commit()
conn.close()
print(f"Regenerated {updated} thumbnails successfully!")
