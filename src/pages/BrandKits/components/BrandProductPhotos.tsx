import {useBrandKitConfirmation} from "./useBrandKitConfirmation";
import {modelPhotoPresentation} from '../guided/brandCharacterModel';
import {BrandAssetPhoto} from './BrandAssetPhoto';
import React,{useEffect,useRef,useState} from 'react';
import {Plus,Upload,ImagePlus,Loader2,Trash2,Save,X,Pencil,UserRound,Check,FileImage} from 'lucide-react';
import {toast} from 'sonner';
import {brandApi,putToUploadUrl} from '../../../services/apiClient';
import {Skeleton} from '../../../components/ui/skeleton';
import {BrandContentLibraryPicker} from './BrandContentLibraryPicker';
import {uploadBrandImage} from '../lib/uploadBrandImage';
import {productPhotoName,productPhotoMetadata,photoAspectRatio} from './productPhotoModel';
import type {BrandAssetEntry,BrandKitSummary,BrandCharacterProfile} from '../lib/brandKitTypes';


type ProductApproval={eligible?:(asset:BrandAssetEntry)=>boolean;approvedIds:readonly string[];changingApproval?:string;disabled?:boolean;onChange:(assetId:string,approved:boolean)=>Promise<void>};
type Props={description?:string;approval?:ProductApproval;brandId:string;assets:BrandAssetEntry[];urls:Record<string,string>;onKitUpdated:(kit:BrandKitSummary)=>void;modelProfiles?:BrandCharacterProfile[];role?:string;roleOptions?:{role:string;label:string}[];title?:string;addLabel?:string;singleRow?:boolean;onUseModelImage?:(assetId:string)=>void;onManageCharacters?:()=>void};
function ProductPhotoCard({approval,asset,brandId,url,onKitUpdated,onUseModelImage,typeLabel,allowDelete=true,onReplace,modelProfiles=[],modelAssets=[]}:{approval?:ProductApproval;asset:BrandAssetEntry;brandId:string;url?:string;onKitUpdated:Props['onKitUpdated'];onUseModelImage?:Props['onUseModelImage'];typeLabel?:string;allowDelete?:boolean;onReplace?:()=>void;modelProfiles?:BrandCharacterProfile[];modelAssets?:BrandAssetEntry[]}){
 const {confirm,confirmation}=useBrandKitConfirmation();
 const modelAction=modelPhotoPresentation(modelProfiles,modelAssets,asset.id);
 const noun=asset.role==='brand_model'?'Model':asset.role==='product_image'?'Product':'Asset';
 const [name,setName]=useState(asset.label||asset.fileName||''),[description,setDescription]=useState(asset.description||''),[guidance,setGuidance]=useState(asset.usageGuidance||''),[busy,setBusy]=useState(false);
 const [modelRatio,setModelRatio]=useState(4/5);
 const pending=useRef(false),active=useRef(true);useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const approved=approval?.approvedIds.includes(asset.id);
 const dirty=name!==(asset.label||asset.fileName||'')||description!==(asset.description||'')||guidance!==(asset.usageGuidance||'');
 async function save(){if(pending.current)return;let metadata;try{metadata=productPhotoMetadata(name,description,guidance,noun.toLowerCase());}catch(e){toast.error((e as Error).message);return;}
  pending.current=true;setBusy(true);try{const kit=await brandApi.updateAsset(brandId,asset.id,{label:metadata.label,description:metadata.description||null,usageGuidance:metadata.usageGuidance||null});if(active.current){onKitUpdated(kit);setName(metadata.label);setDescription(metadata.description||'');setGuidance(metadata.usageGuidance||'');toast.success(noun+' image details saved.');}}catch{toast.error(noun+' image details could not be saved.');}finally{pending.current=false;setBusy(false);}
 }
 async function remove(){
  if(pending.current||!await confirm({
   title:'Remove '+noun.toLowerCase()+' image?',
   description:'“'+(asset.label||asset.fileName||'This image')+'” will be removed from the Brand Kit.',
   confirmLabel:'Remove image',
   destructive:true,
  }))return;pending.current=true;setBusy(true);try{const kit=await brandApi.deleteAsset(brandId,asset.id);if(active.current){onKitUpdated(kit);toast.success(noun+' image removed.');}}catch{toast.error(noun+' image could not be removed.');}finally{pending.current=false;setBusy(false);}}
 return <article className="bpp-card">{confirmation}<div className={asset.role==="brand_model"?"bpp-image bpp-model-image":"bpp-image"} style={asset.role==="brand_model"?{aspectRatio:modelRatio,height:"auto"}:undefined}>{asset.mimeType && !asset.mimeType.startsWith("image/")?<FileImage size={26} aria-hidden="true"/>:<BrandAssetPhoto asset={asset} brandId={brandId} url={url} onNaturalSize={asset.role==="brand_model"?(width,height)=>setModelRatio(photoAspectRatio(width,height)):undefined}/>}</div>
  <div className="bpp-fields">{typeLabel&&<span className="bpp-role-label">{typeLabel}</span>}<label htmlFor={'product-name-'+asset.id}>{noun} image name</label><input id={'product-name-'+asset.id} maxLength={120} value={name} onChange={e=>setName(e.target.value)} disabled={busy}/>{asset.fileName&&<small title={asset.fileName}>{asset.fileName}</small>}
  <details><summary>Description & usage</summary><label>Description<input value={description} onChange={e=>setDescription(e.target.value)} disabled={busy}/></label><label>Usage guidance<textarea rows={2} value={guidance} onChange={e=>setGuidance(e.target.value)} disabled={busy}/></label></details>
  {approval&&<div className="bpp-actions">
   {approved&&<span className="bpp-model-status" data-approved="true"><Check size={12}/> Approved for creative use</span>}
   <button type="button" className="bpp-model-action" disabled={busy||approval.disabled||!!approval.changingApproval}
    aria-label={`${approved?"Revoke approval for":"Approve"} ${asset.label||asset.fileName||"product photo"}`}
    title={approval.disabled?"Save or discard Brand Kit edits before changing photo approval.":undefined}
    onClick={async()=>{
     if(approved&&!await confirm({
      title:'Revoke creative-use approval?',
      description:'Templates and campaigns that use this photo may need a replacement or renewed approval. The photo will remain in your Brand Kit.',
      confirmLabel:'Revoke approval',
     }))return;
     await approval.onChange(asset.id,!approved);
    }}>
    {approval.changingApproval===asset.id?(approved?"Revoking…":"Approving…"):(approved?"Revoke approval":"Approve for creative use")}
   </button>
  </div>}
  <div className="bpp-actions">{onReplace&&<button type="button" className="bpp-replace" disabled={busy||dirty} title={dirty?"Save details before replacing this image":"Replace image"} onClick={onReplace}><Upload size={14}/>Replace image</button>}{asset.role==='brand_model'&&onUseModelImage&&<>{modelAction.status&&<span className="bpp-model-status" data-approved={modelAction.approved} aria-label={"Profile "+modelAction.status}>{modelAction.status}</span>}<button type="button" className="bpp-model-action" disabled={busy} onClick={()=>onUseModelImage(asset.id)}>{modelAction.linked?<Pencil size={13}/>:<UserRound size={13}/>}<span>{modelAction.action}</span></button></>}<button type="button" className="bpp-save" disabled={busy||!dirty||!name.trim()} onClick={()=>void save()}><Save size={14}/>{busy?'Saving…':'Save details'}</button>{allowDelete&&<button type="button" className="bpp-remove" title={"Remove "+noun.toLowerCase()+" image"} aria-label={'Remove '+(asset.label||asset.fileName||noun.toLowerCase()+' image')} disabled={busy} onClick={()=>void remove()}><Trash2 size={15}/></button>}</div></div>
 </article>;
}
export function BrandProductPhotos({description,approval,brandId,assets,urls,onKitUpdated,role='product_image',modelProfiles=[],roleOptions,title:customTitle,addLabel,singleRow=false,onUseModelImage,onManageCharacters}:Props){
 const {confirm,confirmation}=useBrandKitConfirmation();
 const noun=role==='brand_model'?'Model':role==='product_image'?'Product':'Asset',title=customTitle||(role==='brand_model'?'Model photographs':'Product photography');
 const [uploadRole,setUploadRole]=useState(roleOptions?.find(option=>!assets.some(a=>a.role===option.role&&a.status==='ready'))?.role||role),roles=roleOptions?.map(option=>option.role)||[role];
 const replaces=!['product_image','brand_model','other'].includes(uploadRole)&&assets.some(a=>a.role===uploadRole&&a.status==='ready');
 const [selectedRoles,setSelectedRoles]=useState<Record<string,string>>({});
 const readyPhotos=assets.filter(a=>roles.includes(a.role||'')&&a.status==='ready');
 const photos=roleOptions?roleOptions.map(option=>readyPhotos.find(a=>a.role===option.role&&a.id===selectedRoles[option.role])||readyPhotos.find(a=>a.role===option.role)).filter((asset):asset is BrandAssetEntry=>!!asset):role==='other'?assets:readyPhotos;
 const [adding,setAdding]=useState(false),[library,setLibrary]=useState(false),[file,setFile]=useState<File|null>(null),[name,setName]=useState(''),[preview,setPreview]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const input=useRef<HTMLInputElement>(null),pending=useRef(false),active=useRef(true);useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 useEffect(()=>{if(!file){setPreview('');return;}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url);},[file]);
 const acceptedImages = ["image/png", "image/jpeg", "image/webp"];
 function choose(file:File){
  const accepted = role === "other" ? acceptedImages.includes(file.type) : file.type.startsWith("image/");
  if (!accepted || file.size <= 0) {
   setError(role === "other" ? "Choose a non-empty PNG, JPEG, or WebP image." : "Choose a non-empty image file.");
   setLibrary(false);
   return;
  }
  setFile(file);setName(previous=>previous.trim()?previous:productPhotoName(file.name,photos));setError('');setLibrary(false);
 }
 function openSlot(nextRole:string){const previous=photos.find(asset=>asset.role===nextRole);setUploadRole(nextRole);setFile(null);setName(roleOptions?previous?.label||'':'');setError('');setAdding(true);}
 function close(){if(pending.current)return;setAdding(false);setFile(null);setName('');setError('');}
 async function add(){if(pending.current)return;let metadata;try{const previous=replaces?photos.find(asset=>asset.role===uploadRole):undefined;metadata=productPhotoMetadata(name,previous?.description||'',previous?.usageGuidance||'',noun.toLowerCase());if(!file)throw Error('Choose a '+noun.toLowerCase()+' photograph.');}catch(e){setError((e as Error).message);return;}
  if(replaces&&!await confirm({
   title:'Replace image?',
   description:'This upload will replace the current '+(roleOptions?.find(option=>option.role===uploadRole)?.label||'image')+'.',
   confirmLabel:'Replace image',
  }))return;
  pending.current=true;setBusy(true);setError('');try{const result=await uploadBrandImage(brandApi,putToUploadUrl,brandId,uploadRole,file!,metadata);if(active.current){onKitUpdated(result.kit);setFile(null);setName('');setAdding(false);toast.success(noun+' image added.');}}catch(e){setError(e instanceof Error?e.message:noun+' image could not be added.');}finally{pending.current=false;setBusy(false);}
 }
 async function switchPreview(role:string,assetId:string){
  if(await confirm({
   title:'Switch preview?',
   description:'Unsaved image details will be discarded.',
   confirmLabel:'Switch preview',
  }))setSelectedRoles(previous=>({...previous,[role]:assetId}));
 }
 return <section className="bpp-section" aria-label={title}>{confirmation}<header><h3>{title} ({photos.length})</h3>{role==='brand_model'&&onManageCharacters&&<button type="button" onClick={onManageCharacters}><UserRound size={14}/>Manage model profiles</button>}</header>{description&&<p className="bpp-additional-caption">{description}</p>}<div className={'bpp-grid'+(singleRow?' bpp-grid--row':'')}>
  {roleOptions?roleOptions.map(option=>{const asset=photos.find(a=>a.role===option.role),candidates=readyPhotos.filter(a=>a.role===option.role);return <div key={option.role} className="bpp-fixed-slot">{asset?<ProductPhotoCard key={asset.id} asset={asset} brandId={brandId} url={urls[asset.id]} onKitUpdated={onKitUpdated} typeLabel={option.label} allowDelete={false} onReplace={()=>openSlot(option.role)}/>:<button type="button" className="bpp-add-tile bpp-empty-slot" onClick={()=>openSlot(option.role)} disabled={busy}><Plus size={26}/><strong>{option.label}</strong><span>Add image</span></button>}{candidates.length>1&&<label className="bpp-slot-alternatives">Uploaded alternatives<select aria-label={option.label+" uploaded alternatives"} value={asset?.id||""} onChange={e=>void switchPreview(option.role,e.target.value)}>{candidates.map(candidate=><option key={candidate.id} value={candidate.id}>{candidate.label||candidate.fileName||"Uploaded image"}</option>)}</select></label>}</div>;}):<>{photos.map(asset=><ProductPhotoCard key={brandId+':'+asset.id} approval={approval?.eligible && !approval.eligible(asset) ? undefined : approval} asset={asset} brandId={brandId} url={urls[asset.id]} onKitUpdated={onKitUpdated} onUseModelImage={onUseModelImage} modelProfiles={modelProfiles} modelAssets={assets}/>)}<button type="button" className="bpp-add-tile" onClick={()=>openSlot(role)} disabled={busy}><Plus size={28}/><strong>{addLabel||'Add '+noun.toLowerCase()+' image'}</strong><span>Upload or choose from Content Library</span></button></>}

 </div>
 {adding&&<div className="bpp-composer"><header><h4>{addLabel||'Add '+noun.toLowerCase()+' image'}</h4><button type="button" aria-label={"Cancel adding "+noun.toLowerCase()+" image"} onClick={close} disabled={busy}><X size={17}/></button></header><div className="bpp-composer-body">
 {file&&<div className="bpp-new-preview">{preview?<img src={preview} alt={"Selected "+noun.toLowerCase()+" photograph"}/>:<Skeleton className="h-full w-full"/>}</div>}
 <div className="bpp-new-fields">{roleOptions&&<span className="bpp-role-label">{roleOptions.find(option=>option.role===uploadRole)?.label}</span>}<label htmlFor={'new-'+role+'-name-'+brandId}>{noun} image name</label><input id={'new-'+role+'-name-'+brandId} value={name} maxLength={120} onChange={e=>setName(e.target.value)} placeholder={role==='brand_model'?"e.g. Zoe — front portrait":roleOptions?"Name this logo or reference":role==="other"?"Name this style reference":"e.g. Matte Maroon lipstick"} disabled={busy}/>{file&&<small>{file.name}</small>}
 <input ref={input} type="file" accept={role === "other" ? acceptedImages.join(",") : "image/png,image/jpeg,image/webp,image/svg+xml"} hidden onChange={e=>{const next=e.target.files?.[0];e.target.value='';if(next)choose(next);}}/>
 <div className="bpp-actions"><button type="button" disabled={busy} onClick={()=>input.current?.click()}><Upload size={14}/>{file?'Choose another photo':'Upload photo'}</button><button type="button" disabled={busy} onClick={()=>setLibrary(true)}><ImagePlus size={14}/>Content Library</button><button type="button" className="bpp-save" disabled={busy||!file||!name.trim()} onClick={()=>void add()}>{busy?<Loader2 size={14} className="animate-spin"/>:<Plus size={14}/>}{replaces?'Replace image':'Add '+noun.toLowerCase()+' image'}</button></div>
 {error&&<p role="alert" className="bpp-error">{error}</p>}</div></div></div>}
 {library&&<BrandContentLibraryPicker roleLabel={noun+" photograph"} onClose={()=>setLibrary(false)} onSelect={async selected=>choose(selected)}/>}
 </section>;
}
