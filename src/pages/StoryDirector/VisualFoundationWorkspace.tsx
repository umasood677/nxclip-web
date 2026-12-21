import {continueFoundationBatch} from './continueFoundationBatch';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Check,Clapperboard,ImagePlus,Expand,TriangleAlert,MapPin,MoreHorizontal,Package,Sparkles,UserRound,LoaderCircle,X,Pause,Play} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import {EmptyState} from '@/components/common/EmptyState';
import {AIActivityPanel} from '@/components/ai/AIProcessing';
import {contentApi} from '@/services/apiClient';
import {type MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryReference} from '@/lib/storyCore/contracts/model';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {foundationPreparation,foundationIdentityPolicy,recommendedAuthorityScope,shotReferenceCapacity,projectedReferenceCapacity,continuityGenerationBlockers,type ContinuityPurpose,type FoundationCandidate,type FoundationSubject,type FoundationPreparationTask,type StoryFoundationBatch} from '@/lib/storyCore/contracts/visual-continuity';
import {productionStyleLabel,productionStyleSelection} from '@/lib/storyCore/contracts/production-style';
import {latestFoundationRequest,failedFoundationRequests} from './foundationRequestPresentation';
import {identityRefinementFocus,appearanceRefinementFocus} from './foundationVisualFocus';
import {foundationTileProgress,foundationRequestSuperseded} from './foundationTileProgress';
import {foundationInventory} from './foundationInventory';
import {foundationPortrait,isFoundationPortrait,foundationReferenceApproved,foundationReferenceAction} from './foundationPortrait';
import {foundationEstimate,waitForFoundationEstimate} from './foundationEstimate';
import {foundationRecoveryGate,foundationRecoveryMessage,canAutomaticallyRecoverFoundation,foundationObservationWarning} from './foundationRecovery';
import {StoryEngineNotice} from './StoryEngineNotice';
import {CharacterVisualCarousel} from './CharacterVisualCarousel';
import {characterVisualSlides,type CharacterVisualSlide} from './characterVisualSlides';
import {ReferenceApprovalTag} from './ReferenceApprovalTag';
import {FoundationArtwork} from './FoundationArtwork';
import {FoundationReferencePicker} from './FoundationReferencePicker';
import {CharacterShotGallery} from './CharacterShotGallery';
import {GeneratedFoundationGallery} from './GeneratedFoundationGallery';
import {FoundationDirectionSummary} from './FoundationDirectionSummary';
import {FoundationLookbook,type LookbookFocus} from './FoundationLookbook';
import type {StorySourceOption} from './storyComposerContext';
import './visualFoundation.css';

export type FoundationFocus=LookbookFocus&{variation?:string;purpose?:ContinuityPurpose;referenceId?:string};
export type FoundationNavigationRequest={sequence:number;prepare?:boolean};
type Props={navigationRequest?:FoundationNavigationRequest;onNavigationHandled?:()=>void;masterId:string;direction:MasterStoryDraft;board:StoryProductionWorkspace;sources:StorySourceOption[];disabled:boolean;onChange:(board:StoryProductionWorkspace)=>void;onContinue:(shotIds?:string[])=>void;onRefine:(context:FoundationFocus)=>void;onUpload?:()=>void;intendedShotIds?:string[];contextual?:boolean;focusSubjectId?:string;focusSequence?:number};
type Decision={authorityId:string;subjectId:string;purpose:ContinuityPurpose;shotIds:string[];sourceShotId?:string;foundationId?:string;reference?:StoryReference;expectedVisual?:StoryReference;approveSource?:boolean;candidate:FoundationCandidate;name:string};
type IdentityChoice={tasks:FoundationPreparationTask[];subjectId:string;modes:Record<string,'design-new'>};
type QuoteEntry=StoryFoundationBatch['entries'][number]&{name:string;description:string};
const purposeLabel=(p:ContinuityPurpose)=>p==='full_character_appearance'?'Full appearance':p==='facial_identity'?'Facial identity':p==='wardrobe_only'?'Wardrobe':p==='environment'?'Environment':'Prop / product';
const characterRoleLabel=(role:string)=>role==='lead'?'Main character':role==='supporting'?'Supporting character':role==='extra'?'Background character':role.replaceAll('-',' ');

/** Creator-facing orchestration. Canonical scope, durable requests and immutable approvals stay in Story Core. */
export function VisualFoundationWorkspace({masterId,direction,board,sources,disabled,onChange,onContinue,onRefine,intendedShotIds=[],contextual=false,focusSubjectId,focusSequence,navigationRequest,onNavigationHandled}:Props){
 const plan=useMemo(()=>foundationPreparation(direction,board),[direction,board]),[section,setSection]=useState(plan.subjects.some(s=>s.kind==='character')?'Cast & Characters':'Environments'),[picker,setPicker]=useState<FoundationSubject>(),[providedPicker,setProvidedPicker]=useState(false),[appearanceChoice,setAppearanceChoice]=useState<{subject:FoundationSubject;candidate:FoundationCandidate}>(),[review,setReview]=useState<Decision[]>([]),[preparing,setPreparing]=useState<FoundationPreparationTask[]>(),[quotes,setQuotes]=useState<QuoteEntry[]>(),[estimateError,setEstimateError]=useState(''),[identityChoice,setIdentityChoice]=useState<IdentityChoice>(),[generatedOpen,setGeneratedOpen]=useState(false),[busy,setBusy]=useState(false),[,setPhase]=useState(''),[notice,setNotice]=useState(''),[confirmAffected,setConfirmAffected]=useState(false),[confirmedAppearance,setConfirmedAppearance]=useState<string[]>([]),[preview,setPreviewData]=useState<{reference:StoryReference;name:string;caption?:string}>(),[previewOpen,setPreviewOpen]=useState(false),[failed,setFailed]=useState<string[]>([]),[activityOpen,setActivityOpen]=useState(false),[delivery,setDelivery]=useState<Record<string,'loading'|'ready'|'error'>>({}),[previewAttempts,setPreviewAttempts]=useState<Record<string,number>>({}),[reviewing,setReviewing]=useState(false),[approvalIds,setApprovalIds]=useState<string[]>([]),[discard,setDiscard]=useState<{subject:FoundationSubject;candidate:FoundationCandidate}>(),[removal,setRemoval]=useState<{subject:FoundationSubject;candidate:FoundationCandidate}>(),[executingSubjects,setExecutingSubjects]=useState<string[]>([]),[referenceMotion,setReferenceMotion]=useState(true);
 const openPreview=(value:{reference:StoryReference;name:string;caption?:string})=>{setPreviewData(value);setPreviewOpen(true);};
 const estimateAbort=useRef<AbortController|null>(null);
 useEffect(()=>()=>estimateAbort.current?.abort(),[]);
 const [referenceCheckNotice,setReferenceCheckNotice]=useState('');
 const feedback=notice||referenceCheckNotice;
 const latest=useRef(board),running=useRef(false),approvalRunning=useRef(false),recoveryChecks=useRef<Record<string,number>>({});latest.current=board;
 const failedRequestIds=failedFoundationRequests(board,direction.id);
 const failedIds=new Set([...failed,...(board.visualAuthorities??[]).filter(value=>value.request&&failedRequestIds.has(value.request.id)).map(value=>value.id),...(board.foundationBatches??[]).filter(batch=>batch.directionId===direction.id).flatMap(b=>b.entries.filter(e=>e.state==='failed').map(e=>e.authorityId))].filter(id=>!board.visualAuthorities?.some(a=>a.id===id&&a.visual&&a.request?.status==='completed')));
 const authorities=(board.visualAuthorities??[]).filter(a=>a.directionId===direction.id),currentAuthorities=authorities.filter(a=>!foundationRequestSuperseded(board,direction.id,a.id)),pending=currentAuthorities.filter(a=>a.request&&a.request.status!=='completed'&&!failedIds.has(a.id)),batch=[...(board.foundationBatches??[])].reverse().find(b=>b.directionId===direction.id&&b.entries.some(e=>['queued','generating','reconciling'].includes(e.state))),capacity=direction.shots.map(shot=>{const cap=projectedReferenceCapacity(direction,board,shot);return {shot,...cap,required:cap.projectedRequired,subjects:cap.projectedSubjects};}).filter(c=>(c.exceeded||c.willExceed)&&(!contextual||intendedShotIds.includes(c.shot.id)));
 useEffect(()=>{const subject=plan.subjects.find(s=>s.id===focusSubjectId);if(subject)setSection(subject.kind==='character'?'Cast & Characters':subject.kind==='environment'?'Environments':'Props & Products');},[focusSubjectId,focusSequence]);
 useEffect(()=>{if(!focusSubjectId)return;const frame=requestAnimationFrame(()=>{const tile=[...document.querySelectorAll<HTMLElement>('.vf-subject-card[data-subject]')].find(item=>item.dataset.subject===focusSubjectId);tile?.scrollIntoView({block:'nearest',behavior:'smooth'});tile?.focus({preventScroll:true});});return()=>cancelAnimationFrame(frame);},[focusSubjectId,focusSequence,section]);
 const subjectFor=(id:string)=>plan.subjects.find(s=>s.id===id)!;
 const contextualIds=[...new Set(intendedShotIds.flatMap(id=>{const shot=direction.shots.find(s=>s.id===id);return shot?continuityGenerationBlockers(direction,board,shot).map(b=>b.subjectId):[];}))];
 const subjects=plan.subjects.filter(s=>!contextual||contextualIds.includes(s.id));
 const work=async(label:string,fn:()=>Promise<void>)=>{if(running.current){setNotice('A reference action is already in progress. Review its open dialog or wait for it to finish.');return;}running.current=true;setBusy(true);setPhase(label);setNotice('');try{await fn();}catch(error){setNotice(foundationRecoveryMessage(error));}finally{running.current=false;setBusy(false);setPhase('');setExecutingSubjects([]);}};
 const approvalWork=async(fn:()=>Promise<void>,ids:string[]=[])=>{if(approvalRunning.current)return;approvalRunning.current=true;setApprovalIds(ids);setReviewing(true);setNotice('');try{await fn();}catch(error){setNotice(foundationRecoveryMessage(error));}finally{approvalRunning.current=false;setReviewing(false);setApprovalIds([]);}};
 const command=(shotId:string)=>({directionId:direction.id,shotId,expectedVersion:latest.current.version});
 const imageKey=(ref:StoryReference)=>[ref.kind,ref.id,ref.version,ref.contentHash].join(':');
 const art=(ref:StoryReference,name:string,bounded=false)=>{const source=sources.find(s=>s.id===ref.id&&s.reference.kind===ref.kind);return <FoundationArtwork native bounded={bounded} key={imageKey(ref)+':'+(previewAttempts[imageKey(ref)]??0)} onLoad={()=>setDelivery(values=>({...values,[imageKey(ref)]:'ready'}))} onError={()=>setDelivery(values=>({...values,[imageKey(ref)]:'error'}))} src={(source?.mediaPath??`/content/${ref.id}/media`)+((previewAttempts[imageKey(ref)]??0)>0?((source?.mediaPath?.includes('?')?'&':'?')+'_preview='+previewAttempts[imageKey(ref)]):'')} alt={name} loading="lazy" loadingCompact disableRemoteFallback placeholderAspectRatio="1.3333"/>;};
 const compatible=(subject:FoundationSubject,purpose:ContinuityPurpose,seed?:string)=>recommendedAuthorityScope(direction,subject.id,purpose,seed??subject.shotIds[0]);
 const needsAppearance=(subjectId:string,ids:string[])=>subjectFor(subjectId)?.kind==='character'&&ids.some(id=>{const shot=direction.shots.find(s=>s.id===id);return !shot?.cast?.some(c=>c.characterId===subjectId)&&!shot?.continuity?.appearanceContext?.trim();})&&!confirmedAppearance.includes(subjectId);
 const confirmAppearances=(entries:Array<{subjectId:string;shotIds:string[]}>)=>[...new Set(entries.filter(e=>needsAppearance(e.subjectId,e.shotIds)).map(e=>e.subjectId))];
 useEffect(()=>{setReview([]);setQuotes(undefined);setPreparing(undefined);setConfirmedAppearance([]);},[plan.directionHash]);
 const recover=async(authorityId:string,manual=false)=>{
  const a=latest.current.visualAuthorities?.find(a=>a.id===authorityId);if(!a?.request)return;
  const outcome=await foundationRecoveryGate.run(masterId,async()=>{
   recoveryChecks.current[a.request!.id]=(recoveryChecks.current[a.request!.id]??0)+1;
   return contentApi.storyDirector.productionCommand<StoryProductionWorkspace|{status:string;board:StoryProductionWorkspace}>(masterId,'foundation/recover',{...command(a.shotIds[0]),authorityId});
  },{manual});
  if(!('value' in outcome)){if(manual)setNotice('Saved reference checks are paused briefly. Your artwork is retained.');return;}
  const result=outcome.value,current='phase' in result?result:result.board;latest.current=current;onChange(current);
  if(!('phase' in result)&&result.status==='unavailable')setNotice('No saved result is available. No generation was retried.');
  if(!('phase' in result)&&result.status==='failed'){recoveryChecks.current[a.request.id]=12;setFailed(ids=>[...new Set([...ids,authorityId])]);}
  return result;
 };
 const checkSubjectRequests=async(subjectId:string)=>{
  const requests=(latest.current.visualAuthorities??[]).filter(value=>value.directionId===direction.id&&value.subjectId===subjectId&&value.request&&value.request.status!=='completed');
  let unresolved=false;
  for(const value of requests){const result=await recover(value.id,true);if(!result||!('phase' in result)&&!['failed','completed'].includes(result.status)){unresolved=true;break;}}
  if(!unresolved)setNotice('Saved requests checked. No new generation was sent. Review a fresh estimate to prepare the appearance.');
 };
 // One stable completion-scheduled loop; renders never create another recovery timer.
 const observer=useRef({recover,onChange});observer.current={recover,onChange};
 useEffect(()=>{
  let alive=true,timer:ReturnType<typeof setTimeout>|undefined,passes=0,checkFailures=0;
  setReferenceCheckNotice('');
  const next=(delay:number)=>{if(alive)timer=setTimeout(()=>void poll(),delay);};
  const poll=async()=>{
   if(!alive)return;if(document.hidden||running.current||approvalRunning.current){next(10000);return;}
   if(++passes>120)return;
   let delay=5000;
   try{
    const read=await foundationRecoveryGate.run(masterId+':read',()=>contentApi.storyDirector.productionGet(masterId));
    if(!alive)return;if(!('value' in read)){next(read.wait);return;}
    const current=read.value;if(!current)return;latest.current=current;observer.current.onChange(current);
    const failedRequests=failedFoundationRequests(current,direction.id);
    const unresolved=(current.visualAuthorities??[]).filter(a=>a.directionId===direction.id&&a.request&&a.request.status!=='completed'&&!failedRequests.has(a.request.id)&&!foundationRequestSuperseded(current,direction.id,a.id));
    const candidate=unresolved.find(a=>canAutomaticallyRecoverFoundation(a.request!.status,recoveryChecks.current[a.request!.id]??0));
    if(candidate){await observer.current.recover(candidate.id);checkFailures=0;if(alive)setReferenceCheckNotice('');}
    else if(!unresolved.length){if(alive)setReferenceCheckNotice('');return;} // Opening/reopening the inspector observes saved work only; queued work needs explicit Continue.
    else {if(alive)setReferenceCheckNotice('');return;} // Terminal/uncertain requests require an explicit owner check after bounded observation.
   }catch(error){
    const status=typeof error==='object'&&error!==null&&'statusCode' in error?Number(error.statusCode):0;
    const active=(latest.current.visualAuthorities??[]).some(a=>a.directionId===direction.id&&a.request&&a.request.status!=='completed'&&!foundationRequestSuperseded(latest.current,direction.id,a.id)&&!failedFoundationRequests(latest.current,direction.id).has(a.request.id));
    if([401,403,404,409].includes(status)){if(alive)setReferenceCheckNotice(active?foundationRecoveryMessage(error):'');return;}
    delay=status===429?60000:30000;
    if(alive)setReferenceCheckNotice(foundationObservationWarning(status,++checkFailures,active));
   }
   next(delay);
  };
  next(5000);return()=>{alive=false;clearTimeout(timer);};
 },[masterId,direction.id,authorities.map(a=>a.request?.id).join(':'),batch?.id]);
 const discardProposal=()=>void work('Discarding proposed reference',async()=>{if(!discard?.candidate.foundationId)return;onChange(await contentApi.storyDirector.productionCommand(masterId,'foundation/discard',{...command(discard.subject.shotIds[0]),authorityId:discard.candidate.foundationId,expectedVisual:discard.candidate.reference}));setDiscard(undefined);setNotice('Proposed reference removed. The character and saved artwork are retained. Choose a reference or review a new generation estimate.');});
 const selectReference=(subject:FoundationSubject,candidate:FoundationCandidate,scope?:string[],immediate=false)=>{
  if(!scope&&!candidate.foundationId&&!candidate.sourceShotId&&!candidate.shotIds?.length&&subject.variants.length>1&&candidate.purpose!=='facial_identity'){setAppearanceChoice({subject,candidate});setPicker(undefined);return;}
  const purpose=candidate.purpose??(subject.kind==='character'?'full_character_appearance':subject.kind),ids=candidate.foundationId?candidate.shotIds??[]:scope??compatible(subject,purpose,candidate.sourceShotId??candidate.shotIds?.[0]);
  if(!ids.length){setNotice('This visual has no compatible use for '+subject.name+'. Refine its story context with the Director.');return;}
  const decision:Decision={authorityId:candidate.foundationId??crypto.randomUUID(),subjectId:subject.id,purpose,shotIds:ids,candidate,expectedVisual:candidate.reference,name:subject.name,...(candidate.foundationId?{foundationId:candidate.foundationId}:candidate.sourceShotId?{sourceShotId:candidate.sourceShotId,approveSource:!candidate.sourceApproved}:{reference:candidate.reference})};
  const affects=board.shots.some(r=>r.directionId===direction.id&&ids.includes(r.shotId)&&r.shotId!==decision.sourceShotId&&(r.visualApproval||r.animationApproval));if(immediate&&!affects&&!needsAppearance(subject.id,ids)&&delivery[imageKey(candidate.reference)]==='ready'){void approvalWork(async()=>{onChange(await contentApi.storyDirector.productionCommand(masterId,'foundation/review',{...command(ids[0]),directionHash:plan.directionHash,confirmReview:true,confirmAffected:false,entries:[{...decision,candidate:undefined,name:undefined}]}));setNotice(subject.name+' reference approved. Compatible use is managed by the Director.');},[decision.authorityId]);return;}
  setReview([decision]);setConfirmAffected(false);setPicker(undefined);setPreparing(undefined);setQuotes(undefined);
 };
 const approve=()=>void approvalWork(async()=>{
  if(!review.length||confirmAppearances(review).length)return;
  onChange(await contentApi.storyDirector.productionCommand(masterId,'foundation/review',{...command(review[0].shotIds[0]),directionHash:plan.directionHash,confirmReview:true,confirmAffected,entries:review.map(({candidate:_c,name:_n,...entry})=>entry)}));setReview([]);setNotice('Reference appearances approved. The Director has routed their compatible use.');
 },review.map(entry=>entry.authorityId));
 const estimate=(tasks:FoundationPreparationTask[],modes:Record<string,'design-new'>={})=>{
  const unresolved=tasks.find(task=>!task.reuse&&!modes[task.subjectId]&&direction.shots.some(shot=>shot.id===task.seedShotId&&foundationIdentityPolicy(direction,latest.current,shot,task.subjectId).needsChoice));
  if(unresolved){setIdentityChoice({tasks,subjectId:unresolved.subjectId,modes});return;}
  void work('Preparing reference costs',async()=>{
  setEstimateError('');estimateAbort.current?.abort();const controller=new AbortController();estimateAbort.current=controller;
  if(!tasks.length){setPreparing(undefined);setQuotes(undefined);setNotice('Required references are ready. You can continue to Storyboard.');return;}setPreparing(tasks);setQuotes(undefined);
  const generatedQuotes=await waitForFoundationEstimate(masterId,async()=>{
   setPhase('Preparing reference costs');
   const current=await foundationEstimate(()=>contentApi.storyDirector.productionGet(masterId),controller);if(!current)throw Error('The storyboard is unavailable. Reopen it before reviewing reference costs.');latest.current=current;onChange(current);
  const generated:QuoteEntry[]=[];
  for(const task of tasks.filter(t=>!t.reuse)){
   const entry={authorityId:crypto.randomUUID(),subjectId:task.subjectId,purpose:task.purpose,shotIds:task.shotIds,shotId:task.seedShotId,requestId:crypto.randomUUID(),instruction:'',...(modes[task.subjectId]?{identityMode:modes[task.subjectId]}:{}),name:task.name,description:task.description,state:'queued' as const};
   const quote=await foundationEstimate(signal=>contentApi.storyDirector.productionCommand<{quoteHash:string;estimatedCostUsd:number|null}>(masterId,'foundation/quote',{...entry,...command(entry.shotId)},{signal}),controller);if(quote.estimatedCostUsd===null)throw Error('A live reference estimate is required before generation.');generated.push({...entry,quoteHash:quote.quoteHash,maximumCostUsd:quote.estimatedCostUsd});
  }return generated;
  },controller.signal,delay=>setPhase(`Waiting for the saved reference check · next check in ${Math.ceil(delay/1000)}s`)).catch(error=>{setQuotes(undefined);setEstimateError(foundationRecoveryMessage(error));throw error;});
  setQuotes(generatedQuotes);

 });
 };
 // Both preparation entry points request this same estimate/review flow; never execute generation.
 useEffect(()=>{if(!navigationRequest)return;setSection(plan.subjects.some(s=>s.kind==='character')?'Cast & Characters':'Environments');onNavigationHandled?.();if(navigationRequest.prepare&&!disabled&&!running.current&&!batch)void estimate(plan.tasks);},[navigationRequest?.sequence]);
 const generateSubject=(subject:FoundationSubject,seed=subject.shotIds[0],purposeOverride?:ContinuityPurpose)=>{
  if((latest.current.visualAuthorities??[]).some(value=>value.directionId===direction.id&&value.subjectId===subject.id&&value.request?.status==='review-required'&&!failedIds.has(value.id))){void work('Checking saved reference requests',()=>checkSubjectRequests(subject.id));return;}
  const task=plan.tasks.find(t=>t.subjectId===subject.id&&t.shotIds.includes(seed)),purpose=purposeOverride??task?.purpose??(subject.kind==='character'?'full_character_appearance':subject.kind),ids=compatible(subject,purpose,seed);
  if(!ids.length){setNotice('The Director needs to clarify where '+subject.name+' appears before preparing a reference.');return;}
  void estimate([{key:subject.id,subjectId:subject.id,name:subject.name,kind:subject.kind,purpose,shotIds:ids,seedShotId:ids[0],description:subject.description,variation:subject.variants.find(v=>v.shotIds.includes(seed))?.label??subject.name}]);
 };
 const resume=async(batchId:string)=>continueFoundationBatch(latest.current,batchId,async()=>{const outcome=await foundationRecoveryGate.run(masterId,()=>contentApi.storyDirector.productionCommand<StoryProductionWorkspace>(masterId,'foundation/batch/resume',{batchId}),{manual:true});if('value' in outcome)return outcome.value;setNotice('Reference preparation is saved. Continue preparation after the brief cooldown.');return undefined;},value=>{latest.current=value;onChange(value);});
 const execute=()=>void work('Preparing your visual foundation',async()=>{
  if(!quotes?.length||confirmAppearances(quotes).length)return;const batchId=crypto.randomUUID();const entries=quotes.map(({name:_n,description:_d,...entry})=>entry);
  setExecutingSubjects(quotes.map(quote=>quote.subjectId));
  const admitted=await contentApi.storyDirector.productionCommand<StoryProductionWorkspace>(masterId,'foundation/batch/authorize',{directionId:direction.id,expectedVersion:latest.current.version,batchId,directionHash:plan.directionHash,allowPaidProvider:true,entries});latest.current=admitted;onChange(admitted);setPreparing(undefined);setQuotes(undefined);try{await resume(batchId);}finally{setExecutingSubjects([]);}
 });
 const reviewReuse=()=>{
  const choices=(preparing??[]).filter(t=>t.reuse).map(t=>{const c=t.reuse!;return {authorityId:c.foundationId??crypto.randomUUID(),subjectId:t.subjectId,purpose:c.purpose??t.purpose,shotIds:c.foundationId?c.shotIds??t.shotIds:t.shotIds,candidate:c,expectedVisual:c.reference,name:t.name,...(c.foundationId?{foundationId:c.foundationId}:c.sourceShotId?{sourceShotId:c.sourceShotId,approveSource:!c.sourceApproved}:{reference:c.reference})};});setReview(choices);setPreparing(undefined);setQuotes(undefined);setConfirmAffected(false);
 };
 const reviewPrepared=()=>{const decisions:Decision[]=authorities.filter(a=>a.visual&&a.request?.status==='completed'&&!a.approval).flatMap(a=>{const subject=plan.subjects.find(s=>s.id===a.subjectId),candidate=subject?.candidates.find(c=>c.foundationId===a.id);return subject&&candidate?[{authorityId:a.id,foundationId:a.id,subjectId:a.subjectId,purpose:a.purpose,shotIds:a.shotIds,candidate,expectedVisual:candidate.reference,name:subject.name}]:[];});setReview(decisions);setConfirmAffected(false);};
 const activeReference=(subjectId:string)=>latestFoundationRequest(board,direction.id,subjectId);
 const primary=(subject:typeof plan.subjects[number])=>{
  const active=activeReference(subject.id),fresh=[...subject.candidates].reverse().find(c=>!!c.foundationId),candidate=subject.kind==='character'?foundationPortrait(subject.candidates):fresh??subject.candidates.find(c=>c.established)??subject.candidates[0];
  if(batch?.entries.some(e=>e.subjectId===subject.id&&['queued','generating','reconciling'].includes(e.state)))return {text:'Continue preparation',run:()=>void work('Continuing preparation',()=>resume(batch.id))};
  if(active&&!failedIds.has(active.id))return {text:'Check progress',run:()=>void work('Checking saved reference',async()=>{await recover(active.id);})};
  if(active&&failedIds.has(active.id))return {text:'Review new estimate',run:()=>generateSubject(subject)};
  if(fresh)return {text:candidate?.authorityId!==fresh.authorityId?'Review appearance proposal':delivery[imageKey(fresh.reference)]==='ready'?'Approve reference':'Review reference',run:()=>selectReference(subject,fresh,undefined,candidate?.authorityId===fresh.authorityId)};
  const needed=plan.tasks.find(t=>t.subjectId===subject.id),reusable=needed?.reuse;
  if(subject.required&&reusable)return {text:subject.coverage.covered?`Review remaining ${subject.coverage.remaining.length} shots`:'Review & use',run:()=>selectReference(subject,reusable,needed!.shotIds.filter(id=>subject.coverage.remaining.includes(id)))};
  if(subject.required)return {text:'Generate reference',run:()=>generateSubject(subject)};
  const referenceAction=foundationReferenceAction(candidate);
  return {text:referenceAction==='approve'?'Review & approve':referenceAction==='preview'?'Preview reference':'Choose reference',run:()=>candidate?referenceAction==='approve'?selectReference(subject,candidate):openPreview({reference:candidate.reference,name:subject.name}):setPicker(subject)};
 };
 const removeReference=()=>void work('Removing reference',async()=>{
  if(!removal?.candidate.authorityId)return;
  const updated=await contentApi.storyDirector.productionCommand<StoryProductionWorkspace>(masterId,'foundation/remove',{...command(removal.subject.shotIds[0]),authorityId:removal.candidate.authorityId,expectedVisual:removal.candidate.reference,confirmAffected:true});latest.current=updated;onChange(updated);setRemoval(undefined);setNotice('Reference removed. Saved media is retained.');
 });
 const renderCard=(subject:typeof plan.subjects[number])=>{
  const inFlight=foundationTileProgress(board,direction.id,subject.id).request??activeReference(subject.id),fresh=[...subject.candidates].reverse().find(c=>!!c.foundationId);
  const candidate=subject.kind==='character'?foundationPortrait(subject.candidates):fresh??subject.candidates.find(c=>c.established)??subject.candidates[0];
  const progress=foundationTileProgress(board,direction.id,subject.id),working=!!progress.active||progress.request?.request?.status==='pending'&&!failedIds.has(progress.request.id)||executingSubjects.includes(subject.id);
  const referenceApproving=reviewing&&approvalIds.includes(candidate?.authorityId??'');
  const action=primary(subject),state=referenceApproving?'Approving…':working?progress.label??'Starting reference':candidate?.established?subject.kind==='character'?'Facial identity selected':'Reference selected':candidate?.foundationId?'Ready to review':inFlight&&failedIds.has(inFlight.id)?'Not generated':'Reference needed';
  const quietPreview=action.text==='Preview reference'&&foundationReferenceApproved(candidate);
  const Icon=subject.kind==='character'?UserRound:subject.kind==='environment'?MapPin:Package;
  const processing=(label:string)=><span className="vf-tile-processing" role="status"><LoaderCircle size={20} className="animate-spin"/><strong>{label}</strong><span className="vf-tile-shimmer" aria-hidden="true"/></span>;
  const referenceActions=<>
    <div className={'vf-subject-actions'+(subject.kind==='character'?' vf-face-actions':'')}>
     {subject.kind==='character'?(candidate?.foundationId?<Button size="sm" className="vf-gold" disabled={disabled||busy||reviewing} aria-busy={referenceApproving} onClick={()=>selectReference(subject,candidate)}>{referenceApproving?<LoaderCircle size={14} className="animate-spin motion-reduce:animate-none"/>:<Check size={14}/>} {referenceApproving?'Approving…':'Review reference'}</Button>:<Button size="sm" variant="outline" disabled={disabled||busy||reviewing||!!batch} onClick={()=>{setProvidedPicker(true);setPicker(subject);}}><ImagePlus size={14}/>{candidate?'Change facial reference':'Choose facial reference'}</Button>):<Button size="sm" className={quietPreview?'vf-preview-reference-action':'vf-gold'} variant={quietPreview?'ghost':'default'} disabled={disabled||reviewing||busy||!subject.shotIds.length} aria-busy={referenceApproving} onClick={action.run}>{working||referenceApproving?<LoaderCircle size={13} className="animate-spin motion-reduce:animate-none"/>:quietPreview?<Expand size={13}/>:null}{referenceApproving?'Approving…':working?'Check / continue':action.text}</Button>}
     <Button size="sm" variant="ghost" className="vf-refine-action sd-refine-action" disabled={busy} onClick={()=>onRefine(subject.kind==='character'?identityRefinementFocus(subject,candidate):{subjectId:subject.id,name:subject.name,kind:subject.kind,shotIds:subject.shotIds,referenceId:candidate?.reference.id})}><Sparkles size={14}/>{subject.kind==='character'?'Refine identity':'Refine'}</Button>
     <DropdownMenu><DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={(subject.kind==='character'?'Facial reference actions for ':'Reference actions for ')+subject.name}><MoreHorizontal size={15}/></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="sd-context-menu vf-cast-menu">
      <DropdownMenuItem disabled={busy||reviewing} onClick={()=>{setProvidedPicker(false);setPicker(subject);}}>{subject.kind==='character'?'Choose facial reference':'Choose reference'}</DropdownMenuItem>
      {subject.kind==='character'&&<DropdownMenuItem disabled={busy||!!batch} onClick={()=>generateSubject(subject,subject.shotIds[0],'facial_identity')}>{candidate?'Regenerate facial reference':'Generate facial reference'}</DropdownMenuItem>}
      {subject.kind!=='character'&&<DropdownMenuItem disabled={busy||!!batch} onClick={()=>generateSubject(subject)}>{candidate?'Regenerate reference':'Generate reference'}</DropdownMenuItem>}
      {subject.kind!=='character'&&progress.active&&<DropdownMenuItem disabled={busy} onClick={()=>void work('Continuing preparation',()=>resume(batch!.id))}>Continue preparation</DropdownMenuItem>}
      {subject.kind!=='character'&&inFlight&&<DropdownMenuItem disabled={busy} onClick={()=>void work('Checking reference',async()=>{await recover(inFlight.id);})}>Check saved request</DropdownMenuItem>}
      {subject.kind!=='character'&&fresh&&<DropdownMenuItem disabled={busy||reviewing||!!batch} onClick={()=>setDiscard({subject,candidate:fresh})}>Discard proposal</DropdownMenuItem>}
      {candidate&&<DropdownMenuItem onClick={()=>openPreview({reference:candidate.reference,name:subject.name})}>Preview reference</DropdownMenuItem>}
     </DropdownMenuContent></DropdownMenu>
    </div>
  </>;
  const slides=subject.kind==='character'?characterVisualSlides(subject):[];
  const carouselImage=(slide:CharacterVisualSlide)=>{
   const visual=slide.candidate,label=subject.name+' · '+slide.label;
   return <div className="vf-identity-visual">
    <button type="button" className="vf-subject-art" aria-label={'Preview '+label} disabled={!visual} onClick={()=>visual&&openPreview({reference:visual.reference,name:label,caption:slide.variant?.label})}>
     {visual?art(visual.reference,label):<div className="vf-preparation-placeholder"><UserRound size={24}/><span>Choose facial identity</span></div>}
     {working&&!slide.variant&&progress.active?.purpose==='facial_identity'&&processing(progress.label??'Generating reference')}
    </button>
    {visual?.authorityId&&<button type="button" className="vf-reference-remove" aria-label={'Remove '+label} title={'Remove '+slide.label.toLowerCase()} disabled={disabled||busy||reviewing||!!batch} onClick={()=>setRemoval({subject,candidate:visual})}><X size={14}/></button>}
    {visual&&delivery[imageKey(visual.reference)]==='error'&&<div className="vf-carousel-image-error"><span>Preview unavailable.</span><Button size="sm" variant="ghost" onClick={()=>{const key=imageKey(visual.reference);setPreviewAttempts(value=>({...value,[key]:(value[key]??0)+1}));setDelivery(value=>({...value,[key]:'loading'}));}}>Retry preview</Button></div>}
   </div>;
  };
  const carouselActions=(slide:CharacterVisualSlide)=>{
   if(!slide.variant||slide.variantIndex===undefined||!slide.candidate)return referenceActions;
   const image=slide.candidate,variant=slide.variant,index=slide.variantIndex,approving=reviewing&&approvalIds.includes(image.authorityId??''),approved=foundationReferenceApproved(image);
   return <div className="vf-subject-actions vf-face-actions vf-carousel-look-actions">
    <Button size="sm" className={approved?'vf-preview-reference-action':'vf-gold'} variant={approved?'ghost':'default'} aria-label={approved?'Preview '+slide.label:'Review '+slide.label} title={approved?'Preview '+slide.label:undefined} aria-busy={approving} disabled={busy||reviewing} onClick={()=>approved?openPreview({reference:image.reference,name:subject.name+' · '+slide.label,caption:variant.label}):selectReference(subject,image)}>{approving?<><LoaderCircle size={13} className="animate-spin motion-reduce:animate-none"/>Approving…</>:approved?<Expand size={14}/>:<><Check size={13}/>Review reference</>}</Button>
    <Button size="icon" variant="ghost" className="vf-carousel-refine" title={'Refine '+slide.label} aria-label={'Refine '+subject.name+' '+slide.label} disabled={busy} onClick={()=>onRefine(appearanceRefinementFocus(subject,variant,index,image))}><Sparkles size={14}/></Button>
    <DropdownMenu><DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={'Actions for '+subject.name+' '+slide.label}><MoreHorizontal size={15}/></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="sd-context-menu vf-cast-menu"><DropdownMenuItem disabled={busy||reviewing||!!batch} onClick={()=>generateSubject(subject,variant.shotIds[0])}>Regenerate {slide.label.toLowerCase()}</DropdownMenuItem><DropdownMenuItem disabled={busy||reviewing||!!batch} onClick={()=>setRemoval({subject,candidate:image})}>Remove {slide.label.toLowerCase()}</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
   </div>;
  };
  return <article className="vf-subject-card" key={subject.id} data-subject={subject.id} data-review-target={subject.id===focusSubjectId||undefined} tabIndex={subject.id===focusSubjectId?-1:undefined} data-kind={subject.kind} data-state={state} aria-busy={working||referenceApproving}>
   {subject.kind==='character'&&<>
    <header className="vf-character-profile"><div><h4>{subject.name}</h4>{subject.role&&<span>{characterRoleLabel(subject.role)}</span>}</div><p>{subject.description}</p></header>
   </>}
   {subject.kind==='character'?<>
    {!candidate&&slides.some(slide=>!!slide.variant)&&<><div className="vf-reference-section-heading"><h5>Facial reference</h5><ReferenceApprovalTag approved={false}/></div>{referenceActions}</>}
    <CharacterVisualCarousel name={subject.name} slides={slides} enabled={referenceMotion&&!busy&&!reviewing&&!previewOpen&&!picker&&!removal&&!discard} renderImage={carouselImage} renderActions={carouselActions}/>
   </>:<>
   <div className="vf-identity-visual">
    <button className="vf-subject-art" aria-label={'Preview '+subject.name} disabled={!candidate} onClick={()=>candidate&&openPreview({reference:candidate.reference,name:subject.name})}>
     {candidate?art(candidate.reference,subject.name):<div className="vf-preparation-placeholder"><Icon size={24}/><span>No reference generated</span></div>}
     {working&&processing(progress.label??'Generating reference')}
    </button>
    {candidate?.authorityId&&<button type="button" className="vf-reference-remove" aria-label={'Remove '+subject.name+' reference'} title="Remove reference" disabled={disabled||busy||reviewing||!!batch} onClick={()=>setRemoval({subject,candidate})}><X size={14}/></button>}
   </div>
   {candidate&&delivery[imageKey(candidate.reference)]==='error'&&<div className="vf-preview-recovery"><span>Preview unavailable.</span><Button size="sm" variant="ghost" onClick={()=>{const key=imageKey(candidate.reference);setPreviewAttempts(v=>({...v,[key]:(v[key]??0)+1}));setDelivery(v=>({...v,[key]:'loading'}));}}>Retry preview</Button></div>}
   </>}
   <div className="vf-subject-copy">
    {subject.kind!=='character'&&<div><h4>{subject.name}</h4><span className="vf-reference-status"><ReferenceApprovalTag approved={foundationReferenceApproved(candidate)}/>{working&&<small className="vf-creative-state">{state}</small>}</span></div>}
    {!working&&(progress.failed||!progress.latestEntry&&inFlight&&failedIds.has(inFlight.id))&&<p className="vf-reference-warning" role="status"><TriangleAlert size={14}/><span>{progress.failure??(candidate?'The latest replacement failed. Current artwork is retained.':'Generation failed. Review a new estimate.')}</span></p>}
    {subject.kind!=='character'&&<p>{subject.description}</p>}
    {subject.kind==='character'&&<div className="vf-appearance-section-heading"><h5>Appearances</h5><span>{subject.variants.length} planned {subject.variants.length===1?'look':'looks'}</span></div>}
    {subject.kind==='character'&&<div className="vf-appearance-strip" aria-label={subject.name+' appearances'}>{subject.variants.map((variant,index)=>{
     const image=[...subject.candidates].reverse().find(c=>isFoundationPortrait(c)&&c.purpose!=='facial_identity'&&(c.generated||c.purpose==='wardrobe_only')&&c.shotIds?.some(id=>variant.shotIds.includes(id)));
     const task=foundationTileProgress(board,direction.id,subject.id,variant.shotIds),active=!!task.active&&task.active.purpose!=='facial_identity'||task.request?.request?.status==='pending'&&task.request.purpose!=='facial_identity',needsCheck=!!task.request&&!failedIds.has(task.request.id)&&task.request.request?.status==='review-required';
     const checkAppearance=()=>void work('Checking saved appearance requests',()=>checkSubjectRequests(subject.id));
     return <div className="vf-appearance-item" key={variant.key}>
      <button type="button" title={variant.label} disabled={disabled||busy||reviewing||active} onClick={()=>image?openPreview({reference:image.reference,name:subject.name+' · Appearance '+(index+1),caption:variant.label}):needsCheck?checkAppearance():generateSubject(subject,variant.shotIds[0])}>
       <div className="vf-appearance-art">{image?art(image.reference,subject.name+' appearance '+(index+1)):<UserRound size={22}/>} {active&&processing(task.label??'Preparing appearance')}</div>
       <span><strong>Appearance {index+1}</strong><ReferenceApprovalTag approved={foundationReferenceApproved(image)}/><span>{variant.label.split(' · ').slice(2).join(' · ')||variant.label}</span>{!image&&!active&&<small>{needsCheck?'Saved request needs checking':'Not generated'}</small>}</span>
      </button>
      <div className="vf-appearance-actions">{image?.foundationId&&<button disabled={busy||reviewing} aria-busy={reviewing&&approvalIds.includes(image.foundationId)} onClick={()=>selectReference(subject,image)}>{reviewing&&approvalIds.includes(image.foundationId)?<><LoaderCircle size={12} className="animate-spin motion-reduce:animate-none"/>Approving…</>:'Review'}</button>}{foundationReferenceApproved(image)&&<button className="vf-appearance-preview" title={'Preview '+subject.name+' appearance '+(index+1)} aria-label={'Preview '+subject.name+' appearance '+(index+1)} onClick={()=>image&&openPreview({reference:image.reference,name:subject.name+' · Appearance '+(index+1),caption:variant.label})}><Expand size={14} aria-hidden="true"/></button>}<button className={needsCheck?'vf-appearance-check':undefined} disabled={disabled||busy||reviewing||!!batch} onClick={()=>needsCheck?checkAppearance():generateSubject(subject,variant.shotIds[0])}>{needsCheck?'Check saved request':image?'Regenerate':'Generate'}</button><button className="vf-appearance-refine" title={'Refine '+subject.name+' appearance '+(index+1)} aria-label={'Refine '+subject.name+' appearance '+(index+1)} disabled={busy} onClick={()=>onRefine(appearanceRefinementFocus(subject,variant,index,image))}><Sparkles size={14} aria-hidden="true"/></button>{image?.authorityId&&<button className="vf-appearance-remove" aria-label={'Remove appearance '+(index+1)} disabled={busy||!!batch} onClick={()=>setRemoval({subject,candidate:image})}><X size={12}/></button>}</div>
     </div>;
    })}</div>}
    <small>{subject.coverage.total} applicable {subject.coverage.total===1?'shot':'shots'}</small>
    {subject.kind!=='character'&&referenceActions}
    <details className="vf-advanced"><summary>Reference usage</summary><p>{subject.coverage.covered} of {subject.coverage.total} shots have reviewed reference coverage.</p></details>
   </div>
  </article>;
 };
 const inventory=foundationInventory(direction,board,plan.tasks);
 const tabs=['Cast & Characters','Environments',...(plan.subjects.some(s=>s.kind==='product')?['Props & Products']:[]),'Visual Direction'];
 const visible=subjects.filter(s=>section==='Cast & Characters'?s.kind==='character':section==='Environments'?s.kind==='environment':s.kind==='product');
 const affected=review.flatMap(d=>board.shots.filter(r=>r.directionId===direction.id&&d.shotIds.includes(r.shotId)&&r.shotId!==d.sourceShotId&&(r.visualApproval||r.animationApproval)));
 const safe=intendedShotIds.filter(id=>{const s=direction.shots.find(s=>s.id===id);return s&&!continuityGenerationBlockers(direction,board,s).length&&!shotReferenceCapacity(direction,board,s).exceeded;});
 const appearanceQuestions=(entries:Array<{subjectId:string;shotIds:string[]}>)=>confirmAppearances(entries).map(id=><div className="vf-creative-question" key={id}><strong>Does {subjectFor(id).name} keep the same appearance throughout these scenes?</strong><p>The saved plan does not specify separate ages, periods or costumes.</p><Button size="sm" variant="outline" onClick={()=>setConfirmedAppearance(ids=>[...ids,id])}>Yes, use this appearance</Button><Button size="sm" variant="ghost" onClick={()=>{setPreparing(undefined);setReview([]);onRefine({subjectId:id,name:subjectFor(id).name,kind:'character',shotIds:entries.filter(e=>e.subjectId===id).flatMap(e=>e.shotIds)});}}>Clarify with Director</Button></div>);
 const activity=(currentAuthorities.some(a=>a.request)||batch)&&<AIActivityPanel title="Visual Foundation" context={direction.title} open={activityOpen} onOpenChange={setActivityOpen} active={busy||pending.length>0} completed={currentAuthorities.filter(a=>a.request&&a.visual).length} items={[...(batch?.entries.filter(e=>e.state==='queued').map(e=>({id:e.authorityId,title:subjectFor(e.subjectId)?.name??'Reference',label:'Queued',phase:'queued' as const}))??[]),...currentAuthorities.filter(a=>a.request).map(a=>({id:a.id,title:subjectFor(a.subjectId)?.name??'Reference',label:a.approval?'Approved':a.visual?(delivery[imageKey(a.visual)]==='ready'?'Ready to review':delivery[imageKey(a.visual)]==='error'?'Preview unavailable':'Loading preview'):failedIds.has(a.id)?'Generation failed':a.request?.status==='pending'?'Generating':'Checking generation status',phase:a.visual?(delivery[imageKey(a.visual)]==='ready'?'ready':delivery[imageKey(a.visual)]==='error'?'preview-error':'loading'):failedIds.has(a.id)?'failed':a.request?.status==='pending'?'generating':'checking'}))]} onInspect={id=>{const a=authorities.find(a=>a.id===id),s=plan.subjects.find(s=>s.id===a?.subjectId),c=s?.candidates.find(c=>c.reference.id===a?.visual?.id);if(s&&c)selectReference(s,c);setActivityOpen(false);}} onReview={()=>setActivityOpen(false)}/>;
 return <div className={'vf-workspace vf-creator'+(contextual?' is-contextual':'')} aria-label="Visual Foundation" data-reference-motion={referenceMotion&&!previewOpen&&!review.length&&!picker?'running':'paused'}><header className="vf-creator-heading">{contextual&&<h2>References to review</h2>}{contextual&&activity}</header>{!contextual&&<><div className="vf-foundation-tools"><nav className="vf-creator-tabs" aria-label="Visual Foundation sections">{tabs.map(tab=><button key={tab} aria-pressed={section===tab} onClick={()=>setSection(tab)}>{tab==='Cast & Characters'?<UserRound size={14}/>:tab==='Environments'?<MapPin size={14}/>:tab==='Visual Direction'?<Clapperboard size={14}/>:<Package size={14}/>}<span>{tab==='Visual Direction'?'Cinematic Lookbook':tab}</span></button>)}</nav>{section!=='Cast & Characters'&&section!=='Visual Direction'&&<div className="vf-section-meta"><span className="vf-gallery-summary">{visible.length} {section==='Environments'?(visible.length===1?'environment':'environments'):(visible.length===1?'prop or product':'props and products')}</span><span className="vf-gallery-state">{plan.ready&&!capacity.length?'References ready':capacity.length?'Staging review needed':undefined}</span></div>}<div className="vf-preparation-bar"><FoundationDirectionSummary direction={direction}/><Button size="icon" variant="ghost" className="vf-motion-toggle" aria-label={referenceMotion?'Pause reference motion':'Enable reference motion'} title={referenceMotion?'Pause reference motion':'Enable reference motion'} aria-pressed={referenceMotion} onClick={()=>setReferenceMotion(value=>!value)}>{referenceMotion?<Pause size={13}/>:<Play size={13}/>}</Button>{activity}<span className="vf-reference-counts"><Sparkles size={14}/><span><button type="button" className="vf-inventory-link" disabled={!inventory.generatedImages} title="View generated reference images across all foundation sections" onClick={()=>setGeneratedOpen(true)}>Generated <strong>{inventory.generatedImages}</strong></button> · {inventory.approvedImages} approved{inventory.proposalsToReview>0?` · ${inventory.proposalsToReview} to review`:''}{inventory.plannedNeeds>0?` · ${inventory.plannedNeeds} needed`:''}</span></span>{inventory.proposalsToReview>0&&<Button size="sm" variant="ghost" className="vf-review-prepared" disabled={busy} onClick={reviewPrepared}><Check size={13}/>Review all ({inventory.proposalsToReview})</Button>}<Button size="sm" className="vf-gold" disabled={disabled||busy||!!batch} onClick={()=>void estimate(plan.tasks)}><Sparkles size={13}/>Prepare references</Button></div></div></>}{section==='Visual Direction'&&!contextual?<FoundationLookbook direction={direction} board={board} sources={sources} onRefine={onRefine} onPreview={(reference,name)=>openPreview({reference,name})}/>:<section className="vf-subject-gallery">{(contextual||section!=='Cast & Characters'&&visible.some(subject=>subject.required))&&<header>{contextual&&<span className="vf-gallery-summary">{(contextual?subjects:visible).length} {section==='Environments'?((contextual?subjects:visible).length===1?'environment':'environments'):section==='Props & Products'?((contextual?subjects:visible).length===1?'prop or product':'props and products'):((contextual?subjects:visible).length===1?'subject':'subjects')}</span>}{!contextual&&visible.some(s=>s.required)&&<Button size="sm" variant="outline" className="vf-generate-section" disabled={busy||disabled||!!batch} onClick={()=>void estimate(plan.tasks.filter(t=>visible.some(s=>s.id===t.subjectId)).map(task=>({...task,reuse:task.reuse?.foundationId?task.reuse:undefined})))}><Sparkles size={13}/>{section==='Cast & Characters'?'Generate cast':section==='Environments'?'Generate environments':'Generate required references'}</Button>}</header>}{!contextual&&section==='Cast & Characters'?<div className="vf-cast-rows">{visible.map((subject,index)=><div className="vf-character-row" key={subject.id} data-character-id={subject.id}>{renderCard(subject)}<CharacterShotGallery key={direction.id+':'+subject.id} subject={subject} direction={direction} board={board} onInspect={id=>onContinue([id])} referenceSummary={index===0?<><span className="vf-gallery-summary">{visible.length} {visible.length===1?'character':'characters'}</span><span className="vf-gallery-state">{plan.ready&&!capacity.length?'References ready':capacity.length?'Staging review needed':undefined}</span></>:undefined} headerAction={index===0&&visible.some(s=>s.required)?<Button size="sm" variant="outline" disabled={busy||disabled||!!batch} onClick={()=>void estimate(plan.tasks.filter(t=>visible.some(s=>s.id===t.subjectId)).map(task=>({...task,reuse:task.reuse?.foundationId?task.reuse:undefined})))}><Sparkles size={13}/>Generate cast</Button>:undefined}/></div>)}</div>:<div className="vf-creator-grid">{(contextual?subjects:visible).map(renderCard)}</div>}{!(contextual?subjects:visible).length&&<EmptyState compact title={contextual?'These references are ready':'No '+section.toLowerCase()+' required'} description="The selected direction guides these visuals without extra reference generation."/>}</section>}{!!capacity.length&&<section className="vf-capacity"><h3>Some shots need a simpler reference setup</h3>{capacity.map(c=><details key={c.shot.id}><summary>{c.shot.title} · {c.required} images, {c.limit} supported</summary><p>{c.subjects.join(', ')}. Required identities are retained.</p>{c.alternatives.map(text=><p key={text}>{text}</p>)}<Button size="sm" variant="outline" onClick={()=>onRefine({subjectId:'',name:c.shot.title,kind:'environment',shotIds:[c.shot.id]})}>Review staging with Director</Button></details>)}</section>}{feedback&&<StoryEngineNotice className="vf-reference-feedback" tone={/^(?:Reference removed|Reference appearances approved|Proposed reference removed)|reference approved\./.test(feedback)?'success':undefined}>{feedback}</StoryEngineNotice>}{contextual&&<footer className="vf-creator-workflow"><span>{contextual&&intendedShotIds.length?'Return to '+intendedShotIds.length+' selected '+(intendedShotIds.length===1?'shot':'shots')+' after review':plan.ready&&!capacity.length?'Visual preparation is ready':capacity.length?'Some shot staging needs review':'Review the required appearances, then continue when ready.'}</span>{!!safe.length&&safe.length<intendedShotIds.length&&<Button variant="outline" disabled={busy} onClick={()=>onContinue(safe)}>Review {safe.length} ready shots</Button>}<Button className="vf-gold" disabled={busy||contextual&&(contextualIds.length>0||capacity.length>0)} onClick={()=>onContinue()}><Clapperboard size={14}/>{contextual?'Continue to generation estimate':intendedShotIds.length?'Return to selected shots':'Continue to Storyboard'}</Button></footer>}
 {appearanceChoice&&<Dialog open onOpenChange={open=>!open&&setAppearanceChoice(undefined)}><DialogContent className="vf-appearance-choice"><DialogTitle>Which appearance should this reference guide?</DialogTitle><DialogDescription>{appearanceChoice.subject.name} has distinct appearances in the selected direction. Choose the matching look; the Director will handle its compatible shots.</DialogDescription>{art(appearanceChoice.candidate.reference,appearanceChoice.subject.name)}{appearanceChoice.subject.variants.map(variant=><Button key={variant.key} variant="outline" onClick={()=>{selectReference(appearanceChoice.subject,appearanceChoice.candidate,variant.shotIds);setAppearanceChoice(undefined);}}>{variant.label}</Button>)}</DialogContent></Dialog>}{picker&&<FoundationReferencePicker initialTab={providedPicker?'Provided references':'Recommended'} subject={picker} direction={direction} board={board} sources={sources} onChoose={candidate=>{selectReference(picker,candidate);setProvidedPicker(false);}} onClose={()=>{setPicker(undefined);setProvidedPicker(false);}}/>}
 <GeneratedFoundationGallery direction={direction} board={board} open={generatedOpen} onOpenChange={setGeneratedOpen}/>
 <Dialog open={!!identityChoice} onOpenChange={open=>!open&&setIdentityChoice(undefined)}><DialogContent className="vf-appearance-choice"><DialogTitle>Prepare {identityChoice?subjectFor(identityChoice.subjectId)?.name:'character'}’s identity</DialogTitle><DialogDescription>Choose how this appearance should get its face. Using a provided image is optional. Neither option generates artwork until you approve its cost.</DialogDescription><Button variant="outline" onClick={()=>{if(!identityChoice)return;setProvidedPicker(true);setPicker(subjectFor(identityChoice.subjectId));setIdentityChoice(undefined);setNotice('Choose Facial identity only, review and approve the image, then prepare the appearance.');}}>Use a provided facial reference</Button><Button className="vf-gold" onClick={()=>{if(!identityChoice)return;const choice=identityChoice,first=choice.tasks.find(task=>task.subjectId===choice.subjectId&&!task.reuse);setIdentityChoice(undefined);estimate(choice.tasks.filter(task=>task.subjectId!==choice.subjectId||task.reuse||task===first),{...choice.modes,[choice.subjectId]:'design-new'});}}>Let AI design the identity</Button><small>The first generated appearance needs review before preparing additional looks with the same face.</small><Button variant="ghost" onClick={()=>setIdentityChoice(undefined)}>Cancel</Button></DialogContent></Dialog>
 <Dialog open={!!preparing} onOpenChange={open=>{if(!open&&(!busy||quotes===undefined)){estimateAbort.current?.abort();setPreparing(undefined);setQuotes(undefined);}}}>
  <DialogContent className="vf-preparation-consent vf-compact-estimate" aria-busy={quotes===undefined&&!estimateError||busy}>
   <DialogTitle>{estimateError?'Estimate unavailable':quotes===undefined?'Estimating references':quotes.length?'Generate references':'Use existing references'}</DialogTitle>
   <DialogDescription>{productionStyleLabel(productionStyleSelection(direction.bible.continuity))} · {preparing?.length??0} {(preparing?.length??0)===1?'reference':'references'}</DialogDescription>
   {estimateError?<div className="vf-estimate-error" role="alert"><p><TriangleAlert size={15}/><span>{estimateError}</span></p><div className="vf-dialog-actions"><Button variant="ghost" disabled={busy} onClick={()=>{setPreparing(undefined);setQuotes(undefined);setEstimateError('');}}>Close</Button><Button variant="outline" disabled={busy} onClick={()=>preparing&&estimate(preparing)}>Try estimate again</Button></div></div>:quotes===undefined?<>
    <div className="vf-estimate-loading" role="status"><LoaderCircle size={26} className="animate-spin"/><span>Calculating cost…</span><span className="vf-tile-shimmer" aria-hidden="true"/></div>
    <div className="vf-dialog-actions"><Button variant="outline" onClick={()=>{estimateAbort.current?.abort();setPreparing(undefined);setQuotes(undefined);}}>Cancel</Button></div>
   </>:<>
    <div className="vf-quote-items">{quotes.map(quote=><div key={quote.authorityId}><span><strong>{quote.name}</strong><small>{purposeLabel(quote.purpose)}</small></span><strong>${quote.maximumCostUsd.toFixed(4)}</strong></div>)}{preparing?.filter(task=>task.reuse).map(task=><div key={task.key}><span><strong>{task.name}</strong><small>Existing reference</small></span><span>No charge</span></div>)}</div>
    {preparing&&appearanceQuestions(preparing)}
    {quotes.length>0&&<><div className="vf-quote-total"><span>Total estimate</span><strong>${quotes.reduce((sum,quote)=>sum+quote.maximumCostUsd,0).toFixed(4)}</strong></div><div className="vf-dialog-actions"><Button variant="outline" disabled={busy} onClick={()=>{setPreparing(undefined);setQuotes(undefined);}}>Cancel</Button><Button className="vf-gold" disabled={busy||!!confirmAppearances(quotes).length} onClick={execute}>{busy?<><LoaderCircle size={14} className="animate-spin"/>Starting…</>:<>Approve &amp; generate</>}</Button></div></>}
    {preparing?.some(task=>task.reuse)&&<Button variant="outline" disabled={busy||!!confirmAppearances(preparing.filter(task=>task.reuse)).length} onClick={reviewReuse}>Review existing references</Button>}
    {quotes.some(quote=>quote.identityMode==='design-new')&&<small>Creates a new identity for your review.</small>}
    <small>Generated artwork needs your approval before use.</small>
   </>}
  </DialogContent>
 </Dialog>
 <Dialog open={!!review.length} onOpenChange={open=>!open&&!reviewing&&setReview([])}><DialogContent className="vf-visual-review"><DialogTitle>Review {review.length===1?review[0].name:review.length+' references'}</DialogTitle><DialogDescription>Approve the displayed appearance and its automatically determined compatible use. Detailed routing stays with the Director.</DialogDescription><div className="vf-review-visuals">{review.map(d=><article key={d.authorityId}><div>{art(d.candidate.reference,d.name)}</div><section><h3>{d.name}</h3><p>{purposeLabel(d.purpose)}</p><strong>Used in {d.shotIds.length} compatible {d.shotIds.length===1?'shot':'shots'}</strong>{d.approveSource&&<p>This also approves the source storyboard artwork you are reviewing.</p>}<details><summary>View applicable scenes</summary><p>{[...new Set(direction.shots.filter(s=>d.shotIds.includes(s.id)).map(s=>direction.scenes.find(v=>v.id===s.sceneId)?.title))].join(' · ')}</p></details></section></article>)}</div>{appearanceQuestions(review)}{!!affected.length&&<label className="vf-affected-review"><input type="checkbox" checked={confirmAffected} onChange={e=>setConfirmAffected(e.target.checked)}/>Keep existing artwork and review affected visual approvals again.</label>}<Button className="vf-gold" disabled={reviewing||review.some(d=>delivery[imageKey(d.candidate.reference)]!=='ready')||!!confirmAppearances(review).length||!!affected.length&&!confirmAffected} aria-busy={reviewing} onClick={approve}>{reviewing?<LoaderCircle size={14} className="animate-spin motion-reduce:animate-none"/>:<Check size={14}/>} {reviewing?'Approving…':review.some(d=>d.approveSource)?'Approve artwork & use reference':review.length===1?'Approve reference':'Approve all '+review.length+' references'}</Button></DialogContent></Dialog>
 <Dialog open={!!removal} onOpenChange={open=>!open&&!busy&&setRemoval(undefined)}><DialogContent className="vf-appearance-choice"><DialogTitle>Remove {removal?.subject.name} reference?</DialogTitle><DialogDescription>Saved media is kept. Affected shot approvals will need review.</DialogDescription><div className="vf-dialog-actions"><Button variant="outline" disabled={busy} onClick={()=>setRemoval(undefined)}>Cancel</Button><Button className="vf-gold" disabled={busy} onClick={removeReference}>{busy&&<LoaderCircle size={14} className="animate-spin"/>}Remove reference</Button></div></DialogContent></Dialog>
 <Dialog open={!!discard} onOpenChange={open=>!open&&!busy&&setDiscard(undefined)}><DialogContent className="vf-appearance-choice"><DialogTitle>Discard proposed reference?</DialogTitle><DialogDescription>This removes the unapproved appearance from Cast &amp; Characters. The story character, uploaded references and saved artwork remain available. Regenerating requires a new cost review.</DialogDescription><Button disabled={busy} onClick={discardProposal}>Discard proposal</Button><Button variant="ghost" disabled={busy} onClick={()=>setDiscard(undefined)}>Keep reference</Button></DialogContent></Dialog>
 <Dialog open={previewOpen} onOpenChange={setPreviewOpen} onOpenChangeComplete={open=>{if(!open&&!previewOpen)setPreviewData(undefined);}}><DialogContent className="vf-reference-preview vf-media-preview"><DialogTitle>{preview?.name}</DialogTitle>{preview?.caption&&<DialogDescription>{preview.caption}</DialogDescription>}<div className="vf-preview-stage">{preview&&art(preview.reference,preview.name,true)}</div></DialogContent></Dialog>
 </div>;
}
