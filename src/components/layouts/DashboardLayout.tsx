import {clipEntryMode,clipStudioModes,clipStudioV3Enabled} from '../../pages/ClipUpload/clipStudioEntryModel';
import { Outlet, useLocation } from "react-router-dom";
import AppShell from "../AppShell";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { BarChart3, Bell, Clapperboard, FileImage, Home, LayoutDashboard, LayoutGrid, Megaphone, Palette, Sparkles, User, Video } from "lucide-react";

/**
 * DashboardLayout wraps authenticated routes with the AppShell.
 * It provides a consistent navigation experience across the dashboard.
 */
export type StudioCanvasHeaderContext = { setCanvasHeader:(value:{path:string;template:boolean}|null)=>void };
export default function DashboardLayout() {
  const { t } = useTranslation();
  const location = useLocation();
  const [title, setTitle] = useState("");
  const [canvasHeader,setCanvasHeader]=useState<{path:string;template:boolean}|null>(null);
  const isCanvas = canvasHeader?.path === location.pathname;
  const isTemplateCanvas = isCanvas && canvasHeader.template;

  const isDashboard = location.pathname === "/dashboard";
  const isLibrary = location.pathname === "/my-content" || location.pathname === "/library";
  const isFeed = location.pathname === "/feed";
  const isAnalytics = location.pathname === "/analytics";
  const isImageStudio =
    location.pathname.startsWith("/create/image") || location.pathname === "/image-studio";
  const isTemplateReview = /^\/brands\/[^/]+\/templates\/[^/]+\/?$/.test(location.pathname);
  const isBrandKit = location.pathname === "/brands" || location.pathname.startsWith("/brands/");
  const isAdStudio = location.pathname.startsWith("/create/ad");
  const campaignQuery = new URLSearchParams(location.search);
  const adCatalog = location.pathname === "/create/ad" ? campaignQuery.get("catalog") : null;
  const campaignStageTitle = location.pathname.startsWith("/create/ad/projects/")
    ? campaignQuery.has("review") ? "Creative review" : ({
        strategy: "Campaign Brief",
        directions: "Creative Directions",
        "production-review": "Production Review",
        compare: "Compare & Approve",
      } as Record<string, string>)[campaignQuery.get("view") ?? ""]
    : undefined;
  const isClipEditor = location.pathname.startsWith("/create/clip");
  const isStoryEngine = location.pathname.startsWith("/create/story-engine");
  const isStoryLibrary = location.pathname === "/create/story-engine/stories";
  const isClipFootage = location.pathname === "/create/clip" && clipStudioV3Enabled(import.meta.env.VITE_CLIP_STUDIO_V3) && clipEntryMode(new URLSearchParams(location.search)) === "footage";
  const isCreateHub = location.pathname === "/create";
  const isPostDetail = location.pathname.startsWith("/feed/post/");
  const isProfile =
    location.pathname === "/profile" ||
    location.pathname.startsWith("/profile/") ||
    location.pathname.startsWith("/users/");
  const isNotifications = location.pathname === "/notifications";

  useEffect(() => {
    const path = location.pathname;
    const pathMap: Record<string, string> = {
      "/feed": t("nav.home_feed"),
      "/dashboard": t("nav.dashboard"),
      "/create": t("nav.create_hub"),
      "/analytics": t("analytics.title", { defaultValue: "Creator Analytics" }),
      "/coach": t("nav.coach"),
      "/plan": t("profile.strategy.title", { defaultValue: "Week plan" }),
      "/my-content": t("nav.content_library"),
      "/library": t("nav.content_library"),
      "/profile": t("profile.title"),
      "/profile/edit": t("profile.edit.title"),
      "/settings": t("nav.settings"),
      "/admin": t("nav.admin_panel"),
      "/upgrade": t("nav.upgrade_pro"),
      "/notifications": t("top_bar.notifications"),
      "/image-studio": t("nav.image_studio"),
    };

    if (path.startsWith("/feed/post/")) {
      setTitle(t("post.detail", { defaultValue: "Post details" }));
    } else if (path.startsWith("/users/")) {
      setTitle(t("user.profile", { defaultValue: "Creator profile" }));
    } else if (path.startsWith("/create/image") || path === "/image-studio") {
      setTitle(t("nav.image_studio"));
    } else if (path === "/create/ad/new") {
      setTitle(t("nav.ad_studio_create_campaign", {defaultValue: "Ad Studio · Create Campaign"}));
    } else if (path === "/create/ad/uat") {
      setTitle(t("nav.ad_studio_uat", {defaultValue: "Ad Studio · UAT checklist"}));
    } else if (/^\/brands\/[^/]+\/templates\/[^/]+\/?$/.test(path)) {
      setTitle(t("nav.brand_kit_review_template", { defaultValue: "Brand Kit - Review Template" }));
    } else if (/^\/brands\/[^/]+\/templates(?:\/|$)/.test(path)) {
      setTitle(t("nav.brand_kit_templates", { defaultValue: "Brand Kit - Templates" }));
    } else if (path === "/brands" || path.startsWith("/brands/")) {
      setTitle(t("nav.brand_kit_studio", {defaultValue: "Brand Kit Studio"}));
    } else if (path.startsWith("/create/ad/projects/")) {
      setTitle(t("nav.ad_studio_project", {defaultValue: "Ad Studio · Project workspace"}));
    } else if (adCatalog === "briefs") {
      setTitle(t("nav.ad_studio_example_briefs", { defaultValue: "Ad Studio - Example Brief Library" }));
    } else if (adCatalog === "templates") {
      setTitle(t("nav.ad_studio_default_templates", { defaultValue: "Ad Studio - Default Templates" }));
    } else if (adCatalog === "projects") {
      setTitle(t("nav.ad_studio_all_projects", { defaultValue: "Ad Studio - All Projects" }));
    } else if (path.startsWith("/create/ad")) {
      // AppShell TopBar is the page top heading — append Editor Canvas on creative routes.
      const isEditorCanvas =
        path !== "/create/ad" &&
        !path.startsWith("/create/ad/animated");
      setTitle(
        isEditorCanvas
          ? t("nav.ad_studio_editor_canvas", {
              defaultValue: "Ad Studio · Editor Canvas",
            })
          : t("nav.ad_studio", { defaultValue: "Ad Studio" }),
      );
    } else if (path.startsWith("/create/story-engine")) {
      setTitle(path === '/create/story-engine/stories' ? 'AI Story Engine - My Stories' : new URLSearchParams(location.search).get('mode')==='footage'?'AI Story Engine · Footage stories':'AI Story Engine');
    } else if (path.startsWith("/create/clip")) {
      const mode=path==='/create/clip'&&clipStudioV3Enabled(import.meta.env.VITE_CLIP_STUDIO_V3)?clipEntryMode(new URLSearchParams(location.search)):null;
      setTitle(mode==='footage'?"Clip Studio - Edit Footage":mode?`Clip Studio · ${clipStudioModes.find(item=>item.id===mode)?.title}`:t("nav.clip_editor"));
    } else {
      setTitle(pathMap[path] || t("nav.dashboard"));
    }
  }, [location.pathname, location.search, adCatalog, t]);

  const subtitle = useMemo(() => {
    if (isDashboard) {
      return t("dashboard.header.subtitle", {
        defaultValue: "Your content is trending up across all platforms.",
      });
    }
    if (isLibrary) {
      return t("content_library.asset_subtitle", {
        defaultValue: "Browse your uploads, creative projects and saved media.",
      });
    }
    if (isFeed) {
      return t("home.header.subtitle", {
        defaultValue: "Your daily command center for stills, clips, Live posts, and growth.",
      });
    }
    if (isAnalytics) {
      return t("analytics.description", {
        defaultValue: "Track still, clip, and Live performance across YouTube, Instagram, TikTok, and Facebook.",
      });
    }
    if (isImageStudio) {
      return t("image_studio.header.subtitle", {
        defaultValue: "Generate images and memes with AI.",
      });
    }
    if (isTemplateCanvas) return t("ad_studio.header.template_subtitle", {defaultValue:"Brief, concepts, and editable static templates"});
    if (isBrandKit) {
      return t("brand_kit.header.subtitle", {
        defaultValue: "Manage your brand identity, products, and creative assets.",
      }) || "Manage your brand identity, products, and creative assets.";
    }
    if (isAdStudio) {
      return t("ad_studio.header.subtitle", {
        defaultValue: "Create, edit, and manage your advertisements and campaigns.",
      }) || "Create, edit, and manage your advertisements and campaigns.";
    }
    if (isCreateHub) {
      return t("create.header.subtitle", {
        defaultValue: "Pick a studio and start creating.",
      });
    }
    if (isStoryLibrary) return t('story_engine.library.subtitle',{defaultValue:'Continue your stories and manage their production.'});
    if (isStoryEngine) {
      return t('story_engine.header.subtitle',{defaultValue:'Develop your story, plan its scenes and create an editable video.'});
    }
    if (isClipFootage) {
      return t("clip_editor.footage.subtitle", {defaultValue:"Import your footage, arrange the sources and open a new editing project."});
    }
    if (isClipEditor) {
      return t("clip_editor.header.subtitle", {
        defaultValue: "Upload and edit short-form clips.",
      });
    }
    if (isNotifications) {
      return t("notifications.header.subtitle", {
        defaultValue: "Generation, moderation, and system updates from your account.",
      });
    }
    return undefined;
  }, [
    isDashboard,
    isLibrary,
    isFeed,
    isAnalytics,
    isImageStudio,
    isAdStudio,
    isBrandKit,
    isTemplateCanvas,
    isCreateHub,
    isClipEditor,
    isStoryEngine,
    isStoryLibrary,
    isClipFootage,
    isNotifications,
    t,
  ]);

  const titleIcon = isDashboard ? (
    <LayoutDashboard className="h-4 w-4" />
  ) : isLibrary ? (
    <Clapperboard className="h-4 w-4" />
  ) : isFeed ? (
    <Home className="h-4 w-4" />
  ) : isAnalytics ? (
    <BarChart3 className="h-4 w-4" />
  ) : isImageStudio ? (
    <Sparkles className="h-4 w-4" />
  ) : isBrandKit ? (
    <Palette className="h-4 w-4" />
  ) : isAdStudio ? (
    <Megaphone className="h-4 w-4" />
  ) : isStoryEngine ? (
    <Clapperboard className="h-4 w-4" />
  ) : isClipEditor ? (
    <Video className="h-4 w-4" />
  ) : isCreateHub ? (
    <LayoutGrid className="h-4 w-4" />
  ) : isPostDetail ? (
    <FileImage className="h-4 w-4" />
  ) : isProfile ? (
    <User className="h-4 w-4" />
  ) : isNotifications ? (
    <Bell className="h-4 w-4" />
  ) : (
    <LayoutGrid className="h-4 w-4" />
  );

  const dense =
    isLibrary ||
    isFeed ||
    isAnalytics ||
    isImageStudio ||
    isAdStudio ||
    isBrandKit ||
    isCreateHub ||
    isClipEditor ||
    isStoryEngine ||
    isPostDetail ||
    isDashboard ||
    isNotifications;

  return (
    <AppShell title={isTemplateCanvas ? t("nav.ad_studio_template_canvas",{defaultValue:"Ad Studio · Template Canvas"}) : campaignStageTitle ? `Ad Studio · ${campaignStageTitle}` : title} subtitle={subtitle} titleIcon={titleIcon} dense={dense} contentClassName={isCanvas ? "ad-canvas-shell" : isClipEditor && clipStudioV3Enabled(import.meta.env.VITE_CLIP_STUDIO_V3) ? "clip-studio-shell pt-1 md:pt-1" : isStoryEngine || isTemplateReview || adCatalog === "templates" ? "pt-1 md:pt-1" : undefined} animateContent={!isTemplateReview&&!isStoryEngine}>
      <Outlet context={{setCanvasHeader} satisfies StudioCanvasHeaderContext} />
    </AppShell>
  );
}
