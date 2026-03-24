import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS } from '../config/constants';
import { Exam } from '../types';
import OfflineIndicator from '../components/OfflineIndicator';
import { demoExams } from '../services/demoData';

const ExamsScreen = () => {
  const { isDemoMode } = useAuth();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchExams = async () => {
    if (isDemoMode) {
      setExams(demoExams);
      setLoading(false);
      return;
    }
    try {
      const data = await apiClient.get<Exam[]>(API_ENDPOINTS.EXAMS);
      setExams(data);
    } catch (error) {
      console.error('Failed to fetch exams:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExams();
  }, []);

  const renderExam = ({ item }: { item: Exam }) => (
    <TouchableOpacity style={styles.examCard}>
      <View style={styles.examHeader}>
        <Text style={styles.examType}>{item.exam_type?.name}</Text>
        <Text style={styles.examDate}>
          {new Date(item.exam_date).toLocaleDateString()}
        </Text>
      </View>
      <Text style={styles.subjectName}>{item.subject?.name}</Text>
      <Text style={styles.className}>
        {item.class_section?.class_name?.name} - {item.class_section?.section?.name}
      </Text>
      <View style={styles.marksContainer}>
        <Text style={styles.marksText}>Total Marks: {item.total_marks}</Text>
        <Text style={styles.marksText}>Passing: {item.passing_marks}</Text>
      </View>
    </TouchableOpacity>
  );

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
      <View style={styles.container}>
        <FlatList
        data={exams}
        renderItem={renderExam}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No exams scheduled</Text>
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
  listContainer: {
    padding: 16,
  },
  examCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  examHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  examType: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  examDate: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  subjectName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: 4,
  },
  className: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  marksContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  marksText: {
    fontSize: 14,
    color: COLORS.text,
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
});

export default ExamsScreen;
