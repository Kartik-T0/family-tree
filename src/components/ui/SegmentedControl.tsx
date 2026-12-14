import { useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
  /** Optional tint for the sliding indicator when this option is selected. */
  indicatorClassName?: string;
  /** Optional text colour when this option is selected. */
  activeTextClassName?: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * One rounded track with a single indicator that glides behind the selected option.
 * Keyboard: arrow keys move the selection, Home/End jump to the ends.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  ariaLabelledBy,
  size = 'md',
  className = '',
}: SegmentedControlProps<T>) {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = options.length;
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const active = options[activeIndex];

  const selectIndex = (index: number) => {
    const opt = options[index];
    if (!opt || opt.disabled) return;
    onChange(opt.value);
    buttonRefs.current[index]?.focus();
  };

  const step = (dir: 1 | -1) => {
    for (let i = 1; i <= count; i++) {
      const next = (activeIndex + dir * i + count * i) % count;
      if (!options[next].disabled) {
        selectIndex(next);
        return;
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      step(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectIndex(count - 1);
    }
  };

  const height = size === 'sm' ? 'h-8 text-xs' : 'h-9 text-[13px]';

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      onKeyDown={handleKeyDown}
      className={`ui-seg-track relative grid rounded-xl border border-canvas-border bg-canvas-subtle p-1 ${className}`}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className={`ui-seg-indicator pointer-events-none absolute bottom-1 left-1 top-1 rounded-lg border transition-[transform,background-color,border-color] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${
          active?.indicatorClassName ?? 'border-union-border bg-white'
        }`}
        style={{
          width: `calc((100% - 0.5rem) / ${count})`,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />
      {options.map((opt, i) => {
        const selected = i === activeIndex;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              buttonRefs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            disabled={opt.disabled}
            onClick={() => selectIndex(i)}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-lg px-2 font-medium transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-40 ${height} ${
              selected
                ? opt.activeTextClassName ?? 'font-semibold text-union-deep'
                : 'text-ink-subtle hover:text-ink'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
