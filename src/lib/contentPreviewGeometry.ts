/** Detail previews preserve intrinsic geometry; gallery row clamping does not apply here. */
export function contentPreviewRatio(aspect?: string | null): number {
  const values = (aspect || '').trim().split(/[:/]/).map(Number);
  const ratio = values.length === 2 ? values[0] / values[1] : values[0];
  return Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
}
export function contentOriginalMediaPath(item?: { id?: string; contentId?: string; content?: { id?: string } } | null): string {
  const id = item?.contentId || item?.content?.id || item?.id;
  return id ? `/content/${encodeURIComponent(id)}/media` : '';
}
