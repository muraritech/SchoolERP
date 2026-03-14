import api from './api';

export interface Teacher {
  id: number;
  employee_id: string;
  qualification: string;
  experience_years: number;
  specialization?: string;
  user_id: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  user?: {
    id: number;
    email: string;
    username: string;
    full_name: string;
    phone?: string;
    role_id: number;
  };
}

export interface TeacherCreateRequest {
  employee_id: string;
  qualification: string;
  experience_years?: number;
  specialization?: string;
  email: string;
  username: string;
  full_name: string;
  phone?: string;
}

export interface TeacherSubjectAssignment {
  teacher_id: number;
  subject_id: number;
  subject_name: string;
  assigned_at: string;
}

const teacherService = {
  listTeachers: async (): Promise<Teacher[]> => {
    const response = await api.get<Teacher[]>('/teachers/');
    return response.data;
  },

  getTeacher: async (teacherId: number): Promise<Teacher> => {
    const response = await api.get<Teacher>(`/teachers/${teacherId}`);
    return response.data;
  },

  createTeacher: async (data: TeacherCreateRequest): Promise<Teacher> => {
    const response = await api.post<Teacher>('/teachers/', data);
    return response.data;
  },

  updateTeacher: async (teacherId: number, data: Partial<Teacher>): Promise<Teacher> => {
    const response = await api.put<Teacher>(`/teachers/${teacherId}`, data);
    return response.data;
  },

  assignSubjects: async (teacherId: number, subjectIds: number[]): Promise<TeacherSubjectAssignment[]> => {
    const response = await api.post<TeacherSubjectAssignment[]>(`/teachers/${teacherId}/subjects`, {
      subject_ids: subjectIds,
    });
    return response.data;
  },
};

export default teacherService;
