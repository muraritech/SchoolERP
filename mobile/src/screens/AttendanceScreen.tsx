import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS, ROLES } from '../config/constants';
import { Attendance } from '../types';
import OfflineIndicator from '../components/OfflineIndicator';
import { demoAttendance } from '../services/demoData';

interface ChildAttendance {
  student_id: number;
  student_name: string;
  admission_number: string;
  class_name: string | null;
  status: string;
  scan_time: string | null;
}

interface DayAttendance {
  date: string;
  day: number;
  weekday: string;
  status: string;
  scan_time: string | null;
}

interface AttendanceSummary {
  present: number;
  absent: number;
  late: number;
  total_days: number;
}

interface ChildMonthAttendance {
  student_id: number;
  student_name: string;
  admission_number: string;
  class_name: string | null;
  summary: AttendanceSummary;
  days: DayAttendance[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const AttendanceScreen = () => {
  const { isDemoMode, user } = useAuth();
  const isParent = user?.role === ROLES.PARENT;
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [monthData, setMonthData] = useState<ChildMonthAttendance[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [showMonthPicker, setShowMonthPicker] = useState(false);

  const fetchParentAttendance = async () => {
    try {
      setLoading(true);
      const data = await apiClient.get<{ month: number; year: number; students: ChildMonthAttendance[] }>(
        `${API_ENDPOINTS.MY_CHILDREN_ATTENDANCE}?month=${selectedMonth}&year=${selectedYear}`
      );
      setMonthData(data.students);
    } catch (error) {
      console.error('Failed to fetch attendance:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAdminAttendance = async () => {
    if (isDemoMode) {
      setAttendance(demoAttendance);
      setLoading(false);
      return;
    }
    try {
      const dateStr = selectedDate.toISOString().split('T')[0];
      const data = await apiClient.get<Attendance[]>(
        `${API_ENDPOINTS.ATTENDANCE}?date=${dateStr}`
      );
      setAttendance(data);
    } catch (error) {
      console.error('Failed to fetch attendance:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isParent) {
      fetchParentAttendance();
    } else {
      fetchAdminAttendance();
    }
  }, [isParent ? `${selectedMonth}-${selectedYear}` : selectedDate]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'present':
        return COLORS.success;
      case 'absent':
        return COLORS.error;
      case 'late':
        return COLORS.warning;
      case 'leave':
        return COLORS.info;
      default:
        return COLORS.textSecondary;
    }
  };

  const renderAttendanceItem = ({ item }: { item: Attendance }) => (
    <View style={styles.attendanceCard}>
      <View style={styles.studentInfo}>
        <Text style={styles.studentName}>
          {item.student?.first_name} {item.student?.last_name}
        </Text>
        <Text style={styles.admissionNo}>
          {item.student?.admission_number}
        </Text>
      </View>
      <View
        style={[
          styles.statusBadge,
          { backgroundColor: getStatusColor(item.status) },
        ]}
      >
        <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
      </View>
    </View>
  );

  const renderChildAttendance = ({ item }: { item: ChildAttendance }) => (
    <View style={styles.attendanceCard}>
      <View style={styles.studentInfo}>
        <Text style={styles.studentName}>{item.student_name}</Text>
        <Text style={styles.admissionNo}>{item.admission_number}</Text>
        {item.class_name && (
          <Text style={styles.admissionNo}>{item.class_name}</Text>
        )}
        {item.scan_time && (
          <Text style={styles.admissionNo}>
            Scanned: {new Date(item.scan_time).toLocaleTimeString()}
          </Text>
        )}
      </View>
      <View
        style={[
          styles.statusBadge,
          { backgroundColor: getStatusColor(item.status) },
        ]}
      >
        <Text style={styles.statusText}>
          {item.status === 'not_marked' ? 'NOT MARKED' : item.status.toUpperCase()}
        </Text>
      </View>
    </View>
  );

  const changeMonth = (delta: number) => {
    let m = selectedMonth + delta;
    let y = selectedYear;
    if (m > 12) { m = 1; y++; }
    if (m < 1) { m = 12; y--; }
    setSelectedMonth(m);
    setSelectedYear(y);
  };

  const getDayStatusColor = (status: string) => {
    switch (status) {
      case 'present': return COLORS.success;
      case 'absent': return COLORS.error;
      case 'late': return COLORS.warning;
      default: return '#e5e7eb';
    }
  };

  const getDayStatusTextColor = (status: string) => {
    return status === 'not_marked' ? COLORS.textSecondary : '#fff';
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (isParent) {
    return (
      <View style={{ flex: 1 }}>
        <OfflineIndicator />
        <ScrollView style={styles.container}>
          {/* Month/Year Selector */}
          <View style={styles.monthSelector}>
            <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.arrowBtn}>
              <Text style={styles.arrowText}>◀</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowMonthPicker(!showMonthPicker)}>
              <Text style={styles.monthYearText}>
                {MONTHS[selectedMonth - 1]} {selectedYear}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => changeMonth(1)} style={styles.arrowBtn}>
              <Text style={styles.arrowText}>▶</Text>
            </TouchableOpacity>
          </View>

          {/* Month Picker Grid */}
          {showMonthPicker && (
            <View style={styles.monthPickerContainer}>
              {/* Year row */}
              <View style={styles.yearRow}>
                <TouchableOpacity onPress={() => setSelectedYear(selectedYear - 1)}>
                  <Text style={styles.yearArrow}>◀</Text>
                </TouchableOpacity>
                <Text style={styles.yearText}>{selectedYear}</Text>
                <TouchableOpacity onPress={() => setSelectedYear(selectedYear + 1)}>
                  <Text style={styles.yearArrow}>▶</Text>
                </TouchableOpacity>
              </View>
              {/* Month grid */}
              <View style={styles.monthGrid}>
                {MONTHS.map((m, idx) => (
                  <TouchableOpacity
                    key={m}
                    style={[
                      styles.monthCell,
                      idx + 1 === selectedMonth && styles.monthCellActive,
                    ]}
                    onPress={() => { setSelectedMonth(idx + 1); setShowMonthPicker(false); }}
                  >
                    <Text style={[
                      styles.monthCellText,
                      idx + 1 === selectedMonth && styles.monthCellTextActive,
                    ]}>{m}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Per-student attendance */}
          {monthData.map((child) => (
            <View key={child.student_id} style={styles.childCard}>
              <View style={styles.childHeader}>
                <View>
                  <Text style={styles.childName}>{child.student_name}</Text>
                  <Text style={styles.childClass}>
                    {child.class_name} | {child.admission_number}
                  </Text>
                </View>
              </View>

              {/* Summary */}
              <View style={styles.summaryRow}>
                <View style={[styles.summaryPill, { backgroundColor: COLORS.success }]}>
                  <Text style={styles.summaryPillText}>P: {child.summary.present}</Text>
                </View>
                <View style={[styles.summaryPill, { backgroundColor: COLORS.error }]}>
                  <Text style={styles.summaryPillText}>A: {child.summary.absent}</Text>
                </View>
                <View style={[styles.summaryPill, { backgroundColor: COLORS.warning }]}>
                  <Text style={styles.summaryPillText}>L: {child.summary.late}</Text>
                </View>
                <View style={[styles.summaryPill, { backgroundColor: COLORS.info }]}>
                  <Text style={styles.summaryPillText}>
                    {child.summary.present + child.summary.late > 0
                      ? Math.round(((child.summary.present + child.summary.late) / child.summary.total_days) * 100)
                      : 0}%
                  </Text>
                </View>
              </View>

              {/* Day grid */}
              <View style={styles.dayGrid}>
                {child.days.map((day) => (
                  <View key={day.day} style={styles.dayCell}>
                    <Text style={styles.dayWeekday}>{day.weekday}</Text>
                    <View style={[styles.dayCircle, { backgroundColor: getDayStatusColor(day.status) }]}>
                      <Text style={[styles.dayNumber, { color: getDayStatusTextColor(day.status) }]}>
                        {day.day}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Legend */}
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: COLORS.success }]} />
                  <Text style={styles.legendText}>Present</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: COLORS.error }]} />
                  <Text style={styles.legendText}>Absent</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: COLORS.warning }]} />
                  <Text style={styles.legendText}>Late</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#e5e7eb' }]} />
                  <Text style={styles.legendText}>N/A</Text>
                </View>
              </View>
            </View>
          ))}

          {monthData.length === 0 && (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No children linked to your account</Text>
            </View>
          )}
        </ScrollView>
      </View>
    );
  }

  const presentCount = attendance.filter((a) => a.status === 'present').length;
  const absentCount = attendance.filter((a) => a.status === 'absent').length;
  const lateCount = attendance.filter((a) => a.status === 'late').length;

  return (
    <View style={{ flex: 1 }}>
      <OfflineIndicator />
      <View style={styles.container}>
        <View style={styles.header}>
        <Text style={styles.dateText}>
          {selectedDate.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </Text>
      </View>

      <View style={styles.summaryContainer}>
        <View style={[styles.summaryCard, { backgroundColor: COLORS.success }]}>
          <Text style={styles.summaryValue}>{presentCount}</Text>
          <Text style={styles.summaryLabel}>Present</Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: COLORS.error }]}>
          <Text style={styles.summaryValue}>{absentCount}</Text>
          <Text style={styles.summaryLabel}>Absent</Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: COLORS.warning }]}>
          <Text style={styles.summaryValue}>{lateCount}</Text>
          <Text style={styles.summaryLabel}>Late</Text>
        </View>
      </View>

      <FlatList
        data={attendance}
        renderItem={renderAttendanceItem}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No attendance records found</Text>
          </View>
        }
      />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dateText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
  },
  summaryContainer: {
    flexDirection: 'row',
    padding: 16,
    justifyContent: 'space-between',
  },
  summaryCard: {
    flex: 1,
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 4,
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#ffffff',
    fontWeight: '600',
  },
  listContainer: {
    padding: 16,
  },
  attendanceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  admissionNo: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  // Parent month-wise styles
  monthSelector: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  arrowBtn: {
    padding: 8,
  },
  arrowText: {
    fontSize: 18,
    color: '#fff',
    fontWeight: 'bold',
  },
  monthYearText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    marginHorizontal: 20,
  },
  monthPickerContainer: {
    backgroundColor: COLORS.surface,
    margin: 12,
    borderRadius: 12,
    padding: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  yearRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  yearArrow: {
    fontSize: 16,
    color: COLORS.primary,
    paddingHorizontal: 16,
  },
  yearText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  monthCell: {
    width: '25%',
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  monthCellActive: {
    backgroundColor: COLORS.primary,
  },
  monthCellText: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '500',
  },
  monthCellTextActive: {
    color: '#fff',
    fontWeight: '700',
  },
  childCard: {
    backgroundColor: COLORS.surface,
    margin: 12,
    marginTop: 0,
    borderRadius: 12,
    padding: 16,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  childHeader: {
    marginBottom: 12,
  },
  childName: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  childClass: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    marginBottom: 14,
    gap: 8,
  },
  summaryPill: {
    flex: 1,
    borderRadius: 20,
    paddingVertical: 6,
    alignItems: 'center',
  },
  summaryPillText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    justifyContent: 'flex-start',
  },
  dayCell: {
    width: 40,
    alignItems: 'center',
    marginBottom: 6,
  },
  dayWeekday: {
    fontSize: 9,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  dayCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayNumber: {
    fontSize: 12,
    fontWeight: '600',
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 12,
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
});

export default AttendanceScreen;
