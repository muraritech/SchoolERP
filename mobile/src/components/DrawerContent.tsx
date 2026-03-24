import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { DrawerContentScrollView, DrawerItem } from '@react-navigation/drawer';
import { useAuth } from '../contexts/AuthContext';
import { COLORS } from '../config/constants';

const DrawerContent = (props: any) => {
  const { user, logout, isDemoMode } = useAuth();

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <DrawerContentScrollView {...props} contentContainerStyle={styles.drawerContent}>
        <View style={styles.userSection}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {user?.full_name?.charAt(0) || user?.username?.charAt(0) || 'U'}
            </Text>
          </View>
          <Text style={styles.userName}>{user?.full_name || user?.username}</Text>
          <Text style={styles.userEmail}>{user?.email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{user?.role}</Text>
          </View>
        </View>

        <View style={styles.menuSection}>
          <DrawerItem
            label="Dashboard"
            onPress={() => props.navigation.navigate('Dashboard')}
            labelStyle={styles.drawerLabel}
            icon={() => <Text style={styles.menuIcon}>📊</Text>}
          />
          <DrawerItem
            label={isDemoMode ? "My Children" : "Students"}
            onPress={() => props.navigation.navigate('Students')}
            labelStyle={styles.drawerLabel}
            icon={() => <Text style={styles.menuIcon}>👨‍🎓</Text>}
          />
          <DrawerItem
            label="Attendance"
            onPress={() => props.navigation.navigate('Attendance')}
            labelStyle={styles.drawerLabel}
            icon={() => <Text style={styles.menuIcon}>✓</Text>}
          />
          <DrawerItem
            label="Exams & Results"
            onPress={() => props.navigation.navigate('Exams')}
            labelStyle={styles.drawerLabel}
            icon={() => <Text style={styles.menuIcon}>📝</Text>}
          />
          <DrawerItem
            label={isDemoMode ? "Fee Details" : "Fee Management"}
            onPress={() => props.navigation.navigate('Fees')}
            labelStyle={styles.drawerLabel}
            icon={() => <Text style={styles.menuIcon}>💰</Text>}
          />
          <DrawerItem
            label="Profile"
            onPress={() => props.navigation.navigate('Profile')}
            labelStyle={styles.drawerLabel}
            icon={() => <Text style={styles.menuIcon}>👤</Text>}
          />
        </View>
      </DrawerContentScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutIcon}>🚪</Text>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  drawerContent: {
    flex: 1,
  },
  userSection: {
    padding: 20,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  userName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: '#e0e7ff',
    marginBottom: 8,
  },
  roleBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  roleText: {
    fontSize: 12,
    color: '#ffffff',
    fontWeight: '600',
  },
  menuSection: {
    flex: 1,
    paddingTop: 10,
  },
  drawerLabel: {
    fontSize: 16,
    marginLeft: -16,
  },
  menuIcon: {
    fontSize: 20,
    width: 28,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    padding: 16,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    backgroundColor: COLORS.background,
  },
  logoutIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.error,
  },
});

export default DrawerContent;
