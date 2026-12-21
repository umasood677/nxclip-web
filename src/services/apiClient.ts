import {bypassProductionCircuitBreaker} from './storyProductionTransport';
import type {ClipOutputAspect} from '@/lib/storyCore/contracts/clip-video';
export type StoryDirectorSourceOption={id:string;title:string;mediaType:string;mediaPath?:string;brandKitId?:string;assetRole?:string;reference:import('@/lib/storyCore/contracts/model').StoryReference};
import axios from "axios";
import type { ClipCoachResult, CoachMode } from '../pages/ClipEditor/ClipCoachPanel';
import { apiGatewayInstance } from "./api/interceptors";
import { safeLocalStorage, safeSessionStorage } from "../lib/safeStorage";
import { measureImageFile } from "../lib/imageDimensions";
import { isSourceUpload } from "../lib/isReferenceAsset";
import { STORAGE_KEYS, GATEWAY_CONFIG } from "../constants";
import { getAccessToken, getRefreshToken, clearPersistedUser } from "./auth/authService";
import { isAdStudioAnimatedEnabled } from "../pages/AdStudio/lib/adStudioAnimatedFlag";

function requireAdStudioAnimatedEnabled(): void {
  if (!isAdStudioAnimatedEnabled()) {
    throw new Error(
      "Animated Ad Studio is disabled (VITE_AD_STUDIO_ANIMATED is not enabled)",
    );
  }
}

// Interface for API Gateway responses and errors
export interface ApiResponse<T = unknown> {
  data: T;
  status: number;
}

export interface ApiError {
  statusCode: number;
  message: string | string[];
  error?: string;
  code?: string;
}

// Resolve dynamic API Gateway URL based on active environmental profiles (Best Practice 5)
export function resolveBaseGatewayUrl(overrideEnv?: string): string {
  const apiEnv = overrideEnv || safeLocalStorage.getItem(STORAGE_KEYS.API_ENV) || "development";
  const failClosed = ["1", "true", "yes", "on"].includes(
    String(import.meta.env.VITE_FAIL_CLOSED_LOCAL || "").toLowerCase(),
  );
  const isLoopback = (u?: string) =>
    Boolean(u && (u.includes("localhost") || u.includes("127.0.0.1")));

  // Local isolation: never fall back to Cloud Run when fail-closed is enabled.
  if (failClosed) {
    const url = import.meta.env.VITE_API_GATEWAY_URL || import.meta.env.VITE_API_URL;
    if (url && isLoopback(url)) return url.replace(/\/$/, "");
    throw new Error(
      "Fail-closed local API: set VITE_API_GATEWAY_URL to http://127.0.0.1:5000 (refusing Cloud Run fallback).",
    );
  }
  
  if (apiEnv === "staging") {
    const stagingUrl = import.meta.env.VITE_API_GATEWAY_URL_STAGING;
    if (stagingUrl && !stagingUrl.includes("localhost") && !stagingUrl.includes("127.0.0.1") && stagingUrl !== "") {
      return stagingUrl;
    }
    // Fallback if env var is missing but staging is explicitly requested
    return GATEWAY_CONFIG.STAGING_FALLBACK;
  }
  
  if (apiEnv === "production") {
    const prodUrl = import.meta.env.VITE_API_GATEWAY_URL_PRODUCTION;
    if (prodUrl && !prodUrl.includes("localhost") && !prodUrl.includes("127.0.0.1") && prodUrl !== "") {
      return prodUrl;
    }
    // Fallback to a generic production endpoint if needed, but strictly prefer env
    return GATEWAY_CONFIG.PRODUCTION_FALLBACK;
  }
  
  // Development: honor explicit gateway URL, including local loopback full-stack.
  const envUrl = import.meta.env.VITE_API_GATEWAY_URL || import.meta.env.VITE_API_URL;
  if (envUrl && envUrl.trim() !== "") {
    return envUrl.replace(/\/$/, "");
  }

  // No VITE_API_GATEWAY_URL set — fall back to Cloud Run DEV gateway.
  return "https://api-gateway-216098834386.us-central1.run.app";
}

/**
 * Returns the environment variable name associated with a specific gateway profile.
 * Useful for developer documentation and onboarding.
 */
export function getEnvVarNameForEnv(env: string): string {
  switch (env) {
    case "staging": return "VITE_API_GATEWAY_URL_STAGING";
    case "production": return "VITE_API_GATEWAY_URL_PRODUCTION";
    default: return "VITE_API_GATEWAY_URL";
  }
}

// ==========================================
// CIRCUIT BREAKER PATTERN & HYBRID CACHING STRATEGY
// ==========================================

export type CircuitState = "CLOSED" | "OPEN" | "HALF_OPEN";

export interface CircuitBreakerOptions {
  failureThreshold?: number;  // Number of failures before tripping to OPEN
  cooldownPeriodMs?: number;  // Time in OPEN state before trying HALF_OPEN
}

// Circuit Breaker logic strictly enforced to report real network failures only.
export class CircuitBreaker {
  private state: CircuitState = "CLOSED";
  private failureCount = 0;
  private lastFailureTime = 0;
  private options: Required<CircuitBreakerOptions>;

  constructor(options: CircuitBreakerOptions = {}) {
    this.options = {
      failureThreshold: options.failureThreshold ?? 3,
      cooldownPeriodMs: options.cooldownPeriodMs ?? 15000,
    };
  }

  public getState(): CircuitState {
    if (this.state === "OPEN" && Date.now() - this.lastFailureTime > this.options.cooldownPeriodMs) {
      this.state = "HALF_OPEN";
      console.log(`[Circuit Breaker] Transitioned to HALF_OPEN. Attempting probe request.`);
    }
    return this.state;
  }

  public recordSuccess() {
    this.failureCount = 0;
    this.state = "CLOSED";
  }

  public recordFailure() {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    if (this.state === "CLOSED" || this.state === "HALF_OPEN") {
      if (this.failureCount >= this.options.failureThreshold) {
        this.state = "OPEN";
        console.warn(
          `[Circuit Breaker] TRIPPED! Sequential failures: ${this.failureCount}. State is now OPEN. Cooldown: ${this.options.cooldownPeriodMs}ms`
        );
      }
    }
  }

  public getFailureCount(): number {
    return this.failureCount;
  }

  public getLastFailureTime(): number {
    return this.lastFailureTime;
  }

  public forceOpen() {
    this.state = "OPEN";
    this.failureCount = this.options.failureThreshold;
    this.lastFailureTime = Date.now();
    console.warn(`[Circuit Breaker] Manually TRIPPED state to OPEN`);
  }

  public reset() {
    this.state = "CLOSED";
    this.failureCount = 0;
    this.lastFailureTime = 0;
    console.log(`[Circuit Breaker] Manually RESET state to CLOSED`);
  }
}

// Registry of Circuit Breakers per root service module route
const circuitBreakers = new Map<string, CircuitBreaker>();

export function getCircuitBreaker(path: string): CircuitBreaker {
  const prefix = path.split("/")[1] || "default";
  if (!circuitBreakers.has(prefix)) {
    circuitBreakers.set(
      prefix,
      new CircuitBreaker({
        failureThreshold: 3,
        cooldownPeriodMs: 15000,
      })
    );
  }
  return circuitBreakers.get(prefix)!;
}

export interface CircuitStatusInfo {
  name: string;
  prefix: string;
  state: CircuitState;
  failureCount: number;
  lastFailureTime: number;
}

export function getAllCircuitBreakersStatus(): CircuitStatusInfo[] {
  const services = [
    { name: "Identity Service (Auth & Users)", prefix: "auth" },
    { name: "Content Generation Engine", prefix: "content" },
    { name: "Trending Creator Feed", prefix: "feed" },
    { name: "Analytics Intel Processor", prefix: "analytics" },
    { name: "Notification Dispatcher", prefix: "notifications" },
  ];

  return services.map(s => {
    const cb = getCircuitBreaker(`/${s.prefix}`);
    return {
      name: s.name,
      prefix: s.prefix,
      state: cb.getState(),
      failureCount: cb.getFailureCount(),
      lastFailureTime: cb.getLastFailureTime(),
    };
  });
}

export function forceOpenCircuitBreaker(prefix: string) {
  const cb = getCircuitBreaker(`/${prefix}`);
  cb.forceOpen();
}

export function resetCircuitBreaker(prefix: string) {
  const cb = getCircuitBreaker(`/${prefix}`);
  cb.reset();
}

// Caching Helpers
function getCachedResponse(key: string): any | null {
  try {
    const data = safeLocalStorage.getItem(key) || safeSessionStorage.getItem(key);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

function setCachedResponse(key: string, data: any) {
  // Never persist /content/mine lists — they change after every generate/upload and
  // stale localStorage + browser 304s were hiding generations behind upload-only caches.
  if (key.includes("/content/mine")) {
    return;
  }
  try {
    const serialized = JSON.stringify(data);
    safeLocalStorage.setItem(key, serialized);
    safeSessionStorage.setItem(key, serialized);
  } catch {}
}

/** null = auto-probe excludeUploads/_cb; false = legacy only; true = extended confirmed */
let mineListSupportsExtendedQuery: boolean | null = null;

/**
 * Core generic Axios-based orchestrator that injects distributed tracking headers,
 * handles API authorization, implements secure API key injection for internal calls,
 * and handles fallbacks gracefully using circuit breakers and localized cache.
 */
async function performApiRequest<T = any>(
  path: string,
  options: RequestInit & { suppressErrorLog?: boolean; bypassCircuitBreaker?: boolean } = {}
): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const cacheKey = `nx_api_cache_${method}_${path}`;
  // Only reads may be answered from cache. Replaying an earlier response for a
  // failed mutation reports success for work the server never did, so a broken
  // refine or publish looks like it quietly did nothing.
  const isReplayable = method === "GET" && options.cache !== "no-store";

  // A retained-generation status read is safe to repeat and must never be
  // blocked by a failed mutation in the same broad API family.  It is the
  // recovery path that tells us whether paid work completed, so callers can
  // explicitly opt it out of the mutation circuit breaker.
  const breaker = options.bypassCircuitBreaker ? null : getCircuitBreaker(path);
  const currentState = breaker?.getState();

  if (currentState === "OPEN") {
    const cached = isReplayable ? getCachedResponse(cacheKey) : null;
    if (cached !== null) {
      console.log(`[Circuit Breaker Fallover] Serving cached response for ${method} ${path}`);
      return cached;
    }
    throw new Error(`Service is temporarily unavailable (Circuit OPEN for ${path})`);
  }

  try {
    let dataPayload: any = undefined;
    if (options.body) {
      try {
        dataPayload = typeof options.body === "string" ? JSON.parse(options.body) : options.body;
      } catch {
        dataPayload = options.body;
      }
    }

    const response = await apiGatewayInstance.request({
      url: path,
      method: method as any,
      headers: options.headers as any,
      data: dataPayload,
      signal: options.signal ?? undefined,
    });

    const result = response.data;
    
    // If the gateway proxy returned a bad gateway or service unavailable status structure, treat it as failure
    if (result && typeof result === "object" && "statusCode" in result && (result.statusCode === 502 || result.statusCode === 503)) {
      throw result;
    }

    breaker?.recordSuccess();
    if (isReplayable) {
      setCachedResponse(cacheKey, result);
    }
    return result;
  } catch (error: any) {
    // Axios reports the status on the response; only proxy-shaped errors carry it
    // at the top level. Reading just one of the two mistakes a 4xx for an outage.
    const statusCode: number | undefined = error?.response?.status ?? error?.statusCode;
    const isClientError = statusCode !== undefined && statusCode >= 400 && statusCode < 500;
    const isServerError = statusCode !== undefined && statusCode >= 500 && statusCode < 600;
    const isNetworkError = statusCode === undefined;

    if (isNetworkError || isServerError) {
      breaker?.recordFailure();
    }

    if (!options.suppressErrorLog && !isClientError) {
      console.error(`[API Client] Request failed for ${path}:`, error);
    }

    // Try to serve from cache on failure if it's a server/network error
    if (isReplayable && (isNetworkError || isServerError)) {
      const cached = getCachedResponse(cacheKey);
      if (cached !== null) {
        console.warn(`[API Client] Serving cached data for ${path} after failure.`);
        return cached;
      }
    }

    if (axios.isAxiosError(error)) {
      const statusCode = error.response?.status || 500;
      const errJson: ApiError = error.response?.data || {
        statusCode,
        message: error.message || `Request failed with status Code ${statusCode}`,
      };
      throw errJson;
    }
    throw error;
  }
}

// ==========================================
// MOCK STATE SIMULATED STORAGE ENGINE (Fallback Best Practice 1)
// ==========================================

export function clearApiCache() {
  try {
    safeLocalStorage.keys().forEach((k) => {
      if (k.startsWith("nx_api_cache_")) {
        safeLocalStorage.removeItem(k);
      }
    });
    safeSessionStorage.keys().forEach((k) => {
      if (k.startsWith("nx_api_cache_")) {
        safeSessionStorage.removeItem(k);
      }
    });
  } catch {}
}

export const GLOBAL_FALLBACK_IMAGES = [];

/** Fingerprint that changes after refine/publish (storageKey alone is stable per contentId). */
export function contentMediaRevision(item: any): string {
  if (!item || typeof item !== "object") return "";
  if (item.updatedAt) return String(item.updatedAt);
  if (item.updated_at) return String(item.updated_at);
  const parts = [
    item.storageKey || item.storage_key || "",
    String(item.prompt || "").trim().slice(0, 96),
    item.status || "",
    Array.isArray(item.captions) ? String(item.captions[0] || "").slice(0, 48) : "",
    item.jobId || item.job_id || "",
    item.publishedAt || item.published_at || "",
  ];
  const joined = parts.join("|").replace(/^\|+|\|+$/g, "");
  if (joined) return joined;
  return String(item.id || item.contentId || "");
}

/** Bust `/content/{id}/media` URLs so thumbs remount after in-place regenerate. */
export function withContentMediaRevision(url: string, revision: string): string {
  if (!url || !revision) return url || "";
  const token = revision.replace(/[^a-zA-Z0-9._-]/g, "").slice(-48) || String(Date.now());
  try {
    if (url.startsWith("http://") || url.startsWith("https://")) {
      const u = new URL(url);
      u.searchParams.set("v", token);
      return u.toString();
    }
  } catch {
    // fall through
  }
  const cleaned = url.replace(/([?&])v=[^&]*/g, "").replace(/[?&]$/, "");
  const sep = cleaned.includes("?") ? "&" : "?";
  return `${cleaned}${sep}v=${encodeURIComponent(token)}`;
}

function isContentMediaPath(url: string): boolean {
  return /\/content\/[^/?#]+\/media\b/i.test(url);
}

function applyContentMediaRevisionIfNeeded(url: string, item: any): string {
  if (!url || typeof item !== "object" || !isContentMediaPath(url)) return url;
  const revision = contentMediaRevision(item);
  return revision ? withContentMediaRevision(url, revision) : url;
}

export function extractValidImageUrl(item: any): string {
  if (!item) return "";

  // If item is directly a string URL
  if (typeof item === "string") {
    const trimmed = item.trim();
    if (
      trimmed &&
      !trimmed.includes("undefined") &&
      !trimmed.includes("null")
    ) {
      if (trimmed.includes("gcs-mock-upload-bucket") || trimmed.includes("mock-bucket")) {
        return "";
      }
      if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("data:image")) {
        return trimmed;
      }
      if (trimmed.startsWith("/")) {
        if (trimmed.startsWith("/content/")) {
          const baseGateway = resolveBaseGatewayUrl();
          return `${baseGateway}${trimmed}`;
        }
        return `${window.location.origin}${trimmed}`;
      }
      if (trimmed.includes(".") || trimmed.includes("/") || trimmed.length > 20) {
        return trimmed;
      }
      return "";
    }
  }

  const candidates = [
    item.imageUrl,
    item.thumbnailUrl,
    item.mediaUrl,
    item.cdnUrl,
    item.image,
    item.url,
    item.assetUrl,
    item.coverUrl,
    item.posterUrl,
    item.thumbnail,
    item.media,
    item.path,
    item.filePath,
    item.fileUrl,
    item.previewUrl,
    item.data?.imageUrl,
    item.data?.thumbnailUrl,
    item.data?.mediaUrl,
    item.data?.cdnUrl,
    item.data?.image,
    item.data?.url,
    item.data?.assetUrl,
    typeof item.data === "string" ? item.data : "",
  ];

  for (const candidate of candidates) {
    if (
      candidate &&
      typeof candidate === "string" &&
      candidate.trim() !== "" &&
      !candidate.includes("undefined") &&
      !candidate.includes("null")
    ) {
      const trimmed = candidate.trim();
      if (trimmed.includes("gcs-mock-upload-bucket") || trimmed.includes("mock-bucket")) {
        continue;
      }
      if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("data:image")) {
        return applyContentMediaRevisionIfNeeded(trimmed, item);
      }
      if (trimmed.startsWith("/")) {
        if (trimmed.startsWith("/content/")) {
          const baseGateway = resolveBaseGatewayUrl();
          return applyContentMediaRevisionIfNeeded(`${baseGateway}${trimmed}`, item);
        }
        return `${window.location.origin}${trimmed}`;
      }
      if (trimmed.includes(".") || trimmed.includes("/") || trimmed.length > 20) {
        return applyContentMediaRevisionIfNeeded(trimmed, item);
      }
    }
  }

  // Authenticated media route fallback when DTO has an id but no URL fields
  const contentId = item.id || item.contentId;
  if (contentId && typeof contentId === "string") {
    const baseGateway = resolveBaseGatewayUrl();
    return applyContentMediaRevisionIfNeeded(
      `${baseGateway}/content/${contentId}/media`,
      item,
    );
  }

  return "";
}

// ==========================================
// 1. IDENTITY SERVICE MODULE
// ==========================================

export interface RegisterDto {
  email: string;
  username: string;
  displayName: string;
  password?: string;
}

export interface AuthResponseDto {
  user: {
    id: string;
    email: string;
    username: string;
    displayName: string;
    plan: string;
    emailVerified: boolean;
    roles: string[];
    createdAt: string;
    onboardingCompleted?: boolean;
    onboardingPlan?: Record<string, unknown> | null;
    creatorCategory?: string | null;
    creatorCategoryLabel?: string | null;
    creatorNiches?: string[];
    avatarUrl?: string | null;
    coverUrl?: string | null;
    bio?: string | null;
  };
  accessToken: string;
  refreshToken: string;
}

export interface TokenResponseDto {
  accessToken: string;
  refreshToken: string;
}

export interface PlatformStatDto {
  platform: "youtube" | "instagram" | "tiktok" | "facebook" | string;
  externalUrl?: string;
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  reach?: number;
  saves?: number;
  followersOrSubscribers?: number;
  viewsDisplay?: string;
  likesDisplay?: string;
  commentsDisplay?: string;
  syncedAt?: string;
  verified?: boolean;
}

export interface FeedItemDto {
  id: string;
  contentId: string;
  userId: string;
  title: string;
  description: string;
  contentType: string;
  thumbnailUrl: string;
  /** Media frame ratio when known — used by justified galleries. */
  aspectRatio?: string;
  /** @deprecated — ignore for product UX; use platformStats */
  likeCount?: number;
  commentCount?: number;
  likedByMe?: boolean;
  platformStats?: PlatformStatDto[];
  wesScore?: number;
  socialRollup?: "idle" | "scheduled" | "publishing" | "live" | "failed" | string;
  hasLiveExternal?: boolean;
  publishedAt: string;
}

export interface FeedListResponseDto {
  items: FeedItemDto[];
  nextCursor?: string;
}

export interface CreateMemeRequestDto {
  mode: "ai" | "template" | "hybrid";
  prompt?: string;
  aspectRatio?: "1:1" | "16:9" | "9:16" | "4:5";
  templateId?: string;
  texts?: Array<{ slot: string; text: string }>;
  title?: string;
  referenceContentIds?: string[];
  referenceUploadIds?: string[];
  brandName?: string;
  brandPersonality?: string;
  humorIntensity?: number;
}

export interface MemeTemplateSlotDto {
  id: string;
  label: string;
  maxLength: number;
  placeholder?: string;
  role?: string;
}

export interface MemeDesignMetaDto {
  category: string;
  tone: string;
  placement: string;
  mood: string;
  displayFont: string;
  bodyFont: string;
  headlineToken: string;
  bodyToken: string;
  headlineStyle: string;
  idealWords: { min: number; max: number; primarySlots?: string[] };
  recommendedImages: string[];
  safeZones: {
    face: { x: number; y: number; w: number; h: number };
    text: Array<{ x: number; y: number; w: number; h: number }>;
    negative: Array<{ x: number; y: number; w: number; h: number }>;
  };
  animation: string;
  animationLabel: string;
}

export interface MemeTemplateDto {
  id: string;
  name: string;
  description: string;
  tags: string[];
  defaultAspectRatio: "1:1" | "16:9" | "9:16" | "4:5";
  supportedAspectRatios: Array<"1:1" | "16:9" | "9:16" | "4:5">;
  slots: MemeTemplateSlotDto[];
  previewGradient: string;
  design: MemeDesignMetaDto;
}

export interface MemeTemplateListResponseDto {
  items: MemeTemplateDto[];
}

export interface RecommendMemeRequestDto {
  idea?: string;
  brandName?: string;
  brandPersonality?: string;
  humorIntensity?: number;
  sceneTags?: string[];
  imageDescription?: string;
  contentId?: string;
  imageBase64?: string;
  imageMimeType?: string;
  limit?: number;
  fanOut?: number;
}

export interface RecommendMemeResponseDto {
  sceneTags: string[];
  detections: Array<{
    tag: string;
    confidence: number;
    source: "provided" | "text_heuristic" | "vision";
  }>;
  rankings: Array<{
    templateId: string;
    name: string;
    stars: number;
    score: number;
    reasons: string[];
    category: string;
    tone: string;
    mood: string;
    animation: string;
    animationLabel: string;
    idealWords: { min: number; max: number; primarySlots?: string[] };
    recommendedImages: string[];
    confidence: number;
    confidenceLabel: "High" | "Medium" | "Exploratory";
    contentScore: {
      overall: number;
      readability: number;
      virality: number;
      moodMatch: number;
      sceneFit: number;
    };
  }>;
  rewrites: Array<{
    templateId: string;
    name: string;
    slots: Record<string, string>;
    wordCount: number;
    withinIdeal: boolean;
    textFit: {
      wordCount: number;
      idealMin: number;
      idealMax: number;
      status: "short" | "ideal" | "long";
      message: string;
    };
    humorIntensity?: number;
    variantIndex?: number;
  }>;
  creativeBrief: string;
  calendarPlan: Array<{
    day: string;
    templateId: string;
    templateName: string;
    theme: string;
    hook: string;
    bestTimeLocal: string;
    platformTip: string;
  }>;
  subjectFocus?: { x: number; y: number };
  fanOutConsidered: number;
  visionSource?: "vision" | "heuristic" | "mock" | "text_only";
}

export interface CreateWeekPlanSlotDto {
  day: string;
  templateId: string;
  templateName?: string;
  theme?: string;
  hook?: string;
  bestTimeLocal: string;
  platformTip?: string;
  rewriteSlots?: Record<string, string>;
}

export interface CreateWeekPlanRequestDto {
  slots: CreateWeekPlanSlotDto[];
  timezone?: string;
  idea?: string;
  brandName?: string;
  brandPersonality?: string;
  humorIntensity?: number;
  aspectRatio?: "1:1" | "16:9" | "9:16" | "4:5";
}

export interface WeekPlanSlotDto {
  id: string;
  day: string;
  sortOrder: number;
  templateId: string;
  templateName?: string;
  theme?: string;
  hook?: string;
  platformTip?: string;
  bestTimeLocal: string;
  publishAt: string;
  contentId?: string;
  status: string;
  failureReason?: string;
  texts?: Array<{ slot: string; text: string }>;
}

export interface WeekPlanDto {
  id: string;
  status: string;
  timezone: string;
  sourceIdea?: string;
  brandName?: string;
  aspectRatio: string;
  createdAt: string;
  cancelledAt?: string;
  slots: WeekPlanSlotDto[];
}

export interface WeekPlanResponseDto {
  plan: WeekPlanDto;
}

export interface ActiveWeekPlanResponseDto {
  plan: WeekPlanDto | null;
}

export interface SuggestMemeCopyRequestDto {
  templateId: string;
  idea?: string;
  brandName?: string;
  brandPersonality?: string;
  /** Preferred 0–5 (Elegant→Savage); legacy 0–100 still accepted. */
  humorIntensity?: number;
}

export interface SuggestMemeCopyResponseDto {
  suggestions: Array<Record<string, string>>;
}

export interface UploadUrlResponseDto {
  uploadUrl: string;
  contentId: string;
  assetId: string;
  expiresIn: number;
}

/**
 * Binary PUT to a presigned upload URL (Journey B / reference uploads).
 * Uses raw fetch — not the API gateway client — so CORS/signed headers stay intact.
 */
export async function putToUploadUrl(
  uploadUrl: string,
  file: Blob | ArrayBuffer | Uint8Array,
  contentType: string
): Promise<Response> {
  const body =
    file instanceof Blob
      ? file
      : file instanceof ArrayBuffer
        ? file
        : file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);

  let res: Response;
  try {
    res = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: body as BodyInit,
    });
  } catch (error: any) {
    const message = String(error?.message || "");
    const isLikelyCors =
      uploadUrl.includes("storage.googleapis.com") &&
      (message.toLowerCase().includes("failed to fetch") ||
        message.toLowerCase().includes("networkerror"));

    if (isLikelyCors) {
      throw {
        statusCode: 0,
        message:
          "Reference upload was blocked by GCS CORS. Add your frontend origin to the bucket CORS policy for signed PUT uploads, then retry.",
        error: "GCS_CORS_BLOCKED",
      } as ApiError;
    }
    throw error;
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw {
      statusCode: res.status,
      message: text || `Upload PUT failed with status ${res.status}`,
    } as ApiError;
  }

  return res;
}

let userMeInflight: Promise<any> | null = null;
let userMeCache: { at: number; data: any } | null = null;
const USER_ME_TTL_MS = 8_000;

async function fetchUserMeCoalesced(): Promise<any> {
  if (userMeCache && Date.now() - userMeCache.at < USER_ME_TTL_MS) {
    return userMeCache.data;
  }
  if (userMeInflight) {
    return userMeInflight;
  }
  userMeInflight = performApiRequest("/users/me", { method: "GET" })
    .then((data) => {
      userMeCache = { at: Date.now(), data };
      return data;
    })
    .finally(() => {
      userMeInflight = null;
    });
  return userMeInflight;
}

export const identityApi = {
  register: async (dto: RegisterDto): Promise<AuthResponseDto> => {
    return performApiRequest<AuthResponseDto>(
      "/auth/register",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dto),
      }
    );
  },

  login: async (email: string, password?: string): Promise<AuthResponseDto> => {
    return performApiRequest<AuthResponseDto>(
      "/auth/login",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      }
    );
  },

  /** Google Identity Services ID token → same AuthResponse as login/register */
  googleAuth: async (idToken: string): Promise<AuthResponseDto> => {
    return performApiRequest<AuthResponseDto>(
      "/auth/google",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );
  },

  /** Public GIS client id for Continue with Google (no auth required). */
  getGoogleSignInConfig: async (): Promise<{ enabled: boolean; clientId: string | null }> => {
    return performApiRequest<{ enabled: boolean; clientId: string | null }>(
      "/auth/google/config",
      {
        method: "GET",
        suppressErrorLog: true,
      },
    );
  },

  refresh: async (refreshToken?: string): Promise<TokenResponseDto> => {
    return performApiRequest<TokenResponseDto>(
      "/auth/refresh",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      }
    );
  },

  logout: async (): Promise<void> => {
    try {
      const refreshToken = getRefreshToken();
      const bodyPayload = refreshToken ? { refreshToken } : {};
      await performApiRequest<void>(
        "/auth/logout",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bodyPayload),
          suppressErrorLog: true,
        } as any
      );
    } catch (err) {
      console.warn("Server-side logout call finished with notice:", err);
    } finally {
      clearPersistedUser();
    }
  },

  getMe: async (): Promise<any> => {
    return performApiRequest(
      "/auth/me",
      { method: "GET" }
    );
  },

  checkEmail: async (email: string): Promise<{ available: boolean }> => {
    return performApiRequest<{ available: boolean }>(
      `/auth/check-email?email=${encodeURIComponent(email)}`,
      { method: "GET" }
    );
  },

  checkUsername: async (username: string): Promise<{ available: boolean }> => {
    return performApiRequest<{ available: boolean }>(
      `/auth/check-username?username=${encodeURIComponent(username)}`,
      { method: "GET" }
    );
  },

  verifyEmail: async (token: string): Promise<void> => {
    return performApiRequest<void>(
      "/auth/verify-email",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      }
    );
  },

  resendVerificationEmail: async (email: string): Promise<void> => {
    return performApiRequest<void>(
      "/auth/resend-verification",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      }
    );
  },

  getDevVerificationToken: async (email: string): Promise<{ email: string; token: string; expiresAt?: string; verifyUrl?: string }> => {
    return performApiRequest<{ email: string; token: string; expiresAt?: string; verifyUrl?: string }>(
      `/auth/dev/verification-token?email=${encodeURIComponent(email)}`,
      { method: "GET" }
    );
  },

  getVerificationToken: async (email: string): Promise<{ email: string; token: string; expiresAt?: string; verifyUrl?: string }> => {
    return performApiRequest<{ email: string; token: string; expiresAt?: string; verifyUrl?: string }>(
      `/auth/dev/verification-token?email=${encodeURIComponent(email)}`,
      { method: "GET" }
    );
  },

  forgotPassword: async (email: string): Promise<{ success: boolean; message: string }> => {
    return performApiRequest<{ success: boolean; message: string }>(
      "/auth/forgot-password",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      }
    );
  },

  resetPassword: async (dto: {
    email: string;
    code: string;
    newPassword: string;
  }): Promise<{ success: boolean }> => {
    return performApiRequest<{ success: boolean }>(
      "/auth/reset-password",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dto),
      }
    );
  },

  /** Development-only: fetch reset code when SMTP is unavailable. */
  getPasswordResetCode: async (
    email: string,
  ): Promise<{ email: string; token: string; expiresAt?: string; verifyUrl?: string }> => {
    return performApiRequest<{ email: string; token: string; expiresAt?: string; verifyUrl?: string }>(
      `/auth/dev/password-reset-code?email=${encodeURIComponent(email)}`,
      { method: "GET", suppressErrorLog: true },
    );
  },

  getUserMe: async (): Promise<any> => {
    return fetchUserMeCoalesced();
  },

  createCheckout: async (dto: {
    planId: string;
    billingInterval?: "monthly" | "annual";
    /** Browser origin for Stripe success/cancel (e.g. https://nxclip.app). */
    returnOrigin?: string;
  }): Promise<{ checkoutUrl: string; sessionId: string }> => {
    return performApiRequest(
      "/billing/create-checkout",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dto),
      },
    );
  },

  getBillingStatus: async (): Promise<{
    plan: string;
    status: string;
    cancelAtPeriodEnd: boolean;
    currentPeriodStart?: string;
    currentPeriodEnd?: string;
    invoices: Array<{
      id: string;
      amountPaid: number;
      currency: string;
      status: string;
      createdAt?: string;
      invoicePdfUrl?: string;
      hostedInvoiceUrl?: string;
    }>;
  }> => {
    return performApiRequest("/billing/status", { method: "GET" });
  },

  cancelSubscription: async (): Promise<{
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd?: string;
    message: string;
  }> => {
    return performApiRequest("/billing/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
  },

  confirmCheckoutSession: async (sessionId: string): Promise<AuthResponseDto> => {
    return performApiRequest<AuthResponseDto>(
      "/billing/confirm-session",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      },
    );
  },

  updateProfile: async (data: { 
    displayName?: string; 
    bio?: string; 
    avatarUrl?: string;
    coverUrl?: string;
    niches?: string[]; 
    socials?: any;
    email?: string;
    onboardingCompleted?: boolean;
  }) => {
    const result = await performApiRequest(
      "/users/me",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }
    );
    // Avatar/cover (and niche) updates must not be masked by the coalesced /users/me cache.
    userMeCache = null;
    return result;
  },

  /** SPA fallback when generate-plan returns persisted:false (AI→identity internal save failed). */
  saveCoachPlan: async (plan: Record<string, unknown>, onboardingCompleted = true) => {
    const result = await performApiRequest(
      "/users/me/coach-plan",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan,
          onboardingCompleted,
          jobId: `coach-spa-${Date.now()}`,
        }),
      },
    );
    userMeCache = null;
    return result;
  },

  getUserById: async (id: string): Promise<any> => {
    return performApiRequest(
      `/users/${id}`,
      { method: "GET" }
    );
  },

  getInternalUserById: async (userId: string): Promise<any> => {
    return performApiRequest(
      `/internal/users/${userId}`,
      { method: "GET" }
    );
  },

  getAllUsers: async (): Promise<any[]> => {
    return performApiRequest<any[]>(
      "/users",
      { method: "GET" }
    );
  },

  updateUserRole: async (userId: string, role: string): Promise<any> => {
    return performApiRequest(
      `/users/${userId}/role`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role })
      }
    );
  },

  updateUserPlan: async (userId: string, plan: string): Promise<any> => {
    return performApiRequest(
      `/users/${userId}/plan`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan })
      }
    );
  },

  deleteUser: async (userId: string): Promise<void> => {
    return performApiRequest<void>(
      `/users/${userId}`,
      { method: "DELETE" }
    );
  }
};

// ==========================================
// 2. CONTENT SERVICE MODULE
// ==========================================

export interface ContentDto {
  failureReason?: string | null;
  animationExecution?:{phase:string;canResume:boolean;canDiscard?:boolean;hasStarted?:boolean;blockingClipId?:string;blockingCanDiscard?:boolean;blockingUnavailable?:boolean};
  clipDraftHash?:string;
  mimeType?:string;
  clipExportReady?:boolean;
  promptContext?: import("../pages/ImageStudio/lib/imagePromptContext").ImagePromptContext;
  id: string;
  userId: string;
  title: string;
  description: string;
  status: "draft" | "processing" | "generation_failed" | "publishing" | "moderation_rejected" | "published" | "deleted" | string;
  contentType: "image" | "meme" | "clip" | string;
  thumbnailUrl: string;
  imageUrl?: string;
  mediaUrl?: string;
  cdnUrl?: string;
  createdAt: string;
  updatedAt?: string;
  publishedAt?: string;
  caption?: string;
  selectedCaption?: string;
  captions?: string[];
  hashtagSets?: string[][];
  hashtags?: string[];
  selectedHashtags?: string[];
  prompt?: string;
  /** Original generation prompt — preserved across refine. */
  basePrompt?: string;
  /** Most recent refine instruction; absent until refined. */
  refinePrompt?: string;
  style?: string;
  aspectRatio?: string;
  watermarked?: boolean;
  storageKey?: string;
  memeSpec?: {
    mode?: "ai" | "template" | "hybrid";
    templateId?: string;
    texts?: Array<{ slot: string; text: string }>;
  };
  imageEditSpec?: {
    layers?: Array<{
      id: string;
      type: "base" | "text";
      visible?: boolean;
      text?: string;
      xPct?: number;
      yPct?: number;
      fontSizePct?: number;
      color?: string;
      strokeColor?: string;
      shadowColor?: string;
      align?: "left" | "center" | "right";
      fontId?: "impact" | "inter" | "montserrat";
      faceId?: string;
      outline?: number;
      shadow?: number;
      letterSpacing?: number;
      lineHeightRatio?: number;
    }>;
    lastOp?: "upscale" | "remove_bg" | "adjust" | "compose" | string;
    baseAvailable?: boolean;
    meteredEditTimestamps?: string[];
  };
    clipEditSpec?: {
      creatorContext?: string;
    inMs?: number;
    outMs?: number;
    aspect?: string;
    creatorCategory?: string;
    niches?: string[];
    title?: string;
    description?: string;
    bgmTrackId?: string;
    captions?: { topText?: string; bottomText?: string; styleId?: string; fontId?: string; textColor?: string; burnWords?: boolean; topX?: number; topY?: number; bottomX?: number; bottomY?: number };
    hooks?: Array<{ text: string; startMs: number; durationMs: number; styleId?: string }>;
    silence?: { enabled?: boolean; minSilenceMs?: number };
    crop?: { mode?: "face" | "center"; focusX?: number; focusY?: number };
    fxPackId?: string;
    sourceContentId?: string;
    transcript?: string;
    transcriptWords?: Array<{ word: string; startMs: number; endMs: number }>;
    polishPrompt?: string;
    animate?: {
      cameraMotion?:import('@/lib/storyCore/contracts/camera-motion').CameraMotionPreset;
      mode?: "ken_burns" | "i2v" | string;
      durationSec?: number;
      motionPrompt?: string;
      provider?: string;
    };
    voiceVolume?: number;
    bgmVolume?: number;
    masterVolume?: number;
    enhance?: {
      noiseReduced?: boolean;
      colorCorrection?: number;
      brightness?: number;
      saturate?: number;
      contrast?: number;
    };
    extras?: Record<string, unknown>;
  };
  renderStatus?: string;
  /** Active/last polish job id — used to detect soft "already in progress" replies. */
  renderJobId?: string;
  /** True when completed renderStorageKey exists (burn-in asset ready). */
  hasPolishedRender?: boolean;
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  engagement?: number;
  platformStats?: PlatformStatDto[];
  creatorName?: string;
  creatorAvatar?: string;
}

export const contentApi = {
  storyDirector: {
    delete: (id:string,expectedVersion:number) => performApiRequest<{deleted:true}>(`/content/story-director/stories/${id}/delete`,{method:'POST',body:JSON.stringify({confirmDelete:true,expectedVersion})}),
    productionGet:(id:string)=>performApiRequest<import('@/lib/storyCore/contracts/production').StoryProductionWorkspace|null>(`/content/story-director/stories/${id}/production`,{cache:'no-store',bypassCircuitBreaker:true}),
    productionAnimationProgress:(id:string,directionId:string)=>performApiRequest<import('@/lib/storyCore/contracts/production').StoryAnimationProgressResponse>(`/content/story-director/stories/${id}/production/animation/progress/${directionId}`,{cache:'no-store',suppressErrorLog:true,bypassCircuitBreaker:true}),
    productionReadiness:(id:string,directionId:string)=>performApiRequest<import('@/lib/storyCore/contracts/storyboard').StoryboardReadiness>(`/content/story-director/stories/${id}/production/readiness/${directionId}`,{cache:'no-store'}),
    productionCommand:<T=import('@/lib/storyCore/contracts/production').StoryProductionWorkspace>(id:string,action:string,body:unknown,options?:{signal?:AbortSignal})=>performApiRequest<T>(`/content/story-director/stories/${id}/production/${action}`,{method:'POST',body:JSON.stringify(body),bypassCircuitBreaker:bypassProductionCircuitBreaker(action),signal:options?.signal}),
    readiness: () => performApiRequest<{ownerId:string;available:boolean;migrationRequired:boolean;activationRequired:boolean;limits:import('@/lib/storyCore/contracts/planning').StoryReleaseLimits}>('/content/story-director/readiness',{cache:'no-store'}),
    sources: () => performApiRequest<StoryDirectorSourceOption[]>('/content/story-director/sources',{cache:'no-store'}),
    sourcePage:(offset=0,selectedIds:string[]=[],signal?:AbortSignal)=>performApiRequest<{items:StoryDirectorSourceOption[];hasMore:boolean;nextOffset:number;hasMoreByKind?:Record<'content'|'brand-kit'|'brand-asset',boolean>}>(`/content/story-director/source-page?offset=${offset}&limit=60${selectedIds.length?'&selected='+encodeURIComponent(selectedIds.join(',')):''}`,{cache:'no-store',signal}),
    list: (limit=3) => performApiRequest<Array<{id:string;title:string;version:number;project_id:string;created_at?:string;aspect?:string;duration_frames?:number;frame_rate?:{numerator:number;denominator:number};production_style?:import('@/lib/storyCore/contracts/production-style').ProductionStyleId;thumbnail_content_id?:string;thumbnail_content_ids?:string[];artwork_previews?:Array<{contentId:string;directionId:string;directionTitle?:string;shotTitle?:string;kind:'direction'|'shot'}>;direction_count?:number;phase?:string;resume_step?:'story'|'directions'|'storyboard'|'production'|'review';needs_attention?:boolean;playable?:boolean}>>('/content/story-director/stories?limit='+limit,{cache:'no-store'}),
    library: (query:URLSearchParams) => performApiRequest<{items:Array<{id:string;title:string;version:number;project_id:string;created_at?:string;aspect?:string;duration_frames?:number;frame_rate?:{numerator:number;denominator:number};production_style?:import('@/lib/storyCore/contracts/production-style').ProductionStyleId;thumbnail_content_id?:string;thumbnail_content_ids?:string[];artwork_previews?:Array<{contentId:string;directionId:string;directionTitle?:string;shotTitle?:string;kind:'direction'|'shot'}>;direction_count?:number;phase?:string;resume_step?:'story'|'directions'|'storyboard'|'production'|'review';needs_attention?:boolean;playable?:boolean}>;total:number;page:number;limit:number;hasMore:boolean}>('/content/story-director/stories?'+new URLSearchParams({...Object.fromEntries(query),paged:'1'}),{cache:'no-store'}),
    get: (id:string) => performApiRequest<{document:import('@/lib/storyCore/contracts/planning').MasterStoryDraft;contentHash:string;version:number;approval:{approvalId:string;contentHash:string;version:number}|null}>(`/content/story-director/stories/${id}`,{cache:'no-store'}),
    save: (body:unknown) => performApiRequest<{document:import('@/lib/storyCore/contracts/planning').MasterStoryDraft;contentHash:string;version:number}>('/content/story-director/stories/save',{method:'POST',body:JSON.stringify(body)}),
    approve: (id:string,version:number,expectedHash:string) => performApiRequest<{approvalId:string;contentHash:string;version:number}>(`/content/story-director/stories/${id}/approve`,{method:'POST',body:JSON.stringify({version,expectedHash})}),
    quote: (body:import('@/lib/storyCore/contracts/director').StoryDirectorRequest) => performApiRequest<import('@/lib/storyCore/contracts/director').StoryPlanningQuote>('/content/story-director/quote',{method:'POST',body:JSON.stringify(body)}),
    execute: (body:import('@/lib/storyCore/contracts/director').ExecuteStoryDirector) => performApiRequest<{documents:import('@/lib/storyCore/contracts/planning').MasterStoryDraft[];inputProposal?:import('@/lib/storyCore/contracts/planning').StoryCreativeInput;baseInputHash?:string;baseHash:string|null;jobId:string;usageReconciliation:boolean;refinementOutcome?:import('@/lib/storyCore/contracts/director').RefinementOutcome}>('/content/story-director/execute',{method:'POST',body:JSON.stringify(body)}),
    status: (body:{projectId:string;requestId:string;repairTiming?:boolean;observeOnly?:boolean},signal?:AbortSignal) => performApiRequest<{execution?:{phase:string;repairAttemptCount?:number};status:string;canRecoverTiming?:boolean;canRepairRetained?:boolean;recoveryBlockedReason?:string;validationCode?:string;failureCode?:string;result:{documents:import('@/lib/storyCore/contracts/planning').MasterStoryDraft[];inputProposal?:import('@/lib/storyCore/contracts/planning').StoryCreativeInput;baseInputHash?:string;baseHash:string|null;refinementOutcome?:import('@/lib/storyCore/contracts/director').RefinementOutcome;timingAdjustment?:{originalFrames:number;targetFrames:number;changes:Array<{title:string;beforeFrames:number;afterFrames:number}>}}|null;requiresReview:boolean}>('/content/story-director/status',{method:'POST',body:JSON.stringify(body),bypassCircuitBreaker:true,suppressErrorLog:body.observeOnly===true,signal}),
  },
  discardAnimation:async(id:string):Promise<{discarded:true}>=>performApiRequest(`/content/${id}/discard-animation`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirmDiscard:true})}),
  getVideoWorkspaceRequest:async(requestId:string):Promise<ContentDto|null>=>performApiRequest(`/content/video-requests/${encodeURIComponent(requestId)}`,{method:'GET',cache:'no-store'}),
  appendClipProjectSources:async(id:string,body:{requestId:string;expectedDraftHash:string;sourceContentIds:string[]}):Promise<ContentDto>=>
    performApiRequest(`/content/${id}/clip-project-sources`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),
  listClipProjects:async(options:{limit?:number;offset?:number;status?:string;scope?:'footage'}={}):Promise<ContentDto[]>=>{const query=new URLSearchParams({limit:String(options.limit??24),offset:String(options.offset??0)});if(options.status)query.set('status',options.status);if(options.scope)query.set('scope',options.scope);return performApiRequest(`/content/clip-projects?${query}`,{method:'GET',cache:'no-store'});},
  createClipProject: async (body:{requestId:string;sourceContentIds:string[];aspect:ClipOutputAspect;title?:string}):Promise<ContentDto> =>
    performApiRequest('/content/clip-projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),
  getClipStudioCapabilities: async (): Promise<{
    outputFormatsSelectable?:boolean;
    textToVideo: boolean;
    methods: Array<{id: 'ken_burns'|'i2v'; label:string; available:boolean; paid:boolean;
      durations:number[]; aspects:string[]; presets:string[]; unavailableReason?:string;providerId?:string;modelId?:string}>;
  }> => performApiRequest('/content/clip-studio-capabilities', {method:'GET', cache:'no-store'}),
  getEditorCapabilities: async (): Promise<{ canonicalTypography: boolean }> => {
    return performApiRequest<{ canonicalTypography: boolean }>(
      "/content/editor-capabilities",
      { method: "GET", cache: "no-store", bypassCircuitBreaker: true, headers: { "Cache-Control": "no-cache" } },
    );
  },

  requestUploadUrl: async (
    fileName: string,
    mimeType: string,
    fileSize: number,
    /** Measured pixel size, so the stored content carries a real aspect ratio. */
    dimensions?: { width: number; height: number }
  ): Promise<UploadUrlResponseDto> => {
    return performApiRequest<UploadUrlResponseDto>(
      "/content/upload-url",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName, mimeType, fileSize, ...dimensions }),
      }
    );
  },

  /** Journey B helper: request upload URL, binary PUT, then confirm (cleans orphans on failure). */
  uploadFile: async (file: File): Promise<UploadUrlResponseDto> => {
    let meta: UploadUrlResponseDto | undefined;
    // Measured before the request so the aspect ratio is stored with the content;
    // failure here is not worth blocking an upload over.
    const dimensions = await measureImageFile(file).catch(() => undefined);
    try {
      meta = await contentApi.requestUploadUrl(
        file.name,
        file.type || "application/octet-stream",
        file.size,
        dimensions
      );
      await putToUploadUrl(meta.uploadUrl, file, file.type || "application/octet-stream");
    } catch (err) {
      const orphanId = meta?.contentId || meta?.assetId;
      if (orphanId) {
        try {
          await contentApi.deleteContent(orphanId);
        } catch {
          // best-effort orphan cleanup
        }
      }
      throw err;
    }

    try {
      await contentApi.confirmUpload(meta.contentId || meta.assetId);
    } catch {
      // Non-fatal: object may still be usable; confirm also deletes if missing
    }

    return meta;
  },

  confirmUpload: async (id: string): Promise<ContentDto> => {
    return performApiRequest<ContentDto>(`/content/${id}/confirm-upload`, {
      method: "POST",
    });
  },

  createCompose: async (body: {
    sourceContentIds: string[];
    aspect?: "9:16" | "16:9";
    preset?: "teaser" | "reel" | "short" | "long";
    formatLength?: "short" | "long";
    title?: string;
    context?: string;
    ctaGoal?: "follow" | "comment" | "save" | "visit_link" | "watch_full";
    creatorCategory?: string;
    niches?: string[];
    defaultSegmentMs?: number;
  }): Promise<ContentDto> => {
    return performApiRequest<ContentDto>(`/content/compose`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },

  updateComposeSources: async (
    id: string,
    body: {
      sources: Array<{
        contentId: string;
        storageKey?: string;
        label?: string;
        order: number;
        inMs: number;
        outMs: number;
      }>;
      transitions?: Array<{
        afterIndex: number;
        type: string;
        durationMs?: number;
        sfxId?: string;
      }>;
    },
  ): Promise<ContentDto> => {
    return performApiRequest<ContentDto>(`/content/${id}/compose/sources`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },

  analyzeCompose: async (
    id: string,
    body?: {
      brief?: string;
      context?: string;
      ctaGoal?: "follow" | "comment" | "save" | "visit_link" | "watch_full";
      selectedHookId?: string;
    },
  ): Promise<ContentDto> => {
    return performApiRequest<ContentDto>(`/content/${id}/compose/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
  },

  getClipOverlayReferences:async(id:string,layers?:unknown[]):Promise<Array<{id:string;url:string}>>=>performApiRequest(`/content/${id}/clip-edit/overlay-references`,layers?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({layers})}:{method:'GET'}),
  restoreClipCheckpoint: async(id:string,version:number):Promise<ContentDto> => performApiRequest(`/content/${id}/clip-edit/checkpoints/${version}/restore`,{method:'POST'}),
  checkpointClipEdit: async(id:string,expectedUpdatedAt:string):Promise<ContentDto> => performApiRequest(`/content/${id}/clip-edit/checkpoints`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedUpdatedAt})}),
  saveClipEdit: async (
    id: string,
    clipEditSpec: {
      compose?: {enabled:true;editor?:'clip-studio-v3';preset:'teaser'|'reel';aspect:ClipOutputAspect;sources:Array<{instanceId?:string;contentId:string;order:number;inMs:number;outMs:number;label?:string}>;transitions:Array<{afterIndex:number;type:string;durationMs?:number}>};
      inMs: number;
      outMs: number;
      aspect?: string;
      creatorCategory?: string;
      niches?: string[];
      title?: string;
      description?: string;
      bgmTrackId?: string;
      captions?: { topText?: string; bottomText?: string; styleId?: string; fontId?: string; textColor?: string; burnWords?: boolean; topX?: number; topY?: number; bottomX?: number; bottomY?: number };
      hooks?: Array<{ text: string; startMs: number; durationMs: number; styleId?: string }>;
      silence?: { enabled?: boolean; minSilenceMs?: number };
      crop?: { mode?: "face" | "center"; focusX?: number; focusY?: number };
      fxPackId?: string;
      /** Authoritative Coach context (up to 500). Prefer this over polishPrompt. */
      creatorContext?: string;
      polishPrompt?: string;
      voiceVolume?: number;
      bgmVolume?: number;
      masterVolume?: number;
      extras?: Record<string, unknown>;
    },
    expectedDraftHash?:string,
  ): Promise<ContentDto> => {
    return performApiRequest<ContentDto>(`/content/${id}/clip-edit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clipEditSpec,expectedDraftHash }),
    });
  },

  renderClip: async (
    id: string,
    body?: {
      clipEditSpec?: {
        inMs: number;
        outMs: number;
        aspect?: string;
        creatorCategory?: string;
        niches?: string[];
        title?: string;
        description?: string;
        bgmTrackId?: string;
        captions?: { topText?: string; bottomText?: string; styleId?: string; fontId?: string; textColor?: string; burnWords?: boolean; topX?: number; topY?: number; bottomX?: number; bottomY?: number };
        hooks?: Array<{ text: string; startMs: number; durationMs: number; styleId?: string }>;
        silence?: { enabled?: boolean; minSilenceMs?: number };
        crop?: { mode?: "face" | "center"; focusX?: number; focusY?: number };
        fxPackId?: string;
        polishPrompt?: string;
        voiceVolume?: number;
        bgmVolume?: number;
        masterVolume?: number;
        extras?: Record<string, unknown>;
      };
      watermark?: boolean;
      /** Bypass completed-render reuse and force a new FFmpeg burn-in. */
      force?: boolean;
    }
  ): Promise<{
    contentId: string;
    jobId: string;
    status: string;
    renderStatus?: string;
    alreadyInProgress?: boolean;
  }> => {
    return performApiRequest(`/content/${id}/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
  },

  transcribeClip: async (
    id: string
  ): Promise<{ contentId: string; jobId: string; status: string }> => {
    return performApiRequest(`/content/${id}/transcribe`, {
      method: "POST",
    });
  },

  generateClipHooks: async (
    id: string
  ): Promise<{
    contentId: string;
    hooks: Array<{ text: string; startMs: number; durationMs: number; styleId?: string }>;
    provider?: string;
  }> => {
    return performApiRequest(`/content/${id}/clip-hooks`, {
      method: "POST",
    });
  },

  generateClipCopy: async (
    id: string,
    body?: { title?: string; existingHashtags?: string[] },
  ): Promise<{
    contentId: string;
    captions: string[];
    hashtagSets: string[][];
    provider?: string;
  }> => {
    return performApiRequest(`/content/${id}/clip-copy`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
  },

  generateClipTitle: async (
    id: string,
    body?: { title?: string; prompt?: string },
  ): Promise<{ contentId: string; title: string; provider?: string }> => {
    return performApiRequest(`/content/${id}/clip-title`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
  },

  suggestClipTimeline: async (
    id: string,
    body: {
      kind: "highlights" | "smart_trim" | "transitions";
      durationSec: number;
      trimStartSec?: number;
      trimEndSec?: number;
    },
  ): Promise<{
    contentId: string;
    provider?: string;
    highlights?: Array<{ time: number; label: string }>;
    smartTrim?: { start: number; end: number };
    transitions?: Array<{ time: number; type: string; caption?: string; sfx?: string }>;
  }> => {
    return performApiRequest(`/content/${id}/clip-timeline`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  },

  analyzeClipCoach: async (id: string, body: { creatorContext?: string; mode?: CoachMode; durationSec: number; reviewStage?: 'polish' }): Promise<ClipCoachResult> => performApiRequest(`/content/${id}/clip-coach`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), suppressErrorLog: true }),
  applyClipCoach: async (id: string, apply: boolean, captionsReviewed = false, options?: { plan: Pick<ClipCoachResult['editPlan'], 'segments' | 'hookOverlay' | 'captionStyle' | 'duckBgm' | 'contextOverlay' | 'captionEmphasis'>; expectedContext: string; expectedMode: CoachMode; cutTransitions?: Array<{ type: string }>; cutText?: boolean[] }): Promise<ContentDto> => performApiRequest(`/content/${id}/clip-coach/${apply ? 'apply' : 'original'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ captionsReviewed, ...options, ...(options ? { plan: { segments: options.plan.segments, hookOverlay: options.plan.hookOverlay, captionStyle: options.plan.captionStyle, duckBgm: options.plan.duckBgm, contextOverlay: options.plan.contextOverlay, captionEmphasis: options.plan.captionEmphasis }, cutTransitions: options.cutTransitions, cutText: options.cutText } : {}) }) }),

  analyzeSoundDesign: async (
    id: string,
    body: {
      creatorContext?: string;
      mode?: string;
      durationSec: number;
    },
  ): Promise<{
    provider: string;
    recommendation?: {
      summary: string;
      bullets: string[];
      suggestedMode?: string;
      commentaryRecommended?: boolean;
      lightTouchOnly?: boolean;
      commentaryStyle?: string;
    };
    visualEvents?: unknown[];
    soundDesign?: unknown;
  }> =>
    performApiRequest(`/content/${id}/sound-design/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      suppressErrorLog: true,
    }),

  planSoundDesign: async (
    id: string,
    body: {
      creatorContext?: string;
      mode?: string;
      components?: Record<string, boolean>;
      durationSec: number;
      voiceId?: string;
      commentaryStyle?: string;
      commentaryPersona?: string;
    },
  ): Promise<{
    provider: string;
    audioStoryPlan?: {
      foleyEvents?: Array<{ enabled?: boolean }>;
      commentary?: { segments?: unknown[] };
    };
    audioEdl?: unknown[];
    soundDesign?: unknown;
  }> =>
    performApiRequest(`/content/${id}/sound-design/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      suppressErrorLog: true,
    }),

  applySoundDesign: async (
    id: string,
    body: {
      mode?: string;
      components?: Record<string, boolean>;
      audioStoryPlan?: unknown;
      audioEdl?: unknown[];
    },
  ): Promise<{ soundDesign?: unknown }> =>
    performApiRequest(`/content/${id}/sound-design/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  patchSoundDesignEdl: async (
    id: string,
    body: { audioEdl: unknown[]; durationMs: number;expectedDraftHash?:string },
  ): Promise<{ soundDesign?: unknown;clipDraftHash?:string }> =>
    performApiRequest(`/content/${id}/sound-design/edl`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  synthesizeSoundDesign: async (
    id: string,
    body?: {
      segmentIds?: string[];
      durationSec?: number;
      voiceId?: string;
      voiceQuality?: 'standard' | 'premium';
      segmentPatches?: Array<{
        id: string;
        text?: string;
        startMs?: number;
        delivery?: string;
      }>;
    },
  ): Promise<{
    provider: string;
    synthesized: number;
    failed: number;
    audioEdl?: unknown[];
    soundDesign?: unknown;
  }> =>
    performApiRequest(`/content/${id}/sound-design/synthesize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
      suppressErrorLog: true,
    }),

  reimagineSoundDesign: async (
    id: string,
    body: {
      presetId: string;
      durationSec: number;
      creatorContext?: string;
      voiceId?: string;
      commentaryPersona?: string;
    },
  ): Promise<{
    preset?: { id: string; name: string };
    provider?: string;
    audioStoryPlan?: {
      foleyEvents?: Array<{ enabled?: boolean }>;
      commentary?: { segments?: Array<{ text?: string }> };
    };
    audioEdl?: Array<{
      id: string;
      type: string;
      startMs: number;
      endMs?: number;
      gainDb?: number;
      enabled?: boolean;
      metadata?: { text?: string };
    }>;
    soundDesign?: unknown;
    synthesize?: { provider?: string; synthesized?: number; failed?: number };
  }> =>
    performApiRequest(`/content/${id}/sound-design/reimagine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      suppressErrorLog: true,
    }),

  animateAsClip: async (
    id: string,
    body?: {
      mode?: "ken_burns" | "i2v";
      cameraMotion?:import('@/lib/storyCore/contracts/camera-motion').CameraMotionPreset;
      motionPrompt?: string;
      durationSec?: number;
      aspect?: "9:16"|"16:9"|"1:1"|"4:5"|"3:4"|"4:3";
      allowPaidProvider?: boolean;
      requestId?: string;
      expectedSourceVersion?: string;
      expectedProvider?:'vertex'|'xai';
      expectedModel?:string;
    },
  ): Promise<{ contentId: string; status: string; jobId?: string }> => {
    return performApiRequest(`/content/${id}/animate-as-clip`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? { mode: "ken_burns" }),
    });
  },

  retryAnimate: async (
    id: string,
    body?: { sourceContentId?: string; mode?: "ken_burns" | "i2v"; durationSec?: number },
  ): Promise<{ contentId: string; status: string; jobId?: string }> => {
    return performApiRequest(`/content/${id}/retry-animate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
  },

  generateImage: async (
    prompt: string, 
    style = "cinematic", 
    aspectRatio: "1:1" | "16:9" | "9:16" | "4:5" = "1:1", 
    model?: string,
    referenceContentIds?: string[],
    referenceUploadIds?: string[],
    title?: string,
    promptContext?: import("../pages/ImageStudio/lib/imagePromptContext").ImagePromptContext,
  ) => {
    const payload: Record<string, any> = { prompt, style, aspectRatio };
    if (promptContext) payload.promptContext = promptContext;
    if (model && model !== "default") payload.model = model;
    if (referenceContentIds && referenceContentIds.length > 0) payload.referenceContentIds = referenceContentIds;
    if (referenceUploadIds && referenceUploadIds.length > 0) payload.referenceUploadIds = referenceUploadIds;
    const trimmedTitle = title?.trim();
    if (trimmedTitle) payload.title = trimmedTitle;

    return performApiRequest(
      "/content/generate",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
  },

  regenerateImage: async (
    id: string, 
    data: { 
      promptContext?: import("../pages/ImageStudio/lib/imagePromptContext").ImagePromptContext;
      prompt?: string; 
      style?: string; 
      aspectRatio?: string; 
      model?: string; 
      referenceContentIds?: string[]; 
      referenceUploadIds?: string[];
      title?: string;
      /** Hybrid memes only: updated caption slots for the overlay. */
      texts?: Array<{ slot: string; text: string }>;
      /** Hybrid memes: overlay layout to apply on refine (Director layout switch). */
      templateId?: string;
      brandName?: string;
      brandPersonality?: string;
      humorIntensity?: number;
    }
  ): Promise<any> => {
    return performApiRequest(
      `/content/${id}/regenerate`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }
    );
  },

  enhanceImagePrompt: async (context: import("../pages/ImageStudio/lib/imagePromptContext").ImagePromptContext): Promise<{ enhancedPrompt: string; provider: string }> => {
    return performApiRequest("/content/image-prompt/enhance", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(context),
      suppressErrorLog: true,
    });
  },

  editImage: async (
    id: string,
    data:
      | { op: "upscale"; scale?: 1 | 2 }
      | { op: "remove_bg"; backgroundMode?: "transparent" | "solid"; backgroundColor?: string }
      | { op: "adjust"; brightness: number; contrast: number; saturation: number }
      | {
          op: "compose";
          layers: Array<{
            id: string;
            type: "base" | "text";
            visible?: boolean;
            text?: string;
            xPct?: number;
            yPct?: number;
            fontSizePct?: number;
            color?: string;
            strokeColor?: string;
            shadowColor?: string;
            align?: "left" | "center" | "right";
            fontId?: "impact" | "inter" | "montserrat";
            faceId?: string;
            outline?: number;
            shadow?: number;
            letterSpacing?: number;
            lineHeightRatio?: number;
          }>;
        },
  ): Promise<{
    contentId: string;
    cdnUrl?: string;
    thumbnailUrl?: string;
    imageUrl?: string;
    captions?: string[];
    hashtagSets?: string[][];
    watermarked?: boolean;
  }> => {
    return performApiRequest(`/content/${id}/edit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  },

  createMeme: async (dto: CreateMemeRequestDto): Promise<any> => {
    return performApiRequest(
      "/content/meme",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dto),
      }
    );
  },

  getMemeTemplates: async (): Promise<MemeTemplateListResponseDto> => {
    return performApiRequest<MemeTemplateListResponseDto>(
      "/content/meme-templates",
      { method: "GET" }
    );
  },

  suggestMemeCopy: async (
    dto: SuggestMemeCopyRequestDto,
  ): Promise<SuggestMemeCopyResponseDto> => {
    return performApiRequest<SuggestMemeCopyResponseDto>(
      "/content/meme/suggest-copy",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dto),
      },
    );
  },

  recommendMemes: async (
    dto: RecommendMemeRequestDto,
  ): Promise<RecommendMemeResponseDto> => {
    return performApiRequest<RecommendMemeResponseDto>(
      "/content/meme/recommend",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dto),
      },
    );
  },

  createWeekPlan: async (
    dto: CreateWeekPlanRequestDto,
  ): Promise<WeekPlanResponseDto> => {
    return performApiRequest<WeekPlanResponseDto>("/content/meme/week-plans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dto),
    });
  },

  getActiveWeekPlan: async (): Promise<ActiveWeekPlanResponseDto> => {
    return performApiRequest<ActiveWeekPlanResponseDto>(
      "/content/meme/week-plans/active",
      { method: "GET" },
    );
  },

  cancelWeekPlan: async (planId: string): Promise<WeekPlanResponseDto> => {
    return performApiRequest<WeekPlanResponseDto>(
      `/content/meme/week-plans/${encodeURIComponent(planId)}/cancel`,
      { method: "POST" },
    );
  },

  getContentList: async (cursor?: string, limitCount = 20): Promise<{ items: ContentDto[]; nextCursor?: string }> => {
    const safeLimit = Math.min(Math.max(1, limitCount), 100);
    const path = `/content?limit=${safeLimit}` + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : "");
    return performApiRequest(
      path,
      { method: "GET" }
    );
  },

  /** One owned-content page, retaining the server cursor for lazy media pickers. */
  getUserContentPage: async (cursor?: string, limit = 24): Promise<{items:ContentDto[];nextCursor?:string}> => {
    const query=new URLSearchParams({limit:String(Math.min(100,Math.max(1,limit))),_cb:String(Date.now())});
    if(cursor)query.set('cursor',cursor);
    return performApiRequest(`/content/mine?${query}`,{method:'GET',cache:'no-store'});
  },

  getUserContentList: async (
    limitCount = 100,
    cursor?: string,
    options?: { excludeUploads?: boolean; fetchAll?: boolean },
  ): Promise<ContentDto[]> => {
    const pageLimit = Math.min(Math.max(1, limitCount || 100), 100);
    // When filtering uploads client-side, over-fetch so generations still fill the page.
    const fetchTarget = options?.excludeUploads
      ? Math.min(Math.max(limitCount || 100, 200), 400)
      : limitCount || 100;
    const allItems: ContentDto[] = [];
    let currentCursor = cursor;
    let hasMore = true;
    let pageCount = 0;
    const maxPages = options?.fetchAll ? Infinity : Math.ceil(fetchTarget / pageLimit);
    const seenCursors = new Set<string>();
    if (currentCursor) seenCursors.add(currentCursor);

    // Drop any previously persisted mine-list snapshots (upload-only 304 ghosts).
    try {
      safeLocalStorage.keys().forEach((k) => {
        if (k.includes("nx_api_cache_GET_/content/mine")) safeLocalStorage.removeItem(k);
      });
      safeSessionStorage.keys().forEach((k) => {
        if (k.includes("nx_api_cache_GET_/content/mine")) safeSessionStorage.removeItem(k);
      });
    } catch {
      // ignore storage errors
    }

    // Cloud content-service still rejects unknown query keys until redeployed.
    // Probe once per session; fall back to legacy query shape on 400.
    const useExtendedMineQuery = mineListSupportsExtendedQuery !== false;

    while (hasMore && pageCount < maxPages) {
      pageCount++;
      const buildUrl = (extended: boolean) => {
        const params = new URLSearchParams();
        params.set("limit", String(pageLimit));
        if (currentCursor) params.set("cursor", currentCursor);
        if (extended) {
          if (options?.excludeUploads) params.set("excludeUploads", "true");
          params.set("_cb", String(Date.now() + pageCount));
        }
        return `/content/mine?${params.toString()}`;
      };

      const requestOpts = {
        method: "GET" as const,
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
        },
      };

      let res: any;
      try {
        res = await performApiRequest<any>(
          buildUrl(useExtendedMineQuery),
          requestOpts,
        );
        if (mineListSupportsExtendedQuery === null && useExtendedMineQuery) {
          mineListSupportsExtendedQuery = true;
        }
      } catch (err: any) {
        const status = err?.statusCode || err?.status;
        if (useExtendedMineQuery && status === 400) {
          mineListSupportsExtendedQuery = false;
          res = await performApiRequest<any>(buildUrl(false), requestOpts);
        } else {
          throw err;
        }
      }

      let items: ContentDto[] = [];
      let nextCursor: string | undefined = undefined;

      if (Array.isArray(res)) {
        items = res;
      } else if (res && typeof res === "object") {
        if (Array.isArray(res.items)) items = res.items;
        else if (Array.isArray(res.data)) items = res.data;
        nextCursor = res.nextCursor || res.cursor;
      }

      allItems.push(...items);

      if (nextCursor && items.length > 0 && (options?.fetchAll || allItems.length < fetchTarget)) {
        if (seenCursors.has(nextCursor)) {
          throw new Error("Content pagination returned a repeated cursor. Please reload and try again.");
        }
        seenCursors.add(nextCursor);
        currentCursor = nextCursor;
      } else {
        hasMore = false;
      }
    }

    const filtered = options?.excludeUploads
      ? allItems.filter((item) => !isSourceUpload(item))
      : allItems;

    const uniqueItems = [...new Map(filtered.map(item => [item.id, item])).values()];
    return options?.fetchAll ? uniqueItems : filtered.slice(0, limitCount || 100);
  },

  getContentById: async (
    id: string,
    options?: { suppressErrorLog?: boolean; cacheBust?: boolean },
  ): Promise<ContentDto> => {
    const qs = options?.cacheBust ? `?_=${Date.now()}` : "";
    return performApiRequest(`/content/${id}${qs}`, {
      method: "GET",
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate",
        Pragma: "no-cache",
      },
      suppressErrorLog: options?.suppressErrorLog,
    });
  },

  getUserContentById: async (
    id: string,
    options?: { suppressErrorLog?: boolean; cacheBust?: boolean },
  ): Promise<ContentDto> => {
    const qs = options?.cacheBust ? `?_=${Date.now()}` : "";
    return performApiRequest(`/content/mine/${id}${qs}`, {
      method: "GET",
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate",
        Pragma: "no-cache",
      },
      suppressErrorLog: options?.suppressErrorLog,
    });
  },

  /**
   * Dashboard Workflow Intelligence — AI-ranked actionable next steps per asset.
   */
  getWorkflowIntelligence: async (input?: {
    niches?: string[];
    creatorCategory?: string;
    language?: string;
    limit?: number;
    weekGoals?: Array<{
      day?: string;
      contentType?: string;
      theme?: string;
      title?: string;
      hook?: string;
      path?: string;
      isToday?: boolean;
      status?: "pending" | "done";
    }>;
  }): Promise<{
    suggestions: Array<{
      id: string;
      contentId: string;
      contentType: "image" | "meme" | "clip";
      title: string;
      thumbnailUrl?: string;
      action:
        | "animate_i2v"
        | "animate_ken_burns"
        | "generate_hooks"
        | "meme_ideas"
        | "polish_render"
        | "go_live"
        | "open_studio"
        | "story_engine";
      headline: string;
      reason: string;
      priority: number;
      ctaLabel: string;
      href: string;
      memeIdea?: string;
    }>;
    provider: string;
    generatedAt: string;
    evaluatedCount: number;
    cacheHits?: number;
    staleCount?: number;
  }> => {
    const params = new URLSearchParams();
    if (input?.niches?.length) params.set("niches", input.niches.join(","));
    if (input?.creatorCategory) params.set("creatorCategory", input.creatorCategory);
    if (input?.language) params.set("language", input.language);
    if (input?.limit) params.set("limit", String(input.limit));
    if (input?.weekGoals?.length) {
      params.set("weekGoals", JSON.stringify(input.weekGoals));
    }
    const qs = params.toString();
    return performApiRequest(
      `/content/intelligence/workflows${qs ? `?${qs}` : ""}`,
      { method: "GET" },
    );
  },

  /**
   * Draft/upload items are only on GET /content/mine/:id.
   * Published items are on GET /content/:id. Prefer mine for studio editors.
   */
  getOwnedContentById: async (
    id: string,
    options?: { suppressErrorLog?: boolean; cacheBust?: boolean },
  ): Promise<ContentDto> => {
    try {
      return await contentApi.getUserContentById(id, {
        ...options,
        suppressErrorLog: true,
      });
    } catch {
      return contentApi.getContentById(id, options);
    }
  },

  editContent: async (id: string, data: { title?: string; description?: string }): Promise<ContentDto> => {
    return performApiRequest(
      `/content/${id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }
    );
  },

  retryGeneration: async (id: string): Promise<any> => {
    return performApiRequest(
      `/content/${id}/retry-generation`,
      { method: "POST" }
    );
  },

  publish: async (id: string, data?: { title?: string; caption?: string; hashtags?: string[]; description?: string; thumbnailUrl?: string; imageUrl?: string; mediaUrl?: string; socialPlatforms?: SocialPlatform[] }) => {
    // Whitelist only allowed properties for NestJS PublishContentDto
    const payload: Record<string, any> = {};
    if (data) {
      if (data.title) payload.title = data.title;
      if (data.caption) payload.caption = data.caption;
      if (data.hashtags && Array.isArray(data.hashtags) && data.hashtags.length > 0) payload.hashtags = data.hashtags;
      if (data.description) payload.description = data.description;
      if (data.socialPlatforms && data.socialPlatforms.length > 0) payload.socialPlatforms = data.socialPlatforms;
    }

    return performApiRequest(
      `/content/${id}/publish`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: Object.keys(payload).length > 0 ? JSON.stringify(payload) : undefined,
      }
    );
  },

  deleteContent: async (id: string): Promise<void> => {
    return performApiRequest<void>(
      `/content/${id}`,
      { method: "DELETE" }
    );
  },

  createContent: async (data: any): Promise<any> => {
    return performApiRequest(
      "/content",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }
    );
  },

  // Internal callbacks testing API pipeline
  moderationCallback: async (id: string, jobId: string, approved: boolean, flags?: string[]): Promise<void> => {
    return performApiRequest<void>(
      `/internal/content/${id}/callbacks/moderation`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, approved, flags })
      }
    );
  },

  generationCallback: async (id: string, jobId: string, storageKey: string, thumbnailUrl?: string): Promise<void> => {
    return performApiRequest<void>(
      `/internal/content/${id}/callbacks/generation`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, storageKey, thumbnailUrl })
      }
    );
  },

  generationFailedCallback: async (id: string, jobId: string, reason: string, retryable?: boolean): Promise<void> => {
    return performApiRequest<void>(
      `/internal/content/${id}/callbacks/generation-failed`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, reason, retryable })
      }
    );
  },

  transcriptionCallback: async (id: string, jobId: string, transcript: string, language?: string): Promise<void> => {
    return performApiRequest<void>(
      `/internal/content/${id}/callbacks/transcription`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, transcript, language })
      }
    );
  },

  getInternalContentById: async (id: string): Promise<ContentDto> => {
    return performApiRequest<ContentDto>(
      `/internal/content/${id}`,
      { method: "GET" }
    );
  }
};

// ==========================================
// 3. FEED SERVICE MODULE
// ==========================================

export interface CommentDto {
  id: string;
  userId: string;
  contentId: string;
  body: string;
  createdAt: string;
}

export interface FeedUserProfileDto {
  userId: string;
  followerCount: number;
  followingCount: number;
  isFollowing?: boolean;
}

/** @deprecated Use FeedUserProfileDto */
export type UserProfileDto = FeedUserProfileDto;

function normalizeFeedList(res: any): FeedListResponseDto {
  if (Array.isArray(res)) {
    return { items: res };
  }
  if (res && typeof res === "object") {
    const items = Array.isArray(res.items)
      ? res.items
      : Array.isArray(res.data)
        ? res.data
        : [];
    return {
      items,
      nextCursor: res.nextCursor || res.cursor || undefined,
    };
  }
  return { items: [] };
}

export const feedApi = {
  /** Explore / WES — Live+verified social posts. Returns `{ items, nextCursor }`. */
  getTrendingFeed: async (cursor?: string, limitCount = 20): Promise<FeedListResponseDto> => {
    const safeLimit = Math.min(Math.max(1, limitCount), 50);
    const path =
      `/feed/trending?limit=${safeLimit}` +
      (cursor ? `&cursor=${encodeURIComponent(cursor)}` : "");
    const res = await performApiRequest<any>(path, { method: "GET" });
    return normalizeFeedList(res);
  },

  /** @deprecated Prefer getTrendingFeed — same endpoint, normalized shape */
  fetchTrendingTimeline: async (cursor?: string, limitCount = 20): Promise<FeedListResponseDto> => {
    return feedApi.getTrendingFeed(cursor, limitCount);
  },

  fetchPersonalFeed: async (cursor?: string, limitCount = 20): Promise<FeedListResponseDto> => {
    const safeLimit = Math.min(Math.max(1, limitCount), 50);
    const res = await performApiRequest<any>(
      `/feed?limit=${safeLimit}` + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""),
      { method: "GET" }
    );
    return normalizeFeedList(res);
  },

  getFeedItemById: async (id: string, options?: { suppressErrorLog?: boolean }): Promise<FeedItemDto> => {
    return performApiRequest<FeedItemDto>(
      `/feed/${id}`,
      { method: "GET", ...options }
    );
  },

  /**
   * @deprecated Legacy in-app like — not product engagement.
   * SPA must render `platformStats` only. Kept for compatibility / admin tooling.
   */
  likeContent: async (contentId: string) => {
    return performApiRequest(
      `/content/${contentId}/like`,
      { method: "POST" }
    );
  },

  addComment: async (contentId: string, body: string): Promise<CommentDto> => {
    return performApiRequest<CommentDto>(
      `/content/${contentId}/comment`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      }
    );
  },

  getCommentsList: async (contentId: string, cursor?: string, limitCount = 20): Promise<{ items: CommentDto[]; nextCursor?: string }> => {
    return performApiRequest<{ items: CommentDto[]; nextCursor?: string }>(
      `/content/${contentId}/comments?limit=${limitCount}` + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""),
      { method: "GET" }
    );
  },

  followUser: async (targetUserId: string): Promise<{ userId: string; following: boolean; followerCount: number }> => {
    return performApiRequest<{ userId: string; following: boolean; followerCount: number }>(
      `/feed/users/${targetUserId}/follow`,
      { method: "POST" }
    );
  },

  unfollowUser: async (targetUserId: string): Promise<void> => {
    return performApiRequest<void>(
      `/feed/users/${targetUserId}/follow`,
      { method: "DELETE" }
    );
  },

  getFeedUserProfile: async (userId: string): Promise<FeedUserProfileDto> => {
    return performApiRequest<FeedUserProfileDto>(
      `/feed/users/${userId}/profile`,
      { method: "GET" }
    );
  },

  /** @deprecated Prefer getFeedUserProfile */
  getUserProfile: async (userId: string): Promise<FeedUserProfileDto> => {
    return feedApi.getFeedUserProfile(userId);
  },

  internalProjections: async (dto: any): Promise<{ contentId: string }> => {
    return performApiRequest<{ contentId: string }>(
      "/internal/feed/projections",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dto)
      }
    );
  }
};

// ==========================================
// 3b. SOCIAL PERFORMANCE HUB
// ==========================================

export type SocialPlatform = "youtube" | "instagram" | "tiktok" | "facebook";

export type SocialAccountDto = {
  platform: SocialPlatform;
  displayName?: string | null;
  externalAccountId?: string | null;
  status?: string;
  connectedAt?: string;
  avatarUrl?: string | null;
  accountType?: string | null;
  username?: string | null;
  pageName?: string | null;
  login?: "instagram" | "facebook" | null;
};

let socialAccountsInFlight:{token:string;promise:Promise<SocialAccountDto[]>}|undefined;

export const socialApi = {
  listAccounts: async (): Promise<SocialAccountDto[]> => {
    const token=getAccessToken()||'';
    if(socialAccountsInFlight?.token===token)return socialAccountsInFlight.promise;
    const promise=performApiRequest<{items?:SocialAccountDto[]}|SocialAccountDto[]>('/social/accounts',{method:'GET'})
      .then(res=>Array.isArray(res)?res:res?.items??[])
      .finally(()=>{if(socialAccountsInFlight?.promise===promise)socialAccountsInFlight=undefined;});
    socialAccountsInFlight={token,promise};return promise;
  },

  connectAccount: async (platform: SocialPlatform, body?: Record<string, unknown>): Promise<any> => {
    return performApiRequest(`/social/accounts/${platform}/connect`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
  },

  disconnectAccount: async (platform: SocialPlatform): Promise<void> => {
    return performApiRequest<void>(`/social/accounts/${platform}`, { method: "DELETE" });
  },

  getDistributions: async (contentId: string): Promise<any> => {
    return performApiRequest(`/social/content/${contentId}/distributions`, { method: "GET" });
  },

  listLiveMetrics: async (): Promise<{
    items: Array<{
      contentId: string;
      platform: string;
      status: string;
      externalUrl?: string;
      scheduledAt?: string;
      createdAt?: string;
      updatedAt?: string;
      metrics?: {
        views?: number;
        likes?: number;
        comments?: number;
        shares?: number;
        reach?: number;
        saves?: number;
        followersOrSubscribers?: number;
      };
      lastSyncedAt?: string;
    }>;
  }> => {
    return performApiRequest("/social/metrics", { method: "GET" });
  },

  linkExternalPost: async (contentId: string, body: Record<string, unknown>): Promise<any> => {
    return performApiRequest(`/social/content/${contentId}/link`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },

  publishNow: async (contentId: string, body?: Record<string, unknown>): Promise<any> => {
    return performApiRequest(`/social/content/${contentId}/publish-now`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
  },

  schedule: async (contentId: string, body: Record<string, unknown>): Promise<any> => {
    return performApiRequest(`/social/content/${contentId}/schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },

  checkEligibility: async (contentId: string, body?: Record<string, unknown>): Promise<any> => {
    return performApiRequest(`/social/content/${contentId}/eligibility`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
  },
};

// ==========================================
// 4. ANALYTICS SERVICE MODULE
// ==========================================

export interface DashboardMetricsDto {
  views: number;
  likes: number;
  comments: number;
  followers: number;
  reach: number;
  shares?: number;
  saves?: number;
}

export interface AnalyticsTimeseriesPointDto {
  date: string;
  views: number;
  likes: number;
  comments: number;
  followers: number;
  reach: number;
  shares: number;
  saves: number;
}

export interface ContentAnalyticsMetricDto {
  contentId: string;
  views: number;
  likes: number;
  comments: number;
  followers: number;
  reach: number;
  shares: number;
  saves: number;
}

export interface WeeklyReportDto {
  reportId: string;
  userId: string;
  periodStart: string;
  periodEnd: string;
  views: number;
  likes: number;
  comments: number;
  followers: number;
  growthRate: number;
}

export const analyticsApi = {
  fetchSummaryMetrics: async (days?: number): Promise<DashboardMetricsDto> => {
    const qs = days ? `?days=${days}` : "";
    return performApiRequest<DashboardMetricsDto>(
      `/analytics/metrics${qs}`,
      { method: "GET" }
    );
  },

  fetchTimeseries: async (days?: number): Promise<{ points: AnalyticsTimeseriesPointDto[] }> => {
    const qs = days ? `?days=${days}` : "";
    return performApiRequest<{ points: AnalyticsTimeseriesPointDto[] }>(
      `/analytics/timeseries${qs}`,
      { method: "GET" }
    );
  },

  fetchContentMetrics: async (days?: number): Promise<{ items: ContentAnalyticsMetricDto[] }> => {
    const qs = days ? `?days=${days}` : "";
    return performApiRequest<{ items: ContentAnalyticsMetricDto[] }>(
      `/analytics/content${qs}`,
      { method: "GET" }
    );
  },

  ingestEvent: async (eventType: string, contentId: string) => {
    return performApiRequest(
      "/analytics/events",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventType,
          contentId,
          occurredAt: new Date().toISOString(),
        }),
      }
    );
  },

  fetchLatestWeeklyReport: async (): Promise<WeeklyReportDto> => {
    return performApiRequest<WeeklyReportDto>(
      "/analytics/report/latest",
      { method: "GET" }
    );
  },

  internalIngestEvent: async (eventType: string, contentId: string, userId?: string): Promise<{ eventId: string; status: string }> => {
    return performApiRequest<{ eventId: string; status: string }>(
      "/internal/events",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventType, contentId, userId, occurredAt: new Date().toISOString() })
      }
    );
  }
};

// ==========================================
// 5. NOTIFICATION SERVICE MODULE
// ==========================================

export interface NotificationDto {
  id: string;
  userId?: string;
  /** Legacy / display-friendly fields (may be absent from API) */
  title?: string;
  body?: string;
  read?: boolean;
  /** Actual notification-service shape */
  eventName?: string;
  payload?: Record<string, unknown>;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationPreferencesDto {
  pushEnabled: boolean;
  inAppEnabled: boolean;
  eventPreferences: {
    [key: string]: boolean;
  };
}

export const notificationApi = {
  registerToken: async (token: string, platform = "web"): Promise<void> => {
    return performApiRequest<void>(
      "/notifications/register-token",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, platform })
      }
    );
  },

  getNotifications: async (cursor?: string, limitCount = 20): Promise<{ items: NotificationDto[]; nextCursor?: string }> => {
    return performApiRequest<{ items: NotificationDto[]; nextCursor?: string }>(
      `/notifications?limit=${limitCount}` + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""),
      { method: "GET" }
    );
  },

  getPreferences: async (): Promise<NotificationPreferencesDto> => {
    return performApiRequest<NotificationPreferencesDto>(
      "/notifications/preferences",
      { method: "GET" }
    );
  },

  updatePreferences: async (prefs: Partial<NotificationPreferencesDto>): Promise<NotificationPreferencesDto> => {
    return performApiRequest<NotificationPreferencesDto>(
      "/notifications/preferences",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs)
      }
    );
  },

  markAsRead: async (id: string): Promise<NotificationDto> => {
    return performApiRequest<NotificationDto>(
      `/notifications/${id}/read`,
      { method: "PATCH" }
    );
  },

  internalEmit: async (userId: string, eventName: string, payload: any): Promise<void> => {
    return performApiRequest<void>(
      "/internal/emit",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, eventName, payload })
      }
    );
  }
};

// ==========================================
// 6. CREATOR COACH & ONBOARDING SERVICE MODULE
// ==========================================

export interface CoachQuestionResponse {
  message: string;
  question: number; // 0 = category picker, 1-5 = question index
  category?: string | null;
  chips: string[];
  chipLabels?: string[];
  multiSelect: boolean;
  totalQuestions?: number;
  answeredCount?: number;
  status?: "category" | "not_started" | "in_progress" | "ready_for_plan" | "completed";
}

/** GET /coach/onboarding/status — wrapper; current prompt is in `question`. */
export interface CoachStatusResponse {
  status: "not_started" | "category" | "in_progress" | "ready_for_plan" | "completed";
  category: string | null;
  nextQuestion: number;
  answeredCount: number;
  totalQuestions: number;
  answers: Record<string, string | string[]>;
  categories: Array<{ id: string; label: string }>;
  question: CoachQuestionResponse | null;
}

export interface CoachPlanResponse {
  message: string;
  category: string;
  categoryLabel?: string;
  niches?: string[];
  onboardingCompleted: boolean;
  /** False when identity persist failed; SPA should keep niches from this response. */
  persisted?: boolean;
  plan: {
    introMessage: string;
    days: Array<{
      day: string;
      icon: string;
      contentType: string;
      theme: string;
      title?: string;
      hook?: string;
    }>;
    recommendedHashtags: string[];
    workspaceTheme: {
      primaryColor: string;
      motivationalQuote: string;
    };
    customSystemPromptSuggestion?: string;
    category?: string;
    categoryLabel?: string;
    niches?: string[];
  };
}

export const coachApi = {
  start: async (category?: string, reset = false): Promise<CoachQuestionResponse> => {
    return performApiRequest<CoachQuestionResponse>(
      "/coach/onboarding/start",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, reset })
      }
    );
  },

  getStatus: async (): Promise<CoachStatusResponse> => {
    return performApiRequest<CoachStatusResponse>(
      "/coach/onboarding/status",
      { method: "GET" }
    );
  },

  answer: async (question: number, answer: string | string[]): Promise<CoachQuestionResponse> => {
    return performApiRequest<CoachQuestionResponse>(
      "/coach/onboarding/answer",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, answer })
      }
    );
  },

  generatePlan: async (): Promise<CoachPlanResponse> => {
    return performApiRequest<CoachPlanResponse>(
      "/coach/onboarding/generate-plan",
      { method: "POST" }
    );
  },

  getStrategyTip: async (input: {
    drafts?: number;
    published?: number;
    live?: number;
    scheduled?: number;
    niches?: string[];
    creatorCategory?: string;
    hasWeekPlan?: boolean;
    connectedSocials?: string[];
    language?: string;
  }): Promise<{ tip: string; provider: string; generatedAt: string }> => {
    return performApiRequest(
      "/coach/strategy-tip",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      },
    );
  },

  getChats: async (): Promise<any[]> => {
    return performApiRequest<any[]>(
      "/coach/chats",
      { method: "GET" }
    );
  },

  createChat: async (title: string): Promise<any> => {
    return performApiRequest(
      "/coach/chats",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title })
      }
    );
  },

  getChatById: async (id: string): Promise<any> => {
    return performApiRequest(
      `/coach/chats/${id}`,
      { method: "GET" }
    );
  },

  sendMessage: async (chatId: string, message: string): Promise<any> => {
    return performApiRequest(
      `/coach/chats/${chatId}/messages`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message })
      }
    );
  },

  deleteChat: async (id: string): Promise<void> => {
    return performApiRequest<void>(
      `/coach/chats/${id}`,
      { method: "DELETE" }
    );
  }
};

/** Brand Kit (Phase 1) — JWT-owned kits for Ad Studio. */
export const brandApi = {
  listKits: async (): Promise<{ items: any[] }> =>
    performApiRequest("/brands", { method: "GET" }),
  getKit: async (id: string): Promise<any> =>
    performApiRequest(`/brands/${id}`, { method: "GET" }),
  createKit: async (body: {
    name: string;
    description?: string;
    guidelines?: string;
    voice?: Record<string, unknown>;
  }): Promise<any> =>
    performApiRequest("/brands", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  updateKit: async (id: string, body: Record<string, unknown>): Promise<any> =>
    performApiRequest(`/brands/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  creativeContext: async (id:string,scope:"ad-studio"|"image-studio"|"ad-animation"):Promise<{brandKitId:string;brandKitVersion:number;scope:string;characters:Array<Omit<import("../pages/BrandKits/lib/brandKitTypes").BrandCharacterProfile,"permissions"|"status">>}> =>
    performApiRequest(`/brands/${id}/creative-context?scope=${encodeURIComponent(scope)}`,{method:"GET"}),
  listVersions: async (id: string): Promise<{ items: Array<{ id: string; version: number; changeSummary: string | null; createdAt: string }> }> =>
    performApiRequest(`/brands/${id}/versions`, { method: "GET" }),
  createVersion: async (id: string, changeSummary: string): Promise<unknown> =>
    performApiRequest(`/brands/${id}/versions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ changeSummary }) }),
  deleteKit: async (id: string): Promise<void> =>
    performApiRequest(`/brands/${id}`, { method: "DELETE" }),
  replaceColors: async (
    id: string,
    colors: Array<{ role: string; hex: string; name?: string; sortOrder?: number }>,
  ): Promise<any> =>
    performApiRequest(`/brands/${id}/colors`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ colors }),
    }),
  replaceTypography: async (
    id: string,
    typography: Array<{
      role: string;
      family: string;
      weight?: string;
      style?: string;
      sortOrder?: number;
    }>,
  ): Promise<any> =>
    performApiRequest(`/brands/${id}/typography`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ typography }),
    }),
  updateGuidelines: async (id: string, guidelines: string): Promise<any> =>
    performApiRequest(`/brands/${id}/guidelines`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ guidelines }),
    }),
  requestAssetUploadUrl: async (
    id: string,
    body: {
      role: string;
      fileName: string;
      mimeType: string;
      fileSize: number;
      label?: string;
      description?: string;
      usageGuidance?: string;
    },
  ): Promise<{ uploadUrl: string; assetId: string; storageKey: string; expiresIn: number }> =>
    performApiRequest(`/brands/${id}/assets/upload-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  confirmAsset: async (id: string, assetId: string): Promise<any> =>
    performApiRequest(`/brands/${id}/assets/${assetId}/confirm`, {
      method: "POST",
    }),
  updateAsset: async (
    id: string,
    assetId: string,
    body: {
      label?: string | null;
      description?: string | null;
      usageGuidance?: string | null;
    },
  ): Promise<any> =>
    performApiRequest(`/brands/${id}/assets/${assetId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  deleteAsset: async (id: string, assetId: string): Promise<any> =>
    performApiRequest(`/brands/${id}/assets/${assetId}`, {
      method: "DELETE",
    }),
};

/** Static Ad Studio (Phase 3) */
export const adStudioApi = {
  listProjects: async (): Promise<{ items: any[] }> =>
    performApiRequest("/ad-studio/projects", { method: "GET" }),
  createProject: async (body: Record<string, unknown>): Promise<any> =>
    performApiRequest("/ad-studio/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  getProject: async (id: string): Promise<any> =>
    performApiRequest(`/ad-studio/projects/${id}`, { method: "GET" }),
  updateProject: async (id: string, body: Record<string, unknown>): Promise<any> =>
    performApiRequest(`/ad-studio/projects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  deleteProject: async (id: string): Promise<void> =>
    performApiRequest(`/ad-studio/projects/${id}`, { method: "DELETE" }),
  listCreatives: async (projectId: string): Promise<{ items: any[] }> =>
    performApiRequest(`/ad-studio/projects/${projectId}/creatives`, { method: "GET" }),
  createCreative: async (
    projectId: string,
    body: {
      name: string;
      sceneGraph?: Record<string, unknown>;
      conceptSnapshot?: Record<string, unknown>;
    },
  ): Promise<any> =>
    performApiRequest(`/ad-studio/projects/${projectId}/creatives`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  createFromTemplate: async (
    projectId: string,
    body: {
      templateId: string;
      format?: string;
      name?: string;
      primaryHeadline?: string;
      supportingCopy?: string;
      cta?: string;
    },
  ): Promise<any> =>
    performApiRequest(`/ad-studio/projects/${projectId}/creatives/from-template`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  getCreative: async (id: string): Promise<any> =>
    performApiRequest(`/ad-studio/creatives/${id}`, { method: "GET" }),
  updateCreative: async (id: string, body: Record<string, unknown>): Promise<any> =>
    performApiRequest(`/ad-studio/creatives/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  deleteCreative: async (id: string): Promise<void> =>
    performApiRequest(`/ad-studio/creatives/${id}`, { method: "DELETE" }),
  listConcepts: async (projectId: string): Promise<any> =>
    performApiRequest(`/ad-studio/projects/${projectId}/concepts`, { method: "GET" }),
  generateConcepts: async (
    projectId: string,
    body: Record<string, unknown> = {},
  ): Promise<any> =>
    performApiRequest(`/ad-studio/projects/${projectId}/concepts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  createFromConcept: async (
    projectId: string,
    body: { conceptId: string; name?: string },
  ): Promise<any> =>
    performApiRequest(`/ad-studio/projects/${projectId}/creatives/from-concept`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  generateImage: async (
    projectId: string,
    body: Record<string, unknown> = {},
  ): Promise<any> =>
    performApiRequest(`/ad-studio/projects/${projectId}/generate-image`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  createVariations: async (
    creativeId: string,
    body: Record<string, unknown> = {},
  ): Promise<{ items: any[] }> =>
    performApiRequest(`/ad-studio/creatives/${creativeId}/variations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  listCreativeVersions: async (
    creativeId: string,
  ): Promise<{ items: Array<{ id: string; version: number; changeSummary?: string | null; createdAt: string }> }> =>
    performApiRequest(`/ad-studio/creatives/${creativeId}/versions`, {
      method: "GET",
    }),
  restoreCreativeVersion: async (
    creativeId: string,
    version: number,
    expectedVersion?: number,
  ): Promise<any> =>
    performApiRequest(`/ad-studio/creatives/${creativeId}/restore`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version, expectedVersion }),
    }),
  renderCreative: async (
    creativeId: string,
    body: Record<string, unknown> = {},
  ): Promise<any> =>
    performApiRequest(`/ad-studio/creatives/${creativeId}/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  exportCreative: async (
    creativeId: string,
    body: Record<string, unknown> = {},
  ): Promise<any> =>
    performApiRequest(`/ad-studio/creatives/${creativeId}/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  getRenderJob: async (jobId: string): Promise<any> =>
    performApiRequest(`/ad-studio/render-jobs/${jobId}`, { method: "GET" }),
  listExports: async (creativeId: string): Promise<{ items: any[] }> =>
    performApiRequest(`/ad-studio/creatives/${creativeId}/exports`, {
      method: "GET",
    }),
  downloadRenderJobUrl: (jobId: string): string =>
    `/ad-studio/render-jobs/${jobId}/download`,

  /** Animated Ad Studio (Phase 4A APIs / 4B UI) — gated by VITE_AD_STUDIO_ANIMATED */
  listMotionPresets: async (): Promise<{ items: any[] }> => {
    requireAdStudioAnimatedEnabled();
    return performApiRequest("/ad-studio/motion-presets", { method: "GET" });
  },
  animateCreative: async (
    staticCreativeId: string,
    body: Record<string, unknown> = {},
  ): Promise<any> => {
    requireAdStudioAnimatedEnabled();
    return performApiRequest(`/ad-studio/creatives/${staticCreativeId}/animate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },
  getAnimatedAudioReferences: async (id: string): Promise<{version:number;items:Array<{id:string;url:string}>}> => {
    requireAdStudioAnimatedEnabled();
    return performApiRequest(`/ad-studio/animated/${id}/audio-references`, {method:'GET'});
  },
  getAnimated: async (id: string): Promise<any> => {
    requireAdStudioAnimatedEnabled();
    return performApiRequest(`/ad-studio/animated/${id}`, { method: "GET" });
  },
  updateAnimated: async (id: string, body: Record<string, unknown>): Promise<any> => {
    requireAdStudioAnimatedEnabled();
    return performApiRequest(`/ad-studio/animated/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },
  listAnimatedVersions: async (id: string): Promise<{ items: any[] }> => {
    requireAdStudioAnimatedEnabled();
    return performApiRequest(`/ad-studio/animated/${id}/versions`, { method: "GET" });
  },
  restoreAnimatedVersion: async (
    id: string,
    body: { version: number; expectedVersion?: number },
  ): Promise<any> => {
    requireAdStudioAnimatedEnabled();
    return performApiRequest(`/ad-studio/animated/${id}/restore`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },
  applyMotionPreset: async (
    id: string,
    body: { presetId: string; durationMs?: number; expectedVersion?: number },
  ): Promise<any> => {
    requireAdStudioAnimatedEnabled();
    return performApiRequest(`/ad-studio/animated/${id}/apply-preset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },

  /** Animated MP4 export (Phase 4C-B) */
  createAnimatedExport: async (
    animatedId: string,
    body: {
      quality?: "draft" | "standard" | "high";
      idempotencyKey?: string;
      motionVersion?: number;
      format?: "mp4";
      audioPolicy?: "omit" | "graph_tracks" | "silent_placeholder";
      missingAssetPolicy?: "fail" | "skip_layer";
    } = {},
  ): Promise<any> => {
    requireAdStudioAnimatedEnabled();
    return performApiRequest(`/ad-studio/animated/${animatedId}/exports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },
  listAnimatedExports: async (animatedId: string): Promise<{ items: any[] }> => {
    requireAdStudioAnimatedEnabled();
    return performApiRequest(`/ad-studio/animated/${animatedId}/exports`, {
      method: "GET",
    });
  },
  getAnimatedExport: async (
    animatedId: string,
    exportId: string,
  ): Promise<any> => {
    requireAdStudioAnimatedEnabled();
    return performApiRequest(
      `/ad-studio/animated/${animatedId}/exports/${exportId}`,
      { method: "GET" },
    );
  },
  animatedExportDownloadPath: (exportId: string): string =>
    `/ad-studio/animated-exports/${exportId}/download`,
  downloadAnimatedExport: async (
    exportId: string,
    fileName = "animated-ad.mp4",
  ): Promise<void> => {
    requireAdStudioAnimatedEnabled();
    const { buildGatewayProxyUrl } = await import("../lib/authenticatedMediaUrl");
    const { getAccessToken } = await import("./auth/authService");
    const url = buildGatewayProxyUrl(
      `/ad-studio/animated-exports/${exportId}/download`,
    );
    const token = getAccessToken();
    // Same-origin gateway-proxy requires X-Target-Gateway-Url (matches ExportPanel
    // still downloads and axios interceptors) — without it Node defaults to Cloud Run.
    const res = await fetch(url, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "X-Target-Gateway-Url": resolveBaseGatewayUrl(),
      },
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        throw new Error("Session expired or access denied. Sign in again and retry.");
      }
      throw new Error(`Download failed (${res.status})`);
    }
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    try {
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = fileName;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  },
};

/** Editable brand template lifecycle; backend gate and ownership checks remain authoritative. */
export const brandTemplateApi = {
 galleryPage: (kit: string, offset: number, search: string, archived: boolean): Promise<{
   items: import('../pages/BrandKits/templates/brandTemplateModel').BrandTemplate[];
   drafts: import('../pages/BrandKits/templates/templateDeletion').DeletableTemplateDraft[];
   nextOffset: number | null;
 }> => performApiRequest(`/brands/${encodeURIComponent(kit)}/templates/gallery?${new URLSearchParams({
   offset: String(offset), search, archived: String(archived),
 })}`, { method: 'GET' }),
 bulkDelete:(kit:string,items:import('../pages/BrandKits/templates/templateDeletion').TemplateDeleteItem[]):Promise<{items:import('../pages/BrandKits/templates/templateDeletion').TemplateDeleteResult[]}>=>performApiRequest('/brands/'+encodeURIComponent(kit)+'/templates/bulk-delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items})}),
 discardDraft:(kit:string,id:string):Promise<void>=>performApiRequest('/brands/'+encodeURIComponent(kit)+'/templates/drafts/'+encodeURIComponent(id),{method:'DELETE'}),
 listDrafts:(kit:string):Promise<{items:import('../pages/AdStudio/lib/projectWorkspace').WorkspaceCreative[]}>=>performApiRequest('/brands/'+encodeURIComponent(kit)+'/templates/drafts',{method:'GET'}),
 getDraft:(kit:string,id:string):Promise<import('../pages/AdStudio/lib/projectWorkspace').WorkspaceCreative>=>performApiRequest('/brands/'+encodeURIComponent(kit)+'/templates/drafts/'+encodeURIComponent(id),{method:'GET'}),
 createNativeSource:(kit:string,body:{format:string;templateId:string;expectedBrandVersion:number;configuration?:import('../pages/BrandKits/templates/templateProductSettings').TemplateProductConfiguration}):Promise<import('../pages/AdStudio/lib/projectWorkspace').WorkspaceCreative>=>performApiRequest('/brands/'+encodeURIComponent(kit)+'/templates/native-source',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),
 editorDraft:(kit:string,id:string):Promise<import('../pages/AdStudio/lib/projectWorkspace').WorkspaceCreative>=>performApiRequest('/brands/'+encodeURIComponent(kit)+'/templates/'+encodeURIComponent(id)+'/editor-draft',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({})}),
 fromDraft:(kit:string,body:{creativeId:string;expectedCreativeVersion:number;expectedBrandVersion:number;name:string}):Promise<import('../pages/BrandKits/templates/brandTemplateModel').BrandTemplate>=>performApiRequest('/brands/'+encodeURIComponent(kit)+'/templates/from-draft',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),
 createAiSource:(kit:string,body:{format:string;templateId:string;expectedBrandVersion:number;creativeDirection?:string;configuration?:import('../pages/BrandKits/templates/templateProductSettings').TemplateProductConfiguration}):Promise<import('../pages/AdStudio/lib/projectWorkspace').WorkspaceCreative>=>performApiRequest('/brands/'+encodeURIComponent(kit)+'/templates/ai-source',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),
 preview:(kit:string,id:string,body:import('../pages/BrandKits/templates/useBrandTemplateDraftPreview').BrandTemplateDraft&{expectedRevision:number}):Promise<import('../pages/BrandKits/templates/brandTemplateModel').BrandTemplate>=>performApiRequest('/brands/'+encodeURIComponent(kit)+'/templates/'+encodeURIComponent(id)+'/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),
 fromCreative:(kit:string,body:{creativeId:string;expectedCreativeVersion:number;expectedBrandVersion:number;name:string;proposalReviewed?:true;replaceTemplateId?:string;expectedTemplateRevision?:number}):Promise<import('../pages/BrandKits/templates/brandTemplateModel').BrandTemplate>=>performApiRequest(`/brands/${encodeURIComponent(kit)}/templates/from-creative`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),
 customize: (kit:string,id:string,body:{expectedRevision:number;name:string;templateId:string;format:string;primaryHeadline:string;supportingCopy:string;cta:string}):Promise<import('../pages/BrandKits/templates/brandTemplateModel').BrandTemplate>=>performApiRequest(`/brands/${encodeURIComponent(kit)}/templates/${encodeURIComponent(id)}/customize`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),
 list: (kit:string):Promise<{items:import('../pages/BrandKits/templates/brandTemplateModel').BrandTemplate[]}>=>performApiRequest(`/brands/${encodeURIComponent(kit)}/templates`,{method:'GET'}),
 get: (kit:string,id:string):Promise<import('../pages/BrandKits/templates/brandTemplateModel').BrandTemplate>=>performApiRequest(`/brands/${encodeURIComponent(kit)}/templates/${encodeURIComponent(id)}`,{method:'GET'}),
 generate: (kit:string,expectedBrandVersion:number,format:string):Promise<{items:import('../pages/BrandKits/templates/brandTemplateModel').BrandTemplate[];method:'native-template-engine'}>=>performApiRequest(`/brands/${encodeURIComponent(kit)}/templates/generate`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedBrandVersion,format})}),
 action: (kit:string,id:string,expectedRevision:number,action:import('../pages/BrandKits/templates/brandTemplateModel').BrandTemplateAction,proposalReviewed=false,fidelityReview?:import('../pages/BrandKits/templates/TemplateFidelityReview').FidelityReview,expectedBrandVersion?:number):Promise<import('../pages/BrandKits/templates/brandTemplateModel').BrandTemplate>=>performApiRequest(`/brands/${encodeURIComponent(kit)}/templates/${encodeURIComponent(id)}/actions`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedRevision,action,expectedBrandVersion,...(proposalReviewed?{proposalReviewed:true}:{}),...(fidelityReview?{fidelityReview}:{})})}),
 edit: (kit:string,id:string,body:{expectedRevision:number;name:string;sceneGraph:import('../pages/AdStudio/types').AdSceneGraph}):Promise<import('../pages/BrandKits/templates/brandTemplateModel').BrandTemplate>=>performApiRequest(`/brands/${encodeURIComponent(kit)}/templates/${encodeURIComponent(id)}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),
 reuse: (kit:string,id:string,projectId:string,expectedRevision?:number):Promise<{id:string}>=>performApiRequest(`/brands/${encodeURIComponent(kit)}/templates/${encodeURIComponent(id)}/reuse`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId,expectedRevision})}),
};
/** Real brand analysis is gated and requires a fresh quote plus explicit cost approval. */
export const brandAnalysisApi = {
 quote:(kit:string,expectedBrandVersion:number,maxEstimatedCostUsd?:number):Promise<import('../pages/BrandKits/analysis/brandAnalysisModel').BrandAnalysisQuote>=>performApiRequest(`/brands/${encodeURIComponent(kit)}/analysis/quote`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedBrandVersion,maxEstimatedCostUsd})}),
 execute:(kit:string,body:{expectedBrandVersion:number;maxEstimatedCostUsd?:number;requestId:string;approvedQuoteHash:string;allowPaidProvider:boolean}):Promise<import('../pages/BrandKits/analysis/brandAnalysisModel').BrandAnalysisResult>=>performApiRequest(`/brands/${encodeURIComponent(kit)}/analysis/execute`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),
 status:(kit:string,requestId:string):Promise<{jobId:string;status:'queued'|'processing'|'completed'|'failed';result:import('../pages/BrandKits/analysis/brandAnalysisModel').BrandAnalysisResult|null}>=>performApiRequest(`/brands/${encodeURIComponent(kit)}/analysis/requests/${encodeURIComponent(requestId)}`,{method:'GET'}),
};/** Owner-resolved, explicitly quoted real concepts. No brief/assets are accepted from this view. */
export const quotedConceptApi={
 saveDirection:(project:string,id:string,input:Pick<import('../pages/AdStudio/types').AdConcept,'title'|'creativeDirection'|'composition'|'explanation'>):Promise<import('../pages/AdStudio/types').AdConcept>=>performApiRequest(`/ad-studio/projects/${encodeURIComponent(project)}/concepts/${encodeURIComponent(id)}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}),
 planningQuote:(project:string,input:import('../pages/AdStudio/production/conceptExecutionModel').PlanningInput):Promise<import('../pages/AdStudio/production/conceptExecutionModel').ConceptQuote>=>performApiRequest(`/ad-studio/projects/${encodeURIComponent(project)}/concepts/quote`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}),
 planningExecute:(project:string,input:import('../pages/AdStudio/production/conceptExecutionModel').PlanningInput & {requestId:string}):Promise<import('../pages/AdStudio/production/conceptExecutionModel').QuotedConceptResult>=>performApiRequest(`/ad-studio/projects/${encodeURIComponent(project)}/concepts/execute`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}),
 quote:(project:string,maxEstimatedCostUsd?:number):Promise<import('../pages/AdStudio/production/conceptExecutionModel').ConceptQuote>=>performApiRequest(`/ad-studio/projects/${encodeURIComponent(project)}/concepts/quote`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({maxEstimatedCostUsd,conceptCount:4})}),
 execute:(project:string,body:{maxEstimatedCostUsd?:number;requestId:string;approvedQuoteHash:string;allowPaidProvider:boolean}):Promise<import('../pages/AdStudio/production/conceptExecutionModel').QuotedConceptResult>=>performApiRequest(`/ad-studio/projects/${encodeURIComponent(project)}/concepts/execute`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,conceptCount:4})}),
 status:(project:string,requestId:string):Promise<{jobId:string;status:string;result:import('../pages/AdStudio/production/conceptExecutionModel').QuotedConceptResult|null}>=>performApiRequest(`/ad-studio/projects/${encodeURIComponent(project)}/concepts/requests/${encodeURIComponent(requestId)}?readAt=${Date.now()}`,{method:'GET'}),
};
export const adImageApi={
 retryCampaign:(id:string,input:{previousRequestId:string;requestId:string;expectedVersion:number}):Promise<import('../pages/AdStudio/lib/projectWorkspace').WorkspaceCreative>=>performApiRequest(`/ad-studio/creatives/${encodeURIComponent(id)}/ai-images/retry-campaign`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}),
  draft: async (projectId:string,input:import('../pages/AdStudio/lib/originalCampaignAd').CampaignDraftInput):Promise<import('../pages/AdStudio/lib/projectWorkspace').WorkspaceCreative> => performApiRequest(`/ad-studio/projects/${encodeURIComponent(projectId)}/ai-ads/draft`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}),
 quote:(id:string,input:import('../pages/AdStudio/production/imageExecutionModel').ImageInput):Promise<import('../pages/AdStudio/production/imageExecutionModel').ImageQuote>=>performApiRequest(`/ad-studio/creatives/${encodeURIComponent(id)}/ai-images/quote`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}),
 execute:(id:string,input:import('../pages/AdStudio/production/imageExecutionModel').ImageInput&{requestId:string;approvedQuoteHash:string;allowPaidProvider:boolean}):Promise<import('../pages/AdStudio/lib/projectWorkspace').WorkspaceCreative>=>performApiRequest(`/ad-studio/creatives/${encodeURIComponent(id)}/ai-images/execute`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}),
  // Status polling is recovery-only: it never starts paid work.  Keep it out
  // of the shared /ad-studio mutation circuit so a transient execute failure
  // cannot prevent the client from learning that a retained job completed.
  status:(id:string,request:string):Promise<{jobId:string;status:string;creativeId:string|null;hasRetainedImage:boolean;provider:string|null;modelId:string|null;requestFound?:boolean}>=>performApiRequest(`/ad-studio/creatives/${encodeURIComponent(id)}/ai-images/requests/${encodeURIComponent(request)}?readAt=${Date.now()}`,{method:'GET',suppressErrorLog:true,bypassCircuitBreaker:true}),
 recover:(id:string,requestId:string):Promise<import('../pages/AdStudio/lib/projectWorkspace').WorkspaceCreative>=>performApiRequest(`/ad-studio/creatives/${encodeURIComponent(id)}/ai-images/recover`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId})}),
 assets:(id:string):Promise<{items:Array<{id:string;status:string;mimeType:string;readUrl:string}>}>=>performApiRequest(`/ad-studio/creatives/${encodeURIComponent(id)}/assets`,{method:'GET'}),
};
