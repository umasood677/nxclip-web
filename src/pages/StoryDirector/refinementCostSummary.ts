type PlanningEstimate = { estimatedCostUsd: number };
type ArtworkEstimate = { estimatedCostUsd: number; shots?: readonly unknown[] };

export function refinementCostSummary(planning: readonly PlanningEstimate[], artwork: readonly ArtworkEstimate[]) {
  const planningCost = planning.reduce((sum, item) => sum + item.estimatedCostUsd, 0);
  const artworkCost = artwork.reduce((sum, item) => sum + item.estimatedCostUsd, 0);
  return { planningCost, artworkCost, total: planningCost + artworkCost,
    imageCount: artwork.reduce((sum, item) => sum + (item.shots?.length ?? 1), 0) };
}
const quoteCurrency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 4, maximumFractionDigits: 6 });
export const refinementUsd = (value: number) => quoteCurrency.format(value);
