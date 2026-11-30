import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { aspectToPixelSize, fontSizePctFromPx, fontSizePxFromPct } from '../../../lib/clipTypography/canonicalAuthoring';

function callback(name: string, context: Record<string, unknown>) {
  const source = ts.createSourceFile('ClipEditor.tsx', readFileSync('src/pages/ClipEditor/ClipEditor.tsx', 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let expression: ts.Node | undefined;
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === name && node.initializer && ts.isCallExpression(node.initializer)) expression = node.initializer.arguments[0];
    ts.forEachChild(node, visit);
  };
  visit(source); assert.ok(expression);
  const js = ts.transpileModule(`const callback = ${expression.getText(source)}; callback;`, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  return vm.runInNewContext(js, context);
}

test('percentage sizing scales with the saved composition without changing old pixel values', () => {
  for (const aspect of ['9:16', '16:9', '1:1']) {
    const { height } = aspectToPixelSize(aspect);
    assert.ok(Math.abs(fontSizePctFromPx(fontSizePxFromPct(8, height), height) - 8) < 0.1);
  }
  assert.equal(fontSizePxFromPct(8, 1920), 154);
  assert.equal(fontSizePxFromPct(8, 1080), 86);
});

test('actual layout rebuild coalesces continuous changes and retains exact face/aspect', async () => {
  const calls: Array<{draft: {layers: Array<{fontSize: number; faceId: string}>}; options: {aspect: string;durationMs:number}}> = [];
  const applied: unknown[] = [];
  const rebuild = callback('rebuildCanonicalFromComposition', {
    setTimeout, t3RebuildSeq: {current: 0}, clipAspect: '16:9', trimStart: 0, trimEnd: 10,editorVideo:{speed:2},
    setT3LayoutBusy: () => {}, setT3LayoutError: () => {}, setTopText: () => {}, setBottomText: () => {}, setCaptionFontId: () => {},
    CLIP_CAPTION_FONTS: [], setCanonicalTypographyRaw: (value: unknown) => applied.push(value),
    buildLayoutFromComposition: async (draft: typeof calls[number]['draft'], options: {aspect: string;durationMs:number}) => { calls.push({draft, options}); return {version:1}; },
  });
  const draft = (fontSize: number) => ({layers: [{fontSize, text:'Actual text', faceId:'playfair-display-400-italic'}]});
  await Promise.all([rebuild(draft(60), true), rebuild(draft(80), true), rebuild(draft(100), true)]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].draft.layers[0].fontSize, 100);
  assert.equal(calls[0].draft.layers[0].faceId, 'playfair-display-400-italic');
  assert.equal(calls[0].options.aspect, '16:9');
  assert.equal(calls[0].options.durationMs,5000);
  assert.equal(applied.length, 1);
});

test('actual pointer-up callback commits one measured layout without another debounce', () => {
  let draft = {activeLayerId:'caption-1', layers:[{id:'caption-1', positionX:0.5, verticalAnchor:0.8}]};
  let committed = 0;
  const move = callback('onT3PositionChange', {
    setT3Composition: (update: (prior: typeof draft) => typeof draft) => { draft = update(draft); },
    t3LayoutBusy:false,canonicalTypographyRaw:{},editorTypography:()=>({plan:{}}),t3Composition:{safeInset:0.08},setHasUnappliedChanges:()=>{},setCanonicalTypographyRaw:()=>{},
    positionCanonicalLayer:(_plan:unknown,_id:string,patch:unknown)=>{committed++;return patch;},canonicalLayerPosition:(patch:unknown)=>patch,
  });
  move('caption-1', {positionX:0.3, verticalAnchor:0.4});
  assert.equal(committed, 1);
  assert.equal(draft.layers[0].positionX, 0.3);
  assert.equal(draft.layers[0].verticalAnchor, 0.4);
});
