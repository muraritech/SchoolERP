// API Base URL Configuration
// You can configure different URLs for different environments

// Development URL - Update with your local IP address
// For Android Emulator, use http://10.0.2.2:8000
const DEV_API_URL = 'http://10.0.2.2:8000';

// Production URL - Update with your production server URL
const PROD_API_URL = 'https://api.schoolerp.com';

// Staging URL (optional)
const STAGING_API_URL = 'https://staging-api.schoolerp.com';

// Environment detection
// You can override by setting process.env.REACT_APP_ENV to 'development', 'staging', or 'production'
const getApiBaseUrl = (): string => {
  // Check for custom environment variable
  const customEnv = process.env.REACT_APP_ENV;
  
  if (customEnv === 'production') {
    return PROD_API_URL;
  } else if (customEnv === 'staging') {
    return STAGING_API_URL;
  } else if (customEnv === 'development') {
    return DEV_API_URL;
  }
  
  // Default: Use __DEV__ flag (true in development, false in production builds)
  return __DEV__ ? DEV_API_URL : PROD_API_URL;
};

export const API_BASE_URL = getApiBaseUrl();

// API Endpoints
export const API_ENDPOINTS = {
  // Authentication
  LOGIN: '/api/auth/login',
  REGISTER: '/api/auth/register',
  USERS: '/api/auth/users',
  ROLES: '/api/auth/roles',
  
  // Students
  STUDENTS: '/api/students',
  STUDENT_DETAIL: (id: number) => `/api/students/${id}`,
  
  // Classes
  CLASS_NAMES: '/api/class-names',
  SECTIONS: '/api/sections',
  CLASS_SECTIONS: '/api/class-sections',
  
  // Attendance
  ATTENDANCE: '/api/attendance',
  ATTENDANCE_SUMMARY: '/api/attendance/summary',
  ATTENDANCE_DEVICE: '/api/attendance/device',
  
  // Subjects
  SUBJECTS: '/api/subjects',
  
  // Exams & Results
  EXAM_TYPES: '/api/exam-types',
  EXAMS: '/api/exams',
  MARKS_ENTRY: '/api/marks-entry',
  RESULTS: '/api/results',
  
  // Fees
  FEE_STRUCTURE: '/api/fees/structure',
  FEE_PAYMENT: '/api/fees/payment',
  FEE_SUMMARY: '/api/fees/summary',
  
  // Staff
  DEPARTMENTS: '/api/departments',
  STAFF: '/api/staff',
  STAFF_ATTENDANCE: '/api/staff-attendance',
  STAFF_SALARY: '/api/staff-salary',
  
  // Dashboard
  DASHBOARD: '/api/dashboard',
  
  // Academic
  ACADEMIC_YEARS: '/api/academic-years',
  ACADEMIC_CALENDAR: '/api/academic-calendar',
  
  // Reports
  REPORTS_ANNUAL: '/api/reports/annual',
  REPORTS_PERFORMANCE: '/api/reports/performance',
  
  // Settings
  SCHOOL_SETTINGS: '/api/school-settings',
  ROLE_ACCESS: '/api/role-access',
};

// App Configuration
export const APP_CONFIG = {
  APP_NAME: 'School ERP',
  VERSION: '1.0.0',
  TOKEN_KEY: 'access_token',
  USER_KEY: 'user_data',
  MENU_ACCESS_KEY: 'menu_access',
  DEMO_TOKEN_KEY: 'demo_access_token',
};

// Offline demo credentials used when API is unreachable
export const OFFLINE_DEMO_CREDENTIALS = {
  EMAIL: 'admin@school.com',
  PASSWORD: '123456',
  ROLE: 'admin',
};

// Role Constants
export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  TEACHER: 'teacher',
  STUDENT: 'student',
  PARENT: 'parent',
};

// Colors
export const COLORS = {
  primary: '#6366f1',
  secondary: '#8b5cf6',
  success: '#10b981',
  warning: '#f59e0b',
  error: '#ef4444',
  info: '#3b82f6',
  background: '#f9fafb',
  surface: '#ffffff',
  text: '#1f2937',
  textSecondary: '#6b7280',
  border: '#e5e7eb',
};
