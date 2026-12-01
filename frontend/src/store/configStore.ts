import { create } from 'zustand';
import axiosInstance from '../utils/axiosInstance';
import { apiMessage } from '../utils/errors';
import type { AppConfig, SidebarIconKey } from '../types/models';

type Result<T extends object = object> = ({ success: true } & T) | { success: false; message: string };

/** 'logo' or one of the sidebar icon keys */
export type UploadTarget = 'logo' | SidebarIconKey;

interface ConfigState {
  config: AppConfig | null;
  isLoading: boolean;
  fetchConfig: () => Promise<AppConfig | undefined>;
  updateConfig: (updates: Partial<AppConfig>) => Promise<Result<{ config: AppConfig }>>;
  uploadLogo: (file: File, target?: UploadTarget) => Promise<Result<{ url: string }>>;
}

const useConfigStore = create<ConfigState>((set) => ({
  config: null,
  isLoading: false,

  fetchConfig: async () => {
    try {
      const { data } = await axiosInstance.get<AppConfig>('/config');
      set({ config: data });
      return data;
    } catch (err) {
      console.error('Failed to fetch config:', err);
      return undefined;
    }
  },

  updateConfig: async (updates) => {
    set({ isLoading: true });
    try {
      const { data } = await axiosInstance.put<{ config: AppConfig }>('/config', updates);
      set({ config: data.config, isLoading: false });
      return { success: true, config: data.config };
    } catch (err) {
      set({ isLoading: false });
      return { success: false, message: apiMessage(err, 'Update failed.') };
    }
  },

  uploadLogo: async (file, target = 'logo') => {
    const formData = new FormData();
    formData.append('logo', file);
    formData.append('target', target);
    try {
      const { data } = await axiosInstance.post<{ config?: AppConfig; url: string }>('/config/upload-logo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (data.config) set({ config: data.config });
      return { success: true, url: data.url };
    } catch (err) {
      return { success: false, message: apiMessage(err, 'Upload failed.') };
    }
  },
}));

export default useConfigStore;
