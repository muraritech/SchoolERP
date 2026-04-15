import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS, ROLES } from '../config/constants';
import { Student } from '../types';
import OfflineIndicator from '../components/OfflineIndicator';
import { demoStudents } from '../services/demoData';

interface ChildInfo {
  id: number;
  first_name: string;
  surname: string;
  admission_number: string;
  class_name: string | null;
  section_name: string | null;
  gender: string | null;
  date_of_birth: string | null;
  father_guardian_name: string | null;
  mother_name: string | null;
  mobile_number: string | null;
  photo_thumbnail: string | null;
  is_active: boolean;
}

const StudentsScreen = () => {
  const { isDemoMode, user } = useAuth();
  const isParent = user?.role === ROLES.PARENT;
  const [students, setStudents] = useState<Student[]>([]);
  const [children, setChildren] = useState<ChildInfo[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchStudents = async () => {
    if (isDemoMode) {
      setStudents(demoStudents);
      setFilteredStudents(demoStudents);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      if (isParent) {
        const data = await apiClient.get<ChildInfo[]>(API_ENDPOINTS.MY_CHILDREN);
        setChildren(data);
      } else {
        const data = await apiClient.get<any>(API_ENDPOINTS.STUDENTS);
        const list: Student[] = Array.isArray(data) ? data : (data.students || []);
        setStudents(list);
        setFilteredStudents(list);
      }
    } catch (error) {
      console.error('Failed to fetch students:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredStudents(students);
    } else {
      const filtered = students.filter(
        (student) =>
          student.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (student.surname || student.last_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
          student.admission_number?.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredStudents(filtered);
    }
  }, [searchQuery, students]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchStudents();
  };

  const renderStudent = ({ item }: { item: Student }) => (
    <TouchableOpacity style={styles.studentCard}>
      <View style={styles.studentAvatar}>
        <Text style={styles.avatarText}>
          {item.first_name?.charAt(0)}{(item.surname || item.last_name || '').charAt(0)}
        </Text>
      </View>
      <View style={styles.studentInfo}>
        <Text style={styles.studentName}>
          {item.first_name} {item.surname || item.last_name || ''}
        </Text>
        <Text style={styles.studentDetail}>
          Admission No: {item.admission_number}
        </Text>
        <Text style={styles.studentDetail}>
          Class: {item.class_name || item.class_section?.class_name?.name || ''} - {item.section_name || item.class_section?.section?.name || ''}
        </Text>
        <View style={[styles.statusBadge, item.is_active ? styles.activeBadge : styles.inactiveBadge]}>
          <Text style={styles.statusText}>{item.is_active ? 'Active' : 'Inactive'}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderChild = ({ item }: { item: ChildInfo }) => (
    <View style={styles.studentCard}>
      <View style={styles.studentAvatar}>
        <Text style={styles.avatarText}>
          {item.first_name.charAt(0)}{(item.surname || '').charAt(0)}
        </Text>
      </View>
      <View style={styles.studentInfo}>
        <Text style={styles.studentName}>
          {item.first_name} {item.surname || ''}
        </Text>
        <Text style={styles.studentDetail}>
          Admission No: {item.admission_number}
        </Text>
        <Text style={styles.studentDetail}>
          Class: {item.class_name} {item.section_name ? `- ${item.section_name}` : ''}
        </Text>
        {item.gender && (
          <Text style={styles.studentDetail}>Gender: {item.gender}</Text>
        )}
        {item.date_of_birth && (
          <Text style={styles.studentDetail}>DOB: {new Date(item.date_of_birth).toLocaleDateString()}</Text>
        )}
      </View>
    </View>
  );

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
        <View style={styles.container}>
          <View style={styles.countContainer}>
            <Text style={styles.countText}>My Children: {children.length}</Text>
          </View>
          <FlatList
            data={children}
            renderItem={renderChild}
            keyExtractor={(item) => item.id.toString()}
            contentContainerStyle={styles.listContainer}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No children linked</Text>
              </View>
            }
          />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <OfflineIndicator />
      <View style={styles.container}>
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search students..."
            placeholderTextColor={COLORS.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
        />
      </View>

      <View style={styles.countContainer}>
        <Text style={styles.countText}>
          Total Students: {filteredStudents.length}
        </Text>
      </View>

      <FlatList
        data={filteredStudents}
        renderItem={renderStudent}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No students found</Text>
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
  searchContainer: {
    padding: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  searchInput: {
    backgroundColor: COLORS.background,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  countContainer: {
    padding: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  countText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  listContainer: {
    padding: 16,
  },
  studentCard: {
    flexDirection: 'row',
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
  studentAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  studentInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  studentName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  studentDetail: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 6,
  },
  activeBadge: {
    backgroundColor: '#d1fae5',
  },
  inactiveBadge: {
    backgroundColor: '#fee2e2',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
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

export default StudentsScreen;
