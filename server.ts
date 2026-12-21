import {isStoryDirectorExecution} from './src/server/storyDirectorExecution';
import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import axios from "axios";
import {storyDirectorBody} from './src/server/storyDirectorBody';

dotenv.config({ path: ".env.local" });
dotenv.config();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use('/api/gateway-proxy/content/story-director',...storyDirectorBody());
  app.use(express.json());

  // Gemini AI Proxy
  app.post("/api/ai/generate", async (req, res) => {
    const { model, contents, config } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "GEMINI_API_KEY is not configured" });
    }

    const aliases: Record<string, string> = {
      "gemini-flash-latest": "gemini-2.5-flash",
      "gemini-pro-latest": "gemini-2.5-pro",
      "gemini-2.0-flash": "gemini-2.5-flash",
    };
    const requested = typeof model === "string" ? model.trim() : "";
    const primary = aliases[requested] || requested || "gemini-2.5-flash";
    const models = [...new Set([primary, "gemini-2.5-flash", "gemini-2.5-flash-lite"])];

    try {
      const ai = new GoogleGenAI({ 
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      let lastError: unknown;
      for (const candidate of models) {
        try {
          const response = await ai.models.generateContent({
            model: candidate,
            contents,
            config,
          });
          return res.json({
            text: response.text,
            candidates: response.candidates,
          });
        } catch (error: any) {
          lastError = error;
          const msg = String(error?.message || error || "");
          const retryable =
            /404|NOT_FOUND|not found|not supported|429|RESOURCE_EXHAUSTED|quota/i.test(msg);
          const invalidKey = /API key not valid|API_KEY_INVALID/i.test(msg);
          if (invalidKey || !retryable) throw error;
        }
      }
      throw lastError;
    } catch (error: any) {
      const msg = String(error?.message || error || "");
      const isQuota = error?.status === "RESOURCE_EXHAUSTED" || 
                      error?.status === 429 || 
                      msg.includes("RESOURCE_EXHAUSTED") || 
                      msg.includes("429") || 
                      msg.includes("Quota exceeded");
      const invalidKey = /API key not valid|API_KEY_INVALID/i.test(msg);

      if (invalidKey) {
        return res.status(401).json({
          error:
            "Local GEMINI_API_KEY is invalid. Set a valid key in nxclip-web/.env.local — polish still works without it.",
          isQuotaExhausted: false,
        });
      }

      if (!isQuota) {
        console.error("Gemini API error:", error?.message || error);
      } else {
        console.log("[AI Node] Quota limit reached for text generation.");
      }

      res.status(isQuota ? 429 : 500).json({ 
        error: isQuota 
          ? "Gemini AI quota exceeded. Please try again in a few minutes." 
          : (msg || "Failed to generate content from Gemini"),
        isQuotaExhausted: isQuota,
      });
    }
  });

  // Gemini Image Generation Proxy
  app.post("/api/ai/generate-image", async (req, res) => {
    const { prompt, style = "cinematic", aspectRatio = "1:1", model = "gemini-3.1-flash-lite-image" } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "GEMINI_API_KEY is not configured" });
    }

    const validAspectRatios = ["1:1", "3:4", "4:3", "9:16", "16:9"];
    const targetAspectRatio = validAspectRatios.includes(aspectRatio) ? aspectRatio : "1:1";

    try {
      const ai = new GoogleGenAI({ 
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const stylePrompt = style === "meme" 
        ? "Meme format, high contrast, text-ready layout, humorous gaming aesthetic."
        : `Style: ${style}. High quality, detailed visual, ${style} aesthetic, cinematic lighting.`;

      const fullPrompt = `${prompt}. ${stylePrompt}`;

      const targetModel = (model && (model.includes("3.1") || model.includes("pro-image") || model.includes("lite-image"))) 
        ? model 
        : "gemini-3.1-flash-lite-image";

      let imageUrl: string | null = null;
      let contentResponse: any;

      try {
        contentResponse = await ai.models.generateContent({
          model: targetModel,
          contents: {
            parts: [{ text: fullPrompt }]
          },
          config: {
            imageConfig: {
              aspectRatio: targetAspectRatio
            }
          } as any
        });
      } catch (primaryErr: any) {
        if (targetModel !== "gemini-3.1-flash-lite-image") {
          console.warn(`Image generation with ${targetModel} failed: ${primaryErr?.message}. Trying fallback gemini-3.1-flash-lite-image...`);
          contentResponse = await ai.models.generateContent({
            model: "gemini-3.1-flash-lite-image",
            contents: {
              parts: [{ text: fullPrompt }]
            },
            config: {
              imageConfig: {
                aspectRatio: targetAspectRatio
              }
            } as any
          });
        } else {
          throw primaryErr;
        }
      }

      const candidates = contentResponse?.candidates;
      if (candidates && candidates[0]?.content?.parts) {
        for (const part of candidates[0].content.parts) {
          if (part.inlineData && part.inlineData.data) {
            const mime = part.inlineData.mimeType || "image/jpeg";
            imageUrl = `data:${mime};base64,${part.inlineData.data}`;
            break;
          }
        }
      }

      if (!imageUrl) {
        return res.status(500).json({ error: "No image data returned from Gemini image model." });
      }

      const contentId = `gen_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      return res.json({
        success: true,
        id: contentId,
        contentId: contentId,
        jobId: contentId,
        imageUrl: imageUrl,
        cdnUrl: imageUrl,
        thumbnailUrl: imageUrl,
        prompt,
        style,
        aspectRatio: targetAspectRatio,
        captions: [
          `🔥 Newly created visual: "${prompt}"! #${style} #nxclip #creators`
        ],
        hashtagSets: [
          [style, "nxclip", "aiart", "gaming"]
        ]
      });
    } catch (error: any) {
      const isQuota = error?.status === "RESOURCE_EXHAUSTED" || 
                      error?.status === 429 || 
                      error?.message?.includes("RESOURCE_EXHAUSTED") || 
                      error?.message?.includes("429") || 
                      error?.message?.includes("Quota exceeded") || 
                      error?.message?.includes("quota") ||
                      error?.response?.status === 429 ||
                      error?.response?.data?.error?.status === "RESOURCE_EXHAUSTED";

      if (!isQuota) {
        console.warn("Primary image generation node warning:", error?.message || error);
      } else {
        console.log("[AI Node] Primary image generation quota reached, invoking creative fallback node...");
      }

      console.log(`[AI Fallback] Handling image generation fallback for prompt: "${prompt}" (Quota active: ${isQuota})`);
      
      const pexelsKey = process.env.PEXELS_API_KEY;
      if (pexelsKey) {
        try {
          const pexelsRes = await fetch(
            `https://api.pexels.com/v1/search?query=${encodeURIComponent(prompt + " gaming")}&per_page=1`,
            {
              headers: {
                Authorization: pexelsKey,
              },
            }
          );
          if (pexelsRes.ok) {
            const pexelsData = await pexelsRes.json();
            if (pexelsData.photos && pexelsData.photos.length > 0) {
              const photo = pexelsData.photos[0];
              const imageUrl = photo.src.large2x || photo.src.original;
              const contentId = `pexels_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
              console.log(`[AI Fallback] Successfully retrieved Pexels image as fallback: ${imageUrl}`);
              
              return res.json({
                success: true,
                id: contentId,
                contentId: contentId,
                jobId: contentId,
                imageUrl: imageUrl,
                cdnUrl: imageUrl,
                thumbnailUrl: photo.src.medium,
                prompt,
                style,
                isFallback: true,
                provider: "pexels",
                aspectRatio: targetAspectRatio,
                captions: [
                  `🔥 High-performance creator visual: "${prompt}"! #nxclip #gaming #creators`
                ],
                hashtagSets: [
                  [style, "nxclip", "gaming", "creator"]
                ]
              });
            }
          }
        } catch (pexelsErr) {
          console.error("[AI Fallback] Pexels fallback search failed:", pexelsErr);
        }
      }

      // High quality curated fallback gaming images from Unsplash CDN
      const fallbackGamingImages = [
        "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?auto=format&fit=crop&w=1200&q=80",
        "https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=1200&q=80"
      ];

      let hash = 0;
      for (let i = 0; i < prompt.length; i++) {
        hash = (hash << 5) - hash + prompt.charCodeAt(i);
        hash |= 0;
      }
      const selectedImg = fallbackGamingImages[Math.abs(hash) % fallbackGamingImages.length];
      const contentId = `curated_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      console.log(`[AI Fallback] Served curated high-res visual for prompt: "${prompt}"`);

      return res.json({
        success: true,
        id: contentId,
        contentId: contentId,
        jobId: contentId,
        imageUrl: selectedImg,
        cdnUrl: selectedImg,
        thumbnailUrl: selectedImg,
        prompt,
        style,
        isFallback: true,
        provider: "curated",
        aspectRatio: targetAspectRatio,
        captions: [
          `🔥 High-performance creator visual: "${prompt}"! #nxclip #gaming #creators`
        ],
        hashtagSets: [
          [style, "nxclip", "gaming", "creator"]
        ]
      });
    }
  });

  // In-memory cache for pinned Pexels lookups (Home fires dozens of IDs per page load).
  const PEXELS_CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24h
  type PexelsCacheEntry = { status: number; body: unknown; expiresAt: number };
  const pexelsCache = new Map<string, PexelsCacheEntry>();
  const pexelsInflight = new Map<string, Promise<PexelsCacheEntry>>();

  async function fetchPexelsCached(
    cacheKey: string,
    url: string,
    apiKey: string,
  ): Promise<PexelsCacheEntry> {
    const hit = pexelsCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) return hit;

    const pending = pexelsInflight.get(cacheKey);
    if (pending) return pending;

    const task = (async (): Promise<PexelsCacheEntry> => {
      try {
        const response = await fetch(url, { headers: { Authorization: apiKey } });
        const body = await response.json().catch(() => ({}));
        const entry: PexelsCacheEntry = {
          status: response.status,
          body,
          expiresAt: Date.now() + PEXELS_CACHE_TTL_MS,
        };
        // Cache successes and 404s; do not cache 429 so we can recover after the window.
        if (response.ok || response.status === 404) {
          pexelsCache.set(cacheKey, entry);
        }
        return entry;
      } finally {
        pexelsInflight.delete(cacheKey);
      }
    })();

    pexelsInflight.set(cacheKey, task);
    return task;
  }

  // Pinned Home assets — fetch by id so ranking drift cannot swap marketing media
  app.get("/api/pexels/photo/:id", async (req, res) => {
    const apiKey = process.env.PEXELS_API_KEY;
    const id = String(req.params.id || "").replace(/[^\d]/g, "");
    if (!id) return res.status(400).json({ error: "Invalid photo id" });
    if (!apiKey) return res.status(204).end();

    try {
      const entry = await fetchPexelsCached(
        `photo:${id}`,
        `https://api.pexels.com/v1/photos/${id}`,
        apiKey,
      );
      res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
      return res.status(entry.status).json(entry.body);
    } catch (error) {
      console.error("Pexels photo-by-id error:", error);
      return res.status(500).json({ error: "Failed to fetch Pexels photo" });
    }
  });

  app.get("/api/pexels/video/:id", async (req, res) => {
    const apiKey = process.env.PEXELS_API_KEY;
    const id = String(req.params.id || "").replace(/[^\d]/g, "");
    if (!id) return res.status(400).json({ error: "Invalid video id" });
    if (!apiKey) return res.status(204).end();

    try {
      const entry = await fetchPexelsCached(
        `video:${id}`,
        `https://api.pexels.com/videos/videos/${id}`,
        apiKey,
      );
      res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
      return res.status(entry.status).json(entry.body);
    } catch (error) {
      console.error("Pexels video-by-id error:", error);
      return res.status(500).json({ error: "Failed to fetch Pexels video" });
    }
  });

  // API Proxy for Pexels photos
  app.get("/api/pexels/search", async (req, res) => {
    const { query = "gaming", per_page = 15, page = 1 } = req.query;
    const apiKey = process.env.PEXELS_API_KEY;

    if (!apiKey) {
      return res.status(200).json({
        photos: [],
        total_results: 0,
        page: Number(page) || 1,
        per_page: Number(per_page) || 15,
      });
    }

    try {
      const response = await fetch(
        `https://api.pexels.com/v1/search?query=${query}&per_page=${per_page}&page=${page}`,
        {
          headers: {
            Authorization: apiKey,
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        return res.status(response.status).json(errorData);
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Pexels API error:", error);
      res.status(500).json({ error: "Failed to fetch from Pexels" });
    }
  });

  // API Proxy for Pexels videos (Home marketing motion slots)
  app.get("/api/pexels/videos", async (req, res) => {
    const { query = "gaming", per_page = 8, page = 1 } = req.query;
    const apiKey = process.env.PEXELS_API_KEY;

    if (!apiKey) {
      return res.status(200).json({
        videos: [],
        total_results: 0,
        page: Number(page) || 1,
        per_page: Number(per_page) || 8,
      });
    }

    try {
      const response = await fetch(
        `https://api.pexels.com/videos/search?query=${encodeURIComponent(String(query))}&per_page=${per_page}&page=${page}`,
        {
          headers: {
            Authorization: apiKey,
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return res.status(response.status).json(errorData);
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Pexels Videos API error:", error);
      res.status(500).json({ error: "Failed to fetch Pexels videos" });
    }
  });

  // Serve migration guide dynamic markdown
  app.get("/api/docs/migration-guide", async (req, res) => {
    try {
      const fs = await import("fs/promises");
      const filePath = path.join(process.cwd(), "docs", "nxclip-migration-guide.md");
      const markdown = await fs.readFile(filePath, "utf-8");
      res.json({ content: markdown });
    } catch (error) {
      console.error("Error reading migration guide:", error);
      res.status(500).json({ error: "Failed to read migration guide markdown file" });
    }
  });

  // Local health check endpoint
  app.get("/health", (req, res) => {
    res.json({ status: "ok", env: process.env.NODE_ENV || "development" });
  });

  // Generic API Gateway Proxy to bypass CORS on the browser
  app.all("/api/gateway-proxy/*", async (req, res) => {
    const subPath = req.params[0] || req.path.replace(/^\/api\/gateway-proxy/, "");
    // Prefer explicit proxy target header, then local/dev env, then Cloud Run.
    // Missing header previously defaulted to Cloud Run and caused local Ad Studio
    // render-job downloads to 404 (Package F F2).
    const targetGatewayUrl =
      (req.headers["x-target-gateway-url"] as string) ||
      process.env.API_GATEWAY_URL ||
      process.env.VITE_API_GATEWAY_URL ||
      (String(process.env.VITE_FAIL_CLOSED_LOCAL || "").toLowerCase() === "true" ||
      process.env.NODE_ENV !== "production"
        ? "http://127.0.0.1:5000"
        : "https://api-gateway-216098834386.us-central1.run.app");
    
    // Construct the full destination URL, maintaining any query params
    const queryStr = req.url.includes("?") ? req.url.substring(req.url.indexOf("?")) : "";
    const destinationUrl = `${targetGatewayUrl.replace(/\/+$/, "")}/${subPath.replace(/^\/+/, "")}${queryStr}`;

    // --- ARCHITECTURAL CONFORMITY CHECKLIST ENFORCEMENT ENGINE ---
    
    // 1. Trace Correlation ID Injection & Verification (Migration Guide Sec. 1.1)
    let correlationId = req.headers["x-correlation-id"] as string;
    if (!correlationId) {
      correlationId = `trace_gateway_auto_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      req.headers["x-correlation-id"] = correlationId;
    }

    // Helper to format consistent error contract (Distributed Error Propagation Standard)
    const sendErrorResponse = (statusCode: number, message: string, code: string) => {
      return res.status(statusCode).json({
        statusCode,
        message,
        correlationId,
        code,
        timestamp: new Date().toISOString()
      });
    };

    // 2. Request DTO Schema Validation (Frontend Integration Guide Sec. 3)
    const cleanSubPath = subPath.replace(/^\/+/, "");
    if (req.method === "POST" && req.body && typeof req.body === "object") {
      const body = req.body;
      
      // A. RegisterRequest validation
      if (cleanSubPath === "auth/register") {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const usernameRegex = /^[a-zA-Z0-9_]+$/;
        if (!body.email || !emailRegex.test(body.email)) {
          return sendErrorResponse(400, "Conformity Violation: Invalid email format. Must satisfy standard email address validation.", "CONFORMITY_ERR_INVALID_EMAIL");
        }
        if (!body.username || body.username.length < 3 || body.username.length > 64 || !usernameRegex.test(body.username)) {
          return sendErrorResponse(400, "Conformity Violation: Username must be 3-64 characters containing only letters, numbers, or underscores.", "CONFORMITY_ERR_INVALID_USERNAME");
        }
        if (!body.displayName || body.displayName.length > 100) {
          return sendErrorResponse(400, "Conformity Violation: Display name is required and must be 1-100 characters.", "CONFORMITY_ERR_INVALID_DISPLAY_NAME");
        }
        if (!body.password || body.password.length < 8 || body.password.length > 128) {
          return sendErrorResponse(400, "Conformity Violation: Password must be 8-128 characters long.", "CONFORMITY_ERR_INVALID_PASSWORD");
        }
      }
      
      // B. LoginRequest validation
      if (cleanSubPath === "auth/login") {
        if (!body.email || !body.password) {
          return sendErrorResponse(400, "Conformity Violation: Missing email or password credentials in request payload.", "CONFORMITY_ERR_MISSING_CREDENTIALS");
        }
      }

      // C. GenerateImageRequest validation
      if (cleanSubPath === "content/generate") {
        if (!body.prompt || body.prompt.length < 3 || body.prompt.length > 2000) {
          return sendErrorResponse(400, "Conformity Violation: AI prompt is required and must be between 3 and 2000 characters.", "CONFORMITY_ERR_INVALID_PROMPT");
        }
        if (body.aspectRatio && !["1:1", "16:9", "9:16", "4:5"].includes(body.aspectRatio)) {
          return sendErrorResponse(400, "Conformity Violation: Aspect ratio must be '1:1', '16:9', '9:16', or '4:5'.", "CONFORMITY_ERR_INVALID_ASPECT_RATIO");
        }
      }

      // D. IngestEventRequest validation
      if (cleanSubPath === "analytics/events") {
        const allowedEvents = ["VIEW", "LIKE", "COMMENT", "FOLLOW", "SHARE", "CONTENT_PUBLISHED"];
        if (!body.eventType || !allowedEvents.includes(body.eventType)) {
          return sendErrorResponse(400, `Conformity Violation: Event type must be one of: ${allowedEvents.join(", ")}`, "CONFORMITY_ERR_INVALID_EVENT_TYPE");
        }
        if (!body.contentId) {
          return sendErrorResponse(400, "Conformity Violation: contentId is a required UUID parameter for event ingestion.", "CONFORMITY_ERR_MISSING_CONTENT_ID");
        }
      }
    }

    // 3. Dynamic Gateway Path Splitting (Gateway Routing Standard)
    // Intercept engagement and follow paths out to feed-service (port 5003) if they target a localhost address.
    let finalDestinationUrl = destinationUrl;
    let routedService = "cloud-gateway";

    if (targetGatewayUrl.includes("localhost") || targetGatewayUrl.includes("127.0.0.1")) {
      // Legacy direct-service split only for classic local gateway :5000.
      // W8 Integration (:5100) must stay on the gateway — :5001/:5002 are wrong ports.
      let gatewayPort = "";
      try {
        gatewayPort = new URL(targetGatewayUrl).port || "80";
      } catch {
        gatewayPort = "";
      }
      const useLegacyServiceSplit = gatewayPort === "5000" || gatewayPort === "";

      if (useLegacyServiceSplit) {
        // Check for feed-service engagement or follow routes
        const isFeedEngagement =
          /^(content|users)\/[^\/]+\/(like|comment|comments|follow|profile)/.test(cleanSubPath) ||
          cleanSubPath.startsWith("feed");

        if (isFeedEngagement) {
          finalDestinationUrl = `http://localhost:5003/${cleanSubPath}${queryStr}`;
          routedService = "feed-service (5003)";
        } else if (cleanSubPath.startsWith("auth") || cleanSubPath === "users/me" || cleanSubPath.startsWith("users/me/")) {
          finalDestinationUrl = `http://localhost:5001/${cleanSubPath}${queryStr}`;
          routedService = "identity-service (5001)";
        } else if (cleanSubPath.startsWith("content")) {
          finalDestinationUrl = `http://localhost:5002/${cleanSubPath}${queryStr}`;
          routedService = "content-service (5002)";
        } else if (cleanSubPath.startsWith("analytics")) {
          finalDestinationUrl = `http://localhost:5005/${cleanSubPath}${queryStr}`;
          routedService = "analytics-service (5005)";
        } else if (cleanSubPath.startsWith("notifications")) {
          finalDestinationUrl = `http://localhost:5006/${cleanSubPath}${queryStr}`;
          routedService = "notification-service (5006)";
        } else if (cleanSubPath.startsWith("ai-coach")) {
          finalDestinationUrl = `http://localhost:5004/${cleanSubPath}${queryStr}`;
          routedService = "ai-coach-service (5004)";
        } else if (cleanSubPath.startsWith("users/")) {
          if (cleanSubPath.endsWith("/profile")) {
            finalDestinationUrl = `http://localhost:5003/${cleanSubPath}${queryStr}`;
            routedService = "feed-service (5003)";
          } else {
            finalDestinationUrl = `http://localhost:5001/${cleanSubPath}${queryStr}`;
            routedService = "identity-service (5001)";
          }
        }
      } else {
        routedService = `local-gateway (:${gatewayPort})`;
      }
    } else {
      // In cloud mode, check if we need to split engagement/follow requests
      // Note: If no custom cloud feed service URL is configured, we route to the default cloud gateway base.
      const isFeedEngagement = 
        /^(content|users)\/[^\/]+\/(like|comment|comments|follow|profile)/.test(cleanSubPath) ||
        cleanSubPath.startsWith("feed");
      
      if (isFeedEngagement) {
        routedService = "cloud-feed-service-split";
      }
    }

    console.log(`[Gateway Proxy] Forwarding ${req.method} request to: ${finalDestinationUrl} [Resolved via ${routedService}]`);

    try {
      // Build safe headers to pass through (ignore browser-specific CORS headers to mimic Postman)
      const headersToForward: Record<string, string> = {};
      const ignoredRequestHeaders = [
        "host",
        "connection",
        "accept-encoding",
        "content-length",
        "origin",
        "referer",
        "sec-fetch-dest",
        "sec-fetch-mode",
        "sec-fetch-site",
        "sec-fetch-user",
        "sec-ch-ua",
        "sec-ch-ua-mobile",
        "sec-ch-ua-platform"
      ];
      
      Object.entries(req.headers).forEach(([key, value]) => {
        if (!ignoredRequestHeaders.includes(key.toLowerCase()) && value !== undefined) {
          headersToForward[key] = Array.isArray(value) ? value.join(", ") : value;
        }
      });

      // Forward query token as Authorization header if not already set
      if (req.query.token && typeof req.query.token === "string" && !headersToForward["authorization"]) {
        headersToForward["authorization"] = `Bearer ${req.query.token}`;
      }

      // Ensure correlation ID is forwarded
      headersToForward["x-correlation-id"] = correlationId;

      // Avoid passing body for GET/HEAD or empty requests
      const hasBody = req.method !== "GET" && req.method !== "HEAD" && req.body && Object.keys(req.body).length > 0;

      // Do not follow upstream redirects. content-service media returns 302 → GCS
      // signed URL; if axios follows with Authorization, GCS responds 403.
      const axiosProxyOpts = {
        method: req.method as any,
        headers: headersToForward,
        data: hasBody ? req.body : undefined,
        responseType: "arraybuffer" as const,
        maxRedirects: 0,
        validateStatus: () => true, // Forward all status codes to client rather than throwing
      };

      let response;
      try {
        response = await axios({
          url: finalDestinationUrl,
          ...axiosProxyOpts,
        });
      } catch (axiosError: any) {
        // Catch network and resolution errors (e.g., DNS ENOTFOUND, ECONNREFUSED, ETIMEDOUT)
        const isStaging = finalDestinationUrl.includes("staging-api.nxclip.ai");
        const isNetworkError = 
          axiosError.code === "ENOTFOUND" || 
          axiosError.code === "ECONNREFUSED" || 
          axiosError.code === "ETIMEDOUT" || 
          !axiosError.response || 
          axiosError.message?.includes("ENOTFOUND");

        if (isStaging && isNetworkError && !isStoryDirectorExecution(req.method,subPath)) {
          console.warn(`[Gateway Proxy] Staging gateway (staging-api.nxclip.ai) failed with ${axiosError.code || "network error"}. Falling back to production gateway.`);
          const fallbackProdUrl = "https://api-gateway-216098834386.us-central1.run.app";
          const fallbackUrl = finalDestinationUrl.replace("https://staging-api.nxclip.ai", fallbackProdUrl);
          
          console.log(`[Gateway Proxy] Retrying forwarding ${req.method} request to: ${fallbackUrl}`);
          response = await axios({
            url: fallbackUrl,
            ...axiosProxyOpts,
          });
        } else {
          throw axiosError;
        }
      }

      // Set headers from response, but ignore ones modified by decompression or handled by reverse proxy
      const ignoredResponseHeaders = [
        "content-encoding",
        "transfer-encoding",
        "connection",
        "content-length",
        "keep-alive",
        "access-control-allow-origin",
        "access-control-allow-credentials",
        "access-control-allow-methods",
        "access-control-allow-headers"
      ];

      Object.entries(response.headers).forEach(([key, value]) => {
        if (!ignoredResponseHeaders.includes(key.toLowerCase()) && value !== undefined) {
          res.setHeader(key, Array.isArray(value) ? value.join(", ") : (value as any));
        }
      });

      // content-service media returns 302 → GCS signed URL. Browser fetch cannot
      // follow that cross-origin (GCS has no CORS for our SPA origin / preflight).
      // Stream GCS bytes same-origin WITHOUT forwarding Authorization (GCS 403).
      const redirectStatuses = new Set([301, 302, 303, 307, 308]);
      if (redirectStatuses.has(response.status)) {
        const rawLocation = response.headers.location || response.headers.Location;
        const location = rawLocation
          ? Array.isArray(rawLocation)
            ? String(rawLocation[0])
            : String(rawLocation)
          : "";
        const isGcsSigned =
          /^https:\/\/storage\.googleapis\.com\//i.test(location) ||
          /^https:\/\/[^/]+\.storage\.googleapis\.com\//i.test(location);
        if (
          location &&
          isGcsSigned &&
          (req.method === "GET" || req.method === "HEAD")
        ) {
          try {
            const rangeHeader = req.headers.range;
            const gcsRes = await axios({
              method: req.method as any,
              url: location,
              responseType: "arraybuffer",
              maxRedirects: 5,
              validateStatus: () => true,
              headers: {
                ...(typeof rangeHeader === "string" && rangeHeader
                  ? { Range: rangeHeader }
                  : {}),
              },
            });
            // Drop redirect headers already copied from upstream 302.
            res.removeHeader("Location");
            const gcsPass = [
              "content-type",
              "content-length",
              "content-range",
              "accept-ranges",
              "etag",
              "last-modified",
              "cache-control",
            ];
            for (const key of gcsPass) {
              const value = gcsRes.headers[key];
              if (value !== undefined) {
                res.setHeader(key, Array.isArray(value) ? value.join(", ") : String(value));
              }
            }
            if (req.method === "HEAD") {
              return res.status(gcsRes.status).end();
            }
            return res.status(gcsRes.status).send(Buffer.from(gcsRes.data));
          } catch (gcsErr: any) {
            console.error("[Gateway Proxy] GCS signed-URL fetch failed:", gcsErr?.message || gcsErr);
            return sendErrorResponse(
              502,
              "Media storage fetch failed after signed redirect",
              "BAD_GATEWAY",
            );
          }
        }
        if (location) {
          res.setHeader("Location", location);
          return res.status(response.status).end();
        }
      }

      const contentType = String(response.headers["content-type"] || "");
      const isJson = contentType.includes("application/json");

      // 4. Distributed Error Propagation Normalizer
      // Ensure all 4xx and 5xx responses conform to the 5-key structure
      if (response.status >= 400) {
        let responseData: any = null;
        if (isJson) {
          try {
            responseData = JSON.parse(Buffer.from(response.data).toString("utf-8"));
          } catch {}
        }
        if (!responseData || typeof responseData !== "object" || !responseData.statusCode || !responseData.message) {
          responseData = {
            statusCode: response.status,
            message: (responseData && typeof responseData === "object" ? responseData.error || responseData.message : null) || `Upstream service error code ${response.status}`,
            correlationId,
            code: responseData?.code || `UPSTREAM_ERROR_${response.status}`,
            timestamp: responseData?.timestamp || new Date().toISOString()
          };
        } else {
          if (!responseData.correlationId) {
            responseData.correlationId = correlationId;
          }
        }
        return res.status(response.status).json(responseData);
      }

      if (isJson) {
        try {
          const jsonObj = JSON.parse(Buffer.from(response.data).toString("utf-8"));
          return res.status(response.status).json(jsonObj);
        } catch {}
      }

      return res.status(response.status).send(Buffer.from(response.data));
    } catch (error: any) {
      console.error("[Gateway Proxy] Proxy error:", cleanSubPath === "content/image-prompt/enhance" || /\/clip-coach(?:\/|$)/.test(cleanSubPath)
        ? { code: error?.code, status: error?.response?.status, correlationId }
        : error);
      // Return normalized 502 Bad Gateway conformant error
      return sendErrorResponse(
        502,
        `Gateway proxy integration failure: ${error?.message || "Unknown error"}`,
        "BAD_GATEWAY"
      );
    }
  });

  // API Proxy for health checks to bypass CORS
  app.get("/api/proxy-health", async (req, res) => {
    const { url } = req.query;
    if (!url || typeof url !== "string") {
      return res.status(400).json({ error: "Missing target 'url' parameter" });
    }

    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      return res.status(400).json({ error: "Invalid URL protocol. Only http and https are supported." });
    }

    console.log(`[Proxy] Health check request to: ${url}`);

    try {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), 8000); // 8 seconds timeout

      const response = await fetch(url, {
        method: "GET",
        headers: {
          "Accept": "application/json, text/plain, */*",
          "User-Agent": "nxclip-api-proxy/1.0",
        },
        signal: controller.signal,
      });

      clearTimeout(id);

      const contentType = response.headers.get("content-type") || "";
      const isJson = contentType.includes("application/json");
      let data = null;
      if (isJson) {
        data = await response.json().catch(() => null);
      } else {
        data = { text: await response.text().catch(() => "") };
      }

      res.status(response.status).json({
        ok: response.ok,
        status: response.status,
        statusText: response.statusText,
        proxySource: "nxclip-server",
        targetUrl: url,
        data,
      });
    } catch (error: any) {
      const isTimeout = error?.name === "AbortError" || error?.message?.toLowerCase().includes("abort") || error?.message?.toLowerCase().includes("signal");
      res.status(504).json({
        ok: false,
        status: 504,
        statusText: isTimeout ? "Gateway Timeout" : "Bad Gateway",
        proxySource: "nxclip-server",
        targetUrl: url,
        error: error?.message || "Unknown error connecting to target gateway",
      });
    }
  });

  // Vite middleware for development (do not import vite in production — Cloud Run image omits it)
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      if (req.path.startsWith("/api") || req.path === "/health") return next();
      res.sendFile(path.join(distPath, "index.html"), (err) => {
        if (err) next(err);
      });
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    const localUrl = `http://localhost:${PORT}`;
    if (process.env.NODE_ENV === "production") {
      console.log(`Server listening on 0.0.0.0:${PORT}`);
    } else {
      console.log(`Server running on ${localUrl}`);
    }
  });
}

startServer().catch((err) => {
  console.error("Failed to start server", err);
  process.exit(1);
});
