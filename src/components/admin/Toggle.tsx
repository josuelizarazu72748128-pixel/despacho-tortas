"use client";

interface ToggleProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export default function Toggle({ checked, onChange, label, description, disabled }: ToggleProps) {
  return (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      aria-pressed={checked}
      className="flex w-full items-center justify-between gap-4 rounded-2xl border-2 border-border-soft bg-white p-4 text-left transition-transform duration-150 active:scale-[0.99] disabled:opacity-50"
    >
      <div className="min-w-0">
        <p className="font-bold text-brown-strong">{label}</p>
        {description && <p className="mt-0.5 text-xs font-semibold text-brown-soft">{description}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className={`text-sm font-extrabold ${checked ? "text-success-text" : "text-danger-text"}`}>
          {checked ? "Encendido" : "Apagado"}
        </span>
        <span
          className={`relative inline-flex h-10 w-[72px] shrink-0 items-center rounded-full transition-colors duration-200 ${
            checked ? "bg-success-text" : "bg-border-soft"
          }`}
        >
          <span
            className={`absolute left-1 h-8 w-8 rounded-full bg-white shadow-card-hover transition-transform duration-200 ${
              checked ? "translate-x-8" : "translate-x-0"
            }`}
          />
        </span>
      </div>
    </button>
  );
}
