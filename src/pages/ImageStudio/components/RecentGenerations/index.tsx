import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { History, Sparkles } from "lucide-react";
import { Button } from "../../../../components/ui/button";
import { cn } from "../../../../lib/utils";
import { GenerationHistoryItem } from "../../types";
import { GenerationMasonry } from "./GenerationMasonry";
import { EmptyState } from "../../../../components/common/EmptyState";
import { getStatusBadge } from "./statusStyles";
import { historyStatus, recentHistory } from "./historyFilters";

export interface RecentGenerationsGalleryProps {
  items: GenerationHistoryItem[];
  onReuse: (item: GenerationHistoryItem) => void;
  onDownload: (url: string) => void;
  onOpen: (item: GenerationHistoryItem) => void;
  onClearAll?: () => void;
  onGenerateFirst?: () => void;
  className?: string;
}

export function RecentGenerationsGallery({
  items,
  onReuse,
  onDownload,
  onOpen,
  onClearAll,
  onGenerateFirst,
  className,
}: RecentGenerationsGalleryProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState('all');
  const statuses = useMemo(() => Array.from(new Set([
    'draft', 'published', ...items.map(historyStatus),
  ])), [items]);
  const visibleItems = useMemo(() => recentHistory(items, status), [items, status]);

  return (
    <section
      className={cn(
        "rounded-[24px] border border-border/50 bg-card/30 backdrop-blur-md shadow-xl overflow-hidden",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 md:px-8 py-5 border-b border-border/40">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <History size={22} />
          </div>
          <div className="min-w-0">
            <h4 className="text-lg font-display font-bold text-foreground truncate">
              {t("image_studio.history.title", { defaultValue: "Recent Generations" })}
            </h4>
            <p className="text-[10px] text-muted-foreground uppercase tracking-[0.2em] font-bold">
              {t("image_studio.history.latest_activity", { defaultValue: "Recently created or edited first" })}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Status
            <select
              aria-label="Filter generations by status"
              value={status}
              onChange={event => setStatus(event.target.value)}
              className="h-9 rounded-lg border border-border bg-background px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <option className="bg-background text-foreground" value="all">All statuses</option>
              {Array.from(new Set([...statuses, ...(status !== 'all' ? [status] : [])])).map(value => (
                <option className="bg-background text-foreground" key={value} value={value}>
                  {value === 'unknown' ? 'Unknown status' : getStatusBadge(value)?.label}
                </option>
              ))}
            </select>
          </label>
          {items.length > 0 ? (
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground tabular-nums">
              {t("image_studio.history.items_count", {
                count: visibleItems.length,
                defaultValue: `${visibleItems.length} ${visibleItems.length === 1 ? "item" : "items"}`,
              })}
            </span>
          ) : null}
          {items.length > 0 && onClearAll ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={onClearAll}
              className="text-[10px] font-bold text-red-400 hover:text-red-300 hover:bg-red-500/10 uppercase tracking-wider"
            >
              {t("image_studio.history.clear_all", { defaultValue: "Clear All" })}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="p-4 md:p-6 lg:p-8">
        {items.length === 0 ? (
          <EmptyState
            title="No generations yet"
            description="Generate your first image above. Reference uploads stay out of this gallery."
            action={onGenerateFirst ? (
              <Button variant="brand-gradient" size="sm" className="gap-2 font-bold" onClick={onGenerateFirst}>
                <Sparkles className="h-3.5 w-3.5" />
                Generate your first image
              </Button>
            ) : undefined}
          />
        ) : visibleItems.length === 0 ? (
          <EmptyState
            title="No images with this status"
            description="Choose another status to see more of your generations."
            actionLabel="Show all statuses"
            onAction={() => setStatus('all')}
          />
        ) : (
          <GenerationMasonry
            items={visibleItems}
            onReuse={onReuse}
            onDownload={onDownload}
            onOpen={onOpen}
          />
        )}
      </div>
    </section>
  );
}
