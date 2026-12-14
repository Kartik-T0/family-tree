import { useId } from 'react';

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
  /** Short text shown beside the switch that reflects the current state (e.g. "Living" / "Deceased"). */
  stateLabel?: string;
  disabled?: boolean;
  className?: string;
}

/** Row with a label on the left and an animated switch on the right. */
export function Toggle({
  checked,
  onChange,
  label,
  hint,
  stateLabel,
  disabled = false,
  className = '',
}: ToggleProps) {
  const labelId = useId();

  const toggle = () => {
    if (!disabled) onChange(!checked);
  };

  return (
    <div
      className={`flex min-h-[2.75rem] items-center justify-between gap-3 rounded-xl border border-canvas-border bg-white px-3.5 py-2 transition-colors duration-200 ${
        disabled ? 'opacity-50' : ''
      } ${className}`}
    >
      <p id={labelId} className="min-w-0 text-xs font-semibold text-ink">
        {label}
        {hint && <span className="ml-1.5 font-normal text-ink-subtle">{hint}</span>}
      </p>

      <div className="flex shrink-0 items-center gap-2.5">
        {stateLabel && (
          <span className="text-[11px] font-medium text-ink-subtle">{stateLabel}</span>
        )}
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-labelledby={labelId}
          disabled={disabled}
          onClick={toggle}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 ease-in-out motion-reduce:transition-none ${
            disabled ? 'cursor-not-allowed' : 'cursor-pointer'
          } ${checked ? 'bg-union-accent' : 'bg-stone-300'}`}
        >
          <span
            aria-hidden="true"
            className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-[#ffffff] transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none"
            style={{ transform: checked ? 'translateX(20px)' : 'translateX(0)' }}
          />
        </button>
      </div>
    </div>
  );
}
