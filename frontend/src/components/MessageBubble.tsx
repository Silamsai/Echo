import { useState } from 'react';
import { CheckCheck, Check, BarChart3, Mic, Ban, Video, Download, SmilePlus, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatMessageTime } from '../utils/formatTime';
import useAuthStore from '../store/authStore';
import useChatStore from '../store/chatStore';
import Avatar from './Avatar';
import EmojiPicker from './EmojiPicker';
import axiosInstance from '../utils/axiosInstance';
import toast from 'react-hot-toast';
import { getUserAvatar } from '../utils/avatar';
import { apiMessage } from '../utils/errors';
import { fileExtension, formatFileSize, renderFileIcon } from '../utils/files';
import { populated, refId } from '../types/models';
import type { Id, Message, User } from '../types/models';
import type { ReactNode } from 'react';

const safeHostname = (url: string) => {
  try { return new URL(url).hostname; } catch { return url; }
};

const URL_SPLIT = /(https?:\/\/[^\s]+)/g;
const MEET_LINK = /https?:\/\/[^\s]+\/meet\/([a-z]{3}-[a-z]{4}-[a-z]{3})\b/i;

/** One-tap reactions; the + button opens the full picker. */
const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

interface ReactionGroup {
  emoji: string;
  count: number;
  mine: boolean;
  names: string[];
}

interface MessageBubbleProps {
  message: Message;
  searchQuery?: string;
}

const MessageBubble = ({ message, searchQuery }: MessageBubbleProps) => {
  const { user } = useAuthStore();
  const { activeConversation, setSelectedProfileUser, addMessage, updateMessage } = useChatStore();
  const [reactMenu, setReactMenu] = useState<{ mode: 'quick' | 'full'; anchor: DOMRect } | null>(null);
  const isSent = refId(message.sender) === user?._id;
  const sender = populated(message.sender);
  const senderName = sender?.nickname || sender?.username;
  const navigate = useNavigate();

  if (message.deleted) {
    return (
      <div className={`flex ${isSent ? 'justify-end' : 'justify-start'} ${isSent ? '' : 'pl-10'}`}>
        <span className="inline-flex items-center gap-1.5 text-[13px] italic px-3 py-1.5 rounded-xl border border-pri text-mute">
          <Ban size={13} /> Message deleted
        </span>
      </div>
    );
  }

  const highlightText = (text: string | undefined, query: string | undefined): ReactNode => {
    if (!query || !text) return text;
    const parts = text.split(new RegExp(`(${query.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')})`, 'gi'));
    return parts.map((part, index) =>
      part.toLowerCase() === query.toLowerCase() ? <mark key={index}>{part}</mark> : part
    );
  };

  // Text with clickable links (search highlighting applies to non-link text)
  const renderText = (text: string | undefined, query: string | undefined): ReactNode => {
    if (!text) return text;
    return text.split(URL_SPLIT).map((part, i) =>
      i % 2 === 1 ? (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 break-all"
          onClick={(e) => {
            const meet = part.match(MEET_LINK);
            if (meet) { e.preventDefault(); navigate(`/meet/${meet[1].toLowerCase()}`); }
          }}
        >
          {part}
        </a>
      ) : (
        <span key={i}>{highlightText(part, query)}</span>
      )
    );
  };

  const meetCode = message.type === 'text' ? message.content?.match(MEET_LINK)?.[1]?.toLowerCase() : null;

  const handleVoteOption = async (optionId: Id) => {
    try {
      const response = await axiosInstance.post<Message>(`/message/${message._id}/vote`, { optionId });
      addMessage(response.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to submit vote.');
    }
  };

  const react = async (emoji: string) => {
    setReactMenu(null);
    try {
      const { data } = await axiosInstance.post<Message>(`/message/${message._id}/react`, { emoji });
      updateMessage(data);
    } catch (err) {
      toast.error(apiMessage(err, 'Could not add reaction.'));
    }
  };

  const reactionGroups = (message.reactions || []).reduce<ReactionGroup[]>((groups, r) => {
    const reactor = populated<User>(r.user);
    const mine = refId(r.user) === user?._id;
    const name = mine ? 'You' : reactor?.nickname || reactor?.username || 'Someone';
    const group = groups.find((g) => g.emoji === r.emoji);
    if (group) {
      group.count += 1;
      group.mine ||= mine;
      group.names.push(name);
    } else {
      groups.push({ emoji: r.emoji, count: 1, mine, names: [name] });
    }
    return groups;
  }, []);
  const myReaction = (message.reactions || []).find((r) => refId(r.user) === user?._id)?.emoji;

  const fileDetails = [fileExtension(message.fileName).toUpperCase(), message.fileSize ? formatFileSize(message.fileSize) : '']
    .filter(Boolean).join(' · ');

  const totalVotes = message.pollOptions?.reduce((sum, opt) => sum + (opt.votes?.length || 0), 0) || 0;
  const openProfile = () => { if (sender) setSelectedProfileUser(sender); };

  const meta = (
    <div className={`flex items-center gap-1 mt-1 px-1 text-[11px] text-mute ${isSent ? 'justify-end' : ''}`}>
      <span>{formatMessageTime(message.createdAt)}</span>
      {isSent && (
        message.seen
          ? <CheckCheck size={13} className="text-accent" aria-label="Seen" />
          : <Check size={13} aria-label="Sent" />
      )}
    </div>
  );

  const reactButton = (
    <button
      type="button"
      className="msg-react-btn icon-btn icon-btn-sm self-center flex-shrink-0"
      onClick={(e) => {
        const anchor = e.currentTarget.getBoundingClientRect();
        setReactMenu((m) => (m ? null : { mode: 'quick', anchor }));
      }}
      title="React"
      aria-label="React to message"
      aria-haspopup="menu"
      aria-expanded={!!reactMenu}
    >
      <SmilePlus size={16} />
    </button>
  );

  return (
    <div className={`msg-row flex ${isSent ? 'justify-end' : 'justify-start'} items-end gap-2 fade-in`}>
      {!isSent && (
        <div className="mb-5">
          <Avatar
            src={getUserAvatar(sender)}
            name={senderName}
            sizeClass="w-8 h-8"
            onClick={openProfile}
          />
        </div>
      )}

      {isSent && reactButton}

      <div className={`flex flex-col ${isSent ? 'items-end' : 'items-start'} max-w-[78%] md:max-w-[65%] min-w-0`}>
        {!isSent && activeConversation?.isGroup && (
          <button
            type="button"
            onClick={openProfile}
            className="text-[12px] font-semibold text-sec hover:text-[var(--text-primary)] mb-1 px-1 cursor-pointer"
          >
            {senderName}
          </button>
        )}

        {/* Image */}
        {message.type === 'image' && message.fileUrl && (
          <div className={`overflow-hidden rounded-2xl ${isSent ? 'rounded-br-md' : 'rounded-bl-md'} border border-pri bg-panel`}>
            <img
              src={message.fileUrl}
              alt="Shared"
              className="block max-w-[280px] w-full max-h-[320px] object-cover cursor-zoom-in"
              onClick={() => window.open(message.fileUrl, '_blank')}
            />
            {message.content && (
              <div className={`${isSent ? 'bubble-sent' : 'bubble-received'} !rounded-none !border-0`}>
                {renderText(message.content, searchQuery)}
              </div>
            )}
          </div>
        )}

        {/* Video */}
        {message.type === 'video' && message.fileUrl && (
          <div className={`overflow-hidden rounded-2xl ${isSent ? 'rounded-br-md' : 'rounded-bl-md'} border border-pri bg-panel`}>
            <video
              src={message.fileUrl}
              controls
              preload="metadata"
              playsInline
              className="block max-w-[300px] w-full max-h-[340px] bg-black"
            />
            {message.content && (
              <div className={`${isSent ? 'bubble-sent' : 'bubble-received'} !rounded-none !border-0`}>
                {renderText(message.content, searchQuery)}
              </div>
            )}
          </div>
        )}

        {/* File */}
        {message.type === 'file' && message.fileUrl && (
          <div className={`${isSent ? 'bubble-sent' : 'bubble-received'} !p-2.5 w-[280px] max-w-full`}>
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: isSent ? 'rgba(255,255,255,0.18)' : 'var(--accent-soft)', color: isSent ? '#fff' : 'var(--accent-text)' }}
              >
                {renderFileIcon(message.fileMime, message.fileName, 19)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13.5px] font-medium truncate" title={message.fileName}>{message.fileName || 'File'}</p>
                {fileDetails && <p className="text-[11.5px] opacity-75">{fileDetails}</p>}
              </div>
              <a
                href={message.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={message.fileName || true}
                className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors hover:bg-[rgba(127,127,127,0.18)]"
                title="Download"
                aria-label={`Download ${message.fileName || 'file'}`}
              >
                <Download size={16} />
              </a>
            </div>
            {message.fileMime?.startsWith('audio/') && (
              <audio controls preload="metadata" src={message.fileUrl} className="h-8 w-full mt-2" />
            )}
            {message.content && (
              <div className="mt-2 px-0.5">{renderText(message.content, searchQuery)}</div>
            )}
          </div>
        )}

        {/* Voice note */}
        {message.type === 'voice' && message.fileUrl && (
          <div className={`${isSent ? 'bubble-sent' : 'bubble-received'} flex items-center gap-2.5 !py-2 !px-2.5`}>
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: isSent ? 'rgba(255,255,255,0.18)' : 'var(--accent-soft)', color: isSent ? '#fff' : 'var(--accent-text)' }}
            >
              <Mic size={15} />
            </div>
            <audio controls className="h-8 w-[200px] max-w-full">
              <source src={message.fileUrl} type="audio/webm" />
            </audio>
          </div>
        )}

        {/* Text */}
        {message.type === 'text' && (
          <div className={isSent ? 'bubble-sent' : 'bubble-received'}>
            {renderText(message.content, searchQuery)}
          </div>
        )}

        {/* Poll */}
        {message.type === 'poll' && (
          <div className="card w-[300px] max-w-full p-4 text-left" style={{ background: 'var(--bg-elevated)' }}>
            <div className="flex items-start gap-2.5 mb-3">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 bg-[var(--accent-soft)] text-accent">
                <BarChart3 size={15} />
              </div>
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-pri leading-snug break-words">{message.pollQuestion}</p>
                <p className="text-[12px] text-mute mt-0.5">
                  Poll · {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              {message.pollOptions?.map((opt) => {
                const optVotes = opt.votes?.length || 0;
                const hasVoted = opt.votes?.some((v) => refId(v) === user?._id);
                const percent = totalVotes > 0 ? Math.round((optVotes / totalVotes) * 100) : 0;

                return (
                  <button
                    key={opt._id}
                    onClick={() => handleVoteOption(opt._id)}
                    className="relative w-full overflow-hidden rounded-lg border px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors hover:border-[var(--border-strong)]"
                    style={{ borderColor: hasVoted ? 'var(--accent-border)' : 'var(--border-primary)' }}
                  >
                    <div
                      className="absolute inset-y-0 left-0 transition-all duration-300"
                      style={{ width: `${percent}%`, background: hasVoted ? 'var(--accent-soft)' : 'var(--bg-hover)' }}
                    />
                    <span className="relative flex items-center gap-2 min-w-0">
                      <span
                        className="w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0"
                        style={{
                          borderColor: hasVoted ? 'var(--accent)' : 'var(--border-strong)',
                          background: hasVoted ? 'var(--accent)' : 'transparent',
                        }}
                      >
                        {hasVoted && <Check size={10} className="text-white" strokeWidth={3} />}
                      </span>
                      <span className={`text-[13.5px] truncate ${hasVoted ? 'text-pri font-medium' : 'text-sec'}`}>{opt.text}</span>
                    </span>
                    <span className="relative text-[12px] tabular-nums flex-shrink-0 text-mute">
                      {percent}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Echo Meet invite */}
        {meetCode && (
          <div className="card mt-1.5 w-[260px] max-w-full p-3 flex items-center gap-3" style={{ background: 'var(--bg-elevated)' }}>
            <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: 'var(--accent)', color: '#fff' }}>
              <Video size={17} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13.5px] font-semibold text-pri leading-tight">Echo Meet</p>
              <p className="text-[12px] text-mute font-mono truncate">{meetCode}</p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => navigate(`/meet/${meetCode}`)}>Join</button>
          </div>
        )}

        {/* Link preview */}
        {message.type === 'text' && message.linkPreview?.url && (
          <a
            href={message.linkPreview.url}
            target="_blank"
            rel="noopener noreferrer"
            className="card block mt-1.5 overflow-hidden max-w-[300px] text-left hover:border-[var(--border-strong)] transition-colors"
            style={{ background: 'var(--bg-elevated)' }}
          >
            {message.linkPreview.image && (
              <img
                src={message.linkPreview.image}
                alt=""
                className="w-full h-36 object-cover hairline-b"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            )}
            <div className="p-3">
              <span className="text-[11.5px] text-mute">{safeHostname(message.linkPreview.url)}</span>
              <p className="text-[13.5px] font-semibold text-pri line-clamp-1 mt-0.5">{message.linkPreview.title}</p>
              {message.linkPreview.description && (
                <p className="text-[12.5px] text-sec line-clamp-2 mt-0.5 leading-snug">{message.linkPreview.description}</p>
              )}
            </div>
          </a>
        )}

        {reactionGroups.length > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1 ${isSent ? 'justify-end' : ''}`}>
            {reactionGroups.map((g) => (
              <button
                key={g.emoji}
                type="button"
                onClick={() => react(g.emoji)}
                className={`reaction-chip ${g.mine ? 'is-mine' : ''}`}
                title={g.names.join(', ')}
                aria-label={`${g.emoji} ${g.count}: ${g.names.join(', ')}`}
                aria-pressed={g.mine}
              >
                <span className="reaction-emoji">{g.emoji}</span>
                <span className="tabular-nums">{g.count}</span>
              </button>
            ))}
          </div>
        )}

        {meta}
      </div>

      {!isSent && reactButton}

      {reactMenu?.mode === 'quick' && (
        <QuickReactions
          anchor={reactMenu.anchor}
          alignRight={isSent}
          mine={myReaction}
          onPick={react}
          onMore={() => setReactMenu({ mode: 'full', anchor: reactMenu.anchor })}
          onClose={() => setReactMenu(null)}
        />
      )}
      {reactMenu?.mode === 'full' && (
        <EmojiPicker
          anchor={reactMenu.anchor}
          alignRight={isSent}
          onSelect={react}
          onClose={() => setReactMenu(null)}
        />
      )}
    </div>
  );
};

/* Row of one-tap reactions shown above a message */
interface QuickReactionsProps {
  anchor: DOMRect;
  alignRight: boolean;
  mine?: string;
  onPick: (emoji: string) => void;
  onMore: () => void;
  onClose: () => void;
}

const BAR_WIDTH = 7 * 36 + 8;

const QuickReactions = ({ anchor, alignRight, mine, onPick, onMore, onClose }: QuickReactionsProps) => {
  let left = alignRight ? anchor.right - BAR_WIDTH : anchor.left;
  left = Math.max(8, Math.min(left, window.innerWidth - BAR_WIDTH - 8));
  const top = anchor.top - 50 < 8 ? anchor.bottom + 8 : anchor.top - 50;

  return (
    <>
      <div className="fixed inset-0 z-[9998]" onClick={onClose} />
      <div
        className="reaction-bar"
        style={{ top, left }}
        role="menu"
        aria-label="React to message"
        onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
      >
        {QUICK_REACTIONS.map((emoji, i) => (
          <button
            key={emoji}
            type="button"
            role="menuitem"
            className={mine === emoji ? 'is-mine' : ''}
            onClick={() => onPick(emoji)}
            aria-label={`React ${emoji}`}
            autoFocus={i === 0}
          >
            {emoji}
          </button>
        ))}
        <button type="button" role="menuitem" onClick={onMore} aria-label="More emojis" title="More emojis">
          <Plus size={18} />
        </button>
      </div>
    </>
  );
};

export default MessageBubble;
