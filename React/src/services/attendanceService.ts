import api from './api';

export interface Attendance {
  id: number;
  student_id: number;
  class_id: number;
  attendance_date: string;
  status: string;
  remarks?: string;
  created_at: string;
  updated_at: string;
}

export interface AttendanceCreateRequest {
  student_id: number;
  class_id: number;
  attendance_date: string;
  status: string;
  remarks?: string;
}

export interface AttendanceDashboard {
  attendance_date: string;
  total_students: number;
  present: number;
  absent: number;
  leave: number;
  attendance_percentage: number;
}

const attendanceService = {
  listAttendance: async (): Promise<Attendance[]> => {
    const response = await api.get<Attendance[]>('/attendance/');
    return response.data;
  },

  getAttendance: async (attendanceId: number): Promise<Attendance> => {
    const response = await api.get<Attendance>(`/attendance/${attendanceId}`);
    return response.data;
  },

  markAttendance: async (data: AttendanceCreateRequest): Promise<Attendance> => {
    const response = await api.post<Attendance>('/attendance/', data);
    return response.data;
  },

  updateAttendance: async (attendanceId: number, data: { status?: string; remarks?: string }): Promise<Attendance> => {
    const response = await api.put<Attendance>(`/attendance/${attendanceId}`, data);
    return response.data;
  },

  getDashboard: async (date: string): Promise<AttendanceDashboard> => {
    const response = await api.get<AttendanceDashboard>('/attendance/dashboard/daily', {
      params: { attendance_date: date },
    });
    return response.data;
  },
};

export default attendanceService;
