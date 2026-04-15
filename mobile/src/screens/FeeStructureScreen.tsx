import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert, Modal, TextInput,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS } from '../config/constants';

interface FeeStructure {
  id: number;
  class_name: string;
  class_name_id: number;
  academic_year_name: string;
  academic_year_id: number;
  fee_type: string;
  term: string | null;
  amount: number;
  due_date: string | null;
  is_active: boolean;
}

interface ClassName { id: number; name: string; }
interface AcademicYear { id: number; name: string; is_current: boolean; }

const FeeStructureScreen = () => {
  const [structures, setStructures] = useState<FeeStructure[]>([]);
  const [classNames, setClassNames] = useState<ClassName[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedClass, setSelectedClass] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [formClassId, setFormClassId] = useState<number | null>(null);
  const [formYearId, setFormYearId] = useState<number | null>(null);
  const [formFeeType, setFormFeeType] = useState('tuition');
  const [formTerm, setFormTerm] = useState('Term 1');
  const [formAmount, setFormAmount] = useState('');
  const [formDueDate, setFormDueDate] = useState('');
  const [editId, setEditId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        const [cnData, ayData] = await Promise.all([
          apiClient.get<ClassName[]>(API_ENDPOINTS.CLASS_NAMES),
          apiClient.get<AcademicYear[]>(API_ENDPOINTS.ACADEMIC_YEARS),
        ]);
        setClassNames(cnData);
        setAcademicYears(ayData);
        const current = ayData.find((y: AcademicYear) => y.is_current);
        if (current) { setSelectedYear(current.id); setFormYearId(current.id); }
      } catch (error) { console.error(error); }
    };
    init();
  }, []);

  const fetchStructures = async () => {
    try {
      let url = `${API_ENDPOINTS.FEE_STRUCTURE}`;
      const params: string[] = [];
      if (selectedYear) params.push(`academic_year_id=${selectedYear}`);
      if (selectedClass) params.push(`class_name_id=${selectedClass}`);
      if (params.length) url += '?' + params.join('&');
      const data = await apiClient.get<FeeStructure[]>(url);
      setStructures(data);
    } catch (error) { console.error(error); }
    finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchStructures(); }, [selectedYear, selectedClass]);

  const handleSave = async () => {
    if (!formClassId || !formYearId || !formAmount) {
      Alert.alert('Error', 'Class, year and amount are required'); return;
    }
    setSaving(true);
    try {
      const body = {
        class_name_id: formClassId, academic_year_id: formYearId,
        fee_type: formFeeType, term: formTerm, amount: parseFloat(formAmount),
        due_date: formDueDate || null,
      };
      if (editId) {
        await apiClient.put(`${API_ENDPOINTS.FEE_STRUCTURE}/${editId}`, body);
      } else {
        await apiClient.post(`${API_ENDPOINTS.FEE_STRUCTURE}`, body);
      }
      setShowForm(false); resetForm(); fetchStructures();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to save');
    } finally { setSaving(false); }
  };

  const resetForm = () => {
    setFormClassId(null); setFormFeeType('tuition'); setFormTerm('Term 1');
    setFormAmount(''); setFormDueDate(''); setEditId(null);
  };

  const handleEdit = (f: FeeStructure) => {
    setFormClassId(f.class_name_id); setFormYearId(f.academic_year_id);
    setFormFeeType(f.fee_type); setFormTerm(f.term || '');
    setFormAmount(f.amount.toString()); setFormDueDate(f.due_date?.split('T')[0] || '');
    setEditId(f.id); setShowForm(true);
  };

  const handleDelete = (id: number) => {
    Alert.alert('Delete', 'Remove this fee structure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try { await apiClient.delete(`${API_ENDPOINTS.FEE_STRUCTURE}/${id}`); fetchStructures(); }
        catch (e: any) { Alert.alert('Error', e.response?.data?.detail || 'Failed'); }
      }},
    ]);
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.filterRow}>
        <View style={[styles.pickerWrap, { flex: 1, marginRight: 8 }]}>
          <Picker selectedValue={selectedYear} onValueChange={(v) => { setSelectedYear(v); setLoading(true); }} style={{ height: 44 }}>
            {academicYears.map(y => <Picker.Item key={y.id} label={y.name} value={y.id} />)}
          </Picker>
        </View>
        <View style={[styles.pickerWrap, { flex: 1 }]}>
          <Picker selectedValue={selectedClass} onValueChange={(v) => { setSelectedClass(v); setLoading(true); }} style={{ height: 44 }}>
            <Picker.Item label="All Classes" value={null} />
            {classNames.map(c => <Picker.Item key={c.id} label={c.name} value={c.id} />)}
          </Picker>
        </View>
      </View>

      <TouchableOpacity style={styles.addBtn} onPress={() => { resetForm(); setShowForm(true); }}>
        <Text style={styles.addBtnText}>+ Add Fee Structure</Text>
      </TouchableOpacity>

      <FlatList
        data={structures}
        keyExtractor={(item) => item.id.toString()}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchStructures(); }} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.class_name} - {item.fee_type}</Text>
              <Text style={styles.sub}>{item.term || 'Annual'} | ₹{item.amount?.toLocaleString()}</Text>
              {item.due_date && <Text style={styles.sub}>Due: {item.due_date.split('T')[0]}</Text>}
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity onPress={() => handleEdit(item)}><Text style={styles.actionIcon}>✏️</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => handleDelete(item.id)}><Text style={styles.actionIcon}>🗑️</Text></TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No fee structures found</Text>}
      />

      <Modal visible={showForm} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{editId ? 'Edit Fee Structure' : 'Add Fee Structure'}</Text>
            <Text style={styles.label}>Class *</Text>
            <View style={styles.pickerWrap}>
              <Picker selectedValue={formClassId} onValueChange={setFormClassId} style={{ height: 44 }}>
                <Picker.Item label="Select Class" value={null} />
                {classNames.map(c => <Picker.Item key={c.id} label={c.name} value={c.id} />)}
              </Picker>
            </View>
            <Text style={styles.label}>Fee Type</Text>
            <View style={styles.pickerWrap}>
              <Picker selectedValue={formFeeType} onValueChange={setFormFeeType} style={{ height: 44 }}>
                <Picker.Item label="Tuition" value="tuition" />
                <Picker.Item label="Transport" value="transport" />
                <Picker.Item label="Books" value="books" />
                <Picker.Item label="Uniform" value="uniform" />
                <Picker.Item label="Other" value="other" />
              </Picker>
            </View>
            <Text style={styles.label}>Term</Text>
            <View style={styles.pickerWrap}>
              <Picker selectedValue={formTerm} onValueChange={setFormTerm} style={{ height: 44 }}>
                <Picker.Item label="Term 1" value="Term 1" />
                <Picker.Item label="Term 2" value="Term 2" />
                <Picker.Item label="Term 3" value="Term 3" />
                <Picker.Item label="Annual" value="Annual" />
              </Picker>
            </View>
            <Text style={styles.label}>Amount * (₹)</Text>
            <TextInput style={styles.input} value={formAmount} onChangeText={setFormAmount} keyboardType="numeric" placeholder="5000" />
            <Text style={styles.label}>Due Date (YYYY-MM-DD)</Text>
            <TextInput style={styles.input} value={formDueDate} onChangeText={setFormDueDate} placeholder="2024-07-15" />
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.addBtn, { flex: 1, marginRight: 8 }]} onPress={handleSave} disabled={saving}>
                <Text style={styles.addBtnText}>{saving ? 'Saving...' : 'Save'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.addBtn, { flex: 1, backgroundColor: COLORS.textSecondary }]} onPress={() => setShowForm(false)}>
                <Text style={styles.addBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  filterRow: { flexDirection: 'row', marginBottom: 12 },
  pickerWrap: { backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: COLORS.border },
  addBtn: { backgroundColor: COLORS.primary, padding: 14, borderRadius: 8, alignItems: 'center', marginBottom: 12 },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 8, flexDirection: 'row', alignItems: 'center', elevation: 1 },
  name: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  sub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  actionIcon: { fontSize: 18, padding: 4 },
  empty: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 40, fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', borderRadius: 12, padding: 20, maxHeight: '85%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 6, marginTop: 10 },
  input: { backgroundColor: COLORS.background, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, fontSize: 15 },
  modalActions: { flexDirection: 'row', marginTop: 20 },
});

export default FeeStructureScreen;
