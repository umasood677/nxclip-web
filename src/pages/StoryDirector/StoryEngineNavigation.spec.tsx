import React from 'react';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryRouter } from 'react-router-dom';
import { renderToStaticMarkup } from 'react-dom/server';
import { StoryEngineBreadcrumb, storyEngineLocation, STORY_ENGINE_HOME, storyWorkflowQuery,storyWorkflowStep } from './StoryEngineNavigation';

test('Review Story explicitly leaves Creative Input on every visit while preserving story and creation context',()=>{
 for(const search of ['mode=image&compose=1','mode=image&step=creative-input','story=existing&step=creative-input&mode=image']){
  const current=new URLSearchParams(search),original=current.toString();
  for(let visit=0;visit<3;visit++){
   const creative=storyWorkflowQuery(current,'Creative Input'),review=storyWorkflowQuery(creative,'Story');
   assert.equal(storyWorkflowStep(review),'Story');assert.equal(review.get('story'),current.get('story'));assert.equal(review.get('mode'),'image');
   assert.equal(current.toString(),original);
  }
 }
});

test('breadcrumb parent returns to the landing page without workspace parameters', () => {
  for (const search of ['mode=original', 'mode=product', 'mode=image', 'mode=footage', 'story=saved-story', 'workspace=story-director']) {
    const location = storyEngineLocation(new URLSearchParams(search));
    assert.equal(location.home, false, search);
    const html = renderToStaticMarkup(<MemoryRouter initialEntries={[`${STORY_ENGINE_HOME}?${search}`]}>
      <StoryEngineBreadcrumb home={location.home} title={location.title}/>
    </MemoryRouter>);
    assert.match(html, /href="\/create\/story-engine"/);
    assert.match(html, /href="\/dashboard"[^>]*>Home/);
    assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);
    // Following the parent target must resolve to the landing page, not the previous input/workspace.
    assert.equal(storyEngineLocation(new URL(STORY_ENGINE_HOME, 'https://nxclip.test').searchParams).home, true);
  }
});

test('landing breadcrumb matches the Home hierarchy and ignores empty or unknown workspace selectors', () => {
  for (const search of ['', 'story=', 'mode=unknown']) assert.equal(storyEngineLocation(new URLSearchParams(search)).home, true);
  const html = renderToStaticMarkup(<MemoryRouter><StoryEngineBreadcrumb home title=""/></MemoryRouter>);
  assert.match(html, /Back to Home/);
  assert.match(html, /aria-current="page">AI Story Engine/);
  assert.doesNotMatch(html, /href="\/create\/story-engine"/);
});


test('saved-story breadcrumbs use the same active step names as the workflow navigation',()=>{
 for(const [step,title] of [['creative-input','Creative Input'],['story','Story'],['directions','Directions'],['storyboard','Storyboard'],['production','Production'],['review','Review']]){
  const location=storyEngineLocation(new URLSearchParams('story=saved-story&step='+step));assert.equal(location.title,title);
  const html=renderToStaticMarkup(<MemoryRouter><StoryEngineBreadcrumb home={false} title={location.title}/></MemoryRouter>);assert(html.includes('aria-current="page">'+title));
 }
 assert.equal(storyEngineLocation(new URLSearchParams('story=saved-story&step=unknown')).title,'Story');
});
