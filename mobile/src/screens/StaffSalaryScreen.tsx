import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert, Modal, TextInput, ScrollView,
} from 'react-native';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS } from '../config/constants';

interface SalaryRecord {
  id: number;
  staff_name: string;
  month: number;
  year: number;
  basic_salary: number;
  allowances: number;
  deductions: number;
  net_salary: number;
  status: string;
}

interface StaffMember {
  id: number;
  name: string;
  basic_salary?: number;
}

const StaffSalaryScreen = () => {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCalc, setShowCalc] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [calculating, setCalculating] = useState(false);
  const [calcResult, setCalcResult] = useState<any>(null);

  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  const fetchStaff = async () => {
    try {
      const data = await apiClient.get<StaffMember[]>(API_ENDPOINTS.STAFF_LIST);
      setStaff(data);
    } catch (error) {
      console.error('Failed to fetch staff:', error);
    } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchStaff(); }, []);

  const handleCalculate = async () => {
    setCalculating(true);
    try {
      const result = await apiClient.post(`${API_ENDPOINTS.STAFF_SALARY}/calculate`, {
        month: selectedMonth,
        year: selectedYear,
      });
      setCalcResult(result);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Calculation failed');
    } finally { setCalculating(false); }
  };

  const handleSaveSalary = async () => {
    try {
      await apiClient.post(`${API_ENDPOINTS.STAFF_SALARY}/save`, {
        month: selectedMonth,
        year: selectedYear,
      });
      Alert.alert('Success', 'Salary records saved successfully');
      setShowCalc(false);
      setCalcResult(null);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to save');
    }
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.calcBtn} onPress={() => setShowCalc(true)}>
        <Text style={styles.calcBtnText}>Calculate Salary</Text>
      </TouchableOpacity>

      <Text style={styles.count}>Total Staff: {staff.length}</Text>

      <FlatList
        data={staff}
        keyExtractor={(item) => item.id.toString()}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchStaff(); }} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{item.name?.charAt(0)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              {item.basic_salary ? (
                <Text style={styles.sub}>Basic: ₹{item.basic_salary?.toLocaleString()}</Text>
              ) : null}
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No staff found</Text>}
      />

      <Modal visible={showCalc} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Calculate Salary</Text>
            <ScrollView>
              <Text style={styles.label}>Month</Text>
              <View style={styles.monthRow}>
                {months.map((m, i) => (
                  <TouchableOpacity
                    key={i}
                    style={[styles.monthBtn, selectedMonth === i + 1 && styles.monthBtnActive]}
                    onPress={() => setSelectedMonth(i + 1)}
                  >
                    <Text style={[styles.monthText, selectedMonth === i + 1 && styles.monthTextActive]}>{m}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Year</Text>
              <TextInput
                style={styles.input}
                value={selectedYear.toString()}
                onChangeText={(t) => setSelectedYear(parseInt(t) || selectedYear)}
                keyboardType="numeric"
              />

              {calcResult && (
                <View style={styles.resultBox}>
                  <Text style={styles.resultTitle}>Calculation Result</Text>
                  <Text style={styles.resultText}>
                    {JSON.stringify(calcResult, null, 2)}
                  </Text>
                  <TouchableOpacity style={[styles.calcBtn, { backgroundColor: COLORS.success }]} onPress={handleSaveSalary}>
                    <Text style={styles.calcBtnText}>Save Salary Records</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.calcBtn, { flex: 1, marginRight: 8, backgroundColor: COLORS.info }]}
                onPress={handleCalculate}
                disabled={calculating}
              >
                <Text style={styles.calcBtnText}>{calculating ? 'Calculating...' : 'Calculate'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.calcBtn, { flex: 1, backgroundColor: COLORS.textSecondary }]}
                onPress={() => { setShowCalc(false); setCalcResult(null); }}
              >
                <Text style={styles.calcBtnText}>Close</Text>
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
  calcBtn: { backgroundColor: COLORS.primary, padding: 14, borderRadius: 8, alignItems: 'center', marginBottom: 12 },
  calcBtnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  count: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 12 },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 8, flexDirection: 'row', alignItems: 'center', elevation: 1 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.secondary, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  name: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  sub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  empty: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 40, fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', borderRadius: 12, padding: 20, maxHeight: '80%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 8, marginTop: 12 },
  input: { backgroundColor: COLORS.background, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, fontSize: 15 },
  monthRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  monthBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border },
  monthBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  monthText: { fontSize: 13, color: COLORS.text },
  monthTextActive: { color: '#fff', fontWeight: '600' },
  resultBox: { backgroundColor: COLORS.background, padding: 12, borderRadius: 8, marginTop: 12 },
  resultTitle: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  resultText: { fontSize: 12, color: COLORS.textSecondary, fontFamily: 'monospace' },
  modalActions: { flexDirection: 'row', marginTop: 16 },
});

export default StaffSalaryScreen;
