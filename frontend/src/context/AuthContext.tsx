import { useQueryClient } from '@tanstack/react-query';
import React, { useCallback, useState, useEffect, ReactNode } from 'react';
import { AuthContext } from './auth';
import { AdminUser } from '../types';
import { getAdminProfile } from '../api/auth';

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('ace_admin_token'));
  const [user, setUser] = useState<AdminUser | null>(() => {
    const saved = localStorage.getItem('ace_admin_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const logout = useCallback(() => {
    queryClient.clear();
    setToken(null);
    setUser(null);
    localStorage.removeItem('ace_admin_token');
    localStorage.removeItem('ace_admin_user');
  }, [queryClient]);

  useEffect(() => {
    const verifyAuth = async () => {
      const storedToken = localStorage.getItem('ace_admin_token');
      if (storedToken) {
        try {
          const profile = await getAdminProfile();
          setUser(profile);
          localStorage.setItem('ace_admin_user', JSON.stringify(profile));
        } catch {
          // Token is invalid or expired
          logout();
        }
      }
      setIsLoading(false);
    };

    verifyAuth();
  }, [logout]);

  const login = (newToken: string, newUser: AdminUser) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('ace_admin_token', newToken);
    localStorage.setItem('ace_admin_user', JSON.stringify(newUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token,
        isLoading,
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
