"use client";

import { useEffect, useRef, useState } from "react";

export function usePlacedErrors() {
  const [creating, setCreating] = useState(false);
  const [sendingNew, setSendingNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // #667: a composer or review error shows beside the control that needs fixing, not in the page banner far above it.
  const [placedError, setPlacedError] = useState<{ at: "leadform" | "budget" | "ads" | "composer" | "review"; message: string } | null>(null);
  const placedErrorRef = useRef<HTMLParagraphElement | null>(null);
  useEffect(() => {
    // #772: field errors focus their control; the ads error focuses the first ad.
    const fieldId = placedError?.at === "leadform" || placedError?.at === "budget" ? placedError.at : placedError?.at === "ads" ? "campaign-ad-picker" : null;
    if (fieldId) {
      const target = document.getElementById(fieldId);
      const field = fieldId === "campaign-ad-picker" ? target?.querySelector<HTMLElement>('button[aria-pressed]') : target;
      field?.scrollIntoView?.({ block: "center" });
      field?.focus();
    } else if (placedError) placedErrorRef.current?.scrollIntoView?.({ block: "center" });
  }, [placedError]);
  function failAt(at: "leadform" | "budget" | "ads" | "composer" | "review", message: string) {
    setError(null);
    setPlacedError({ at, message });
  }
  function clearErrors() {
    setError(null);
    setPlacedError(null);
  }
  return { setError, clearErrors, sendingNew, creating, placedError, setPlacedError, failAt, setCreating, setSendingNew, error, placedErrorRef };
}
