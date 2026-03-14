import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login/Login';
import Dashboard from './pages/Dashboard/Dashboard';
import Students from './pages/Students/Students';
import Fees from './pages/Fees/Fees';
import Exams from './pages/Exams/Exams';
import Subjects from './pages/Subjects/Subjects';
import Teachers from './pages/Teachers/Teachers';
import AttendancePage from './pages/Attendance/Attendance';
import Users from './pages/Users/Users';
import Unauthorized from './pages/Unauthorized/Unauthorized';
import Classes from './pages/Classes/Classes';
import ClassNames from './pages/ClassNames/ClassNames';
import Sections from './pages/Sections/Sections';
import ClassSections from './pages/ClassSections/ClassSections';
import PerformanceReport from './pages/PerformanceReport/PerformanceReport';
import Grades from './pages/Grades/Grades';
import AcademicYearPage from './pages/AcademicYear/AcademicYear';
import ManageExams from './pages/ManageExams/ManageExams';
import MapExams from './pages/MapExams/MapExams';
import MarksEntry from './pages/MarksEntry/MarksEntry';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Layout>{children}</Layout>;
};

const AppRoutes = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <Routes>
      {/* Public Routes */}
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />}
      />
      <Route path="/unauthorized" element={<Unauthorized />} />

      {/* Protected Routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/students"
        element={
          <ProtectedRoute>
            <Students />
          </ProtectedRoute>
        }
      />
      <Route
        path="/students/performance-report"
        element={
          <ProtectedRoute>
            <PerformanceReport />
          </ProtectedRoute>
        }
      />
      <Route
        path="/fees"
        element={
          <ProtectedRoute>
            <Fees />
          </ProtectedRoute>
        }
      />
      <Route
        path="/exams"
        element={
          <ProtectedRoute>
            <Exams />
          </ProtectedRoute>
        }
      />
      <Route
        path="/subjects"
        element={
          <ProtectedRoute>
            <Subjects />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teachers"
        element={
          <ProtectedRoute>
            <Teachers />
          </ProtectedRoute>
        }
      />
      <Route
        path="/attendance"
        element={
          <ProtectedRoute>
            <AttendancePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/users"
        element={
          <ProtectedRoute>
            <Users />
          </ProtectedRoute>
        }
      />
      <Route
        path="/classes"
        element={
          <ProtectedRoute>
            <Classes />
          </ProtectedRoute>
        }
      />
      <Route
        path="/class-names"
        element={
          <ProtectedRoute>
            <ClassNames />
          </ProtectedRoute>
        }
      />
      <Route
        path="/sections"
        element={
          <ProtectedRoute>
            <Sections />
          </ProtectedRoute>
        }
      />
      <Route
        path="/class-sections"
        element={
          <ProtectedRoute>
            <ClassSections />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <Navigate to="/settings/classes" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings/classes"
        element={
          <ProtectedRoute>
            <ClassSections />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings/subjects"
        element={
          <ProtectedRoute>
            <Subjects />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings/grades"
        element={
          <ProtectedRoute>
            <Grades />
          </ProtectedRoute>
        }
      />
      <Route
        path="/examination/subjects"
        element={
          <ProtectedRoute>
            <Subjects />
          </ProtectedRoute>
        }
      />
      <Route
        path="/examination/academic-year"
        element={
          <ProtectedRoute>
            <AcademicYearPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/examination/manage-exams"
        element={
          <ProtectedRoute>
            <ManageExams />
          </ProtectedRoute>
        }
      />
      <Route
        path="/examination/map-exams"
        element={
          <ProtectedRoute>
            <MapExams />
          </ProtectedRoute>
        }
      />
      <Route
        path="/examination/marks-entry"
        element={
          <ProtectedRoute>
            <MarksEntry />
          </ProtectedRoute>
        }
      />

      {/* Default redirect */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};

function App() {
  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
}

export default App;
