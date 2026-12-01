import { create } from 'zustand';
import { refId } from '../types/models';
import type { Conversation, Id, Message, User } from '../types/models';

interface ChatState {
  conversations: Conversation[];
  activeConversation: Conversation | null;
  messages: Record<Id, Message[]>;
  typingUsers: Record<Id, Set<Id>>;
  onlineUsers: Set<Id>;
  selectedProfileUser: User | null;

  setConversations: (convs: Conversation[]) => void;
  setSelectedProfileUser: (user: User | null) => void;
  addOrUpdateConversation: (conv: Conversation) => void;
  setActiveConversation: (conv: Conversation | null) => void;
  setMessages: (conversationId: Id, msgs: Message[]) => void;
  addMessage: (msg: Message) => void;
  /** Replaces a message that is already loaded (reactions, votes); ignores unknown ones. */
  updateMessage: (msg: Message) => void;
  markMessageSeen: (messageId: Id, seenAt: string) => void;
  updateLastMessage: (conversationId: Id, message: Message) => void;
  setTyping: (conversationId: Id, userId: Id, isTyping: boolean) => void;
  setUserOnline: (userId: Id) => void;
  setUserOffline: (userId: Id) => void;
  updateUserPresence: (userId: Id, isOnline: boolean, lastSeen?: string | null) => void;
  deleteConversationStore: (convId: Id) => void;
}

const useChatStore = create<ChatState>((set) => ({
  conversations: [],
  activeConversation: null,
  messages: {},
  typingUsers: {},
  onlineUsers: new Set(),
  selectedProfileUser: null,

  setConversations: (convs) => set({ conversations: convs }),
  setSelectedProfileUser: (user) => set({ selectedProfileUser: user }),

  addOrUpdateConversation: (conv) =>
    set((s) => {
      const exists = s.conversations.find((c) => c._id === conv._id);
      if (exists) {
        return {
          conversations: s.conversations.map((c) => (c._id === conv._id ? { ...c, ...conv } : c)),
        };
      }
      return { conversations: [conv, ...s.conversations] };
    }),

  setActiveConversation: (conv) => set({ activeConversation: conv }),

  setMessages: (conversationId, msgs) =>
    set((s) => ({ messages: { ...s.messages, [conversationId]: msgs } })),

  addMessage: (msg) =>
    set((s) => {
      const convId = refId(msg.conversation);
      if (!convId) return {};
      const existing = s.messages[convId] || [];
      const idx = existing.findIndex((m) => m._id === msg._id);
      if (idx !== -1) {
        const copy = [...existing];
        copy[idx] = msg;
        return { messages: { ...s.messages, [convId]: copy } };
      }
      return { messages: { ...s.messages, [convId]: [...existing, msg] } };
    }),

  updateMessage: (msg) =>
    set((s) => {
      const convId = refId(msg.conversation);
      const existing = convId ? s.messages[convId] : undefined;
      if (!convId || !existing?.some((m) => m._id === msg._id)) return {};
      return { messages: { ...s.messages, [convId]: existing.map((m) => (m._id === msg._id ? msg : m)) } };
    }),

  markMessageSeen: (messageId, seenAt) =>
    set((s) => {
      const updated: Record<Id, Message[]> = {};
      for (const [convId, msgs] of Object.entries(s.messages)) {
        updated[convId] = msgs.map((m) => (m._id === messageId ? { ...m, seen: true, seenAt } : m));
      }
      return { messages: updated };
    }),

  updateLastMessage: (conversationId, message) =>
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c._id === conversationId ? { ...c, lastMessage: message, lastMessageAt: message.createdAt } : c
      ),
    })),

  setTyping: (conversationId, userId, isTyping) =>
    set((s) => {
      const current = new Set(s.typingUsers[conversationId] || []);
      if (isTyping) current.add(userId);
      else current.delete(userId);
      return { typingUsers: { ...s.typingUsers, [conversationId]: current } };
    }),

  setUserOnline: (userId) =>
    set((s) => {
      const updated = new Set(s.onlineUsers);
      updated.add(userId);
      return { onlineUsers: updated };
    }),

  setUserOffline: (userId) =>
    set((s) => {
      const updated = new Set(s.onlineUsers);
      updated.delete(userId);
      return { onlineUsers: updated };
    }),

  updateUserPresence: (userId, isOnline, lastSeen) =>
    set((s) => ({
      conversations: s.conversations.map((c) => ({
        ...c,
        participants: c.participants?.map((p) => (p._id === userId ? { ...p, isOnline, lastSeen } : p)),
      })),
    })),

  deleteConversationStore: (convId) =>
    set((s) => ({
      conversations: s.conversations.filter((c) => c._id !== convId),
      activeConversation: s.activeConversation?._id === convId ? null : s.activeConversation,
    })),
}));

export default useChatStore;
