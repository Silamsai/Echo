import { create } from 'zustand';
import axiosInstance from '../utils/axiosInstance';
import type { Conversation, Id, Workspace } from '../types/models';

export type SidebarTab = 'chats' | 'workspaces';

interface WorkspaceResponse {
  workspace: Workspace;
  defaultChannel?: Conversation;
}

interface WorkspaceState {
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  workspaceChannels: Conversation[];
  isLoading: boolean;
  sidebarTab: SidebarTab;

  setSidebarTab: (tab: SidebarTab) => void;
  setWorkspaces: (workspaces: Workspace[]) => void;
  setActiveWorkspace: (workspace: Workspace | null) => void;
  fetchWorkspaces: () => Promise<void>;
  fetchWorkspaceChannels: (workspaceId: Id) => Promise<void>;
  createWorkspace: (name: string, description: string) => Promise<WorkspaceResponse>;
  joinWorkspace: (code: string) => Promise<WorkspaceResponse>;
  createChannel: (workspaceId: Id, name: string) => Promise<{ channel: Conversation }>;
  addMember: (workspaceId: Id, userId: Id) => Promise<{ workspace: Workspace }>;
  deleteWorkspace: (workspaceId: Id) => Promise<void>;
}

const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  activeWorkspace: null,
  workspaceChannels: [],
  isLoading: false,
  sidebarTab: 'chats',

  setSidebarTab: (sidebarTab) => set({ sidebarTab }),

  setWorkspaces: (workspaces) => set({ workspaces }),
  setActiveWorkspace: (activeWorkspace) => {
    set({ activeWorkspace });
    if (activeWorkspace) {
      get().fetchWorkspaceChannels(activeWorkspace._id);
    } else {
      set({ workspaceChannels: [] });
    }
  },

  fetchWorkspaces: async () => {
    try {
      set({ isLoading: true });
      const { data } = await axiosInstance.get<Workspace[]>('/workspace');
      set({ workspaces: data, isLoading: false });
    } catch (err) {
      set({ isLoading: false });
      console.error('Failed to fetch workspaces', err);
    }
  },

  fetchWorkspaceChannels: async (workspaceId) => {
    try {
      const { data } = await axiosInstance.get<Conversation[]>(`/workspace/${workspaceId}/channels`);
      set({ workspaceChannels: data });
    } catch (err) {
      console.error('Failed to fetch workspace channels', err);
    }
  },

  createWorkspace: async (name, description) => {
    try {
      const { data } = await axiosInstance.post<WorkspaceResponse>('/workspace', { name, description });
      set((state) => ({
        workspaces: [data.workspace, ...state.workspaces],
        activeWorkspace: data.workspace,
      }));
      if (data.defaultChannel) {
        set({ workspaceChannels: [data.defaultChannel] });
      }
      return data;
    } catch (err) {
      console.error('Failed to create workspace', err);
      throw err;
    }
  },

  joinWorkspace: async (code) => {
    try {
      const { data } = await axiosInstance.post<WorkspaceResponse>('/workspace/join', { code });
      set((state) => ({
        workspaces: [data.workspace, ...state.workspaces],
        activeWorkspace: data.workspace,
      }));
      return data;
    } catch (err) {
      console.error('Failed to join workspace', err);
      throw err;
    }
  },

  createChannel: async (workspaceId, name) => {
    try {
      const { data } = await axiosInstance.post<{ channel: Conversation }>(`/workspace/${workspaceId}/channels`, { name });
      set((state) => ({
        workspaceChannels: [...state.workspaceChannels, data.channel],
      }));
      return data;
    } catch (err) {
      console.error('Failed to create channel', err);
      throw err;
    }
  },

  addMember: async (workspaceId, userId) => {
    try {
      const { data } = await axiosInstance.post<{ workspace: Workspace }>(`/workspace/${workspaceId}/member`, { userId });
      // Update workspaces array with new member count/details
      set((state) => ({
        workspaces: state.workspaces.map((w) => (w._id === workspaceId ? data.workspace : w)),
        activeWorkspace: state.activeWorkspace?._id === workspaceId ? data.workspace : state.activeWorkspace,
      }));
      return data;
    } catch (err) {
      console.error('Failed to add member to workspace', err);
      throw err;
    }
  },

  deleteWorkspace: async (workspaceId) => {
    try {
      await axiosInstance.delete(`/workspace/${workspaceId}`);
      set((state) => {
        const remaining = state.workspaces.filter((w) => w._id !== workspaceId);
        const nextActive = state.activeWorkspace?._id === workspaceId ? (remaining[0] || null) : state.activeWorkspace;
        return { workspaces: remaining, activeWorkspace: nextActive };
      });
    } catch (err) {
      console.error('Failed to delete workspace', err);
      throw err;
    }
  },
}));

export default useWorkspaceStore;
