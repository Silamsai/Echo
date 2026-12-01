import { create } from 'zustand';
import type { EchoRequest, Id } from '../types/models';

interface NotificationState {
  echoRequests: EchoRequest[];
  unreadCount: number;
  setEchoRequests: (requests: EchoRequest[]) => void;
  addEchoRequest: (request: EchoRequest) => void;
  removeEchoRequest: (requestId: Id) => void;
  clearUnread: () => void;
}

const useNotificationStore = create<NotificationState>((set) => ({
  echoRequests: [],
  unreadCount: 0,

  setEchoRequests: (requests) => set({ echoRequests: requests, unreadCount: requests.length }),

  addEchoRequest: (request) =>
    set((s) => ({
      echoRequests: [request, ...s.echoRequests],
      unreadCount: s.unreadCount + 1,
    })),

  removeEchoRequest: (requestId) =>
    set((s) => ({
      echoRequests: s.echoRequests.filter((r) => r._id !== requestId),
      unreadCount: Math.max(0, s.unreadCount - 1),
    })),

  clearUnread: () => set({ unreadCount: 0 }),
}));

export default useNotificationStore;
