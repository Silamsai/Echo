import { useEffect } from 'react';
import { getSocket } from '../socket/socket';
import useChatStore from '../store/chatStore';
import useNotificationStore from '../store/notificationStore';
import useAuthStore from '../store/authStore';
import toast from 'react-hot-toast';
import { playUiChime, showDesktopNotification } from '../utils/runtimeAlerts';
import {
  isDesktopNotificationsEnabled,
  isSoundEnabled,
} from '../utils/userPreferences';
import { getUserAvatar } from '../utils/avatar';
import Avatar from '../components/Avatar';
import { populated, refId } from '../types/models';
import type { Conversation, EchoRequest, Id, Message, User } from '../types/models';

const useSocket = () => {
  const { user } = useAuthStore();
  const {
    addMessage, updateLastMessage, setTyping,
    setUserOnline, setUserOffline, updateUserPresence, markMessageSeen,
    addOrUpdateConversation,
  } = useChatStore();
  const { addEchoRequest } = useNotificationStore();

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !user) return;

    // ── New message ─────────────────────────────────────────────────────────
    const onNewMessage = (message: Message) => {
      const convId = refId(message.conversation);
      if (!convId) return;
      addMessage(message);
      updateLastMessage(convId, message);

      const activeConversationId = useChatStore.getState().activeConversation?._id;
      const isOwnMessage = refId(message.sender) === user?._id;
      const sender = populated(message.sender);
      const senderName = sender?.nickname || sender?.username || 'Someone';
      const preview = {
        text: message.content,
        image: 'Sent a photo',
        video: 'Sent a video',
        file: `Sent a file${message.fileName ? `: ${message.fileName}` : ''}`,
        voice: 'Sent a voice note',
        poll: `Poll: ${message.pollQuestion || ''}`,
      }[message.type];

      if (!isOwnMessage && isSoundEnabled()) {
        playUiChime();
      }

      if (
        !isOwnMessage &&
        isDesktopNotificationsEnabled() &&
        document.hidden &&
        activeConversationId !== convId
      ) {
        showDesktopNotification({
          title: senderName,
          body: preview || 'New message received',
          icon: getUserAvatar(sender) || undefined,
          tag: `message-${convId}`,
        });
      }
    };

    // ── Echo request received ────────────────────────────────────────────────
    const onEchoRequestReceived = ({ request }: { request: EchoRequest }) => {
      addEchoRequest(request);
      const senderName = request?.sender?.nickname || request?.sender?.username || 'Someone';

      if (isSoundEnabled()) {
        playUiChime();
      }

      if (isDesktopNotificationsEnabled() && document.hidden) {
        showDesktopNotification({
          title: 'New connection request',
          body: `${senderName} wants to connect with you.`,
          icon: getUserAvatar(request?.sender) || undefined,
          tag: `request-${request?._id}`,
        });
      }

      toast.custom(
        (t) => (
          <div
            className={`card p-3 pr-4 flex items-center gap-3 ${t.visible ? 'fade-in' : 'opacity-0'}`}
            style={{ minWidth: 280, background: 'var(--bg-elevated)', boxShadow: 'var(--shadow-md)' }}
          >
            <Avatar
              src={getUserAvatar(request?.sender)}
              name={request?.sender?.nickname || request?.sender?.username}
              sizeClass="w-10 h-10"
            />
            <div>
              <p className="font-semibold text-[13.5px] text-pri">{request?.sender?.username}</p>
              <p className="text-[12.5px] text-sec">Sent you a connection request.</p>
            </div>
          </div>
        ),
        { duration: 4000 }
      );
    };

    // ── Echo accepted ────────────────────────────────────────────────────────
    const onEchoAccepted = ({ conversation, acceptedBy }: { conversation?: Conversation; acceptedBy?: User }) => {
      if (conversation) {
        addOrUpdateConversation(conversation);
        socket.emit('join-conversation', { conversationId: conversation._id });
      }
      toast.success(`${acceptedBy?.username} accepted your connection request.`);
    };

    // ── New Group/Workspace Channel ───────────────────────────────────────────
    const onNewConversation = (conversation?: Conversation) => {
      if (conversation) {
        addOrUpdateConversation(conversation);
        socket.emit('join-conversation', { conversationId: conversation._id });
      }
    };

    // ── Typing ───────────────────────────────────────────────────────────────
    type TypingEvent = { userId: Id; conversationId: Id };
    const onTyping = ({ userId, conversationId }: TypingEvent) => {
      setTyping(conversationId, userId, true);
    };
    const onStopTyping = ({ userId, conversationId }: TypingEvent) => {
      setTyping(conversationId, userId, false);
    };

    // ── User online/offline ──────────────────────────────────────────────────
    const onUserOnline = ({ userId }: { userId: Id }) => {
      setUserOnline(userId);
      updateUserPresence(userId, true, null);
    };
    const onUserOffline = ({ userId, lastSeen }: { userId: Id; lastSeen?: string | null }) => {
      setUserOffline(userId);
      updateUserPresence(userId, false, lastSeen);
    };

    // ── Message seen ─────────────────────────────────────────────────────────
    const onMessageSeen = ({ messageId, seenAt }: { messageId: Id; seenAt: string }) => {
      markMessageSeen(messageId, seenAt);
    };

    // ── Force logout (admin ban) ──────────────────────────────────────────────
    const onForceLogout = ({ reason }: { reason?: string }) => {
      toast.error(reason || 'You have been logged out.');
      setTimeout(() => {
        useAuthStore.getState().logout();
        window.location.href = '/login';
      }, 2000);
    };

    // ── Message changed (reactions): update it in place, no notification ─────
    const onMessageUpdated = (message: Message) => {
      useChatStore.getState().updateMessage(message);
    };

    // ── Conversation deleted ──────────────────────────────────────────────────
    const onConversationDeleted = ({ conversationId }: { conversationId: Id }) => {
      useChatStore.getState().deleteConversationStore(conversationId);
    };

    socket.on('new-message', onNewMessage);
    socket.on('echo-request-received', onEchoRequestReceived);
    socket.on('echo-accepted', onEchoAccepted);
    socket.on('new-conversation', onNewConversation);
    socket.on('typing', onTyping);
    socket.on('stop-typing', onStopTyping);
    socket.on('user-online', onUserOnline);
    socket.on('user-offline', onUserOffline);
    socket.on('message-seen', onMessageSeen);
    socket.on('force-logout', onForceLogout);
    socket.on('conversation-deleted', onConversationDeleted);
    socket.on('poll-updated', onNewMessage);
    socket.on('message-updated', onMessageUpdated);

    return () => {
      socket.off('new-message', onNewMessage);
      socket.off('echo-request-received', onEchoRequestReceived);
      socket.off('echo-accepted', onEchoAccepted);
      socket.off('new-conversation', onNewConversation);
      socket.off('typing', onTyping);
      socket.off('stop-typing', onStopTyping);
      socket.off('user-online', onUserOnline);
      socket.off('user-offline', onUserOffline);
      socket.off('message-seen', onMessageSeen);
      socket.off('force-logout', onForceLogout);
      socket.off('conversation-deleted', onConversationDeleted);
      socket.off('poll-updated', onNewMessage);
      socket.off('message-updated', onMessageUpdated);
    };
  }, [
    user,
    addEchoRequest,
    addMessage,
    addOrUpdateConversation,
    markMessageSeen,
    setTyping,
    setUserOffline,
    setUserOnline,
    updateLastMessage,
    updateUserPresence
  ]);
};

export default useSocket;
