import React, { useEffect, useState, useRef } from 'react';
import reportService, {
  AnnualReportResponse,
  AnnualReportStudent,
  AnnualReportRequest,
  LevelConfig,
  ExamTypeSummary,
  ClassSectionOption,
  StudentOption,
} from '../../services/reportService';
import academicYearService, { AcademicYear } from '../../services/academicYearService';

const DEFAULT_LEVELS: LevelConfig[] = [
  { level_name: 'Formative Tests (F I+F II+F III+F IV)', exam_type_ids: [], weightage_pct: 25 },
  { level_name: 'Summative (25%) (ST I + ST II)', exam_type_ids: [], weightage_pct: 25 },
  { level_name: 'Summative Test-II (50%)', exam_type_ids: [], weightage_pct: 50 },
];

const AnnualReport: React.FC = () => {
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [examTypes, setExamTypes] = useState<ExamTypeSummary[]>([]);
  const [classSections, setClassSections] = useState<ClassSectionOption[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);

  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState<number | null>(null);
  const [selectedClassSectionId, setSelectedClassSectionId] = useState<number | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);

  const [levels, setLevels] = useState<LevelConfig[]>(DEFAULT_LEVELS);
  const [reportData, setReportData] = useState<AnnualReportResponse | null>(null);
  const [remarks, setRemarks] = useState<{ [studentId: number]: string }>({});

  const [loading, setLoading] = useState(false);
  const [configLoading, setConfigLoading] = useState(false);
  const [error, setError] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);

  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      try {
        const years = await academicYearService.listAcademicYears(false);
        setAcademicYears(years);
        const current = years.find(y => y.is_current) || years[0];
        if (current) setSelectedAcademicYearId(current.id);
      } catch { setError('Failed to load academic years'); }
      finally { setInitialLoading(false); }
    })();
  }, []);

  useEffect(() => {
    if (!selectedAcademicYearId) return;
    (async () => {
      setConfigLoading(true);
      try {
        const config = await reportService.getAnnualReportConfig(selectedAcademicYearId);
        setExamTypes(config.exam_types);
        setClassSections(config.class_sections);
      } catch { setError('Failed to load config'); }
      finally { setConfigLoading(false); }
    })();
  }, [selectedAcademicYearId]);

  useEffect(() => {
    if (!selectedClassSectionId) { setStudents([]); return; }
    (async () => {
      try {
        const sts = await reportService.getStudentsForReport(selectedClassSectionId);
        setStudents(sts);
      } catch { setStudents([]); }
    })();
  }, [selectedClassSectionId]);

  const handleExamToggle = (levelIdx: number, examId: number) => {
    setLevels(prev => {
      const updated = [...prev];
      const ids = [...updated[levelIdx].exam_type_ids];
      const i = ids.indexOf(examId);
      if (i >= 0) ids.splice(i, 1); else ids.push(examId);
      updated[levelIdx] = { ...updated[levelIdx], exam_type_ids: ids };
      return updated;
    });
  };

  const handleGenerate = async () => {
    if (!selectedAcademicYearId || !selectedClassSectionId) {
      setError('Please select Academic Year and Class Section');
      return;
    }
    const hasExams = levels.some(l => l.exam_type_ids.length > 0);
    if (!hasExams) {
      setError('Please assign at least one exam type to a level');
      return;
    }
    setLoading(true);
    setError('');
    setReportData(null);
    try {
      const req: AnnualReportRequest = {
        academic_year_id: selectedAcademicYearId,
        class_section_id: selectedClassSectionId,
        student_id: selectedStudentId || undefined,
        levels: levels,
      };
      const res = await reportService.generateAnnualReport(req);
      setReportData(res);
      const initRemarks: { [k: number]: string } = {};
      res.students.forEach(s => { initRemarks[s.student_id] = s.remarks || ''; });
      setRemarks(initRemarks);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to generate report');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`
      <html><head><title>Annual Report</title>
      <style>
        @page { size: A4; margin: 10mm; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 12px; color: #222; }
        .report-card { page-break-after: always; padding: 20px; border: 2px solid #1e3a5f; margin-bottom: 20px; }
        .report-card:last-child { page-break-after: auto; }
        h2 { text-align: center; background: #6a1b9a; color: white; padding: 8px; font-size: 18px; letter-spacing: 2px; margin-bottom: 12px; }
        .student-info { margin-bottom: 10px; font-size: 12px; }
        .student-info td { padding: 2px 10px; }
        table.main-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
        table.main-table th, table.main-table td { border: 1px solid #999; padding: 6px 8px; text-align: center; }
        table.main-table th { background: #e3f2fd; font-size: 11px; }
        .result-box { display: flex; gap: 30px; margin: 10px 0; font-weight: bold; font-size: 14px; align-items: center; justify-content: center; }
        .result-box span { padding: 5px 15px; border: 1px solid #999; }
        .result-box .cg { background: #fce4ec; }
        .result-box .cgpa { background: #e8f5e9; }
        .attendance-table { width: 100%; border-collapse: collapse; margin: 10px 0; }
        .attendance-table th { background: #fff9c4; padding: 5px 10px; border: 1px solid #999; font-size: 11px; }
        .attendance-table td { padding: 5px 10px; border: 1px solid #999; text-align: center; }
        .remarks-box { border: 1px solid #999; padding: 10px; margin: 10px 0; min-height: 60px; }
        .signatures { display: flex; justify-content: space-between; margin-top: 30px; font-size: 11px; }
        .signatures div { text-align: center; border-top: 1px solid #333; padding-top: 5px; min-width: 150px; }
        .no-print { display: none !important; }
      </style></head><body>
      ${content.innerHTML}
      </body></html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 400);
  };

  if (initialLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="p-4">
      {/* Configuration Card */}
      <div className="bg-white rounded-lg shadow mb-6">
        <div className="h-1 bg-purple-600 rounded-t-lg"></div>
        <div className="bg-gray-100 px-4 py-3 border-b border-gray-200 flex justify-between items-center">
          <h2 className="text-lg font-normal text-purple-700 tracking-wide">ANNUAL REPORT</h2>
        </div>

        <div className="p-6 space-y-5">
          {/* Row 1: Academic Year & Class Section */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm text-gray-600 mb-1">Academic Year</label>
              <select value={selectedAcademicYearId || ''} onChange={e => { setSelectedAcademicYearId(e.target.value ? parseInt(e.target.value) : null); setSelectedClassSectionId(null); setSelectedStudentId(null); setReportData(null); }}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white">
                <option value="">-- Select --</option>
                {academicYears.map(y => <option key={y.id} value={y.id}>{y.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">Class - Section</label>
              <select value={selectedClassSectionId || ''} onChange={e => { setSelectedClassSectionId(e.target.value ? parseInt(e.target.value) : null); setSelectedStudentId(null); setReportData(null); }}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white" disabled={configLoading}>
                <option value="">-- Select --</option>
                {classSections.map(cs => <option key={cs.id} value={cs.id}>{cs.display}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">Student (optional - leave blank for all)</label>
              <select value={selectedStudentId || ''} onChange={e => { setSelectedStudentId(e.target.value ? parseInt(e.target.value) : null); setReportData(null); }}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white">
                <option value="">All Students</option>
                {students.map(s => <option key={s.id} value={s.id}>{s.name} ({s.admission_number})</option>)}
              </select>
            </div>
          </div>

          {/* Levels Configuration */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Test Levels & Exam Mapping</label>
            <div className="space-y-3">
              {levels.map((level, idx) => (
                <div key={idx} className="border border-gray-200 rounded-lg p-3 bg-gray-50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-gray-800">{level.level_name}</span>
                    <span className="text-xs text-purple-700 font-bold bg-purple-100 px-2 py-0.5 rounded">
                      Weightage: {level.weightage_pct}%
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {examTypes.map(et => {
                      const selected = level.exam_type_ids.includes(et.id);
                      const usedElsewhere = levels.some((l, li) => li !== idx && l.exam_type_ids.includes(et.id));
                      return (
                        <button key={et.id} type="button" onClick={() => !usedElsewhere && handleExamToggle(idx, et.id)}
                          disabled={usedElsewhere && !selected}
                          className={`px-2.5 py-1 rounded text-xs border transition-colors ${
                            selected ? 'bg-purple-600 text-white border-purple-600' :
                            usedElsewhere ? 'bg-gray-200 text-gray-400 border-gray-200 cursor-not-allowed' :
                            'bg-white text-gray-700 border-gray-300 hover:border-purple-400'
                          }`}>
                          {et.name}
                        </button>
                      );
                    })}
                    {examTypes.length === 0 && <span className="text-xs text-gray-400 italic">No exam types available</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Generate Button */}
          <div className="flex gap-2">
            <button onClick={handleGenerate} disabled={loading}
              className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-2 rounded text-sm font-medium disabled:opacity-50">
              {loading ? 'Generating...' : 'Generate Annual Report'}
            </button>
            {reportData && (
              <button onClick={handlePrint}
                className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded text-sm font-medium flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                Print Report
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-4 rounded">
          <p className="text-red-700 text-sm">{error}</p>
          <button onClick={() => setError('')} className="text-red-500 text-xs mt-1 underline">Dismiss</button>
        </div>
      )}

      {/* Report Output */}
      {reportData && (
        <div ref={printRef}>
          {reportData.students.map((student) => (
            <StudentReportCard
              key={student.student_id}
              student={student}
              academicYear={reportData.academic_year || ''}
              gradeScale={reportData.grade_scale}
              remarks={remarks[student.student_id] || ''}
              onRemarksChange={(val) => setRemarks(prev => ({ ...prev, [student.student_id]: val }))}
            />
          ))}
        </div>
      )}

      {reportData && reportData.students.length === 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded">
          <p className="text-yellow-700 text-sm">No data found for the selected criteria.</p>
        </div>
      )}
    </div>
  );
};

// ========== Individual Student Report Card ==========

interface StudentReportCardProps {
  student: AnnualReportStudent;
  academicYear: string;
  gradeScale: any[];
  remarks: string;
  onRemarksChange: (val: string) => void;
}

const StudentReportCard: React.FC<StudentReportCardProps> = ({ student, academicYear, gradeScale, remarks, onRemarksChange }) => {
  return (
    <div className="bg-white rounded-lg shadow mb-6 border-2 border-blue-900 overflow-hidden report-card">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-800 to-purple-600 text-white text-center py-3">
        <h2 className="text-xl font-bold tracking-widest uppercase">Annual Report</h2>
      </div>

      <div className="p-5">
        {/* Sub header */}
        <div className="text-center mb-3">
          <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wide">Scholastic Areas</h3>
        </div>

        {/* Student info */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-1 mb-4 text-sm">
          <div><span className="text-gray-500">Name:</span> <span className="font-semibold">{student.student_name}</span></div>
          <div><span className="text-gray-500">Class:</span> <span className="font-semibold">{student.class_name} - {student.section_name}</span></div>
          <div><span className="text-gray-500">Admission No:</span> <span className="font-semibold">{student.admission_number}</span></div>
          <div><span className="text-gray-500">Academic Year:</span> <span className="font-semibold">{academicYear}</span></div>
          {student.father_name && <div><span className="text-gray-500">Father/Guardian:</span> <span className="font-semibold">{student.father_name}</span></div>}
        </div>

        {/* Main Scholastic Table */}
        <div className="overflow-x-auto mb-4">
          <table className="min-w-full border-collapse border border-gray-400 main-table">
            <thead>
              <tr className="bg-blue-50">
                <th className="border border-gray-400 px-4 py-2 text-left text-xs font-semibold text-gray-800 uppercase w-1/3">Level of Tests</th>
                <th className="border border-gray-400 px-4 py-2 text-center text-xs font-semibold text-gray-800 uppercase" colSpan={3}>Average Value</th>
                <th className="border border-gray-400 px-4 py-2 text-center text-xs font-semibold text-gray-800 uppercase">Weightages</th>
              </tr>
            </thead>
            <tbody>
              {student.levels.map((level, idx) => (
                <tr key={idx} className={idx % 2 === 0 ? 'bg-yellow-50' : 'bg-white'}>
                  <td className="border border-gray-400 px-4 py-2.5 text-sm text-gray-800">
                    <div className="font-medium">{level.level_name}</div>
                    {level.exam_names.length > 0 && (
                      <div className="text-[10px] text-gray-400 mt-0.5">({level.exam_names.join(' + ')})</div>
                    )}
                  </td>
                  <td className="border border-gray-400 px-3 py-2.5 text-center text-sm font-bold text-red-700">
                    {level.average_value !== null ? level.average_value : '-'}
                  </td>
                  <td className="border border-gray-400 px-3 py-2.5 text-center text-sm font-semibold text-purple-700">
                    {level.grade || '-'}
                  </td>
                  <td className="border border-gray-400 px-3 py-2.5 text-center text-sm font-bold text-blue-700">
                    {level.grade_point !== null ? String(level.grade_point).padStart(2, '0') : '-'}
                  </td>
                  <td className="border border-gray-400 px-3 py-2.5 text-center text-sm font-semibold text-gray-700">
                    {level.weightage_pct} %
                  </td>
                </tr>
              ))}
              {/* TOTAL VALUE row */}
              <tr className="bg-yellow-100 font-bold">
                <td className="border border-gray-400 px-4 py-2.5 text-sm uppercase text-gray-900">Total Value</td>
                <td className="border border-gray-400 px-3 py-2.5 text-center text-sm text-red-800">
                  {student.total_average !== null ? student.total_average : '-'}
                </td>
                <td className="border border-gray-400 px-3 py-2.5 text-center text-sm text-purple-800">
                  {student.total_grade || '-'}
                </td>
                <td className="border border-gray-400 px-3 py-2.5 text-center text-sm text-blue-800">
                  {student.total_grade_point !== null ? String(student.total_grade_point).padStart(2, '0') : '-'}
                </td>
                <td className="border border-gray-400 px-3 py-2.5 text-center text-sm text-gray-900">100 %</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Final Result Row */}
        <div className="flex items-center justify-center gap-8 my-4 flex-wrap">
          <div className="flex items-center gap-1">
            <span className="bg-pink-100 border border-pink-300 px-4 py-2 text-sm font-bold text-gray-800">CG</span>
            <span className="bg-pink-50 border border-pink-300 px-4 py-2 text-sm font-bold text-purple-800">{student.cg || '-'}</span>
          </div>
          <span className="text-lg font-bold text-gray-700 uppercase">Final Result</span>
          <div className="flex items-center gap-1">
            <span className="bg-green-100 border border-green-400 px-4 py-2 text-sm font-bold text-gray-800">CGPA</span>
            <span className="bg-green-50 border border-green-400 px-4 py-2 text-sm font-bold text-green-800">{student.cgpa !== null ? student.cgpa : '-'}</span>
          </div>
        </div>

        {/* Attendance Section */}
        <div className="mb-4">
          <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
            <span className="text-orange-500">📅</span> Attendance
          </h4>
          <table className="w-full border-collapse border border-gray-400 attendance-table">
            <thead>
              <tr className="bg-yellow-100">
                <th className="border border-gray-400 px-4 py-2 text-left text-xs font-semibold">
                  {/* empty header for spacing */}
                </th>
                <th className="border border-gray-400 px-4 py-2 text-center text-xs font-semibold text-red-700">No. of working days</th>
                <th className="border border-gray-400 px-4 py-2 text-center text-xs font-semibold text-blue-700">Attendance of the Student</th>
                <th className="border border-gray-400 px-4 py-2 text-center text-xs font-semibold text-green-700">Attendance %</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-white">
                <td className="border border-gray-400 px-4 py-2.5 text-sm font-medium text-gray-700">Total</td>
                <td className="border border-gray-400 px-4 py-2.5 text-center text-lg font-bold text-red-700">
                  {student.attendance_working_days}
                </td>
                <td className="border border-gray-400 px-4 py-2.5 text-center text-lg font-bold text-blue-700">
                  {student.attendance_present_days}
                </td>
                <td className="border border-gray-400 px-4 py-2.5 text-center text-lg font-bold text-green-700">
                  {student.attendance_percentage}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Promoted / Detained */}
        <div className="flex items-center gap-10 mb-4 justify-center">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center h-6 w-6 rounded border border-green-400 bg-green-50">
              <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
            </span>
            <span className="text-sm font-semibold text-red-600">PROMOTED</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center h-6 w-6 rounded border border-gray-300 bg-gray-50"></span>
            <span className="text-sm text-gray-500">DETAINED</span>
          </div>
        </div>

        {/* Remarks */}
        <div className="mb-4 remarks-box">
          <label className="block text-sm font-semibold text-gray-700 mb-1">Remarks</label>
          <textarea
            value={remarks}
            onChange={e => onRemarksChange(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-purple-500 no-print"
            rows={2}
            placeholder="Enter remarks (e.g. Excellent!, Good Performance...)"
          />
          {/* Printed remarks (displayed in print, hidden on screen) */}
          <div className="hidden print-remarks" style={{ display: 'none' }}>
            <p className="text-sm italic text-gray-800">{remarks || ''}</p>
          </div>
        </div>

        {/* Signatures */}
        <div className="flex justify-between mt-8 pt-4">
          <div className="text-center">
            <div className="border-t border-gray-400 w-40 mx-auto mb-1"></div>
            <span className="text-xs text-gray-600">Signature of the Parent</span>
          </div>
          <div className="text-center">
            <div className="border-t border-gray-400 w-40 mx-auto mb-1"></div>
            <span className="text-xs text-gray-600">Signature of Class Teacher</span>
          </div>
          <div className="text-center">
            <div className="border-t border-gray-400 w-40 mx-auto mb-1"></div>
            <span className="text-xs text-gray-600">Signature of the Principal</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnnualReport;
