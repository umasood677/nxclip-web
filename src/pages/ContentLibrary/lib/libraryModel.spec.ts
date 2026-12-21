import assert from 'node:assert/strict';
import test from 'node:test';
import type { LibraryItem } from '../../../services/contentLibraryApi';
import { previewRestoreCandidates, libraryActions, libraryMediaLabel, libraryStatusLabel, canReuseLibraryContent, audioTimelineClock, recordingDuration, LIBRARY_STUDIOS, MAX_LIBRARY_PAGES, mergeLibraryPages, queryFromParams, recordingClock, safeWorkspacePath, windowLibraryPages, type WindowPage } from './libraryModel';
const asset = (id: string, source: 'content' | 'ad-asset' = 'content'): LibraryItem => ({ id, title: id, kind: 'asset', mediaType: 'audio', studio: 'story', origin: 'generated', status: 'generated', createdAt: '2026-12-14T00:00:00Z', source: { kind: source, id } });
test('entering My Content loads only My Uploads; cross-studio browsing is explicit', () => {
  assert.equal(queryFromParams(new URLSearchParams()).studio, 'uploads');
  assert.equal(queryFromParams(new URLSearchParams()).view, 'assets');
  assert.equal(queryFromParams(new URLSearchParams('studio=all')).studio, 'all');
  assert.ok(LIBRARY_STUDIOS.some(studio => studio.id === 'other'));
});
test('stories default to collections while Ads open produced assets; explicit campaign browsing remains available', () => {
  assert.equal(queryFromParams(new URLSearchParams('studio=story')).view, 'collections');
  assert.equal(queryFromParams(new URLSearchParams('studio=ad')).view, 'assets');
  assert.equal(queryFromParams(new URLSearchParams('studio=ad&view=collections')).view, 'collections');
  const query = queryFromParams(new URLSearchParams('studio=story&view=assets&category=audio&mediaType=audio&projectId=owned&status=approved&q=Elijah'));
  assert.equal(query.category, 'audio'); assert.equal(query.mediaType, 'audio'); assert.equal(query.projectId, 'owned'); assert.equal(query.q, 'Elijah');
  assert.equal(queryFromParams(new URLSearchParams('studio=image&projectId=owned')).projectId, undefined);
});
test('invalid navigation values never become API filters', () => {
  const query = queryFromParams(new URLSearchParams('studio=bad&category=secret&mediaType=invalid&status=deleted&sort=bad'));
  assert.equal(query.studio, 'uploads'); assert.equal(query.category, 'all'); assert.equal(query.mediaType, undefined); assert.equal(query.status, 'all'); assert.equal(query.sort, 'newest');
});
test('bounded page window preserves earlier cursor access and deduplicates overlapping results by source', () => {
  let pages: WindowPage[] = [];
  for (let index = 0; index < 420; index++) pages = windowLibraryPages(pages, { pageIndex: index, items: Array.from({ length: 24 }, (_, n) => asset(`${index * 24 + n}`)), hasMore: true, nextCursor: `opaque-${index + 1}` }, 'next');
  assert.equal(pages.length, MAX_LIBRARY_PAGES); assert.equal(mergeLibraryPages(pages).length, 96); assert.equal(pages[0].pageIndex, 416);
  pages = windowLibraryPages(pages, { pageIndex: 415, items: [asset('earlier')], hasMore: true, nextCursor: 'opaque-416' }, 'previous');
  assert.equal(pages[0].pageIndex, 415); assert.equal(pages.at(-1)?.pageIndex, 418);
  assert.equal(mergeLibraryPages([{ items: [asset('same'), asset('same', 'ad-asset')], hasMore: true }, { items: [asset('same')], hasMore: false }]).length, 2);
});
test('actual duration is never fabricated from assigned timing; workspace navigation stays relative', () => {
  assert.equal(recordingClock(undefined), 'Duration unavailable'); assert.equal(recordingClock(4224), '0:04');
  assert.equal(recordingDuration(820), '0.82s'); assert.equal(recordingDuration(undefined), 'Duration unavailable'); assert.equal(audioTimelineClock(27666.6667), '0:27.67');
  assert.equal(safeWorkspacePath({ ...asset('voice'), workspacePath: 'https://elsewhere.invalid' }), undefined);
  assert.equal(safeWorkspacePath({ ...asset('voice'), workspacePath: '//elsewhere.invalid' }), undefined);
  assert.equal(safeWorkspacePath({ ...asset('voice'), workspacePath: '/create/story-engine?story=owned' }), '/create/story-engine?story=owned');
});
test('reference adapters accept canonical authorized media only, never virtual export or clip audio IDs', () => {
  const recording = { ...asset('voice'), mediaPath: '/content/voice/media' };
  assert.equal(canReuseLibraryContent(recording, 'audio'), true);
  assert.equal(canReuseLibraryContent(recording, 'image'), false);
  for (const source of ['ad-asset', 'ad-export', 'clip-audio', 'story'] as const) assert.equal(canReuseLibraryContent({ ...recording, source: { kind: source, id: 'virtual' } }, 'audio'), false);
  assert.equal(canReuseLibraryContent({ ...recording, status: 'failed' }, 'audio'), false);
  assert.equal(canReuseLibraryContent({ ...recording, mediaPath: undefined }, 'audio'), false);
});
test('upload provenance remains visible independently from generated derivatives', () => {
  assert.equal(libraryStatusLabel({ ...asset('upload'), origin: 'upload', studio: 'uploads' }), 'Uploaded');
  assert.equal(libraryStatusLabel(asset('generation')), 'Generated');
  assert.equal(libraryStatusLabel({ ...asset('upload'), origin: 'upload', status: 'failed' }), 'Failed');
});
test('original visual actions survive studio classification while audio and virtual records stay protected',()=>{
 const image:LibraryItem={...asset('image'),mediaType:'image',publicationStatus:'draft',contentKind:'meme'};
 assert.equal(libraryMediaLabel(image),'Meme/Image');assert.equal(libraryActions(image).canEdit,true);assert.equal(libraryActions(image).canPublish,true);
 assert.equal(libraryActions({...image,studio:'other'}).canEdit,true);assert.equal(libraryActions({...image,isReference:true}).canPublish,false);
 assert.equal(libraryActions({...image,publicationStatus:'published'}).openPath,'/feed/post/image');
 assert.equal(libraryActions({...image,mediaType:'video'}).openPath,'/create/clip/image/edit?step=trim');
 assert.equal(libraryActions({...image,mediaType:'audio'}).canEdit,false);
 for(const source of ['ad-asset','ad-export','clip-audio'] as const)assert.equal(libraryActions({...image,source:{kind:source,id:'virtual'}}).canEdit,false);
});
test('explicit batch restoration is bounded to24 supported missing previews',()=>{
 const image:LibraryItem={...asset('image'),mediaType:'image',mediaPath:'/content/image/media'};
 const items=Array.from({length:100},(_,index)=>({...image,id:String(index)}));
 assert.equal(previewRestoreCandidates(items).length,24);
 assert.equal(previewRestoreCandidates([{...image,thumbnailPath:'/existing.jpg'},{...image,source:{kind:'ad-asset',id:'ad'}},{...image,mediaType:'audio'},{...image,mediaPath:undefined}]).length,0);
});
