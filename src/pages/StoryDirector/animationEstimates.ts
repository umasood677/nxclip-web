/** Verify the first shot before quoting the rest of a selection. Quotes never dispatch generation. */
export async function animationEstimates<T>(shotIds: readonly string[], quote: (shotId: string) => Promise<T>): Promise<T[]> {
 if (!shotIds.length) return [];
 const first = await quote(shotIds[0]);
 return [first, ...await Promise.all(shotIds.slice(1).map(quote))];
}
