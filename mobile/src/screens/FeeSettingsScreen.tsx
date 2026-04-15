import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, TextInput,
} from 'react-native';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS } from '../config/constants';

interface TermDueDate {
  id?: number;
  term: string;
  due_date: string;
}

const FeeSettingsScreen = () => {
  const [dueDates, setDueDates] = useState<TermDueDate[]>([
    { term: 'Term 1', due_date: '' },
    { term: 'Term 2', due_date: '' },
    { term: 'Term 3', due_date: '' },
  ]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingPush, setSendingPush] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);

  useEffect(() => {
    const fetchDueDates = async () => {
      try {
        const data = await apiClient.get<TermDueDate[]>(API_ENDPOINTS.TERM_DUE_DATES);
        if (Array.isArray(data) && data.length > 0) {
          setDueDates(data.map((d: TermDueDate) => ({
            ...d,
            due_date: d.due_date?.split('T')[0] || '',
          })));
        }
      } catch (error) {
        console.error('Failed to fetch due dates:', error);
      } finally { setLoading(false); }
    };
    fetchDueDates();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.post(API_ENDPOINTS.TERM_DUE_DATES, dueDates);
      Alert.alert('Success', 'Due dates saved');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to save');
    } finally { setSaving(false); }
  };

  const handleSendPush = async () => {
    setSendingPush(true);
    try {
      const result = await apiClient.post(API_ENDPOINTS.SEND_FEE_REMINDERS, {});
      Alert.alert('Success', `Push notifications sent: ${result.sent || 0}, skipped: ${result.skipped || 0}`);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to send');
    } finally { setSendingPush(false); }
  };

  const handleSendEmail = async () => {
    setSendingEmail(true);
    try {
      const result = await apiClient.post(API_ENDPOINTS.SEND_FEE_EMAILS, {});
      Alert.alert('Success', `Emails sent: ${result.sent || 0}, skipped: ${result.skipped || 0}`);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to send');
    } finally { setSendingEmail(false); }
  };

  const updateDueDate = (index: number, date: string) => {
    const updated = [...dueDates];
    updated[index] = { ...updated[index], due_date: date };
    setDueDates(updated);
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.sectionTitle}>Term Due Dates</Text>
      <Text style={styles.hint}>Set the due dates for each term. Students will be notified when fees are overdue.</Text>

      {dueDates.map((item, index) => (
        <View key={item.term} style={styles.termRow}>
          <Text style={styles.termLabel}>{item.term}</Text>
          <TextInput
            style={styles.dateInput}
            value={item.due_date}
            onChangeText={(v) => updateDueDate(index, v)}
            placeholder="YYYY-MM-DD"
          />
        </View>
      ))}

      <TouchableOpacity style={[styles.btn, { backgroundColor: COLORS.primary }]} onPress={handleSave} disabled={saving}>
        <Text style={styles.btnText}>{saving ? 'Saving...' : '💾 Save Due Dates'}</Text>
      </TouchableOpacity>

      <View style={styles.separator} />

      <Text style={styles.sectionTitle}>Send Fee Reminders</Text>
      <Text style={styles.hint}>Manually send fee reminders to parents with pending fees.</Text>

      <TouchableOpacity style={[styles.btn, { backgroundColor: '#4f46e5' }]} onPress={handleSendPush} disabled={sendingPush}>
        <Text style={styles.btnText}>{sendingPush ? 'Sending...' : '🔔 Send Push Notifications'}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={[styles.btn, { backgroundColor: '#ea580c' }]} onPress={handleSendEmail} disabled={sendingEmail}>
        <Text style={styles.btnText}>{sendingEmail ? 'Sending...' : '📧 Send Fee Emails'}</Text>
      </TouchableOpacity>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, marginBottom: 8, marginTop: 8 },
  hint: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 16 },
  termRow: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 8, flexDirection: 'row', alignItems: 'center', elevation: 1 },
  termLabel: { fontSize: 15, fontWeight: '600', color: COLORS.text, width: 80 },
  dateInput: { flex: 1, backgroundColor: COLORS.background, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, fontSize: 14 },
  btn: { padding: 16, borderRadius: 10, alignItems: 'center', marginBottom: 12 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  separator: { height: 1, backgroundColor: COLORS.border, marginVertical: 20 },
});

export default FeeSettingsScreen;
