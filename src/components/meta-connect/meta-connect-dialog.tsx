"use client";

import { failureText } from "@/lib/failure-text";
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useNotices, useNoticeGroup } from "@/i18n/notices";
import type { AttemptDTO, ConnectIntent, ConnectionDTO } from "@/lib/meta/connect-contracts";
import {
  createMetaConnectClient,
  MetaConnectClientError,
  type MetaConnectClient,
} from "@/lib/meta-connect-ui/client";
import { continueInTab } from "@/lib/meta-connect-ui/navigate";
import { DisconnectedStep } from "@/components/meta-connect/disconnected-step";
import { SelectionStep } from "@/components/meta-connect/selection-step";
import { ConnectedStep } from "@/components/meta-connect/connected-step";
import { RecoveryStep, blockerKey } from "@/components/meta-connect/recovery-step";
import { DialogHeader, replacesSelection, useFocusTrap, waitOrAbort } from "@/components/meta-connect/dialog-helpers";
import { isConnected } from "@/components/meta-connect/account-format";

const defaultClient = createMetaConnectClient();
/** How long the popup may stay silent before we offer to continue in this tab (#474). */
export const POPUP_FALLBACK_MS = 3000;

type DialogView = "loading" | "disconnected" | "selection" | "recovery" | "connected";

export type MetaConnectDialogProps = {
  businessId: string;
  intent: ConnectIntent;
  open: boolean;
  onClose: () => void;
  onConnected: (connection: ConnectionDTO) => void;
  onBeforeStart?: () => Promise<ConnectIntent>;
  initialAttempt?: AttemptDTO;
  client?: MetaConnectClient;
};

export function MetaConnectDialog({
  businessId,
  intent,
  open,
  onClose,
  onConnected,
  onBeforeStart,
  initialAttempt,
  client = defaultClient,
}: MetaConnectDialogProps) {
  const tx = useNoticeGroup("brandTexts");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const tn = useNotices();
  const triggerRef = useRef<HTMLElement | null>(null);
  const popupRef = useRef<Window | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const attemptRef = useRef<string | null>(null);
  const [view, setView] = useState<DialogView>("loading");
  const [connection, setConnection] = useState<ConnectionDTO | null>(null);
  const [attempt, setAttempt] = useState<AttemptDTO | null>(null);
  const [selectedPairId, setSelectedPairId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const failText = (reason: unknown, fallback: string): string => {
    const key = reason instanceof MetaConnectClientError && reason.code !== "UNAVAILABLE" ? blockerKey({ code: reason.code }) : null;
    if (key) return tn(`metaConnectSteps.${key}` as never);
    return failureText(reason, fallback);
  };
  const [inTabUrl, setInTabUrl] = useState<string | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const onConnectedRef = useRef(onConnected);
  onConnectedRef.current = onConnected;

  useEffect(() => {
    if (!open) {
      const dialog = dialogRef.current;
      if (dialog?.open) {
        if (typeof dialog.close === "function") dialog.close();
        else dialog.removeAttribute("open");
        triggerRef.current?.focus();
      }
      return;
    }
    triggerRef.current = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    const controller = new AbortController();
    requestRef.current?.abort();
    requestRef.current = controller;
    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        setView("loading");
        setError(null);
      }
    });
    if (initialAttempt) {
      attemptRef.current = initialAttempt.attemptId;
      client.attempt(initialAttempt.attemptId, controller.signal).then((next) => {
        if (controller.signal.aborted) return;
        setAttempt(next);
        setConnection(next.connection);
        setView(next.state === "connected" && isConnected(next.connection) ? "connected"
          : next.state === "selection_required" ? "selection" : "recovery");
      }).catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof MetaConnectClientError && blockerKey({ code: reason.code }) ? failText(reason, "") : tn("metaConnect.checkFailed"));
          setView("recovery");
        }
      });
      return () => controller.abort();
    }
    client
      .status(businessId, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        setConnection(next);
        if (isConnected(next)) {
          setView("connected");
        } else {
          setView("disconnected");
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(failText(reason, tn("metaConnect.checkMeta")));
          setView("recovery");
        }
      });
    return () => controller.abort();
  }, [businessId, client, initialAttempt, open]);

  useEffect(() => {
    if (!open) return;
    const handleMessage = (event: MessageEvent) => {
      const data = event.data as { type?: unknown; attemptId?: unknown };
      if (
        event.origin !== window.location.origin ||
        event.source !== popupRef.current ||
        data?.type !== "adbrain.meta.complete" ||
        data.attemptId !== attemptRef.current
      ) {
        return;
      }
      clearInTabFallback();
      void refreshAttempt(data.attemptId as string);
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  });

  useFocusTrap(open, dialogRef);

  function clearInTabFallback() {
    if (fallbackTimerRef.current !== null) window.clearTimeout(fallbackTimerRef.current);
    fallbackTimerRef.current = null;
    setInTabUrl(null);
  }

  useEffect(() => () => {
    if (fallbackTimerRef.current !== null) window.clearTimeout(fallbackTimerRef.current);
  }, []);

  function close() {
    clearInTabFallback();
    requestRef.current?.abort();
    popupRef.current = null;
    if (dialogRef.current?.open) {
      if (typeof dialogRef.current.close === "function") dialogRef.current.close();
      else dialogRef.current.removeAttribute("open");
    }
    onClose();
    triggerRef.current?.focus();
  }

  async function refreshAttempt(attemptId: string): Promise<AttemptDTO | null> {
    const controller = new AbortController();
    requestRef.current?.abort();
    requestRef.current = controller;
    try {
      const next = await client.attempt(attemptId, controller.signal);
      if (attemptRef.current !== attemptId || controller.signal.aborted) return null;
      setAttempt(next);
      if (next.state !== "authorizing") clearInTabFallback();
      if (next.state === "connected" && isConnected(next.connection)) {
        setConnection(next.connection);
        setView("connected");
        onConnectedRef.current(next.connection);
      } else if (next.state === "selection_required") {
        setView("selection");
      } else if (["failed", "expired", "cancelled", "action_required"].includes(next.state)) {
        setView("recovery");
      }
      return next;
    } catch (reason: unknown) {
      if (!controller.signal.aborted) {
        setError(failText(reason, tn("metaConnect.finishCheck")));
        setView("recovery");
      }
      return null;
    }
  }

  async function pollAttempt(attemptId: string): Promise<void> {
    for (let poll = 0; poll < 20; poll += 1) {
      const next = await refreshAttempt(attemptId);
      if (
        !next ||
        attemptRef.current !== attemptId ||
        requestRef.current?.signal.aborted ||
        next.state === "connected" ||
        next.state === "failed" ||
        next.state === "expired" ||
        next.state === "cancelled" ||
        next.state === "selection_required" ||
        next.state === "action_required"
      ) return;
      const waitMs = Math.min(5000, Math.max(500, next?.retryAfterMs ?? 1000));
      await waitOrAbort(waitMs, requestRef.current?.signal);
    }
    if (attemptRef.current === attemptId && !requestRef.current?.signal.aborted) {
      setError(tn("metaConnect.notFinished"));
      setView("recovery");
    }
  }

  async function startConnection() {
    clearInTabFallback();
    setError(null);
    setAttempt(null);
    setSelectedPairId(null);
    const popup = window.open("/connect/meta/waiting", "adbrain-meta-connect", "popup,width=520,height=720");
    popupRef.current = popup;
    try {
      const startIntent = (await onBeforeStart?.()) ?? intent;
      const controller = new AbortController();
      requestRef.current?.abort();
      requestRef.current = controller;
      const started = await client.start(businessId, startIntent, controller.signal);
      attemptRef.current = started.attemptId;
      if (popup) {
        popup.location.href = started.authorizationUrl;
        // Some browsers hand back a popup that never shows; offer the same-tab path after a moment.
        fallbackTimerRef.current = window.setTimeout(() => {
          fallbackTimerRef.current = null;
          if (attemptRef.current === started.attemptId) setInTabUrl(started.authorizationUrl);
        }, POPUP_FALLBACK_MS);
      } else {
        continueInTab(started.authorizationUrl);
        return;
      }
      setView("loading");
      await pollAttempt(started.attemptId);
    } catch (reason: unknown) {
      popup?.close();
      setError(reason instanceof MetaConnectClientError ? failText(reason, tn("metaConnect.startFailed")) : tn("metaConnect.startFailed"));
      setView("recovery");
    }
  }

  /** 'Change': choose another Page / ad account the saved Facebook grant allows, without a new login. */
  async function changeSelection() {
    clearInTabFallback();
    setError(null);
    setSelectedPairId(null);
    setView("loading");
    try {
      const changeIntent = (await onBeforeStart?.()) ?? intent;
      const controller = new AbortController();
      requestRef.current?.abort();
      requestRef.current = controller;
      const next = await client.change(businessId, changeIntent, controller.signal);
      if (controller.signal.aborted) return;
      attemptRef.current = next.attemptId;
      setAttempt(next);
      setView(next.state === "selection_required" ? "selection" : "recovery");
    } catch (reason: unknown) {
      setAttempt(null);
      setError(failText(reason, tn("metaConnect.loadAccounts")));
      setView("recovery");
    }
  }

  function continueInThisTab() {
    if (!inTabUrl) return;
    popupRef.current?.close();
    continueInTab(inTabUrl);
  }

  async function selectCandidate() {
    if (!attempt || !selectedPairId) return;
    setError(null);
    try {
      const confirmReplacement = replacesSelection(attempt, selectedPairId);
      const controller = new AbortController();
      requestRef.current?.abort();
      requestRef.current = controller;
      const next = await client.select(
        attempt.attemptId,
        selectedPairId,
        attempt.revision,
        confirmReplacement,
        controller.signal,
      );
      setAttempt(next);
      if (isConnected(next.connection)) {
        setConnection(next.connection);
        setView("connected");
        onConnectedRef.current(next.connection);
      }
    } catch (reason: unknown) {
      setError(failText(reason, tn("metaConnect.saveSelection")));
      setView("recovery");
    }
  }

  async function retryAttempt() {
    if (!attemptRef.current || !attempt) {
      setError(tn("metaConnect.retryNotYet"));
      return;
    }
    setError(null);
    setView("loading");
    if (["authorizing", "discovering"].includes(attempt.state)) {
      await pollAttempt(attempt.attemptId);
      return;
    }
    const controller = new AbortController();
    requestRef.current?.abort();
    requestRef.current = controller;
    try {
      const next = await client.retry(attemptRef.current, attempt.revision, controller.signal);
      if (controller.signal.aborted || attemptRef.current !== next.attemptId) return;
      setAttempt(next);
      await pollAttempt(next.attemptId);
    } catch (reason: unknown) {
      if (!controller.signal.aborted) {
        setError(failText(reason, tn("metaConnect.retryFailed")));
        setView("recovery");
      }
    }
  }

  const selected = connection?.selected;
  const needsReconnect = !attempt || ["expired", "cancelled"].includes(attempt.state)
    || attempt.blockers.some(blocker => blocker.code === "REAUTH_REQUIRED" || blocker.action?.kind === "reconnect");
  const requiresReplacementConfirmation = replacesSelection(attempt, selectedPairId);
  const title = view === "connected" ? tx("dialogConnectedTitle") : tx("dialogConnectTitle");
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="meta-connect-title"
      aria-describedby="meta-connect-status"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className="scrollbar-stable m-auto max-h-[calc(100dvh-2rem)] w-[min(100%-2rem,32rem)] overflow-y-scroll rounded-lg border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/40"
    >
      <DialogHeader view={view} title={title} onClose={close} />
      <div className="space-y-5 px-6 py-5">
        {view === "loading" && <Loader2 className="h-5 w-5 animate-spin text-blue-600" aria-label={tx("checkingConnection")} />}
        {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {inTabUrl && (view === "loading" || view === "recovery") && (
          <p className="text-sm text-slate-700">
            {tx("popupDidntOpen")}{" "}
            <button type="button" onClick={continueInThisTab} className="font-medium text-blue-700 underline underline-offset-4">
              {tx("continueInTab")}
            </button>
          </p>
        )}
        {view === "disconnected" && <DisconnectedStep onConnect={() => void startConnection()} />}
        {view === "selection" && attempt && (
          <SelectionStep
            attempt={attempt}
            selectedPairId={selectedPairId}
            requiresReplacementConfirmation={requiresReplacementConfirmation}
            onSelect={setSelectedPairId}
            onConfirm={() => void selectCandidate()}
            onUseAnother={() => void startConnection()}
          />
        )}
        {view === "connected" && selected && connection && (
          <ConnectedStep
            connection={connection}
            selected={selected}
            reviewActivation={intent.kind === "review_activation"}
            onContinue={() => {
              if (intent.kind === "review_activation") onConnectedRef.current(connection);
              close();
            }}
            onChange={() => void changeSelection()}
          />
        )}
        {view === "recovery" && (
          <RecoveryStep attempt={attempt} needsReconnect={needsReconnect} onRetry={() => void retryAttempt()} onReconnect={() => void startConnection()} />
        )}
      </div>
    </dialog>
  );
}