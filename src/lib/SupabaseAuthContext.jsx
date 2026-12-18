import React, { createContext, useState, useContext, useEffect } from 'react';
import { supabase } from '@/api/supabaseClient';
import { App as CapacitorApp } from '@capacitor/app';

const AuthContext = createContext();
const APP_VERSION = '1.3.0';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [backPressedOnce, setBackPressedOnce] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        setIsAuthenticated(true);
        loadProfile(session.user.id);
      }
      setIsLoadingAuth(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user);
        setIsAuthenticated(true);
        loadProfile(session.user.id);
      } else {
        setUser(null);
        setProfile(null);
        setIsAuthenticated(false);
      }
    });

    if (window.Capacitor?.isNativePlatform?.()) {
      CapacitorApp.addListener('appUrlOpen', (data) => {
        const url = data.url;
        if (url.includes('#')) {
          const hash = url.split('#')[1];
          const params = new URLSearchParams(hash);
          const access_token = params.get('access_token');
          const refresh_token = params.get('refresh_token');
          if (access_token && refresh_token) {
            supabase.auth.setSession({ access_token, refresh_token });
          }
        }
      });
    }

    return () => subscription.unsubscribe();
  }, []);

  // Double back button to exit app
  useEffect(() => {
    if (!window.Capacitor?.isNativePlatform?.()) return;

    const handleBackButton = (e) => {
      e.preventDefault();
      
      const path = window.location.pathname;
      
      if (path === '/' || path === '' || path === '/login') {
        if (backPressedOnce) {
          CapacitorApp.exitApp();
        } else {
          setBackPressedOnce(true);
          const toast = document.createElement('div');
          toast.textContent = 'Press back again to exit';
          toast.style.cssText = 'position:fixed;bottom:100px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.8);color:white;padding:10px 20px;border-radius:8px;z-index:9999;font-size:14px;';
          document.body.appendChild(toast);
          setTimeout(() => {
            toast.remove();
            setBackPressedOnce(false);
          }, 2000);
        }
      } else {
        window.history.back();
      }
    };

    const backListener = CapacitorApp.addListener('backButton', handleBackButton);
    
    return () => {
      backListener?.remove?.();
    };
  }, [backPressedOnce]);

  const claimRecipes = async (userId, email) => {
    if (!email) return;
    try {
      const { data: updated, error } = await supabase
        .from('recipes')
        .update({ user_id: userId })
        .eq('original_owner_email', email)
        .eq('user_id', '00000000-0000-0000-0000-000000000000')
        .select('id');
      if (!error && updated?.length > 0) {
        console.log(`Claimed ${updated.length} recipes for ${email}`);
      }
    } catch (e) {
      // Silent fail
    }
  };

  const loadProfile = async (userId) => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (!data) {
      const { data: userData } = await supabase.auth.getUser();
      const { data: newProfile } = await supabase
        .from('profiles')
        .insert({
          id: userId,
          email: userData?.user?.email,
          full_name: userData?.user?.user_metadata?.full_name || ''
        })
        .select()
        .single();
      setProfile(newProfile);
      await claimRecipes(userId, userData?.user?.email);
    } else {
      setProfile(data);
      const { data: userData } = await supabase.auth.getUser();
      await claimRecipes(userId, userData?.user?.email);
    }
  };

  const loginWithEmail = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  };

  const registerWithEmail = async (email, password) => {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    return data;
  };

  const loginWithGoogle = async () => {
    const isNativeApp = window.Capacitor?.isNativePlatform?.();
    const redirectTo = isNativeApp ? 'myrecipestogether://login' : 'https://myrecipestogether.vercel.app';
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo }
    });
    if (error) throw error;
  };

  const logout = async () => {
    await supabase.auth.signOut();
    window.location.href = '/login';
  };

  const resetPasswordRequest = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    });
    if (error) throw error;
  };

  const resetPassword = async (newPassword) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  };

  const updateProfile = async (updates) => {
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select()
      .single();
    if (error) throw error;
    setProfile(data);
    return data;
  };

  return (
    <AuthContext.Provider value={{
      user,
      profile,
      isAuthenticated,
      isLoadingAuth,
      loginWithEmail,
      registerWithEmail,
      loginWithGoogle,
      logout,
      resetPasswordRequest,
      resetPassword,
      updateProfile,
      loadProfile
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};