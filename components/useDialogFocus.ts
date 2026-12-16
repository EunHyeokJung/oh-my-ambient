"use client";

import { useEffect, type RefObject } from "react";

// A drawer and a modal share one keyboard boundary. Keep the trigger available
// for keyboard users, even if the dialog closes through its backdrop.
export function useDialogFocus(initial: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const target = initial.current;
    const dialog = target?.closest<HTMLElement>('[role="dialog"]');
    if (!dialog || !target) return;
    const previous = document.activeElement;
    target.focus({ preventScroll: true });
    const trap = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return;
      const radio = event.target;
      if (radio instanceof HTMLElement && radio.matches('[role="radio"]') && dialog.contains(radio)) {
        const group = radio.closest('[role="radiogroup"]');
        const choices = Array.from(group?.querySelectorAll<HTMLElement>('[role="radio"]:not(:disabled)') ?? []);
        const step = ["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : ["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 0;
        if (step && choices.length) {
          event.preventDefault();
          const next = choices[(choices.indexOf(radio) + step + choices.length) % choices.length];
          next.focus();
          next.click();
          return;
        }
      }
      if (event.key !== "Tab") return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(
        'button, input, select, textarea, a[href], [tabindex]',
      )).filter((el) => !el.matches(":disabled") && el.tabIndex >= 0 && el.getClientRects().length);
      if (!items.length) return;
      const active = document.activeElement;
      if (!items.includes(active as HTMLElement) || active === (event.shiftKey ? items[0] : items.at(-1))) {
        event.preventDefault();
        (event.shiftKey ? items.at(-1) : items[0])?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [initial]);
}
