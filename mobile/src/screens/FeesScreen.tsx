import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import apiClient from '../services/apiClient';
import { API_ENDPOINTS, COLORS } from '../config/constants';
import { FeePayment } from '../types';
import OfflineIndicator from '../components/OfflineIndicator';
import { demoFeePayments } from '../services/demoData';

const FeesScreen = () => {
  const { isDemoMode } = useAuth();
  const [payments, setPayments] = useState<FeePayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPayments = async () => {
    if (isDemoMode) {
      setPayments(demoFeePayments);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await apiClient.get<FeePayment[]>(API_ENDPOINTS.FEE_PAYMENT);
      setPayments(data);
    } catch (error) {
      console.error('Failed to fetch fee payments:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchPayments();
  };

  const renderPayment = ({ item }: { item: FeePayment }) => (
    <View style={styles.paymentCard}>
      <View style={styles.paymentHeader}>
        <Text style={styles.amountText}>₹{item.amount_paid.toLocaleString()}</Text>
        <View
          style={[
            styles.modeBadge,
            item.payment_mode === 'cash'
              ? { backgroundColor: COLORS.success }
              : { backgroundColor: COLORS.info },
          ]}
        >
          <Text style={styles.modeText}>{item.payment_mode.toUpperCase()}</Text>
        </View>
      </View>
      <Text style={styles.dateText}>
        Date: {new Date(item.payment_date).toLocaleDateString()}
      </Text>
      {item.transaction_id && (
        <Text style={styles.transactionText}>
          Transaction ID: {item.transaction_id}
        </Text>
      )}
      {item.remarks && (
        <Text style={styles.remarksText}>Remarks: {item.remarks}</Text>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const totalPaid = payments.reduce((sum, p) => sum + p.amount_paid, 0);

  return (
    <View style={{ flex: 1 }}>
      <OfflineIndicator />
      <View style={styles.container}>
        <View style={styles.summaryContainer}>
        <Text style={styles.summaryLabel}>Total Payments</Text>
        <Text style={styles.summaryValue}>₹{totalPaid.toLocaleString()}</Text>
      </View>

      <FlatList
        data={payments}
        renderItem={renderPayment}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No payment records found</Text>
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
  summaryContainer: {
    backgroundColor: COLORS.primary,
    padding: 24,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 16,
    color: '#e0e7ff',
    marginBottom: 8,
  },
  summaryValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  listContainer: {
    padding: 16,
  },
  paymentCard: {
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
  paymentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  amountText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.success,
  },
  modeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  modeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  dateText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  transactionText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  remarksText: {
    fontSize: 14,
    color: COLORS.text,
    marginTop: 4,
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

export default FeesScreen;
