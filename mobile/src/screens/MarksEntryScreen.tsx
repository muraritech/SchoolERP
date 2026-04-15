import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, TextInput,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS } from '../config/constants';

interface MarksGridStudent {
  student_id: number;
  student_name: string;
  admission_no: string;
  marks_obtained: number | null;
}

interface ClassSection { id: number; class_name: string; section_name: string; }
interface ExamType { id: number; name: string; academic_year_id: number; }
interface AcademicYear { id: number; name: string; is_current: boolean; }
interface Subject { id: number; name: string; }

const MarksEntryScreen = () => {
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [classSections, setClassSections] = useState<ClassSection[]>([]);
  const [examTypes, setExamTypes] = useState<ExamType[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedClass, setSelectedClass] = useState<number | null>(null);
  const [selectedExam, setSelectedExam] = useState<number | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<number | null>(null);
  const [grid, setGrid] = useState<MarksGridStudent[]>([]);
  const [marks, setMarks] = useState<{[studentId: number]: string}>({});
  const [loading, setLoading] = useState(true);
  const [loadingGrid, setLoadingGrid] = useState(false);
  const [saving, setSaving] = useState(false);
  const [maxMarks, setMaxMarks] = useState('100');

  useEffect(() => {
    const init = async () => {
      try {
        const [yearsData, classData, subData] = await Promise.all([
          apiClient.get<AcademicYear[]>(API_ENDPOINTS.ACADEMIC_YEARS),
          apiClient.get<ClassSection[]>(API_ENDPOINTS.CLASS_SECTIONS),
          apiClient.get<Subject[]>(API_ENDPOINTS.SUBJECTS),
        ]);
        setAcademicYears(yearsData);
        setClassSections(classData);
        setSubjects(subData);
        const current = yearsData.find((y: AcademicYear) => y.is_current);
        if (current) setSelectedYear(current.id);
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally { setLoading(false); }
    };
    init();
  }, []);

  useEffect(() => {
    if (selectedYear) {
      apiClient.get<ExamType[]>(`${API_ENDPOINTS.EXAM_TYPES}?academic_year_id=${selectedYear}`)
        .then(setExamTypes)
        .catch(console.error);
    }
  }, [selectedYear]);

  const loadGrid = async () => {
    if (!selectedExam || !selectedClass) {
      Alert.alert('Error', 'Select exam type and class'); return;
    }
    setLoadingGrid(true);
    try {
      let url = `${API_ENDPOINTS.MARKS_ENTRY}/grid?exam_type_id=${selectedExam}&class_section_id=${selectedClass}`;
      if (selectedYear) url += `&academic_year_id=${selectedYear}`;
      const data = await apiClient.get<any>(url);
      const students = data.students || data || [];
      setGrid(students);
      const initialMarks: {[key: number]: string} = {};
      students.forEach((s: MarksGridStudent) => {
        initialMarks[s.student_id] = s.marks_obtained?.toString() || '';
      });
      setMarks(initialMarks);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to load grid');
    } finally { setLoadingGrid(false); }
  };

  const handleSave = async () => {
    if (!selectedExam || !selectedClass || !selectedSubject) {
      Alert.alert('Error', 'Select all fields first'); return;
    }
    setSaving(true);
    try {
      const selectedSubjectObj = subjects.find(s => s.id === selectedSubject);
      const payload = {
        exam_type_id: selectedExam,
        academic_year_id: selectedYear,
        class_section_id: selectedClass,
        subjects: [{
          subject_id: selectedSubject,
          subject_name: selectedSubjectObj?.name || '',
          max_marks: parseFloat(maxMarks),
          min_marks: Math.round(parseFloat(maxMarks) * 0.35),
          marks: grid.map(s => ({
            student_id: s.student_id,
            marks_obtained: marks[s.student_id] ? parseFloat(marks[s.student_id]) : null,
            is_absent: !marks[s.student_id],
          })),
        }],
      };
      await apiClient.post(`${API_ENDPOINTS.MARKS_ENTRY}/update`, payload);
      Alert.alert('Success', 'Marks saved successfully');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to save marks');
    } finally { setSaving(false); }
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.sectionTitle}>Select Filters</Text>

      <Text style={styles.label}>Academic Year</Text>
      <View style={styles.pickerWrap}>
        <Picker selectedValue={selectedYear} onValueChange={setSelectedYear} style={{ height: 44 }}>
          <Picker.Item label="Select Year" value={null} />
          {academicYears.map(y => <Picker.Item key={y.id} label={y.name} value={y.id} />)}
        </Picker>
      </View>

      <Text style={styles.label}>Class - Section</Text>
      <View style={styles.pickerWrap}>
        <Picker selectedValue={selectedClass} onValueChange={setSelectedClass} style={{ height: 44 }}>
          <Picker.Item label="Select Class" value={null} />
          {classSections.map(c => <Picker.Item key={c.id} label={`${c.class_name} - ${c.section_name}`} value={c.id} />)}
        </Picker>
      </View>

      <Text style={styles.label}>Exam Type</Text>
      <View style={styles.pickerWrap}>
        <Picker selectedValue={selectedExam} onValueChange={setSelectedExam} style={{ height: 44 }}>
          <Picker.Item label="Select Exam" value={null} />
          {examTypes.map(e => <Picker.Item key={e.id} label={e.name} value={e.id} />)}
        </Picker>
      </View>

      <Text style={styles.label}>Subject</Text>
      <View style={styles.pickerWrap}>
        <Picker selectedValue={selectedSubject} onValueChange={setSelectedSubject} style={{ height: 44 }}>
          <Picker.Item label="Select Subject" value={null} />
          {subjects.map(s => <Picker.Item key={s.id} label={s.name} value={s.id} />)}
        </Picker>
      </View>

      <Text style={styles.label}>Max Marks</Text>
      <TextInput style={styles.input} value={maxMarks} onChangeText={setMaxMarks} keyboardType="numeric" />

      <TouchableOpacity style={styles.loadBtn} onPress={loadGrid}>
        <Text style={styles.loadBtnText}>{loadingGrid ? 'Loading...' : 'Load Students'}</Text>
      </TouchableOpacity>

      {grid.length > 0 && (
        <View style={styles.gridSection}>
          <Text style={styles.sectionTitle}>Enter Marks ({grid.length} students)</Text>
          {grid.map((student, index) => (
            <View key={student.student_id} style={styles.markRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.studentName}>{index + 1}. {student.student_name}</Text>
                <Text style={styles.admNo}>{student.admission_no}</Text>
              </View>
              <TextInput
                style={styles.markInput}
                value={marks[student.student_id] || ''}
                onChangeText={(v) => setMarks(prev => ({ ...prev, [student.student_id]: v }))}
                keyboardType="numeric"
                placeholder="--"
              />
            </View>
          ))}

          <TouchableOpacity style={[styles.loadBtn, { backgroundColor: COLORS.success }]} onPress={handleSave} disabled={saving}>
            <Text style={styles.loadBtnText}>{saving ? 'Saving...' : 'Save Marks'}</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: COLORS.text, marginBottom: 12, marginTop: 8 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 6, marginTop: 10 },
  pickerWrap: { backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, marginBottom: 4 },
  input: { backgroundColor: '#fff', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, fontSize: 15 },
  loadBtn: { backgroundColor: COLORS.primary, padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 16, marginBottom: 8 },
  loadBtnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  gridSection: { marginTop: 16, backgroundColor: '#fff', borderRadius: 10, padding: 14 },
  markRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  studentName: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  admNo: { fontSize: 12, color: COLORS.textSecondary },
  markInput: { width: 70, textAlign: 'center', padding: 8, borderWidth: 1, borderColor: COLORS.border, borderRadius: 6, fontSize: 15, backgroundColor: COLORS.background },
});

export default MarksEntryScreen;
