// Echo Meet helpers

export const meetingUrl = (code: string): string => `${window.location.origin}/meet/${code}`;

export const MEETING_CODE_PATTERN = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/;

/** Accepts a bare code ("abc-defg-hij", "abcdefghij") or a full meeting link. */
export const parseMeetingCode = (input: string): string | null => {
  const raw = String(input || '').trim().toLowerCase();
  const fromLink = raw.match(/\/meet\/([a-z]{3}-[a-z]{4}-[a-z]{3})/);
  if (fromLink) return fromLink[1];
  const letters = raw.replace(/[^a-z]/g, '');
  if (letters.length === 10) return `${letters.slice(0, 3)}-${letters.slice(3, 7)}-${letters.slice(7)}`;
  return null;
};
