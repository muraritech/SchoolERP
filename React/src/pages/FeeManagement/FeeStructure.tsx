import React, { useEffect, useState } from 'react';
import feeService, { FeeStructure } from '../../services/feeService';
import academicYearService, { AcademicYear } from '../../services/academicYearService';
import classNameService, { ClassName } from '../../services/classNameService';

const FeeStructurePage: React.FC = () => {
  const [structures, setStructures] = useState<FeeStructure[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [classNames, setClassNames] = useState<ClassName[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Filters
  const [filterAYId, setFilterAYId] = useState<number | null>(null);
  const [filterClassId, setFilterClassId] = useState<number | null>(null);

  // Form
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    academic_year_id: 0,
    class_name_id: 0,
    fee_type: '',
    amount: '',
    frequency: 'yearly',
    description: '',
    is_mandatory: true,
  });

  const frequencies = [
    { value: 'yearly', label: 'Yearly' },
    { value: 'half_yearly', label: 'Half-Yearly' },
    { value: 'quarterly', label: 'Quarterly' },
    { value: 'monthly', label: 'Monthly' },
    { value: 'one_time', label: 'One-Time' },
  ];

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (filterAYId !== null) loadStructures();
  }, [filterAYId, filterClassId]);

  const loadInitialData = async () => {
    try {
      const [years, classes] = await Promise.all([
        academicYearService.listAcademicYears(false),
        classNameService.listClassNames(false),
      ]);
      setAcademicYears(years);
      setClassNames(classes);
      const current = years.find(y => y.is_current) || years[0];
      if (current) {
        setFilterAYId(current.id);
        setFormData(prev => ({ ...prev, academic_year_id: current.id }));
      }
    } catch {
      setError('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const loadStructures = async () => {
    if (!filterAYId) return;
    try {
      const data = await feeService.listStructures(filterAYId, filterClassId || undefined);
      setStructures(data);
    } catch {
      setError('Failed to load fee structures');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      if (editId) {
        await feeService.updateStructure(editId, {
          fee_type: formData.fee_type,
          amount: parseFloat(formData.amount),
          frequency: formData.frequency,
          description: formData.description || undefined,
          is_mandatory: formData.is_mandatory,
        });
        setSuccess('Fee structure updated');
      } else {
        await feeService.createStructure({
          academic_year_id: formData.academic_year_id,
          class_name_id: formData.class_name_id,
          fee_type: formData.fee_type,
          amount: parseFloat(formData.amount),
          frequency: formData.frequency,
          description: formData.description || undefined,
          is_mandatory: formData.is_mandatory,
        });
        setSuccess('Fee structure created');
      }
      resetForm();
      loadStructures();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to save');
    }
  };

  const handleEdit = (s: FeeStructure) => {
    setEditId(s.id);
    setFormData({
      academic_year_id: s.academic_year_id,
      class_name_id: s.class_name_id,
      fee_type: s.fee_type,
      amount: String(s.amount),
      frequency: s.frequency,
      description: s.description || '',
      is_mandatory: s.is_mandatory,
    });
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Deactivate this fee structure?')) return;
    try {
      await feeService.deleteStructure(id);
      setSuccess('Fee structure deactivated');
      loadStructures();
    } catch {
      setError('Failed to delete');
    }
  };

  const resetForm = () => {
    setEditId(null);
    setShowForm(false);
    setFormData({
      academic_year_id: filterAYId || 0,
      class_name_id: 0,
      fee_type: '',
      amount: '',
      frequency: 'yearly',
      description: '',
      is_mandatory: true,
    });
  };

  const formatCurrency = (amt: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amt);

  // Group by class
  const grouped = structures.reduce<Record<string, FeeStructure[]>>((acc, s) => {
    const key = s.class_name || 'Unknown';
    if (!acc[key]) acc[key] = [];
    acc[key].push(s);
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="p-4">
      {/* Header Card */}
      <div className="bg-white rounded-lg shadow mb-6">
        <div className="h-1 bg-teal-500 rounded-t-lg"></div>
        <div className="bg-gray-100 px-4 py-3 border-b border-gray-200 flex justify-between items-center">
          <h2 className="text-lg font-normal text-orange-600 tracking-wide">FEE STRUCTURE</h2>
          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="bg-teal-500 hover:bg-teal-600 text-white px-4 py-2 rounded text-sm font-medium"
          >
            + Add Fee Component
          </button>
        </div>

        {/* Filters */}
        <div className="p-4 flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-sm text-gray-600 mb-1">Academic Year</label>
            <select
              value={filterAYId || ''}
              onChange={e => setFilterAYId(e.target.value ? parseInt(e.target.value) : null)}
              className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
            >
              <option value="">-- Select --</option>
              {academicYears.map(y => <option key={y.id} value={y.id}>{y.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Class</label>
            <select
              value={filterClassId || ''}
              onChange={e => setFilterClassId(e.target.value ? parseInt(e.target.value) : null)}
              className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
            >
              <option value="">All Classes</option>
              {classNames.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-4 rounded">
          <p className="text-red-700 text-sm">{error}</p>
          <button onClick={() => setError('')} className="text-red-500 text-xs mt-1 underline">Dismiss</button>
        </div>
      )}
      {success && (
        <div className="bg-green-50 border-l-4 border-green-500 p-4 mb-4 rounded">
          <p className="text-green-700 text-sm">{success}</p>
          <button onClick={() => setSuccess('')} className="text-green-500 text-xs mt-1 underline">Dismiss</button>
        </div>
      )}

      {/* Add/Edit Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
            <div className="bg-gray-100 px-4 py-3 rounded-t-lg border-b flex justify-between items-center">
              <h3 className="text-base font-medium text-gray-800">{editId ? 'Edit Fee Component' : 'Add Fee Component'}</h3>
              <button onClick={resetForm} className="text-gray-500 hover:text-gray-700 text-xl">&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Academic Year</label>
                  <select
                    value={formData.academic_year_id}
                    onChange={e => setFormData(p => ({ ...p, academic_year_id: parseInt(e.target.value) }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                    required disabled={!!editId}
                  >
                    <option value={0}>-- Select --</option>
                    {academicYears.map(y => <option key={y.id} value={y.id}>{y.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Class</label>
                  <select
                    value={formData.class_name_id}
                    onChange={e => setFormData(p => ({ ...p, class_name_id: parseInt(e.target.value) }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                    required disabled={!!editId}
                  >
                    <option value={0}>-- Select --</option>
                    {classNames.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Fee Type</label>
                  <input
                    type="text"
                    value={formData.fee_type}
                    onChange={e => setFormData(p => ({ ...p, fee_type: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    placeholder="e.g., Tuition Fee"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.amount}
                    onChange={e => setFormData(p => ({ ...p, amount: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    placeholder="0.00"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Frequency</label>
                  <select
                    value={formData.frequency}
                    onChange={e => setFormData(p => ({ ...p, frequency: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                  >
                    {frequencies.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                  </select>
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.is_mandatory}
                      onChange={e => setFormData(p => ({ ...p, is_mandatory: e.target.checked }))}
                      className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-sm text-gray-700">Mandatory</span>
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Description</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={e => setFormData(p => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  placeholder="Optional description"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="submit" className="bg-teal-500 hover:bg-teal-600 text-white px-6 py-2 rounded text-sm font-medium">
                  {editId ? 'Update' : 'Save'}
                </button>
                <button type="button" onClick={resetForm} className="bg-red-500 hover:bg-red-600 text-white px-6 py-2 rounded text-sm font-medium">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fee Structure Table */}
      {Object.keys(grouped).length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
          No fee structures found. Click "Add Fee Component" to create one.
        </div>
      ) : (
        Object.entries(grouped).map(([className, items]) => {
          const totalYearly = items.reduce((sum, s) => sum + s.amount, 0);
          return (
            <div key={className} className="bg-white rounded-lg shadow mb-4">
              <div className="bg-indigo-50 px-4 py-3 border-b flex justify-between items-center rounded-t-lg">
                <h3 className="text-sm font-semibold text-indigo-700">{className}</h3>
                <span className="text-sm font-bold text-indigo-600">Total: {formatCurrency(totalYearly)}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead>
                    <tr className="bg-gray-50 text-left text-xs text-gray-500 uppercase tracking-wider">
                      <th className="px-4 py-3">Fee Type</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Frequency</th>
                      <th className="px-4 py-3">Mandatory</th>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((s, i) => (
                      <tr key={s.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">{s.fee_type}</td>
                        <td className="px-4 py-3 text-sm text-gray-700 font-semibold">{formatCurrency(s.amount)}</td>
                        <td className="px-4 py-3 text-sm text-gray-600 capitalize">{s.frequency.replace('_', '-')}</td>
                        <td className="px-4 py-3 text-sm">
                          {s.is_mandatory ? (
                            <span className="inline-flex px-2 py-0.5 text-xs font-medium bg-green-100 text-green-700 rounded-full">Yes</span>
                          ) : (
                            <span className="inline-flex px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-500 rounded-full">No</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-500">{s.description || '-'}</td>
                        <td className="px-4 py-3 text-center">
                          <button onClick={() => handleEdit(s)} className="text-indigo-600 hover:text-indigo-800 text-sm mr-3">Edit</button>
                          <button onClick={() => handleDelete(s.id)} className="text-red-500 hover:text-red-700 text-sm">Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};

export default FeeStructurePage;
