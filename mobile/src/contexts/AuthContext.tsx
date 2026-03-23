import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import authService from '../services/authService';
import { User } from '../types';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  menuAccess: string[] | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshMenuAccess: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [menuAccess, setMenuAccess] = useState<string[] | null>(null);

  const fetchMenuAccess = async () => {
    try {
      const access = await authService.getMenuAccess();
      setMenuAccess(access);
    } catch (error) {
      console.error('Failed to fetch menu access:', error);
      setMenuAccess(null);
    }
  };

  const checkAuth = async () => {
    try {
      const currentUser = await authService.getCurrentUser();
      if (currentUser) {
        setUser(currentUser);
        // Fetch menu access in background
        fetchMenuAccess();
      }
    } catch (error) {
      console.error('Auth check failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const response = await authService.login(email, password);
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
      await fetchMenuAccess();
    } catch (error) {
      throw error;
    }
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
    setMenuAccess(null);
  };

  const value: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    menuAccess,
    login,
    logout,
    refreshMenuAccess: fetchMenuAccess,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
