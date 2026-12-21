import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ContentLibrary from '../ContentLibrary';

test('studio toolbar preserves one cross-studio search utility and a distinct upload action', () => {
  const html = renderToStaticMarkup(<MemoryRouter initialEntries={['/my-content?studio=uploads']}><ContentLibrary/></MemoryRouter>);
  assert.ok(html.includes('aria-label="Content studios"'));
  for(const label of ['My Uploads','Image Studio','Meme Studio','Clip Studio','Ad Studio','AI Story Engine','Other Content']) assert.ok(html.includes(label),label);
  assert.equal((html.match(/aria-label="Search all studios"/g) || []).length,1);
  assert.ok(html.includes('library-upload-primary'));
  assert.ok(html.includes('aria-label="Library view"'));
  assert.ok(html.includes('aria-label="Media type"'));
  assert.ok(!html.includes('>Superseded</option>'));
  assert.ok(html.includes('>Approved</option>'));
  assert.ok(html.includes('>Uploaded</option>'));
});
test('Story categories retain supported actions and cross-studio query selection',()=>{
  const html=renderToStaticMarkup(<MemoryRouter initialEntries={['/my-content?studio=story']}><ContentLibrary/></MemoryRouter>);
  for(const label of ['Stories','All assets','Visuals','Animations','Voice &amp; Audio','Exports'])assert.ok(html.includes(label),label);
  const search=renderToStaticMarkup(<MemoryRouter initialEntries={['/my-content?studio=all']}><ContentLibrary/></MemoryRouter>);
  assert.ok(search.includes('Search across all studios'));
  assert.ok(search.includes('library-global-search is-active'));
});
