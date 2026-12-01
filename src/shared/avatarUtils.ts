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

export const MAX_CUSTOM_AVATAR_BYTES = 48_000;

const PRESET_SET = new Set<string>(AVATAR_PRESETS.map((p) => p.id));
// Old player accounts and the club bots still store these emblem identifiers.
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

/** Resolve a human player's displayed portrait without rewriting their saved avatar. */
export function resolveHumanAvatar(raw: string | undefined, name: string): string {
  const avatar = sanitizeAvatar(raw);
  if (PRESET_SET.has(avatar) || isCustomAvatarDataUrl(avatar)) return avatar;
  let hash = 0;
  for (const char of name.trim().normalize('NFC')) {
    hash = (Math.imul(hash, 31) + char.codePointAt(0)!) >>> 0;
  }
  return AVATAR_PRESETS[hash % AVATAR_PRESETS.length].id;
}

/**
 * Picks a deterministic monogram initial from a player name.
 */
export function getAvatarInitial(name: string): string {
  const clean = name.trim();
  if (!clean) return 'V';
  return Array.from(clean)[0]!.toUpperCase();
}
