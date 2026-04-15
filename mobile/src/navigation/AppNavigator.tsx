import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { useAuth } from '../contexts/AuthContext';
import LoginScreen from '../screens/LoginScreen';
import DashboardScreen from '../screens/DashboardScreen';
import StudentsScreen from '../screens/StudentsScreen';
import AttendanceScreen from '../screens/AttendanceScreen';
import ExamsScreen from '../screens/ExamsScreen';
import FeesScreen from '../screens/FeesScreen';
import ProfileScreen from '../screens/ProfileScreen';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';
// Admin screens
import DepartmentsScreen from '../screens/DepartmentsScreen';
import StaffScreen from '../screens/StaffScreen';
import StaffSalaryScreen from '../screens/StaffSalaryScreen';
import SubjectsScreen from '../screens/SubjectsScreen';
import AcademicYearScreen from '../screens/AcademicYearScreen';
import ManageExamsScreen from '../screens/ManageExamsScreen';
import MapExamsScreen from '../screens/MapExamsScreen';
import MarksEntryScreen from '../screens/MarksEntryScreen';
import ClassSectionsScreen from '../screens/ClassSectionsScreen';
import AcademicCalendarScreen from '../screens/AcademicCalendarScreen';
import FeeStructureScreen from '../screens/FeeStructureScreen';
import FeePaymentScreen from '../screens/FeePaymentScreen';
import FeeSummaryScreen from '../screens/FeeSummaryScreen';
import FeeSettingsScreen from '../screens/FeeSettingsScreen';
import GradesScreen from '../screens/GradesScreen';
import SchoolSettingsScreen from '../screens/SchoolSettingsScreen';
import SMSSettingsScreen from '../screens/SMSSettingsScreen';
import WhatsAppSettingsScreen from '../screens/WhatsAppSettingsScreen';
import UserManagementScreen from '../screens/UserManagementScreen';
import RoleAccessScreen from '../screens/RoleAccessScreen';
import DevicesScreen from '../screens/DevicesScreen';
import PaymentGatewayScreen from '../screens/PaymentGatewayScreen';
import ResultsScreen from '../screens/ResultsScreen';
import AnnualReportScreen from '../screens/AnnualReportScreen';
import AssessmentReportScreen from '../screens/AssessmentReportScreen';
import PerformanceReportScreen from '../screens/PerformanceReportScreen';
import DrawerContent from '../components/DrawerContent';
import { COLORS } from '../config/constants';
import { ActivityIndicator, View } from 'react-native';

const Stack = createStackNavigator();
const Drawer = createDrawerNavigator();

const DrawerNavigator = () => {
  return (
    <Drawer.Navigator
      drawerContent={(props) => <DrawerContent {...props} />}
      screenOptions={{
        headerStyle: {
          backgroundColor: COLORS.primary,
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
        drawerActiveTintColor: COLORS.primary,
        drawerInactiveTintColor: COLORS.textSecondary,
      }}
    >
      <Drawer.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ title: 'Dashboard' }}
      />
      <Drawer.Screen
        name="Students"
        component={StudentsScreen}
        options={{ title: 'Students' }}
      />
      <Drawer.Screen
        name="Attendance"
        component={AttendanceScreen}
        options={{ title: 'Attendance' }}
      />
      <Drawer.Screen
        name="Exams"
        component={ExamsScreen}
        options={{ title: 'Exams & Results' }}
      />
      <Drawer.Screen
        name="Fees"
        component={FeesScreen}
        options={{ title: 'Fee Management' }}
      />
      <Drawer.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: 'Profile' }}
      />
      <Drawer.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ title: 'Change Password' }}
      />
      {/* Staff */}
      <Drawer.Screen name="Departments" component={DepartmentsScreen} options={{ title: 'Departments' }} />
      <Drawer.Screen name="Staff" component={StaffScreen} options={{ title: 'Staff List' }} />
      <Drawer.Screen name="StaffSalary" component={StaffSalaryScreen} options={{ title: 'Staff Salary' }} />
      {/* Examination */}
      <Drawer.Screen name="Subjects" component={SubjectsScreen} options={{ title: 'Subjects' }} />
      <Drawer.Screen name="AcademicYear" component={AcademicYearScreen} options={{ title: 'Academic Year' }} />
      <Drawer.Screen name="ManageExams" component={ManageExamsScreen} options={{ title: 'Manage Exams' }} />
      <Drawer.Screen name="MapExams" component={MapExamsScreen} options={{ title: 'Map Exams' }} />
      <Drawer.Screen name="MarksEntry" component={MarksEntryScreen} options={{ title: 'Marks Entry' }} />
      <Drawer.Screen name="Results" component={ResultsScreen} options={{ title: 'Results' }} />
      {/* Attendance */}
      <Drawer.Screen name="Devices" component={DevicesScreen} options={{ title: 'Devices' }} />
      <Drawer.Screen name="AcademicCalendar" component={AcademicCalendarScreen} options={{ title: 'Academic Calendar' }} />
      {/* Fee Management */}
      <Drawer.Screen name="FeeStructure" component={FeeStructureScreen} options={{ title: 'Fee Structure' }} />
      <Drawer.Screen name="FeePayment" component={FeePaymentScreen} options={{ title: 'Fee Payment' }} />
      <Drawer.Screen name="FeeSummary" component={FeeSummaryScreen} options={{ title: 'Fee Summary' }} />
      <Drawer.Screen name="FeeSettings" component={FeeSettingsScreen} options={{ title: 'Fee Settings' }} />
      {/* Reports */}
      <Drawer.Screen name="AnnualReport" component={AnnualReportScreen} options={{ title: 'Annual Report' }} />
      <Drawer.Screen name="AssessmentReport" component={AssessmentReportScreen} options={{ title: 'Assessment Report' }} />
      <Drawer.Screen name="PerformanceReport" component={PerformanceReportScreen} options={{ title: 'Performance Report' }} />
      {/* Settings */}
      <Drawer.Screen name="ClassSections" component={ClassSectionsScreen} options={{ title: 'Classes & Sections' }} />
      <Drawer.Screen name="Grades" component={GradesScreen} options={{ title: 'Grades' }} />
      <Drawer.Screen name="RoleAccess" component={RoleAccessScreen} options={{ title: 'Role Access' }} />
      <Drawer.Screen name="PaymentGateway" component={PaymentGatewayScreen} options={{ title: 'Payment Gateway' }} />
      <Drawer.Screen name="SMSSettings" component={SMSSettingsScreen} options={{ title: 'SMS Settings' }} />
      <Drawer.Screen name="WhatsAppSettings" component={WhatsAppSettingsScreen} options={{ title: 'WhatsApp Settings' }} />
      <Drawer.Screen name="SchoolSettings" component={SchoolSettingsScreen} options={{ title: 'School Settings' }} />
      <Drawer.Screen name="UserManagement" component={UserManagementScreen} options={{ title: 'User Management' }} />
    </Drawer.Navigator>
  );
};

const AppNavigator = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : (
          <Stack.Screen name="Main" component={DrawerNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;
