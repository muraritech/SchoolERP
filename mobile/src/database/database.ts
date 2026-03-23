import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabase('schoolerp.db');

// Initialize database with schema
export const initDatabase = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.transaction(
      (tx) => {
        // Users table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY,
            email TEXT NOT NULL,
            username TEXT NOT NULL,
            full_name TEXT NOT NULL,
            role_id INTEGER NOT NULL,
            role TEXT NOT NULL,
            is_active INTEGER DEFAULT 1,
            created_at TEXT,
            updated_at TEXT
          );`
        );

        // Students table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS students (
            id INTEGER PRIMARY KEY,
            first_name TEXT NOT NULL,
            middle_name TEXT,
            last_name TEXT NOT NULL,
            date_of_birth TEXT NOT NULL,
            gender TEXT NOT NULL,
            blood_group TEXT,
            admission_number TEXT NOT NULL,
            admission_date TEXT NOT NULL,
            class_section_id INTEGER,
            parent_id INTEGER,
            is_active INTEGER DEFAULT 1,
            photo_url TEXT,
            synced INTEGER DEFAULT 1
          );`
        );

        // Class Names table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS class_names (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            display_order INTEGER,
            is_active INTEGER DEFAULT 1
          );`
        );

        // Sections table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS sections (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            display_order INTEGER,
            is_active INTEGER DEFAULT 1
          );`
        );

        // Class Sections table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS class_sections (
            id INTEGER PRIMARY KEY,
            class_name_id INTEGER,
            section_id INTEGER,
            academic_year_id INTEGER,
            class_teacher_id INTEGER,
            capacity INTEGER,
            is_active INTEGER DEFAULT 1
          );`
        );

        // Attendance table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS attendance (
            id INTEGER PRIMARY KEY,
            student_id INTEGER NOT NULL,
            class_section_id INTEGER NOT NULL,
            attendance_date TEXT NOT NULL,
            status TEXT NOT NULL,
            remarks TEXT,
            synced INTEGER DEFAULT 1,
            FOREIGN KEY(student_id) REFERENCES students(id)
          );`
        );

        // Subjects table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS subjects (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            code TEXT NOT NULL,
            description TEXT,
            is_active INTEGER DEFAULT 1
          );`
        );

        // Exam Types table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS exam_types (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT,
            weightage REAL NOT NULL,
            is_active INTEGER DEFAULT 1
          );`
        );

        // Exams table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS exams (
            id INTEGER PRIMARY KEY,
            exam_type_id INTEGER NOT NULL,
            class_section_id INTEGER NOT NULL,
            subject_id INTEGER NOT NULL,
            exam_date TEXT NOT NULL,
            total_marks REAL NOT NULL,
            passing_marks REAL NOT NULL,
            FOREIGN KEY(exam_type_id) REFERENCES exam_types(id),
            FOREIGN KEY(subject_id) REFERENCES subjects(id),
            FOREIGN KEY(class_section_id) REFERENCES class_sections(id)
          );`
        );

        // Marks Entry table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS marks_entry (
            id INTEGER PRIMARY KEY,
            exam_id INTEGER NOT NULL,
            student_id INTEGER NOT NULL,
            marks_obtained REAL NOT NULL,
            is_absent INTEGER DEFAULT 0,
            remarks TEXT,
            synced INTEGER DEFAULT 1,
            FOREIGN KEY(exam_id) REFERENCES exams(id),
            FOREIGN KEY(student_id) REFERENCES students(id)
          );`
        );

        // Fee Structure table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS fee_structure (
            id INTEGER PRIMARY KEY,
            class_section_id INTEGER NOT NULL,
            fee_type TEXT NOT NULL,
            amount REAL NOT NULL,
            due_date TEXT,
            academic_year_id INTEGER NOT NULL,
            is_active INTEGER DEFAULT 1
          );`
        );

        // Fee Payment table
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS fee_payments (
            id INTEGER PRIMARY KEY,
            student_id INTEGER NOT NULL,
            fee_structure_id INTEGER NOT NULL,
            amount_paid REAL NOT NULL,
            payment_date TEXT NOT NULL,
            payment_mode TEXT NOT NULL,
            transaction_id TEXT,
            remarks TEXT,
            synced INTEGER DEFAULT 1,
            FOREIGN KEY(student_id) REFERENCES students(id),
            FOREIGN KEY(fee_structure_id) REFERENCES fee_structure(id)
          );`
        );

        // Dashboard Stats table (cached)
        tx.executeSql(
          `CREATE TABLE IF NOT EXISTS dashboard_stats (
            id INTEGER PRIMARY KEY DEFAULT 1,
            total_students INTEGER DEFAULT 0,
            total_teachers INTEGER DEFAULT 0,
            total_classes INTEGER DEFAULT 0,
            present_today INTEGER DEFAULT 0,
            absent_today INTEGER DEFAULT 0,
            pending_fees REAL DEFAULT 0,
            last_updated TEXT
          );`
        );

        // Insert default dashboard stats row
        tx.executeSql(
          `INSERT OR IGNORE INTO dashboard_stats (id) VALUES (1);`
        );

        console.log('Database initialized successfully');
      },
      (error) => {
        console.error('Database initialization error:', error);
        reject(error);
      },
      () => {
        resolve();
      }
    );
  });
};

// Database operations helper
export const executeQuery = <T>(
  query: string,
  params: any[] = []
): Promise<T[]> => {
  return new Promise((resolve, reject) => {
    db.transaction((tx) => {
      tx.executeSql(
        query,
        params,
        (_, { rows }) => {
          const results: T[] = [];
          for (let i = 0; i < rows.length; i++) {
            results.push(rows.item(i));
          }
          resolve(results);
        },
        (_, error) => {
          console.error('Query error:', error);
          reject(error);
          return false;
        }
      );
    });
  });
};

export const executeUpdate = (
  query: string,
  params: any[] = []
): Promise<number> => {
  return new Promise((resolve, reject) => {
    db.transaction((tx) => {
      tx.executeSql(
        query,
        params,
        (_, result) => {
          resolve(result.rowsAffected);
        },
        (_, error) => {
          console.error('Update error:', error);
          reject(error);
          return false;
        }
      );
    });
  });
};

export default db;
