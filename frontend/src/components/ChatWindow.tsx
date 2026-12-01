import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  Send, Image as ImageIcon, X, Mic, MicOff, Trash2, Paperclip, Smile, Upload,
  Info, Calendar, Mail, ShieldAlert, ArrowLeft,
  Phone, Video, VolumeX, Volume2, Ban, MessageSquareQuote,
  UserPlus, Copy, Check, Search, BarChart3, Hash,
} from 'lucide-react';
import toast from 'react-hot-toast';
import MessageBubble from './MessageBubble';
import Avatar from './Avatar';
import CallModal from './CallModal';
import PollModal from './PollModal';
import EmojiPicker from './EmojiPicker';
import ContextMenu from './ui/ContextMenu';
import axiosInstance from '../utils/axiosInstance';
import { getSocket } from '../socket/socket';
import useChatStore from '../store/chatStore';
import useAuthStore from '../store/authStore';
import useWorkspaceStore from '../store/workspaceStore';
import useMediaRecorder from '../hooks/useMediaRecorder';
import { formatLastSeen } from '../utils/formatTime';
import useConfigStore from '../store/configStore';
import { isTypingIndicatorsEnabled } from '../utils/userPreferences';
import { getUserAvatar, getGroupAvatar } from '../utils/avatar';
import { useNavigate } from 'react-router-dom';
import { meetingUrl } from '../utils/meet';
import { apiMessage } from '../utils/errors';
import { attachmentKind, attachmentProblem, formatFileSize, renderFileIcon } from '../utils/files';
import type { AttachmentKind } from '../utils/files';
import { refId } from '../types/models';
import type { Conversation, Id, Message, User } from '../types/models';
import type { CallState, CallType } from './CallModal';
import type { ChangeEvent, ClipboardEvent, DragEvent, KeyboardEvent, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

/** Payload of the `call-incoming` socket event */
interface IncomingCall {
  fromUserId: Id;
  fromUsername: string;
  fromAvatar?: string;
  callType: CallType;
  roomName: string;
}

/* ─── Utility ─── */
const getAvatar = (u: Partial<User> | null | undefined) => getUserAvatar(u);
const makeRoomName = (conversationId: Id) => `echo_room_${conversationId}`;
const getFallbackGroupAvatar = (conv: Pick<Conversation, 'groupAvatar' | 'name'>) => getGroupAvatar(conv);

/* ─── Load persisted chat theme and apply to element ─── */
const getChatThemeClass = () => {
  const t = localStorage.getItem('chatTheme') || 'midnight';
  return `chat-theme-${t}`;
};

/* ─── Details panel building blocks ─── */
const InfoRow = ({ icon: Icon, label, children }: { icon?: LucideIcon; label: string; children: ReactNode }) => (
  <div className="py-3">
    <p className="text-[12px] text-mute flex items-center gap-1.5 mb-1">
      {Icon && <Icon size={13} />} {label}
    </p>
    <div className="text-[13.5px] text-pri">{children}</div>
  </div>
);

interface ActionButtonProps {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  danger?: boolean;
  active?: boolean;
}

const ActionButton = ({ icon: Icon, label, onClick, danger, active }: ActionButtonProps) => (
  <button
    onClick={onClick}
    className={`list-item !px-3 !py-2.5 ${danger ? 'hover:!bg-[var(--danger-soft)]' : ''}`}
    style={{ color: danger ? 'var(--danger-text)' : 'var(--text-primary)' }}
  >
    <Icon size={16} className={danger ? '' : 'text-mute'} />
    <span className="text-[13.5px] flex-1">{label}</span>
    {active && <span className="badge badge-accent">On</span>}
  </button>
);

interface ChatWindowProps {
  conversation: Conversation;
  onBack?: () => void;
}

const ChatWindow = ({ conversation: initialConversation, onBack }: ChatWindowProps) => {
  const { user, updateUser } = useAuthStore();
  const {
    conversations, messages, setMessages, typingUsers,
    addMessage, updateLastMessage, selectedProfileUser, setSelectedProfileUser
  } = useChatStore();
  const { config } = useConfigStore();
  const navigate = useNavigate();
  const [startingMeet, setStartingMeet] = useState(false);

  const conversation = useMemo(() => {
    return conversations.find((c) => c._id === initialConversation?._id) || initialConversation;
  }, [conversations, initialConversation]);

  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<{ file: File; kind: AttachmentKind; previewUrl: string } | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [attachMenu, setAttachMenu] = useState<{ x: number; y: number } | null>(null);
  const [emojiAnchor, setEmojiAnchor] = useState<DOMRect | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [chatThemeClass, setChatThemeClass] = useState(getChatThemeClass);
  const [connections, setConnections] = useState<User[]>([]);
  const [showAddMember, setShowAddMember] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [showPollModal, setShowPollModal] = useState(false);

  useEffect(() => {
    if (selectedProfileUser) {
      setShowInfo(true);
    }
  }, [selectedProfileUser]);

  useEffect(() => {
    setSelectedProfileUser(null);
    setShowInfo(false);
  }, [initialConversation?._id, setSelectedProfileUser]);

  useEffect(() => {
    if (showInfo && conversation?.isGroup) {
      axiosInstance.get<User[]>('/user/connections')
        .then(({ data }) => setConnections(data))
        .catch(() => { });
    }
  }, [showInfo, conversation?.isGroup]);

  /* ─── Call state ─── */
  const [callState, setCallState] = useState<CallState>('idle');
  const [callType, setCallType] = useState<CallType>('audio');
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [roomName, setRoomName] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dragDepth = useRef(0);

  const {
    isRecording, formattedDuration, audioBlob, audioUrl,
    startRecording, stopRecording, cancelRecording, clearAudio,
  } = useMediaRecorder();

  const conversationId = conversation?._id;
  const other = conversation?.isGroup ? null : conversation?.participants?.find((p) => p._id !== user?._id);

  const isChatMuted = !!conversationId && !!user?.mutedConversations?.includes(conversationId);
  const isBlocked = conversation?.isGroup || !other ? false : !!user?.blockedUsers?.includes(other._id);

  /* Sync chat theme with storage changes */
  useEffect(() => {
    const onStorage = () => setChatThemeClass(getChatThemeClass());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /* ─── Block / Mute handlers ─── */
  const handleToggleMute = async () => {
    try {
      const ep = isChatMuted ? `/user/unmute/${conversation._id}` : `/user/mute/${conversation._id}`;
      const { data } = await axiosInstance.put(ep);
      updateUser(data);
      toast.success(isChatMuted ? 'Chat unmuted' : 'Chat muted');
    } catch {
      toast.error('Failed to toggle mute.');
    }
  };

  const handleToggleBlock = async (target: User | null | undefined = other) => {
    if (!target?._id) return;
    const targetBlocked = user?.blockedUsers?.includes(target._id);
    try {
      const ep = targetBlocked ? `/user/unblock/${target._id}` : `/user/block/${target._id}`;
      const { data } = await axiosInstance.put(ep);
      updateUser(data);
      toast.success(targetBlocked ? 'User unblocked' : 'User blocked');
    } catch {
      toast.error('Failed to toggle block.');
    }
  };

  const convMessages = useMemo<Message[]>(() => (conversationId && messages[conversationId]) || [], [messages, conversationId]);
  const filteredMessages = useMemo(() => {
    if (!searchText.trim()) return convMessages;
    return convMessages.filter((msg) =>
      msg.content?.toLowerCase().includes(searchText.toLowerCase())
    );
  }, [convMessages, searchText]);
  const isOtherTyping = !conversation?.isGroup && !!conversationId && !!other && !!typingUsers[conversationId]?.has(other._id);

  /* ─── Load messages ─── */
  useEffect(() => {
    if (!conversationId) return;
    axiosInstance.get<Message[]>(`/message/${conversationId}`).then(({ data }) => {
      setMessages(conversationId, Array.isArray(data) ? data : []);
    }).catch((err) => {
      console.error('Failed to load messages:', err);
      toast.error(apiMessage(err, 'Failed to load messages.'));
    });
  }, [conversationId, setMessages]);

  /* ─── Scroll to bottom ─── */
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [convMessages.length, isOtherTyping]);

  /* ─── Mark seen ─── */
  useEffect(() => {
    const socket = getSocket();
    const unread = convMessages.filter(
      (m) => !m.seen && refId(m.sender) !== user?._id
    );
    unread.forEach((m) => socket?.emit('mark-seen', { messageId: m._id }));
  }, [convMessages, user]);

  /* ─── Incoming call socket listener ─── */
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onIncoming = (data: IncomingCall) => {
      setIncomingCall(data);
      setCallType(data.callType);
      setCallState('incoming');
    };
    const onAccepted = (data: { roomName: string }) => {
      setRoomName(data.roomName);
      setCallState('connected');
      toast.success('Call connected!');
    };
    const onRejected = () => {
      setCallState('idle');
      setRoomName(null);
      toast('Call declined');
    };
    const onEnded = () => {
      setCallState('idle');
      setRoomName(null);
      toast('Call ended');
    };

    socket.on('call-incoming', onIncoming);
    socket.on('call-accepted', onAccepted);
    socket.on('call-rejected', onRejected);
    socket.on('call-ended', onEnded);

    return () => {
      socket.off('call-incoming', onIncoming);
      socket.off('call-accepted', onAccepted);
      socket.off('call-rejected', onRejected);
      socket.off('call-ended', onEnded);
    };
  }, []);

  /* ─── Start a call ─── */
  const startCall = (type: CallType) => {
    if (!other?._id || !conversationId) return;
    const rn = makeRoomName(conversationId);
    setRoomName(rn ?? null);
    setCallType(type);
    setCallState('outgoing');
    getSocket()?.emit('call-offer', { toUserId: other._id, callType: type, roomName: rn });
  };

  const acceptCall = () => {
    const rn = incomingCall?.roomName;
    setRoomName(rn ?? null);
    getSocket()?.emit('call-answer', { toUserId: incomingCall?.fromUserId, roomName: rn });
    setCallState('connected');
    setIncomingCall(null);
  };

  const rejectCall = () => {
    getSocket()?.emit('call-reject', { toUserId: incomingCall?.fromUserId });
    setCallState('idle');
    setIncomingCall(null);
    setRoomName(null);
  };

  const endCall = () => {
    const toId = incomingCall?.fromUserId || other?._id;
    getSocket()?.emit('call-end', { toUserId: toId });
    setCallState('idle');
    setIncomingCall(null);
    setRoomName(null);
  };

  /* Reset the auto-growing composer after a message is sent */
  useEffect(() => {
    if (!text) {
      const el = document.getElementById('message-input');
      if (el) el.style.height = '';
    }
  }, [text]);

  /* ─── Echo Meet: create a meeting, share its link here, then open it ─── */
  const startMeetingInChat = async () => {
    if (startingMeet || !conversationId) return;
    setStartingMeet(true);
    try {
      const { data } = await axiosInstance.post<{ meeting: { code: string } }>('/meet', { title: conversation?.name || '' });
      const code = data.meeting.code;
      const { data: msg } = await axiosInstance.post<Message>('/message', {
        conversationId,
        content: `📹 Join my Echo Meet: ${meetingUrl(code)}`,
        type: 'text',
      });
      addMessage(msg);
      updateLastMessage(conversationId, msg);
      navigate(`/meet/${code}`);
    } catch (err) {
      toast.error(apiMessage(err, 'Could not start a meeting.'));
    } finally {
      setStartingMeet(false);
    }
  };

  /* ─── Typing ─── */
  const handleTextChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    if (!isTypingIndicatorsEnabled()) return;
    const socket = getSocket();
    socket?.emit('typing', { conversationId });
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      socket?.emit('stop-typing', { conversationId });
    }, 1500);
  };

  /* ─── Attachments ─── */
  const canAttach = config?.features?.imageSharing !== false;

  const clearAttachment = useCallback(() => {
    setAttachment((current) => {
      if (current?.previewUrl) URL.revokeObjectURL(current.previewUrl);
      return null;
    });
    if (mediaInputRef.current) mediaInputRef.current.value = '';
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const pickAttachment = (file: File | undefined) => {
    if (!file) return;
    if (!canAttach) return toast.error('Sharing files is turned off.');
    const problem = attachmentProblem(file);
    if (problem) return toast.error(problem);
    const kind = attachmentKind(file);
    clearAttachment();
    setAttachment({ file, kind, previewUrl: kind === 'file' ? '' : URL.createObjectURL(file) });
    textareaRef.current?.focus();
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => pickAttachment(e.target.files?.[0]);

  // Drop the attachment when switching chats
  useEffect(() => clearAttachment, [conversationId, clearAttachment]);

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const file = e.clipboardData.files?.[0];
    if (file) {
      e.preventDefault();
      pickAttachment(file);
    }
  };

  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes('Files');
  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    if (!hasFiles(e) || !canAttach || isBlocked) return;
    e.preventDefault();
    dragDepth.current += 1;
    setIsDragging(true);
  };
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (hasFiles(e) && canAttach && !isBlocked) e.preventDefault();
  };
  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!hasFiles(e)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDragging(false);
  };
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);
    if (!isBlocked) pickAttachment(e.dataTransfer.files?.[0]);
  };

  /* ─── Emoji ─── */
  const insertEmoji = (emoji: string) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    setText(text.slice(0, start) + emoji + text.slice(end));
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };

  const openAttachMenu = (button: HTMLElement) => {
    const rect = button.getBoundingClientRect();
    const items = canAttach ? 3 : 1;
    setAttachMenu({ x: rect.left, y: Math.max(8, rect.top - (items * 36 + 16)) });
  };

  /* ─── Send text ─── */
  const sendTextMessage = useCallback(async () => {
    if (!text.trim() || isSending || !conversationId) return;
    setIsSending(true);
    try {
      const { data: newMessage } = await axiosInstance.post<Message>('/message', {
        conversationId,
        content: text.trim(),
        type: 'text',
      });
      addMessage(newMessage);
      updateLastMessage(conversationId, newMessage);
      setText('');
      if (isTypingIndicatorsEnabled()) {
        getSocket()?.emit('stop-typing', { conversationId });
      }
    } catch (err) {
      toast.error(apiMessage(err, 'Failed to send message.'));
    } finally {
      setIsSending(false);
    }
  }, [text, conversationId, isSending, addMessage, updateLastMessage]);

  /* ─── Send attachment (photo, video or any file); the typed text becomes its caption ─── */
  const sendAttachment = async () => {
    if (!attachment || !conversationId || isSending) return;
    setIsSending(true);
    setUploadProgress(0);
    try {
      const fd = new FormData();
      fd.append('file', attachment.file);
      fd.append('conversationId', conversationId);
      fd.append('type', attachment.kind);
      if (text.trim()) fd.append('caption', text.trim());
      const { data: newMessage } = await axiosInstance.post<Message>('/message/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (ev) => {
          if (ev.total) setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
        },
      });
      addMessage(newMessage);
      updateLastMessage(conversationId, newMessage);
      clearAttachment();
      setText('');
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
    } catch (err) {
      toast.error(apiMessage(err, 'Failed to send file.'));
    } finally {
      setIsSending(false);
      setUploadProgress(null);
    }
  };

  const handleSend = () => (attachment ? sendAttachment() : sendTextMessage());

  /* ─── Send voice ─── */
  const sendVoice = async () => {
    if (!audioBlob || !conversationId) return;
    setIsSending(true);
    try {
      const fd = new FormData();
      fd.append('file', audioBlob, 'voice.webm');
      fd.append('conversationId', conversationId);
      fd.append('type', 'voice');
      const { data: newMessage } = await axiosInstance.post<Message>('/message/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      addMessage(newMessage);
      updateLastMessage(conversationId, newMessage);
      clearAudio();
    } catch {
      toast.error('Failed to send voice note.');
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const getTypingText = () => {
    const ids = conversationId ? typingUsers[conversationId] : undefined;
    if (!ids || ids.size === 0) return null;
    const typingList = Array.from(ids)
      .filter((id) => id !== user?._id)
      .map((id) => conversation?.participants?.find((p) => p._id === id))
      .filter((p) => p !== undefined);
    if (typingList.length === 0) return null;
    if (typingList.length === 1) return `${typingList[0].nickname || typingList[0].username} is typing…`;
    if (typingList.length === 2) return `${typingList[0].username} and ${typingList[1].username} are typing…`;
    return 'Several people are typing…';
  };

  const title = conversation?.isGroup
    ? (conversation.workspace ? `#${conversation.name}` : conversation.name)
    : (other?.nickname || other?.username);

  const headerAvatar = conversation?.isGroup
    ? getFallbackGroupAvatar(conversation)
    : getAvatar(other);

  const toggleInfo = () => {
    setSelectedProfileUser(conversation?.isGroup ? null : other ?? null);
    setShowInfo(!showInfo);
  };

  const closeInfo = () => {
    setShowInfo(false);
    setSelectedProfileUser(null);
  };

  return (
    <>
      {/* ── Call Modal ── */}
      {callState !== 'idle' && (
        <CallModal
          state={callState}
          callType={callType}
          roomName={roomName}
          other={
            callState === 'incoming' && incomingCall
              ? {
                _id: incomingCall.fromUserId,
                username: incomingCall.fromUsername,
                nickname: incomingCall.fromUsername,
                avatar: incomingCall.fromAvatar,
              }
              : other
          }
          localUser={user}
          onEnd={endCall}
          onAccept={acceptCall}
          onReject={rejectCall}
        />
      )}

      <div className={`flex flex-row h-full overflow-hidden w-full relative ${chatThemeClass}`}>

        {/* ── MAIN CHAT COLUMN ── */}
        <div
          className="flex-1 flex flex-col h-full overflow-hidden min-w-0 bg-app relative"
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {isDragging && (
            <div className="drop-overlay">
              <Upload size={26} />
              Drop to attach
              <span className="text-[12px] font-normal text-mute">Any file up to 25 MB</span>
            </div>
          )}

          {/* Header */}
          <header className="h-16 flex items-center justify-between gap-3 px-3 md:px-5 flex-shrink-0 hairline-b bg-surface">
            <div className="flex items-center gap-2 min-w-0">
              {onBack && (
                <button onClick={onBack} className="icon-btn md:hidden -ml-1" aria-label="Back">
                  <ArrowLeft size={19} />
                </button>
              )}
              <button
                type="button"
                onClick={toggleInfo}
                className="flex items-center gap-3 min-w-0 rounded-lg px-1.5 py-1 -ml-1.5 hover:bg-[var(--bg-hover)] cursor-pointer text-left"
              >
                {conversation?.isGroup && conversation.workspace ? (
                  <div className="w-9 h-9 rounded-[10px] flex items-center justify-center bg-panel border border-pri text-mute flex-shrink-0">
                    <Hash size={16} />
                  </div>
                ) : (
                  <Avatar
                    src={headerAvatar}
                    name={title}
                    sizeClass="w-9 h-9"
                    borderRadiusClass={conversation?.isGroup ? 'rounded-[10px]' : 'rounded-full'}
                    isOnline={!conversation?.isGroup && other?.isOnline}
                  />
                )}
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-pri leading-tight truncate">{title}</p>
                  <p className="text-[12.5px] leading-tight mt-0.5 truncate">
                    {conversation?.isGroup ? (
                      <span className="text-mute">{conversation.participants?.length || 0} members</span>
                    ) : isOtherTyping ? (
                      <span className="text-accent">typing…</span>
                    ) : other?.isOnline ? (
                      <span style={{ color: 'var(--success-text)' }}>Online</span>
                    ) : (
                      <span className="text-mute">Last seen {formatLastSeen(other?.lastSeen)}</span>
                    )}
                  </p>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-0.5 flex-shrink-0">
              {!conversation?.isGroup && config?.features?.voiceCalls !== false && (
                <button
                  onClick={() => startCall('audio')}
                  disabled={callState !== 'idle' || isBlocked}
                  className="icon-btn"
                  title="Voice call"
                  aria-label="Voice call"
                >
                  <Phone size={18} />
                </button>
              )}
              {!conversation?.isGroup && config?.features?.videoCalls !== false && (
                <button
                  onClick={() => startCall('video')}
                  disabled={callState !== 'idle' || isBlocked}
                  className="icon-btn"
                  title="Video call"
                  aria-label="Video call"
                >
                  <Video size={19} />
                </button>
              )}
              {conversation?.isGroup && !isBlocked && (
                <button
                  onClick={startMeetingInChat}
                  disabled={startingMeet}
                  className="btn btn-secondary btn-sm mr-1"
                  title="Start an Echo Meet and share the link here"
                >
                  {startingMeet ? <span className="spinner" /> : <Video size={15} />}
                  <span className="hidden sm:inline">Meet</span>
                </button>
              )}
              <button
                onClick={() => {
                  setShowSearch(!showSearch);
                  if (showSearch) setSearchText('');
                }}
                className={`icon-btn ${showSearch ? 'is-active' : ''}`}
                title="Search in conversation"
                aria-label="Search in conversation"
              >
                <Search size={18} />
              </button>
              <button
                onClick={toggleInfo}
                className={`icon-btn ${showInfo ? 'is-active' : ''}`}
                title="Details"
                aria-label="Conversation details"
              >
                <Info size={18} />
              </button>
            </div>
          </header>

          {showSearch && (
            <div className="px-3 md:px-5 py-2 flex items-center gap-2 hairline-b bg-surface animate-fade-in">
              <div className="input-group h-9 flex-1">
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Search messages"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  autoFocus
                />
                {searchText && (
                  <span className="text-[12px] text-mute whitespace-nowrap">
                    {filteredMessages.length} found
                  </span>
                )}
              </div>
              <button
                onClick={() => { setShowSearch(false); setSearchText(''); }}
                className="btn btn-ghost btn-sm"
              >
                Done
              </button>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto chat-messages-area">
            <div className="max-w-3xl mx-auto px-3 md:px-6 py-5 space-y-3 min-h-full flex flex-col">
              {convMessages.length === 0 && (
                <div className="flex-1 flex items-center justify-center">
                  <div className="empty-state">
                    <div className="empty-icon"><MessageSquareQuote size={20} /></div>
                    <p className="empty-title">
                      {conversation?.isGroup
                        ? (conversation.workspace ? `Welcome to #${conversation.name}` : `Welcome to ${conversation.name}`)
                        : `Say hello to ${other?.nickname || other?.username}`}
                    </p>
                    <p className="empty-desc">This is the beginning of your conversation.</p>
                  </div>
                </div>
              )}
              {convMessages.length > 0 && <div className="flex-1" />}
              {filteredMessages.map((msg) => (
                <MessageBubble key={msg._id} message={msg} searchQuery={searchText} />
              ))}
              {conversation?.isGroup ? (
                getTypingText() && (
                  <div className="flex items-center gap-2 fade-in pl-10">
                    <div className="bubble-received flex items-center gap-1 !py-3">
                      <div className="typing-dot" /><div className="typing-dot" /><div className="typing-dot" />
                    </div>
                    <span className="text-[12px] text-mute">{getTypingText()}</span>
                  </div>
                )
              ) : (
                isOtherTyping && (
                  <div className="flex items-end gap-2 fade-in">
                    <Avatar src={getAvatar(other)} name={other?.username} sizeClass="w-8 h-8" />
                    <div className="bubble-received flex items-center gap-1 !py-3.5 !px-4">
                      <div className="typing-dot" /><div className="typing-dot" /><div className="typing-dot" />
                    </div>
                  </div>
                )
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          {attachMenu && (
            <ContextMenu
              x={attachMenu.x}
              y={attachMenu.y}
              onClose={() => setAttachMenu(null)}
              items={[
                ...(canAttach ? [
                  { label: 'Photo or video', icon: ImageIcon, onClick: () => { setAttachMenu(null); mediaInputRef.current?.click(); } },
                  { label: 'File', icon: Paperclip, onClick: () => { setAttachMenu(null); fileInputRef.current?.click(); } },
                ] : []),
                { label: 'Poll', icon: BarChart3, onClick: () => { setAttachMenu(null); setShowPollModal(true); } },
              ]}
            />
          )}
          {emojiAnchor && (
            <EmojiPicker anchor={emojiAnchor} onSelect={insertEmoji} onClose={() => setEmojiAnchor(null)} />
          )}

          {/* Composer */}
          <div className="px-3 md:px-6 pt-2 pb-3 md:pb-4 flex-shrink-0 bg-app">
            <div className="max-w-3xl mx-auto">
              {/* Attachment preview */}
              {attachment && (
                <div className="card mb-2 p-2.5 animate-fade-in">
                  <div className="flex items-center gap-3">
                    <div className="relative flex-shrink-0">
                      {attachment.kind === 'image' && (
                        <img src={attachment.previewUrl} alt="" className="h-16 w-16 rounded-lg object-cover" />
                      )}
                      {attachment.kind === 'video' && (
                        <video src={attachment.previewUrl} muted preload="metadata" className="h-16 w-16 rounded-lg object-cover bg-black" />
                      )}
                      {attachment.kind === 'file' && (
                        <div className="h-16 w-16 rounded-lg flex items-center justify-center bg-[var(--accent-soft)] text-accent">
                          {renderFileIcon(attachment.file.type, attachment.file.name, 26)}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13.5px] font-medium text-pri truncate">{attachment.file.name}</p>
                      <p className="text-[12px] text-mute">
                        {formatFileSize(attachment.file.size)}
                        {uploadProgress !== null ? ` · Uploading ${uploadProgress}%` : ' · Add a caption below or send'}
                      </p>
                    </div>
                    <button onClick={clearAttachment} disabled={isSending} className="btn btn-ghost btn-sm">
                      Remove
                    </button>
                    <button onClick={sendAttachment} disabled={isSending} className="btn btn-primary btn-sm">
                      {isSending ? 'Sending…' : 'Send'}
                    </button>
                  </div>
                  {uploadProgress !== null && (
                    <div className="mt-2 h-1 rounded-full overflow-hidden bg-[var(--bg-hover)]" role="progressbar"
                      aria-valuenow={uploadProgress} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress">
                      <div className="h-full transition-all duration-200" style={{ width: `${uploadProgress}%`, background: 'var(--accent)' }} />
                    </div>
                  )}
                </div>
              )}

              {/* Voice note preview */}
              {audioUrl && !isRecording && (
                <div className="card mb-2 p-2.5 flex items-center gap-2 animate-fade-in">
                  <audio controls src={audioUrl} className="h-9 flex-1 min-w-0" />
                  <button onClick={clearAudio} className="icon-btn" title="Discard" aria-label="Discard voice note">
                    <Trash2 size={16} />
                  </button>
                  <button onClick={sendVoice} disabled={isSending} className="btn btn-primary btn-sm">
                    <Send size={14} />{isSending ? 'Sending…' : 'Send'}
                  </button>
                </div>
              )}

              {isBlocked ? (
                <div className="card px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-[13.5px] text-sec flex items-center gap-2">
                    <Ban size={15} style={{ color: 'var(--danger-text)' }} /> You blocked this user.
                  </span>
                  <button onClick={() => handleToggleBlock(other)} className="btn btn-secondary btn-sm">Unblock</button>
                </div>
              ) : (
                <div className="composer">
                  <button
                    id="attach-btn"
                    onClick={(e) => openAttachMenu(e.currentTarget)}
                    className={`icon-btn ${attachMenu ? 'is-active' : ''}`}
                    title={canAttach ? 'Attach' : 'Create poll'}
                    aria-label="Attach a file or create a poll"
                    aria-haspopup="menu"
                    aria-expanded={!!attachMenu}
                  >
                    <Paperclip size={18} />
                  </button>
                  <input ref={mediaInputRef} type="file" accept="image/*,video/*" className="hidden" onChange={handleFileInput} />
                  <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileInput} />

                  {!isRecording && !audioUrl && (
                    <button
                      id="emoji-btn"
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setEmojiAnchor((a) => (a ? null : rect));
                      }}
                      className={`icon-btn ${emojiAnchor ? 'is-active' : ''}`}
                      title="Emoji"
                      aria-label="Insert emoji"
                      aria-haspopup="dialog"
                      aria-expanded={!!emojiAnchor}
                    >
                      <Smile size={18} />
                    </button>
                  )}

                  {!isRecording && !audioUrl && (
                    <textarea
                      id="message-input"
                      rows={1}
                      placeholder={conversation?.isGroup
                        ? (conversation.workspace ? `Message #${conversation.name}` : `Message ${conversation.name}`)
                        : `Message ${other?.nickname || other?.username}`}
                      ref={textareaRef}
                      value={text}
                      onPaste={handlePaste}
                      onChange={(e) => {
                        handleTextChange(e);
                        e.target.style.height = 'auto';
                        e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
                      }}
                      onKeyDown={handleKeyDown}
                    />
                  )}

                  {isRecording && (
                    <div className="flex-1 flex items-center gap-3 h-[34px] px-2">
                      <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--danger)' }} />
                      <div className="flex items-center gap-0.5 h-4">
                        {[...Array(5)].map((_, i) => (
                          <div key={i} className="waveform-bar" style={{ height: `${10 + ((i * 5 + 3) % 8)}px`, animationDelay: `${i * 0.12}s` }} />
                        ))}
                      </div>
                      <span className="text-[13px] tabular-nums text-pri">{formattedDuration}</span>
                      <button onClick={cancelRecording} className="btn btn-ghost btn-sm ml-auto">Cancel</button>
                    </div>
                  )}

                  {audioUrl && !isRecording && <div className="flex-1" />}

                  {!text.trim() && !attachment ? (
                    config?.features?.voiceNotes !== false && (
                      <button
                        id="mic-btn"
                        onClick={isRecording ? stopRecording : startRecording}
                        className={isRecording ? 'send-btn !bg-[var(--danger)]' : 'icon-btn'}
                        title={isRecording ? 'Stop recording' : 'Record voice message'}
                        aria-label={isRecording ? 'Stop recording' : 'Record voice message'}
                      >
                        {isRecording ? <MicOff size={17} /> : <Mic size={18} />}
                      </button>
                    )
                  ) : (
                    <button
                      id="send-btn"
                      onClick={handleSend}
                      disabled={(!text.trim() && !attachment) || isSending}
                      className="send-btn"
                      title="Send"
                      aria-label="Send message"
                    >
                      <Send size={16} />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── DETAILS PANEL ── */}
        {showInfo && (
          <aside className="absolute inset-0 z-40 md:static md:z-auto md:w-[320px] h-full flex flex-col flex-shrink-0 bg-surface md:hairline-l animate-slide-in-right">
            <div className="h-16 px-4 flex items-center justify-between gap-2 hairline-b flex-shrink-0">
              <div className="flex items-center gap-1 min-w-0">
                {conversation?.isGroup && selectedProfileUser && (
                  <button onClick={() => setSelectedProfileUser(null)} className="icon-btn icon-btn-sm -ml-1" aria-label="Back to group details">
                    <ArrowLeft size={16} />
                  </button>
                )}
                <h3 className="text-[15px] font-semibold text-pri truncate">
                  {(conversation?.isGroup && !selectedProfileUser)
                    ? (conversation.workspace ? 'Channel details' : 'Group details')
                    : 'Profile'}
                </h3>
              </div>
              <button onClick={closeInfo} className="icon-btn icon-btn-sm" aria-label="Close details">
                <X size={17} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {(conversation?.isGroup && !selectedProfileUser) ? (
                <>
                  <div className="flex flex-col items-center text-center px-5 pt-6 pb-5 hairline-b">
                    {conversation.workspace ? (
                      <div className="w-20 h-20 rounded-2xl flex items-center justify-center bg-panel border border-pri text-mute mb-3">
                        <Hash size={32} />
                      </div>
                    ) : (
                      <Avatar
                        src={getFallbackGroupAvatar(conversation)}
                        name={conversation.name}
                        sizeClass="w-20 h-20 mb-3"
                        borderRadiusClass="rounded-2xl"
                      />
                    )}
                    <h4 className="text-[17px] font-semibold text-pri">
                      {conversation.workspace ? `#${conversation.name}` : conversation.name}
                    </h4>
                    <p className="text-[13px] text-mute mt-0.5">{conversation.participants?.length || 0} members</p>
                  </div>

                  {conversation.workspace && (
                    <div className="px-5 py-4 hairline-b">
                      <p className="section-label mb-2">Invite code</p>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 font-mono text-[13px] px-3 py-2 rounded-lg bg-panel border border-pri text-pri select-all truncate">
                          {useWorkspaceStore.getState().activeWorkspace?.code || '—'}
                        </code>
                        <button
                          onClick={() => {
                            const code = useWorkspaceStore.getState().activeWorkspace?.code;
                            if (code) {
                              navigator.clipboard.writeText(code);
                              setIsCopied(true);
                              toast.success('Invite code copied');
                              setTimeout(() => setIsCopied(false), 2000);
                            }
                          }}
                          className="icon-btn border border-pri"
                          title="Copy invite code"
                          aria-label="Copy invite code"
                        >
                          {isCopied ? <Check size={15} style={{ color: 'var(--success-text)' }} /> : <Copy size={15} />}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Members */}
                  <div className="px-3 py-4 hairline-b">
                    <div className="flex items-center justify-between px-2 mb-2">
                      <p className="section-label">Members</p>
                      <button
                        onClick={() => setShowAddMember(!showAddMember)}
                        className="btn btn-ghost btn-sm !h-7 !px-2"
                      >
                        <UserPlus size={14} /> Add
                      </button>
                    </div>

                    {showAddMember && (
                      <div className="mx-2 mb-3 rounded-lg border border-pri bg-panel max-h-48 overflow-y-auto p-1">
                        {connections.filter((c) => !conversation.participants?.some((p) => p._id === c._id)).length === 0 ? (
                          <p className="text-[12.5px] text-mute px-2 py-3 text-center">No other contacts to add</p>
                        ) : (
                          connections
                            .filter((c) => !conversation.participants?.some((p) => p._id === c._id))
                            .map((c) => (
                              <div key={c._id} className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-[var(--bg-hover)]">
                                <Avatar src={getAvatar(c)} name={c.nickname || c.username} sizeClass="w-6 h-6" />
                                <span className="text-[13px] text-pri truncate flex-1">{c.nickname || c.username}</span>
                                <button
                                  onClick={async () => {
                                    try {
                                      if (conversation.workspace) {
                                        const wsId = refId(conversation.workspace);
                                        if (wsId) await useWorkspaceStore.getState().addMember(wsId, c._id);
                                        toast.success('Added to workspace');
                                      } else {
                                        const { data } = await axiosInstance.post<{ conversation: Conversation }>(`/conversation/${conversation._id}/member`, { userId: c._id });
                                        useChatStore.getState().addOrUpdateConversation(data.conversation);
                                        toast.success('Added to group');
                                      }
                                    } catch (err) {
                                      toast.error(apiMessage(err, 'Failed to add member.'));
                                    }
                                  }}
                                  className="btn btn-secondary btn-sm !h-6 !px-2 !text-[11.5px]"
                                >
                                  Add
                                </button>
                              </div>
                            ))
                        )}
                      </div>
                    )}

                    <div className="space-y-0.5">
                      {conversation.participants?.map((p) => {
                        const isUserAdmin = refId(conversation.groupAdmin) === p._id ||
                          useWorkspaceStore.getState().activeWorkspace?.owner === p._id;
                        return (
                          <button key={p._id} onClick={() => setSelectedProfileUser(p)} className="list-item !py-1.5">
                            <Avatar src={getAvatar(p)} name={p.nickname || p.username} sizeClass="w-8 h-8" isOnline={p.isOnline} />
                            <span className="text-[13.5px] text-pri truncate flex-1">
                              {p.nickname || p.username}
                              {p._id === user?._id && <span className="text-mute"> (you)</span>}
                            </span>
                            {isUserAdmin && <span className="badge">Admin</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-3">
                    <ActionButton
                      icon={isChatMuted ? Volume2 : VolumeX}
                      label={isChatMuted ? 'Unmute notifications' : 'Mute notifications'}
                      onClick={handleToggleMute}
                      active={isChatMuted}
                    />
                  </div>
                </>
              ) : (() => {
                const profileUser = selectedProfileUser || other;
                const isBlockedUser = profileUser ? user?.blockedUsers?.includes(profileUser._id) : false;
                const isSelf = profileUser?._id === user?._id;

                return (
                  <>
                    <div className="flex flex-col items-center text-center px-5 pt-6 pb-5 hairline-b">
                      <Avatar src={getAvatar(profileUser)} name={profileUser?.username} sizeClass="w-20 h-20 mb-3" />
                      <h4 className="text-[17px] font-semibold text-pri">{profileUser?.nickname || profileUser?.username}</h4>
                      <p className="text-[13px] text-mute">@{profileUser?.username}</p>
                      <span className={`badge mt-2.5 ${profileUser?.isOnline ? 'badge-success' : ''}`}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: profileUser?.isOnline ? 'var(--online)' : 'var(--text-muted)' }} />
                        {profileUser?.isOnline ? 'Online' : 'Offline'}
                      </span>
                    </div>

                    <div className="px-5 hairline-b divide-y divide-[var(--border-primary)]">
                      <InfoRow label="About">
                        {profileUser?.bio || <span className="text-mute">No bio yet.</span>}
                      </InfoRow>
                      {profileUser?.email && (
                        <InfoRow icon={Mail} label="Email">
                          <span className="block truncate select-text" title={profileUser.email}>{profileUser.email}</span>
                        </InfoRow>
                      )}
                      {profileUser?.createdAt && (
                        <InfoRow icon={Calendar} label="Member since">
                          {new Date(profileUser.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                        </InfoRow>
                      )}
                      {profileUser?.isAdmin && (
                        <InfoRow icon={ShieldAlert} label="Role">Administrator</InfoRow>
                      )}
                    </div>

                    {profileUser && !isSelf && (
                      <div className="p-3 space-y-0.5">
                        {!conversation?.isGroup && (
                          <ActionButton
                            icon={isChatMuted ? Volume2 : VolumeX}
                            label={isChatMuted ? 'Unmute notifications' : 'Mute notifications'}
                            onClick={handleToggleMute}
                            active={isChatMuted}
                          />
                        )}
                        <ActionButton
                          icon={Ban}
                          label={isBlockedUser ? 'Unblock user' : 'Block user'}
                          onClick={() => handleToggleBlock(profileUser)}
                          danger={!isBlockedUser}
                        />
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </aside>
        )}
      </div>

      <PollModal
        open={showPollModal}
        onClose={() => setShowPollModal(false)}
        conversationId={conversation?._id}
        onSuccess={(newMsg) => addMessage(newMsg)}
      />
    </>
  );
};

export default ChatWindow;
