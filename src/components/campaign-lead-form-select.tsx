import { Label } from "@/components/ui/input";
import { useNotices } from "@/i18n/notices";

/** #1004: the lead-form dropdown of the composer; from Create, choosing the form is the last step before Review opens. */
export function CampaignLeadFormSelect({ value, forms, error, placeholder, hint, onChange }: {
  value: string;
  forms: { id: string; name: string }[];
  error?: string;
  placeholder: string;
  hint?: string;
  onChange: (id: string) => void;
}) {
  const tn = useNotices();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor="leadform">{tn("labels.leadForm")}</Label>
      <select
        id="leadform"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={error !== undefined ? "leadform-error" : undefined}
        className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none"
      >
        <option value="">{placeholder}</option>
        {forms.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
      {error !== undefined && <p id="leadform-error" role="alert" className="text-sm font-medium text-red-800">{error}</p>}
      {hint && <p role="status" className="text-sm text-slate-600">{hint}</p>}
    </div>
  );
}
