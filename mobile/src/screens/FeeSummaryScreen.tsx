import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS } from '../config/constants';

interface FeeSummaryItem {
  student_id: number;
  student_name: string;
  admission_no: string;
  class_name: string;
  total_fees: number;
  total_paid: number;
  total_pending: number;
  status: string;
}

interface ClassName { id: number; name: string; }

const FeeSummaryScreen = () => {
  const [summary, setSummary] = useState<FeeSummaryItem[]>([]);
  const [classNames, setClassNames] = useState<ClassName[]>([]);
  const [selectedClass, setSelectedClass] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [totals, setTotals] = useState({ totalFees: 0, totalPaid: 0, totalPending: 0 });

  useEffect(() => {
    apiClient.get<ClassName[]>(API_ENDPOINTS.CLASS_NAMES).then(setClassNames).catch(console.error);
  }, []);

  const fetchSummary = async () => {
    try {
      let url = API_ENDPOINTS.FEE_SUMMARY;
      if (selectedClass) url += `?class_name_id=${selectedClass}`;
      const data = await apiClient.get<any>(url);
      const items = Array.isArray(data) ? data : (data.items || data.students || []);
      setSummary(items);

      let tf = 0, tp = 0, tpn = 0;
      items.forEach((s: FeeSummaryItem) => {
        tf += s.total_fees || 0;
        tp += s.total_paid || 0;
        tpn += s.total_pending || 0;
      });
      setTotals({ totalFees: tf, totalPaid: tp, totalPending: tpn });
    } catch (error) { console.error(error); }
    finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchSummary(); }, [selectedClass]);

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.pickerWrap}>
        <Picker selectedValue={selectedClass} onValueChange={(v) => { setSelectedClass(v); setLoading(true); }} style={{ height: 44 }}>
          <Picker.Item label="All Classes" value={null} />
          {classNames.map(c => <Picker.Item key={c.id} label={c.name} value={c.id} />)}
        </Picker>
      </View>

      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, { backgroundColor: COLORS.info }]}>
          <Text style={styles.summaryLabel}>Total Fees</Text>
          <Text style={styles.summaryValue}>₹{totals.totalFees.toLocaleString()}</Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: COLORS.success }]}>
          <Text style={styles.summaryLabel}>Collected</Text>
          <Text style={styles.summaryValue}>₹{totals.totalPaid.toLocaleString()}</Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: COLORS.error }]}>
          <Text style={styles.summaryLabel}>Pending</Text>
          <Text style={styles.summaryValue}>₹{totals.totalPending.toLocaleString()}</Text>
        </View>
      </View>

      <FlatList
        data={summary}
        keyExtractor={(item) => item.student_id?.toString() || Math.random().toString()}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchSummary(); }} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.student_name}</Text>
              <Text style={styles.sub}>{item.admission_no} | {item.class_name}</Text>
              <View style={styles.amountRow}>
                <Text style={[styles.amount, { color: COLORS.info }]}>₹{item.total_fees?.toLocaleString()}</Text>
                <Text style={[styles.amount, { color: COLORS.success }]}>₹{item.total_paid?.toLocaleString()}</Text>
                <Text style={[styles.amount, { color: COLORS.error }]}>₹{item.total_pending?.toLocaleString()}</Text>
              </View>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No data found</Text>}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  pickerWrap: { backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, marginBottom: 12 },
  summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  summaryCard: { flex: 1, padding: 12, borderRadius: 10, alignItems: 'center' },
  summaryLabel: { color: '#fff', fontSize: 11, fontWeight: '600', marginBottom: 4 },
  summaryValue: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 8, elevation: 1 },
  name: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  amountRow: { flexDirection: 'row', gap: 16, marginTop: 6 },
  amount: { fontSize: 13, fontWeight: '600' },
  empty: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 40, fontSize: 15 },
});

export default FeeSummaryScreen;
