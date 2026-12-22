import { useId } from "react";

interface FieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  label: string;
  hint?: string;
  error?: string;
  onChange: (value: string) => void;
}

export function Field({ label, hint, error, onChange, className = "", ...input }: FieldProps) {
  const id = useId();
  return (
    <div className={`min-w-0 text-sm ${className}`}>
      <label htmlFor={id} className="mb-1.5 block font-bold">{label}</label>
      <input {...input} id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined} onChange={(e) => onChange(e.target.value)}
        className={`pressed h-12 w-full min-w-0 appearance-none rounded-xl px-3.5 text-base font-semibold ${error ? "border-accent!" : ""}`} />
      {hint && !error && <p id={`${id}-hint`} className="mt-1.5 text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1.5 font-semibold text-accent">{error}</p>}
    </div>
  );
}
