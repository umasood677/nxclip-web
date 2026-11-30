/** A dismissible lexical hint, not a judgment about the creator's intent. */
export function creatorContextMissesCoachNiche(context: string, category?: string | null, niches?: string[] | null): boolean {
  const words: string[] = context.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  if (!words.length) return false;
  const generic = new Set(['creator', 'digital', 'content', 'general', 'other']);
  const tokens: string[] = [category ?? '', ...(niches ?? [])].join(' ').toLowerCase()
    .match(/[\p{L}\p{N}]+/gu)?.filter(word => word.length >= 4 && !generic.has(word)) ?? [];
  return tokens.length > 0 && !tokens.some(token => words.includes(token));
}
