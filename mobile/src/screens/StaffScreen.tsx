import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, TextInput,
} from 'react-native';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS } from '../config/constants';

interface Staff {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  department_name: string | null;
  designation: string | null;
  joining_date: string | null;
  is_active: boolean;
}

const StaffScreen = () => {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [filtered, setFiltered] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const fetchStaff = async () => {
    try {
      const data = await apiClient.get<Staff[]>(API_ENDPOINTS.STAFF_LIST);
      setStaff(data);
      setFiltered(data);
    } catch (error) {
      console.error('Failed to fetch staff:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchStaff(); }, []);

  useEffect(() => {
    if (!search.trim()) { setFiltered(staff); return; }
    const q = search.toLowerCase();
    setFiltered(staff.filter(s =>
      s.name?.toLowerCase().includes(q) ||
      s.phone?.includes(q) ||
      s.department_name?.toLowerCase().includes(q)
    ));
  }, [search, staff]);

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.searchInput}
        placeholder="Search staff by name, phone, department..."
        value={search}
        onChangeText={setSearch}
      />
      <Text style={styles.count}>Total: {filtered.length} staff</Text>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id.toString()}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchStaff(); }} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{item.name?.charAt(0) || 'S'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              {item.designation ? <Text style={styles.sub}>{item.designation}</Text> : null}
              {item.department_name ? <Text style={styles.sub}>📁 {item.department_name}</Text> : null}
              {item.phone ? <Text style={styles.sub}>📱 {item.phone}</Text> : null}
              {item.email ? <Text style={styles.sub}>📧 {item.email}</Text> : null}
            </View>
            <View style={[styles.statusBadge, { backgroundColor: item.is_active ? COLORS.success : COLORS.error }]}>
              <Text style={styles.statusText}>{item.is_active ? 'Active' : 'Inactive'}</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No staff found</Text>}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  searchInput: { backgroundColor: '#fff', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, fontSize: 15, marginBottom: 8 },
  count: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 12, textAlign: 'right' },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 8, flexDirection: 'row', alignItems: 'center', elevation: 1 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  name: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  statusText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  empty: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 40, fontSize: 15 },
});

export default StaffScreen;
