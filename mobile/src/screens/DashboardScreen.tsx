import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS } from '../config/constants';
import { DashboardStats } from '../types';
import OfflineIndicator from '../components/OfflineIndicator';
import { demoDashboardStats } from '../services/demoData';

const DashboardScreen = () => {
  const { user, isDemoMode } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDashboardData = async () => {
    if (isDemoMode) {
      setStats(demoDashboardStats);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await apiClient.get<DashboardStats>(API_ENDPOINTS.DASHBOARD);
      setStats(data);
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <OfflineIndicator />
      <ScrollView
        style={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.header}>
        <Text style={styles.greeting}>Hello, {user?.full_name || user?.username}!</Text>
        <Text style={styles.role}>Role: {user?.role}</Text>
      </View>

      {stats && (
        <View style={styles.statsContainer}>
          <View style={styles.statsRow}>
            <StatCard
              title={isDemoMode ? "My Children" : "Total Students"}
              value={stats.total_students}
              color={COLORS.primary}
              icon="👨‍🎓"
            />
            <StatCard
              title="Total Teachers"
              value={stats.total_teachers}
              color={COLORS.secondary}
              icon="👨‍🏫"
            />
          </View>

          <View style={styles.statsRow}>
            <StatCard
              title={isDemoMode ? "Class" : "Total Classes"}
              value={isDemoMode ? "5-A" : stats.total_classes}
              color={COLORS.info}
              icon="🏫"
            />
            <StatCard
              title="Pending Fees"
              value={`₹${stats.pending_fees?.toLocaleString() || 0}`}
              color={COLORS.warning}
              icon="💰"
            />
          </View>

          <View style={styles.attendanceSection}>
            <Text style={styles.sectionTitle}>Today's Attendance</Text>
            <View style={styles.attendanceContainer}>
              <View style={[styles.attendanceCard, { backgroundColor: COLORS.success }]}>
                <Text style={styles.attendanceValue}>{stats.present_today}</Text>
                <Text style={styles.attendanceLabel}>Present</Text>
              </View>
              <View style={[styles.attendanceCard, { backgroundColor: COLORS.error }]}>
                <Text style={styles.attendanceValue}>{stats.absent_today}</Text>
                <Text style={styles.attendanceLabel}>Absent</Text>
              </View>
            </View>
          </View>
        </View>
      )}

      <View style={styles.quickActions}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsGrid}>
          <QuickActionButton title={isDemoMode ? "View Attendance" : "Mark Attendance"} icon="✓" />
          <QuickActionButton title={isDemoMode ? "My Children" : "View Students"} icon="👥" />
          <QuickActionButton title={isDemoMode ? "Fee Details" : "Fee Collection"} icon="💳" />
          <QuickActionButton title="Exam Results" icon="📊" />
        </View>
      </View>
      </ScrollView>
    </View>
  );
};

interface StatCardProps {
  title: string;
  value: number | string;
  color: string;
  icon: string;
}

const StatCard: React.FC<StatCardProps> = ({ title, value, color, icon }) => (
  <View style={[styles.statCard, { borderLeftColor: color }]}>
    <Text style={styles.statIcon}>{icon}</Text>
    <View style={styles.statContent}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statTitle}>{title}</Text>
    </View>
  </View>
);

interface QuickActionButtonProps {
  title: string;
  icon: string;
}

const QuickActionButton: React.FC<QuickActionButtonProps> = ({ title, icon }) => (
  <TouchableOpacity style={styles.actionButton}>
    <Text style={styles.actionIcon}>{icon}</Text>
    <Text style={styles.actionTitle}>{title}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  header: {
    backgroundColor: COLORS.primary,
    padding: 24,
    paddingTop: 48,
  },
  greeting: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  role: {
    fontSize: 14,
    color: '#e0e7ff',
  },
  statsContainer: {
    padding: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 6,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statIcon: {
    fontSize: 32,
    marginRight: 12,
  },
  statContent: {
    flex: 1,
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  statTitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  attendanceSection: {
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 16,
  },
  attendanceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  attendanceCard: {
    flex: 1,
    borderRadius: 12,
    padding: 20,
    marginHorizontal: 6,
    alignItems: 'center',
  },
  attendanceValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 8,
  },
  attendanceLabel: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: '600',
  },
  quickActions: {
    padding: 16,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionButton: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  actionIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
  },
});

export default DashboardScreen;
