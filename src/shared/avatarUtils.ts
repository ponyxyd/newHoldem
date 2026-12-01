export const AVATAR_PRESETS = [
  { id: 'friend-01', label: '合照 1' },
  { id: 'friend-02', label: '合照 2' },
  { id: 'friend-03', label: '合照 3' },
  { id: 'friend-04', label: '合照 4' },
  { id: 'friend-05', label: '合照 5' },
  { id: 'friend-06', label: '合照 6' },
  { id: 'friend-07', label: '合照 7' },
  { id: 'friend-08', label: '合照 8' },
] as const;

export type FriendAvatarId = (typeof AVATAR_PRESETS)[number]['id'];
export const MAX_CUSTOM_AVATAR_BYTES = 48_000;

const PRESET_SET = new Set<string>(AVATAR_PRESETS.map((p) => p.id));
// Older accounts and game records can still contain these emblem identifiers.
const LEGACY_EMBLEMS = new Set(['spade', 'fox', 'owl', 'lion', 'crown', 'phoenix']);

const DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

/**
 * Validates and normalizes a player's avatar identifier or custom data-URL image.
 * Falls back to 'default' for any unsupported or oversized payload.
 */
export function sanitizeAvatar(raw?: unknown): string {
  if (typeof raw !== 'string') return 'default';
  const trimmed = raw.trim();
  if (!trimmed) return 'default';
  if (PRESET_SET.has(trimmed) || LEGACY_EMBLEMS.has(trimmed)) return trimmed;
  if (
    trimmed.length <= MAX_CUSTOM_AVATAR_BYTES &&
    DATA_IMAGE_RE.test(trimmed)
  ) {
    return trimmed;
  }
  return 'default';
}

export function isCustomAvatarDataUrl(avatar?: string): boolean {
  return Boolean(avatar && avatar.startsWith('data:image/'));
}

export function getFriendAvatar(name: string, ...preferences: (string | undefined)[]): FriendAvatarId {
  for (const id of preferences) {
    if (id && PRESET_SET.has(id)) return id as FriendAvatarId;
  }
  let hash = 0;
  for (const char of name.trim().normalize('NFC')) {
    hash = (Math.imul(hash, 31) + char.codePointAt(0)!) >>> 0;
  }
  return AVATAR_PRESETS[hash % AVATAR_PRESETS.length].id;
}

export function resolvePlayerAvatar(raw: string | undefined, name: string): string {
  const avatar = sanitizeAvatar(raw);
  return isCustomAvatarDataUrl(avatar) ? avatar : getFriendAvatar(name, avatar);
}

/** Prefer the bot's saved portrait when it is tied for least used at this table. */
export function chooseBotAvatar(
  name: string,
  requested: string | undefined,
  seatedPlayers: readonly { avatar?: string; name: string; isBot: boolean }[]
): FriendAvatarId {
  const counts = new Map<string, number>(AVATAR_PRESETS.map(({ id }) => [id, 0]));
  for (const player of seatedPlayers) {
    const shown = player.isBot
      ? getFriendAvatar(player.name, player.avatar)
      : resolvePlayerAvatar(player.avatar, player.name);
    const count = counts.get(shown);
    if (count !== undefined) counts.set(shown, count + 1);
  }
  let selected = getFriendAvatar(name, requested);
  for (const { id } of AVATAR_PRESETS) {
    if (counts.get(id)! < counts.get(selected)!) selected = id;
  }
  return selected;
}

/**
 * Picks a deterministic monogram initial from a player name.
 */
export function getAvatarInitial(name: string): string {
  const clean = name.trim();
  if (!clean) return 'V';
  return Array.from(clean)[0]!.toUpperCase();
}
