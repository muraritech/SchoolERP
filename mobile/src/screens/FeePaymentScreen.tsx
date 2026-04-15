import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert, Modal, TextInput,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS } from '../config/constants';

interface FeePayment {
  id: number;
  student_name: string;
  class_name: string;
  amount: number;
  payment_date: string;
  payment_mode: string | null;
  receipt_no: string | null;
  status: string;
  fee_type: string | null;
  term: string | null;
}

interface ClassName { id: number; name: string; }

const FeePaymentScreen = () => {
  const [payments, setPayments] = useState<FeePayment[]>([]);
  const [classNames, setClassNames] = useState<ClassName[]>([]);
  const [selectedClass, setSelectedClass] = useState<number | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [formStudentId, setFormStudentId] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formMode, setFormMode] = useState('cash');
  const [formReceiptNo, setFormReceiptNo] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient.get<ClassName[]>(API_ENDPOINTS.CLASS_NAMES).then(setClassNames).catch(console.error);
  }, []);

  const fetchPayments = async () => {
    try {
      let url = `${API_ENDPOINTS.FEE_PAYMENT}`;
      const params: string[] = [];
      if (selectedClass) params.push(`class_name_id=${selectedClass}`);
      if (selectedStatus) params.push(`status=${selectedStatus}`);
      if (params.length) url += '?' + params.join('&');
      const data = await apiClient.get<FeePayment[]>(url);
      setPayments(data);
    } catch (error) { console.error(error); }
    finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchPayments(); }, [selectedClass, selectedStatus]);

  const handleRecordPayment = async () => {
    if (!formStudentId || !formAmount) {
      Alert.alert('Error', 'Student ID and amount are required'); return;
    }
    setSaving(true);
    try {
      await apiClient.post(`${API_ENDPOINTS.FEE_PAYMENT}`, {
        student_id: parseInt(formStudentId),
        amount: parseFloat(formAmount),
        payment_mode: formMode,
        receipt_no: formReceiptNo || null,
      });
      setShowForm(false); resetForm(); fetchPayments();
      Alert.alert('Success', 'Payment recorded');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed');
    } finally { setSaving(false); }
  };

  const resetForm = () => { setFormStudentId(''); setFormAmount(''); setFormMode('cash'); setFormReceiptNo(''); };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'paid': return COLORS.success;
      case 'pending': return COLORS.warning;
      case 'overdue': return COLORS.error;
      default: return COLORS.textSecondary;
    }
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.filterRow}>
        <View style={[styles.pickerWrap, { flex: 1, marginRight: 8 }]}>
          <Picker selectedValue={selectedClass} onValueChange={(v) => { setSelectedClass(v); setLoading(true); }} style={{ height: 44 }}>
            <Picker.Item label="All Classes" value={null} />
            {classNames.map(c => <Picker.Item key={c.id} label={c.name} value={c.id} />)}
          </Picker>
        </View>
        <View style={[styles.pickerWrap, { flex: 1 }]}>
          <Picker selectedValue={selectedStatus} onValueChange={(v) => { setSelectedStatus(v); setLoading(true); }} style={{ height: 44 }}>
            <Picker.Item label="All Status" value={null} />
            <Picker.Item label="Paid" value="paid" />
            <Picker.Item label="Pending" value="pending" />
            <Picker.Item label="Overdue" value="overdue" />
          </Picker>
        </View>
      </View>

      <TouchableOpacity style={styles.addBtn} onPress={() => { resetForm(); setShowForm(true); }}>
        <Text style={styles.addBtnText}>+ Record Payment</Text>
      </TouchableOpacity>

      <FlatList
        data={payments}
        keyExtractor={(item) => item.id.toString()}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchPayments(); }} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.student_name}</Text>
              <Text style={styles.sub}>{item.class_name} | {item.fee_type || 'Fee'} {item.term ? `- ${item.term}` : ''}</Text>
              <Text style={styles.sub}>₹{item.amount?.toLocaleString()} | {item.payment_date?.split('T')[0]}</Text>
              {item.receipt_no && <Text style={styles.sub}>Receipt: {item.receipt_no}</Text>}
            </View>
            <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
              <Text style={styles.statusText}>{item.status}</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No payments found</Text>}
      />

      <Modal visible={showForm} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Record Payment</Text>
            <Text style={styles.label}>Student ID *</Text>
            <TextInput style={styles.input} value={formStudentId} onChangeText={setFormStudentId} keyboardType="numeric" placeholder="Student ID" />
            <Text style={styles.label}>Amount * (₹)</Text>
            <TextInput style={styles.input} value={formAmount} onChangeText={setFormAmount} keyboardType="numeric" placeholder="5000" />
            <Text style={styles.label}>Payment Mode</Text>
            <View style={styles.pickerWrap}>
              <Picker selectedValue={formMode} onValueChange={setFormMode} style={{ height: 44 }}>
                <Picker.Item label="Cash" value="cash" />
                <Picker.Item label="UPI" value="upi" />
                <Picker.Item label="Bank Transfer" value="bank_transfer" />
                <Picker.Item label="Cheque" value="cheque" />
                <Picker.Item label="Online" value="online" />
              </Picker>
            </View>
            <Text style={styles.label}>Receipt No</Text>
            <TextInput style={styles.input} value={formReceiptNo} onChangeText={setFormReceiptNo} placeholder="Receipt number" />
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.addBtn, { flex: 1, marginRight: 8 }]} onPress={handleRecordPayment} disabled={saving}>
                <Text style={styles.addBtnText}>{saving ? 'Saving...' : 'Record'}</Text>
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
  sub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  statusText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  empty: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 40, fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', borderRadius: 12, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 6, marginTop: 10 },
  input: { backgroundColor: COLORS.background, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, fontSize: 15 },
  modalActions: { flexDirection: 'row', marginTop: 20 },
});

export default FeePaymentScreen;
