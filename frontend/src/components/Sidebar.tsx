import { useEffect, useState } from 'react';
import {
  Search, Plus, X, Building2, Hash, ArrowLeft, MessageSquare,
  Pin, BellOff, Copy, Trash2, LogOut,
} from 'lucide-react';
import useAuthStore from '../store/authStore';
import useChatStore from '../store/chatStore';
import useWorkspaceStore from '../store/workspaceStore';
import axiosInstance from '../utils/axiosInstance';
import { getUserAvatar } from '../utils/avatar';
import ConversationItem from './ConversationItem';
import Avatar from './Avatar';
import toast from 'react-hot-toast';
import WorkspaceModal from './WorkspaceModal';
import Modal from './ui/Modal';
import ContextMenu, { type ContextMenuItem } from './ui/ContextMenu';
import { apiMessage } from '../utils/errors';
import { refId } from '../types/models';
import type { Conversation, Id, User, Workspace } from '../types/models';
import type { FormEvent, MouseEvent } from 'react';

type ContextTarget = { type: 'conv'; item: Conversation } | { type: 'workspace'; item: Workspace };
type ContextMenuState = { x: number; y: number } & ContextTarget;

interface SidebarProps {
  onSelectConversation?: (conv: Conversation) => void;
  activeConversation?: Conversation | null;
}

const toTime = (d?: string | null) => (d ? new Date(d).getTime() : 0);

const Sidebar = ({ onSelectConversation, activeConversation }: SidebarProps) => {
  const { user } = useAuthStore();
  const { conversations, setConversations, activeConversation: storeActive, setActiveConversation } = useChatStore();

  const {
    workspaces,
    activeWorkspace,
    setActiveWorkspace,
    fetchWorkspaces,
    sidebarTab,
    workspaceChannels,
  } = useWorkspaceStore();

  const [search, setSearch] = useState('');
  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [wsModalOpen, setWsModalOpen] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [connections, setConnections] = useState<User[]>([]);
  const [selectedContacts, setSelectedContacts] = useState<Id[]>([]);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const getWorkspaceInitials = (name: string) => {
    return name ? name.slice(0, 2).toUpperCase() : 'WS';
  };

  const getWorkspaceColor = (name: string) => {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h = Math.abs(hash % 360);
    return `hsl(${h}, 45%, 48%)`;
  };

  const handleTogglePinWorkspace = async (ws: Workspace) => {
    const isPinned = user?.pinnedWorkspaces?.includes(ws._id);
    const endpoint = isPinned ? `/user/unpin-workspace/${ws._id}` : `/user/pin-workspace/${ws._id}`;
    try {
      const { data } = await axiosInstance.put(endpoint);
      useAuthStore.getState().updateUser({ pinnedWorkspaces: data.pinnedWorkspaces });
      toast.success(isPinned ? 'Workspace unpinned' : 'Workspace pinned');
    } catch {
      toast.error('Failed to update workspace settings.');
    }
    setContextMenu(null);
  };

  const handleToggleMuteWorkspace = async (ws: Workspace) => {
    const isMuted = user?.mutedWorkspaces?.includes(ws._id);
    const endpoint = isMuted ? `/user/unmute-workspace/${ws._id}` : `/user/mute-workspace/${ws._id}`;
    try {
      const { data } = await axiosInstance.put(endpoint);
      useAuthStore.getState().updateUser({ mutedWorkspaces: data.mutedWorkspaces });
      toast.success(isMuted ? 'Workspace unmuted' : 'Workspace muted');
    } catch {
      toast.error('Failed to update workspace settings.');
    }
    setContextMenu(null);
  };

  const handleDeleteWorkspace = async (ws: Workspace) => {
    const confirmText = ws.owner === user?._id
      ? 'Delete workspace? This will erase all channels and messages.'
      : 'Leave workspace?';
    if (!window.confirm(confirmText)) return;
    try {
      const { deleteWorkspace } = useWorkspaceStore.getState();
      await deleteWorkspace(ws._id);
      toast.success(ws.owner === user?._id ? 'Workspace deleted' : 'Left workspace');
    } catch {
      toast.error('Failed to delete/leave workspace.');
    }
    setContextMenu(null);
  };

  const handleCopyInviteCode = (ws: Workspace) => {
    if (ws?.code) {
      navigator.clipboard.writeText(ws.code);
      toast.success('Workspace invite code copied!');
    } else {
      toast.error('No invite code available.');
    }
    setContextMenu(null);
  };

  const handleContextMenu = (e: MouseEvent, target: ContextTarget) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, ...target });
  };

  const handleToggleMute = async (conv: Conversation) => {
    const isMuted = user?.mutedConversations?.includes(conv._id);
    const endpoint = isMuted ? `/user/unmute/${conv._id}` : `/user/mute/${conv._id}`;
    try {
      const { data } = await axiosInstance.put(endpoint);
      useAuthStore.getState().updateUser({ mutedConversations: data.mutedConversations });
      toast.success(isMuted ? 'Chat unmuted' : 'Chat muted');
    } catch {
      toast.error('Failed to update mute settings.');
    }
    setContextMenu(null);
  };

  const handleTogglePin = async (conv: Conversation) => {
    const isPinned = user?.pinnedConversations?.includes(conv._id);
    const endpoint = isPinned ? `/user/unpin/${conv._id}` : `/user/pin/${conv._id}`;
    try {
      const { data } = await axiosInstance.put(endpoint);
      useAuthStore.getState().updateUser({ pinnedConversations: data.pinnedConversations });
      toast.success(isPinned ? 'Chat unpinned' : 'Chat pinned');
    } catch {
      toast.error('Failed to update pin settings.');
    }
    setContextMenu(null);
  };

  const handleDeleteChat = async (conv: Conversation) => {
    const isAdmin = refId(conv.groupAdmin) === user?._id;
    const confirmText = conv.isGroup
      ? (isAdmin ? 'Delete group? This will erase all messages.' : 'Leave group?')
      : 'Delete chat history for both parties?';
    if (!window.confirm(confirmText)) return;

    try {
      await axiosInstance.delete(`/conversation/${conv._id}`);
      useChatStore.getState().deleteConversationStore(conv._id);
      toast.success(conv.isGroup && !isAdmin ? 'Left group' : 'Chat deleted');
    } catch {
      toast.error('Failed to delete chat.');
    }
    setContextMenu(null);
  };

  useEffect(() => {
    if (user) {
      fetchWorkspaces().catch(() => { });
    }
  }, [user, fetchWorkspaces]);

  useEffect(() => {
    if (!user?._id) return;

    let cancelled = false;
    const loadConversations = async () => {
      try {
        const { data } = await axiosInstance.get<Conversation[]>('/conversation');
        if (!cancelled) {
          setConversations(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Failed to load conversations:', err);
        toast.error(apiMessage(err, 'Failed to load chats.'));
      }
    };

    loadConversations();

    // Refetch when tab becomes visible again (covers missed loads after OAuth)
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadConversations();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user?._id, setConversations]);

  useEffect(() => {
    if (groupModalOpen) {
      axiosInstance.get<User[]>('/user/connections')
        .then(({ data }) => {
          setConnections(data);
          setSelectedContacts([]);
        })
        .catch(() => { });
    }
  }, [groupModalOpen]);

  const filtered = conversations.filter((c) => {
    if (activeWorkspace) {
      const match = refId(c.workspace) === activeWorkspace._id;
      if (!match) return false;
    } else {
      if (c.workspace) return false;
    }

    if (!search.trim()) return true;
    if (c.isGroup) {
      return (c.name || '').toLowerCase().includes(search.toLowerCase());
    }
    const other = c.participants?.find((p) => p._id !== user?._id);
    return other?.username?.toLowerCase().includes(search.toLowerCase()) ||
      other?.nickname?.toLowerCase().includes(search.toLowerCase());
  });

  const sortedFiltered = [...filtered].sort((a, b) => {
    const aPinned = user?.pinnedConversations?.includes(a._id) ? 1 : 0;
    const bPinned = user?.pinnedConversations?.includes(b._id) ? 1 : 0;
    if (aPinned !== bPinned) {
      return bPinned - aPinned;
    }
    return toTime(b.lastMessageAt || b.createdAt) - toTime(a.lastMessageAt || a.createdAt);
  });

  const currentActive = activeConversation || storeActive;

  const handleSelectConv = (conv: Conversation) => {
    setActiveConversation(conv);
    if (onSelectConversation) onSelectConversation(conv);
  };

  const handleCreateChannelSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newChannelName.trim()) return toast.error('Channel name is required');
    if (!activeWorkspace) return;

    try {
      setIsSubmitting(true);
      const res = await useWorkspaceStore.getState().createChannel(activeWorkspace._id, newChannelName.trim());
      useChatStore.getState().addOrUpdateConversation(res.channel);
      toast.success(`Channel #${res.channel.name} created!`);
      setChannelModalOpen(false);
      setNewChannelName('');
    } catch (err) {
      toast.error(apiMessage(err, 'Failed to create channel.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateGroupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return toast.error('Group name is required');
    if (selectedContacts.length === 0) return toast.error('Select at least one contact');

    try {
      setIsSubmitting(true);
      const { data } = await axiosInstance.post<{ conversation: Conversation }>('/conversation/group', {
        name: newGroupName.trim(),
        participants: selectedContacts,
      });
      useChatStore.getState().addOrUpdateConversation(data.conversation);
      toast.success(`Group "${data.conversation.name}" created!`);
      setGroupModalOpen(false);
      setNewGroupName('');
      setSelectedContacts([]);
    } catch (err) {
      toast.error(apiMessage(err, 'Failed to create group chat.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleContact = (contactId: Id) => {
    if (selectedContacts.includes(contactId)) {
      setSelectedContacts(selectedContacts.filter(id => id !== contactId));
    } else {
      setSelectedContacts([...selectedContacts, contactId]);
    }
  };

  // Filter active workspace channels
  const filteredWorkspaceChannels = workspaceChannels.filter(c => {
    if (!search.trim()) return true;
    return (c.name || '').toLowerCase().includes(search.toLowerCase());
  });

  // Filter and sort workspaces
  const filteredWorkspaces = workspaces.filter(ws => {
    if (!search.trim()) return true;
    return ws.name.toLowerCase().includes(search.toLowerCase());
  });

  const sortedWorkspaces = [...filteredWorkspaces].sort((a, b) => {
    const aPinned = user?.pinnedWorkspaces?.includes(a._id) ? 1 : 0;
    const bPinned = user?.pinnedWorkspaces?.includes(b._id) ? 1 : 0;
    if (aPinned !== bPinned) return bPinned - aPinned;
    return toTime(b.createdAt) - toTime(a.createdAt);
  });

  const isWorkspaceTab = sidebarTab === 'workspaces';
  const inWorkspace = isWorkspaceTab && activeWorkspace !== null;

  const title = inWorkspace ? activeWorkspace.name : isWorkspaceTab ? 'Workspaces' : 'Chats';
  const createLabel = sidebarTab === 'chats' ? 'New group' : inWorkspace ? 'New channel' : 'New workspace';
  const searchPlaceholder = sidebarTab === 'chats' ? 'Search chats' : inWorkspace ? 'Search channels' : 'Search workspaces';

  const handleCreate = () => {
    if (sidebarTab === 'chats') setGroupModalOpen(true);
    else if (activeWorkspace) setChannelModalOpen(true);
    else setWsModalOpen(true);
  };

  const menuItems: ContextMenuItem[] = !contextMenu ? [] : contextMenu.type === 'workspace'
    ? [
      {
        label: user?.pinnedWorkspaces?.includes(contextMenu.item._id) ? 'Unpin workspace' : 'Pin workspace',
        icon: Pin,
        onClick: () => handleTogglePinWorkspace(contextMenu.item),
      },
      {
        label: user?.mutedWorkspaces?.includes(contextMenu.item._id) ? 'Unmute workspace' : 'Mute workspace',
        icon: BellOff,
        onClick: () => handleToggleMuteWorkspace(contextMenu.item),
      },
      { label: 'Copy invite code', icon: Copy, onClick: () => handleCopyInviteCode(contextMenu.item) },
      { separator: true },
      contextMenu.item.owner === user?._id
        ? { label: 'Delete workspace', icon: Trash2, danger: true, onClick: () => handleDeleteWorkspace(contextMenu.item) }
        : { label: 'Leave workspace', icon: LogOut, danger: true, onClick: () => handleDeleteWorkspace(contextMenu.item) },
    ]
    : [
      {
        label: user?.pinnedConversations?.includes(contextMenu.item._id) ? 'Unpin chat' : 'Pin chat',
        icon: Pin,
        onClick: () => handleTogglePin(contextMenu.item),
      },
      {
        label: user?.mutedConversations?.includes(contextMenu.item._id) ? 'Unmute chat' : 'Mute chat',
        icon: BellOff,
        onClick: () => handleToggleMute(contextMenu.item),
      },
      { separator: true },
      contextMenu.item.isGroup && refId(contextMenu.item.groupAdmin) !== user?._id
        ? { label: 'Leave group', icon: LogOut, danger: true, onClick: () => handleDeleteChat(contextMenu.item) }
        : { label: 'Delete chat', icon: Trash2, danger: true, onClick: () => handleDeleteChat(contextMenu.item) },
    ];

  return (
    <div className="flex flex-col h-full w-full select-none bg-sidebar hairline-r">
      {/* Header */}
      <div className="h-16 px-4 flex items-center justify-between gap-2 flex-shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          {inWorkspace && (
            <button
              onClick={() => setActiveWorkspace(null)}
              className="icon-btn icon-btn-sm -ml-1.5"
              aria-label="Back to workspaces"
            >
              <ArrowLeft size={16} />
            </button>
          )}
          <h2 className="text-[17px] font-semibold text-pri truncate">{title}</h2>
        </div>
        <button onClick={handleCreate} className="icon-btn" title={createLabel} aria-label={createLabel}>
          <Plus size={18} />
        </button>
      </div>

      {/* Search */}
      <div className="px-3 pb-2 flex-shrink-0">
        <div className="input-group h-9">
          <Search size={15} />
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button type="button" onClick={() => setSearch('')} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pt-1 pb-20 md:pb-3">
        {/* ── Chats ── */}
        {sidebarTab === 'chats' && (
          <>
            {filtered.length === 0 && (
              conversations.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon"><MessageSquare size={20} /></div>
                  <p className="empty-title">No conversations yet</p>
                  <p className="empty-desc">Find people in Search and send a request to start chatting.</p>
                </div>
              ) : activeWorkspace ? (
                <div className="empty-state">
                  <p className="empty-title">No chats in this workspace</p>
                  <button type="button" className="link text-[13px] mt-2" onClick={() => setActiveWorkspace(null)}>
                    Show direct messages
                  </button>
                </div>
              ) : (
                <p className="text-center text-[13px] text-mute py-10">No chats match “{search}”</p>
              )
            )}
            <div className="space-y-0.5">
              {sortedFiltered.map((conv) => (
                <div key={conv._id} onContextMenu={(e) => handleContextMenu(e, { type: 'conv', item: conv })}>
                  <ConversationItem
                    conversation={conv}
                    isActive={currentActive?._id === conv._id}
                    onClick={() => handleSelectConv(conv)}
                  />
                </div>
              ))}
            </div>
          </>
        )}

        {/* ── Workspaces ── */}
        {isWorkspaceTab && activeWorkspace === null && (
          <>
            {sortedWorkspaces.length === 0 && (
              search.trim() ? (
                <p className="text-center text-[13px] text-mute py-10">No workspaces match “{search}”</p>
              ) : (
                <div className="empty-state">
                  <div className="empty-icon"><Building2 size={20} /></div>
                  <p className="empty-title">No workspaces yet</p>
                  <p className="empty-desc">Create a workspace for your team, or join one with an invite code.</p>
                  <button onClick={() => setWsModalOpen(true)} className="btn btn-primary btn-sm mt-4">
                    Create or join
                  </button>
                </div>
              )
            )}
            <div className="space-y-0.5">
              {sortedWorkspaces.map((ws) => {
                const isPinned = user?.pinnedWorkspaces?.includes(ws._id);
                const isMuted = user?.mutedWorkspaces?.includes(ws._id);
                const isOwner = ws.owner === user?._id;
                const memberCount = ws.members?.length || 1;

                return (
                  <button
                    key={ws._id}
                    type="button"
                    onContextMenu={(e) => handleContextMenu(e, { type: 'workspace', item: ws })}
                    onClick={() => setActiveWorkspace(ws)}
                    className="list-item"
                  >
                    <div
                      className="w-10 h-10 rounded-[10px] flex items-center justify-center text-[13px] font-semibold text-white flex-shrink-0"
                      style={{ background: getWorkspaceColor(ws.name) }}
                    >
                      {getWorkspaceInitials(ws.name)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[14px] font-medium text-pri truncate">{ws.name}</span>
                        {isPinned && <Pin size={12} className="text-mute flex-shrink-0" />}
                        {isMuted && <BellOff size={12} className="text-mute flex-shrink-0" />}
                      </div>
                      <span className="text-[12.5px] text-mute">
                        {memberCount} member{memberCount !== 1 ? 's' : ''}{isOwner && ' · Owner'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* ── Channels of the active workspace ── */}
        {inWorkspace && (
          <>
            <p className="section-label px-2.5 pt-2 pb-1.5">Channels</p>
            {filteredWorkspaceChannels.length === 0 && (
              <p className="text-[13px] text-mute px-2.5 py-4">No channels found</p>
            )}
            <div className="space-y-0.5">
              {filteredWorkspaceChannels.map((c) => (
                <ConversationItem
                  key={c._id}
                  conversation={c}
                  isActive={currentActive?._id === c._id}
                  onClick={() => handleSelectConv(c)}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Create channel */}
      <Modal
        open={channelModalOpen}
        onClose={() => setChannelModalOpen(false)}
        title="Create channel"
        description={activeWorkspace ? `Add a channel to ${activeWorkspace.name}.` : undefined}
        maxWidth={400}
      >
        <form onSubmit={handleCreateChannelSubmit} className="space-y-5">
          <div>
            <label className="label" htmlFor="channel-name">Channel name</label>
            <div className="input-group">
              <Hash size={15} />
              <input
                id="channel-name"
                type="text"
                required
                autoFocus
                placeholder="feedback-loop"
                value={newChannelName}
                onChange={(e) => setNewChannelName(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setChannelModalOpen(false)}>Cancel</button>
            <button type="submit" disabled={isSubmitting} className="btn btn-primary">
              {isSubmitting ? 'Creating…' : 'Create channel'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create group */}
      <Modal
        open={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        title="New group"
        description="Name your group and choose who to add."
      >
        <form onSubmit={handleCreateGroupSubmit} className="space-y-5">
          <div>
            <label className="label" htmlFor="group-name">Group name</label>
            <input
              id="group-name"
              type="text"
              required
              autoFocus
              className="input"
              placeholder="Design sync"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="label !mb-0">Members</span>
              {selectedContacts.length > 0 && (
                <span className="text-xs text-mute">{selectedContacts.length} selected</span>
              )}
            </div>
            <div className="max-h-[220px] overflow-y-auto rounded-[var(--radius)] border border-pri p-1">
              {connections.length === 0 ? (
                <p className="text-[13px] text-mute px-3 py-6 text-center">
                  No connections yet. Connect with people first.
                </p>
              ) : (
                connections.map((c) => {
                  const checked = selectedContacts.includes(c._id);
                  return (
                    <label key={c._id} className={`list-item !py-1.5 ${checked ? 'is-active' : ''}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleContact(c._id)}
                        className="w-4 h-4 flex-shrink-0"
                        style={{ accentColor: 'var(--accent)' }}
                      />
                      <Avatar src={getUserAvatar(c)} name={c.nickname || c.username} sizeClass="w-7 h-7" />
                      <span className="text-[13.5px] text-pri truncate">{c.nickname || c.username}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setGroupModalOpen(false)}>Cancel</button>
            <button type="submit" disabled={isSubmitting} className="btn btn-primary">
              {isSubmitting ? 'Creating…' : 'Create group'}
            </button>
          </div>
        </form>
      </Modal>

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={menuItems}
          onClose={() => setContextMenu(null)}
        />
      )}

      <WorkspaceModal open={wsModalOpen} onClose={() => setWsModalOpen(false)} />
    </div>
  );
};

export default Sidebar;
