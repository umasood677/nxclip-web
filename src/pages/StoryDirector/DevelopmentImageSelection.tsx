import {VERTEX_IMAGE_MODEL_ORDER,VERTEX_IMAGE_MAX_SUBMISSIONS} from '@/lib/storyCore/contracts/admin-ai-configuration';
import './developmentImageSelection.css';
export type DevelopmentImageSelection=import('@/lib/storyCore/contracts/admin-ai-configuration').VertexImageSelection;
export function developmentImageSelection(modelId:string,region:string,limit:number,budget:number):DevelopmentImageSelection|undefined {
 if(!modelId)return undefined;
 const index=VERTEX_IMAGE_MODEL_ORDER.indexOf(modelId as typeof VERTEX_IMAGE_MODEL_ORDER[number]);
 if(index<0||!Number.isInteger(limit)||limit<1||limit>VERTEX_IMAGE_MAX_SUBMISSIONS||index+limit>VERTEX_IMAGE_MODEL_ORDER.length||!Number.isFinite(budget)||budget<=0)throw Error('Review the local model, submission limit and per-shot budget.');
 return {modelId,region,resolution:'1K',maximumCostUsd:budget,maximumSubmissions:limit,providerProfile:'extended-reliability',...(limit>1?{fallbackModelIds:VERTEX_IMAGE_MODEL_ORDER.slice(index+1,index+limit)}:{})};
}
export function DevelopmentImageSelectionControl({modelId,region,limit,budget,onChange,disabled}:{modelId:string;region:string;limit:number;budget:number;disabled:boolean;onChange:(value:{modelId:string;region:string;limit:number;budget:number})=>void}){
 const value={modelId,region,limit,budget},index=VERTEX_IMAGE_MODEL_ORDER.indexOf(modelId as typeof VERTEX_IMAGE_MODEL_ORDER[number]);
 return <details className="sd-local-image-selection"><summary>Local image model</summary><div>
 <label>Model<select aria-label="Local image model" disabled={disabled} value={modelId} onChange={event=>onChange({...value,modelId:event.target.value,limit:1})}><option value="">Configured default</option>{VERTEX_IMAGE_MODEL_ORDER.map((model,index)=><option key={model} value={model}>{['Standard','Balanced','Economy','Advanced','Premium'][index]} · {model}</option>)}</select></label>
 {modelId&&<><label>Route<select aria-label="Local image region" disabled={disabled} value={region} onChange={event=>onChange({...value,region:event.target.value})}><option value="us-central1">us-central1</option><option value="global">Global · local UAT</option></select></label>
 <label>Maximum submissions<select aria-label="Maximum image submissions" disabled={disabled} value={limit} onChange={event=>onChange({...value,limit:Number(event.target.value)})}>{Array.from({length:Math.min(VERTEX_IMAGE_MAX_SUBMISSIONS,VERTEX_IMAGE_MODEL_ORDER.length-index)},(_,index)=><option key={index} value={index+1}>{index+1}</option>)}</select></label>
 <label>Per-shot ceiling (USD)<input aria-label="Local image budget per shot" type="number" min="0.01" step="0.01" disabled={disabled} value={budget} onChange={event=>onChange({...value,budget:Number(event.target.value)})}/></label><small>1K · Alternatives require verified eligibility. Review the quoted cost before generating.</small></>}
 </div></details>;
}
