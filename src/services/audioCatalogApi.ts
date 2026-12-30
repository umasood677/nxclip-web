import { apiGatewayInstance } from "./api/interceptors";
export const AUDIO_CATALOG_CATEGORIES = [
  ["music", "Background Music"],
  ["ambience", "Environmental Ambience"],
  ["effects", "Sound Effects"],
  ["transitions", "Cinematic Transitions"],
] as const;
export type CatalogCategory = (typeof AUDIO_CATALOG_CATEGORIES)[number][0];
export interface CatalogAudioAsset {
  id: string;
  title: string;
  category: CatalogCategory;
  revision: number;
  uatOnly?:boolean; sourceCategory?:string; suggested?:unknown; warnings?:string[];
  source: { creator: string; pageUrl: string };
  license: { id: string; evidence: Array<{ url: string; kind: string }> };
  metadata: {
    measured?: {
      durationMs: number;
      sampleRateHz: number;
      channels: number;
      codec: string;
    };
    manuallyReviewed?: {
      genres: string[];
      moods: string[];
      energy: string;
      loopSuitability: string;
      instrumental?: boolean;
    };
  };
  previewPath?: string;
  waveformPath?: string;
}
export interface CatalogAudioQuery {
  category?: CatalogCategory;
  q?: string;
  genre?: string;
  mood?: string;
  energy?: string;
  instrumental?: string;
  loopSuitability?: string;
  minDurationMs?: number;
  maxDurationMs?: number;
  page: number;
}
const base = "/content/library/audio-catalog",
  idPath = (id: string) => `${base}/${encodeURIComponent(id)}`;
export const audioCatalogApi = {
  capabilities: async (signal?: AbortSignal) =>
    (
      await apiGatewayInstance.get<{
        available: boolean;
        migrationRequired: boolean;
      }>(`${base}/capabilities`, { signal, timeout: 25000 })
    ).data,
  list: async (query: CatalogAudioQuery, signal?: AbortSignal) =>
    (
      await apiGatewayInstance.get<{
        items: CatalogAudioAsset[];
        total:number; categoryCounts:Record<string,number>;
        hasMore: boolean;
        page: number;
      }>(base, { params: query, signal, timeout: 25000 })
    ).data,
  waveform: async (id: string, signal?: AbortSignal) =>
    (
      await apiGatewayInstance.get<{ durationMs: number; peaks: number[] }>(
        `${idPath(id)}/waveform`,
        { signal, timeout: 25000 },
      )
    ).data,
  select: async (id: string) =>
    (
      await apiGatewayInstance.post<{ contentId: string }>(
        `${idPath(id)}/select`,
        {},
        { timeout: 25000 },
      )
    ).data,
};
export function catalogLibraryItem(asset: CatalogAudioAsset) {
  return {
    id: asset.id,
    kind: "asset" as const,
    title: asset.title,
    mediaType: "audio" as const,
    studio: "other" as const,
    origin: "imported" as const,
    purpose:
      AUDIO_CATALOG_CATEGORIES.find(([id]) => id === asset.category)?.[1] ??
      "Audio",
    status: "published",
    createdAt: "",
    mediaPath: asset.previewPath,
    audio: { durationMs: asset.metadata.measured?.durationMs },
    actions: { canEdit: false, canPublish: false },
  };
}
