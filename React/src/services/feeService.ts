import api from './api';

export interface Fee {
  id: number;
  student_id: number;
  amount: number;
  month: string;
  due_date: string;
  notes?: string;
  status: string;
  payment_date?: string;
  created_at: string;
  updated_at: string;
}

export interface FeeCreateRequest {
  student_id: number;
  amount: number;
  month: string;
  due_date: string;
  notes?: string;
}

export interface FeeUpdateRequest {
  status?: string;
  payment_date?: string;
  notes?: string;
}

export interface FeeDashboard {
  total_collected: number;
  total_pending: number;
  total_partially_paid: number;
  total_students: number;
  students_paid: number;
  students_pending: number;
}

const feeService = {
  listFees: async (): Promise<Fee[]> => {
    const response = await api.get<Fee[]>('/fees/');
    return response.data;
  },

  getFee: async (feeId: number): Promise<Fee> => {
    const response = await api.get<Fee>(`/fees/${feeId}`);
    return response.data;
  },

  createFee: async (data: FeeCreateRequest): Promise<Fee> => {
    const response = await api.post<Fee>('/fees/', data);
    return response.data;
  },

  updateFee: async (feeId: number, data: FeeUpdateRequest): Promise<Fee> => {
    const response = await api.put<Fee>(`/fees/${feeId}`, data);
    return response.data;
  },

  getFeesDashboard: async (): Promise<FeeDashboard> => {
    const response = await api.get<FeeDashboard>('/fees/dashboard/summary');
    return response.data;
  },
};

export default feeService;
