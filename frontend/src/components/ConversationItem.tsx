import { formatConversationTime } from '../utils/formatTime';
import { Image as ImageIcon, Mic, Pin, BellOff, BarChart3, Hash, Video, Paperclip } from 'lucide-react';
import useChatStore from '../store/chatStore';
import useAuthStore from '../store/authStore';
import Avatar from './Avatar';
import { getUserAvatar, getGroupAvatar } from '../utils/avatar';
import { refId, populated } from '../types/models';
import type { Conversation } from '../types/models';

interface ConversationItemProps {
  conversation: Conversation;
  isActive: boolean;
  onClick: () => void;
}

const ConversationItem = ({ conversation, isActive, onClick }: ConversationItemProps) => {
  const { user } = useAuthStore();
  const { typingUsers } = useChatStore();

  const other = conversation.isGroup ? null : conversation.participants?.find((p) => p._id !== user?._id);
  const isChannel = conversation.isGroup && !!conversation.workspace;
  const avatar = conversation.isGroup ? getGroupAvatar(conversation) : getUserAvatar(other);
  const displayName = conversation.isGroup ? conversation.name : (other?.nickname || other?.username);

  const getTypingText = () => {
    const ids = typingUsers[conversation._id];
    if (!ids || ids.size === 0) return null;
    const typingList = Array.from(ids)
      .filter((id) => id !== user?._id)
      .map((id) => conversation.participants?.find((p) => p._id === id))
      .filter((p) => p !== undefined);
    if (typingList.length === 0) return null;
    if (conversation.isGroup) {
      if (typingList.length === 1) return `${typingList[0].nickname || typingList[0].username} is typing…`;
      if (typingList.length === 2) return `${typingList[0].username} and ${typingList[1].username} are typing…`;
      return 'Several people are typing…';
    }
    return 'typing…';
  };

  const typingText = getTypingText();
  const lastMsg = conversation.lastMessage;

  const getLastMsgPreview = () => {
    if (!lastMsg) return 'No messages yet';
    if (lastMsg.deleted) return 'Message deleted';
    if (lastMsg.type === 'image') return <span className="inline-flex items-center gap-1"><ImageIcon size={13} /> Photo</span>;
    if (lastMsg.type === 'voice') return <span className="inline-flex items-center gap-1"><Mic size={13} /> Voice message</span>;
    if (lastMsg.type === 'video') return <span className="inline-flex items-center gap-1"><Video size={13} /> Video</span>;
    if (lastMsg.type === 'file') return <span className="inline-flex items-center gap-1 min-w-0"><Paperclip size={13} className="flex-shrink-0" /> <span className="truncate">{lastMsg.fileName || 'File'}</span></span>;
    if (lastMsg.type === 'poll') return <span className="inline-flex items-center gap-1"><BarChart3 size={13} /> {lastMsg.pollQuestion || 'Poll'}</span>;

    // In groups, prefix with sender name for context
    const sender = populated(lastMsg.sender);
    const senderName = refId(lastMsg.sender) === user?._id
      ? 'You'
      : (sender?.nickname || sender?.username || 'Someone');
    const content = lastMsg.content || '';
    return conversation.isGroup ? `${senderName}: ${content}` : content;
  };

  const isUnread = !!lastMsg && !lastMsg.seen && refId(lastMsg.sender) !== user?._id;
  const isMuted = user?.mutedConversations?.includes(conversation._id);
  const isPinned = user?.pinnedConversations?.includes(conversation._id);

  return (
    <button onClick={onClick} className={`list-item ${isActive ? 'is-active' : ''}`}>
      {isChannel ? (
        <div className="w-10 h-10 rounded-[10px] flex items-center justify-center flex-shrink-0 bg-panel border border-pri text-mute">
          <Hash size={17} />
        </div>
      ) : (
        <Avatar
          src={avatar}
          name={displayName}
          sizeClass="w-10 h-10"
          borderRadiusClass={conversation.isGroup ? 'rounded-[10px]' : 'rounded-full'}
          isOnline={!conversation.isGroup && other?.isOnline}
        />
      )}

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`text-[14px] truncate text-pri ${isUnread ? 'font-semibold' : 'font-medium'}`}>
              {displayName}
            </span>
            {isMuted && <BellOff size={12} className="text-mute flex-shrink-0" aria-label="Muted" />}
            {isPinned && <Pin size={12} className="text-mute flex-shrink-0" aria-label="Pinned" />}
          </div>
          {conversation.lastMessageAt && (
            <span className={`text-[11.5px] flex-shrink-0 ${isUnread ? 'text-accent font-semibold' : 'text-mute'}`}>
              {formatConversationTime(conversation.lastMessageAt)}
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 mt-0.5">
          <p
            className={`text-[13px] truncate flex-1 ${typingText ? 'text-accent' : isUnread ? 'text-pri' : 'text-mute'}`}
          >
            {typingText || getLastMsgPreview()}
          </p>
          {isUnread && <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: 'var(--accent)' }} />}
        </div>
      </div>
    </button>
  );
};

export default ConversationItem;
