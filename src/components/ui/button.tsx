import * as React from "react";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";

/** #403/#847: primary (leaf, solid; grey when disabled), secondary/outline, quiet/ghost (text), danger (outline; solid red only in a confirm dialog). */
type Variant = "primary" | "secondary" | "outline" | "ghost" | "quiet" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover disabled:bg-slate-100 disabled:text-slate-500 disabled:opacity-100 aria-disabled:bg-slate-100 aria-disabled:text-slate-500 aria-disabled:opacity-100",
  secondary: "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50",
  outline: "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50",
  ghost: "text-slate-700 hover:bg-slate-100",
  quiet: "text-slate-700 hover:bg-slate-100",
  danger: "border border-danger/40 bg-white text-danger hover:bg-red-50",
};

const sizes: Record<Size, string> = {
  // #847/#1156: 44 px tall on a phone; 36 px from 640 px up, where a pointer is likely.
  sm: "h-9 px-3 text-sm max-sm:min-h-11",
  md: "h-11 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  ref?: React.Ref<HTMLButtonElement>;
  /** #3430: work in progress. Shows a spinner, ignores clicks and keeps the label's width so nothing jumps. */
  busy?: boolean;
  /** #3430: why the button can't be used now. Only shown while disabled; stays focusable so it can be read. */
  disabledReason?: string;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  busy = false,
  disabledReason,
  disabled,
  children,
  onClick,
  title,
  "aria-describedby": describedBy,
  ...props
}: ButtonProps) {
  const explained = Boolean(disabled && disabledReason) && !busy;
  const inert = busy || explained;
  const reasonId = React.useId();
  return (
    <button
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold tracking-normal transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-50 aria-disabled:opacity-50",
        variants[variant],
        sizes[size],
        inert && "cursor-not-allowed",
        busy && "cursor-progress",
        className,
      )}
      disabled={inert ? undefined : disabled}
      aria-disabled={inert || disabled ? true : undefined}
      aria-busy={busy || undefined}
      aria-describedby={explained ? reasonId : describedBy}
      title={explained ? disabledReason : title}
      onClick={inert ? (event) => event.preventDefault() : onClick}
      {...props}
    >
      {busy ? (
        <>
          <span className="invisible inline-flex items-center justify-center gap-2">{children}</span>
          <Spinner className="absolute" />
        </>
      ) : (
        children
      )}
      {explained ? <span id={reasonId} className="sr-only">{disabledReason}</span> : null}
    </button>
  );
}
