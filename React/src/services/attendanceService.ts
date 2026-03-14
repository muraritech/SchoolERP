import api from './api';

export interface AttendanceLog {
  id: number;
  student_id: number;
  student_name?: string;
  admission_number?: string;
  class_name?: string;
  section_name?: string;
  device_id?: number;
  device_name?: string;
  rfid_scanned?: string;
  attendance_date: string;
  check_in_time?: string;
  check_out_time?: string;
  status: string;
  is_manual_entry: boolean;
  remarks?: string;
  created_at: string;
}

export interface AttendanceCreate {
  student_id: number;
  attendance_date: string;
  status?: string;
  device_id?: number;
  rfid_scanned?: string;
  check_in_time?: string;
  is_manual_entry?: boolean;
  remarks?: string;
}

export interface AttendanceUpdate {
  status?: string;
  check_in_time?: string;
  check_out_time?: string;
  remarks?: string;
}

export interface RFIDScanRequest {
  device_id: number;
  rfid_id: string;
  scan_time?: string;
}

export interface RFIDScanResponse {
  success: boolean;
  message: string;
  student_id?: number;
  student_name?: string;
  attendance_id?: number;
  status?: string;
}

export interface DailyAttendanceRecord {
  student_id: number;
  student_name: string;
  admission_number: string;
  rfid_id?: string;
  class_name?: string;
  section_name?: string;
  parent_phone?: string;
  attendance_date: string;
  check_in_time?: string;
  check_out_time?: string;
  status: string;
  device_name?: string;
  is_manual_entry: boolean;
  attendance_id?: number;
}

export interface StudentAttendanceSummary {
  student_id: number;
  student_name: string;
  admission_number: string;
  class_name?: string;
  section_name?: string;
  total_days: number;
  present_days: number;
  absent_days: number;
  late_days: number;
  attendance_percentage: number;
}

export interface AttendanceFilters {
  attendance_date?: string;
  class_name?: string;
  section_name?: string;
  status_filter?: string;
}

export interface AttendanceReportFilters {
  from_date: string;
  to_date: string;
  class_name?: string;
  section_name?: string;
}

const attendanceService = {
  // Process RFID scan
  processScan: async (data: RFIDScanRequest): Promise<RFIDScanResponse> => {
    const response = await api.post('/attendance/scan', data);
    return response.data;
  },

  // Create manual attendance entry
  createManualAttendance: async (data: AttendanceCreate): Promise<AttendanceLog> => {
    const response = await api.post('/attendance/manual', data);
    return response.data;
  },

  // Get daily attendance
  getDailyAttendance: async (filters: AttendanceFilters): Promise<DailyAttendanceRecord[]> => {
    const response = await api.get('/attendance/daily', { params: filters });
    return response.data;
  },

  // Get attendance report
  getAttendanceReport: async (filters: AttendanceReportFilters): Promise<StudentAttendanceSummary[]> => {
    const response = await api.get('/attendance/report', { params: filters });
    return response.data;
  },

  // Update attendance record
  updateAttendance: async (id: number, data: AttendanceUpdate): Promise<AttendanceLog> => {
    const response = await api.put(`/attendance/${id}`, data);
    return response.data;
  },

  // Delete attendance record
  deleteAttendance: async (id: number): Promise<void> => {
    await api.delete(`/attendance/${id}`);
  },

  // Mark bulk absent
  markBulkAbsent: async (
    attendance_date?: string,
    class_name?: string,
    section_name?: string,
    send_sms?: boolean
  ): Promise<{message: string; absent_count: number; sms_sent: number; date: string}> => {
    const params: Record<string, any> = {};
    if (attendance_date) params.attendance_date = attendance_date;
    if (class_name) params.class_name = class_name;
    if (section_name) params.section_name = section_name;
    if (send_sms) params.send_sms = send_sms;
    
    const response = await api.post('/attendance/mark-bulk-absent', null, { params });
    return response.data;
  },

  // Get live attendance (recent entries)
  getLiveAttendance: async (limit?: number): Promise<AttendanceLog[]> => {
    const params = limit ? { limit } : {};
    const response = await api.get('/attendance/live', { params });
    return response.data;
  },
};

export default attendanceService;
