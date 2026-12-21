import {test} from 'node:test';
import assert from 'node:assert/strict';
import {refinementMayAffectArtwork,resolveRefinementIntent} from '@/lib/storyCore/contracts/refinement-policy';
import {DIRECTOR_GUIDANCE,toggleDirectorGuidance} from './directorGuidance';

test('selecting Pacing keeps a timing-only request free of unnecessary artwork authorization',()=>{
 const scope={kind:'scene' as const,id:'selected-scene'};
 const instruction='Pacing. '+toggleDirectorGuidance('', 'Pacing',false);
 assert.equal(refinementMayAffectArtwork(instruction,scope),false);
 assert.ok(resolveRefinementIntent(instruction,scope).allowedProperties.includes('pacing'));
 assert.equal(toggleDirectorGuidance(DIRECTOR_GUIDANCE.Pacing,'Pacing',true),'');
});

test('a story-wide internal-monologue request stays audio-only when production context is appended',()=>{
 const instruction='Create a cinematic internal monologue across all scenes. Preserve exact shot timing and approved visuals. Animation production context (guidance only): AI Image-to-Video; planned duration 3.00s. Refine motion and performance only. Preserve approved storyboard composition.';
 const scope={kind:'story' as const,id:'selected-story'};
 assert.deepEqual(resolveRefinementIntent(instruction,scope).allowedProperties,['audio']);
 assert.equal(refinementMayAffectArtwork(instruction,scope),false);
});
