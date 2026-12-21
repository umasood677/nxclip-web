import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contentOriginalMediaPath, contentPreviewRatio } from './contentPreviewGeometry';
test('detail geometry preserves portrait, landscape and extreme media rather than gallery clamping', () => {
  assert.equal(contentPreviewRatio('16:9'), 16 / 9);
  assert.equal(contentPreviewRatio('9 / 16'), 9 / 16);
  assert.equal(contentPreviewRatio('1:10'), .1);
  assert.equal(contentPreviewRatio('32:1'), 32);
  for (const value of ['bad', '0:3', '1:0', '-2:1', '']) assert.equal(contentPreviewRatio(value), 1);
});
test('post details choose canonical full media instead of a derivative or feed ID', () => {
  assert.equal(contentOriginalMediaPath({ id: 'feed', contentId: 'original' }), '/content/original/media');
  assert.equal(contentOriginalMediaPath({ id: 'owned' }), '/content/owned/media');
  assert.equal(contentOriginalMediaPath(null), '');
});
