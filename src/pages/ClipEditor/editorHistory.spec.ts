import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createEditorHistory,
  recordEditorHistory,
  undoEditorHistory,
  redoEditorHistory,
} from "./editorHistory";
test("editor undo/redo restores exact copy, audio, picture and image edits without mutating originals", () => {
  const initial = {
    headline: "Approved headline",
    volume: 0.7,
    picture: { speed: 1 },
    layers: [{ id: "logo", opacity: 1 }],
  };
  let history = createEditorHistory(initial);
  history = recordEditorHistory(history, {
    ...initial,
    volume: 0.2,
    picture: { speed: 2 },
    layers: [{ id: "logo", opacity: 0.5 }],
  });
  assert.deepEqual(undoEditorHistory(history).present, initial);
  assert.deepEqual(
    redoEditorHistory(undoEditorHistory(history)).present,
    history.present,
  );
  assert.equal(recordEditorHistory(history, history.present), history);
  const changed = recordEditorHistory(undoEditorHistory(history), {
    ...initial,
    headline: "Edited headline",
  });
  assert.equal(changed.future.length, 0);
  assert.equal(initial.headline, "Approved headline");
});

test('font undo and redo preserve matching editable layers and rendered typography',()=>{
 const initial={layers:[{id:'caption',faceId:'old-face',text:'Exact approved copy'}],layout:{faceId:'old-face'}};
 const changed={layers:[{id:'caption',faceId:'new-face',text:'Exact approved copy'}],layout:{faceId:'new-face'}};
 const history=recordEditorHistory(createEditorHistory(initial),changed);
 assert.deepEqual(undoEditorHistory(history).present,initial);
 assert.deepEqual(redoEditorHistory(undoEditorHistory(history)).present,changed);
});
