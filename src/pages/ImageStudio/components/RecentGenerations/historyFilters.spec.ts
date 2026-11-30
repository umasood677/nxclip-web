import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recentHistory } from './historyFilters';
import type { GenerationHistoryItem } from '../../types';

const item = (id: string, timestamp: number, status: string, updatedAt?: number): GenerationHistoryItem =>
  ({ id, timestamp, status, updatedAt, url: '/image', prompt: 'Example' });

test('older edited images precede newer creations without changing creation timestamps or input order', () => {
  const items = [item('new', 300, 'published'), item('edited', 100, 'draft', 400), item('old', 200, 'draft')];
  assert.deepEqual(recentHistory(items).map(value => value.id), ['edited', 'new', 'old']);
  assert.deepEqual(items.map(value => value.id), ['new', 'edited', 'old']);
  assert.equal(items[1].timestamp, 100);
});

test('status filtering handles Draft, Published and other persisted statuses', () => {
  const items = [item('draft', 100, 'DRAFT'), item('published', 200, 'published'), item('failed', 300, 'generation_failed')];
  for (const status of ['draft', 'published', 'generation_failed']) {
    assert.equal(recentHistory(items, status).length, 1);
  }
  assert.deepEqual(recentHistory(items, 'archived'), []);
});

test('invalid update dates fall back to creation; missing statuses remain visible under All', () => {
  const items = [item('older', 100, '', NaN), item('newer', 200, 'draft', 50)];
  assert.deepEqual(recentHistory(items).map(value => value.id), ['newer', 'older']);
  assert.equal(recentHistory(items, 'unknown')[0].id, 'older');
});
