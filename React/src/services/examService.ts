import api from './api';

export interface Exam {
  id: number;
  student_id: number;
  subject_id: number;
  exam_name: string;
  exam_date: string;
  marks_obtained: number;
  total_marks: number;
  grade: string;
  comments?: string;
  created_at: string;
  updated_at: string;
}

export interface ExamCreateRequest {
  student_id: number;
  subject_id: number;
  exam_name: string;
  exam_date: string;
  marks_obtained: number;
  total_marks?: number;
  comments?: string;
}

export interface ExamUpdateRequest {
  marks_obtained?: number;
  grade?: string;
  comments?: string;
}

const examService = {
  listExams: async (): Promise<Exam[]> => {
    const response = await api.get<Exam[]>('/exams/');
    return response.data;
  },

  getExam: async (examId: number): Promise<Exam> => {
    const response = await api.get<Exam>(`/exams/${examId}`);
    return response.data;
  },

  createExam: async (data: ExamCreateRequest): Promise<Exam> => {
    const response = await api.post<Exam>('/exams/', data);
    return response.data;
  },

  updateExam: async (examId: number, data: ExamUpdateRequest): Promise<Exam> => {
    const response = await api.put<Exam>(`/exams/${examId}`, data);
    return response.data;
  },

  deleteExam: async (examId: number): Promise<void> => {
    await api.delete(`/exams/${examId}`);
  },
};

export default examService;
