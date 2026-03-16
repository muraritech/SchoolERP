import React, { useCallback, useEffect, useMemo, useState } from 'react';
import staffService, { StaffAttendanceMonthlyRow, StaffAttendanceRecord } from '../../services/staffService';

const formatMonthValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

type AttendanceStatus = 'present' | 'absent' | 'late' | 'half_day' | 'leave';

const statusOptions: AttendanceStatus[] = ['present', 'absent', 'late', 'half_day', 'leave'];

const StaffAttendancePage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [viewMode, setViewMode] = useState<'daily' | 'monthly'>('daily');
  const [attendanceDate, setAttendanceDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [monthlyMonth, setMonthlyMonth] = useState<string>(formatMonthValue(new Date()));
  const [workingDays, setWorkingDays] = useState<number | ''>('');
  const [workingDaysTouched, setWorkingDaysTouched] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [rfidInput, setRfidInput] = useState('');

  const [rows, setRows] = useState<StaffAttendanceRecord[]>([]);
  const [summary, setSummary] = useState({ present: 0, absent: 0, late: 0, not_marked: 0, percentage: 0 });

  const [monthlyRows, setMonthlyRows] = useState<StaffAttendanceMonthlyRow[]>([]);
  const [monthlySummary, setMonthlySummary] = useState({
    present_days: 0,
    absent_days: 0,
    late_days: 0,
    half_day_days: 0,
    leave_days: 0,
    not_marked_days: 0,
    average_attendance: 0,
    days_in_month: 0,
    month: '',
  });

  const [manualOpen, setManualOpen] = useState(false);
  const [manualStaff, setManualStaff] = useState<StaffAttendanceRecord | null>(null);
  const [manualStatus, setManualStatus] = useState<AttendanceStatus>('present');
  const [manualCheckIn, setManualCheckIn] = useState('');
  const [manualCheckOut, setManualCheckOut] = useState('');
  const [manualRemarks, setManualRemarks] = useState('');
  const [manualUpdateExisting, setManualUpdateExisting] = useState(true);

  const resetManualForm = () => {
    setManualStatus('present');
    setManualCheckIn('');
    setManualCheckOut('');
    setManualRemarks('');
    setManualUpdateExisting(true);
  };

  const fetchAttendance = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const result = await staffService.getDailyAttendance({
        attendance_date: attendanceDate,
        status_filter: statusFilter || undefined,
        search: search || undefined,
        page: 1,
        page_size: 100,
      });

      const data = Array.isArray(result.data) ? result.data : [];
      setRows(data);
      setSummary(result.summary || { present: 0, absent: 0, late: 0, not_marked: 0, percentage: 0 });
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load staff attendance');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [attendanceDate, statusFilter, search]);

  const fetchMonthly = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const result = await staffService.getMonthlyAttendance({
        month: monthlyMonth,
        status_filter: statusFilter || undefined,
        search: search || undefined,
        page: 1,
        page_size: 100,
      });

      setMonthlyRows(Array.isArray(result.data) ? result.data : []);
      setMonthlySummary(
        result.summary || {
          present_days: 0,
          absent_days: 0,
          late_days: 0,
          half_day_days: 0,
          leave_days: 0,
          not_marked_days: 0,
          average_attendance: 0,
          days_in_month: 0,
          month: monthlyMonth,
        },
      );
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load monthly attendance');
      setMonthlyRows([]);
    } finally {
      setLoading(false);
    }
  }, [monthlyMonth, statusFilter, search]);

  useEffect(() => {
    if (viewMode === 'daily') {
      fetchAttendance();
    } else {
      fetchMonthly();
    }
  }, [fetchAttendance, fetchMonthly, viewMode]);

  useEffect(() => {
    if (viewMode === 'monthly') {
      fetchMonthly();
    }
  }, [viewMode, monthlyMonth, fetchMonthly]);

  useEffect(() => {
    if (!workingDaysTouched && workingDays === '' && monthlySummary.days_in_month) {
      setWorkingDays(monthlySummary.days_in_month);
    }
  }, [monthlySummary.days_in_month, workingDays, workingDaysTouched]);

  const handleRFIDScan = async () => {
    const value = rfidInput.trim();
    if (!value) {
      setError('Please enter RFID');
      return;
    }

    try {
      setError('');
      const result = await staffService.processRFIDScan({ rfid_id: value });
      if (result.success) {
        setSuccess(result.message || 'RFID scan processed');
        setRfidInput('');
        fetchAttendance();
      } else {
        setError(result.message || 'RFID scan failed');
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'RFID scan failed');
    }
  };

  const handleManualOpen = (row: StaffAttendanceRecord) => {
    setManualStaff(row);
    setManualStatus((row.status as AttendanceStatus) || 'present');
    setManualCheckIn(row.check_in_time ? new Date(row.check_in_time).toISOString().slice(11, 16) : '');
    setManualCheckOut(row.check_out_time ? new Date(row.check_out_time).toISOString().slice(11, 16) : '');
    setManualRemarks(row.remarks || '');
    setManualUpdateExisting(true);
    setManualOpen(true);
  };

  const handleManualSave = async () => {
    if (!manualStaff) return;
    try {
      setLoading(true);
      setError('');
      setSuccess('');
      await staffService.markAttendance({
        staff_id: manualStaff.staff_id,
        attendance_date: attendanceDate,
        status: manualStatus,
        check_in_time: manualCheckIn || undefined,
        check_out_time: manualCheckOut || undefined,
        remarks: manualRemarks || undefined,
        update_existing: manualUpdateExisting,
      });
      setSuccess('Manual attendance saved');
      setManualOpen(false);
      resetManualForm();
      fetchAttendance();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to save manual attendance');
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (viewMode === 'daily') {
      fetchAttendance();
    } else {
      fetchMonthly();
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const getWorkingDays = () => {
    if (typeof workingDays === 'number' && workingDays > 0) return workingDays;
    if (monthlySummary.days_in_month && monthlySummary.days_in_month > 0) return monthlySummary.days_in_month;
    return undefined;
  };

  const computeMonthlyMetrics = (row: StaffAttendanceMonthlyRow) => {
    const base = getWorkingDays();
    const present = row.totals.present_days + row.totals.late_days;
    const rawAbsent = row.totals.absent_days + row.totals.not_marked_days;
    const late = row.totals.late_days;
    const salary = row.totals.salary ?? 0;
    if (base && base > 0) {
      const maxAbsentFromBase = Math.max(base - present, 0);
      const absent = Math.min(rawAbsent, maxAbsentFromBase);
      const perDay = salary / base;
      const deduction = Math.min(salary, Math.max(absent - 1, 0) * perDay);
      const net = present === 0 ? 0 : Math.max(salary - deduction, 0);
      const pct = (present / base) * 100;
      return { present, absent, late, salary, deduction, net, pct };
    }
    return {
      present,
      absent: rawAbsent,
      late,
      salary,
      deduction: row.totals.deduction ?? 0,
      net: present === 0 ? 0 : Math.max(row.totals.net_salary ?? 0, 0),
      pct: row.totals.attendance_percentage,
    };
  };

  const dailySummaryText = useMemo(
    () => `P: ${summary.present + summary.late} | A: ${summary.absent} | L: ${summary.late}`,
    [summary],
  );

  const monthOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const value = formatMonthValue(d);
      const label = d.toLocaleString('default', { month: 'long', year: 'numeric' });
      opts.push({ value, label });
    }
    return opts;
  }, []);

  const statusBadgeClasses = (status: string) => {
    switch (status) {
      case 'present':
        return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200';
      case 'late':
        return 'bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200';
      case 'half_day':
        return 'bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200';
      case 'leave':
        return 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200';
      default:
        return 'bg-red-50 text-red-700 dark:bg-red-900/40 dark:text-red-200';
    }
  };

  const statusInitial = (status: string) => {
    if (status === 'half_day') return 'H';
    if (status === 'leave') return 'Lv';
    return status.charAt(0).toUpperCase();
  };

  const monthLabel = useMemo(() => {
    const source = monthlyMonth;
    if (!source) return 'Monthly';
    const parts = source.split('-');
    if (parts.length === 2) {
      const [y, m] = parts;
      const date = new Date(Number(y), Number(m) - 1, 1);
      return date.toLocaleString('default', { month: 'long', year: 'numeric' });
    }
    return 'Monthly';
  }, [monthlyMonth]);

  const monthlyTotals = useMemo(() => {
    if (!monthlyRows.length) return null;
    let present = 0;
    let absent = 0;
    let late = 0;
    let salary = 0;
    let deduction = 0;
    let net = 0;
    const base = getWorkingDays();

    monthlyRows.forEach((row) => {
      const m = computeMonthlyMetrics(row);
      present += m.present;
      absent += m.absent;
      late += m.late;
      salary += m.salary || 0;
      deduction += m.deduction || 0;
      net += m.net || 0;
    });

    const denom = base && base > 0 ? base * monthlyRows.length : 0;
    const pct = denom ? (present / denom) * 100 : 0;

    return { present, absent, late, salary, deduction, net, pct };
  }, [monthlyRows, workingDays, monthlySummary.days_in_month]);

  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto">
      <style>
        {`
          @media print {
            body * {
              visibility: hidden;
            }
            .print-area, .print-area * {
              visibility: visible;
            }
            .print-area {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
            }
            .no-print {
              display: none !important;
            }
          }
        `}
      </style>

      <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-3 no-print">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Staff Attendance</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            RFID/device scans preferred. Manual override available for exceptions. Monthly grid included.
          </p>
        </div>
        <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-800 rounded-lg p-1 w-fit">
          <button
            onClick={() => setViewMode('daily')}
            className={`px-3 py-2 text-sm rounded-md ${
              viewMode === 'daily'
                ? 'bg-white dark:bg-gray-700 text-indigo-700 dark:text-white shadow'
                : 'text-gray-600 dark:text-gray-300'
            }`}
          >
            Daily
          </button>
          <button
            onClick={() => setViewMode('monthly')}
            className={`px-3 py-2 text-sm rounded-md ${
              viewMode === 'monthly'
                ? 'bg-white dark:bg-gray-700 text-indigo-700 dark:text-white shadow'
                : 'text-gray-600 dark:text-gray-300'
            }`}
          >
            Monthly
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 dark:bg-red-900/30 border-l-4 border-red-500 p-3 rounded text-red-700 dark:text-red-300 text-sm">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 bg-emerald-50 dark:bg-emerald-900/30 border-l-4 border-emerald-500 p-3 rounded text-emerald-700 dark:text-emerald-300 text-sm">
          {success}
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 grid grid-cols-1 lg:grid-cols-9 gap-3 no-print">
          {viewMode === 'daily' ? (
            <input
              type="date"
              value={attendanceDate}
              onChange={(e) => setAttendanceDate(e.target.value)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white"
            />
          ) : (
            <select
              value={monthlyMonth}
              onChange={(e) => {
                setMonthlyMonth(e.target.value);
                setWorkingDays('');
                setWorkingDaysTouched(false);
              }}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white"
            >
              {monthOptions.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          )}

          {viewMode === 'monthly' && (
            <input
              type="number"
              min={0}
              value={workingDays}
              onChange={(e) => {
                setWorkingDaysTouched(true);
                setWorkingDays(e.target.value === '' ? '' : Number(e.target.value));
              }}
              placeholder="Working days"
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white"
            />
          )}

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white"
          >
            <option value="">All</option>
            <option value="present">Present (incl. Late)</option>
            <option value="absent">Absent</option>
            <option value="late">Late</option>
            <option value="half_day">Half Day</option>
            <option value="leave">Leave</option>
          </select>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name / RFID / Employee ID"
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white"
          />

          <button
            onClick={handleApply}
            className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700"
          >
            Apply
          </button>

          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-gray-900 text-white text-sm rounded-lg hover:bg-gray-700"
          >
            Print
          </button>

          {viewMode === 'daily' && (
            <>
              <input
                type="text"
                value={rfidInput}
                onChange={(e) => setRfidInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleRFIDScan();
                  }
                }}
                placeholder="Tap/enter RFID"
                className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-white"
              />
              <button
                onClick={handleRFIDScan}
                className="px-4 py-2 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700"
              >
                Scan
              </button>
              <div className="text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-700/40 rounded-lg px-3 py-2 flex items-center">
                {dailySummaryText}
              </div>
            </>
          )}

          {viewMode === 'monthly' && (
            <div className="text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-700/40 rounded-lg px-3 py-2 flex items-center">
              Month {monthLabel} · Working days: {workingDays || monthlySummary.days_in_month || 'N/A'}
            </div>
          )}
        </div>

        <div className="overflow-x-auto print-area">
          {viewMode === 'monthly' && (
            <div className="px-4 pt-4 pb-2 text-center font-semibold text-gray-800 dark:text-white">
              Staff {monthLabel} Salary
            </div>
          )}
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
            </div>
          ) : viewMode === 'daily' ? (
            rows.length === 0 ? (
              <div className="text-center py-12 text-gray-500 dark:text-gray-400">No staff records found</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 text-left">
                    <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300">Name</th>
                    <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300">Employee ID</th>
                    <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300">Department</th>
                    <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300">Check In</th>
                    <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300">Check Out</th>
                    <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300">Status</th>
                    <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-300">Manual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {rows.map((row) => (
                    <tr key={row.staff_id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                      <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">{row.staff_name}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{row.employee_id || '-'}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{row.department_name || '-'}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{row.check_in_time ? new Date(row.check_in_time).toLocaleTimeString() : '-'}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{row.check_out_time ? new Date(row.check_out_time).toLocaleTimeString() : '-'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-semibold capitalize ${statusBadgeClasses(row.status)}`}>
                          {row.status.replace('_', ' ')}
                        </span>
                        {row.is_manual_entry && (
                          <span className="ml-2 inline-flex items-center px-2 py-1 rounded-full text-[10px] font-semibold bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200">
                            Manual
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleManualOpen(row)}
                          className="px-3 py-2 text-xs bg-gray-900 text-white rounded-md hover:bg-gray-700"
                        >
                          Manual Update
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : monthlyRows.length === 0 ? (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">No staff records found</div>
          ) : (
            <div className="min-w-full">
              <table className="w-full text-[11px] md:text-xs">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 text-left">
                    <th className="px-3 py-2 font-semibold text-gray-600 dark:text-gray-300 sticky left-0 bg-gray-50 dark:bg-gray-700/50 z-10">Name</th>
                    <th className="px-3 py-2 font-semibold text-gray-600 dark:text-gray-300">Dept</th>
                    <th className="px-3 py-2 font-semibold text-gray-600 dark:text-gray-300">Present</th>
                    <th className="px-3 py-2 font-semibold text-gray-600 dark:text-gray-300">Absent</th>
                    <th className="px-3 py-2 font-semibold text-gray-600 dark:text-gray-300">Late</th>
                    <th className="px-3 py-2 font-semibold text-gray-600 dark:text-gray-300">Salary</th>
                    <th className="px-3 py-2 font-semibold text-gray-600 dark:text-gray-300">Deduction</th>
                    <th className="px-3 py-2 font-semibold text-gray-600 dark:text-gray-300">Net</th>
                    <th className="px-3 py-2 font-semibold text-gray-600 dark:text-gray-300">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {monthlyRows.map((row) => (
                    <tr key={row.staff_id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                      <td className="px-3 py-2 font-medium text-gray-800 dark:text-white sticky left-0 bg-white dark:bg-gray-800 z-10">
                        {row.staff_name}
                      </td>
                      <td className="px-3 py-2 text-gray-600 dark:text-gray-400">
                        {row.department_name || '-'}
                      </td>
                      {(() => {
                        const metrics = computeMonthlyMetrics(row);
                        return (
                          <>
                            <td className="px-3 py-2 text-gray-800 dark:text-gray-200 font-semibold">{metrics.present}</td>
                            <td className="px-3 py-2 text-gray-800 dark:text-gray-200 font-semibold">{metrics.absent}</td>
                            <td className="px-3 py-2 text-gray-800 dark:text-gray-200 font-semibold">{metrics.late}</td>
                            <td className="px-3 py-2 text-gray-800 dark:text-gray-200 font-semibold">{metrics.salary ? metrics.salary.toFixed(0) : '-'}</td>
                            <td className="px-3 py-2 text-gray-800 dark:text-gray-200 font-semibold">{metrics.salary ? metrics.deduction.toFixed(0) : '-'}</td>
                            <td className="px-3 py-2 text-gray-800 dark:text-gray-200 font-semibold">{metrics.salary ? metrics.net.toFixed(0) : '-'}</td>
                            <td className="px-3 py-2 text-gray-800 dark:text-gray-200 font-semibold">{metrics.pct.toFixed(1)}%</td>
                          </>
                        );
                      })()}
                    </tr>
                  ))}
                </tbody>
                {monthlyTotals && (
                  <tfoot className="bg-gray-50 dark:bg-gray-700/40 font-semibold">
                    <tr>
                      <td className="px-3 py-2 text-gray-800 dark:text-white sticky left-0 bg-gray-50 dark:bg-gray-700/40 z-10">
                        Total
                      </td>
                      <td className="px-3 py-2 text-gray-800 dark:text-gray-200">-</td>
                      <td className="px-3 py-2 text-gray-800 dark:text-gray-200">{monthlyTotals.present}</td>
                      <td className="px-3 py-2 text-gray-800 dark:text-gray-200">{monthlyTotals.absent}</td>
                      <td className="px-3 py-2 text-gray-800 dark:text-gray-200">{monthlyTotals.late}</td>
                      <td className="px-3 py-2 text-gray-800 dark:text-gray-200">{monthlyTotals.salary.toFixed(0)}</td>
                      <td className="px-3 py-2 text-gray-800 dark:text-gray-200">{monthlyTotals.deduction.toFixed(0)}</td>
                      <td className="px-3 py-2 text-gray-800 dark:text-gray-200">{monthlyTotals.net.toFixed(0)}</td>
                      <td className="px-3 py-2 text-gray-800 dark:text-gray-200">{monthlyTotals.pct.toFixed(1)}%</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </div>
      </div>

      {manualOpen && manualStaff && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800 dark:text-white">Manual attendance</h3>
              <button
                onClick={() => {
                  setManualOpen(false);
                  resetManualForm();
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">{manualStaff.staff_name}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col text-sm text-gray-700 dark:text-gray-300">
                Status
                <select
                  value={manualStatus}
                  onChange={(e) => setManualStatus(e.target.value as AttendanceStatus)}
                  className="mt-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded"
                >
                  {statusOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col text-sm text-gray-700 dark:text-gray-300">
                Check-in (HH:MM)
                <input
                  type="time"
                  value={manualCheckIn}
                  onChange={(e) => setManualCheckIn(e.target.value)}
                  className="mt-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded"
                />
              </label>
              <label className="flex flex-col text-sm text-gray-700 dark:text-gray-300">
                Check-out (HH:MM)
                <input
                  type="time"
                  value={manualCheckOut}
                  onChange={(e) => setManualCheckOut(e.target.value)}
                  className="mt-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded"
                />
              </label>
              <label className="flex flex-col text-sm text-gray-700 dark:text-gray-300">
                Remarks
                <input
                  type="text"
                  value={manualRemarks}
                  onChange={(e) => setManualRemarks(e.target.value)}
                  className="mt-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded"
                  placeholder="Optional"
                />
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input
                  type="checkbox"
                  checked={manualUpdateExisting}
                  onChange={(e) => setManualUpdateExisting(e.target.checked)}
                />
                Update existing entry if present
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={() => {
                  setManualOpen(false);
                  resetManualForm();
                }}
                className="px-4 py-2 text-sm text-gray-700 dark:text-gray-200"
              >
                Cancel
              </button>
              <button
                onClick={handleManualSave}
                className="px-4 py-2 text-sm bg-indigo-600 text-white rounded hover:bg-indigo-700"
              >
                Save manual
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StaffAttendancePage;
