import {toast} from 'sonner';
import {animationReady,animationRequestQuery} from './animationWorkspaceState';
import {AnimationRequestStatus} from './AnimationRequestStatus';
import {GeneratedAnimationPreview} from './GeneratedAnimationPreview';
import {CAMERA_MOTION_PRESETS,CAMERA_MOTION_LABELS,isCameraMotionPreset,type CameraMotionPreset} from '@/lib/storyCore/contracts/camera-motion';
import {AnimationImageLibrary} from './AnimationImageLibrary';
import {AnimationFormatIcon} from './AnimationFormatIcon';
import {animationOutputFormats} from './animationOutputFormats';
import {isClipOutputAspect,type ClipOutputAspect} from '@/lib/storyCore/contracts/clip-video';
import { AuthenticatedMediaPreview } from "@/components/AuthenticatedMediaPreview";
import {
  parseAspectRatio,
} from "@/components/JustifiedGallery";
import { openGeneratedEditingProject } from "./generatedClipProject";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Image as ImageIcon,
  LoaderCircle,
  Upload,
  Check,
  WandSparkles,
  MoveUpRight,
} from "lucide-react";
import {
  contentApi,
  putToUploadUrl,
  type ContentDto,
} from "@/services/apiClient";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { paidVideoRequest } from "@/pages/ImageStudio/lib/videoGenerationRequest";
import {
  validVideoWorkspaceIntent,
  videoWorkspaceRequestId,
} from "./videoWorkspaceIntent";

type Capabilities = Awaited<
  ReturnType<typeof contentApi.getClipStudioCapabilities>
>;
export function ClipAnimationWorkspace({
  mode,
  assetId,
}: {
  mode: "animate" | "ai";
  assetId: string | null;
}) {
  const [query, setQuery] = useSearchParams();
  const navigate = useNavigate();
  const [uploadedImage,setUploadedImage]=useState<ContentDto|null>(null);
  const [source, setSource] = useState<ContentDto | null>(null);
  const [caps, setCaps] = useState<Capabilities | null>(null);
  const [method, setMethod] = useState<"ken_burns" | "i2v">(
    mode === "ai" ? "i2v" : "ken_burns",
  );
  const [duration, setDuration] = useState(6);
  const [cameraMotion,setCameraMotion]=useState<CameraMotionPreset>('push_in');
  const [aspect,setAspect]=useState<ClipOutputAspect>('9:16');
  const [sourceRatio, setSourceRatio] = useState<number | null>(null);
  const [prompt, setPrompt] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [statusAttempt,setStatusAttempt]=useState(0);
  const resumeActive=useRef(false);
  const [project, setProject] = useState<ContentDto | null>(null);
  const [checkingIntent, setCheckingIntent] = useState(true);
  const [intentReadFailed, setIntentReadFailed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const clipId = query.get("clip")||query.get("request");
  const completedProject=animationReady(project);
  const [refreshing,setRefreshing]=useState(false);
  const refreshInFlight=useRef(false);
  const intent = query.get("intent");
  const capability = caps?.methods.find((item) => item.id === method);
  const outputFormats=animationOutputFormats(capability?.aspects);
  const aspectSignature=outputFormats.map(format=>format.value).join(',');
  const motionSignature=capability?.presets.join(',')??'';
  useEffect(()=>{
    if(!clipId&&cameraMotion!=='push_in'&&!capability?.presets.includes(cameraMotion))setCameraMotion('push_in');
  },[clipId,cameraMotion,motionSignature]);
  useEffect(()=>{
    if(!clipId&&outputFormats.length&&!outputFormats.some(format=>format.value===aspect)){
      setAspect(outputFormats[0].value);setConsent(false);
    }
  },[aspectSignature,aspect,clipId]);
  useEffect(() => {
    setSourceRatio(null);
  }, [source?.id]);
  useEffect(() => {
    if (
      !clipId &&
      capability?.durations.length &&
      !capability.durations.includes(duration)
    )
      setDuration(
        capability.durations.includes(6) ? 6 : capability.durations[0],
      );
  }, [capability, duration, clipId]);
  useEffect(() => {
    if (!project || !clipId) return;
    const saved = project.clipEditSpec?.animate;
    if (saved?.mode === "i2v" || saved?.mode === "ken_burns")
      setMethod(saved.mode);
    if (saved?.durationSec) setDuration(saved.durationSec);
    setCameraMotion(isCameraMotionPreset(saved?.cameraMotion)?saved.cameraMotion:'push_in');
    if(isClipOutputAspect(project.clipEditSpec?.aspect))setAspect(project.clipEditSpec.aspect);
    setPrompt(saved?.motionPrompt ?? "");
  }, [project?.id, clipId]);
  useEffect(() => {
    if (clipId) {
      setCheckingIntent(false);
      setIntentReadFailed(false);
      return;
    }
    if (!validVideoWorkspaceIntent(intent)) {
      setQuery(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (!validVideoWorkspaceIntent(next.get("intent")))
            next.set("intent", crypto.randomUUID());
          return next;
        },
        { replace: true },
      );
      return;
    }
    let active = true;
    setCheckingIntent(true);
    setIntentReadFailed(false);
    void contentApi
      .getVideoWorkspaceRequest(intent)
      .then((saved) => {
        if (!active) return;
        if (saved) {
          setProject(saved);
          setQuery(
            (previous) => {
              return animationRequestQuery(previous,saved);
            },
            { replace: true },
          );
        }
      })
      .catch(() => {
        if (active) {
          setIntentReadFailed(true);
          setError(
            "Saved request status could not be verified. Refresh saved state before generating.",
          );
        }
      })
      .finally(() => {
        if (active) setCheckingIntent(false);
      });
    return () => {
      active = false;
    };
  }, [intent, clipId, attempt, setQuery]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void Promise.all([
      contentApi.getClipStudioCapabilities(),
      assetId ? contentApi.getUserContentById(assetId) : Promise.resolve(null),
    ])
      .then(([available, selected]) => {
        if (!active) return;
        setCaps(available);
        if (selected) {
          if (!["image", "meme"].includes(selected.contentType))
            throw new Error("Choose an owned image.");
          setSource(selected);
        }
      })
      .catch((reason) => {
        if (active)
          setError(
            reason instanceof Error ? reason.message : "Images could not load.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [assetId, attempt]);
  // Polling reads saved state only; it never submits or retries provider work.
  useEffect(() => {
    if (!clipId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try {
        const row = await contentApi.getUserContentById(clipId, {
          cacheBust: true,
        });
        if (!active) return;
        setProject(row);
        setQuery(previous=>animationRequestQuery(previous,row),{replace:true});
        if (!animationReady(row)&&(resumeActive.current||((
          row.status === "processing" ||
          row.renderStatus === "processing" ||
          row.renderStatus === "queued"
        ) && !row.animationExecution?.canResume && !['blocked','recovery-required','failed'].includes(row.animationExecution?.phase??''))))
          timer = setTimeout(() => void refresh(), 5000);
      } catch {
        if (active)
          setError(
            "Generation status could not load. Reopen this workspace to check the saved request.",
          );
      }
    };
    void refresh();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [clipId, statusAttempt]);
  useEffect(() => {
    setConsent(false);
  }, [
    source?.id,
    source?.updatedAt,
    prompt,
    duration,
    method,
    capability?.providerId,
    capability?.modelId,
    intent,
  ]);
  async function upload(file: File) {
    setError("");
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 18 * 1024 * 1024
    ) {
      setError("Choose a PNG, JPEG or WebP image up to 18 MB.");
      return;
    }
    setBusy(true);
    try {
      const upload = await contentApi.requestUploadUrl(
        file.name,
        file.type,
        file.size,
      );
      await putToUploadUrl(upload.uploadUrl, file, file.type);
      const row = await contentApi.confirmUpload(
        upload.contentId || upload.assetId,
      );
      setSource(row);
      setUploadedImage(row);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Image upload failed.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function generate() {
    if (
      !source ||
      !capability?.available ||
      !capability.aspects.includes(aspect) ||
      busy ||
      (capability.paid && !consent) ||
      checkingIntent ||
      intentReadFailed ||
      !validVideoWorkspaceIntent(intent)
    )
      return;
    setBusy(true);
    setError("");
    try {
      // Recover by owner-scoped intent before sending another generation POST.
      const accepted = await contentApi.getVideoWorkspaceRequest(intent);
      if (accepted) {
        setProject(accepted);
        setQuery((previous) => {
          return animationRequestQuery(previous,accepted);
        });
        return;
      }
      const approvedProvider =
        capability.providerId === "vertex" || capability.providerId === "xai"
          ? capability.providerId
          : undefined;
      if (capability.paid && (!approvedProvider || !capability.modelId))
        throw new Error(
          "Reload the workspace to verify the AI video provider before generating.",
        );
      const request = paidVideoRequest(
        {
          sourceId: source.id,
          sourceVersion: source.updatedAt || "",
          prompt: `${method}:${prompt}`,
          durationSec: duration,
          aspect,
          providerId: capability.paid ? approvedProvider : undefined,
          modelId: capability.paid ? capability.modelId : undefined,
        },
        null,
        () => videoWorkspaceRequestId(intent),
      );
      const result = await contentApi.animateAsClip(source.id, {
        mode: method,
        motionPrompt: method === "i2v" ? prompt : undefined,
        durationSec: duration,
        ...(method==='ken_burns'&&capability.presets.includes(cameraMotion)?{cameraMotion}:{}),
        ...(caps?.outputFormatsSelectable?{aspect}:{}),
        ...request.authorization,
        allowPaidProvider: capability.paid && consent,
        ...(capability.paid
          ? {
              expectedProvider: approvedProvider,
              expectedModel: capability.modelId,
            }
          : {}),
      });
      setQuery((previous) => {
        const next = new URLSearchParams(previous);
        next.delete("clip");next.set("request", result.contentId);
        next.set("asset", source.id);
        return next;
      });
    } catch (reason) {
      // A failed handoff can still have a saved intent. Recover its identity by reading;
      // never retry generation or navigate into an editor without completed media.
      let retained=false;
      try{
        const saved=await contentApi.getVideoWorkspaceRequest(intent!);
        if(saved){setProject(saved);setQuery(previous=>animationRequestQuery(previous,saved));retained=true;}
      }catch{ /* Keep the original failure and a read-only status refresh. */ }
      if(retained)setError('Your request is saved. Check its status below before starting another animation.');
      else setError(reason instanceof Error?reason.message:typeof reason==='object'&&reason!==null&&'message' in reason?String(reason.message):'AI video could not start. Check the saved request before trying again.');
    } finally {
      setBusy(false);
    }
  }
  async function refreshSavedState(){
    if(refreshInFlight.current)return;refreshInFlight.current=true;setRefreshing(true);
    try{
      const saved=clipId?await contentApi.getUserContentById(clipId,{cacheBust:true}):validVideoWorkspaceIntent(intent)?await contentApi.getVideoWorkspaceRequest(intent):null;
      if(saved){setProject(saved);setQuery(previous=>animationRequestQuery(previous,saved),{replace:true});setError('');}
      else setError('No saved request found.');
    }catch{setError('Could not refresh status. Please try again.');}
    finally{refreshInFlight.current=false;setRefreshing(false);}
  }
  function openSavedRequest(id:string){setProject(null);setError('');setQuery(previous=>{const next=new URLSearchParams(previous);next.delete('clip');next.delete('intent');next.set('request',id);return next;});}
  async function discardRequest(id:string){
    setBusy(true);setError('');
    try{await contentApi.discardAnimation(id);toast.success('Request discarded.');await refreshSavedState();}
    catch{setError('Could not discard this request. It may have already started.');}
    finally{setBusy(false);}
  }
  async function openEditor() {
    if (!completedProject || !project || busy || !project.storageKey || ['queued','processing'].includes(project.renderStatus||'') || project.status==='processing') return;
    setBusy(true);
    setError("");
    try {
      const editing = await openGeneratedEditingProject(project, (request) =>
        contentApi.createClipProject(request),
      );
      navigate(`/create/clip/${editing.id}/edit?step=trim&manual=1`);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "The editing project could not open. Retry to recover the same project.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function recoverSaved() {
    if (!project || busy) return;
    setBusy(true);resumeActive.current=true;setStatusAttempt(value=>value+1);
    setError("");
    try {
      await contentApi.retryAnimate(project.id, {
        mode:
          project.clipEditSpec?.animate?.mode === "i2v" ? "i2v" : "ken_burns",
      });
      await refreshSavedState();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "This saved request needs review before it can continue.",
      );
    } finally {
      resumeActive.current=false;setStatusAttempt(value=>value+1);setBusy(false);
    }
  }
  if (loading||(clipId&&!project&&!error))
    return (
      <div className="grid gap-5 md:grid-cols-2">
        <Skeleton className="aspect-square rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  const imageRatio =
    sourceRatio || parseAspectRatio(source?.aspectRatio) || 9 / 16;
  return (
    <div className="space-y-4">
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)] xl:grid-cols-[minmax(0,1fr)_460px]">
        <section
          className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4"
          aria-label="Animation source"
        >
          {!completedProject&&<div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Source image</h2>
            <span className="max-w-[65%] truncate text-xs text-muted-foreground" title={source?.title}>{source?.title||project?.title||'Choose from your library'}</span>
          </div>}
          {completedProject&&project ? (
            <GeneratedAnimationPreview key={project.id} project={project} source={source} busy={busy} onOpen={()=>void openEditor()} onRecover={()=>void recoverSaved()} onRefresh={()=>void refreshSavedState()} onOpenSaved={openSavedRequest}/>
          ) : source||project ? (
            <div
              className="relative mx-auto overflow-hidden rounded-lg"
              style={{
                aspectRatio: imageRatio,
                width: `min(100%, calc(54dvh * ${imageRatio}))`,
              }}
            >
              <AuthenticatedMediaPreview
                kind="image"
                src={
                  project?.clipEditSpec?.extras?.videoExecution||project?.clipEditSpec?.extras?.stillExecution?`/content/${project.id}/media?variant=animation-source`:
                  source?.imageUrl || source?.cdnUrl || source?.thumbnailUrl || `/content/${source?.id}/media`
                }
                alt={source?.title || project?.title || "Selected animation image"}
                priority
                disableRemoteFallback
                className="h-full w-full object-cover"
                wrapperClassName="absolute inset-0"
                onLoad={(event) => {
                  const image = event.currentTarget as HTMLImageElement;
                  if (image.naturalWidth && image.naturalHeight)
                    setSourceRatio(image.naturalWidth / image.naturalHeight);
                }}
              />
            </div>
          ) : (
            <EmptyState
              icon={ImageIcon}
              title="Choose your starting image"
              description="Select an image below or upload your own."
              className="min-h-64"
            />
          )}
          {!project && (
            <p className="text-center text-xs text-muted-foreground">
              Your original image stays unchanged.
            </p>
          )}
        </section>
        <section
          className="space-y-4 rounded-xl border border-border bg-card p-4 lg:sticky lg:top-4"
          aria-label="Animation settings"
        >
          <div className="space-y-1 border-b border-border pb-3">
            <h2 className="text-sm font-semibold">{completedProject?'Animation details':'Animation settings'}</h2>
            <p className="text-xs text-muted-foreground">
              {completedProject?'Settings used for this clip.':'Choose how your image moves.'}
            </p>
          </div>
          {error&&<p role="alert" className="text-xs leading-relaxed text-destructive">{error}</p>}
          {completedProject?<div className="space-y-3">
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2 space-y-1"><dt className="text-muted-foreground">Method</dt><dd className="font-medium">{method==='i2v'?'AI image-to-video':'Camera motion'}</dd></div>
              {method==='ken_burns'&&<div className="col-span-2 space-y-1"><dt className="text-muted-foreground">Movement</dt><dd className="font-medium">{CAMERA_MOTION_LABELS[cameraMotion]}</dd></div>}
              <div className="space-y-1"><dt className="text-muted-foreground">Duration</dt><dd className="font-medium">{duration} seconds</dd></div>
              <div className="space-y-1"><dt className="text-muted-foreground">Output format</dt><dd className="font-medium">{outputFormats.find(format=>format.value===aspect)?.label||aspect}</dd></div>
            </dl>
            <Button type="button" variant="outline" className="mt-2 min-h-10 w-full text-xs" disabled={busy||!source||project?.status==='processing'||['queued','processing'].includes(project?.renderStatus||'')} onClick={()=>{
              setProject(null);setConsent(false);setQuery(previous=>{const next=new URLSearchParams(previous);next.delete('clip');next.delete('request');next.set('intent',crypto.randomUUID());return next;});
            }}><WandSparkles className="h-3.5 w-3.5"/>Create another animation</Button>
          </div>:<>
          <fieldset disabled={!!clipId || busy} className="space-y-2">
            <legend className="mb-2 text-xs font-medium">
              Animation method
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {caps?.methods.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  aria-pressed={method === item.id}
                  onClick={() => setMethod(item.id)}
                  className={`flex min-h-20 flex-col items-start gap-2 rounded-lg border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary ${method === item.id ? "border-primary/60 bg-primary/10" : "border-border bg-background hover:border-primary/30"}`}
                >
                  <span className="flex w-full items-center justify-between gap-2 text-xs font-semibold">
                    {item.id === "i2v" ? (
                      <WandSparkles className="h-4 w-4 text-primary" />
                    ) : (
                      <MoveUpRight className="h-4 w-4 text-primary" />
                    )}
                    {method === item.id && (
                      <Check className="h-3.5 w-3.5 text-primary" />
                    )}
                  </span>
                  <span className="text-xs font-medium">
                    {item.id === "i2v" ? "AI image-to-video" : "Camera motion"}
                  </span>
                  <span
                    className={`text-[11px] ${item.available ? "text-muted-foreground" : "text-amber-200"}`}
                  >
                    {item.available
                      ? item.paid
                        ? "Generative motion"
                        : "Ken Burns · no AI generation"
                      : "Setup required"}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
          {!capability?.available && (
            <div
              role="status"
              className="space-y-2 rounded-lg border border-amber-500/15 bg-amber-500/5 p-3"
            >
              <p className="text-xs font-medium text-amber-200">
                {method === "i2v"
                  ? "AI video needs local activation"
                  : "This method is not ready"}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {capability?.unavailableReason ||
                  "Available methods could not be verified."}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  className="min-h-10 text-xs"
                  onClick={() => setAttempt((value) => value + 1)}
                >
                  Check again
                </Button>
                {method === "i2v" &&
                  caps?.methods.some(
                    (item) => item.id === "ken_burns" && item.available,
                  ) &&
                  !clipId && (
                    <Button
                      variant="ghost"
                      className="min-h-10 text-xs"
                      onClick={() => setMethod("ken_burns")}
                    >
                      Use camera motion
                    </Button>
                  )}
              </div>
            </div>
          )}
          {method==='ken_burns'&&<fieldset disabled={busy} className="space-y-2">
            <legend className="mb-2 text-xs font-medium">Camera movement</legend>
            <div className="grid grid-cols-2 gap-2">
              {CAMERA_MOTION_PRESETS.filter(value=>capability?.presets.includes(value)||value==='push_in').map(value=><button key={value} type="button" aria-pressed={cameraMotion===value} onClick={()=>setCameraMotion(value)} className={`flex min-h-10 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-primary ${cameraMotion===value?'border-primary/60 bg-primary/10 text-primary':'border-border bg-background hover:border-primary/30'}`}><span>{CAMERA_MOTION_LABELS[value]}</span>{cameraMotion===value&&<Check className="h-3 w-3 shrink-0"/>}</button>)}
            </div>
            <p className="text-[11px] text-muted-foreground">Gentle movement with a smooth start and finish.</p>
          </fieldset>}
          {method === "i2v" && (
            <label className="block space-y-2 text-xs font-medium">
              Creative idea & motion
              <textarea
                value={prompt}
                disabled={!!clipId || busy}
                onChange={(event) => setPrompt(event.target.value)}
                maxLength={2000}
                placeholder="Describe movement, atmosphere and camera direction…"
                className="block min-h-28 w-full resize-y rounded-lg border border-input bg-background p-3 text-sm leading-relaxed placeholder:text-xs"
              />
            </label>
          )}
          <div className="grid grid-cols-2 items-start gap-3">
            <label className="flex min-w-0 flex-col gap-2 text-xs font-medium">
              <span className="!m-0 leading-4">Duration</span>
              <select
                aria-label="Animation duration"
                value={duration}
                disabled={!!clipId || busy || !capability?.durations.length}
                onChange={(event) => {setDuration(Number(event.target.value));setConsent(false);}}
                className="block h-11 min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-xs [&>option]:bg-background [&>option]:text-foreground"
              >
                {capability?.durations.map((value) => (
                  <option key={value} value={value}>{value} seconds</option>
                ))}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-2 text-xs font-medium">
              <span className="!m-0 leading-4">Output format</span>
              <div className="relative"><AnimationFormatIcon aspect={aspect}/>              <select
                aria-label="Animation output format"
                value={aspect}
                disabled={!!clipId || busy || !outputFormats.length}
                onChange={event=>{if(isClipOutputAspect(event.target.value)){setAspect(event.target.value);setConsent(false);}}}
                className="block h-11 min-h-11 w-full min-w-0 rounded-lg border border-input bg-background pl-10 pr-3 text-xs [&>option]:bg-background [&>option]:text-foreground"
              >
                {!outputFormats.length&&<option value={aspect}>Not available</option>}
                {clipId&&!outputFormats.some(format=>format.value===aspect)&&<option value={aspect}>{aspect}</option>}
                {outputFormats.map(format=><option key={format.value} value={format.value}>{format.label}</option>)}
              </select></div>
            </label>
          </div>
          {capability?.paid && capability.available && !clipId && (
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border bg-background p-3 text-xs leading-relaxed">
              <input
                type="checkbox"
                checked={consent}
                disabled={busy}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
              />
              <span>
                I authorize this AI video generation and its provider usage
                charge.
              </span>
            </label>
          )}
          {!clipId && capability?.available && (
            <div className="space-y-2 border-t border-border pt-3">
              <Button
                variant="brand-gradient"
                className="min-h-11 w-full text-sm"
                disabled={
                  busy ||
                  checkingIntent ||
                  intentReadFailed ||
                  !validVideoWorkspaceIntent(intent) ||
                  !source ||
                  !capability.aspects.includes(aspect) ||
                  (capability.paid && !consent)
                }
                onClick={() => void generate()}
              >
                {(busy || checkingIntent) && (
                  <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                )}
                {checkingIntent
                  ? "Checking saved request…"
                  : busy
                    ? "Preparing animation…"
                    : capability.paid
                      ? "Confirm and generate AI clip"
                      : "Generate camera animation"}
              </Button>
              {capability.paid && !consent && (
                <p className="text-xs text-muted-foreground">
                  Confirm the usage consent above to generate.
                </p>
              )}
            </div>
          )}
          </>}
          {project&&!completedProject&&<AnimationRequestStatus project={project} busy={busy||refreshing} onResume={()=>void recoverSaved()} onRefresh={()=>void refreshSavedState()} onOpenSaved={openSavedRequest} onDiscard={discardRequest} onNewDraft={()=>{setProject(null);setConsent(false);setQuery(previous=>{const next=new URLSearchParams(previous);next.delete('clip');next.delete('request');next.set('intent',crypto.randomUUID());return next;});}}/>}
          <p className="text-xs leading-relaxed text-muted-foreground">
            {method === "i2v"
              ? "AI creates motion from your image."
              : "Camera motion gently moves across your image."}{" "}
            Saved clips open as separate editing projects.
          </p>
        </section>
      </div>
      {!clipId && (
        <section
          aria-label="Image library"
          className="space-y-3 rounded-xl border border-border bg-card p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">Image library</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Choose an image for this animation.
              </p>
            </div>
            <input
              ref={input}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
                event.currentTarget.value = "";
              }}
            />
            <Button
              variant="outline"
              className="min-h-10 text-xs"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              <Upload className="h-4 w-4" />
              Upload image
            </Button>
          </div>
          <AnimationImageLibrary selectedId={source?.id} uploadedImage={uploadedImage} disabled={busy} onSelect={setSource}/>
        </section>
      )}
    </div>
  );
}
