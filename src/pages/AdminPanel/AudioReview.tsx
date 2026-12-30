import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, ShieldAlert, TriangleAlert, X } from "lucide-react";
import { apiGatewayInstance as api } from "../../services/api/interceptors";
import { Button } from "../../components/ui/button";
import type { CatalogAudioAsset } from "../../services/audioCatalogApi";

const base = "/admin/content/audio-catalog";
type Item = CatalogAudioAsset & {
  publicationStatus: string;uatEligible?:boolean;uatOnly?:boolean;warnings?:string[];technicalStatus?:string;sourceCategory?:string;suggested?:unknown;packageId?:string;
  license: { status: string };
  review: { quality: string };
};
type Detail = Item & {
  holds: string[];
  pilotAdvice?: {packageId:string; suggested:Record<string,unknown>;findings:Array<{classification:string;humanReview:string;handling:string;measurement:string}>};
  candidate: {
    checksum: { sha256: string };
    source: { assetId: string; revision?: string };
    metadata: {
      measured: {
        bitDepth?: number;
        integratedLufs?: number;
        truePeakDb?: number;
      };
    };
    license: { evidence: { kind: string; sha256: string }[] };
  };
};
type Job = {
  id: string;
  package_id: string;
  status: string;
  total: number;
  processed: number;
};
const path = (id: string) => base + "/assets/" + encodeURIComponent(id);
export default function AudioReview() {
  // Only the authenticated, admin-only capabilities endpoint may unlock the review queue.
  const [selected,setSelected]=useState<Item[]>([]),[total,setTotal]=useState(0),[owner,setOwner]=useState(""),[reviewFilter,setReviewFilter]=useState(""),[search,setSearch]=useState(""),[reload,setReload]=useState(0);
  const [reviewed,setReviewed]=useState<Record<string,number>>({});
  const [action,setAction]=useState("eligibility"),[reason,setReason]=useState(""),[confirmed,setConfirmed]=useState<string[]>([]),[busy,setBusy]=useState(false),[results,setResults]=useState<string[]>([]),[checked,setChecked]=useState(false);
  const [authorized,setAuthorized]=useState(false);
  const [category,setCategory]=useState("");
  const [jobs, setJobs] = useState<Job[]>([]),
    [batch, setBatch] = useState(""),
    [page, setPage] = useState(1),
    [items, setItems] = useState<Item[]>([]),
    [id, setId] = useState(""),
    [more, setMore] = useState(false),
    [error, setError] = useState(""),
    [summary, setSummary] = useState("");
  useEffect(() => {
    const c = new AbortController();
    const signal = c.signal;
    void api
      .get(base + "/capabilities", { signal })
      .then(async (r) => {
        if (!r.data.available) {
          setError("Audio review is waiting for catalog activation.");
          return;
        }
        if (signal.aborted) return;
        setAuthorized(true);
        if(r.data.localUat)setOwner((await api.get(base+"/uat/configuration",{signal})).data.owner);
        const response = await api.get(base + "/imports", { signal });
        setJobs(response.data.items);
        setBatch("all");
      })
      .catch((err) => {
        if (!signal.aborted)
          setError(
            err.response?.status===403?"Administrator access required. Sign in with your NxClip admin account.":err.response?.status===401?"Your session expired. Please sign in again.":"The admin service could not load the audio catalog.",
          );
      });
    return () => c.abort();
  }, []);
  useEffect(() => {
    if (!batch) return;
    const c = new AbortController();
    const signal = c.signal;
    setSelected([]);setChecked(false);setConfirmed([]);setItems([]);
    setId("");
    setSummary("");
    setError("");
    const job = jobs.find((x) => x.package_id === batch);
    if (job)
      void api
        .get(base + "/imports/" + job.id, { signal })
        .then(({ data }) => {
          if (!signal.aborted)
            setSummary(
              [
                data.status,
                data.processed + " / " + data.total + " staged",
                data.report.validatedAssets + " checked",
                data.report.duplicates.length + " duplicates",
                data.failure,
              ]
                .filter(Boolean)
                .join(" · "),
            );
        })
        .catch(() => {
          if (!signal.aborted) setError("Batch findings unavailable.");
        });
    void api
      .get(base + "/assets", { params: { packageId: batch==="all"?undefined:batch, page,category:category||undefined,q:search||undefined,...(reviewFilter?{[reviewFilter.split("=")[0]]:reviewFilter.split("=")[1]}:{}) }, signal })
      .then(({ data }) => {
        if (signal.aborted) return;
        setTotal(data.total??data.items.length);setItems(data.items);
        setId(data.items[0]?.id || "");
        setMore(data.hasMore);
      })
      .catch(() => {
        if (!signal.aborted) setError("Unable to read draft recordings.");
      });
    return () => c.abort();
  }, [batch, page, jobs,category,search,reviewFilter,reload]);
  async function run(dryRun:boolean){
    if(busy||!selected.length)return;
    if(action.endsWith('-review')&&selected.some(x=>reviewed[x.id]!==x.revision||!!x.warnings?.length||x.license.id!=='CC0-1.0')){setResults(['Review each selected recording or remove flagged items.']);return;}
    setBusy(true);setChecked(false);
    try{
      const {data}=await api.post(base+'/bulk',{action,owner,reason,dryRun,confirm:!dryRun,expiresAt:new Date(Date.now()+24*3600000).toISOString(),items:selected.map(x=>({id:x.id,expectedRevision:x.revision,review:{localEvidenceReviewed:confirmed.includes(x.id),confirmReviewed:reviewed[x.id]===x.revision,decision:"approved",...(action==="rights-review"?{commercialUse:true,redistribution:true,attributionRequired:false,recordingRights:"verified",compositionRights:"verified"}:{}),...(action==="quality-review"?{fullRecordingReviewed:reviewed[x.id]===x.revision}:{})}}))},{timeout:180000});
      setResults(data.results.map((v:{id:string;ok:boolean;message?:string;holds?:string[]})=>(selected.find(x=>x.id===v.id)?.title??v.id)+" · "+(v.message||v.holds?.join(", ")||(v.ok?(dryRun?"Eligible":"Saved"):"Blocked"))));
      setChecked(dryRun&&action!=="eligibility"&&data.results.every((v:{ok:boolean})=>v.ok));
      if(!dryRun)setReload(n=>n+1);
    }catch{setResults(["Could not confirm the operation. Check history before retrying."])}finally{setBusy(false)}
  }
  if(!authorized) return <main className="mx-auto max-w-xl p-8 space-y-4"><h1>Audio review</h1>{error?<><p role="alert" className="text-amber-400">{error}</p><Link className="text-sky-300" to="/my-content?catalog=audio">Open creator Audio Library</Link></>:<p>Checking administrator access…</p>}</main>;
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-4 text-sm text-foreground">
      <Link className="inline-flex items-center gap-2 text-sky-300" to="/admin">
        <ArrowLeft size={15} />
        Admin
      </Link>
      <h1 className="text-xl font-semibold">Audio review</h1>
      {error && (
        <p role="alert" className="flex gap-2 text-amber-400">
          <TriangleAlert size={16} />
          {error}
        </p>
      )}
      <select aria-label="Category" className="rounded-lg border bg-card p-2 mr-2" value={category} onChange={e=>{setCategory(e.target.value);setPage(1)}}>
      <option value="">All categories</option>{["music","ambience","effects","transitions"].map(k=><option key={k} value={k}>{k}</option>)}</select>
      {jobs.length ? (
        <select
          className="max-w-full rounded-lg border bg-card p-2"
          aria-label="Import batch"
          value={batch}
          onChange={(e) => {
            setPage(1);
            setBatch(e.target.value);
          }}
        >
          <option value="all">All batches</option>
          {jobs.map((j) => (
            <option key={j.id}>{j.package_id}</option>
          ))}
        </select>
      ) : (
        !error && <p>No imported batches to review.</p>
      )}
      <div className="flex flex-wrap gap-2 items-center">
      <input aria-label="Search recordings" placeholder="Search recordings" className="rounded border bg-background p-2" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/>
      <select className="rounded border bg-background p-2" aria-label="Review status" value={reviewFilter} onChange={e=>{setReviewFilter(e.target.value);setPage(1)}}>
      <option value="">All statuses</option>{['quality=pending','quality=approved','rights=pending','rights=approved','status=published','status=draft','warning=true','uat=true','rejected=true','quarantined=true'].map(x=><option key={x} value={x}>{x.replace('=',' · ')}</option>)}</select>
      <span>{total} recordings · {selected.length} selected</span></div>
      {summary&&<p className="text-muted-foreground">{summary}</p>}
      <fieldset disabled={busy} className="space-y-2 rounded-xl border p-3">
       <div className="flex items-center gap-3 flex-wrap"><button onClick={()=>{setSelected(items.filter(x=>action!=='uat-enable'||x.uatEligible));setChecked(false);setConfirmed([])}}>Select eligible on page</button>
       <button onClick={()=>{setSelected([]);setChecked(false);setConfirmed([])}}>Clear</button>
       <select className="bg-background p-2" aria-label="Bulk action" value={action} onChange={e=>{setAction(e.target.value);setReviewed({});setChecked(false);setConfirmed([]);setResults([])}}>
       <option value="eligibility">Check publication eligibility</option>
       {owner&&<><option value="uat-enable">Enable for Local UAT</option><option value="uat-revoke">Revoke local UAT</option></>}
       <option value="quality-review">Quality approval</option><option value="rights-review">Rights approval</option><option value="publish">Publish reviewed recordings</option><option value="unpublish">Unpublish</option></select>
       <Button disabled={!selected.length} onClick={()=>run(true)}>Check selection</Button></div>
       {action.endsWith("-review")&&selected.map(x=><label className="block text-xs" key={x.id}><input type="checkbox" checked={reviewed[x.id]===x.revision} disabled={!!x.warnings?.length||x.license.id!=="CC0-1.0"} onChange={e=>{setChecked(false);setReviewed({...reviewed,[x.id]:e.target.checked?x.revision:0})}}/> {x.title} · {x.warnings?.length||x.license.id!=="CC0-1.0"?"Use individual review":action==="quality-review"?"I heard the full original and approve its quality.":"I checked all evidence, composition and recording rights for commercial redistribution without required attribution."}</label>)}
       {action.startsWith('uat')&&<p>Local account {owner} · 24 hours · Commercial review unchanged</p>}
       {checked&&<><input className="rounded border bg-background p-2" placeholder="Administrative reason" value={reason} onChange={e=>setReason(e.target.value)}/>
       {action==='uat-enable'&&selected.map(x=><label className="block" key={x.id}><input type="checkbox" checked={confirmed.includes(x.id)} onChange={e=>setConfirmed(e.target.checked?[...confirmed,x.id]:confirmed.filter(id=>id!==x.id))}/> Evidence supports local evaluation of {x.title}</label>)}
       <Button disabled={!reason.trim()||action==="uat-enable"&&!selected.every(x=>confirmed.includes(x.id))} onClick={()=>{if(window.confirm(action+" · "+selected.length+" recordings?"))void run(false)}}>Confirm {action}</Button></>}
       <div role="status" className="max-h-28 overflow-auto text-xs">{results.map((r,i)=><p key={i}>{r}</p>)}</div>
      </fieldset>
      <div className="grid gap-4 md:grid-cols-[minmax(250px,1fr)_2fr]">
        <div className="min-w-0">
          <div className="max-h-56 overflow-auto md:max-h-[62vh]">
            {items.map((x) => (
              <div key={x.id} className="flex items-center gap-2"><input aria-label={"Select "+x.title} type="checkbox" disabled={busy} checked={selected.some(v=>v.id===x.id)} onChange={e=>{setSelected(e.target.checked?[...selected,x]:selected.filter(v=>v.id!==x.id));setChecked(false);setConfirmed([])}}/>
              <button
                key={x.id}
                onClick={() => setId(x.id)}
                aria-pressed={id === x.id}
                className="block w-full rounded-lg border border-transparent p-2 text-left hover:bg-muted aria-pressed:border-amber-200/40 aria-pressed:bg-amber-200/10"
              >
                {x.title}
                <span className="block text-xs text-muted-foreground">
                  {x.category} · {x.review.quality} · {x.license.status} rights
                </span>
                <small>{x.source.creator} · {((x.metadata.measured?.durationMs??0)/1000).toFixed(2)}s · {x.technicalStatus} {x.uatOnly?" · UAT only":""}</small>
                <span className="block text-xs text-amber-400">{x.warnings?.join(" · ")}</span>
              </button></div>
            ))}
          </div>
          {!!items.length && (
            <div className="flex items-center justify-between py-2">
              <Button
                variant="ghost"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              {page}
              <Button
                variant="ghost"
                disabled={!more}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
        {id && (
          <Recording
            key={id}
            id={id}
            update={(item) => {
              setChecked(false);setSelected(rows=>rows.filter(x=>x.id!==item.id));
              setItems((list) =>
                list.map((old) => (old.id === item.id ? item : old)),
              )
            }}
          />
        )}
      </div>
    </main>
  );
}
function Recording({
  id,
  update,
}: {
  id: string;
  update: (item: Item) => void;
}) {
  const [item, setItem] = useState<Detail>(),
    [src, setSrc] = useState(""),
    [version, setVersion] = useState("preview"),
    [peakReviewed, setPeakReviewed] = useState(false),
    [peaks, setPeaks] = useState<number[]>([]),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [reason, setReason] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [territory, setTerritory] = useState(""),
    [played, setPlayed] = useState(false);
  const audio=useRef<HTMLAudioElement>(null);
  const url = path(id);
  useEffect(() => {
    const c = new AbortController();
    const signal = c.signal;

    void api
      .get(url, { signal })
      .then(({ data }) => {
        if (!signal.aborted) setItem(data);
      })
      .catch(() => {
        if (!signal.aborted) setNotice("Unable to load this recording.");
      });
    void api
      .get(url + "/waveform", { signal })
      .then(({ data }) => {
        if (!signal.aborted) setPeaks(data.peaks);
      })
      .catch(() => {
        if (!signal.aborted) setNotice("Waveform unavailable.");
      });
    return () => {
      c.abort();
    };
  }, [url]);
  useEffect(() => {
    const c = new AbortController();
    const signal = c.signal;
    let object = "";
    setSrc("");
    setNotice("");
    void api
      .get(
        url +
          (version === "preview"
            ? "/preview"
            : "/recording?version=" + version),
        { responseType: "blob", signal },
      )
      .then(({ data }) => {
        if (!signal.aborted) {
          object = URL.createObjectURL(data);
          setSrc(object);
        }
      })
      .catch(() => {
        if (!signal.aborted)
          setNotice("This listening version is unavailable.");
      });
    return () => {
      c.abort();
      if (object) URL.revokeObjectURL(object);
    };
  }, [url, version]);
  async function evidence(i: number, hash: string) {
    try {
      const r = await api.get(url + "/evidence/" + i, {
        responseType: "arraybuffer",
      });
      const actual = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", r.data)),
        (v) => v.toString(16).padStart(2, "0"),
      ).join("");
      if (actual !== hash) throw Error();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([r.data], { type: "application/octet-stream" }),
      );
      link.download = "evidence-" + hash + ".txt";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch {
      setNotice(
        "Evidence unavailable or checksum mismatch. Do not approve rights.",
      );
    }
  }
  if (!item) return <p>{notice || "Loading recording…"}</p>;
  const m = item.candidate.metadata.measured,
    locked = ["published", "takedown"].includes(item.publicationStatus) || busy;
  const music = item.category === "music";
  const warning = (m.truePeakDb ?? 0) > 0 || !!item.warnings?.includes('CLIPPING_RISK');
  const proposal=item.pilotAdvice?.suggested;
  const proposed=(key:string)=>String(proposal?.[key]??'');
  const proposedEnergy=proposed('energy')||proposed('intensity');
  const reviewed=item.metadata.manuallyReviewed;
  const tags = item.metadata.manuallyReviewed as
    | (NonNullable<CatalogAudioAsset["metadata"]["manuallyReviewed"]> & {
        pacing?: string;
        narrationCompatibility?: string;
        cinematicTags?: string[];
      })
    | undefined;
  async function save(action: string, body: Record<string, unknown>) {
    if (!item || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const result = await api.request({method: action ? "POST" : "PATCH", url: action ? url + "/" + action : url, data:{
        expectedRevision: item.revision,
        ...body,
      }});
      update(result.data);
      setItem((await api.get(url)).data);
      setConfirmed(false);
      setReason("");
    } catch {
      setNotice(
        "Check the latest review state before retrying. Refresh this batch.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap justify-between gap-1">
        <h2 className="font-semibold">{item.title}</h2>
        <span>
          {item.category} · {item.publicationStatus}
        </span>
      </div>
      <a
        className="text-sky-300"
        href={item.source.pageUrl}
        target="_blank"
        rel="noreferrer"
      >
        {item.source.creator} · Source
      </a>
      <svg
        preserveAspectRatio="none"
        onClick={e=>{const a=audio.current;const rect=e.currentTarget.getBoundingClientRect();if(a&&Number.isFinite(a.duration))a.currentTime=a.duration*Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width))}}
        viewBox="0 0 256 40"
        className="w-full cursor-pointer text-teal-300"
        aria-label="Recording waveform"
      >
        {peaks.map((p, i) => (
          <line
            key={i}
            x1={i}
            x2={i}
            y1={20 - p * 19}
            y2={20 + p * 19}
            stroke="currentColor"
            strokeWidth=".75"
          />
        ))}
      </svg>
      <div className="flex flex-wrap gap-2">
        {["preview", "original", ...(warning ? ["attenuated"] : [])].map(
          (v) => (
            <Button
              key={v}
              variant={version === v ? "default" : "outline"}
              aria-pressed={version === v}
              onClick={() => {
                if (v !== version) {
                  setSrc("");
                  setVersion(v);
                }
              }}
            >
              {v === "preview"
                ? "Preview"
                : v === "original"
                  ? "Full original"
                  : item.candidate.checksum.sha256.startsWith("1f814abaf5ab48f2")?"Review copy −4.5 dB":"Review copy −4 dB"}
            </Button>
          ),
        )}
      </div>
      {src && (
        <audio ref={audio}
          controls
          className="w-full"
          src={src}
          aria-label={version + " · " + item.title}
          onEnded={(e) => {
            const player = e.currentTarget;
            if (
              !music ||
              (version === "original" &&
                player.played.length === 1 &&
                player.played.start(0) < 0.25 &&
                player.played.end(0) >= player.duration - 0.25)
            )
              setPlayed(true);
          }}
        />
      )}
      <p className="text-xs text-muted-foreground">
        {[
          item.metadata.measured &&
            item.metadata.measured.durationMs / 1000 + " s",
          item.metadata.measured?.codec,
          item.metadata.measured?.sampleRateHz + " Hz",
          item.metadata.measured?.channels + " ch",
          m.bitDepth && m.bitDepth + " bit",
          m.integratedLufs == null
            ? "LUFS unavailable"
            : m.integratedLufs + " LUFS",
          m.truePeakDb != null && m.truePeakDb + " dBTP",
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {warning && (
        <div
          role="alert"
          className="rounded-lg border border-amber-500/30 p-3 text-sm text-amber-400"
        >
          <TriangleAlert className="inline" size={16} /> Original peak 
          {m.truePeakDb} dBTP. Listen for distortion at a low volume. The
          quieter copy leaves the original unchanged.
          {music && (
            <label className="mt-2 flex items-center gap-2">
              <input
                type="checkbox"
                checked={peakReviewed}
                onChange={(e) => setPeakReviewed(e.target.checked)}
              />
              I reviewed the original for clipping.
            </label>
          )}
        </div>
      )}
      {music && (
        <dl className="grid grid-cols-2 gap-2 text-xs">
          {Object.entries({
            Genre: tags?.genres?.join(", "),
            Mood: tags?.moods?.join(", "),
            Energy: tags?.energy,
            Pacing: typeof tags?.pacing === "string" ? tags.pacing : undefined,
            Instrumentation:
              tags?.instrumental === undefined
                ? undefined
                : tags.instrumental
                  ? "Instrumental"
                  : "Vocal",
            Narration:
              typeof tags?.narrationCompatibility === "string"
                ? tags.narrationCompatibility
                : undefined,
            Loop: tags?.loopSuitability,
            "Cinematic use": Array.isArray(tags?.cinematicTags)
              ? tags.cinematicTags.join(", ")
              : undefined,
          }).map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{value || "Unreviewed"}</dd>
            </div>
          ))}
        </dl>
      )}
      <details className="break-all text-xs">
        <summary>Source and verification</summary>
        {item.candidate.source.assetId}
        <br />
        {item.candidate.source.revision}
        <br />
        SHA-256 {item.candidate.checksum.sha256}
        <br />
        {item.holds.join(" · ")}
      </details>
      {notice && (
        <p role="alert" className="text-amber-400">
          {notice}
        </p>
      )}
      {item.warnings?.includes("SPEECH_PRIVACY_REVIEW") && <p role="alert" className="text-sm text-amber-400"><TriangleAlert className="inline" size={15}/> Possible identifiable speech. Check permissions before use. Local testing and publication are blocked.</p>}
      {item.pilotAdvice?.findings.map(note=><details key={note.classification} className="text-xs text-amber-400">
        <summary>{note.classification.replaceAll('_',' ')} · {note.humanReview}</summary>
        <p>{note.handling}</p><code className="break-all">{note.measurement}</code>
      </details>)}
      {proposal && <details className="text-sm"><summary>Pilot suggestions · Unreviewed</summary>
        <dl className="grid grid-cols-[1fr_2fr] gap-2 py-2 text-xs">{Object.entries(proposal).map(([k,v])=><div className="contents" key={k}>
          <dt className="capitalize text-muted-foreground">{k.replace(/([A-Z])/g,' $1')}</dt><dd>{v==null?'Unknown':String(v)}</dd></div>)}</dl>
      </details>}
      {item.category!=="ambience" && <details><summary>Review creative tags</summary>
       <form className="grid gap-2 py-2 text-xs sm:grid-cols-2" key={item.revision} onSubmit={e=>{
        e.preventDefault();
        const data=new FormData(e.currentTarget);
        const value=(key:string)=>String(data.get(key)??'').trim();
        const list=(key:string)=>value(key).split(',').map(v=>v.trim()).filter(Boolean);
        void save("",{manuallyReviewed:{...reviewed,genres:list('genres'),moods:list('moods'),energy:value('energy'),cinematicTags:list('cinematicTags'),
         loopSuitability:value('loopSuitability'),instrumental:value('instrumental')?value('instrumental')==='yes':undefined,
         narrationCompatibility:value('narrationCompatibility')||undefined,pacing:value('pacing')||undefined}});
       }}>
        {['genres','moods','cinematicTags','pacing','narrationCompatibility'].map(k=><label key={k} className="grid gap-1 capitalize">{k.replace(/([A-Z])/g,' $1')}
         <input name={k} className="rounded border bg-background p-2" defaultValue={String(Reflect.get(reviewed??{},k)??(k==='cinematicTags'?proposal?.storyTypes??proposal?.subcategory??'':['genres','moods'].includes(k)?proposed(k):''))}/></label>)}
        <label>Energy <select required name="energy" defaultValue={reviewed?.energy??proposedEnergy} className="bg-background p-2"><option value="">Choose</option>{['low','medium','high'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Loop <select name="loopSuitability" defaultValue={reviewed?.loopSuitability??'unknown'} className="bg-background p-2">{['unknown','one-shot','seamless','needs-crossfade'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Instrumental <select name="instrumental" defaultValue={reviewed?.instrumental===undefined?'':reviewed.instrumental?'yes':'no'} className="bg-background p-2"><option value="">Unknown</option><option value="yes">Yes</option><option value="no">No</option></select></label>
        <label><input type="checkbox" required/> I reviewed these tags. Saving resets rights and quality decisions.</label>
        <Button disabled={locked} type="submit">Save reviewed tags</Button>
       </form></details>}
      {item.category==="ambience" && <details><summary>Environment review</summary>
      <form key={item.revision} className="grid gap-2 py-3 sm:grid-cols-2" onSubmit={event=>{
        event.preventDefault();
        const data=new FormData(event.currentTarget);
        const fields=Object.fromEntries(data);
        void save("",{manuallyReviewed:{genres:[],moods:[],...item.metadata.manuallyReviewed,...fields,audibleSpeech:fields.audibleSpeech==="yes",crossfadeMs:Number(fields.crossfadeMs)}});
      }}>
      {Object.entries({environment:["indoor","outdoor"],audibleSpeech:["yes","no"],energy:["low","medium","high"],loopSuitability:["unknown","one-shot","seamless","needs-crossfade"],atmosphere:[],distractingSounds:[],narrationCompatibility:[],crossfadeMs:[]}).map(([field,options])=>{
        const val=Reflect.get(item.metadata.manuallyReviewed??{},field);
        const initial=typeof val==="boolean"?(val?"yes":"no"):val??(field==='environment'?proposed('setting'):field==='energy'?proposedEnergy:field==='atmosphere'?proposed('environmentType'):'');
        return <label key={field} className="grid gap-1 text-xs capitalize">{field.replace(/([A-Z])/g," $1")}
        {options.length?<select className="rounded border bg-background p-2" name={field} required defaultValue={initial}><option value="">Choose…</option>{options.map(v=><option key={v}>{v}</option>)}</select>:<input required className="rounded border bg-background p-2" name={field} defaultValue={initial} maxLength={100} type={field==="crossfadeMs"?"number":"text"} min={0} max={10000}/>}</label>})}
      <p className="text-xs">Saving notes resets approvals. Enter 0 ms for no crossfade.</p><Button type="submit" disabled={locked}>Save review notes</Button></form></details>}
      {item.warnings?.includes("QUIET_INTRO")&&<p role="status" className="text-amber-400">Quiet opening passages · Listen before deciding.</p>}
      <button className="text-sky-300" onClick={()=>{const node=audio.current;if(node){node.currentTime=0;void node.play()}}}>Replay from start</button>
      <details><summary>Classification and source notes</summary><pre className="text-xs whitespace-pre-wrap break-all">{JSON.stringify({source:item.sourceCategory,suggested:item.suggested,reviewed:item.metadata.manuallyReviewed,provenance:Reflect.get(item.candidate,'provenance'),productionSource:Reflect.get(item.candidate,'productionSource')},null,2)}</pre></details>
      <h3>Quality · {item.review.quality}</h3>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={locked || !played || (music && warning && !peakReviewed)}
          onClick={() =>
            save("quality-review", {
              decision: "approved",
              ...(music ? { fullRecordingReviewed: played, peakReviewed } : {}),
            })
          }
        >
          <Check size={15} />
          Approve quality
        </Button>
        <Button
          variant="outline"
          disabled={locked}
          onClick={() => save("quality-review", { decision: "rejected" })}
        >
          <X size={15} />
          Reject quality
        </Button>
      </div>
      {!played && (
        <p className="text-xs text-muted-foreground">
          {music
            ? "Listen to the full original before approving quality."
            : "Listen through the preview before approving quality."}
        </p>
      )}
      <h3>
        {item.license.id} · Rights {item.license.status}
      </h3>
      <div className="flex flex-wrap gap-3">
        {item.candidate.license.evidence.map((e, i) => (
          <button
            className="text-xs text-sky-300"
            key={i}
            onClick={() => evidence(i, e.sha256)}
          >
            {i + 1} · {e.kind}
          </button>
        ))}
      </div>
      {item.license.id === "PUBLIC-DOMAIN-VERIFIED" && (
        <input
          className="w-full rounded border bg-background p-2"
          placeholder="Territory assessment"
          value={territory}
          onChange={(e) => setTerritory(e.target.value)}
        />
      )}
      <label className="block text-xs">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
        />{" "}
        I verified the recording and underlying works for commercial
        redistribution without required attribution.
      </label>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={
            locked ||
            !confirmed ||
            (item.license.id === "PUBLIC-DOMAIN-VERIFIED" && !territory.trim())
          }
          onClick={() =>
            save("rights-review", {
              decision: "approved",
              commercialUse: true,
              redistribution: true,
              attributionRequired: false,
              recordingRights: "verified",
              compositionRights: "verified",
              territoryAssessment: territory,
            })
          }
        >
          Approve rights
        </Button>
        <Button
          variant="outline"
          disabled={locked}
          onClick={() => save("rights-review", { decision: "rejected" })}
        >
          Reject rights
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          className="min-w-0 flex-1 rounded border bg-background p-2"
          aria-label="Quarantine reason"
          maxLength={2000}
          placeholder="Quarantine reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <Button
          variant="outline"
          disabled={busy || !reason.trim()}
          onClick={() => save("quarantine", { reason })}
        >
          <ShieldAlert size={14} />
          Quarantine
        </Button>
      </div>
    </section>
  );
}
