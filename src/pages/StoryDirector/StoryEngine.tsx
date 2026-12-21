import { Link, useSearchParams, useLocation } from 'react-router-dom';
import { Film, FolderOpen, Sparkles } from 'lucide-react';
import EventHighlight from '../EventHighlight/EventHighlight';
import LiveStoryDirector from './LiveStoryDirector';
import StoryLibrary from './StoryLibrary';
import StoryEngineHome from './StoryEngineHome';
import { StoryEngineBreadcrumb, storyEngineLocation } from './StoryEngineNavigation';
import './storyDirector.input.css';
import './storyWorkspace.header.css';
import './storyEngineNotices.css';

/** Existing Story Engine remains the single end-to-end entry; legacy footage routes are preserved. */
export default function StoryEngine() {
  const [query] = useSearchParams();
  const library=useLocation().pathname.endsWith('/stories');
  const {mode,footage,home,title}=storyEngineLocation(query);
  return <div className={"story-engine-page"+(library?" story-engine-library":"")}>
    <div className="sd-engine-navigation"><StoryEngineBreadcrumb home={home&&!library} title={library?'My Stories':title}/>
    <nav className="sd-engine-paths" aria-label="Story Engine creation paths">
      <Link to="/create/story-engine?mode=original"  aria-current={!library&&!home&&!footage?'page':undefined}><Sparkles size={14}/>Create a story</Link>
      <Link to="/create/story-engine?mode=footage" aria-current={footage?'page':undefined}><Film size={14}/> Footage stories</Link>
      <Link to="/create/story-engine/stories" className="inline-flex items-center gap-1.5" aria-current={library?'page':undefined}><FolderOpen size={14}/> All Existing Stories</Link>
    </nav></div>

    {library?<StoryLibrary/>:home?<StoryEngineHome/>:footage?<EventHighlight/>:<LiveStoryDirector key={query.get('story')??mode??'original'} embedded mode={mode==='product'?'product':mode==='image'?'image':'original'}/>}
  </div>;
}
