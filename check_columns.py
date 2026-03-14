from database import SessionLocal
from models import AttendanceLog
from sqlalchemy import inspect, text

db = SessionLocal()
cols = [c.key for c in inspect(AttendanceLog).mapper.columns]
print("AttendanceLog columns:", cols)

try:
    result = db.execute(text("SELECT TOP 1 sms_sent, whatsapp_sent FROM attendance_logs")).fetchone()
    print("DB sample row:", result)
except Exception as e:
    print("DB query error:", e)
db.close()
