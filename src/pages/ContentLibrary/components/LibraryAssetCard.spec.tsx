import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { LibraryAssetCard } from './LibraryAssetCard';
import type { LibraryItem } from '../../../services/contentLibraryApi';
const image: LibraryItem = { id: 'saved', kind: 'asset', title: 'A saved image', mediaType: 'image', studio: 'meme', contentKind: 'meme', origin: 'generated', status: 'generated', createdAt: '2026-12-15T10:00:00Z', aspectRatio: '9:16', thumbnailPath: '/content/library/assets/saved/thumbnail' };
const props = { selected: false, selecting: false, toggle() {}, open() {}, actions: <button>More</button> };
test('loading or ready thumbnails retain always-visible title, status, type, date and actions above media', () => {
  const html = renderToStaticMarkup(<LibraryAssetCard {...props} item={image} motionEnabled />);
  for (const text of ['A saved image', 'Generated', 'Meme/Image', '2026-12-15T10:00:00Z', '9:16', 'More', 'library-tile-metadata', 'z-10', 'has-camera-motion']) assert.ok(html.includes(text), text);
});
test('inactive clip tiles never mount an original video player', () => {
  const html = renderToStaticMarkup(<LibraryAssetCard {...props} item={{ ...image, mediaType: 'video', mediaPath: '/content/saved/media' }} previewing={false} />);
  assert.ok(!html.includes('<video'));
  assert.ok(!html.includes('/content/saved/media'));
  assert.ok(html.includes('A saved image'));
  assert.ok(html.includes('library-tile-play'));
});

test('clip metadata displays standard aspect labels without changing stored geometry', () => {
  for (const [raw, label] of [['288:512', '9:16'], ['512:286', '16:9'], ['1080:1080', '1:1']]) {
    const item = { ...image, mediaType: 'video' as const, aspectRatio: raw };
    const html = renderToStaticMarkup(<LibraryAssetCard {...props} item={item} />);
    assert.ok(html.includes(`>${label}</span>`));
    assert.ok(!html.includes(`>${raw}</span>`));
    assert.equal(item.aspectRatio, raw);
  }
});

test('active clips retain their poster and never cover it with a video loading placeholder', () => {
  for (const state of [{ previewing: true }]) {
    const html = renderToStaticMarkup(<LibraryAssetCard {...props} item={{ ...image, mediaType: 'video', mediaPath: '/content/saved/media' }} {...state} />);
    assert.ok(html.includes('library-tile-art'));
    assert.ok(html.includes('<video'));
    assert.ok(html.includes('duration-200 opacity-0'));
    assert.ok(!html.includes('Loading clip preview'));
    assert.ok(html.includes('library-tile-play'));
  }
});
test('native Ad and Brand images have a preview while existing derivative thumbnails stay preferred',()=>{
  const native={...image,studio:'ad' as const,contentKind:'image' as const,source:{kind:'brand-asset' as const,id:image.id},thumbnailPath:undefined,previewPath:'/content/library/assets/saved/media?source=brand-asset'};
  const html=renderToStaticMarkup(<LibraryAssetCard {...props} item={native} artworkLoadingAllowed />);
  assert.ok(html.includes('library-tile-art'));assert.ok(!html.includes('Preview unavailable'));
  const offscreen=renderToStaticMarkup(<LibraryAssetCard {...props} item={native} artworkLoadingAllowed={false} />);
  assert.ok(!offscreen.includes('library-tile-art'));
});
