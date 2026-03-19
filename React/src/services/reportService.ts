import api from './api';

export interface ExamTypeSummary {
  id: number;
  name: string;
}

export interface ClassSectionOption {
  id: number;
  class_name: string;
  section_name: string;
  display: string;
}

export interface AnnualReportConfig {
  exam_types: ExamTypeSummary[];
  class_sections: ClassSectionOption[];
}

export interface StudentOption {
  id: number;
  name: string;
  admission_number: string;
}

export interface LevelConfig {
  level_name: string;
  exam_type_ids: number[];
  weightage_pct: number;
}

export interface AnnualReportRequest {
  academic_year_id: number;
  class_section_id: number;
  student_id?: number | null;
  levels: LevelConfig[];
}

export interface AnnualReportLevelRow {
  level_name: string;
  exam_names: string[];
  average_value: number | null;
  grade: string | null;
  grade_point: number | null;
  weightage_pct: number;
}

export interface AnnualReportStudent {
  student_id: number;
  student_name: string;
  admission_number: string;
  father_name: string;
  photo_thumbnail: string | null;
  photo_data: string | null;
  class_name: string;
  section_name: string;
  levels: AnnualReportLevelRow[];
  total_average: number | null;
  total_grade: string | null;
  total_grade_point: number | null;
  cg: string | null;
  cgpa: number | null;
  attendance_working_days: number;
  attendance_present_days: number;
  attendance_percentage: number;
  remarks: string;
}

export interface GradeScaleItem {
  grade: string;
  range: string;
  points: number;
  min_pct: number;
  max_pct: number;
}

export interface AnnualReportResponse {
  academic_year: string | null;
  class_name: string;
  section_name: string;
  grade_scale: GradeScaleItem[];
  students: AnnualReportStudent[];
}

const reportService = {
  getAnnualReportConfig: async (academicYearId: number): Promise<AnnualReportConfig> => {
    const response = await api.get<AnnualReportConfig>(`/reports/annual-report/config?academic_year_id=${academicYearId}`);
    return response.data;
  },

  getStudentsForReport: async (classSectionId: number): Promise<StudentOption[]> => {
    const response = await api.get<StudentOption[]>(`/reports/annual-report/students?class_section_id=${classSectionId}`);
    return response.data;
  },

  generateAnnualReport: async (data: AnnualReportRequest): Promise<AnnualReportResponse> => {
    const response = await api.post<AnnualReportResponse>('/reports/annual-report/generate', data);
    return response.data;
  },
};

export default reportService;
