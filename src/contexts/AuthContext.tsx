import React, { createContext, useContext, useState, useEffect } from 'react';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
}

interface AuthContextType {
  isAuthenticated: boolean;
  user: User | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const normalizeRole = (role?: string) => (role === 'admin' ? 'admin' : 'user');

const normalizeUser = (user: User): User => ({
  ...user,
  role: normalizeRole(user.role),
});

async function apiLogin(email: string, password: string) {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://10.10.50.220:3000/api';
  const res = await fetch(`${apiBaseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  if (!res.ok) return null;
  const data = await res.json();
  return normalizeUser(data.user);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    // Check if user is logged in on mount
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        if (parsedUser && typeof parsedUser === 'object') {
          const normalizedStoredUser = normalizeUser(parsedUser as User);
          setUser(normalizedStoredUser);
          setIsAuthenticated(true);
          localStorage.setItem('user', JSON.stringify(normalizedStoredUser));
        } else {
          localStorage.removeItem('user');
        }
      } catch (error) {
        console.error('Invalid stored user data, clearing session:', error);
        localStorage.removeItem('user');
      }
    }
    setIsLoading(false);
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      setIsLoading(true);
      const authedUser = await apiLogin(email, password);
      if (authedUser) {
        setUser(authedUser);
        setIsAuthenticated(true);
        localStorage.setItem('user', JSON.stringify(authedUser));
        return true;
      }
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    // Local cleanup
    setUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem('user');
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
