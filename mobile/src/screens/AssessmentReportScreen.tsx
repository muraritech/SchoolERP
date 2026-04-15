import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS } from '../config/constants';

interface FilterOption { id: number; name: string; }

interface BandStudent {
  student_id: number;
  student_name: string;
  admission_number: string;
  percentage: number;
  grade: string;
  cgpa: number;
  failed_subjects: string[];
}

interface GpaBand {
  label: string;
  count: number;
  students: BandStudent[];
}

interface AssessmentReport {
  class_name: string;
  section_name: string;
  total_students: number;
  students_with_marks: number;
  bands: GpaBand[];
  failed_students: BandStudent[];
}

const AssessmentReportScreen = () => {
  const [classNames, setClassNames] = useState<FilterOption[]>([]);
  const [sections, setSections] = useState<FilterOption[]>([]);
  const [examTypes, setExamTypes] = useState<FilterOption[]>([]);
  const [subjects, setSubjects] = useState<FilterOption[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedExam, setSelectedExam] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [report, setReport] = useState<AssessmentReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [initLoading, setInitLoading] = useState(true);
  const [expandedBands, setExpandedBands] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const config = await apiClient.get<any>(`${API_ENDPOINTS.REPORTS_ASSESSMENT}/config`);
        setClassNames(config.class_names || []);
        setSections(config.sections || []);
        setExamTypes(config.exam_types || []);
        setSubjects(config.subjects || []);
      } catch (e) { console.error(e); }
      finally { setInitLoading(false); }
    };
    loadConfig();
  }, []);

  const fetchReport = async () => {
    if (!selectedClass || !selectedSection || !selectedExam) return;
    setLoading(true);
    try {
      let url = `${API_ENDPOINTS.REPORTS_ASSESSMENT}?class_name_id=${selectedClass}&section_id=${selectedSection}&exam_type_id=${selectedExam}`;
      if (selectedSubject) url += `&subject_id=${selectedSubject}`;
      const data = await apiClient.get<AssessmentReport>(url);
      setReport(data);
    } catch (error: any) {
      setReport(null);
      console.error(error);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (selectedClass && selectedSection && selectedExam) fetchReport();
  }, [selectedClass, selectedSection, selectedExam, selectedSubject]);

  const toggleBand = (label: string) => {
    setExpandedBands(prev => ({ ...prev, [label]: !prev[label] }));
  };

  if (initLoading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.sectionTitle}>Assessment Report</Text>

      <View style={styles.filterRow}>
        <View style={styles.pickerWrap}>
          <Text style={styles.label}>Class</Text>
          <View style={styles.picker}>
            <Picker selectedValue={selectedClass} onValueChange={setSelectedClass}>
              <Picker.Item label="Select" value="" />
              {classNames.map(c => <Picker.Item key={c.id} label={c.name} value={c.id.toString()} />)}
            </Picker>
          </View>
        </View>
        <View style={styles.pickerWrap}>
          <Text style={styles.label}>Section</Text>
          <View style={styles.picker}>
            <Picker selectedValue={selectedSection} onValueChange={setSelectedSection}>
              <Picker.Item label="Select" value="" />
              {sections.map(s => <Picker.Item key={s.id} label={s.name} value={s.id.toString()} />)}
            </Picker>
          </View>
        </View>
      </View>

      <View style={styles.filterRow}>
        <View style={styles.pickerWrap}>
          <Text style={styles.label}>Exam Type</Text>
          <View style={styles.picker}>
            <Picker selectedValue={selectedExam} onValueChange={setSelectedExam}>
              <Picker.Item label="Select Exam" value="" />
              {examTypes.map(e => <Picker.Item key={e.id} label={e.name} value={e.id.toString()} />)}
            </Picker>
          </View>
        </View>
        <View style={styles.pickerWrap}>
          <Text style={styles.label}>Subject (optional)</Text>
          <View style={styles.picker}>
            <Picker selectedValue={selectedSubject} onValueChange={setSelectedSubject}>
              <Picker.Item label="All Subjects" value="" />
              {subjects.map(s => <Picker.Item key={s.id} label={s.name} value={s.id.toString()} />)}
            </Picker>
          </View>
        </View>
      </View>

      {loading && <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 30 }} />}

      {!loading && report && (
        <>
          <View style={styles.summaryRow}>
            <View style={[styles.summaryCard, { backgroundColor: COLORS.primary }]}>
              <Text style={styles.summaryValue}>{report.total_students}</Text>
              <Text style={styles.summaryLabel}>Total</Text>
            </View>
            <View style={[styles.summaryCard, { backgroundColor: COLORS.success }]}>
              <Text style={styles.summaryValue}>{report.students_with_marks}</Text>
              <Text style={styles.summaryLabel}>With Marks</Text>
            </View>
            <View style={[styles.summaryCard, { backgroundColor: COLORS.error }]}>
              <Text style={styles.summaryValue}>{report.failed_students?.length || 0}</Text>
              <Text style={styles.summaryLabel}>Failed</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>GPA Bands</Text>
          {report.bands?.map(band => (
            <View key={band.label} style={styles.bandCard}>
              <TouchableOpacity style={styles.bandHeader} onPress={() => toggleBand(band.label)}>
                <Text style={styles.bandLabel}>{band.label}</Text>
                <View style={styles.bandCountBadge}>
                  <Text style={styles.bandCount}>{band.count}</Text>
                </View>
                <Text style={styles.chevron}>{expandedBands[band.label] ? '▾' : '▸'}</Text>
              </TouchableOpacity>
              {expandedBands[band.label] && band.students.map(s => (
                <View key={s.student_id} style={styles.studentRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.studentName}>{s.student_name}</Text>
                    <Text style={styles.sub}>{s.admission_number}</Text>
                  </View>
                  <View style={styles.statsCol}>
                    <Text style={styles.statText}>{s.percentage.toFixed(1)}%</Text>
                    <Text style={[styles.statText, { color: COLORS.primary }]}>CGPA: {s.cgpa}</Text>
                  </View>
                </View>
              ))}
            </View>
          ))}

          {report.failed_students && report.failed_students.length > 0 && (
            <>
              <Text style={[styles.sectionTitle, { color: COLORS.error }]}>Failed Students</Text>
              {report.failed_students.map(s => (
                <View key={s.student_id} style={[styles.studentRow, { backgroundColor: '#fff5f5', borderLeftWidth: 3, borderLeftColor: COLORS.error }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.studentName}>{s.student_name}</Text>
                    <Text style={styles.sub}>{s.admission_number} · {s.percentage.toFixed(1)}%</Text>
                    <Text style={[styles.sub, { color: COLORS.error }]}>Failed: {s.failed_subjects.join(', ')}</Text>
                  </View>
                </View>
              ))}
            </>
          )}

          {report.bands?.length === 0 && (
            <Text style={styles.empty}>No marks data available for the selected filters</Text>
          )}
        </>
      )}

      {!selectedClass || !selectedSection || !selectedExam ? (
        <Text style={styles.empty}>Select class, section and exam type to view report</Text>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: COLORS.text, marginBottom: 10, marginTop: 8 },
  filterRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  pickerWrap: { flex: 1 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginBottom: 4 },
  picker: { backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: COLORS.border },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  summaryCard: { flex: 1, padding: 14, borderRadius: 10, alignItems: 'center' },
  summaryValue: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  summaryLabel: { fontSize: 11, color: '#fff', marginTop: 2, opacity: 0.9 },
  bandCard: { backgroundColor: '#fff', borderRadius: 10, marginBottom: 8, elevation: 1, overflow: 'hidden' },
  bandHeader: { flexDirection: 'row', alignItems: 'center', padding: 14 },
  bandLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: COLORS.text },
  bandCountBadge: { backgroundColor: COLORS.primary, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, marginRight: 8 },
  bandCount: { color: '#fff', fontSize: 13, fontWeight: '600' },
  chevron: { fontSize: 16, color: COLORS.textSecondary },
  studentRow: { flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 0.5, borderColor: COLORS.border, alignItems: 'center' },
  studentName: { fontSize: 14, fontWeight: '500', color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  statsCol: { alignItems: 'flex-end' },
  statText: { fontSize: 12, fontWeight: '500', color: COLORS.textSecondary },
  empty: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 40, fontSize: 14 },
});

export default AssessmentReportScreen;
