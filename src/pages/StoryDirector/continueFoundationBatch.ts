import type { StoryProductionWorkspace } from '@/lib/storyCore/contracts/production';

/** Called only by cost approval or explicit Continue preparation; never by a polling effect. */
export async function continueFoundationBatch(initial: StoryProductionWorkspace, batchId: string,
  resume: () => Promise<StoryProductionWorkspace | undefined>, accept: (board: StoryProductionWorkspace) => void) {
  let board = initial;
  for (let step = 0; step < 24; step++) {
    const batch = board.foundationBatches?.find(value => value.id === batchId);
    if (!batch || batch.entries.some(entry => entry.state === 'failed') || !batch.entries.some(entry => ['queued', 'generating', 'reconciling'].includes(entry.state))) return;
    const before = JSON.stringify(batch.entries.map(entry => [entry.requestId, entry.state]));
    const next = await resume();
    if (!next) return;
    board = next; accept(board);
    if (JSON.stringify(board.foundationBatches?.find(value => value.id === batchId)?.entries.map(entry => [entry.requestId, entry.state])) === before) return;
  }
}
