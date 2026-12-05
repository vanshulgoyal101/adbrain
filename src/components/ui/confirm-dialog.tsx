"use client";

import * as React from "react";
import dynamic from "next/dynamic";

const ConfirmDialogView = dynamic(() => import("@/components/ui/confirm-dialog-view").then((m) => m.ConfirmDialogView), { ssr: false });

export type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** `danger` for deleting or disconnecting: the confirm button is solid red (S1's rule). */
  tone?: "default" | "danger";
};

/**
 * #403 S6: the one confirmation, replacing `window.confirm` (unstyled, and suppressed by some
 * in-app browsers). Render the returned element; `await confirm({...})` resolves true only on the
 * confirm button. Escape, the overlay and Cancel all resolve false.
 */
export function useConfirm(): [(options: ConfirmOptions) => Promise<boolean>, React.ReactNode] {
  const [options, setOptions] = React.useState<ConfirmOptions | null>(null);
  // Kept after closing so Radix closes the content itself and returns focus to the opener.
  const [shown, setShown] = React.useState<ConfirmOptions | null>(null);
  const resolver = React.useRef<((confirmed: boolean) => void) | null>(null);

  const settle = React.useCallback((confirmed: boolean) => {
    resolver.current?.(confirmed);
    resolver.current = null;
    setOptions(null);
  }, []);

  const confirm = React.useCallback((next: ConfirmOptions) => {
    resolver.current?.(false);
    setOptions(next);
    setShown(next);
    return new Promise<boolean>((resolve) => { resolver.current = resolve; });
  }, []);

  React.useEffect(() => () => resolver.current?.(false), []);

  const dialog = shown ? <ConfirmDialogView open={options !== null} shown={shown} settle={settle} /> : null;
  return [confirm, dialog];
}
