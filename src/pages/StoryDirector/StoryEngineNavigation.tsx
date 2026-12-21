import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';

export const STORY_ENGINE_HOME = '/create/story-engine';
export const STORY_WORKFLOW_STEPS=['Creative Input','Story','Directions','Storyboard','Production','Review'] as const;
export const storyWorkflowStep=(query:URLSearchParams)=>STORY_WORKFLOW_STEPS.find(step=>step.toLowerCase().replace(' ','-')===query.get('step'))??'Story';
export function storyWorkflowQuery(query:URLSearchParams,step:typeof STORY_WORKFLOW_STEPS[number]){
  const next=new URLSearchParams(query);next.set('step',step.toLowerCase().replace(' ','-'));return next;
}

export function storyEngineLocation(query: URLSearchParams) {
  const mode = query.get('mode');
  const storyId = query.get('story')?.trim();
  const footage = mode === 'footage';
  const creation = ['original', 'product', 'image'].includes(mode ?? '');
  const legacyWorkspace = query.get('workspace') === 'story-director';
  const home = !storyId && !footage && !creation && !legacyWorkspace;
  const title = footage ? 'Footage stories' : storyId ? storyWorkflowStep(query)
    : mode === 'product' ? 'Product Story' : mode === 'image' ? 'Image to Story' : 'Original Story';
  return { home, footage, storyId, title, mode };
}

export function StoryEngineBreadcrumb({ home, title }: { home: boolean; title: string }) {
  return <nav className="sd-engine-breadcrumb" aria-label="Breadcrumb">
    <Link className="sd-breadcrumb-back" to={home ? '/dashboard' : STORY_ENGINE_HOME}
      aria-label={home ? 'Back to Home' : 'Back to AI Story Engine'}><ArrowLeft size={14}/></Link>
    <ol>
      <li><Link to="/dashboard">Home</Link></li>
      <li><ChevronRight size={12} aria-hidden="true"/>{home
        ? <span aria-current="page">AI Story Engine</span>
        : <Link to={STORY_ENGINE_HOME}>AI Story Engine</Link>}</li>
      {!home && <li><ChevronRight size={12} aria-hidden="true"/><span aria-current="page">{title}</span></li>}
    </ol>
  </nav>;
}
