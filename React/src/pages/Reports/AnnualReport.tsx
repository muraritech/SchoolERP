import React, { useEffect, useState, useRef } from 'react';
import reportService, {
  AnnualReportResponse,
  AnnualReportStudent,
  AnnualReportRequest,
  LevelConfig,
  ExamTypeSummary,
  ClassSectionOption,
  StudentOption,
  AnnualAttendanceMonth,
} from '../../services/reportService';
import scholasticService, {
  ScholasticGridResponse,
  ScholasticCategoryInfo,
  ScholasticGridStudent,
  StudentScholasticGradeEntry,
  ScholasticStudentReport,
  ScholasticReportStudent,
} from '../../services/scholasticService';
import academicYearService, { AcademicYear } from '../../services/academicYearService';

const DEFAULT_LEVELS: LevelConfig[] = [
  { level_name: 'Formative Tests (F I+F II+F III+F IV)', exam_type_ids: [], weightage_pct: 25 },
  { level_name: 'Summative (25%) (ST I + ST II)', exam_type_ids: [], weightage_pct: 25 },
  { level_name: 'Summative Test-II (50%)', exam_type_ids: [], weightage_pct: 50 },
];

const MAX_EXAMS_PER_LEVEL = [4, 2, 2];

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

  // Scholastic state
  const [showScholastic, setShowScholastic] = useState(false);
  const [selectedTerm, setSelectedTerm] = useState<number | null>(null);
  const [scholasticGrid, setScholasticGrid] = useState<ScholasticGridResponse | null>(null);
  const [scholasticInput, setScholasticInput] = useState<{ [key: string]: string }>({});
  const [scholasticLoading, setScholasticLoading] = useState(false);
  const [savingScholastic, setSavingScholastic] = useState(false);
  const [scholasticSuccess, setScholasticSuccess] = useState('');
  const [scholasticReport, setScholasticReport] = useState<ScholasticStudentReport | null>(null);

  const GRADE_OPTIONS = ['A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'E', ''];
  const TERM_OPTIONS = [{ value: 1, label: 'Term I' }, { value: 2, label: 'Term II' }, { value: 3, label: 'Term III' }];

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
      if (i >= 0) {
        ids.splice(i, 1);
      } else {
        const maxAllowed = MAX_EXAMS_PER_LEVEL[levelIdx] || 99;
        if (ids.length >= maxAllowed) return prev;
        ids.push(examId);
      }
      updated[levelIdx] = { ...updated[levelIdx], exam_type_ids: ids };
      return updated;
    });
  };

  // ==================== Scholastic Area Functions ====================
  // When class section changes, reset scholastic
  useEffect(() => {
    setScholasticGrid(null);
    setScholasticInput({});
    setSelectedTerm(null);
    setShowScholastic(false);
    setScholasticSuccess('');
    setScholasticReport(null);
  }, [selectedClassSectionId]);

  const fetchScholasticGrid = async (termNumber: number) => {
    if (!selectedClassSectionId) return;
    try {
      setScholasticLoading(true);
      setError('');
      const data = await scholasticService.getGrid(
        termNumber,
        selectedClassSectionId,
        selectedAcademicYearId || undefined
      );
      setScholasticGrid(data);
      const initial: { [key: string]: string } = {};
      data.students.forEach(student => {
        data.categories.forEach(cat => {
          cat.parameters.forEach(param => {
            const key = `${student.student_id}_${param.id}`;
            const val = student.grades[param.id.toString()];
            initial[key] = val !== null && val !== undefined ? String(val) : '';
          });
        });
      });
      setScholasticInput(initial);
    } catch (err: any) {
      if (err.response?.status === 404) {
        setScholasticGrid(null);
      } else {
        setError(err.response?.data?.detail || 'Failed to load scholastic data');
      }
    } finally {
      setScholasticLoading(false);
    }
  };

  const handleTermChange = (termNumber: number | null) => {
    setSelectedTerm(termNumber);
    setScholasticGrid(null);
    setScholasticInput({});
    setScholasticSuccess('');
    if (termNumber && selectedClassSectionId) {
      fetchScholasticGrid(termNumber);
    }
  };

  const handleSeedDefaults = async () => {
    try {
      await scholasticService.seedDefaults();
      setScholasticSuccess('Default scholastic categories seeded!');
      if (selectedTerm) {
        await fetchScholasticGrid(selectedTerm);
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to seed defaults');
    }
  };

  const handleScholasticGradeChange = (studentId: number, paramId: number, value: string) => {
    const key = `${studentId}_${paramId}`;
    setScholasticInput(prev => ({ ...prev, [key]: value }));
  };

  const handleSaveScholastic = async () => {
    if (!scholasticGrid) return;
    try {
      setSavingScholastic(true);
      setError('');
      setScholasticSuccess('');
      const entries: StudentScholasticGradeEntry[] = [];
      scholasticGrid.students.forEach(student => {
        scholasticGrid.categories.forEach(cat => {
          cat.parameters.forEach(param => {
            const key = `${student.student_id}_${param.id}`;
            const val = scholasticInput[key] || '';
            if (val !== '') {
              const isNumeric = cat.group_name === 'PHYSICAL ASPECTS';
              entries.push({
                student_id: student.student_id,
                parameter_id: param.id,
                grade: isNumeric ? null : val,
                numeric_value: isNumeric ? parseFloat(val) || null : null,
              });
            }
          });
        });
      });

      const result = await scholasticService.saveGrades({
        term_number: scholasticGrid.term_number,
        academic_year_id: scholasticGrid.academic_year_id,
        class_section_id: scholasticGrid.class_section_id,
        entries,
      });
      setScholasticSuccess(`Scholastic grades saved! (${result.created} created, ${result.updated} updated)`);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to save scholastic grades');
    } finally {
      setSavingScholastic(false);
    }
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
    setScholasticReport(null);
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

      // Also fetch scholastic report for all 3 terms
      try {
        const scholReport = await scholasticService.getStudentReport(
          selectedClassSectionId,
          selectedAcademicYearId || undefined,
          selectedStudentId || undefined
        );
        setScholasticReport(scholReport);
      } catch {
        // Scholastic data is optional for report
        setScholasticReport(null);
      }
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
        * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; }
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
        .attendance-table th { background: #fff9c4; padding: 3px 4px; border: 1px solid #999; font-size: 9px; }
        .attendance-table td { padding: 3px 4px; border: 1px solid #999; text-align: center; font-size: 10px; }
        .perf-section { margin: 10px 0; border: 1px solid #ccc; padding: 8px; }
        .perf-bar-row { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
        .perf-bar-label { width: 80px; font-size: 10px; font-weight: 500; }
        .perf-bar-track { flex: 1; height: 14px; background: #f3f3f3; border-radius: 7px; overflow: hidden; position: relative; }
        .perf-bar-fill { height: 100%; border-radius: 7px; display: flex; align-items: center; justify-content: flex-end; padding-right: 4px; }
        .perf-bar-fill span { font-size: 8px; color: white; font-weight: bold; }
        .perf-legend { display: flex; justify-content: center; gap: 16px; margin-top: 8px; padding-top: 6px; border-top: 1px solid #eee; font-size: 9px; }
        .perf-legend-dot { width: 10px; height: 10px; border-radius: 2px; display: inline-block; margin-right: 4px; vertical-align: middle; }
        .remarks-box { border: 1px solid #999; padding: 10px; margin: 10px 0; min-height: 60px; }
        .signatures { display: flex; justify-content: space-between; margin-top: 30px; font-size: 11px; }
        .signatures div { text-align: center; border-top: 1px solid #333; padding-top: 5px; min-width: 150px; }
        .no-print { display: none !important; }
        .scholastic-back { page-break-before: always; padding: 20px; border: 2px solid #1e3a5f; }
        .scholastic-back h2 { text-align: center; background: #1565c0; color: white; padding: 8px; font-size: 16px; letter-spacing: 2px; margin-bottom: 12px; }
        table.schol-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
        table.schol-table th, table.schol-table td { border: 1px solid #999; padding: 4px 6px; text-align: center; font-size: 11px; }
        table.schol-table th { background: #e3f2fd; font-size: 10px; font-weight: 600; }
        table.schol-table td.cat-header { background: #e8eaf6; font-weight: 700; text-align: left; font-size: 11px; }
        table.schol-table td.param-name { text-align: left; padding-left: 12px; font-size: 10px; }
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
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-500">
                        {level.exam_type_ids.length} / {MAX_EXAMS_PER_LEVEL[idx] || '∞'} selected
                      </span>
                      <span className="text-xs text-purple-700 font-bold bg-purple-100 px-2 py-0.5 rounded">
                        Weightage: {level.weightage_pct}%
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {examTypes.map(et => {
                      const selected = level.exam_type_ids.includes(et.id);
                      const usedElsewhere = levels.some((l, li) => li !== idx && l.exam_type_ids.includes(et.id));
                      const maxReached = !selected && level.exam_type_ids.length >= (MAX_EXAMS_PER_LEVEL[idx] || 99);
                      const disabled = (usedElsewhere && !selected) || maxReached;
                      return (
                        <button key={et.id} type="button" onClick={() => !disabled && handleExamToggle(idx, et.id)}
                          disabled={disabled}
                          className={`px-2.5 py-1 rounded text-xs border transition-colors ${
                            selected ? 'bg-purple-600 text-white border-purple-600' :
                            disabled ? 'bg-gray-200 text-gray-400 border-gray-200 cursor-not-allowed' :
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

      {/* Scholastic Areas Entry Section */}
      {selectedClassSectionId && selectedAcademicYearId && (
        <div className="bg-white rounded-lg shadow mb-6">
          <div className="h-1 bg-purple-500 rounded-t-lg"></div>
          <div className="bg-gray-100 px-4 py-3 border-b border-gray-200 flex justify-between items-center cursor-pointer"
            onClick={() => setShowScholastic(!showScholastic)}>
            <h2 className="text-lg font-normal text-purple-700 tracking-wide">🎯 SCHOLASTIC AREAS (Term-wise Grade Entry)</h2>
            <span className="text-gray-500 text-lg">{showScholastic ? '▲' : '▼'}</span>
          </div>

          {showScholastic && (
            <div className="p-4">
              {/* Term Selector */}
              <div className="mb-4 flex items-center gap-4">
                <div>
                  <label className="block text-xs font-semibold text-purple-700 mb-1">Select Term</label>
                  <select
                    value={selectedTerm || ''}
                    onChange={e => handleTermChange(e.target.value ? parseInt(e.target.value) : null)}
                    className="w-48 px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-purple-500 bg-white"
                  >
                    <option value="">-- Select Term --</option>
                    {TERM_OPTIONS.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Success message */}
              {scholasticSuccess && (
                <div className="bg-green-50 border-l-4 border-green-500 p-3 mb-4 rounded">
                  <p className="text-green-700 text-sm">{scholasticSuccess}</p>
                  <button onClick={() => setScholasticSuccess('')} className="text-green-500 text-xs mt-1 underline">Dismiss</button>
                </div>
              )}

              {/* Scholastic Grid */}
              {selectedTerm && (
                <>
                  {scholasticLoading ? (
                    <div className="flex items-center justify-center h-40">
                      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-600"></div>
                    </div>
                  ) : !scholasticGrid || scholasticGrid.categories.length === 0 ? (
                    <div className="p-8 text-center">
                      <p className="text-gray-500 mb-4">No scholastic categories found. Seed the default categories to get started.</p>
                      <button
                        onClick={handleSeedDefaults}
                        className="bg-purple-500 hover:bg-purple-600 text-white px-6 py-2 rounded text-sm font-medium"
                      >
                        Seed Default Categories
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Action Bar */}
                      <div className="flex gap-2 mb-3">
                        <button
                          className="bg-purple-600 hover:bg-purple-700 text-white px-5 py-2 rounded text-sm font-medium disabled:opacity-50"
                          onClick={handleSaveScholastic}
                          disabled={savingScholastic}
                        >
                          {savingScholastic ? 'Saving...' : 'Save Scholastic Grades'}
                        </button>
                        <span className="text-xs text-gray-500 self-center ml-2">
                          Term: <strong className="text-purple-700">{scholasticGrid.term_label}</strong> | 
                          Class: <strong>{scholasticGrid.class_name} - {scholasticGrid.section_name}</strong> | 
                          Students: <strong>{scholasticGrid.students.length}</strong>
                        </span>
                      </div>

                      {/* Scholastic Grid Table */}
                      <div className="overflow-x-auto border border-gray-200 rounded">
                        <table className="min-w-full">
                          <thead className="sticky top-0 z-10 bg-gray-50">
                            <tr>
                              <th className="px-4 py-2 text-left text-sm font-medium text-gray-700 border-b sticky left-0 bg-gray-50 z-20" rowSpan={2}>Student Name</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-700 border-b z-20" rowSpan={2}>Adm No</th>
                              {scholasticGrid.categories.map(cat => (
                                <th
                                  key={cat.id}
                                  className={`px-2 py-1.5 text-center text-xs font-bold border-b border-l ${
                                    cat.group_name === 'PHYSICAL ASPECTS' ? 'bg-green-100 text-green-800' :
                                    cat.group_name === 'CO-CURRICULAR ACTIVITIES' ? 'bg-pink-100 text-pink-800' :
                                    'bg-blue-100 text-blue-800'
                                  }`}
                                  colSpan={cat.parameters.length}
                                >
                                  {cat.name}
                                </th>
                              ))}
                            </tr>
                            <tr>
                              {scholasticGrid.categories.map(cat =>
                                cat.parameters.map(param => (
                                  <th
                                    key={param.id}
                                    className={`px-2 py-1.5 text-center text-[10px] font-medium border-b border-l ${
                                      cat.group_name === 'PHYSICAL ASPECTS' ? 'bg-green-50 text-green-700' :
                                      cat.group_name === 'CO-CURRICULAR ACTIVITIES' ? 'bg-pink-50 text-pink-700' :
                                      'bg-blue-50 text-blue-700'
                                    }`}
                                    title={param.name}
                                  >
                                    <div className="max-w-[80px] truncate">{param.name}</div>
                                  </th>
                                ))
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {scholasticGrid.students.length === 0 ? (
                              <tr>
                                <td colSpan={2 + scholasticGrid.categories.reduce((sum, cat) => sum + cat.parameters.length, 0)} className="px-4 py-8 text-center text-gray-500">
                                  No students found.
                                </td>
                              </tr>
                            ) : (
                              scholasticGrid.students.map((student, index) => (
                                <tr key={student.student_id} className={index % 2 === 1 ? 'bg-gray-50' : 'bg-white'}>
                                  <td className="px-4 py-2 text-sm text-purple-700 font-medium sticky left-0 bg-white whitespace-nowrap">
                                    {student.student_name}
                                  </td>
                                  <td className="px-3 py-2 text-xs text-gray-500">
                                    {student.admission_number}
                                  </td>
                                  {scholasticGrid.categories.map(cat =>
                                    cat.parameters.map(param => {
                                      const key = `${student.student_id}_${param.id}`;
                                      const val = scholasticInput[key] || '';
                                      const isPhysical = cat.group_name === 'PHYSICAL ASPECTS';
                                      return (
                                        <td key={param.id} className="px-1 py-1 text-center border-l">
                                          {isPhysical ? (
                                            <input
                                              type="number"
                                              value={val}
                                              onChange={e => handleScholasticGradeChange(student.student_id, param.id, e.target.value)}
                                              className="w-16 px-1 py-1 border border-gray-300 rounded text-center text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
                                              placeholder="0"
                                              step="0.1"
                                            />
                                          ) : (
                                            <select
                                              value={val}
                                              onChange={e => handleScholasticGradeChange(student.student_id, param.id, e.target.value)}
                                              className={`w-16 px-0.5 py-1 border rounded text-center text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 ${
                                                val ? 'border-purple-300 bg-purple-50 font-semibold text-purple-800' : 'border-gray-300'
                                              }`}
                                            >
                                              {GRADE_OPTIONS.map(g => (
                                                <option key={g} value={g}>{g || '--'}</option>
                                              ))}
                                            </select>
                                          )}
                                        </td>
                                      );
                                    })
                                  )}
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-4 rounded">
          <p className="text-red-700 text-sm">{error}</p>
          <button onClick={() => setError('')} className="text-red-500 text-xs mt-1 underline">Dismiss</button>
        </div>
      )}

      {/* Report Output */}
      {reportData && (
        <div ref={printRef}>
          {reportData.students.map((student) => {
            const scholStudent = scholasticReport?.students.find(s => s.student_id === student.student_id);
            return (
              <React.Fragment key={student.student_id}>
                <StudentReportCard
                  student={student}
                  academicYear={reportData.academic_year || ''}
                  gradeScale={reportData.grade_scale}
                  remarks={remarks[student.student_id] || ''}
                  onRemarksChange={(val) => setRemarks(prev => ({ ...prev, [student.student_id]: val }))}
                />
                {/* Scholastic Back Page */}
                {scholasticReport && scholStudent && (
                  <ScholasticBackPage
                    student={scholStudent}
                    categories={scholasticReport.categories}
                    terms={scholasticReport.terms}
                    academicYear={reportData.academic_year || ''}
                    className={scholasticReport.class_name}
                    sectionName={scholasticReport.section_name}
                  />
                )}
              </React.Fragment>
            );
          })}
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

        {/* Attendance Section - Monthly Jun to Apr */}
        <div className="mb-4">
          <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
            <span className="text-orange-500">📅</span> Attendance
          </h4>
          {(() => {
            // Academic year months: Jun(6) to Apr(4), excluding May
            const academicMonths = [6, 7, 8, 9, 10, 11, 12, 1, 2, 3, 4];
            const shortNames = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr'];
            const monthlyMap: { [key: number]: AnnualAttendanceMonth } = {};
            (student.attendance_monthly || []).forEach(m => { monthlyMap[m.month] = m; });

            const totalWorking = academicMonths.reduce((sum, m) => sum + (monthlyMap[m]?.total_working_days || 0), 0);
            const totalPresent = academicMonths.reduce((sum, m) => sum + (monthlyMap[m]?.present_days || 0), 0);
            const attPct = totalWorking > 0 ? ((totalPresent / totalWorking) * 100).toFixed(1) : '0.0';

            return (
              <table className="w-full border-collapse border border-gray-400 attendance-table">
                <thead>
                  <tr className="bg-yellow-100">
                    <th className="border border-gray-400 px-2 py-1.5 text-left text-xs font-semibold"></th>
                    {shortNames.map((name, i) => (
                      <th key={academicMonths[i]} className="border border-gray-400 px-2 py-1.5 text-center text-xs font-semibold">{name}</th>
                    ))}
                    <th className="border border-gray-400 px-2 py-1.5 text-center text-xs font-semibold">Total</th>
                    <th className="border border-gray-400 px-2 py-1.5 text-center text-xs font-semibold">Att %</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-white">
                    <td className="border border-gray-400 px-2 py-1.5 text-xs font-medium text-gray-700">Working days</td>
                    {academicMonths.map(m => (
                      <td key={`wd_${m}`} className="border border-gray-400 px-2 py-1.5 text-center text-xs font-semibold text-blue-700">
                        {monthlyMap[m]?.total_working_days ?? 0}
                      </td>
                    ))}
                    <td className="border border-gray-400 px-2 py-1.5 text-center text-xs font-bold text-blue-800">{totalWorking}</td>
                    <td rowSpan={2} className="border border-gray-400 px-2 py-1.5 text-center text-sm font-bold text-orange-700 align-middle">{attPct}%</td>
                  </tr>
                  <tr className="bg-orange-50/30">
                    <td className="border border-gray-400 px-2 py-1.5 text-xs font-medium text-gray-700">Present days</td>
                    {academicMonths.map(m => (
                      <td key={`pd_${m}`} className="border border-gray-400 px-2 py-1.5 text-center text-xs font-semibold text-green-700">
                        {monthlyMap[m]?.present_days ?? 0}
                      </td>
                    ))}
                    <td className="border border-gray-400 px-2 py-1.5 text-center text-xs font-bold text-green-800">{totalPresent}</td>
                  </tr>
                </tbody>
              </table>
            );
          })()}
        </div>

        {/* Performance Comparison - Class Topper / Average / Student */}
        {student.subject_performance && student.subject_performance.length > 0 && (
          <div style={{ marginBottom: '16px' }}>
            <h4 style={{ fontSize: '13px', fontWeight: 600, color: '#374151', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#6366f1' }}>📊</span> Performance Comparison
              {student.class_rank != null && student.total_students != null && (
                <span style={{ marginLeft: 'auto', fontSize: '11px', fontWeight: 700, color: '#7e22ce', background: '#f3e8ff', padding: '2px 8px', borderRadius: '4px' }}>
                  Rank: {student.class_rank} / {student.total_students}
                </span>
              )}
            </h4>
            <div className="perf-section" style={{ background: '#fff', borderRadius: '4px', border: '1px solid #d1d5db', padding: '12px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {student.subject_performance.map((sp) => {
                  const topperPct = sp.max_marks > 0 ? (sp.class_topper / sp.max_marks) * 100 : 0;
                  const avgPct = sp.max_marks > 0 ? (sp.class_average / sp.max_marks) * 100 : 0;
                  const studentPct = sp.student_marks !== null && sp.max_marks > 0 ? (sp.student_marks / sp.max_marks) * 100 : 0;
                  const isFail = sp.student_marks !== null && sp.pass_marks != null && sp.student_marks < sp.pass_marks;
                  return (
                    <div key={sp.subject_name} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '90px', fontSize: '11px', fontWeight: 500, color: isFail ? '#dc2626' : '#374151', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sp.subject_name}</div>
                      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {/* Class Topper */}
                        <div style={{ flex: 1 }}>
                          <div style={{ height: '16px', background: '#f3f4f6', borderRadius: '8px', overflow: 'hidden', position: 'relative' }}>
                            <div style={{ height: '100%', width: `${Math.min(topperPct, 100)}%`, background: '#10b981', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: '4px' }}>
                              <span style={{ fontSize: '9px', color: 'white', fontWeight: 700 }}>{Math.round(topperPct)}%</span>
                            </div>
                          </div>
                        </div>
                        {/* Class Average */}
                        <div style={{ flex: 1 }}>
                          <div style={{ height: '16px', background: '#f3f4f6', borderRadius: '8px', overflow: 'hidden', position: 'relative' }}>
                            <div style={{ height: '100%', width: `${Math.min(avgPct, 100)}%`, background: '#f59e0b', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: '4px' }}>
                              <span style={{ fontSize: '9px', color: 'white', fontWeight: 700 }}>{Math.round(avgPct)}%</span>
                            </div>
                          </div>
                        </div>
                        {/* Student */}
                        <div style={{ flex: 1 }}>
                          <div style={{ height: '16px', background: '#f3f4f6', borderRadius: '8px', overflow: 'hidden', position: 'relative' }}>
                            <div style={{ height: '100%', width: `${Math.min(studentPct, 100)}%`, background: isFail ? '#ef4444' : sp.student_marks !== null ? '#6366f1' : '#9ca3af', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: '4px' }}>
                              {sp.student_marks !== null && <span style={{ fontSize: '9px', color: 'white', fontWeight: 700 }}>{Math.round(studentPct)}%</span>}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Legend */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '20px', marginTop: '10px', paddingTop: '8px', borderTop: '1px solid #f3f4f6' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <div style={{ width: '12px', height: '12px', background: '#10b981', borderRadius: '2px' }}></div>
                  <span style={{ fontSize: '10px', color: '#6b7280' }}>Class Topper</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <div style={{ width: '12px', height: '12px', background: '#f59e0b', borderRadius: '2px' }}></div>
                  <span style={{ fontSize: '10px', color: '#6b7280' }}>Class Average</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <div style={{ width: '12px', height: '12px', background: '#6366f1', borderRadius: '2px' }}></div>
                  <span style={{ fontSize: '10px', color: '#6b7280' }}>Student</span>
                </div>
              </div>
            </div>
          </div>
        )}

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

// ========== Scholastic Back Page (printed on back of report card) ==========

interface ScholasticBackPageProps {
  student: ScholasticReportStudent;
  categories: ScholasticStudentReport['categories'];
  terms: ScholasticStudentReport['terms'];
  academicYear: string;
  className: string;
  sectionName: string;
}

const ScholasticBackPage: React.FC<ScholasticBackPageProps> = ({ student, categories, terms, academicYear, className, sectionName }) => {
  return (
    <div className="bg-white rounded-lg shadow mb-6 border-2 border-blue-900 overflow-hidden scholastic-back" style={{ pageBreakBefore: 'always' }}>
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-800 to-blue-600 text-white text-center py-3">
        <h2 className="text-lg font-bold tracking-widest uppercase">Scholastic Areas</h2>
      </div>

      <div className="p-5">
        {/* Student Info */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-1 mb-4 text-sm">
          <div><span className="text-gray-500">Name:</span> <span className="font-semibold">{student.student_name}</span></div>
          <div><span className="text-gray-500">Class:</span> <span className="font-semibold">{className} - {sectionName}</span></div>
          <div><span className="text-gray-500">Admission No:</span> <span className="font-semibold">{student.admission_number}</span></div>
          <div><span className="text-gray-500">Academic Year:</span> <span className="font-semibold">{academicYear}</span></div>
          {student.father_name && <div><span className="text-gray-500">Father/Guardian:</span> <span className="font-semibold">{student.father_name}</span></div>}
        </div>

        {/* Scholastic Table with 3 Terms */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-gray-400 schol-table">
            <thead>
              <tr className="bg-blue-50">
                <th className="border border-gray-400 px-3 py-2 text-left text-xs font-semibold text-gray-800 w-12">S.No</th>
                <th className="border border-gray-400 px-3 py-2 text-left text-xs font-semibold text-gray-800">Area / Parameter</th>
                {terms.map(term => (
                  <th key={term.id} className="border border-gray-400 px-3 py-2 text-center text-xs font-semibold text-gray-800 w-24">
                    {term.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {categories.map(cat => {
                const rows: React.ReactNode[] = [];
                // Category header row
                rows.push(
                  <tr key={`cat-${cat.id}`} className="bg-indigo-50">
                    <td className="border border-gray-400 px-3 py-2 font-bold text-xs text-indigo-900 cat-header" colSpan={2 + terms.length}>
                      {cat.name}
                    </td>
                  </tr>
                );
                // Parameter rows
                cat.parameters.forEach((param, pIdx) => {
                  rows.push(
                    <tr key={`param-${param.id}`} className={pIdx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      <td className="border border-gray-400 px-3 py-1.5 text-center text-xs text-gray-600">{pIdx + 1}</td>
                      <td className="border border-gray-400 px-3 py-1.5 text-xs text-gray-800 param-name">{param.name}</td>
                      {terms.map(term => {
                        const val = student.term_grades[String(term.id)]?.[String(param.id)];
                        return (
                          <td key={term.id} className="border border-gray-400 px-3 py-1.5 text-center text-xs font-semibold text-purple-800">
                            {val !== null && val !== undefined ? String(val) : '-'}
                          </td>
                        );
                      })}
                    </tr>
                  );
                });
                return rows;
              })}
            </tbody>
          </table>
        </div>

        {/* Grading Scale Legend */}
        <div className="mt-4 border border-gray-300 rounded p-3 bg-gray-50">
          <p className="text-xs font-semibold text-gray-700 mb-1">Grading Scale:</p>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-gray-600">
            <span><strong>A+</strong> = Outstanding</span>
            <span><strong>A</strong> = Excellent</span>
            <span><strong>B+</strong> = Very Good</span>
            <span><strong>B</strong> = Good</span>
            <span><strong>C+</strong> = Above Average</span>
            <span><strong>C</strong> = Average</span>
            <span><strong>D</strong> = Below Average</span>
            <span><strong>E</strong> = Needs Improvement</span>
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
