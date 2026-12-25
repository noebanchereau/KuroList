import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AUTH_PROVIDER,
  deleteOwnAccount as serviceDeleteAccount,
  getInitialAuthUser,
  resetPasswordForEmail as serviceResetPassword,
  signInWithEmail,
  signOut as serviceSignOut,
  signUpWithEmail,
  subscribeToAuthChanges,
  updateAuthDisplayName as serviceUpdateDisplayName,
  updateAuthEmail as serviceUpdateEmail,
  updateAuthPassword as serviceUpdatePassword,
} from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getInitialAuthUser()
      .then((initialUser) => {
        if (active) setUser(initialUser);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const unsubscribe = subscribeToAuthChanges((nextUser) => {
      if (!active) return;
      setUser(nextUser);
      if (nextUser) setAuthModalOpen(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const loginWithEmail = useCallback(async (email, password) => {
    const logged = await signInWithEmail(email, password);
    setUser(logged);
    setAuthModalOpen(false);
    return logged;
  }, []);

  const registerWithEmail = useCallback(async (name, email, password) => {
    const created = await signUpWithEmail(name, email, password);
    if (created?.needsConfirmation) return created;
    setUser(created);
    setAuthModalOpen(false);
    return created;
  }, []);

  const logout = useCallback(async () => {
    await serviceSignOut();
    setUser(null);
  }, []);

  const requestPasswordReset = useCallback(async (email) => {
    return serviceResetPassword(email);
  }, []);

  const updateDisplayName = useCallback(async (newName) => {
    const updated = await serviceUpdateDisplayName(newName);
    if (updated) setUser(updated);
    return updated;
  }, []);

  const updateEmail = useCallback(async (newEmail) => {
    const result = await serviceUpdateEmail(newEmail);
    if (result?.user) setUser(result.user);
    return result;
  }, []);

  const updatePassword = useCallback(async (newPassword) => {
    return serviceUpdatePassword(newPassword);
  }, []);

  const deleteAccount = useCallback(async () => {
    await serviceDeleteAccount();
    setUser(null);
  }, []);

  const syncUserDisplayName = useCallback((newName, newAvatar) => {
    setUser((prev) => (prev ? { ...prev, name: newName, avatar: newAvatar || prev.avatar } : prev));
  }, []);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    isLocalMode: AUTH_PROVIDER === 'local',
    provider: AUTH_PROVIDER,
    loading,
    authModalOpen,
    openAuthModal: () => setAuthModalOpen(true),
    closeAuthModal: () => setAuthModalOpen(false),
    loginWithEmail,
    registerWithEmail,
    requestPasswordReset,
    updateDisplayName,
    updateEmail,
    updatePassword,
    deleteAccount,
    syncUserDisplayName,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
