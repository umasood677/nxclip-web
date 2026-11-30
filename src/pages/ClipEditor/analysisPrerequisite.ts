export type AnalysisPrerequisiteReason='apply'|'render'|'rendering'|null;
/** Only a server-verified current output unlocks analysis of composed footage. */
export function analysisPrerequisite(required:boolean,verified:boolean,pending:boolean,rendering:boolean):AnalysisPrerequisiteReason {
  if(!required)return null;
  if(rendering)return 'rendering';
  if(pending)return 'apply';
  return verified?null:'render';
}
