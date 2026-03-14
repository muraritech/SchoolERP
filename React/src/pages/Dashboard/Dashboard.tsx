import React, { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import studentService from '../../services/studentService';

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [studentCount, setStudentCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const getRoleName = (): string => {
    const roleMap: Record<string, string> = {
      'super_admin': 'Super Admin',
      'admin': 'Admin',
      'teacher': 'Teacher',
      'student': 'Student',
      'parent': 'Parent',
    };
    return roleMap[(user as any)?.role || ''] || 'User';
  };

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Get student count from API
        try {
          const studentData = await studentService.getStudents({ page: 1, page_size: 1 });
          setStudentCount(studentData.total);
        } catch {
          setStudentCount(0);
        }
      } catch {
        // Silently handle errors
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-1">
          Welcome back! Here&apos;s an overview of your school management system.
        </p>
      </div>

      {/* Role Badge */}
      <div className="mb-6">
        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-indigo-100 text-indigo-800">
          Logged in as: {getRoleName()}
        </span>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0 p-3 bg-blue-100 rounded-lg">
              <span className="text-2xl">🎓</span>
            </div>
            <div className="ml-4">
              <p className="text-sm text-gray-500">Total Students</p>
              <p className="text-2xl font-bold text-gray-900">{studentCount}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <a
            href="/students"
            className="flex items-center p-4 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
          >
            <span className="text-2xl mr-3">🎓</span>
            <div>
              <p className="font-medium text-gray-900">Manage Students</p>
              <p className="text-sm text-gray-500">View and manage student records</p>
            </div>
          </a>
          <a
            href="/examination/marks-entry"
            className="flex items-center p-4 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
          >
            <span className="text-2xl mr-3">✏️</span>
            <div>
              <p className="font-medium text-gray-900">Marks Entry</p>
              <p className="text-sm text-gray-500">Enter student marks</p>
            </div>
          </a>
          <a
            href="/examination/manage-exams"
            className="flex items-center p-4 bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors"
          >
            <span className="text-2xl mr-3">📝</span>
            <div>
              <p className="font-medium text-gray-900">Manage Exams</p>
              <p className="text-sm text-gray-500">Create and manage exams</p>
            </div>
          </a>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
