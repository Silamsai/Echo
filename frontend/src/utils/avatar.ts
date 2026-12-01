import type { Conversation, User } from '../types/models';

type AvatarSource = Pick<User, 'avatar' | 'nickname' | 'username' | 'email' | '_id'>;

/**
 * The person's real photo (uploaded, or their Google profile picture), or '' when they have none.
 * With no photo, <Avatar> shows the first letter of their name instead.
 */
export const getUserAvatar = (user: Partial<AvatarSource> | string | null | undefined): string => {
  const photo = typeof user === 'string' ? user : user?.avatar;
  return photo && String(photo).trim() ? String(photo).trim() : '';
};

/** The group's own picture, or '' (then <Avatar> shows the group name's first letter). */
export const getGroupAvatar = (conversation: Pick<Conversation, 'groupAvatar' | 'name'> | null | undefined): string =>
  conversation?.groupAvatar?.trim() || '';

/** First letter of a name, uppercased; works for emoji and non-Latin scripts too. */
export const avatarInitial = (name?: string | null): string => {
  const first = Array.from((name || '').trim())[0];
  return first ? first.toLocaleUpperCase() : '?';
};

// Muted tile colours; each name always gets the same one.
const TILE_COLORS = [
  ['#3b3570', '#c9c2ff'],
  ['#1f4a5a', '#a5e4f3'],
  ['#4a3a1f', '#f3d39b'],
  ['#4a2337', '#f5b5d1'],
  ['#21483a', '#a8e6c9'],
  ['#3a3f4a', '#d3d8e2'],
];

export const avatarColors = (name?: string | null): { background: string; color: string } => {
  let hash = 0;
  for (const ch of name || '') hash = (hash * 31 + ch.codePointAt(0)!) | 0;
  const [background, color] = TILE_COLORS[Math.abs(hash) % TILE_COLORS.length];
  return { background, color };
};
