import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATAR_PRESETS,
  getAvatarInitial,
  getFriendAvatar,
  isCustomAvatarDataUrl,
  MAX_CUSTOM_AVATAR_BYTES,
  resolvePlayerAvatar,
  sanitizeAvatar,
} from './avatarUtils';

test('the eight selectable group portraits stay in photo order and survive sanitization', () => {
  const ids = AVATAR_PRESETS.map((preset) => preset.id);
  assert.deepEqual(ids, Array.from({ length: 8 }, (_, i) => `friend-0${i + 1}`));
  for (const id of ids) {
    assert.equal(sanitizeAvatar(` ${id} `), id);
    assert.equal(resolvePlayerAvatar(id, '林深'), id);
    assert.equal(resolvePlayerAvatar(id, '另一个昵称'), id);
  }
  assert.equal(sanitizeAvatar('friend-09'), 'default');
});

test('automatic and legacy avatars select a stable group portrait by nickname', () => {
  const chosen = resolvePlayerAvatar(undefined, '小林');
  assert.match(chosen, /^friend-0[1-8]$/);
  for (const saved of ['default', 'spade', 'fox', 'owl', 'lion', 'crown', 'phoenix', 'invalid']) {
    assert.equal(resolvePlayerAvatar(saved, ' 小林 '), chosen);
  }
  assert.equal(resolvePlayerAvatar(undefined, 'é'), resolvePlayerAvatar(undefined, 'e\u0301'));
  const choices = new Set(Array.from({ length: 8 }, (_, i) => resolvePlayerAvatar('default', `牌手${i}`)));
  assert.equal(choices.size, 8);
});

test('bot portraits accept a saved friend ID before the club preset and skip old or uploaded images', () => {
  const upload = 'data:image/png;base64,AAAA';
  assert.equal(getFriendAvatar('陈默', 'friend-08', 'friend-01'), 'friend-08');
  assert.equal(getFriendAvatar('陈默', 'crown', 'friend-01'), 'friend-01');
  assert.equal(getFriendAvatar('陈默', upload, 'friend-01'), 'friend-01');
  assert.match(getFriendAvatar('临时陪练', upload), /^friend-0[1-8]$/);
});

test('sanitizeAvatar accepts preset IDs and valid bounded image data URLs', () => {
  assert.equal(sanitizeAvatar('default'), 'default');
  assert.equal(sanitizeAvatar('fox'), 'fox');
  assert.equal(sanitizeAvatar('crown'), 'crown');

  const validImg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
  assert.equal(sanitizeAvatar(validImg), validImg);
  assert.equal(resolvePlayerAvatar(validImg, '林深'), validImg);
  assert.equal(isCustomAvatarDataUrl(validImg), true);
  assert.equal(isCustomAvatarDataUrl('fox'), false);
});

test('sanitizeAvatar rejects invalid, SVG/HTML, or oversized payloads', () => {
  assert.equal(sanitizeAvatar(''), 'default');
  assert.equal(sanitizeAvatar('unknown_preset'), 'default');
  assert.equal(sanitizeAvatar('https://evil.example/a.png'), 'default');
  assert.equal(sanitizeAvatar('data:image/svg+xml;base64,PHN2Zz4='), 'default');

  const tooBig = 'data:image/png;base64,' + 'A'.repeat(MAX_CUSTOM_AVATAR_BYTES + 10);
  assert.equal(sanitizeAvatar(tooBig), 'default');
});

test('getAvatarInitial handles Chinese and Latin names cleanly', () => {
  assert.equal(getAvatarInitial('林深'), '林');
  assert.equal(getAvatarInitial('  alex '), 'A');
  assert.equal(getAvatarInitial(''), 'V');
});
