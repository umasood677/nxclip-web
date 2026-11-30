import type { GenerationHistoryItem } from '../../types';

export function historyStatus(item: GenerationHistoryItem): string {
  return item.status?.trim().toLowerCase() || 'unknown';
}

export function recentHistory(items: GenerationHistoryItem[], status = 'all'): GenerationHistoryItem[] {
  const activity = (item: GenerationHistoryItem) => Math.max(
    Number.isFinite(item.timestamp) ? item.timestamp : 0,
    Number.isFinite(item.updatedAt) ? item.updatedAt! : 0,
  );
  return items.filter(item => status === 'all' || historyStatus(item) === status)
    .sort((a, b) => activity(b) - activity(a) || b.timestamp - a.timestamp);
}
