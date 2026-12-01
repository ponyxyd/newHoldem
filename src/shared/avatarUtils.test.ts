import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATAR_PRESETS,
  getAvatarInitial,
  isCustomAvatarDataUrl,
  MAX_CUSTOM_AVATAR_BYTES,
  resolveHumanAvatar,
  sanitizeAvatar,
} from './avatarUtils';

test('the eight selectable group portraits stay in photo order and survive sanitization', () => {
  const ids = AVATAR_PRESETS.map((preset) => preset.id);
  assert.deepEqual(ids, Array.from({ length: 8 }, (_, i) => `friend-0${i + 1}`));
  for (const id of ids) {
    assert.equal(sanitizeAvatar(` ${id} `), id);
    assert.equal(resolveHumanAvatar(id, '林深'), id);
    assert.equal(resolveHumanAvatar(id, '另一个昵称'), id);
  }
  assert.equal(sanitizeAvatar('friend-09'), 'default');
});

test('automatic and legacy avatars select a stable group portrait by nickname', () => {
  const chosen = resolveHumanAvatar(undefined, '小林');
  assert.match(chosen, /^friend-0[1-8]$/);
  for (const saved of ['default', 'spade', 'fox', 'owl', 'lion', 'crown', 'phoenix', 'invalid']) {
    assert.equal(resolveHumanAvatar(saved, ' 小林 '), chosen);
  }
  assert.equal(resolveHumanAvatar(undefined, 'é'), resolveHumanAvatar(undefined, 'e\u0301'));
  const choices = new Set(Array.from({ length: 8 }, (_, i) => resolveHumanAvatar('default', `牌手${i}`)));
  assert.equal(choices.size, 8);
});

test('sanitizeAvatar accepts preset IDs and valid bounded image data URLs', () => {
  assert.equal(sanitizeAvatar('default'), 'default');
  assert.equal(sanitizeAvatar('fox'), 'fox');
  assert.equal(sanitizeAvatar('crown'), 'crown');

  const validImg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
  assert.equal(sanitizeAvatar(validImg), validImg);
  assert.equal(resolveHumanAvatar(validImg, '林深'), validImg);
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
