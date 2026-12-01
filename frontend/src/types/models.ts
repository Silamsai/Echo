// Shapes of the data the Echo API returns (see backend/src/models).
// Mongo ObjectIds arrive as strings; populated refs arrive as objects.

export type Id = string;

/** A reference that may or may not be populated by the API. */
export type Ref<T> = Id | T;

export interface User {
  _id: Id;
  username: string;
  email?: string;
  avatar?: string;
  nickname?: string;
  bio?: string;
  provider?: 'local' | 'google';
  isOnline?: boolean;
  lastSeen?: string | null;
  isAdmin?: boolean;
  isBanned?: boolean;
  isVerified?: boolean;
  createdAt?: string;
  blockedUsers?: Id[];
  mutedConversations?: Id[];
  pinnedConversations?: Id[];
  mutedWorkspaces?: Id[];
  pinnedWorkspaces?: Id[];
}

export type MessageType = 'text' | 'image' | 'voice' | 'poll' | 'video' | 'file';

export interface Reaction {
  emoji: string;
  user: Ref<User>;
}

export interface PollOption {
  _id: Id;
  text: string;
  votes?: Ref<User>[];
}

export interface LinkPreview {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
}

export interface Message {
  _id: Id;
  conversation: Ref<Conversation>;
  sender: Ref<User>;
  type: MessageType;
  content?: string;
  pollQuestion?: string;
  pollOptions?: PollOption[];
  linkPreview?: LinkPreview;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  fileMime?: string;
  reactions?: Reaction[];
  seen?: boolean;
  seenAt?: string | null;
  deleted?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface Conversation {
  _id: Id;
  participants: User[];
  lastMessage?: Message | null;
  lastMessageAt?: string | null;
  isGroup?: boolean;
  name?: string;
  groupAdmin?: Ref<User> | null;
  groupAvatar?: string;
  workspace?: Ref<Workspace> | null;
  createdAt?: string;
}

export interface Workspace {
  _id: Id;
  name: string;
  description?: string;
  owner: Id;
  members?: Ref<User>[];
  code?: string;
  avatar?: string;
  createdAt?: string;
}

export interface EchoRequest {
  _id: Id;
  sender: User;
  receiver?: Ref<User>;
  status?: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export type FeatureKey = 'voiceCalls' | 'videoCalls' | 'imageSharing' | 'voiceNotes' | 'otpVerification';
export type SidebarIconKey = 'chats' | 'search' | 'requests' | 'profile' | 'settings';

export interface AppConfig {
  logoUrl?: string;
  sidebarIcons?: Partial<Record<SidebarIconKey, string>>;
  features?: Partial<Record<FeatureKey, boolean>>;
}

export interface Meeting {
  _id: Id;
  code: string;
  title: string;
  host: User | Id;
  isHost: boolean;
  isActive: boolean;
  endedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

/** Shape of API error bodies: `{ message }`. */
export interface ApiErrorBody {
  message?: string;
}

/** Returns the id of a reference whether it is populated or not. */
export const refId = (ref: Ref<{ _id: Id }> | null | undefined): Id | undefined =>
  ref == null ? undefined : typeof ref === 'string' ? ref : ref._id;

/** Narrows a reference to its populated object, if it is one. */
export const populated = <T extends { _id: Id }>(ref: Ref<T> | null | undefined): T | undefined =>
  ref != null && typeof ref === 'object' ? ref : undefined;
