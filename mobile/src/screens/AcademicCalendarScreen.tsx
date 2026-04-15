import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert, Modal, TextInput,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS } from '../config/constants';

interface CalendarEvent {
  id: number;
  title: string;
  description: string | null;
  event_date: string;
  event_type: string | null;
  is_holiday: boolean;
}

interface AcademicYear { id: number; name: string; is_current: boolean; }

const AcademicCalendarScreen = () => {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formType, setFormType] = useState('event');
  const [editId, setEditId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const months = [
    {v: null, l: 'All Months'}, {v: 1, l: 'January'}, {v: 2, l: 'February'}, {v: 3, l: 'March'},
    {v: 4, l: 'April'}, {v: 5, l: 'May'}, {v: 6, l: 'June'}, {v: 7, l: 'July'},
    {v: 8, l: 'August'}, {v: 9, l: 'September'}, {v: 10, l: 'October'}, {v: 11, l: 'November'}, {v: 12, l: 'December'},
  ];

  useEffect(() => {
    apiClient.get<AcademicYear[]>(API_ENDPOINTS.ACADEMIC_YEARS).then(data => {
      setAcademicYears(data);
      const current = data.find((y: AcademicYear) => y.is_current);
      if (current) setSelectedYear(current.id);
    }).catch(console.error);
  }, []);

  const fetchEvents = async () => {
    try {
      let url = API_ENDPOINTS.ACADEMIC_CALENDAR;
      const params: string[] = [];
      if (selectedYear) params.push(`academic_year_id=${selectedYear}`);
      if (selectedMonth) params.push(`month=${selectedMonth}`);
      if (params.length) url += '?' + params.join('&');
      const data = await apiClient.get<CalendarEvent[]>(url);
      setEvents(data);
    } catch (error) {
      console.error('Failed to fetch calendar:', error);
    } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchEvents(); }, [selectedYear, selectedMonth]);

  const handleSave = async () => {
    if (!formTitle.trim() || !formDate) {
      Alert.alert('Error', 'Title and date are required'); return;
    }
    setSaving(true);
    try {
      const body: any = {
        title: formTitle, description: formDesc || null,
        event_date: formDate, event_type: formType,
        academic_year_id: selectedYear,
      };
      if (editId) {
        await apiClient.put(`${API_ENDPOINTS.ACADEMIC_CALENDAR}/${editId}`, body);
      } else {
        await apiClient.post(API_ENDPOINTS.ACADEMIC_CALENDAR, body);
      }
      setShowForm(false); resetForm(); fetchEvents();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to save');
    } finally { setSaving(false); }
  };

  const resetForm = () => { setFormTitle(''); setFormDesc(''); setFormDate(''); setFormType('event'); setEditId(null); };

  const handleEdit = (e: CalendarEvent) => {
    setFormTitle(e.title); setFormDesc(e.description || '');
    setFormDate(e.event_date?.split('T')[0] || ''); setFormType(e.event_type || 'event');
    setEditId(e.id); setShowForm(true);
  };

  const handleDelete = (id: number) => {
    Alert.alert('Delete', 'Remove this event?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try { await apiClient.delete(`${API_ENDPOINTS.ACADEMIC_CALENDAR}/${id}`); fetchEvents(); }
        catch (e: any) { Alert.alert('Error', e.response?.data?.detail || 'Failed'); }
      }},
    ]);
  };

  const getTypeColor = (type: string | null) => {
    switch (type) {
      case 'holiday': return COLORS.error;
      case 'exam': return COLORS.warning;
      case 'event': return COLORS.info;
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
          <Picker selectedValue={selectedYear} onValueChange={(v) => { setSelectedYear(v); setLoading(true); }} style={{ height: 44 }}>
            {academicYears.map(y => <Picker.Item key={y.id} label={y.name} value={y.id} />)}
          </Picker>
        </View>
        <View style={[styles.pickerWrap, { flex: 1 }]}>
          <Picker selectedValue={selectedMonth} onValueChange={(v) => { setSelectedMonth(v); setLoading(true); }} style={{ height: 44 }}>
            {months.map(m => <Picker.Item key={String(m.v)} label={m.l} value={m.v} />)}
          </Picker>
        </View>
      </View>

      <TouchableOpacity style={styles.addBtn} onPress={() => { resetForm(); setShowForm(true); }}>
        <Text style={styles.addBtnText}>+ Add Event</Text>
      </TouchableOpacity>

      <FlatList
        data={events}
        keyExtractor={(item) => item.id.toString()}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchEvents(); }} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={[styles.typeBadge, { backgroundColor: getTypeColor(item.event_type) }]}>
              <Text style={styles.typeText}>{item.event_type || 'event'}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.name}>{item.title}</Text>
              <Text style={styles.sub}>{item.event_date?.split('T')[0]}</Text>
              {item.description ? <Text style={styles.sub}>{item.description}</Text> : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity onPress={() => handleEdit(item)}><Text style={styles.actionIcon}>✏️</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => handleDelete(item.id)}><Text style={styles.actionIcon}>🗑️</Text></TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No events found</Text>}
      />

      <Modal visible={showForm} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{editId ? 'Edit Event' : 'Add Event'}</Text>
            <Text style={styles.label}>Title *</Text>
            <TextInput style={styles.input} value={formTitle} onChangeText={setFormTitle} placeholder="Event title" />
            <Text style={styles.label}>Date * (YYYY-MM-DD)</Text>
            <TextInput style={styles.input} value={formDate} onChangeText={setFormDate} placeholder="2024-08-15" />
            <Text style={styles.label}>Type</Text>
            <View style={styles.pickerWrap}>
              <Picker selectedValue={formType} onValueChange={setFormType} style={{ height: 44 }}>
                <Picker.Item label="Event" value="event" />
                <Picker.Item label="Holiday" value="holiday" />
                <Picker.Item label="Exam" value="exam" />
              </Picker>
            </View>
            <Text style={styles.label}>Description</Text>
            <TextInput style={[styles.input, { height: 80 }]} value={formDesc} onChangeText={setFormDesc} placeholder="Description" multiline />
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
  typeBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  typeText: { color: '#fff', fontSize: 10, fontWeight: '600', textTransform: 'uppercase' },
  name: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  actionIcon: { fontSize: 18, padding: 4 },
  empty: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 40, fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', borderRadius: 12, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: COLORS.background, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, fontSize: 15 },
  modalActions: { flexDirection: 'row', marginTop: 20 },
});

export default AcademicCalendarScreen;
