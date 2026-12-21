import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { StoryProductionWorkspace } from '@/lib/storyCore/contracts/production';
import { continueFoundationBatch } from './continueFoundationBatch';
const board = (states: string[]) => ({ foundationBatches: [{ id: 'authorized', entries: states.map((state, i) => ({ requestId: 'attempt-' + i, state })) }] }) as StoryProductionWorkspace;
test('explicit foundation continuation advances eight distinct authorized entries serially', async () => {
  let calls = 0, active = 0, peak = 0;
  const initial = board(Array(8).fill('queued'));
  await continueFoundationBatch(initial, 'authorized', async () => {
    active++; peak = Math.max(peak, active); await Promise.resolve(); calls++; active--;
    return board(Array.from({ length: 8 }, (_, i) => i < calls ? 'completed' : 'queued'));
  }, () => {});
  assert.equal(calls, 8); assert.equal(peak, 1);
});
test('foundation recovery never retries a timeout, a failed entry or completed batch', async () => {
  let calls = 0;
  const failed = async () => { calls++; throw Error('timeout'); };
  await assert.rejects(continueFoundationBatch(board(['queued']), 'authorized', failed, () => {}), /timeout/);
  assert.equal(calls, 1);
  for (const states of [['completed'], ['failed', 'queued']]) await continueFoundationBatch(board(states), 'authorized', failed, () => {});
  assert.equal(calls, 1);
});
test('unchanged or cooldown state stops explicit continuation without a retry loop', async () => {
  let calls = 0; const initial = board(['queued']);
  await continueFoundationBatch(initial, 'authorized', async () => { calls++; return initial; }, () => {});
  await continueFoundationBatch(initial, 'authorized', async () => { calls++; return undefined; }, () => {});
  assert.equal(calls, 2);
});
