/** Editable starting guidance only; selecting a focus never calls a provider. */
export const DIRECTOR_GUIDANCE: Record<string,string> = {
 'Improve storytelling':'Strengthen the narrative arc, motivation and payoff while preserving the approved story.',
 'Visual direction':'Refine composition, lighting, color and environment to strengthen the visual identity.',
 'Cinematic Realism':'Refine toward cinematic realism with natural skin and material textures, physically plausible lighting and grounded motion in live-action photographic treatment. Preserve character and product identity, the approved narrative, exact wording and Brand Kit restrictions. Fantasy or adventure is the genre, not an illustration medium. Replace AI-inferred illustrated treatment when live-action realism is requested; flag conflicts with explicit protected restrictions.',
 'Cinematography':'Improve framing, lens choices and camera movement to support the narrative.',
 'Emotional depth':'Deepen character motivation and emotional connection through expressive, believable moments.',
 'Refine motion':'Refine subject and camera movement for smooth, intentional action and continuity.',
 'Continuity':'Improve continuity of character identity, environment, screen direction and visual details.',
 'Pacing':'Adjust pacing and shot rhythm to balance anticipation, action and emotional pauses.',
 'Transitions':'Suggest motivated transitions between adjacent shots while preserving story timing.'
};
export function toggleDirectorGuidance(text:string,action:string,selected:boolean){
 const guidance=DIRECTOR_GUIDANCE[action];
 return selected?text.replace(guidance,'').replace(/\n{3,}/g,'\n\n').trim():[text.trim(),guidance].filter(Boolean).join('\n');
}
