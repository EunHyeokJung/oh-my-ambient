"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  DRAG_START_PX,
  LONG_PRESS_MS,
  previewDrop,
  projectGesture,
  type CanvasGrid,
  type DropPreview,
  type GestureKind,
} from "./widgetGesture";
import type { WidgetLayoutItem } from "./widgetLayout";

type Session = {
  origin: WidgetLayoutItem;
  kind: GestureKind;
  shell: HTMLElement;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  grid: CanvasGrid;
  timer?: number;
  frame?: number;
  preview?: DropPreview;
};

type Options = {
  editing: boolean;
  grid: CanvasGrid;
  layout: WidgetLayoutItem[];
  pins: string[];
  onEdit: () => void;
  onBlocked: () => void;
  onCommit: (preview: DropPreview, kind: GestureKind) => void;
};

export function isWidgetGestureControl(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest(
    "button, input, select, textarea, a, [contenteditable=true], [role=button], [role=slider], [data-widget-gesture=ignore]",
  ));
}

function release(s: Session) {
  if (s.timer !== undefined) window.clearTimeout(s.timer);
  if (s.frame !== undefined) window.cancelAnimationFrame(s.frame);
  if (s.shell.hasPointerCapture(s.pointerId)) s.shell.releasePointerCapture(s.pointerId);
  s.shell.style.removeProperty("--drag-offset");
  s.shell.style.removeProperty("--resize-width");
  s.shell.style.removeProperty("--resize-height");
}

function moved(s: Session) {
  return Math.hypot(s.x - s.startX, s.y - s.startY) >= DRAG_START_PX;
}

export function useWidgetGesture({ editing, grid, layout, pins, onEdit, onBlocked, onCommit }: Options) {
  const session = useRef<Session | null>(null);
  const [pressingId, setPressingId] = useState<string | null>(null);
  const [preview, setPreview] = useState<DropPreview | null>(null);

  const cancel = useCallback((pointerId?: number) => {
    const s = session.current;
    if (!s || (pointerId !== undefined && pointerId !== s.pointerId)) return false;
    session.current = null;
    release(s);
    setPressingId(null);
    setPreview(null);
    return true;
  }, []);

  useEffect(() => {
    const interrupt = () => { cancel(); };
    const visibility = () => { if (document.hidden) interrupt(); };
    window.addEventListener("blur", interrupt);
    window.addEventListener("resize", interrupt);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("blur", interrupt);
      window.removeEventListener("resize", interrupt);
      document.removeEventListener("visibilitychange", visibility);
      const current = session.current;
      session.current = null;
      if (current) release(current);
    };
  }, [cancel]);

  const begin = (event: ReactPointerEvent<HTMLElement>, id: string, kind: GestureKind) => {
    if (session.current || !event.isPrimary || event.button !== 0 || event.ctrlKey ||
        (kind === "move" && isWidgetGestureControl(event.target))) return;
    const shell = event.currentTarget.closest<HTMLElement>("[data-widget-id]");
    const origin = layout.find((item) => item.id === id);
    if (!shell || !origin) return;
    if (editing && pins.includes(id)) {
      onBlocked();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    // Capture on the stable shell, including when pressing the resize handle.
    // Edit controls can be inserted or removed during a long press.
    shell.setPointerCapture(event.pointerId);
    const s: Session = {
      shell, origin, kind, grid, pointerId: event.pointerId,
      startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY,
    };
    session.current = s;
    if (editing) return;
    setPressingId(id);
    s.timer = window.setTimeout(() => {
      if (session.current !== s) return;
      s.timer = undefined;
      s.startX = s.x;
      s.startY = s.y;
      setPressingId(null);
      onEdit();
      if (pins.includes(id)) {
        cancel();
        onBlocked();
      }
    }, LONG_PRESS_MS);
  };

  const project = (s: Session) => projectGesture(s.origin, s.kind, s.grid, s.x - s.startX, s.y - s.startY);

  const move = (event: ReactPointerEvent<HTMLElement>) => {
    const s = session.current;
    if (!s || s.pointerId !== event.pointerId) return;
    if (event.buttons === 0) {
      cancel();
      return;
    }
    event.preventDefault();
    s.x = event.clientX;
    s.y = event.clientY;
    if (!s.preview && !moved(s)) return;
    if (s.timer !== undefined) {
      window.clearTimeout(s.timer);
      s.timer = undefined;
      setPressingId(null);
      onEdit();
      if (pins.includes(s.origin.id)) {
        cancel();
        onBlocked();
        return;
      }
    }
    if (s.frame !== undefined) return;
    s.frame = window.requestAnimationFrame(() => {
      s.frame = undefined;
      if (session.current !== s) return;
      const rect = project(s);
      const { unit, gutter } = s.grid;
      if (s.kind === "move") {
        const x = (rect.x - s.origin.x) * unit;
        const y = (rect.y - s.origin.y) * unit;
        s.shell.style.setProperty("--drag-offset", `translate3d(${x}px, ${y}px, 0)`);
      } else {
        s.shell.style.setProperty("--resize-width", `${Math.max(1, rect.w * unit - gutter)}px`);
        s.shell.style.setProperty("--resize-height", `${Math.max(1, rect.h * unit - gutter)}px`);
      }
      // Continuous feedback stays on the active element. Reflow siblings
      // only at snap boundaries, keeping the rendered widgets mounted.
      const next = previewDrop(layout, s.origin, rect, s.grid.columns, pins, s.preview, s.kind === "move" ? s.grid : undefined);
      if (next !== s.preview) {
        s.preview = next;
        setPreview(next);
      }
    });
  };

  const finish = (event: ReactPointerEvent<HTMLElement>) => {
    const s = session.current;
    if (!s || event.pointerId !== s.pointerId) return;
    s.x = event.clientX;
    s.y = event.clientY;
    // Pointer-up can precede a pending frame. Resolve its exact coordinates
    // once without ever committing a cancelled or stale intermediate frame.
    cancel();
    if (!s.preview && !moved(s)) return;
    if (!editing) onEdit();
    const next = previewDrop(layout, s.origin, project(s), s.grid.columns, pins, s.preview, s.kind === "move" ? s.grid : undefined);
    if (next.blocked) onBlocked();
    else onCommit(next, s.kind);
  };

  return { begin, move, finish, cancel, pressingId, preview };
}
