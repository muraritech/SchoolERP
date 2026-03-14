from database import engine
from sqlalchemy import text

with engine.connect() as conn:
    # Add sms_sent
    try:
        conn.execute(text("ALTER TABLE attendance_logs ADD sms_sent BIT DEFAULT 0 NOT NULL"))
        conn.commit()
        print("Added sms_sent column")
    except Exception as e:
        if "already" in str(e).lower() or "duplicate" in str(e).lower() or "Column names" in str(e):
            print("sms_sent column already exists")
        else:
            print(f"sms_sent error: {e}")
    # Add whatsapp_sent
    try:
        conn.execute(text("ALTER TABLE attendance_logs ADD whatsapp_sent BIT DEFAULT 0 NOT NULL"))
        conn.commit()
        print("Added whatsapp_sent column")
    except Exception as e:
        if "already" in str(e).lower() or "duplicate" in str(e).lower() or "Column names" in str(e):
            print("whatsapp_sent column already exists")
        else:
            print(f"whatsapp_sent error: {e}")
print("Migration complete")
