// ── Generic Undo/Redo Stack ──────────────────────────────────────────────────

import { useState, useCallback, useRef } from "react";

interface UndoRedoState<T> {
  current: T;
  undo: () => void;
  redo: () => void;
  push: (state: T) => void;
  canUndo: boolean;
  canRedo: boolean;
  reset: (state: T) => void;
}

const MAX_HISTORY = 100;

/**
 * Generic undo/redo hook. Tracks a history stack of snapshots.
 * `push()` saves the current state to history before overwriting.
 */
export function useUndoRedo<T>(initialState: T): UndoRedoState<T> {
  const [current, setCurrent] = useState<T>(initialState);
  const undoStack = useRef<T[]>([]);
  const redoStack = useRef<T[]>([]);

  const push = useCallback((newState: T) => {
    setCurrent((prev) => {
      undoStack.current.push(prev);
      if (undoStack.current.length > MAX_HISTORY) {
        undoStack.current.shift();
      }
      redoStack.current = []; // Clear redo on new action
      return newState;
    });
  }, []);

  const undo = useCallback(() => {
    if (undoStack.current.length === 0) return;
    setCurrent((prev) => {
      const previous = undoStack.current.pop()!;
      redoStack.current.push(prev);
      return previous;
    });
  }, []);

  const redo = useCallback(() => {
    if (redoStack.current.length === 0) return;
    setCurrent((prev) => {
      const next = redoStack.current.pop()!;
      undoStack.current.push(prev);
      return next;
    });
  }, []);

  const reset = useCallback((state: T) => {
    undoStack.current = [];
    redoStack.current = [];
    setCurrent(state);
  }, []);

  return {
    current,
    undo,
    redo,
    push,
    canUndo: undoStack.current.length > 0,
    canRedo: redoStack.current.length > 0,
    reset,
  };
}
