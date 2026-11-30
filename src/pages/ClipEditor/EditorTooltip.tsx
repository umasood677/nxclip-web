import type {ReactElement,ReactNode} from 'react';
import {Tooltip,TooltipContent,TooltipTrigger} from '@/components/ui/tooltip';
/** Styled hints reuse the control itself, preserving timeline sizing and pointer capture. */
export function EditorTooltip({content,children}:{content:ReactNode;children:ReactElement}){
 if(!content)return children;
 return <Tooltip><TooltipTrigger asChild>{children}</TooltipTrigger><TooltipContent className="max-w-72 whitespace-pre-line text-left leading-relaxed">{content}</TooltipContent></Tooltip>;
}
