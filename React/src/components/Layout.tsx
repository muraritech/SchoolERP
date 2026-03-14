import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import logoImg from '../assets/logo.jpg';

interface LayoutProps {
  children: React.ReactNode;
}

interface MenuItem {
  path: string;
  label: string;
  icon: string;
  roles: string[];
  subItems?: MenuItem[];
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [expandedMenus, setExpandedMenus] = useState<string[]>(['students', 'settings', 'examination', 'attendance']); // Expanded by default

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const toggleMenu = (menuLabel: string) => {
    setExpandedMenus(prev => 
      prev.includes(menuLabel) 
        ? prev.filter(m => m !== menuLabel)
        : [...prev, menuLabel]
    );
  };

  const getRoleName = (): string => {
    const roleMap: Record<string, string> = {
      'super_admin': 'Super Admin',
      'admin': 'Admin',
      'teacher': 'Teacher',
      'student': 'Student',
      'parent': 'Parent',
    };
    const role = (user as any)?.role || '';
    return roleMap[role] || role || 'User';
  };

  const menuItems: MenuItem[] = [
    { path: '/dashboard', label: 'Dashboard', icon: '📊', roles: ['super_admin', 'admin', 'teacher', 'student', 'parent'] },
    { 
      path: '', 
      label: 'Students', 
      icon: '🎓', 
      roles: ['super_admin', 'admin', 'teacher'],
      subItems: [
        { path: '/students', label: 'Student List', icon: '📋', roles: ['super_admin', 'admin', 'teacher'] },
        { path: '/students/performance-report', label: 'Performance Report', icon: '📄', roles: ['super_admin', 'admin', 'teacher'] },
      ]
    },
    { 
      path: '', 
      label: 'Attendance', 
      icon: '✅', 
      roles: ['super_admin', 'admin', 'teacher'],
      subItems: [
        { path: '/attendance/summary', label: 'Attendance Summary', icon: '📊', roles: ['super_admin', 'admin', 'teacher'] },
        { path: '/attendance/devices', label: 'Devices', icon: '📱', roles: ['super_admin', 'admin'] },
        { path: '/attendance/sms', label: 'SMS Settings', icon: '💬', roles: ['super_admin', 'admin'] },
      ]
    },
    { 
      path: '', 
      label: 'Examination', 
      icon: '📝', 
      roles: ['super_admin', 'admin', 'teacher'],
      subItems: [
        { path: '/examination/subjects', label: 'Subjects', icon: '📚', roles: ['super_admin', 'admin', 'teacher'] },
        { path: '/examination/academic-year', label: 'Academic Year', icon: '📅', roles: ['super_admin', 'admin'] },
        { path: '/examination/manage-exams', label: 'Manage Exams', icon: '📋', roles: ['super_admin', 'admin'] },
        { path: '/examination/map-exams', label: 'Map Exams', icon: '📌', roles: ['super_admin', 'admin'] },
        { path: '/examination/marks-entry', label: 'Marks Entry', icon: '✏️', roles: ['super_admin', 'admin', 'teacher'] },
        { path: '/examination/results', label: 'Results', icon: '📊', roles: ['super_admin', 'admin', 'teacher'] },
      ]
    },
    { 
      path: '', 
      label: 'Settings', 
      icon: '⚙️', 
      roles: ['super_admin', 'admin'],
      subItems: [
        { path: '/settings/classes', label: 'Classes & Sections', icon: '🏫', roles: ['super_admin', 'admin'] },
        { path: '/settings/grades', label: 'Grades', icon: '🎯', roles: ['super_admin', 'admin'] },
      ]
    },
  ];

  const userRole = (user as any)?.role || '';
  const filteredMenuItems = menuItems.filter(item => item.roles.includes(userRole));

  const isPathActive = (path: string) => {
    if (!path) return false;
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  const isMenuActive = (item: MenuItem) => {
    if (item.path) return isPathActive(item.path);
    if (item.subItems) {
      return item.subItems.some(sub => isPathActive(sub.path));
    }
    return false;
  };

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'w-64' : 'w-16'} bg-indigo-900 text-white transition-all duration-300 flex flex-col`}>
        {/* Logo */}
        <div className="p-4 border-b border-indigo-700">
          <div className="flex items-center justify-between">
            {sidebarOpen && (
              <h1 className="text-lg font-bold">KRISHNAVENI</h1>
            )}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="text-white hover:text-indigo-300 p-1"
            >
              {sidebarOpen ? '◀' : '▶'}
            </button>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4">
          {filteredMenuItems.map((item) => (
            <div key={item.label}>
              {item.subItems ? (
                // Menu with sub-items (expandable)
                <>
                  <button
                    onClick={() => toggleMenu(item.label.toLowerCase())}
                    className={`w-full flex items-center justify-between px-4 py-3 text-sm transition-colors duration-200 ${
                      isMenuActive(item)
                        ? 'bg-indigo-800 text-white'
                        : 'text-indigo-200 hover:bg-indigo-800 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center">
                      <span className="text-lg">{item.icon}</span>
                      {sidebarOpen && <span className="ml-3">{item.label}</span>}
                    </div>
                    {sidebarOpen && (
                      <span className="text-xs">
                        {expandedMenus.includes(item.label.toLowerCase()) ? '▼' : '▶'}
                      </span>
                    )}
                  </button>
                  {sidebarOpen && expandedMenus.includes(item.label.toLowerCase()) && (
                    <div className="bg-indigo-950">
                      {item.subItems
                        .filter(sub => sub.roles.includes(userRole))
                        .map((subItem) => (
                          <Link
                            key={subItem.path}
                            to={subItem.path}
                            className={`flex items-center pl-10 pr-4 py-2.5 text-sm transition-colors duration-200 ${
                              isPathActive(subItem.path)
                                ? 'bg-indigo-700 text-white border-r-4 border-yellow-400'
                                : 'text-indigo-300 hover:bg-indigo-800 hover:text-white'
                            }`}
                          >
                            <span className="text-base">{subItem.icon}</span>
                            <span className="ml-3">{subItem.label}</span>
                          </Link>
                        ))}
                    </div>
                  )}
                </>
              ) : (
                // Regular menu item
                <Link
                  to={item.path}
                  className={`flex items-center px-4 py-3 text-sm transition-colors duration-200 ${
                    isPathActive(item.path)
                      ? 'bg-indigo-800 text-white border-r-4 border-yellow-400'
                      : 'text-indigo-200 hover:bg-indigo-800 hover:text-white'
                  }`}
                >
                  <span className="text-lg">{item.icon}</span>
                  {sidebarOpen && <span className="ml-3">{item.label}</span>}
                </Link>
              )}
            </div>
          ))}
        </nav>

        {/* User Info */}
        <div className="p-4 border-t border-indigo-700">
          {sidebarOpen && (
            <div className="mb-3">
              <p className="text-sm font-medium truncate">{user?.email || 'User'}</p>
              <p className="text-xs text-indigo-300">{getRoleName()}</p>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center px-3 py-2 text-sm bg-indigo-700 hover:bg-indigo-600 rounded transition-colors duration-200"
          >
            {sidebarOpen ? 'Logout' : '🚪'}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="bg-white shadow-sm border-b border-gray-200">
          <div className="flex items-center justify-between px-6 py-3">
            <div className="flex items-center gap-3">
              <img src={logoImg} alt="Logo" className="h-10 w-10 object-contain" />
              <h2 className="text-lg font-semibold text-gray-800">
                KRISHNAVENI TALENT HIGH SCHOOL
              </h2>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-600">
                Welcome, <strong>{user?.full_name || user?.email || 'User'}</strong>
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                {getRoleName()}
              </span>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
