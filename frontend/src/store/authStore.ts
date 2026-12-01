import { create } from 'zustand';
import axiosInstance from '../utils/axiosInstance';
import { initSocket, disconnectSocket } from '../socket/socket';
import { apiMessage } from '../utils/errors';
import type { User } from '../types/models';

type LoginResult = { success: true; user: User } | { success: false; message: string };

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isInitialized: boolean;
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<LoginResult>;
  loginWithToken: (token: string, user: User) => void;
  logout: () => void;
  updateUser: (updates: Partial<User>) => void;
  setLoading: (v: boolean) => void;
}

const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('echo_token') || null,
  isLoading: false,
  isInitialized: false,

  initialize: async () => {
    const token = localStorage.getItem('echo_token');
    if (!token) {
      set({ isInitialized: true });
      return;
    }
    try {
      const { data } = await axiosInstance.get<User>('/auth/me');
      set({ user: data, token, isInitialized: true });
      initSocket(token);
    } catch {
      localStorage.removeItem('echo_token');
      set({ user: null, token: null, isInitialized: true });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const { data } = await axiosInstance.post<{ token: string; user: User }>('/auth/login', { email, password });
      localStorage.setItem('echo_token', data.token);
      set({ user: data.user, token: data.token, isLoading: false });
      initSocket(data.token);
      return { success: true, user: data.user };
    } catch (err) {
      set({ isLoading: false });
      return { success: false, message: apiMessage(err, 'Login failed.') };
    }
  },

  loginWithToken: (token, user) => {
    localStorage.setItem('echo_token', token);
    set({ user, token, isInitialized: true });
    initSocket(token);
  },

  logout: () => {
    localStorage.removeItem('echo_token');
    disconnectSocket();
    set({ user: null, token: null });
  },

  updateUser: (updates) => set((s) => ({ user: s.user ? { ...s.user, ...updates } : s.user })),

  setLoading: (v) => set({ isLoading: v }),
}));

export default useAuthStore;
