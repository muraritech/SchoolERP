import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl,
  TouchableOpacity, Alert,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS } from '../config/constants';

interface ConfigExamType { id: number; name: string; }
interface ConfigClassSection { id: number; class_name: string; section_name: string; }
interface StudentItem { id: number; name: string; admission_number: string; }

interface ReportStudent {
  student_id: number;
  student_name: string;
  admission_number: string;
  total_average: number | null;
  total_grade: string | null;
  total_grade_point: number | null;
  class_rank: number | null;
  attendance_percentage: number;
}

const AnnualReportScreen = () => {
  const [academicYears, setAcademicYears] = useState<any[]>([]);
  const [examTypes, setExamTypes] = useState<ConfigExamType[]>([]);
  const [classSections, setClassSections] = useState<ConfigClassSection[]>([]);
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [reportStudents, setReportStudents] = useState<ReportStudent[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [initLoading, setInitLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      try {
        const years = await apiClient.get<any[]>(API_ENDPOINTS.ACADEMIC_YEARS);
        setAcademicYears(years);
        const current = years.find((y: any) => y.is_current);
        if (current) {
          setSelectedYear(current.id.toString());
          await loadConfig(current.id);
        }
      } catch (e) { console.error(e); }
      finally { setInitLoading(false); }
    };
    init();
  }, []);

  const loadConfig = async (yearId: number) => {
    try {
      const config = await apiClient.get<any>(`${API_ENDPOINTS.REPORTS_ANNUAL}/config?academic_year_id=${yearId}`);
      setExamTypes(config.exam_types || []);
      setClassSections(config.class_sections || []);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    if (selectedYear) {
      loadConfig(parseInt(selectedYear));
      setSelectedClass('');
      setStudents([]);
      setReportStudents([]);
    }
  }, [selectedYear]);

  useEffect(() => {
    if (selectedClass) {
      loadStudents();
      setReportStudents([]);
    }
  }, [selectedClass]);

  const loadStudents = async () => {
    setLoading(true);
    try {
      const data = await apiClient.get<StudentItem[]>(
        `${API_ENDPOINTS.REPORTS_ANNUAL}/students?class_section_id=${selectedClass}`
      );
      setStudents(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const generateReport = async () => {
    if (!selectedClass || !selectedYear || examTypes.length === 0) {
      Alert.alert('Error', 'Select class and year first');
      return;
    }
    setGenerating(true);
    try {
      const studentIds = students.map(s => s.id);
      const weightage = Math.floor(100 / examTypes.length);
      const levels = examTypes.map((et, idx) => ({
        level_name: et.name,
        exam_type_ids: [et.id],
        weightage_pct: idx === examTypes.length - 1 ? 100 - weightage * (examTypes.length - 1) : weightage,
      }));
      const payload = {
        academic_year_id: parseInt(selectedYear),
        class_section_id: parseInt(selectedClass),
        student_ids: studentIds,
        levels,
      };
      const data = await apiClient.post<any>(`${API_ENDPOINTS.REPORTS_ANNUAL}/generate`, payload);
      setReportStudents(data.students || []);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to generate report');
    } finally { setGenerating(false); }
  };

  if (initLoading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.filterRow}>
        <View style={styles.pickerWrap}>
          <Text style={styles.label}>Academic Year</Text>
          <View style={styles.picker}>
            <Picker selectedValue={selectedYear} onValueChange={setSelectedYear}>
              <Picker.Item label="Select Year" value="" />
              {academicYears.map((y: any) => (
                <Picker.Item key={y.id} label={y.name || y.year_name || y.year} value={y.id.toString()} />
              ))}
            </Picker>
          </View>
        </View>
        <View style={styles.pickerWrap}>
          <Text style={styles.label}>Class & Section</Text>
          <View style={styles.picker}>
            <Picker selectedValue={selectedClass} onValueChange={setSelectedClass}>
              <Picker.Item label="Select Class" value="" />
              {classSections.map((cs) => (
                <Picker.Item key={cs.id} label={`${cs.class_name} - ${cs.section_name}`} value={cs.id.toString()} />
              ))}
            </Picker>
          </View>
        </View>
      </View>

      {selectedClass && students.length > 0 && (
        <TouchableOpacity style={styles.generateBtn} onPress={generateReport} disabled={generating}>
          {generating ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.generateBtnText}>Generate Report ({students.length} students)</Text>
          )}
        </TouchableOpacity>
      )}

      {loading && <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 30 }} />}

      {reportStudents.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Annual Report Results</Text>
          {reportStudents.map((s, idx) => (
            <View key={s.student_id} style={styles.studentCard}>
              {s.class_rank && (
                <View style={styles.rankBadge}>
                  <Text style={styles.rankText}>#{s.class_rank}</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.studentName}>{s.student_name}</Text>
                <Text style={styles.sub}>{s.admission_number}</Text>
                <View style={styles.statsRow}>
                  {s.total_average != null && <Text style={styles.statText}>Avg: {s.total_average.toFixed(1)}%</Text>}
                  {s.total_grade && <Text style={[styles.statText, { color: COLORS.primary }]}>Grade: {s.total_grade}</Text>}
                  {s.attendance_percentage > 0 && <Text style={styles.statText}>Att: {s.attendance_percentage.toFixed(0)}%</Text>}
                </View>
              </View>
            </View>
          ))}
        </>
      )}

      {!loading && !generating && reportStudents.length === 0 && students.length > 0 && (
        <Text style={styles.empty}>Tap "Generate Report" to view results</Text>
      )}

      {!selectedClass && (
        <Text style={styles.empty}>Select academic year and class to view report</Text>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  filterRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  pickerWrap: { flex: 1 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginBottom: 4 },
  picker: { backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: COLORS.border },
  generateBtn: { backgroundColor: COLORS.primary, padding: 14, borderRadius: 8, alignItems: 'center', marginBottom: 16 },
  generateBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: COLORS.text, marginTop: 8, marginBottom: 10 },
  studentCard: { backgroundColor: '#fff', padding: 12, borderRadius: 10, marginBottom: 8, flexDirection: 'row', alignItems: 'center', elevation: 1 },
  rankBadge: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  rankText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  studentName: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  statsRow: { flexDirection: 'row', gap: 12, marginTop: 4 },
  statText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '500' },
  empty: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 40, fontSize: 14 },
});

export default AnnualReportScreen;
