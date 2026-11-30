import { useEffect, useRef, useState } from "react";
import {
  createEditorHistory,
  recordEditorHistory,
  undoEditorHistory,
  redoEditorHistory,
} from "./editorHistory";
export function useEditorHistory<T>(
  value: T,
  restore: (value: T) => void,
  enabled: boolean,
  settled = true,
) {
  const history = useRef(createEditorHistory(value));
  const latest = useRef(value);
  latest.current = value;
  const [, refresh] = useState(0);
  const signature = JSON.stringify(value);
  useEffect(() => {
    if (!enabled) {
      history.current = createEditorHistory(value);
      return;
    }
    if (!settled) return;
    const timer = setTimeout(() => {
      const next = recordEditorHistory(history.current, latest.current);
      if (next !== history.current) {
        history.current = next;
        refresh((count) => count + 1);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [signature, enabled, settled]);
  const undo = () => {
    history.current = undoEditorHistory(
      recordEditorHistory(history.current, latest.current),
    );
    restore(structuredClone(history.current.present));
    refresh((count) => count + 1);
  };
  const redo = () => {
    history.current = redoEditorHistory(history.current);
    restore(structuredClone(history.current.present));
    refresh((count) => count + 1);
  };
  const pending = JSON.stringify(history.current.present) !== signature;
  return {
    undo,
    redo,
    canUndo: enabled && settled && (history.current.past.length > 0 || pending),
    canRedo:
      enabled && settled && !pending && history.current.future.length > 0,
  };
}
