import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { signInWithPopup, signOut } from 'firebase/auth';
import api, { setAccessToken, registerUnauthorizedHandler } from '../api/axios.js';
import { auth, googleProvider } from '../config/firebase.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearAuth = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(clearAuth);

    let active = true;
    async function restoreSession() {
      try {
        const { data } = await axios.post('/api/auth/refresh', {}, { withCredentials: true });
        if (active && data?.accessToken) {
          setAccessToken(data.accessToken);
          setUser(data.user);
        }
      } catch {
        if (active) clearAuth();
      } finally {
        if (active) setLoading(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, [clearAuth]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  };

  const loginWithGoogle = async () => {
    if (!auth || !googleProvider) {
      throw new Error('Firebase Google Sign-In is not configured');
    }
    const result = await signInWithPopup(auth, googleProvider);
    const idToken = await result.user.getIdToken();
    const { data } = await api.post('/auth/google', { idToken });
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    return data;
  };

  const verifyEmailOtp = async (email, otp) => {
    const { data } = await api.post('/auth/verify-email-otp', { email, otp });
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  };

  const resendOtp = async (email, purpose) => {
    const { data } = await api.post('/auth/resend-otp', { email, purpose });
    return data;
  };

  const setupUsername = async (payload) => {
    const { data } = await api.post('/auth/setup-username', payload);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      if (auth) {
        await signOut(auth).catch(() => {});
      }
      clearAuth();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isOwner: user?.role === 'OWNER',
        login,
        loginWithGoogle,
        register,
        verifyEmailOtp,
        resendOtp,
        setupUsername,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
