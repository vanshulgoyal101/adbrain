import { Label } from "@/components/ui/input";

// #2980: long one-line answers wrap on a phone instead of clipping; Enter still can't add a line break.
export const ONE_LINE_CLASS = "resize-none overflow-y-auto";
export const oneLine = (value: string) => value.replace(/\s*\n\s*/g, " ");

export function Field({
  label,
  hint,
  required,
  error,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <Label className="flex flex-col gap-1.5">
      <span>
        {label}
        {required && <span className="text-red-500"> *</span>}
        {hint && <span className="ml-1 font-normal text-slate-400">({hint})</span>}
      </span>
      {children}
      {error && <span className="text-xs font-normal text-red-600">{error}</span>}
    </Label>
  );
}
