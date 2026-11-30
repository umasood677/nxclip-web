export interface EditorHistory<T> {
  past: T[];
  present: T;
  future: T[];
}
export function createEditorHistory<T>(value: T): EditorHistory<T> {
  return { past: [], present: structuredClone(value), future: [] };
}
export function recordEditorHistory<T>(
  history: EditorHistory<T>,
  value: T,
): EditorHistory<T> {
  if (JSON.stringify(history.present) === JSON.stringify(value)) return history;
  return {
    past: [...history.past.slice(-99), structuredClone(history.present)],
    present: structuredClone(value),
    future: [],
  };
}
export function undoEditorHistory<T>(
  history: EditorHistory<T>,
): EditorHistory<T> {
  if (!history.past.length) return history;
  return {
    past: history.past.slice(0, -1),
    present: structuredClone(history.past.at(-1)!),
    future: [structuredClone(history.present), ...history.future],
  };
}
export function redoEditorHistory<T>(
  history: EditorHistory<T>,
): EditorHistory<T> {
  if (!history.future.length) return history;
  return {
    past: [...history.past, structuredClone(history.present)],
    present: structuredClone(history.future[0]),
    future: history.future.slice(1),
  };
}
