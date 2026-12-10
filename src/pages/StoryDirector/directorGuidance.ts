/** Editable starting guidance only; selecting a focus never calls a provider. */
export const DIRECTOR_GUIDANCE: Record<string,string> = {
 'Camera Movement':'Refine camera movement in the selected shot with a motivated path, controlled starts and stops, preserving framing and exact timing.',
 'Character Performance':'Refine character movement and observable emotional performance in the selected shot; preserve approved appearance and composition.',
 'Environmental Motion':'Refine environmental motion with physically plausible wind, water and atmosphere while preserving the approved setting.',
 'Emotional Expression':'Refine emotional performance through subtle gestures and reactions in motion, preserving approved narrative facts and storyboard appearance.',
 'Cinematic Movement':'Refine cinematic movement with motivated camera and subject motion, preserving the approved shot composition and duration.',
 'Motion Realism':'Refine motion realism, physical weight, balance and believable movement without changing approved appearance.',
 'Animation Pacing':'Refine the pacing of motion within the existing exact shot duration; preserve shot frame boundaries and total duration.',
 'Visual Continuity':'Refine motion continuity, eyelines and screen direction; preserve approved visual identity and spatial relationships.',
 'Character appearance':'Refine the selected character appearance and visual detail within the approved production medium, preserving canonical identity and approved references.',
 'Wardrobe design':'Refine wardrobe design and accessories for the selected character and appearance variation. Preserve approved narrative costume changes, age and all unrelated character wardrobes.',
 'Environment design':'Refine environment rendering, set design and spatial presentation for the selected location without changing its canonical identity.',
 'Visual consistency':'Improve visual continuity of the selected subject across its applicable shots without replacing unrelated character identities or references.',
 'Narrative continuity':'Clarify narrative continuity, entrances, exits, temporal relationships and motivated cause and effect while preserving approved history and character relationships.',
 'Visual composition':'Refine shot composition, subject placement and depth within the approved cinematic intent.',
 'Character performance':'Strengthen observable character performance, emotional expression and believable reactions in the selected shots.',
 'Narrative clarity':'Clarify cause and effect, discoveries, reactions and payoff in the selected execution plan. Preserve approved events, relationships, historical outcomes and exact duration.',
 'Spatial continuity':'Clarify exact sublocations, character positions, observer and target, eyelines and screen direction in the selected shots. Preserve location identities and intentional ambiguity.',
 'Cinematic storytelling':'Improve narrative communication using motivated establishing, POV, reaction, insert and reveal compositions where appropriate. Preserve approved story facts, shot count and total duration.',
 'Wardrobe continuity':'Refine wardrobe continuity across the selected shots, preserving the established costume, accessories and authorized wardrobe references.',
 'Environment continuity':'Refine environment continuity, spatial relationships and prop placement in the selected shots.',
 'Lighting and colour':'Refine lighting and colour treatment to serve the selected shots while preserving the approved environment identity.',
 'Motion guidance':'Refine subject and camera movement with motivated paths, weight, anticipation and controlled starts and stops.',
 'Audio guidance':'Refine music, atmospheric audio, sound design and silence for the selected scope without changing visual execution.',
 'Improve storytelling':'Strengthen the narrative arc, motivation and payoff while preserving the approved story.',
 'Visual direction':'Refine composition, lighting, color and environment to strengthen the visual identity.',
 'Cinematic Realism':'Refine toward cinematic realism with natural skin and material textures, physically plausible lighting and grounded motion in live-action photographic treatment. Preserve character and product identity, the approved narrative, exact wording and Brand Kit restrictions. Fantasy or adventure is the genre, not an illustration medium. Replace AI-inferred illustrated treatment when live-action realism is requested; flag conflicts with explicit protected restrictions.',
 'Cinematography':'Improve framing, lens choices and camera movement to support the narrative.',
 'Emotional depth':'Deepen character motivation and emotional connection through expressive, believable moments.',
 'Refine motion':'Refine subject and camera movement for smooth, intentional action and continuity.',
 'Continuity':'Improve continuity of character identity, environment, screen direction and visual details.',
 'Pacing':'Redistribute the selected shots’ integer-frame durations to improve pacing, holds and pauses. Preserve narrative, appearance, audio and the approved total duration.',
 'Transitions':'Suggest motivated transitions between adjacent shots while preserving story timing.'
};
export function toggleDirectorGuidance(text:string,action:string,selected:boolean){
 const guidance=DIRECTOR_GUIDANCE[action];
 return selected?text.replace(guidance,'').replace(/\n{3,}/g,'\n\n').trim():[text.trim(),guidance].filter(Boolean).join('\n');
}
