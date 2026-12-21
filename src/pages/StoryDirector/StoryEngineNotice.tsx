import type {ReactNode} from 'react';
import {AlertTriangle,Info,LoaderCircle} from 'lucide-react';
import './storyEngineNotices.css';

export type NoticeTone='warning'|'info'|'success';
/** Conservative completion phrases shared by Story Engine operation feedback.
 * Failure/partial-result messages keep their warning even when they mention saved work. */
export function storyNoticeTone(message:string,fallback:NoticeTone='warning'):NoticeTone{
 if(/\b(?:failed|could not|couldn.t|unable|not saved|not applied|no recoverable|overlap|exceeded|conflict|still processing|being preserved|confirming|needs attention|needs checking|not submitted|rejected|denied|uncertain)\b/i.test(message))return 'warning';
 if(/^(?:Animations and planned speech are saved\.|Planned audio saved as separate editable layers\.|All planned speech in this scope is already available\.|Narration (?:plan )?saved\.)/i.test(message))return 'success';
 return /^(?:Storyboard visuals approved\.|Animations approved\.|Direction selection is ready\.|Story reviewed\.|Current example saved for this session\.|Name updated in your draft\.|Story saved\.|Current (?:saved )?story (?:saved|approved)\.|Exact saved story approved\.|Changes staged\.|Example (?:saved|reopened)\.|\d+ Director improvements? applied|Director improvements applied\.|Selected refinements applied|Reviewed (?:production )?changes (?:were )?saved|Voice audio saved\.|Saved voice audio recovered\.|Narration (?:placement corrected|timing saved)\.|Saved artwork restored\.|Artwork updated\.|Selected directions approved\.|Approved creative treatments and previews are ready\.|Creative directions are ready\.|Saved text-only directions recovered\.|Editable project is ready\.|Story deleted\.|The reviewed changes are in your draft\.)/i.test(message)?'success':fallback;
}
export function StoryEngineNotice({children,busy=false,tone,className=''}:{children:ReactNode;busy?:boolean;tone?:NoticeTone;className?:string}){
 const resolvedTone=tone??(typeof children==='string'?storyNoticeTone(children):'warning');
 const Icon=busy?LoaderCircle:resolvedTone==='success'||resolvedTone==='info'?Info:AlertTriangle;
 return <p className={`se-inline-notice${busy?' is-busy':''}${resolvedTone==='success'?' is-success':resolvedTone==='info'?' is-info':''} ${className}`.trim()} role="status" aria-live="polite"><Icon size={14} aria-hidden="true"/><span>{children}</span></p>;
}
