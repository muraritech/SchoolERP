import api from './api';

export interface ClassSectionBrief {
  id: number;
  class_name: string;
  section_name: string;
}

export interface SubjectBrief {
  id: number;
  name: string;
  code: string;
}

export interface StaffMember {
  id: number;
  rfid?: string | null;
  employee_id?: string | null;
  first_name: string;
  last_name?: string | null;
  father_name?: string | null;
  gender?: string | null;
  date_of_birth?: string | null;
  mobile?: string | null;
  email?: string | null;
  aadhar_number?: string | null;
  address?: string | null;
  qualification?: string | null;
  designation?: string | null;
  department_id?: number | null;
  department_name?: string | null;
  date_of_joining?: string | null;
  salary?: number | null;
  photo_data?: string | null;
  is_active: boolean;
  class_sections: ClassSectionBrief[];
  subjects: SubjectBrief[];
  class_section_ids: number[];
  subject_ids: number[];
  created_at: string;
  updated_at: string;
}

export interface StaffCreateRequest {
  first_name: string;
  last_name?: string;
  father_name?: string;
  gender?: string;
  date_of_birth?: string;
  mobile?: string;
  email?: string;
  aadhar_number?: string;
  address?: string;
  qualification?: string;
  designation?: string;
  department_id?: number;
  date_of_joining?: string;
  salary?: number;
  rfid?: string;
  employee_id?: string;
  photo_data?: string;
  class_section_ids?: number[];
  subject_ids?: number[];
}

export type StaffUpdateRequest = Partial<StaffCreateRequest> & { is_active?: boolean };

export interface StaffAttendanceRecord {
  staff_id: number;
  staff_name: string;
  employee_id?: string | null;
  rfid?: string | null;
  department_name?: string | null;
  attendance_date: string;
  check_in_time?: string | null;
  check_out_time?: string | null;
  status: string;
  is_manual_entry: boolean;
  remarks?: string | null;
  attendance_id?: number | null;
}

export interface StaffAttendanceDailyResponse {
  data: StaffAttendanceRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  summary: {
    present: number;
    absent: number;
    late: number;
    not_marked: number;
    percentage: number;
  };
}

export interface StaffAttendanceDay {
  date: string;
  status: string;
  check_in_time?: string | null;
  check_out_time?: string | null;
  is_manual_entry: boolean;
  remarks?: string | null;
  attendance_id?: number | null;
}

export interface StaffAttendanceMonthlyTotals {
  present_days: number;
  absent_days: number;
  late_days: number;
  half_day_days: number;
  leave_days: number;
  not_marked_days: number;
  attendance_percentage: number;
  salary: number;
  deduction: number;
  net_salary: number;
}

export interface StaffAttendanceMonthlyRow {
  staff_id: number;
  staff_name: string;
  employee_id?: string | null;
  department_name?: string | null;
  days: StaffAttendanceDay[];
  totals: StaffAttendanceMonthlyTotals;
}

export interface StaffAttendanceMonthlyResponse {
  data: StaffAttendanceMonthlyRow[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  summary: {
    present_days: number;
    absent_days: number;
    late_days: number;
    half_day_days: number;
    leave_days: number;
    not_marked_days: number;
    average_attendance: number;
    days_in_month: number;
    month: string;
  };
}

export interface StaffAttendanceManualRequest {
  staff_id: number;
  attendance_date: string;
  status: 'present' | 'absent' | 'late' | 'half_day' | 'leave';
  check_in_time?: string;
  check_out_time?: string;
  remarks?: string;
  update_existing?: boolean;
}

export interface StaffRFIDScanRequest {
  rfid_id: string;
  scan_time?: string;
}

export interface StaffRFIDScanResponse {
  success: boolean;
  message: string;
  staff_id?: number;
  staff_name?: string;
  attendance_id?: number;
  status?: string;
}

const staffService = {
  list: async (params?: {
    department_id?: number;
    search?: string;
    include_inactive?: boolean;
  }): Promise<StaffMember[]> => {
    const res = await api.get<StaffMember[]>('/staff/', { params });
    return res.data;
  },

  get: async (id: number): Promise<StaffMember> => {
    const res = await api.get<StaffMember>(`/staff/${id}`);
    return res.data;
  },

  create: async (data: StaffCreateRequest): Promise<StaffMember> => {
    const res = await api.post<StaffMember>('/staff/', data);
    return res.data;
  },

  update: async (id: number, data: StaffUpdateRequest): Promise<StaffMember> => {
    const res = await api.put<StaffMember>(`/staff/${id}`, data);
    return res.data;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/staff/${id}`);
  },

  permanentDelete: async (id: number): Promise<void> => {
    await api.delete(`/staff/${id}/permanent`);
  },

  getDailyAttendance: async (params: {
    attendance_date?: string;
    status_filter?: string;
    search?: string;
    page?: number;
    page_size?: number;
  }): Promise<StaffAttendanceDailyResponse> => {
    const res = await api.get<StaffAttendanceDailyResponse>('/staff/attendance/daily', { params });
    return res.data;
  },

  markAttendance: async (data: StaffAttendanceManualRequest): Promise<{ message: string; attendance_id: number; staff_id: number; status: string }> => {
    const res = await api.post('/staff/attendance/manual', data);
    return res.data;
  },

  getMonthlyAttendance: async (params: {
    month?: string;
    status_filter?: string;
    search?: string;
    page?: number;
    page_size?: number;
  }): Promise<StaffAttendanceMonthlyResponse> => {
    const res = await api.get<StaffAttendanceMonthlyResponse>('/staff/attendance/monthly', { params });
    return res.data;
  },

  processRFIDScan: async (data: StaffRFIDScanRequest): Promise<StaffRFIDScanResponse> => {
    const res = await api.post<StaffRFIDScanResponse>('/staff/attendance/scan', data);
    return res.data;
  },
};

export default staffService;
