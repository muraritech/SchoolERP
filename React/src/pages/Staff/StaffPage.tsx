import React, { useEffect, useState, useCallback } from 'react';
import staffService, { StaffMember, StaffCreateRequest } from '../../services/staffService';
import departmentService, { Department } from '../../services/departmentService';
import {
  FiPlus, FiEdit2, FiTrash2, FiSearch, FiX, FiUser, FiPhone,
  FiMail, FiCalendar, FiMapPin, FiChevronDown, FiAlertTriangle,
} from 'react-icons/fi';
import { FaIdBadge, FaUserTie, FaUsers, FaBuilding } from 'react-icons/fa';

type TabType = 'list' | 'add';

const emptyForm: StaffCreateRequest = {
  first_name: '',
  last_name: '',
  father_name: '',
  gender: 'Male',
  date_of_birth: '',
  mobile: '',
  email: '',
  aadhar_number: '',
  address: '',
  qualification: '',
  designation: '',
  department_id: undefined,
  date_of_joining: '',
  salary: undefined,
  rfid: '',
  employee_id: '',
};

const StaffPage: React.FC = () => {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeTab, setActiveTab] = useState<TabType>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDeptId, setFilterDeptId] = useState<number | undefined>(undefined);
  const [formData, setFormData] = useState<StaffCreateRequest>({ ...emptyForm });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [permDeleteConfirm, setPermDeleteConfirm] = useState<number | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [staffData, deptData] = await Promise.all([
        staffService.list({ department_id: filterDeptId, include_inactive: true }),
        departmentService.list(),
      ]);
      setStaff(staffData);
      setDepartments(deptData);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [filterDeptId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const clearAlerts = () => { setError(''); setSuccess(''); };

  const handleFormChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Photo size must be less than 2MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setPhotoPreview(base64);
      handleFormChange('photo_data', base64);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.first_name.trim()) {
      setError('First name is required');
      return;
    }
    clearAlerts();
    setSubmitting(true);
    try {
      const payload = { ...formData };
      // Clean optional empty strings
      if (!payload.last_name) delete payload.last_name;
      if (!payload.rfid) delete payload.rfid;
      if (!payload.employee_id) delete payload.employee_id;
      if (!payload.email) delete payload.email;
      if (!payload.date_of_birth) delete payload.date_of_birth;
      if (!payload.date_of_joining) delete payload.date_of_joining;
      if (!payload.department_id) delete payload.department_id;
      if (!payload.salary) delete payload.salary;

      if (editingId) {
        await staffService.update(editingId, payload);
        setSuccess('Staff member updated successfully');
      } else {
        await staffService.create(payload);
        setSuccess('Staff member added successfully');
      }
      resetForm();
      setActiveTab('list');
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
    setTimeout(() => setSuccess(''), 4000);
  };

  const resetForm = () => {
    setFormData({ ...emptyForm });
    setEditingId(null);
    setPhotoPreview(null);
  };

  const handleEdit = (s: StaffMember) => {
    setFormData({
      first_name: s.first_name,
      last_name: s.last_name || '',
      father_name: s.father_name || '',
      gender: s.gender || 'Male',
      date_of_birth: s.date_of_birth || '',
      mobile: s.mobile || '',
      email: s.email || '',
      aadhar_number: s.aadhar_number || '',
      address: s.address || '',
      qualification: s.qualification || '',
      designation: s.designation || '',
      department_id: s.department_id || undefined,
      date_of_joining: s.date_of_joining || '',
      salary: s.salary || undefined,
      rfid: s.rfid || '',
      employee_id: s.employee_id || '',
    });
    setEditingId(s.id);
    setPhotoPreview(s.photo_data || null);
    setActiveTab('add');
    clearAlerts();
  };

  const handleDelete = async (id: number) => {
    try {
      await staffService.delete(id);
      setSuccess('Staff member deactivated');
      setDeleteConfirm(null);
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Delete failed');
    }
    setTimeout(() => setSuccess(''), 3000);
  };

  const handlePermanentDelete = async (id: number) => {
    try {
      await staffService.permanentDelete(id);
      setSuccess('Staff member permanently deleted');
      setPermDeleteConfirm(null);
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Delete failed');
    }
    setTimeout(() => setSuccess(''), 3000);
  };

  const filtered = staff.filter(s => {
    const q = searchTerm.toLowerCase();
    if (!q) return true;
    return (
      s.first_name.toLowerCase().includes(q) ||
      (s.last_name || '').toLowerCase().includes(q) ||
      (s.rfid || '').toLowerCase().includes(q) ||
      (s.mobile || '').includes(q) ||
      (s.employee_id || '').toLowerCase().includes(q) ||
      (s.department_name || '').toLowerCase().includes(q)
    );
  });

  const deptName = (id?: number | null) => departments.find(d => d.id === id)?.name || '—';

  // ─── Stats Cards ─────────────────────────────
  const totalStaff = staff.filter(s => s.is_active).length;
  const totalMale = staff.filter(s => s.is_active && s.gender === 'Male').length;
  const totalFemale = staff.filter(s => s.is_active && s.gender === 'Female').length;

  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto">
      {/* Page Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
            <FaUserTie className="text-indigo-600" />
            Staff Management
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Manage teaching &amp; non-teaching staff
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { setActiveTab('list'); resetForm(); }}
            className={`px-4 py-2 text-sm rounded-lg font-medium transition-colors ${
              activeTab === 'list'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'
            }`}
          >
            <FaUsers className="inline mr-1.5 -mt-0.5" /> Staff List
          </button>
          <button
            onClick={() => { setActiveTab('add'); resetForm(); }}
            className={`px-4 py-2 text-sm rounded-lg font-medium transition-colors ${
              activeTab === 'add'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'
            }`}
          >
            <FiPlus className="inline mr-1.5 -mt-0.5" /> Add Staff
          </button>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="mb-4 bg-red-50 dark:bg-red-900/30 border-l-4 border-red-500 p-3 rounded flex justify-between items-center">
          <span className="text-red-700 dark:text-red-300 text-sm">{error}</span>
          <button onClick={() => setError('')}><FiX size={16} className="text-red-500" /></button>
        </div>
      )}
      {success && (
        <div className="mb-4 bg-emerald-50 dark:bg-emerald-900/30 border-l-4 border-emerald-500 p-3 rounded">
          <span className="text-emerald-700 dark:text-emerald-300 text-sm">{success}</span>
        </div>
      )}

      {/* ═══════ STAFF LIST TAB ═══════ */}
      {activeTab === 'list' && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl p-4 text-white shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-indigo-100 text-xs font-medium uppercase tracking-wide">Total Staff</p>
                  <p className="text-3xl font-bold mt-1">{totalStaff}</p>
                </div>
                <div className="bg-white/20 rounded-xl p-3"><FaUsers size={24} /></div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-4 text-white shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-blue-100 text-xs font-medium uppercase tracking-wide">Male</p>
                  <p className="text-3xl font-bold mt-1">{totalMale}</p>
                </div>
                <div className="bg-white/20 rounded-xl p-3"><FiUser size={24} /></div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-pink-500 to-pink-600 rounded-xl p-4 text-white shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-pink-100 text-xs font-medium uppercase tracking-wide">Female</p>
                  <p className="text-3xl font-bold mt-1">{totalFemale}</p>
                </div>
                <div className="bg-white/20 rounded-xl p-3"><FiUser size={24} /></div>
              </div>
            </div>
          </div>

          {/* Filters & List Card */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative">
                  <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search name, RFID, mobile..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="pl-10 pr-4 py-2 w-64 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
                <div className="relative">
                  <select
                    value={filterDeptId || ''}
                    onChange={e => setFilterDeptId(e.target.value ? Number(e.target.value) : undefined)}
                    className="pl-3 pr-8 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 appearance-none"
                  >
                    <option value="">All Departments</option>
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                  <FiChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
                </div>
              </div>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {filtered.length} staff member{filtered.length !== 1 ? 's' : ''}
              </span>
            </div>

            <div className="overflow-x-auto">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                </div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                  <FaUserTie className="mx-auto text-4xl mb-3 opacity-30" />
                  <p>{searchTerm || filterDeptId ? 'No matching staff found' : 'No staff yet. Add a staff member to get started!'}</p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-700/50 text-left">
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300 w-12">#</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300">RFID</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300">Department</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300">Name</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300">Father Name</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300">Gender</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300">Mobile</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300 text-center">Status</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {filtered.map((s, i) => (
                      <tr key={s.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                        <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{i + 1}</td>
                        <td className="px-4 py-3 text-gray-700 dark:text-gray-300 font-mono text-xs">
                          {s.rfid || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-xs font-medium">
                            <FaBuilding size={10} /> {s.department_name || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">
                          {s.first_name} {s.last_name || ''}
                        </td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{s.father_name || '—'}</td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{s.gender || '—'}</td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{s.mobile || '—'}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                            s.is_active
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400'
                              : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400'
                          }`}>
                            {s.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleEdit(s)}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
                              title="Edit"
                            >
                              <FiEdit2 size={15} />
                            </button>

                            {deleteConfirm === s.id ? (
                              <div className="flex gap-1">
                                <button onClick={() => handleDelete(s.id)} className="px-2 py-1 text-xs bg-orange-500 text-white rounded hover:bg-orange-600">Yes</button>
                                <button onClick={() => setDeleteConfirm(null)} className="px-2 py-1 text-xs bg-gray-300 dark:bg-gray-600 text-gray-700 dark:text-white rounded">No</button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setDeleteConfirm(s.id)}
                                className="p-1.5 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/30 rounded-lg transition-colors"
                                title="Deactivate"
                              >
                                <FiTrash2 size={15} />
                              </button>
                            )}

                            {permDeleteConfirm === s.id ? (
                              <div className="flex gap-1">
                                <button onClick={() => handlePermanentDelete(s.id)} className="px-2 py-1 text-xs bg-red-600 text-white rounded hover:bg-red-700">Confirm</button>
                                <button onClick={() => setPermDeleteConfirm(null)} className="px-2 py-1 text-xs bg-gray-300 dark:bg-gray-600 text-gray-700 dark:text-white rounded">No</button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setPermDeleteConfirm(s.id)}
                                className="px-2 py-0.5 text-xs bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400 rounded hover:bg-red-200 font-medium"
                                title="Permanently delete"
                              >
                                Permanent
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}

      {/* ═══════ ADD / EDIT STAFF TAB ═══════ */}
      {activeTab === 'add' && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white flex items-center gap-2">
              <FaIdBadge className="text-indigo-600" />
              {editingId ? 'Edit Staff Member' : 'Add New Staff Member'}
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="p-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* ── Left Column: Personal Info ── */}
              <div className="lg:col-span-2 space-y-6">
                {/* Row 1: Names */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      First Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.first_name}
                      onChange={e => handleFormChange('first_name', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Last Name</label>
                    <input
                      type="text"
                      value={formData.last_name || ''}
                      onChange={e => handleFormChange('last_name', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Father's Name</label>
                    <input
                      type="text"
                      value={formData.father_name || ''}
                      onChange={e => handleFormChange('father_name', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                </div>

                {/* Row 2: Department, Designation, Gender */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Department</label>
                    <div className="relative">
                      <select
                        value={formData.department_id || ''}
                        onChange={e => handleFormChange('department_id', e.target.value ? Number(e.target.value) : undefined)}
                        className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 appearance-none"
                      >
                        <option value="">— Select Department —</option>
                        {departments.map(d => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                      <FiChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Designation</label>
                    <input
                      type="text"
                      value={formData.designation || ''}
                      onChange={e => handleFormChange('designation', e.target.value)}
                      placeholder="e.g., Teacher, HOD"
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Gender</label>
                    <div className="flex gap-4 mt-2">
                      {['Male', 'Female', 'Other'].map(g => (
                        <label key={g} className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="radio"
                            name="gender"
                            value={g}
                            checked={formData.gender === g}
                            onChange={e => handleFormChange('gender', e.target.value)}
                            className="text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="text-sm text-gray-700 dark:text-gray-300">{g}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Row 3: Mobile, Email, Aadhar */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      <FiPhone className="inline -mt-0.5 mr-1" size={13} />Mobile
                    </label>
                    <input
                      type="text"
                      value={formData.mobile || ''}
                      onChange={e => handleFormChange('mobile', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      <FiMail className="inline -mt-0.5 mr-1" size={13} />Email
                    </label>
                    <input
                      type="email"
                      value={formData.email || ''}
                      onChange={e => handleFormChange('email', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Aadhar Number</label>
                    <input
                      type="text"
                      value={formData.aadhar_number || ''}
                      onChange={e => handleFormChange('aadhar_number', e.target.value)}
                      maxLength={12}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                </div>

                {/* Row 4: DOB, DOJ, Qualification */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      <FiCalendar className="inline -mt-0.5 mr-1" size={13} />Date of Birth
                    </label>
                    <input
                      type="date"
                      value={formData.date_of_birth || ''}
                      onChange={e => handleFormChange('date_of_birth', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      <FiCalendar className="inline -mt-0.5 mr-1" size={13} />Date of Joining
                    </label>
                    <input
                      type="date"
                      value={formData.date_of_joining || ''}
                      onChange={e => handleFormChange('date_of_joining', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Qualification</label>
                    <input
                      type="text"
                      value={formData.qualification || ''}
                      onChange={e => handleFormChange('qualification', e.target.value)}
                      placeholder="e.g., M.Ed, B.Tech"
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                </div>

                {/* Row 5: RFID, Employee ID, Salary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">RFID</label>
                    <input
                      type="text"
                      value={formData.rfid || ''}
                      onChange={e => handleFormChange('rfid', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Employee ID</label>
                    <input
                      type="text"
                      value={formData.employee_id || ''}
                      onChange={e => handleFormChange('employee_id', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Salary (₹)</label>
                    <input
                      type="number"
                      value={formData.salary || ''}
                      onChange={e => handleFormChange('salary', e.target.value ? Number(e.target.value) : undefined)}
                      min={0}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                </div>

                {/* Row 6: Address */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    <FiMapPin className="inline -mt-0.5 mr-1" size={13} />Address
                  </label>
                  <textarea
                    value={formData.address || ''}
                    onChange={e => handleFormChange('address', e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
                  />
                </div>
              </div>

              {/* ── Right Column: Photo ── */}
              <div className="space-y-4">
                <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-5 border border-gray-200 dark:border-gray-600">
                  <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Staff Photo</h3>
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-32 h-32 rounded-xl bg-gray-200 dark:bg-gray-600 overflow-hidden flex items-center justify-center border-2 border-dashed border-gray-300 dark:border-gray-500">
                      {photoPreview ? (
                        <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <FiUser size={40} className="text-gray-400 dark:text-gray-500" />
                      )}
                    </div>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg text-xs font-medium hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors">
                      <FiPlus size={14} /> Upload Photo
                      <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
                    </label>
                    <p className="text-xs text-gray-400">Max 2MB, JPG/PNG</p>
                    {photoPreview && (
                      <button
                        type="button"
                        onClick={() => { setPhotoPreview(null); handleFormChange('photo_data', undefined); }}
                        className="text-xs text-red-500 hover:text-red-700"
                      >
                        Remove Photo
                      </button>
                    )}
                  </div>
                </div>

                {/* Quick Info Card */}
                {editingId && (
                  <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 border border-amber-200 dark:border-amber-800">
                    <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                      <FiAlertTriangle size={16} />
                      <span className="text-sm font-medium">Editing Mode</span>
                    </div>
                    <p className="text-xs text-amber-600 dark:text-amber-500 mt-1">
                      You are editing an existing staff record. Changes will be saved when you click "Update".
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-8 pt-5 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => { setActiveTab('list'); resetForm(); }}
                className="px-5 py-2.5 text-sm border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 text-sm bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting
                  ? 'Saving...'
                  : editingId
                    ? 'Update Staff'
                    : 'Add Staff'
                }
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default StaffPage;
