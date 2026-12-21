export type DirectionPlanningState='submitted'|'saved'|'recoverable'|'failed';
/** A retained request proves submission only. Complete canonical results prove recovery. */
export function directionPlanningState(result:{status:string;requiresReview?:boolean;canRecoverTiming?:boolean;result?:{documents:readonly unknown[]}|null}):DirectionPlanningState{
 if(result.result?.documents.length===3)return 'saved';
 if(result.canRecoverTiming)return 'recoverable';
 return result.status==='failed'||result.status==='not-submitted'||result.requiresReview?'failed':'submitted';
}
export function directionPlanningFeedback(state:DirectionPlanningState){
 return state==='recoverable'?{badge:'Saved response available',title:'Recover your saved directions',description:'The complete response and its narration correction are retained. Recover them with validated scene-level audio timing, without another AI request or charge.'}:state==='saved'?{badge:'Directions available',title:'Restore your generated directions',description:'Complete directions are saved. Restore them without another AI planning request.'}:state==='failed'?{badge:'Generation stopped',title:'Directions could not finish',description:'No complete direction set is available to restore. Your approved Master Story is unchanged. Check the saved request, or review a fresh estimate for a new attempt. Nothing is retried automatically.'}:{badge:'Request retained',title:'Check your direction request',description:'The request is retained, but complete directions have not been confirmed. Check saved status before considering a new estimate. No new generation will be sent.'};
}

export function directionFooterMessage(running:boolean,retained:boolean,directionCount:number,approved:boolean):string|null{
 if(running||retained)return null;
 return approved?'Direction selection is ready. Continue to Storyboard.':directionCount?'Compare treatments and approve your direction selection.':'Choose a planning mode to create your directions.';
}

/** Confirmed workflow checkpoints; never a timer-based provider completion estimate. */
export function directionWorkflowProgress(phase?:string){return ({'analyzing-references':5,developing:15,validating:75,repair:85,finalizing:95,completed:100} as Record<string,number>)[phase??''];}
