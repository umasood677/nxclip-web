import React from 'react';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { ImageStudioTypographyControls } from '../../ImageStudio/components/ImageStudioTypographyControls';
import { CanonicalTypographyControls } from '../CanonicalTypographyControls';
import { createDefaultComposition } from '../../../lib/clipTypography/canonicalAuthoring';
import { CollapsiblePanel as SharedSection } from '../../../components/common/CollapsiblePanel';
import { CollapsiblePanel as AdSection } from '../../AdStudio/components/CollapsiblePanel';

test('Image and Clip reuse Ad inspector sections and keep color before effects', () => {
  assert.equal(SharedSection, AdSection);
  const views = [
    <ImageStudioTypographyControls editLayers={[{id:'text-1',type:'text',text:'Preserved caption',visible:true,faceId:'inter-700-normal'}]} selectedLayerId="text-1" useCanonicalFaces />,
    <CanonicalTypographyControls draft={createDefaultComposition(5000, 'Preserved caption')} durationMs={5000} aspect="16:9" onChange={() => {}} onPatchActive={() => {}} />,
  ];
  for (const view of views) {
    const html = renderToStaticMarkup(view);
    for (const section of ['Font &amp; text', 'Transform &amp; alignment', 'Color &amp; appearance']) assert.ok(html.includes(section));
    assert.ok(html.indexOf('Text color') < html.indexOf('Stroke color'));
    assert.ok(html.indexOf('Stroke color') < html.indexOf('Shadow color'));
    assert.ok(html.includes('Horizontal position'));
    assert.ok(html.includes('Vertical position'));
    assert.ok(html.includes('Preserved caption'));
    assert.ok(html.includes('aria-expanded="false"')); // Transform starts compact, not removed.
  }
});

test('Clip typography heading has no beta badge and keeps environment authorization disclosure', () => {
  const source = readFileSync('src/pages/ClipEditor/ClipEditor.tsx', 'utf8');
  const panel = source.slice(source.indexOf('<AccordionItem value="meme"'), source.indexOf('<AccordionItem value="audio"'));
  assert.ok(panel.includes('Typography'));
  assert.ok(!panel.includes('meme.beta'));
  assert.ok(panel.includes('kill switch')); // Removing a product label must not hide export restrictions.
});
